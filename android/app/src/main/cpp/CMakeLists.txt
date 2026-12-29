# Built by tools/ai/native.sh, once for each kind of processor, with the Android NDK.
cmake_minimum_required(VERSION 3.22)
project(pip CXX C)
set(CMAKE_CXX_STANDARD 17)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
foreach(off LLAMA_BUILD_TESTS LLAMA_BUILD_EXAMPLES LLAMA_BUILD_TOOLS LLAMA_BUILD_SERVER LLAMA_BUILD_APP LLAMA_BUILD_COMMON GGML_OPENMP GGML_NATIVE GGML_LLAMAFILE)
  set(${off} OFF CACHE BOOL "" FORCE)
endforeach()
add_subdirectory(${LLAMA_DIR} llama EXCLUDE_FROM_ALL)
add_library(${PIP_NAME} SHARED pip.cpp)
target_link_libraries(${PIP_NAME} PRIVATE llama log android)
# 16 KB pages, and only the JNI functions are visible.
target_link_options(${PIP_NAME} PRIVATE -Wl,-z,max-page-size=16384 -Wl,--gc-sections -Wl,--exclude-libs,ALL -s)
