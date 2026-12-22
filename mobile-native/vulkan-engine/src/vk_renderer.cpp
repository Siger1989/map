#include "vk_renderer.h"
#include "screen_rect_geometry.h"
#include "tile_transition.h"
#include "imagery_policy.h"
#include "generated_shaders.h"

#include <android/log.h>
#include <algorithm>
#include <cmath>
#include <cstring>

#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, "ShantuVulkan", __VA_ARGS__)
#define LOGW(...) __android_log_print(ANDROID_LOG_WARN, "ShantuVulkan", __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, "ShantuVulkan", __VA_ARGS__)

namespace shantu::vk {

namespace {

struct alignas(16) SceneUBO {
    Mat4f viewProjRte;
    Mat4f invViewProjRte;
    Vec4f eyeEcefHi;
    Vec4f eyeEcefLo;
    Vec4f sunDirAndElev;
    Vec4f moonDirAndPhase;
    Vec4f localUpAndTime;
    Vec4f viewportAndMode;
    Vec4f contourParams;
    Vec4f visualParams;
};

struct TilePC {
    Vec4f mercBounds;
    Vec4f imgUvRect;
    Vec4f parentUvRect;
    Vec4f demUvRect;
    Vec4f labelUvRect;
    Vec4f tileParams;
    Vec4f demParams;
    Vec4f centerRteArc;
};

struct BillboardPC {
    Vec4f rtePosAndRot;
    Vec4f sizeAndAnchor;
    Vec4f tintColor;
};

struct PostPC {
    Vec4f texelAndStrength;
    Vec4f preTransformRow0;
    Vec4f preTransformRow1;
};

struct GlowLineVertex {
    Vec3f pos;
    Vec3f nextPos;
    Vec4f color;
    Vec2f sideWidth;
};

static_assert(sizeof(TilePC) == 128, "TilePC must stay <= 128 bytes");
static_assert(sizeof(BillboardPC) == 48, "BillboardPC must stay <= 128 bytes");
static_assert(sizeof(PostPC) == 48, "PostPC must stay <= 128 bytes");

VkShaderModule createShaderModule(VkDevice device, const uint32_t* words, size_t byteSize) {
    VkShaderModuleCreateInfo ci{VK_STRUCTURE_TYPE_SHADER_MODULE_CREATE_INFO};
    ci.codeSize = byteSize;
    ci.pCode = words;
    VkShaderModule mod = VK_NULL_HANDLE;
    if (vkCreateShaderModule(device, &ci, nullptr, &mod) != VK_SUCCESS) {
        return VK_NULL_HANDLE;
    }
    return mod;
}

Vec4f unpackArgbToRgba(uint32_t argb) {
    float a = static_cast<float>((argb >> 24) & 0xFF) / 255.0f;
    float r = static_cast<float>((argb >> 16) & 0xFF) / 255.0f;
    float g = static_cast<float>((argb >> 8) & 0xFF) / 255.0f;
    float b = static_cast<float>(argb & 0xFF) / 255.0f;
    return {r, g, b, a};
}

void cmdTransitionImage(
    VkCommandBuffer cmd,
    VkImage image,
    VkImageLayout oldLayout,
    VkImageLayout newLayout,
    uint32_t mipLevels,
    VkImageAspectFlags aspect = VK_IMAGE_ASPECT_COLOR_BIT) {
    VkImageMemoryBarrier barrier{VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER};
    barrier.oldLayout = oldLayout;
    barrier.newLayout = newLayout;
    barrier.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    barrier.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    barrier.image = image;
    barrier.subresourceRange.aspectMask = aspect;
    barrier.subresourceRange.baseMipLevel = 0;
    barrier.subresourceRange.levelCount = mipLevels;
    barrier.subresourceRange.baseArrayLayer = 0;
    barrier.subresourceRange.layerCount = 1;

    VkPipelineStageFlags srcStage = VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT;
    VkPipelineStageFlags dstStage = VK_PIPELINE_STAGE_BOTTOM_OF_PIPE_BIT;

    if (oldLayout == VK_IMAGE_LAYOUT_UNDEFINED && newLayout == VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL) {
        barrier.srcAccessMask = 0;
        barrier.dstAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
        srcStage = VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT;
        dstStage = VK_PIPELINE_STAGE_TRANSFER_BIT;
    } else if (oldLayout == VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL && newLayout == VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL) {
        barrier.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
        barrier.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
        srcStage = VK_PIPELINE_STAGE_TRANSFER_BIT;
        dstStage = VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT | VK_PIPELINE_STAGE_VERTEX_SHADER_BIT;
    } else {
        barrier.srcAccessMask = VK_ACCESS_MEMORY_WRITE_BIT;
        barrier.dstAccessMask = VK_ACCESS_MEMORY_READ_BIT | VK_ACCESS_MEMORY_WRITE_BIT;
        srcStage = VK_PIPELINE_STAGE_ALL_COMMANDS_BIT;
        dstStage = VK_PIPELINE_STAGE_ALL_COMMANDS_BIT;
    }

    vkCmdPipelineBarrier(cmd, srcStage, dstStage, 0, 0, nullptr, 0, nullptr, 1, &barrier);
}

} // namespace

VulkanRenderer::VulkanRenderer() {
    startTime_ = std::chrono::steady_clock::now();
    lastTouchTime_ = startTime_;
}

VulkanRenderer::~VulkanRenderer() {
    shutdown();
}

bool VulkanRenderer::initializeCore() {
    if (instance_ != VK_NULL_HANDLE) return true;

    VkApplicationInfo appInfo{VK_STRUCTURE_TYPE_APPLICATION_INFO};
    appInfo.pApplicationName = "ShantuVulkanMap";
    appInfo.applicationVersion = VK_MAKE_VERSION(1, 0, 0);
    appInfo.pEngineName = "ShantuGL-Vulkan";
    appInfo.engineVersion = VK_MAKE_VERSION(1, 0, 0);
    appInfo.apiVersion = VK_API_VERSION_1_1;

    const char* instanceExts[] = {
        VK_KHR_SURFACE_EXTENSION_NAME,
        VK_KHR_ANDROID_SURFACE_EXTENSION_NAME,
    };

    VkInstanceCreateInfo instCi{VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO};
    instCi.pApplicationInfo = &appInfo;
    instCi.enabledExtensionCount = 2;
    instCi.ppEnabledExtensionNames = instanceExts;

    VkResult res = vkCreateInstance(&instCi, nullptr, &instance_);
    if (res != VK_SUCCESS) {
        // Fallback to Vulkan 1.0 API version if device only exposes 1.0
        appInfo.apiVersion = VK_API_VERSION_1_0;
        res = vkCreateInstance(&instCi, nullptr, &instance_);
        if (res != VK_SUCCESS) {
            LOGE("vkCreateInstance failed: %d", res);
            return false;
        }
    }

    uint32_t gpuCount = 0;
    vkEnumeratePhysicalDevices(instance_, &gpuCount, nullptr);
    if (gpuCount == 0) {
        LOGE("No Vulkan physical devices available");
        return false;
    }
    std::vector<VkPhysicalDevice> gpus(gpuCount);
    vkEnumeratePhysicalDevices(instance_, &gpuCount, gpus.data());

    for (auto gpu : gpus) {
        uint32_t qCount = 0;
        vkGetPhysicalDeviceQueueFamilyProperties(gpu, &qCount, nullptr);
        std::vector<VkQueueFamilyProperties> qProps(qCount);
        vkGetPhysicalDeviceQueueFamilyProperties(gpu, &qCount, qProps.data());
        for (uint32_t i = 0; i < qCount; ++i) {
            if (qProps[i].queueFlags & VK_QUEUE_GRAPHICS_BIT) {
                physDevice_ = gpu;
                graphicsQueueFamily_ = i;
                break;
            }
        }
        if (physDevice_ != VK_NULL_HANDLE) break;
    }
    if (physDevice_ == VK_NULL_HANDLE) {
        LOGE("No Vulkan graphics queue family found");
        return false;
    }

    VkPhysicalDeviceProperties props{};
    vkGetPhysicalDeviceProperties(physDevice_, &props);
    VkPhysicalDeviceFeatures availFeatures{};
    vkGetPhysicalDeviceFeatures(physDevice_, &availFeatures);
    supportsAnisotropy_ = (availFeatures.samplerAnisotropy == VK_TRUE);
    maxAnisotropy_ = supportsAnisotropy_ ? std::min(8.0f, props.limits.maxSamplerAnisotropy) : 1.0f;
    LOGI("Vulkan GPU: %s (API %u.%u.%u, AF=%.1fx)",
         props.deviceName,
         VK_VERSION_MAJOR(props.apiVersion),
         VK_VERSION_MINOR(props.apiVersion),
         VK_VERSION_PATCH(props.apiVersion),
         maxAnisotropy_);

    // Check format capabilities
    VkFormatProperties rgbaProps{};
    vkGetPhysicalDeviceFormatProperties(physDevice_, VK_FORMAT_R8G8B8A8_UNORM, &rgbaProps);
    supportsBlitRgba_ = ((rgbaProps.optimalTilingFeatures & VK_FORMAT_FEATURE_BLIT_SRC_BIT) != 0) &&
                        ((rgbaProps.optimalTilingFeatures & VK_FORMAT_FEATURE_BLIT_DST_BIT) != 0) &&
                        ((rgbaProps.optimalTilingFeatures & VK_FORMAT_FEATURE_SAMPLED_IMAGE_FILTER_LINEAR_BIT) != 0);

    VkFormatProperties hdrProps{};
    vkGetPhysicalDeviceFormatProperties(physDevice_, VK_FORMAT_R16G16B16A16_SFLOAT, &hdrProps);
    bool hdrOk = ((hdrProps.optimalTilingFeatures & VK_FORMAT_FEATURE_COLOR_ATTACHMENT_BIT) != 0) &&
                 ((hdrProps.optimalTilingFeatures & VK_FORMAT_FEATURE_SAMPLED_IMAGE_FILTER_LINEAR_BIT) != 0);
    hdrColorFormat_ = hdrOk ? VK_FORMAT_R16G16B16A16_SFLOAT : VK_FORMAT_R8G8B8A8_UNORM;

    VkFormatProperties d32Props{};
    vkGetPhysicalDeviceFormatProperties(physDevice_, VK_FORMAT_D32_SFLOAT, &d32Props);
    if (d32Props.optimalTilingFeatures & VK_FORMAT_FEATURE_DEPTH_STENCIL_ATTACHMENT_BIT) {
        depthFormat_ = VK_FORMAT_D32_SFLOAT;
    } else {
        VkFormatProperties d24Props{};
        vkGetPhysicalDeviceFormatProperties(physDevice_, VK_FORMAT_D24_UNORM_S8_UINT, &d24Props);
        depthFormat_ = (d24Props.optimalTilingFeatures & VK_FORMAT_FEATURE_DEPTH_STENCIL_ATTACHMENT_BIT)
                           ? VK_FORMAT_D24_UNORM_S8_UINT
                           : VK_FORMAT_D16_UNORM;
    }

    float qPriority = 1.0f;
    VkDeviceQueueCreateInfo qCi{VK_STRUCTURE_TYPE_DEVICE_QUEUE_CREATE_INFO};
    qCi.queueFamilyIndex = graphicsQueueFamily_;
    qCi.queueCount = 1;
    qCi.pQueuePriorities = &qPriority;

    VkPhysicalDeviceFeatures enabledFeatures{};
    if (supportsAnisotropy_) enabledFeatures.samplerAnisotropy = VK_TRUE;

    const char* devExts[] = {VK_KHR_SWAPCHAIN_EXTENSION_NAME};
    VkDeviceCreateInfo devCi{VK_STRUCTURE_TYPE_DEVICE_CREATE_INFO};
    devCi.queueCreateInfoCount = 1;
    devCi.pQueueCreateInfos = &qCi;
    devCi.enabledExtensionCount = 1;
    devCi.ppEnabledExtensionNames = devExts;
    devCi.pEnabledFeatures = &enabledFeatures;

    res = vkCreateDevice(physDevice_, &devCi, nullptr, &device_);
    if (res != VK_SUCCESS) {
        LOGE("vkCreateDevice failed: %d", res);
        return false;
    }
    vkGetDeviceQueue(device_, graphicsQueueFamily_, 0, &graphicsQueue_);

    // Command pool
    VkCommandPoolCreateInfo poolCi{VK_STRUCTURE_TYPE_COMMAND_POOL_CREATE_INFO};
    poolCi.queueFamilyIndex = graphicsQueueFamily_;
    poolCi.flags = VK_COMMAND_POOL_CREATE_RESET_COMMAND_BUFFER_BIT;
    if (vkCreateCommandPool(device_, &poolCi, nullptr, &cmdPool_) != VK_SUCCESS) return false;

    // Static descriptor pool (for Scene UBOs + Postprocess sampler)
    VkDescriptorPoolSize poolSizes[] = {
        {VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, 16},
        {VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER, 32},
    };
    VkDescriptorPoolCreateInfo dpCi{VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO};
    dpCi.maxSets = 32;
    dpCi.poolSizeCount = 2;
    dpCi.pPoolSizes = poolSizes;
    if (vkCreateDescriptorPool(device_, &dpCi, nullptr, &staticDescPool_) != VK_SUCCESS) return false;

    // Samplers
    {
        VkSamplerCreateInfo sCi{VK_STRUCTURE_TYPE_SAMPLER_CREATE_INFO};
        sCi.magFilter = VK_FILTER_LINEAR;
        sCi.minFilter = VK_FILTER_LINEAR;
        sCi.mipmapMode = VK_SAMPLER_MIPMAP_MODE_LINEAR;
        sCi.addressModeU = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeV = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeW = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.anisotropyEnable = supportsAnisotropy_ ? VK_TRUE : VK_FALSE;
        sCi.maxAnisotropy = maxAnisotropy_;
        sCi.mipLodBias = -0.65f; // Razor-sharp oblique satellite imagery without postprocess CAS overhead!
        sCi.maxLod = 12.0f;
        if (vkCreateSampler(device_, &sCi, nullptr, &imagerySampler_) != VK_SUCCESS) return false;
    }
    {
        // NEAREST sampler for R32_SFLOAT DEM -> 100% spec guaranteed on all Android GPUs (Bicubic done in GLSL via texelFetch!)
        VkSamplerCreateInfo sCi{VK_STRUCTURE_TYPE_SAMPLER_CREATE_INFO};
        sCi.magFilter = VK_FILTER_NEAREST;
        sCi.minFilter = VK_FILTER_NEAREST;
        sCi.mipmapMode = VK_SAMPLER_MIPMAP_MODE_NEAREST;
        sCi.addressModeU = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeV = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeW = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        if (vkCreateSampler(device_, &sCi, nullptr, &demSampler_) != VK_SUCCESS) return false;
    }
    {
        VkSamplerCreateInfo sCi{VK_STRUCTURE_TYPE_SAMPLER_CREATE_INFO};
        sCi.magFilter = VK_FILTER_LINEAR;
        sCi.minFilter = VK_FILTER_LINEAR;
        sCi.mipmapMode = VK_SAMPLER_MIPMAP_MODE_NEAREST;
        sCi.addressModeU = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeV = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeW = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        if (vkCreateSampler(device_, &sCi, nullptr, &postSampler_) != VK_SUCCESS) return false;
    }
    {
        // Equirectangular night lights sampler: wraps seamlessly around 360 deg longitude
        VkSamplerCreateInfo sCi{VK_STRUCTURE_TYPE_SAMPLER_CREATE_INFO};
        sCi.magFilter = VK_FILTER_LINEAR;
        sCi.minFilter = VK_FILTER_LINEAR;
        sCi.mipmapMode = VK_SAMPLER_MIPMAP_MODE_LINEAR;
        sCi.addressModeU = VK_SAMPLER_ADDRESS_MODE_REPEAT;
        sCi.addressModeV = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.addressModeW = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
        sCi.maxLod = 10.0f;
        if (vkCreateSampler(device_, &sCi, nullptr, &nightSampler_) != VK_SUCCESS) return false;
    }

    // Reusable 4 MB staging buffer
    if (!createBuffer(kStagingSize, VK_BUFFER_USAGE_TRANSFER_SRC_BIT,
                      VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT,
                      stagingBuf_, stagingMem_)) {
        LOGE("Failed to allocate Vulkan staging buffer");
        return false;
    }
    vkMapMemory(device_, stagingMem_, 0, kStagingSize, 0, &stagingMapped_);

    // Descriptor set layouts
    {
        VkDescriptorSetLayoutBinding b[2]{};
        b[0].binding = 0;
        b[0].descriptorType = VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER;
        b[0].descriptorCount = 1;
        b[0].stageFlags = VK_SHADER_STAGE_VERTEX_BIT | VK_SHADER_STAGE_FRAGMENT_BIT;
        b[1].binding = 1;
        b[1].descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
        b[1].descriptorCount = 1;
        b[1].stageFlags = VK_SHADER_STAGE_FRAGMENT_BIT;
        VkDescriptorSetLayoutCreateInfo ci{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO};
        ci.bindingCount = 2;
        ci.pBindings = b;
        if (vkCreateDescriptorSetLayout(device_, &ci, nullptr, &sceneSetLayout_) != VK_SUCCESS) return false;
    }
    {
        VkDescriptorSetLayoutBinding b[4]{};
        for (uint32_t i = 0; i < 4; ++i) {
            b[i].binding = i;
            b[i].descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
            b[i].descriptorCount = 1;
            b[i].stageFlags = (i == 3) ? (VK_SHADER_STAGE_VERTEX_BIT | VK_SHADER_STAGE_FRAGMENT_BIT)
                                       : VK_SHADER_STAGE_FRAGMENT_BIT;
        }
        VkDescriptorSetLayoutCreateInfo ci{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO};
        ci.bindingCount = 4;
        ci.pBindings = b;
        if (vkCreateDescriptorSetLayout(device_, &ci, nullptr, &tileSetLayout_) != VK_SUCCESS) return false;
    }
    {
        VkDescriptorSetLayoutBinding b{};
        b.binding = 0;
        b.descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
        b.descriptorCount = 1;
        b.stageFlags = VK_SHADER_STAGE_FRAGMENT_BIT;
        VkDescriptorSetLayoutCreateInfo ci{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO};
        ci.bindingCount = 1;
        ci.pBindings = &b;
        if (vkCreateDescriptorSetLayout(device_, &ci, nullptr, &spriteSetLayout_) != VK_SUCCESS) return false;
        if (vkCreateDescriptorSetLayout(device_, &ci, nullptr, &postSetLayout_) != VK_SUCCESS) return false;
    }

    // Allocate postprocess descriptor set
    {
        VkDescriptorSetAllocateInfo ai{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO};
        ai.descriptorPool = staticDescPool_;
        ai.descriptorSetCount = 1;
        ai.pSetLayouts = &postSetLayout_;
        if (vkAllocateDescriptorSets(device_, &ai, &postDescSet_) != VK_SUCCESS) return false;
    }

    if (!createStaticTerrainGrid()) return false;
    if (!createDefaultTextures()) return false;
    if (!createFrameSyncObjects()) return false;

    vulkanReady_.store(true);
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        running_ = true;
    }
    renderThread_ = std::thread(&VulkanRenderer::renderThreadMain, this);
    LOGI("ShantuVulkan core initialized successfully");
    return true;
}

uint32_t VulkanRenderer::findMemoryType(uint32_t typeBits, VkMemoryPropertyFlags props) const {
    VkPhysicalDeviceMemoryProperties memProps{};
    vkGetPhysicalDeviceMemoryProperties(physDevice_, &memProps);
    for (uint32_t i = 0; i < memProps.memoryTypeCount; ++i) {
        if ((typeBits & (1u << i)) && ((memProps.memoryTypes[i].propertyFlags & props) == props)) {
            return i;
        }
    }
    return 0;
}

