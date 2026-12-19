cmake_minimum_required(VERSION 3.22.1)
project(shantu_vulkan LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

add_library(shantu_vulkan SHARED
    src/geo_camera.cpp
    src/tile_system.cpp
    src/vk_renderer.cpp
    src/jni_bridge.cpp
)

target_include_directories(shantu_vulkan PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_compile_definitions(shantu_vulkan PRIVATE
    VK_USE_PLATFORM_ANDROID_KHR=1
)

target_compile_options(shantu_vulkan PRIVATE
    -O3
    -ffast-math
    -fno-exceptions
    -fno-rtti
    -Wall
    -Wextra
    -Wno-unused-parameter
)

target_link_libraries(shantu_vulkan
    vulkan
    android
    log
    m
)

# 16 KiB ELF page alignment required for Android 15+ / Play compatibility
target_link_options(shantu_vulkan PRIVATE
    "-Wl,-z,max-page-size=16384"
)
