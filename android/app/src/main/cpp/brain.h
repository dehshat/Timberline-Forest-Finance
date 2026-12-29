// Runs one small language model on the phone's processor. Everything it knows about the person arrives in the
// prompt, and the only thing that leaves is text. It has no access to files, the network or the ledger.
#pragma once
#include <atomic>
#include <chrono>
#include <cmath>
#include <functional>
#include <map>
#include <mutex>
#include <string>
#include <vector>
#include "llama.h"

struct BrainStats { int prompt = 0, reused = 0, made = 0; double read_ms = 0, write_ms = 0; };

class Brain {
public:
    ~Brain() { close(); }
    std::atomic<bool> stop{false};

    // The file is mapped, not copied, so the system can drop its pages when memory is short.
    bool open(const std::string &path, int threads, int window, std::string &error) { return open([&](llama_model_params p) { return llama_model_load_from_file(path.c_str(), p); }, threads, window, error); }
    bool open(const std::function<llama_model *(llama_model_params)> &load, int threads, int window, std::string &error) {
        std::lock_guard<std::mutex> hold(lock);
        if (ctx) return true;
        static std::once_flag once; std::call_once(once, [] { llama_log_set([](ggml_log_level, const char *, void *) {}, nullptr); llama_backend_init(); });
        auto mp = llama_model_default_params(); mp.n_gpu_layers = 0; mp.load_mode = LLAMA_LOAD_MODE_MMAP;
        model = load(mp);
        if (!model) { error = "model"; return false; }
        auto cp = llama_context_default_params();
        cp.n_ctx = window; cp.n_batch = 512; cp.n_ubatch = 256; cp.n_seq_max = 1; cp.n_threads = cp.n_threads_batch = threads; cp.no_perf = true;
        ctx = llama_init_from_model(model, cp);
        if (!ctx) { llama_model_free(model); model = nullptr; error = "memory"; return false; }
        vocab = llama_model_get_vocab(model);
        return true;
    }
    void close() {
        stop = true; std::lock_guard<std::mutex> hold(lock); kept.clear();
        if (ctx) llama_free(ctx); if (model) llama_model_free(model); ctx = nullptr; model = nullptr;
    }

    // `head` is the fixed instruction text. Its state is kept after the first read, so later questions only pay for `tail`.
    // Returns "done", "length", "stopped" or "error:<why>". An empty tail only reads the head in.
    std::string run(const std::string &head, const std::string &tail, const std::string &grammar, int max, const std::function<void(const std::string &)> &piece, BrainStats &st) {
        stop = false; std::lock_guard<std::mutex> hold(lock);
        if (!ctx) return "error:closed";
        auto t0 = clock::now(); auto *mem = llama_get_memory(ctx); llama_memory_clear(mem, true);
        int pos = 0; auto k = kept.find(head);
        if (k != kept.end() && llama_state_seq_set_data(ctx, k->second.state.data(), k->second.state.size(), 0) > 0) pos = st.reused = k->second.tokens;
        else {
            auto h = tokens(head); if (!feed(h, pos)) return stop ? "stopped" : "error:prompt";
            if (kept.size() >= 3) kept.clear();
            Kept v; v.tokens = pos; v.state.resize(llama_state_seq_get_size(ctx, 0));
            if (llama_state_seq_get_data(ctx, v.state.data(), v.state.size(), 0) > 0) kept[head] = std::move(v);
        }
        if (tail.empty()) { st.prompt = pos; st.read_ms = since(t0); return "done"; }
        auto t = tokens(tail); if (pos + (int) t.size() + max > (int) llama_n_ctx(ctx)) return "error:long";
        if (!feed(t, pos)) return stop ? "stopped" : "error:prompt";
        st.prompt = pos; st.read_ms = since(t0); t0 = clock::now();

        llama_sampler *g = nullptr;
        if (!grammar.empty() && !(g = llama_sampler_init_grammar(vocab, grammar.c_str(), "root"))) return "error:grammar";
        const int n = llama_vocab_n_tokens(vocab); std::vector<llama_token_data> all(n); std::string end = "length", out;
        for (int i = 0; i < max; i++) {
            if (stop) { end = "stopped"; break; }
            const llama_token id = pick(g, all, n); if (id < 0) { end = "error:grammar"; break; }
            if (llama_vocab_is_eog(vocab, id)) { end = "done"; break; }
            if (g) llama_sampler_accept(g, id);
            char b[256]; int c = llama_token_to_piece(vocab, id, b, sizeof b, 0, false); if (c > 0) { out.append(b, c); flush(out, piece); }
            st.made++; llama_token one = id; auto batch = llama_batch_get_one(&one, 1);
            if (llama_decode(ctx, batch)) { end = "error:decode"; break; }
        }
        if (!out.empty()) piece(out);
        if (g) llama_sampler_free(g);
        st.write_ms = since(t0); return end;
    }
    size_t keptBytes() { size_t n = 0; for (auto &k : kept) n += k.second.state.size(); return n; }
    std::string about() { char d[128] = ""; if (model) llama_model_desc(model, d, sizeof d); return d; }

private:
    using clock = std::chrono::steady_clock;
    struct Kept { int tokens = 0; std::vector<uint8_t> state; };
    std::map<std::string, Kept> kept; std::mutex lock;
    llama_model *model = nullptr; llama_context *ctx = nullptr; const llama_vocab *vocab = nullptr;