bool VulkanRenderer::createBuffer(
    VkDeviceSize size,
    VkBufferUsageFlags usage,
    VkMemoryPropertyFlags props,
    VkBuffer& buf,
    VkDeviceMemory& mem) {
    VkBufferCreateInfo ci{VK_STRUCTURE_TYPE_BUFFER_CREATE_INFO};
    ci.size = size;
    ci.usage = usage;
    ci.sharingMode = VK_SHARING_MODE_EXCLUSIVE;
    if (vkCreateBuffer(device_, &ci, nullptr, &buf) != VK_SUCCESS) return false;

    VkMemoryRequirements req{};
    vkGetBufferMemoryRequirements(device_, buf, &req);
    VkMemoryAllocateInfo ai{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO};
    ai.allocationSize = req.size;
    ai.memoryTypeIndex = findMemoryType(req.memoryTypeBits, props);
    if (vkAllocateMemory(device_, &ai, nullptr, &mem) != VK_SUCCESS) {
        vkDestroyBuffer(device_, buf, nullptr);
        buf = VK_NULL_HANDLE;
        return false;
    }
    vkBindBufferMemory(device_, buf, mem, 0);
    return true;
}

VkCommandBuffer VulkanRenderer::beginOneShotCmd() {
    VkCommandBufferAllocateInfo ai{VK_STRUCTURE_TYPE_COMMAND_BUFFER_ALLOCATE_INFO};
    ai.commandPool = cmdPool_;
    ai.level = VK_COMMAND_BUFFER_LEVEL_PRIMARY;
    ai.commandBufferCount = 1;
    VkCommandBuffer cmd = VK_NULL_HANDLE;
    vkAllocateCommandBuffers(device_, &ai, &cmd);
    VkCommandBufferBeginInfo bi{VK_STRUCTURE_TYPE_COMMAND_BUFFER_BEGIN_INFO};
    bi.flags = VK_COMMAND_BUFFER_USAGE_ONE_TIME_SUBMIT_BIT;
    vkBeginCommandBuffer(cmd, &bi);
    return cmd;
}

void VulkanRenderer::endOneShotCmd(VkCommandBuffer cmd) {
    vkEndCommandBuffer(cmd);
    VkSubmitInfo si{VK_STRUCTURE_TYPE_SUBMIT_INFO};
    si.commandBufferCount = 1;
    si.pCommandBuffers = &cmd;
    vkQueueSubmit(graphicsQueue_, 1, &si, VK_NULL_HANDLE);
    vkQueueWaitIdle(graphicsQueue_);
    vkFreeCommandBuffers(device_, cmdPool_, 1, &cmd);
}

bool VulkanRenderer::createStaticTerrainGrid() {
    // 65x65 interior grid + 4 edge skirts to hide any cracks between adjacent LOD levels
    const uint32_t N = kGridDim;
    std::vector<Vec3f> verts;
    std::vector<uint16_t> indices;
    verts.reserve(N * N + N * 4);
    indices.reserve((N - 1) * (N - 1) * 6 + (N - 1) * 4 * 6);

    for (uint32_t y = 0; y < N; ++y) {
        float v = static_cast<float>(y) / static_cast<float>(N - 1);
        for (uint32_t x = 0; x < N; ++x) {
            float u = static_cast<float>(x) / static_cast<float>(N - 1);
            verts.push_back({u, v, 0.0f});
        }
    }

    for (uint32_t y = 0; y < N - 1; ++y) {
        for (uint32_t x = 0; x < N - 1; ++x) {
            uint16_t i00 = static_cast<uint16_t>(y * N + x);
            uint16_t i10 = static_cast<uint16_t>(i00 + 1);
            uint16_t i01 = static_cast<uint16_t>(i00 + N);
            uint16_t i11 = static_cast<uint16_t>(i01 + 1);
            indices.push_back(i00); indices.push_back(i10); indices.push_back(i01);
            indices.push_back(i10); indices.push_back(i11); indices.push_back(i01);
        }
    }

    auto addSkirt = [&](const std::vector<uint16_t>& edgeIndices) {
        uint16_t skirtBase = static_cast<uint16_t>(verts.size());
        for (uint16_t idx : edgeIndices) {
            Vec3f p = verts[idx];
            p.z = 1.0f; // Skirt vertex flag
            verts.push_back(p);
        }
        for (size_t i = 0; i + 1 < edgeIndices.size(); ++i) {
            uint16_t a = edgeIndices[i];
            uint16_t b = edgeIndices[i + 1];
            uint16_t sa = static_cast<uint16_t>(skirtBase + i);
            uint16_t sb = static_cast<uint16_t>(skirtBase + i + 1);
            indices.push_back(a); indices.push_back(b); indices.push_back(sa);
            indices.push_back(b); indices.push_back(sb); indices.push_back(sa);
        }
    };

    std::vector<uint16_t> top(N), bottom(N), left(N), right(N);
    for (uint32_t i = 0; i < N; ++i) {
        top[i] = static_cast<uint16_t>(i);
        bottom[i] = static_cast<uint16_t>((N - 1) * N + i);
        left[i] = static_cast<uint16_t>(i * N);
        right[i] = static_cast<uint16_t>(i * N + (N - 1));
    }
    addSkirt(top);
    addSkirt(bottom);
    addSkirt(left);
    addSkirt(right);

    gridIndexCount_ = static_cast<uint32_t>(indices.size());

    VkDeviceSize vbSize = verts.size() * sizeof(Vec3f);
    VkDeviceSize ibSize = indices.size() * sizeof(uint16_t);
    if (!createBuffer(vbSize, VK_BUFFER_USAGE_VERTEX_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT,
                      VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT, gridVbo_, gridVboMem_)) return false;
    if (!createBuffer(ibSize, VK_BUFFER_USAGE_INDEX_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT,
                      VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT, gridIbo_, gridIboMem_)) return false;

    std::memcpy(stagingMapped_, verts.data(), vbSize);
    VkCommandBuffer cmd = beginOneShotCmd();
    VkBufferCopy copyVb{0, 0, vbSize};
    vkCmdCopyBuffer(cmd, stagingBuf_, gridVbo_, 1, &copyVb);
    endOneShotCmd(cmd);

    std::memcpy(stagingMapped_, indices.data(), ibSize);
    cmd = beginOneShotCmd();
    VkBufferCopy copyIb{0, 0, ibSize};
    vkCmdCopyBuffer(cmd, stagingBuf_, gridIbo_, 1, &copyIb);
    endOneShotCmd(cmd);

    return true;
}

bool VulkanRenderer::uploadRgbaTexture(const uint8_t* pixels, uint32_t w, uint32_t h, bool genMipmaps, GpuTexture& out) {
    VkDeviceSize byteSize = static_cast<VkDeviceSize>(w) * h * 4;
    if (!pixels || w == 0 || h == 0 || byteSize > kStagingSize) return false;

    uint32_t mips = (genMipmaps && supportsBlitRgba_ && w >= 4 && h >= 4)
                        ? static_cast<uint32_t>(std::floor(std::log2(std::max(w, h)))) + 1
                        : 1;

    VkImageCreateInfo ici{VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO};
    ici.imageType = VK_IMAGE_TYPE_2D;
    ici.format = VK_FORMAT_R8G8B8A8_UNORM;
    ici.extent = {w, h, 1};
    ici.mipLevels = mips;
    ici.arrayLayers = 1;
    ici.samples = VK_SAMPLE_COUNT_1_BIT;
    ici.tiling = VK_IMAGE_TILING_OPTIMAL;
    ici.usage = VK_IMAGE_USAGE_TRANSFER_DST_BIT | VK_IMAGE_USAGE_SAMPLED_BIT |
                (mips > 1 ? VK_IMAGE_USAGE_TRANSFER_SRC_BIT : 0);
    ici.sharingMode = VK_SHARING_MODE_EXCLUSIVE;
    ici.initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;

    if (vkCreateImage(device_, &ici, nullptr, &out.image) != VK_SUCCESS) return false;

    VkMemoryRequirements req{};
    vkGetImageMemoryRequirements(device_, out.image, &req);
    VkMemoryAllocateInfo ai{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO};
    ai.allocationSize = req.size;
    ai.memoryTypeIndex = findMemoryType(req.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
    if (vkAllocateMemory(device_, &ai, nullptr, &out.memory) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        out.image = VK_NULL_HANDLE;
        return false;
    }
    vkBindImageMemory(device_, out.image, out.memory, 0);

    std::memcpy(stagingMapped_, pixels, byteSize);

    VkCommandBuffer cmd = beginOneShotCmd();
    cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, mips);

    VkBufferImageCopy region{};
    region.imageSubresource.aspectMask = VK_IMAGE_ASPECT_COLOR_BIT;
    region.imageSubresource.mipLevel = 0;
    region.imageSubresource.layerCount = 1;
    region.imageExtent = {w, h, 1};
    vkCmdCopyBufferToImage(cmd, stagingBuf_, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &region);

    if (mips > 1) {
        int32_t mipW = static_cast<int32_t>(w);
        int32_t mipH = static_cast<int32_t>(h);
        VkImageMemoryBarrier bar{VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER};
        bar.image = out.image;
        bar.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
        bar.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
        bar.subresourceRange.aspectMask = VK_IMAGE_ASPECT_COLOR_BIT;
        bar.subresourceRange.layerCount = 1;
        bar.subresourceRange.levelCount = 1;

        for (uint32_t i = 1; i < mips; ++i) {
            bar.subresourceRange.baseMipLevel = i - 1;
            bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
            bar.newLayout = VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL;
            bar.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
            bar.dstAccessMask = VK_ACCESS_TRANSFER_READ_BIT;
            vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT,
                                 0, 0, nullptr, 0, nullptr, 1, &bar);

            int32_t nextW = std::max(1, mipW / 2);
            int32_t nextH = std::max(1, mipH / 2);
            VkImageBlit blit{};
            blit.srcOffsets[1] = {mipW, mipH, 1};
            blit.srcSubresource = {VK_IMAGE_ASPECT_COLOR_BIT, i - 1, 0, 1};
            blit.dstOffsets[1] = {nextW, nextH, 1};
            blit.dstSubresource = {VK_IMAGE_ASPECT_COLOR_BIT, i, 0, 1};
            vkCmdBlitImage(cmd, out.image, VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL,
                           out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &blit, VK_FILTER_LINEAR);

            bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL;
            bar.newLayout = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
            bar.srcAccessMask = VK_ACCESS_TRANSFER_READ_BIT;
            bar.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
            vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT,
                                 0, 0, nullptr, 0, nullptr, 1, &bar);
            mipW = nextW;
            mipH = nextH;
        }
        bar.subresourceRange.baseMipLevel = mips - 1;
        bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
        bar.newLayout = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
        bar.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
        bar.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
        vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT,
                             0, 0, nullptr, 0, nullptr, 1, &bar);
    } else {
        cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL, 1);
    }
    endOneShotCmd(cmd);

    VkImageViewCreateInfo vci{VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO};
    vci.image = out.image;
    vci.viewType = VK_IMAGE_VIEW_TYPE_2D;
    vci.format = VK_FORMAT_R8G8B8A8_UNORM;
    vci.subresourceRange = {VK_IMAGE_ASPECT_COLOR_BIT, 0, mips, 0, 1};
    if (vkCreateImageView(device_, &vci, nullptr, &out.view) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        vkFreeMemory(device_, out.memory, nullptr);
        out = {};
        return false;
    }

    out.width = w;
    out.height = h;
    out.mipLevels = mips;
    out.lastUsedFrame = frameCounter_;
    out.uploadedAtSec = std::chrono::duration<double>(std::chrono::steady_clock::now() - startTime_).count();
    return true;
}

bool VulkanRenderer::uploadR32fTexture(const float* pixels, uint32_t size, GpuTexture& out) {
    VkDeviceSize byteSize = static_cast<VkDeviceSize>(size) * size * sizeof(float);
    if (!pixels || size == 0 || byteSize > kStagingSize) return false;

    VkImageCreateInfo ici{VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO};
    ici.imageType = VK_IMAGE_TYPE_2D;
    ici.format = VK_FORMAT_R32_SFLOAT;
    ici.extent = {size, size, 1};
    ici.mipLevels = 1;
    ici.arrayLayers = 1;
    ici.samples = VK_SAMPLE_COUNT_1_BIT;
    ici.tiling = VK_IMAGE_TILING_OPTIMAL;
    ici.usage = VK_IMAGE_USAGE_TRANSFER_DST_BIT | VK_IMAGE_USAGE_SAMPLED_BIT;
    ici.sharingMode = VK_SHARING_MODE_EXCLUSIVE;
    ici.initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;

    if (vkCreateImage(device_, &ici, nullptr, &out.image) != VK_SUCCESS) return false;

    VkMemoryRequirements req{};
    vkGetImageMemoryRequirements(device_, out.image, &req);
    VkMemoryAllocateInfo ai{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO};
    ai.allocationSize = req.size;
    ai.memoryTypeIndex = findMemoryType(req.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
    if (vkAllocateMemory(device_, &ai, nullptr, &out.memory) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        out.image = VK_NULL_HANDLE;
        return false;
    }
    vkBindImageMemory(device_, out.image, out.memory, 0);

    std::memcpy(stagingMapped_, pixels, byteSize);

    VkCommandBuffer cmd = beginOneShotCmd();
    cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1);
    VkBufferImageCopy region{};
    region.imageSubresource = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 0, 1};
    region.imageExtent = {size, size, 1};
    vkCmdCopyBufferToImage(cmd, stagingBuf_, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &region);
    cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL, 1);
    endOneShotCmd(cmd);

    VkImageViewCreateInfo vci{VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO};
    vci.image = out.image;
    vci.viewType = VK_IMAGE_VIEW_TYPE_2D;
    vci.format = VK_FORMAT_R32_SFLOAT;
    vci.subresourceRange = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1};
    if (vkCreateImageView(device_, &vci, nullptr, &out.view) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        vkFreeMemory(device_, out.memory, nullptr);
        out = {};
        return false;
    }

    out.width = size;
    out.height = size;
    out.mipLevels = 1;
    out.lastUsedFrame = frameCounter_;
    out.uploadedAtSec = std::chrono::duration<double>(std::chrono::steady_clock::now() - startTime_).count();
    return true;
}

bool VulkanRenderer::createDefaultTextures() {
    uint8_t white[4] = {32, 59, 63, 255};
    uint8_t trans[4] = {0, 0, 0, 0};
    float zeroH = 0.0f;
    return uploadRgbaTexture(white, 1, 1, false, defaultWhiteTex_) &&
           uploadRgbaTexture(trans, 1, 1, false, defaultTransparentTex_) &&
           uploadR32fTexture(&zeroH, 1, defaultDemZeroTex_);
}

bool VulkanRenderer::createFrameSyncObjects() {
    for (uint32_t i = 0; i < kMaxFramesInFlight; ++i) {
        auto& f = frames_[i];
        VkCommandBufferAllocateInfo cbAi{VK_STRUCTURE_TYPE_COMMAND_BUFFER_ALLOCATE_INFO};
        cbAi.commandPool = cmdPool_;
        cbAi.level = VK_COMMAND_BUFFER_LEVEL_PRIMARY;
        cbAi.commandBufferCount = 1;
        if (vkAllocateCommandBuffers(device_, &cbAi, &f.cmd) != VK_SUCCESS) return false;

        VkSemaphoreCreateInfo sCi{VK_STRUCTURE_TYPE_SEMAPHORE_CREATE_INFO};
        if (vkCreateSemaphore(device_, &sCi, nullptr, &f.imageAvailable) != VK_SUCCESS) return false;
        if (vkCreateSemaphore(device_, &sCi, nullptr, &f.renderFinished) != VK_SUCCESS) return false;

        VkFenceCreateInfo fCi{VK_STRUCTURE_TYPE_FENCE_CREATE_INFO};
        fCi.flags = VK_FENCE_CREATE_SIGNALED_BIT;
        if (vkCreateFence(device_, &fCi, nullptr, &f.inFlight) != VK_SUCCESS) return false;

        if (!createBuffer(sizeof(SceneUBO), VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT,
                          VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT,
                          f.uboBuffer, f.uboMemory)) return false;
        vkMapMemory(device_, f.uboMemory, 0, sizeof(SceneUBO), 0, &f.uboMapped);

        // Per-frame 4 MB async transfer staging ring (eliminates vkQueueWaitIdle stalls completely!)
        if (!createBuffer(kFrameUploadStagingSize, VK_BUFFER_USAGE_TRANSFER_SRC_BIT,
                          VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT,
                          f.uploadBuf, f.uploadMem)) return false;
        vkMapMemory(device_, f.uploadMem, 0, kFrameUploadStagingSize, 0, &f.uploadMapped);

        VkDescriptorSetAllocateInfo dAi{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO};
        dAi.descriptorPool = staticDescPool_;
        dAi.descriptorSetCount = 1;
        dAi.pSetLayouts = &sceneSetLayout_;
        if (vkAllocateDescriptorSets(device_, &dAi, &f.sceneDescSet) != VK_SUCCESS) return false;

        VkDescriptorBufferInfo bi{f.uboBuffer, 0, sizeof(SceneUBO)};
        VkDescriptorImageInfo ni{nightSampler_, defaultTransparentTex_.view, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL};
        VkWriteDescriptorSet w[2]{};
        w[0].sType = VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET;
        w[0].dstSet = f.sceneDescSet;
        w[0].dstBinding = 0;
        w[0].descriptorCount = 1;
        w[0].descriptorType = VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER;
        w[0].pBufferInfo = &bi;
        w[1].sType = VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET;
        w[1].dstSet = f.sceneDescSet;
        w[1].dstBinding = 1;
        w[1].descriptorCount = 1;
        w[1].descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
        w[1].pImageInfo = &ni;
        vkUpdateDescriptorSets(device_, 2, w, 0, nullptr);

        // Per-frame resettable descriptor pool for up to 140 visible tiles + 500 billboards (zero fragmentation!)
        VkDescriptorPoolSize tSize{VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER, 4096};
        VkDescriptorPoolCreateInfo tpCi{VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO};
        tpCi.maxSets = 1024;
        tpCi.poolSizeCount = 1;
        tpCi.pPoolSizes = &tSize;
        if (vkCreateDescriptorPool(device_, &tpCi, nullptr, &f.tileDescPool) != VK_SUCCESS) return false;
    }
    return true;
}

void VulkanRenderer::destroyFrameSyncObjects() {
    for (uint32_t i = 0; i < kMaxFramesInFlight; ++i) {
        auto& f = frames_[i];
        if (f.routeVbo) {
            if (f.routeVboMapped) vkUnmapMemory(device_, f.routeVboMem);
            vkDestroyBuffer(device_, f.routeVbo, nullptr);
            vkFreeMemory(device_, f.routeVboMem, nullptr);
        }
        if (f.tileDescPool) vkDestroyDescriptorPool(device_, f.tileDescPool, nullptr);
        if (f.uploadBuf) {
            if (f.uploadMapped) vkUnmapMemory(device_, f.uploadMem);
            vkDestroyBuffer(device_, f.uploadBuf, nullptr);
            vkFreeMemory(device_, f.uploadMem, nullptr);
        }
        if (f.uboBuffer) {
            if (f.uboMapped) vkUnmapMemory(device_, f.uboMemory);
            vkDestroyBuffer(device_, f.uboBuffer, nullptr);
            vkFreeMemory(device_, f.uboMemory, nullptr);
        }
        if (f.inFlight) vkDestroyFence(device_, f.inFlight, nullptr);
        if (f.imageAvailable) vkDestroySemaphore(device_, f.imageAvailable, nullptr);
        if (f.renderFinished) vkDestroySemaphore(device_, f.renderFinished, nullptr);
        f = {};
    }
}

