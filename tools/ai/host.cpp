// The same engine the phone uses, driven from a terminal so the prompts and tools can be tested against the real model.
// In:  one JSON-free frame per request, "<head bytes> <tail bytes> <grammar bytes> <max>\n" and then the three texts.
// Out: "+<bytes>\n<text>" for each piece, then "=<how it ended> <prompt> <reused> <made> <read ms> <write ms>\n".
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include "../../android/app/src/main/cpp/brain.h"
int main(int argc, char **argv) {
    if (argc < 2) return 2; Brain b; std::string e; auto t = std::chrono::steady_clock::now();
    if (!b.open(argv[1], argc > 2 ? atoi(argv[2]) : 4, 4096, e)) { fprintf(stderr, "%s\n", e.c_str()); return 1; }
    printf("ready %.0f %s\n", std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t).count(), b.about().c_str()); fflush(stdout);
    size_t h, l, g; int m; while (std::cin >> h >> l >> g >> m) {
        std::cin.get(); auto read = [](size_t n) { std::string s(n, 0); std::cin.read(&s[0], n); return s; }; auto H = read(h), T = read(l), G = read(g); BrainStats s;
        auto end = b.run(H, T, G, m, [](const std::string &p) { printf("+%zu\n", p.size()); fwrite(p.data(), 1, p.size(), stdout); fflush(stdout); }, s);
        printf("=%s %d %d %d %.0f %.0f %zu\n", end.c_str(), s.prompt, s.reused, s.made, s.read_ms, s.write_ms, b.keptBytes()); fflush(stdout);
    }
}