    static double since(clock::time_point t) { return std::chrono::duration<double, std::milli>(clock::now() - t).count(); }
    std::vector<llama_token> tokens(const std::string &s) {
        std::vector<llama_token> v(s.size() + 8); int n = llama_tokenize(vocab, s.data(), (int) s.size(), v.data(), (int) v.size(), false, true); v.resize(n > 0 ? n : 0); return v;
    }
    bool feed(std::vector<llama_token> &t, int &pos) {
        if (t.empty() || pos + (int) t.size() >= (int) llama_n_ctx(ctx)) return false;
        for (size_t i = 0; i < t.size(); i += 128) { if (stop) return false; int n = (int) std::min<size_t>(128, t.size() - i); auto b = llama_batch_get_one(t.data() + i, n); if (llama_decode(ctx, b)) return false; pos += n; }
        return true;
    }
    // Always the most likely token the grammar allows. The grammar is first asked about the favourite only, which is far
    // cheaper than testing every token in the vocabulary.
    llama_token pick(llama_sampler *g, std::vector<llama_token_data> &all, int n) {
        const float *l = llama_get_logits_ith(ctx, -1); if (!l) return -1;
        llama_token best = 0; for (int i = 1; i < n; i++) if (l[i] > l[best]) best = i;
        if (!g) return best;
        llama_token_data one{best, l[best], 0}; llama_token_data_array a{&one, 1, -1, false}; llama_sampler_apply(g, &a);
        if (one.logit > -INFINITY) return best;
        for (int i = 0; i < n; i++) all[i] = {i, l[i], 0};
        llama_token_data_array w{all.data(), all.size(), -1, false}; llama_sampler_apply(g, &w);
        best = -1; float top = -INFINITY; for (size_t i = 0; i < w.size; i++) if (w.data[i].logit > top) { top = w.data[i].logit; best = w.data[i].id; }
        return best;
    }
    // A character can be split over several tokens, so only whole ones are handed on.
    static void flush(std::string &out, const std::function<void(const std::string &)> &piece) {
        size_t n = out.size(), i = n; while (i > 0 && n - i < 4) { unsigned char c = out[--i]; if ((c & 0xC0) == 0x80) continue; size_t need = c < 0x80 ? 1 : c >= 0xF0 ? 4 : c >= 0xE0 ? 3 : 2; if (n - i < need) n = i; break; }
        if (n) { piece(out.substr(0, n)); out.erase(0, n); }
    }
};