bool VulkanRenderer::createRenderPasses() {
    if (hdrRenderPass_ != VK_NULL_HANDLE) return true;

    // Single-Pass Direct Swapchain + On-Chip Reversed-Z Depth (saves ~52 MB/frame mobile LPDDR bandwidth!)
    VkAttachmentDescription att[2]{};
    att[0].format = swapchainFormat_;
    att[0].samples = VK_SAMPLE_COUNT_1_BIT;
    att[0].loadOp = VK_ATTACHMENT_LOAD_OP_DONT_CARE; // Sky covers 100% of pixels
    att[0].storeOp = VK_ATTACHMENT_STORE_OP_STORE;
    att[0].stencilLoadOp = VK_ATTACHMENT_LOAD_OP_DONT_CARE;
    att[0].stencilStoreOp = VK_ATTACHMENT_STORE_OP_DONT_CARE;
    att[0].initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;
    att[0].finalLayout = VK_IMAGE_LAYOUT_PRESENT_SRC_KHR;

    att[1].format = depthFormat_;
    att[1].samples = VK_SAMPLE_COUNT_1_BIT;
    att[1].loadOp = VK_ATTACHMENT_LOAD_OP_CLEAR;
    att[1].storeOp = VK_ATTACHMENT_STORE_OP_DONT_CARE; // Stays 100% in mobile Adreno/Mali on-chip SRAM!
    att[1].stencilLoadOp = VK_ATTACHMENT_LOAD_OP_DONT_CARE;
    att[1].stencilStoreOp = VK_ATTACHMENT_STORE_OP_DONT_CARE;
    att[1].initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;
    att[1].finalLayout = VK_IMAGE_LAYOUT_DEPTH_STENCIL_ATTACHMENT_OPTIMAL;

    VkAttachmentReference colorRef{0, VK_IMAGE_LAYOUT_COLOR_ATTACHMENT_OPTIMAL};
    VkAttachmentReference depthRef{1, VK_IMAGE_LAYOUT_DEPTH_STENCIL_ATTACHMENT_OPTIMAL};

    VkSubpassDescription subpass{};
    subpass.pipelineBindPoint = VK_PIPELINE_BIND_POINT_GRAPHICS;
    subpass.colorAttachmentCount = 1;
    subpass.pColorAttachments = &colorRef;
    subpass.pDepthStencilAttachment = &depthRef;

    VkSubpassDependency dep{};
    dep.srcSubpass = VK_SUBPASS_EXTERNAL;
    dep.dstSubpass = 0;
    dep.srcStageMask = VK_PIPELINE_STAGE_COLOR_ATTACHMENT_OUTPUT_BIT | VK_PIPELINE_STAGE_EARLY_FRAGMENT_TESTS_BIT;
    dep.dstStageMask = VK_PIPELINE_STAGE_COLOR_ATTACHMENT_OUTPUT_BIT | VK_PIPELINE_STAGE_EARLY_FRAGMENT_TESTS_BIT;
    dep.srcAccessMask = 0;
    dep.dstAccessMask = VK_ACCESS_COLOR_ATTACHMENT_WRITE_BIT | VK_ACCESS_DEPTH_STENCIL_ATTACHMENT_WRITE_BIT;

    VkRenderPassCreateInfo rp1{VK_STRUCTURE_TYPE_RENDER_PASS_CREATE_INFO};
    rp1.attachmentCount = 2;
    rp1.pAttachments = att;
    rp1.subpassCount = 1;
    rp1.pSubpasses = &subpass;
    rp1.dependencyCount = 1;
    rp1.pDependencies = &dep;
    if (vkCreateRenderPass(device_, &rp1, nullptr, &hdrRenderPass_) != VK_SUCCESS) return false;

    return true;
}

bool VulkanRenderer::createPipelines() {
    if (terrainPipeline_ != VK_NULL_HANDLE) return true;

    VkDynamicState dynStates[2] = {VK_DYNAMIC_STATE_VIEWPORT, VK_DYNAMIC_STATE_SCISSOR};
    VkPipelineDynamicStateCreateInfo dynCi{VK_STRUCTURE_TYPE_PIPELINE_DYNAMIC_STATE_CREATE_INFO};
    dynCi.dynamicStateCount = 2;
    dynCi.pDynamicStates = dynStates;

    VkPipelineViewportStateCreateInfo vpCi{VK_STRUCTURE_TYPE_PIPELINE_VIEWPORT_STATE_CREATE_INFO};
    vpCi.viewportCount = 1;
    vpCi.scissorCount = 1;

    VkPipelineMultisampleStateCreateInfo msCi{VK_STRUCTURE_TYPE_PIPELINE_MULTISAMPLE_STATE_CREATE_INFO};
    msCi.rasterizationSamples = VK_SAMPLE_COUNT_1_BIT;

    VkPipelineRasterizationStateCreateInfo rastCi{VK_STRUCTURE_TYPE_PIPELINE_RASTERIZATION_STATE_CREATE_INFO};
    rastCi.polygonMode = VK_POLYGON_MODE_FILL;
    rastCi.cullMode = VK_CULL_MODE_NONE;
    rastCi.frontFace = VK_FRONT_FACE_COUNTER_CLOCKWISE;
    rastCi.lineWidth = 1.0f;

    VkPipelineInputAssemblyStateCreateInfo iaTri{VK_STRUCTURE_TYPE_PIPELINE_INPUT_ASSEMBLY_STATE_CREATE_INFO};
    iaTri.topology = VK_PRIMITIVE_TOPOLOGY_TRIANGLE_LIST;

    VkPipelineColorBlendAttachmentState blendOpaque{};
    blendOpaque.colorWriteMask = VK_COLOR_COMPONENT_R_BIT | VK_COLOR_COMPONENT_G_BIT | VK_COLOR_COMPONENT_B_BIT | VK_COLOR_COMPONENT_A_BIT;

    VkPipelineColorBlendAttachmentState blendAlpha{};
    blendAlpha.blendEnable = VK_TRUE;
    blendAlpha.srcColorBlendFactor = VK_BLEND_FACTOR_SRC_ALPHA;
    blendAlpha.dstColorBlendFactor = VK_BLEND_FACTOR_ONE_MINUS_SRC_ALPHA;
    blendAlpha.colorBlendOp = VK_BLEND_OP_ADD;
    blendAlpha.srcAlphaBlendFactor = VK_BLEND_FACTOR_ONE;
    blendAlpha.dstAlphaBlendFactor = VK_BLEND_FACTOR_ONE_MINUS_SRC_ALPHA;
    blendAlpha.alphaBlendOp = VK_BLEND_OP_ADD;
    blendAlpha.colorWriteMask = blendOpaque.colorWriteMask;

    auto makeStages = [&](VkShaderModule vs, VkShaderModule fs) {
        std::array<VkPipelineShaderStageCreateInfo, 2> st{};
        st[0] = {VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO, nullptr, 0, VK_SHADER_STAGE_VERTEX_BIT, vs, "main", nullptr};
        st[1] = {VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO, nullptr, 0, VK_SHADER_STAGE_FRAGMENT_BIT, fs, "main", nullptr};
        return st;
    };

    // 1. Sky Pipeline
    {
        VkPipelineLayoutCreateInfo pl{VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO};
        pl.setLayoutCount = 1;
        pl.pSetLayouts = &sceneSetLayout_;
        if (vkCreatePipelineLayout(device_, &pl, nullptr, &skyPipeLayout_) != VK_SUCCESS) return false;

        VkShaderModule vs = createShaderModule(device_, shaders::SKY_VERT_SPV, shaders::SKY_VERT_SPV_BYTES);
        VkShaderModule fs = createShaderModule(device_, shaders::SKY_FRAG_SPV, shaders::SKY_FRAG_SPV_BYTES);
        auto stages = makeStages(vs, fs);

        VkPipelineVertexInputStateCreateInfo vi{VK_STRUCTURE_TYPE_PIPELINE_VERTEX_INPUT_STATE_CREATE_INFO};
        VkPipelineDepthStencilStateCreateInfo ds{VK_STRUCTURE_TYPE_PIPELINE_DEPTH_STENCIL_STATE_CREATE_INFO};
        VkPipelineColorBlendStateCreateInfo cb{VK_STRUCTURE_TYPE_PIPELINE_COLOR_BLEND_STATE_CREATE_INFO};
        cb.attachmentCount = 1; cb.pAttachments = &blendOpaque;

        VkGraphicsPipelineCreateInfo gp{VK_STRUCTURE_TYPE_GRAPHICS_PIPELINE_CREATE_INFO};
        gp.stageCount = 2; gp.pStages = stages.data();
        gp.pVertexInputState = &vi; gp.pInputAssemblyState = &iaTri;
        gp.pViewportState = &vpCi; gp.pRasterizationState = &rastCi;
        gp.pMultisampleState = &msCi; gp.pDepthStencilState = &ds;
        gp.pColorBlendState = &cb; gp.pDynamicState = &dynCi;
        gp.layout = skyPipeLayout_; gp.renderPass = hdrRenderPass_;
        VkResult r = vkCreateGraphicsPipelines(device_, VK_NULL_HANDLE, 1, &gp, nullptr, &skyPipeline_);
        vkDestroyShaderModule(device_, vs, nullptr);
        vkDestroyShaderModule(device_, fs, nullptr);
        if (r != VK_SUCCESS) return false;
    }

    // 2. Terrain CDLOD Pipeline (Reversed-Z depth test GREATER_OR_EQUAL!)
    {
        VkDescriptorSetLayout sets[2] = {sceneSetLayout_, tileSetLayout_};
        VkPushConstantRange pcRange{VK_SHADER_STAGE_VERTEX_BIT | VK_SHADER_STAGE_FRAGMENT_BIT, 0, sizeof(TilePC)};
        VkPipelineLayoutCreateInfo pl{VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO};
        pl.setLayoutCount = 2; pl.pSetLayouts = sets;
        pl.pushConstantRangeCount = 1; pl.pPushConstantRanges = &pcRange;
        if (vkCreatePipelineLayout(device_, &pl, nullptr, &terrainPipeLayout_) != VK_SUCCESS) return false;

        VkShaderModule vs = createShaderModule(device_, shaders::TERRAIN_VERT_SPV, shaders::TERRAIN_VERT_SPV_BYTES);
        VkShaderModule fs = createShaderModule(device_, shaders::TERRAIN_FRAG_SPV, shaders::TERRAIN_FRAG_SPV_BYTES);
        auto stages = makeStages(vs, fs);

        VkVertexInputBindingDescription bind{0, sizeof(Vec3f), VK_VERTEX_INPUT_RATE_VERTEX};
        VkVertexInputAttributeDescription attr{0, 0, VK_FORMAT_R32G32B32_SFLOAT, 0};
        VkPipelineVertexInputStateCreateInfo vi{VK_STRUCTURE_TYPE_PIPELINE_VERTEX_INPUT_STATE_CREATE_INFO};
        vi.vertexBindingDescriptionCount = 1; vi.pVertexBindingDescriptions = &bind;
        vi.vertexAttributeDescriptionCount = 1; vi.pVertexAttributeDescriptions = &attr;

        VkPipelineDepthStencilStateCreateInfo ds{VK_STRUCTURE_TYPE_PIPELINE_DEPTH_STENCIL_STATE_CREATE_INFO};
        ds.depthTestEnable = VK_TRUE;
        ds.depthWriteEnable = VK_TRUE;
        ds.depthCompareOp = VK_COMPARE_OP_GREATER_OR_EQUAL; // Reversed-Z!

        VkPipelineColorBlendStateCreateInfo cb{VK_STRUCTURE_TYPE_PIPELINE_COLOR_BLEND_STATE_CREATE_INFO};
        cb.attachmentCount = 1; cb.pAttachments = &blendOpaque;

        VkGraphicsPipelineCreateInfo gp{VK_STRUCTURE_TYPE_GRAPHICS_PIPELINE_CREATE_INFO};
        gp.stageCount = 2; gp.pStages = stages.data();
        gp.pVertexInputState = &vi; gp.pInputAssemblyState = &iaTri;
        gp.pViewportState = &vpCi; gp.pRasterizationState = &rastCi;
        gp.pMultisampleState = &msCi; gp.pDepthStencilState = &ds;
        gp.pColorBlendState = &cb; gp.pDynamicState = &dynCi;
        gp.layout = terrainPipeLayout_; gp.renderPass = hdrRenderPass_;
        VkResult r = vkCreateGraphicsPipelines(device_, VK_NULL_HANDLE, 1, &gp, nullptr, &terrainPipeline_);
        vkDestroyShaderModule(device_, vs, nullptr);
        vkDestroyShaderModule(device_, fs, nullptr);
        if (r != VK_SUCCESS) return false;
    }

    // 3. Glow Line Pipeline
    {
        VkPipelineLayoutCreateInfo pl{VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO};
        pl.setLayoutCount = 1; pl.pSetLayouts = &sceneSetLayout_;
        if (vkCreatePipelineLayout(device_, &pl, nullptr, &glowLinePipeLayout_) != VK_SUCCESS) return false;

        VkShaderModule vs = createShaderModule(device_, shaders::GLOW_LINE_VERT_SPV, shaders::GLOW_LINE_VERT_SPV_BYTES);
        VkShaderModule fs = createShaderModule(device_, shaders::GLOW_LINE_FRAG_SPV, shaders::GLOW_LINE_FRAG_SPV_BYTES);
        auto stages = makeStages(vs, fs);

        VkVertexInputBindingDescription bind{0, sizeof(GlowLineVertex), VK_VERTEX_INPUT_RATE_VERTEX};
        VkVertexInputAttributeDescription attrs[4] = {
            {0, 0, VK_FORMAT_R32G32B32_SFLOAT, offsetof(GlowLineVertex, pos)},
            {1, 0, VK_FORMAT_R32G32B32_SFLOAT, offsetof(GlowLineVertex, nextPos)},
            {2, 0, VK_FORMAT_R32G32B32A32_SFLOAT, offsetof(GlowLineVertex, color)},
            {3, 0, VK_FORMAT_R32G32_SFLOAT, offsetof(GlowLineVertex, sideWidth)},
        };
        VkPipelineVertexInputStateCreateInfo vi{VK_STRUCTURE_TYPE_PIPELINE_VERTEX_INPUT_STATE_CREATE_INFO};
        vi.vertexBindingDescriptionCount = 1; vi.pVertexBindingDescriptions = &bind;
        vi.vertexAttributeDescriptionCount = 4; vi.pVertexAttributeDescriptions = attrs;

        VkPipelineDepthStencilStateCreateInfo ds{VK_STRUCTURE_TYPE_PIPELINE_DEPTH_STENCIL_STATE_CREATE_INFO};
        ds.depthTestEnable = VK_TRUE;
        ds.depthWriteEnable = VK_FALSE;
        ds.depthCompareOp = VK_COMPARE_OP_GREATER_OR_EQUAL;

        VkPipelineColorBlendStateCreateInfo cb{VK_STRUCTURE_TYPE_PIPELINE_COLOR_BLEND_STATE_CREATE_INFO};
        cb.attachmentCount = 1; cb.pAttachments = &blendAlpha;

        VkGraphicsPipelineCreateInfo gp{VK_STRUCTURE_TYPE_GRAPHICS_PIPELINE_CREATE_INFO};
        gp.stageCount = 2; gp.pStages = stages.data();
        gp.pVertexInputState = &vi; gp.pInputAssemblyState = &iaTri;
        gp.pViewportState = &vpCi; gp.pRasterizationState = &rastCi;
        gp.pMultisampleState = &msCi; gp.pDepthStencilState = &ds;
        gp.pColorBlendState = &cb; gp.pDynamicState = &dynCi;
        gp.layout = glowLinePipeLayout_; gp.renderPass = hdrRenderPass_;
        VkResult r = vkCreateGraphicsPipelines(device_, VK_NULL_HANDLE, 1, &gp, nullptr, &glowLinePipeline_);
        vkDestroyShaderModule(device_, vs, nullptr);
        vkDestroyShaderModule(device_, fs, nullptr);
        if (r != VK_SUCCESS) return false;
    }

    // 4. Billboard Pipeline (Markers, Photos, GPS Arrow)
    {
        VkDescriptorSetLayout sets[2] = {sceneSetLayout_, spriteSetLayout_};
        VkPushConstantRange pcRange{VK_SHADER_STAGE_VERTEX_BIT, 0, sizeof(BillboardPC)};
        VkPipelineLayoutCreateInfo pl{VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO};
        pl.setLayoutCount = 2; pl.pSetLayouts = sets;
        pl.pushConstantRangeCount = 1; pl.pPushConstantRanges = &pcRange;
        if (vkCreatePipelineLayout(device_, &pl, nullptr, &billboardPipeLayout_) != VK_SUCCESS) return false;

        VkShaderModule vs = createShaderModule(device_, shaders::BILLBOARD_VERT_SPV, shaders::BILLBOARD_VERT_SPV_BYTES);
        VkShaderModule fs = createShaderModule(device_, shaders::BILLBOARD_FRAG_SPV, shaders::BILLBOARD_FRAG_SPV_BYTES);
        auto stages = makeStages(vs, fs);

        VkPipelineVertexInputStateCreateInfo vi{VK_STRUCTURE_TYPE_PIPELINE_VERTEX_INPUT_STATE_CREATE_INFO};
        VkPipelineDepthStencilStateCreateInfo ds{VK_STRUCTURE_TYPE_PIPELINE_DEPTH_STENCIL_STATE_CREATE_INFO};
        ds.depthTestEnable = VK_FALSE;
        ds.depthWriteEnable = VK_FALSE;

        VkPipelineColorBlendStateCreateInfo cb{VK_STRUCTURE_TYPE_PIPELINE_COLOR_BLEND_STATE_CREATE_INFO};
        cb.attachmentCount = 1; cb.pAttachments = &blendAlpha;

        VkGraphicsPipelineCreateInfo gp{VK_STRUCTURE_TYPE_GRAPHICS_PIPELINE_CREATE_INFO};
        gp.stageCount = 2; gp.pStages = stages.data();
        gp.pVertexInputState = &vi; gp.pInputAssemblyState = &iaTri;
        gp.pViewportState = &vpCi; gp.pRasterizationState = &rastCi;
        gp.pMultisampleState = &msCi; gp.pDepthStencilState = &ds;
        gp.pColorBlendState = &cb; gp.pDynamicState = &dynCi;
        gp.layout = billboardPipeLayout_; gp.renderPass = hdrRenderPass_;
        VkResult r = vkCreateGraphicsPipelines(device_, VK_NULL_HANDLE, 1, &gp, nullptr, &billboardPipeline_);
        vkDestroyShaderModule(device_, vs, nullptr);
        vkDestroyShaderModule(device_, fs, nullptr);
        if (r != VK_SUCCESS) return false;
    }

    return true;
}

void VulkanRenderer::destroyPipelines() {
    auto killPipe = [&](VkPipeline& p, VkPipelineLayout& l) {
        if (p) { vkDestroyPipeline(device_, p, nullptr); p = VK_NULL_HANDLE; }
        if (l) { vkDestroyPipelineLayout(device_, l, nullptr); l = VK_NULL_HANDLE; }
    };
    killPipe(skyPipeline_, skyPipeLayout_);
    killPipe(terrainPipeline_, terrainPipeLayout_);
    killPipe(glowLinePipeline_, glowLinePipeLayout_);
    killPipe(billboardPipeline_, billboardPipeLayout_);
    killPipe(postPipeline_, postPipeLayout_);
}

