#include "vk_renderer.h"

#include <android/native_window_jni.h>
#include <jni.h>
#include <cmath>
#include <cstring>
#include <vector>

using namespace shantu::vk;

namespace {

inline VulkanRenderer* fromHandle(jlong handle) {
    return reinterpret_cast<VulkanRenderer*>(handle);
}

} // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeCreate(JNIEnv*, jclass) {
    auto* engine = new VulkanRenderer();
    if (!engine->initializeCore()) {
        delete engine;
        return 0;
    }
    return reinterpret_cast<jlong>(engine);
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeDestroy(JNIEnv*, jclass, jlong handle) {
    auto* engine = fromHandle(handle);
    if (engine) {
        engine->shutdown();
        delete engine;
    }
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetSurface(
    JNIEnv* env, jclass, jlong handle, jobject surface, jint width, jint height, jdouble density) {
    auto* engine = fromHandle(handle);
    if (!engine) return;
    ANativeWindow* win = surface ? ANativeWindow_fromSurface(env, surface) : nullptr;
    engine->setSurface(win, width, height, density);
    if (win) ANativeWindow_release(win); // setSurface acquired its own ref
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeResize(
    JNIEnv*, jclass, jlong handle, jint width, jint height, jdouble density) {
    if (auto* engine = fromHandle(handle)) engine->resizeSurface(width, height, density);
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativePause(JNIEnv*, jclass, jlong handle) {
    if (auto* engine = fromHandle(handle)) engine->pause();
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeResume(JNIEnv*, jclass, jlong handle) {
    if (auto* engine = fromHandle(handle)) engine->resume();
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeRequestRender(JNIEnv*, jclass, jlong handle) {
    if (auto* engine = fromHandle(handle)) engine->requestRender();
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetFlightTarget(
    JNIEnv*, jclass, jlong handle,
    jdouble lat, jdouble lon, jdouble rangeMeters, jdouble headingDeg, jdouble pitchDeg, jdouble rollDeg) {
    if (auto* engine = fromHandle(handle)) {
        engine->setFlightTarget({lat, lon, rangeMeters, headingDeg, pitchDeg, rollDeg});
    }
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetCamera(
    JNIEnv*, jclass, jlong handle,
    jdouble lat, jdouble lon, jdouble rangeMeters, jdouble headingDeg, jdouble pitchDeg, jdouble rollDeg) {
    if (auto* engine = fromHandle(handle)) {
        engine->setCamera({lat, lon, rangeMeters, headingDeg, pitchDeg, rollDeg});
    }
}

JNIEXPORT jdoubleArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeGetCamera(JNIEnv* env, jclass, jlong handle) {
    jdoubleArray out = env->NewDoubleArray(6);
    if (!out) return nullptr;
    CameraState s{};
    if (auto* engine = fromHandle(handle)) s = engine->getCamera();
    jdouble vals[6] = {s.latitude, s.longitude, s.rangeMeters, s.headingDeg, s.pitchDeg, s.rollDeg};
    env->SetDoubleArrayRegion(out, 0, 6, vals);
    return out;
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeZoomBy(JNIEnv*, jclass, jlong handle, jdouble deltaZoom) {
    if (auto* engine = fromHandle(handle)) engine->zoomBy(deltaZoom);
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeResetNorth(JNIEnv*, jclass, jlong handle) {
    if (auto* engine = fromHandle(handle)) engine->resetNorth();
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeTouchDown(
    JNIEnv*, jclass, jlong handle, jint count, jfloat x0, jfloat y0, jfloat x1, jfloat y1) {
    if (auto* engine = fromHandle(handle)) engine->onTouchDown(count, x0, y0, x1, y1);
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeTouchMove(
    JNIEnv*, jclass, jlong handle, jint count, jfloat x0, jfloat y0, jfloat x1, jfloat y1) {
    if (auto* engine = fromHandle(handle)) engine->onTouchMove(count, x0, y0, x1, y1);
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeTouchUp(JNIEnv*, jclass, jlong handle, jint remaining) {
    if (auto* engine = fromHandle(handle)) engine->onTouchUp(remaining);
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeCancelGestures(JNIEnv*, jclass, jlong handle) {
    if (auto* engine = fromHandle(handle)) engine->cancelGestures();
}

JNIEXPORT jdoubleArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeProject(
    JNIEnv* env, jclass, jlong handle, jdouble lat, jdouble lon, jdouble alt) {
    auto* engine = fromHandle(handle);
    if (!engine) return nullptr;
    double x = 0, y = 0;
    if (!engine->project(lat, lon, alt, x, y)) return nullptr;
    jdoubleArray out = env->NewDoubleArray(2);
    jdouble vals[2] = {x, y};
    env->SetDoubleArrayRegion(out, 0, 2, vals);
    return out;
}

JNIEXPORT jdoubleArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeUnproject(
    JNIEnv* env, jclass, jlong handle, jdouble x, jdouble y) {
    auto* engine = fromHandle(handle);
    if (!engine) return nullptr;
    double lat = 0, lon = 0, alt = 0;
    if (!engine->unproject(x, y, lat, lon, alt)) return nullptr;
    jdoubleArray out = env->NewDoubleArray(3);
    jdouble vals[3] = {lat, lon, alt};
    env->SetDoubleArrayRegion(out, 0, 3, vals);
    return out;
}

JNIEXPORT jdouble JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeGetElevation(
    JNIEnv*, jclass, jlong handle, jdouble lat, jdouble lon) {
    auto* engine = fromHandle(handle);
    return engine ? engine->getElevation(lat, lon) : 0.0;
}

JNIEXPORT jdoubleArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeGetMvp(JNIEnv* env, jclass, jlong handle) {
    auto* engine = fromHandle(handle);
    if (!engine) return nullptr;
    double mvp[16]{};
    int w = 0, h = 0;
    engine->getWorldWindMvp(mvp, w, h);
    jdoubleArray out = env->NewDoubleArray(18);
    jdouble vals[18];
    std::memcpy(vals, mvp, 16 * sizeof(double));
    vals[16] = static_cast<double>(w);
    vals[17] = static_cast<double>(h);
    env->SetDoubleArrayRegion(out, 0, 18, vals);
    return out;
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetRenderSettings(
    JNIEnv*, jclass, jlong handle,
    jboolean terrainEnabled, jboolean outdoorContours,
    jboolean contoursEnabled, jfloat contourInterval,
    jboolean elevColorsEnabled, jfloat elevColorsOpacity, jboolean naturalPalette,
    jfloat reliefStrength, jfloat fogStrength, jfloat sharpenStrength,
    jfloat labelOpacity, jfloat qualityScale,
    jint maxImageryZoom, jint maxDemZoom, jboolean imageryEnabled, jboolean labelsEnabled, jboolean tiandituImagery) {
    if (auto* engine = fromHandle(handle)) {
        RenderSettings s{};
        s.terrainEnabled = terrainEnabled == JNI_TRUE;
        s.outdoorContours = outdoorContours == JNI_TRUE;
        s.contoursEnabled = contoursEnabled == JNI_TRUE;
        s.contourIntervalMeters = contourInterval;
        s.elevationColorsEnabled = elevColorsEnabled == JNI_TRUE;
        s.elevationColorsOpacity = elevColorsOpacity;
        s.elevationNaturalPalette = naturalPalette == JNI_TRUE;
        s.reliefStrength = reliefStrength;
        s.fogStrength = fogStrength;
        s.sharpenStrength = sharpenStrength;
        s.labelOpacity = labelOpacity;
        s.qualityScale = qualityScale;
        s.maxImageryZoom = maxImageryZoom;
        s.maxDemZoom = maxDemZoom;
        s.imageryEnabled = imageryEnabled == JNI_TRUE;
        s.labelsEnabled = labelsEnabled == JNI_TRUE;
        s.tiandituImagery = tiandituImagery == JNI_TRUE;
        engine->setRenderSettings(s);
    }
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetCelestial(
    JNIEnv*, jclass, jlong handle,
    jfloat sunX, jfloat sunY, jfloat sunZ,
    jfloat moonX, jfloat moonY, jfloat moonZ) {
    if (auto* engine = fromHandle(handle)) {
        engine->setCelestial({{sunX, sunY, sunZ}, {moonX, moonY, moonZ}});
    }
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeUploadRgbaTile(
    JNIEnv* env, jclass, jlong handle, jint kind, jint z, jint x, jint y, jint width, jint height, jbyteArray rgbaArray) {
    auto* engine = fromHandle(handle);
    if (!engine || !rgbaArray) return;
    jsize len = env->GetArrayLength(rgbaArray);
    if (len < width * height * 4) return;
    std::vector<uint8_t> bytes(static_cast<size_t>(len));
    env->GetByteArrayRegion(rgbaArray, 0, len, reinterpret_cast<jbyte*>(bytes.data()));
    if (kind == 0 || kind == 3) engine->enqueueImageryTile(z, x, y, width, height, std::move(bytes), kind == 3);
    else if (kind == 1) engine->enqueueLabelTile(z, x, y, width, height, std::move(bytes));
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeUploadDemTile(
    JNIEnv* env, jclass, jlong handle, jint z, jint x, jint y, jint size, jfloatArray floatHeights) {
    auto* engine = fromHandle(handle);
    if (!engine || !floatHeights) return;
    jsize len = env->GetArrayLength(floatHeights);
    if (len < size * size) return;
    std::vector<float> floats(static_cast<size_t>(len));
    env->GetFloatArrayRegion(floatHeights, 0, len, floats.data());
    engine->enqueueDemTile(z, x, y, size, std::move(floats));
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeClearImageryAndLabels(JNIEnv*, jclass, jlong handle) {
    if (auto* engine = fromHandle(handle)) engine->clearImageryAndLabels();
}

JNIEXPORT jintArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativePollTileRequests(
    JNIEnv* env, jclass, jlong handle, jint maxCount) {
    auto* engine = fromHandle(handle);
    if (!engine || maxCount <= 0) return env->NewIntArray(0);
    auto reqs = engine->pollTileRequests(static_cast<size_t>(maxCount));
    jintArray out = env->NewIntArray(static_cast<jsize>(reqs.size() * 4));
    if (!out || reqs.empty()) return out;
    std::vector<jint> flat;
    flat.reserve(reqs.size() * 4);
    for (const auto& r : reqs) {
        flat.push_back(static_cast<jint>(r.kind));
        flat.push_back(r.z);
        flat.push_back(r.x);
        flat.push_back(r.y);
    }
    env->SetIntArrayRegion(out, 0, static_cast<jsize>(flat.size()), flat.data());
    return out;
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetRoutes(
    JNIEnv* env, jclass, jlong handle,
    jintArray colors, jfloatArray widths, jintArray counts, jdoubleArray coords, jobjectArray ids) {
    auto* engine = fromHandle(handle);
    if (!engine) return;
    std::vector<RoutePolyline> routes;
    if (colors && widths && counts && coords && ids) {
        jsize nRoutes = env->GetArrayLength(counts);
        std::vector<jint> cArr(nRoutes);
        std::vector<jfloat> wArr(nRoutes);
        std::vector<jint> cntArr(nRoutes);
        env->GetIntArrayRegion(colors, 0, nRoutes, cArr.data());
        env->GetFloatArrayRegion(widths, 0, nRoutes, wArr.data());
        env->GetIntArrayRegion(counts, 0, nRoutes, cntArr.data());

        jsize totalDoubles = env->GetArrayLength(coords);
        std::vector<double> allCoords(totalDoubles);
        env->GetDoubleArrayRegion(coords, 0, totalDoubles, allCoords.data());

        size_t offset = 0;
        for (jsize i = 0; i < nRoutes; ++i) {
            size_t len = static_cast<size_t>(cntArr[i]) * 2;
            if (offset + len > allCoords.size()) break;
            RoutePolyline rp;
            auto jid = static_cast<jstring>(env->GetObjectArrayElement(ids, i));
            if (jid) { const char* chars = env->GetStringUTFChars(jid, nullptr); if (chars) { rp.id = chars; env->ReleaseStringUTFChars(jid, chars); } env->DeleteLocalRef(jid); }
            rp.rgba = static_cast<uint32_t>(cArr[i]);
            rp.widthPx = wArr[i];
            rp.latLonPairs.assign(allCoords.begin() + offset, allCoords.begin() + offset + len);
            routes.push_back(std::move(rp));
            offset += len;
        }
    }
    engine->setRoutes(std::move(routes));
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeUploadSprite(
    JNIEnv* env, jclass, jlong handle, jlong texKey, jint width, jint height, jbyteArray rgbaArray) {
    auto* engine = fromHandle(handle);
    if (!engine || !rgbaArray) return;
    jsize len = env->GetArrayLength(rgbaArray);
    if (len < width * height * 4) return;
    std::vector<uint8_t> bytes(static_cast<size_t>(len));
    env->GetByteArrayRegion(rgbaArray, 0, len, reinterpret_cast<jbyte*>(bytes.data()));
    engine->uploadSpriteTexture(static_cast<uint64_t>(texKey), width, height, std::move(bytes));
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeUploadNightLights(
    JNIEnv* env, jclass, jlong handle, jint width, jint height, jbyteArray rgbaArray) {
    auto* engine = fromHandle(handle);
    if (!engine || !rgbaArray) return;
    jsize len = env->GetArrayLength(rgbaArray);
    if (len < width * height * 4) return;
    std::vector<uint8_t> bytes(static_cast<size_t>(len));
    env->GetByteArrayRegion(rgbaArray, 0, len, reinterpret_cast<jbyte*>(bytes.data()));
    engine->uploadNightLightsTexture(width, height, std::move(bytes));
}

JNIEXPORT void JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeSetMarkers(
    JNIEnv* env, jclass, jlong handle,
    jobjectArray ids, jdoubleArray latLonAlt, jfloatArray geometry, jintArray tints, jlongArray texKeys) {
    auto* engine = fromHandle(handle);
    if (!engine) return;
    std::vector<MarkerItem> items;
    if (ids && latLonAlt && geometry && tints && texKeys) {
        jsize n = env->GetArrayLength(ids);
        const jsize geoCount = env->GetArrayLength(geometry);
        const jsize llaCount = env->GetArrayLength(latLonAlt);
        const jsize tintCount = env->GetArrayLength(tints);
        const jsize keyCount = env->GetArrayLength(texKeys);
        const jsize stride = n > 0 && geoCount >= n * 6 ? 6 : 5;
        if (llaCount < n * 3 || geoCount < n * stride || tintCount < n || keyCount < n) {
            engine->setMarkers({});
            return;
        }
        std::vector<double> lla(n * 3);
        std::vector<float> geo(n * stride);
        std::vector<jint> tnt(n);
        std::vector<jlong> keys(n);
        env->GetDoubleArrayRegion(latLonAlt, 0, n * 3, lla.data());
        env->GetFloatArrayRegion(geometry, 0, n * stride, geo.data());
        env->GetIntArrayRegion(tints, 0, n, tnt.data());
        env->GetLongArrayRegion(texKeys, 0, n, keys.data());

        items.reserve(n);
        for (jsize i = 0; i < n; ++i) {
            MarkerItem mk;
            auto jstr = static_cast<jstring>(env->GetObjectArrayElement(ids, i));
            if (jstr) {
                const char* utf = env->GetStringUTFChars(jstr, nullptr);
                if (utf) { mk.id = utf; env->ReleaseStringUTFChars(jstr, utf); }
                env->DeleteLocalRef(jstr);
            }
            mk.lat = lla[i * 3];
            mk.lon = lla[i * 3 + 1];
            mk.altOffsetMeters = lla[i * 3 + 2];
            mk.widthPx = geo[i * stride];
            mk.heightPx = geo[i * stride + 1];
            mk.anchorX = geo[i * stride + 2];
            mk.anchorY = geo[i * stride + 3];
            mk.rotationRad = geo[i * stride + 4];
            if (stride == 6) mk.selectedCssScale = geo[i * stride + 5];
            mk.tintRgba = static_cast<uint32_t>(tnt[i]);
            mk.textureKey = static_cast<uint64_t>(keys[i]);
            items.push_back(std::move(mk));
        }
    }
    engine->setMarkers(std::move(items));
}

JNIEXPORT jobjectArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativePickMarkers(
    JNIEnv* env, jclass, jlong handle, jfloat x, jfloat y, jfloat radiusPx) {
    jclass strCls = env->FindClass("java/lang/String");
    auto* engine = fromHandle(handle);
    if (!engine) return env->NewObjectArray(0, strCls, nullptr);
    auto hits = engine->pickMarkers(x, y, radiusPx);
    jobjectArray out = env->NewObjectArray(static_cast<jsize>(hits.size()), strCls, nullptr);
    for (size_t i = 0; i < hits.size(); ++i) {
        jstring s = env->NewStringUTF(hits[i].c_str());
        env->SetObjectArrayElement(out, static_cast<jsize>(i), s);
        env->DeleteLocalRef(s);
    }
    return out;
}

JNIEXPORT jobjectArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativePickRect(
    JNIEnv* env, jclass, jlong handle, jfloat left, jfloat top, jfloat right, jfloat bottom) {
    jclass strCls = env->FindClass("java/lang/String");
    auto* engine = fromHandle(handle);
    if (!engine) return env->NewObjectArray(0, strCls, nullptr);
    auto hits = engine->pickRect(left, top, right, bottom);
    jobjectArray out = env->NewObjectArray(static_cast<jsize>(hits.size()), strCls, nullptr);
    for (size_t i=0; i<hits.size(); ++i) {
        jstring s=env->NewStringUTF(hits[i].c_str()); env->SetObjectArrayElement(out, static_cast<jsize>(i), s); env->DeleteLocalRef(s);
    }
    return out;
}

JNIEXPORT jdoubleArray JNICALL
Java_com_shantu_nativeapp_vulkan_ShantuVulkanNative_nativeGetStats(JNIEnv* env, jclass, jlong handle) {
    jdoubleArray out = env->NewDoubleArray(7);
    FrameStats st{};
    if (auto* engine = fromHandle(handle)) st = engine->getStats();
    jdouble vals[7] = {
        static_cast<double>(st.frameCount),
        static_cast<double>(st.lastFrameMs),
        static_cast<double>(st.avgFps),
        static_cast<double>(st.visibleTiles),
        static_cast<double>(st.imageryCacheCount),
        static_cast<double>(st.demCacheCount),
        st.vulkanReady ? 1.0 : 0.0,
    };
    env->SetDoubleArrayRegion(out, 0, 7, vals);
    return out;
}

} // extern "C"
