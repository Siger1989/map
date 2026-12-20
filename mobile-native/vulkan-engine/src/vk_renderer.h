#pragma once

#include "geo_camera.h"
#include "marker_motion.h"
#include "pan_prefetch.h"
#include "tile_system.h"
#include <android/native_window.h>
#include <vulkan/vulkan.h>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <deque>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

namespace shantu::vk {

struct RenderSettings {
    bool terrainEnabled = true;
    bool outdoorContours = false;
    bool contoursEnabled = false;
    float contourIntervalMeters = 30.0f;
    bool elevationColorsEnabled = false;
    float elevationColorsOpacity = 0.72f;
    bool elevationNaturalPalette = true;
    float reliefStrength = 1.0f;
    float fogStrength = 0.88f;
    float sharpenStrength = 0.58f;
    float labelOpacity = 1.0f;
    float qualityScale = 1.15f;
    int maxImageryZoom = 18;
    int maxDemZoom = 12;
    bool imageryEnabled = true;
    bool labelsEnabled = false;
    bool tiandituImagery = false;
};

struct CelestialState {
    Vec3f sunDir = {0.5f, 0.5f, 0.707f};
    Vec3f moonDir = {-0.5f, -0.5f, -0.707f};
};

struct RoutePolyline {
    std::string id;
    uint32_t rgba = 0xFFD0F76B;
    float widthPx = 5.0f;
    std::vector<double> latLonPairs; // [lat0, lon0, lat1, lon1, ...]
};

struct MarkerItem {
    std::string id;
    double lat = 0.0;
    double lon = 0.0;
    double altOffsetMeters = 0.0;
    float widthPx = 40.f;
    float heightPx = 40.f;
    float anchorX = 0.5f;
    float anchorY = 1.0f;
    float rotationRad = 0.f;
    uint32_t tintRgba = 0xFFFFFFFF;
    uint64_t textureKey = 0;
    // 0: ordinary, positive: selected with motion, negative: selected static; magnitude is cssScale.
    float selectedCssScale = 0.f;
};

struct PendingTileUpload {
    TileKind kind;
    TileKey key;
    uint32_t width = 0;
    uint32_t height = 0;
    std::vector<uint8_t> rgbaBytes; // for Imagery / Label
    std::vector<float> demFloats;   // for DEM (R32_SFLOAT)
};

struct PendingSpriteUpload {
    uint64_t textureKey = 0;
    uint32_t width = 0;
    uint32_t height = 0;
    std::vector<uint8_t> rgbaBytes;
};

struct FrameStats {
    uint64_t frameCount = 0;
    float lastFrameMs = 0.f;
    float avgFps = 0.f;
    uint32_t visibleTiles = 0;
    uint32_t imageryCacheCount = 0;
    uint32_t demCacheCount = 0;
    bool vulkanReady = false;
};

struct GpuTexture {
    VkImage image = VK_NULL_HANDLE;
    VkDeviceMemory memory = VK_NULL_HANDLE;
    VkImageView view = VK_NULL_HANDLE;
    uint32_t width = 0;
    uint32_t height = 0;
    uint32_t mipLevels = 1;
    uint64_t lastUsedFrame = 0;
    double uploadedAtSec = 0.0;
};

struct DeferredDestroy {
    uint64_t retireFrame = 0;
    VkImage image = VK_NULL_HANDLE;
    VkImageView view = VK_NULL_HANDLE;
    VkDeviceMemory memory = VK_NULL_HANDLE;
    VkBuffer buffer = VK_NULL_HANDLE;
};

class VulkanRenderer {
public:
    VulkanRenderer();
    ~VulkanRenderer();

    bool initializeCore();
    void setSurface(ANativeWindow* window, int width, int height, double density);
    void resizeSurface(int width, int height, double density);
    void pause();
    void resume();
    void shutdown();

    void requestRender();

    // Thread-safe state setters called from Kotlin/UI thread
    void setFlightTarget(const CameraState& target);
    void setCamera(const CameraState& state);
    CameraState getCamera() const;
    void zoomBy(double deltaZoom);
    void resetNorth();

    void onTouchDown(int pointerCount, float x0, float y0, float x1, float y1);
    void onTouchMove(int pointerCount, float x0, float y0, float x1, float y1);
    void onTouchUp(int remainingPointers);
    void cancelGestures();

