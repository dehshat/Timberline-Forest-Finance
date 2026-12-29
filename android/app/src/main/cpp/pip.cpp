// The Android side of brain.h. One model at a time; every call but stop() runs on one background thread.
#include <jni.h>
#include <cstdio>
#include <unistd.h>
#include "brain.h"

static Brain brain;
static std::string text(JNIEnv *e, jbyteArray a) { std::string s(e->GetArrayLength(a), 0); e->GetByteArrayRegion(a, 0, (jsize) s.size(), (jbyte *) &s[0]); return s; }

extern "C" {
JNIEXPORT jstring JNICALL Java_io_github_dehshat_timberline_Brain_open(JNIEnv *e, jobject, jint fd, jlong at, jint threads, jint window, jboolean repack) {
    std::string error; FILE *f = fdopen(dup(fd), "rb"); if (!f) return e->NewStringUTF("file");
    if (fseeko(f, (off_t) at, SEEK_SET)) { fclose(f); return e->NewStringUTF("file"); }
    brain.open([&](llama_model_params p) { p.use_extra_bufts = repack; return llama_model_load_from_file_ptr(f, p); }, threads, window, error);
    fclose(f); return e->NewStringUTF(error.c_str());
}
JNIEXPORT void JNICALL Java_io_github_dehshat_timberline_Brain_close(JNIEnv *, jobject) { brain.close(); }
JNIEXPORT void JNICALL Java_io_github_dehshat_timberline_Brain_stop(JNIEnv *, jobject) { brain.stop = true; }
// Bytes both ways, because Java's own string format mangles some characters.
JNIEXPORT jbyteArray JNICALL Java_io_github_dehshat_timberline_Brain_run(JNIEnv *e, jobject, jbyteArray head, jbyteArray tail, jbyteArray grammar, jint max, jdoubleArray stats) {
    BrainStats s; std::string out; auto end = brain.run(text(e, head), text(e, tail), text(e, grammar), max, [&](const std::string &p) { out += p; }, s);
    jdouble v[] = {(double) s.prompt, (double) s.reused, (double) s.made, s.read_ms, s.write_ms}; e->SetDoubleArrayRegion(stats, 0, 5, v);
    std::string all = end + "\n" + out; auto r = e->NewByteArray((jsize) all.size()); e->SetByteArrayRegion(r, 0, (jsize) all.size(), (const jbyte *) all.data()); return r;
}
}