bool VulkanRenderer::createHdrTargets() {
    destroyHdrTargets();
    uint32_t w = std::max(1u, swapchainExtent_.width);
    uint32_t h = std::max(1u, swapchainExtent_.height);

    // Reversed-Z Depth Attachment ONLY (zero offscreen HDR color target -> saves 26 MB VRAM & 52 MB/frame!)
    {
        VkImageCreateInfo ici{VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO};
        ici.imageType = VK_IMAGE_TYPE_2D;
        ici.format = depthFormat_;
        ici.extent = {w, h, 1};
        ici.mipLevels = 1; ici.arrayLayers = 1;
        ici.samples = VK_SAMPLE_COUNT_1_BIT;
        ici.tiling = VK_IMAGE_TILING_OPTIMAL;
        ici.usage = VK_IMAGE_USAGE_DEPTH_STENCIL_ATTACHMENT_BIT;
        if (vkCreateImage(device_, &ici, nullptr, &depthImage_) != VK_SUCCESS) return false;

        VkMemoryRequirements req{};
        vkGetImageMemoryRequirements(device_, depthImage_, &req);
        VkMemoryAllocateInfo ai{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO};
        ai.allocationSize = req.size;
        ai.memoryTypeIndex = findMemoryType(req.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
        if (vkAllocateMemory(device_, &ai, nullptr, &depthMem_) != VK_SUCCESS) return false;
        vkBindImageMemory(device_, depthImage_, depthMem_, 0);

        VkImageViewCreateInfo vci{VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO};
        vci.image = depthImage_;
        vci.viewType = VK_IMAGE_VIEW_TYPE_2D;
        vci.format = depthFormat_;
        vci.subresourceRange = {VK_IMAGE_ASPECT_DEPTH_BIT, 0, 1, 0, 1};
        if (vkCreateImageView(device_, &vci, nullptr, &depthView_) != VK_SUCCESS) return false;
    }
    return true;
}

void VulkanRenderer::destroyHdrTargets() {
    if (hdrFramebuffer_) { vkDestroyFramebuffer(device_, hdrFramebuffer_, nullptr); hdrFramebuffer_ = VK_NULL_HANDLE; }
    if (hdrColorView_) { vkDestroyImageView(device_, hdrColorView_, nullptr); hdrColorView_ = VK_NULL_HANDLE; }
    if (hdrColorImage_) { vkDestroyImage(device_, hdrColorImage_, nullptr); hdrColorImage_ = VK_NULL_HANDLE; }
    if (hdrColorMem_) { vkFreeMemory(device_, hdrColorMem_, nullptr); hdrColorMem_ = VK_NULL_HANDLE; }
    if (depthView_) { vkDestroyImageView(device_, depthView_, nullptr); depthView_ = VK_NULL_HANDLE; }
    if (depthImage_) { vkDestroyImage(device_, depthImage_, nullptr); depthImage_ = VK_NULL_HANDLE; }
    if (depthMem_) { vkFreeMemory(device_, depthMem_, nullptr); depthMem_ = VK_NULL_HANDLE; }
}

bool VulkanRenderer::createSurfaceAndSwapchain(ANativeWindow* window, int w, int h) {
    if (!window || device_ == VK_NULL_HANDLE) return false;
    vkDeviceWaitIdle(device_);
    destroySwapchain();

    if (surface_ == VK_NULL_HANDLE) {
        VkAndroidSurfaceCreateInfoKHR sCi{VK_STRUCTURE_TYPE_ANDROID_SURFACE_CREATE_INFO_KHR};
        sCi.window = window;
        if (vkCreateAndroidSurfaceKHR(instance_, &sCi, nullptr, &surface_) != VK_SUCCESS) {
            LOGE("vkCreateAndroidSurfaceKHR failed");
            return false;
        }
    }

    VkBool32 supported = VK_FALSE;
    if (vkGetPhysicalDeviceSurfaceSupportKHR(physDevice_, graphicsQueueFamily_, surface_, &supported) != VK_SUCCESS
        || !supported) {
        LOGE("Surface not supported by graphics queue");
        return false;
    }

    VkSurfaceCapabilitiesKHR caps{};
    if (vkGetPhysicalDeviceSurfaceCapabilitiesKHR(physDevice_, surface_, &caps) != VK_SUCCESS
        || caps.maxImageExtent.width == 0 || caps.maxImageExtent.height == 0) return false;
    // Use IDENTITY preTransform whenever supported so logical HDR extent matches swapchain 1:1
    // in both portrait and landscape (SurfaceFlinger rotates in hardware without aspect squash).
    surfaceTransform_ = (caps.supportedTransforms & VK_SURFACE_TRANSFORM_IDENTITY_BIT_KHR)
                            ? VK_SURFACE_TRANSFORM_IDENTITY_BIT_KHR
                            : caps.currentTransform;

    uint32_t fmtCount = 0;
    if (vkGetPhysicalDeviceSurfaceFormatsKHR(physDevice_, surface_, &fmtCount, nullptr) != VK_SUCCESS
        || fmtCount == 0) return false;
    std::vector<VkSurfaceFormatKHR> fmts(fmtCount);
    if (vkGetPhysicalDeviceSurfaceFormatsKHR(physDevice_, surface_, &fmtCount, fmts.data()) != VK_SUCCESS
        || fmtCount == 0) return false;
    fmts.resize(fmtCount);
    VkSurfaceFormatKHR chosenFmt = fmts.front();
    for (const auto& f : fmts) {
        if (f.format == VK_FORMAT_R8G8B8A8_UNORM && f.colorSpace == VK_COLOR_SPACE_SRGB_NONLINEAR_KHR) {
            chosenFmt = f;
            break;
        }
    }
    swapchainFormat_ = chosenFmt.format;

    // Strictly lock FIFO VSync on Android: prevents 500 FPS MAILBOX spin-loops & mobile SoC thermal throttling!
    VkPresentModeKHR presentMode = VK_PRESENT_MODE_FIFO_KHR;

    // Android can still report the previous buffer extent when a SurfaceView
    // changes from full screen to a split pane. Use the actual surfaceChanged
    // callback dimensions, constrained by the device's supported extent.
    swapchainExtent_.width = std::clamp(static_cast<uint32_t>(std::max(1, w)),
        caps.minImageExtent.width, caps.maxImageExtent.width);
    swapchainExtent_.height = std::clamp(static_cast<uint32_t>(std::max(1, h)),
        caps.minImageExtent.height, caps.maxImageExtent.height);

    uint32_t imgCount = std::max(caps.minImageCount + 1, 3u);
    if (caps.maxImageCount > 0 && imgCount > caps.maxImageCount) imgCount = caps.maxImageCount;

    VkCompositeAlphaFlagBitsKHR compAlpha = VK_COMPOSITE_ALPHA_OPAQUE_BIT_KHR;
    const VkCompositeAlphaFlagBitsKHR alphaCandidates[4] = {
        VK_COMPOSITE_ALPHA_OPAQUE_BIT_KHR,
        VK_COMPOSITE_ALPHA_INHERIT_BIT_KHR,
        VK_COMPOSITE_ALPHA_PRE_MULTIPLIED_BIT_KHR,
        VK_COMPOSITE_ALPHA_POST_MULTIPLIED_BIT_KHR,
    };
    for (auto flag : alphaCandidates) {
        if (caps.supportedCompositeAlpha & flag) { compAlpha = flag; break; }
    }

    VkImageUsageFlags usage = VK_IMAGE_USAGE_COLOR_ATTACHMENT_BIT;
    if (caps.supportedUsageFlags & VK_IMAGE_USAGE_TRANSFER_SRC_BIT) {
        usage |= VK_IMAGE_USAGE_TRANSFER_SRC_BIT; // Enables Android PixelCopy for NativeReactGlassBackdrop!
    }

    VkSwapchainCreateInfoKHR scCi{VK_STRUCTURE_TYPE_SWAPCHAIN_CREATE_INFO_KHR};
    scCi.surface = surface_;
    scCi.minImageCount = imgCount;
    scCi.imageFormat = chosenFmt.format;
    scCi.imageColorSpace = chosenFmt.colorSpace;
    scCi.imageExtent = swapchainExtent_;
    scCi.imageArrayLayers = 1;
    scCi.imageUsage = usage;
    scCi.imageSharingMode = VK_SHARING_MODE_EXCLUSIVE;
    scCi.preTransform = surfaceTransform_;
    scCi.compositeAlpha = compAlpha;
    scCi.presentMode = presentMode;
    scCi.clipped = VK_TRUE;

    if (vkCreateSwapchainKHR(device_, &scCi, nullptr, &swapchain_) != VK_SUCCESS) {
        LOGE("vkCreateSwapchainKHR failed");
        return false;
    }

    if (!createRenderPasses()) return false;
    if (!createPipelines()) return false;
    if (!createHdrTargets()) return false;

    uint32_t actualCount = 0;
    if (vkGetSwapchainImagesKHR(device_, swapchain_, &actualCount, nullptr) != VK_SUCCESS || actualCount == 0) return false;
    swapchainImages_.resize(actualCount);
    if (vkGetSwapchainImagesKHR(device_, swapchain_, &actualCount, swapchainImages_.data()) != VK_SUCCESS
        || actualCount == 0) return false;
    swapchainViews_.resize(actualCount);
    swapchainFramebuffers_.resize(actualCount);

    for (uint32_t i = 0; i < actualCount; ++i) {
        VkImageViewCreateInfo vci{VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO};
        vci.image = swapchainImages_[i];
        vci.viewType = VK_IMAGE_VIEW_TYPE_2D;
        vci.format = swapchainFormat_;
        vci.subresourceRange = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1};
        if (vkCreateImageView(device_, &vci, nullptr, &swapchainViews_[i]) != VK_SUCCESS) return false;

        VkImageView fbAtts[2] = {swapchainViews_[i], depthView_};
        VkFramebufferCreateInfo fbCi{VK_STRUCTURE_TYPE_FRAMEBUFFER_CREATE_INFO};
        fbCi.renderPass = hdrRenderPass_;
        fbCi.attachmentCount = 2;
        fbCi.pAttachments = fbAtts;
        fbCi.width = swapchainExtent_.width;
        fbCi.height = swapchainExtent_.height;
        fbCi.layers = 1;
        if (vkCreateFramebuffer(device_, &fbCi, nullptr, &swapchainFramebuffers_[i]) != VK_SUCCESS) return false;
    }

    LOGI("Swapchain ready: %ux%u (%u images, transform=%u)",
         swapchainExtent_.width, swapchainExtent_.height, actualCount, surfaceTransform_);
    return true;
}

void VulkanRenderer::destroySwapchain() {
    destroyHdrTargets();
    for (auto fb : swapchainFramebuffers_) if (fb) vkDestroyFramebuffer(device_, fb, nullptr);
    swapchainFramebuffers_.clear();
    for (auto iv : swapchainViews_) if (iv) vkDestroyImageView(device_, iv, nullptr);
    swapchainViews_.clear();
    swapchainImages_.clear();
    if (swapchain_) {
        vkDestroySwapchainKHR(device_, swapchain_, nullptr);
        swapchain_ = VK_NULL_HANDLE;
    }
}

void VulkanRenderer::retireTexture(GpuTexture& tex) {
    if (tex.view || tex.image || tex.memory) {
        pendingDestroys_.push_back({frameCounter_ + kMaxFramesInFlight + 2, tex.image, tex.view, tex.memory, VK_NULL_HANDLE});
        tex = {};
    }
}

void VulkanRenderer::processDeferredDestroys(bool forceAll) {
    if (pendingDestroys_.empty()) return;
    auto it = pendingDestroys_.begin();
    while (it != pendingDestroys_.end()) {
        if (forceAll || frameCounter_ >= it->retireFrame) {
            if (it->view) vkDestroyImageView(device_, it->view, nullptr);
            if (it->image) vkDestroyImage(device_, it->image, nullptr);
            if (it->buffer) vkDestroyBuffer(device_, it->buffer, nullptr);
            if (it->memory) vkFreeMemory(device_, it->memory, nullptr);
            it = pendingDestroys_.erase(it);
        } else {
            ++it;
        }
    }
}

void VulkanRenderer::evictTextureCache(std::unordered_map<TileKey, GpuTexture, TileKeyHash>& cache, size_t maxEntries) {
    while (cache.size() > maxEntries) {
        auto oldest = cache.end();
        for (auto it = cache.begin(); it != cache.end(); ++it) {
            // NEVER evict global root overview tiles (z <= 3) so the Earth sphere NEVER develops missing holes!
            if (it->first.z <= 3) continue;
            if (oldest == cache.end() || it->second.lastUsedFrame < oldest->second.lastUsedFrame) {
                oldest = it;
            }
        }
        if (oldest == cache.end()) break;
        retireTexture(oldest->second);
        cache.erase(oldest);
    }
}

bool VulkanRenderer::recordRgbaUpload(
    VkCommandBuffer cmd,
    FrameSync& f,
    VkDeviceSize& stagingOffset,
    const uint8_t* pixels,
    uint32_t w,
    uint32_t h,
    bool genMipmaps,
    GpuTexture& out) {
    VkDeviceSize byteSize = static_cast<VkDeviceSize>(w) * h * 4;
    stagingOffset = (stagingOffset + 15ULL) & ~15ULL;
    if (!pixels || w == 0 || h == 0 || !f.uploadMapped || stagingOffset + byteSize > kFrameUploadStagingSize) return false;

    uint32_t mips = (genMipmaps && supportsBlitRgba_ && w >= 4 && h >= 4)
                        ? static_cast<uint32_t>(std::floor(std::log2(std::max(w, h)))) + 1
                        : 1;

    VkImageCreateInfo ici{VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO};
    ici.imageType = VK_IMAGE_TYPE_2D;
    ici.format = VK_FORMAT_R8G8B8A8_UNORM;
    ici.extent = {w, h, 1};
    ici.mipLevels = mips;
    ici.arrayLayers = 1;
    ici.samples = VK_SAMPLE_COUNT_1_BIT;
    ici.tiling = VK_IMAGE_TILING_OPTIMAL;
    ici.usage = VK_IMAGE_USAGE_TRANSFER_DST_BIT | VK_IMAGE_USAGE_SAMPLED_BIT |
                (mips > 1 ? VK_IMAGE_USAGE_TRANSFER_SRC_BIT : 0);
    ici.sharingMode = VK_SHARING_MODE_EXCLUSIVE;
    ici.initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;
    if (vkCreateImage(device_, &ici, nullptr, &out.image) != VK_SUCCESS) return false;

    VkMemoryRequirements req{};
    vkGetImageMemoryRequirements(device_, out.image, &req);
    VkMemoryAllocateInfo ai{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO};
    ai.allocationSize = req.size;
    ai.memoryTypeIndex = findMemoryType(req.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
    if (vkAllocateMemory(device_, &ai, nullptr, &out.memory) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        out.image = VK_NULL_HANDLE;
        return false;
    }
    vkBindImageMemory(device_, out.image, out.memory, 0);

    std::memcpy(static_cast<uint8_t*>(f.uploadMapped) + stagingOffset, pixels, byteSize);

    cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, mips);
    VkBufferImageCopy region{};
    region.bufferOffset = stagingOffset;
    region.imageSubresource.aspectMask = VK_IMAGE_ASPECT_COLOR_BIT;
    region.imageSubresource.mipLevel = 0;
    region.imageSubresource.layerCount = 1;
    region.imageExtent = {w, h, 1};
    vkCmdCopyBufferToImage(cmd, f.uploadBuf, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &region);

    if (mips > 1) {
        int32_t mipW = static_cast<int32_t>(w);
        int32_t mipH = static_cast<int32_t>(h);
        VkImageMemoryBarrier bar{VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER};
        bar.image = out.image;
        bar.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
        bar.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
        bar.subresourceRange.aspectMask = VK_IMAGE_ASPECT_COLOR_BIT;
        bar.subresourceRange.layerCount = 1;
        bar.subresourceRange.levelCount = 1;

        for (uint32_t i = 1; i < mips; ++i) {
            bar.subresourceRange.baseMipLevel = i - 1;
            bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
            bar.newLayout = VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL;
            bar.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
            bar.dstAccessMask = VK_ACCESS_TRANSFER_READ_BIT;
            vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT,
                                 0, 0, nullptr, 0, nullptr, 1, &bar);

            int32_t nextW = std::max(1, mipW / 2);
            int32_t nextH = std::max(1, mipH / 2);
            VkImageBlit blit{};
            blit.srcOffsets[1] = {mipW, mipH, 1};
            blit.srcSubresource = {VK_IMAGE_ASPECT_COLOR_BIT, i - 1, 0, 1};
            blit.dstOffsets[1] = {nextW, nextH, 1};
            blit.dstSubresource = {VK_IMAGE_ASPECT_COLOR_BIT, i, 0, 1};
            vkCmdBlitImage(cmd, out.image, VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL,
                           out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &blit, VK_FILTER_LINEAR);

            bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL;
            bar.newLayout = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
            bar.srcAccessMask = VK_ACCESS_TRANSFER_READ_BIT;
            bar.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
            vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT,
                                 0, 0, nullptr, 0, nullptr, 1, &bar);
            mipW = nextW;
            mipH = nextH;
        }
        bar.subresourceRange.baseMipLevel = mips - 1;
        bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
        bar.newLayout = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
        bar.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
        bar.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
        vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT,
                             0, 0, nullptr, 0, nullptr, 1, &bar);
    } else {
        cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL, 1);
    }

    VkImageViewCreateInfo vci{VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO};
    vci.image = out.image;
    vci.viewType = VK_IMAGE_VIEW_TYPE_2D;
    vci.format = VK_FORMAT_R8G8B8A8_UNORM;
    vci.subresourceRange = {VK_IMAGE_ASPECT_COLOR_BIT, 0, mips, 0, 1};
    if (vkCreateImageView(device_, &vci, nullptr, &out.view) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        vkFreeMemory(device_, out.memory, nullptr);
        out = {};
        return false;
    }

    stagingOffset += byteSize;
    out.width = w;
    out.height = h;
    out.mipLevels = mips;
    out.lastUsedFrame = frameCounter_;
    out.uploadedAtSec = std::chrono::duration<double>(std::chrono::steady_clock::now() - startTime_).count();
    return true;
}