    bool project(double lat, double lon, double alt, double& outX, double& outY) const;
    bool unproject(double screenX, double screenY, double& outLat, double& outLon, double& outAlt) const;
    double getElevation(double lat, double lon) const;
    void getWorldWindMvp(double outMvp16[16], int& outW, int& outH) const;

    void setRenderSettings(const RenderSettings& settings);
    void setCelestial(const CelestialState& celestial);

    // Streaming tiles
    void enqueueImageryTile(int z, int x, int y, int width, int height, std::vector<uint8_t>&& rgba, bool overview);
    void enqueueLabelTile(int z, int x, int y, int width, int height, std::vector<uint8_t>&& rgba);
    void enqueueDemTile(int z, int x, int y, int size, std::vector<float>&& floats);
    void clearImageryAndLabels();
    std::vector<TileRequest> pollTileRequests(size_t maxCount);

    // Overlays: glowing routes, textured billboards, and NASA Black Marble night city lights
    void setRoutes(std::vector<RoutePolyline>&& routes);
    void uploadSpriteTexture(uint64_t textureKey, int width, int height, std::vector<uint8_t>&& rgba);
    void uploadNightLightsTexture(int width, int height, std::vector<uint8_t>&& rgba);
    void setMarkers(std::vector<MarkerItem>&& markers);
    std::vector<std::string> pickMarkers(float x, float y, float radiusPx) const;
    std::vector<std::string> pickRect(float left, float top, float right, float bottom) const;

    FrameStats getStats() const;

private:
    static constexpr uint32_t kMaxFramesInFlight = 2;
    static constexpr uint32_t kGridDim = 49; // 49x49 high-precision CDLOD vertices (2.2x sharper 3D alpine ridges on Adreno/Mali)
    static constexpr VkDeviceSize kFrameUploadStagingSize = 8 * 1024 * 1024; // 8 MB async per-frame staging ring (up to 32 tiles/frame!)

    struct FrameSync {
        VkCommandBuffer cmd = VK_NULL_HANDLE;
        VkSemaphore imageAvailable = VK_NULL_HANDLE;
        VkSemaphore renderFinished = VK_NULL_HANDLE;
        VkFence inFlight = VK_NULL_HANDLE;
        VkBuffer uboBuffer = VK_NULL_HANDLE;
        VkDeviceMemory uboMemory = VK_NULL_HANDLE;
        void* uboMapped = nullptr;
        VkBuffer uploadBuf = VK_NULL_HANDLE;
        VkDeviceMemory uploadMem = VK_NULL_HANDLE;
        void* uploadMapped = nullptr;
        VkDescriptorSet sceneDescSet = VK_NULL_HANDLE;
        VkDescriptorPool tileDescPool = VK_NULL_HANDLE;
        VkBuffer routeVbo = VK_NULL_HANDLE;
        VkDeviceMemory routeVboMem = VK_NULL_HANDLE;
        void* routeVboMapped = nullptr;
        size_t routeVboCapacity = 0;
    };

    void renderThreadMain();
    bool createSurfaceAndSwapchain(ANativeWindow* window, int w, int h);
    void destroySwapchain();
    bool createHdrTargets();
    void destroyHdrTargets();
    bool createRenderPasses();
    bool createPipelines();
    void destroyPipelines();
    bool createStaticTerrainGrid();
    bool createDefaultTextures();
    bool createFrameSyncObjects();
    void destroyFrameSyncObjects();

    bool drawFrame();
    void drainPendingUploads(double budgetMs);
    void recordPendingUploads(VkCommandBuffer cmd, FrameSync& f, size_t maxTiles);
    bool recordRgbaUpload(VkCommandBuffer cmd, FrameSync& f, VkDeviceSize& stagingOffset,
                          const uint8_t* pixels, uint32_t w, uint32_t h, bool genMipmaps, GpuTexture& out);
    bool recordR32fUpload(VkCommandBuffer cmd, FrameSync& f, VkDeviceSize& stagingOffset,
                          const float* pixels, uint32_t size, GpuTexture& out);
    void processDeferredDestroys(bool forceAll);

