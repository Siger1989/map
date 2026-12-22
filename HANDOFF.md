# 山兔项目进度总结与接手交接

> **2026-12-22 / Vulkan 0.2.290（构建 297）**。录轨保留合格 GPS 航向，自由模式箭头随行进方向变化，运动朝上模式随转弯旋转地图。后台检查不再被心跳反复顺延，长时间无回调时单独重订阅定位源。模拟器结果和真机验收条件见[录轨定位与转向](docs/recording-gps-vk290.md)。

> **核对日期**：2026-12-20
> **接手顺序**：先读本页，再读 [CURRENT_STATE.md](CURRENT_STATE.md) 和 [AGENTS.md](AGENTS.md)；按任务范围查阅 [项目四项规则](docs/project-rules.md) 与 [历史交接](docs/agent-handoff.md)。

> [!IMPORTANT]
> **安全与合规红线**：远端仓库 [Siger1989/map](https://github.com/Siger1989/map) 是**公开仓库**。天地图 Key、社交云地址（`.env.local`）、签名私钥（`*.jks`）、恢复码、手机个人数据以及含私人配置的 APK **一律不可提交到源码仓库，也不可上传到公开 Release**。私人 APK 仅存放在本机 `.openai/finalNNN-neo/` 与 `.openai/vulkan-0.2.NNN/`（由 `.gitignore` 忽略），需要私库分发时仅走用户已批准的私有仓库 `Siger1989/shantu-private-delivery`。

---

## 2026-12-21 攻略自动规划和路线样式（VK289）

Android Vulkan 0.2.289，构建 296。回归时让模型给出与用户明确指令冲突的方式，验证优先采用用户要求，站点齐全后自动调用路网。检查关闭、重开、停止和手动重试。分别从草稿与收藏改色宽，确认返回对话、旧版轨迹和扫码重读。分享图上的站名箭头与沿线里程使用独立布局。完备的分段数值以明细为准。[操作和验证](docs/ai-trip-272.md)。

## 2026-12-21 攻略分段及离线分享（VK288）

Android Vulkan 0.2.288，构建 295。攻略码使用 shantu-guide:1，保留原有路线码入口。读取时先预览，用户确认后才写入本地攻略。分段按原始路线累计，扫码简化线保留原始分段米数。底图不可用时的示意图和只有直线的攻略都需保留提示。验证入口见 [攻略说明](docs/ai-trip-272.md)。

双图快速切换时以最新视口为准，交换链尺寸失效走重建并同步投影。复查时分别确认上下图瓦片可用性和退出双图后几何比例。地形遮挡测试补齐了地图测试对象的接口。

## 2026-12-20 标记一级菜单、攻略分享及图源（VK286）

Android Vulkan 0.2.286，构建 293。图源库初始化后选择内置腾讯卫星。旧默认必应或天地图影像升级时切换一次，之后以手动选择为准。独立攻略线路的 hidden 保存在攻略内，旧版线路显隐覆盖保存在攻略偏好中。检查图片分享时核对可见站点、路线、引线和文字，确认没有混入其他普通标记。底图不可用时使用明确标注的位置示意图。

点地图上已有标记先显示小卡，可直接连续切点。再点已选标记或点「详情 / 编辑」进入完整编辑器。收藏攻略中的站点也先显示小卡，并定位到该站。双图提供独立的简短菜单。回归时检查空白收起、连续换点、返回对应攻略、独立攻略和普通标记数据隔离。保留 VK282 的自动取景与距离标签。

## 2026-12-20 攻略定位与标记详情（VK282）

Android Vulkan 0.2.282，构建 289。手机交互复查按「收藏 → 攻略 → 标题 → 站点 → 返回攻略」和「地图名称 → 标记详情」两条路径进行。检查可视区时让目标先离开当前画面，再点标题，确认路线与分段距离落在面板下方。同步查看 [使用说明](docs/ai-trip-272.md)。

距离在 `guideDistances.ts` 沿线计算。安卓 Vulkan 使用空拾取编号的地形文字图元，Web 预览按各地图投影。Vulkan 编译使用 `-ffast-math`，原生投影入口需要先解析可选海拔，避免把 NaN 传入被优化掉有限值判断的 C++ 分支。验证需同时看原生画面和折线距离测试。

## 2026-12-20 攻略收藏与地图联动（VK277）

Android Vulkan 0.2.277，构建 284。「工具 → AI 攻略 → 收藏整份攻略」，后续通过「收藏 → 攻略」查看。新攻略使用独立本机快照，避免改动普通收藏及其他攻略的同名点。旧版使用原始保存编号建立只读分组来源，显隐、改名、移除分组单独记录。旧版缺失的正文和跨批次复用点无法逆推。通用收藏导出当前不含独立攻略。参见 [操作与边界](docs/ai-trip-272.md)。

检查时分别覆盖原先的栏目顺序、生成后收藏、重新读取、地图点开、整份显隐与单点显隐组合、共享地点、删除隔离及存储失败。应用升级不清数据，不在真机写入测试攻略。VK277 真机已确认版本、入口和旧分组计数。独立模拟器已测整份收藏、单点及整份显隐、退后台后重启、点地图开备注与删除隔离。切换后约 0.6 秒强停的一轮重启仍是前一显示状态，正常退后台再重启时显示偏好保留。197 项前端定向测试、84 项 JVM 测试和 TypeScript 通过。

## 2026-12-20 AI 自动定位与地图标记（VK276）

Android Vulkan 0.2.276，构建 283。VK275 复现路径为生成后点收藏，再点「看地图」，保存分支传空预览导致相机没有目标。VK276 将相机取景与图层数据分开，保存仍从持久层绘制，取景保留站点坐标。默认按需定位，可在输入框上方关闭。地名匹配优先核对本地库，无地址的云南点可由附近同市地址辅助判断。核对完成后自动看图，点草稿标记返回本站，用户选择后再持久化。旧的示例专属宽松匹配已移除。[入口和数据范围](docs/ai-trip-272.md)。

TypeScript、173 项前端定向测试、84 项 JVM 测试通过。覆盖实际离线昆明四站、查无结果与同名冲突、过期定位、刷新失败、保存后重新取景。地图尺寸测试改查 WebTerrainMap 中的现有实现。真机确认覆盖升级、自动定位开关、离线三站收起看图与点标记回看备注。独立模拟器已验证重复保存保留原标记，拖离行程后再点看地图恢复三站取景。360×780、390×844 两种宽度使用模拟模型响应检查对话与收藏流程。没有代用户发送定位或调用模型，实际模型与定位全程待验。

## 2026-12-20 AI 行程与标记备注（VK275）

Android Vulkan 0.2.275，构建 282。入口「工具 → AI 攻略 → 资料」。用户选择定位、天气、收藏地点、轨迹端点、公开文章或截图后，可通过兼容接口请求带逐站备注的攻略。模型负责提议，坐标来自本机或地点核对。支持编辑备注、样式、顺序，预览点线面，以及按道路规划骑行、步行、驾车。保存前检查同位置同名标记，已有备注默认保留。详见 [操作说明](docs/ai-trip-272.md)。

验证为 TypeScript、169 项 Node 测试、84 项 Android JVM 测试和 optimized APK 完整性检查。桌面公开样本验证按路骑行与高程采样、中文网页提取。受登录或网络限制的文章需粘贴或截图。独立模拟器实测读取公开中文网页、选图与移除、修改示例备注、预览区域、三站按路骑行与爬升、重复保存确认并取消。真机已从 VK274 覆盖安装，系统回读版本正确。尚未发送真实资料给模型，不把示例当作在线验收。包内不再附旧 Gemini 解锁文件，覆盖安装保留本机设置。

## 2026-12-20 AI 网络及模型选择（VK274）

Android Vulkan 0.2.274，构建 281。「工具 → AI 攻略 → 服务设置」可选模型、刷新同源模型清单和手动输入，按服务地址保存模型名。新增所有 AI 服务共用的自动、始终代理和始终直连。独立选择连接，不改变地图和其他应用网络。详见 [设置说明](docs/ai-trip-272.md)。

- TypeScript、Node 166 项、JVM 定向 81 项、优化 APK、签名、16 KB 对齐、四 ABI、图源和地名数据检查通过。未跑完整 lint。已核对私有交付远端大小和 SHA-256。
- 已在一台 Android 真机从 VK273 覆盖安装，系统代理自动发现与模型清单刷新成功。电脑回放清单 75 项全部保留。独立模拟器切换自定义服务，使用测试地址和模拟凭据验证 HTTPS CONNECT，仅检查代理握手，测试后已清理。未更改真机 VPN 或代理应用配置。
- 返回清单不保证生成权限。模型端可返回 HTTP 429，包括当前项目配额为零的情况。客户端只展示通用 429 提示，未透传上游错误正文。未完成真机逐模型生成、长期录轨、其他设备和 HarmonyOS 原生验收。

## 2026-12-20 Gemini 私人测试（VK273）

Android Vulkan 0.2.273，构建 280。服务设置新增 Gemini，使用原生固定 Google HTTPS 接口，可在设备保存、更换、移除密钥。可选私人配置仅在 Vulkan 私人包构建时传入加密文件，解锁材料分开离线保管。切换到其他提供商不会传递设备密钥。多站预览增加地图边距，收起窗口后检查完整标签。见 [攻略说明](docs/ai-trip-272.md)。

- TypeScript、Node 163 项、JVM 定向 76 项、优化 APK、签名对照、16 KB 对齐、四 ABI、图源和地名数据核对通过。未跑完整 lint。私有交付已核对远端大小与 SHA-256，源码不带私人配置。
- 电脑请求 Google 接口返回两站攻略。回放响应到真实解析与本地地名包，确认歧义候选后得到两标记一条示意线。Java 解封验证通过。避免使用实际授权做自动重复调用。
- 独立模拟器从 VK272 覆盖安装，错误码被拒，测试凭据保存、重启读取、确认移除均正常。离线示例收起后可见三个完整地名及连线。模拟器未导入真实凭据。真实手机联网、竖屏键盘、后台定位及 HarmonyOS 原生未验收。服务授权失效时先检查 Google AI Studio 和设备网络。

## 2026-12-20 AI 攻略对话（VK272）

- 「工具 → AI 攻略」。OpenAI 兼容接口，用户自行设置临时密钥。切换服务时清空密钥与对话。模型只提出站名、城市与说明。地图检索核对候选，未核对处断开，示意线不能当道路导航。确认收藏复用工作区存储与回滚。
- TypeScript、162 项 Node 测试、74 项 Android JVM 定向测试、优化包及远端完整性校验通过。第一次 JVM 构建遇到模拟连接属性与系统静态方法同名，修改测试对象后重跑通过。
- 独立 MuMu 1 覆盖安装，验证入口、设置、昆明本地三站示例、收起看图、保存及强停后重启恢复。横屏首次定位有顶栏遮挡标签的可能，缩小一级可看全。真实模型调用、真机、竖屏输入法与弱网仍待验证，示例不代表真实 API 接入验收。未改计费和账户设置。

## 2026-12-20 规划线样式与开放地点（VK271）

- WorldWind 发光线与普通面分批。Vulkan 整批替换路线，并修正发光条带顶点、近裁剪与着色器。MuMu 1 同一条昆明 3D 路线 4 次往返方向交替拖动，固定 ROI 实黄像素超过 3500 的录屏帧由 46/204 变为 0/216、0/231。仅测该场景，不代表真机或其他路线。
- 新增单独的云南 OSM 地点包 20,132 条，区域点需核对入口。独立机搜索真实商户，观察到离线 OSM 命中、在线 Photon 合并、选择后图钉及应用重启保留。开放数据不保证覆盖新店。高德授权服务默认关闭，无密钥或部署，模拟接口测试不代表真实上游。
- TypeScript、154 项 Node、70 项 JVM 定向测试、发光线回归、优化构建和包校验通过。已核验私人交付仓库的版本与 SHA-256。无真机、长期后台、真实高德短链接网络或 HarmonyOS 6.1 验收。

## 2026-12-20 照片标记、分享位置与地名检索（VK268 至 VK270）

- VK267 在独立 Android 15 模拟器复现添加照片后同一标记消失。268 的普通图钉兜底恢复，连续帧验证了选中浮动和扩散。269 对关联照片先按标记 ID 分组，投影不可用时保留原点。覆盖安装后旧照片出现缩略图，点开对应标记再点图可查看大图。回归重点是冷启动、倾斜视角、原本隐藏的标记和共享坐标的多个对象。
- 只解析可唯一确认坐标的受支持位置链接。普通地点文字须由用户明确点搜索，未知链接不发送给地名接口。系统搜索由用户触发并标明核对位置，跳转高德仅传搜索词。设备可能不提供 Geocoder。搜索结果、地图气泡和选中快捷卡均注意长名称换行，编辑中为单行。
- 离线候选取自 [GeoNames 中国数据](https://download.geonames.org/export/dump/CN.zip)（CC BY 4.0），用 Python 3.10 以上运行 \`python scripts/build-geonames-cn.py <CN.zip>\` 生成 \`public/place-cn\`。对齐前两字 UTF-16 分桶与 JS 读取规则，许可和修改说明见同目录 LICENSE.txt。共 903781 条记录，按类型和名称过滤后约 88.9 万条可参与检索。只作参考，不能用行政区中心替代商店、景点入口，不能推断商户覆盖率。地图与路线使用自动源时按前缀查一个本地文件，指定城市时暂停这个补查。搜索框额外支持可见标记、系统补查。
- 定向 JS 143 项、Android JVM 52 项、TypeScript、原生动效断言均通过。双端搜索对照采用相同在线响应与 10 个选定名称，仅在线首批完全同名命中 8 个，补充后 9 个。仅代表此批样本，含从离线库挑出的地名。
- VK270 独立 Android 15 覆盖安装成功。关闭模拟器 Wi-Fi 与数据后，分享山名文字并确认搜索，得到带 GeoNames 来源的离线候选。已恢复网络。长名在收藏搜索、快捷卡和地图标记完整换行。导入新图、关闭面板、冷启动后均有缩略图，可以重新点开照片。设备 Geocoder 返回不可用，已验证高德网页收到原词，页面要求登录，未登录。未装微信、高德客户端，不代表真实手机验收。
- 遗留问题：3D 约 16 级横向拖动后右半幅卫星影像长时间模糊，重启仍可见。复测时区分断网恢复、缓存占位和真实影像请求；本轮未调整瓦片代码。手机端国内商户查询如需显示高德候选，先确认有适用服务授权、服务端密钥和展示范围，并验证坐标转换。
- 本次按原配置保留四 ABI、私有资源、签名和 16 KiB ZIP 对齐。Android 优化构建复用现有 CAD 原生库，未跑全量 lint、完整真机和后台测试。勿公开分发私有包。

## 2026-12-20 地球视角拼接和标注复测（VK267）

- 起点为 266 的 b9b1f3b6。旧版离线概览直接进入正式缓存，低层级提前返回会留下异色块。公开海域第 4 级样点概览 RGB 均值约为 15、27、51，天地图为 7、6、40。新增 Overview 类型独立排队、独立缓存，缺图时优先补同源一级图，仅在父图和相邻层级实际匹配时做边缘过渡。概览与正式影像上限分别为 148 和 704，原合计为 768，后续需要关注低内存手机的峰值和长距离回拖。
- 影像和标注任务分别从 20、2 调到 16、6，先唤醒首批影像及可见标注，文字淡入由 140 缩至 65 毫秒。个人已保存路线走独立渲染路径，未改动。图层速度以可见细节估计，未把色彩样点等同于文字或道路请求。
- 复测时先确认天地图影像选中。两版均在同一台独立模拟器分别清一次测试应用，依次测三处公开坐标，按同一组手势缩放、俯仰并等待。保留图源截图、远景和城市截图、取样方法、逐帧比例和条形图于私有交付的 Shantu-VK267-validation.zip。本机复测脚本在 .openai/compare-1219/next/compare267。第三点两类样点均只快约 0.21 秒，截屏间隔约 0.15 秒。不要外推为全场景提速或真机验收。
- 通过 38 项定向 JVM 测试、3154 次原生策略断言、10 个着色器校验和四 ABI 构建，未跑全量 lint。私包 168630762 字节，SHA-256 为 a00ecac6acbabff726b5cc90b73a0771c2a6f227ae36c664a9c2b9ebf4f643bd。继续验证高速拖动、弱网、实机同图源和实际路线入口。原图自身拼接、远景与近景混合的剩余色差仍需分开排查。

## 2026-12-20 近景影像与加载复测

以 [CURRENT_STATE.md](CURRENT_STATE.md) 顶部的 266 记录为准。沿用当前分支，基线是 264（14994b76）。仅更新 Android Vulkan，保留独立 Neo。安装前请保存并结束录轨。个人手机上截图的具体构建和图源还没核实。下一次复测先检查图源响应，等真实图片恢复后再清独立测试机缓存，按同一路线复测。重点核对高倍旋转、街道直线、整片水域色带和标注是否已加载。勿把几何数值测试当成底图分辨率提升。

## 2026-12-19 晚间更新

请先查看 [CURRENT_STATE.md](CURRENT_STATE.md) 顶部的 264 记录。分支 `codex/old-engine-tilt-dual-20261105` 从 262（2d8b4aa9）继续。Android 当前私人测试版本为 Vulkan 264（271），独立 Neo 257（264）保留。263 在两处冷加载退步，使用 264 验收。下一步复测最初两秒速度、真机锁屏后重新补图、地名字号、俯仰偶发掉帧和后台定位。264 的模拟器锁屏 20 分钟通过点数检查，尚无真机结论。旧快照仅供追溯，实际同步情况以 Git 为准。

## 1. 历史工作区、分支与双轨产物快照

| 项目 | 当前真实状态（2026-12-19 核实） |
| --- | --- |
| 当前开发目录 | 本机 `D:/山兔地图`（原主开发机为 `D:/ShantuEngineResearch/old-engine-20261105`） |
| Git 分支与 HEAD | 分支 `codex/old-engine-tilt-dual-20261105`，`HEAD` 仍在 `d6f5704e`（`0.2.251-neo`，2026-12-06），与 `origin/codex/old-engine-tilt-dual-20261105` 对齐；**不是 `main`** |
| **未提交工作区改动** | **非常多（跨越 `0.2.252-neo` → `0.2.256-neo` 及 `Vulkan 0.2.256`–`0.2.258`）**：51 个已跟踪文件已修改，外加新目录/文件 `mobile-native/vulkan-engine/`、`mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/`、`NativeMapHostBridge.kt`、`TripLinkageBridge.kt`、`modules/trips/`、`modules/map/WebTerrainMap.tsx`、`modules/map/CelestialSkyOverlay.ts`、`modules/position/manualPose.ts` 及 4 组新单测。**切勿执行 `git checkout -- .` 或 `git clean`！** |
| 稳定线（WorldWind 混合引擎）最新 APK | `.openai/final256-neo/Shantu-0.2.256-oldengine-neo.apk`（2026-12-14）<br>• 版本 `0.2.256-neo` / 构建号 `263` / 包名 `com.shantu.oldengine` / 应用名「山兔·优化」<br>• 大小 `166,192,190` B / SHA-256 `9e0f2703be1b8d100d78b35fba2025cd9b3b98b7b5edb0b79537c2a126aa6aeb`<br>• 校验：原签名（`4a941b9d…6f9f`）、16 KiB 对齐、私人天地图 + 39 项私有图源、2,064 份网页资源、8 份原生 `.so` 均已回读通过 |
| 新引擎线（自研 C++17 + Vulkan 1.1）最新 APK | `.openai/vulkan-0.2.258/Shantu-0.2.258-vulkan.apk`（2026-12-16，独立包名可与旧引擎共存）<br>• 版本 `0.2.258-vulkan` / 默认构建号 `265` / 包名 `com.shantu.vulkan` / 应用名「山兔·VK258」<br>• 大小 `168,480,002` B / SHA-256 `3168d0bf8fd6d719cf35a7b2a585b2054a83514b188433ddb669592874ef6f8e`<br>• 历史迭代包：`.openai/vulkan-0.2.256/`（SHA-256 `0090e944…`）、`.openai/vulkan-0.2.257/`（SHA-256 `143d622c…`）均保留<br>• 注意：`.openai/vulkan-0.2.258/` 尚未单独写出 `.sha256` 校验文件，且尚未走完 `verifyNNN.py` 级自动化回读验收 |

> [!WARNING]
> **提交前必须过滤非项目/中间文件**（禁止 `git add -A`）：
> 1. 既有非项目目录/试验文件：`.agents/`、`.stitch/`、`tests/jilin1-source-preparation.test.mjs`。
> 2. Vulkan 着色器中间产物：`mobile-native/vulkan-engine/.spv_build/`（`compile_shaders.py` 已把校验后的 SPIR-V 写入 `src/generated_shaders.h`，`.spv_build/` 无需入库，建议补入 `.gitignore`）。

---

## 2. 当前技术架构（Hybrid 双引擎并行）

用户 2026-10-28 批准的 **React/TypeScript/CSS 界面 + 原生地图渲染 + 原生系统服务** 路线保持不变。2026-12-16 通过新增公共接口 `NativeMapHostBridge`，在同一套 React UI 与 `ShantuNativeMap` JSON 协议之下实现了 **WorldWind 稳定引擎** 与 **自研 Vulkan 1.1 引擎** 的编译期/运行期双轨切换：

```mermaid
flowchart TD
    UI["React / TypeScript / CSS 界面<br/>app/ + modules/ (WebView 叠层)"]
    ACT["NativeReactActivity.kt<br/>读取 R.bool.shantu_vulkan_engine + Vulkan 能力检测"]
    BRIDGE["NativeMapHostBridge 接口<br/>统一 ShantuNativeMap JSON 协议"]
    WW["WorldWind 稳定宿主<br/>NativeReactMapHost.kt<br/>包名: com.shantu.oldengine"]
    VK["Vulkan 1.1 宿主<br/>ShantuVulkanMapHost.kt + ShantuVulkanController.kt<br/>包名: com.shantu.vulkan"]
    CXX["C++17 原生渲染器 (libshantu_vulkan.so)<br/>CDLOD 49x49 · HDR + CAS · Reversed-Z · GLSL 450"]
    SYS["共享原生系统服务<br/>RecordingService / OemBackgroundKeepalive / TripLinkageBridge / SocialNotifications"]
    WEB["本机浏览器预览 (MapLibre)<br/>仅用于 UI 交互验证，非安卓渲染等价物"]

    UI --> ACT
    ACT --> BRIDGE
    ACT --> SYS
    BRIDGE -->|"shantu_vulkan_engine=false"| WW
    BRIDGE -->|"shantu_vulkan_engine=true 且支持 Vulkan"| VK
    VK --> CXX
    UI -.->|"phone-preview.html (9174)"| WEB
```

- **界面与业务**：`app/`、`modules/`（本轮已将 `WebTerrainMap` 与 17 个次级面板按需拆包瘦身）。
- **原生系统服务**：轨迹记录/看门狗（`mobile/android/src/com/guanyun/weather/`）、跨品牌防冻结与权限桥接、行程日历/分享/深链桥接、通知与浮窗（`mobile-native/hybrid/src/main/java/com/guanyun/weather/`）。
- **勿混淆遗留代码**：`mobile-native/app/src/main/java/com/shantu/nativeapp/recording/` 下的纯原生重写记录栈（`recording-v1.json`）**当前 APK 未使用**，不要改动或混用。

---

## 3. 近期阶段进度总结（2026-12-06 → 2026-12-19）

### 第一阶段：户外录轨可靠性与跨品牌防冻结（`0.2.250` → `0.2.251-neo`，已提交至 `HEAD d6f5704e`）
- **0.2.250-neo（12-06，构建号 257）**：解决户外录轨长直线与误报红错——默认精度门槛 5 m → 30 m（旧默认自动单次迁移）、轨迹线保持连续不断档、20 秒内 GPS 优先于网络定位、晚到超时放宽至 120 s、静止防抖、质量提示与红错分离、`AlarmManager` 5 分钟看门狗、后台定位与电池优化豁免门禁清单。
- **0.2.251-neo（12-06，构建号 258）**：基于 OPPO `PKJ110`（ColorOS `V17.0.0`）无线 ADB 实机诊断（确认系 Hans 墓碑冻结而非进程崩溃），新增 90 s 心跳 / 180 s 无定位冻结检测与自动重绑 GPS/唤醒锁自愈；新增 `OemBackgroundKeepalive.kt` 支持主流国产/国际品牌防冻结及自启动安全跳转（受签名权限保护时回退应用详情页并 Toast 指引）。已通过无线 ADB 覆盖安装到用户手机待户外长测。

### 第二阶段：行程联动、主图视觉与天文昼夜、手势姿态精修（`0.2.252-neo` → `0.2.256-neo`，**已出 APK，源码尚未提交 Git**）
| 版本（日期 / 构建号） | 核心已完成功能 | 关键代码入口 |
| --- | --- | --- |
| **0.2.252-neo**<br>（12-13 / 259） | 1. **行程联动（航班 / 高铁 / 火车）**：离线机场与火车站坐标库、短信/12306/日历/`shantu://trip` 本地解析、3D 抬升航线弧/高铁流光轨/巡航客机与车头徽章、「工具 → 行程联动」面板、安卓 `TripLinkageBridge.kt`（只读本地扫描日历 + `ACTION_SEND` + 深链）。<br>2. **主图视觉升级**：远山大气雾、卫星微山影（Igor 算法）、等高线主次层级、低饱和「自然地貌」高程色带。<br>3. **移动端性能优化**：浏览缓存读写分离与延迟 LRU 批量刷盘、天地图 `t0–t7` 负载均衡、原生玻璃零分配 `onDraw`、前端按需拆包。<br>4. **UI 精修**：修复收藏打开时 `allow-discrete` 顶部色差/圆角漏图、去除双倍玻璃叠层与底栏黄框焦点、优化图源列表布局。 | `modules/trips/`、`TripLinkageBridge.kt`、`NativePersistentBrowseCache.kt`、`BoundedTileNetwork.kt`、`NativeReactGlassBackdrop.kt`、`WebTerrainMap.tsx`、`elevationColors.ts` |
| **0.2.253-neo**<br>（12-14 / 260） | 1. 图层面板新增「行程图层」常驻开关与管理直达入口，支持「锁定 / 隐藏 UI」常驻，移除左下角遮挡浮卡。<br>2. 补齐行程起降/发到时刻与次日标记。<br>3. 安卓原生行程叠加层改用 60fps `ProjectionFrame.nativeFrame` 显式海拔投影，解决拖动期丢帧与断档。<br>4. 路线陡坡提示统一 `minZoom = 14.5` 防挤字。<br>5. 零流量本地昼夜天空过渡。 | `LayerPanel.tsx`、`TripMapOverlay.tsx`、`RouteWarnings.ts`、`NativeBridgeOverlayRenderer.kt`、`ClearDaySkyLayer.kt`、`sky.ts` |
| **0.2.254-neo**<br>（12-14 / 261） | 3D 地图天空与「日月观星」1:1 天文同源同步：原生端按 UTC 计算精确太阳直射点并转世界向量 `uSunDir`，随经纬度与相机视线实时呈现正午蔚蓝、日出日落方向暖霞、太阳日盘与深蓝星空；网页端用 `astronomy-engine` 同步。 | `ClearDaySkyLayer.kt`、`modules/map/sky.ts`、`WebTerrainMap.tsx`、`tests/solar-sky-sync.test.mjs` |
| **0.2.255-neo**<br>（12-14 / 262） | 1. **导航路线搜索防输入法遮挡**：软键盘弹出或可视高 `<= 580px` 时收起非当前起终点与冗余区块，精确取 `visualViewport`/`innerHeight`/`--shantu-visual-height` 最小值并支持自动锚定回退。<br>2. **常规地图日月天象与地球轨道昼夜晨昏线**：原生新增零依赖 Meeus 月球星历与 3D 月相（暗海+月晕）、轨道高度（220–1600 km）平滑入深空与大气蓝边、`EarthTerminatorProgram` 渲染受光面/晨昏线/夜影 + NASA `black_marble_2016` 城市夜灯；网页端同步 `CelestialSkyOverlay.ts`。 | `routeCompact.css`、`FloatingSearch.tsx`、`floatingGeometry.ts`、`ClearDaySkyLayer.kt`、`CelestialSkyOverlay.ts`、`tests/route-search-ime.test.mjs` |
| **0.2.256-neo**<br>（12-14 / 263） | **方向箭头模式调角度仅保留倾斜度、移动后朝向自动回正**：新增 `manualPose.ts` 将手动姿态拆为常驻 `pitch` 与临时 `bearing`；仅调俯仰不锁朝向，旋转后保留倾斜度并在发生真实移动（`follow.onFollow`）时自动释放临时 `bearing` 回正方向；原生 `followPosition` 原子下发可选 `bearing`（保持缩放与倾斜度，且 `device` 模式防高频罗盘打断动画），主双图共享。 | `modules/position/manualPose.ts`、`forwardCamera.ts`、`cameraSync.ts`、`NativeReactMapHost.kt`、`tests/manual-pose-realign.test.mjs` |

### 第三阶段：自研 C++17 + Vulkan 1.1 原生 3D 地图引擎（`0.2.256` → `0.2.258-vulkan`，2026-12-16，**已出 3 版独立测试 APK，源码尚未提交 Git**）
- **零 UI 改动接入**：抽离 `NativeMapHostBridge.kt`，在 `NativeReactActivity.kt` 中按 `R.bool.shantu_vulkan_engine` 与 `ShantuVulkanMapHost.isVulkanSupported()` 自动挂载 `ShantuVulkanMapHost`；在 `mobile-native/hybrid/build.gradle.kts` 新增第三种独立构建模式 `-PvulkanEngine=true`（包名 `com.shantu.vulkan`，应用名 `山兔·VK258`，不覆盖现有 `com.shantu.oldengine`）。
- **C++17 Vulkan 核心渲染管线（`mobile-native/vulkan-engine/`）**：
  - `vk_renderer.cpp/.h`（2,695 行）：HDR 离屏渲染（`R16G16B16A16_SFLOAT`）+ Reversed-Z 无限远深度（`D32_SFLOAT`）、49×49 高精 CDLOD 网格与裙边、双帧并行异步 Staging Ring（8 MB/帧）、延迟资源回收、16 KiB ELF 页对齐（`-Wl,-z,max-page-size=16384`）。
  - `geo_camera.cpp/.h`：双精度 RTE（Relative-To-Eye）防抖相机、平滑目标高程跟踪（拖动山地无过山车起伏）、双指俯仰/缩放旋转手势、射线-椭球+DEM 精修反投影、输出 WorldWind 兼容 ECEF MVP 供 React 侧 `ProjectionFrame`（如行程图层/标记脉冲）无缝复用。
  - `tile_system.cpp/.h`：视锥四叉树瓦片调度、父级瓦片 180 ms 平滑交叉淡入、CPU Float32 DEM 缓存实时高程采样。
  - **5 套 GLSL 450 着色器**（`compile_shaders.py` 经 NDK `glslc` + `spirv-val` 预编译为 `generated_shaders.h`）：
    - `sky.vert/.frag`：与 `ClearDaySkyPalette` 同步的 Rayleigh/Mie 物理大气、HDR 太阳/月相、星空与户外暗色等高线背景。
    - `terrain.vert/.frag`：5-tap 无缝 DEM 梯度与山谷凹度、微地形法线细节、实时等高线、自然地貌高程色带、昼夜晨昏线与 NASA Black Marble 城市夜灯、瓦片边界羽化。
    - `glow_line.vert/.frag`：GPU 连续径向发光路线/轨迹/区域线。
    - `billboard.vert/.frag`：纹理广告牌标记与照片针。
    - `postprocess.vert/.frag`：线性空间 AMD FidelityFX CAS 启发式锐化 + Filmic/ACES 混合色调映射 + sRGB 输出。
- **Kotlin 宿主与高速瓦片管道（`mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/`）**：
  - `ShantuVulkanMapHost.kt`（1,307 行）与 `ShantuVulkanController.kt`（1,251 行）：100% 复用现有私人天地图、39 项私有图源、GCJ02/BD09 纠偏、内置 FABDEM + repair DEM、离线缓存策略与 React UI。
  - `VulkanFastTileHttp.kt`（346 行）：基于 MuMu 三引擎对比基准（旧引擎 vs 奥维 vs Vulkan）优化，含 48 MB 内存 LRU + 128 MB 持久化磁盘缓存、天地图并发限流（8 并发 + 302010/429 退避防封锁）、4 线程独立 DEM 调度与海外 AWS S3 超时 30 秒熔断（防止国内直连时 DEM 超时拖死天地图影像）。

---

## 4. 如何复现、验证与打包

### 4.1 本机网页预览（仅验 React UI 布局与交互）
```powershell
# 终端 1：轻量本地 API（127.0.0.1:3108）
$env:SHANTU_LAYOUT_ROOT='D:\山兔地图'; $env:SHANTU_SERVER_LIBRARY='1'; $env:SHANTU_NO_OPEN='1'
node .openai/web-layout-api/server.mjs

# 终端 2：私人手机预览（127.0.0.1:9174/phone-preview.html，读取本机天地图 Key 且不打印）
npm run dev:apk-preview
```

### 4.2 常用定向检查命令
```powershell
# TypeScript 静态类型检查
npx tsc --noEmit --pretty false

# 0.2.252–0.2.256 新增核心 Node 单测
node --experimental-strip-types --test tests/trip-linkage.test.mjs tests/solar-sky-sync.test.mjs tests/route-search-ime.test.mjs tests/manual-pose-realign.test.mjs tests/layer-window.test.mjs tests/search-viewport.test.mjs

# 轨迹记录与导航核心 Node 单测
node --experimental-strip-types --test tests/recording-accuracy.test.mjs tests/native-recording-snapshot.test.mjs tests/use-recording-browser.test.mjs tests/recording-system.test.mjs tests/recording-permission-gate.test.mjs tests/navigation-route-summary.test.mjs tests/forward-navigation-ui.test.mjs
```

### 4.3 本机工具链（`D:/山兔地图`）
- **JDK 17**：`D:/GodotAndroid/jdk-17`
- **Android SDK / NDK**：`D:/GodotAndroid/android-sdk`（`compileSdk = 37`，`ndkVersion = 28.2.13676358`，`CMake 3.22.1`）
- **Gradle**：`mobile-native/gradlew.bat`（Gradle 9.5.0；预编译 `cadJni` 位于 `D:/ShantuNativeTools/mobile-native-build`；需走代理时配置 `-Dhttp.proxyHost`/`-Dhttps.proxyHost`）
- **MuMu 模拟器**：`adb -s 127.0.0.1:16384`

### 4.4 两条线的 APK 构建方式
1. **稳定 WorldWind 线（`com.shantu.oldengine`）**：
   - 用编辑器（**禁止用 PowerShell 5.1 `Get-Content`/`Set-Content`，会按 GBK 写坏 UTF-8 中文**）更新 `config/product.ts` 的 `APP_VERSION` 与 `APP_VERSION_CODE`。
   - 复制 `.openai/build256-neo.ps1` 与 `.openai/verify256.py` 为新版本号，执行 `powershell -ExecutionPolicy Bypass -File .openai/buildNNN-neo.ps1`。
2. **Vulkan 独立引擎线（`com.shantu.vulkan`）**：
   - 若修改了 `mobile-native/vulkan-engine/shaders/*.vert|.frag`，先执行：
     ```powershell
     python mobile-native/vulkan-engine/compile_shaders.py
     ```
     自动调用 NDK `glslc` + `spirv-val` 生成并校验 `mobile-native/vulkan-engine/src/generated_shaders.h`。
   - 如前端资源有变更，先清理并构建 `npx vite build --config mobile/vite.config.ts --mode native-hybrid`。
   - 执行 Gradle 打包：
     ```powershell
     mobile-native\gradlew.bat -p mobile-native :hybrid:assembleOptimized `
       -PvulkanEngine=true -PvulkanVersionName=0.2.258 -PvulkanVersionCode=265 `
       -PbuildStage=D:/ShantuNativeTools/mobile-native-build `
       -x :hybrid:prepareSharedCadJni -x :app:externalNativeBuildDebug -x :hybrid:lintVitalOptimized --offline --no-daemon
     ```
   - 产物输出在 `D:/ShantuNativeTools/mobile-native-build/hybrid/outputs/apk/optimized/hybrid-optimized.apk`，核对签名、16 KiB 对齐与 SHA-256 后归档到 `.openai/vulkan-0.2.NNN/`（注意写出 `.sha256` 校验文件）。

---

## 5. 已验证与未验证 / 已知问题清单（实事求是）

| 模块 / 项目 | 状态 | 详细说明 |
| --- | --- | --- |
| `0.2.252`–`0.2.256-neo` 前端类型、定向 Node 单测与签名 APK 完整性 | **PASS** | `npx tsc --noEmit` 0 错误；各版定向 Node 单测、Android `NativeBridgeFollowCameraTest`（5/5）与 `ClearDaySkyLayerTest`（3/3）及 `verify252`–`verify256` 均通过。 |
| `0.2.251-neo` ColorOS 17 真机防冻结与长时录轨 | **未验证** | 已通过无线 ADB 装入 OPPO `PKJ110`，待用户实际户外长距离录轨与各跳转页反馈。 |
| `0.2.252`–`0.2.256-neo` Android 真机体验 | **未验证** | 包括：行程联动日历授权/系统分享/深链唤起与 3D 帧率、导航路线搜索各类真机输入法实测、冬晨/夕阳/月相/地球轨道昼夜实观感、步行/驾车方向箭头倾斜后移动回正手感。 |
| **Vulkan 引擎线 `0.2.256`–`0.2.258-vulkan`** | **部分构建通过 / 待全面验收** | C++17/SPIR-V/Kotlin 可编译并产出签名 APK（已在 MuMu 上做过瓦片吞吐与三引擎对比调优）；但尚缺独立 Kotlin/C++ 单元测试、`verifyNNN.py` 级自动化 APK 回读校验、`.sha256` 归档文件，以及 **Android 真机（高通 Adreno / 联发科 Mali）稳定性、发热功耗、双图对比、路线/标记/照片/地形打印/录制全功能回归**。 |
| 既有 Android 单元测试编译错误 | **已知问题** | 1. `mobile-native/hybrid/src/test/java/com/shantu/nativeapp/hybrid/NativeBridgeCameraScaleTest.kt:48`（引用已移除的 `setTerrainExaggeration`）。<br>2. `NativeCollectionTransformTest.kt`（既有损坏）。<br>目前跑 Robolectric 单测需用 `.openai/*.init.gradle` 临时排除这两个文件。 |
| 历史单测基线缺失 | **已知问题** | `tests/dual-edit-performance.test.mjs`、`tests/marker-terrain-occlusion.test.mjs` 在历史基线即存在桩缺失问题。 |
| HarmonyOS 6.1 原生包（HAP） | **未交付** | 见 [docs/harmonyos-6.1-install.md](docs/harmonyos-6.1-install.md)，华为开发者登录与工具链条件未就绪。 |
| 源码 Git 同步 | **待处理** | `0.2.252-neo` → `0.2.256-neo` 及 Vulkan 线全部源码仅存在于本机工作区，**尚未提交和推送至 `origin/codex/old-engine-tilt-dual-20261105`**。 |

---

## 6. 下一位接手者的优先事项

1. **【P0】整理并分批提交本机工作区源码（切勿丢失或混入私密文件）**
   - 先将 `mobile-native/vulkan-engine/.spv_build/` 加入 `.gitignore`。
   - 建议按两个清晰提交拆分（待用户确认允许提交推送后执行）：
     - Commit 1：`0.2.252-neo`–`0.2.256-neo`（行程联动、视觉与性能升级、天文天空与地球昼夜、导航搜索防遮挡、方向箭头回正姿态）。
     - Commit 2：`Vulkan 1.1` 独立引擎线（`NativeMapHostBridge`、`vulkan-engine/`、`vulkan/` 及 `build.gradle.kts` 独立构建模式）。
   - 推送前务必确认不含 `.env.local`、天地图 Key、私钥、APK 及 `.agents/` / `.stitch/`。
2. **【P1】跟进用户在真机上对 `0.2.256-neo`（稳定线）与 `0.2.258-vulkan`（Vulkan 线）的对比实测**
   - 收集 `com.shantu.vulkan` 在 OPPO 真机上的加载速度、帧率、内存/发热、天地图限流表现、手势惯性及各项地图叠加层（路线、标记、照片、等高线、行程弧线、双图）差异。
   - 补齐 Vulkan 线自动化打包与回读校验脚本（参考 `.openai/build256-neo.ps1` / `verify256.py`，核对 `libshantu_vulkan.so` 16 KiB 对齐与 `.sha256`）。
3. **【P2】清理既有测试债**
   - 修复 `NativeBridgeCameraScaleTest.kt:48` 与 `NativeCollectionTransformTest.kt`，让 `:hybrid:testDebugUnitTest` / `:app:testDebugUnitTest` 无需 `-I` init 脚本即可直接全量运行。
   - 顺手消除 `ShantuVulkanController.kt:332` 的多余安全调用警告。
4. **【P3】长期演进评估**
   - 若用户真机实测确认 Vulkan 引擎稳定性与画质全面超越 WorldWind，再制定平滑切换计划（保持 `com.shantu.oldengine` / 正式包名兼容与用户手机自定义「增强」图源零丢失）。
   - 若极端机型仍出现录轨主进程被冻结，评估将 `RecordingService` 拆至独立 `:recording` 进程。

---

## 7. 核心代码导航表

| 领域 | 关键文件 / 目录 |
| --- | --- |
| 首页与全局架构 | [app/page.tsx](app/page.tsx)、[docs/architecture.md](docs/architecture.md)、[docs/ui-standard.md](docs/ui-standard.md)、[docs/ui-quality-gate.md](docs/ui-quality-gate.md) |
| **Vulkan 原生 3D 引擎（新）** | [mobile-native/vulkan-engine/](mobile-native/vulkan-engine/)、[ShantuVulkanMapHost.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/ShantuVulkanMapHost.kt)、[ShantuVulkanController.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/ShantuVulkanController.kt)、[VulkanFastTileHttp.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/VulkanFastTileHttp.kt)、[NativeMapHostBridge.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeMapHostBridge.kt) |
| WorldWind 混合宿主（稳定） | [NativeReactMapHost.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeReactMapHost.kt)、[ClearDaySkyLayer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/ClearDaySkyLayer.kt)、[NativeGlowLineProgram.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeGlowLineProgram.kt)、[NativeBridgeOverlayRenderer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeBridgeOverlayRenderer.kt)、[BoundedTileNetwork.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/BoundedTileNetwork.kt)、[NativePersistentBrowseCache.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/NativePersistentBrowseCache.kt) |
| 行程联动（航班/高铁/火车） | [modules/trips/](modules/trips/)、[TripLinkageBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/TripLinkageBridge.kt) |
| 天文天空与地球昼夜 | [modules/map/sky.ts](modules/map/sky.ts)、[CelestialSkyOverlay.ts](modules/map/CelestialSkyOverlay.ts)、[ClearDaySkyLayer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/ClearDaySkyLayer.kt) |
| 手动姿态与移动自动回正 | [modules/position/manualPose.ts](modules/position/manualPose.ts)、[forwardCamera.ts](modules/guidance/forwardCamera.ts)、[cameraSync.ts](modules/map/cameraSync.ts) |
| 轨迹记录与防冻结 | [RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java)、[RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java)、[RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[OemBackgroundKeepalive.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/OemBackgroundKeepalive.kt)、[RecordingSystemBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/RecordingSystemBridge.kt) |
| 导航、搜索与防遮挡 | [RoutePanel.tsx](modules/navigation/RoutePanel.tsx)、[RouteResultSummary.tsx](modules/navigation/RouteResultSummary.tsx)、[FloatingSearch.tsx](modules/input/FloatingSearch.tsx)、[floatingGeometry.ts](modules/input/floatingGeometry.ts)、[routeCompact.css](modules/navigation/routeCompact.css) |
| 好友、队伍与云函数 | [modules/social/](modules/social/)、[SocialNotifications.java](mobile-native/hybrid/src/main/java/com/guanyun/weather/SocialNotifications.java)、[uniCloud-alipay/cloudfunctions/shantu-team-social/index.js](uniCloud-alipay/cloudfunctions/shantu-team-social/index.js) |
| 构建配置与版本身份 | [config/product.ts](config/product.ts)、[mobile-native/hybrid/build.gradle.kts](mobile-native/hybrid/build.gradle.kts)、[NativeReactActivity.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/NativeReactActivity.kt) |

---

## 8. 社交与合规提醒（沿用）

- 好友与队伍共用支付宝云免费测试空间（活动函数 `shantu-team-social`，HTTP 路径 `/shantu-social`，原记录控制台到期日 `2026-12-31`，接近到期请提前关注续期或迁移）；队内位置共享默认关，仅上传合格 GPS，退队立即撤销权限。
- 对公众开放前的身份核验、APP 备案、地图审核与资质要求保持既有约束，当前仅限私人测试分发；手机自定义「增强」图源及原用户数据在所有升级路径中必须严格保留，禁止清空或覆盖。