bool VulkanRenderer::recordR32fUpload(
    VkCommandBuffer cmd,
    FrameSync& f,
    VkDeviceSize& stagingOffset,
    const float* pixels,
    uint32_t size,
    GpuTexture& out) {
    VkDeviceSize byteSize = static_cast<VkDeviceSize>(size) * size * sizeof(float);
    stagingOffset = (stagingOffset + 15ULL) & ~15ULL;
    if (!pixels || size == 0 || !f.uploadMapped || stagingOffset + byteSize > kFrameUploadStagingSize) return false;

    VkImageCreateInfo ici{VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO};
    ici.imageType = VK_IMAGE_TYPE_2D;
    ici.format = VK_FORMAT_R32_SFLOAT;
    ici.extent = {size, size, 1};
    ici.mipLevels = 1;
    ici.arrayLayers = 1;
    ici.samples = VK_SAMPLE_COUNT_1_BIT;
    ici.tiling = VK_IMAGE_TILING_OPTIMAL;
    ici.usage = VK_IMAGE_USAGE_TRANSFER_DST_BIT | VK_IMAGE_USAGE_SAMPLED_BIT;
    ici.sharingMode = VK_SHARING_MODE_EXCLUSIVE;
    ici.initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;
    if (vkCreateImage(device_, &ici, nullptr, &out.image) != VK_SUCCESS) return false;

    VkMemoryRequirements req{};
    vkGetImageMemoryRequirements(device_, out.image, &req);
    VkMemoryAllocateInfo ai{VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO};
    ai.allocationSize = req.size;
    ai.memoryTypeIndex = findMemoryType(req.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
    if (vkAllocateMemory(device_, &ai, nullptr, &out.memory) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        out.image = VK_NULL_HANDLE;
        return false;
    }
    vkBindImageMemory(device_, out.image, out.memory, 0);

    std::memcpy(static_cast<uint8_t*>(f.uploadMapped) + stagingOffset, pixels, byteSize);

    cmdTransitionImage(cmd, out.image, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1);
    VkBufferImageCopy region{};
    region.bufferOffset = stagingOffset;
    region.imageSubresource = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 0, 1};
    region.imageExtent = {size, size, 1};
    vkCmdCopyBufferToImage(cmd, f.uploadBuf, out.image, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &region);

    // DEM textures are read by BOTH vertex and fragment shaders!
    VkImageMemoryBarrier bar{VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER};
    bar.oldLayout = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
    bar.newLayout = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
    bar.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    bar.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    bar.image = out.image;
    bar.subresourceRange = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1};
    bar.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
    bar.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT,
                         VK_PIPELINE_STAGE_VERTEX_SHADER_BIT | VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT,
                         0, 0, nullptr, 0, nullptr, 1, &bar);

    VkImageViewCreateInfo vci{VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO};
    vci.image = out.image;
    vci.viewType = VK_IMAGE_VIEW_TYPE_2D;
    vci.format = VK_FORMAT_R32_SFLOAT;
    vci.subresourceRange = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1};
    if (vkCreateImageView(device_, &vci, nullptr, &out.view) != VK_SUCCESS) {
        vkDestroyImage(device_, out.image, nullptr);
        vkFreeMemory(device_, out.memory, nullptr);
        out = {};
        return false;
    }

    stagingOffset += byteSize;
    out.width = size;
    out.height = size;
    out.mipLevels = 1;
    out.lastUsedFrame = frameCounter_;
    out.uploadedAtSec = std::chrono::duration<double>(std::chrono::steady_clock::now() - startTime_).count();
    return true;
}

void VulkanRenderer::recordPendingUploads(VkCommandBuffer cmd, FrameSync& f, size_t maxTiles) {
    VkDeviceSize offset = 0;
    size_t uploaded = 0;
    while (uploaded < maxTiles) {
        PendingTileUpload job;
        bool hasTile = false;
        PendingSpriteUpload spriteJob;
        bool hasSprite = false;
        {
            std::lock_guard<std::mutex> lock(stateMutex_);
            if (!pendingSpriteUploads_.empty()) {
                const auto& front = pendingSpriteUploads_.front();
                VkDeviceSize need = static_cast<VkDeviceSize>(front.width) * front.height * 4;
                if (((offset + 15ULL) & ~15ULL) + need <= kFrameUploadStagingSize) {
                    spriteJob = std::move(pendingSpriteUploads_.front());
                    pendingSpriteUploads_.pop_front();
                    hasSprite = true;
                }
            } else if (!pendingTileUploads_.empty()) {
                const auto& front = pendingTileUploads_.front();
                VkDeviceSize need = (front.kind == TileKind::Dem)
                                        ? static_cast<VkDeviceSize>(front.width) * front.width * sizeof(float)
                                        : static_cast<VkDeviceSize>(front.width) * front.height * 4;
                if (((offset + 15ULL) & ~15ULL) + need <= kFrameUploadStagingSize) {
                    job = std::move(pendingTileUploads_.front());
                    pendingTileUploads_.pop_front();
                    hasTile = true;
                }
            }
        }
        if (!hasSprite && !hasTile) break;

        if (hasSprite) {
            GpuTexture tex{};
            if (recordRgbaUpload(cmd, f, offset, spriteJob.rgbaBytes.data(), spriteJob.width, spriteJob.height, false, tex)) {
                auto it = spriteCache_.find(spriteJob.textureKey);
                if (it != spriteCache_.end()) retireTexture(it->second);
                spriteCache_[spriteJob.textureKey] = tex;
                uploaded++;
            }
        } else if (hasTile) {
            if (job.kind == TileKind::Dem) {
                GpuTexture tex{};
                if (recordR32fUpload(cmd, f, offset, job.demFloats.data(), job.width, tex)) {
                    auto it = demCache_.find(job.key);
                    if (it != demCache_.end()) retireTexture(it->second);
                    demCache_[job.key] = tex;
                    tileSystem_.putCpuDemTile(job.key, static_cast<int32_t>(job.width), std::move(job.demFloats), frameCounter_);
                    evictTextureCache(demCache_, 280);
                    uploaded++;
                }
            } else if (job.kind == TileKind::Imagery || job.kind == TileKind::Overview) {
                GpuTexture tex{};
                if (recordRgbaUpload(cmd, f, offset, job.rgbaBytes.data(), job.width, job.height, true, tex)) {
                    const bool overview = job.kind == TileKind::Overview;
                    auto& cache = overview ? overviewCache_ : imageryCache_;
                    auto it = cache.find(job.key);
                    if (it != cache.end()) retireTexture(it->second);
                    cache[job.key] = tex;
                    evictTextureCache(cache, overview ? 148 : 704);
                    uploaded++;
                }
            } else if (job.kind == TileKind::Label) {
                GpuTexture tex{};
                if (recordRgbaUpload(cmd, f, offset, job.rgbaBytes.data(), job.width, job.height, true, tex)) {
                    auto it = labelCache_.find(job.key);
                    if (it != labelCache_.end()) retireTexture(it->second);
                    labelCache_[job.key] = tex;
                    evictTextureCache(labelCache_, 384);
                    uploaded++;
                }
            }
        }
    }
    if (uploaded > 0) {
        std::lock_guard<std::mutex> lock(stateMutex_);
        needsRedraw_ = true;
    }
}

void VulkanRenderer::drainPendingUploads(double) {
    // Only handles the one-time 8 MB NASA Black Marble night-lights upload at startup!
    // All tile & sprite uploads run asynchronously inside drawFrame() with ZERO vkQueueWaitIdle stalls!
    PendingSpriteUpload nightJob;
    bool hasNight = false;
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        if (hasPendingNightLights_) {
            nightJob = std::move(pendingNightLights_);
            hasPendingNightLights_ = false;
            hasNight = true;
        }
    }
    if (hasNight) {
        GpuTexture tex{};
        if (uploadRgbaTexture(nightJob.rgbaBytes.data(), nightJob.width, nightJob.height, true, tex)) {
            // endOneShotCmd waits for graphicsQueue_ after uploadRgbaTexture;
            // the extra device-wide idle is redundant before descriptor replacement.
            if (nightLightsTex_.view || nightLightsTex_.image) retireTexture(nightLightsTex_);
            nightLightsTex_ = tex;
            VkDescriptorImageInfo ni{nightSampler_, nightLightsTex_.view, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL};
            for (uint32_t i = 0; i < kMaxFramesInFlight; ++i) {
                VkWriteDescriptorSet w{VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET};
                w.dstSet = frames_[i].sceneDescSet;
                w.dstBinding = 1;
                w.descriptorCount = 1;
                w.descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
                w.pImageInfo = &ni;
                vkUpdateDescriptorSets(device_, 1, &w, 0, nullptr);
            }
            {
                std::lock_guard<std::mutex> lock(stateMutex_);
                needsRedraw_ = true;
            }
            LOGI("Uploaded NASA Black Marble night lights texture (%ux%u)", nightJob.width, nightJob.height);
        }
    }
}

void VulkanRenderer::renderThreadMain() {
    unsigned extentRetries = 0;
    auto prevTime = std::chrono::steady_clock::now();
    while (true) {
        ANativeWindow* newWin = nullptr;
        bool doSurfaceChange = false;
        bool doClearImagery = false;
        bool shouldDraw = false;
        int w = 0, h = 0;
        double density = 3.0;

        {
            std::unique_lock<std::mutex> lock(stateMutex_);
            if (!running_) break;

            bool hasUploads = !pendingTileUploads_.empty() || !pendingSpriteUploads_.empty() || hasPendingNightLights_;
            if (!surfaceChanged_ && !clearImageryRequested_ && (paused_ || activeWindow_ == nullptr || (!needsRedraw_ && !hasUploads))) {
                wakeCv_.wait_for(lock, std::chrono::milliseconds(100));
                if (!running_) break;
                hasUploads = !pendingTileUploads_.empty() || !pendingSpriteUploads_.empty() || hasPendingNightLights_;
            }
            if (surfaceChanged_) {
                doSurfaceChange = true;
                surfaceChanged_ = false;
                // The pending slot owns a separate reference. Keep the snapshot
                // alive if SurfaceView replaces its window during a GPU wait.
                newWin = pendingWindow_;
                if (newWin) ANativeWindow_acquire(newWin);
                w = pendingWidth_;
                h = pendingHeight_;
                density = pendingDensity_;
            }
            if (clearImageryRequested_) {
                doClearImagery = true;
                clearImageryRequested_ = false;
            }
            shouldDraw = !paused_ && (needsRedraw_ || hasUploads || doSurfaceChange || doClearImagery);
        }

        if (doClearImagery) {
            for (auto& kv : imageryCache_) retireTexture(kv.second);
            imageryCache_.clear();
            for (auto& kv : labelCache_) retireTexture(kv.second);
            labelCache_.clear();
        }

        if (doSurfaceChange) {
            if (activeWindow_ == newWin) {
                if (newWin) ANativeWindow_release(newWin);
            } else {
                extentRetries = 0;
                vkDeviceWaitIdle(device_);
                destroySwapchain();
                if (surface_ != VK_NULL_HANDLE) {
                    vkDestroySurfaceKHR(instance_, surface_, nullptr);
                    surface_ = VK_NULL_HANDLE;
                }
                if (activeWindow_) {
                    ANativeWindow_release(activeWindow_);
                    activeWindow_ = nullptr;
                }
                if (newWin) {
                    activeWindow_ = newWin; // ownership already acquired in setSurface
                }
            }
            if (activeWindow_ && w > 0 && h > 0) {
                const bool rebuilt = createSurfaceAndSwapchain(activeWindow_, w, h);
                if (!rebuilt) {
                    // The window can change again during reconstruction. Never
                    // draw with the resources from an incomplete swapchain.
                    destroySwapchain();
                    if (surface_ != VK_NULL_HANDLE) {
                        vkDestroySurfaceKHR(instance_, surface_, nullptr);
                        surface_ = VK_NULL_HANDLE;
                    }
                }
                // Android WSI can briefly report stale surface data after layout.
                const bool staleExtent = w > 1 && h > 1
                    && (swapchainExtent_.width <= 1 || swapchainExtent_.height <= 1);
                if ((!rebuilt || staleExtent) && extentRetries < 8) {
                    ++extentRetries;
                    std::unique_lock<std::mutex> lock(stateMutex_);
                    wakeCv_.wait_for(lock, std::chrono::milliseconds(32),
                                     [&] { return !running_ || surfaceChanged_; });
                    surfaceChanged_ = true;
                    continue;
                }
                if (rebuilt) {
                    extentRetries = 0;
                    std::lock_guard<std::mutex> lock(stateMutex_);
                    int logicalW = static_cast<int>(swapchainExtent_.width);
                    int logicalH = static_cast<int>(swapchainExtent_.height);
                    camera_.setViewport(logicalW, logicalH, density);
                    needsRedraw_ = true;
                    shouldDraw = true;
                }
            }
        }

        auto now = std::chrono::steady_clock::now();
        double dt = std::chrono::duration<double>(now - prevTime).count();
        prevTime = now;

        {
            std::lock_guard<std::mutex> lock(stateMutex_);
            const bool advancing = camera_.tick(dt);
            if (advancing) {
                needsRedraw_ = true;
                shouldDraw = !paused_;
            }
            auto elevFn = [this](double lat, double lon) {
                return settings_.terrainEnabled ? tileSystem_.sampleElevationMeters(lat, lon) : 0.0;
            };
            const bool smoothing = camera_.updateSmoothedElevation(dt, elevFn);
            if (smoothing) {
                needsRedraw_ = true;
                shouldDraw = !paused_;
            }
            if (!shouldDraw || paused_ || swapchain_ == VK_NULL_HANDLE) continue;
            // Consume only work known before drawing. A touch or tile arriving
            // while waiting for presentation belongs to the next frame.
            needsRedraw_ = advancing || smoothing;
        }
        drainPendingUploads(0.0);
        drawFrame();
    }

    // Cleanup GPU resources on render thread exit
    if (device_ != VK_NULL_HANDLE) {
        vkDeviceWaitIdle(device_);
        for (auto& kv : imageryCache_) retireTexture(kv.second);
        imageryCache_.clear();
        for (auto& kv : labelCache_) retireTexture(kv.second);
        labelCache_.clear();
        for (auto& kv : overviewCache_) retireTexture(kv.second);
        overviewCache_.clear();
        for (auto& kv : demCache_) retireTexture(kv.second);
        demCache_.clear();
        for (auto& kv : spriteCache_) retireTexture(kv.second);
        spriteCache_.clear();
        retireTexture(defaultWhiteTex_);
        retireTexture(defaultTransparentTex_);
        retireTexture(defaultDemZeroTex_);
        retireTexture(nightLightsTex_);
        processDeferredDestroys(true);
        destroySwapchain();
        destroyPipelines();
        if (hdrRenderPass_) { vkDestroyRenderPass(device_, hdrRenderPass_, nullptr); hdrRenderPass_ = VK_NULL_HANDLE; }
        if (swapchainRenderPass_) { vkDestroyRenderPass(device_, swapchainRenderPass_, nullptr); swapchainRenderPass_ = VK_NULL_HANDLE; }
        if (surface_) { vkDestroySurfaceKHR(instance_, surface_, nullptr); surface_ = VK_NULL_HANDLE; }
    }
    if (activeWindow_) {
        ANativeWindow_release(activeWindow_);
        activeWindow_ = nullptr;
    }
}