    // Vulkan helpers
    uint32_t findMemoryType(uint32_t typeBits, VkMemoryPropertyFlags props) const;
    bool createBuffer(VkDeviceSize size, VkBufferUsageFlags usage, VkMemoryPropertyFlags props, VkBuffer& buf, VkDeviceMemory& mem);
    VkCommandBuffer beginOneShotCmd();
    void endOneShotCmd(VkCommandBuffer cmd);
    bool uploadRgbaTexture(const uint8_t* pixels, uint32_t w, uint32_t h, bool genMipmaps, GpuTexture& out);
    bool uploadR32fTexture(const float* pixels, uint32_t size, GpuTexture& out);
    void retireTexture(GpuTexture& tex);
    void evictTextureCache(std::unordered_map<TileKey, GpuTexture, TileKeyHash>& cache, size_t maxEntries);

    // Vulkan core handles
    VkInstance instance_ = VK_NULL_HANDLE;
    VkPhysicalDevice physDevice_ = VK_NULL_HANDLE;
    VkDevice device_ = VK_NULL_HANDLE;
    VkQueue graphicsQueue_ = VK_NULL_HANDLE;
    uint32_t graphicsQueueFamily_ = 0;
    bool supportsAnisotropy_ = false;
    float maxAnisotropy_ = 1.0f;
    bool supportsBlitRgba_ = false;

    VkCommandPool cmdPool_ = VK_NULL_HANDLE;
    VkDescriptorPool staticDescPool_ = VK_NULL_HANDLE;

    VkSurfaceKHR surface_ = VK_NULL_HANDLE;
    VkSwapchainKHR swapchain_ = VK_NULL_HANDLE;
    VkFormat swapchainFormat_ = VK_FORMAT_R8G8B8A8_UNORM;
    VkExtent2D swapchainExtent_ = {0, 0};
    VkSurfaceTransformFlagBitsKHR surfaceTransform_ = VK_SURFACE_TRANSFORM_IDENTITY_BIT_KHR;
    std::vector<VkImage> swapchainImages_;
    std::vector<VkImageView> swapchainViews_;
    std::vector<VkFramebuffer> swapchainFramebuffers_;

    // HDR offscreen color + Reversed-Z D32_SFLOAT depth
    VkFormat hdrColorFormat_ = VK_FORMAT_R16G16B16A16_SFLOAT;
    VkFormat depthFormat_ = VK_FORMAT_D32_SFLOAT;
    VkImage hdrColorImage_ = VK_NULL_HANDLE;
    VkDeviceMemory hdrColorMem_ = VK_NULL_HANDLE;
    VkImageView hdrColorView_ = VK_NULL_HANDLE;
    VkImage depthImage_ = VK_NULL_HANDLE;
    VkDeviceMemory depthMem_ = VK_NULL_HANDLE;
    VkImageView depthView_ = VK_NULL_HANDLE;
    VkFramebuffer hdrFramebuffer_ = VK_NULL_HANDLE;

    VkRenderPass hdrRenderPass_ = VK_NULL_HANDLE;
    VkRenderPass swapchainRenderPass_ = VK_NULL_HANDLE;

    // Samplers
    VkSampler imagerySampler_ = VK_NULL_HANDLE; // Linear + Mipmap + AF8X
    VkSampler demSampler_ = VK_NULL_HANDLE;     // Nearest (guaranteed spec on R32_SFLOAT + shader Bicubic!)
    VkSampler postSampler_ = VK_NULL_HANDLE;    // Linear clamp
    VkSampler nightSampler_ = VK_NULL_HANDLE;   // Linear Repeat-U / Clamp-V for equirectangular night lights

    // Descriptor layouts & pipelines
    VkDescriptorSetLayout sceneSetLayout_ = VK_NULL_HANDLE;
    VkDescriptorSetLayout tileSetLayout_ = VK_NULL_HANDLE;
    VkDescriptorSetLayout spriteSetLayout_ = VK_NULL_HANDLE;
    VkDescriptorSetLayout postSetLayout_ = VK_NULL_HANDLE;
    VkDescriptorSet postDescSet_ = VK_NULL_HANDLE;

    VkPipelineLayout skyPipeLayout_ = VK_NULL_HANDLE;
    VkPipeline skyPipeline_ = VK_NULL_HANDLE;

    VkPipelineLayout terrainPipeLayout_ = VK_NULL_HANDLE;
    VkPipeline terrainPipeline_ = VK_NULL_HANDLE;

    VkPipelineLayout glowLinePipeLayout_ = VK_NULL_HANDLE;
    VkPipeline glowLinePipeline_ = VK_NULL_HANDLE;