bool VulkanRenderer::drawFrame() {
    auto frameStart = std::chrono::steady_clock::now();
    auto& f = frames_[frameSlot_];

    vkWaitForFences(device_, 1, &f.inFlight, VK_TRUE, UINT64_MAX);
    processDeferredDestroys(false);

    uint32_t imgIndex = 0;
    VkResult acq = vkAcquireNextImageKHR(device_, swapchain_, UINT64_MAX, f.imageAvailable, VK_NULL_HANDLE, &imgIndex);
    if (acq == VK_ERROR_OUT_OF_DATE_KHR) {
        // Rebuild through the surface-change path so projection tracks the swapchain.
        std::lock_guard<std::mutex> lock(stateMutex_);
        surfaceChanged_ = true;
        return false;
    }
    if (acq != VK_SUCCESS && acq != VK_SUBOPTIMAL_KHR) return false;

    vkResetFences(device_, 1, &f.inFlight);
    vkResetCommandBuffer(f.cmd, 0);
    vkResetDescriptorPool(device_, f.tileDescPool, 0);

    // Snapshot scene state
    RenderSettings cfg;
    CelestialState cel;
    std::vector<RoutePolyline> routesSnap;
    std::vector<MarkerItem> markersSnap;
    std::chrono::steady_clock::time_point markerMotionStartSnap;
    bool markerAnimatingVisible = false;
    CameraMatrices cam;
    CameraState panCameraState;
    CameraState landing;
    bool flying;
    uint64_t revision;
    int logicalW = 1, logicalH = 1;
    double logicalDensity = 3.0;
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        cfg = settings_;
        flying = flying_;
        revision = flightRevision_;
        landing = flightTarget_;
        cel = celestial_;
        routesSnap = routes_;
        markersSnap = markers_;
        markerMotionStartSnap = markerMotionStart_;
        tileSystem_.setLimits(cfg.maxImageryZoom, cfg.maxDemZoom, cfg.imageryEnabled, cfg.labelsEnabled, cfg.terrainEnabled);
        auto elevFn = [this](double lat, double lon) { return tileSystem_.sampleElevationMeters(lat, lon); };
        cam = camera_.computeMatrices(elevFn);
        panCameraState = camera_.state();
        lastMatrices_ = cam;
        logicalW = camera_.width();
        logicalH = camera_.height();
        logicalDensity = camera_.density();
        const auto now = std::chrono::steady_clock::now();
        const double elapsed = std::chrono::duration<double, std::milli>(now - markerMotionStart_).count();
        for (const auto& marker : markers_) {
            if (marker.selectedCssScale <= 0.f || marker.id.empty() || marker.textureKey == 0x534F4E52ULL || marker.textureKey == 0x414E4348ULL) continue;
            double sx = 0.0, sy = 0.0;
            if (!camera_.project(marker.lat, marker.lon, elevFn(marker.lat, marker.lon) + marker.altOffsetMeters, elevFn, sx, sy)) continue;
            const auto motion = markerMotionFrame(marker.selectedCssScale, elapsed, false);
            const double w = marker.widthPx * motion.scale;
            const double h = marker.heightPx * motion.scale;
            const double ay = marker.anchorY + motion.liftCssPx / std::max(1.0, h);
            if (sx + (1.0 - marker.anchorX) * w >= 0 && sx - marker.anchorX * w <= logicalW &&
                sy + (1.0 - ay) * h >= 0 && sy - ay * h <= logicalH) {
                markerAnimatingVisible = true;
                break;
            }
        }
    }

    auto visibleTiles = tileSystem_.selectVisibleTiles(cam, logicalW, logicalH, logicalDensity, cfg.qualityScale);

    // Keep the same short list across polls between predictions. A one-frame
    // hint would normally expire before the Kotlin streamer can consume it.
    const double panDt = std::chrono::duration<double>(frameStart - previousPanSample_).count();
    const double horizon = hasPreviousPanSample_ && previousPanRange_ > 0 && !flying && cfg.imageryEnabled
        ? panPrefetchHorizon(length(cam.lookAtEcef - previousPanLookAt_), panDt,
                             panCameraState.rangeMeters / previousPanRange_)
        : 0.0;
    if (horizon <= 0.0 || visibleTiles.empty()) {
        panFringe_.clear();
    } else if (frameCounter_ - panPrefetchFrame_ >= 4) {
        panPrefetchFrame_ = frameCounter_;
        panFringe_.clear();
        const Vec3d offset = (cam.lookAtEcef - previousPanLookAt_) * (horizon / panDt);
        double altitude;
        ecefToGeodetic(cam.lookAtEcef + offset, panCameraState.latitude, panCameraState.longitude, altitude);
        GeoCamera predictedCamera;
        predictedCamera.setViewport(logicalW, logicalH, logicalDensity);
        predictedCamera.setState(panCameraState);
        const auto predicted = tileSystem_.selectVisibleTiles(predictedCamera.computeMatrices(
            [this](double lat, double lon) { return tileSystem_.sampleElevationMeters(lat, lon); }),
            logicalW, logicalH, logicalDensity, cfg.qualityScale);
        for (const auto& tile : predicted) {
            if (tile.screenPriority >= TileSystem::kSafetyMarginPriority) continue;
            TileKey key = tile.key;
            while (key.z > cfg.maxImageryZoom) key = {key.z - 1, key.x >> 1, key.y >> 1};
            if (key.z < 9 || imageryCache_.count(key) ||
                std::find(panFringe_.begin(), panFringe_.end(), key) != panFringe_.end()) continue;
            // Promote tiles about to cross from the safety margin onto screen.
            if (std::any_of(visibleTiles.begin(), visibleTiles.end(), [&](const VisibleTile& current) {
                return current.key == key && current.screenPriority < TileSystem::kSafetyMarginPriority;
            })) continue;
            panFringe_.push_back(key);
            if (panFringe_.size() == 6) break;
        }
    }
    previousPanRange_ = panCameraState.rangeMeters;
    previousPanLookAt_ = cam.lookAtEcef;
    previousPanSample_ = frameStart;
    hasPreviousPanSample_ = !flying;

    if (flying && plannedFlight_ != revision) {
        GeoCamera destination;
        destination.setViewport(logicalW, logicalH, logicalDensity);
        destination.setState(landing);
        auto sample = [this](double lat, double lon) { return tileSystem_.sampleElevationMeters(lat, lon); };
        landingTiles_ = tileSystem_.selectVisibleTiles(destination.computeMatrices(sample), logicalW,
                                                       logicalH, logicalDensity, cfg.qualityScale);
        plannedFlight_ = revision;
        LOGI("Flight prefetch: %zu visible tiles, up to 32 detailed", landingTiles_.size());
    }

    // Build global SceneUBO
    double elapsedSec = std::chrono::duration<double>(frameStart - startTime_).count();
    SceneUBO ubo{};
    ubo.viewProjRte = toFloat(cam.viewProjRte);
    ubo.invViewProjRte = toFloat(cam.invViewProjRte);
    splitDoubleToFloatPair(cam.eyeEcef.x, ubo.eyeEcefHi.x, ubo.eyeEcefLo.x);
    splitDoubleToFloatPair(cam.eyeEcef.y, ubo.eyeEcefHi.y, ubo.eyeEcefLo.y);
    splitDoubleToFloatPair(cam.eyeEcef.z, ubo.eyeEcefHi.z, ubo.eyeEcefLo.z);
    ubo.eyeEcefHi.w = static_cast<float>(cam.eyeAltitudeMeters);
    ubo.eyeEcefLo.w = static_cast<float>(kWgs84A);

    double sunElev = cam.localUp.x * cel.sunDir.x + cam.localUp.y * cel.sunDir.y + cam.localUp.z * cel.sunDir.z;
    double spaceT = std::clamp((cam.eyeAltitudeMeters - 70000.0) / (1100000.0 - 70000.0), 0.0, 1.0);
    double spaceBlend = spaceT * spaceT * (3.0 - 2.0 * spaceT);

    ubo.sunDirAndElev = {cel.sunDir.x, cel.sunDir.y, cel.sunDir.z, static_cast<float>(sunElev)};
    ubo.moonDirAndPhase = {cel.moonDir.x, cel.moonDir.y, cel.moonDir.z, static_cast<float>(spaceBlend)};
    ubo.localUpAndTime = {static_cast<float>(cam.localUp.x), static_cast<float>(cam.localUp.y), static_cast<float>(cam.localUp.z), static_cast<float>(elapsedSec)};
    ubo.viewportAndMode = {static_cast<float>(logicalW), static_cast<float>(logicalH), cfg.terrainEnabled ? 1.0f : 0.0f, cfg.outdoorContours ? 1.0f : 0.0f};
    ubo.contourParams = {cfg.contoursEnabled ? 1.0f : 0.0f, cfg.contourIntervalMeters, cfg.elevationColorsEnabled ? 1.0f : 0.0f, cfg.elevationColorsOpacity};
    ubo.visualParams = {cfg.reliefStrength, cfg.fogStrength, cfg.sharpenStrength, cfg.elevationNaturalPalette ? 1.0f : 0.0f};
    std::memcpy(f.uboMapped, &ubo, sizeof(SceneUBO));

    // Build terrain-draped route ribbon vertices in RTE space (with alpine DEM subdivision & fixed quad winding!)
    std::vector<GlowLineVertex> lineVerts;
    if (!routesSnap.empty()) {
        lineVerts.reserve(4096);
        double rangeM = std::max(length(cam.eyeEcef - cam.lookAtEcef), 25.0);
        double terrainLiftM = std::clamp(rangeM * 0.0022, 10.0, 220.0);
        for (const auto& route : routesSnap) {
            size_t count = route.latLonPairs.size() / 2;
            if (count < 2) continue;
            Vec4f col = unpackArgbToRgba(route.rgba);
            float halfW = std::max(4.0f, route.widthPx * 1.55f);
            for (size_t i = 0; i + 1 < count; ++i) {
                double lat0 = route.latLonPairs[i * 2];
                double lon0 = route.latLonPairs[i * 2 + 1];
                double lat1 = route.latLonPairs[(i + 1) * 2];
                double lon1 = route.latLonPairs[(i + 1) * 2 + 1];
                double approxMeters = std::hypot((lat1 - lat0) * 111320.0,
                                                 (lon1 - lon0) * 111320.0 * std::max(0.15, std::cos(lat0 * kDegToRad)));
                int subs = (cfg.terrainEnabled && approxMeters > 180.0)
                    ? std::clamp(static_cast<int>(std::ceil(approxMeters / 180.0)), 1, 24)
                    : 1;
                for (int s = 0; s < subs; ++s) {
                    double t0 = static_cast<double>(s) / subs;
                    double t1 = static_cast<double>(s + 1) / subs;
                    double latA = lat0 + (lat1 - lat0) * t0;
                    double lonA = lon0 + (lon1 - lon0) * t0;
                    double latB = lat0 + (lat1 - lat0) * t1;
                    double lonB = lon0 + (lon1 - lon0) * t1;
                    double altA = (cfg.terrainEnabled ? tileSystem_.sampleElevationMeters(latA, lonA) : 0.0) + terrainLiftM;
                    double altB = (cfg.terrainEnabled ? tileSystem_.sampleElevationMeters(latB, lonB) : 0.0) + terrainLiftM;
                    Vec3d pA = geodeticToEcef(latA, lonA, altA) - cam.eyeEcef;
                    Vec3d pB = geodeticToEcef(latB, lonB, altB) - cam.eyeEcef;
                    Vec3f a{static_cast<float>(pA.x), static_cast<float>(pA.y), static_cast<float>(pA.z)};
                    Vec3f b{static_cast<float>(pB.x), static_cast<float>(pB.y), static_cast<float>(pB.z)};
                    // Keep one canonical A->B tangent across both ends so vCross
                    // remains a parallel screen-space coordinate across each quad.
                    // B looks back at A. Negate width there to undo the reversed
                    // extrusion normal, leaving the signed cross coordinate alone.
                    lineVerts.push_back({a, b, col, {-1.f, halfW}});
                    lineVerts.push_back({a, b, col, {+1.f, halfW}});
                    lineVerts.push_back({b, a, col, {+1.f, -halfW}});
                    lineVerts.push_back({a, b, col, {-1.f, halfW}});
                    lineVerts.push_back({b, a, col, {+1.f, -halfW}});
                    lineVerts.push_back({b, a, col, {-1.f, -halfW}});
                }
            }
        }
        if (!lineVerts.empty()) {
            size_t bytes = lineVerts.size() * sizeof(GlowLineVertex);
            if (bytes > f.routeVboCapacity) {
                if (f.routeVbo) {
                    if (f.routeVboMapped) vkUnmapMemory(device_, f.routeVboMem);
                    vkDestroyBuffer(device_, f.routeVbo, nullptr);
                    vkFreeMemory(device_, f.routeVboMem, nullptr);
                }
                size_t newCap = std::max(bytes, static_cast<size_t>(65536));
                if (createBuffer(newCap, VK_BUFFER_USAGE_VERTEX_BUFFER_BIT,
                                 VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT,
                                 f.routeVbo, f.routeVboMem)) {
                    vkMapMemory(device_, f.routeVboMem, 0, newCap, 0, &f.routeVboMapped);
                    f.routeVboCapacity = newCap;
                } else {
                    f.routeVboCapacity = 0;
                    lineVerts.clear();
                }
            }
            if (f.routeVboMapped && !lineVerts.empty()) {
                std::memcpy(f.routeVboMapped, lineVerts.data(), bytes);
            }
        }
    }

    // Helper to find exact or ancestor cached texture
    auto resolveTile = [&](std::unordered_map<TileKey, GpuTexture, TileKeyHash>& cache,
                           const TileKey& req,
                           GpuTexture*& outTex,
                           TileKey& outKey,
                           GpuTexture*& outParent,
                           TileKey& outParentKey) -> bool {
        TileKey cur = req;
        outTex = nullptr;
        outParent = nullptr;
        while (cur.z >= 0) {
            auto it = cache.find(cur);
            if (it != cache.end()) {
                it->second.lastUsedFrame = frameCounter_;
                outTex = &it->second;
                outKey = cur;
                break;
            }
            if (cur.z == 0) break;
            cur = {cur.z - 1, cur.x >> 1, cur.y >> 1};
        }
        if (!outTex) return false;
        // Also resolve one ancestor for smooth fade-in
        if (outKey.z > 0) {
            TileKey anc{outKey.z - 1, outKey.x >> 1, outKey.y >> 1};
            while (anc.z >= 0) {
                auto it = cache.find(anc);
                if (it != cache.end()) {
                    it->second.lastUsedFrame = frameCounter_;
                    outParent = &it->second;
                    outParentKey = anc;
                    break;
                }
                if (anc.z == 0) break;
                anc = {anc.z - 1, anc.x >> 1, anc.y >> 1};
            }
        }
        return true;
    };

    // Separate missing lists so slow imagery NEVER starves local/fast DEM tiles!
    std::vector<TileRequest> missingImg, missingDem, missingLbl;
    missingImg.reserve(32);
    missingDem.reserve(32);
    missingLbl.reserve(16);
    auto addMissingUnique = [&](TileKind kind, const TileKey& k, float prio) {
        auto& vec = (kind == TileKind::Imagery) ? missingImg : (kind == TileKind::Dem ? missingDem : missingLbl);
        for (auto& existing : vec) {
            if (existing.z == k.z && existing.x == k.x && existing.y == k.y) {
                existing.priority = std::min(existing.priority, prio);
                return;
            }
        }
        vec.push_back({kind, k.z, k.x, k.y, prio});
    };
    // The first tile contains the camera target. Share its preview level
    // across the viewport so mixed LODs can use the same coarse ancestor.
    auto addImageryPreview = [&](const TileKey& key, int centerZ, float priority, int residentZ) {
        const int previewZ = TileSystem::previewLevel(key.z, centerZ, residentZ,
                                                       priority < TileSystem::kSafetyMarginPriority);
        if (previewZ < 0) return;
        const int shift = key.z - previewZ;
        const TileKey preview{previewZ, key.x >> shift, key.y >> shift};
        // Center detail is -1. A broad overview precedes the remaining
        // imagery, while intermediate repairs share bandwidth with detail.
        const float rank = std::max(0.0f, priority);
        const float previewRank = previewZ <= centerZ - 4 ? rank * 0.001f : 160.f + rank * 0.65f;
        addMissingUnique(TileKind::Imagery, preview, previewRank);
    };
    const int focusZ = visibleTiles.empty() ? 0 : std::min(visibleTiles.front().key.z, cfg.maxImageryZoom);

    // Record Vulkan Command Buffer (async batched tile uploads + single-pass direct swapchain render!)
    VkCommandBufferBeginInfo bi{VK_STRUCTURE_TYPE_COMMAND_BUFFER_BEGIN_INFO};
    bi.flags = VK_COMMAND_BUFFER_USAGE_ONE_TIME_SUBMIT_BIT;
    vkBeginCommandBuffer(f.cmd, &bi);

    // Zero-stall async batched tile upload directly into this frame's command buffer (up to 32 tiles/frame = 8.0 MB!)
    recordPendingUploads(f.cmd, f, 32);

    // ===== SINGLE PASS: Direct Swapchain + On-Chip Reversed-Z Depth (0 MB offscreen bandwidth!) =====
    VkClearValue clearVals[2]{};
    clearVals[0].color = {{0.02f, 0.04f, 0.07f, 1.0f}};
    clearVals[1].depthStencil = {0.0f, 0}; // Reversed-Z far plane clear = 0.0!

    VkRenderPassBeginInfo rp1{VK_STRUCTURE_TYPE_RENDER_PASS_BEGIN_INFO};
    rp1.renderPass = hdrRenderPass_;
    rp1.framebuffer = swapchainFramebuffers_[imgIndex];
    rp1.renderArea = {{0, 0}, swapchainExtent_};
    rp1.clearValueCount = 2;
    rp1.pClearValues = clearVals;
    vkCmdBeginRenderPass(f.cmd, &rp1, VK_SUBPASS_CONTENTS_INLINE);

    VkViewport vp1{0.f, 0.f, static_cast<float>(swapchainExtent_.width), static_cast<float>(swapchainExtent_.height), 0.f, 1.f};
    VkRect2D sc1{{0, 0}, swapchainExtent_};
    vkCmdSetViewport(f.cmd, 0, 1, &vp1);
    vkCmdSetScissor(f.cmd, 0, 1, &sc1);

    // 1.1 Sky Dome
    vkCmdBindPipeline(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, skyPipeline_);
    vkCmdBindDescriptorSets(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, skyPipeLayout_, 0, 1, &f.sceneDescSet, 0, nullptr);
    vkCmdDraw(f.cmd, 3, 1, 0, 0);

    // 1.2 CDLOD 3D Terrain Tiles
    vkCmdBindPipeline(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, terrainPipeline_);
    vkCmdBindDescriptorSets(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, terrainPipeLayout_, 0, 1, &f.sceneDescSet, 0, nullptr);
    VkDeviceSize vbOff = 0;
    vkCmdBindVertexBuffers(f.cmd, 0, 1, &gridVbo_, &vbOff);
    vkCmdBindIndexBuffer(f.cmd, gridIbo_, 0, VK_INDEX_TYPE_UINT16);

    // Pre-resolve tile imagery & DEM states so we can compute exact 4-edge neighbor spatial feathering!
    struct ResolvedTileDraw {
        const VisibleTile* vt = nullptr;
        GpuTexture* imgTex = nullptr;
        GpuTexture* parentTex = nullptr;
        TileKey imgKey{};
        TileKey parentKey{};
        bool hasImg = false;
        bool overview = false;
        GpuTexture* lblTex = nullptr;
        TileKey lblKey{};
        bool hasLbl = false;
        GpuTexture* demTex = nullptr;
        TileKey demKey{};
        bool hasDem = false;
    };
    std::vector<ResolvedTileDraw> drawList;
    drawList.reserve(visibleTiles.size());
    std::unordered_map<TileKey, int, TileKeyHash> resolvedImgZoomMap;
    resolvedImgZoomMap.reserve(visibleTiles.size() * 2);
    int targetImgMin = cfg.maxImageryZoom, targetImgMax = 0;
    int actualImgMin = cfg.maxImageryZoom, actualImgMax = 0;
    int targetLblMin = 30, targetLblMax = 0, actualLblMin = 30, actualLblMax = 0;
    size_t noImg = 0, coarseImg = 0, noLabel = 0, coarseLabel = 0;

    for (const auto& vt : visibleTiles) {
        ResolvedTileDraw r{};
        r.vt = &vt;

        TileKey imgReq = vt.key;
        while (imgReq.z > cfg.maxImageryZoom) imgReq = {imgReq.z - 1, imgReq.x >> 1, imgReq.y >> 1};
        if (cfg.imageryEnabled) {
            targetImgMin = std::min(targetImgMin, imgReq.z);
            targetImgMax = std::max(targetImgMax, imgReq.z);
        }
        r.hasImg = cfg.imageryEnabled && resolveTile(imageryCache_, imgReq, r.imgTex, r.imgKey, r.parentTex, r.parentKey);
        if (cfg.imageryEnabled) {
            if (!r.hasImg) ++noImg;
            else {
                actualImgMin = std::min(actualImgMin, r.imgKey.z);
                actualImgMax = std::max(actualImgMax, r.imgKey.z);
                if (r.imgKey.z < imgReq.z) ++coarseImg;
            }
        }
        // Only provider imagery can satisfy the detail request. The overview
        // is resolved below, after demand and actual detail have been recorded.
        if (cfg.imageryEnabled && needsProviderRoot(cfg.tiandituImagery, focusZ, imgReq.z, r.hasImg))
            addMissingUnique(TileKind::Imagery, providerRoot(imgReq), -0.5f);

        if (cfg.imageryEnabled && (!r.hasImg || !(r.imgKey == imgReq))) {
            addMissingUnique(TileKind::Imagery, imgReq, vt.screenPriority);
            addImageryPreview(imgReq, focusZ, vt.screenPriority, r.hasImg ? r.imgKey.z : -1);
        }

        if (cfg.imageryEnabled && !r.hasImg) {
            r.hasImg = resolveTile(overviewCache_, imgReq, r.imgTex, r.imgKey, r.parentTex, r.parentKey);
            r.overview = r.hasImg;
        }
        resolvedImgZoomMap[vt.key] = r.hasImg && !r.overview ? r.imgKey.z : -1;

        GpuTexture* lblParent = nullptr;
        TileKey lblPKey{};
        r.hasLbl = cfg.labelsEnabled && (cfg.labelOpacity > 0.01f) && resolveTile(labelCache_, vt.labelKey, r.lblTex, r.lblKey, lblParent, lblPKey);
        if (cfg.labelsEnabled && cfg.labelOpacity > 0.01f) {
            targetLblMin = std::min(targetLblMin, vt.labelKey.z);
            targetLblMax = std::max(targetLblMax, vt.labelKey.z);
            if (!r.hasLbl) ++noLabel;
            else {
                actualLblMin = std::min(actualLblMin, r.lblKey.z);
                actualLblMax = std::max(actualLblMax, r.lblKey.z);
                if (!(r.lblKey == vt.labelKey)) ++coarseLabel;
            }
        }
        if (cfg.labelsEnabled && (cfg.labelOpacity > 0.01f) && (!r.hasLbl || !(r.lblKey == vt.labelKey))) {
            addMissingUnique(TileKind::Label, vt.labelKey, vt.screenPriority + 50.f);
        }

        TileKey demReq = vt.key;
        while (demReq.z > cfg.maxDemZoom) demReq = {demReq.z - 1, demReq.x >> 1, demReq.y >> 1};
        GpuTexture* demParent = nullptr;
        TileKey demPKey{};
        r.hasDem = cfg.terrainEnabled && resolveTile(demCache_, demReq, r.demTex, r.demKey, demParent, demPKey);
        if (cfg.terrainEnabled && demReq.z >= 7 && (!r.hasDem || !(r.demKey == demReq))) {
            addMissingUnique(TileKind::Dem, demReq, vt.screenPriority + 10.f);
            if (!r.hasDem || r.demKey.z < demReq.z - 3) {
                int midDemZ = std::clamp(demReq.z - 3, 6, 9);
                if (midDemZ < demReq.z) {
                    int shift = demReq.z - midDemZ;
                    TileKey demAnc{midDemZ, demReq.x >> shift, demReq.y >> shift};
                    if (demCache_.find(demAnc) == demCache_.end()) {
                        addMissingUnique(TileKind::Dem, demAnc, vt.screenPriority * 0.05f - 800.0f);
                    }
                }
            }
        }
        drawList.push_back(r);
    }

    for (const auto& key : panFringe_) {
        if (key.z <= cfg.maxImageryZoom && !imageryCache_.count(key))
            addMissingUnique(TileKind::Imagery, key, TileSystem::kSafetyMarginPriority - 500.0f);
    }

    // Lookup neighbor's resolved imagery zoom for an actual resolved image tile (exact C++ port of
    // NativeRasterFeatherPolicy: walks BOTH coarser ancestors AND finer touching border children up to depth 4!).
    std::function<int(int, int, int, int, int)> finerBorderZoom = [&](int z, int x, int y, int facing, int depth) -> int {
        auto it = resolvedImgZoomMap.find(TileKey{z, x, y});
        if (it != resolvedImgZoomMap.end()) return it->second;
        if (depth <= 0 || z >= 20) return 99;
        // facing: 1=West border of neighbor (left col), 2=North border (top row), 4=East (right col), 8=South (bottom row)
        int a = 99, b = 99;
        if (facing == 1) {
            a = finerBorderZoom(z + 1, x * 2,     y * 2,     1, depth - 1);
            b = finerBorderZoom(z + 1, x * 2,     y * 2 + 1, 1, depth - 1);
        } else if (facing == 4) {
            a = finerBorderZoom(z + 1, x * 2 + 1, y * 2,     4, depth - 1);
            b = finerBorderZoom(z + 1, x * 2 + 1, y * 2 + 1, 4, depth - 1);
        } else if (facing == 2) {
            a = finerBorderZoom(z + 1, x * 2,     y * 2,     2, depth - 1);
            b = finerBorderZoom(z + 1, x * 2 + 1, y * 2,     2, depth - 1);
        } else {
            a = finerBorderZoom(z + 1, x * 2,     y * 2 + 1, 8, depth - 1);
            b = finerBorderZoom(z + 1, x * 2 + 1, y * 2 + 1, 8, depth - 1);
        }
        return std::min(a, b);
    };

    auto neighborImgZoom = [&](const TileKey& k, int dx, int dy, int neighborFacing) -> int {
        int n = 1 << k.z;
        int ny = k.y + dy;
        if (ny < 0 || ny >= n) return 99;
        int nx = ((k.x + dx) % n + n) % n;
        TileKey cur{k.z, nx, ny};
        while (cur.z >= 1) {
            auto it = resolvedImgZoomMap.find(cur);
            if (it != resolvedImgZoomMap.end()) return it->second;
            cur = {cur.z - 1, cur.x >> 1, cur.y >> 1};
        }
        return finerBorderZoom(k.z, nx, ny, neighborFacing, 4);
    };

    // Helper: find cached imagery ancestor at or below targetZ so feathering matches the coarser neighbor EXACTLY!
    auto findAncestorAtOrBelow = [&](const TileKey& k, int maxZ, GpuTexture*& outTex, TileKey& outKey) -> bool {
        if (maxZ < 0 || k.z <= 0) return false;
        int startZ = std::min(k.z - 1, maxZ);
        int shift = k.z - startZ;
        TileKey anc{startZ, k.x >> shift, k.y >> shift};
        while (anc.z >= 0) {
            auto it = imageryCache_.find(anc);
            if (it != imageryCache_.end()) {
                it->second.lastUsedFrame = frameCounter_;
                outTex = &it->second;
                outKey = anc;
                return true;
            }
            if (anc.z == 0) break;
            anc = {anc.z - 1, anc.x >> 1, anc.y >> 1};
        }
        return false;
    };

    bool visibleFade = false;
    for (const auto& r : drawList) {
        const auto& vt = *r.vt;

        // Keep drawing until a visible image reaches its full opacity.
        float fadeAlpha = 1.0f;
        int featherMask = 0;
        GpuTexture* bindParentTex = r.parentTex;
        TileKey bindParentKey = r.parentKey;
        if (r.hasImg && r.parentTex) {
            fadeAlpha = tileReveal(elapsedSec, r.imgTex->uploadedAtSec, r.imgKey.z - r.parentKey.z);
            visibleFade |= fadeAlpha < 1.0f;
            if (!r.overview && r.imgKey.z > 1) {
                int myZ = r.imgKey.z;
                // Check ALL 8 neighbors (4 cardinal + 4 diagonal) of the ACTUAL resolved image tile (r.imgKey)
                // so concave L-corners and shared edges match bit-for-bit across adjacent tiles with ZERO hard seams!
                int zW  = neighborImgZoom(r.imgKey, -1,  0, 4); // East edge of West neighbor
                int zN  = neighborImgZoom(r.imgKey,  0, -1, 8); // South edge of North neighbor
                int zE  = neighborImgZoom(r.imgKey, +1,  0, 1); // West edge of East neighbor
                int zS  = neighborImgZoom(r.imgKey,  0, +1, 2); // North edge of South neighbor
                int zNW = neighborImgZoom(r.imgKey, -1, -1, 4);
                int zNE = neighborImgZoom(r.imgKey, +1, -1, 1);
                int zSW = neighborImgZoom(r.imgKey, -1, +1, 4);
                int zSE = neighborImgZoom(r.imgKey, +1, +1, 1);
                int minCoarserZ = myZ;
                if (zW  >= 0 && zW  < myZ) { featherMask |= 1;   minCoarserZ = std::min(minCoarserZ, zW);  }
                if (zN  >= 0 && zN  < myZ) { featherMask |= 2;   minCoarserZ = std::min(minCoarserZ, zN);  }
                if (zE  >= 0 && zE  < myZ) { featherMask |= 4;   minCoarserZ = std::min(minCoarserZ, zE);  }
                if (zS  >= 0 && zS  < myZ) { featherMask |= 8;   minCoarserZ = std::min(minCoarserZ, zS);  }
                if (zNW >= 0 && zNW < myZ) { featherMask |= 16;  minCoarserZ = std::min(minCoarserZ, zNW); }
                if (zNE >= 0 && zNE < myZ) { featherMask |= 32;  minCoarserZ = std::min(minCoarserZ, zNE); }
                if (zSW >= 0 && zSW < myZ) { featherMask |= 64;  minCoarserZ = std::min(minCoarserZ, zSW); }
                if (zSE >= 0 && zSE < myZ) { featherMask |= 128; minCoarserZ = std::min(minCoarserZ, zSE); }
                if (featherMask != 0 && minCoarserZ < myZ) {
                    GpuTexture* matchedTex = nullptr;
                    TileKey matchedKey{};
                    // A remote, very coarse neighbor must not replace the
                    // entire tile's existing preview during the transition.
                    if (fadeAlpha >= 1.0f && myZ - minCoarserZ == 1 &&
                        findAncestorAtOrBelow(r.imgKey, minCoarserZ, matchedTex, matchedKey) &&
                        matchedKey.z == minCoarserZ) {
                        bindParentTex = matchedTex;
                        bindParentKey = matchedKey;
                    }
                    if (!useBorderParent(myZ, minCoarserZ, bindParentKey.z)) featherMask = 0;
                    // Multi-level gaps are usually a temporary placeholder. Do not
                    // download another coarse copy while the real neighbor is pending.
                    if (fadeAlpha >= 1.0f && matchedKey.z < minCoarserZ && minCoarserZ >= 4 && myZ - minCoarserZ == 1) {
                        int shift = myZ - minCoarserZ;
                        TileKey exactBack{minCoarserZ, r.imgKey.x >> shift, r.imgKey.y >> shift};
                        if (imageryCache_.find(exactBack) == imageryCache_.end()) {
                            addMissingUnique(TileKind::Imagery, exactBack, vt.screenPriority + 2100.0f);
                        }
                    }
                }
            }
        }

        // Allocate transient per-tile descriptor set from frame pool
        VkDescriptorSet tileSet = VK_NULL_HANDLE;
        VkDescriptorSetAllocateInfo dAi{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO};
        dAi.descriptorPool = f.tileDescPool;
        dAi.descriptorSetCount = 1;
        dAi.pSetLayouts = &tileSetLayout_;
        if (vkAllocateDescriptorSets(device_, &dAi, &tileSet) != VK_SUCCESS) break;

        VkDescriptorImageInfo infos[4] = {
            {imagerySampler_, r.hasImg ? r.imgTex->view : defaultWhiteTex_.view, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL},
            {imagerySampler_, (r.hasImg && bindParentTex) ? bindParentTex->view : (r.hasImg ? r.imgTex->view : defaultWhiteTex_.view), VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL},
            {imagerySampler_, r.hasLbl ? r.lblTex->view : defaultTransparentTex_.view, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL},
            {demSampler_, r.hasDem ? r.demTex->view : defaultDemZeroTex_.view, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL},
        };
        VkWriteDescriptorSet writes[4]{};
        for (uint32_t b = 0; b < 4; ++b) {
            writes[b].sType = VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET;
            writes[b].dstSet = tileSet;
            writes[b].dstBinding = b;
            writes[b].descriptorCount = 1;
            writes[b].descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
            writes[b].pImageInfo = &infos[b];
        }
        vkUpdateDescriptorSets(device_, 4, writes, 0, nullptr);
        vkCmdBindDescriptorSets(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, terrainPipeLayout_, 1, 1, &tileSet, 0, nullptr);

        TilePC pc{};
        pc.mercBounds = {static_cast<float>(vt.mercX0), static_cast<float>(vt.mercY0),
                         static_cast<float>(vt.mercX1), static_cast<float>(vt.mercY1)};
        // A float longitude has fewer steps than our grid at z19. Subtract
        // the eye in double before converting the tile origin to GPU floats.
        // Keep the original spherical path for coarse tiles and polar caps.
        if (vt.key.z >= 13 && vt.mercY0 >= 1e-5 && vt.mercY1 <= 1.0 - 1e-5) {
            const Vec3d origin = geodeticToEcef(vt.centerLat, vt.centerLon, 0.0) - cam.eyeEcef;
            const double lat = vt.centerLat * kDegToRad, lon = vt.centerLon * kDegToRad;
            pc.mercBounds = {float(std::sin(lat)), float(std::cos(lat)),
                             float(std::sin(lon)), float(std::cos(lon))};
            pc.centerRteArc = {float(origin.x), float(origin.y), float(origin.z),
                              float((vt.mercX1 - vt.mercX0) * 360.0 * kDegToRad)};
        }
        pc.imgUvRect = r.hasImg ? TileSystem::computeSubUvRect(vt.key, r.imgKey) : Vec4f{0, 0, 1, 1};
        pc.parentUvRect = (r.hasImg && bindParentTex) ? TileSystem::computeSubUvRect(vt.key, bindParentKey) : pc.imgUvRect;
        pc.demUvRect = r.hasDem ? TileSystem::computeSubUvRect(vt.key, r.demKey) : Vec4f{0, 0, 1, 1};
        pc.labelUvRect = r.hasLbl ? TileSystem::computeSubUvRect(vt.key, r.lblKey) : Vec4f{0, 0, 1, 1};

        double tileWidthM = vt.metersPerPixel * 256.0;
        float skirtDrop = static_cast<float>(std::clamp(tileWidthM * 0.14, 75.0, 25000.0));
        // Never enlarge a world-level label sheet across a city. Keep
        // a one-level fallback while the correct label sheet is loading.
        float labelAlpha = 0.0f;
        if (r.hasLbl && vt.labelKey.z - r.lblKey.z <= 1) {
            const float reveal = static_cast<float>(std::clamp(
                (elapsedSec - r.lblTex->uploadedAtSec) / 0.065, 0.0, 1.0));
            labelAlpha = cfg.labelOpacity * reveal;
            visibleFade |= reveal < 1.0f;
        }
        pc.tileParams = {fadeAlpha, labelAlpha, skirtDrop, r.hasImg ? 1.0f : 0.0f};

        double demTileMpp = r.hasDem
                                ? (kWorldCircumference * std::cos(vt.centerLat * kDegToRad) /
                                   (static_cast<double>(1 << r.demKey.z) * std::max(1u, r.demTex->width)))
                                : vt.metersPerPixel;
        pc.demParams = {r.hasDem ? static_cast<float>(r.demTex->width) : 1.0f,
                        static_cast<float>(demTileMpp),
                        static_cast<float>(featherMask),
                        r.hasDem ? 1.0f : 0.0f};

        vkCmdPushConstants(f.cmd, terrainPipeLayout_, VK_SHADER_STAGE_VERTEX_BIT | VK_SHADER_STAGE_FRAGMENT_BIT,
                           0, sizeof(TilePC), &pc);
        vkCmdDrawIndexed(f.cmd, gridIndexCount_, 1, 0, 0, 0);
    }

    // 1.3 Glowing 3D Terrain-Draped Routes
    if (!lineVerts.empty() && f.routeVbo != VK_NULL_HANDLE) {
        vkCmdBindPipeline(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, glowLinePipeline_);
        vkCmdBindDescriptorSets(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, glowLinePipeLayout_, 0, 1, &f.sceneDescSet, 0, nullptr);
        VkDeviceSize off = 0;
        vkCmdBindVertexBuffers(f.cmd, 0, 1, &f.routeVbo, &off);
        vkCmdDraw(f.cmd, static_cast<uint32_t>(lineVerts.size()), 1, 0, 0);
    }

    // 1.4 Markers / Photos / GPS Arrow Billboards
    if (!markersSnap.empty()) {
        vkCmdBindPipeline(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, billboardPipeline_);
        vkCmdBindDescriptorSets(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, billboardPipeLayout_, 0, 1, &f.sceneDescSet, 0, nullptr);

        for (const auto& mk : markersSnap) {
            auto spIt = spriteCache_.find(mk.textureKey);
            if (spIt == spriteCache_.end()) continue;
            spIt->second.lastUsedFrame = frameCounter_;

            double groundH = cfg.terrainEnabled ? tileSystem_.sampleElevationMeters(mk.lat, mk.lon) : 0.0;
            Vec3d world = geodeticToEcef(mk.lat, mk.lon, groundH + mk.altOffsetMeters);
            Vec3d rte = world - cam.eyeEcef;
            // Cull markers on far side of globe
            if (dot(normalize(world), cam.eyeEcef - world) < -50000.0) continue;

            VkDescriptorSet spSet = VK_NULL_HANDLE;
            VkDescriptorSetAllocateInfo dAi{VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO};
            dAi.descriptorPool = f.tileDescPool;
            dAi.descriptorSetCount = 1;
            dAi.pSetLayouts = &spriteSetLayout_;
            if (vkAllocateDescriptorSets(device_, &dAi, &spSet) != VK_SUCCESS) break;

            VkDescriptorImageInfo dii{postSampler_, spIt->second.view, VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL};
            VkWriteDescriptorSet w{VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET};
            w.dstSet = spSet; w.dstBinding = 0; w.descriptorCount = 1;
            w.descriptorType = VK_DESCRIPTOR_TYPE_COMBINED_IMAGE_SAMPLER;
            w.pImageInfo = &dii;
            vkUpdateDescriptorSets(device_, 1, &w, 0, nullptr);
            vkCmdBindDescriptorSets(f.cmd, VK_PIPELINE_BIND_POINT_GRAPHICS, billboardPipeLayout_, 1, 1, &spSet, 0, nullptr);

            BillboardPC bpc{};
            const double motionElapsed = std::chrono::duration<double, std::milli>(frameStart - markerMotionStartSnap).count();
            const bool sonar = mk.textureKey == 0x534F4E52ULL;
            const bool anchor = mk.textureKey == 0x414E4348ULL;
            const auto motion = markerMotionFrame(mk.selectedCssScale, motionElapsed, sonar);
            // Only GPSA carries a geographic bearing. Other markers keep their screen rotation.
            const float rotation = mk.textureKey == 0x47505341ULL
                ? static_cast<float>(projectedBearingRotation(cam, rte, mk.lat, mk.lon, mk.rotationRad, logicalW, logicalH))
                : mk.rotationRad;
            bpc.rtePosAndRot = {static_cast<float>(rte.x), static_cast<float>(rte.y), static_cast<float>(rte.z), rotation};
            float width = mk.widthPx;
            float height = mk.heightPx;
            float anchorY = mk.anchorY;
            if (sonar) {
                width *= motion.sonarWidthScale;
                height *= motion.sonarWidthScale;
                const uint32_t alpha = static_cast<uint32_t>(std::clamp(motion.sonarAlpha, 0.f, 1.f) * 255.f);
                bpc.tintColor = unpackArgbToRgba((mk.tintRgba & 0x00FFFFFFu) | (alpha << 24));
            } else {
                if (!anchor && mk.selectedCssScale != 0.f) {
                    width *= motion.scale;
                    height *= motion.scale;
                    anchorY += motion.liftCssPx / std::max(1.f, height);
                }
                bpc.tintColor = unpackArgbToRgba(mk.tintRgba);
            }
            bpc.sizeAndAnchor = {width, height, mk.anchorX, anchorY};
            vkCmdPushConstants(f.cmd, billboardPipeLayout_, VK_SHADER_STAGE_VERTEX_BIT, 0, sizeof(BillboardPC), &bpc);
            vkCmdDraw(f.cmd, 6, 1, 0, 0);
        }
    }

    vkCmdEndRenderPass(f.cmd);
    vkEndCommandBuffer(f.cmd);

    VkPipelineStageFlags waitStage = VK_PIPELINE_STAGE_COLOR_ATTACHMENT_OUTPUT_BIT;
    VkSubmitInfo submit{VK_STRUCTURE_TYPE_SUBMIT_INFO};
    submit.waitSemaphoreCount = 1; submit.pWaitSemaphores = &f.imageAvailable;
    submit.pWaitDstStageMask = &waitStage;
    submit.commandBufferCount = 1; submit.pCommandBuffers = &f.cmd;
    submit.signalSemaphoreCount = 1; submit.pSignalSemaphores = &f.renderFinished;
    if (vkQueueSubmit(graphicsQueue_, 1, &submit, f.inFlight) != VK_SUCCESS) return false;

    VkPresentInfoKHR present{VK_STRUCTURE_TYPE_PRESENT_INFO_KHR};
    present.waitSemaphoreCount = 1; present.pWaitSemaphores = &f.renderFinished;
    present.swapchainCount = 1; present.pSwapchains = &swapchain_;
    present.pImageIndices = &imgIndex;
    VkResult pres = vkQueuePresentKHR(graphicsQueue_, &present);
    if (pres == VK_ERROR_OUT_OF_DATE_KHR) {
        // Rebuild through the surface-change path so projection tracks the swapchain.
        std::lock_guard<std::mutex> lock(stateMutex_);
        surfaceChanged_ = true;
    }

    frameSlot_ = (frameSlot_ + 1) % kMaxFramesInFlight;
    frameCounter_++;

    // High-throughput 256-slot streaming queue so 20 imagery workers + 4 DEM workers + 2 label workers
    // stay 100% saturated during fast flings & rapid zooms, while labels ALWAYS stream on their dedicated pool!
    {
        if (flying && !landingTiles_.empty()) {
            // Keep rendering en-route frames from cached ancestors. Spend the
            // existing network budget on the destination, including DEM and labels.
            missingImg.clear();
            missingLbl.clear();
            missingDem.clear();
            const int landingZ = std::min(landingTiles_.front().key.z, cfg.maxImageryZoom);
            for (size_t i = 0; i < landingTiles_.size(); ++i) {
                const auto& vt = landingTiles_[i];
                auto key = vt.key;
                while (key.z > cfg.maxImageryZoom) key = {key.z - 1, key.x >> 1, key.y >> 1};
                if (cfg.imageryEnabled && !imageryCache_.count(key)) {
                    if (i < 32) addMissingUnique(TileKind::Imagery, key, vt.screenPriority);
                    // Flight prefetch targets only the destination, never the transient camera.
                    TileKey anc = key;
                    while (anc.z > 6 && !imageryCache_.count(anc))
                        anc = {anc.z - 1, anc.x >> 1, anc.y >> 1};
                    addImageryPreview(key, landingZ, vt.screenPriority, imageryCache_.count(anc) ? anc.z : -1);
                }
                if (i >= 32) continue;
                if (cfg.labelsEnabled && cfg.labelOpacity > 0.01f && !labelCache_.count(vt.labelKey))
                    addMissingUnique(TileKind::Label, vt.labelKey, vt.screenPriority);
                key = vt.key;
                while (key.z > cfg.maxDemZoom) key = {key.z - 1, key.x >> 1, key.y >> 1};
                if (cfg.terrainEnabled && key.z >= 7 && !demCache_.count(key))
                    addMissingUnique(TileKind::Dem, key, vt.screenPriority);
            }
        }
        auto cmp = [](const TileRequest& a, const TileRequest& b) { return a.priority < b.priority; };
        std::sort(missingImg.begin(), missingImg.end(), cmp);
        std::sort(missingDem.begin(), missingDem.end(), cmp);
        std::sort(missingLbl.begin(), missingLbl.end(), cmp);
        std::vector<TileRequest> merged;
        merged.reserve(256);
        size_t iImg = 0, iDem = 0, iLbl = 0;
        while (merged.size() < 216 && (iImg < missingImg.size() || iDem < missingDem.size())) {
            if (iImg < missingImg.size()) merged.push_back(missingImg[iImg++]);
            if (iImg < missingImg.size() && merged.size() < 216) merged.push_back(missingImg[iImg++]);
            if (iImg < missingImg.size() && merged.size() < 216) merged.push_back(missingImg[iImg++]);
            if (iDem < missingDem.size() && merged.size() < 216) merged.push_back(missingDem[iDem++]);
        }
        // The remaining 40+ slots are dedicated to visible place names and roads.
        while (merged.size() < 256 && iLbl < missingLbl.size()) {
            merged.push_back(missingLbl[iLbl++]);
        }
        std::lock_guard<std::mutex> lock(stateMutex_);
        if (revision == flightRevision_) pendingRequests_ = std::move(merged);
        needsRedraw_ |= visibleFade || markerAnimatingVisible;
    }

    // Update performance telemetry
    float frameMs = static_cast<float>(std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - frameStart).count());
    {
        std::lock_guard<std::mutex> lock(statsMutex_);
        stats_.frameCount = frameCounter_;
        stats_.lastFrameMs = frameMs;
        stats_.avgFps = (frameMs > 0.1f) ? (stats_.avgFps * 0.85f + (1000.0f / std::max(frameMs, 1.0f)) * 0.15f) : 60.0f;
        stats_.visibleTiles = static_cast<uint32_t>(visibleTiles.size());
        stats_.imageryCacheCount = static_cast<uint32_t>(imageryCache_.size());
        stats_.demCacheCount = static_cast<uint32_t>(demCache_.size());
        stats_.vulkanReady = true;
    }
    if (frameCounter_ == 1 || frameCounter_ % 120 == 0) {
        if (actualImgMin == cfg.maxImageryZoom && actualImgMax == 0) actualImgMin = actualImgMax = -1;
        if (targetImgMax == 0) targetImgMin = targetImgMax = -1;
        if (actualLblMin == 30 && actualLblMax == 0) actualLblMin = actualLblMax = -1;
        if (targetLblMax == 0) targetLblMin = targetLblMax = -1;
        int maxZ = 0;
        for (const auto& vt : visibleTiles) maxZ = std::max(maxZ, vt.key.z);
        TileKey cKey = visibleTiles.empty() ? TileKey{} : visibleTiles.front().key;
        TileKey cImgKey{}, cDemKey{}, dummyP{};
        GpuTexture *tI = nullptr, *tD = nullptr, *tP = nullptr;
        bool hasCI = !visibleTiles.empty() && resolveTile(imageryCache_, cKey, tI, cImgKey, tP, dummyP);
        TileKey cDemReq = cKey; while (cDemReq.z > cfg.maxDemZoom) cDemReq = {cDemReq.z - 1, cDemReq.x >> 1, cDemReq.y >> 1};
        bool hasCD = !visibleTiles.empty() && resolveTile(demCache_, cDemReq, tD, cDemKey, tP, dummyP);
        LOGI("Frame #%llu: %.2fms (%.1f fps) vis=%zu maxZ=%d center=(%d/%d/%d) imgZ=%d demZ=%d imgC=%zu demC=%zu imgTarget=%d..%d imgActual=%d..%d imgCoarse=%zu imgNone=%zu lblTarget=%d..%d lblActual=%d..%d lblCoarse=%zu lblNone=%zu imgMissing=%zu",
             static_cast<unsigned long long>(frameCounter_),
             frameMs,
             stats_.avgFps,
             visibleTiles.size(),
             maxZ,
             cKey.z, cKey.x, cKey.y,
             hasCI ? cImgKey.z : -1,
             hasCD ? cDemKey.z : -1,
             imageryCache_.size(),
             demCache_.size(),
             targetImgMin, targetImgMax, actualImgMin, actualImgMax, coarseImg, noImg,
             targetLblMin, targetLblMax, actualLblMin, actualLblMax, coarseLabel, noLabel,
             missingImg.size());
    }
    return true;
}

// ===== Public Thread-Safe API =====

void VulkanRenderer::setSurface(ANativeWindow* window, int width, int height, double density) {
    // ShantuVulkanMapHost attaches a 1x1 placeholder before the WebView
    // supplies its viewport. Do not create a swapchain or fetch tiles for it.
    if (window && (width <= 1 || height <= 1)) return;
    if (window) ANativeWindow_acquire(window);
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        if (pendingWindow_) {
            ANativeWindow_release(pendingWindow_);
        }
        pendingWindow_ = window;
        pendingWidth_ = width;
        pendingHeight_ = height;
        pendingDensity_ = density;
        surfaceChanged_ = true;
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::resizeSurface(int width, int height, double density) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        pendingWidth_ = width;
        pendingHeight_ = height;
        pendingDensity_ = density;
        surfaceChanged_ = true;
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::pause() {
    std::lock_guard<std::mutex> lock(stateMutex_);
    paused_ = true;
}

void VulkanRenderer::resume() {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        paused_ = false;
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::requestRender() {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::shutdown() {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        running_ = false;
    }
    wakeCv_.notify_all();
    if (renderThread_.joinable()) renderThread_.join();
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        if (pendingWindow_) ANativeWindow_release(pendingWindow_);
        pendingWindow_ = nullptr;
    }

    if (device_ != VK_NULL_HANDLE) {
        vkDeviceWaitIdle(device_);
        destroyFrameSyncObjects();
        if (gridVbo_) { vkDestroyBuffer(device_, gridVbo_, nullptr); gridVbo_ = VK_NULL_HANDLE; }
        if (gridVboMem_) { vkFreeMemory(device_, gridVboMem_, nullptr); gridVboMem_ = VK_NULL_HANDLE; }
        if (gridIbo_) { vkDestroyBuffer(device_, gridIbo_, nullptr); gridIbo_ = VK_NULL_HANDLE; }
        if (gridIboMem_) { vkFreeMemory(device_, gridIboMem_, nullptr); gridIboMem_ = VK_NULL_HANDLE; }
        if (stagingBuf_) {
            if (stagingMapped_) vkUnmapMemory(device_, stagingMem_);
            vkDestroyBuffer(device_, stagingBuf_, nullptr);
            vkFreeMemory(device_, stagingMem_, nullptr);
            stagingBuf_ = VK_NULL_HANDLE;
            stagingMem_ = VK_NULL_HANDLE;
            stagingMapped_ = nullptr;
        }
        if (imagerySampler_) vkDestroySampler(device_, imagerySampler_, nullptr);
        if (demSampler_) vkDestroySampler(device_, demSampler_, nullptr);
        if (postSampler_) vkDestroySampler(device_, postSampler_, nullptr);
        if (nightSampler_) vkDestroySampler(device_, nightSampler_, nullptr);
        if (sceneSetLayout_) vkDestroyDescriptorSetLayout(device_, sceneSetLayout_, nullptr);
        if (tileSetLayout_) vkDestroyDescriptorSetLayout(device_, tileSetLayout_, nullptr);
        if (spriteSetLayout_) vkDestroyDescriptorSetLayout(device_, spriteSetLayout_, nullptr);
        if (postSetLayout_) vkDestroyDescriptorSetLayout(device_, postSetLayout_, nullptr);
        if (staticDescPool_) vkDestroyDescriptorPool(device_, staticDescPool_, nullptr);
        if (cmdPool_) vkDestroyCommandPool(device_, cmdPool_, nullptr);
        vkDestroyDevice(device_, nullptr);
        device_ = VK_NULL_HANDLE;
    }
    if (instance_ != VK_NULL_HANDLE) {
        vkDestroyInstance(instance_, nullptr);
        instance_ = VK_NULL_HANDLE;
    }
    vulkanReady_.store(false);
}

void VulkanRenderer::setFlightTarget(const CameraState& target) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        flightTarget_ = target;
        flying_ = target.rangeMeters > 0;
        ++flightRevision_;
        pendingRequests_.clear();
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::setCamera(const CameraState& state) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        camera_.setState(state);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

CameraState VulkanRenderer::getCamera() const {
    std::lock_guard<std::mutex> lock(stateMutex_);
    return camera_.state();
}

void VulkanRenderer::zoomBy(double deltaZoom) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        camera_.zoomBy(deltaZoom);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::resetNorth() {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        camera_.resetNorth();
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::onTouchDown(int pointerCount, float x0, float y0, float x1, float y1) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        lastTouchTime_ = std::chrono::steady_clock::now();
        auto elevFn = [this](double lat, double lon) { return tileSystem_.sampleElevationMeters(lat, lon); };
        camera_.onTouchDown(pointerCount, x0, y0, x1, y1, elevFn);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::onTouchMove(int pointerCount, float x0, float y0, float x1, float y1) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        auto now = std::chrono::steady_clock::now();
        double dt = std::chrono::duration<double>(now - lastTouchTime_).count();
        lastTouchTime_ = now;
        auto elevFn = [this](double lat, double lon) { return tileSystem_.sampleElevationMeters(lat, lon); };
        camera_.onTouchMove(pointerCount, x0, y0, x1, y1, dt, elevFn);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::onTouchUp(int remainingPointers) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        camera_.onTouchUp(remainingPointers);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::cancelGestures() {
    std::lock_guard<std::mutex> lock(stateMutex_);
    camera_.cancelGestures();
}

bool VulkanRenderer::project(double lat, double lon, double alt, double& outX, double& outY) const {
    std::lock_guard<std::mutex> lock(stateMutex_);
    auto elevFn = [this](double la, double lo) { return tileSystem_.sampleElevationMeters(la, lo); };
    double h = std::isfinite(alt) ? alt : (settings_.terrainEnabled ? elevFn(lat, lon) : 0.0);
    return camera_.project(lat, lon, h, elevFn, outX, outY);
}

bool VulkanRenderer::unproject(double screenX, double screenY, double& outLat, double& outLon, double& outAlt) const {
    std::lock_guard<std::mutex> lock(stateMutex_);
    auto elevFn = [this](double la, double lo) { return settings_.terrainEnabled ? tileSystem_.sampleElevationMeters(la, lo) : 0.0; };
    return camera_.unproject(screenX, screenY, elevFn, outLat, outLon, outAlt);
}

double VulkanRenderer::getElevation(double lat, double lon) const {
    return tileSystem_.sampleElevationMeters(lat, lon);
}

void VulkanRenderer::getWorldWindMvp(double outMvp16[16], int& outW, int& outH) const {
    std::lock_guard<std::mutex> lock(stateMutex_);
    std::memcpy(outMvp16, lastMatrices_.worldWindCompatibleMvp.m, 16 * sizeof(double));
    outW = camera_.width();
    outH = camera_.height();
}

void VulkanRenderer::setRenderSettings(const RenderSettings& settings) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        settings_ = settings;
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::setCelestial(const CelestialState& celestial) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        celestial_ = celestial;
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::enqueueImageryTile(int z, int x, int y, int width, int height, std::vector<uint8_t>&& rgba, bool overview) {
    const TileKind kind = overview ? TileKind::Overview : TileKind::Imagery;
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        TileKey k{z, x, y};
        for (auto& existing : pendingTileUploads_) {
            if (existing.kind == kind && existing.key == k) {
                existing.width = static_cast<uint32_t>(width);
                existing.height = static_cast<uint32_t>(height);
                existing.rgbaBytes = std::move(rgba);
                needsRedraw_ = true;
                wakeCv_.notify_one();
                return;
            }
        }
        if (pendingTileUploads_.size() > 384) pendingTileUploads_.pop_front();
        pendingTileUploads_.push_back({kind, k, static_cast<uint32_t>(width), static_cast<uint32_t>(height), std::move(rgba), {}});
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::enqueueLabelTile(int z, int x, int y, int width, int height, std::vector<uint8_t>&& rgba) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        TileKey k{z, x, y};
        for (auto& existing : pendingTileUploads_) {
            if (existing.kind == TileKind::Label && existing.key == k) {
                existing.width = static_cast<uint32_t>(width);
                existing.height = static_cast<uint32_t>(height);
                existing.rgbaBytes = std::move(rgba);
                needsRedraw_ = true;
                wakeCv_.notify_one();
                return;
            }
        }
        if (pendingTileUploads_.size() > 384) pendingTileUploads_.pop_front();
        pendingTileUploads_.push_back({TileKind::Label, k, static_cast<uint32_t>(width), static_cast<uint32_t>(height), std::move(rgba), {}});
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::enqueueDemTile(int z, int x, int y, int size, std::vector<float>&& floats) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        TileKey k{z, x, y};
        for (auto& existing : pendingTileUploads_) {
            if (existing.kind == TileKind::Dem && existing.key == k) {
                existing.width = static_cast<uint32_t>(size);
                existing.height = static_cast<uint32_t>(size);
                existing.demFloats = std::move(floats);
                needsRedraw_ = true;
                wakeCv_.notify_one();
                return;
            }
        }
        if (pendingTileUploads_.size() > 384) pendingTileUploads_.pop_front();
        pendingTileUploads_.push_back({TileKind::Dem, k, static_cast<uint32_t>(size), static_cast<uint32_t>(size), {}, std::move(floats)});
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::clearImageryAndLabels() {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        clearImageryRequested_ = true;
        pendingTileUploads_.erase(
            std::remove_if(pendingTileUploads_.begin(), pendingTileUploads_.end(),
                           [](const PendingTileUpload& u) { return u.kind != TileKind::Dem && u.kind != TileKind::Overview; }),
            pendingTileUploads_.end());
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

std::vector<TileRequest> VulkanRenderer::pollTileRequests(size_t maxCount) {
    std::lock_guard<std::mutex> lock(stateMutex_);
    size_t n = std::min(maxCount, pendingRequests_.size());
    std::vector<TileRequest> out(pendingRequests_.begin(), pendingRequests_.begin() + n);
    return out;
}

void VulkanRenderer::setRoutes(std::vector<RoutePolyline>&& routes) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        routes_ = std::move(routes);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::uploadSpriteTexture(uint64_t textureKey, int width, int height, std::vector<uint8_t>&& rgba) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        pendingSpriteUploads_.push_back({textureKey, static_cast<uint32_t>(width), static_cast<uint32_t>(height), std::move(rgba)});
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::uploadNightLightsTexture(int width, int height, std::vector<uint8_t>&& rgba) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        pendingNightLights_ = {0, static_cast<uint32_t>(width), static_cast<uint32_t>(height), std::move(rgba)};
        hasPendingNightLights_ = true;
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

void VulkanRenderer::setMarkers(std::vector<MarkerItem>&& markers) {
    {
        std::lock_guard<std::mutex> lock(stateMutex_);
        auto selectedKey = [](const std::vector<MarkerItem>& list) {
            for (const auto& item : list) if (item.selectedCssScale != 0.f && item.textureKey != 0x534F4E52ULL && item.textureKey != 0x414E4348ULL) return item.id;
            return std::string{};
        };
        if (selectedKey(markers_) != selectedKey(markers)) markerMotionStart_ = std::chrono::steady_clock::now();
        markers_ = std::move(markers);
        needsRedraw_ = true;
    }
    wakeCv_.notify_one();
}

std::vector<std::string> VulkanRenderer::pickMarkers(float x, float y, float radiusPx) const {
    std::lock_guard<std::mutex> lock(stateMutex_);
    std::vector<std::string> hits;
    auto elevFn = [this](double la, double lo) { return settings_.terrainEnabled ? tileSystem_.sampleElevationMeters(la, lo) : 0.0; };
    for (const auto& mk : markers_) {
        if (mk.id.empty()) continue;
        double sx = 0, sy = 0;
        double h = elevFn(mk.lat, mk.lon) + mk.altOffsetMeters;
        if (!camera_.project(mk.lat, mk.lon, h, elevFn, sx, sy)) continue;
        const double elapsed = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - markerMotionStart_).count();
        const auto motion = markerMotionFrame(mk.selectedCssScale, elapsed, false);
        const double height = mk.heightPx * (mk.selectedCssScale != 0.f ? motion.scale : 1.f);
        const double anchorY = mk.anchorY + (mk.selectedCssScale != 0.f ? motion.liftCssPx / std::max(1.0, height) : 0.0);
        const double width = mk.widthPx * (mk.selectedCssScale != 0.f ? motion.scale : 1.f);
        double left = sx - mk.anchorX * width - radiusPx;
        double right = sx + (1.0 - mk.anchorX) * width + radiusPx;
        double top = sy - anchorY * height - radiusPx;
        double bottom = sy + (1.0 - anchorY) * height + radiusPx;
        if (x >= left && x <= right && y >= top && y <= bottom) {
            hits.push_back(mk.id);
        }
    }
    return hits;
}

std::vector<std::string> VulkanRenderer::pickRect(float left, float top, float right, float bottom) const {
    if (left > right) std::swap(left, right);
    if (top > bottom) std::swap(top, bottom);
    std::lock_guard<std::mutex> lock(stateMutex_);
    std::vector<std::string> hits;
    auto elevFn = [this](double la, double lo) { return settings_.terrainEnabled ? tileSystem_.sampleElevationMeters(la, lo) : 0.0; };
    auto addUnique = [&hits](const std::string& id) {
        if (!id.empty() && std::find(hits.begin(), hits.end(), id) == hits.end()) hits.push_back(id);
    };
    for (const auto& mk : markers_) {
        if (mk.id.empty()) continue;
        double sx=0, sy=0, h=elevFn(mk.lat, mk.lon)+mk.altOffsetMeters;
        if (!camera_.project(mk.lat, mk.lon, h, elevFn, sx, sy)) continue;
        const double elapsed = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - markerMotionStart_).count();
        const auto motion = markerMotionFrame(mk.selectedCssScale, elapsed, false);
        const double height = mk.heightPx * (mk.selectedCssScale != 0.f ? motion.scale : 1.f);
        const double anchorY = mk.anchorY + (mk.selectedCssScale != 0.f ? motion.liftCssPx / std::max(1.0, height) : 0.0);
        const double width = mk.widthPx * (mk.selectedCssScale != 0.f ? motion.scale : 1.f);
        double ml=sx-mk.anchorX*width, mr=sx+(1.0-mk.anchorX)*width;
        double mt=sy-anchorY*height, mb=sy+(1.0-anchorY)*height;
        if (mr >= left && ml <= right && mb >= top && mt <= bottom) addUnique(mk.id);
    }
    for (const auto& route : routes_) {
        const auto& c = route.latLonPairs;
        if (c.size() < 4) continue;
        double px=0, py=0;
        bool prevVisible = camera_.project(c[0], c[1], elevFn(c[0], c[1]), elevFn, px, py);
        for (size_t i=2; i+1<c.size(); i+=2) {
            double x=0, y=0;
            bool visible = camera_.project(c[i], c[i+1], elevFn(c[i], c[i+1]), elevFn, x, y);
            if (prevVisible && visible && screenSegmentIntersectsRect(left, top, right, bottom, px, py, x, y)) { addUnique(route.id); break; }
            px=x; py=y; prevVisible=visible;
        }
    }
    return hits;
}

FrameStats VulkanRenderer::getStats() const {
    std::lock_guard<std::mutex> lock(statsMutex_);
    return stats_;
}

} // namespace shantu::vk