    VkPipelineLayout billboardPipeLayout_ = VK_NULL_HANDLE;
    VkPipeline billboardPipeline_ = VK_NULL_HANDLE;

    VkPipelineLayout postPipeLayout_ = VK_NULL_HANDLE;
    VkPipeline postPipeline_ = VK_NULL_HANDLE;

    // Shared CDLOD 65x65 grid + skirt mesh
    VkBuffer gridVbo_ = VK_NULL_HANDLE;
    VkDeviceMemory gridVboMem_ = VK_NULL_HANDLE;
    VkBuffer gridIbo_ = VK_NULL_HANDLE;
    VkDeviceMemory gridIboMem_ = VK_NULL_HANDLE;
    uint32_t gridIndexCount_ = 0;

    // Reusable staging buffer (12 MB — supports 2048x1024 RGBA NASA Black Marble night lights!)
    VkBuffer stagingBuf_ = VK_NULL_HANDLE;
    VkDeviceMemory stagingMem_ = VK_NULL_HANDLE;
    void* stagingMapped_ = nullptr;
    static constexpr VkDeviceSize kStagingSize = 12 * 1024 * 1024;

    // Fallback 1x1 textures & global NASA Black Marble night lights texture
    GpuTexture defaultWhiteTex_{};
    GpuTexture defaultTransparentTex_{};
    GpuTexture defaultDemZeroTex_{};
    GpuTexture nightLightsTex_{};
    bool hasPendingNightLights_ = false;
    PendingSpriteUpload pendingNightLights_{};

    // Frame synchronization
    FrameSync frames_[kMaxFramesInFlight]{};
    uint32_t frameSlot_ = 0;
    uint64_t frameCounter_ = 0;

    // GPU Texture caches (owned by render thread)
    std::unordered_map<TileKey, GpuTexture, TileKeyHash> overviewCache_;
    std::unordered_map<TileKey, GpuTexture, TileKeyHash> imageryCache_;
    std::unordered_map<TileKey, GpuTexture, TileKeyHash> labelCache_;
    std::unordered_map<TileKey, GpuTexture, TileKeyHash> demCache_;
    std::unordered_map<uint64_t, GpuTexture> spriteCache_;
    std::vector<DeferredDestroy> pendingDestroys_;

    // Threading & lifecycle
    std::thread renderThread_;
    mutable std::mutex stateMutex_;
    std::condition_variable wakeCv_;
    bool running_ = false;
    bool paused_ = false;
    bool needsRedraw_ = true;
    bool surfaceChanged_ = false;
    bool clearImageryRequested_ = false;
    ANativeWindow* pendingWindow_ = nullptr;
    ANativeWindow* activeWindow_ = nullptr;
    int pendingWidth_ = 0;
    int pendingHeight_ = 0;
    double pendingDensity_ = 3.0;

    // Scene state (protected by stateMutex_)
    GeoCamera camera_;
    TileSystem tileSystem_;
    RenderSettings settings_{};
    CelestialState celestial_{};
    std::vector<RoutePolyline> routes_;
    std::vector<MarkerItem> markers_;
    std::chrono::steady_clock::time_point markerMotionStart_{};
    std::deque<PendingTileUpload> pendingTileUploads_;
    std::deque<PendingSpriteUpload> pendingSpriteUploads_;
    std::vector<TileRequest> pendingRequests_;
    CameraState flightTarget_{};
    uint64_t flightRevision_ = 0;
    bool flying_ = false;
    // Render-thread only, recalculated once per new flight.
    uint64_t plannedFlight_ = 0;
    std::vector<VisibleTile> landingTiles_;
    CameraMatrices lastMatrices_{};
    // Render-thread-only motion sample for bounded short-pan prefetch.
    Vec3d previousPanLookAt_{};
    std::chrono::steady_clock::time_point previousPanSample_{};
    bool hasPreviousPanSample_ = false;
    double previousPanRange_ = 0.0;
    uint64_t panPrefetchFrame_ = 0;
    std::vector<TileKey> panFringe_;

    // Timing & stats
    std::chrono::steady_clock::time_point startTime_;
    std::chrono::steady_clock::time_point lastTouchTime_;
    std::atomic<bool> vulkanReady_{false};
    mutable std::mutex statsMutex_;
    FrameStats stats_{};
};

} // namespace shantu::vk
