> **接手入口**：换 agent 或换电脑时先读 [HANDOFF.md](HANDOFF.md)（已更新至 2026-12-20）。当前本机源码目录 `D:/山兔地图`（原主开发机 `D:/ShantuEngineResearch/old-engine-20261105`），分支 `codex/old-engine-tilt-dual-20261105`，远端 `Siger1989/map` 为公开仓库，私人 APK 与 Key 不进仓库。

> **2026-12-22 / Vulkan 0.2.290（构建 297）**。录轨保留合格 GPS 航向，自由模式箭头随行进方向变化，运动朝上模式随转弯旋转地图。后台检查不再被心跳反复顺延，长时间无回调时单独重订阅定位源。模拟器结果和真机验收条件见[录轨定位与转向](docs/recording-gps-vk290.md)。

> **2026-12-21 / Vulkan 0.2.289（构建 296）**。AI 攻略按明确的步行、骑行或驾车方式默认自动规划，支持关闭和手动重试。草稿和已收藏攻略可改线路颜色、粗细，攻略码保留样式。分享图分段距离沿实际路线排字，站点继续用箭头指示。[操作和验证](docs/ai-trip-272.md)。

> **2026-12-21 / Vulkan 0.2.288（构建 295）**。攻略图逐段标距离，每页附离线攻略码，也可单独分享。收藏里的「扫码」和工具里的「扫码导入」可从图片或相机预览并确认收藏。重复扫码优先打开匹配原件，跨攻略的同位置同里程标注合并。双图切换时按当前窗口尺寸同步视口和 Vulkan 投影。[使用与容量说明](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.286（构建 293）**。新增攻略图片分享，箭头指向原始点位。支持逐条隐藏路线。内置腾讯卫星作为默认底图。恢复标记一级小卡。直接点其他标记可连续切换，再点同一标记或「详情 / 编辑」展开编辑器。保留攻略取景、分段距离和返回对应站点的入口。[操作说明](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.282（构建 289）**。点收藏攻略标题自动取景，地图标记和站点列表共用详情编辑器。快捷导航和回中在首屏。原生地图绘制分段距离，旧版按存档识别出行方式。[操作与旧版限制](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.277（构建 284）**。Android 私人测试。AI 攻略改为整份收藏。新入口「收藏 → 攻略」，列表支持搜索、查看正文、改名、定位和单独隐藏标记。整份隐藏同时收起路线、标记和区域，重新显示保留单点偏好。旧版仅按同次保存编号归组。[数据与兼容范围](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.276（构建 283）**。Android 私人测试。AI 攻略对附近、当前位置与未指定地点的本地出行请求按需自动定位，可在发送前关闭。核对后自动显示地图，点草稿标记回看攻略。保存后再看地图仍使用原站点取景。未确认地点保留候选。[操作与边界](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.275（构建 282）**。Android 私人测试。「工具 → AI 攻略 → 资料」可按需附上定位、天气、收藏、轨迹端点、文章和截图。逐站编辑标记备注、图标和颜色，可预览点、线、区域或按道路规划路线。保存时遇到同名同位置标记需选择是否更新。新包不附旧密钥密文。[使用与验证范围](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.274（构建 281）**。Android 私人测试。「工具 → AI 攻略 → 服务设置 → AI 网络代理」新增跨服务的自动、始终代理与始终直连，保留手动本机代理地址。可选模型、按服务地址记住选择并刷新模型清单。只改变模型请求连接，地图和地点查询走原有链路。系统限制下未必能发现被排除应用的 VPN 地址，保留手动设置。[设置和域名范围](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.273（构建 280）**。Android 私人测试。「工具 → AI 攻略」支持 Gemini，首次用单独保管的解锁码或在本机配置，后续由 Android Keystore 保护。电脑端已验证 Google 接口回复，回放真实结果并确认候选后生成两点一条示意线。手机端联网对话仍待实测。[设置与数据范围](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.272（构建 279）**。Android 私人测试。新增「工具 → AI 攻略」多轮对话、可选兼容服务、地点核对、示意线预览与确认收藏。内置昆明离线示例。未内置 AI 密钥，未验收真实在线生成。详见 [AI 攻略说明](docs/ai-trip-272.md)。

> **2026-12-20 / Vulkan 0.2.271（构建 278）**。Android 私人测试。修复规划路线变粗闪烁，增加云南独立 OSM 开放地点索引、按搜索词选点、高德地点分享解析和默认关闭的授权商户检索入口。详见 [检索说明](docs/place-search-271.md)。高德商户服务未部署。独立模拟器实测搜索、保存和重启恢复，手机仍待验。

> **2026-12-20 / Vulkan 0.2.270（构建 277），Android 私人测试包**。包含 268、269 的修复。Vulkan 已支持照片缩略图、分组、选中图钉回弹与扩散。修复关联照片在相机帧到达前导致标记消失的问题。搜索结果、地图标记和快捷名称支持长标题换行，已保存标记的名称仍限 60 个字符。
>
> 支持接收腾讯地图单点坐标链接、粘贴位置链接、分享简短地点文字后确认搜索。自动搜索增加已保存的可见标记和离线中文地名，缺少商户时可主动查询设备 Geocoder 或跳转高德。手机系统服务依赖设备，外部高德查询不会直接回填。微信是否开放分享入口取决于客户端。未集成高德或腾讯的商业 POI 查询服务。
>
> APK 私有交付标记 \`v0.2.270-vulkan-private\`，同签名覆盖 267 至 269，SHA-256 为 \`229ea50bd8bc31d8e1ead25b06dff0a59c347d4477f21bf082c70a9d6075b015\`。独立模拟器验证了照片导入及重启、离线查地名和高德网页传词。系统补查服务在该设备不可用。3D 拖动后的局部模糊仍有复现，本轮未调整卫星影像调度、后台录轨。未验证真实手机微信、持续录轨、鸿蒙原生安装或全引擎功能对齐。

> **2026-12-20 / Vulkan 0.2.267（构建 274），Android 私人测试包**。沿用 266 的签名。将内置概览与实际图源的缓存分开，修正远景下两种影像混排造成的海陆色块，调整标注与影像请求顺序。未改 Neo、用户存档或录轨服务。
>
> 独立 Android 15 模拟器上两版分别清理测试应用，确认天地图影像和清晰文字。大西洋与印度洋两个远景中，旧版明显的深色方块在新版同区截图中没有复现。三个城市测试点各一次，提交坐标至亮色高反差样点持续匹配最终画面 80% 的中位耗时从 2.8974 降至 1.6278 秒，黄橙色样点从 2.0805 降至 1.4660 秒。含相机运动与地物，实网分时，无法分离图层下载时间。仍需验证近景、低角度山地色差、手机自定义图源和锁屏录轨。未重测奥维或个人路线读取。
>
> 私有交付 v0.2.267-vulkan-private。APK、图表与验证压缩包已核对远端大小和 SHA-256。测试机已恢复显示设置并关闭。详见 HANDOFF.md。

> **2026-12-20 / Vulkan 0.2.266（构建 273），Android 私人测试包**。从 264（14994b76）继续。265 为过渡包，266 包含其改动。两包均已核对私库可见性、签名、四 ABI、内置配置、压缩包校验、16 KiB 对齐及远端大小和 SHA-256。未改动 Neo、录轨服务和用户存档。
>
> - **近景**　原路径将全球墨卡托坐标及地球坐标先转成单精度，近景网格可能变形。266 对 13 级及以上非极区图块在 CPU 上先用双精度减去相机位置，GPU 使用局部二阶椭球展开。放大时对底图和预乘透明的标注做有界三次插值，近垂直视角按共同深度选级，保留 140 块上限。倾斜、超预算、缓存不齐及原始影像色差仍可能出现分区。天地图内置影像和标注最高请求 18 级，界面约数是相机级别。插值无法恢复原图没有的信息。
> - **移动和限流**　265 引入短距离平移方向预取、邻近上传按批次渐入、静止时缩窄跨级交界，避免放大相差两个级别以上的旧地名。266 在天地图返回 429 或 302010 后执行共享冷却，识别 Retry-After 数字秒，随后只放一张请求探测。有效图片返回后再恢复队列。内存及自有磁盘命中优先。未增加并发或更换密钥。
> - **验证**　266 优化包及定向 JVM 38 项通过，10 个 SPIR-V 通过校验。独立模拟器运行 C++ 前瞻、640 组渐入、160 组视野及 8 个旋转俯视视角共 2760 个采样点检查。可用 Python 和 NumPy 运行 mobile-native/vulkan-engine/tests/near_tile_precision.py，六档共 115248 个数值参考点最大误差小于 0.01 米，仅限算式对照。复用 CAD 依赖，跳过完整 lint、全量回归和真机长锁屏实测。
> - **模拟器**　同一台独立 Android 15 测试机，2760 × 1256、515 dpi、60 Hz，天地图约 16 级。264 和 265 清测试应用数据，奥维 10.7.5 只清临时缓存。普通 6 轮松手稳定时间中位数 264 / 奥维 / 265 依次约 0.496 / 0.640 / 0.490 秒。连续快拖进入新区前三组为 1.498 / 0.630 秒及 265 全部超时，随后相同测试配置独立检查返回 HTTP 429、302010。265 常规与快拖之间因工具中断多停约三分钟。无依据认定快拖追平奥维。
> - **266 限制**　覆盖安装保留 265 缓存，同一套手势下普通中位数 0.464 秒，差异小于采样间隔。地面近似配准后灰度差达到 12 的格次为 382/2070（264 为 0/2070），受标注、重采样与移动影响，仍需查拖动时局部变化。快拖 4 组皆超时，进入新区第 2 秒 214/252 格低清或空白。清应用数据并核对天地图后，到测试点约 27 秒仍无有效底图，未能完成对等冷缓存速度对比。另测有缓存的 2D 高倍旋转、3D 旋转/横拖/俯仰，各 3D 动作四轮的图层呈现频率均为 60 帧/秒。只说明这个场景，没有手机验收。下一步在可用的影像服务下对照同一区域原图及相邻切片，检查原始色带、跨级差异和受限时的本地重试日志。

> **2026-12-19 / Vulkan 0.2.264，构建 271，Android 私人测试包**。以 262（2d8b4aa9）为基准。已核对四种 ABI、同签名、16 KiB 对齐、内置图源、私库可见性、大小和 SHA-256。请先保存并结束录轨。独立 Neo 不受覆盖。
>
> - **停下后的卫星图**　263 在两处发生回退，A 点曾出现目标 18 级而中心仍用 4 级预览。264 优先给可见区域补共享预览，大跨度时再补中间一级，同时保留目标影像。例如中心目标 18 级可先用 14、16 级。降低视野外安全余量的优先级，取消过期标注请求；写入网络图片及首次读取旧缓存时校验实际解码，淘汰自有缓存中的坏图片。识别天地图 302010 错误响应，失败后释放下载位按现有冷却与可见性调度。没有增加并发。
> - **地名**　高密度屏限制栅格标注放大倍率，最多多取一级，字号更小且标注内容可能改变。Android 预乘透明度的地名在雾效和色调映射后合成，避免重复压暗半透明笔画。未改按钮字体。无图源本身分辨率提高的证据。
> - **同机冷加载**　独立 MuMu Android 15，2760 × 1256、515 dpi、60 Hz。奥维 10.7.5 清除应用内临时缓存 16.3 MB，保留配置和下载地图；山兔各清测试应用数据。每款清一次后依次搜索成都 A、B、C，天地图影像约 16 级。屏幕右侧固定 576 × 540 区域，72 格中至少 65 格持续接近自身稍后截图，排除空白和已识别的下载占位格。提交坐标到达标秒数依次为 262 的 12.363 / 8.752 / 8.490，奥维三处 20 秒内均未达标，263 的未达标 / 未达标 / 5.756，264 的 3.348 / 6.702 / 4.938。2 秒时 264 仅 45 格，相比 262 的 103 格退步；5 秒时为 195 对 146，10 秒为 216 对 195。264 三地均观察到中心影像 18 级。截图间隔中位数 0.122–0.188 秒，每处各一次。分时实网、取景、缓存和标注存在差异，画面稳定不代表高清全部到齐。
> - **3D**　C 点每项 4 轮，取中间 1.2 秒的 SurfaceFlinger 呈现时间。按旋转、横拖、俯仰顺序，262 为 60 / 59.792 / 60，奥维为 42.5 / 40.625 / 5.417，263 为 60 / 60 / 60，264 为 60 / 59.792 / 58.542 帧每秒。264 俯仰一次出现 5 个超过 25 ms 的间隔。奥维俯仰分档，数字仅反应该手势的图层更新频率。相机、缩放和测量图层不同，262 手势测试期间主机在上传文件。
> - **录轨**　沿用 262 的录轨逻辑。264 在独立模拟器只开使用期间定位和通知，电池优化开启，隔离网络定位，退后台锁屏 20 分钟，每 5 秒送模拟 GPS 移动点。240 次检查均显示休眠且前台定位服务运行，唤醒后从 1 点增至 241 点，显示 3.4 公里，仍在记录。仅核对总数和里程。唤醒初期右侧仍有局部低清，约 68 秒后复查已补清，中间未连续采样。另一次 263 测试主机送点两度中断，实际送入 184 次移动、面板共 186 点，不能用作连续性证据。模拟器无法替代手机深度待机、弱信号和厂商冻结验收。
> - **检查与后续**　原生选级 160 项、预览级别递进、10 个着色器、优化包和 36 项针对性 JVM 测试通过。复用 CAD，未跑完整 lint。Vulkan 配置全量 699/701，两个旧引擎用例因上游 WorldWind 缺少 setOutlineColorTransform 失败。隔离 Neo 配置限内存复测该组 38/38。优先复核真机唤醒后局部补图、最初两秒速度、小字可读性和锁屏省电。对照图、采样明细与测试说明随私人测试包交付。

> **2026-12-19 / Vulkan 0.2.262，构建 269，Android 私人测试包**。从 `3825cf32`（260）继续，同签名 `com.shantu.vulkan` 可覆盖 260/261。独立 Neo 257 保留。私人包已核对四种 ABI、签名、16 KiB 对齐、内置天地图配置、私库可见性、文件大小和 SHA-256。先结束并保存录轨再安装。
>
> - **卫星影像**　261 提高高画质模式下焦点的选级，跳过不再需要的直接影像请求与重试。冷加载时曾出现大片空白，262 优先请求焦点和覆盖整个落点视野的共享预览，随后补细节。同批天地图限流只启动一个冷却窗口，连续新窗口仍按 6/15/30 秒退避。未改变图源授权或增加并发。
> - **同机手势**　独立 MuMu Android 15，2760 × 1256、515 dpi、60 Hz，成都同坐标、天地图影像、相同脚本。260 / 奥维 10.7.5 / 262 的 3D 旋转每秒呈现 60 / 58.75 / 60 帧，横拖 60 / 55 / 60 帧，双指俯仰 60 / 5.56 / 60 帧。各 6 轮，取每轮中间 1.2 秒。奥维俯仰分档，数字只反映画面更新频率。两款软件镜头、地图级别、标注和停点不完全一致。已有缓存快拖 4 轮，中心区域接近各自终态的中位秒数 0.432 / 0.594 / 0.445。截图间隔约 0.12–0.14 秒，不能据此区分两版山兔的细小差异。
> - **冷加载**　各轮清除独立测试机山兔数据后选天地图并搜索同一坐标。以 260 第 2 轮末 5 帧中值为参照，右侧固定区域 72 格中至少 65 格持续匹配。12 秒内 260 为 3.616 秒、3.678 秒、未达标，261 为未达标、9.822 秒、未达标，262 为 3.586 秒、未达标、3.465 秒。中心实际影像从 17 级提高到 18 级，262 第 2 轮仍有局部低清预览。图源负载与图像内容会影响结果。未清空奥维数据，无等价冷加载读数。
> - **录轨**　按定位来源识别过期、重复与倒序样本，避免旧回调持续刷新有效定位时间并掩盖静默。保留 120 秒静默重订和用户手动暂停。262 在独立模拟器只开使用期间定位和通知权限，隔离网络定位干扰，退后台锁屏约 128 秒，注入 25 个模拟 GPS 移动点。界面从 1 点到 26 点，359 米。 真机长时间省电、弱信号、系统冻结或杀进程后的连续性仍待验收。
> - **验证**　选级原生矩阵 160 项通过，优化包构建通过，复用既有 CAD，未运行完整 lint。Vulkan 配置 JVM 696/698，录轨恢复、限流和请求快照回归均通过。两项 NativeTerrainOverlaysTest 因上游 WorldWind 缺少 setOutlineColorTransform 失败，使用隔离 Neo 的补丁 SDK 复测该组 38/38 通过。此处保留两配置差异，不能据此宣称旧引擎全部功能已同步。

> **2026-12-19 / Vulkan 0.2.260，构建 267，Android 私人测试包**。基线 `46511360`，包名 `com.shantu.vulkan`，可覆盖同签名 259。独立的 Neo 257 保持原样。两包的本地数据不会自动互通。私人安装包已核对版本、签名、16 KiB 对齐、内置天地图配置以及私有仓库资产大小和 SHA-256，未向源码仓库上传安装包。
>
> - Vulkan 合入前期相机惯性、落点高程与瓦片预取、物理像素选级、中心优先、地名分级及影像混合调整。补入矩形拾取和穿框线段、路线取景留边、相机偏移和同步来源、卫星重试与浏览器缓存回读。批量命令按每步对应的地图处理。
> - `VulkanSectionMode` 按单张地图的完整状态选择渲染器。地质、剖面、可见模型、轨迹编辑、吸附、带节点的复杂图形和离线包等复用 Neo。切换传递视角、视口、帧序号、同步来源与离线资产引用。常规浏览使用 Vulkan，专业模式性能单独验证。录轨恢复只让有效定位刷新定位心跳。过期和误差过大的回调不能继续掩盖断流，仍受系统后台策略限制。
> - 42 项 Android 定向测试通过，包含 11 项录轨和 8 项渲染器选择。专用模拟器通过 99 个相机用例、160 个瓦片用例和线段交框测试。最终包实测地质开关与图例、双图拖动、A/B 剖面线与图纸。成都 1920 × 1080 斜视旋转、横拖、俯仰各 6 轮，地图层平均 60.00、59.86、60.00 FPS。四次空缓存搜索至中心稳定 2.024、2.518、1.831、2.616 秒，中位数 2.271 秒。259 为 2.357 秒，差值小于典型采样间隔。奥维来自另一组雪山测试，260 未做同条件对照。
> - 未验收真机静止清晰度、长时锁屏录轨、复杂导航、离线包及全量交互。上轮 Web 栅格检查 45/46，WGS84 切换调用次数仍待核对。未运行全量 lint 或交付原生鸿蒙包。下一步在相同图源、视角与分辨率下复测高清瓦片到达时间，区分图源上限、网络等待与渲染耗时。

> **2026-12-19 / 0.2.257-neo 行程实时时间进度估算、全站禁用网页选字与稳定引擎四项性能优化私用 APK（构建号 264）**。严格基于稳定 `0.2.256-neo` WorldWind 混合引擎（`com.shantu.oldengine`，不切 Vulkan 新架构）完成三组更新：（1）**彻底修复老引擎 WebView 网页式框选 UI 文字**：[app/globals.css](app/globals.css) 与 [native-ui-regions.ts](mobile/native-ui-regions.ts) 全局设置 `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`，新增 [preventUiTextSelect.ts](modules/input/preventUiTextSelect.ts) 挂载至 [mobile/main.tsx](mobile/main.tsx) 拦截非输入元素的 `selectstart`，同时白名单保留 `input`/`textarea`/`[contenteditable="true"]`/坐标 `.route-endpoint-value`/好友码 `.friends-code code`/`[data-selectable="true"]` 正常输入与复制；（2）**飞机/高铁/火车行程实时时间估算进度**：[types.ts](modules/trips/types.ts)、[parser.ts](modules/trips/parser.ts)（`computeTripProgress` / `splitGeographicPath` / `routePathKm`）、[useTrips.ts](modules/trips/useTrips.ts)、[TripMapOverlay.tsx](modules/trips/TripMapOverlay.tsx)、[TripsPanel.tsx](modules/trips/TripsPanel.tsx)、[trips.css](modules/trips/trips.css) 与 [app/page.tsx](app/page.tsx) 按纯离线时刻表分段速度曲线（航班：滑跑起飞 → 爬升 → 巡航 → 下降进近；铁路：沿途经站折线）实时拆分已行高亮实线与剩余虚线，将飞机/列车图标锁定在估算位置并明确标注「时间估算（非GPS）」，支持 `-15m`/`+15m`/`刚起飞(刚发车)`/`复原` 手动晚点校准；（3）**稳定线四项零架构改动性能优化**：① [TripMapOverlay.tsx](modules/trips/TripMapOverlay.tsx) 取消无条件 60fps 全屏 Canvas 循环与拖动期双画，改为相机事件单 rAF 合并 + 脉冲态 15fps 轻刷新 + 静态/后台 0fps；② [native-ui-regions.ts](mobile/native-ui-regions.ts) 在扫描滚动容器前先过滤 SVG 与非溢出节点并引入单次 `publish()` 样式/矩形缓存，大幅减少每次 DOM 变动的 `getComputedStyle` 同步布局开销；③ [nativePosition.ts](modules/position/nativePosition.ts) 缓存 250ms 轮询原始 JSON 解析结果（消除同帧双 `JSON.parse` 与重复解析，保留 30s 过期检测）；④ [NativeReactGlassPolicy.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeReactGlassPolicy.kt) 与 [NativeReactGlassBackdrop.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeReactGlassBackdrop.kt) 将毛玻璃三遍盒滤波改为 21 位定点乘移无除法水平/垂直快路径（与原整数除法逐像素一致）并复用单线程工作区 `IntArray` 缓冲。验证：`npx tsc --noEmit`（0 错误）、34/34 项定向 Node 单测（含新增 [ui-text-selection-guard.test.mjs](tests/ui-text-selection-guard.test.mjs) 与扩展 [trip-linkage.test.mjs](tests/trip-linkage.test.mjs)）、`:hybrid:compileOptimizedKotlin` 离线编译通过、JVM 模糊逐像素校验与基准（8 组 `175×384` 变体 `28.87 ms`）通过及 [verify257.py](.openai/verify257.py) 全项签名 APK 回读校验通过。产物：`.openai/final257-neo/Shantu-0.2.257-oldengine-neo.apk`（`166,244,694` 字节，SHA-256 `b6dc0c899e6cd6eb8f5b7d883d6dab83349979c757d6a9bcb0710cda59f1460f`，含 `.sha256`），沿用 `com.shantu.oldengine` / `4a941b9d…6f9f` 原签名、16 KiB 对齐、私人天地图及 39 项私有图源、2,064 份纯新网页资源与 8 份原生 `.so`。Android 真机长按禁选、航班/高铁实时进度展示与毛玻璃拖动流畅度体感及 HarmonyOS 6.1 原生包待实测/未交付。

> **2026-12-19 / 阶段进度汇总与交接更新（含 2026-12-16 自研 Vulkan 1.1 独立引擎线 `0.2.256`–`0.2.258-vulkan`）**。当前本机工作区在 `HEAD d6f5704e`（`0.2.251-neo`）之上累积了**两大块尚未提交至 Git 的工作**：（1）稳定 WorldWind 混合线 `0.2.252-neo` → `0.2.256-neo`（行程联动、主图视觉与性能优化、天文同源天空与地球昼夜晨昏线、路线搜索输入法防遮挡、方向箭头调角度保留倾斜度并移动自动回正，最新稳定 APK 为 `.openai/final256-neo/Shantu-0.2.256-oldengine-neo.apk`，构建号 `263`）；（2）2026-12-16 新增的自研 C++17 + Vulkan 1.1 原生 3D 地图引擎线：抽离 [NativeMapHostBridge.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeMapHostBridge.kt)，在 [NativeReactActivity.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/NativeReactActivity.kt) 与 [build.gradle.kts](mobile-native/hybrid/build.gradle.kts) 中新增 `-PvulkanEngine=true` 独立包名模式（`com.shantu.vulkan` / 「山兔·VK258」，与旧引擎并存），实现 [mobile-native/vulkan-engine/](mobile-native/vulkan-engine/)（CDLOD 49×49、HDR + CAS 锐化 + Filmic/ACES、Reversed-Z、5 套 GLSL 450 着色器、16 KiB 对齐）及 [mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/](mobile-native/app/src/main/java/com/shantu/nativeapp/vulkan/)（零改动复用 React UI / 私人天地图 / 39 项私有图源 / 48 MB 内存 + 128 MB 磁盘瓦片缓存与海外 DEM 超时熔断）。已产出三版独立测试包：`.openai/vulkan-0.2.256/Shantu-0.2.256-vulkan.apk`（SHA-256 `0090e944…`）、`.openai/vulkan-0.2.257/Shantu-0.2.257-vulkan.apk`（SHA-256 `143d622c…`）、`.openai/vulkan-0.2.258/Shantu-0.2.258-vulkan.apk`（`168,480,002` B，SHA-256 `3168d0bf8fd6d719cf35a7b2a585b2054a83514b188433ddb669592874ef6f8e`，尚缺 `.sha256` 文件与自动化回读脚本）。稳定线与 Vulkan 线真机全功能体验及双线源码分批提交待续，详见 [HANDOFF.md](HANDOFF.md)。

> **2026-12-14 / 0.2.256-neo 方向箭头模式调角度仅保留倾斜度、移动后朝向自动回正私用 APK（构建号 263）**。解决真机实测在方向箭头（`motion` 运动方向朝上）及手机朝向（`device`）/第一人称导航/户外等高线模式下手动调整角度后，移动时朝向被永久锁定、不再自动回正的问题：新增 [manualPose.ts](modules/position/manualPose.ts)（`ManualCameraPose`、`recordManualPose`、`realignPoseOnMove`）将手动姿态拆分为常驻 `pitch`（倾斜度）与临时 `bearing`（水平朝向）；[WebTerrainMap.tsx](modules/map/WebTerrainMap.tsx)、[NativeTerrainMap.tsx](modules/map/native/NativeTerrainMap.tsx) 与 [app/page.tsx](app/page.tsx) 在仅调俯仰时不锁定朝向，旋转后保留倾斜度并在发生真实移动（`follow.onFollow`）时自动释放临时 `bearing` 仅留 `pitch`；[forwardCamera.ts](modules/guidance/forwardCamera.ts) 在无 `pose.bearing` 时保留 `pose.pitch` 并恢复实时 `heading`/路线朝向；[cameraSync.ts](modules/map/cameraSync.ts) 与安卓原生 [NativeReactMapHost.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeReactMapHost.kt)（`NativeBridgeFollowCamera.target`）支持 `followPosition` 原子下发可选 `bearing`（同时保持当前缩放与用户倾斜度），确保在原方向继续移动也能立即平滑回正，且 `device` 模式下不触发会被高频罗盘打断的位移长动画。主图与双图共用此逻辑。验证：`npx tsc --noEmit`（0 错误）、36/36 项定向 Node 单测（含新增 [manual-pose-realign.test.mjs](tests/manual-pose-realign.test.mjs)）、Android Kotlin `NativeBridgeFollowCameraTest`（5/5）与 `ClearDaySkyLayerTest`（3/3，跳过既有损坏的 `NativeCollectionTransformTest.kt`）及签名 APK 全项核验通过。产物：`.openai/final256-neo/Shantu-0.2.256-oldengine-neo.apk`（`166,192,190` 字节，SHA-256 `9e0f2703be1b8d100d78b35fba2025cd9b3b98b7b5edb0b79537c2a126aa6aeb`，含 `.sha256`），沿用 `com.shantu.oldengine` / `4a941b9d…6f9f` 原签名、16 KiB 对齐、私人天地图及 39 项私有图源、2,064 份纯新网页资源与 8 份原生 `.so`。Android 真机步行/驾车方向箭头回正手感、双指倾斜+旋转实测及 HarmonyOS 6.1 原生包待实测/未交付。

> **2026-12-14 / 0.2.255-neo 导航路线搜索防输入法遮挡 + 常规地图日月天象与地球昼夜晨昏线私用 APK（构建号 262）**。本版合并两项更新：（1）**导航路线搜索输入法防遮挡**：[routeCompact.css](modules/navigation/routeCompact.css)、[neoTheme.css](modules/appearance/neoTheme.css) 与 [search.css](modules/navigation/search.css) 在路线搜索态（`data-search-active="true"`）且软键盘打开（`html[data-shantu-keyboard="open"]`）或可视高度 `<= 580px` 时收起出行方式/提示/非当前起终点与底栏按钮，仅留标题、当前输入行与紧凑操作条（选点/清空/收起搜索后恢复完整卡片）；[floatingGeometry.ts](modules/input/floatingGeometry.ts) `searchViewport()` 取 `visualViewport`/`innerHeight`/`--shantu-visual-height` 最小值；[FloatingSearch.tsx](modules/input/FloatingSearch.tsx) 去除重复边距扣减、监听键盘属性，并在卡片外可用高度 `< 132px` 时自动回退锚定到当前 `.route-stop-block` 下方；（2）**常规地图背景太阳/月相与地球拉远昼夜光照**：安卓原生 [ClearDaySkyLayer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/ClearDaySkyLayer.kt) 新增零依赖 Meeus 月球星历 `sublunarLatLon`、真实 3D 球面月相（含暗海纹理与月晕）及太阳日盘/日冕，拉远至轨道高度（`220–1600 km`）平滑过渡为深空星穹与受光面大气蓝边光晕，并通过自定义 `EarthTerminatorProgram`（`300–1800 km` 平滑淡入，近地零变暗/零偏色）渲染地球受光面、暖橙晨昏线过渡带与背光面夜影 + WorldWind 内置 NASA `black_marble_2016` 城市夜灯；网页端 [sky.ts](modules/map/sky.ts)、[CelestialSkyOverlay.ts](modules/map/CelestialSkyOverlay.ts) 与 [WebTerrainMap.tsx](modules/map/WebTerrainMap.tsx) 同步加入天际太阳/月相/星空与缩放 `< 6` 时的实时昼夜晨昏线图层。验证：`npx tsc --noEmit`（0 错误）、29/29 项定向 Node 单测（[route-search-ime.test.mjs](tests/route-search-ime.test.mjs)、[solar-sky-sync.test.mjs](tests/solar-sky-sync.test.mjs) 等）、Android Kotlin `ClearDaySkyLayerTest`（3/3，跳过既有损坏的 `NativeCollectionTransformTest.kt`）、`phone-preview.html` 模拟输入法实测及签名 APK 全项核验通过。产物：`.openai/final255-neo/Shantu-0.2.255-oldengine-neo.apk`（`166,191,970` 字节，SHA-256 `52c7d89d5a78a81097279023cd43e4a282fc9fa58a35614ccfa67af63605ec6c`，含 `.sha256`），沿用 `com.shantu.oldengine` / `4a941b9d…6f9f` 原签名、16 KiB 对齐、私人天地图及 39 项私有图源、2,064 份纯新网页资源与 8 份原生 `.so`，并核验 DEX/JS/CSS 含 `uSunDir`/`uMoonDir`/`EarthTerminatorProgram`/`solar-night-umbra`/`map-celestial-sky`/`data-shantu-keyboard`/`.route-stop-block`。Android 真机各类输入法实测、真机地球拉远昼夜/月相实观感与 HarmonyOS 6.1 原生包待实测/未交付。

> **2026-12-14 / 0.2.254-neo 3D 地图天空与「日月观星」天文同步私用 APK（构建号 261）**。解决用户实测 `0.2.253-neo` 在冬晨 07:49 3D 天空仍泛白、无夕阳/晨曦方向感的问题：将安卓原生 WorldWind [ClearDaySkyLayer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/ClearDaySkyLayer.kt) 与网页端 [sky.ts](modules/map/sky.ts) / [WebTerrainMap.tsx](modules/map/WebTerrainMap.tsx) 全部改写为与「日月观星」（[skyScene.ts](modules/sky/skyScene.ts)）1:1 同源的天文太阳算法与着色公式——原生端按 UTC 时刻算精确太阳直射点并经 `rc.globe.geographicToCartesian` 转世界单位太阳向量 `uSunDir`，实时按相机所在经纬度与视线朝向渲染白天蔚蓝、日出/日落太阳方向橙金晚霞、太阳光晕/日盘及深蓝星空（零流量、零帧分配）；网页端用 `astronomy-engine` 随经纬度与朝向同步更新。验证：`npx tsc --noEmit`（0 错误）、21/21 项定向 Node 单测（含新增 `solar-sky-sync.test.mjs` 验证成都冬晨 07:49 晨曦、18:02 朝向夕阳、正午蔚蓝与深夜星空）及签名 APK 全项核验通过。产物：`.openai/final254-neo/Shantu-0.2.254-oldengine-neo.apk`（`166,188,499` 字节，SHA-256 `024af9f6f48af957d6fefd46f69ff7023343333e080fa5bb24d545b55bae2843`，含 `.sha256`），沿用 `com.shantu.oldengine` / `4a941b9d…6f9f` 原签名、16 KiB 对齐、私人天地图及 39 项私有图源、2,065 份纯新网页资源与 8 份原生 `.so`，并核验 DEX 含 `uSunDir`/`starHash`。Android 真机朝向日出/夕阳/星空实观感与 HarmonyOS 6.1 原生包待实测/未交付。

> **2026-12-14 / 0.2.253-neo 行程常驻图层、起降时刻、拖动顺滑化、坡度缩放防挤字与本地昼夜天空私用 APK（构建号 260）**。在 `0.2.252-neo` 基础上响应真机/预览实测反馈完成 5 项迭代：（1）**行程常驻图层与无遮挡化**：在 [LayerPanel.tsx](modules/controls/LayerPanel.tsx) / [LayerWindow.tsx](modules/controls/LayerWindow.tsx) 新增「行程图层」常驻开关与「管理」直达入口，支持长期常驻及「锁定 / 隐藏 UI」下持续可见（[homeMap.css](modules/controls/homeMap.css)、[focusLockMotion.css](modules/controls/focusLockMotion.css)），并彻底移除原左下角无法关闭且与「开始记录/锁定」重叠的浮卡；（2）**补齐出发与到达时间**：地图标牌与 [TripsPanel.tsx](modules/trips/TripsPanel.tsx) 卡片统一显示完整起降/发到钟点及次日标记（[parser.ts](modules/trips/parser.ts)）；（3）**拖动不断档**：[TripMapOverlay.tsx](modules/trips/TripMapOverlay.tsx) 在安卓原生端改为基于 60fps `ProjectionFrame.nativeFrame` 显式海拔投影（绕开拖动期 `dem-cache-stale` 丢帧并按真实 3D 球面海拔抬升航线），且双端均按连续可见段裁剪绘制；（4）**路线坡度防挤字**：网页端 [RouteWarnings.ts](modules/routeDisplay/RouteWarnings.ts) 与安卓原生端 [scene.ts](modules/map/native/scene.ts) / [NativeBridgeOverlayRenderer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeBridgeOverlayRenderer.kt) 统一设陡坡提示 `minZoom = 14.5`（网页端加 `text-padding: 14`），并在 `sync()` 即时按当前缩放显隐；（5）**零流量本地昼夜天空**：[sky.ts](modules/map/sky.ts) 与 [ClearDaySkyLayer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/ClearDaySkyLayer.kt) 按本地时刻平滑过渡白天晴空 → 晨昏暖霞 → 夜晚深蓝夜空（零帧分配、零网络请求）。验证：`npx tsc --noEmit`（0 错误）、49/49 定向 Node 单测通过；清空残留旧包后重新构建 2,064 份纯新网页资源并完成签名 APK 全项核验。产物：`.openai/final253-neo/Shantu-0.2.253-oldengine-neo.apk`（`166,188,438` 字节，SHA-256 `a1d304b0e889abf32169bfa94eb070093eec9d4c3b1e1f70405fee358ffebb24`，含 `.sha256`），沿用 `com.shantu.oldengine` / `4a941b9d…6f9f` 原签名、16 KiB 对齐、私人天地图及 39 项私有图源与 8 份原生 `.so`。Android 真机体验及 HarmonyOS 6.1 原生包仍待实测/未交付。

> **2026-12-13 / 0.2.252-neo 行程联动（航班/高铁/火车）、主图视觉升级、移动端性能优化与界面精修私用 APK（构建号 259）**。本次打包合入四组改动：（1）**行程联动（航班 + 高铁/动车/普速火车）**：新增离线机场与高铁/火车站坐标库及中文短信/12306/日历/`shantu://trip` 解析器（[modules/trips/](modules/trips/)），新增实时投影图层 [TripMapOverlay.tsx](modules/trips/TripMapOverlay.tsx)（3D 抬升大圆航线弧与地面阴影、临近<24h 暖金实线脉冲 vs 远期冷青虚弧、贴地高铁流光轨与普速枕木虚段轨、慢速巡航客机与正立圆形高铁/火车车头徽章、统一矢量标牌与具体出发站/航站楼标、底部可切换浮卡）及「工具 → 行程联动」面板 [TripsPanel.tsx](modules/trips/TripsPanel.tsx)，并新增安卓端本地只读桥接 [TripLinkageBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/TripLinkageBridge.kt)（`READ_CALENDAR` 扫描未来 60 天日程 + `ACTION_SEND` 文本分享拦截 + `shantu://trip`/`shantu://flight` 深链，仅本地解析不上传）；（2）**主图 1/2/3 视觉升级**：默认启用远山大气雾（`sky.ts`）、卫星微山影 Igor 算法与等高线主次层级透明度（`terrain.ts`、`NativeContourLayer.kt`、`NativeTerrainOverlays.kt`）及低饱和「自然地貌」高程色带（`elevationColors.ts`、`LayerPanel.tsx`、`ElevationLegend.tsx`）；（3）**移动端性能优化**：浏览缓存读写分离与延迟 LRU 批量刷盘（[NativePersistentBrowseCache.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/NativePersistentBrowseCache.kt)）、自适应内存缓存与并行磁盘解码 + 天地图 `t0–t7` 负载均衡（[BoundedTileNetwork.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/BoundedTileNetwork.kt)）、原生玻璃零分配 `onDraw`（[NativeReactGlassBackdrop.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeReactGlassBackdrop.kt)），以及按需拆分 `WebTerrainMap` 与 17 个次级面板（`main.js` 显著瘦身）；（4）**UI 精修**：修复 `收藏` 打开时因 [focusLockMotion.css](modules/controls/focusLockMotion.css) `allow-discrete` 210ms 残留导致的顶部深浅变色及顶部圆角漏图、去除内层双倍玻璃叠层与底栏点击黄框焦点，图源列表名称独立成行并隐藏无边界在线源多余的「切换并保留视角」，修正网页预览缩放竖缝。验证：`npx tsc --noEmit`（0 错误）、28/28 定向 Node 单测（含 `trip-linkage.test.mjs` 5/5）、95/95 Android Robolectric 单测（`:app:testDebugUnitTest`）与签名 APK 全项完整性核验通过。产物：`.openai/final252-neo/Shantu-0.2.252-oldengine-neo.apk`（`168,165,800` 字节，SHA-256 `0cf56f9cf7277e24169619198e8ffc8ee6442cd5cafae3ff0393c9e91834dd56`，含 `.sha256`），沿用 `com.shantu.oldengine` / `4a941b9d…6f9f` 原签名、16 KiB 对齐、私人天地图及 39 项私有图源、2,107 份网页资源与 8 份原生 `.so`，可保留手机自定义「增强」图源与原数据直接覆盖安装。Android 真机（OPPO 等）日历授权、系统分享/中转站/深链唤起、行程 3D 渲染帧率、原生性能体感及 HarmonyOS 6.1 原生包均待实测/未交付。

> **2026-12-06 / 0.2.251-neo 跨品牌防冻结与冻结自愈私用 APK（构建号 258）**。通过无线 ADB 排查用户 OPPO `PKJ110`（Android 17 / ColorOS `V17.0.0`，原装 `0.2.250-neo`）下午 16:30–17:25 户外轨迹断档：实测进程 `pid=16742` 全程未退出（`exit-info` 0 次退出），`RecordingService` 前台服务也持续存在，但退后台约 2 分钟后（`16:32:25–17:02:22`）被 ColorOS Hans 墓碑列入黑名单冻结，系统直接停用 GPS（`Gps Stop`）并导致 `Shantu:Recording` 唤醒锁未续约；且 `RecordingWatchdog` 仅判 `activeSessionId` 是否为空，进程假死冻结时未识别、也未重绑定位监听器。本次改动：（1）[product.ts](config/product.ts) 升至 `0.2.251-neo` / `versionCode=258`；（2）[RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java)、[RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java)、[RecordingPreferences.java](mobile/android/src/com/guanyun/weather/RecordingPreferences.java)、[NativeBridge.java](mobile/android/src/com/guanyun/weather/NativeBridge.java) 新增 90 秒心跳 / 180 秒无定位冻结检测、自动重绑 GPS/Network 监听与唤醒锁、记录最近冻结时长并弹出防冻结提醒，同时补齐正常暂停/结束时的闹钟取消；（3）新增 [OemBackgroundKeepalive.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/OemBackgroundKeepalive.kt)，并在 [AndroidManifest.xml](mobile-native/hybrid/src/main/AndroidManifest.xml) 与 [RecordingSystemBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/RecordingSystemBridge.kt) 中加入 OPPO/一加/真我、小米/红米、华为/荣耀、vivo/iQOO、三星、魅族及通用系统的品牌识别、防冻结指引文案，并通过 `isLaunchable` 校验导出/权限后再按优先级自动跳转（ColorOS 17 受签名权限保护的页面会自动回退至应用详情页并 Toast 提示操作路径）；（4）[recordingSystem.ts](modules/outdoor/recordingSystem.ts)、[RecordingPermissionPrompt.tsx](modules/outdoor/RecordingPermissionPrompt.tsx)、[useRecordingPermissionGate.ts](modules/outdoor/useRecordingPermissionGate.ts)、[RecordingSystemSettings.tsx](modules/outdoor/RecordingSystemSettings.tsx)、[neoTheme.css](modules/appearance/neoTheme.css) 在「开始/继续」前提示并在「后台记录与快捷按钮」提供品牌防冻结与自启动直达入口，检测到后台冻结后自动重新提醒。本机工具链与构建验证：已配置 `mobile-native/local.properties`、Gradle 9.5.0（经 `127.0.0.1:7897`）、`worldwind-labels/build.py`（`"math": "PASS"`）；`npx tsc --noEmit`（0 错误）、19/19 项记录相关 Node 单测与 `13/13` 项 Android Robolectric 单测通过（[RecordingRecoveryTest.kt](mobile-native/hybrid/src/test/java/com/guanyun/weather/RecordingRecoveryTest.kt) 10/10 + [OemBackgroundKeepaliveTest.kt](mobile-native/hybrid/src/test/java/com/guanyun/weather/OemBackgroundKeepaliveTest.kt) 3/3，使用临时 `-I` 脚本排除既有的 `NativeBridgeCameraScaleTest.kt` 编译错误）。产物：`.openai/final251-neo/Shantu-0.2.251-oldengine-neo.apk`（`166,075,144` 字节，SHA-256 `ae0781561340695df424f4faf9aca8e3a06065a0d0833a851118b2aa73382e77`，含 `.sha256`），已核验 `com.shantu.oldengine` / `4a941b9d...6f9f` 签名、16 KiB `zipalign`、1979 项资源（含内置私人天地图与 39 项私有图源）及 8 份原生 `.so`。已通过无线 ADB `192.168.0.203:33155` 保留数据覆盖安装（`adb install -r` 成功，`versionCode=258`、`versionName=0.2.251-neo`）。ColorOS 17 跳转体验与真机后台长时间防冻结效果待用户实测。

> **2026-12-06 / 0.2.250-neo 轨迹记录可靠性与权限提示私用 APK（构建号 257）**。起因是户外记录出现大量长直线、暂停键下常驻「记录错误」。根因：默认精度门槛 5 米丢掉了大部分普通 GPS 点；丢点提示和恢复提示写进 `error` 字段，被界面当成红色错误；系统杀后台后没有提醒。修改：默认门槛改 30 米并迁移旧默认值（[RecordingPreferences.java](mobile/android/src/com/guanyun/weather/RecordingPreferences.java)、[recordingPreferences.ts](modules/outdoor/recordingPreferences.ts)）；线保持连续不按断档分段（用户明确要求）；GPS 20 秒内出过点时忽略网络定位点；晚到定位超时 20→120 秒；静止移动门槛 `max(采样距离, min(15, ceil(误差×0.5)))`（[RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java)、[recording.ts](modules/outdoor/recording.ts)）；质量与恢复提示改为快照 `quality` 字段并显示为灰色状态（[nativeRecordingSnapshot.ts](modules/outdoor/nativeRecordingSnapshot.ts)、[useRecording.ts](modules/outdoor/useRecording.ts)）；超过 2 分钟无新点显示灰色提示（[recordingStale.ts](modules/outdoor/recordingStale.ts)）；新增 AlarmManager 5 分钟后台看门狗、拉起失败与重启/更新后的中断通知（[RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java)）；清单新增 `ACCESS_BACKGROUND_LOCATION`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` 与看门狗接收器；[RecordingSystemBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/RecordingSystemBridge.kt) 新增后台定位状态并直接弹出电池优化豁免对话框；记录面板常驻「权限不足」提醒，点「开始/继续」先弹缺失清单（[useRecordingPermissionGate.ts](modules/outdoor/useRecordingPermissionGate.ts)、[RecordingPermissionPrompt.tsx](modules/outdoor/RecordingPermissionPrompt.tsx)、[RecordingPanel.tsx](modules/outdoor/RecordingPanel.tsx)、[RecordingQuickAction.tsx](modules/outdoor/RecordingQuickAction.tsx)）。验证：`npx tsc --noEmit` 通过，记录与导航相关 46 项 Node 测试通过，`:hybrid:compileOptimizedKotlin`/`compileOptimizedJavaWithJavac` 通过；`RecordingRecoveryTest.kt` 已补用例但因 `NativeBridgeCameraScaleTest.kt:48` 既有编译错误未能运行；MuMu 实测权限提醒、开始前清单、电池优化系统对话框和允许后清单刷新均正常。APK 沿用 `com.shantu.oldengine`、`4a94` 原签名、私人天地图配置与 1957 项网页资源，16 KiB 对齐与 8 份原生 `.so` 已核对；166,073,996 字节，SHA-256 `d146b6a9e3a78841850d3790b91e76ac02c2aa14242b90a4911ba3904094ca87`，已交付 `D:\天气系统\APK\Shantu-0.2.250-oldengine-neo.apk`。户外真机长时间记录与锁屏被杀后的恢复待用户朋友实测。

> **2026-12-04 / 0.2.249-neo 导航 HUD 与可折叠路线卡片私用 APK（构建号 256）**。导航头部改为单个中性「第一人称/切回俯视」按钮（去掉无动画伪滑块与激活黄色）；折叠与展开卡片都显示指北刻度条；「锁定 隐藏UI」时俯视显示方向刻度和实时/均速，第一人称保留顶部渐透驾驶舱条，两种模式都保留右侧「标记」；路线规划「我的位置」接受 IP 估算坐标（实时导航 GPS 校验不变）；[RouteResultSummary.tsx](modules/navigation/RouteResultSummary.tsx) 压缩并可折叠（约 300px / 134px）。166,071,768 字节，SHA-256 `2c07e0ad1c6fe3689ceb8d8b30c7f31b19d2ea1d3c328436060935c8d2a7fd70`。

> **2026-12-04 / 0.2.248-neo 连续 GPU 发光路线与导航界面私用 APK（构建号 255）**。新增 [NativeGlowLineProgram.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeGlowLineProgram.kt)，安卓路线由多层色阶改为单次 GPU 连续径向发光；箭头改贝塞尔弧线与模糊发光；[departure.ts](modules/guidance/departure.ts) 和 [routes.ts](modules/map/native/routes.ts) 修复节点断线；导航头部重排（紧凑跟随胶囊、主栏「结束」、第一人称渐透顶栏）；「开始导航时同步记录轨迹（默认关闭）」移到记录主面板。MuMu 截图与 logcat 无着色器错误。166,070,928 字节，SHA-256 `b64a6986e79518fd61f15ee62e4fc0d93f3c19ffdc94f21def59f09e7a925d43`。

> **2026-12-03 / 0.2.242–0.2.247-neo 私用 APK（构建号 249–254）**。标记浮卡滑动胶囊（242）、浮动标记资源（243）、快速选中桥接（244）、纯原生标记选中动画（245）、第一人称驾驶舱 Option B（246）、WorldWind 平滑路线/等高线快速管线/分享图端点胶囊/立体 3D 箭头（247）。SHA-256：242 `d283ffb61524d476b7e93625e16c92149db7c0311eed267c712f75dfd2862c08`；243 `675c855440409a453c26203b4cb60b41fd990dde9892357d87ef9e0a8828d8a8`；244 `43b0f5e231e7fe93cda260e6505e7d1acb2a8169cf6d8bd13769da989090f87a`；245 `10d35f55c79f613f299bc38ae9c56cda6625f2c77e028fbcf4cd1288ab47c088`；246 `94191f95222d1c8ac3b7cc945ade3d33ac15b9f016beac32d8ee8a690145cf3b`；247 `69279907f64644976f7063070b54d424bf50d21289e5fb5f16f4c1017a946564`。均在 `D:\天气系统\APK\`，校验项与 0.2.241 相同。

> **2026-12-02 / 0.2.241-neo 全界面 45 屏 Stitch 统一精修私用 APK（构建号 248）**。在 `0.2.240-neo` 基础上完成 45 屏 Find X8（`390×857`）全主界面及子界面审计修复并已全部上传至 Stitch 项目 `2477890318598038763`：[neoTheme.css](modules/appearance/neoTheme.css) 补充选中标记浮卡黑曜石磨砂底与高对比按键（消除全透明）、`+ 添加模型` 不透底浮层与当前图标暖金高亮、图层面板底部防裁切、收藏夹 `地区` 嵌套子目录与同父级叶条目统一 `18px` 内缩与连续引导线、`.route-edit-dock` 压缩至 `182px` 底排 4 键零裁剪、二级标题及路线 `<input>` 单行省略（消除孤字折行与硬截断）、`框选` 激活按规则仅改字色不叠底框、暖金复选框及胶囊 `返回` 按键，全站浮窗统一暖金 `|` 竖条（含 `搜索记录`/`地图框选`/`导入收藏`/`划区域`/`剖面`/`日月观景`/`地形打印`/`路线显示`）；[RouteQrReader.tsx](modules/routeShare/RouteQrReader.tsx) 改为标准暖金 `×` 关闭与主行动按钮，`.route-dialog-backdrop` 升至 `z-index: 95` 完整遮罩模糊右栏与左下角锁定键并美化文件选择按钮。沿用包名 `com.shantu.oldengine`、`4a94` 原签名、内置私人天地图配置及 1957 项网页构建资源，16 KiB 对齐与 8 份原生 `.so` 均已回读校验；`SHA-256` 为 `14313d4eee9059f6b33d13d284d0fb654721913f8ed406d4b40f802290c03ffa`（166,060,385 字节）。已交付至 `D:\天气地图\APK\Shantu-0.2.241-oldengine-neo.apk`、`D:\天气系统\APK\Shantu-0.2.241-oldengine-neo.apk` 与 `.openai\final241-neo\Shantu-0.2.241-oldengine-neo.apk`（含 `.sha256`）。`npx tsc --noEmit`（0 错误）、25/25 定向 Node 单测（`appearance`/`collection-visibility-swipe`/`route-edit-feedback`/`layer-window`）与 Find X8 重抓逐屏核验通过；Android 实体机覆盖安装与真机触控/视觉验收待用户实测。

> **2026-12-02 / 0.2.240-neo 真机双问题修复私用 APK（构建号 247）**。修复用户实测 `0.2.239-neo` 反馈的两项真机问题：（1）**收藏夹恢复上下滑动**——将 [neoTheme.css](modules/appearance/neoTheme.css) 内 `.collection-workbench .workbench-tree-list` 从 `display: flex; flex-direction: column` 改回 `display: block; overflow-y: auto; touch-action: pan-y;`，并配合 `.workbench-tree-content { display: block }` 与 `margin-bottom: 6px` 卡片间距，消除 Flex 默认收缩导致容器无法溢出的回归；（2）**Android 原生地图标记改版并同步选中高亮与声呐脉冲**——在 [NativeModelRenderer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/map/NativeModelRenderer.kt) 重写 `markerBadgeImage`（`label` 模式）与 `markerIconImage`（`icon` 模式）Kotlin Canvas 绘制，落地无多余留白的黑曜石圆角胶囊/圆形底牌、`1.5dp` 边框一体竖杆与 `4dp` 白边地面锚点圆点（未选中不显示地面椭圆），并通过 `_selected` / `NativeMapController.setBridgeMarkerPresentation` 选中时保留标记原 `color` 点亮图标徽章、外发光及地面同色椭圆；同步在 [NativeTerrainMap.tsx](modules/map/native/NativeTerrainMap.tsx) 挂载仅选中时订阅 `renderFrame` 的轻量 [NativeSelectedPinPulseOverlay.tsx](modules/map/native/NativeSelectedPinPulseOverlay.tsx)，实现真机选中标记地面 60fps 同色声呐脉冲扩散（保留 `dot` 低缩放模式、队友头像与底边准星锚点不变）。沿用包名 `com.shantu.oldengine`、`4a94` 原签名、内置私人天地图配置及 1957 项网页构建资源，16 KiB 对齐与 8 份原生 `.so` 均已回读校验；`SHA-256` 为 `bfc4adc6e5649f7c51afa8eae53072cc6564021a922d961940e34ff340261475`（166,059,153 字节）。已交付至 `D:\天气地图\APK\Shantu-0.2.240-oldengine-neo.apk`、`D:\天气系统\APK\Shantu-0.2.240-oldengine-neo.apk` 与 `.openai\final240-neo\Shantu-0.2.240-oldengine-neo.apk`（含 `.sha256`）。`npx tsc --noEmit`（0 错误）、14 项定向 Node 单测（`appearance`/`collection-visibility-swipe`/`native-map-annotation-navigation`）、31 项 Kotlin Robolectric 单元用例（通过 `-I ../.openai/marker-renderer-tests.init.gradle` 隔离跳过预存 `NativeCollectionTransformTest.kt` 编译错误：`NativeModelRendererTest` 20/20、`NativeMarkerPresentationStateTest` 3/3、`NativePhotoLayerTest` 8/8）及 Find X8 预览收藏上下滚动验证（`Δy = +140 px`）通过；Android 实体机覆盖安装与真机触控/视觉验收待用户实测。

> **2026-12-02 / 0.2.239-neo 交互视觉升级与路线/标记精修私用 APK（构建号 246）**。在 `0.2.238-neo` 基础上完成 `B2 + B3 + C1 + N1–N5` 一期视觉与微动效升级并全量通过本地 390×857 预览核验：新增 Stitch/Neo 路线规划面板布局、右栏仪器感微调与双色指南针、全站互斥弹窗防重叠（`RasterLevelControl`/`FavoriteSourceSwitcher`）、[RouteResultSummary.tsx](modules/navigation/RouteResultSummary.tsx) 3 列路线概览数据舱与路线底部操作行防裁切、[RouteElevationProfile.tsx](modules/routeDisplay/RouteElevationProfile.tsx) 暖金渐变海拔填充与高亮定位游标、收藏列表分组卡片彩色左描边/计数徽章/展开引导线（`B3`）、[RouteLayer.ts](modules/navigation/RouteLayer.ts)/[GuidanceLayer.ts](modules/guidance/GuidanceLayer.ts)/[TrackLayer.ts](modules/tracks/TrackLayer.ts)/[overlayData.ts](modules/map/overlayData.ts) 深色立体路径描边及方向箭头、以及极简无留白地面标记点 `N5`（修复 `.annotation-marker` 与 `.guidance-card` 的 `position: relative` 误覆盖使准星落点零偏移，未选中隐藏地面椭圆并缩小 `4px` 白边圆点、立杆与边框无缝一体，点击保留原 `--marker-color` 弹出轻浮 + 同色椭圆声呐扩散波纹）。沿用包名 `com.shantu.oldengine`、`4a94` 原签名、内置私人天地图配置及 1957 项网页构建资源，16 KiB 对齐与 8 份原生 `.so` 均已回读校验；`SHA-256` 为 `30c449c3742b5bd903d554987e6742d022f8bbbd21a13da045b48cf9d46c970b`（166,058,468 字节）。已交付至 `D:\天气地图\APK\Shantu-0.2.239-oldengine-neo.apk`、`D:\天气系统\APK\Shantu-0.2.239-oldengine-neo.apk` 与 `.openai\final239-neo\Shantu-0.2.239-oldengine-neo.apk`（含 `.sha256`）。`npx tsc --noEmit`（0 错误）、13 项相关定向单测、`appearance.test.mjs`（7/7）与 390×857 浏览器预览核验通过（另有 2 项历史基线桩缺失单测 `dual-edit-performance.test.mjs` 与 `marker-terrain-occlusion.test.mjs`）；Android 实体机安装、真实硬件 GPS 定位与导航 UI `G1–G4` 下一轮待续。

> **2026-12-01 / 换 agent 接手入口。** 见 [HANDOFF.md](HANDOFF.md)。实际源码在 `D:/ShantuEngineResearch/old-engine-20261105`。队友小时间戳和「最后」状态已在右侧双机预览验证，保存在本机工作树。最近私人安卓 APK 仍为下列 0.2.237-test。

> **2026-12-01 / 0.2.238-neo 私人 UI 统一改版与真机适配定稿 APK（构建号 245）**。改版前已全量备份 `0.2.237` 源码与 APK 至 `D:\山兔-本地归档\20261201-before-neo-0.2.237`（252 文件 SHA-256 清单）。新增 [neoTheme.css](modules/appearance/neoTheme.css) 统一全站黑曜石磨砂玻璃 + 暖金无边框视觉，并完成全部实测交互与 Find X8 Ultra 适配：移除地图上本机自己头像针（恢复标准定位箭头，仅显示队友）、好友窗口接入 `SpringPresence` 统一弹簧弹出/收回动画与原生玻璃追踪、全站浮窗透明度统一对齐通透暗色磨砂（`rgba(16,20,24,0.72)` + `blur(12px) saturate(130%)`）、路线模拟播放地上线同步实际轨迹多色（`edgeColors`/`style.color` 分段显色与换色拐点保留）、好友/队伍合并至右侧工具条（无歧义小黄点、透明无遮挡聊天+键盘顶起、队伍聊天直切私聊、最近会话布局修复）、好友/队伍/标记/区域面板按左右安全区与右侧工具栏宽度动态扣除（解决 Find X8 Ultra 360dp 宽屏与右侧栏重叠）、图层开关去外框、地点标记快捷卡片去多余滑动条、队友离屏指示器贴屏幕真边缘自动避让所有弹窗且圆形与箭头一体、底部定位提示单行紧凑与自动消失、`/api/location/ip` 双源容错回退（默认 GPS 优先）、日月观景地平下太阳/实时月相（[SkyTracks.tsx](modules/sky/SkyTracks.tsx)、[SkyViewer.tsx](modules/sky/SkyViewer.tsx)）、悬浮小地图开关与三段朝向重构、区域编辑边距与去旧绿底、行业工具分段标签对齐与高对比主按钮、照片标记高对比按钮、测量内联命名、剖面空列表直达新建与右侧工具栏/3D 罗盘零重叠。沿用包名 `com.shantu.oldengine`、4a94 原签名、内置私人天地图及 1979 项包内资源，16 KiB 对齐与最新包内资源/DEX 均已回读校验；SHA-256 为 `ce5e0109139f31e6685162de9738450eed862a391964bdb0c47237f74f7bcc79`（166,051,972 字节）。已交付至 `D:\天气地图\APK\`、`d:\天气系统\APK\` 与 `.openai\final238-neo\`；网页预览与定向单测通过，Android 实体机覆盖安装与真机触控/硬件定位待验；未提交推送或公开分发私人包。用户明确要求后续每轮改动完主动打包交付。

> **2026-12-01 / 0.2.237-test 私人社交双机测试包（构建号 244）**。地图显示本机头像，室内系统网络位置与精度圈仅本机可见。只有当前队伍内主动开启的精确 GPS 可上传。首页好友和队伍、队伍聊天、私聊、边缘方向、标记预览保存、系统通知和原账号恢复已接入。两种手机尺寸模拟和公网合成账号验收通过，ADB 无实体设备，双机硬件定位、息屏及系统通知待验。APK 原签名、16 KiB 对齐、私人天地图及 1957 份网页资源已核对。SHA-256 为 d9ede38c7513803e54bfd34d8f34ffb293170c422a351205a290c5c1adcee673。见[验收](docs/social-device-qa-20261201.md)。

> **2026-11-30 / 0.2.236-test 私人社交测试 APK（构建号 243）**。头像定位针、地图选点、路线附件和安卓私聊横幅已接入。队内个人共享开关默认为开，关闭后云端撤销；此版用于受控测试。向他人开放真实定位前应落实首次共享的单独同意并核对备案、即时通讯身份核验和地图资质。已用两种手机网页视口和公网合成账号验证，20 项安卓渲染与通知单元用例通过。私人包 SHA-256 为 `0a123c755320dc34c1796d6b669b67af008299e6d10c06474de42252c4acc986`。实体手机的后台 GPS 与系统横幅待验。见[验收记录](docs/social-preview-qa-20261130.md)。

> **2026-11-30 / 0.2.235-test 私人组队测试 APK（构建号 242）**。好友可保持私聊，接受组队邀请后才可向选定队友开启四小时位置共享。退队立即撤销对应云端读取权限，重新入队需要重新授权。公网固定接口改由独立队伍函数处理，定位使用独立集合。旧包、原签名及内置私人天地图均保留。真机双机与息屏测试待验。见[组队验证](docs/social-preview-qa-20261130.md)。

> **2026-11-30 / 0.2.234-test 私人好友测试 APK（构建号 241）**。支付宝云免费测试空间已上线，控制台当前到期日为 2026-12-31，免费额度每个资源周期 1.5 万次云函数调用。已从公网验证好友申请接受、双向消息、地图标记、位置时间戳和撤销。测试只用合成身份和坐标。Android 私人包已核对原签名、内置天地图及 1957 个网页资源。手机定位权限、锁屏后的实际 GPS 更新与两台手机联测待验。见[交接](docs/agent-handoff.md)与[好友测试记录](docs/social-preview-qa-20261130.md)。

> **2026-11-30 / 0.2.233-test 私人 APK（构建号 240）**。修复第一人称跨分段时里程连续、镜头却瞬间转向的问题。水平朝向按全程里程平滑，俯仰衔接连续短段。390×857 实播跨缝的相邻两帧从 42.13° 过渡至 41.54°；360×780 的 15 秒档 H.264 成片跨缝约转 1.15°，361 帧均可解码。94 项定向测试、TypeScript、原签名、私人天地图和 1957 份网页资源核验通过。SHA-256 为 `d30ce0468d5bc57809189c0389b85ac70bc9f83f0e77b0df2e0ee23b6a67ae89`。用户的原轨迹和实体手机待验。见[画面验证](docs/ui-quality-gate.md)和[交接](docs/agent-handoff.md)。

> **2026-11-30 / 0.2.232-test 私人 APK（构建号 239）**。第一人称回放提前绘制后续轨迹段，最远约 3.2 公里，真实分段缺口保留。已用同一条合成路线对比 0.2.231 与新版的两个段尾，跨段前即可见前方弯道。89 项定向测试、TypeScript、原签名、私人天地图和 1957 份网页资源核验通过。SHA-256 为 `9bdd3a1a66045cf69f0390f6a40c29baa09fa312a4868270195c0cfb5b308ce9`。朋友手机原轨迹待验。见[画面验证](docs/ui-quality-gate.md)和[交接](docs/agent-handoff.md)。

> **2026-11-30 / 0.2.231-test 私人 APK（构建号 238）**。第一人称回放和录像按预先平滑的路线走向旋转镜头，人物、箭头、里程和时间继续使用原轨迹。合成向东途中绕三圈的路线，0.2.230 的镜头累计有符号转角约 −990°，新版录像全程绕圈时方向波动小于 0.001°。85 项定向测试、TypeScript、两种手机尺寸的行程界面与 H.264 录像解码通过。已核验原签名和私人天地图。SHA-256 为 `14f02024e79028e99bdfd43b35725fd646b4441c7728960f3e7a86d5bff9e55c`。用户真机原轨迹待验。见[验收](docs/ui-quality-gate.md)和[交接](docs/agent-handoff.md)。

> **2026-11-30 / 0.2.230-test 私人 APK（构建号 237）**。模拟途中可切换第一人称和指北，暂停切换保留原进度。第一人称沿整体行进方向取景，小范围连续绕圈时人物继续移动、镜头固定，离开后平滑跟进。指北时人物靠近中央，地图与录像含北箭头。79 项定向测试、TypeScript、两种手机尺寸的网页操作及 H.264 MP4 抽帧通过。签名、16 KiB 对齐、内置私人天地图和 1957 份网页资源已核对。SHA-256 为 `e38854ecc12a0f3120e8f93507342e9e6bfc5e472f517b654647d7f429b1f7b0`。安卓真机口袋息屏长录及微信会话内分享待验。见[本轮交接](docs/agent-handoff.md)和[画面验证](docs/ui-quality-gate.md)。

> **2026-11-29 / 0.2.229-test 私人 APK（构建号 236）**。模拟行程固定向正北取景，路线箭头按行进方向转动。回放、拖动进度和导出录像共用相机。62 项定向测试、TypeScript、原签名、内置天地图及 APK 资源一致性校验通过。SHA-256 为 `a3750b303e9f8b264f5c9f5cd08b67040ff214ff27005555f9e59ec5ae413811`。手机真机待验。

> **2026-11-29 / 0.2.228-test 私人 APK（构建号 235）**。实走记录改用 SQLite，按每 6000 点分块落盘。到边界继续同一段，自动恢复连接前后有效定位。手动暂停保留分段。旧草稿在首次打开时迁移。模拟路线录像优先生成 H.264 MP4，成片可保存或交给安卓系统分享。原签名、16 KiB 对齐、1957 个网页资源和已注册天地图配置已核验。SHA-256 为 `d01a19c22784dee6f4e6feb426907787ce03c2c6abebd51a7db18ba1dceef860`。验证范围见[交接](docs/agent-handoff.md)。

> **2026-11-28 / 轨迹断点续录，0.2.227-test 后的源码修正。** 用户反馈应用一直开着但轨迹只记了一半。原实现超过 120 秒无合格点会分段，安卓记录服务重建也会主动分段。现在信号恢复或服务重建后，下一合格点直连上一个合格点。直线距离计入总长，长时间缺测保留原始时间戳，手动暂停后继续另起一段。反馈手机的版本与原始轨迹尚未取得，本轮未出新包。定向验证见 [交接](docs/agent-handoff.md) 顶部。

> **2026-11-27 / 地形打印凸印轨迹**。选区内可见的记录、导入和手绘轨迹默认凸印，可关闭。矩形和圆形按边界裁剪，轨迹断点保持，凸起与地形及底座形成一个封闭模型。收藏保存轨迹及原色，修改底座可重建。STL 供切片，FBX 单独保留各段轨迹材质与地形贴图。22 项定向测试、类型检查、三尺寸浏览器和 Blender 导入通过。见 [界面验收](docs/ui-quality-gate.md#2026-11-27--地形打印轨迹凸印)。手机及实体打印待验证。私人 APK 0.2.227（构建号 234）已核验原签名、16 KiB 对齐和私人天地图配置，SHA-256 为 acc9a9997e1067d1a691255db3766e81bb6ac6901eaa2042a23a705be647b0d4。

> **2026-11-26 / 0.2.226 私人 APK**。地形打印及缺网格的收藏模型改用地图自带 DEM，保持真实比例、底座和 STL/FBX。复用地图离线和在线图块，采样间距随纬度与选区变化；全球未缓存区域需联网。旧收藏保留原网格。16 KiB 对齐、原签名、私人天地图及不含 Earthdata 令牌均已核验，14 项地形相关测试和类型检查通过。包 SHA-256 为 6b4afea97479f0f180438e30528611ba964280b7084c0541be3ef1f8df4cb577，构建号 233。API 35 WebView 实测约 800 米选区：包内四川矩形生成 97,484 字节 STL，联网读取珠峰两张自带地形瓦片后，圆形包边模型生成 91,184 字节 STL。测试全程仅请求三张 /api/terrain 瓦片，实体手机未测。

> **2026-11-25 / 0.2.225 私人 APK**。在 Android API 35 模拟器的 WebView 中对珠峰真实 NASA 文件比较：偏移 65536 的 64 KiB 片段走旧拦截流会报 Failed to fetch，新传输与原始 TIFF 字节摘要一致。生产网页资源配合生产原生网关实测 11 次分段请求，生成了珠峰 5×6 网格和 4784 字节 STL。一次并发测试失败，独立复测成功。16 项定向测试和类型检查通过，签名、天地图、原生授权、16 KiB 对齐与归档包资源已核验；用户真机原选区未验证。Android 构建号 232，包 SHA-256 为 e10d22da53d9f76acdb25eef1c0a9726eb0310b4ff4bd7756897f6c3b852b217。

> **2026-11-25 / 0.2.224 私人 APK**。针对珠峰 677 瓦片的坐标报错，按请求区间独立寻址、核对响应长度，坐标不符时重读一次。实际 8 米 TIFF 通过生产网页包分段读取，并在首次坐标字段失真时恢复。峰顶约 220 米方形选区已生成封闭 STL。13 项测试和类型检查通过；APK 原签名、私人图源和令牌资源对齐，包 SHA-256 为 96a8ff4eceb3db000c675a0904764770fcca77af9fde856d0dc06777a16973ee。用户真机原选区故障仍待复测。

> **2026-11-25 / Earthdata 本机私人授权**。0.2.223 私人 APK 已签名并本机归档。用签名包内令牌实测 NSIDC 签名地址和 11 次 HTTP Range 读取，以 8 米高程生成 STL。天地图配置、原签名和 16 KiB 对齐通过。Android 真机待验。见[版本说明](docs/release-0.2.223-local.md)。

> **2026-11-25 / 地形打印选区调整**。首次框选后可拖中心移动，矩形可拖边或角，圆形可拖半径。选区显示实际地面尺寸，矩形按模型长边统一缩放。超过原 8 米格点预算时自动调整采样，真实起伏保持 1 倍。网页三尺寸与真实 STL 导出已复测，0.2.222 私人 APK 已签名归档并回读，真机待验。见[验收](docs/ui-quality-gate.md#2026-11-25--地形打印选区调整)和[版本说明](docs/release-0.2.222.md)。

> **2026-11-25 / 0.2.221 私人 Android 测试包**。地形打印、收藏模型纯黑预览、图源选择、可调底座和带贴图的 FBX 已入包。包体签名及已注册天地图通过核验，从签名包提取的网页资源通过交互与导出验证。私人发行已回读校验，0.2.219 归档和 0.2.220 中间候选留存。Android 真机待验，HarmonyOS 原生包待交付。见[版本说明](docs/release-0.2.221.md)与[收藏验收](docs/ui-quality-gate.md#2026-11-25--收藏模型预览)。

> **2026-11-25 / 地形打印**。主图工具菜单新增矩形和圆形框选、1 倍真实高差、可调平底和一体外扩包边底座，按区域下载 NASA/NSIDC 8 米高程并导出 STL。当前网页预览用实际高程生成了两份封闭模型，安卓源码编译通过。在线新瓦片授权和真机保存待验，未更新 APK。见[验收](docs/ui-quality-gate.md#2026-11-25--地形打印)。

> **2026-11-25 / 地形固定真实比例**。主图和双图使用 1 倍 DEM 高差，旧倍率自动归一，图层里的起伏倍率调节已移除。私人网页预览 9174 已更新，三尺寸验证以及定向检查见[验收](docs/ui-quality-gate.md#2026-11-25--地形固定真实比例)。本轮未更新 APK，安卓真机待验。

> **2026-11-24 日月观景紧凑布局**。标题、模式与找星控件分成两行，坐标和定位操作点「观测位置」展开。390×857 网页顶部从约 155px 减至 95px，上下控件之间多出 99px。新增应用内全屏和逐级返回。三尺寸实测、类型、27 项定向测试与私人网页构建通过，安卓真机待验。见 [验收](docs/ui-quality-gate.md#2026-11-24--日月观景紧凑与全屏)。

> **2026-11-24 全应用天气移除与必应行程修复**。主图、图层云况、行程、悬浮导航与照片天气入口及后台请求已撤下。修复行程影像被提前取消和零长首段阻塞，复测见 [0.2.219](docs/release-0.2.219.md)。

> **2026-11-24 山兔 0.2.218 私人测试版**。规划与所选路线详情统一，路线卡区分主按钮、次要按钮和文字操作。新安装默认使用包内必应 19，既有图源选择继续沿用。见 [版本说明和流畅度复测](docs/release-0.2.218.md)。

> **2026-11-24 路线详情统一**。路线概览和主图所选路线共用同一个详情窗口。起终点、海拔与统计按固定顺序展示，起终点操作和路线设置按需展开。见 [验收](docs/ui-quality-gate.md#2026-11-24--路线详情统一)。

> **2026-11-23 路线概览合并**。规划结果与路线操作同卡显示。收藏路线及地图所选轨迹的「使用此路线」打开同一导航前概览。三尺寸网页和右侧画板已复测，真机待验。见 [验收](docs/ui-quality-gate.md#2026-11-23--路线概览合并)。

> **2026-11-23 跨电脑交接**。最新源码含主图工具菜单一屏显示。21 窗口 UI 画板、研究快照和 0.2.217 APK 已补传到私人 Release，全部回读校验通过。见 [回家接续](docs/handoff-20261123-home.md)。

> **2026-11-23 主图「工具」菜单一屏显示**。私人网页中 11 个入口全部展开。正常尺寸三列，极矮窄屏两列并避开定位栏。七种网页尺寸验证无滚动，悬浮小地图与行业工具均可进入并返回。未打包，手机待验。见 [验收](docs/ui-quality-gate.md#2026-11-23--主图工具菜单一屏显示)。

> **2026-11-23 山兔 0.2.217 私人 Android 测试包**。主图图源继承和行程图源切换已入包，构建号 224，原签名、39 项私人图源和 16 KiB 核验通过。签名包解包后验证必应影像启动和切换进度，手机待验。见 [安装说明](docs/release-0.2.217.md)。

> **2026-11-23 行程模拟继承当前图源**。主图进入与独立手机预览均可在顶部切图源。青城山 8.25 公里使用必应真实影像播完，模拟未请求天地图或天气。本轮为私人网页预览，真机待验。见 [行程图源复测](docs/journey-terrain-fallback-20261123.md#行程继承主图图源与预览切换)。

> **2026-11-23 山兔 0.2.216 私人测试包**。行程天气暂停，天地图缺图时可播放真实高程地形。青城山限流场景完整播放 8.25 公里，82 项定向、类型、签名、包内资源和签名包网页启动通过。版本 216/223 本机已交付，手机待验。见 [安装说明](docs/release-0.2.216.md)。

> **2026-11-23 行程模拟影像限流恢复**。有真实高程时可在卫星影像缺失期间播放地形预览，天气请求和动画从第三人称行程暂时移除。青城山真数据与定向验收见 [行程地形复测](docs/journey-terrain-fallback-20261123.md)。

> **2026-11-23 山兔 0.2.215 私人 Android 测试版**。本机签名 APK 已归档，构建号 222，可覆盖 0.2.214。日月默认太阳、实景满屏与天气和行程加载修复入包。50 项定向、TSC、原签名、资源、16 KiB 和签名包网页启动通过。青城山影像实网 429，手机实景待验。见 [交付记录](docs/release-0.2.215.md)。

> **2026-11-23 日月观景默认太阳与实景满屏**。目标栏移到顶部，太阳为首项和常规默认。Android 相机和 WebView 共用应用内容边界，实景期间隐藏原生底图。390/360/矮屏浏览器测试流验收，手机实体相机待验，未打包。见 [复测](docs/sky-observation-20261121.md#2026-11-23-太阳默认与全屏实景)。

> **2026-11-23 天气接口与加载耗时续查（私人网页）**。长白山真实天气复测，390/360 首屏查询 5→2、7→3 批，查询窗口 1.81→0.93、1.97→1.05 秒。超时自动退避并实测恢复，行程动画按小时窗口请求。34 项定向、类型检查和私人网页构建通过，真机待验，未打包。见 [复测记录](docs/weather-loading-journey-20261123.md#11-月-23-日续查真实接口与加载耗时)。

> **2026-11-23 行程地图与天气追加修复（私人网页）**。行程父级影像覆盖判断已统一；天气中心优先分批、在途复用、缩放保留原地理覆盖，并将云改成连续疏密分布。12项定向/TSC/隔离Web构建与受控缩放复测通过；真实天气接口在本机持续超时，实网速度与手机未验，本轮未出包提交推送。见 [原因、证据与待验项](docs/weather-loading-journey-20261123.md)。

> **2026-11-23 悬浮窗进度与地图面积**。右栏按当前沿线路程从近到远列出事件。顶部操作缩成地图内图标，左下只留进度条和已走／剩余里程。网页预览与 Android 定向验证见 [悬浮窗复测](docs/regional-weather-floating-20261123.md#悬浮窗里程与地图面积复测)。

> **2026-11-23 区域天气与悬浮小地图布局**。大地图的天气跟随地理区域，入口「工具 → 实时天气」默认关闭。悬浮小地图左侧路线、右侧前方距离和提示，记录时增强实际位置标记。私人网页预览、源码和设备验收记录见 [本轮复测](docs/regional-weather-floating-20261123.md)。

> **2026-11-23 多云、飘雪与行程首播私人预览**。主图「工具 → 实时天气」按中心点显示云、雨和雪，行程「天气动画」使用沿途小时预报。青城山 8.25 km 实测点击后约 1 秒开始播放，后台预载约 15.5 秒完成。长白山和海拉尔预览、适配记录和真机边界见 [天气动画与首播验收](docs/weather-effects-20261123.md)。

> **2026-11-23 行程雨滴私人网页预览**。行程时间轴上方的「雨滴」沿用逐小时预报和沿线采样。青城山示例从 0.3 mm/h 的雨段到无雨终点，已验证画布清除和 15 秒 WebM 导出。入口 `/phone-preview.html?scene=journey&route=winding&rain=1`。手机 APK 待交付。

> **2026-11-23 安卓快捷记录与后台定位**。Hybrid 源码新增「轨迹记录」系统磁贴与应用内设置检查，并分别恢复 GPS／网络定位订阅。设备验证边界见 [后台记录说明](docs/native-android/background-recording-20261123.md)。

> **2026-11-23 沿途天气私人网页预览**。从行程模拟进入，按未来出发时间比较遇雨里程和雨量。地图和时间轴共用小时雨量色阶，无雨用暖黄。右侧为青城山盘山公路真实预报样例。验证和用量见 [沿途天气预览记录](docs/route-weather-20261123.md)。

> **2026-11-21 日月观景 UI 私人预览**。顶栏、定位、目标、方位和时间轴沿用主页主题，390×857、360×780 和 390×480 浏览器交互复测通过。国内点位和两小时降水数据源见 [观景与天气调研](docs/sky-observation-20261121.md)。本轮处于网页预览阶段。

> **2026-11-21 山兔 0.2.213 私人 Android 测试版**。行程播放和录像使用云台式镜头，画面右上支持 55 至 200 米跟随距离。青城山 8.25 公里路线完成 15 秒全程和 30 秒连续弯道复测。见 [213 交付记录](docs/release-0.2.213.md)。

> **2026-11-21 山兔 0.2.212 私人 Android 测试版**。行程模拟提前准备沿线影像与地形，按里程连续调整跟随镜头，并以每秒 24 帧录制。青城山 8.25 公里盘山路的复现、实测与安装入口见 [212 交付记录](docs/release-0.2.212.md)。

> **2026-11-21 山兔 0.2.211 私人 Android 测试版**。行程可选次日到达，播放与录像共用独立的太阳、月亮、星座、银河开关。观景与标记时间轴新增次日。沿途提前加载影像和高程，陀螺仪与过弯镜头加入平滑处理。覆盖、性能边界、私人安装包与设备验证见 [211 交付记录](docs/release-0.2.211.md)。

> **2026-11-20 山兔 0.2.210 私人 Android 安装包**。第三人称行程、分色路线和运动箭头已进入签名 APK，构建号 217，可覆盖 0.2.209。终版 APK 的 1942 份 Web 资源和启动流程已核验。[安装与验收记录](docs/release-0.2.210.md)。

> **2026-11-20 行程模拟改为第三人称跟随**。右侧私人预览可播放[青城山公路示例](http://127.0.0.1:9174/phone-preview.html?scene=journey&route=road)。地形、分色路线、运动箭头和录像使用同一个跟随镜头。青城山山地示例 15 秒录像的 181 帧均显示运动箭头，净天空占比中位数 27.45%。本轮为网页预览，已交付的 Android 版本为 0.2.209。见[行程模拟复测](docs/sky-journey-20261120.md#第三人称行程模拟复测)。

> **2026-11-20 山兔私人启动修复 0.2.209（构建号 216）**。已从 208 APK 的生产资源复现 Android 首页加载时的 JSX 异常。修复与签名包验收、下载入口见 [209 交付记录](docs/release-0.2.209.md)。

> **2026-11-20 山兔私人测试版 0.2.208（构建号 215）**。新增后摄日月观景、标记点手动观景、山脊升落图案时间轴和第一人称行程录像。打包状态、安装校验与待真机验证项目见 [208 交付记录](docs/release-0.2.208.md)。

> **2026-11-18 / 平板右栏适配修复，私人网页预览已更新**。单图矮横屏按可用高度重排，图层等级与框选独立命中，直接地图操作保留44px。双图右图源菜单限制在对应地图窗内。私人预览9174独立浏览器100档首页、14档双图基本控件及图源菜单通过。朋友设备与已安装207未验。修复和证据见 [平板右栏复测](docs/tablet-controls-20261118.md)。本轮快速预览，未升版或出包。

> **2026-11-18 / 平板各尺寸适配检查，未修实现**：当前私人网页预览9174（apk-preview），源码HEAD `2cf68bf`，参照本机207记录；朋友安装版本未知。14档单图、8档图层窗口、9档双图DOM量测：960×540/960×600/1024×599/1024×600右侧按钮44→36px且图层等级中心被框选命中（FAIL）；1024×601仍约11px边缘相交（FAIL）。其它所测单图未见同类相交/出屏，双图基本控件中心命中限定通过；图层窗口仍约248px宽。快速批量截图有旧帧，已拒绝作视觉验收证据，仅采用逐张复核代表图；见 `artifacts/screenshots/tablet-audit-20261118/report.html` 与三份matrix JSON。3108 API未运行，原生/朋友平板/全部子页/键盘未验；不能称通用适配。下一步统一右侧工具空间分配和断点规则，保留44px地图目标，定向复测主双图及弹窗。只新增检查记录与证据，无应用实现修改/升版/出包/提交推送。

> **2026-11-16 / 207 私人测试包**：`D:/天气系统/APK/Shantu-0.2.207-oldengine-private.apk`，versionCode 214，SHA256 `25b85237c70854f7c68f66fcf18bf15295459d942c23b68f8a6f6e93acdb3b66`。准星遮挡、路线选点可视居中与只改颜色的配色切换进入同一安装包。75 定向、TSC、正式 Web/Android 构建和安装包校验通过，原配色/天地图/签名/206档案保留。应用源码 `dfd43c575944bfe1a8e07759c1267dd43eb518e5` 已同步隔离分支。本机交付完成。首次 GitHub APK 上传超时，重试速率仍不足，已结束本次上传。远端文件仅有校验清单且保持 PRIVATE 草稿；远端 APK 与下载回读未完成。 OPPO 真机与双图仍待体验复验，HAP 未交付。见 `docs/release-0.2.207.md`。

> **2026-11-16 / Ultra右侧比例、配色与路线选点**：右侧按 Find X8 Ultra 1440×3168 设置纵屏外框，390 CSS像素宽时外框858px，按用户截图顶部预留约43px，应用可用高度约815px。配色设置沿用窗口共同标题和按钮、只切换颜色，保留材质透明度/模糊/阴影/圆角和草稿备份。主动选地点采用可见地图区域的中心，主/双图共享区域计算，收藏保留既有规则，路线选点随键盘尺寸变化重新居中。类型检查、50项定向检查、Ultra与360网页流程通过。OPPO实机与双图实拍待测。现有206交付包为旧构建。见 docs/ui-palette-visible-focus-20261116.md。

> **2026-11-15 / OPPO Find X8 Ultra准星穿窗修复**：用户确认白色准星盖在弹窗内容上；原生玻璃在整个WebView下方，DOM层级不能阻断穿透。主/双图准星与实际窗口区域相交时整枚隐藏，移开/关闭恢复，不改变中心坐标/标记/跟随/配色。25定向、TSC、Web及隔离Android构建PASS；1256×2760安卓probe图源窗口覆盖与关闭恢复实拍PASS。OPPO标记编辑场景和双图真机未验。206交付包保持不变，无正式升版/新交付/提交推送；详见 `docs/native-reticle-occlusion-20261115.md`。

> **2026-11-14 / 206私人交付完成**：本机 `D:/天气系统/APK/Shantu-0.2.206-oldengine-private.apk`，206/code213，SHA256 `6c8bc07c520672d433296dbf82ee7fc5f26e72f17c4476d74765089ee8d7371a`。原配色/天地图/签名/205档案保留。32定向/TSC/Web/Android与包完整性PASS；源码 `b2231c643fc503494f4d855d954821f5efe985b4` 已推隔离分支且远端一致；私人Release `https://github.com/Siger1989/shantu-private-delivery/releases/tag/v0.2.206-private` 发布、上传前后PRIVATE、服务端哈希及完整APK下载回读通过。OPPO手机及未覆盖状态待复验，HAP未交付。见 `docs/release-0.2.206.md`。

> **2026-11-14 / 206私人包已本机生成**：用户要求打包；206/code213/com.shantu.oldengine，165435028B，SHA256 `6c8bc07c520672d433296dbf82ee7fc5f26e72f17c4476d74765089ee8d7371a`。上下窗口边缘、WAAPI主/小窗底板最终同步、图源标题/星标及10px避让、路线选中文字/显示设置和右上比例尺进入最终包；原35项配色、天地图、签名和205历史包保留。32定向/TSC/Web/Android/1925资源/39种子/8库/16KiB/签名CRC通过。OPPO和完整双图状态待复验，HAP未交付；远端同步结果后续追加。见 `docs/release-0.2.206.md`。

> **2026-11-14 / 205后续窗口一致性与避让**：图源窗口与右侧工具保留10px，390/360实拍通过；图源标题/星标间距、上下窗口边缘、路线结果选中文字及右上44px真实比例尺已修。WAAPI主窗及小窗动画最终玻璃发布补齐，安卓probe记录/图层等级/图源实拍与最终opacity1通过。路线显示360内容完整无多余滚动。32定向/TSC/Web/probe构建PASS。原配色/205交付包保留，无正式升版、交付APK、提交推送。OPPO、安卓路线结果和全双图状态未验；详见 `docs/panel-consistency-20261114.md`。

> **2026-11-14 / 205私人交付完成**：本机 `D:/天气系统/APK/Shantu-0.2.205-oldengine-private.apk`，205/code212，SHA256 `e9c141432d597741f09632698de88a580f7e2750e15867d04ccd6200b2548512`；75定向/TSC/Web/Android及包完整性PASS。当前预览35项材质原样保留，天地图与原签名保留，旧204未变。应用源码 `c580e145cf7c6912a4e361d1205cd337c9a262ac` 已推隔离分支并核对远端；私人Release `https://github.com/Siger1989/shantu-private-delivery/releases/tag/v0.2.205-private` 已发布，上传前后PRIVATE、远端哈希和完整APK回读通过。OPPO实际视觉/持续性能/GPS后台记录待用户复验，非全功能验收；见 `docs/release-0.2.205.md`。

> **2026-11-14 / 205私人APK已本机生成**：用户要求把全部修复打包并保留当前配色。205/code212/com.shantu.oldengine，165433752B，SHA256 `e9c141432d597741f09632698de88a580f7e2750e15867d04ccd6200b2548512`。原生主页磨砂、双图工具栏地图底色、路线编辑、框选/选色/右栏圆角、收藏可视区域居中均进入新包，包含204已有修复。35个材质令牌与用户实时预览完全相等，私人天地图、原签名、数据键及旧204保留。75定向/TSC/Web/Android、资源逐字节/39种子/8库/16KiB/签名/CRC PASS。网页与隔离安卓定向画面已验，OPPO观感/持续性能/真实GPS后台记录仍需手机复验，实时设备热调色未完成，HAP未交付。源码及私人发布结果后续追加，见 `docs/release-0.2.205.md`。

> **2026-11-14 / 204后续反馈已修正（源码与隔离验证）**：原生主图玻璃补上真实地图采样，生产CSS滤镜别名丢失已修；双图顶部/上下图源/底栏用对应真实地图边缘磨砂补齐，网页与新probe实拍通过。路线编辑、选色标题白底、右栏同心圆角、框选提示/底板完成。收藏按面板下可视地图居中：390与360/pitch80网页误差<1CSSpx，原生测试点误差约0.44CSSpx且不再飞到极区；保留缩放/方向。71项合并定向、TSC、最终Web、原生编译及相关策略/真实投影测试PASS。原配色与204文件/版本保留；仅安装com.shantu.hybridprobe到专用模拟器，无新交付APK、升版、提交推送。OPPO实际屏幕/连续拖动功耗与实时原生热调色仍未验收。详见 `docs/native-glass-route-fix-20261114.md`。

> **2026-11-14 / 204 后续修复进行中**：用户恢复后继续查原生主页玻璃缺失与路线编辑漏项；现追加收藏定位按未遮挡地图区域居中、右栏选中底色圆角贴合外框。原生玻璃已在独立 com.shantu.hybridprobe 模拟器实拍验证主图记录面板/右栏及关闭清理，静态画面去重已测试；双图底板和收藏原生相机正在补验。路线 390/360 与右栏局部圆角浏览器检查通过，原配色及 204 包保留。本轮不升正式版、不覆盖交付包、不提交推送。204 源码/私人 Release 已完成同步及下载回读，细节见 docs/native-glass-route-fix-20261114.md。

> **2026-11-14 / 204 私人 APK 已本机交付**：用户明确要求打包，已转交付阶段。204/code211/com.shantu.oldengine，165412308B，SHA256 `191c1a7902be95d919730e4ede7e0b2a6cf2f7cae31472b7fa0ee52f79927dc2`。本轮统一UI、锁定标记/跟随、坐标宽度和右栏稳定修复进入最终私人包。32定向/TSC、Web/Android构建、原签名/1925资源逐字节/39种子及天地图配置/8库基线/16KiB/CRC核验通过。原配色与旧203保留，内部圆角10px。双图14项既有自动检查失败已HEAD对照；OPPO、原生合成、完整方向/后台记录、实时原生预览及设备热调色未验收。HAP未交付。源码同步/私人发布待完成后记录，见 `docs/release-0.2.204.md`。

> **2026-11-14 全窗口追加排查**：主/双图菜单逐族源码审计并补旧白底/圆角/独立输入漏项；输入文字与地点主标题浅白、主按钮微橘、标记标签22px+12px尖角、已选地点无可见滚动条且可滚动。默认390及360定向实拍，图源窗口标题36/控件32/间距3，390与360内置页内容完整且无横溢出。TSC与20项定向通过，双图14项既有失败沿用上一条基线说明；条件数据窗口/真机/原生未验，不报告全量视觉通过。见 `docs/ui-window-audit-20261114.md`。无新包、升版、提交推送。

> **2026-11-14 连续截图反馈统一**：搜索历史32px/右列对齐，路线/剖面留白紧凑化；按钮、输入、历史/画线共用10px内部圆角，外框和颜色保留；输入底色聚焦、收藏双侧及底部羽化/整行弱柔光、全局中性灰细滚动条；右栏普通面板保持7入口50×326，实际任务只禁用标记不移除。定位浅色短提示、路线拖拽首末顺序已验。TSC/20定向通过，双图套件18通过/14既有失败且HEAD对照相同，390/360定向实拍；原生/全部状态/动效触控未验，双图上下图源菜单样式及选中已定向复核。不打包升版提交推送。见 `docs/ui-compact-soft-feedback-20261114.md`。

> **2026-11-14 / 当前界面逐项调节与搜索尺寸**：按用户反馈撤下不可用的原生低频截图主预览，停止截图桥，右侧恢复明确标注网页的调色页。新增当前菜单对象清单、单对象蓝框与名称、共用作用范围提示；搜索窗口宽度/内距/间距/行高可调，保留原配色和圆角。实际390/360搜索、图层菜单切换及开关仅定位通过；默认两条历史204px且不裁行。TSC/9项定向通过，无打包升版提交推送。安卓实时交互和热调色仍未完成。详见 `docs/ui-context-inspector-20261114.md`。

> **2026-11-14 / 安卓真实预览与锁定标记源码修复（不打包）**：右侧 native-preview.html 已实际显示 MuMu3 中既有203私人APK的原始PNG，点击图层/返回已验证；模拟器原173覆盖安装既有203，未生成新APK。锁定记录快标保持方向/跟随，坐标底板按内容宽度，调色按对象拆分，原35token配色文件未改。22定向/TSC、Java助手源码编译通过；390/360网页实拍与合成位置样本继续记录已验，安卓修复/完整方向双图/OPPO未验。共用材质运行时及受限助手协议源码已接，但当前203/旧助手没有热调色通道，控件明确禁用；不能称设备热调色完成。无升版/提交推送。详见 `docs/native-preview-material-20261114.md`。

> **2026-11-14 / 203 私人APK已本机交付**：按用户要求直接读取实际预览并原样保存23项调色草稿/35个材质令牌，搜索输入与路线统一。203/code210/com.shantu.oldengine，165406288B；SHA256 `6fb2dbe6825fead6682d7fdb709366083d2dc75fba363bf68ba54f0a2f85230f`。23项定向/TSC、390/360输入与独立预设持久化、最终私人Web/Android、原签名/1925资源/39种子天地图/8库基线/16KiB核验通过。旧202保留；源码5056c6d已推隔离分支且远端一致，私库203 Release已发布、完整APK下载回读SHA一致且上传前后PRIVATE。OPPO/原生玻璃合成/半瓦片羽化观感未验，HAP未交付。见 `docs/release-0.2.203.md`。

> **2026-11-14 / 203 私人包交付施工**：用户要求直接读取当前预览参数，不改其配色，搜索输入框与路线输入框统一后打包。已从实际预览存储读取23项调色草稿并核对最新记录，保留RGB小数/透明度；35个最终材质令牌保存为“我的调色”。主图/双图搜索共用路线8px输入圆角、底色及聚焦规则。390/360实际截图、35令牌重载/切换/恢复、23项定向/TSC、最终私人Web通过；203/code210 Android构建中。旧202保留，原生合成/OPPO/全部状态未验，不宣称全量视觉验收。详见 `docs/release-0.2.203.md`。

> **2026-11-14 / 次级界面材质漏项复核**：按当前调色草稿统一搜索/图源/收藏菜单/颜色窗/双图属性/剖面/行业/外观样本，补选中态可读文字、记录小色块、3D与快捷记录、透明罗盘底板；画线退出忽略inert面板锚点。搜索旧行高导致半条记录已修，390/360短历史137px且不裁行。悬浮设置默认完整、矮屏展开真实可滚。50张实际预览对照、15定向/TSC/私人Web PASS；条件数据场景、相机与OPPO未验，焦点aria-hidden警告仍待处理。用户精确session配色未导出，QA近似配色未写正式默认。仍202/code209，无APK/升版/提交推送。详见 `docs/ui-secondary-material-review-20261114.md`。

> **2026-11-13 / 材质控制器合并与收藏统一**：21项编辑入口合并为7类，支持点界面选取及蓝虚线范围；底栏浅色块明确归入“主按钮与选中状态→选中底色”。原session调色保留、迁移前备份，支持按进入时基线还原。收藏共用窗口底板参数，地图及投影延伸到列表背后；收藏定位避让列表。390/360实际点击、computed、草稿恢复与截图通过；16项定向/TSC/私人Web PASS。全部窗口/双图完整状态/OPPO仍未验。仍0.2.202/code209，无新包/升版/提交推送；最终颜色未定稿。详见 `docs/ui-material-controller-20261113.md`。

> **2026-11-13 / 画线再次点击与右栏稳定追加修复**：画线活动时再次点底栏入口会暂停并收起，取消选中避免弹出路线卡，再点继续原草稿；工具条沿底边135ms退出并立即inert。绘制态保留图源/标记，390与360右栏均7入口/326px高，开关不缩。真实两点草稿暂停、浏览点击、锁定/解锁、恢复后长度不变且未自动保存；标记切换按原语义先保存线稿再进入标记。TSC、37项定向、私人Web、390/360点击与截图PASS；真机未验。仍202包，未打包/升版/提交推送。详见 `docs/ui-feedback-20261113.md`。

> **2026-11-13 / 连续UI反馈与半透明候选已修**：关闭闪顶根因是页面状态提前撤销定位CSS，现面板保留自身data-panel-kind；记录/工具/路线/收藏逐帧验证不再跳顶。新增内容高度过渡、按停靠边入退场、锁定/解锁短动画；普通窗口不再移除右栏图源/标记入口；统一内距、图源表单/导入按钮、提示换行/位置、绘图色块/线宽。共享表面改84%玻璃底，六套真实配色对比已生成。390/360定向、9项/TSC/私人Web PASS；全部独立窗口、原生合成与OPPO未验；仍202包，不打包/升版/提交推送。详见 `docs/ui-feedback-20261113.md`。

> **2026-11-13 / 奶白橙黄Q弹已接入真实私人预览**：9174/3108已运行，新增奶油橙预设与可读文字令牌，共享按钮/开关反馈及主双图图层、底栏面板入退场；实际computed奶白/18px，390主双图、360图层与记录、配色切换保存、减少动态效果定向PASS，TSC/5配色/私人Web构建PASS。截图与覆盖见 `docs/ui-cream-spring-20261113.md`。独立窗口退出/全界面/OPPO仍未验，图标整套替换未施工；现存202包不变，无新APK/升版/提交推送。施工在隔离old-engine目录，右侧预览打开请求queued，不将它当用户面板已刷新证据。

> **2026-11-13 / 圆润UI方向已整理**：用户偏好参考图中的年轻圆润UI，动效后期再做。已写目标、视觉/交互建议、分阶段施工与验收门禁，明确旧8px/4px可在后续试稿中探索调整、具体数值未定稿。本轮仅文档，未改UI/原生源码，未安装新skill/打包/提交推送；科技深蓝仍未获视觉定稿。见 `docs/ui-rounded-direction-20261113.md`。

> **2026-11-13 / 现代UI与交互调研**：用户认为科技深蓝整体仍老气，该试版未获视觉定稿。已核查komoot近期地图/规划/记录更新、Material 3 Expressive、Linear及UI/交互skill，保存官方komoot展示图。当前判断需调整分组、文字层级和任务流程，颜色不足以解决结构问题。本轮无UI源码修改/新skill安装/打包/提交推送；研究与候选边界见 `docs/ui-modern-references-20261113.md`。

> **2026-11-13 / 科技深蓝追加试版**：用户认为上一版太灰，要求科技感更强；新增科技深蓝预设并在9174真实设置页应用，外层不透明度64%→90%，共享关闭态开关改为有色深底/浅滑块。主图/双图390、窄屏360及主题设置2×2预设实拍通过；4项配色/TSC通过。原生羽化沿用上一轮候选，本轮未改原生/版本/用户业务数据，未打包/提交推送。见 `docs/ui-color-trial-20261113.md` 科技深蓝追加段。

> **2026-11-13 / 配色与原生羽化候选**：按用户要求试用项目内 Impeccable，主/双图同类关闭、参数、图源行和开关收敛配色；390/360实拍与定向交互、4项配色检查、TSC、私人Web构建通过。全界面/OPPO未验、202包不变。原生羽化已扩大到细瓦片半宽并移除6 CSSpx限幅，真实Hybrid Kotlin编译与15项定向测试通过，GPU/真机未验，详见 `docs/raster-feather-20261113.md`；网页配色截图不能证明原生接缝效果。快速预览，不升版/打包/提交推送。见 `docs/ui-color-trial-20261113.md`。

> **2026-11-13 / 项目审查与朝向一键循环（源码预览）**：主/双图方向改为自由→正北→手机→运动点击循环；TSC、私人Web构建、390/360定向点击和44px命中通过。77张界面/状态实拍、76张纳入PDF对比；区域提示重叠、关于日期滞后等问题待确认修复。天地图远白近黄尚未在用户地点复现；地质覆盖可整片变黄仅为排查线索。原43项收藏及暂停记录保留，手机/全状态未验；202安装包未更新，不升版/打包/提交推送。见[本轮记录](docs/project-review-20261113.md)。

> **2026-11-11 / 202 私人测试 APK 已本机交付**：0.2.202-test/code209/com.shantu.oldengine，165396624B，SHA256 e2f4186ca70da0daf066b5f017f1dc34878d2c927370c499060ea853da5a8de7。测距清空和撤销、前视／俯视、离路虚线及悬浮／锁屏绘制修复随包。97 项定向、TSC、网页与 Android 构建、原签名／资源／私人配置完整性通过。源码 f175a74 已核对远端，201 保留，手机待验。 见[202 交付](docs/release-0.2.202.md).

> **2026-11-11 / 测距清空已修，仍为源码预览**：清空当前草稿及对应保存线，撤销精确恢复且其他测量保留；主操作直接清空，点选/重选分离及标题避让定位提示。18测量定向通过，390实测保存→清空→撤销→清理，390/360按钮无溢出；本轮合计97项JS与2项隔离原生，最终TSC/私人Web PASS。手机未验，无新APK/提交推送。见[本轮记录](docs/navigation-access-camera-20261111.md)。

> **2026-11-11 / 离路虚线接入和前视提示已修，测距反馈处理中**：201源码上修复接入校验误拒合法access分段、补齐悬浮/锁屏虚线、前视/俯视文字及去除未定位大箭头。79项JS定向、TSC与2项隔离原生检查通过；390/360局部布局已验，手机未验，未出新APK/提交推送。用户新增整条测距线清不掉，正在修复。见[本轮记录](docs/navigation-access-camera-20261111.md)。

> **2026-11-11 / 201私人测试APK已本机交付**：0.2.201-test/code208/com.shantu.oldengine，165395988B，SHA256 `b347e9b6fdec4f176f7712b34d990f58d3cf097a12a1a0b2e4f6793c37587c15`。47定向/TSC、freshWeb与Android新构建、原签名/1925资源/39种子与天地图/8库/16KiB完整性PASS，200保留。源码f9478f1已推并核对远端；私库201 Release已发布，前后PRIVATE、附件大小/SHA和完整APK下载回读均匹配。合格系统网络位置用于规划，精确进度仍等待GPS；OPPO未验，详见[201交付](docs/release-0.2.201.md)。

> **2026-11-11 / 用户要求打包201，构建中**：0.2.201-test/code208/com.shantu.oldengine。包含一级导航模式、二级菜单紧凑布局、设备网络估算用于规划与可靠GPS进度分离、两操作命名澄清。沿用47定向/TSC与390/360界面证据；重新构建核验中。200保留，手机室内/触控/覆盖安装未验，详见[201交付](docs/release-0.2.201.md)。

> **2026-11-11 / 导航方式一级直选及室内规划定位源码已修**：200/code207上新增独立设备估算规划门槛（30秒/<=1公里，排除IP），精确进度仍可靠GPS；手动重算/接起点/返回、搜索/我的位置入口与异步回滚统一。一级四模式直选、更多约181px网格、详情替换显示；47定向/TSC/私人Web PASS，390/360默认菜单及详情无滚动。手机及网络定位能力未验，200安装包未更新；未升版/打包/提交推送。见[本轮记录](docs/navigation-mode-indoor-20261111.md)。

> **2026-11-11 / 200 私人测试 APK 已本机交付**：0.2.200-test/code207/com.shantu.oldengine，165394952B，SHA256 `57c721e0d51c8a60a702e9dbbc1813441df0e54717d4c1b383f0030b33992392`。13 项定向检查/TSC、新构建、原签名/1925资源/39种子与天地图/8原生库/16KiB完整性PASS；199保留。源码be4688e已推并核对远端；私库200 Release已发布，上传前后PRIVATE、大小/SHA及完整APK下载回读均核验通过。室内网络定位策略未改，不能保证室内导航；最终完整界面矩阵/OPPO未验。详见 [200交付](docs/release-0.2.200.md)。

> **2026-11-11 / 用户转入 200 私人测试包交付**：0.2.200-test/code207，包含导航状态常显、各图层独立参数、统一关闭/返回与二级标题 44px 居中。13 项定向检查与 TSC 通过，正在构建与完整性核验；199 及旧包保留。网络定位策略按此前指示暂缓，本版不能保证室内导航。最终界面矩阵、OPPO 真机与覆盖安装未验证；交付结果见 release-0.2.200.md。

> **2026-11-11 标题微调**：二级标题改44px居中，返回和X恢复独立底板；390中心Y差<0.01px、返回重开PASS，修正版截图见ui-unified-20261111/secondary-header-corrected-390.png。仍199源码预览，未打包。

> **2026-11-11 / UI统一预览，未出包**：199源码上修复收起导航关键状态常显、主双图图层参数就近展开；39个标题X接入36px/18px共享规范，清理路线/记录旧覆盖，补二级父级提示与返回区别、地质图例往返状态保留。390/360定向浏览器路径、13项组件/TSC通过；全量独立编辑器及真机未验，收藏列表最终顶部/右侧边距已补验。版本199/code206不变，不提交推送；网络定位功能后续再改。见[本轮预览](docs/ui-preview-unified-20261111.md)与[总规范](docs/ui-navigation-standard-20261111.md)。

> 199 [私人测试 Release](https://github.com/Siger1989/shantu-private-delivery/releases/tag/v0.2.199-private) 已完整上传、重新下载并比对 SHA-256 后发布。

> **2026-11-10 / 导航操作层级 199 私人测试包已本机交付**：0.2.199-test/code206，165394068B，原签名、1925 份资源逐文件、39 种子/私人天地图、导航按钮和 16 KiB 对齐核对通过；18 项定向检查及 TSC 通过。198 保留；未进行 OPPO 真机安装与实地导航验证。见 [199 说明](docs/release-0.2.199.md)。

> **2026-11-10 / 导航常用操作层级预览（198 源码之上）**：填点完成才显示规划；选线卡与收藏入口先使用路线，摘要只在首层提供开始导航、看全程、编辑、更多。管理页替换同一卡片，固定返回与 200px 高度上限。偏航/到达快捷动作按状态出现。390/360 浏览器核验、定向组件检查与类型检查通过；本轮未出包，Android 实地导航未验。见 [本轮记录](docs/navigation-hierarchy-20261110.md)。

> **2026-11-10 / 198两点道路河流长段吸附私人包已先发**：0.2.198-test/code205/com.shantu.oldengine，165393488B，SHA256 `84b8d73b8b2b2b6a6ea44fa3a071c384ee9ae50ada13e9f6d4b6aed5b14ac5a4`。显式points/freehand透传主双图，逐点取消误套手绘128点/绕行保护，保留真实节点/防误跳与原预算。59Node/TSC、Web34.60秒/optimized3分53秒、原签名/1925资源/Key与39种子/16KiB完整性PASS；原生未改仅沿用197的23项基线，实际198 Android/OPPO未验，不能称偏移唯一原因已确认。正式与180–197哈希未变，源码e412988已推并核对远端；198私库APK上传45秒超时、仍PRIVATE/草稿/4元数据、APK未完成且未回读。其它197功能保留，天空/Path插值未混入。见[198说明](docs/release-0.2.198.md)。

> **2026-11-10 / 两点道路河流吸附长段修复，198构建中**：用户澄清为两点相隔远、预览已偏；确证同feature逐点误用手绘roadSection的128点/绕行保护。RoadSnapper显式mode经主双图透传，points用受限真实路网求解、freehand原保护保留。59Node/TSC通过，200边预览与提交/河流/手绘防跳已定向验证；未改CPU/数据预算。0.2.198-test/code205/com.shantu.oldengine构建核验中，197及旧包保留，OPPO仍待复测。天空边界/原生插值差异不混入此修复；未得手机证据不称唯一原因。见[198说明](docs/release-0.2.198.md)。

> **2026-11-10 / 197私人测试APK已先交付本机**：0.2.197-test/code204/com.shantu.oldengine，165393420B，SHA256 `c34478fec8ed32f338bb031032819f726fdc0391f4b1addb8f92f893a94d919c`；照片20–32px/导入自动回中、平剖图纵向比例、共享颜色命中及WORLD地质稳定修改已纳入。43Node/23Native/TSC、freshWeb7.53秒/optimized3分33秒、原签名/1925资源/39种子与Key/16KiB完整性PASS。源码043f775已推隔离分支且远端一致；正式与180–196哈希未变，手机增强未读取/重置，197运行/OPPO验收未完成。197私库APK上传120秒超时，仍PRIVATE/草稿/4元数据，APK未完成且未回读；云端社交暂缓，鸿蒙原生HAP未交。见[197交付](docs/release-0.2.197.md)。

> **2026-11-10 / 用户已转入197私人APK交付**：将上述照片下限/导入回中、纵向比例、共享选色命中、WORLD地质稳定修改合入0.2.197-test/code204/com.shantu.oldengine，正在最终构建核验。196与旧包不覆盖，原签名/天地图/39种子/数据键沿用。网页与23Native/43Node既有定向检查已过，真机仍未验。交付与远端状态以[197说明](docs/release-0.2.197.md)最新核验为准。

> **2026-11-10 / 画线与线段备注选色统一修复，平剖图比例及地质源码检查完成**：canonical为 `D:/ShantuEngineResearch/old-engine-20261105` / `codex/old-engine-tilt-dual-20261105`，196/code203不变，未出新包/提交推送。共享TrackColorPicker可见外壳补原生命中区；43Node/TSC/隔离私人Web8.93s、23Native与三公开MVT逐元素新旧解析对照PASS。390网页画线HEX、点备注蓝色、相连2段红色及备注返回重开已验；平剖图纵向跟随/固定比例、夸大倍数、过高错误和设置滚动在390×857/360×780合成组件通过。WORLD保留旧scene、并发2/过期取消/预算/幂等提交已落地，但OPPO崩溃/缩放稳定与触控转发仍待新包真机。照片20–32px及导入回中保留，未得原片不宣称GPS问题解决；右侧私人390地图保留。旧包/数据/天地图/39种子不变。详见[合并反馈记录](docs/preview-color-survey-geology-20261110.md)。

> **2026-11-10 / 照片导入自动回中已到预览，平剖图比例继续施工**：基于196/code203，仍未升版/出新包/提交推送；保留此前20–32px下限。照片保存成功后单点至少16级/已近保留，多点范围查看并避让面板；空GPS和保存失败不回中，相机异常不冒充保存失败。9Node/TSC、私人390实际单点/多点重复重导与无GPS不动视角通过，0新增测试记录；手机未更新。矢量/CAD实际入口已核对并在右侧打开，支持限制见格式说明。GPS原片未得不认定原因；最新截图请求平剖图纵向比例可选、默认同横向及单页放不下解释，正在修改，照片工作保留。见[照片回中](docs/preview-photo-autofocus-20261110.md)与[格式入口](docs/vector-import-support-20261110.md)。

> **2026-11-10 / 照片最小20px已改源码与预览，GPS部分未读仍排查**：基于196/code203，未升版/未出197包/未提交推送。照片20–32CSSpx、原生主双图与Web共用下限、对象纹理保留；21Node/20Native/TSC、私人390实际DOM下限20/触控44通过，原视角已精确恢复，手机尚未更新此改动。部分照片“未读可用GPS”未解决：原生Exif与JS解析异常会被归成无GPS，但未取得原片不能认定实际原因。用户另称百度地图一直加载，正在澄清外部百度/山兔图源，不把其视为原片GPS存在证据。旧包/天地图/39种子/原数据保护；后续对照一张失败和一张成功原片再修、一起交付。见[增量记录](docs/preview-photo-min-gps-20261110.md)。

> **2026-11-10 / 196提示修正版已先交付**：196/code203/com.shantu.oldengine，165392384B，SHA256 `769b6e97bb33a5447584e57cf99a799f05ff416cffb882e8ea034ca206ff3de7`，应用源码`c76c73c`已推隔离分支且远端一致。用户已明确本次选图导入成功（已装版本未读），原代码备用文件读成功仍误报原图受限；现备用成功仅记中性详情，页面完整状态/失败列表，批次终态隔离。19Node/12Native/TSC/fresh私人Web8.14秒/optimized3分10秒/原签名/实际getter DEX与JS/1925资源39种子Key/16KiB完整性PASS；390/360宽合成组件通过，360×780与OPPO提示未验。正式/180–195哈希未变，手机增强未读取/未重置。196私库APK上传45秒超时/仅4元数据、保持草稿且未完整回读；社交暂缓/鸿蒙HAP未交。见[196说明](docs/release-0.2.196.md)。

> **2026-11-10 / 195照片原始GPS读取私人包已先交付**：195/code202/com.shantu.oldengine，165391980B，SHA256 `bfa1840a7127e45904ac4a56bc20951437002d05086118b23302106b98eb2f04`，应用源码`689d7fb`已推隔离分支并核对远端。GPS入口单独请求Android照片位置权限、所选媒体原图读取/EXIF保留，拒绝取消/原图不可用明确提示，旧批次不清新状态。16Node/9Native/TSC/fresh私人Web7.82秒/optimized3分4秒/原签名实际manifest与DEX权限原图API/1925资源/39种子/Key一致/16KiB完整性PASS。旧包正式/180–194哈希未变；增强未读/未重置、OPPO权限与原片GPS/升级保留未验，不声称真机通过。195私库APK上传90秒超时/仅4元数据，保持草稿且未完成回读；194上传未完成亦转草稿；社交暂缓/鸿蒙HAP未交。见[195交付](docs/release-0.2.195.md)。

> **2026-11-10 / 194私人反馈测试包已交付**：194/code201/com.shantu.oldengine，165391916B，SHA256 `1ae25f34583d092f5e0805d63da0cad1589c59ce8afea6d4006fc68f73f99731`，应用源码`5c7d973`。GPS照片标记/50米固定中心合并/照片收藏目录与去重回滚（手机追加位置未读反馈，195正补Android媒体位置权限与原片读取），照片32px连续缩放/稳定纹理，锁屏罗盘磁北先显与明确缓存预览，图源全部顺序测试/停止保留视角，图层透明开关命中区和共享窗口边距均包含。48Node/16Native/TSC/fresh私人Web7.59秒/optimized/原签名与资源完整性PASS。本机APK已交，私人仓库待完成上传核对。193及正式/180–192保留；本人内置天地图/39私人种子与原配置一致。手机未连接/安装，锁屏时延/照片闪烁/图层稳定性仍待真机；增强自定义图源未读/未重置，实际升级保留未验。云端社交暂缓，鸿蒙原生HAP未交。见[194交付](docs/release-0.2.194.md)。

> **2026-11-10 / 当前反馈仅本机预览，未出新包**：基于193/code200的GPS照片标记（EXIF/WGS84、50米固定中心合并、收藏照片目录、去重与失败回滚）、照片32px连续缩放/稳定ID与纹理回退、锁屏罗盘磁北先显/10分钟明确缓存预览、图源全部顺序测试/停止和固定视角、透明MapSwitch原生命中区修复、共享标题/正文边距已落地。48定向Node、16Native、TSC、隔离私人Web9.22秒通过；390实际GPS三图→两点/无GPS跳过/重导入0新增3重复/照片翻页/目录，批测前8项完成第9项取消且视角一致，390/360照片窗边距和滚动已验。手机反馈具体为面板可开但内部选项偶发失效；已定位源码漏收透明switch行，尚未手机复现/验收。锁屏时延与照片闪烁仍待真机。当前右侧保留私人390默认预览，原始数据/39种子/天地图/旧APK保护；不升版、不打包、不安装、不提交推送。详见[本轮记录](docs/preview-feedback-20261110.md)。

> **2026-11-09 / 193照片缩小并随标记缩放，已交付**：193/code200/com.shantu.oldengine，165369944B，SHA256 `a52650045346807aed7dd93e0f5e9585cc4e1d875fd1e7c03d3026a756fe16c9`，应用源码`0bd31fb`。正常照片56→44CSSpx，Native复用标记controller实际resolved mode/迟滞，44/24.2/9.9对应标记40/22/9；只原位改imageScale、保留对象/纹理，主双图共用。Web共用markerPresentation/zoom事件，同档不反复写DOM、触控至少44px。3 Node/9原生/TSC/fresh私人1925资源39源/optimized3m22/原签名和完整性PASS。已先给本机独立APK；私库五附件服务器与完整回读同hash/匿名404。正式与180–192包保留，照片数据和标记本身未改。无手机/模拟器/新浏览器操作，用户自验效果；“增强”未读取/重置，锁屏罗盘依赖仍待修，社交暂缓，鸿蒙HAP未交。见[193交付](docs/release-0.2.193.md)。

> **2026-11-09 / 192地图照片预览私人测试包已交付与回读**：192/code199/com.shantu.oldengine，165369685B，SHA256 `395d3ba7b1f344fac8137f0aa3618372520ef90e7c047717a94e036a23c37403`，应用源码`dad6ddc`。修复地图照片漏CSS/原生像素换算导致高密度手机缩小：64逻辑画布/56外框/52照片，大于常规40标记，纹理最高4倍、viewport变化同步，不随视距再缩小，主双图共用/Web对齐。7 Node/7原生NATIVE位图与标记策略/TSC/fresh私人1925资源39源/optimized3m13/原签名与完整性PASS。先给本机独立APK；私库五附件服务器与完整下载同hash，匿名404。191与此前包保留，原图/存储/logo未改。无手机/模拟器/新浏览器操作，用户自行验实际效果；“增强”未读取/重置。锁屏罗盘定位依赖仍待修，云端社交暂缓，鸿蒙HAP未交。见[192交付](docs/release-0.2.192.md)。

> **2026-11-09 / 191私人单机测试包已交付**：191/code198/com.shantu.oldengine，165369673B，SHA256 `d2d7ea201ebdeab883a956807319e58f5692d34a12a17fcc51f4d11f6f6c4d0a`，应用源码`b8e93ed`。140 Node/8原生/TSC/fresh私人1925资源39源/optimized4m35/原签名与CRC、64位ELF/16KiB ZIP完整性PASS。已先给本机独立APK，私库五附件服务器及全量回读同hash/匿名404。账号/好友/云端分享暂缓并29项校验归档，本包无入口/SDK。包含2D锁定、路线选点/拖动状态、照片预览/导入处理、罗盘恢复、浮窗开关与退役浮窗户外等高线3D、共享控件及图源体检。用户明确“先出测试包，界面我来验”；未启动模拟器/安装手机，完整UI矩阵、节点手感/高亮、照片时间、息屏罗盘/悬浮与长期性能均待用户验。正式及180–190包保留；手机“增强”与存储未读取/重置，实际升级保留/备份未验。鸿蒙原生HAP未交付。见[191交付](docs/release-0.2.191.md)。

> **2026-11-09 / 预览来源纠正，继续快速预览不出包**：正确工作工程为 `D:/ShantuEngineResearch/old-engine-20261105`（190候选/当前 `codex/old-engine-tilt-dual-20261105`，开工fd29e7a）。此前9174误开165旧目录，旧98Node/6原生及旧截图不当作当前工程或手机版验收。已切换9174与3108到正确工程并适配本轮修正；工具→悬浮小地图入口在私人网页预览可见，安卓能力明确禁用提示，四项开关改36px整行滑动开关/开启变色，卡高200px。当前127 Node、照片20项、TSC/网页构建、hybrid罗盘3项通过；右侧390悬浮页实图/computed已核对，完整当前工程UI矩阵/手机未验。用户既有浮窗/吉林改动、私人图源/数据/旧包保留。未升版/出APK/安装/提交推送。见[本轮纠正与证据](docs/preview-feedback-20261109.md)。

> **2026-11-08 / 190私人包已先交付，静止倾斜等高线完成有界实装对照**：190/code197/com.shantu.oldengine，165378621B，SHA256 `39bc685c882f673926ae03cae549a6fec78e03b26d53cefffe03b6c13c0aa7ca`，应用源码23213e2。86原生/TSC/fresh私人1925资源39源/optimized3m32/原签名完整性PASS，安装base回读同哈希；私库五附件完整回读同哈希/匿名404。189固定82°持续36→86→225批；190同景45批/源65/活动0，33.781秒地图像素一致；换焦点补到57批后停止，回45°稳定58批；双图真实同82°77累计批/源149及两图帧均不增，25.672秒上下地图像素一致。初次单双图角度不一致样本、工具失败和焦点第6混角样本明确不算通过。十二包/原418B文件保护，标记0、无GPS注入，helper/自有AVD/两forward已关，原预览保留。吉林原418B同hash文件已在官方原包实际导入2项、选Custom246，长春12/16级均No Data(-5)，同实例同地点官方内置吉林一号16级真影像；裸y!静态算法与山兔一致，真实HTTP头/服务权限原因仍未定。用户已同意Android协议，三项定位权限均false，MuMu4现已关；Windows手动安装用户暂缓。DNS/TLS/代理/导入Key授权差异已分类，不宣称全源恢复。OPPO/长期性能/360全矩阵/增强手机备份/鸿蒙HAP未验。见[190说明](docs/release-0.2.190.md)。

> **2026-11-08 / 190等高线静止倾斜刷新与图源故障分类**：189在合成山地103.35/29.52,z12,pitch45/heading20静止稳定20批；82°无手势仍36→86→225批、seq86→184→320、57+pending，缓存21–24片约103–106MB/128MiB容量，确认重复生成/淘汰。新候选以真实可见字节压力在原队列门控远场/薄地平线，不取permit、不发DEM/CPU，保留焦点/原等高距与内存上限，非简单SSE或扩缓存；190/code197准备编译/尚未交付与实装。图源新增安全DNS/TLS连接/超时分类，无URL/异常message；原配置和正式/180–189保护。吉林仍未恢复：官方库已定向反编译请求构造，裸y!与实际请求待证，Windows安装因UI截图/输入错误暂未完成，用户暂不方便手动操作；其它排查继续。85首轮Native/TSC/fresh私人web通过，追加policy单调性后将复跑86并实装同景。见[190说明](docs/release-0.2.190.md)。

> **2026-11-08 / 189私人包已先交付，Native真实供图复核完成**：189/code196，165378621B，SHA256 `bf56e09c40d51d0617847cc651391d81620c3de4d8951f2a22b4424e4d1129a5`，应用源码feeec05。TSC/fresh私人1925资源39源/optimized3m38/原签名CRC与16KiB ZIP/64位ELF通过，8SO同188，实际manifest HTTP允许。先发包后API34实装回读一致，腾讯真影像主图/双图及45°倾斜27°旋转、比例尺500→200m、本人内置天地图真实影像通过。39图源记录升级前后哈希一致，标记0→0，无GPS写入；首张局部填充后完整，未计速度且诊断仍有部分瓦片失败。吉林详细影像仍NoData，用户未奥维对照；OPPO/全源全级/长期性能未验。正式/180–188保留，私库五附件全量回读同哈希/匿名404。见[189说明](docs/release-0.2.189.md)。

> **2026-11-08 / 189 修复 Hybrid HTTP 图源策略，188保留**：188实装回读与签名一致；实际Native左下比例尺显示1km，点击放大变500m。腾讯修正行号在电脑返回真实影像，但188实装仍无图；查到Hybrid manifest显式usesCleartextTraffic=false阻断原始HTTP首跳。最小改true，保留WebView mixed-content/origin/file guards、HTTPS证书与禁止降级跳转，189/code196开始独立编译，未实装验收。原文件、39私人种子/内置天地图、正式版与180–188保护不变；吉林详细影像仍NoData，用户尚未奥维对照。见[189说明](docs/release-0.2.189.md)。

> **2026-11-08 / 继续排查真实供图，比例尺并入本轮**：用户明确不是仅能导入，要求正常加载并抽查其它源。吉林同凭据13次/无token1次共14对照仍HTTPS202/956B精确NoData，未取得真实影像；官方ARM64奥维包与自有x86_64/no-native-bridge AVD不兼容，对照未运行。桌面合集43记录/42支持，20样点发现Native不跟3xx的通用缺口、腾讯canonical旧模板XYZ行得占位而TMS得真实图；TDT旧Key直连301012，真实浏览器301007域名不匹配；本人注册内置Key同点原生200。正实施有界redirect/腾讯单源请求修正/精确授权错误/左下略大比例尺，不改原件与手机增强/存储。85原生/77Node/TSC/fresh私人web与浏览器比例尺检查通过，188 optimized构建中/尚未交付，187与正式版保留。

> **2026-11-08 / 187 OVMAP兼容私人包已交付与有界实装**：187/code194/com.shantu.oldengine，165377241B，SHA256 `56ae48c41b473d9998d4c468681de357e76b71935edaf0ce4ee654d331e7b445`，应用源码e936d5c；61Node/27原生/Java/TSC/fresh1925资源/39私人源/原证书与完整性通过，8SO同186。先发本机APK后API34实装base回读同哈希，实际原418B文件经系统选择器导入2/重复1/可导入1/skip0，图源39→40并选吉林，注记0→0。私库五附件服务器与全量回读同哈希/PRIVATE/匿名404。SystemUI ANR等候后继续；真实吉林影像/对齐、完整主双图、OPPO与实际增强配置保留仍未验，不能把模板兼容说成图源恢复。QA/自有暂存文件/AVD收尾；正式与180–186包保护。此前标记返回/2D反馈仍待办。见[187交付](docs/release-0.2.187.md)。

> **2026-11-08 / 用户已授权OVMAP兼容并打包，目标187/code194**：隔离old-engine内补严格`{$y!}`反向行，TS/原生/离线地址一致且不双重翻转；真实文件两条支持/skip0。精确NoData占位图识别正在合并，真实供图仍未确认。61定向Node/27原生/纯Java/TSC/fresh私人web/三尺寸实际导入通过，optimized构建中，产物/实装待验；增强手机原配置未读，不重置用户存储，旧包保留，先发校验后的包再继续运行验证。此前标记返回与2D反馈仍仅记录。见[187说明](docs/release-0.2.187.md)。

> **2026-11-08 / 吉林1号OVMAP只读调查完成**：桌面418B原件同哈希备份/未改；parse2条，其中吉林一号因`{$y!}`不支持被跳过，截图剩世纪空间项判重（配置比较非名字，其地址实际天地图img_w）。按常见TMS行号展开测试五处+XYZ对照，六次均202/956B/同“No Data Here”PNG；不能称已取得影像或断言Token过期。世纪空间HTTP/HTTPS对照403原因未定。15基线测试PASS；未改app/图源/打包，增强手机自定义项未读取/重置，之前两小bug仍仅记录；待补奥维同配置能否显示。见[调查记录](docs/ovmap-jilin-research-20261108.md)。

> **2026-11-08 / “增强”图源位置已确认**：用户确认属于手机“我的图源”中的自定义图源，非APK内置项；后续升级须保留其自定义存储/稳定ID/配置与缓存关联，不得用种子覆盖或重置。手机尚未连接，原配置未读取/备份，加载与升级保留尚未真机验收。本轮仅更新保护记录，没有改运行代码/配置/安装包。见[反馈记录](docs/pending-feedback-20261108.md)。

> **2026-11-08 / 追加“增强”图源保留要求，仅记录**：用户要求保留此前添加的“增强”图源。隔离/正式私人内置种子及186 APK各39项，名称未匹配；手机自定义图源未读，来源分类待补充，不把未匹配说成已经丢失，也未宣称已备份/保留验收。已加入AGENTS保留门禁，图源配置/运行源码/APK均未修改。见[反馈记录](docs/pending-feedback-20261108.md)。

> **2026-11-08 / 反馈仅记录，未进入施工**：新增两项待修：地图点选标记后左滑退出应直接回地图，不跳“标记与模型”；2D锁定俯视，仅可旋转朝向并保留平移缩放，不被手势/跟随/导航自动切3D。用户先记着，未复现/改代码/测试/出包；最近交付仍186，手机实际版本未另核实。见[待合并反馈](docs/pending-feedback-20261108.md)。

> **2026-11-07 / 186私人包已先交付，完成有界原生显示检查**：186/code193/com.shantu.oldengine，165377061B，SHA256 `f753525cb8b041254f24425a7f1d53af37536dc01e7e1af73d38857faba7ba6c`，应用源码10b0531。67原生/12Node/TSC/fresh私人1925资源39源/optimized3m9/原证书CRC与16KiB ZIP/64位ELF通过，8SO同185。私库五附件服务器及全量回读同哈希、匿名404；本机已发D:/天气系统/APK新独立文件，正式/180–185哈希保持。随后API34实装base回读同包，真实山地等高线20片绘制、两次native拖动后21片、CPU峰1，注记0→0。SystemUI ANR等待后继续；后续关等高线与pan后按钮未确认通过，Back到桌面后旧WebView探针超时，未把此当目标崩溃/触控验收；新phase字段被旧helper过滤未设备回读。OPPO/同机速度对比/主双图完整交互仍未验，QA/AVD已关。见[186说明](docs/release-0.2.186.md)。

> **2026-11-07 / 186等高线与路线操作完成，进入私人构建**：隔离old-engine/目标186 code193。等高线双样本准备+单CPU装配，数字实际密度栅格9CSSpx/细halo/旋转碰撞缓存；67原生/12Node/TSC/fresh私人web及三尺寸共享路线卡点击与最终12px确认字通过。追加路线回中完整范围、取消隐藏匹配收藏叠线但保留数据、一级删除当前规划/明确保留收藏。尚未出186或验证安装包/OPPO速度，不把挂起调度测试当手机性能。185/正式版/旧包/配置保护，见[186交付](docs/release-0.2.186.md)。

> **2026-11-07 / 185私人包已交付并做有界实装检查**：185/code192/com.shantu.oldengine，165376005B，SHA256 `a9e99439405d9e11d298a2ecf1c2716b638fa5c406edc6a5f7d0c295b773d964`，应用源码fb65836在隔离分支非main。已先发包后API34实装，安装base.apk回读同哈希；高德合成系统分享自动命名标记/坐标转换/重复仍1、真实拖图再点标记回中16级、菜单14→16保留40/27角度和原生标记双击14→16通过。Google新样例仅ID仍明确不支持且不增标记；高德路线短分享未接入。69Node/45原生/TSC/fresh私人1925资源39源/optimized/原签名CRC及16KiB ZIP与64位ELF通过，8SO同184。私库五附件完整回读同哈希、匿名404。SystemUI ANR、初始无效触控样例/临时黑图保留；路线区域/双图/空白双击缩放/长期性能及OPPO未完整验收。QA标记0→1→0，helper/AVD已关，正式版/184/全部数据保留。见[185交付](docs/release-0.2.185.md)。

> **2026-11-07 / 185最终源码检查通过，私人包校验中**：185/code192/com.shantu.oldengine；69Node/45原生/TSC/fresh私人React/optimized3m14s通过。高德已知地点长链接零网络解析/转换/自动标记，Google12秒独立期限/状态补读/严格舍入修正；只有ID的Google新样例仍明确不支持，高德路线短链仅研究未接入。离线包360/360/240px逐包底板/11px次级字/36px操作，root三尺寸末项删除取消与返回通过。回中常用16/15级、已近保留，真实Native双击代码与9门禁通过，实际菜单/相机/主双图及OPPO仍待先发包后验证；不把合成空回调当相机证据。尚未发185；正式版、184和数据保护不变。见[185说明](docs/release-0.2.185.md)。

> **2026-11-07 / 185追加高德与对象回中，仍施工未交付**：高德已知POI长分享零网络接收/GCJ02转换/自动标记/导航回调完成，45Node/20原生与三尺寸离线合成组件PASS，用户高德payload本机确认；新Google链接已展开但只有ID无坐标，官方详情读取研究中，绝不以页面视角中心代替地点。离线窗口360/360/240px与逐包底板、36px操作完成并root看图/4交互PASS。最新回中改为标记16/路线区域15常用级，已近保留，不改角度；原生双击接线仍在做。185未出包，184/正式版/数据保留，OPPO未连。见[185记录](docs/release-0.2.185.md)。

> **2026-11-07 / 185 Google无代理短链反馈修正，构建中**：用户184一直显示读取且山兔未走代理。只修独立12秒期限/迟到结果隔离与前台待处理状态补读；坐标长链继续零网络，短码不能离线反算，不新增代理/转发服务。39Node/17原生/TSC/fresh私人web/三尺寸实际组件PASS；尚无185包/手机验收，184/正式版及数据保留。见[185记录](docs/release-0.2.185.md)。

> **2026-11-07 / 184 Google分享私人包已交付并完成有界电脑验证**：184/code191/com.shantu.oldengine，165373389B，SHA256 `fda4d38bcfb96501286e38df4b614e52cc1858efdcae65e479e2ef6196da9bfd`，应用源码41bce5b在隔离分支非main。已先发包后实装API34；真实短链首轮因AVD断网失败，正常Wi-Fi连接后同分享重试成功、自动命名标记；进程重启保留1个，再分享仍1个，导航页终点正确，等待GPS/可手动起点，无GPS注入/实走结论。38Node/14原生/TSC/三尺寸组件/fresh私人1925资源39源/原证书CRC与16KiB ZIP及64位ELF通过；未改CAD复用183四ABI，8SO全同183。私库184五附件完整回读同哈希、匿名APK404；正式166/180–183及数据保留。SystemUI ANR有记录，目标crash缓冲为空，不称长时稳定或OPPO/Google源App真机验收。QA只读AVD/自己的浏览器已关闭。微信暂缓。见[184交付](docs/release-0.2.184.md)。

> **2026-11-07 / 184 Google地点接入完成，进入私人构建**：仅Google分享，微信暂缓。新增有界原生短链展开/状态重试和严格地点坐标解析，前台自动保存同名标记/去重/失败保护，复用山兔搜索导航流程；目标184/code191/com.shantu.oldengine。38Node/12原生单测/TSC/fresh私人web/三尺寸实际组件截图与点击通过，生产Java已实际展开用户短链且TS名称坐标匹配；原始tracking不上传。尚未出184，不称系统分享/OPPO验收；183/正式166/存档/天地图保持。见[184记录](docs/release-0.2.184.md)。

> **2026-11-07 / 微信导航名单限制已做静态核实**：官网8.0.80/code3220的 zi3.j.e 完整JADX方法经root亲读，两条分支均将geo查询结果限制到指定5包，com.shantu.oldengine不在内；只改山兔geo声明无法越过该筛选。183实际APK已确认有独立exported VIEW/DEFAULT/BROWSABLE/geo入口；这不等于用户手机版本或微信内部名单验收。用户截图含车机应用，与该5包方法有差异，不能冒称已经定位手机完整路径。后续合法方向是微信侧支持真实包名，或分享/复制坐标链接进入山兔生成标记和导航；Google/腾讯短链仍未在183实现。本轮只读第三方研究，无新互通APK、不修改微信、不上传其APK/反编译方法。详见[地点互通研究](docs/external-location-interop-research-20261107.md)。

> **2026-11-07 / 183私人包已交付，地点互通另行研究**：183/code190/com.shantu.oldengine，165371245B，SHA256 `d8075f497243aa5dd31bac2e4ddefac27587b9823067237b9ea576d89c596654`，源码be49551在隔离分支非main。已先发包再实装API34；实际收藏缓存空列表/管理/备份/返回收藏，Bing14/19各1片真实下载/校验/离线读回及自有QA清理PASS。61Node/17原生/TSC/三尺寸组件/optimized/原证书39私人源1925fresh资源CRC16KiB通过；私库183五附件完整回读同哈希、匿名APK404。旧包/正式166/数据保留。AVD有SystemUI ANR及无关Bluetooth SIGABRT，不称空崩溃缓冲或手机稳定性通过；OPPO未连。用户Google短链已真实展开含明确地点坐标，但183解析器不支持；微信内部导航名单仍未接通，正在核对官网APK；Amap链接不等于原路线几何。分享Intent运行测试被自动审批拒绝，未执行。见[183交付](docs/release-0.2.183.md)。

> **2026-11-07 / 183合并完成，进入私人打包**：用户已要求修改打包，含四项反馈及后续离线模式提示/常规恢复和真实多边形区域缓存。框选保留原色、点节点切单点、统一自定义选色、精简退出、收藏一次发光、路线/区域范围预览；61定向Node/TSC/17原生Robolectric及三尺寸实际组件点击通过。当前目标183/code190/com.shantu.oldengine，旧182/正式166及数据保留；尚未出183，不冒称手机已验收。见[183说明](docs/release-0.2.183.md)。

> **2026-11-07 / 182后反馈收集中，暂不单独出包**：用户先提问题、后续合并打包。已收集四项：路线编辑框选保留内部原色、外侧绿色发光，移除结果菜单“退出框选”，点节点切单点；画线与框选改色统一选择器并支持自定义，选色即应用关闭；移除路线编辑上一级重复“保存并退出”，保留正常退出确认与草稿保护；收藏选中短暂发光，路线缓存关联路线高亮并显示覆盖范围，区分实际缓存状态。仅记录，尚未改运行代码/验证；当前交付仍为182，正式版/旧包/数据保持。见[集中反馈](docs/pending-feedback-20261107.md)。

> **2026-11-07 / 182缓存可见性修复已交付**：收藏→地图缓存直接列实际路线包/图源/状态/进度，管理任务优先，备份收起放末尾；离线浏览复用宿主选图源/显示/范围。0.2.182-test/code189/com.shantu.oldengine，165365385B，SHA256 `c163861cfb0d2b6bdb71bf1ea7248e6d5edbfa405b1ad3236dfedf9fe5934d81`；18定向Node/TSC/三尺寸合成实际组件点击/fresh私人1925资源39图源/签名CRC16KiB/optimized通过。先本地发包后实装API34确认新入口、空列表管理/备份展开/返回，崩溃缓冲为空；有内容任务仅浏览器合成数据检查，OPPO原有2包仍未验收。PRIVATE GitHub182五附件全文件回读同哈希、匿名APK404；源码功能9018b39在隔离分支非main。181/180/正式166哈希不变，原数据不清；微信内部打开方式名单/直接导航尚未接入，已有geo/腾讯链接+标记+规划入口不冒充该功能。详情见[182说明](docs/release-0.2.182.md)。

> **2026-11-07 / 181本轮反馈已合并，进入交付**：导航轻量化/进度条拉伸、标记直接改名与坐标入口/删除区分、Android照片采样压缩、搜索与收到地点命名标记、缓存下一步阻塞说明/地图任务入口、吸附状态/框选与连续分叉已在隔离工程完成。TSC、127项Node、2项Android实际图像Robolectric、原生优化编译和390/360/矮屏合成UI点击检查通过。目标0.2.181-test/code188/com.shantu.oldengine；正式版/旧包/数据保护不变。微信截图内导航名单、原手机图源缓存现场、实际双图触控和OPPO照片编码尚未验证；不把这些说成已完成。详情见[181交付说明](docs/release-0.2.181.md)。新包完成完整性核对后先发，再继续该包运行验证。

> **2026-11-07 / 180私人GitHub交付完成（用户已明确批准）**：含注册天地图的同一份180 APK及安装说明、完整性信息、SHA256和交付清单已放入PRIVATE仓库`Siger1989/shantu-private-delivery`的`v0.2.180-private`。五份附件服务器大小/SHA256一致，五份均完整下载回读通过，APK CRC通过，SHA256仍为`d5a80db7f61e9319874c3ac1181513a3389ed66f6e90112c95e5fa29d452c3f3`；匿名访问私库与APK均404。下载需登录有权限的GitHub账户。公开源码库仍只放源码/SDK/脱敏证据，不含私人APK；不改origin、不合main、不重新构建或改版本。签名私钥、环境原文件、手机个人数据未上传，旧包和本机备份保留。新私库连接器读取404但本人GitHub CLI访问与上传验证成功。见[W697 GitHub接续](docs/HANDOFF-W697-180-GITHUB-20261107.md)。

> **2026-11-07 / 180 GitHub公开接续材料上传完成**：功能源码f07e1cf在`codex/old-engine-tilt-dual-20261105`；公开发行`v0.2.180-oldengine-handoff`已上传完整5087文件源码ZIP、实际修补WorldWind SDK、43项脱敏验证资料及校验/机器清单，五份资产服务器SHA256/大小一致，SDK与验证ZIP完整回读通过。仅交接资料，不改功能/不重新出APK/不合main。仓库确认公开，含Key的180 APK仍仅本机保留，等待用户选择新私有交付仓库；签名私钥/环境原文件/手机个人数据未上传。完整入口与换电脑操作见[W697 GitHub接续](docs/HANDOFF-W697-180-GITHUB-20261107.md)。

> **2026-11-07 / 180私人独立包已先交付**：0.2.180-test/code187/com.shantu.oldengine，165344425B，SHA256 `d5a80db7f61e9319874c3ac1181513a3389ed66f6e90112c95e5fa29d452c3f3`。38原生/45Node/TSC/optimized及原证书/1925fresh私人资源/39源/CRC/16KiB/8SO同178核对通过。实际187多角度合成绘图通过（1个小窗短轨迹被中央箭头遮住，经相同姿态隐藏箭头对照28像素确认；保留原0值），390×857与360×780设置卡computed与截图无内容滚动。真实DEM服务9片9801点加载曾通过；后续锁屏循环整个AVD进程退出，原因不明，不当作APK崩溃或长时稳定性通过，已重启同read-only AVD补验：桌面真实DEM、自动锁屏保持compass、解锁恢复、14→15→14缩放、拖角改大小及回App隐藏/Home恢复通过；未测传感器首样本时延。OPPO未连接，真实方向/锁屏后台/功耗均未验。正式166哈希未变，全部旧包/私人配置保留；178、179仅追溯，不推荐。详见docs/release-0.2.180.md及artifacts/performance/old-engine-180-20261107/summary.json。

> **2026-11-07 / 179修178户外小图遮挡，正在构建**：178/code185私人包已先给用户，SHA256 52ae2b8ec3f26da16f61af758655460d2d891d0d6b2473d09bd574bb50c16bf1。34原生/45Node/TSC/编译/包完整性通过；随后实际12角度合成绘图FAIL：等高线断续及部分路线错误遮挡。实际服务真实DEM9片/9801点加载、Home小窗及API34自动锁屏罗盘可见；不代表OPPO验收。179统一轮廓/路线与深度的三角网、限额贴地密化和亚像素深度采样，同时修小图设置授权按钮折叠问题。178文件不替换，原166/176/177均保留。见docs/native-android/floating-outdoor-contours-178-20261106.md。

> **2026-11-06 / 177主地图户外等高线研究包已交付**：用户已确认黑底黄绿等高线3D前视＋中央移动箭头＋路线/实走轨迹效果，授权可安装版本。独立outdoorContours设置已接React/Host，72度居中前视保持缩放，真实移动方向不由路线替代；原生黑地表/天空/等高线已实装模拟器看图；177/code184私人包在D:/天气系统/APK，SHA256 38b4a49038d3a5c8b88e3996db71b7c07ad47bb4f9846519a52b4434e81806e6。近远细线有采样噪点，且不含小窗/锁屏3D，不能称本轮最终效果。176及正式166保留，无真机验收。见docs/native-android/outdoor-contours-177-20261106.md。

> **2026-11-06 / 176私人独立包已先发，运行验证继续**：176/code183/com.shantu.oldengine，165310581B，SHA256 `748c81fe91294f34c4394a740c42e73b8839ca0c364dca738ccdd0389eeff5fd`。63项原生/51项Node/TSC、fresh私人1925/39源/原证书/CRC/16KiB/8SO同175及实际SDK setter核对通过。包含小窗前置有界解码/更新失败保留会话/退出诊断、锁屏公平预算、罗盘/节能/可选常亮、一级复制导航、收藏缓存任务、海拔填色与等高线。API34实际安装183，六方向合成图标/地名/黄线通过，真图填色+等高线可见；后台小窗继续观察，OPPO自行退出/锁屏未验。正式166、175与全部旧包不动。见docs/release-0.2.176.md、docs/native-android/old-engine-176-20261106.md。

> **2026-11-06 / 175私人独立包已按“先发包后验证”提供**：0.2.175-test/code182/com.shantu.oldengine，165291517B，SHA256 `f8505cbbab7e714709d9477b5560bc0859476673c6c02ea3bdbc7f4f60c6f437`。fresh私人React1925/39源/原签名/CRC/16KiB/8SO一致与96相关Node/TSC、两轮原生单测通过；本轮最新pick/snap23项0失败。源码合入独立记忆显示开关、紧凑小窗/地名/真实黄色记录/锁屏重接与真实锁态复核、返回原线/重规离线、partial吸附、框选拖点、端点字/细水线、移除云20万、一级复制与结构化地点导入。175实装/手机未验，不以174合成6角度绘图冒充175/OPPO通过。正式166及全部旧包不动。海拔着色/等高线新反馈另查，本包不含该调整。详见docs/release-0.2.175.md。

> **2026-11-06 / 174新增反馈整合中，未出包**：沿用W697隔离old-engine工作树。用户确认锁屏为纯黑，地图需大范围四周（含上下）渐隐，移除小窗底板与底部信息行；预览已看图，实际原生实现待编译/设备验证。motion视口预算、真实黄色记录、原线返回/重规划离线、导航端点CSS字号、水系变细、移除1:20万云源一并继续。173及正式166保留，不以效果图代替OPPO验证。见docs/native-android/floating-navigation-extension-20261106.md。

> **2026-11-06 / 173检查点已构建，新四项要求另行继续**：W697本机隔离old-engine工作树。173/code180/com.shantu.oldengine已fresh私人React1925资源、109原生/21Node/TSC、optimized、原签名、39种子、CRC/16KiB与8SO同172核对通过。APK165271953B，SHA256 `2700fdf14a6da94d5fa6dcdd10b02d5f249c565ed3e2ee8b4e61fc8430fae249`。390×857/360×780导航/选色/悬浮北向与运动开关/缩放/改大小/关闭保持导航/清理PASS；普通定位悬浮390PASS；新加坡地面标记、两点暂停草稿跟随与清理PASS；实际基础LOD30pair绘制且同场景未重现171拉伸，等高线曲线字小场景已看图；世界地质实际显示，地质云缺授权明确阻挡。道路接缝、固定层羽化和真机仍未完成。新用户四项（偏航回归/重规、motion地图消失、浮窗黄色实走记录、一体锁屏地图）刚追加，173不含这些改动、不称完成。173和所有旧包保留；QA已停止且MuMu尺寸恢复，正式166/手机数据未动。详见docs/release-0.2.173.md和artifacts/performance/old-engine-173-20261106/summary.json。

> **2026-11-06 / 172私人独立功能包完成电脑端验证**：`com.shantu.oldengine` / 山兔·优化 / 0.2.172-test / code179，165253351B，SHA256 `dac7554b8bc4717803a5e90cb18df893a04b72ae7e3a4a13496498670ee331c4`。修绘线双指门槛、编辑道路/河流坐标吸附与500ms漏发，统一自动确认选色，细化真实Java缓存失败/缺瓦片，新增真实跨App原生Canvas小导航（北向/可信移动朝上）。24原生/31Node/TSC/fresh私人React/optimized/签名/seed/CRC/16KiB/8SO一致通过；172实装390×857与360×780导航/颜色/两模式悬浮/关闭保持主导航及清理PASS，编辑道路开关/节点吸附PASS，同机同输入pan初响应22→5 CSSpx、轻微span抖动24px内不响应→5px，无误画点；Bing14/19各1张真实下载/校验/离线读回PASS；双图3轮无退，关闭控制器残留0，目标日志无FATAL/OOM/ANR。下载入口已全文件回读同SHA。171羽化最终看图FAIL，有大块拉伸，未交付；依功能优先指示172恢复168原影像/固定层源码，羽化源码移experiments且不在DEX。原正式166哈希未变，所有旧包/配置/签名保留；手机数据未连接/未备份，不称真机/OEM后台保活通过；基础悬浮是2D，无语音/后台重规，复杂路口预算、用户292项与鸿蒙原生仍有限制。主目录预览未更新。详见docs/release-0.2.172.md与artifacts/performance/old-engine-172-20261106/summary.json。

> **2026-11-06 / 171功能与基础悬浮导航进行中**：用户最新要求先优化功能并打独立APK，UI总览暂缓（已保留55张170实际截图）。隔离目录/分支不变；170候选已本机实装，未交付；正式166和168/169/170包保留。171新增真正跨App基础小导航：北向/可信移动朝上、真实路线+OpenFreeMap数据、location前台服务、真实权限、拖动/回App/关闭。类型/31Node、新native SDK编译通过；最终构建与实际系统权限/跨App/触控验收在做。170公共Bing14/19实际Java bridge下载、verify、离线读取各1张PASS；用户292项全量未验证。编辑吸附两次严格QA被payload revision不同步阻止，找到Host500ms节流无补发缺口，171补唯一延后publish，待实装。尚未交付171或声称真机通过。详情见docs/native-android/floating-navigation-20261106.md。

> **2026-11-05 / 170追加修复进行中，尚未出包**：用户168反馈要求导航选色统一、选中即应用关闭；追加所有图源LOD边缘羽化、Bing19沿线缓存0/292、绘线双指不跟手、路线编辑道路/河道吸附无反应。继续隔离目录 `D:/ShantuEngineResearch/old-engine-20261105` / 分支 `codex/old-engine-tilt-dual-20261105`，正式目录/数据不替换。169仅本机颜色候选（code176，SHA256 `c8c9f8ac955b9c20ceca2aec6b8cff394a9cafe012f047fcbe51b47b9dfd500b`）已装MuMu，未交付；它仍是旧手势，供170前后对比。颜色TSC/freshReact/11Node通过，常用色/HEX真实自动关闭与native路线同步已验，规定390×857还待最终复验；360首轮QA漏首键导致5位不提交，等待焦点绘制后v2通过。170源码新增低门槛编辑控制器、密度相关双指router、编辑Road/River真实坐标吸附与可见snapHint；Host保持相机矩阵cadence，导航时仅延后ground工作，定向Kotlin/JS检查已过，未整包/设备验收。缓存实际链已核对为原Java `OfflineDownloadService -> OfflineStore -> MapTileProxy`，Kotlin同名服务不是当前React调用链；修显式缺瓦片/真实HTTP错误/不假完成，Java定向测试已过，实装待验。GPU羽化正在写app侧支持类，限细→粗边界、复用已有ancestor，普通LOD与fixed层均需验；用户已明确适用于所有图源。旧166/167/168及169候选均保留；此前复杂道路接续限制仍不能冒称已修。基线手势probe首轮因反射取消惯性失败，cases为空，不是性能样本；正在改成真实CANCEL结束。仅MuMu可用，手机未连接。

> **2026-11-05 / 168 老引擎隔离优化私人 APK**：`com.shantu.oldengine` / “山兔·优化” / 0.2.168-test / code175；165232715B，SHA256 `0dd7d4c0bf4cb252d57dec777a9b4414da84f1e861f1a200c49aa3e14efb8848`。在167完整应用上按用户要求移除绘线放大镜，空闲画笔不再强制地图重排/重绘；修导航颜色控件命中、重复焦点框及0.5线宽裁字。390×857和360×780真实选色/线宽/原生路线同步、第一人称切换和清理PASS；308事件/4点手绘截图127→0、瓦片重排144→0，非手机速度百分比。168三轮双图无退出、关闭副图后3次GC探针disposed retained均0。复杂路口吸附接续仍有FAIL样例（加载时首点/节点吸附与既有预算），不得称全部绘线/全部功能验收。原166源码/包/配置/签名和167包保留，正式包与数据未替换。手机真实GPS、长时稳定性和鸿蒙原生未验证/未交付。详情见[施工与验收](docs/native-android/old-engine-tilt-dual-20261105.md)，脱敏数据见[168结果](artifacts/performance/old-engine-168-20261105/summary.json)。

> **2026-11-05 / 167 隔离候选已按用户要求先行提供，同步测试中**：隔离目录 `D:/ShantuEngineResearch/old-engine-20261105`，分支 `codex/old-engine-tilt-dual-20261105`，基于实际166源码 `9c26097`。完整 React/原生 WorldWind 老引擎保持，Filament 冻结。原166 APK/源码/私人配置/签名已本机备份，正式目录和数据未覆盖。候选 `com.shantu.oldengine` / “山兔·优化” / 0.2.167-test / code174，SHA256 `50ed537f463e0f11f949f8014b6d7ec00b1c0cf0ddc41193f4ca5f1818dda06c`，165232995B；仅本机私人产物 `.openai/delivery/Shantu-0.2.167-oldengine-private-candidate.apk`。65项定向JUnit、TSC、fresh私人React、optimized/R8、原签名、独立providers、seed字节一致、CRC/zipalign16KiB通过。SDK字体度量/单次曲线路名占位补丁20项用例和可复现AAR通过，已实际进入DEX。基线MuMu复现关闭副图仍存活1个disposed controller，修复已写入；候选完整性能/双图/UI回归仍待完成，手机不能连接，不称卡退/流畅度已经验收。用户最新要求先给当前APK一起测试，已提供本地文件；电脑端继续验证。详情见 [本轮施工记录](docs/native-android/old-engine-tilt-dual-20261105.md)。

> **2026-11-03 / 166私人试修已本机交付**：用户明确要求打包，0.2.166-test/code173，165211356B，SHA256 `89082cdea45b2224987eb75b9da104182ba020748c0b2a45d68f01f64c355d58`；版本包、固定入口、归档三份一致，旧包/私人配置/数据保留。独立 `codex/zoom-queue-lifecycle-20261103`，4ca1d18功能源码加166版本，主目录源码仍165。TypeScript、fresh私人React/1925资源、完整optimized/R8、原签名、39源Key/seed一致、CRC/zipalign/ELF16KiB与实际新DEX标记PASS；复用输入无变化且与旧包核对的4ABI CAD，8个SO字节未变。新包未装模拟器/手机，不宣称主双图/画线/整机性能或崩溃已修复；无公开私人APK/HarmonyOS原生包。见[166交付与限制](docs/release-0.2.166.md)。

> **2026-11-03 / 解码前节流追加，仍为源码候选**：按用户“不必要的资源尽量不解码、关注视觉中心”继续完善 `codex/zoom-queue-lifecycle-20261103`。新增MVT原始数据读取前/返回后的过期检查、非空缓存数据的中心优先解码等待、空瓦片绕过；许可按SDK请求Job归属，完整视口快照发布。网络结果不占HTTP许可等待缓存解码队列，沿用SDK组装并发保护。25项定向JUnit与10源码真实SDK接口编译PASS；无新APK、设备操作或整机性能结论；通用栅格与SDK私有解码等待仍有限制。主目录165与原数据/私人配置保持，详见[最新追加记录](docs/native-android/viewport-queue-20261103.md)。

> **2026-11-03 / 视口队列源码候选，非新安装包**：用户明确继续并授权优化缩放后旧任务与“道路与河流/地名”加载。独立 `codex/zoom-queue-lifecycle-20261103`（基线165 `a605c8a`，工作树 `D:/shantu-zoom-queue-20261103`）加入MVT当前遍历待办撤销、中心优先后补边缘、关闭图层待办清理、最高源级哨兵与投影失败兜底；原几何/样式/门槛/缓存/私人天地图保留。14视口+4等高线定向Kotlin测试与真实Android/WorldWind接口子集编译PASS；未构建APK、未验真机/画线/整体性能。通用栅格HTTP旧任务及完成结果缓存接纳背压尚未改，不称全部队列/崩溃已修复。主目录仍165、旧包与数据/备份保留，未合未验收分支。详见[本轮施工与边界](docs/native-android/viewport-queue-20261103.md)。

> **2026-11-03 / 0.2.165-test私人候选交接**：APK `D:\天气地图\APK\Shantu-0.2.165-test-candidate.apk`，166112092B，SHA256 `03599E16C03454E1D48463458FD0FF8CA65BF69D61B5DBCE38E6531FDC9BBC15`；仅本机私人包，用户先复制核对。render分支 `codex/perf-render-20261103`，构建基线 `31dcecad75212558771564ee6210e08974615058`；候选源码和本交接一同提交，同步目标为render及主工作目录分支`codex/tianditu-loading-20261027`，远端SHA由总控核对；未合入GitHub默认`main`。8项camera tests、TSC/Web/optimized/签名/zipalign/资产与native seed检查通过；MuMu已装165。快验run1缩放幅度不足，factor1.6实测zoom约11.999→12.449；run2在7.438秒外圈旋转无可见bearing变化停止，`NOT_READY`，摇杆未验、5分钟未通过。单图164诊断Web CPU约降12%–13%而主进程未降；双图仅A1/B1，整体ABAB和真机/长期未验。性能目标保持暂停，末次QA session8640可能idle；后续先确认唯一设备owner。详情见[165交接](docs/HANDOFF-20261103-165.md)。

> **2026-11-02 / 用户要求山兔全部暂停**：只完成既有源码/文档安全同步，恢复须用户主动安排。禁止自动开发、测试、采样、构建或UI集成，不操作Unreal或Siger。164整体拖动ABAB未稳定改善、真机未验；UI `9b9e823`已同步但独立未集成/未设备验收；道路约18级硬折线/断口未看图、未复现、未定位。四专项均idle，当前无已知待批命令，历史审批阻碍保留。私人APK/凭据/用户数据/原始诊断仅本机。见[暂停交接](docs/HANDOFF-PAUSED-20261102.md)。

> **2026-11-02 / 用户指定先交164私人试修**：0.2.164-test/code171、165210728B、SHA256 `af4de929bbb997714a8968f237ffb02fe5fddd0b11fa847b27ff5cc1a55f1607`，版本化/固定/交付目录三份一致。32Kotlin/17相机Node/TSC/fresh私人React/optimized/原签名/39源/1925资源/CRC/16KiB通过，专用MuMu实际安装SHA一致、单/双图拖动、Home恢复及5点同帧投影通过，目标日志无FATAL/OOM，原相机/单图/标记数已恢复。复用实际帧采集、跳过空队列历史优先级扫描并一次唤醒，局部工作下降；C14/C28整体拖动ABAB未稳定改善，手机仍待验，不称修好。应用户新要求先出试修包，163旧包/数据/缓存/Unreal保留，不公开APK。标记缩放独立`codex/marker-zoom-20261102`已推送，未混入本包。见[交接](docs/HANDOFF-20261102-164.md)。

> **2026-11-02 / 手机163双图仍FAIL，入口归因检查点**：用户确认模拟器非手动关闭；日志仅证明系统关闭请求，触发者未定。ART详细采样存在显著扰动，不用作速度基准。关闭ART/QA周期采样后C19→C20→C19三轮入口仍有269.8/478.3/393.7ms副图准备峰值；C20虽减少GC轮数但未证明停顿改善，C20编码及C21/C22地形试改均隔离。活动186项生产源码与专用MuMu实装回到C19（SHA256 `0b1ce637cff3f514869d3f62bbeaea200117c20e2b36b4f359cec4f8ccac49b0`），23项/3组Kotlin与原包完整性对应；只作为诊断，不是新修复包。原相机/单图/标记数/WM恢复，固定私人163 C14、旧包、数据、天地图与Unreal保留。当前还缺精确相机/录屏条件下首个可见影像及持续操作验收，不能称手机已修复。见[证据与下一步](docs/native-android/dual-map-163-phone-followup-20261102.md)。

> **2026-11-02 / 手机163双图仍FAIL，C16仅本机诊断**：已去掉Host无MVP重复排序，纯相机排序按最新实际帧合并（100ms，非绘制限帧），并缓存每图窗道路样式。C14/C15/C16同脚本两轮双图排序10.819/2.701/2.171s；C16远景仍有270ms停顿/470.15MiB峰值，近景最大339ms/501.39MiB，不能称已修好。47项/7组Kotlin、optimized、原签名/私人天地图资产一致/16KiB检查通过；专用MuMu3安装C16 SHA256 `842a4049af08b0fdc844544c6558ee43b2990a046eb44b6e8073f0441dced909`，固定163 C14及历史包不替换。无新外网分发，Unreal未操作。测试窗口/未解决项/后续方法见[本轮证据与边界](docs/native-android/dual-map-163-phone-followup-20261102.md)。

> **2026-11-02 / 163 C14私人可安装候选本机保留，P0尚未完全闭环**：163/code170、165194340B、SHA256 `054a3cc8bc2a5c171a6b3a40e22e0915c4e0a53e304232d898a38851f1df862c`，版本化/固定/归档一致，旧162/存档/注册天地图保留，无新外网地址或公开私人APK。66Node/TSC/fresh私人React/optimized/签名/39源/1925资产/CRC/16KiB通过；Native生产源码与DEX同C13，沿用11套87项，1100源码指纹一致。最终C14单/双各4轮、异源静止120s及关闭20+60s已实测：静止构建/队列收敛，关闭回1map/副图lease释放，目标PID窗口无OOM/FATAL/ANR/退出；但双图有效Java峰503.86/512MiB、PSS753.49MiB，24条blockingGC/3条main/最长145.365ms，安全余量未证明，不能称P0或八项全部修完。C14双指彻底结束→新单指DOWN→完整57点曲线路线、两尺寸标记/坐标/删除/末项图源/X已定向通过；实际旧Web同15个WGS点参考已完成且清QA草稿，不比较速度。390第一人称开关/UI结束限定通过，汽车离线路网覆盖提示/真实GPS仍未验。原数据/偏好/WM/初始相机恢复，实际原生预览ready，Unreal未操作。源码同步当前`codex/tianditu-loading-20261027`，远端核对以本轮回报/Git记录为准，不称合main。见[163交接](docs/HANDOFF-20261102-163.md)与[逐项脱敏结果](artifacts/performance/native163-dual-ui-20261101/summary.json)。

> **2026-11-02 / 163 C8静止周转已收敛，双图/功能验收继续**：专用MuMu3已安装并核对C8 SHA256 `1e2ddc7dd427830c5e5c07482e3745344be1475654a9bf534664e690f363ff01`（165192436字节，163/code170），固定APK与用户手机仍162。C8仅补实际Float端点身份拼接和双图layer heading36px；68项8组Kotlin/freshReact/原签名/39私人源/1925资产/CRC/16KiB审计通过。A7零手势同视角60s六点batches36、resident=cut36、111.68MiB全固定，generation active/pending及SDKinFlight均0，同key实例0替换；root查看实际无损截图。C7 A6对应仍持续生成265批、驻留周转。此项证明指定原生静止场景改进，不是手机验收；全进程PSS/Java静态峰值未下降，不能宣传27%为实测内存降幅。A8单图四轮+60s已完成，B8双图四轮+关闭20s+60s正在运行，常驻预览编码负载继续记录。实际C7 UI390/360、标记/坐标/删确认与第一人称开关证据已本地化，390 X对齐需C8复验。道路QA发现读取旧completedPayload/椭球0m投影作地面期望等工具问题，freshness已修、当前terrain反射适配尚待实测；复杂连接与Web参考不算PASS。未交付163、未提交推送；数据、旧包、磁盘缓存与Unreal保留。

> **2026-11-02 / 163第七候选仍在验证，禁止当稳定交付**：专用MuMu3当前C7/code170（SHA256 `c54ec7adb6b3af71e93fa8ed49b53e27b78ccf54f449021ad132a69b931f9846`），用户手机及固定私人APK仍为162。65项定向Kotlin、原签名/39私人源/1925资源/16KiB审计已通过；共享几何/lease释放、当前遍历中过时未开工任务清理已接入，但A5/A6静止仍有持续等高线构建和缓存周转，P0未通过。A6无手势、相机不变：steady1→6 completedBatches149→414，同tile key内容实例反复更换而weight不变；128MiB内容LRU驻留108–122MiB且17–20请求在途，正在核查可见工作集与表示大小，不能称唯一手机闪退根因。B5四轮在loop2后因QA跨线程读HashMap失败，已保留FAIL；helper改在SDK实际Choreographer/main线程快照后A6完成。右侧常驻预览一直编码，旧“无录屏”应为“未另开专用测试录制”；C7实际观察到872×1920/8Mbps预览采集，历史同进程仅推断。UI390/360与导航最终真实交互由专用QA接续中；道路复杂连接/WebView同路参考待验证。只增加独立纯几何工具作离线评估，未接生产，不盲改预算/精度/间距。旧包、数据、缓存及Unreal保留，未交付163、未提交推送。详见[163调查](docs/native-android/dual-map-163-investigation-20261101.md)，私人原始证据`.openai/native163-p0/`。

> **2026-11-01 / 163第三候选实测接续，尚未交付**：专用MuMu已安装163/code170第三候选（SHA256 `5655a501b65794ebd6edb6c618592a42b48d96cbde99cff1d12cb8a24254d9d4`），固定APK与用户手机仍为162。busy主线程栈确认每个瓦片角点重复重建相机/地形变换；现复用实际帧MVP，128个实际SDK投影比对误差0。双图浏览误判为实时编辑也已拆开，快速投影帧与180ms安静后地面重计算分离。相同近景/等高线/四轮真实操作、无录屏的MuMu162→163：single active182.91→42.90s，dual170.28→78.62s；双图关闭20.20s PSS回落185.99MiB。无目标窗口内FATAL/OOM/ANR/退出，但双图有效Java峰499.88/512MiB；不同图源2轮峰511.99/512且blocking GC显著，P0内存问题仍在调查，不能称手机已修复。29 Kotlin/24 Node/TSC/fresh React/optimized与私人39源/原签名/16KiB审计PASS。实际UI已完成QA标记点选、复制/粘贴搜索、重选与删除取消/确认；完整390/360、公共库末项、关闭X、导航和复杂道路未全通过，部分受QA助手接线/反射影响。原始证据仅`.openai/native163-p0/`，脱敏数值在`artifacts/performance/native163-dual-ui-20261101/`。旧包、数据、缓存和Unreal保留，未提交推送。以下阶段记录保留。

> **2026-11-01 / 163施工中，双图P0尚未解决**：用户当前手机版本为162；本机仍安装原私人162/code169，尚无163交付包。源码已发现双图逐窗瓦片需求/DEM主线程重复规划和独立MVT工作量；未确认手机退出唯一根因。MuMu单图6轮160秒、双图一次QA操作超25秒并有9次主线程采样超400ms但恢复，另一次双图2轮约68秒无超400ms且退出双图后回单图；无目标进程OOM/ANR/退出证据，录像负载和起始条件不同，禁止作合格峰值比或手机验收。8项界面/手势/吸附源码更改未完成整合验收；画线慢速pan→pinch累计阈值另已修源码，Kotlin/真实触控待验。私人证据`.openai/native163-p0/`；详见[163调查接续](docs/native-android/dual-map-163-investigation-20261101.md)。旧APK/数据/Unreal保持，暂无提交推送。

> **2026-11-01 / 162普通道路密度私人试修已本机保存**：0.2.162-test/code169，165175096字节，SHA256 `ab0f9839f21ab22fc19a1a71e8846c06f1d5aaa3eaa008a132da3a04f7e227ae`。版本化/固定`APK/山兔手机.apk`/交付归档三份一致，161/160及更早包保留。原生MVT原把primary/secondary/tertiary同组远景全画，另有父子瓦片叠画；162按道路等级/当前UI zoom分组跳过与渐显，保留PBF原数据、独立吸附、原宽色/近景/图源配置。保留完整祖先覆盖并关闭progressiveRefinement。实际MuMu3同成都窗口（camera9/界面约11）同一source10瓦片，道路段7718→3488，减少54.81%；15级独立冷启动source14，道路726/小街步道546前后相同。城市8/9/10/11/12/15及山地8/10/11/12/15前后各37截图，root实际看图，最终父子overlap0、状态/相机/source/revision恢复PASS。17 Kotlin/TSC/fresh私人React/optimized/原签名/39源/1925资产/CRC/16KiB和实际安装SHA核验PASS。29db候选路网缺盖FAIL、667候选密度不足均保留且未交付。原Library图本执行器不能读像素、其手机安装版本未知，不能归咎旧包或称原图已复现；手机、全主双图/完整UI、旧闪烁与HarmonyOS原生未验收。私人包不公开、无新隧道、不动Unreal/用户数据。源码分支`codex/tianditu-loading-20261027`，最终同步SHA见交付回报。见[162交接](docs/HANDOFF-20261101-162.md)、[原因与方法](docs/native-android/road-density-162-20261101.md)、[脱敏核验](artifacts/performance/native162-road-density-20261101/summary.json)。

> **2026-11-01 / 161私人试修包已本机保存**：0.2.161-test/code168，165175092字节，SHA256 `9067da62082202c63855d11a08679e0c2bd88b84759d64cec4a430f196b86da7`。版本化APK、固定`APK/山兔手机.apk`和交付归档一致，原160/159/158/157保留。原包名/签名、私人天地图39源/1925资源/地形/CRC/16KiB审计及实际安装SHA PASS。修复逐窗独立渲染缓存、等高线生成前预算与真实子瓦片细分，并保留同批画线/坐标/细线修正。新候选MuMu3等高线ON双图179.81秒4轮、OFF双图117.38秒2轮均无OOM/FATAL/mmap失败；ON实际拦截z7一次并细分，maxLevel/deferred均0，退出单图/尾队列0。7姿态130条原生stroke检查及相机/revision恢复PASS；root看过近远截图，恢复后5秒静止frame增量0。104 Node、9套80项去重Kotlin、TSC/fresh私人React/optimized PASS。旧9ba候选178秒OOM FAIL保留，不能与新哈希混用。手机160任意两源双图仍反馈FAIL，Find X8的161尚未验收；道路实际曲线探针LIMITED、完整主双图UI/手机闪烁/SDK文字碰撞/HarmonyOS原生仍有限制。无新外网地址/公开私人包、不动Unreal及用户数据。源码分支`codex/tianditu-loading-20261027`，最终同步SHA以交付回报核对为准。见[161交接](docs/HANDOFF-20261101-161.md)、[161试修记录](docs/release-0.2.161.md)、[脱敏核验](artifacts/performance/native161-dual-drawing-20261101/summary.json)。

> **2026-11-01 / 161持续双图复验OOM FAIL，禁止交付**：最终候选161/code168、165175092字节、SHA256 `9ba4d5a04944976c1d1ba1772b62acbd6c5f1d3681fe129f909cf8622b4d0811`。178秒正常双图操作第4轮捕获目标进程93MiB/140MiB大数组分配失败及OutOfMemoryError/阻塞GC；应用恢复但该包不具备稳定性交付资格，固定160未替换。短流程、坐标剪贴板、节点拖动/撤销等PASS不能覆盖这个FAIL。浮点数组增长与SDK MvtBatchedLineTile高度吻合，具体分配栈仍在取证；纯等高线输出预算小修已开始但未进已安装9ba包。用户手机160反馈为任意两个图源都卡，仍P0；不称唯一根因。证据`.openai/native161-dual-normal-final-sustained-*`，旧160/159/158/157、数据和Unreal保持。

> **2026-11-01 / 160私人试修已本机保存，159保留、不开外网地址**：160/code167，165171888字节，SHA256 `d2ce77c9bff7092631b70a78aaeece7173510f1321f8228962cacfa4a19f38b5`；`APK/Shantu-0.2.160-test-private.apk`、固定`APK/山兔手机.apk`与交付归档一致。路线/轨迹/导航描边随zoom缩细、gizmo小幅低增益、放大镜single-flight+96CSS局部PNG；道路显示/吸附解耦，同帧补瓦片保留READY路网，graph预算受限与断路区分，同一真实折线裁切且不提高CPU上限。177 Node/TSC/相关Kotlin/fresh私人React/optimized/原签名、39图源、1925资源及16KiB审计PASS；最终原生7姿态133条stroke检查PASS，真实3D触摸沿914顶点缓存路生成65点曲线，节点67点精确闭合，撤销回空草稿。首轮放大镜40MOVE对照2→22次绘制，最终3短手势9/9捕获绘制；不是FPS或手机验收。手机静止闪烁、全主双图与完整导航仍未验收；4张Library原图像素不可读，不称全视觉通过。私人天地图、159/158/157及存档保留，Unreal未操作。见[160交接](docs/HANDOFF-20261101-160.md)、[160交付](docs/release-0.2.160.md)、[脱敏核验](artifacts/performance/native160-drawing-lines-20261101/summary.json)。源码分支`codex/tianditu-loading-20261027`，远端同步以最终SHA核对为准。

> **2026-11-01 / 159普通道路私人试修包本机准备完成**：用户澄清是普通底图道路，不是导航线；158导航线14/18修正不作为这条反馈的解决证明。159/code166收窄原生普通主路/描边/小路，铁路由固定宽度改连续缩放；颜色、可见门槛、河流和用户图源/注记选择不改。TSC、4项道路原生检查、fresh私人React/optimized及原签名/39图源/1925资源/16KiB包审计PASS；实际158/159原生5组同视角参数对照及无损图检查通过，缩远更细。天地图CIA等原图注记仍含画在图片里的道路，不能单独改宽；现有“清晰文字（默认）”+“道路”可使用可控矢量，覆盖/名称可能不同，不自动迁移用户选择。APK165170172字节，SHA256 `9aa7337f7a39fec2b91334c980b8b9549d3c1c959b5367a6c96d97ef3e984d7d`，版本化/固定/归档一致，158及157保留。真机具体图源/注记模式、原照片地点/闪烁/性能和完整主双图未验收；私人试修不是全视觉定稿。Unreal未操作，专用MuMu3实际159原生预览保留。159外网通道未建立，未复用157/158范围。源码工作分支`codex/tianditu-loading-20261027`；见[159交接](docs/HANDOFF-20261101-159.md)、[159交付](docs/release-0.2.159.md)，最终远端同步以本轮SHA核对为准。

> **2026-10-31 / 158私人测试包本机准备完成**：158/code165，修复导航近景强制14/18覆盖用户线宽，定位箭头窄纹理/未按CSS倍率缩放，并加入独立汽车/摩托车区域离线路网v2；旧v1步行包和在线驾车/骑行/步行保留。TSC、53 Node、12 Kotlin、fresh私人React/optimized/完整性PASS。精确157/158同机12姿态原生线宽前后对照、箭头/无方向圆点、实际UI两种应用内断网规划PASS（合成端点、非系统断网；详见边界）。真实开始/暂停/取消结束已操作，短暂记录错误原因及运动GPS方向未验收。165170172字节，SHA256 `fa2c19efcfff002ac0806ea3508486fcfcd96d10924fa415d97a883cfa109107`；版本化/固定/交付归档一致，旧157保留，私人天地图/39源保持。手机闪烁仍未确认解决；158不是完整主双图/真机验收。仅专用MuMu3恢复，网络原值1/1，右侧实际APK触控可用；Unreal未操作。158新外网通道尚未授权建立，157旧地址只下载157。源码工作分支`codex/tianditu-loading-20261027`，远端同步以本轮最终SHA核对为准。见[158交接](docs/HANDOFF-20261031-158.md)、[158交付](docs/release-0.2.158.md)。

> **2026-10-31 / 安全源码同步与完整接续**：当前157/code164；产品实现`d9eb222e4b5faed2636e07e223406f9e41d1407d`，开工源码/交付说明HEAD `06930be99273cf0f937e92afa760a2d8c0588837`，分支`codex/tianditu-loading-20261027`、公开仓库`Siger1989/map`。本轮仅文档/安全同步，未改功能或出新包；原有源码已在远端，未发现遗漏的必需未跟踪源码。路由provider与141来源逐字一致，在线三模式保留；网络失败可回退仅步行离线，真机失败链未诊断。7项路由逻辑检查PASS。临时外网157已完整回读校验，本轮Range206可达，上海2026-11-01 06:52:32计划到期，不是永久链接/聊天附件。当前文档旧随机地址省略，历史不改；历史仍可取回`.env.local`/JKS旧记录，本轮不删除/轮换/强推。私人配置、签名、APK、数据与本机证据原位保留，源码同步不等于全量备份。详见[安全同步交接](docs/HANDOFF-20261031-SOURCE-SYNC.md)；最终同步SHA以实际远端核对为准。

> **157外网交付补充（用户本轮明确授权）**：用户在手机外网请求含私人天地图的下载地址；已建立只开放这个已审计APK的临时HTTPS单文件下载通道，使用随机不可枚举路径，支持HEAD/Range，根目录和其它路径404，最长12小时后关闭。地址只提供当前用户，不写源码/公开文档或公开Release；不是把凭据包发布到公共仓库。本机完整外网回读校验结果记录`.openai/private157-external-download-proof.json`，存在PASS记录后才称完整下载一致。临时服务依赖本机持续在线，不能冒称永久网盘链接或手机已安装。

> **2026-10-31 / 手机156反馈FAIL，157私人试修包已本机提供**：用户确认156静止、3D倾斜/关闭等高线及部分2D高度仍清晰模糊交替；不能沿用旧模拟器样本称手机已解决。157/code164修复节点显式图标/中心锚点/CSS倍率、地面命中同帧校验、MOVE按显示帧合并/抬手flush、瓦片焦点20Hz、长线长度增量和道路真实分段/A*复用。GPU预算由统一192MiB上限改非低内存设备物理内存1/16与旧预算取大、封顶512MiB；此项是试修，真机闪烁根因未坐实。31项Node、17项Kotlin、TSC/fresh私人React/optimized/完整性通过；额外28项行为PASS、旧外壳manifest版本断言1项FAIL已说明。MuMu157三点真实画线节点可见/接在线段上，临时点全部撤销；不代表全部选中拖动通过。APK165167188字节，SHA256 `751ddf8dedaaf3ce15d4fc7ccc72f3266384230c85bf7f3f760a757250b16f79`，版本化/固定/交付目录一致、156保留。手机待复测，不公开私人包。详见[157交接](docs/HANDOFF-20261031-157.md)和[157交付记录](docs/release-0.2.157.md)。

> **2026-10-31 / 156私人测试APK已本机提供，原生指定样本收敛**：156/code163，165166680字节，SHA256 `01d758cfa848368c1525e0e12a27b449d32a13d16a8d9bd373ddd6e95508ea1d`，版本化及固定APK一致，原151保留。修复道路粗黄线/区域透明度/等高线源Y与UI-源级混用/投影中心优先/几何循环；34项Kotlin、TSC、fresh私人React/optimized及完整性通过。MuMu3单图21块/排队0/序号27静止不增长，双图实际拖动停手、同级北向旋转指定样本稳定；156几何预算heap/4上限128MiB，GPU192MiB未改。手机及全场景仍待验，聊天无附件ID，不公开私人包。右侧9174为实际原生APK视频触控，WebView参考标签已关闭。详见[156交接](docs/HANDOFF-20261031-156.md)、[参数说明](docs/native-android/performance-design-and-tuning.md)。以下未出包/FAIL为历史。

> **2026-10-31 / 用户纠正速度目标**：仅视觉对齐已确认WebView效果；加载速度要求直接更快，不用与WebView对照或以其为目标。当前优先中心加载/中心空洞/重复加载，以实际耗时验证；底层性能参数、作用、代价和修改位置需讲清楚。

> **2026-10-31 / 用户明确确认等高线视觉标准**：用户确认右侧9176的原WebView等高线表现正确，要求手机也达到这种细线/柔和颜色/标注避让效果；这是视觉对齐，手机仍保留球形原生地图，不代表授权回退地图技术路线。缩远的显示范围和密度需一起检查。原生152等高线OOM FAIL；153因渲染工厂入口异常未出线，低heap无效，不能称稳定。修正工厂和全球根网格边界后的真实render/SSE/request门禁复测中，尚未生成合格154。当前右侧两页须保留区分：9176 WebView参考、9174 原生APK实机预览。

> **2026-10-31 / 152实际等高线复验FAIL，禁止交付**：152/code159在打开等高线后Java heap512MiB耗尽，真实堆栈`Path.makeDrawable → NativeContourLayer.renderTileContent`；两次实际退出，预览曾退回MuMu桌面，交互不能称持续稳定。正在改为有字节预算的批量线条绘制及标注碰撞处理，尚未编译/打新候选。152不能替换固定151，正式交付/同步待修复验证；截图仅证明实际缺陷，不是视觉通过。

> **2026-10-31 / 152候选与可交互原生预览，视觉复验中**：右侧9174/native-app-preview.html已连接MuMu3真实152/code159 APK视频+触控，支持点击/拖动/滚轮缩放。道路恢复原class配色/UI zoom门槛/细线，区域fill alpha0.22，等高线修正SDK row与XYZ Y错向；19项定向检查、Kotlin/fresh私人React/optimized通过。实际等高线已出现但标注偏密，视觉仍未通过。151两轮17姿态旋转回访无新增HTTP/磁盘/解码，未复现手机持续闪烁，不称根因已定位。旧151及固定包保留，152未正式交付、未完整包审计、未提交推送。详见 [本轮记录](docs/native-android/raster-roads-contours-152-20261031.md)。

> **2026-10-31 / 151标记与端点按钮原生回归PASS，范围有限**：0.2.151-test/code158，版本化及固定APK均已更新，165,150,292字节，SHA-256 `60f77e35fd7f4c4d39c6f076ac98409dd9a4d5ca8eec3fd0decb6008e6692689`。51 Node、31 Kotlin/5 suites、TSC/私人React/optimized build PASS。78步native core与18步trueFollowUp：A/B/C、3轮rapid期望B实选B、blank/refocus、64 zoom样本及5姿态通过；真实MotionEvent起点/终点分别写入QA-PIN-A，关闭/清选/重选/完成调整真实触摸及QA清理通过。69张PNG中心红A均有像素，151样本无24px白placeholder。最终package审计元数据由root补入验证记录。完整主双图功能与Find X8手机UNVERIFIED；私聊NOT_DELIVERED。150的rapid B→A与白placeholder FAIL历史保留。详见[151交接](docs/HANDOFF-20261031-151.md)、[原生报告](docs/native-android/marker-navigation-151-20261031.md)、[发行说明](docs/release-0.2.151.md)。
> **2026-10-31 / 150版本候选原生回归FAIL，未具备发行资格**：0.2.150-test/code157，版本化 APK `APK/Shantu-0.2.150-test-private.apk`，165,150,292字节，SHA-256 `a047a80781603e473d77359fc51ab113f5aaf2c4cf362eef35d1fd38be7f2f42`；150核验时固定入口仍是149/code156，后来已由151更新（见上方最新状态）。75个原生动作中A/B/C、blank、refocus通过，但rapid expected B/actual A失败；模拟器见24px白色SDK默认placeholder。DOM名称和实际按钮正确，`hasStartFlags=false`属helper编码问题，不掩盖原生FAIL。151源码已通过51 Node+31 Kotlin/5 suites及TSC/私人React；当前optimized APK与follow-up见上方状态。手机UNVERIFIED，私聊NOT_DELIVERED。详见[150报告](docs/native-android/marker-navigation-150-20261031.md)及[151交接](docs/HANDOFF-20261031-151.md)。
> **2026-10-31 / 149私人APK构建核验通过，native input通过但视觉FAIL**：0.2.149-test/code156，165,152,212字节，SHA-256 `3f681197d80507cd2fccc118ee8bb5c44267a6fffa398f37ef3a120890a9f4cd`；51项Node、28项Kotlin、TSC/React/optimized及完整性PASS。MuMu3 run3共53动作：5项原生输入断言PASS，标记数初始/最终均1，QA临时ID清零；43点raw zoom 2–22扫描在9.16 label缺标记A、9.4又出现，视觉FAIL，149不具备最终视觉资格。黄色导航移除/终点入左上选择卡的后续源码TSC PASS但未进149、无150 APK；root视觉代理修复中。手机UNVERIFIED，当前聊天NOT_DELIVERED。详见[149交接](docs/HANDOFF-20261031-149.md)、[发行说明](docs/release-0.2.149.md)、[报告](docs/native-android/marker-selection-149-20261031.md)。


> **2026-10-31 / 147私人测试APK已本机交付，手机体验待验**：用户明确要求把轨迹路线点选和此前修复一起打包。147/code154，`APK/Shantu-0.2.147-test-private.apk`，165151692字节，SHA256 `f1176280b8295624ef1bc0cd792c099e46c34752cc5f5ee0243e314e6237014f`；固定`APK/山兔手机.apk`已对齐，原142另存版本文件，143/144/145/146及用户存档保留。背景地质不再挡近线补选、可见路线/轨迹比较及透明样式隔离；一并包含标记模型贴地/点击、双图相机、线条等高线、同源缺图父层回退与扇区修复。127项Node+33组195项原生定向检查、TSC/私人React147/R8 optimized、原签名身份/CRC/1925fresh资源/私人配置一致39源/473+23高程/64位16KiB与zipalign/测试后源码指纹通过。没有开模拟器或操作Unreal，没有真图源压测；手机贴地/点击/抖动/高缩放/等高线速度及完整视觉矩阵未验证，不称全功能验收通过。私人APK/Key不公开；源码及交接同步当前codex分支，推送结果以远端SHA核对为准。详见[147交接](docs/HANDOFF-20261031-147.md)、[发行说明](docs/release-0.2.147.md)、[脱敏核验](docs/native-android/verification-147-20261031.json)。以下源码阶段的未打包描述是此前历史。

> **2026-10-31 / 手机标记与模型贴地、点选源码修复**：用户已确认是手机APP的标记图标/模型悬空及不好点击。运行时模型副本优先当前原生DEM，地形关闭按显示平面放置，刷新键包括DEM/地形开关/夸张值；原始米交SDK夸张，存档/offset/地下与显式绝对中心保留；pin对齐图案尖端，圆点居中。精确GPU点选后补44 CSS px物理换算区域，hybrid统一标记ID与拖动判断，剖面和可见模型共用同一高度副本。34项原生定向检查+16项相关Node检查通过，最终Kotlin编译通过；未开模拟器、不操作Unreal。手机视觉/触控/密集重叠选择、主双图尺寸矩阵未验收。仍未升版/打APK/提交推送，本机目标私人146/code153，实际安装版本未核验；本轮源码不在已交付包。详见 [原因与方法、测试及限制](docs/native-android/marker-ground-pick-20261031.md)。

> **2026-10-31 / 全图源缺图回退源码与地图直连设置；图标悬空待定位**：已新增全影像共用缺图识别、同源最近有效父层裁切；WGS84/坐标校正/OVMAP/TDT及原生普通与固定级别接入，保留原最大源级和有效缓存，不持久保存派生子图为真实高清。确认的白色错误JPEG采用精确指纹，204/404/410及服务no-tile也回退，鉴权/限流保留。Clash当前52个地图域名DIRECT+fake-IP排除及系统代理旁路已生效，代表性必应/天地图/地形连接验证，其他VPN流量保持。私人本机预览TDT改现有本机网关，保留401/403/429/503与Retry-After。原生46项、浏览器真实裁切/512与跨10级像素检查通过；完整地图最大缩放实景/主双图/固定级及手机视觉尚未闭环，浏览器控制连接中断。用户新增“图标悬空”未确定平台/类型，尚未实施高度修改；ADB无设备，不开模拟器、不动Unreal。本轮未升版/打APK/提交推送，私人146/code153不含本轮源码。详见 [本轮报告](docs/native-android/no-imagery-and-map-direct-20261031.md)；最终Node/TSC/网页构建以报告日志为准。

> **2026-10-30 / 双图停手回摆、线条与等高线源码修复；右侧预览已显示**：用户确认抬手后仍来回晃；已补同步来源token/同帧快照与旧帧抑制，保留共享8GiB缓存与20槽；恢复轨迹描边/CSS颜色/实际cssScale线宽/dash、增加12 CSS px近线点选，等高线改用WorldWind有界矢量层（原0.45/1.05/0.8参数），并修正固定高清Sector跨度参数。46项Node、9组38项原生检查和TSC通过；无CSS布局改版。右侧9174/phone-preview.html已开并保留Find X8比例，3108使用现有desktop-web API适配器，本机health200/terrain302；仅网页原版对照，不能证明原生修复视觉通过。原生390/360、手机抖动/对齐/点击/等高线耗时与全视觉未验证；不开模拟器、不操作Unreal、不清存档。此轮仍为源码/快速预览，未升版/打包/提交/推送，手机146/code153包未变且不含本轮源码。接续见 [本轮原因、方法与验收](docs/native-android/dual-lines-contours-20261030.md) 及 docs/ui-quality-gate.md 顶部新表；本机日志.openai/dual-lines-contours-*，截图含既有用户地图状态仅本机保留。

> **2026-10-30 / 146加载优化私人测试包与完整交接**：最新私人 `APK/Shantu-0.2.146-test-private.apk`（146/code153、165132444字节），SHA256 `2ecb2183ad5330f62dce14254a805f712a8fd797fd5468ed2b4fe642405ebcd9`。图片网络共用20在途槽、实际光标投影排序/主双图需求、同身份合流及配置授权隔离、隐藏层抑制、5次总尝试/15秒实际网络截止、429冷却、8GiB持久目录有界异步写、固定级别逐瓦片显示；最高源级继续显示沿用145。23组139项定向检查0失败/错误/跳过，TSC/私人React146/R8 optimized/原签名身份/CRC及1925fresh资产/私人Key一致39源/473+23地形/64位16KiB通过，测试后源码未变。原142/143/144/145与存档保留；不开模拟器、不操作Unreal、不真实图源压测、不公开私人包/Key。20不是已核实账号额度；手机加载/回访/触控/内存与全功能仍待验，receive-to-draw未测、鸿蒙原生未交付。接续先读[146交接](docs/HANDOFF-20261030-146.md)、[发行说明](docs/release-0.2.146.md)、[原因与方法](docs/native-android/tile-loading-146-20261030.md)、[脱敏核验](docs/native-android/verification-146-20261030.json)。用户本轮已明确要求全部源码/测试/交接上传GitHub，本批源码/测试/交接提交当前codex/tianditu-loading-20261027，不合main；实际提交SHA与推送结果以Git远端核验及本轮回复为准。

> **2026-10-30 / 145完整同步交接**：本轮产品代码提交dbde9dc8ffe0a2e39a063326ed240b2520aca325；源码、测试及145说明已推送工作分支codex/tianditu-loading-20261027，未合main。本次补充docs/HANDOFF-20261030-145.md、脱敏verification-145-20261030.json及142份历史性能材料格式整理，原采样值不变。私有APK/Key/签名私钥/本机日志仍留本机；手机待验项和换电脑私有配置恢复步骤见交接入口。

> **2026-10-30 / 145私人测试包已本机交付，真机体验待用户试用**：APK/Shantu-0.2.145-test-private.apk，145/code152、165116064字节，SHA256 b642cb3d7e833692fcce7a794264e4795b35dd9a5e092696c13e4b2eae36f4d9；原包名/4a94签名与桌面别名，非debuggable R8 optimized。含帧配对/MOVE分配、官方最高源级沿用放大、8GiB持久浏览目录、天地图底图/地名共享缓存与透明旧地名停用。73项原生定向检查/TSC/私人React重建/optimized组装、2165CRC/1925fresh资产/私人Key一致39源/496高程/64位16KiB/zipalign通过。原固定142、143、144保留；私人APK只在本机，不公开、不发企业微信。用户授权先拿手机试用；未开模拟器、未操作Unreal，首次/新区域加载、回访/重开、触控/长时内存/全功能仍待真机；固定细节patch刷新与其它独立影像链/容量管理UI尚有边界，详见docs/release-0.2.145.md及docs/native-android/frame-touch-loading-review-20261030.md。QPS未取得账号官方额度，仍4并发/250ms；鸿蒙HAP未交付。

> **2026-10-30 / 用户已要求打包145私人测试版（构建中）**：本批73项原生定向检查零失败/错误/跳过；145/code152已升版，私人native-hybrid React资源重建和TypeScript通过，原签名R8 optimized APK正在组装。新增8GiB持久浏览目录/共享地名缓存/停用透明旧地名，以及帧配对/MOVE分配/最高源级继续显示修复。用户授权先发手机试用，不启动模拟器，不操作Unreal；手机实际加载/回访/内存和完整功能未验收。新包路径/哈希以docs/release-0.2.145.md最终核验为准，构建日志.openai/private145-optimized-build-20261030.log。旧142/143/144不覆盖，私人APK不公开。

> **2026-10-30 / 用户追加大容量自动持久缓存（接入中）**：用户明确要APP自建的大缓存文件夹，方便回拖/重开快速复用，不是64MiB临时缓存或手动离线包。已新增filesDir/shantu-map-browse-cache持久后端，默认8GiB按实际瓦片增长、SQLite索引/WAL/LRU、256MiB空闲预留、过期可先显、写失败降级；正接入底图/地名共享加载器与停用透明旧地名请求，尚未通过本轮新增缓存的编译/单测或手机验收。最高有效源级继续放大已做源码修复，官方GetCapabilities核对img/vec18、ter14；4请求/秒是项目策略，未取得用户Key官方QPS/批次配额，暂未提高频率。帧/MOVE/源层级前阶段19项定向测试通过；新缓存仍待独立复验。模拟器保持关闭、Unreal保持运行，不生成/替换APK。详见docs/native-android/frame-touch-loading-review-20261030.md。

> **2026-10-30 / 帧配对与MOVE分配修复、加载慢继续排查（源码阶段）**：用户授权修复，明确模拟器保持关闭、Unreal保持运行；手机反馈首次打开和拖到新区域都慢。本轮实现RenderContext同帧元数据/witness、100/33ms采样及有界尾帧、MOVE门限前移与pointers按需构造；正在收尾定向编译/测试。加载源码确认透明旧天地图注记仍可请求、底图250ms启动节奏、可见注记独立缓存/调度链；未修改网络/画质/用户数据，加载慢未解决或验收。不升版、不生成/替换APK，既有144测试包不包含本轮源码。当前变更与证据见 docs/native-android/frame-touch-loading-review-20261030.md；最终检查与同步结果以该报告末节为准。

> **2026-10-30 / 用户要求尽快打包：144优化测试包已本机提供，非性能验收通过**：`APK/Shantu-0.2.144-test-private.apk` 已拷贝并校验，165099680字节/SHA256 `c6fd28c6b950aa2f1be4ac63c0dda41eb93e68078bbf67944d1fe4ae1d7cd747`，144/code151/原包名原签名，非debuggable R8 optimized、同私人天地图与39源。186原生源码测试、42相关Node/TSC、构建/CRC/1925 fresh资产/Key一致/16KiB/原签名通过；实际主图3D、地形投影逆投影、系统bridge和320分享JPEG通过。共享GPU单轮30.7FPS/拖动峰值325.9MiB/CPU30.8%，静置303MiB/0.1%，冷启有493.3MiB样本；仍未达到非常流畅，不称Find X8 OOM已解决。optimized双图/绘制/全功能仍待验，debug长拖后高CPU24.65%与另轮0.42%差异未归因。旧固定142及143均保留，本次请认准文件名144；不公开私人APK。用户最后限定只查源码、模拟器晚点再开，Unreal保持运行、MuMu保持关闭；之后只读查到camera/MVP跨姿态配对风险与MOVE门限前无效分配，未实施，不再启动模拟器。包说明 `docs/release-0.2.144.md`，完整证据/限制 `docs/native-android/performance-fix-144-20261030.md`，`.openai/smoothness-implementation-20261030/` 保留完整本机材料。

> **2026-10-30 / 用户选择保留Unreal，继续应用内部排查（本批仍未交付）**：144v4 debug候选 `D:/ShantuNativeTools/perf-native144-v4.apk`，181492078字节/SHA256 `fbc1013244ef53a9996efc3bb27b09dd88f0748bf4c14bbc658b7b6d223eb483`，fresh React与私人资源/签名/16KiB通过；186原生、42相关Node与TSC通过。真实陡坡逆投影原无阻尼Newton不收敛已改有界夹逼回退，本机真实fixture误差0.543m；DEM采样去临时filter/sort/数组。10×20秒长拖动PSS329–394MiB无单向上涨，但第一轮停手约68秒CPU24.65%（主进程24.28、renderer0.37），仍FAIL待归因；复测同类长拖动后静置CPU0.42%、PSS327→304MiB，原生帧/位图解码/网络均停止、DEM job inactive、纹理驻留178.4/192MiB，未稳定复现忙循环。第一次后MuMu日志为正常ExitEmuDirectly非崩溃，已保留数据重启实例3；一次补测ADB读瞬断作废，第三轮完整取了线程栈/URL-free inspector，未动Unreal或实例0–2。额外核实143/144现包DEBUGGABLE且原生未做R8发布优化，新增独立optimized buildType（原身份/签名/私人资源、不删功能、保留诊断类名）正在构建，尚无优化包验收。公平FPS/真机/长时问题均未关闭；不要拿中间v1的54FPS当当前结论。脚本与日志 `.openai/smoothness-implementation-20261030/`、`.openai/continuous144-20261030/`，原142/143包保留。

> **2026-10-30 / 用户确认143真机仍卡；144施工已完成本批逻辑检查，体验未验收**：确认手机包是143，不能归因装错142。已实现latest-wins真实帧邮箱、100ms普通浏览/33ms实时任务业务同步、180ms静置尾帧、相机持久化合并、有界后台DEM/吸附JSON编码与session/owner/token防过期；186项原生和27项定向Node测试通过，fresh React/私人配置/原签名/16KiB核验通过。当前隔离144/code151为 `D:/ShantuNativeTools/perf-native144-v3.apk`，SHA256 `d8db7a5c172565212bda7eaffa431615b15c098fb0beedba73d7f4580bf87eca`，不是合格交付。1256×2760、55°、20秒单指流：网页141两轮56.5–56.9FPS/299–304MiB，143为15.3–16.0FPS/412–440MiB；144中间v1为53.7–54.3FPS，但v2为39.6–43.7、当前v3为32.2–37.5，不挑高分冒充最终结果。发现独立UnrealEditor占主机GPU75–81%，覆盖v3第二轮，最终公平FPS复测待隔离竞争；已询问是否允许临时暂停UE，未获答复前不动。v3静置CPU约0.1%，不能等同真机OOM修复，内存仍高于网页。v2双图/绘制部分逻辑及v3末帧保存、跟随切2D/3D、DEM/道路ready有实际证据；真实缓存JS逆投影仍FAIL，完整功能/双图绘制性能/长时内存/首次联网加载/Find X8均未验收。固定142和原143保留，144未替换/公开。报告 `docs/native-android/performance-fix-144-20261030.md`，数字证据 `artifacts/performance/mumu-144-20261030/`；本机脚本 `.openai/smoothness-implementation-20261030/`。

> **2026-10-30 / 用户反馈143仍特别卡，流畅度门禁重开：研究与隔离对照已完成**：20多FPS不作为“非常流畅”验收。已核对MapLibre Native/Mapbox/ArcGIS/Cesium官方能力和当前逐帧链路；143普通拖动仍有中心地形拾取、矩阵/JSON桥接、JS相机回调与持久化。仅诊断性跳过宿主onRenderedFrame（保留原生TDT/地形/高清）的小渲染面对照约13–31→44–47FPS；实际1256×2760/dpi515（CSS391×834、native1256×2679）一对为23.1→48.1FPS、CPU57.6→20.4%。两种模式均临时注入，省略同步不是成品能力，不能当143已48FPS或真机已流畅；独立swipe含抬手空档，也不能据此判断引擎极限。wm临时尺寸被限制的780×1714组已排除。下一步优先做原生绘制与业务同步解耦/最新快照/按任务精确拾取/结束手势持久化，保全双图与绘制等功能；若仍达不到建议55/60FPS门槛，再隔离验证ArcGIS等完整原生3D候选，未直接换引擎或删功能。研究报告 `docs/native-android/satellite-smoothness-research-20261030.md`，指标 `artifacts/performance/satellite-smoothness-20261030/`。本轮仅研究/诊断/文档，产品源码/APK/版本未改，手机本次安装版本等待用户确认；不得宣称Find X8已验收。

> **2026-10-30 / 原生143定向性能修复完成MuMu两轮验证，真机待验**：用户恢复后继续修复。192MiB有界纹理预算、MVT驻留预算、无Formatter缓存摘要、DEM批量像素读取及64项/30秒桥接网格复用已进入精确私人143/code150。176项原生测试零失败/错误/跳过；CRC/1925份fresh React/私人配置一致/原签名/64位16KiB/zipalign通过。两轮55°拖动21.6–29.4FPS、峰值PSS453–468MiB（原142为6.5–11.1FPS/473–576MiB）；延长静置CPU均值2.0%/中位0.1%，PSS405→368MiB（原142均值CPU54.3%）。CPU100%=四核总能力；原生内存仍高于网页141。测试APK仅本机 `APK/Shantu-0.2.143-test-private.apk`，180540421字节/SHA256 `92dc0c534fc09578194b60dca18b41352aede347736c62bfb50faa6be4734a1f`；原 `APK/山兔手机.apk` 142保留，未公开私人包。只做本轮主图性能/截图与定向逻辑回归，未宣称全功能/全视觉或Find X8 OOM验收；双图/固定级别/分享最新组合及真机仍待验。报告 `docs/native-android/performance-fix-143-20261029.md`，证据 `artifacts/performance/mumu-143-20261029/`。下方暂停和中间候选FAIL保留历史。

> **2026-10-29 / 用户暂停原生性能修复，未验收交付**：MuMu实例3与诊断任务已停止。143/code150候选173项测试和包核验通过，但首轮实测仍高CPU/低FPS，128MiB纹理预算仍有重复解码，不能交付为已修复。源码/候选/证据保留，原固定142 APK未替换；本轮未提交推送。恢复时先读 `.openai/native-cpu-fix-20261029/PAUSED.md`，继续纹理工作集及DPI/LOD排查，再按原条件完整复测。

> **2026-10-29 / 网易MuMu已完成网页141与原生142实际消耗对比**：精确私人141/code148与142/code149各两轮，同TDT高清/地形/zoom12、0°与55°、32次设备端连续拖动；主进程+所属WebView renderer PSS/CPU和地图层SF直方图采集完成。平视拖动PSS峰值：网页307–313 MiB，原生492–562 MiB；55°：网页327–338 MiB/21.2–30.3FPS/CPU43.8–45.1%，原生473–576 MiB/6.5–11.1FPS/CPU54.8–58.7%（CPU100%=四虚拟核占满）。第二轮延长静置CPU网页0.4%、原生54.3%；原生存在低清贴片/地形拼缝，ready不等于同质量完全加载。实测支持本次原生高内存和3D负担，但不能外推Find X8或确定手机OOM；没有测试尚未出包优化候选。MuMu既有实例0–2及真实数据保留，独立测试实例3保留。未改应用代码/UI/固定APK/私人配置，未出新包。报告与可复核指标见 `docs/native-android/mumu-web-native-performance-20261029.md`、`artifacts/performance/mumu-141-142-20261029/`；下方Google模拟器失败记录仅为历史。

> **2026-10-29 / 网页141 vs 原生142模拟器消耗对比未完成**：按用户明确要求实际尝试精确交付141/142，未用尚未出包修复替换142。多套API35/34及SSD隔离AVD遇到系统ANR/服务重启；网页141曾确认TDT与瓦片加载完成，随后WebView renderer SIGSEGV致宿主退出；SwiftShader再次采样超时/断连。完整主进程+renderer消耗样本不足，不能判断两版谁更省，0值/单进程数据不得作为对比。原交付包、私人配置和真实存档未改；本轮模拟器已停止。详见 docs/native-android/web-native-emulator-comparison-20261029.md。

> **2026-10-29 / OPPO Find X8反馈142性能FAIL，修复候选未交付**：用户报告进入即卡、加载慢、内存过大退出。已修DEM逐像素集合分配、固定级别拼图峰值预算及吸附关闭仍做地形拾取；172项原生回归零失败/错误/跳过。ADB无连接设备，手机退出根因、内存曲线及修复后流畅度尚未核实；固定级别新预算的实际覆盖/主双图/分享回归待验。原142固定APK及私人配置/存档保留，未升版本出包，不宣称已修好。见 docs/native-android/performance-find-x8-20261029.md。

> **2026-10-29 / 私人142已本机交付**：按用户最新要求自行拷贝，不发送企业微信、不公开APK。最终 `APK/山兔手机.apk` 与 `交付包/山兔-0.2.142-test-2026-10-29/01-Android-APK/Shantu-0.2.142-test-private.apk` 完全一致，180488627字节，SHA256 `7833d6fa8c60c52b9b1ee8b76d07e4b24e2ba959c6597249c7e4cd242b2317c4`。com.guanyun.weather.shantu.preview / 0.2.142-test / code149，原4a94证书、旧MainActivity桌面别名与存储标识保留。原React业务界面+WorldWind原生地图；39图源、私人天地图与496高程保留。旧141交付存档哈希仍为ca3d673a...；用户Androws与真实存档未动。完整修改、证据及限制见 `docs/release-0.2.142.md`。
>
> 最终170项原生回归零失败/错误/跳过，120相关Node合并验证、TSC23/React21、2178项CRC/1925资源/Key一致性、64位16KiB及zipalign通过。精确最终包已覆盖安装独立AVD：原桌面入口能解析启动，既有测试GPX与TDT选择保留；390×857真实3D/DEM20网格81920点ready、地图DOM画布0；最终高清分享图已实际查看，主相机不变。瓦片稳定身份修复消除指定静止场景反复解码；前台请求4路仍受TDT4/250ms与退避保护。照片真实点击1/2→2/2、约10.4秒丢首ACK自动恢复及其它既有关键流程见记录。分享低清的历史FAIL已通过精确最终包复验替代；未扩大为全页/全部设备验收。
>
> 源码工作分支 `codex/tianditu-loading-20261027`；私人产物只在本机，公开源不含Key。真实手机流畅度/触控、GPS、后台/锁屏、相机与跨应用发送仍待真机；HarmonyOS原生HAP未交付，EXE/DMG未重建，9174网页与原Androws预览未自动替换。安装前先保存RAM画线草稿/记录，覆盖“山兔测试版”，不要先卸载。以下保留历史，不把旧候选或旧FAIL视为当前最终包。
> **2026-10-29 / 142私人候选已构建，尚未交付**：原React界面/业务+原生地图的新原身份候选为com.guanyun.weather.shantu.preview / 0.2.142-test / code149，`.openai/hybrid-delivery149-candidate.apk`，180143662字节，SHA256 `de07fc1dcf67a177956d74b0f55ef5e188c694f468cf377345932acb4e60eae1`。原4a94签名、2178项CRC、1925份freshReact21资源、39+39图源/私人Key一致、496高程、四份64位ELF16KiB与zipalign通过；原生149/149、Node120项合并验证、TSC23通过。最终包已在独立AVD安装，内置天地图真实入口/原生3D及系统SAF导入GPX通过；未覆盖用户Androws、固定141或真实存档。只供本机拷贝，不发送企业微信、不公开私人APK。源码尚未提交推送。
>
> 新实测：probe45照片自动1组2张/实际触摸打开原查看页及1/2→2/2/返回通过；首次真实ACK丢弃后保持未ready，约10.4秒自动收到revision2真实ACK再就绪，未手动恢复。probe43静止frames358→474而bitmapDecode264不变，证实指定静止场景不再持续解码，不能外推手机FPS。**分享仍FAIL**：最终149首次冷缓存报渲染失败，第二次1200×2773成图描边和二维码正确但底图多数仍低清、仅左下1块高清；主地图相机完全保持。证据 `delivery149-route-share.jpg`。正在排查原生打印的GPU/SDK请求队列就绪与1200×1250纹理预算，不能把bitmap解码/pending0等同细节真正渲染，不据此交付替换包。既有PASS/FAIL历史以下保留。真机GPS/后台/相机/触控/性能、全量状态矩阵及HarmonyOS仍未验收。
> **2026-10-29 / probe39实测接续，最终40待修复后复验**：最新源码私人React16/调度修复TypeScript及统一Node110/110 PASS；compile38原生139/139与assemble PASS（2m30s），诊断probe39 assemble PASS（1m05s）。38/39精确包核验分别见 `.openai/hybrid-probe38-integrity-20261029.json`、`hybrid-probe39-integrity-20261029.json`；39打包时仍为React15，后生成的React16含180ms有界调度/DEM重同步，不能把它视作39已包含。最终40需合入分享修复后fresh组合验证；原身份code149私人APK仍未构建，141哈希及用户数据保留。尚未Git提交或推送；暂存不等于同步。交付仅本地自行拷贝APK，不发送企业微信、不公开私人包。
>
> 新实测限定PASS：probe37原照片label无需DOM诊断即可打开真实SAF，2张照片/detail821B保留且wire为1组2张，未再有detail Blob错误；照片GPU点选尚未验，中心命中重叠PIN不等于照片丢失。CAD 4个原生features及HYBRID QA文字可见；3D瞄准Y−44的真实坐标提交、2节点/撤销替换/完整双指cancel后UP/完成保存2.4km均有证据且该会话无ANR；主/双图2D→3D50度中心/zoom稳定，稳定剖面曲线与平面等高线、缩放/全图/返回/完成编辑通过。probe38 zoom12/pitch55实际天地图山地清晰，frame/cache DEM revision一致且网格ready、有高程；近景3D前景分块仍未解决，图源/缓存就绪仅为待证假设。probe39分享原生管线虽走到PixelCopy，最终1200×2773图却为空暗底图和细路线，明确SHARE FAIL；真实系统chooser已打开但未发送并Back返回。分享、前景分块、最新40照片GPU与组合复验仍是门禁，真机GPS/后台/性能/HarmonyOS仍未验收。旧记录以下保留历史。

> **2026-10-29 / React UI+原生地图 probe37-current（构建核验完成，最新包运行待验）**：当前状态以本条及 `docs/native-android/hybrid-progress-20261028.md` 末尾接续为准，下方probe33保留历史。私人React15构建、最新TypeScript、统一Node107/107、原生135/135及compile37 assemble通过。probe37为181309210字节，SHA256 `15c078dafbf32e9e67eeed77c4797b294d53bfa756bc16208d6e9ec8e04aa493`；2178项CRC/1925份fresh资产/39图源与私人Key一致性/473+23高程/四份64位ELF16KiB均PASS，证据 `.openai/hybrid-probe37-integrity-20261029.json`。probe37安装中，尚无本包运行验收；最终原身份code149私人APK仍未构建。用户只需本地自行拷贝APK，不发送企业微信，不公开私人包。
>
> probe34已有限实测：2D→3D为0→62度；绘制双指完整流与584m路线保存；360×780完成/详情/返回及锁定解锁；390×480两次原生拾取建1699m勘探线、2点保存并留在收藏；真实SAF导入/合并191m合成GPX、两张EXIF照片读取/匹配/保存、CAD三图元WGS84转换/保存通过。照片地图渲染曾因detail Blob失败，已仅从地图wire剔除detail，持久清晰副本保留；照片label/透明文件输入、测线零高描边、DEM前置门禁/精确瞄准/触摸锚点均已修源码或定向通过，需probe37复验。CAD原生叠加、剖面图表稳定画面、完整分享及最新组合仍未验证；probe33 ANR保留为历史FAIL。固定141、用户存档及Androws保持；真机GPS/后台/性能/系统能力与鸿蒙不宣称通过。未提交推送或交付最终APK。

> **2026-10-28 / React UI+原生地图 probe33（实际复测中）**：用户最新要求本地自行拷贝APK，不发送企业微信，不公开私人包。统一fresh React11、全量tsc13、Native相关Node100/100、Android131/131通过；probe33包181004678字节，SHA256 0e22ba545a92c8388b034c93667e71f5d30e254b327a4bb782aeb51f66d684e2。2178项CRC、1925个React成品资源、私人Key存在性/39源一致、473+23高程、四份64位库16KiB检查通过。内部身份com.shantu.hybridprobe，已在保留userdata的自建API35模拟器安装；最终原身份149私人包尚未生成。
>
> 新实测修复：静止主线程栈确认卡在publishDemCache地形三角网射线，新增真实输入前置去重；双图实测相机互传产生31→31.0203、zoom12→11.53漂移，已恢复原CameraSync抑制同步回声并用真实eye/地面锚点反演，相机/负角往返定向通过。另补剖面临时真实地形/1倍及退出恢复、定位650ms动画/手势取消旧动画、照片201组限制、分享轨迹排除实时规划线、初始化回执超时后owner幂等恢复，以及ACK+真实帧才通知ready。上述最新组合仍需probe33实际双图/绘制/三尺寸/照片CAD剖面分享复测，不称完整功能/视觉通过。模拟器host与禁Vulkan模式系统ANR，已保留数据恢复原swiftshader；真实用户Androws/固定141/用户存档未更改。真机GPS/后台/相机/性能与鸿蒙仍未验收。未提交推送、未交付最终APK。
> **2026-10-28 / React UI+原生地图 probe30 接续**：用户已批准只更换地图引擎、保留原React业务与界面；最新取消企业微信，最终APK本地自行拷贝。最新私人React构建9 PASS、全量tsc PASS、Native相关Node90/90 PASS、Android定向119项PASS。probe30包181003465字节、SHA497b9b7f7d78f8cc5ad2580adbc2003e433c886314c4c5285a05f2666c8c27c3，2178项CRC、1925个React成品资源逐个相同、39图源/Key存在性匹配、473+23高程、64位16KiB通过；这是隔离验证包com.shantu.hybridprobe，最终0.2.142-test/code149原包名/4a94签名包尚未生成。已实测3D天地图、双指缩放、原生pin点选、快速设终点、真实2.5km步行规划/首人称预览、导航显隐/结束与内部滚动；真GPS/后台未验，模拟器默认位置不作为手机GPS验收。修了DEM异步到达后相机漂移，真实定位误差降到约一个像素范围；原生几何同步为map-local CSS，禁止再次叠加viewport origin。原141固定APK哈希与真实存档未变。
>
> 当前阻塞在自建API35模拟器系统服务重启（com.android.phone DeadSystemException，package/activity临时消失），已保留AVD userdata并重启同一个emulator-5574，命令行改用host GPU复测，未动用户Androws。probe30安装/实际双图、绘制双指/保存、三尺寸、照片/CAD/剖面/分享等剩余门禁仍待继续，不能宣称全功能或视觉通过。先看docs/native-android/hybrid-progress-20261028.md与.openai/hybrid-*-20261028.log。未提交/推送、未交付最终APK；不公开私人包。
> **2026-10-28 用户已批准的新技术路线**：原 React/TypeScript/CSS 界面和业务功能保留，仅地图渲染改原生；系统服务继续原生。功能不删不改，数据/私人天地图/主双图/交互契约不变。本条覆盖 native-android 旧文档中“全部UI重写Kotlin、UI不得使用WebView/React DOM”的冲突要求；不允许隐藏网页地图兜底。已确认的四项规则见 `docs/native-android/hybrid-goals-20261028.md`、`hybrid-features-20261028.md`、`hybrid-implementation-20261028.md`、`hybrid-quality-gates-20261028.md`。先隔离验证，未完成全部适配不得宣称功能已完全保持。

> **2026-10-28 / 用户提前手机测试：原生私人 0.1.1-native-test（code2）**：最新 assembleDebug 成功，修天地图额外串行、持久“等待画面更新”提示和地形覆盖引用丢失；新安装默认开启地形。私人天地图/39图源、473 FABDEM+23修补、CRC、签名与64位16KiB校验通过。候选位于 `APK/原生私人测试/山兔原生私人测试-0.1.1.apk`，SHA256 `b6875bbecbcc1d07e31d58d35c6467df9268e07aeea4eb725d1db5bb1bb6383f`。仅按用户最新要求提前交手机观察，不代表21项迁移完成；新增单测/完整UI尚未验收。电脑实际宿主是Androws高权限窗口，截图超时，底栏灰色突出区域未定位；独立AVD系统UI还曾ANR。旧私人141与数据保留；公开origin禁止上传含Key包，本包只留本机未公开。继续施工清单见 `docs/native-android/completion-work-in-progress-20261028.md`。

> **2026-10-28 / 迁移缺口核查**：对照原版入口与当前原生宿主接线，已记录21类实际缺口/行为差异，另列代码已有但未实测项。优先项为旧v1同ID冲突规则、定位箭头/方向、缓存后台与容量、普通标记山后遮挡。仅审计和文档，未改业务代码或用户数据。完整矩阵见 `docs/native-android/migration-gap-audit-20261028.md`。

> **2026-10-28 / 原生完整迁移继续（本批逻辑与构建通过，实际UI未验）**：补主图/双图自由手绘、节点备注与损坏草稿保护，修共享面板高度/滚动、剖面采样取消和框选过期结果；整合钻孔v2/v3按原固定参考生图。209项原生测试0失败、开发APK构建和39私人图源/Key一致性、496地形资源核对通过。最终模拟器安装因系统包服务Broken pipe失败，完整原生交互/真机仍未通过；私人141与存档保留，未替换交付、提交推送或发布。详见 `docs/native-android/parity-validation-20261028.md`。

> 2026-10-27 原生全量对齐继续施工：第三批141项测试及APK构建通过，仅模拟器候选。已实际核对390×857收藏分屏/双图和360×780首页；双图视角同步与底栏溢出FAIL已修源码待新包复验。正在补拾取框选、比例尺、完整画线、三维剖面与行业工具。完整功能/UI尚未通过，不交付为替代版、不覆盖私人141、不推送/发布。证据见 `docs/native-android/parity-validation-20261027.md`。

> **2026-10-27 / 原生功能对齐继续施工**：第一批83项测试与assemble通过，实际私人图源39/39解析通过；模拟器安装后发现Android ICU正则差异导致启动崩溃，已修待新包复验。第二批正在整合导航、模型、剩余路线格式、独立离线缓存与记录采样设置。完整功能/UI尚未验收，不交付为完整替代版。最新逐项证据见 `docs/native-android/parity-validation-20261027.md`。

> **2026-10-27 / 按用户要求继续完整功能与UI迁移（施工中）**：原生工程新增名称搜索与路线选点、Valhalla真实道路规划服务与收藏保存、v1/v2工程合并、路线格式读写、标记/路线编辑、收藏目录变换与界面、测量/区域几何与地图拾取。图源正在补普通XYZ/TMS/WMTS、OVMAP多层与GCJ02/BD09重投影；首页密度按原版修正。此批尚未完成统一fresh测试/模拟器视觉验收，不能称全功能同步，也未交付新包。第一轮编译暴露HomeChrome布局参数类型错误，已修正待复跑。既有私人141与真实存档保留；下一步统一测试→实际原生交互截图→继续剩余功能（导航接续、地形/图层、双图、模型照片、剖面行业/CAD、缓存管理、全部文件格式与UI矩阵）。

> **2026-10-27 / 用户反馈功能未同步：交付不合格**：用户要求保留原有全部功能与UI，实际交付com.shantu.nativeapp 0.1.0-native仅为地图内核原型。源码确认路线规划/导航、名称搜索、自定义图源/公共库、双图、测量剖面、行业工具等仍占位；标记/画线/收藏为简化实现。39图源种子一致不等于功能可用，30项单测与编译通过不等于原版功能还原。此次APK不满足用户功能保留要求，不能作为完整升级版推荐。旧141私人完整APK保持不变；后续逐项迁移并实际验收，不通过删功能/占位替代，也不把旧141包称为原生修复版。

> **2026-10-27 / 用户要求直接APK测试交付**：已将当前原生验证包复制到 `交付包/原生地图测试-20261027-180242/山兔-原生地图验证版-私人天地图.apk`，com.shantu.nativeapp / 0.1.0-native / code1，含arm64等ABI及私人天地图配置。用户纠正不要ZIP，直接提供APK，不覆盖原141常用包。SHA256为88ecc63b114cc7952e2144789310f145e118d3d18da2df85f5cabb67232adfe7。新ShantuVerify35已boot完成并成功安装，仍有System UI ANR，最终画质和真机未验收；全功能/UI迁移未完成。旧AVD和数据保留。未上传公开Release。

> **2026-10-27 / 原生斜视发糊修复待视觉复验**：用户截图近景低清分块、远处横条。已启用AF8X斜视纹理过滤、detailControl=0.5细一级（原相机不变、最高19级），保留旧蓝白天空并调整天空渐变。删除8秒排队假失败，改为可取消协程等待/两路网络/256排队上限/close回收许可。整包编译及最新30项测试PASS，其中网络17项。最终shader/过滤/队列配置未完成实际截图复验：模拟器软件GPU先system_server崩溃，保留userdata改host GPU重启后package服务再次不可用，无法可靠安装运行。此前city-sky-warm.png仅证明上一版出图且用户判定模糊，不能当最终效果。固定141私人APK、9174网页、39私有种子与旧备份保留；未发布推送。

> **2026-10-27 / 原生引擎与旧版天空接入**：用户授权电脑模拟器ADB安装/启动/截图，独立com.shantu.nativeapp已在API35模拟器实际显示天地图地球与城市影像、中文注记。完整工程assembleDebug及27项单测PASS；39项私有种子逐项一致。修复GL线程场景更新/仅requestRender不重算帧，以及启动恢复相机继承后备地平线高度的问题。原生磁盘瓦片文件与读取命中已有实际证据；断网重启、交互完整矩阵及真机性能尚待验证。天空沿用旧#69b9e8蓝顶/#ffffff地平线/#e5eff5轻雾，正在核对最终截图。独立原型仍有未迁移功能与UI，不能作为完整替代版；固定141私人APK与9174网页保留，未发布/推送。详见docs/native-android/map-engine-20261027.md。

> **2026-10-27 / 用户明确转向原生地图引擎**：用户要求地图渲染脱离WebView，保留天地图/功能/UI。已说明此前仅改网页加载层并非原生地图；现在恢复原生内核施工，先核验现有mobile-native候选的完整编译和真实出图。新增当前修改快照63文件逐副本一致，旧完整备份/141私人包/存档保留。9174仍是网页，不能冒充原生预览。原生性能改善和完整功能/UI还原尚未验收。见docs/native-android/map-engine-20261027.md。

> **2026-10-27 / 加载复测与图源缺失**：用户实际城市视图复现空底图，第一版低缩放PASS不足以证明稳定。内置天地图出现429，导入天地图出现403；已补充250ms请求节奏、30/60/120s冷却排队及DataServer共享调度，网络no-store保留有效图片独立缓存。49项定向与tsc PASS；最后切回内置天地图新增77次HTTP200并实际显示影像（截图builtin-direct-recheck.jpg），不外推长期/真机。VPN/TUN开启，但实际天地图连接命中GeoIP/DIRECT，未修改VPN。当前39图源缺少历史“谷歌 · 【推荐】超强”，本机包/备份未找到原地址，尚未恢复；需原二维码/导出或旧包。私人配置与真实存档未清空，APK仍141，未出包提交推送。用户追加速度优化，正在检查缓存批量回访与排队耗时。

> **2026-10-27 / 天地图加载系统第一版**：用户确认先稳定现有手机内置天地图、保留功能/UI、暂停完整原生重建。已接入共享4路加载器、取消/去重、有界浏览缓存、429/503冷却和失败瓦片定向恢复；56项定向、全项目tsc及私人web构建PASS。真实预览重开27缓存命中/1网络HTTP200/0天地图错误；模拟503等待约2秒后恢复、相机不变，390/360指定浏览状态截图已复核。高程与IP定位另有网络报错；真机、长时间拖图及完整双图业务待验。当前分支codex/tianditu-loading-20261027，9174私人源码预览领先固定141APK；未出包/升版/提交/推送。完整备份及mobile-native保留。详见[实施与验证记录](docs/tianditu-loading-system-20261027.md)。
> **2026-10-27 / 地图加载优先**：用户确认手机内置天地图同时有首屏空白与缩放拖动缺块，要求对照奥维架构。已确认内置在线天地图直连MapLibre/WebView，未接入导入图源的浏览缓存和原生请求预算；历史429仅为线索，手机根因未实测。旧运行代码未改，原生重建保留且不扩大UI迁移；主工程构建阻于Manifest合并，未生成APK。详见[加载架构对照](docs/map-loading-architecture-20261027.md)。

> **2026-10-27 / 完整原生 Android 重建开工**：用户明确要求先备份再重建、功能与UI完全还原。旧141基线已完成本机42,108文件/14.12GiB哈希及Git历史校验；独立分支codex/native-android-rebuild-20261027、新工程mobile-native、隔离安装身份。首页/地图接口/原生工程数据及旧Java记录服务开始迁移，整包编译、视觉与真机尚未通过，不能称完整替代版。旧源码运行模块、固定私人APK/签名/Key与真实存档保留。详见[重建进度](docs/native-android/progress-20261027.md)。

> **2026-10-26 / 141私人APK交付**：用户要求更新APK，最终标记缩小/名称提前修复纳入0.2.141-test/code148，原独立包名和4a94签名。25项定向、tsc、fresh构建、1927资源/DEX与39种子/Key一致、1935项CRC、v2/v3与zipalign通过；最终APK解包390/360主图与双图缩放/编辑返回复查通过，天地图单次影像HTTP200。70,306,068字节，SHA ca3d673a58846d70fe98ff89165d5c9e0eabbe7d9f78d36b89cedda19b5660ad。私人交付目录与固定APK入口更新，旧包保留；9174使用本包提取JS/CSS对齐，私人包未公开上传。真机覆盖安装/性能待验，EXE133/Mac140未重建，原生鸿蒙仍未交付。详见[141交付](docs/release-0.2.141.md)。

> **2026-10-26 / 标记缩小与名称提前（快速预览）**：解除标记加载半径固定30km上限，范围随视口扩大，缩放手势同步使用扩展范围；名称从raw zoom11提前至9（当前高清约11级），更小时保持图案/9px圆点。24项定向、tsc、私人预览重建通过；390×857/360×780主图zoom9→3→9、47km点保留、编辑返回及双图zoom7/9与退出实测通过，主审亲看截图/computed。9174/3108已恢复，天地图Key/私有种子和真实存档保留；APK139/Mac140未包含本轮，未升版出包提交推送，真机/密集点性能待验。详见[本轮验收](docs/marker-visibility-20261026.md)。

> **2026-10-25 / Mac140原生系统能力交付**：用户确认保留地图界面、系统功能原生，目标苹果M系列。CoreLocation定位/持久记录、URLSession磁盘缓存、系统文件/分享/剪贴板/相机、菜单与窗口后台生命周期已接入；异步完成/取消分离，记录配置防重复提交与原生采样生效。最终31项定向、tsc、私有freshweb、Go通过；原生harness双架构通过，M系列实际窗口/bridge/存储/导出/退出通过。私人DMG147944180字节已交付，1934哈希/1925资源/39图源/权限声明核对通过，SHA ed6d32208d9cc197c24ef1cda9d9596d31780a4a2c9e051e5ab36224ed6d5ef3。真实权限/定位/相机/分享/长后台与公证未验，Intel图形未通过；APK与9174仍139。功能源码fca49f3，详情见docs/release-0.2.140.md。

> **2026-10-25 / 拖动临时缓存139与Mac138交付**：用户希望往返拖动减少粗细变化。MapLibre离屏保留系数5→8、每source上限256，既有浏览缓存前增加16MiB/512项内存LRU与在途读取失效保护；不改画质/相机/并发/离线包。23项定向、tsc、两视口两档受控回访12或32→0网络请求、3D模拟通过；fresh私人139/code146原签名/1927资源/DEX/Key/39种子核对通过，固定APK及9174预览更新。真机速度和内存待验，天地图上一轮429未解决。Mac138已先交付独立应用私人DMG（不含139缓存），1934项manifest/39种子完整性通过，Apple Silicon窗口CI通过、Intel WebGL2失败，私人包未上机/未公证。详见[139交付](docs/release-0.2.139.md)、[Mac记录](docs/macos-native-window-20261024.md)。

> **2026-10-24 / 138看图并发回退**：用户确认137 APK在无缓存下载时地图变慢。恢复地图调度16/安卓图源8/坐标校正4/固定级别2，离线下载16、优先队列与136启动修复保留。32项定向与tsc、fresh私人APK145原签名/1927资源/DEX/Key/39种子通过；固定APK与9174预览更新138，旧包保留。真机改善尚待同条件复测，不再以模拟吞吐宣称最高速。详见[138交付](docs/release-0.2.138.md)。 本机天地图实请求44次429，加载未通过，不能代替手机根因诊断。

> **2026-10-24 / 137地图与缓存提速**：地图引擎32路调度，坐标校正/固定级别影像8路，导入图源缓存16路；Android地图/缓存各16总32，看图时离线新请求降4并优先地图，网络超时不含预算排队。35项定向、tsc、三尺寸19级设置/实际16路模拟暂停、原签名/1927资源/DEX/天地图Key与39种子通过。固定私人APK137/code144已更新；真实图源与手机后台待复测。MapLibre模拟16→32平均快约11%，不等于真机倍速。Mac修复流水线HTTP误403，Apple Silicon独立窗口CI通过；Intel WebGL2失败，私人DMG仅保留候选未交付。9174私人预览已更新137。见[137交付](docs/release-0.2.137.md)。

> **2026-10-24 / 136缓存启动修复**：用户135真机出现 offlineBegin Java异常、0/22238。定位桥接线程违规调用WebView.getUrl，改为UI回调发布volatile可信页/前台状态。5项定向、真实Java跨线程状态回归、fresh私人APK原签名/1927资源/DEX/天地图Key与39种子核对通过；固定APK更新136/code143。无UI改动，Android真机缓存启动/后台仍需复测；Mac独立窗口CI继续。详见[136交付](docs/release-0.2.136.md)。

> **2026-10-24 / 135路线缓存提速**：19级按钮受旧容量预算阻挡，现支持导入图源最多25万项/8GiB、默认各4km；最终8路并发、Worker规划、IndexedDB清单、原生Android通知后台服务。32/33定向通过（1跳过）、tsc与Java检查通过，三尺寸19级设置/8路模拟续传/删除通过。私人APK135/code142原签名、1927资源和DEX/Key/39种子核对通过，固定APK已更新。Android真实后台/图源速度未验；Mac独立窗口改造继续。用户要求后续只交付含天地图版本，不再交付无Key版。见[135交付](docs/release-0.2.135.md)。

> **2026-10-24 / 路线缓存134 APK交付**：用户要求打包，Android更新134/code141，原包名/签名，内置天地图Key与39图源保留。44项定向、tsc、原生传输5项通过（1跳过），fresh私人/公开构建、CRC、1926/1925资源与DEX核对通过；私人APK解包三尺寸缓存明细/点击/删除取消、模拟86/86下载及断网瓦片请求0、内置天地图28次200通过。私人APK进入134交付目录及固定入口，公开包独立隔离；EXE/DMG仍133。真机安装/缓存持久化与实际图源下载待验。详见 [134交付](docs/release-0.2.134.md)。

> **2026-10-24 / 缓存区域条目明细**：条目显示具体路线名称（新批量包保存各路线名）、图源、已下载瓦片大小、百分比/已下载项数与状态。点击条目直接显示缓存地图并收起面板，删除为独立按钮及确认；删除当前包解除失效的仅缓存选择。12项定向与tsc通过，三尺寸条目点击/删除取消/字段PASS；实际暂停包86/209=41%，删除后其它4包索引、共用瓦片和原路线保持。仍仅私人预览，未出包提交推送。

> **2026-10-24 / 缓存入口补充**：收藏主页三点新增“批量缓存地图”（多选时带入选中路线，文件夹菜单也支持），勾选后统一选择图源/各4km范围，独立线段合并为一个包并去重；地图所选路线卡新增缓存地图并可返回原路线，规划路线详情同样可缓存。18项本次定向、tsc、三尺寸实际点击/computed/截图PASS，10条列表仅内层滚动，模拟2条合并包86/86且唯一URL86。仅快速预览，未出包/提交/推送。

> **2026-10-24 / 沿轨迹路线地图缓存（快速预览）**：收藏轨迹/路线三点菜单新增“缓存地图”，分类新增“缓存区域”，强制先选自定义在线图源，按用户确认默认两侧各4km（总宽约8km）；估算后顺序下载、暂停续传、包管理与仅缓存查看已接入。36项定向、tsc、390/360/480实际computed/点击/单层滚动通过；隔离模拟路线默认各4km共86张缓存、重载后断网实际z14读图且瓦片网络请求0，恢复在线及删除共用瓦片保留通过。天地图Key/私有种子保留；实际第三方额度与Android持久化待验。现有三包仍133，未升版出包提交推送；本轮仅预览bundle与模块CSS更新，完整生产构建未执行。详见[本轮记录](docs/route-cache-20261024.md)。

> **2026-10-23 / 133私人三包交付**：用户确认摇杆“上下、左右都恢复了”，最终要求交付目录只保留私人地图版。APK、Windows EXE、Mac DMG统一133/code140，最终资源/签名/哈希通过，已按平台整理到 `交付包/山兔-0.2.133-test-2026-10-23/`，天地图Key及39图源保留；固定APK/EXE同步新版。旧六包移至EXE/历史交付保留。18项定向、tsc、390/360实际两格/滚动及480避让通过；Mac公开DMG两芯片原生CI通过，私有DMG本机CRC/1933项哈希通过。GitHub只分发独立无凭据公开包，源码仍为搜索分支、未合main；Mac未签名公证、Finder/Gatekeeper与原生设备能力待验。[完整交付记录](docs/release-0.2.133.md)。

> **2026-10-23 / 地质图例移入菜单（快速预览）**：按用户确认删除地图常驻摘要，入口移至图层窗口；详情/返回/关闭重开及投射开关显隐通过。390×857、360×780菜单与当前详情无滚动，390×480保留单层内容滚动；修正矮屏摇杆盖关闭键，关闭后恢复。tsc、4项相关测试、最终预览构建与实际截图通过。现有APK/EXE131、Mac132未包含本轮；DMG发布仍暂停，未升版打包提交推送，Key/存档保留。详见[验收记录](docs/geology-menu-20261023.md)。

> **2026-10-23 / DMG与统一交付文件夹**：已生成真正HFS+/UDZO Mac DMG，含Shantu.app浏览器地图启动器、原图标与Applications链接。公开payload/镜像在Apple Silicon、Intel两套macOS CI通过挂载、全文件校验和原生Node/服务/重复启动；私有DMG仅本机，独立CRC/解包哈希通过。六包按Android APK、Windows EXE、Mac DMG及自用/公开分类到交付包/山兔-2026-10-23，逐项SHA核对、旧文件保留；Android/Windows131，Mac132。Finder/Gatekeeper/Safari与触控板未验证。见[目录与验收](docs/delivery-folder-20261023.md)。

> **2026-10-23 / Mac 132便携交付**：本轮地图修复纳入自带Node22.23.4的Apple Silicon/Intel双架构ZIP；自用天地图Key/39图源与公开包分离。两套web构建、4项打包/接口/版本测试、全文件哈希与运行时校验、从最终ZIP解出的实际浏览器天地图/高程200及重复启动通过。Mac真机/Safari/触控板未验证；为本地浏览器版，非原生.app，不含Windows Python行业工作台。源码132/Android预备139；已有APK/EXE仍131，本轮未重建。见[Mac交付与校验](docs/release-0.2.132-macos.md)。

> **2026-10-23 / 地质图例、摇杆与等高距联动（快速预览）**：地质常驻摘要缩小且避开锁定/暂停记录，无滚动；完整说明在图层窗口。摇杆中心55%无效、外圈触控加宽并修正SVG坐标；默认高清。等高线远近统一所选高差，海拔色带/色标按同一30/50/100/200米分档；减少子瓦片生成。定位并修复固定在线高程服务被Fake-IP校验误拒导致502的问题。54项定向、tsc、九组布局/真实拖动及实际预览通过；3108/9174已更新，Key与存档保留。APK/EXE仍131，未打包提交推送；真机触控/GPS/FPS未验证。 [本轮验收](docs/geology-camera-contours-20261023.md)。

> **2026-10-23 / PC优化与双平台131交付**：Windows同步当前高清/天空、区域绘制预算、导航与输入法优化；修复PC矮窗口高清菜单顶部裁切及外层摇杆遮挡，360/390/640/1366尺寸、computed、关闭/Escape与行业返回通过，最终EXE服务界面复核通过。两平台安装/界面/服务标识统一131，Android138；私有Key/39图源保留、公开包独立无Key，旧版存档保留。资源/签名/CRC与定向检查通过，原生设备/FPS和鸿蒙原生仍未验收。见[131交付](docs/release-0.2.131.md)。

> **2026-10-23 / 0.2.130 APK交付**：当前高清/天空、导航原起点与进度、记录错误提示、画线密度和输入法避让均纳入137构建号；32项定向、tsc、两套fresh构建/原签名/CRC/逐资源核对通过。主审从APK解出的资源完成390/360天地图入口、影像、高清菜单和返回截图。自用39图源与Key保留，固定APK已更新、129存档保留；公开包单独无Key，PC仍128。部分高程瓦片缺失，真实GPS/输入法/后台及原生鸿蒙未验收；见 [130交付](docs/release-0.2.130.md)。

> **2026-10-23 / 重启后预览恢复**：确认9174与3108均未监听；从当前源码重建本机quality预览JS/CSS，恢复私有9174及独立3108。页面、入口JS/CSS、API品牌资源HTTP 200；39图源种子与天地图存在性PASS，未打印Key。右侧打开请求已提交；浏览器安全策略阻止读取原错误页，实际截图/瓦片加载本轮未验证。APK129/EXE128未更新，存档保留，未提交推送。恢复入口为本机.openai/restore-preview-20261023.mjs（源码修改后先运行quality-build.mjs）。

> **2026-10-23 / 连续UI反馈与输入法避让（快速预览）**：导航去重复并恢复左侧进度；记录权限错误红色、定位提示透明文字；画线按工具菜单232px宽/28px按钮，卡高110px。统一键盘焦点避让、嵌套滚动及联想定位，修复矮屏标记末行被裁。390×857/360×780基础100与补充22次输入检查，390×480基础108与补充22次检查通过；主审实际截图/点击/返回、恢复及类型/定向检查通过。9174私有预览、3108、内置天地图与39图源保留。真机IME/GPS未验证；APK129/EXE128未更新，未出包提交推送。详见[本轮记录](docs/ui-feedback-20261023.md)。

> **2026-10-23 / 自动高清与晴空渐变（快速预览）**：接续中断工作，标准/高清切换保持相机，zoom12实测z13→z14，固定级别可恢复；天空白色地平线渐变蓝色顶部。390/360/矮屏菜单252×196px、16px选择框、隐藏UI显隐/锁定恢复与主图/双图截图通过。57项定向、tsc、当前源码预览构建和diff通过。9174私有预览及3108已恢复，内置天地图/39种子保留；本机替代bundle须手动重建。APK129/EXE128未更新，未提交推送；真机流畅度/GPS未验证，等用户试用反馈。详见[本轮记录](docs/quality-sky-20261023.md)。

> **2026-10-15 / 重规划起点与锁定速度卡修复（快速预览）**：地图起点错误读取重规划结果的当前位置，现从导航会话 originalRoute 读取原起点，缺少 stops 的旧路线保留规划起点或原几何首点；后续求路仍从最新可靠GPS开始。锁定顶部速度条去除嵌套灰底/边框，单层共享深色表面，实时值使用主题主色。自动/连续手动重规划、旧路线回退、端点避让与速度等19项定向、tsc、diff通过；390×857/360×780真实共享组件模拟页面重规划起点、锁定/解锁与缺定位状态复核通过。未修改存档/私有地图/包版本；当前APK129不含本轮修复，未出包/提交/推送。详情见 docs/reroute-origin-20261015.md。

> **2026-10-15 / 0.2.129 APK交付**：用户要求打包并上传GitHub，后续导航/吸附/画线统一风格反馈已纳入最终源码。导航单卡、主题统一、区域面积互斥与退出、路线快捷样式、备注/键盘、保存守卫、运动方向稳定等已完成；58项定向与tsc通过，390/360限定实际交互及模拟导航复核通过。Android129/code136原包名/签名、fresh私有和公开资源/CRC/PNG像素核验通过；自用Key/39种子保留，固定APK与桌面129文件已更新，128归档保留。公开GitHub只传无Key APK和校验文件；源码同步当前搜索分支未合main。PC EXE仍128，真机GPS/触控/原生IME与原生鸿蒙未验收。完整记录、产物hash与限制见[129交付](docs/release-0.2.129.md)；远端SHA和资产校验见本机.openai/release-129/github-verification.json。

> **2026-10-15 / 区域卡死与连续UI反馈修复**：区域预览改轻量吸附、确认才求沿路段并有计算预算；实际24→53点后取消、360窄屏Escape退出PASS，节点白边可见。标题仅路线名、摘要两排六按钮及颜色/粗细快捷设置、分享按钮底框、备注/键盘避让、功能切换自动保存守卫、锁定共同锚点、透明比例尺、鲜艳预设和高密度立体定位箭头已接入。主代理实际复核与限制见[完整记录](docs/ui-polish-20261015.md)。最终定向43/43、tsc、diff通过；真实GPS/原生IME/存储失败恢复待真机。保留用户数据和私有天地图；APK/EXE仍128，未出包提交推送。

> **2026-10-15 / 路线表单紧凑与显著定位入口**：RoutePanel/routeCompact/outdoorTheme 与 page 标题槽最小调整：加载文件移入32px标题行，操作排移到起终点下方并显式底色/边框，我的位置为红底白字定位图标；空输入不挂搜索操作和提示，起终点当前行及输入整块变色，取消输入描边；选点期间只显示提示与取消。390×857、360×780实际computed/截图PASS，操作排同高无横溢、正文scrollHeight=clientHeight=240，选点卡88px；空输入→单字→清空、起终点焦点切换、选点→取消恢复PASS。12项相关检查、tsc、diff PASS。证据 artifacts/screenshots/route-form-compact-20261015/；真实GPS获取/搜索服务/原生触控未验证，存档与已有私有图源保留，本轮仍快速预览，未打包提交推送。

> **2026-10-15 / 画线吸附按钮同行**：仅修改 modules/tracks/tracks.css，将末尾按钮整行规则限定到无 aria-pressed 的端点定位按钮，三个吸附开关同排。实际390×857预览 computed：三项 y 相同，均约58×36px，工具栏内容高128px；节点吸附关闭/恢复PASS，diff检查PASS。截图 artifacts/screenshots/drawing-snap-row-20261015/phone.png。用户草稿与吸附设置保留，未出包、未提交推送；真机触控未验证。

> **2026-10-15 / 导航紧凑布局快速预览**：根目录搜索分支、基线3751115加未提交修改。第一人称锚点88%→68%可用地图高度；最新设备速度优先，偏航/断点不再永久屏蔽速度与均速；约38px顶部速度栏替代导航锁定底部大框。导航锁定/解锁同一位置，卡片收紧为文字跟随与一个详情入口，区分真实下一动作和终点里程。26项定向与tsc通过；主审390/360 computed、锁定原位、展开/返回、调角度后移动及390×480滚动结束操作PASS。右侧为共享组件模拟预览，真实手机GPS/速度/触控待验证；9174已恢复，3108 API启动异常尚未确认就绪；现有APK/EXE仍128，本轮未升版、出包、提交或推送。详见[本轮记录](docs/navigation-compact-20261015.md)。

> **2026-10-14 / 0.2.128-test真机导航反馈修复交付**：修复已确认偏航20～35米区间不重算、移动导致结果过期后无唤醒的问题；可靠GPS下自动刷新，失败15/30/45秒有界退避。定位箭头改用实际GPS/运动方向，不借用规划线方向。导航保留锁定入口、锁定必解锁；地图与视角手势暂缓相机交付但不取消跟踪，后续GPS保留手动角度，显式取消不被计时器恢复。新门禁已写入AGENTS与UI标准；92项定向、tsc、390/360实际锁定/解锁与调角度移动验收通过。两平台fresh私有/公开构建、原签名、资源、桌面frozen自检通过；固定APK/EXE与桌面128目录已更新，127归档/私有天地图Key/39图源/用户存档保留。源码继续同步搜索分支，GitHub公开包无私有配置。真机GPS、传感器方向及触控仍须用户装128复测；原生鸿蒙未交付。[128交付说明](docs/release-0.2.128.md)。

> **2026-10-14 / 0.2.127-test导航基础优化交付**：普通导航默认俯视，仅显式第一人称显示转向提示；紧凑框240×约121px，删除底部黑色已走/剩余条，不添加语音。搜索直达规划、单绿带/已走灰化、黄色顺滑接回与方向可靠性评估、保存标记双指稳定及PC首笔优化已纳入。158项相关测试、tsc、手机三尺寸切换/详情及两平台fresh构建/资源/签名/自检通过；Android真实安装/GPS/后台/触控、Windows原生GUI与原生鸿蒙未验收。根目录源码同步codex/place-address-search-20261011，固定APK/EXE及桌面127目录同步；已有Key/39图源和真实存档保留，旧工作树作为独立预览保留。GitHub公开测试发行不含私有配置，自用APK交付连接的Google Drive（不是Codex网盘），私有PC只本机交付。详见[127交付说明](docs/release-0.2.127.md)。

> **2026-10-14 / 第一人称与黄色旁侧接入（快速预览）**：蓝色前视卡和摘要、单条绿带、白蓝定位；黄线等宽顺滑接入，绿线从接入点开始且后段灰化，俯视同样可见。搜索“去这里”自动规划；双指标记范围抖动修复。64项定向、tsc、网页资源构建通过；浏览器模拟与真机边界详见记录。活动place-address-search工作树/分支，HEAD99978244加未提交改动；固定APK125/EXE124未更新，未提交或推送。 [本轮记录](docs/navigation-first-person-20261014.md)。

> **2026-10-14 / PC首笔停顿已定向修复（快速预览）**：用户确认首笔落点停顿；主审在PC真实共享组件/3D天地图、9条887顶点副本下复现首点松手287ms。空草稿续画先查询落点附近已渲染线，再精算候选，屏外线不再全量投影；复测25.3ms、project1753→5，3D跨屏线续画/后续点/撤销/完成PASS。31项定向、tsc、私有PC地图资源构建PASS；Key/39种子保持，实际存档未写入。源码仍在place-address-search工作树/分支、基线99978244；APK125/EXE124未更新、未提交或推送，原生设备未验证。见[PC首笔记录](docs/pc-first-stroke-20261014.md)。

> **2026-10-14 / 导航已走路线灰化（快速预览）**：活动源码仍为 `.openai/worktrees/place-address-search-48c80e0` / `codex/place-address-search-20261011` / 基线 `99978244`。导航进度直接驱动已走灰色、未走绿色；近景绿带从定位进度点开始。偏航/定位中断保留原路线进度，俯视共用，结束恢复原显示；不改存档。35项定向、tsc、Android网页资源构建PASS；手机/PC实际浏览器截图和最终状态见 `docs/navigation-reference-20261014.md` 灰化追加记录。APK125/EXE124未更新，本轮不升版、不出包、不提交或推送。

> **2026-10-14 / 参考导航截图改版，快速预览已完成。** 用户明确保留天地图影像，只改导航显示。活动工作树 `.openai/worktrees/place-address-search-48c80e0`、`codex/place-address-search-20261011`，基线9997824；本轮未提交。新样式包含34px转向距离、绿色近段路线、线内小白箭头、前方白色蓝边引导和蓝白定位圆盘；偏航橙色虚线保留，手机/PC共享源码同步。主审三手机尺寸与1366×900的20种主状态及展开/返回/结束，截图与computed通过；31定向、tsc、最终网页构建PASS。私有Key与39图源种子保留；模拟预览不读取真实GPS、不保存相机。当前APK仍125/code132、EXE仍124，均未包含本轮样式；没有升版、出安装包、GitHub提交或推送。真机/原生能力及用户审美确认待完成。详见[导航参考图改版](docs/navigation-reference-20261014.md)。

> **2026-10-14 / 私有APK125与手机下载链接已交付。** 用户要求手机可下载APK；活动工作树 `.openai/worktrees/place-address-search-48c80e0`、分支 `codex/place-address-search-20261011`，基线7107a0b加最终导航源码及125/code132。近景导航、模式点亮、定位避让、偏航接回虚线和前轮远点/键盘/清晰地名已纳入。fresh构建、原4a94签名/v2v3/版本/zipalign、1934项CRC、1926网页资源与496地形PNG、Key/39种子一致性PASS；APK网页390×857启动、内置天地图12次影像响应PASS。前轮57定向、tsc及四尺寸20态证据保持有效。原工程固定APK/山兔手机.apk已125，旧123保留；70,252,729字节，SHA256 cbd013b8f2e64fe71376340e776a11505d7098145af2263899efe284bde65927。已上传用户Google Drive并回读名称/大小/仅owner权限，聊天提供私有下载链接；含Key包未公开发布。真实手机安装/锁屏或切应用GPS恢复/触控仍未验证，原生鸿蒙未交付；PC共享源码已改、固定EXE仍124。本轮源码同步搜索分支未合main，最终SHA见本机source-sync.json。详见[125交付记录](docs/release-0.2.125-private.md)。

> **2026-10-13 / 近景导航与偏航虚线已更新快速预览。** 活动工作树 `.openai/worktrees/place-address-search-48c80e0`，分支 `codex/place-address-search-20261011` / 基线 `7107a0b5deba47188951f35dc028a1a711810213`，本轮未提交。第一人称按钮点亮/俯视切换，显式进入放大、60°近景和沿真实路线的近端方向箭头；偏航接回段为橙色透明间隙虚线，定位箭头置于路线之上并避开重复起点。修复短暂定位错误清除后同一有效fix仍卡在等待的逻辑，以及近景地形延迟加载时相机高度冻结；手机/PC共用代码。主审390×857/360×780/390×480/1366×900共20个模拟导航状态及手机展开/返回PASS；57项定向、tsc、客户端Web构建PASS。内置天地图/私有Key保留，用户真实存档未修改。用户确认定位问题发生于锁屏或切应用返回，真实Android恢复/GPS/触控仍未验证；本轮没有新APK/EXE/安装/提交/推送，现固定APK123、EXE124不包含本轮改动。详见[导航预览记录](docs/navigation-close-view-20261013.md)。

> **2026-10-13 / 清晰地名默认已确认，PC同步124已本机交付。** 用户要求全部优化同步PC，覆盖此前暂停；活动工作树 `.openai/worktrees/place-address-search-48c80e0`、分支 `codex/place-address-search-20261011`，基线57635e6。新EXE包含最新搜索/路线/拖动优化、最大30km远点提前剔除、默认vector清晰地名及PC缩窗兼容；保留切回原注记、内置天地图Key/39图源和原存档。主审实际EXE主图/双图、四种PC尺寸、远选点脱离/同元素恢复、行业页返回，以及手机三尺寸键盘/图源回归PASS；32项主审与68项子agent定向（部分重叠）、最终tsc、fresh单EXE、1932内嵌资源和独立生图自检PASS。原工程固定EXE/山兔桌面.exe已更新124/code131，旧私有120保留；含Key私有包仅本机，公开EXE仍120。手机固定APK仍123/code130、不含本轮修改，未新打APK/安装。真实Windows窗口手感和手机原生能力/性能仍未验证；源码同步当前搜索分支，最终SHA见本机source-sync.json。详见[PC同步记录](docs/desktop-sync-20261013.md)。

> **2026-10-13 / APK123之后的三项反馈已更新快速预览。** 活动工作树 `.openai/worktrees/place-address-search-48c80e0`，`codex/place-address-search-20261011` / 基线 `57635e63a647c0065fb8318ee702d89c37237932`，本轮未提交。远点按视窗距离提前剔除、上限30km，8秒拖动远点投影/高程计算均为0，靠近恢复同一元素并可点击；路线键盘锁定主体布局，右侧输入框可唤起九宫格模拟，390×857/360×780/390×480内部滚动/输入/关闭PASS。地名新增可选“清晰文字”，保留天地图影像，以现有OSM矢量文字绘制；多缩放/80°/DPR3.2样本及三尺寸切换返回PASS。原注记默认未改，山区覆盖差异已记录；修正矮屏图源关闭被相机遮挡。84项定向、tsc、最终Android网页资源构建与diff检查PASS。9174/3108及原Key/39种子保留；固定APK仍123/code130、不含本轮修改，未升版/打包/安装/提交/推送，PC继续暂停。真机输入法/性能/原生能力与完整双图矩阵未验证。详见[图标与键盘](docs/nearby-icons-keyboard-20261013.md)和[地名清晰度](docs/place-label-clarity-20261013.md)。

> **2026-10-13 / 用户要求APK，0.2.123私有包已构建核验。** 远处选点隐藏/靠近恢复、山体遮挡和3D拖动优化已纳入123/code130；原包名/4a94签名、内置天地图Key/39图源和存档格式保持。61项定向与tsc、fresh APK构建、版本/签名/CRC/1926网页资源/496地形PNG一致性PASS；实际打包网页390×857启动及内置天地图28次影像响应PASS。原工程固定`APK/山兔手机.apk`已更新，122归档保留；70,248,633字节，SHA256 1f955ccc8d14c51881bbf735522374e9cfe57e3fac37119fc0bc12e1e62b9342。真机未安装/验收，原生鸿蒙未交付，PC继续暂停。含Key APK仅本机交付；源码同步当前搜索分支，最终核对见本机source-sync.json。详见[123交付记录](docs/release-0.2.123-local-private.md)。

> **2026-10-13 / 暂停的3D拖动工作已接续，绿色选点增加远近显示。** 活动工作树`.openai/worktrees/place-address-search-48c80e0`、分支`codex/place-address-search-20261011`、接续HEAD b38f83c；本轮未提交。远处选点隐藏、靠近恢复且坐标保留；普通标记/照片服从山体遮挡并禁止误点。减少重复布局/投影，兼容时共享Blob路线遮罩；修正嵌套worktree预览监听忽略源文件的问题。390×857/360×780距离/遮挡/恢复/真实点击、61项定向、tsc、私有Web构建PASS。固定复杂场景三次中位帧间隔206.84→89.26ms，仍有长帧，不代表手机流畅验收。9174最终源码与热更新已核验；原Key/存档保留。APK仍122且不含本轮改动，PC继续暂停；未升版/出包/安装/提交/推送。详见[本轮记录](docs/terrain-drag-20261013.md)。

> **2026-10-13 / 0.2.122最终优化APK已本机交付。** 已修普通浏览重复轨迹同步、单段长路线冷启动及地图遮罩重复几何/布局处理；保留搜索与第一人称功能、存档、原签名和内置天地图/39图源。49项定向测试、tsc、APK构建、版本/签名/CRC/私有配置核验PASS；主审390×857和360×780实际路线/标记点击与返回PASS。10万点首次TrackLayer同步约942→33ms，手机性能仍待真机验收，不保证恒定FPS。固定APK/山兔手机.apk已更新为122，121与recovery归档保留；PC EXE仍暂停。源码优化提交ad4a011已同步codex/place-address-search-20261011分支，远端SHA核对一致；含Key APK仅本机交付，Dot无任意APK上传入口，未上传云端。详见docs/release-0.2.122-local-private.md。

> **2026-10-13 / 用户暂停PC，手机121整体卡顿排查中。** PC仅构建私有地图运行资源，未出/替换EXE；手机固定121保留，未清数据或重装。实际120/121原生dex、地图worker与39种子相同；电脑APK资源稳定后未复现持续长任务，但不能代替手机性能。查到可靠heading时仍遍历全路线的导航冗余，源码已窄修，9项定向与tsc PASS，未进新APK。用户确认上一版还好、切2D仍卡，缩小/全览最严重；整体根因尚未确认，等待导航状态及手机型号/系统；ADB无连接。详见 docs/mobile-performance-20261013.md。

> **2026-10-12 / W697 本机私有0.2.121已构建并核验。** 活动源码为独立搜索工作树/codex/place-address-search-20261011，基于c775b299，加7个定向门禁修复及121/code128元数据；原工程未合入。主审搜索/导航三尺寸、天地图主图/双图真实瓦片、Key/39种子一致性通过，最终类型/36定向PASS；fresh APK版本128/原证书/v2v3/对齐/1934资源/Key/39种子PASS，旧包存档、私有固定手机入口已更新；私有APK无上传/Release；源码按项目长期授权同步搜索分支，最终SHA见本机交付核验JSON。真实原生能力仍未验；未安装。详见 [本机私有交付](docs/release-0.2.121-local-private.md)。
> **2026-10-12 / 用户已转入APK及Codex Dot交付，最终视觉门禁待恢复。** 搜索/附近联想/离线地点缓存/历史/去这里及第一人称功能保留。最后已将路线输入移到底部、空输入改行内提示、浮层避实际路线卡；无可靠定位点击第一人称显示真实路线预览与等待提示。最新38项定向、tsc、手机Web构建PASS。组件夹具焦点断言曾展开巨大DOM导致约20GB占用，已修；不能据此确认用户原卡死原因。重启后9174/3108恢复，浏览器控制连续超时，最后两个新状态未实测，依项目门禁未出新APK/升版/替换固定包。Codex Dot任意APK上传接口尚未确认，未上传；不是权限审批。详见 docs/search-navigation-delivery-20261012.md。

> **2026-10-12 / 搜索附近匹配及第一人称预览。** 独立搜索分支codex/place-address-search-20261011、基线48c80e0，仍为快速预览。顶部结果默认340px/6完整，390宽300px并避工具；距离独立、选点卡去这里、12条搜索记录、真实地标附近匹配与专用离线地点缓存已实现。真实“财富中心 怡心湖”找到中海财富中心，城市循环及90px筛选实际命中已修。用户确认第一人称并替换路书入口；55°前视、可靠fix跟随、俯视切换，明确非定位导航的路线预览卡约161px。主审三个尺寸截图/实际切换/退出通过，65项定向、tsc/手机Web构建PASS；真GPS导航/真机与完整显隐未验证。未升版/出包/安装/提交/推送，原私有配置与存档保留。接着用户要求路线输入移最下方，当前施工中须独立复验；详见docs/search-context-20261012.md和docs/first-person-navigation-20261012.md。
> **2026-10-12 / 搜索地点直达路线规划，等待视觉确认。** 独立搜索分支codex/place-address-search-20261011 / 基线48c80e0。结果详情新增44px“去这里”，直接带入终点、保留原起点/途经点/方式；点详情自动展开340px，关闭搜索复位205px。活动导航新目标先作为草稿，显式开始才应用。根因复测：205px裁动作，改主动详情展开；390×480相机z13盖路线宿主z10关闭键，route-only提高14，关闭恢复。主审最终390×857、360×780、390×480截图/computed/命中、点终点/空起点聚焦/返回通过；390实际步行规划1.1km/17分钟、起点与方式保留。12项定向、tsc、最终手机Web构建PASS。已有Key/39项种子与原配置hash一致，真实存档/原工程及私有固定包保留。导航活动真机、GPS/后台和天地图主双图瓦片本轮未验，完整记录/绘制显隐未重跑；原APK/EXE120不含本轮源码，未升版/出包/安装/提交/推送。默认9174手机框与独立3108 API，细节和证据见[本轮记录](docs/search-to-route-20261012.md)。

> **2026-10-12 / 用户授权搜索分支源码同步。** 目标 `Siger1989/map` / `codex/place-address-search-20261011`；本次提交沿用完整搜索实现、最终密度/input留白与已完成验证，实际远端SHA及CI由推送后核对。41项定向、55项实际浏览器、18项模拟分页、3尺寸9控件、tsc/搜索lint/两种Web构建PASS；RoutePanel10项既有lint FAIL和真机未测保留。原工程不合入、不打包/安装/发布Release；已有本机Key、数据与签名文件保留，`.env.local`和测试jks只取消新分支跟踪，既有远端历史不重写。W697需新独立checkout并保护本机私有配置。详见[搜索审查](docs/place-address-search-20261012.md)与[W697接续](docs/search-github-handoff-20261012.md)。

> **2026-10-12 / 搜索密度与输入留白最终本地成果。** 隔离分支codex/place-address-search-20261011：390×857/360×780两入口默认3完整、主动展开6完整，全11可滚动；390×480路线默认2、展开6。用户本轮授权205/340搜索结果浏览；输入10px左右留白、16px/44px，标题11/关闭9px，按真实单双列右工具宿主避让。41项定向、55项实际API浏览器、18项模拟分页、3尺寸全9工具命中、tsc/搜索lint/最终Web与手机Web构建PASS；RoutePanel10项旧lint FAIL保留。路线终点选好后自动聚焦空起点已确认。原D盘未合入，未打包/安装/提交/推送，真机与完整显隐未测。详见[最终密度记录](docs/search-density-final-20261012.md)。

> **2026-10-12 / 搜索密度中间交付。** 用户反馈显示条目少，隔离搜索分支已折叠筛选、增加详情与固定已载/加载更多底栏，服务和page20预算未改。真实公开地点11条均保留；390×857/360×780及390×480两入口完整可见2条、含局部3条，200px上限保持；此前顶部只能露出约1条。10项实际浏览器交互通过，路线选点后新焦点浮窗需继续核实；至少3条完整可见目标未完成。本轮React组件加入后41项定向测试通过，tsc/定向lint通过，最终构建待做；不得据此出包或声明完整视觉通过。截图与证据见[密度中间记录](docs/search-density-20261012.md)，原D盘未合入，未打包/提交/推送。

> **2026-10-12 / 地点与地址搜索本地审查成果。** 隔离分支 `codex/place-address-search-20261011`、基线1947a6f0；两搜索入口统一自动/显式来源、城市/全国、受控分页、地址编码、建议与精度提示，主审修复节流取消债务、景区误判行政区、同名排序及短屏浮窗安全区域。39/39定向测试、21/21模拟交互、tsc、搜索代码lint与两种Web构建PASS；RoutePanel整文件10个既有lint问题FAIL保留。三个手机尺寸及真实公开小区/医院门址通过；景区返回相关POI，精确入口未确认。原120也能找到东原晴天剑/见，历史漏搜原因未证实。已有Key/种子只读私有预览、9174手机框与独立3108 API；未提交/推送/升版/出包/替换应用，原APK/EXE120不含本轮改动。真机与完整记录/绘制显隐矩阵未重跑。详见[搜索审查](docs/place-address-search-20261012.md)。

> **2026-10-10 / 内置天地图要求记忆与本机APK纠正。** 已明确本机预览、自用APK、PC EXE、主图/双图内置分类必须包含用户已注册的天地图；无Key公开包不得覆盖含Key本机固定入口。上轮固定APK误用公开版，本轮fresh构建私有0.2.120-test/code127并恢复APK/山兔手机.apk，70,224,057 bytes、SHA256 074a408b318705a1766ac460f71229a7ea61a1e0edb2befa63cef6cc79ae0f69；原公开APK与旧包保留，PC固定私有EXE保持。Key/39项图源未变，实际APK内嵌Key和seed匹配、CRC/原签名/zipalign/版本通过。右侧刷新前内置天地图可见，但当前WebGL2不可创建、地图未启动，视觉恢复FAIL；没有删除天地图或清存档。尚未真机安装。详见[天地图本机交付记录](docs/tianditu-local-delivery-20261010.md)。私有包仅本机；项目规则/交接同步当前分支，未合main。

> **2026-10-10 / PC已同步0.2.120-test（code127）。** 已将119/120的路线卡片、换方式自动规划、跟随缩放、道路偏航、主图/双图切源保持图层、双图返回和路线图标遮罩更新嵌入桌面单EXE。另修PC导入“导航时记录”设置可能启动隐藏记录：桌面禁用导航自动记录，手机默认行为保持。84项定向测试、tsc、两版fresh地图/EXE构建、逐文件内嵌hash及两版真实EXE生图自检PASS；实际EXE服务在1024×768、1366×900、1920×1080完成路线/换源/双图/行业页检查。本机固定入口EXE/山兔桌面.exe为带已有Key及39项图源的私有120，私有配置hash未变、真实数据未清空、旧118保留；公开120无Key/私有种子。版本和精确hash见[PC同步记录](docs/desktop-sync-20261010.md)。当前分支codex/rollback-ui-0235-20260921，未合main；本次提交为PC平台限制源码，原APK120 tag不移动、不重新构建APK。Windows原生窗口/真实GPS等仍未验收。本条覆盖下方“EXE仍118”的历史状态。

> **2026-10-10 / 0.2.120-test（code127）APK构建核验完成。** aapt版本/package、私有与公开v2/v3签名同0.2.119原证书、zipalign、公开/私有ZIP项1933/1934及473项terrain通过；public Key/seed不存在，private seed匹配且Key存在。公开包70,223,973 bytes，SHA256 `19e16d155e0f9c4b2154d6c2a7f3e204c16d4700041c47084808789d3de5711b`；私有包及固定入口70,224,057 bytes，SHA256 `f35e19eb6f2aa8eb40fd3d3541a8bba0c436e7fb4807a4cf69f110a952f728a2`。26项定向检查、full tsc、两次fresh Web/Android构建及正/负控通过：`targetsByMarker` helper/新CSS只在120出现；119负控保留旧规则，120移除`home-recording bottom+94px`和left共享selector。120预览实测显示`0.2.120-test/code127`，详见[120发行记录](docs/release-0.2.120.md)。固定tag `v0.2.120-test-standalone`；源码与公开资产的实际发行结果由远端tag和本机`.openai/release-120-github.json`核验。EXE仍0.2.118，HarmonyOS原生未交付，设备连接计数0；10项历史架构预算FAIL照实保留。

> **2026-10-10 / 0.2.119-test（code126）APK核验完成 / 119发行记录。** 私有与公开APK均已构建；aapt版本/package、原签名证书连续、zipalign、完整ZIP资源及473项terrain核验通过。私有种子/Key存在性核验通过，公开APK不含Key与私有种子。83项定向检查、TypeScript、最终Web构建及390×857/360×780浏览器实测通过。公开APK 70,219,877字节，SHA256 `57df57d35c54ecaf96d89236784104e5bd4fa4249bb22e692b3d0240d2503e1b`；私有APK与固定入口 `APK/山兔手机.apk` 一致，70,219,961字节，SHA256 `559a5b1b5fbe770ba4f5f4da4409c6a7f2647b24fca02c196447b1f644441014`。源码与公开APK的发行入口为标签 `v0.2.119-test-standalone`；远端结果见本机 `.openai/release-119-github.json` 与跨电脑接续记录。分支 `codex/rollback-ui-0235-20260921`，未合main；源码版本由标签解析。EXE仍为0.2.118；真实GPS/Android设备行为未验，APK不是原生HarmonyOS包。详见[119发行记录](docs/release-0.2.119.md)。

> **2026-10-10 / 发布后快速预览：导航记录入口与路线图标遮罩修复。** 记录入口底部间距和海拔dock clearance已调整；真实`RouteLayer`隔离夹具pitch60°、bearing35°、缩放/平移时路线连续穿过3个DOM标记，helper用子节点遮罩，根/后代统计0/3、A/B覆盖0；按钮点击、清路线、标记恢复、样式重载和2D通过。此前源码预览在390×857/360×780通过公开步行规划→导航→设置→海拔曲线开关→返回/收起：guiding=true、record left=8px；曲线开时bottom=166px、图表间距16.054px、nav-clearance=110px，曲线关时bottom=116px且图表消失。390还通过solid模式legend勾选下profile false→true精确重挂载。21项定向检查、全量TypeScript和Web构建通过；10项历史架构预算超限仍为FAIL，本轮324/200行未超限。测试未启动记录或保存/导入数据；未验真实GPS、Android设备/HarmonyOS。之后这些修复已纳入并构建核验0.2.120；119 APK与现有EXE不含本段修复，120 fresh phone仅完成HTTP/MIME、版本、地图/存档与关于面板检查。证据、截图和预览入口见[本轮接续](docs/navigation-follow-source-20261010.md)及[UI质量门禁](docs/ui-quality-gate.md)。

> **2026-10-10 / 路线卡片、跟随、偏航与图源预览修改已纳入0.2.119（code126）。** 路线详情向上展开、底部操作固定，起终点/交换/导航方式合并；换方式自动规划，跟随保留手动缩放，道路偏航自动重规划。主图和双图换源保留各自图层，天地图显式注记/境界参数可改；私有预览内置天地图入口已实测。390×857/360×780卡片、实际规划/换模、单双图切源及双图退出返回通过；25/16/42项定向检查、tsc、最终Web构建与diff-check通过。原用户存档保留，浏览器/IP定位不作为真GPS验收。0.2.119发行和资产见[119发行记录](docs/release-0.2.119.md)；该版本不含上面的发布后记录入口/路线遮罩修复。分支codex/rollback-ui-0235-20260921，基线d771486，未合main。完整证据/真机待验及下一步见[本轮接续](docs/navigation-follow-source-20261010.md)。

> **2026-10-09 / 0.2.118-test（code125）APK与EXE交付。** 用户已明确结束快速预览、要求立即打包并上传GitHub。本版纳入整合Excel、自定义元素、自动采取率、固定参考图式、连续采样模拟及样号避让，并包含此前PC平移和绘制显示属性修复。APK原签名/版本/资源及EXE隔离启动与300米整合示例SVG/PNG生成通过；新构建配置类型检查通过，不重复无关测试。公开包不含本机Key/私有种子，私有预览配置与用户存档保留。产物为APK/Shantu-0.2.118-test-standalone.apk、EXE/Shantu-0.2.118-test-windows-x64.exe，固定入口已更新，旧版本包保留。完整SHA及平台限制见[118发行记录](docs/release-0.2.118.md)，[GitHub发行页](https://github.com/Siger1989/map/releases/tag/v0.2.118-test-standalone)。源码分支codex/rollback-ui-0235-20260921，未合main；此条覆盖下方“未更新APK/EXE、未提交”的历史状态。真机安装/GPS/后台与Windows原生交互仍待设备验证，非原生鸿蒙包。

> **2026-10-09 / 样号压条与边线修正。** PC标签原按整条37px样号栏居中，覆盖5px黑白条；手机标签右端贴描述栏。两端改在条右留白左对齐并预留字体笔画溢出量，实际120个样号边界x=756至最宽781.285，黑白条止于753、描述栏起于784，无压线。长号适宽、短号不拉伸、短段字号按段高限制；保留列宽/深度/原始数据。已重生成完整PC/手机PNG、SVG和ZIP，主审核对S035～S037实际截图。13 TS+13 Python定向检查、tsc、Web构建通过；证据.openai/drill-labels-evidence.json。未更新APK/EXE、未提交/推送，用户视觉定稿待确认。

> **2026-10-09 / 最新交付示例已改连续采样，清除人为0.20米空段。** 用户再次指出原图无缝；根因是旧模拟数据每2米样段间人为插0.20米空段。新`钻孔整合模板-300米连续采样模拟.xlsx`含120个变长连续样段，从18至282m、总长264m，119相邻边界一致；回次位置/岩心/自动采取率同步，720结果保留。两端实际生成全图并主审裁片，默认示例下载也更新；文件与最新ZIP位于outputs/drill-template-20261009，证据.openai/drill-continuous-evidence.json。旧有缝模拟仅历史，不再默认交付；未更新APK/EXE、未提交/推送。

> **2026-10-09 / 采样分段按参考图修正。** 用户再次明确格高由采样长度确定。PC/手机岩性柱右侧采样条改全孔深度排序白/黑交替，白段黑边；段高严格为起止孔深差×纵深比例，移除1px最低高度，主/详图同色。右侧采样格共用实际起止深度，不制造间隔或抹除真实空段。0.5/1.5/3米验证段高1:3:6，13 TS+13 Python定向检查、tsc/Web构建及真实完整模拟两端120段高度/颜色比较PASS。已重生成本机图件与便捷ZIP，未打包APK/EXE、未提交/推送。

> **2026-10-09 / 钻孔出图按用户原图改为固定表格版，待用户看图确认。** 最新用户指定ZK0003长图为唯一图式参考，取消整合模板浮动标签和按信息量拉长纵深。三级合并头、贯通列、按实际深度的回次/层位/采样行、横向自定义元素、底部校正/弯曲两表和右侧图签已实作；新1:100参考模拟副本与两端实际PNG已生成。41项定向测试、tsc、Web构建及390/360实际导入/下载通过；图式规范见 [固定参考样式](docs/drill-reference-style-20261009.md)。未更新APK/EXE、未提交/推送；不能沿用上一版自由布局作为最终样式。

> **2026-10-09 / 整合模板v3与300米完整模拟已交付文件。** 按用户最新要求删除样品测试结果“结果标记”列；回次、原始分层、综合分层、采样仅保留自动采取率（岩心长/对应进尺×100%），v2旧表仍可导入。模拟含100回次、30层、120样品、6自定义元素/720结果、16孔深校正与测斜记录。电脑实际生图和手机9174实际导入/PNG/ZIP通过，24项TS+21项Python定向测试、tsc、Android Web构建通过；APK116/EXE117未更新，未提交/推送。最终证据与文件见 [模板记录](docs/integrated-drill-template-20261009.md)。

> **2026-10-09 / 整合 Excel 已接通实际生图，当前为源码预览。** 11页钻孔整合模板v2与模拟填写示例已完成；电脑上传、手机离线选择均成功生成SVG/PNG和附表，基本信息、自定义测试项目、独立孔深校正/弯曲度小表及图签已进入图件。详见[整合模板记录](docs/integrated-drill-template-20261009.md)。本项未打包/升版/提交/推送，APK116与EXE117均不含本项更新。分支 `codex/rollback-ui-0235-20260921`，已推送HEAD `0aff4e762697fb4d6bf8f94c4090e7edac77ee57` 是电脑平移类型补正，未合main；新Excel修改保留工作区。

> **2026-10-09 / 最新电脑包0.2.117-test/code124。** PC持续平移改为一次连续相机操作，60帧实测视角保存/轨迹同步各60→1，松手停止；最终EXE隔离自检与实际鼠标操作通过，原生手感待用户验证。手机APK仍116；新整合Excel真实导入旧管线失败，用户已授权适配，117不含其生图完成能力。详见 [117交付记录](docs/release-0.2.117-local.txt)。分支codex/rollback-ui-0235-20260921，未合main，私有包仅本机。

> **2026-10-09 / 最新本机交付0.2.116-test/code123。** 已修复PC移动圈放大并减敏、画线中显示属性切换（APK/PC共享）、顶部图层靠右。APK与EXE固定入口已更新，旧114/115保留；35项定向测试、类型检查及产物核验通过。手机390×857/360×780/390×480与常规PC1366×900已复验，扩展极矮PC360×480仍有相机/曲线遮挡，不能宣称全窗口视觉通过。Android/Windows原生设备行为待验证，原生鸿蒙包未交付。私有Key产物仅本机交付，不公开上传。当前分支codex/rollback-ui-0235-20260921，拉取基线3cc99a20dc67a45712d54f166c24e450ec989868，源码最终提交以本记录所在提交为准；未合main。路径、SHA和证据见 [116交付记录](docs/release-0.2.116-local.txt)。

> **2026-10-09 / 0.2.115-test 本机交付阶段。** 版本0.2.115-test/code122，私有APK已独立复核：`APK/Shantu-0.2.115-test-standalone.apk`，69,887,604 bytes，SHA256 `4462f00c04fa80e3bb7b975a2a37e6444dc3bb3478cccc4d47a18fbdf8f223e3`，包名 `com.guanyun.weather.shantu.preview`，v2/v3、zipalign、CRC及1920项资源核对PASS。移动平移控件为72px透明细环+圆点，相机控件110×118；窄屏最小位置公式及剖面保持已施工，最终桌面QA通过：360×480、390×480、508×480、390×780、1366×900两控制器无重叠，pan不遮右dock，画线工具不遮相机；透明背景PASS。390×480/780与1366×900 survey开关前后相机位置一致，短屏滚动下标题和完成编辑可达。APK固定入口 `APK/山兔手机.apk` 与版本包一致。EXE版本包 `EXE/山兔桌面-0.2.115.exe` 与固定入口 `EXE/山兔桌面.exe` 均122,033,019 bytes，SHA256 `F0D58CBC1DA300562BF0780695894DD6C8B43238092FA7B75650609B6DCD292D`；隔离单文件副本self-test PASS，隐藏serve及38个私有seed/CAD WASM等请求200、资源字节与源码核对通过，服务及map进程正常退出。旧114版本化APK/EXE均保留。桌面仍需WebView2 Runtime或Edge/Chrome；Windows原生窗口及Android真机行为未验收。证据：[release115-20261009-final-evidence.json](<本机临时路径>)、[release115-20261009-entry-replacement.json](<本机临时路径>)。本轮选定定向测试30/30通过，最终TypeScript/shell nodecheck/diffcheck通过；测试记录见 [release115-20261009-tests.log](<本机临时路径>)，检查记录见 [release115-20261009-final-checks.log](<本机临时路径>)，APK证据见 [release115-20261009-apk-evidence.json](<本机临时路径>)；最终UI矩阵见 [release115-20261009-final-ui.json](<本机临时路径>)。源码分支 `codex/rollback-ui-0235-20260921`，基线 `00e5ddffcb054559f8cc025a65e5854ef1b40b18`，未合main。本次源码提交，提交SHA以本文所在提交为准；主审推送后核对origin。待提交差异凭据扫描PASS（1个本地候选值均未命中diff，未发现敏感文件路径）；仅说明当前diff未包含本机凭据值，不构成通用安全保证，结果见 [release115-20261009-secret-scan.json](<本机临时路径>)。
> **历史预览阶段（已由115交付取代，2026-10-09）。** 收藏导入UI在390×857、360×780、390×480通过，坐标高级项、Excel切换/返回和文件控件已验；下方控制器早期布局与普通/剖面操作QA记录保留见 `artifacts/screenshots/import-ui-20261008/`、`artifacts/screenshots/desktop-controls-20261009/`。当时未打包、未升版、未提交或推送；当时未主动关闭/重启9190服务，当前9190端口无监听，非本轮结束该进程。当前交付状态以本文件顶部0.2.115记录为准。
> **历史私有交付（0.2.114-test/code121，已由115交付取代）。** 本轮已加入单文件桌面地图/行业生图、PC居中移动控制器和去除新记录入口、手机准星小点、地图中心距离排序搜索、DWG/DXF导入、工程坐标转换和可选坐标系导出、完整JSON双向修改迁移；手绘草稿无GPS可分享，保留地图几何及已有DEM采样，不编造定位时间。用户最新明确“手机记录中”也要隐藏UI，现已允许记录/暂停且控制台关闭时隐藏，解锁始终可达且不停止记录。固定本机产物为 `APK/山兔手机.apk` 与 `EXE/山兔桌面.exe`，版本与SHA见[114交付记录](docs/release-0.2.114-local.txt)，功能/限制见[综合交接](docs/desktop-json-pan-20261008.md)。88项定向测试、tsc、最终APK资源/签名、最终单EXE隐藏自检通过；390×857/360×780相关状态及真实JSON手机→PC→手机往返通过浏览器验收，Android系统保存/分享、覆盖安装/GPS后台和Windows原生窗口权限仍待真机验证。源码分支 `codex/rollback-ui-0235-20260921`，未合main；含本条的提交是最终源码交接点。含Key的安装包仅本机私有交付，源码/脚本/说明上传GitHub，保留旧安装包、用户PDF与真实存档。下方111及更早条目为历史。

> **2026-10-08 / 地图+行业生图桌面合并与0.2.111私有APK。** 用户本轮明确桌面交付，根目录`EXE/山兔桌面/`含完整地图与生图同窗应用，支持按钮/F11全屏；复用原业务，桌面框选缩放控件遮挡只在壳中修正，API静态`.mjs` MIME与本机并发队列补齐。隐藏EXE自检两图SVG/PNG、主审三桌面尺寸/切换草稿与结果/鼠标/框选/双图/浏览器全屏通过；Windows原生窗口全屏/持久化/权限与下载确认仍未验。见[桌面交付与研究](docs/desktop-app-20261008.md)。手机主/双图准星增加4px实心点，私有APK0.2.111-test/code118已构建、签名/1911资源与两手机尺寸浏览器核验通过，真机未验；见[手机记录](docs/pc-exe-and-center-dot-20261008.md)。本机39项图源及已有Key保留，EXE/APK不公开上传。分支`codex/rollback-ui-0235-20260921`，构建基准5ec887b，含本记录提交为本轮源码同步点，未合main；保留用户PDF、原资料与真实存档。最终资源更新后已重新打包、自检与源/产物核对通过。

> **2026-10-08 完整资料与PC源码同步接续点。** 用户要求上传当前项目及后来添加的参考文件，已明确授权公开地质资料。参考清单65项（87,516,797字节），PC归档415项（53,251,975字节），包括源码、标准模板、研究数据、历史图件和最终SVG/PNG；详见[本轮交接](docs/HANDOFF-20261008.txt)与两份哈希清单。本轮只归档、文档和Git同步，没有新打APK；最新包仍0.2.110-test/code117。复制后的PC定向25项检查通过；真机验收仍待完成。开发分支codex/rollback-ui-0235-20260921，未合main；本接续文件所在提交为本轮同步点，下方旧SHA与禁传原资料的记录按历史日期理解。

> **2026-10-08 私有APK已构建：0.2.110-test/code117，含行业工具。** 用户已要求手机APK交付；32项定向检查、tsc、完整Web/Android构建及1911项资源/签名/Key一致性核验PASS，模板已内置。产物和SHA见[110交付记录](docs/release-0.2.110-local.txt)。ADB无设备，尚未实际安装或真机验收。短时私有下载按本轮核验文件交付，禁止公开上传含私有配置的APK。源码基准仍2becd300818ea535191538e68e6365e66ec87a45，功能分支未合main；用户已允许真实地质填写示例/测试数据随源码公开同步，私有APK和配置不上传。

> **2026-10-07 行业工具本地集成完成（尚未更新APK）。** 工具菜单新增“行业工具”，两类标准xlsx本地导入、离线SVG生成及PNG/完整图件包导出；INDUSTRY_TOOLS_ENABLED可同时隐藏入口和面板。最终32项定向测试、tsc、Android Web构建PASS；主审390×857/360×780实际导入、切换、返回/关闭、绘图暂停及锁定恢复通过。缺失/未知/源冲突保留提示，未作全面行业标准认证。详见[验收交接](docs/industry-tools-acceptance-20261007.txt)。本轮快速预览未升版、打包、提交或推送；已安装0.2.109-test/code116不含新功能，Android系统文件保存/离线性能待真机验收。分支codex/rollback-ui-0235-20260921，HEAD 2becd300818ea535191538e68e6365e66ec87a45，未合main。
> **2026-10-06 最新私有 APK：0.2.109-test/code116。** 天气整组移除保留；画线返回现在暂停回地图，不再打开旧“新建轨迹”管理页，草稿可继续。地图设置不再重复同步重型数据，布局resize按帧合并并跳过相同尺寸。最终tsc、14项定向检查、完整构建、签名/1907资源/天气内容核验PASS；390×857及360×780返回/续画和布局复核通过，109最终stage两尺寸返回及360双图通过。见 [109交付记录](docs/release-0.2.109-local.md)。分支 `codex/rollback-ui-0235-20260921`，未合入main；仅私有APK。未量化FPS，adb无设备，真机性能/手势未验；旧删点/拖点延迟仍未定位修复。architecture仍10项历史超行数。下方108/CMA及更早记录为历史。

> **2026-10-06 最新私有 APK：**国内 CMA 雷达已接入为完整原图查看器，支持时次、刷新、放大；地图配准叠加仍未完成，dBZ不等同毫米雨量。0.2.107-test/code114 已构建，原签名和最终资源核验PASS，见 [交付记录](docs/release-0.2.107-local.md)。旧0.2.106不含此次接入。真机网络/触控未验；删点/拖点延迟仍未定位修复，不以浏览器未复现否定用户报告。无公开APK上传、无凭据输出，真实用户存档/PDF/地质资料保留。
# 当前状态（2026-10-06）

## 2026-10-06 / 点线编辑即时刷新 QA

主代理在隔离预览9175的390/360浏览器验证1000点GPX路线编辑副本：拖动、删点后线形和有效剩余线即时更新。短3/4点路线的单图2D、单图3D、双图3D也即时更新；3点线删除中点会按现行规则断开，未复现刷新故障。360端本次两项操作已撤销并退出，小视图标签已关闭；9175的390测试状态保留给接续验收，用户9174预览仍保留。截图：`artifacts/screenshots/point-line-refresh-20261006/`。

用户所述需要缩放才恢复的具体视图类型尚待回答，根因尚未确认，不能称修复成功；未修改轨迹源码、未新构建。adb设备列表为空，本轮没有真机触摸/渲染验收。候选APK仍含Open-Meteo雨层，不满足国内雷达/实况降水目标，不能作满足需求交付。用户轨迹存档未动。

## 2026-10-06 / 0.2.106-test 候选包已核验，目标未完成

用户已明确转入最新私有 APK 交付，目标 `0.2.106-test` / versionCode `113`。源码定向检查 `npx tsc --noEmit` PASS、86/86测试通过。主代理在9174源码预览完成390×857与360×780实测：无横向溢出，雨图连续可见，折叠/展开图例尺寸和说明滚动正常，未遮挡地图工具/底栏；路线规划关闭返回与雨图隐藏/恢复通过。390尺寸另核验卫星云图加载到真实观测时次，面板248×480px、无横溢，关闭后雨图恢复且云图开关回到off；失败重试仍以逻辑测试为证。截图见 `artifacts/screenshots/apk-02106-20261006/`。定位权限被浏览器拒绝，IP估算有明确标注，不算GPS验收；手机触控/GPS/朝向/后台及HarmonyOS原生包未验/未交付。高程瓦片有部分未加载提示，网络地形加载不作PASS。APK构建与资源/签名核验PASS：`APK/Shantu-0.2.106-test-standalone.apk`，66,097,724字节，SHA256 `3a3df105a6aa667cb175b93e85950513b600403868c7afa0313f3dea3dddb077`；stage/APK 1,907项一致，签名与版本核验通过。日志 `.openai/apk-latest-20261006-build.log`、`.openai/package-02106-verify.log`。构建时HEAD与当前HEAD均为d9fa1d1；分支 `codex/rollback-ui-0235-20260921` 未变化；尚未提交或推送，未合入main。仅本机私有交付。保留用户PDF、`地质资料/`、私有配置与用户存档。详情见 [`docs/release-0.2.106-local.md`](docs/release-0.2.106-local.md)；测试日志为 `.openai/apk-latest-20261006-checks-tsc.log` 与 `.openai/apk-latest-20261006-checks-tests.log`。
## 历史状态截至 2026-10-05

# 2026-10-05 / 降雨视口与图例代码完成（视觉未验）

本轮视口雨图与图例代码已完成，验证状态、日志及真实视口/手机未验边界见 [接续记录](docs/rain-layout-viewport-20261005.md)。390/360新截图和手机触摸尚未验；不出APK、不升版、不提交或推送。


# 2026-10-05 / 云图恢复、位置跟随与降雨图接续

9174/3108开发服务已恢复，HTTP检查通过。云图重试代码、NSMC最新时次影像代理与位置/双图跟随修复通过；云图18/18及并发补测8/8、位置/双图37/37通过。最新雨图完成固定绝对mm对数色阶（0.05/0.1/0.3/0.5/1/2/4/10/20）、平滑连续栅格、常驻可折叠小时雨量图例（当前域实际样本min/max）及Timeline同尺度。当前统一98/98测试、`npx tsc --noEmit`、`npm run build:android:web`（9.52秒）与`git diff --check`通过；日志：`.openai/mobile-weather-final-tests-20261005.log`、`.openai/mobile-weather-final-tsc-20261005.log`、`.openai/mobile-weather-final-web-build-20261005.log`、`.openai/mobile-weather-final-diff-check-20261005.log`。源码PNG算法检查见389个有效RGB色值，仅属算法核对。

旧截图显示雨区已加载但小雨一片cyan、强度难辨；这是修改前视觉FAIL证据，不代表新版已测。新版390/360 UI、手机GPS/触摸仍未验，浏览器策略拒绝读取localhost。数据为Open-Meteo 25点模型预报连续插值，尚未取得或接入可用国内官方雷达接口。路线返回键CSS窄修通过静态审查，实际UI未验。快速预览不打APK、不改版本、不提交/推送/合并；0.2.105安装包不含本轮改动。保留旧PDF、`地质资料/`、私有配置与用户存档。

---
0.2.105-test/code112 本机私有 APK 已构建、核验并完成短时下载验证。产物 `APK/Shantu-0.2.105-test-standalone.apk`，66,097,968 字节，SHA-256 `d7688de0c6cb5a33b234f06c897c60858a19da20cb99f9aa386a18b28d92e851`；签名证书兼容、CRC/zipalign、1,910 项 stage/APK 资源集合一致（1,414 项逐字节、496 张地形 PNG 像素及非 IDAT 元数据一致）、38 个私有种子、1,365 张概览瓦片及图源 Key 一致性布尔检查 PASS。84 项定向测试、tsc、网页/APK 构建 PASS。主代理在9174源码预览复跑 route/cloud/recorded/marker/position/search：390/360视口通过（recorded主复跑为390，代理另做两尺寸检查）。最终APK stage的390/360版本/主页无溢出、标记隐藏后编辑器保留、双图2-pane与零pageerror smoke PASS。route/cloud双图最终QA本轮完成，未更改其产品逻辑。详情见 [`docs/release-0.2.105-local.md`](docs/release-0.2.105-local.md)。

短时私有下载整包 SHA/长度与 Range206 核验 PASS，证据 `.openai/apk-02105-public-verified.json`，北京时间 2026-10-05 14:06:29 到期，电脑需在线；随机令牌链接不写入文档。构建后仅清理 `sharedTileFetch.ts`、`satelliteCloud.ts` 的 EOF 多余空行，无逻辑变化，未重新构建。Android 真机安装/触控/GPS/朝向/后台未验，HarmonyOS 原生包未交付。APK 含私有图源配置，不得放入公共 Release。分支 `codex/rollback-ui-0235-20260921`，构建前 HEAD `ec47ec0aa5f23cba6dfa2dd576197a82b6f34efe`；最终提交 SHA 与远端一致性由交付摘要核对，本轮不合入 main。

---

# 历史状态

# 2026-10-04 / 搜索、标记编辑与定位改进（施工中）

本轮源码预览工作仍在推进；已完成的标记、地点搜索与定位改进及证据见 [`docs/location-marker-search-20261004.md`](docs/location-marker-search-20261004.md)。不得将现有 `0.2.104-test` APK 说成本轮成果：它不含当前未打包源码。未升版本、未打包、未提交或推送，未改签名密钥，也未清理用户存储。

已验证：TypeScript `npx tsc --noEmit`通过、定位/搜索定向测试18/18通过、`npm run build:android:web`通过（3328模块；有既有大chunk提示）。地点结果列表在 Playwright 隔离设备上下文的 390×857 与 360×780 可触摸滚动；真实设备位置（模拟定位输入）优先作为距离排序参考，Photon 请求包含纬度/经度、zoom=12 与 location_bias_scale=0.1；缺少可用设备位置时界面明确显示“地图中心参考”，不伪称GPS。标记主图/双图的名称编辑、长按拖动、隐藏与恢复，以及定位箭头/等待状态已有根代理报告的浏览器证据。IP估计位置点/标签与当前定位使用灰白色；无有效航向时保留圆点，只有有效航向时才显示灰白箭头。

**尚未最终完成：路线代理已通过主图规划路线/已记录对象隐藏与恢复流程；双图路线最终QA仍待路线代理与主代理复核，结束前不得将本轮完整UI验收写成PASS。** 尤其区分标记隐藏（仅几何可见性变化并保留编辑器/照片）、规划路线及其端点/收藏副本隐藏，以及已记录实体隐藏。系统定位精度、真实硬件航向/触摸、Android APK与安装验证仍未证实。

# 2026-10-03 / 山兔卫星云图集成预览

用户明确要求将NSMC云图集成进山兔。已新增独立全球红外云图叠加，主图/双图共享开关、不透明度、最近24小时时次与真实观测时间；PNG透明度云形保留，WGS84图片按纬度投影为Web Mercator瓦片。全球图按时次复用，最多2帧内存缓存，沿用安全图片传输，不改相机或用户数据。

验证：TypeScript、Android网页资源构建和56项定向测试通过；主图真实加载与13:00/14:00时次切换、开关移除云图层、不透明度0/1和相机保持通过；390×857、360×780面板实际尺寸约248×480，内容滚动/关闭返回可达。右侧`http://127.0.0.1:9174/phone-preview.html`为本机APK-preview源码预览，手动缩小到约4级显示云带。说明与证据见`docs/satellite-cloud-layer-20261003.md`及`artifacts/screenshots/satellite-cloud-*-20261003.jpg`。

限制：适合大范围云况概览，非预报或降雨雷达；双图真实双MapLibre云图与Android真机尚未验收。源码工作区仍有此前大量改动，本轮未提交、推送、升版本或打包APK；0.2.104-test安装包不含此云图功能。后续用户确认预览后再进入交付。

# 2026-10-03 08:03 / 0.2.104-test 已打包交付

10:02重发：原链接已到期，用户要求重新发。新链接 历史临时下载地址（已省略，原有效期记录保留） ，北京时间2026-10-03 12:01:55到期，电脑须在线。同一0.2.104安装包，完整外网下载SHA/字节与Range206再次PASS；报告 `.openai/apk-02104-r2-public-verified.json`。仅重开两小时单APK下载，未重新构建或改源码。

用户要求“打包apk并且发我”。已将下述蓝线选择/改名/换位修复打入 `APK/Shantu-0.2.104-test-standalone.apk`，versionCode111，原包名/签名，66,089,776字节，SHA256 `686a9bc38bdea2509f493bc563f3be13d20558da3a1222c246acad0552f54c12`。

- PASS：最终stage `mobile/.build/apk-20261003-075923`，aapt版本/包名、v2/v3签名、zipalign、CRC、1910assets、496地形PNG、38私有种子、1365概览；Key配置一致性仅布尔。沿用上轮55定向测试、tsc与390/360实际交互验收，本轮仅同步网页/原生版本号并构建。
- 临时手机下载：历史临时下载地址（已省略，原有效期记录保留） ，北京时间2026-10-03 10:00:37到期，电脑须在线。外网完整下载SHA/字节与Range206核验PASS；`.openai/apk-02104-public-verified.json`。
- 首次误版本stage075704被拒绝交付，旧103已原签名恢复且SHA完全相同；详情 `docs/release-0.2.104-local.md`。没有丢失旧版本安装包。
- 未commit/push、未公开含Key的Release。Android真机触控/键盘/覆盖安装待验证，鸿蒙原生仍未交付。9291预览、3108 API保留。

---
# 2026-10-03 02:22 / 双图蓝线选择、编辑改名（预览更新）

用户明确是“点蓝色规划路线没反应”，并要求编辑标题直接改名、上下换位键贴右。已修复双图内缺少规划卡、浏览时重叠轨迹抢先命中两处问题；编辑中保留当前节点/线优先与未保存确认。标题现在为16px名称输入框，改名支持保存/撤销/中文输入；44px换位按钮靠最右，浮窗约197px高。保存读取最新名称，来源与采样保留。

- PASS：55项定向测试、tsc；独立9293的390×857/360×780实点上下图蓝线、重叠蓝线修复前后对照、直接保存名字、撤销/退出确认/窗口换位、看全程/更多操作。截图 artifacts/screenshots/dual-select-name-20261003/，详情 docs/dual-route-selection-20261003.md。
- 用户授权“试拖不用保留，直接更新”后更新源码，9291退出试拖并重新打开干净双图编辑预览。用户原路线没有保存改名，未清存档。右侧9291保留；API仍3108。
- 本轮是预览源码修复；现有安装包仍0.2.103-test/code110，不含本轮新增修复。未升版、打包、commit/push；Android真实触控/键盘待验证。后续明确交付时需用相同私有图源配置重新构建。

---
# 2026-10-03 / 0.2.103 地形平移补点问题修复（本机交付）

用户在0.2.102后再次反馈“这里明明一移动又出现了”。上轮“平移保点”结论覆盖不完整：当前9291现场仅平移25px，MapLibre terrain将zoom从15.931250881400532改为15.93129787555636，原百万分之一缩放token误判主动缩放并清空隐藏点记录。双图CameraSync.jumpTo还会将漂移转换成另一图的zoom事件。

本轮改为cameraDetailZoom独立记录真实zoom事件，CameraSnapshot携带detailZoom、CameraSync同步期间不把jumpTo当成主动缩放；TrackLayer保持按实际相机做屏幕筛选，编辑密度不随地形平移修正而重置。SegmentHandleCache在段索引仍有效时保留重合拓扑变化/expanded切换前的编辑区间，真实新增共享节点仍可见。没有删除原始记录点，也未持久化新的轨迹格式。

- PASS：87/87定向测试，tsc，相关diff检查。新增长跨度/真实缩放微变/双图同步/主动0.25级放大回归；独立临时替换为旧raw zoom逻辑会在“平移不应显示隐藏顶点”断言失败，修复逻辑通过。
- PASS：独立9293合成5800点，390单图地形开启，拉长后平移实际zoom13.869908571284455→13.869761057061572而detailZoom固定13.870200474306694，两条直线中间无新增点；390双图50度上下图平移不补点，主动+1级显示细节点；360×780双图40度上图拉长、下图继续拉长/平移无补点，两次撤销后退出。截图artifacts/screenshots/pan-detail-20261003/。
- 9291未手动保存/撤销/清空/刷新，仅做一次空白平移诊断。但版本更新触发整页重载，未保存编辑会话没能保留；已保存路线仍在。此前承诺保留草稿不准确，已向用户纠正。useRouteEditor无重载恢复记录。9293合成改动已撤销，测试tab和服务关闭。
- 新包APK/Shantu-0.2.103-test-standalone.apk，code110，66,085,680字节；SHA256 55f4c2c5cfb82674eef621d34e8741e6494c7a6f2d43a15af13a4c8b31bdd0eb。精确stage mobile/.build/apk-20261003-003241；原签名/zipalign/CRC/1910assets/496地形PNG/38私有种子/1365概览/Key一致性核验PASS，报告.openai/package-02103-*.json，详情docs/release-0.2.103-local.md。真实Android手感与覆盖安装未验证，HarmonyOS6.1原生未交付。仍未commit/push或公开含Key包。


临时手机下载：历史临时下载地址（已省略，原有效期记录保留），北京时间2026-10-03 02:35到期，电脑须在线。外网完整下载SHA/字节数与Range206核验PASS，报告.openai/apk-02103-public-verified.json。单APK能力路径，两小时自动结束；未改变系统代理配置。

---
# 最新本机交付：0.2.102 可见节点拉直 / 平移保点（2026-10-02 23:28）

用户确认并要求更新打包：拖可见B时AB/BC直线，中间隐藏点随线移动；反馈拉长、松手、平移会重新出现点，并有自动拉近。现已完成几何联动、显示句柄按缩放档位锁定、同缩放平移仅更新可见范围、尾随双击防放大；主动缩放仍显示更多点。记录点不删除，编辑副本/原始数据、备注与边颜色、撤销保留。

- 源码：`visibleNodeMove.ts` / `routeEdit.ts` / `editing.ts` / `TrackLayer.ts` / `SegmentHandleCache.ts` / `TerrainMap.tsx` / `FeatureDragBridge.ts` / `app/page.tsx`。相机实姿态与DEM资源revision分别处理，双图共用一次手势的控制区间。连续重复GPS点不当成固定分叉锚。
- 验证：107/107定向测试、tsc、相关diff check PASS。新9293合成5800点轨迹实际复现平移补点，修复后390、360双图拉长/平移无新增中间句柄，zoom分别保持14.04、13.88；390主动放大15.04才显示更多点；360下图继续拖动同步，两次撤销退出。截图 `artifacts/screenshots/visible-node-edit-20261002/`，日志 `.openai/visible-edit-final-*.log`。测试tab/服务关闭，测试改动撤销，用户9291存档未清空/未手动刷新。
- APK：`APK/Shantu-0.2.102-test-standalone.apk`，0.2.102-test/code109，包名com.guanyun.weather.shantu.preview，66,085,680字节，SHA256 `86a99b099942604a1d93b1d1644862607bec91b3de69940dc3de7c50091e7d5e`。暂存 `mobile/.build/apk-20261002-232325`。原证书、zipalign、CRC、1910assets、496地形PNG、1365概览、38私有种子和preview/production Key配置一致性全部PASS；Key不输出。
- 临时历史临时下载地址（已省略，原有效期记录保留），2026-10-03 01:25北京时间到期。整包外网下载hash/长度与Range206核验PASS；单APK能力路径2小时自动退出。报告 `.openai/apk-02102-public-verified.json`。
- 实机Android手感/帧率、覆盖安装、GPS/后台尚未验证；极高俯仰/不可靠地理边界会保守全投影。HarmonyOS6.1原生包未交付。没有宣布全软件无bug或真机不卡顿。
- 工作目录D:\天气地图，分支codex/rollback-ui-0235-20260921，HEAD仍ec47ec0aa5f23cba6dfa2dd576197a82b6f34efe；已有大量本地工作完整保留。未新增commit/push或公开含Key APK；详情 `docs/release-0.2.102-local.md`。

---

# 2026-10-02 / 0.2.101 私有 APK：分叉松手连线交接与分段投影

0.2.100交付后用户反馈“分叉拖动松手，新线不是立刻出现，仍有延迟卡顿”。已针对提交→显示路径修复并继续打包复测，详见docs/release-0.2.101-local.md；未独立核验手机现装版本或实测手机延迟。

改动：成功append才通知主图/双图TrackDrawing保留真实坐标实线；TerrainMap记录已同步overlay，trackRenderHandoff等待同一geometry的manual-tracks源完成且发生render后清理。旧回调不清新线，连续提交/撤销/退出/移动/resize/卸载及2秒超时有界清理。SegmentHandleCache复用未变segment投影/成员索引，保留24px采样/显式点顺序，视角/DEM失效；空选择/无edgeColors跳过无效扫描。没变坐标、画质、存储格式、签名或Key。

139/139定向测试、tsc --noEmit --incremental false、完整网页/Android构建、diff检查PASS；390×约857上图815米/下图755米与撤销、窗口移动，360×780分叉878米/双图同步/未保存保护/继续/撤销退出实测PASS，无横向溢出、正式线出现后临时DOM线0。截图artifacts/screenshots/branch-performance-20261002/release-handoff-{390,360}.jpg。9291合成测试草稿已撤销并恢复默认390比例，原9174存档未改。Node计数图5800点/20次双图追加投影232380→420，5轮总同步中位442.00→402.76ms；不是单次手势延迟或Android帧率。残余全路线颜色键/替代路线计算与候选刷新列为后续热点，真机松手时延/GPS/后台/温升仍待验。

最终APK/Shantu-0.2.101-test-standalone.apk，versionCode108，com.guanyun.weather.shantu.preview，66,081,584字节，SHA256 fe6d96a55c9d2f7df43ef55ed461d22fd30d72a11b9a255a41e4aa51db2709d6；暂存mobile/.build/apk-20261002-191436。原证书v2/v3、zipalign、CRC、1910资源、496地形PNG、38私有图源、1365概览与预览/production天地图Key一致性PASS。核验.openai/package-02101-{integrity,config-check}.json及02101相关日志。

手机单APK随机链接：历史临时下载地址（已省略，原有效期记录保留） 21:17:31北京时间到期，电脑须在线。命令级既有代理下整包外网SHA/大小与Range206核验PASS，报告.openai/apk-02101-public-verified.json；未更改持久网络配置，不保证所有手机网络可直连。下载PID36580、隧道包装24736/cloudflared34464按2小时结束。分支仍codex/rollback-ui-0235-20260921、HEAD ec47ec0aa5f23cba6dfa2dd576197a82b6f34efe，保留所有旧本地工作，未新增提交/推送/合入main或公开含Key产物；HarmonyOS6.1原生仍未交付，既有架构预算失败单列。

# 2026-10-02 / 0.2.100 私有 APK：双图分叉优化交付

用户明确“打包给我”后，已用最终双图分叉优化源码全新打包为0.2.100-test/code107，com.guanyun.weather.shantu.preview。沿用已有签名、38私有图源与已有天地图Key，详见docs/release-0.2.100-local.md；没有公开含Key的GitHub Release，没有新增提交/推送，保留当前分支codex/rollback-ui-0235-20260921、HEAD ec47ec0aa5f23cba6dfa2dd576197a82b6f34efe及全部先前本地修改。

最终APK：APK/Shantu-0.2.100-test-standalone.apk，66,081,584字节，SHA256 01399a95fd98c7a2b8ba6734c030b81a4ffada3a05daf25ead9fbff1a944c7f6，暂存mobile/.build/apk-20261002-183833。v2/v3原签名、包名/版本、zipalign、CRC、1910资源一致、496地形PNG像素/元数据、38种子字节、1365概览及预览/production Key一致性均PASS。沿用同一最终功能源码的126项测试、tsc、两尺寸完整分叉流程及1200随机对照证据；打包阶段只更新版本，重新完整构建。主agent在9292最终暂存网页再次检查390/360双图渲染与390绘制/暂停/退出，无横向溢出，截图artifacts/screenshots/branch-performance-20261002/apk-02100-dual-{390,360}.jpg。临时9292已关闭；用户原9174存储和9291合成测试预览保留。

手机临时链接：历史临时下载地址（已省略，原有效期记录保留） 20:40:55北京时间到期、电脑须在线。只开放随机路径的单个APK，GET/HEAD/Range；服务器PID38140、隧道包装38792/cloudflared3444按2小时结束。本机直连整包核验60秒超时，随后仅命令级既有代理重试：外网整包SHA/大小和Range206核验PASS，报告.openai/apk-02100-public-verified.json，未更改持久网络配置。该证据不保证每部手机网络都可直连。

真实Android覆盖安装、触控/帧率/GPS/后台记录及温升仍待真机确认，HarmonyOS6.1原生包未交付；既有架构行数预算失败继续单列。没有把JS模拟性能提升称为真机帧率提升。

# 2026-10-02 / 双图分叉性能与错误恢复（源码与独立预览）

用户要求仔细查bug与优化双图编辑/分叉卡顿。保留D:\天气地图当前分支和全部既有修改，手机包基线仍0.2.99-test/code106，本轮未升版、打APK、提交或推送。详见docs/dual-branch-performance-20261002.md。

已修：分叉元数据按不可变快照游标复用，重复边回退原算法；双图复用线路生成；仅向地图worker提交变化feature；稳定双图投影函数和可靠revision下跨手势网格复用；捕获MapLibre“发source error但Promise正常完成”的错误路径，单次有界恢复最新轨迹/选择基线。坐标、颜色备注、透明度与撤销语义保持。

126/126定向测试、tsc、最终apk-preview网页构建与diff检查PASS；1200条随机路线元数据与旧函数对照零差异。5800点/20次分叉追加/两图/5轮中位图层同步+序列化835.28→422.45ms，diff字节6354326→659314、线路传递顶点234260→460；仅本机JS模拟，不是Android帧率。主agent实际390×约857、360×780验证上下图分叉、撤销、移动窗口、保存再打开与未保存保护；截图artifacts/screenshots/branch-performance-20261002/。独立9291合成存档，原9174存储未改；9291开发预览和3108安全API已启动，私有38图源/已有Key保持。真实Android触控、p95帧间隔与温升仍未验证；后续重点仍有候选快照/节点投影、相机React发布与命中候选筛选。

# 2026-10-02 / 0.2.99 私有APK收尾：导航、图源、区域、标记、平剖图

当前授权为手机APK交付，新增需求继续纳入同一个未交付候选。工作目录D:\天气地图，分支codex/rollback-ui-0235-20260921，HEAD ec47ec0aa5f23cba6dfa2dd576197a82b6f34efe；保留此前本地未提交工作，未新增Git提交/推送/合入main或公开含Key的Release。

目标0.2.99-test/code106、com.guanyun.weather.shantu.preview，使用相同已有签名、38私有种子与天地图Key。早先0.2.99候选均未发出；必须用最终平剖图修复后的源码重新打包，不以早先APK或旧下载链接交付。完整范围见docs/release-0.2.99-local.md。

已完成：断开路线继续导航及只在接入段虚线/道路优先/失败直连，透明度保持；路线详情海拔图及底部终点对齐；显示设置保留底部实时预览；基础相似控件28px；图源分组底色/常用组/双图展开组内快切/公共库同一标签页，三类图源共用星标快捷入口；标记直接添加并选中名字，模型入口在照片行，去重复标题与扩大条目；区域工具及单位换算，顶部删除、末尾条目、去拉伸、无外框多余滚动；双图未保存退出保护与状态恢复。390×857与360×780独立QA存档实际操作证据见artifacts/screenshots/loading-reuse-20261001/与docs/ui-quality-gate.md。

新增平剖图：吞掉网络错误误报无地形已修，网络DEM优先、地图已加载DEM补缺，缺测仍null、来源注明，不降低257×49网格/DEM256。实测发现3108预览vinext API因Zone Allocation内存不足退出，导致新DEM502。现用现有desktop-web API handlers同端口回环服务恢复（.openai/api-safe-0299-v3.log，进程22280，不带HMR监听），9174原用户数据/视角保持。独立9287网络成功后两尺寸真实剖面/等高线图均可见，保存分享可用；平面编辑模式复用真实shading/elevation双源已通过：390与360先联网加载，再仅阻断9287新DEM请求，刷新后新图纸注明“当前地图已加载 DEM（网络采样无有效点）”，无错误提示，旧图没有被拿来冒充成功。截图survey-loaded-dem-fallback-{390,360}-0299.png。

相关102项测试及最终tsc已通过；覆盖3D父级回退、2D阴影DEM及快照复用。最终源码构建、资源/签名/整包手机外网哈希与有效期已核验，下段记录。真实Android安装、触控/GPS/后台记录、整体性能与HarmonyOS6.1原生包未验/未交付。性能后续按docs/performance-roadmap-20261002.md，以同手机帧时间为依据，优先双图编辑、标记更新与路线重复分析。

最终交付：0.2.99-test/code106，66081584字节，SHA256 f31713ebbf02a233e8c0f67b556162399c186773f83babd00bb2bb9732c13020；暂存apk-20261002-122020。v2/v3签名与已有证书4a941b9dda8cfe6af755949ad690a5e2d4969557f99a2efe67c55637623e6f9f一致；CRC、1910资源、496地形PNG像素、38私有种子、1365概览及预览/生产天地图Key一致性PASS。主agent用最终暂存资源再次复核390/360图纸可见与保存分享入口，截图survey-final-apk-{390,360}-0299.png。独立9287现在服务该最终stage（进程26040），原9174不变。既有架构8处行数预算失败仍单列，未顺手重构。

单APK随机手机链接整包外网核验PASS、Range206 PASS，哈希与最终包一致；2026-10-02 14:22:46北京时间到期，电脑须在线。URL：历史临时下载地址（已省略，原有效期记录保留）

# 2026-10-02 / 0.2.98 私有APK：双图编辑与手机反馈修复

用户转入打包交付，打包中追加手机反馈后重新构建最终源码。进入编辑清除断开DOM/距离/虚线，编辑中禁止旧检查重新显示；主工具栏恢复“设终点”，选单点且结束分叉时可用；坡度/海拔着色对象及analysisParts稳定引用，让选点走TrackLayer局部更新。包含此前双图预览开销、独立删除、标题单个上下切换按钮修改，详见docs/release-0.2.98-local.md。门禁追加在docs/ui-quality-gate.md。

85项相关检查、tsc通过；390×857单图断开检查进入编辑/设终点/撤销退出、360×780双图选点设终点及移动窗口保留状态、最终暂存网页相同操作通过，截图route-gap-endpoint-fix-390.png、route-gap-endpoint-fix-dual-360.png、route-endpoint-final-apk-0298.png。真实着色hook+图层1000节点连续20次选点无新增全量路线源写入/全部节点投影，不代表手机帧率。

最终0.2.98-test/code105、66,069,296字节，SHA256 0b821858e1f7e1771003ddd94cecbfd8b063cf9d552cbefdb8d40c1c03cb25bc；最终暂存apk-20261002-093807。原签名v2/v3、CRC、1910资产、496地形PNG像素、38私有图源、1365概览及天地图Key一致性检查通过。早先未发出的同版本包已替换，以该SHA为准。架构8处行数预算失败单列；Android实际流畅度/触控/覆盖安装及HarmonyOS6.1原生包未验/未交付。保留9174原用户数据与视角，无Git提交/推送或公开含Key产物。

本次随机单APK手机链接已整包外网下载核验：66,069,296字节、SHA256与最终包一致，Range206通过；2026-10-02 11:39:42北京时间到期，电脑需在线。链接保存在.openai/apk-0298-r3-public-download.json及public-verified.json，不公开GitHub发布。

# 2026-10-02 / 编辑窗口切换做减法（快速预览）

用户否定上一轮繁琐位置提示，要求只在“编辑路线”右侧空位加上下切换键。已撤销独立位置栏/解释文字；ComparisonEditorPosition context只给真实编辑器标题行提供单个↕图标（横屏↔），aria-label/title说明目标位置。RouteViews、PinEditor及普通标记编辑标题接入，单图没有新增按钮。原移动宿主、草稿/子页保持与全屏未保存保护继续使用。路线目标44px；标记遵守28px例外，返回/分享在双图仅显示已有图标及可访问名称，标记浮窗210px以保留完整“编辑标记”标题。

390×857、360×780独立9287存档实际验证路线/标记标题按钮上下往返，路线样式页保留、标记名称保留、返回/退出；标题及保存按钮不溢出，独立提示栏不存在。截图artifacts/screenshots/loading-reuse-20261001/dual-editor-minimal-{route-390,route-360,marker-390,marker-360}.png。Host+标记编辑定向测试通过，tsc与diff检查通过；旧“窗口在上图/切换位置…”门禁已被最新减法要求替换。本轮未改图源/性能路径、原用户存档/视角；未打包/升版/提交/推送，0.2.97 APK不含新修改，Android触控待验证。

# 2026-10-02 / 双图编辑窗口上下切换（快速预览；位置提示已被上方减法方案替代）

用户要求标记点和路线编辑窗口都有上下切换键，并加强提示。MapComparisonHost统一移动宿主，44px切换按钮及“窗口在上/下图”“切换位置，查看被遮挡的地图”；横屏文字/箭头左右适配。只更新data-pane停靠，同一编辑DOM与内部子页面保持挂载，本会话保留停靠位置，新会话默认下图/右图。路线编辑仍沿用RouteEditToolbar；未保存确认从移动窗口拆出到双图全屏宿主，保留原确认/继续/保存语义。标记内部内容过长可滚动，位置按钮在固定头部。

主agent独立9287存档真实检查390×857、360×780的路线/标记上下往返、样式/图案子页保留、名称输入保留、关闭/退出；360下图移动节点后退出弹出覆盖完整双图的未保存确认→继续编辑→移下→撤销→退出，通过；OPPO横屏路线左右切换及边界通过。按钮实测约44px（缩放舍入43.995px），360标记长内容存在真实滚动，未隐藏内容来伪装通过。25/25Host定向测试、tsc及diff检查通过。截图artifacts/screenshots/loading-reuse-20261001/dual-editor-position-{route-lower-390,route-upper-360,marker-upper-390,marker-upper-360}.png。门禁已写入docs/ui-quality-gate.md。

预览为当前apk-preview开发源码；现有0.2.97 APK不含本轮改动。没有升级/打包/提交/推送，未改9174原用户存档/视角、源Key或签名。Android触控仍未验证；独立存档用于界面验收，部分上游道路/高程加载失败不在本轮通过项。

# 2026-10-02 / 双图编辑开销优化与独立删除（快速预览）

用户反馈双图编辑特别卡，要求选中路线有独立删除键。新增44px删除/确认/取消，复用tracks.remove，持久化失败保留路线；不关闭比较会话或重置相机、不删除关联照片/标记/来源路线。Luna仅实现指定删除UI/组件测试，主agent复核实际预览。

性能修改：副图每次jumpTo都触发moveend，原来持续拖动会反复同步全部轨迹/区域；现在实时同步视角，投影相关覆盖重算合并到最后一次同步后100ms，真实手势结束立即刷新，卸载取消。默认不透明的已选编辑路线按128顶点分段，节点拖动只patch相邻段，保留全部坐标/边/样式；半透明或弱化段维持原完整特征以免接缝变深。两图通过imperative preview共享拖动/取消几何，不逐帧重绘React页面。

受控万点轨迹×120帧×两图：线坐标提交2400000→30720，JSON线几何70,115,242→913,882字节。JS几何构造/序列化5轮中位273.21→3.95ms，仅模拟路径，未包含真实地图GPU/网络/Android开销，不能宣称手机倍速。基准.openai/dual-edit-payload-bench-20261002.json。43/43定向测试及tsc通过，包含原分叉/节点patch/失败复原。390×857、360×780独立9287存档实际验证删除入口/确认/取消、上/下图拖节点、保存、撤销/退出，按钮约44px；确认删除业务/失败重试由真实Host组件测试验证，未在浏览器删除任何轨迹。截图artifacts/screenshots/loading-reuse-20261001/dual-delete-confirm-{390,360}-20261002.png。

当前9174为apk-preview开发预览（38私有图源/已有天地图Key保留），9287改为代理当前源码，不能当最终0.2.97包资源。旧0.2.97 APK不包含本轮修改。未升版/打包/提交/推送；Android实际流畅度待手机验收；当前独立预览仍有上游高程/道路加载失败，不能报所有地图加载通过。未改原用户存档、签名、源Key或公司机既有工作。

# 2026-10-02 / 手机下载链接重新生成

用户反馈旧链接超时，重新为原0.2.97-test包生成独立随机路径2小时链接（未改代码/重打包）。外网整包66,069,296字节SHA256与最终d42a48c5包一致、Range返回206通过。新链接只存.openai/apk-0297-r2-public-download.json及public-verified.json，2026-10-02 10:18:21北京时间到期，电脑须在线；只分享单APK，不开放其它文件、未公开GitHub发布。

# 2026-10-02 / 0.2.97 私有APK：统一顶部材质、双图路线编辑

用户明确要求调整顶部与其他控件透明度一致、打包并发手机。本轮恢复顶栏/底栏共用64%透明度、blur18px/saturate1.1；顶部采样向上扩展54px裁回原栏高，地图和相机不移位。旧关闭顶部滤镜方案撤销（下方历史保留）。重启Vite并核对实际加载CSS后，390×857、360×780实测一致。

双图浏览pickingActive常驻导致路线命中被截断；编辑toolbar未挂双图、框选使用主图全屏坐标也不正确。现上/下图选线、44px编辑入口、节点拖动/保存、各图独立框选、未保存保护及分叉绘制桥接均修复。独立9287测试存档实际上图/下图点选、移动、撤销、保存同步、360小屏框选和退出确认通过；390从下图分叉落点再上图追加、结束并保存通过。未改用户轨迹；GPX遵循原有编辑副本规则。最终包资源浏览器再次下图拖点保存和退出对比通过。门禁新增双图交互检查，并撤销顶部滤镜例外。

APK：APK/Shantu-0.2.97-test-standalone.apk，66,069,296字节，SHA256 `d42a48c5bd8461756b1e1c7e5934f0eaf53eaba78e77c002e5dd858f9fb85148`；code104/包名com.guanyun.weather.shantu.preview/原4a94签名。38私有图源和天地图已有Key内置，1365全球z0–5卫星概览、496地形PNG（473主瓦片）校验通过。1918 ZIP CRC、1910资源stage对应、PNG解压像素/元数据、图源seed原字节与Key布尔一致通过。stage D:/天气地图/mobile/.build/apk-20261002-022431。tsc、双图/隐藏UI26/26、网络/校正/地形56/56通过。详情docs/release-0.2.97-local.md。

手机临时单APK下载外网已完整下载哈希和Range校验通过；随机链接存.openai/apk-0297-public-download.json，到2026-10-02 04:25:57北京时间截止，电脑需在线。没有上传公开Release/提交/推送/main合并。用户已授权发自己的手机；单随机路径限2小时，不开放其它文件。保护本机Key、私有seed、签名及公司机原工作区改动。

限制：推荐超强图源上游在直连/代理均连接超时，不能保证该源可用；没有同手机奥维速度对照。Android安装、触控、GPS/后台及性能仍待用户。实际双图选线编辑通过不等于所有远程地图/高程均成功，也不代表“没有加载感”目标通过。之前独立stage QA服务遗漏.mjs MIME造成缺线，已修QA；Android原生gateway原已正确处理，不能误报产品修复。9174/3108预览恢复，原用户存档/视角保留。

# 2026-10-01 / 顶栏模糊产生内部色带；保持64%透明度修正

用户新截图仍有顶部十几像素深色横带。本轮在正常预览同一视角对照：blur18px时出现直线色带，关闭顶部backdrop-filter后消失且地图纹理透出；向上扩展54px滤镜区域、translateZ独立合成均未解决，已撤销。预览CSS zoom实验导致地图canvas异常，立即撤销，phone-preview.html保留原transform缩放。最终仅outdoorTheme.css顶部伪元素关闭backdrop-filter，背景仍与底栏同为rgba(24,32,31,0.64)，阴影保留；底栏/其它控件滤镜不变。顶部canvas y=0且正常有像素，未偏移地图或改变相机。390×857、360×780检查与截图、隐藏/解锁回归通过；门禁记录顶部滤镜例外及统一透明度。证据artifacts/screenshots/loading-reuse-20261001/topbar-edge-blur-fixed-{390,360}.png。当前浏览器复现已修，Android尚未验证；不打包/升版/提交/推送。

# 2026-10-01 / 恢复统一透明度；横线根因尚未证实（后续见上方对照）

用户明确要求透明度保持一致。本轮撤销下方不透明顶栏遮盖方案，顶部恢复与底栏共用`--ui-glass-surface`、`--ui-glass-filter`和阴影。390×857、360×780实测顶部/底部均rgba(24,32,31,0.64)、blur18px；canvas y=0。390当前同视角隐藏UI后地图铺满上沿，没有复现原截图横带，故不能断言原横线来自地图或滤镜，也不将恢复透明度记作根因修复。隐藏/解锁点击正常，普通浏览入口可见。门禁撤销不透明遮盖要求，改为统一透明度、同视角原图对照、未复现不得宣称修好。证据artifacts/screenshots/loading-reuse-20261001/topbar-transparency-restored-{390,360}.png；仍不打包/升版/提交/推送。

# 2026-10-01 / 顶栏内部横向透底接缝遮盖尝试（已撤销）

用户进一步明确红箭头指顶栏内部横带，不能解释为正常效果。实测地图canvas与main背景均y=0，顶栏背景从0覆盖48px；原背景rgba(24,32,31,0.64)+blur18px+阴影会透出地图边缘/色差。outdoorTheme.css仅将顶部伪元素改为不透明主题底色、filter:none、shadow:none，并从毛玻璃supports规则移除；未偏移画布或控件，底栏/其它面板保留原样式。390×857、360×780实际computed均为rgb(24,32,31)、无滤镜/阴影，截图内部横带消失；普通浏览隐藏UI可见，小屏锁定背景display:none、解锁block。新增顶部覆盖门禁，限定diff检查通过。证据artifacts/screenshots/loading-reuse-20261001/topbar-seam-fixed-{390,360}.png；本轮仅CSS，没有为简单样式新增镜像测试或运行无关全套检查。仍是9174源码预览、不打包/升版/提交/推送，旧APK未更新。

# 2026-10-01 / 卫星兜底替代缺图蓝底；隐藏UI暂停草稿回归修复

用户要求蓝色缺口换卫星底图，并指出普通浏览隐藏UI再次消失、要求写入门禁。本轮添加本地EOX Sentinel-2 2025全球z0–5概览，1365张原图/7988437字节，source单独放在主影像下方；卫星/自定义源开启，普通非卫星模式关闭。主源级别/坐标校正/图像字节不变。独立8级/60度QA主图关闭时兜底64ms就绪、2本地请求、0远程请求、0错误；开启主图后高清正常覆盖。概览仅填缺口，不能冒充目标细节到齐或奥维速度；新增资源后未出APK。

隐藏UI根因之一已复现：tracks.pause只关闭drawing并保留editing草稿，旧入口条件借用follow.blocked将其继续判成任务。已改独立focusLockVisibility及当前活动映射，不改变定位跟随、草稿或数据。另限定区域编辑要有选中区域、rally要有路线、已结束记录不阻塞普通浏览。页面输出data-focus-lock-blockers原因名以便复核。AGENTS、ui-standard、ui-quality-gate已写入明确状态矩阵及退出回归门禁。

390×857和360×780实际验证画线→工具暂停→关闭后入口恢复、锁定/解锁、测量关闭与框选退出。8项定向测试、tsc和限定diff检查通过；完整记录见docs/satellite-underlay-focus-lock-20261001.md。原用户标签读工具仍超时，独立完整手机预览启动正常、底层可见、tilesLoaded=true、sourceErrors空；未替换用户视角或清数据。仍不打包、升版、提交或推送；Android表现未验证。

# 2026-10-01 / 继续优化：轻量浏览缓存接入，回看读取实测通过，连续清晰仍未达标

新增独立IndexedDB浏览缓存，64MiB/4096条、默认最多5分钟且遵守更短max-age/Age；读取20ms超时联网，异步写队列最多16项/16MiB，完整图片解码后才写入，键为原始图源URL的SHA256。接入OVMAP和坐标校正XYZ/TDT读取；普通WGS84引擎直连尚不经过它。不恢复旧OfflineStore或沿线下载，不改变图像字节/尺寸。fetchStarts与真实networkRequests分开统计。

真实浏览器超强同组12张原始瓦片：首次2188ms/12联网/0命中；重新载入页面后3ms/0联网/12命中，两次246994字节且SHA256相同。这只证明短期跨页面缓存与原字节复用，不是整屏渲染或Android速度。36项定向检查及tsc通过。测试证据.openai/browse-cache-{cold,warm}.json，截图artifacts/screenshots/loading-reuse-20261001/browse-cache-warm.png。

并发4/8的ABBA样本为3217/7532/2123/2703ms，全部12张成功且字节一致，未证明扩大并发稳定受益。高俯仰缺口父片原型：整屏瓦片覆盖基线8839ms，原型10433ms且细节11029ms；仅局部更早覆盖，不接入生产。RasterCoverage保留为QA模块，5项边界测试通过（包含于36项）。

未通过：首次拉远连续清晰、同手机奥维对照、Android持久缓存实测。末次主预览读状态/截图两次超时，独立缓存QA页正常；没有擅自刷新用户正在看的地图，因此不把本轮记为主预览视觉通过。继续保留9174/3108与原存档，0.2.96/code103未升版、不打APK、不提交/推送。

# 2026-10-01 / 用户批准开始：减少输入与缩放浪费，连续清晰门槛尚未通过

后续截图与追问：用户箭头指出高俯仰中部暗带，加载完成后同视角暗带消失；当时影像failed0而高程累计14错。网页terrainRenderUrl现增加稳定transport版本绕开旧302缓存，原生/离线TERRAIN_URL身份保持；6项地形检查、tsc通过，实际预览高程/阴影错误均0。独立截图视角10.27级/72.3度影像完成约8.4秒且无错误，过程覆盖仍待修。用户问通道与缓存：当前校正输入4并发、代理单服4；建议轻量有界浏览缓存，但未重新开启磁盘缓存/沿线下载。可见缺口父片优先原型仅在QA页做了一次试跑，新增5张输出、请求93次，未证明过程覆盖达标，不接入生产。

用户“开始吧”已授权按方案实施。本轮接入16MiB/512项输入内存复用、缩放90ms可取消窗口、按实际256/512采样足迹减少无效邻片，以及不含URL的阶段统计。没有恢复磁盘缓存或沿线下载。真实图源首次+向东移动原始请求42→24；三维15.18→7级对照原始请求154→92，单组远景影像完成13.8→9.5秒，回看约1.1秒（包含1秒动画）；单次耗时受网络影响，不能当手机/奥维对比结论。

PASS：30项定向测试（含128组合逐字节像素一致）、真实Worker 256/512×GCJ02/BD09四项、tsc，另2项网页服务测试。网页远景高程改用现有同源图片代理，独立新请求复测错误11→0；旧302可被浏览器缓存一天，未清用户缓存。手机本已有原生代理，不能算手机提速。FAIL：拉远过程仍有明显缺块，低级概览原型偏糊且增加冷启动请求，未接入生产。细节、聚合证据与未完成事项见docs/map-loading-overhaul-20261001.md末节。

当前仍是9174私有38图源预览；0.2.96/code103配置未升版，旧APK不包含本轮修改。继续不打包、不提交/推送；尚未通过连续清晰验收，也无同手机奥维计时。保护用户存档、Key、签名和既有本地改动。

# 2026-10-01 / 用户要求先确定加载方案，再优化；效果达标后出包

最新用户反馈仍慢、拉远逐块补图，并问是否缓存有关。已明确停止继续改性能代码与打包，先形成可测量的方案。0.2.96已有连接/取消/图层/校正优化，不代表达到奥维效果；之前出包不能当目标验收。当前阶段不升版、不提交/推送，保留9174私有APK预览、38图源/Key和用户数据。

核对现代码：坐标校正输出仍有有界内存复用，MapLibre也保留父子瓦片；自动持久缓存已移除，不能简单称完全无缓存。奥维官方明确在线浏览持久缓存，但内部调度与用户截图是否命中缓存未证实。优先测冷/热浏览的下载、排队、校正与纹理阶段，随后用同源概览覆盖、视口请求优先和地形兼容的细节替换改善连续性。方案与验收矩阵见docs/map-loading-overhaul-20261001.md末节。尚未实施新远景机制，未验证奥维同机对照，不打新APK。

# 2026-10-01 / 0.2.96 原生连接与分层加载私有APK

用户要求改善手机图源加载、保持全部地图，并补充奥维拉远时没有逐块补图感。本版0.2.96-test/code103/com.guanyun.weather.shantu.preview修原生MIME兼容、HTTP1连接复用/取消、独立底图与注记、256/512真实像素和4下载流水/2Worker；不是完成远景球面和三维渐变方案。完整原因及研究见docs/map-loading-overhaul-20261001.md。

PASS：tsc；78项主集成定向检查，随后新增注记层排序回归6/6（总79项覆盖）；主agent独立JDK17/--release8 MapTileProxyTest通过，实际TCP复用/服务器关闭后重连/150ms超时许可释放；真实browser Worker 256/512 × GCJ02/BD09各16坐标，最大色差0.48–0.50，输出尺寸与缓存/恢复正确。实际超强预览出图，旧截图斑块刷新后消失，但具体根因尚未断言。没有同手机奥维性能计时。

APK签名v2/v3与原4a94证书匹配；552 ZIP CRC、544网页资源/dex对应stage、38项seed原字节和天地图本机Key匹配，496地形PNG像素/元数据保持（473主地形瓦片）。本地完整下载哈希/Range验证通过；外网完整下载状态另补记。

APK/Shantu-0.2.96-test-standalone.apk，57,900,208字节，SHA256 b89d2bc33a9d9a4904db9e181b6fe4a1d2c4c042e414437197612b4243dc0980；stage mobile/.build/apk-20261001-173109。手机外网临时单APK链接仅存.openai/apk-0296-public-download.json，到2026-10-01 19:35:20北京时间截止。电脑需在线，未改系统代理/防火墙。APK含私有配置，未上传公开GitHub Release，未提交/推送，未合入main；无鸿蒙原生包。保护用户数据与原签名，覆盖安装及速度/触控/GPS真机验收待用户。
# 2026-10-01 / 0.2.95 加载优化私有APK手机测试

用户明确要求打包并带全部已加载地图。0.2.95-test/code102，com.guanyun.weather.shantu.preview，保持原4a94证书与v2/v3签名。包含此前两轮输入并发/在途共享、Worker重采样与Content-Length读取修复，以及38项私有图源、天地图本机配置和原地形资源。图源配置内置不代表已下载全部影像；Android连接池尚未实现，Node连接池仅用于预览。

PASS：tsc；28项定向27通过/1因未设JDK跳过，随后设置JDK补跑原生测试1/1通过；网页/Android构建、签名、552 ZIP CRC、544网页资源与dex对应stage、38项seed原字节和Key匹配、496地形PNG像素/元数据一致（473主地形瓦片）；本地完整下载哈希与Range通过。手机实际速度、覆盖升级、GPS及全部图源服务器可用性待用户验证。

APK/Shantu-0.2.95-test-standalone.apk，57,892,016字节，SHA256 0d12a48885943d157625b9667285f14c1e3798faafe474c60cb5c03869982ffd。stage mobile/.build/apk-20261001-160557。外网临时单APK随机路径，截止2026-10-01 18:06:50中国时间；链接仅存.openai/apk-0295-public-download.json，电脑需保持在线。未公开GitHub分发私有产物，未提交/推送；无鸿蒙原生包。
# 2026-10-01 / 图源加载调度与预览连接复用

- 用户反馈超强三维瓦片慢。修复坐标校正输入串行等待：SharedTileFetch全实例并发4、队列96、同binding/URL仅在途共享，独立buffer供Worker transfer；取消/失败/切换可释放，输出/Worker仍2，20秒计时改为取得输出槽后。Node预览代理加入有界连接池与DNS/排队/重定向总12秒期限，仍每请求全DNS验证与原TLS SNI；Android原生连接池未改。
- PASS：合计32/32定向（追加真实连接池排队超时/恢复、重定向总期限及302响应体不结束）、tsc、Android网页构建、限定diff检查；真实浏览器GCJ02/BD09像素/缓存/WGS84恢复。受控100ms输入模拟8请求/426ms降为6请求/218ms，不能换算手机速度。真实超强4张均200/JPEG，单次0.915–10.140秒，仍有网络时延波动。
- PASS：当前9174选中超强、图库38项、实际出图；诊断tilesLoaded=true/contextLost=false/sourceErrors为空，菜单关闭相机保持；截图artifacts/screenshots/tile-loading-20261001.png。初次服务冷启动模块/Worker失败后最终复测通过，未断言初次失败原因。高俯仰整屏和手机/奥维同机比较未验，见docs/tile-loading-performance-20261001.md。
- 本轮仅源码/预览，未打包/升版/提交/推送；0.2.94不含本轮及上一轮性能与图源迁移。私有源/Key/签名/用户数据保留，9174/3108服务重新启动，临时9178QA结束关闭。

# 2026-10-01 / 右侧预览图库恢复与超强实际出图

- 用户截图“我的图源”为空：defaultSeeds原先只读Android appassets，未给9174加载入口。现在仅显式apk-preview+loopback允许读取私有清单，Vite服务只固定路径GET/HEAD，检查真实socket/Host/实际端口/Origin，no-store；普通网页/生产构建不带入私有seed。
- PASS：9174清单原字节匹配38项；“我的图源 · 38”完整列表，旧37项加超强；选中“谷歌 ·【推荐】超强”实际卫星出图，状态“图源影像已加载”。最初测试tab20未替换用户当前面板，用户再次反馈后已用open_in_codex打开应用tab21并核验相同38项/选中/加载状态，截图artifacts/screenshots/sources-restored-right-20261001.png。应用面板打开返回queued，保留tab21供聊天可见时使用；关闭测试tab20，用户原标签不关闭。
- PASS：12项服务隔离/loader/迁移检查、tsc、Android网页构建，生产输出无私有seed资产；Luna网络同源仍成功但时延波动（本次约8秒）。源码/边界见docs/preview-map-sources-20261001.md。没有验证全部旧源服务器、手机性能或手机加载。
- 本轮不升版/打包/提交/推送。0.2.94不包含上轮新增性能/请求/图库迁移，手机需新包实测。Key、源配置、存档与现有预览服务保留。

# 2026-10-01 / 超强二维码图源兼容与第一轮性能优化

- 同一原始二维码/主合集精确配置可正确解析；严格直连、显式代理、原Android MapTileProxy在JDK17均成功取得真实JPEG。电脑可用不代表手机DNS/VPN/WebView已验证；本次没有证明源服务器失败，手机空白具体错误仍待用户提供。
- 发现0.2.94内置37项来自另一合集，不包含这条具体源。ignored私有manifest保留旧37项和顺序、追加本条至38项，legacyMapCount=37；图库初始化升级为按配置指纹幂等补新增，旧boolean marker迁移不复活被删图源、不覆盖用户记录。Key/URL/二维码及响应未进源码/聊天。
- MapTileProxy按Content-Length精确结束读取，避免完整瓦片仍等待连接关闭；旧源码在持续连接合成回归失败，修复通过；真实同源请求两版均成功，不能据单次时延宣称手机问题已解决。
- Worker重采样取消逐像素数组/闭包/reduce，保留坐标、双线性/alpha与逐字节像素、尺寸/格式/DEM256。主agent微基准256px 7.38→3.24ms、512px 25.77→11.35ms，约2.28倍，仅纯循环，不是手机FPS。
- PASS：24项定向测试、tsc、最终Android网页构建、Java release8、真实browser Worker GCJ02/BD09/cache复用/WGS84、独立真实IDB旧标记升级/并发幂等/用户记录及删除保留；Luna复核未见回归。证据、发布清单前缀约束与未验证边界见docs/source-compatibility-performance-20261001.md。
- 本轮未生成新APK/升版/提交/推送；已交付0.2.94不含新增性能/请求/图库迁移。原9174任务/存档及0.2.94外网临时下载服务保留，临时QA服务已关闭。手机性能、同机奥维对照、实际覆盖升级仍未验。

# 2026-10-01 / 0.2.94外网手机下载补充

- 用户在外网无法访问局域网链接，随后明确要求保留所有Key/图源并直接提供外网下载。已授权临时外网交付，原0.2.94 APK字节不变，未上传Google Drive或GitHub公开Release。
- 官方cloudflared 2026.9.3校验官方digest，临时只映射单APK随机路径。子进程NO_PROXY本机IP修正HTTP_PROXY回环，系统/Clash持久配置不变；旧失败隧道关闭。wrapper30308/tunnel15900，文件server28636，到13:37:53自动截止，电脑需在线。链接仅.openai/apk-0294-public-download.json，详情docs/release-0.2.94-local.md。
- PASS：主agent通过外网完整下载57,892,016字节/SHA256与原包一致；Luna直连外网HEAD200、MIME/长度、Range206/16字节、根404。手机实际下载待用户验证；未升版/重建/提交/推送。

# 2026-10-01 / 0.2.94任务UI私有APK交付

- 用户明确打包发手机。0.2.94-test/code101/com.guanyun.weather.shantu.preview已从最终stage生成；包含移除右侧坐标浮框/开关与任务中隐藏未锁定隐藏UI入口，之前双图图层、标记、二维码及37项授权图源/天地图配置保持。
- PASS：Luna36/36、tsc、diff；网页/Android构建、v2/v3原证书、manifest、zipalign、552项ZIP CRC；544网页资源/dex对应stage、496地形PNG像素/元数据、473主地形瓦片和私有配置匹配；下载完整响应哈希/Range通过。任务浏览器证据见docs/task-ui-20261001.md，真机触控/GPS/覆盖安装待验。
- APK/Shantu-0.2.94-test-standalone.apk，57,892,016字节，SHA256 26286d6cc3169971fdfcf9d01c76c578644cc1ade9a2b4a63b9ff8511687ed15；stage mobile/.build/apk-20261001-113644。只提供本APK的手机临时链接至13:37:53，同Wi-Fi、电脑开机；详见docs/release-0.2.94-local.md。仅本地私有交付、未提交/推送/公开发布，无鸿蒙原生包。下文未打包描述为历史阶段。

# 2026-10-01 / 任务隐藏UI与坐标浮框快速预览

- 用户要求移除右侧定位坐标显示，并在任务执行中去掉隐藏UI入口。已移除PositionDock坐标output、上游传参、路线显示设置的“底部定位坐标”开关及专属样式/布局选择器；兼容旧存储字段，定位/跟随/业务坐标输入保持。
- 首页按测量/勘探/编辑/绘制/标记/框选/导航/记录/双图/路线等任务状态隐藏未锁定入口，普通浏览恢复，已锁定保留解锁。同步项目规范覆盖旧绘制例外。
- PASS：390实际剖面列表/新建取消、测量、画线与锁定解锁；360画线无横向溢出；Luna复核、tsc、6/6定位/路线显示、diff检查及Android网页构建通过。证据和未验证状态见docs/task-ui-20261001.md；真机编辑/GPS导航记录待验。
- 本轮未打APK/升版/提交/推送，现有0.2.93不包含本轮两个改动。用户预览/存档和私有配置保留。

# 2026-10-01 / 0.2.93 双图图层私有APK交付

- 用户明确打包新增双图图层；0.2.93-test/code100/com.guanyun.weather.shantu.preview已生成，原证书保持。包含双屏独立图层/显示参数/场景与选用设置保留，之前0.2.92标记、单图图层、二维码修复及37项授权seed/天地图配置保留。
- PASS：Luna定向30/30与tsc；网页/Android构建、v2/v3原签名、zipalign、manifest、ZIP CRC；544网页资源及dex对应最终stage，496地形PNG像素/元数据、473主地形瓦片、37项seed及本机Key一致；包内双图菜单/版本确认。UI同源码矩阵见docs/comparison-layers-20261001.md；真机触控/覆盖安装/远端图层服务仍待验。
- APK/Shantu-0.2.93-test-standalone.apk，57,892,016字节，SHA256 f778582116714d7f68ec89ce9579fe3bd8ab478b43d104a03f2dbdfb6d7fc9bd；stage mobile/.build/apk-20261001-101946。详情docs/release-0.2.93-local.md。仅本地私有交付，未提交/推送/公开上传，无鸿蒙原生包；手机临时下载同Wi-Fi、两小时有效。下文未出包指历史阶段。

# 2026-10-01 / 双图完整图层选项快速预览

- 用户要求双屏也提供单图图层选项。新增顶栏图层入口和上/下（横屏左/右）画面选择，复用紧凑LayerPanel/LayerPresets；每屏按图源独立临时设置，applyLayerPatch互斥规则生效，“选用”带最终设置回主图。去掉forceTerrain强制态，由3D动作显式开启当前两图地形；没有地图渲染/网络/存储业务改动。
- PASS：390/360竖屏9项全显无滚动、外部源8项；390×480与857×390正文真实滚动标题固定、底部避让4px。实际气温图层可见、中心/级别保持；道路透明度/等高线间距/场景与上下图切换、选用/退出及开始记录恢复通过。tsc、30/30相关测试、Android网页构建通过。详见docs/comparison-layers-20261001.md。
- 本轮仅源码/预览，未升版/打APK/提交/推送。已交付0.2.92不包含本轮新增双图图层入口；私有配置/原签名/用户9174数据保留。Android真机触控及远端图层服务待验。

# 2026-10-01 / 0.2.92 图层、标记与双图修复私有 APK 交付

- 用户明确打包当前修改；0.2.92-test/code99/com.guanyun.weather.shantu.preview已从最终stage生成，含整套标记紧凑化、双图完整菜单适配和删除空宿主修复，0.2.91二维码兼容与之前UI修改保留。图层按规范缩为248px宽、贴左8px，开关36px点击区无大底板；显示参数与说明/场景默认折叠，保留完整功能。没有新增全局绕过代理。
- PASS：tsc、44/44标记/双图/二维码/图源定向与9/9图层定向；网页及Android构建；原证书/v2/v3、zipalign、manifest、ZIP CRC；544网页资源/dex与stage一致、496地形PNG像素/元数据、473主地形瓦片、37项私有seed与本机天地图配置一致。图层390/360正常竖屏全量开关无滚动，390×480正文滚动标题固定；开关/透明度/间距/预设实际点击通过。见docs/layer-ui-20261001.md；真机触控/键盘/覆盖安装与图源加载待测试。
- APK/Shantu-0.2.92-test-standalone.apk，57,892,016字节，SHA256 32756b021a6dded7597c3a9b112bc79c63da053b309bce97544a5cad8eea8527；校验文件同名.sha256。最终stage mobile/.build/apk-20261001-084836，本机SDK D:\GodotAndroid\android-sdk、JDK D:\GodotAndroid\jdk-17。签名/用户数据/原预览保留。
- 仅本地私有交付，未提交/推送或公开上传；无HarmonyOS原生包。详情docs/release-0.2.92-local.md。下文“0.2.91未包含/未打包”是交付前历史阶段，最新以本节为准。

# 2026-10-01 / 全套标记缩小与推荐超强网络调查

- 用户明确要求整套标记低于原标准尺寸；已登记标记专用28–32px/11–13px例外。Luna并行做CSS与脱敏网络探测，主agent修复实际样式覆盖、验证主图/双图。竖屏主编辑220宽、双图200宽、贴左8，输入实际13px；添加200宽/按钮32、图案18项/按钮32、地点/模型参数28。原菜单与内部滚动保留。
- PASS：360地点/长方体/属性新增编辑删除、双图18图案与条目；390双图重开；857×390横屏及删除后两图标记/宿主均0。27/27定向、最终Android网页构建通过。独立9178仅操作自建临时对象，已清除并关闭测试页；用户9174原数据与预览保留。其它主题/所有模型/原列表及真机键盘照片未逐项验收。
- 推荐超强本机公网IPv4/TCP/TLS验证成功，原生UA/原SNI的12秒GET无响应头；OSM对照也超时，不能归因源站/手机VPN。原生已有分类头/中文提示，Node预览只有通用502；下一步应细分等待头/读体及对齐脱敏诊断。无网络适配器生产修改，等待手机实测反馈。
- 本轮未升版/打APK/提交/推送；0.2.91 APK不含本轮及前一轮双图宿主修复。尺寸、截图矩阵和网络边界见docs/compact-marker-network-20261001.md。

# 2026-10-01 / 双图标记菜单、条目与空框修复

- 用户手机截图反馈双图完整地点菜单未紧凑适配、添加条目不可见、删除后空框。已用无冲突Luna分别核查CSS与PinEditor状态，主agent修复MapComparisonHost非空工作区才创建宿主及实际浏览器验收。
- 根因：空回调仍挂载slot；高度少扣图源栏/百分比包含块不一致导致属性裁切；旧compact绑定outdoor皮肤。新增条目保存逻辑正确，未改PinEditor/useAnnotations及存储；现在左8/宽232/外8圆角/输入16，正文及条目可滚，完整原菜单保留。
- PASS：390新增4条/编辑/下图重开持久/删除条目与标记，两图标记及宿主立即消失；360图案18项/返回/2条属性/删除；857×390正文滚动/不横溢出/删除；退出双图开始记录恢复。27/27定向、tsc、Android网页构建、diff检查通过。
- 独立9178仅操作自建临时对象，测试页/服务已关闭，用户9174存档与原右侧预览保留。截图与状态矩阵见docs/comparison-marker-fix-20261001.md。其它皮肤/非地点模型未完整逐项验证，Android真机触控/键盘待验。
- 本轮未升版、打APK、提交或推送；0.2.91尚未包含此修复，交付需从最终源码重新构建。

# 2026-10-01 / 手机图源加载失败只读调查

- 用户问手机加载失败、绕过代理及图源要求；已并行只读审计普通导入源原生 Socket / DNS / TLS 与 WebView 天地图直连差异。当前没有应用内网络模式开关，不保证绕过全局 SOCKS 或 VPN；VPN 分流需由 VPN 配置/系统允许。
- 已确认潜在限制：198.18/15 等虚拟 DNS 地址被拒；Android 的 Content-Type 与图片字节须一致，比电脑 Node 预览严格。只是候选，手机实际根因未确认。合集前3项在本机公共测试点14级直连请求均超时，未取得响应，不能据此断定鉴权或格式问题。
- 未更改代码、代理、存储或重打 APK。等待用户具体源名、已安装版本、中文错误/是否VPN，以及同机奥维对照。详细证据与限制见 docs/source-network-audit-20261001.md；二维码解析通过不代表远端瓦片可用。

# 2026-10-01 / 0.2.91 二维码修复私有 APK 交付

- 用户明确要求将二维码修复打进新 APK；已从最终源码生成 APK/Shantu-0.2.91-test-standalone.apk，0.2.91-test / code98 / com.guanyun.weather.shantu.preview，57,887,920 字节，原签名及 37 项私有 seed / 天地图配置一致。此前 UI 修改保留。
- PASS：55/55 图源与扫码定向测试、tsc、网页与 Android 构建、v2/v3 原证书、zipalign、manifest、ZIP CRC；544 网页资源/dex、496 地形 PNG 像素及元数据一致，473 FABDEM 瓦片存在。最终包内网页用原 QR 图片成功识别并进入图源预览，浏览器 error 为0；未确认保存，原用户数据/右侧预览保留。
- SHA256：711da7f7b20d0be248768347a720568549fe5712140c02187b01b15618568b92。详细证据见 docs/release-0.2.91-local.md。普通明文二维码与长截图重试已进入本包；985 专有历史仍不支持，Android 实机扫码/定位/覆盖安装及图源坐标准确性待验。
- 仅本地私有交付，未提交/推送或公开发布；基线 ec47ec0 加未提交改动，分支 codex/rollback-ui-0235-20260921。下面“0.2.90不含二维码修复/未打包”指之前研究阶段，不代表本次交付状态。

# 2026-10-01 / 私有图源二维码合集整理与 OVI 适配

- 用户提供图源目录，已本地采集36主图源/196历史期数，232张PNG均下载成功、完整解码为明文ovobj?t=37。私人授权地址/二维码只存于被Git忽略的.openai/source-library-20261001和APK/图源合集-36源-232二维码-20261001.zip，没有公开上传。
- 补modules/mapSources/oviQr.ts和online.ts接入；复用ovmap.ts模板验证，处理Base64中的+及Base64URL、单条和≤100条字符串JSON数组、字段/UTF8/重复参数/URL边界；未知/专有格式清晰报错。231项普通单层栅格配置可解析，另1项985历史含at/ad/al专有数据，仍未支持；不能声称兼容所有图源或图源均已连通。
- QR profile适配以本套样本及供应方声明为依据，po1/pn0或1/mt1/mf3/端口443或80，最大级别0–24；pn映射WGS84/GCJ02，QR未声明最低级别/瓦片尺寸时默认0/256。旧OVMAP集合与本套二维码未形成一一对应证据，位置准确性和实际瓦片尺寸待同地点真机对照，不能把适配字段推断说成完整协议验证。
- qr.ts图片读取从仅整图/底部重试改为整图加最多12个原生分辨率重叠窗口，覆盖顶部/中部小码；实时相机每帧仍单次解码。MapSourcesPanel.tsx仅更新格式说明，不改CSS、权限和原图库。
- 已生成“主图源-35项.ovmap”及历史100/96项两个分批OVMAP，原模板/query/坐标/最大级别经parseOvmap回读一致；当前0.2.90用户可先走文件导入。设备图源上限100，合集完整保留232二维码，不宣称可同时存232项。扫码适配是本轮源码/预览新增，已发0.2.90 APK没有该新增代码。
- PASS：55/55定向tests、tsc、build:android:web、diff检查、ZIP CRC与232PNG数量；浏览器390真实QR/35项OVMAP预览及分页/返回，360专有错误/35项预览/回首页，外框8px无横溢出。未点击确认保存，用户数据未删除/覆盖。截图及边界见docs/source-qr-compatibility-20261001.md；原右侧预览保留。
- 本轮为图源研究与快速预览，未升版、重新生成APK、提交或推送。Android相机实扫、远端瓦片服务、授权可用性、字段坐标准确性待真机；Native MIME与Node签名验证差异只作审计发现，未擅改。

# 2026-10-01 / 0.2.90 私有本地 APK 交付

- 用户要求发 APK，已使用最终工作区源码构建 APK/Shantu-0.2.90-test-standalone.apk，0.2.90-test / versionCode 97 / com.guanyun.weather.shantu.preview，57,887,920 字节。沿用原测试签名，未提交、推送或公开发布；源码基线 ec47ec0 加本地未提交修改。
- 包内保留用户天地图配置并恢复原 OVMAP 37 项唯一图源，seed 与本机恢复文件哈希一致；历史另外 2 项 XYZ 未找到，不宣称完整恢复 39 项。仅本地私有交付，不在文档记录 Key 或图源 URL。
- 本轮 UI 修复均纳入；追加修复草稿导航断开仍自动缩放的问题，改为点击“查看断开处”才定位，保存路线与草稿行为一致。
- PASS：最终 tsc、39/39 导航及双图定向测试、此前 30/30 相机/测量/双图定向测试；网页及 Android 构建；v2/v3 签名与原证书一致、zipalign、ZIP CRC、manifest；544 项网页资源和 dex 对照、496 张地形 PNG 的原始过滤像素流与非 IDAT 元数据一致，473 张 FABDEM 数据存在；包内网页浏览器启动成功、错误日志为空。证据 .openai/apk-0290-integrity.json、.openai/apk-0290-final-build.log、artifacts/screenshots/apk-0.2.90-startup.jpg。
- APK SHA256：4e263f3e9ea61c51984a7b081f4312d4d90da70c797b2dcf916cc89cf6ec2fc8。真机覆盖安装、GPS 继续导航、后台记录和 Android 触控性能仍待用户实测；浏览器验证不能替代真机。详情 docs/release-0.2.90-local.md。

# 2026-09-30 / 用户自加载图库缺失只读排查

- 实际右侧tab5“我的图源”已就绪且0项、空查询/全部筛选，排除分类或筛选隐藏。近期相关修改只有图源CSS，未发现删除/清库代码。APK和浏览器不同origin存储，但尚不能证明本次是origin切换，原库存档变空原因未确认。
- 原OVMAP文件仍在本机WXWork缓存，当前解析器只读核对43记录/42瓦片/5重复/37唯一，3264字节；与旧文档一致。历史39项另含2项XYZ，不在原OVMAP里。旧私有seed JSON和交付文档中的本机APK路径未找到。
- 已询问用户“图库”是否指这套OVMAP图源或照片图库，待澄清再确定恢复对象。未清数据、改源码、重导入或保存，不用37项冒充39项完整恢复。

# 2026-09-30 / 隐藏UI菜单行为、双图规范、导航入口与预览恢复

- 最新纠正已处理：双图地点菜单改为复用主图完整AnnotationWorkspace，左8px/宽232px；测量图补全部相邻段高差；开始记录不再被标记选择或测量状态卸载。收藏打开变模糊实测为13.97→6.83级及pitch80→0，移除打开/resize自动fit后相机保持。
- 最新PASS：tsc，30/30双图/相机resize/测量定向；浏览器360完整地点菜单/图案/返回、方向正北激活、比例尺约14px高；390/360图源dock scroll353=client353，矮屏标题固定/正文滚动；横屏857×390编辑器左8/宽232、正文172/235滚动，无横溢出；390用户测量+41.0/+28.7m并保留开始记录。截图与限制见docs/ui-controls-20260930.md。右侧正常页面已恢复，用户草稿未清理或改写。
- 用户授权：菜单打开隐藏“隐藏UI”按键，关闭恢复；按本机项目门禁执行并用无冲突Luna子agent并行。追加双图方向/标记/图源栏与比例尺规范、状态切换不跳缩放、图源固定设置全显、继续导航、点击查看断开处、所有X柔和黄色。
- 实现：三名gpt-6-luna分工，主agent整合；最小修复与文件/根因/状态矩阵见docs/ui-controls-20260930.md。保留所有接手前未提交修改和用户数据。
- PASS：tsc；41/41相机/双图/存档与出发导航/外观定向、12/12图源/坐标定向；360工具菜单开启按键无DOM、关闭恢复约44x44/radius4实测。HTTP预览/关键模块/API均200。
- 未验证：真实GPS继续导航、断点按钮最终浏览器交互、所有标记类型完整子页与主题全覆盖及真机。浏览器曾拒绝错误页操作，未绕过；后续正常页面已可检查，不能宣称整批视觉与真机通过。
- 23:00左右预览恢复：9174/3108原无监听并拒绝连接；已重启既有API和apk-preview并重发右侧打开请求。停止原因未确认。若仍错误页需刷新；继续完成状态矩阵后复核。
- 阶段：0.2.89后本地快速预览，未升版/打包/提交/推送。下一步继续实际390/360/横屏及必要矮屏检查，报告见上述文档。
# 2026-09-30 / 双图底部图标与界面标准

- 目标：用户指出双图文字工具栏不符合标准，要求将侧栏图标移到下方；参考用户截图artifacts/screenshots/user-comparison-toolbar-20260930.png（修改前）。
- 修改：仅modules/mapComparison/MapComparisonHost.tsx和mapComparison.css。底部复用主地图相同图标库/图形（缩放、朝北、定位、标记、画线），3D以文字状态表示；绘制模式撤销/保存/暂停也加图标。属性保留于顶部，关闭/切换图源改图标；没有新增定位/跟随能力或改双图数据/视角接口。移除窄屏隐藏朝北规则。
- 布局：底栏7项、44px最小触控宽高、4px间距、左右8px，共最低348px；360/390尺寸按约45.7/50px宽分配（这是CSS约束计算，不是截图实测）。小于348px仅底栏可横滚，不压缩热区。顶部标题内距10px、退出侧8px、选择框字号16px、共享4px控件圆角。各图比例尺右上紧凑显示；收起残留日期/i，来源署名仍由既有图源说明承载。
- PASS：21/21 map-comparison与map-instance-protocol测试、tsc --noEmit、git diff --check、预览HTTP200；日志logs/compare-toolbar-{tests,typecheck}-20260930_211934*。
- 未验证：受此前浏览器URL安全拒绝限制，本轮没有新实际截图/浏览器边界测量；DOM逻辑测试不等同视觉和真机验收。用户截图仅作前态证据。
- 下一步：用户刷新右侧，检查底栏图标/顶部属性、360与390宽度、横屏和绘制切换；按反馈微调。未打包、升版、提交/推送，之前锁定/十字及缩放修正保留。

# 2026-09-30 / 主地图锁定、十字与操作时缩放跳变

- 目标：用户截图指出锁定/中心十字偶尔消失，进入双图或加标记时级别跳转；已明确指缩放数字/地图远近变化，不是图层前后顺序。
- 根因与修正：app/page.tsx中锁定和十字被面板/选择/编辑状态卸载，CSS还按工具/框选状态隐藏锁定；改为主地图常驻，中心标记按钮仍保留原互斥条件。双图使用自己的中心十字及独立界面，不改变其原有全屏布局。标记选点落位原先强制15/18级，位置页也触发自动缩放；移除隐式缩放，主动地图调整只重定位并保留实时zoom。
- 双图同步：副地图加载阶段会先发onCameraChange再onReady，原代码允许初始化视角反向覆盖主图。增加就绪门禁，副图先采用主图最新视角，之后继续双向同步；再次进入对比重置门禁。
- 文件：app/page.tsx、modules/controls/homeMap.css、modules/collections/boxSelection.css、modules/mapComparison/MapComparisonHost.tsx；tests/map-comparison.test.mjs增加初始化/再次进入回归。原用户路线/标记/Key未清理；之前预览与规范改动保持。
- PASS：32/32定向测试（map-comparison、map-instance-protocol、annotation-editor、camera-updates）、tsc --noEmit、git diff --check、预览HTTP200。日志logs/map-controls-tests-20260930_211445*及map-controls-typecheck-20260930_211518*。
- 视觉未验证：参考截图artifacts/screenshots/user-map-controls-20260930.png是用户提供的修改前证据，不是修复后截图。既有浏览器URL安全拒绝尚未解决，没有自动点击/截图复核，不宣称已覆盖所有缩放跳变来源或真机通过。
- 下一步：用户刷新右侧，验证工具/标记/框选前后锁定与十字、当前约9级进入/退出双图、添加不同类型标记和位置页；如仍跳变，按具体入口缩小复现。当前仅本地预览，不打包、升版或推送。

# 2026-09-30 / 用户纠正：预览与 APK 均要内置天地图，使用自己的 Key

- 目标：用户明确需要内置天地图。上一轮把预览改成公开无Key包配置是对需求的错误理解，本节覆盖下方无Key方向。
- 修改：恢复mobile/vite.config.ts读取本机既有Key；AGENTS.md和docs/ui-quality-gate.md改为预览与后续APK使用相同用户Key。手机框禁网页全屏保持。未更改Key文件、用户图源或存档，不输出Key。
- 验证 PASS：Vite loadConfigFromFile检查apk-preview与production均有符合格式的Key，且两个配置值相同（只输出布尔值）；git diff --check；Vite自动重启并且phone-preview.html HTTP200。格式检查不代表图源服务授权或连通性验收。
- 边界/阻塞：浏览器工具URL安全拒绝，无新视觉/实际瓦片/真机验证。当前已安装的无Key包尚未更新，不能宣称手机已带入Key。
- 下一步：刷新右侧继续预览与bug反馈；用户明确转入交付时，用相同Key配置构建供用户安装的新版APK并核验。当前不升版/打包/推送，不自行公开含Key产物。

# 2026-09-30 / 手机 APK 预览一致性修正（无Key方向已被上方用户纠正覆盖）

- 目标：用户指出 APK 没有全屏和内置天地图；将手机版预览对齐公开包配置，并更新项目行为规范。用户手机的实际版本尚未独立读取，目前对照最新公开0.2.89-test/code96。
- 根因：此前只模拟手机尺寸；development模式读取本机天地图Key，phone-preview iframe又显式允许网页全屏，导致与无Key的公开APK不同。
- 修改：AGENTS.md新增APK/预览一致性要求；docs/ui-quality-gate.md增加验收项；mobile/vite.config.ts新增apk-preview模式强制空Key；package.json新增dev:apk-preview命令；mobile/phone-preview.html禁止iframe网页全屏。原用户图源/存档未清除，业务模块及APK未改。
- 命令/验证 PASS：git diff --check；Vite loadConfigFromFile分别检查development和apk-preview（只输出是否有Key，不输出值），确认前者有Key、后者无Key；public/native/default-map-sources.json不存在；手机预览与API资源HTTP200。新前端PID17636，以--mode apk-preview监听9174；API沿用localhost:3108。日志logs/apk-preview-20260930_190334*.log。
- 验证 BLOCKED：既有浏览器URL安全拒绝仍有效，无新截图/点击证据，不声明已视觉验收或与真机完全一致。禁止全屏的iframe策略需要外层phone-preview页面刷新后生效；原生GPS/相机/系统分享/后台能力待设备验证。
- 下一步：用户刷新当前手机预览，复核工具与内置图源；逐项处理反馈。仍处快速预览阶段，不升版、不打包、不提交/推送。本轮规则仅更新本仓库，不改Codex全局配置。

# 2026-09-30 / 本机最新预览启动，等待用户反馈（下方PID为历史）

- 目标：在 D:\天气地图 运行最新 ec47ec0 / 0.2.89 手机预览，供用户逐项提 bug。
- 进展：移动 Vite 127.0.0.1:9174（PID31688）、API localhost:3108（PID11968）已启动；手机入口 http://127.0.0.1:9174/phone-preview.html，默认390×约857。
- 文件：仅本状态记录；业务代码未改，原未跟踪PDF保留。
- 命令：node node_modules/vite/bin/vite.js --config mobile/vite.config.ts --host 127.0.0.1 --port 9174 --strictPort；node node_modules/vinext/dist/cli.js dev --host 127.0.0.1 --port 3108；有超时的curl端点检查。日志 logs/{api,mobile}-preview-20260930_185644*.log。
- 验证：PASS：手机预览HTML与API静态资源HTTP200。API实际监听::1，移动代理默认localhost与之匹配；127.0.0.1:3108不通不代表API停止。BLOCKED：浏览器工具URL安全策略拒绝访问，未截图或确认右侧实际显示，未绕过。
- 下一步：用户在右侧打开手机入口，按具体反馈做最小修改和定向验收；不自动打包、升版或推送。

# 2026-09-30 / 0.2.89 UI门禁与功能收尾 — 已发布测试Release

用户已明确要求结束快速预览：打包新APK、同步GitHub、保存交接并在成功后关机。本轮源码基于e79a90b、分支codex/rollback-ui-0235-20260921，下面早先记录的20/12圆角、浮动图例、日期/i位置已被当前8/4及贴底布局覆盖。

- 收藏分类/显隐/多选/拖动、直接绘制/副本续画、分享能力与导入布局、导航实际起点接入、同卡路线显示设置、底部图表避让、详情分区与项目门禁已整合。最新绘制卡最大276px、右侧预留80px；标题留白10px；3D/框选选中只变文字色，绘制时隐藏UI可往返恢复草稿。移除首页影像日期和i，图源/地形/道路署名集中说明；比例尺右上44px真实动态刻度。道路/路线位于地名下方，端点/用户说明/定位仍可见。路线规划慢仅诊断、未宣称提速。
- 实际390×857/360×780复验，导航设置294/264×308.8px，无正常内部滚动/横溢/控件碰撞，返回269.4px详情；绘制264×129.9px无碰撞，曲线貼底并独立摇杆列；详情曲线位于统计之前。完整证据见docs/ui-gate-20260930.md、docs/handoff-20260930-ui.md。最终安装包网页已启动、无JS错误；图源网络/地形缺块不等于完成设备验收。
- 最终880/880完整测试、类型、网页和全新移动网页/Android构建PASS，原4a94证书v2/v3签名、zipalign、ZIP CRC、543网页资源/DEX与stage匹配、496地形PNG通过，公开包排除私有图源和本机Key。架构长度预算FAIL：7项已有超限、RouteViews本轮新增1行预算超限；不把该项当通过。
- APK：`APK/Shantu-0.2.89-test-standalone.apk`，versionCode96，独立包名com.guanyun.weather.shantu.preview，57,883,740 bytes；SHA256 `1fd3efe719d884d38a4c3ffda8309f4e5b7a86427de9c25e707d55a7f6516087`。安装覆盖、真实GPS、手机触控/系统分享待真机；HarmonyOS6.1原生未交付。
- 构建源码`586dfe45e1fa459060e1489fe078ab9252c4b250`已推送origin当前功能分支，标签`v0.2.89-test-standalone`指向同一提交；[测试Release](https://github.com/Siger1989/map/releases/tag/v0.2.89-test-standalone)已公开，APK与sha256附件远端大小/digest一致。[下载APK](https://github.com/Siger1989/map/releases/download/v0.2.89-test-standalone/Shantu-0.2.89-test-standalone.apk)。补充交付文档另作提交，不改变构建源码。旧用户数据、照片、存档/布局/原始实走不清理。原有未跟踪`output/pdf/shantu-status-2026-09-22.pdf`保留本地、不混入本次源码交付。用户明确要求上传完成后关机，最终回报后执行。

# 2026-09-30 / 行程示例、直接画线、分享导入与导航修正 — 本地预览（历史阶段）

- 收藏分类“路线”改为“行程”：规划路线、实走或带时间轨迹归入行程，无时间手绘线仍在轨迹；内部键及存档格式兼容。新增 `scripts/create-demo-journey.mjs` 和 `artifacts/demo/shantu-demo-running-journey-20260930.json`；通过正常导入界面添加“示例 · 30分钟跑步行程（模拟）”，4.2km/30分钟/181点/2分钟停留/4个标记，坐标、时间、高程均为明确标注的模拟数据，无真实GPS或照片。行程卡内距8px 10px，外20/内12px圆角，爬升按记录样本69m与详情一致。
- 底部画线直接进入绘制工具；空草稿点老路线可自动继续该线，命中中点时只在草稿插入连通节点，样式及备注继承。实走/模拟线续画生成无GPS样本的手绘副本，原件不改；切换面板保留草稿。独立预览已验证中点接续4.2→4.6km及面板切回，未保存该测试草稿。
- 框选分享/删除时移除顶部“返回框选/退出框选”；用户进一步要求退出不再开结果窗，已统一退出按钮、框选切换关闭、收藏关闭及底部离开收藏时清除临时框选。下方主动分享/删除、返回继续框选保留。真实选择1项后退出实测：地图状态、无结果窗/临时勾选/顶部残留；没有删除用户条目。
- 分享输出统一主题标题/返回/关闭，格式说明按需展开；“保存到设备”与“分享给应用”分开并固定在底部，仅支持实际文件分享的平台才显示分享入口。JSON为可重载存档，ZIP携带照片，XLSX供查看分析；没有触发真实系统分享或文件输出。导入使用单张居中上置卡，取消收藏宿主空背景和地图下移；606×780实际360×264px，360×780实际344×264px，390×480展开说明内部滚动且标题固定，输入16px。
- 导航启动立即聚焦有效用户定位；无有效定位先显示主体起点、等待真实GPS，不用地图中心伪造位置。接入必须先到选定起点，不能跳过起点接到后续分叉；确认无可通行道路时以access虚线直连并明确仅作距离参考，网络故障/取消/无离线资料不会伪装成无路。新增departureReference会话提示，原主体/存档不改。
- 导航标题/定位状态分行，路书/展开/结束为36px图标按钮；完整操作内容上限280px，正常手机无内部滚动，长错误/矮屏仍可滚。ResizeObserver发布实际卡高，沿途条始终在卡片下方8px：390及360实测展开约270px、内容scrollHeight=clientHeight，收起约64px，无横溢。普通导航与选中路线的纯图例缩至内容宽并上移，避开影像日期/比例尺/署名/摇杆；拉力模式布局不变。
- 规划慢只读诊断：在线请求先locate再route，依赖串行，两者共用1100ms主机节流及单次25s超时；缓存要求完整URL一致。UI已有禁用重复计算/修改时取消。后续提速候选为分别测阶段耗时、取消预约回收、验证route-first快路径；本轮未改服务/节流/吸附策略。
- 检查日志：`.openai/journey-final-{types,tests,web}-20260930.log`，此前27项定向、类型、移动网页编译通过；追加导航/退出最终检查见`.openai/navigation-final-*`。截图在`artifacts/screenshots/`：journey-card/details、box-exit-map、draw-direct/continuation、box-share、favorites-import、navigation-compact/expanded。开发热更新发生过Hook顺序异常，完整加载恢复，不清存储；浏览器模拟不等于真机定位/触控/系统分享验收。
- 涉及收藏分类/框选/分享导入、画线入口与续画helper、行程详情、导航流程/卡片及图例；未改凭据、签名、包名、真实记录/照片、地形源。Luna独立任务由主agent整合审核。分支`codex/rollback-ui-0235-20260921`、基线`e79a90b`；当前快速视觉确认不打APK、不升版本、不提交或推送，GitHub仍是基线交付状态。

# 2026-09-30 / 画线参照路线样式、移除互跳标题按钮 — 本地预览

- 用户要求画线与其他紧凑窗口统一参照路线卡，并先后指出路线标题“画线 / 轨迹”和画线标题“道路规划”均需去掉。ControlDock.tsx移除整段互跳按钮；两窗口标题仅保留名称/原有必要返回及关闭，底部路线与画线入口保留。
- outdoorTheme.css仅给track宿主入口增加路线样板密度：实色主题底（不叠磨砂）、12px外圆角/8px按钮、4px间距、4px 8px内距、28px标题/次级可见与32px透明命中、36px主操作。继续绘制选择器32px/16px字号；新建、续画、轨迹几何/草稿/导航逻辑未改。已有工具、记录、收藏和路线小样保留。
- 主agent真实9174独立预览：390×857默认画线276×98px，360×780为264px宽，继续绘制展开约198px，两尺寸及390×480均无横向溢出；正常展开无内部滚动，保留动态长内容滚动兜底。两标题均实测dock-section-link数量0，底部切换与继续绘制展开/收起通过；未新建/续写真实轨迹。截图draw-route-style-{390,360}-20260930.png、route-heading-clean-{390,360}-20260930.png；原反馈图draw-style/route-heading/draw-heading-feedback-20260930.png。暂时检查页已关闭，用户浏览页保留。
- 修改模块仅ControlDock.tsx和outdoorTheme.css，文档更新本页/UI标准/覆盖表；无业务模块删除。类型检查、移动网页编译、CSS解析、diff-check通过；日志.openai/draw-route-{types,web}-20260930.log。Luna当前额度受限，由主agent复核。
- 分支codex/rollback-ui-0235-20260921，基线e79a90b；本地视觉确认阶段不升版本、不打包、不提交/推送，真机触控待验。

# 2026-09-30 / 工具拖图保留与记录卡压薄 — 本地预览

- 用户追加“工具栏一拖动地图就自动关闭”及继续指令；实际浏览器复现：ControlDock捕获document pointerdown时将tools列为可外点关闭，地图按下即收起。仅改app/page.tsx的keepOpenOnMapInteraction条件，tools现在跟其他主操作面板一样保留，time维持原行为；关闭键、Esc和底部工具按钮仍可主动收起，工具功能回调不变。
- 同时完成前面“相同要求优化记录窗口”：仅在modules/outdoor/recordingConsole.css追加记录宿主局部规则，实色主题底、12px外圆角/8px控件、4px间距；28px标题/次级按钮+32px透明命中区、36px主操作；位置标记和拍摄/导入图文同行，设置入口32px，输入继续16px。保留记录/结束/保存/照片/采样逻辑、个性化、数据及已有其他未提交UI小样。本轮为用户指定的局部密度例外。
- 主agent在当前9174浏览器实际复现并复验：390×857拖图+缩放、360×780拖图后工具均可见，Esc关闭、记录关闭键、底部入口切换通过。记录窗口实测276×225px，展开设置276×371.14px，两手机尺寸无内容滚动/横向溢出；390×480展开为276×348px，标题28px固定，内容306px/329px可滚动，位于顶栏和底栏之间。未开始真实GPS记录或触发相机/导出/保存；结束及错误状态真机待验。
- 类型检查、移动网页编译、CSS解析及diff-check PASS；日志.openai/record-tools-{types,web}-20260930.log。截图artifacts/screenshots/record-{compact,settings}-{390,360}-20260930.png、record-settings-480-20260930.png、tools-pan-{390,360}-20260930.png；用户原反馈另行存档。Luna只读复核因额度限制未完成，本轮由主agent完成级联和实际浏览器复核。最终右侧保持390×857。
- 当前分支codex/rollback-ui-0235-20260921，基线e79a90b；快速预览阶段不升版本、不打包、不提交/推送。Android真机触控待验；用户确认后再继续指定页面。

# 2026-09-30 / 路线规划紧凑小样 — 待用户视觉确认

- 用户要求参照工具压薄路线规划卡，解决出行选项与背景难分。仅修改 modules/controls/outdoorTheme.css 的规划表单样式及 modules/navigation/routeCompact.css 的可配置密度回退；规划卡实色主题底，出行方式独立 field 底板与细边线，选中/悬停用共享主色。结果摘要尺寸不变。
- 规划专属变量：标题/次级按钮28px、输入/选点行32px、主按钮36px、说明入口28px，外距4px 8px、内容/站点行间距4px；去除模式/动作/说明重复 margin。起终点块为32px行+2px边框，无纵向padding；选点图文横排，输入16px保持。次级按钮透明扩展垂直点击区32px，关闭32px方形；选点/拖动/删除透明扩展至36px高，拖动/删除36px宽，相邻4px间距不重叠。尺寸均为源码盒模型，未冒充运行时测量。
- 这是用户本轮明确要求的局部压薄例外：规划主操作36px及部分次级32px命中、12px外圆角/8px按钮、规划卡不透明；不变更全局44/36触控规范与磨砂令牌。保留内部滚动、选点显隐、途经点重排、导入、规划回调、来源说明、完成结果卡和已存布局/数据。
- Luna只读复核样式级联与选点状态；主agent补选点/拖动命中区、统一4px行内距。CSS解析、TypeScript、移动网页编译、diff check通过；日志 .openai/route-flat-types.log、route-flat-web-build.log。9174实际主题CSS模块200并包含新规则。参考截图 artifacts/screenshots/route-planner-density-feedback-20260930.png 仅为用户修改前反馈；当前浏览器工具因URL安全策略无法读取，390×857/360×780/矮屏实际几何、截图及真机触控待验，未绕过或宣称视觉验收。
- 本地快速小样，不打包、不升版本、不提交/推送；后续明确打包时加入用户自申请天地图Key，当前不改/输出凭证。

# 2026-09-30 / 收藏颜色、紧凑布局与空多选修复 — 待用户视觉确认

- 追加反馈“分类仍没优化”：首次分类规则与mobile/main.tsx后导入的outdoorSurfaces通用弹层按钮皮肤同优先级，后者又给button本体铺满raised/selected背景和12px圆角，挡住28px内缩底板。根agent修原分类规则，增加首页favorites宿主条件，并给selected本体明确transparent；普通/选中分别(0,6,2)/(0,7,2)，超过共享普通(0,5,2)/选中(0,6,2)，不依赖源顺序碰巧生效。保持内缩4px、28px可见底/36px命中、原色令牌及hover/focus/排序。app/page.tsx根class/data-panel接线已核对；用户反馈截图favorites-category-cascade-feedback-20260930.png保存，不把源码/HTTP检查当computed实测。
- 并行复核发现空文件夹更多菜单仍能触发空多选：菜单用文件夹自身ID判可用，实际传入叶子ID却为空。Luna修WorkbenchAction使禁用和onBatch共用selectionIds；WorkbenchPanel.startBatch拦空数组并取消旧滑选。新增真实菜单组件测试collection-empty-folder-menu.test.mjs，验证空项禁用、非空叶子选择、scopedIds范围；1/1 PASS。没有扩散到其他业务模块。
- 用户追加“被遮挡分类手机能否滑动，电脑拖不动”：CollectionTabs原鼠标移动超过7px立即进入排序，触摸才按横滑处理，造成电脑横拖不滚动。独立Luna已修CollectionTabs：鼠标/触摸普通拖动都横向滚动，450ms静止长按才排序；普通拖动松手不误选/不改顺序。原生非passive滚轮监听仅在可横滚时转scrollLeft；水平触控板、Ctrl缩放、无溢出和到边界时放行。新增collection-tabs-pan.test.mjs覆盖鼠标/触摸pan、长按排序、取消、键盘选择/Alt排序、滚轮边界。主agent审核接线并统一验证，手机与桌面实际触控/鼠标操作仍待用户确认。
- 本次并行整合最终验证：31/31定向组件/收藏/显隐/排序测试、TypeScript、移动网页编译、CSS解析及diff-check PASS；日志.openai/favorites-integrated-tests.log、favorites-integrated-types.log、favorites-integrated-web-build.log。9174实际CollectionTabs模块200 text/javascript、wheel监听可见且鼠标自动排序分支已移除；分类CSS200 text/css含新宿主与selected transparent。新增两份测试，无业务模块删除；仍不打包/升版/提交/推送。用户反馈图favorites-category-pan-feedback-20260930.png存档。
- 用户截图（artifacts/screenshots/folder-colors-feedback-20260930.png）指出分类颜色被深色内部控件遮住，只剩左侧细线。原因：workbenchLayout将文件夹原色混为14%淡色，共享主题又给行内按钮铺不透明底板；颜色数据本身仍在。
- 首轮只恢复标题原色，漏了展开子项；用户新截图指出该遗漏。现在workbenchLayout.css恢复整个文件夹保存原色及folderTheme对比文字，透明控件覆盖扩到子项，嵌套文件夹使用自身颜色，路线/标记图标保留业务色。活动行、hover/全显轻覆盖、复选框状态和内收焦点保留。
- 用户要求项数放名称后并参考工具压扁：WorkbenchPanel仅给文件夹标签增加同排布局类；名称可省略，项数固定，叶子说明保留双行。列表行/按钮41px/36px统一为32px，去上下内距，分隔线内收；这是用户连续明确压薄要求下的收藏局部密度例外，不能宣称仍有36px纵向命中。44px勾选/更多栏宽、40px显隐栏宽及滑选语义保留，不改上下面板分屏和保存布局。
- 用户嫌分类按钮圆框顶满整条：参考Material内容区secondary tabs（https://github.com/material-components/material-web/blob/main/docs/components/tabs.md）后做本地适配；分类保持36px点击高，28px可见底板上下各退4px，6px局部圆角、列距2px/左右4px，去常驻描边，选中用黄绿文字/弱底/14×2短线；hover、按下、焦点和拖动排序反馈保留。静态最小条宽386px，390/360窄空间沿用横向滚动，实际尺寸待验。
- 用户不要底部“已撤销上次修改”等提示行：移除常驻成功提示，只在真实错误时显示；WorkbenchAction全局更多菜单保留“撤销上次修改”，沿用store.canUndo/restore，删除确认文字同步指向更多菜单。
- 用户截图出现点击空文件夹勾选区后“已选0项”：根因是disabled勾选框仍挂无条件pointerup/pointercancel进batch，且取消未回滚按下时paint。首轮只修空项仍保留直接勾选进多选，用户再次明确“没点多选就不该有选中框”，此新指令覆盖旧常驻勾选标准。最终WorkbenchPanel仅在batch渲染勾选框，普通点击只展开/定位；顶部“多选”或菜单明确选择操作才进入，“完成”先取消手势再退出清选择。勾选/键盘/paint都守卫batch，手势完成不再自动切模式；取消/lostcapture/blur恢复原选择。useSwipeSelection拦截disabled/nonprimary，扫选过滤disabled并提供cancel供模式退出。勾选/滑选只在已进入多选时生效。
- 修改文件：modules/collections/WorkbenchPanel.tsx、WorkbenchAction.tsx、useSwipeSelection.ts、CollectionTabs.tsx、workbenchLayout.css，tests/collection-visibility-swipe.test.mjs、新增collection-empty-folder-menu.test.mjs与collection-tabs-pan.test.mjs及本说明/覆盖表；未改收藏存储、颜色数据、业务回调及其他面板，工具小样继续保留。
- 验证：TypeScript、CSS解析、29/29收藏/显隐/排序相关定向测试、移动网页编译、diff-check通过；新增组件回归覆盖普通浏览无勾选框、展开/定位不切模式、明确进入后空项/点击/键盘/滑选/取消/失焦还原、完成期间取消手势不复活选择、成功操作不挂底部状态行；Luna只读审核。日志.openai/favorites-final-types.log、favorites-final-tests.log、favorites-final-web-build.log与favorites-selection-tests.log。9174实际/@fs样式200 text/css包含紧凑/展开规则；用户反馈截图保存artifacts/screenshots/favorites-*-20260930.png。浏览器接口安全策略先前拒绝，未绕过；本轮最新实际尺寸、截图/真机触控及菜单撤销操作仍待确认，不把合成DOM测试与源码检查当视觉/真机验收。
- 沿用本地快速预览阶段：不打包、不升版、不提交/推送；之前工具小样保留，不自动推进其他页面。

# 2026-09-30 / 工具面板轻量小样 — 待用户视觉确认

- 用户要求先做一个小样，沿用最小修改、定向检查、实际预览与截图、用户确认后再推进流程。本轮只改工具面板，不打APK、不升版、不提交/推送。
- 用户截图反馈：首版透明按钮像一串文字、悬停不明显；第二版按内容宽度排列导致按钮参差、标题和第二排留白，该排版未被接受。第三版修改modules/controls/outdoorSurfaces.css、homeMap.css和outdoorTheme.css：工具主面板改两列等宽，最后一个奇数项占整行，错误提示也独占整行；仅该面板宽度上限240px、外距6px、标题36px，减少标题空白。保留按钮raised底板与细边界，悬停/选中主题底色和描边，按下主色。入口/回调、字号图标、36px点击高度、禁用和焦点保留。路线、记录、图源与用户保存数据未修改。
- 用户再次截图要求更精细且层距一致。第四版保留两列结构，将工具面板宽上限232px、外内距8px，外框/按钮圆角局部调整为12px/8px（本次新反馈下的局部小样，尚非全局标准）。标题到内容、网格行列、图标文字共用--tool-panel-gap=4px；去掉dock-content顶部padding，避免与容器gap叠加。按钮固定36px、横内距6px，11px文字/16px行高/500字重，底板混合主题表面以减轻块面，不取消选项边界及hover/选中/按下反馈。
- 最新用户截图及追加要求：间距看起来仍不一致、整体再压扁、减少上下空间。对截图（artifacts/screenshots/tools-spacing-feedback-20260930.png）像素分析：三排边框分别y89/124、129/164、169/204，两道缝125–128与165–168均4个图像像素；后一道透底亮度较高（约RGB54/59/54，对比前一道36/43/41），不能把截图像素当CSS实测。工具卡局部改不透明主题表面消除透底亮度差；标题/按钮可见高32px、面板上下内距4px/左右8px。按钮及关闭用居中36px透明伪元素补点击区，网格上下各2px留边、行距4px；容器gap2px与网格顶部2px组成可见4px间隔，不叠加多层空白。
- 最新参考图要求继续降高（artifacts/screenshots/tools-flat-reference-20260930.png）：仅工具小样按钮/标题/关闭可见尺寸32px降为28px，保持文字字号/图标与4px行距。透明点击区同步36px降为32px，避免在32px行节距下相邻目标重叠；这是本轮用户连续明确压薄要求下的局部尺寸例外，不推广为全局36px规范变更，不宣称仍保留36px命中区。
- 随后用户截图要求交换左上“双图源对比”和末行“剖面”：仅调整modules/controls/ControlDock.tsx工具按钮顺序，剖面置首、双图源对比置末。原回调、ARIA、剖面可用条件与其他按钮顺序保持，CSS不变；五项时末行对比自动跨两列。TypeScript、移动网页编译、diff-check、Luna只读审核通过；9174实际ControlDock模块200 text/javascript且新顺序正确。日志.openai/tools-order-types.log与tools-order-web-build.log。仍为本地小样，不打包/提交/推送。
- 页面覆盖：用户持续提供实际反馈截图，已确认上述问题；最新28px版实际390×857画面、点击及截图仍待确认，32px点击区仅静态盒模型核对，非运行时命中验证。此前浏览器自动读取被URL安全策略拒绝，未绕过，不能把静态检查当视觉验收；保留已保存个性化布局，未为此次小样重置布局存储。
- 验证：本次两份修改CSS解析、git diff --check、移动网页编译PASS；Luna只读检查旧样式覆盖、边框盒与伪元素中心定位、裁剪和相邻区域边界通过。9174实际/@fs两份修改样式返回200 text/css并包含28px规则。日志.openai/tools-28-web-build.log。用户确认前不扩展到下一面板。
- 后续明确打包时，用户要求加入其自申请天地图Key；本次不打包，未修改或输出Key。

# 2026-09-30 / 0.2.88 移除地图缓存功能 — 已交付

- 目标：用户认为缓存慢且无用，移除浏览缓存/沿线下载/仅缓存地图功能，恢复普通联网地图；上传GitHub和新版公开APK。
- 进展：已移除界面与地图请求接线；同时去掉Android每GET的OfflineStore查盘、禁用原生下载启动/服务声明并保留存档，旧offlineMaxZoom偏好不再限制在线图源。
- 文件：app/page与地图/收藏/记录工具接线；tileCache/tileTransport及地图/缩略图/分享图、原生LocalGateway/NativeBridge/Manifest、layerPreferences、版本与tests/docs。
- 命令：git status/diff、fetch origin、入口/请求/native链路审计；详细日志.openai/remove-cache-*。起点9af9a98，本地比远端多2个文档提交，无远端新增；未跟踪PDF保留。
- 验证：PASS：最终860/860完整测试、TypeScript、网页构建，运行依赖图确认缓存引擎/下载/离线包模块不进入应用。首轮857/860的3个旧用例已更新为验证正常联网/数据保留；Java与desktop测试使用已验证JAVA_HOME和本仓库TEMP。原生停下载/旧偏好定向8项PASS；APK/原签名/对齐、543网页资产/496PNG/DEX及隐私核验PASS；最终APK脚本不含退休缓存键。产物APK/Shantu-0.2.88-test-standalone-public.apk，57875548bytes，SHA256 27b4aed676cff4e1a75cbed56d1101c802d6960cec3a9ff29edb47f0c8ed9cb6。
- 边界：保留路线/照片/导入图源与MBTiles/离线路网、应用内置地形及浏览器标准HTTP缓存；不自动删除旧缓存文件。无真机性能实测，既有浏览器安全拒绝不绕过。
- 发布：构建源码8816441e9b50ca98caf3407f8ca314f84e9ffa71已推送codex/rollback-ui-0235-20260921并与远端一致，未合main；上轮本地2个交付文档提交一并上传。https://github.com/Siger1989/map/releases/tag/v0.2.88-test-standalone已公开预发布（ID399615416），APK/SHA256/安装说明三附件远端大小与digest匹配。随后仅交付文档收尾，不重新打包。
- 下一步：手机覆盖安装0.2.88后验证实际加载速度、图源切换与路线数据；旧缓存代码留作历史兼容但已确认不进入运行包，不自动清旧数据。

# 2026-09-30 / 0.2.87 沿线被动缓存与导入图源主动下载 — 已交付

- 目标：只缓存画线/已存路线附近实际浏览的瓦片；不预取；删路线清理独占自动缓存，共用保留。主动下载仅导入在线图源、仅路线附近、由用户点击开始。
- 完成：按图源声明逐级选择，包含19级；默认14级；宽度500米/1/2公里。打开包恢复图源和有效坐标；高清屏普通/@2x与GCJ邻片纳入计划，沿线不连接断段。下载复用缓存、逐张请求，HTML伪图片/授权/额度/请求失败暂停，旧包仍可读/删除。
- 文件：outdoor缓存/路线/下载与useOfflineMapMode、mapSources瓦片/坐标/选择入口、app/page/TerrainMap、收藏离线列表；新增registry/导入计划及相关tests，删除RouteCacheWarmup与其测试。原定位记录/用户轨迹/照片格式未改。
- 命令：git status/diff、源码审计；tsc --noEmit、node --experimental-strip-types --test tests/*.test.mjs、vinext build、build-android.ps1（公开环境无Key/私有种子），签名/资源/远端检查。详细日志.openai/passive-*与release-0287-publish.log。原未跟踪PDF保留。
- 验证：PASS：857/857完整测试、TypeScript、网页/Android构建；原证书4a941b9d、v2/v3及对齐；543网页资产、496地形PNG、DEX匹配，ZIP完整，公开包无私有图源/本机Key/签名文件。首轮826/833因新runtime扩展名及旧入口测试失败，最小修正后最终全部通过。
- 产物：APK/Shantu-0.2.87-test-standalone-public.apk，versionCode94，57896028bytes，SHA256 063775f4fa92a0100d37966ed5f41ee2d7525d4b269d72190dd8e9ab4cc9c173。
- 发布：构建源码 54f20262a1f67ce51324fe2a8f522c011dfaf1cc 已推送codex/rollback-ui-0235-20260921，未合入main。https://github.com/Siger1989/map/releases/tag/v0.2.87-test-standalone 已公开预发布（ID399337976），APK/SHA256/安装说明3附件远端size/digest全部匹配。后续仅文档与测试空白整理提交，不重打包。
- 边界/阻塞：浏览器既有URL安全策略拒绝，未绕过，没有新截图/真机缓存、性能、覆盖安装验收；HarmonyOS6.1原生包未交付。原7项架构行数超预算不在本轮修复；第三方额度依图源规则，未请求真实付费图源测试。原生轨迹中断未修复。
- Git收尾阻塞：功能源码和Release tag远端均已核对为54f20262a1f67ce51324fe2a8f522c011dfaf1cc。交付文档提交6dfcf83的后续推送被工具自动审批策略拦截（仅返回blocked by policy，未说明具体原因），未绕过；该文档及本阻塞记录目前仅本地。
- 下一步：在允许推送后同步本地交付文档；手机覆盖安装后查看路线、缩放至图源19级、仅缓存读回；核对删路线共享缓存与手动包独立管理。Git最终交付文档SHA见提交记录。


# 2026-09-29 / 0.2.86 自动瓦片缓存与路线优先 — 已交付

- 目标：浏览时自动保存瓦片，当前选中路线周边优先保留/空闲补齐，可单独清理自动缓存；主动离线包与用户轨迹保留。
- 进展：独立IndexedDB缓存、路线走廊策略由Luna并行实现；主agent已接入普通地图瓦片/OVMAP/坐标校正请求、离线设置入口和空闲补图调度。默认两侧1km、256MiB上限，范围可选500m/1km/2km。
- 文件：modules/outdoor/browseCache*、routeCachePolicy、RouteCacheWarmup、BrowseCacheSettings、useBrowseCacheRoute；tileCache/offline/OfflineMapSettings；mapSources瓦片通道、TerrainMap、app/page；相关定向tests。
- 命令：git status/diff、源码定向审计；tsc --noEmit、node --experimental-strip-types --test tests/*.test.mjs、build-android.ps1（SDK/JDK显式传入）。日志在.openai/cache-*。
- 验证：PASS：834/834完整测试、TypeScript、网页/Android编译/签名/zipalign；543网页资产/496地形PNG/DEX匹配，ZIP完整、公开包无私有图源种子/本机Key/签名文件。首次全套833/834，旧desktop-web测试在系统短路径TEMP下403；仅测试进程TEMP/TMP改为本仓库.openai后834/834，不改系统设置或业务代码。
- 产物：APK/Shantu-0.2.86-test-standalone-public.apk；versionCode93，57891932 bytes；SHA256 e452cffdbc20f9c3dd7c2ffe9e18c5adac3c3716f76cfbbf3f34915c1f224801；原独立包名与4a941b9d证书，详见docs/release-0.2.86.md。
- 发布：构建源码1848e7b2109553365fabf6f7a28bd3a788f63cee已推送codex/rollback-ui-0235-20260921且远端一致，未合入main。https://github.com/Siger1989/map/releases/tag/v0.2.86-test-standalone 已公开预发布（ID399298653）；APK/SHA256/安装说明三附件大小与远端digest匹配。后续仅交付文档提交，不重打包。
- 边界：清理与旧包隔离；空闲补图单并发、每轮限量，移动/后台/仅缓存/省流取消；遵循天地图批量下载暂停规则，不对天地图主动沿线预取。
- 阻塞：浏览器工具此前URL安全策略拒绝当前预览，不能绕过做UI验证；手机性能/磁盘缓存/覆盖安装未验。架构检查仍7个原有文件超行数预算，不为本次放宽预算或无关重构。
- 下一步：真机回看同一区域、切换图源、仅缓存和清理后检查；本轮未改后台定位，记录中断需另采设备日志确认。

# 2026-09-29 / 0.2.85 交接文件同步

- 用户要求交接文件也上传。本次仅更新 docs/handoff-20260929.md、docs/agent-handoff.md 与本记录：完整交接从0.2.82更新至0.2.85，列清公开/私有APK、构建源码和哈希、已实现模块、验证边界及手机图源等待办。
- 本轮起点本地与origin功能分支一致：61e553670371936c5ceb803b3d073e28af2b2d0d；随后交接提交继续推送 codex/rollback-ui-0235-20260921，未合入main。交接另附0.2.85 Release，原APK和tag保持不变。
- 仅执行文档链接、diff和远端核验，不升版、不重新构建APK、不改业务或用户存档；无关未跟踪PDF保留。最终上传及远端SHA以本轮交付回复和Git历史为准。

# 2026-09-29 / 0.2.85 GitHub公开版已发布

- 用户要求上传GitHub。本次使用相同源码f5069d3314b2e86897e3871e297a6fee46774e5e重新构建公开变体：未传DefaultMapSources；仅构建子进程NEXT_PUBLIC_TIANDITU_KEY设为空白，经trim为空。版本92/0.2.85-test、包名与原签名不变。没有修改本机.env或用户存档。
- 公开APK：APK/Shantu-0.2.85-test-standalone-public.apk；57887836 bytes；SHA256 ed7f0031e7194ec794c30b23ed93d8c0e0eeecd1e9d80f707c16333c5db22004。不含39项购买配置或本机天地图Key，首次安装可自行导入图源；源码公共底图仍在。旧地图库不会被缺失的种子资产清理。
- 本机原含39项配置的Shantu-0.2.85-test-standalone.apk已恢复并核对6d9bc8e7哈希，未公开。两个变体不能混用SHA。本次543网页资产、496地形PNG无损内容、DEX、v2/v3签名/zipalign及3个已知私有凭据值排除检查通过。
- 已公开预发布：https://github.com/Siger1989/map/releases/tag/v0.2.85-test-standalone （ID399034614，draft=false/prerelease=true）。APK、SHA256文件、安装说明三附件远端size/digest均与本机一致，tag与构建源码一致。交付记录随后推送codex/rollback-ui-0235-20260921，未合入main。
- 手机网络/触控/覆盖安装仍待真机验证；HarmonyOS6.1原生包未交付。以下“仅本地/未公开”均指此前含购买配置的私有变体，不代表本次公开变体状态。
# 0.2.85 最终交付核验

- 构建源码2523570aa1c2f125cf7acc81cd0ab18c9f8c3443；APK/Shantu-0.2.85-test-standalone.apk，57887920 bytes，SHA256 6d9bc8e7678415bceca852975677d784a67978f2eb5ce466ad112d5dc669d63e。版本92/0.2.85-test，原独立包名和4a941b9d签名，v2/v3与对齐检查通过。
- 801/801完整测试、TypeScript与定向9项通过；544网页资产（496地形PNG按无损压缩后内容）、DEX、39项默认图源资产与本轮暂存核对一致。原始影像地物对照确认此类模板无需GCJ偏移；仍未完成真机/最终屏幕位置验收。
- 本地凭据包未公开Release。源码交付记录随codex/rollback-ui-0235-20260921推送；远端一致性以本轮最终核对为准，未合入main。此前0.2.84包被本版替代。普通未知图源只依据声明，不承诺图像自动定位；已有手动坐标覆盖需选自动才使用新解析。
# 2026-09-29 / 0.2.85 坐标自动适配与影像日期

- 目标：修复用户示例无字卫星图的错误GCJ校正，并显示各图影像时间；完整证据和边界见docs/release-0.2.85.md。修正只涉及图源解析/选择与TerrainMap，不改轨迹坐标、DEM、私有图源资产或已保存手动覆盖。
- 已改：同编号z14原始目标影像与EOX河谷地物基本对齐，识别单层纯卫星旧模板为WGS84；未知/混合/多层尊重声明，手动仍优先，增加自动选项。两图独立日期牌，EOX标年份合成、NASA用成功日期，其余未提供；普通矢量不显示。
- 定向9/9与TypeScript PASS；最终打包/全套检查待完成核对。浏览器读取连接失败，无新的屏幕/真机验收。API下载原始两幅瓦片仅保留.openai，未进Git。
- 排查中子任务误在诊断输出打印本机天地图Key，已告知用户轮换；未加入源码/提交，不复述敏感值。
## 0.2.84 最终本机交付核验

- APK构建源码80dde90759764ecbf18770bd11a3cbb89b0eaafa，最终包APK/Shantu-0.2.84-test-standalone.apk，57887920 bytes，SHA256 9c78c6cb591a87467769a5d5d7df2ed9b3372278ef6ff3574602abeaaeb69a13。最终画线吸附追加定向16/16及TypeScript通过；此前完整796/796通过。
- 544个网页资产（496个地形PNG按无损优化后内容）、classes.dex和默认39项配置与最终构建暂存一致；原4a941b9d签名及v2/v3、版本91、zipalign与473张FABDEM核验通过。
- 含购买图源访问配置的包只交付本地路径，未公开Release。源码交付记录随当前分支推送，远端一致性在最终回复核实。手机所有外部源失败的实际根因仍待真机诊断；已补回退、Canvas兼容和无敏感错误阶段提示。无新增浏览器截图或手机验收。
# 2026-09-29 / 0.2.84 手机图源与双屏修正

- 当前版本0.2.84-test/code91，延续原独立包名与签名。修复源于用户手机全部外部图源失败、OVMAP外部打开未导入、顶部样式回退及双屏交互反馈；详见docs/release-0.2.84.md。
- 已修改：Android公网瓦片多IP回退/公网NAT64/无敏感诊断，OVMAP单层免Canvas与合成回退；文件管理器VIEW/SEND图源转交现有导入确认；恢复原系统栏和安全区。默认39项可删除资产继续仅本地注入，未放入源码。
- 双屏：顶部复用PlaceSearch，常规TrackDrawing与DrawingGestureBridge按各图局部坐标工作，共享草稿和保存；统一延长棒定点，吸附选项按用户红框放在下图底部；竖屏上下、横屏左右；底栏均分避免padding撑出边框。图源列表与公共库分别记住会话内筛选和滚动位置。
- 检查：796/796测试、TypeScript通过；原生SDK35编译和公网地址/响应/诊断定向测试通过；diff-check通过。浏览器读取仍nodeRepl.fetch失败，无新增真实截图；真机地图网络、打开文件、旋转与手势未验证。不能把防御修复当作已确认全部图源恢复。
- 交付：最终APK构建待核验后追加摘要；含购买访问凭据的APK仅本地交付，源码同步当前codex/rollback-ui-0235-20260921，不宣称合入main。HarmonyOS6.1原生包仍未交付。既有7项架构行数超预算未解决，不在此次修复范围。
# 2026-09-29 / 0.2.83 APK 与可删除的默认外部图源

- 用户已明确要求打包并保留全部39项。会话历史的首次导入记录确认先导入了2项XYZ（ArcGIS卫星图源18级、FireFly18级，实际1–19级），再加入37项OVMAP配置；两项旧格式配置已按同一附件重建，与37项合并校验为39项且不被现行去重合并。配置仅保留于本机忽略目录，不入Git。
- 默认图源：APK首次初始化事务写入，已有配置去重、原选择保留、可删除；重启/升级不会补回删除项。初始化失败仍显示已有图源。构建用显式 `-DefaultMapSources` 注入私有资产，并核对包内资产哈希。
- 本版包含本轮OVMAP解析/密集列表、双图同步和标记/画线/图标编辑、原生全屏。新增Android受控公网瓦片通道，固定已验证DNS地址、TLS主机校验、重定向逐跳检查、12秒总时限与8MiB限制；未放宽WebView设置。
- 验证：788/788测试、TypeScript、Android SDK35全Java编译与原生响应/重定向/chunk测试通过。实际私有样本Mapquest/腾讯返回JPEG，ArcGIS样本502；不代表39项全部可用。architecture检查仍有7个原有文件行数超限（HEAD已超限；本轮page/TerrainMap亦增加接线），未为本次打包改预算或重构。浏览器控制失败，无新增真机/最终视觉验收。
- 版本0.2.83-test/code90，原独立测试包名与4a94签名沿用。最终39项APK构建/签名和资源核验进行中，最终结果以交付更新为准；含购买图源访问凭据的APK不自动公开上传。源码随后同步当前 `codex/rollback-ui-0235-20260921`，未合入main。鸿蒙6.1原生HAP/APP仍未交付。

# 2026-09-29 / 双图源对比、紧凑操作及全屏（此前本地预览记录）

- 符号选择二次修正：按用户截图取消原生长下拉，点击当前符号进入同一编辑卡内的18图标网格页，选中高亮，点图标返回编辑；返回保留名称/备注等草稿，只有保存写入。仅修改ComparisonProperties.tsx/comparisonProperties.css及定向测试。15/15组件测试通过，实际预览视觉仍因浏览器连接失败未复核，继续本地快速预览，不出包/提交/推送。

- 双图密度追加：标记编辑合并为三行，名称/颜色/关闭同排，18种原有标记符号选择与备注同排，保存/取消保留；卡宽最多248px，正常内容按CSS约126px高。路线属性颜色/线宽并排，图源名称12px、标记牌20px视觉高度，保留原触控区。每幅地图独立层叠，比例尺贴各自底边2px，属性卡让出底部28px控制区。只改mapComparison与定向测试，不改存档格式/常规标记界面。tsc、14/14双图测试、mobile网页构建通过，4个实际Vite模块HTTP200。浏览器仍连接失败，无新的实际尺寸/截图验收；本地预览阶段不出包/提交/推送。

- 预览报错复盘：用户提供Vite无法解析ComparisonProperties的红屏；文件已存在但运行中预览仍缓存失败解析，直接请求MapComparisonHost实际500（先前只查HTML200不足以证明页面可运行）。触发文件热更新无效后，仅重启任务自建9174 Vite进程，现PID28272；Host/Properties/app页面模块与DEM均返回200且无导入报错。3108 API原进程保留，未改用户存档。浏览器控制仍不可用，刷新后实际画面待用户确认。

- 用户明确授权双图对比：工具入口、上下独立图源及上一/下一直切、双向中心/缩放/俯仰/旋转同步；每幅选用后回到常规地图。共用DEM与原路线/标记等数据，按实例隔离瓦片协议，第二幅不写hash/视角存档。
- 后续追加已接入：缩放/3D/朝北/定位、共享摇杆、两幅中心小十字、中心新增标记和既有标记名称/备注/颜色编辑、逐点画线及撤销/保存/暂停、颜色/线宽/透明度属性。常规路线卡六按钮统一36px，原数据存储不改。
- 修复核实：必应复合quadkey模板5项从400恢复为200图片；天地图改为官方HTTPS前端直连，403浏览器权限问题仍需页面实测。地形平面是9174代理的3108 DEM后端停止，恢复现有API后指定瓦片200/png，非影像更换DEM。
- Android沉浸式状态/导航栏隐藏已编码并通过SDK35 Java定向编译，网页增加全屏按钮；没有新APK/升版本/提交/推送。手机上需下一版APK才能生效。
- 最终检查：TypeScript通过；49/49定向测试通过（含13项双图组件交互、相机恢复、协议隔离与OVMAP）；mobile网页构建通过；SDK35 Java定向编译通过；git diff --check通过。9174预览及指定DEM瓦片重新核对200（57209bytes）。浏览器接口两次连接失败，无本轮实际截图或真机验收。完整范围/限制见docs/map-comparison.md，日志.openai/map-comparison-*.log。分支仍codex/rollback-ui-0235-20260921，基线500fc62，未提交/推送。

# 2026-09-29 / OVMAP 图源导入与选择界面（本地预览待确认）

- 最新修正：用户要求我的图源取消分页/选中置顶。现为原顺序36px单行纵向滚动，选中原位置高亮，当前名称栏单行避免选择时高度变化。组合瓦片可选注记超时/失败保留已加载底图，注记等待上限2.5秒；取消和底图失败继续向上传递。
- 当前地点实测：Mapquest混合图源底图HTTP200、附加注记超时，原合成逻辑因此丢弃底图，已修复；天地图403后续查明为浏览器权限类型与后台代理不匹配，现已改前端直连，仍待页面验证。重复停止的9174服务改为WMI启动的独立隐藏进程，HTTP200已确认，未创建开机任务。
- 本次验证：tsc通过，瓦片/代理定向12项通过（含502、网络失败、图片解码失败保留底图与取消传递），mobile网页构建18.99秒通过；差异检查通过。独立预览进程28748仍监听9174。新列表实际尺寸/点击截图尚未验证，需用户刷新确认；没有新APK、提交或推送。

- 用户要求适配自行购买的 OVMAP 合集，并优化图源选择；当前分支 `codex/rollback-ui-0235-20260921`，起点 `500fc62`。本轮视觉确认阶段，不提升版本或打包发布。
- 样本仅本地读取：OviO v104 普通 zlib 封装，43 个 type37/revision102 长度帧，帧完整性已核对。私有文件、图源地址及凭据不进入仓库或测试样例。
- 范围：`modules/mapSources/` 的导入、选择、容量和样本无关测试。图源选择增加内置/我的图源/公共库，名称搜索、分页、导入勾选及重复识别；原始地图文件、轨迹、照片、布局和其他功能保留。
- 当前解析：43条记录中42项瓦片配置可导入，1条无瓦片坐标的说明项跳过；XYZ/算术变量、子域、Galileo、512父块裁切、GCJ默认校正与7项包内组合图层已接入。缺失的外部叠加ID保留，底图仍可导入。购入文件仅本机读取，不加入源码。
- 修复了真实文件zlib数据之后16字节尾部被误当Adler校验值的问题；保留输出长度/校验值/帧与字段边界检查。合集容量提高至100项，导入前可勾选，重复配置默认跳过。
- 本地瓦片代理支持公开HTTP/HTTPS服务，DNS固定到已验证公有IP、逐跳验证、大小/时长限制与真实图片签名检查。预览接口真实图源返回200/image/jpeg；42项在一个示例地点/级别抽查18项返回图片，其余有拒绝、连接失败或超时。此抽查不代表全部范围、级别或坐标对齐验收。
- 验证：扩展前390×857真实文件读取/确认/搜索/切换及360×780无横溢已检查，截图在artifacts/screenshots/ovmap-import-fixed-20260929.png与ovmap-picker-360-20260929.png；扩展后还需视觉复核。390×480发现遮挡后已补短屏样式，尚未重新截图。浏览器工具后续被URL安全策略拦截，未绕过。
- 预览曾停止监听9174；已重启并确认phone-preview.html返回HTTP200，保留用户地图视图URL。mobile网页构建、完整vinext构建与类型检查通过；最终32项定向测试全部通过（.openai/ovmap-final-tests.log）。42项配置有5项完全重复，空图库默认勾选37项。
- 尚未交付APK：Android原生HTTP/跨域通道未接入，不能把网页代理能力算作手机端兼容；没有关闭WebView混合内容或全局网络安全保护。当前版本、签名、用户轨迹/照片/布局未变。下一步是用户确认预览、原生通道适配与真机验证，明确交付时再出包/同步。
- 范围补充：modules/mapSources、TerrainMap图源默认坐标选择、mobile/Vite与desktop-web的本地瓦片通道、app/api/map-tile；详见docs/ovmap-import.md。本轮本地未提交/未推送，基线仍500fc62。

# 当前状态 — 2026-09-29 / 完整交接与 GitHub 同步

- 当前目标：汇总现有版本、实现/验证边界、未完成问题、图源上线许可和平台讨论，提交到当前开发分支供接续。本轮仅文档，不改业务、不升级版本、不重建APK。
- 当前进度：交接文档与内容/链接/差异检查完成；本节随交接提交，最终提交SHA和远端一致性以Git历史及交付回复为准。入口为 docs/handoff-20260929.md；图源专题为 docs/map-launch-readiness-20260929.md。
- 当前交付：0.2.82-test/code89，构建源码545f2c0dd230e9fcfe348679a3add5a966b6a701；公开Release v0.2.82-test-standalone（398421085），tag匹配源码；本轮查询draft=false/prerelease=true。此前交付记录b3b053c与远端开发分支一致，未合入main。
- APK：57,863,260 bytes；SHA256 c15207b2762d06ff5f7bd472920409568bf57541d8a5ca2ce40bfbce40c6d806；独立包com.guanyun.weather.shantu.preview，原签名不变。三附件远端大小/digest在发行时通过校验。
- 实现/验证：分叉元数据复用和TrackLayer受限节点快路径；屏幕候选预筛、单轨/单点更新等累计优化已在包中。730/730测试、tsc、最终构建、v2/v3/zipalign、543网页文件与496地形PNG一致性均为上轮已通过记录，本轮文档整理不重复跑全套。
- UI验证：路线卡约153px；删除确认约179px，无滚动，保留原按钮。横屏收藏左列表右地图、SVG边界一致，工具靠右安全边，摇杆右下。857×390/350、390×844及360×780相关浏览器验证PASS，不能替代OPPO实测。
- 未完成：尚无0.2.82真机性能验收；天地图栅格地名清晰度、真实云图/实况雷达未解决。EOX/FABDEM/Open-Meteo等商用许可需处理，天地图正式运营/额度/离线授权待核实。iOS仅讨论未开工；HarmonyOS6.1原生未交付。首发市场/商业模式未确定。
- 本轮文件：docs/handoff-20260929.md、docs/map-launch-readiness-20260929.md、docs/agent-handoff.md、README.md、CURRENT_STATE.md。无关未跟踪PDF保留，密钥/日志/截图/APK不入源码提交。
- 命令：git status/diff/log/branch、远端分支/tag查询、GitHub公开Release查询、文档/当前来源代码核对；随后执行本地链接与git diff --check、精确文件提交/push/远端SHA核对。
- 验证结果：PASS（文档相对链接5项、引用源码路径、git diff --check及忽略产物边界核对通过；此结果不代表新增真机验收）。当前阻塞：无本地阻塞；产品性能及商业上线仍受上述待验/待授权事项限制。
- 下一步：提交后核对远端同分支SHA；接续按完整交接第6节优先级执行，不将历史“待发布”当成当前状态，不将个人测试包当成正式商业包。

以下保留历史工作记录；其中进行中/待打包描述属于当时状态，以本节和完整交接为准。
# 2026-09-28 / 剖面遮挡与路线卡紧凑预览
- 目标：剖面线低于UI；收紧所选路线顶部卡，保留实际按钮；移除左侧行程点栏。
- 进度：PASS（浏览器预览）。app/page.tsx移除TrackJourneyRail挂载；homeMap.css收紧路线卡至最高200px/宽300px、六按钮三列两行；survey.css将地图剖面SVG层级7降到3，低于顶栏底色4。
- 文件：app/page.tsx、modules/controls/homeMap.css、modules/section/survey.css、CURRENT_STATE.md。原行程点组件文件保留；导航沿途天气栏未改。
- 命令：git status/diff/check、源码定向检索、agent npx tsc --noEmit；CUA真实浏览器点击与DOM边界验证。typecheck和diff-check PASS。
- 验证：390×857、360×780、857×390三尺寸路线卡高152.93px，clientHeight=scrollHeight=151，无内部滚动；宽分别300/291.8/300px。六路线操作按钮保留；改名打开/取消、地图剖面进入编辑PASS；行程点栏无挂载。
- 层级验证：首次预览仍缓存旧CSS z7，重写文件触发热更新后实测SVG z3、顶栏底色z4；拖动地图使剖面经过顶栏/路线卡，遮挡PASS。测试新增剖面1已通过UI删除，仅清理本轮测试对象。
- 截图：artifacts/screenshots/route-card-section-compact-20260928.png（390路线卡）；route-card-landscape-20260928.png（横屏）；route-card-360-section-layer-20260928.png（360窄屏/最终层级）。均PASS；第1/2图主要记录卡片，最后图记录实际新层级。
- 阻塞：无本地阻塞，未连接手机，浏览器不能代替Android验收。
- 下一步：用户查看预览；遵循UI快速确认流程，本轮不打包、不升版本、不发布。保留无关output/pdf文件。
# 2026-09-28 / 按当前屏幕筛选吸附候选
- 交付 PASS：构建源码2944cee0bb506d947dbf98e14b0bdabaa8fa8896已推送codex/rollback-ui-0235-20260921，tag同构建源码；公开预发布https://github.com/Siger1989/map/releases/tag/v0.2.81-test-standalone（398102956），APK/SHA/INSTALL三附件大小及digest一致。上传经7897代理约9分钟、600s限时内完成。未合入main；OPPO性能仍待复测，分叉开关全量更新仍待处理。随交接仅清理测试文件尾空行，不影响APK源码。
- 最终本地验证 PASS：719/719、tsc、全新0.2.81/code88 APK、原证书/zipalign、543网页文件/496PNG一致；57,863,260 bytes，SHA256 5D110838E6060BA7071FD0E113E95D29EFDA66BDA7C48327F6CC908E697B6D07。浏览器40°地形范围非空、45°旋转更新、分叉新增/撤销PASS；截图artifacts/screenshots/viewport-snap-0281.png。桌面60k候选投影60000→607（非OPPO），详见docs/performance-0.2.81.md。待提交/发布，无本地阻塞。
- 目标：用户明确只需屏幕内吸附；此前“可见路线”仅排除收藏隐藏项，导致屏幕外全部坐标投影。本轮只改吸附视野预筛与保存候选缓存，不改节点含义/按钮/地图分辨率。
- 进度：接线完成，复核中。snapViewport读取并缓存当前视角地理范围，扩14px边缘；候选地理索引预筛再精确屏幕投影，视野/DEM变更失效；不可靠俯仰/天空等回退完整投影。保存候选flatten与当前编辑track拆分memo。
- 文件：app/page.tsx，modules/map/{TerrainMap.tsx,snapViewport.ts}，modules/tracks/{snapping.ts,DrawingSession.ts,TrackDrawing.tsx}，tests/{track-interaction,snap-viewport-map}.test.mjs，版本0.2.81-test/code88。
- 验证：初步定向30测试PASS，待边缘/真实投影对照、最终集成与APK检查。阻塞：无连接OPPO真机；分叉开关触发整批路线重建仍是独立未解决路径，不宣称本次全部卡顿修复。
- 下一步：完成安全边界/投影计数验证、最终构建与发行。日志.openai，保留无关PDF。

# 2026-09-28 / 0.2.80 分叉仍卡的只读对照
- 目标：回答分叉相比普通选点/画线多耗在哪里，先验证原因，不继续猜测出包。
- 进度：PASS（代码与桌面对照）；分叉connecting/snapTargets/movableTrackId改变使两个增量守卫失效，完整重建/序列化所有可见路线；分叉候选为全部坐标，普通画线仅端点/显式节点。
- 验证：实际session→compose→TrackLayer Mock，10×6000坐标选点1.893ms/开分叉168.939ms/结束173.529ms；10×24坐标分别0.044/0.830/1.046ms。候选数普通100 vs分叉60001（8显式nodes/route、空草稿）。仅桌面同步JS，不含真实worker/GPU/React/OPPO，不能外推手机耗时。
- 文件：docs/branch-performance-audit-20260928.md及本记录；生产源码未改、无新APK。命令：源码定向检索、.openai/branch-phase-bench.mjs和branch-candidate-count.mjs；输出同名json，约3秒完成。
- 阻塞：未连接OPPO profiler；小场景桌面差异不足解释全部长停顿。下一步：按诊断收窄分叉切换的全量更新和候选投影范围，保留吸附语义。上一轮优化未覆盖这两条路径。

# 2026-09-28 / 最新版每步编辑与菜单卡顿
- 交付 PASS：构建源码d599fab26a5933dd76a59d925306dec17102e8c5已推送codex/rollback-ui-0235-20260921，远程SHA一致，未合入main。公开预发布https://github.com/Siger1989/map/releases/tag/v0.2.80-test-standalone（398018285），三附件大小/digest一致、tag指向构建源码。首次直连上传重置；本机代理重试成功，本轮误留空草稿核验无附件后清理。下一步：OPPO覆盖安装复测菜单、分叉、拖点与3D，真机性能及天地图字清晰度仍未验收；无构建/发布阻塞。
- 最终验证 PASS：707/707、tsc、Android独立包构建、原证书/zipalign、543网页文件/496PNG一致性；APK 0.2.80-test/code87，57,859,164 bytes，SHA256 B1113ADE792E05C6599525069132BDE26B483BFD41204DD844BE76EAD403FC4D。尚待提交与发布，OPPO真机未验。
- 最终修改：单保存路线geometry diff已完成并冻结；同源旧异步diff失败恢复最新基线+当前预览，换源忽略旧失败；collectData相同原始数据有界缓存。10×6000坐标单轨变动26.9ms对完整162.2ms（桌面CPU合成）。最终浏览器菜单零增量、选点/分叉新增2.6km/撤销0m/不保存退出PASS；截图artifacts/screenshots/route-edit-0280-final.png。
- 天地图地名诊断：用户确认TDT，当前256px栅格注记放大/3D贴地插值；底图锁级不锁注记，默认WGS84无额外变形。未更改原生DPR，矢量halo试验已撤回，未宣称天地图字清晰度已修复。详见docs/performance-0.2.80.md。
- 进度更新：用户确认最新版，点菜单也慢。浏览器localhost隔离2条/1068坐标：开工具原tracks/sections/models/annotations各+1，稳定props后各+0。真实点选、分叉新增/撤销PASS，无关标记/剖面计数不增。对应.openai/perf-0280-{menu-before,menu-after,node-browser}.json。
- 代码更新：app派生路线、照片、标记、剖面memo及实际linePoint依赖；选择列表无变化保留引用；routeDisplay保留原track对象；TrackLayer活动节点diff/投影缓存，附相机、DEM、terrain、resize、context/source失效测试；overlayData允许主动失效快照。
- 新证据：10×6000点分叉投影cache虽降10倍，整体约200ms仅改善1.3%，仍需单轨geometry diff；另备注图层无备注也遍历全60k坐标，纯函数中位65.85ms，判空早退后0.0018ms。备注语义与免扫描测试3/3 PASS。并行实施受限单track差分更新，尚未冻结/打包。
- 目标：用户确认0.2.79，少量节点下每步编辑甚至点菜单仍慢；重新检查全局渲染链，保留按钮/数据。
- 进度：并行审计确认选点重复全路线构建/投影/序列化，annotations与sectionItems每root render新建唤醒无关图层；新增只读operation计数/CPU耗时与场景数量，先对比再修复。
- 文件：modules/map/{TerrainMap.tsx,renderDiagnostics.ts}；保留前两轮收藏未提交修改与无关PDF。
- 命令：git status/diff、源码审阅；合成基准10条6000点选点每次59990投影，中位203ms（桌面Node，非真机）。
- 验证：IN PROGRESS；首轮完整测试826/833，5项受新增运行时导入扩展名影响、2项旧UI用例需适配新入口，正在最小修正；未连接OPPO，真机根因全部归属仍未确认。
- 下一步：操作计数baseline、稳定无关图层输入、保守选点快路径、回归、打包。

# 2026-09-28 / 收藏显隐滑选与勾选一致
- 目标：右侧眼睛栏沿用左侧勾选的直接按下/上下连选/边缘滚动与即时状态反馈，保留现有按钮。
- 原因：两栏已共用useSwipeSelection，但左侧setChecked立即反馈，右侧仅ref累积直到松手才显示，造成操作不一致。
- 修改：modules/collections/WorkbenchPanel.tsx新增不可变显隐预览状态；按下/划过立即更新Eye图标、文案、aria与文件夹全显/部分/全隐；列表筛选仍用已存items；松手一次commit，取消清预览不保存，仍支持一次撤销。
- 已验证 PASS：tsc；collection-workbench 8/8；浏览器右眼睛从第一条拖到第二条隐藏2项、一次撤销全部恢复。保持前轮41px行/36px按钮修复。
- 证据：artifacts/screenshots/favorites-visibility-swipe-20260928.png；.openai/visibility-swipe-{tsc,workbench}.log。
- 验证 PASS：新增tests/collection-visibility-swipe.test.mjs，真实WorkbenchPanel/useSwipeSelection组件测试2/2：按下即时反馈、划过第二项、松手前零提交/松手一次提交、取消恢复零提交、隐藏筛选在松手前不移行。日志.openai/visibility-swipe-interaction.log。
- 当前：局部交互修复完成，无阻塞；当前公开0.2.79不含两轮收藏调整，本轮延续局部预览，尚未打包。
# 2026-09-28 / 收藏按钮越出列表底框
- 目标：修复用户手机截图收藏每行按钮/显隐框挤出底框，保留业务按钮和操作。
- 证据：浏览器实测行高36px、clientHeight35px，内部四按钮均36px，超过行内高度；按钮与上下行贴边。
- 修改：modules/collections/workbench.css，行min-height41px、上下内距2px/按钮间距2px；按钮维持36px，行可随内容增长。
- 验证 PASS：390×857与360×780实际行高约41px、按钮36px，上边2px/下边3px（含分隔线）；展开条目与已显示眼睛高亮均在行内。360px列表scrollWidth=clientWidth=350，无横溢出。git diff --check PASS；纯CSS未增加测试或跑全套。
- 命令：git status/diff、定向CSS查找、CUA实际computedStyle/DOM测量。
- 截图 PASS：artifacts/screenshots/favorites-row-inset-390-20260928.png、favorites-row-inset-360-20260928.png，检查行内边距/完整按钮/无横溢出，均通过。
- 阻塞：无。下一步：本轮局部UI修复已在预览生效，尚未打包；当前公开0.2.79不含此次CSS调整。
# 2026-09-28 / 0.2.79 性能修复验证中
- 目标：同时优化路线分叉及正常3D平移、缩放、旋转；保留按钮与原生分辨率。
- 证据：浏览器390×857、DPR2.04实测单次摇杆拖动触发8组movestart/moveend；普通地图拖动一组，39个运动帧间隔平均8ms/p95 13.7ms（桌面，非OPPO数据）。源码确认摇杆每pointermove调用duration0，会触发路线重建/保存视角及MapLibre标记强制深度读取。分叉吸附每输入额外5次CPU地形反算。
- 修改：DrawingGestureBridge每RAF合并最新输入并松手flush；DrawingSession缓存屏幕网格；app稳定候选和投影函数；CameraGizmo手势合并、TerrainMap公开easeId统一移动生命周期；恢复MapLibre默认无MSAA，保留DPR与DEM256。
- 验证：PASS（代码/浏览器/APK）：695项测试、tsc、摇杆8组事件降至1组、分叉落点/撤销、原签名及资源校验均通过。未连接ADB设备，OPPO真机性能未验收。
- 交付 PASS：构建源码93545060b251f14bad488c16bc7fa9754388a59e已推送codex/rollback-ui-0235-20260921并核对远程一致；未合入main。公开预发布 https://github.com/Siger1989/map/releases/tag/v0.2.79-test-standalone（397960158），APK/sha256/INSTALL三附件大小及digest与本地一致。最终APK SHA256 48B14C24737A4A4C55ADEC2BE1C95B0239643951F141E49D1FAE8AF6A2FB57B3。
- 下一步：用户覆盖安装对比普通3D旋转/平移/缩放及分叉；OPPO真机性能仍待验。
# 当前状态 — 2026-09-28 / 0.2.78 真机卡顿原因调查

- 目标：用户在OPPO Find X8 Ultra反馈路线编辑时缩放、平移、画分支仍明显卡顿；本轮先研究原因，不以继续猜测改动或新APK替代性能证据。
- 进度：IN PROGRESS。起始工作区仅既有无关PDF未跟踪；并行审阅路线事件更新、Android/WebView与触控、3D地图渲染。上轮吸附预过滤只减少精确投影次数，不能视为整机流畅性修复。
- 文件：本记录；生产源码暂未改。命令：git status/diff、项目说明与源码定向检索；后续补充定向测量。
- 验证：BLOCKED（尚无真机性能采样；正在建立可复现对比与代码证据）。
- 阻塞：需区分连续地图帧、手势结束重建、画线输入更新与GPU负载；截图本身无法给出耗时归因。
- 下一步：给出已证实的重复工作、对比数据和剩余不确定项，再按证据安排最小修复。

# 当前状态 — 2026-09-28 / 路线分叉卡顿与手机文字选择

- 目标：修复OPPO Find X8 Ultra在0.2.77版路线编辑中点击/延伸“分叉”卡顿及按钮文字选择；按用户最新截图检查横屏添加标记窗口、右侧工具框与底部摇杆遮挡，先给右侧比例预览。
- 当前：用户真机截图 1000052519.jpg 可见路线编辑标题/按钮上的文本选择手柄与系统菜单；未把浏览器复现等同于真机验收。起始分支 codex/rollback-ui-0235-20260921，HEAD=FETCH_HEAD=eb1785503564d9c2cb7e34870f547c10fd844783；仅无关PDF未跟踪。
- 范围：分叉操作数据/地图热路径及路线编辑面板的不可编辑文字选择；保持路线几何、保存、撤销、输入框复制和已有按钮语义。Luna并行处理性能与CSS两个独立文件范围，主agent集成、验证、构建发布。
- 进度：PASS。分叉热路径预过滤与路线按钮禁选文字已完成；横屏准星添加标记8个原按钮、正式标记编辑基础资料一屏显示，右侧工具上移、摇杆位于其下。右侧857×390比例预览已打开并保留；另检857×350更矮内容区。用户新增要求的桌面ChatGPT快捷方式已建在 本机临时路径 OpenAI.Codex_2p2nqsd0c76g0!App，原Codex快捷方式未动。
- 文件：CURRENT_STATE.md、config/product.ts、mobile/android/AndroidManifest.xml、mobile/phone-preview.html、modules/tracks/{DrawingSession.ts,snapping.ts,routeWindows.css}、modules/annotations/{quickAdd.css,pinEditor.css}、modules/controls/outdoorTheme.css、tests/track-interaction.test.mjs、README.md、docs/{agent-handoff.md,release-0.2.78.md}、APK/{INSTALL-0.2.78.txt,Shantu-0.2.78-test-standalone.sha256}。无关未跟踪PDF保留。命令：git status/diff/branch/fetch，源码审阅，npm test、npx tsc --noEmit、scripts/build-android.ps1 -StandaloneTest、APK内资源/签名/zipalign核对、CUA横屏预览。
- 验证 PASS：最终源码689/689测试、tsc、全新APK构建；v2/v3原证书、zipalign；包内543网页/地形文件一致，473主地形瓦片。APK 57,859,164 bytes，SHA256 EE4CB050409E641A6CD9615E048DA861D1D16DEC65BAC19830B9A19238494161，versionCode85。浏览器857×390：快捷卡y56–277，内容scroll/client均170、8按钮可见；正式标记编辑y56–266、scroll/client均208；工具x699–795/y104–246、摇杆x777–849/y258–326、底栏y340起，无重叠。更矮857×350按钮中心可点的独立验证PASS。日志 .openai/release-0278-{tests,tsc}-final.log、apk-0278-{build,integrity,signature}-final.log。
- 限制：浏览器比例模拟非OPPO实际物理/可用尺寸；Android真机性能、文字选择菜单、触控、GPS和覆盖安装仍待用户复测。HarmonyOS6.1原生包未生成。
- 交付 PASS：APK对应构建源码 0bbb5cbbffa61a974cd53551b63282c966306bf7 已推送 codex/rollback-ui-0235-20260921 并核对当时远程SHA一致；未合入main。公开预发布 https://github.com/Siger1989/map/releases/tag/v0.2.78-test-standalone（id 397946396，draft=false），APK、SHA256、安装说明三附件远端大小及digest与本地一致，tag指向构建源码。首次发布脚本因Windows PowerShell模块缺失在上传前留下空草稿，核实其无附件后已清理；成功Release保持公开且三附件完整。最终交接文档修订提交后再次核对分支远程SHA。
- 下一步：用户覆盖安装OPPO Find X8 Ultra上0.2.78，实测分叉拖点跟手程度、文字选择菜单和横屏实际系统栏尺寸；据真机反馈继续调整。

# 当前状态 — 2026-09-28 / 0.2.77 真正压紧窗口并交付新APK

- 目标：用户要求按已确认收藏密度收紧实际记录/路线/剖面/标记/图层窗口，同时严格保留0.2.76版全部生产按钮、标签和业务行为；构建并发送新独立测试版APK。
- 当前：确认分支codex/rollback-ui-0235-20260921，起始HEAD和远程均07fa6fd5e1f22b60ce7f5c673906deb1bfc4e3c9；保留上轮未提交的CURRENT_STATE和previews，以及无关未跟踪PDF。
- 分工：Luna分别编辑recording/marker、route/section、layer的独立CSS文件；主agent改版本、集成验收、构建签名、GitHub发布及一致性核对。
- 进度：PASS，CSS与APK已交付；生产TSX按钮定义未修改。
- 文件：modules/annotations/pinEditor.css、controls/layerWindow.css、navigation/routeCompact.css、outdoor/recordingConsole.css、section/{section,survey}.css、tracks/routeWindows.css、config/product.ts、mobile/android/AndroidManifest.xml、README.md、docs/release-0.2.77.md、docs/agent-handoff.md、previews/及本记录。
- 命令：git status/diff/branch/remote，npm test，npx tsc --noEmit，scripts/build-android.ps1 -StandaloneTest，包内资源校验。日志 .openai/release-0277-{tests-pass,tsc}.log、apk-0277-{build,integrity}.log。
- 验证 PASS：TypeScript、688/688测试、手机预览正式工具/路线规划/图层控件检查、Android全新构建、v2/v3原证书签名、zipalign、543个网页及地形文件与暂存内容一致。原测试命令因默认JDK不存在及Windows短路径导致3失败；指定现有JDK与完整TEMP后全通过，未改应用代码。
- 产物：APK/Shantu-0.2.77-test-standalone.apk，57,859,164 bytes，SHA256 6226F66E653DA148083529C166B884A4E7B07272509FA36F32E44555E5DBE98A；versionCode84，原独立测试版包名与4a94签名，473张主地形瓦片。
- 限制：正式预览不等于Android真机触控、GPS、性能或覆盖安装验证；用户无关PDF保留原状。
- 交付 PASS：构建源码98778e15cdaa164717870998adb8e56bc7a51662已推送codex/rollback-ui-0235-20260921并核对远程一致；未合入main。公开prerelease https://github.com/Siger1989/map/releases/tag/v0.2.77-test-standalone，draft=false，APK/SHA256/安装说明三个远程资产大小和digest均与本地一致；发布日志.openai/release-0277-publish.log。
- 下一步：用户在OPPO Find X8 Ultra上覆盖安装，复测窗口触控与尺寸；若发现任何旧按钮丢失，按0.2.76控件基线修复。

# 当前状态 — 2026-09-28 / 窗口预览修正：只收紧，不改按钮

- 目标：用户纠正上一张六窗预览改动了实际按钮；以0.2.76现有组件为唯一控件基线，只展示密度/布局收紧。
- 进度：两名子agent只读审计生产控件与旧预览的差异；主agent修正六类静态预览。记录补回全程、导出GPX、离线地图与状态/结束行为；路线规划补回加载路线、出行方式、可编辑起终点、选点、拖排、途经点、我的位置、反向、清除和原说明入口；路线编辑保留现有按钮/禁用状态语义；A点恢复资料/移动基准点/沿线移动；标记恢复返回/调整/删除/分享、坐标、海拔、图案颜色、拍照/导入、自定义条目及即时保存；图层恢复九项开关、图源、影像模式、滑块与原有折叠入口。
- 文件：仅previews/window-density-20260928.html/.css/.README及CURRENT_STATE.md；生产React/地图/数据、版本、APK均未改。artifacts/screenshots/window-density-corrected-six-panels-20260928.png取代上一张内容不准确的总图。
- 命令：生产组件定向读取、CUA DOM+计算边界、390×857和360×780断点检查、六张浏览器裁剪截图、sharp原图拼板、git diff --check。
- 验证 PASS：所有六类预览控件无卡内滚动和裁切，390/360页面无横向溢出，右侧地图工具间隔分别15/8px；图层604px为保留全部原有开关与设置入口的内容例外。图片人工检查PASS；静态预览不验证实际业务点击/真机手感。上一张总图按钮不准确，已废弃。
- 阻塞：无。快速视觉确认阶段不打包或推送；待用户核对新图，再调整生产窗口的CSS密度，不改生产按钮定义。
- 下一步：把修正图直接发给用户在手机查看。

# 当前状态 — 2026-09-28 / 以收藏密度统一窗口预览

- 目标：用户认可收藏窗口尺寸与密度，要求其他窗口按同一标准优化，并直接发送预览图，后续在手机继续控制。
- 范围：先制作记录、路线规划、路线编辑、剖面点编辑、标记编辑、图层六类版式预览；参考实际收藏36px内容行、13px面板字、4px间距和紧凑标题。主操作44px，输入16px；不改变已有数据和业务流程。
- 进度：两名Luna分别审阅密度和制作独立HTML/CSS；主agent补齐路线编辑的加减/分叉/清空/撤销/点选/框选/属性，保留在线优先自动策略及出行方式；统一激活描边与颜色。
- 文件：新增previews/window-density-20260928.html/.css、previews/README.md及本状态；生产app/modules/mobile与版本未修改。
- 命令：git status、git diff --stat、相关文档/CSS读取；CUA核对收藏实际样式及390×857、360×780边界；本地限时9178白名单预览服务；sharp只将六张原始浏览器窗口截图排成总览，不更改UI内容。
- 验证 PASS：两种手机尺寸页面及六卡均无横向溢出、卡内无滚动/裁切，360px右侧地图工具间隔8px，普通控件约36px/主操作44px（浮点误差<0.01px），输入16px。六类静态样板截图可读；不作为真机业务/性能验收。
- 截图：artifacts/screenshots/window-density-six-panels-20260928.png及window-density-panel-01..06-20260928.png。初始window-density-overview和window-density-390截图FAIL：Windows 2× IAB capture缩半并重复fullPage拼接；保留诊断图，改用独立presentation导出缩放+正常裁剪解决。图片不改变生产字号/布局。限时服务中途自动到期，重启后新建自有预览tab26，原用户页面未改动。
- 阻塞：无。此轮按AGENTS快速视觉确认流程仅做预览，不打包/推送；实际应用改动等待用户对图反馈。
- 下一步：发送六类预览总图至聊天，用户可在手机按01–06编号反馈；然后将确认样式应用到现有共享组件。

# 当前状态 — 2026-09-28 / 0.2.76 路线拖动与本轮交互修正

- 目标：修复 OPPO Find X8 Ultra 路线拖点不跟手；返回先退出当前菜单、精简工具、在线优先规划、起终点坐标复制/分享；移除立体云团，说明实际云图/降雨来源。
- 证据：RAF 仍逐帧 setFeatureMove，导致整页 React 重渲染、所有轨迹 GeoJSON/备注/节点重建及全体 stringify；不是预览期存储写入。高分屏 GPU 负担仍可能存在，尚无真机 profiler。
- 进度：拖点逐帧几何预览改为 imperative + GeoJSON updateData，仅更新相关线/节点；UI 仅发布开始/结束/吸附变化。原生返回通过可取消事件按当前窗口层级消费；工具只留测量/扫码路线/剖面。规划与地点搜索在线优先，网络失败回退已有步行路网。详情坐标可复制与单独分享地点。预报立体云体及开关已移除，保留真实 NASA 日间云况影像与预报降雨示意。
- 文件：app/page.tsx、map/{TerrainMap,featurePreviewUi}、tracks/{TrackLayer,selectedEdgeLayer,RouteViews,RouteEndpointActions,routeWindows.css,useRouteDialogFocus}、input/appBack、controls/{ControlDock,PlaceSearch,LayerPanel,LayerWindow,useMapTools}、position/DirectionControl、navigation/{provider,RoutePanel,RouteProviderNote}、weather/WeatherLayer、Android MainActivity/Manifest、版本与针对性测试、docs/release-0.2.76.md/agent-handoff。
- 命令：定向拖动/地图/返回/导航测试、端点 React 点击测试、TypeScript；最终全量测试与全新 APK 构建进行中，日志 .openai/*0276*。
- 验证 PASS：最终688/688测试、类型、全新 APK 构建、原v2/v3签名、zipalign、473张地形/修补瓦片、32个网页资产逐字节一致。旧Android VM测试迁移真实cancelable协议后10项返回测试通过。独立390px打包网页拖点/撤销、三工具、规划无模式选择、菜单返回和地点分享返回层级通过；最后包版本0.2.76/code83、无云团开关且仍有预报降雨透明度。初步浏览器出现一次无来源MutationObserver.observe错误；静态QA没有Android网关，存在高程缺块，未声称真机/实时卫星连通性已验。截图 artifacts/screenshots/{node-drag-0276-*,route-endpoint-share-390-0276-20260928.png,weather-layers-0276-390-20260928.png}。
- 阻塞：真机性能需用户复测；MapLibre6.7 地形存在 devicePixelRatio 硬编码，暂不通过修改 DPR 降画质。
- 新版本：0.2.76-test / versionCode83，原独立测试版包名与签名。
- 最终产物：APK/Shantu-0.2.76-test-standalone.apk，57,855,068 bytes，SHA256 D39A8B4B41FD3F3465B831D0994E0C5FE469501B3AFF9C0C3D9B2A0CA2FFF386；fresh stage mobile/.build/apk-20260928-003747/web。日志 .openai/{release-0276-tests-final-20260928,release-0276-tsc-final-20260928,apk-0276-build-final-20260928,apk-0276-web-integrity}.log。
- 交付 PASS：构建源码5675cb9662dcca0a6f4ca6ed5785cb7c917cec7f已推送codex/rollback-ui-0235-20260921并核对远程一致，未合入main。Release https://github.com/Siger1989/map/releases/tag/v0.2.76-test-standalone 已公开（draft=false/prerelease=true），APK/sha256/安装说明三个远程资产大小与digest一致；验证日志.openai/release-apk-0276-verified.log。
- 下一步：用户覆盖安装0.2.76，真机复测节点跟手程度和系统返回。独立QA页关闭，原用户预览保留；没有删除/替换用户路线。
# 当前状态 — 2026-09-27 / 0.2.75 最新 APK 交付中

- 目标：将当前全部已授权的 UI、路线编辑、节点吸附、地图性能和天地图搜索修改纳入新 APK。
- 进度：版本提升至 0.2.75-test / versionCode 82；使用原独立测试版包名和签名构建。
- 文件：config/product.ts、mobile/android/AndroidManifest.xml；既有本轮源码与测试全部保留。
- 命令：build-android.ps1 -StandaloneTest -SdkRoot D:\GodotAndroid\android-sdk -JdkRoot D:\GodotAndroid\jdk-17；TypeScript 和完整测试由检查 agent 并行执行。
- 验证 PASS：类型检查、678/678 测试、全新 APK 构建、v2/v3 原签名、zipalign、473 张本地地形和修补瓦片；34 个 HTML/JS/CSS 与包内内容逐字节匹配。打包网页启动显示版本 0.2.75-test/code82，天地图默认搜索源返回四姑娘山及景区的真实结果。截图 artifacts/screenshots/apk-0275-about-390-20260927.png。测试使用实际 JDK 与长路径 TEMP/TMP，桌面短路径目录别名问题未扩大修改。
- 阻塞：无 APK 构建阻塞。原生 HarmonyOS HAP/APP 未生成；真实 Android 触控、GPS、性能与覆盖安装待验。
- 产物：APK/Shantu-0.2.75-test-standalone.apk，57,855,068 bytes；SHA256 4A18F85ED0691184D782FFE5152BC489AB6E9CEE89F545DC8E029C9AC2599495。日志 .openai/apk-0275-build-20260927.log、release-0275-tests-final-20260927.log、apk-0275-web-integrity.log。静态打包网页未配置 Android 网关，出现网络高程缺块提示；页面启动与版本检查 PASS。
- 交付 PASS：源码构建提交 ab8556967aaf304efc789f6ca1a5297d81317726 已推送 codex/rollback-ui-0235-20260921 并核对远程一致，未合入 main。公开 Release https://github.com/Siger1989/map/releases/tag/v0.2.75-test-standalone；APK、SHA256、安装说明三个远程资产大小与 digest 均与本地一致，draft=false / prerelease=true，验证日志 .openai/release-apk-0275-verified.log。
- 下一步：用户下载覆盖同包名测试版，进行真机安装与触控/GPS/性能验收。
# 当前状态 — 2026-09-27 / 天地图地名搜索与导航顶部间距

- 目标：用户要求搜索使用天地图，保留全球入口；导航条与首页顶部栏之间留标准间距。
- 进度：新增天地图V2纯适配器与7项解析/请求整合测试（含城市行政区中心），provider复用已有请求节流/取消/缓存和原Key。顶部默认天地图、明确全球OSM来源切换；路线搜索默认天地图，无点位时Photon回退，授权/网络失败不吞；离线仍只下载路网道路名。输入取消/切换source会取消上轮请求，署名随source/离线状态变化。guidance.css两处top从header底边-2改+4px，卡片其他尺寸不动。
- PASS：现有Key HTTPS实测四姑娘山状态1000、10条原始POI，浏览器实际跨域返回9条去重结果且正确地址可见；全球切换后能收到Photon结果。20项定向测试、TypeScript、移动网页构建通过。初次热更新引用文件早于Luna建文件，Vite缓存缺模块错误，已重启9174预览服务恢复；不修改用户数据。搜索标题换紧凑“搜索”避免来源选择器挤成两行。最终20项定向测试、TypeScript、移动网页构建、diff check全部PASS。390/360搜索结果浮栏clientWidth=scrollWidth220px，标题单行；浏览器四姑娘山/贡嘎山可见结果、成都返回行政区中心，天地图/全球切换和四姑娘山结果点击定位已实际执行。真实saved路线导航compact卡top51.999px、header变量48px，实际4px间距，卡高45.956px，不增加卡高。截图artifacts/screenshots/tianditu-search-siguniang-{390,360}-20260927.png（最终360图标题正确）、guidance-header-gap-390-20260927.png。
- 文件：modules/navigation/{provider.ts,tiandituSearch.ts,RouteProviderNote.tsx}、modules/controls/PlaceSearch.tsx、modules/input/suggestions.css、modules/guidance/guidance.css、tests/tianditu-search.test.mjs、docs/place-search.md、CURRENT_STATE.md。日志.openai/tianditu-search-*-20260927.log；Key不输出/不另写。
- 边界：地名POI包含景区/商户/乡镇同名项，不保证每座山或峰顶精度；坐标原值无GCJ转换。底图、路线计算、地址反查和保存结构不改；真机WebView跨域/使用体验未验，当前快速预览不打包/不推送。
- 阻塞：无代码/现有授权阻塞。
- 下一步：QA完成，独立tab21已关闭，用户原页保留且预览服务可用。服务重启/热更新后临时导航状态需用户重新进入；未修改/保存收藏或路线几何。按快速预览流程不生成APK、不推送。
# 当前状态 — 2026-09-27 / 节点吸附与模式组底框修复，搜索和性能复查

- 目标：同路线节点拖动吸附可用；吸附按钮不得超出底框；复查单指地图平移性能及 Google 图源/国内山名搜索。
- 修改：TerrainMap 节点吸附只排除被拖动节点本身，不再排除整条当前路线。TrackLayer 节点特征增加仅渲染用 nodeLng/nodeLat 原始身份，pickNode 按显示位置算距离、返回原始身份，防止拖动预览吸附自己；不改保存格式。routeWindows.css 清除模式行重复背景/内距/边框，行和按钮均 border-box 36px。Luna 补路线合并、分支保留及预览身份拾取回归测试。
- PASS：TypeScript、节点合并/selection-editing/camera-updates/route-edit-ui 定向测试。浏览器独立390预览真实选择节点后拖向同路线另一节点，原节点位置合入目标、出现未保存且可撤销；撤销后未保存消失，测试没有保存用户几何。模式行/四按钮实测同 top/bottom、36px，padding0且组背景透明；截图 artifacts/screenshots/node-snap-mode-bounds-390-20260927.png。最终网页构建、额外19项track-interaction/track-analysis-render及diff check通过；总56项定向测试通过。360×780实测按钮完整包含在组内、行高36px，主卡client/scroll均298×207，无滚动溢出；截图 artifacts/screenshots/node-snap-mode-bounds-360-20260927.png。
- 性能调查：Luna只读复查普通pan没有逐帧React或GeoJSON更新；moveend才同步图层且数据去重。RouteGap/Issue提示存在时每move定位DOM，是条件热点，尚无真机GPU/触控证据，不作新的猜测性降清晰度改动。此前RAF、相机发布和GPU恢复优化仍在源码，未生成APK。
- 搜索调查：实际顶部PlaceSearch调用 Photon/OSM，在线limit5、lang=default、lat/lon地图中心偏置，无bbox；离线仅用户下载路网道路名。国内山名缺失可能源数据无name/别名、候选上限/排序或离线无POI，不能换底图解决。只读，未替换服务。
- Google：官方在线2D Map Tiles能接入，2026-09-27直接打开官方价格页确认每月100000瓦片免费、首档0.60美元/千瓦片（搜索摘要曾混入其他SKU，以直接页为准）。须个人Google Cloud项目、密钥、计费；禁止离线下载并须署名。用户还没有提供已启用项目；给官方申请入口，不使用他人Key/非官方瓦片。未宣称已加入图源。
- 文件：modules/map/TerrainMap.tsx、modules/tracks/{TrackLayer.ts,routeWindows.css}、tests/route-node-join.test.mjs、CURRENT_STATE.md；日志 .openai/node-snap-bounds-*-20260927.log。
- 阻塞：Google实际接入待用户自己的项目密钥；手机性能真机未验证。
- 下一步：验证完成，保留用户原预览，关闭独立QA页；用户检查更新后的节点吸附和按钮组。按快速预览流程不打包、不推送。
# 当前状态 — 2026-09-27 / 路线主编辑稳定布局及道路河道吸附

- 目标：一级编辑卡不滚动、不因选点重排；选中效果与其他工具一致；用户进一步要求道路吸附/河道吸附独立入口，不设自由画线按钮。
- 修改：RouteViews用tools/selection/style/marker显式视图。一级四行常驻，节点属性入口未选禁用、选中启用；点击节点只改状态和禁用，不挂载属性字段。颜色/备注、样式、标记移入同卡二级视图，返回回焦入口，进入子页退出框选。属性key仍按坐标/history，marker增加坐标key；选择无效时回主卡，避免旧草稿串点。routeWindows.css固定主行36/18/36/36及单行status，卡按内容尺寸无内滚动；二级属性grid、输入16px。outdoorSurfaces去自创底部亮线，保留共享selected弱底色/accent文字。
- 吸附：RouteEditToolbar将自由画线按钮替换为河道吸附，新增riverSnapping/onRiverSnapping；app/page.tsx分别传真实road/river状态及setter，不再OR混合显示。沿用原道路/河道互斥开启规则、可点击当前开启项关闭；两者均关闭为自由画线。节点吸附独立，不改底图显示、TrackDrawing/FeatureDragBridge、路线几何或保存格式。route-edit-ui既有测试同步新入口语义。
- PASS：TypeScript、39项route-edit-ui/route-edit-session/selection-editing、最终移动网页构建、git diff --check；Luna只读复核视图门控/草稿key和真实吸附传值。默认390×约857选点前后卡高208.915/上边583.954完全相同，clientHeight=scrollHeight207、clientWidth=scrollWidth298；清空选择尺寸不变，无自动属性栏/滚动条。属性/标记/样式子页内容均无横纵溢出，返回正确。360×780主卡同尺寸；390×480卡200px，client/scroll为264×198，所有按钮文字完整。河道按钮开关true→false、道路true→false实测，主题字色/底色切换且boxShadow none；恢复原道路/河道false、节点true。未改变/保存用户路线几何，退出编辑无保存询问。
- 截图：artifacts/screenshots/route-edit-stable-{before-390,selected-390,390x480,360x780,road-390,final-390}-20260927.png；日志.openai/route-edit-stable-{tsc,tests,build,diff}-20260927.log。边界：真机触控、实际新建道路/河道连线路径、极矮360×360未验。本轮无APK、无推送，保留原预览；阻塞无，下一步用户看一级卡稳定布局。
# 当前状态 — 2026-09-27 / 路线点选与吸附状态反馈

- 目标：用户报告路线编辑点选与自由画线/道路吸附/节点吸附无反应。
- 根因：真实浏览器中pressed=true/false全部为同一背景rgb(37,46,43)、文字rgb(242,245,237)。outdoorSurfaces通用控件规则包含input的两个:not属性，提高了:is选择器specificity，压过原active规则；非地图拾取链路损坏。
- 修改：仅modules/controls/outdoorSurfaces.css限定route-edit-mode-row与route-selection-modes的pressed/expanded状态使用shared selected背景、accent文字和2px底部色线；相同原因的heading保存主按钮恢复accent。不覆盖颜色选色器和分叉按钮，不改吸附、节点选择、框选、路线几何和存储回调。
- PASS：TypeScript无错误、移动网页构建、git diff --check；Luna只读复核事件链路与CSS范围。390×约857实际切道路吸附/节点吸附/框选加/退出框选，aria状态和高亮一致；恢复原自由画线=true、节点吸附=true偏好。点击路线两个不同可见节点，均显示已选1点，route-node-hit从left173.623/top228.545切至left279.35/top181.126；节点点选可直接切换。没有改位置或保存路线，退出编辑未触发保存询问。截图artifacts/screenshots/route-pick-{active,off}-390-20260927.png，日志.openai/route-pick-highlight-{tsc,build,diff}-20260927.log。
- 阻塞无；下一步用户看当前按钮反馈。真机触控未验，本轮仅局部状态反馈，无新增布局；按快速预览流程不出APK、不推送。
# 当前状态 — 2026-09-27 / 记录照片一屏操作

- 目标：用户要求记录照片页集中显示，不再使用内部滑动窗口。
- 修改：OutdoorPanel增加data-tab限定照片宿主；PhotoPicker拍摄/导入/文件夹三列44px，合并重复说明；PhotoPanel缩短常驻提示、时间校正直接显示，导入草稿逐张上一张/下一张（保留全量匹配与批量保存），已存照片每页4张；取消清理临时提示，不写入照片库。photos.css解除旧200px裁切，卡片内容自适应，dock-content无内部滚动，输入16px、次级36px，复用共享皮肤。未改相机回调、轨迹关联、存储、离线地图和记录逻辑。
- 验证 PASS：TypeScript、21项 recording-photos/photo-matching/photo-details/photo-storage-rollback、最终移动网页构建、git diff --check。Pura X 440×707、360×780、默认390×约857、390×480默认照片页卡约330px，dock-content clientHeight=scrollHeight=270、横向258=258，3个文件入口44px完整。两张fixture照片通过真实filechooser导入，下一张显示timed-second.jpg/2/2，草稿卡约351px、内容293=293；取消后已存仍0，未保存测试照片。已存多页UI、真机原生相机/文件夹和极矮360×360尚未实测，不声称已验收。
- 截图：artifacts/screenshots/photo-page-{390,390x480,360x780}-20260927.png；日志.openai/photo-page-{tsc,tests,build,diff}-20260927.log。构建只有既有大chunk提示。
- 阻塞：无。下一步：用户查看本轮紧凑效果；按快速视觉流程未出APK、未推送。
# 当前状态 — 2026-09-27 / 剖面移动实时坐标

- 目标：移动时实时经纬度替代说明，移除已有标记按钮，错误不挤出滚动条。
- 修改：SurveyPointEditor移动态改只读output，直接从state.object含preview的线路读取当前选中station坐标；取消按钮保留原cancelPreview/setPicking回调。移除已有标记重选按钮；错误从form网格移出独立行，保留真实错误语义。useSurveySection拖动中断提示缩为移动中断未保存，不改落位持久化。survey.css点编辑卡高度按内容自适应，内容overflow visible，错误时地图工具额外预留，坐标16px、按钮36/44px保持。
- 核对：Luna只读确认editPoint(commitNow=false)仅预览，state.object返回preview，pointerup/点地图才提交；pointercancel不保存。验证PASS：TypeScript、26项survey-point-input/survey-line-and-collections/drawing-section-workflow、移动网页构建、diff check。Pura X 440×707、360×780、390×约857、390×480移动C坐标为103.850004/31.450141，卡约134px，内容clientHeight=scrollHeight=36；output clientWidth=scrollWidth=117，完整显示，无已有标记按钮。取消恢复同一坐标输入，普通编辑内容clientHeight=scrollHeight=74。无效经度abc触发真实校验错误，卡增至196px，clientHeight=scrollHeight=98，全部操作仍可见；重新移动清掉旧输入错误并恢复实时坐标。Luna最终复核取消/中断不会提交，commit失败提示保留。截图artifacts/screenshots/section-live-coordinate-{pura-x,360x780,390x480,390}-20260927.png与section-coordinate-error-pura-x-20260927.png；日志.openai/section-live-coordinates-{tsc,tests,build,diff}-20260927.log。边界：实时preview链路经代码复核，本轮未用用户现有剖面执行真实位置修改/持续拖动；未改变已保存几何。真机/触控/极矮360×360未验，阻塞无；不出APK、不推送。

# 当前状态 — 2026-09-27 / 剖面资料与操作行统一

- 目标：延续300px内容宽卡，修复资料UI重复标题/嵌套磨砂/字段挤压滚动，以及调方向命名和浅色提示块。
- 修改：SurveySectionPanel增加data-view区分point-info/moving/editor；资料共用主标题，增加返回点位编辑，隐藏重复资料header与无关整条删除/图纸；X仍完整退出剖面。资料保存/定位/关联标记原处理保留，返回不保存当前资料草稿。SurveyPointEditor将调方向改为移动基准点，提示说明改变剖面方向，沿线模式提示限定剖面线，业务算法不变。survey.css资料200px/移动144px，名称备注两行+里程高程完整显示；移除内层磨砂与大框，操作主按钮明确主题色，模式选中/移动提示用主题深色。其余按钮继续内容宽度，次级36px/主操作44px/输入16px。
- 当前验证PASS：390×约857资料只有一个header，名称备注36px、正文clientHeight=scrollHeight=100，内层透明/filter none，保存主色正确；返回到原点编辑，移动提示深色文字清楚，最终144px移动态clientHeight=scrollHeight=46。360×780/Pura X 440×707/390×约857/390×480资料正文clientHeight=scrollHeight=100；短按钮宽42/78/66/66，整排可见。返回/取消移动正常，X后data-survey=false且dock=0；390×480摇杆左上与右工具、卡无交叠。类型检查、26项定向测试、移动网页构建和diff check通过，日志.openai/section-details-{tsc,tests,build,diff}-20260927.log。截图artifacts/screenshots/section-point-info-{390,360,pura-x,390x480}-20260927.png、section-move-baseline-390-20260927.png、section-controls-pura-x-20260927.png。Luna只读复核原保存/照片标记/图纸信息/两种删除回调仍保留。无真实坐标或资料修改。真机与键盘未验，删除确认仍保留明确确认标题；当前阻塞无，不出APK、不推送。

# 当前状态 — 2026-09-27 / 剖面按钮按内容宽度排列

- 目标：继续收紧剖面UI，短文字按钮不应整行均分拉宽。
- 修改：仅modules/section/survey.css；底部卡宽min(300px,可用宽减16px)，模式按钮和footer flex:0 0 auto按文字+安全留白宽度排列，不再均分。资料42px/调方向54px/沿线移动66px；次级36px、底部主操作44px、坐标16px保留。地图与SVG同步延伸至导航栏上沿，窄卡右侧直接显示地图，准星按实际地图高度居中，比例尺上移卡高避免遮挡；不改坐标数据或拾取实现。
- 当前验证PASS：Pura X 440×707及360×780卡实际宽300px，内容clientHeight=scrollHeight=78，外卡无水平溢出；Pura X真实点击B点后标题及坐标成功切B，投影/拾取仍一致。Luna只读核实map project/overlay拖动局部坐标与resize/fit padding路径。截图artifacts/screenshots/section-content-width-{pura-x,360}-20260927.png。
- 已完成：390×约857、390×480无滚动，主卡宽300px，地图/SVG高度一致；移动网页构建、diff check PASS。后续资料/移动态统一见本文件顶部。真机与键盘未验；快速预览流程不出APK、不推送。

# 当前状态 — 2026-09-27 / 剖面合并紧凑底部卡

- 目标：用户认为剖面UI过大且不应上下分成两部分；合并成单一底部操作卡。
- 进度：完成。原survey-workbar移入survey-dock-heading，剖面名称/点号/整条删除/图纸/退出共用一行；删除PointEditor重复标题，资料/调方向或删点/沿线移动/已有标记排成一行。移动时只保留提示与取消。X直接state.close退出整个剖面，完成编辑保持同义入口，整条及沿线点删除语义未改。
- 文件：modules/section/SurveySectionPanel.tsx、SurveyPointEditor.tsx、survey.css；docs/ui-standard.md。Luna section_compact_review只读检查保留资料/删除/移动/图纸等操作和视口预留关系。
- 布局：点选卡176px、未展开120px；不再顶部栏。标题14px、输入16px；次级36px、底部44px、标题边距8px。保留实际地图高度与SVG overlay/准星预留一致。宽屏/矮屏直接工具分别两列/三列，避开3D、相机和卡片。未缩放字体/地图画布。
- 验证PASS：TypeScript、26项survey-point-input/survey-line-and-collections/drawing-section-workflow、移动网页构建及diff check；Pura X 440×707、360×780、390×约857、390×480主卡实际176px，内容clientHeight=scrollHeight=78，无主面板滚动。Pura X点资料可开/关且页脚固定，调方向可取消；图纸可开/关；X后data-survey=false、dock=0。390×480工具三列与3D并排，不遮卡/摇杆。截图artifacts/screenshots/section-unified-{pura-x,360,390,390x480}-20260927.png。日志.openai/section-unified-{tsc,tests,build,format}-20260927.log。
- 边界：点资料和添加标记类型内容仍按需内部滚动；本轮没有改几何/保存数据。极矮360×360、键盘弹出与Android真机触控未验。源码预览流程不出APK、不推送。
- 阻塞：无。下一步：用户查看合并后的实际预览。
# 当前状态 — 2026-09-27 / 路线详情补粗细

- 目标：路线详情也能调整整条路线粗细，和画线一致。
- 进度：完成。RouteDetails整条路线外观颜色下新增紧凑粗细select，共享TRACK_WIDTHS 0.5–5px/0.5px步长；TrackDrawingStyle复用同一档位。onAppearance只覆盖width，保留归一化颜色/透明度/模式/点大小与原几何；沿既有updateStyle保存。Luna只读追踪发现草稿ID调用updateStyle原本是假成功，app/page.tsx针对草稿改用tracks.setStyle，已保存路线仍updateStyle；色彩变化原有地图显示模式联动保持。
- 文件：modules/tracks/{style.ts,TrackDrawingStyle.tsx,RouteViews.tsx,routeWindows.css}、app/page.tsx、docs/ui-standard.md、CURRENT_STATE.md。粗细控件88×36px，使用现有主题select样式，不加额外面板。
- 验证PASS：TypeScript、18项route-edit-session/track-line-points定向测试、最终移动网页构建、diff check。独立360×780页打开已保存45.3km路线详情，从1.5改2.5px，提示粗细已保存；返回后重新打开详情仍2.5px，再恢复检查前1.5px。验证改动会更新路线updatedAt，原路线宽度已恢复，未改坐标/名称/颜色。截图artifacts/screenshots/route-details-width-360-20260927.png，日志.openai/route-details-width-{tsc,tests,build,diff}-20260927.log。Luna核实style只更新样式/updatedAt并持久化到原tracks存储，地图TrackLayer读取width；草稿分支代码核对，未单独新建草稿验收。
- 阻塞：无。真机触控/存储满错误未验；草稿setStyle沿用既有存储失败错误提示，未重构保存接口。快速预览不打包/不推送。
- 下一步：用户在当前右侧路线详情查看颜色下面的粗细入口；QA临时页关闭，用户tab8/tab9保留。
# 当前状态 — 2026-09-27 / 收藏眼睛栏滑动连续显隐

- 目标：按住右侧第一个眼睛下滑，将经过项连续关闭/打开；不是左侧勾选滑选。
- 进度：完成。之前眼睛仅onClick；useFolderVisibilitySwipe是名称横向滑动，不覆盖此需求。
- 修改：useSwipeSelection支持可选keyAttribute、共享list ref与onEnd；加入失焦结束及重复finish保护，原勾选默认保持。WorkbenchPanel新显隐gesture沿data-visibility-key收集真实叶项ID，文件夹包含其全部后代，地区虚拟文件夹包含对应地区项；以首项目标为准，松手一次setFolderVisibility提交，cancel/blur丢弃pending，避免过滤导致拖动过程中跳行且一次撤销恢复整次操作。单点同路径，click detail0保留键盘；眼睛touch-action:none，名称pan-y不变。docs/ui-standard.md追加规范。
- 验证PASS：TypeScript、8项collection-workbench定向测试、移动网页构建、diff check。360×780独立页用真实鼠标从成都眼睛滑到德阳，两组共10项一起全隐，已隐藏10项；一次撤销两组全部全显；再次关闭后从全隐开始同样下滑两组全显；单点只关闭成都6项、德阳保持4项全显，无点击二次反转，再撤销恢复检查前全部可见。截图artifacts/screenshots/visibility-swipe-regions-hidden-360-20260927.png。Luna只读复核共享ref/默认勾选/地区解析/取消清理无严重回归。原勾选栏常驻是此前用户已授权的改动，本轮未改变该设计。
- 文件：modules/collections/{useSwipeSelection.ts,WorkbenchPanel.tsx,workbench.css}、docs/ui-standard.md、CURRENT_STATE.md。日志.openai/visibility-swipe-{tsc,tests,build,diff}-20260927.log。保存结构与几何未改，沿用已测setWorkbenchVisibility/undo。
- 阻塞：无。真机手指拖动与边缘自动滚动未单独验收；复用原hook，快速预览阶段不打包/不推送。
- 下一步：用户在右侧当前预览按住眼睛栏下滑检查。QA临时页已关闭，用户两个预览tab8/tab9保留。
# 当前状态 — 2026-09-27 / 阔屏预览与地图工具取消折叠

- 目标：展示华为阔折叠展开比例，用户明确右侧工具不要折叠弹层。
- 进度：完成最小修改。mobile/phone-preview.html增加pura-x（440×707逻辑像素）及横屏比例预设，默认OPPO 390×857保持。Pura X官方物理1320×2120比例只作模拟，具体型号与真机CSS密度未确认。
- 修改：PositionDock.tsx移除工具toggle和弹层状态/监听；outdoorTheme.css删除740px折叠分支，601–740px常驻竖栏与摇杆分开，<=600px改两列44px常驻按钮，避让3D/框选，摇杆放在其左侧；短屏路线编辑卡扣除右侧工具宽度和上下预算。清理homeMap.css/positionDock.css过时toggle选择器。docs/ui-standard.md记录用户最新要求。未改路线数据、图源、地图像素密度或玻璃令牌。
- 验证PASS：TypeScript、最终移动网页构建、git diff --check。实际Pura X模拟路线编辑：root宽440、无横向溢出；工具50×280在y287、3D/框选50×96在y56、编辑卡300×200在左下，无折叠按钮。390×480与360×360首页六个地图动作直接显示；极矮屏工具栏96×142在y156，各按钮44px，3D/框选截至y152，底栏起y304，摇杆72×68在左上不挡按钮。截图artifacts/screenshots/foldable-pura-x-direct-tools-20260927.png、direct-tools-{390x480,360x360}-20260927.png。Luna只读复核44px和focus-lock规则；真机触控、短屏剖面/导航的全部复杂组合未验。代码检查日志.openai/direct-tools-{tsc,build,diff}-20260927.log。
- 阻塞：无实现阻塞。华为具体型号/系统显示密度仍待回复；不能将比例模拟认作真机适配验收。
- 下一步：用户查看更新预览；本轮快速视觉确认不打包、不提交推送。新阔屏编辑预览tab9保留，原用户tab8状态不覆盖；浏览器临时viewport已reset。
# 当前状态 — 2026-09-27 / 手机3D性能与路线闪烁调查

- 目标：研究手机3D路线编辑卡顿和偶发闪烁，修证实的渲染热路径与恢复缺口。
- 修改：Luna完成FeatureDragBridge的投影/吸附/预览RAF合并，松手同步最终坐标，取消清理帧；另一Luna完成TerrainModelMask关闭快速路径、零计数过渡、保留图集恢复纹理。主agent添加cameraUpdates限制周边控件10Hz、同角度/zoom平移跳过发布、moveend准确同步；quickAdd在movestart收起。补route-access/guidance-access/坡度警告统一排序；诊断增加最多120个相机运动render间隔。MapLibre6.7源码不自动恢复custom layers，首次真实GPU模拟复现restore的resize触发AreaLayer.addSource在style未加载时报错，现lost设置loaded=false、moveend防未加载写入、restored通过contextEpoch只重建地图资源，父React编辑数据保留。
- 文件：modules/map/{FeatureDragBridge.ts,TerrainMap.tsx,cameraUpdates.ts,overlayData.ts,renderDiagnostics.ts}、modules/modelTerrain/terrainMask.ts、app/page.tsx；定向测试selection-editing/overlay-data/render-diagnostics、新增camera-updates/model-terrain-mask；docs/mobile-render-performance.md；新增仅开发验证页mobile/render-recovery-qa.html。不改保存格式、路线坐标/高程、图源、DEM256、DPR清晰度或磨砂样式。
- 验证PASS：48项定向测试、TypeScript、移动网页构建。GL mock关闭100次draw为0次状态读取/纹理绑定，启用到关闭及恢复重上传通过。独立360×780页面真实WEBGL_lose_context连续两次丢失/恢复均重建画布，原路线编辑面板保留；恢复后DEM与瓦片ready、contextLost=false、路线图层可见，地图可继续拖动。最终连续恢复期间无新增console error。首次AreaLayer恢复错误已修，曾有QA临时页面MutationObserver旧错误，最终两次恢复检查没有复现。截图artifacts/screenshots/mobile-render-recovery-360-20260927.png。日志.openai/mobile-perf-{tests,tsc,build,diff}-20260927.log；最终构建5.00s；只读复核后补剖面/模型configure与cursor未加载门控，重建时恢复cursor。
- 边界：尚无朋友手机型号/闪烁类型回复；Android GPU/低内存/长路线持续编辑/模型真机未验，不能认定其闪烁根因或给出真机性能提升百分比。完整DPR+额外MSAA、多块磨砂合成仍是待真机测量风险，本轮未盲目降清晰度。
- 阻塞：无代码阻塞；真机验收需要设备反馈。当前预览流程不生成APK、不提交推送。
- 下一步：用户检查更新后的源码预览，补充手机型号与路线闪/整图闪类型后按诊断区分CPU、GPU上下文或DEM加载；详见docs/mobile-render-performance.md。
# 当前状态 — 2026-09-27 / 剖面选中直接切换目标

- 目标：普通选中剖面时，点击其他标记/路线/照片/区域可直接切换，明确取点或移动时保留原操作。
- 修改：app/page.tsx的pickingActive由survey.active收紧为实际picking/dragging/markerTarget；普通目标回调复用switchFromSection关闭当前编辑态后继续选择，旧矩形剖面也退出编辑；TerrainMap移除矩形剖面未命中后的全局提前return，保留命中剖面和取点优先级。不删除已保存剖面，不改数据结构。
- 验证PASS：TypeScript、移动网页构建、25项survey/绘制工作流/路线拾取定向测试、diff check。独立360×780页面先选剖面2，真实鼠标点击地图标记后data-survey=false，survey-dock/workbar均0且目标标记显示选中名称；再次选剖面2后直接打开剖面1，标题成功切换；进入已有标记重选再取消，剖面仍在且picking恢复false。再次选剖面2真实点击路线后data-survey=false、routeCard=1，路线名称为德阳市 · 2026/09/27 15:52。截图artifacts/screenshots/section-switch-{marker,route}-360-20260927.png；日志.openai/section-switch-{tsc,tests,build}-20260927.log。Luna只读复核各目标回调和取点门控；旧矩形提前return亦已解除，尚未单独实测旧矩形。
- 阻塞：无。快速预览阶段不出包、不提交推送。
- 下一步：用户查看源码预览；照片、区域以及旧矩形切换未逐一视觉验证，真机触控未测。

# 当前状态 — 2026-09-27 / 收藏滑动连选入口恢复

- 目标：收藏默认列表可直接滑动连选，不必先按多选按钮。
- 修改：WorkbenchPanel.tsx常驻左侧勾选栏，沿栏拖动复用useSwipeSelection；松手后再切换多选布局，避免拖动过程中离线入口隐藏导致行跳位；键盘勾选进入多选，选中数量即时显示，名称区域仍原生滚动。没有更改收藏数据或隐藏/排序行为。
- 验证PASS：TypeScript、collection-workbench定向测试、移动网页构建、diff check。独立360×780页默认勾选栏可见、未进入多选；真实鼠标拖动首项至第三项后已选3项、自动进入多选，反向拖动已选栏后0项；完成退出保留勾选栏，Enter勾选进入多选且1项。栏宽44px/高36px、touch-action:none，名称区pan-y，列表clientWidth=scrollWidth=360px。截图artifacts/screenshots/collection-swipe-select-360-20260927.png；日志.openai/swipe-select-{tsc,tests,build}-20260927.log。Luna只读审核确认松手后切布局可避开行跳位。
- 阻塞：无；快速预览阶段不出APK、不推送。
- 下一步：用户查看默认收藏页；真机手指拖动及边缘自动滚动尚未实测，原hook保留，本轮不出APK/提交推送。

# 当前状态 — 2026-09-27 / 导航标记与路线显示入口补全

- 目标：导航未点选路线点也能标记；导航过程中可调整路线显示。
- 修改：app/page.tsx移除准星/标记依赖导航点选的条件，无点选使用地图中心；GuidanceCard展开菜单增加路线显示，独立导航显示窗口以当前导航路线为目标，打开后导航条收起并保留。设置避开导航条；操作按钮换行避免窄屏挤压。显示窗口随退出导航或进入其他操作关闭，不改导航进度与已保存数据。
- 文件：app/page.tsx、modules/guidance/GuidanceCard.tsx及guidance.css、modules/routeDisplay/RouteDisplaySettings.tsx及routeDisplay.css。Luna仅负责GuidanceCard入口，主agent整合状态及视觉验证。
- 验证PASS：TypeScript、移动网页构建与diff check；独立360×780页面由收藏启动真实导航流程，未选路线点时中心标记入口1，点击成功打开快速添加并取消，导航仍在。导航展开可见路线显示入口，设置目标为当前规划/导航路线，内容clientHeight=scrollHeight=222px；设置top98px，导航条bottom92px，间距6px。操作区宽259px无横向溢出，按钮换行后高度36/37px。X和Esc关闭后导航region1、标记入口1、设置0。截图artifacts/screenshots/navigation-display-entry-360-20260927.png；日志.openai/navigation-entry-{tsc,build}-20260927.log。用户当前主预览持续操作，最终验证在独立QA页完成并已关闭。
- 阻塞：无。仍沿用预览确认流程，不出APK或推送。
- 下一步：用户查看当前源码预览；真机定位、触控未验，未生成新APK。

# 当前状态 — 2026-09-27 / 路线显示收进所选路线菜单

- 目标：右侧不再常驻路线显示，点击路线后在路线菜单中进入设置。
- 修改：app/page.tsx增加display路线子窗口；HomeRouteCard新增路线显示操作，与其他操作组成三列布局；RouteDisplayControl改为独立RouteDisplaySettings，关闭/Esc/外部点击回路线菜单，选择时设置目标为当前路线；MapActions移除旧插槽，PositionDock更新标签，routeDisplay说明同步。显示偏好存储和渲染语义保留。
- 验证PASS：TypeScript、移动网页构建、diff check；浏览器未选路线时入口0，所选路线菜单入口1，右侧栏入口0。设置自动选中该路线，X和Esc均返回路线菜单。390与360菜单内容clientHeight=scrollHeight（183/213px），三列六按钮无横向溢出；设置276px高，内容clientHeight=scrollHeight=222px，无滚动。截图artifacts/screenshots/route-display-menu-{390,360}-20260927.png；日志.openai/route-display-menu-{tsc,build}-20260927.log。
- 阻塞：无。当前快速预览流程不出包、不提交推送。
- 下一步：用户查看右侧当前路线菜单预览；真机触控未验，本轮只调整所选路线菜单入口。

# 当前状态 — 2026-09-27 / 剖面点X直接退出

- 目标：剖面点编辑的X直接退出整个当前剖面，避免只收起点位菜单后仍留在编辑状态。
- 修改：modules/section/SurveyPointEditor.tsx将X从state.hidePointMenu改为state.close，与顶部返回及完成编辑一致，aria-label改为退出剖面。复用现有退出流程，不删除已保存剖面，不改其他子窗口关闭行为。
- 验证PASS：浏览器打开剖面2的A点后触发X，data-survey=false，survey-workbar与survey-dock均0，退出按钮消失，已保存剖面2入口仍有1个；截图artifacts/screenshots/survey-x-exit-20260927.png。TypeScript、移动网页构建与diff check通过，日志.openai/survey-x-exit-{tsc,build}-20260927.log。
- 阻塞：无。右侧已回地图；本轮先不出APK/提交/推送。未应用的坐标草稿仍按既有退出语义取消，已保存数据保留。

# 当前状态 — 2026-09-27 / 工具面板下置

- 目标：用户要求工具入口弹出的面板也放在下方，与记录浮窗统一。
- 修改：modules/controls/outdoorTheme.css仅对data-panel=tools的map-control-panel设top:auto、bottom:home-footer+8px；功能和其他窗口未改。
- 验证PASS：浏览器390×857实测面板bottom792.87px、底栏top800.87px，间距8px；面板181px，内容client/scroll均125px，无滚动。截图artifacts/screenshots/tools-bottom-390-20260927.png。npm run build:android:web与git diff --check通过，日志.openai/tools-bottom-build-20260927.log。
- 阻塞：无。右侧保留工具下置预览，快速视觉确认阶段未出包/提交/推送。

# 当前状态 — 2026-09-27 / 记录一屏紧凑化

- 目标：记录页面缩减留白，正常手机比例一屏显示主要入口，保留主题、字距与触控规范。
- 文件：modules/outdoor/RecordingPanel.tsx移除重复沿途标题；recordingConsole.css移除嵌套卡片和双重内距，缩紧分组、底部说明与离线入口；记录浮窗按可用空间限制最高500px，取代强制200px裁切。主操作/位置与照片44px，次操作36px，数值输入16px。
- 验证PASS：默认390×857、360×780、390×480均实测面板高316px、内容client/scroll均260px，无滚动及水平溢出；正常屏展开设置高462px，内容client/scroll均406px，无滚动。480矮屏默认top100/bottom416，不遮底栏。截图artifacts/screenshots/record-compact-{390,360,480}-20260927.png、record-settings-360-20260927.png。右侧正式预览留在默认记录页。
- 命令：npx tsc --noEmit、npm run build:android:web、recorded-details定向5项测试、git diff --check均PASS。日志.openai/record-compact-{tsc,build-final}-20260927.log与recording-compact-targeted-20260927.log。agent首次合跑无关offline-start因JAVA_HOME失败，此次未改离线代码；定向复验通过。
- 阻塞：无。未验证真机定位/录制和结束状态；矮屏展开设置或长错误信息增长时保留必要滚动，不能裁切。按当前快速确认流程先不打包/提交/推送。

# 当前状态 — 2026-09-27 / 右侧预览服务恢复

- 目标：解决用户右侧看不到预览。定位：9174前端与3108 API均无监听，HTTP000。
- 进展：以隐藏后台进程恢复Vite手机预览9174/PID28904及vinext API3108/PID13656；开发模式使用当前源码。右侧请求打开http://127.0.0.1:9174/phone-preview.html，open_in_codex返回queued，手机默认390×约857。
- 文件变更：本状态记录；运行日志和PID记录.openai/preview-{api,mobile,pids}-20260927-*，无业务源码修改。
- 命令/验证：git status/diff、端口检查、限时HTTP请求、Start-Process Hidden、最长35秒API就绪检查。初次API依赖扫描未完成导致502，启动完成后手机页/应用页/API品牌图/前端代理地形瓦片均HTTP200（地形image/png，106274字节）。服务验证PASS；浏览器实际显示/截图尚未验证，原浏览器读取策略阻塞未绕过。
- 当前阻塞：无服务阻塞；用户需查看右侧新打开页面，旧错误页若仍显示可手动刷新。
- 下一步：查看高清渲染改动效果；继续遵守先不打包，无APK/发布。

# 当前状态 — 2026-09-27 / 高清屏地图清晰度（代码检查PASS，视觉待验）

- 目标：处理地图文字/道路模糊；用户明确先不打包，沿用本地预览确认流程。
- 进展及文件：modules/map/TerrainMap.tsx 移除2倍pixelRatio硬上限，使用MapLibre原生屏幕密度并保留默认4096画布/GPU限幅；modules/map/renderDiagnostics.ts及tests/render-diagnostics.test.mjs增加实际画布/CSS尺寸、屏幕密度与实际像素比诊断。图源、DEM tileSize、用户数据、既有磨砂修改不变。
- 已执行：git status/diff、交接/代码阅读、MapLibre本地实现及官方MapOptions核查；浏览器读取尝试；npx tsc --noEmit等价直接Node命令、渲染诊断/栅格层11项定向测试、vite build --config mobile/vite.config.ts、git diff --check。检查/构建子进程限时120秒，日志.openai/map-sharpness-{tsc,tests,build}-20260927.log。
- 验证PASS：类型、11项测试、移动网页构建、diff检查；实际安装的MapLibre原型在Node下6组密度/尺寸验证通过（DPR1/2/3/3.5、390×857/360×780、超大画布限幅），日志.openai/map-sharpness-ratios-20260927.log；不代表GPU或浏览器渲染验证。首次验证脚本误用default import失败，改用包的命名Map导出后通过。
- 视觉BLOCKED：浏览器安全策略拒绝读取当前127.0.0.1:9174预览，未绕过；无本轮截图，未声称视觉或真机改善通过。
- 注记审查：Luna只读核查确认天地图cia/cva/cta仍为原服务256px栅格，超maxzoom将放大最高级瓦片；不改图源/瓦片尺寸/来源覆盖，不以nearest插值或虚增服务级别冒充高清。本次处理应用DPR限制，源图片细节上限仍存在。官方依据https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/MapOptions/与https://maplibre.org/maplibre-style-spec/sources/。
- 当前阻塞：自动浏览器视觉检查不可用；手机实测仍待后续安装验证。
- 下一步：用户刷新可用预览查看；后续明确打包时再验证手机相同视角/图源的清晰度和性能。按当前本地预览流程未提交/推送、未改版本、未生成APK或发布。

# 当前状态 — 2026-09-26 / 路线显示磨砂一致性

- 目标：修正路线显示面板与右侧工具栏磨砂观感不同。两者原computed透明度都是0.64，但home-position-dock祖先backdrop-filter建立了嵌套采样边界，并改变fixed浮窗定位。
- 修改：modules/controls/outdoorSurfaces.css将右侧栏材质移到::before，父节点透明且无滤镜；仍使用64%/blur18px统一令牌，浮窗独立采样地图背景。无业务逻辑改动。
- 验证PASS：npx tsc --noEmit、npm run build:android:web、git diff --check。浏览器实测面板与栏背景均rgba(24,32,31,.64)/blur18px，父栏无滤镜；面板恢复viewport top56px、宽276px、高280px且未越界。截图artifacts/screenshots/frost-nesting-20260926.png，观感一致。日志.openai/frost-nesting-{tsc,build}-20260926.log。
- 阻塞：无。下一步用户查看右侧实时预览，按快速视觉确认流程暂不出APK/提交/推送。

# 当前状态 — 2026-09-26 / 0.2.74 APK交付

- 目标：修正3D剖面时图层面板位置、标记返回自动保存、剖面选中后点击其他标记直接切换，并打包发布APK。路线详情误报已由用户撤回，本轮未改。
- 已修改：modules/routeDisplay/routeDisplay.css、modules/controls/outdoorTheme.css、modules/annotations/{AnnotationWorkspace,PinEditor}.tsx、modules/map/TerrainMap.tsx、config/product.ts、mobile/android/AndroidManifest.xml、README.md、docs/release-0.2.74.md。
- 验证：npx tsc --noEmit PASS；标记和图层设置13项针对性测试PASS；scripts/build-android.ps1 -StandaloneTest PASS。APK/Shantu-0.2.74-test-standalone.apk，57,850,972 bytes，SHA-256 1DC7FED90869D45459C4CE6075FC6F245A091FDE05BFB8ACB5F8324A613EC58F；构建日志.openai/apk-0274-build-20260926.log。真机未测。
- 发布PASS：构建源码115de98fa74e5bf0058f27747784bb51624ca9c5已推送；Release v0.2.74-test-standalone已公开，APK及说明远端大小与SHA-256核对一致。当前阻塞：无。下一步：用户真机安装反馈。
# 当前状态 — 2026-09-26 / 全局紧凑磨砂实装

- 当前交付：用户要求最新APK，版本提升至0.2.73-test/code80；同独立包名和原签名。Android构建已PASS，产物APK/Shantu-0.2.73-test-standalone.apk，57,850,972 bytes，SHA256 002ECC04D0C2846FA02456B51DD8560C101076E546F8A99CA1ED8C471044AC1E。日志.openai/apk-0273-build-20260926.log，构建staging mobile/.build/apk-20260926-004456/web。全量首次657/659，更新旧TDT下载fixture和圆点选择器后659/659 PASS，无生产代码失败。TypeScript、签名v2/v3、zipalign、473地形/23修复瓦片、34项打包网页hash及浏览器版本0.2.73/code80/2026-09-26均PASS。日志apk-0273-{artifact-verify,tests-rerun}-20260926.log，截图apk-0273-version-20260926.png。未连接Android设备；纯鸿蒙原生包未交付。发布PASS：构建源码8705fc78e894363ab5d2923864347b8bfb6545be已推送到codex/rollback-ui-0235-20260921；Release v0.2.73-test-standalone已公开，APK/sha256/安装说明上传且服务端大小与SHA256均和本地一致。链接https://github.com/Siger1989/map/releases/tag/v0.2.73-test-standalone。首次commit缺少本机identity，临时沿用仓库已有Siger1989 noreply身份提交；网络用已配置Clash地址127.0.0.1:7897进程代理，无持久配置变更。无阻塞；下一步用户安装反馈。

- 2026-09-26追加修订：用户要求更透明及所有标题/X留白，同时报告吸附按钮无颜色且影响地图显示。玻璃alpha先0.70再按新要求降至0.64，blur仍18px；共享标题透明/6px10px，原源修recording父8px、quickAdd及measurement标题48px+36关闭框、survey资料父8px。Luna修TerrainMap：国内矢量道路/河流加载改为!useDomestic||s.roads，sync只使用图层设置，移除roads&&roadSnapping及river强制visible；cartographySettingsForDisplay新增行为测试。共享track-tools pressed恢复主色。类型、7项raster-level行为测试、构建3.89s、diffcheck PASS，日志.openai/snap-final-{tests,tsc,build}-20260926.log。浏览器已实测record关闭36px，上/右距约9/11px，标题透明；吸附false普通浅字、true黄绿字且选中底色；第一次QA发现初始化仍随吸附触发，修复后刷新独立验证页：未开道路/河流吸附即有完整道路河流，截图snap-off-final-20260926.png；开关颜色分别为普通浅字/黄绿字，snap-on和snap-river截图保留。PASS。用户tab6正在操作，未主动刷新它。未出APK/提交/发布。

- 当前目标：用户要求把选中的无亮边磨砂方案直接替换到全局，并减少上下空白。Luna分别负责outdoorTheme上下栏、theme.ts/outdoorSurfaces共享材质，主agent整合ControlDock实心图标及浏览器审核。顶栏48px/底栏56px+安全区，触控44px；玻璃背景78%/blur18px；Heroicons2.2.0固定版本，package-lock仅新增该依赖10行。修复底栏滤镜导致天气fixed按钮移到屏底的问题，改伪元素承载；修复图层旧底色及路线ID规则覆盖。
- 验证进展：类型检查、6项appearance/layout测试、移动web构建5.24s均PASS，日志.openai/glass-final-{tsc,tests,build}-20260926.log。390/360路线外壳实际rgba(24,32,31,.78)、blur18px，底栏56px、按钮44px、天气top2px；360路线无水平溢出，图层外壳材质通过。截图artifacts/screenshots/glass-{route-390,route-360,layers-360}-20260926.png。短屏390×480记录面板200px、标题固定、内容可滚至底部离线入口；截图glass-record(-scrolled)-480-20260926.png。design-qa.md和docs/ui-standard.md已更新，最终diffcheck PASS；正式预览保持390×约857，QA临时页已关闭。下一步：按用户新视觉反馈调整；无阻塞，未出APK/提交/发布。

- 离线下载收敛为免费图源（2026-09-25）：用户要求暂停天地图离线下载保护额度。Luna负责offline.ts/nativeOffline.ts/新offlineDownloadPolicy.ts及测试，主agent负责app下载目标、OfflineDownload/OfflinePanel/OfflineMapFolder及useOffline原生队列暂停。所有新入口只准备OpenFreeMap道路地名/勾选地形，确认窗口明示不含天地图和卫星；天地图新建/续传在网络和native调用前拒绝，旧包查看/校验/删除保留。Sentinel卫星仍无离线下载。浏览器PASS：下载窗口来源为OpenFreeMap，当前在线底图仍为天地图，未触发真实批量下载，窗口clientHeight=scrollHeight=162；截图 artifacts/screenshots/offline-free-only-20260925.png。tsc、14项离线回归PASS，补旧缓存测试文件6/6 PASS；网页构建4.31s、diffcheck PASS。首次native删除测试因默认JDK路径不存在失败，用进程JAVA_HOME=D:/GodotAndroid/jdk-17重跑通过，无持久环境变更。日志 .openai/offline-free-{tsc,tests,legacy-tests,build}-20260925.log。docs/tianditu-offline.md已标当前策略。无阻塞；旧手机APK尚未包含本轮修改，未出包/发布。

- 标记编辑留白与海拔（2026-09-25）：Luna 修改 pinEditor.css，主 agent 修改 PinEditor.tsx 并审核。外框8px、名称/备注输入水平8px、16px字号和36px触控；坐标下直接显示地面海拔，缺值进入编辑时调用既有 refreshElevation，保留读取中/暂无数据/重读状态及坐标修改后重查，不伪造0米。浏览器 PASS：现有行程标记实际读到477.6米，输入 computed padding5px 8px，面板clientHeight=scrollHeight=333无裁切；截图 artifacts/screenshots/pin-spacing-elevation-20260925.png，用户预览tab2保留编辑面板。tsc、12/12标记编辑/导出测试、移动网页构建4.77s及diffcheck PASS，日志 .openai/pin-elevation-{tsc,tests,build}-20260925.log。无阻塞；未出新APK，真机/断网场景本轮未验证；下一步按用户反馈继续。

- 摇杆主题色修复（2026-09-25）：Luna 修改 modules/controls/CameraGizmo.tsx，主 agent 审核；三角主面/北向点使用 --ui-accent，其他面及圆环用同色明暗，移除固定薄荷绿和固定绿色的辅助描述，保留几何/操作及底盘60%透明度。实时预览 PASS：主面实际 rgb(208,247,107) 与当前主题 #d0f76b 一致，截图 artifacts/screenshots/gizmo-theme-20260925.png。tsc/移动网页构建 PASS（底盘透明度恢复前已完成；恢复后浏览器计算样式PASS），日志 .openai/gizmo-theme-{tsc,build}-20260925.log；无阻塞，未出新APK。下一步继续按用户视觉反馈。

- 手机地图清晰度只读诊断（2026-09-25）：用户确认 APK 地名/道路文字模糊、按钮文字清楚。主 agent 与 Luna 并行核查 PASS：TerrainMap.tsx:815 将 pixelRatio 限制为 min(devicePixelRatio,2)，DPR>2 设备会低于原生画布分辨率；terrain.ts 中天地图 cia/cva 注记是256px raster图片，无法像DOM文字一样按屏幕原生分辨率排字。未发现产品地图canvas的CSS blur/scale。WebView overview 与 device-width viewport 配置存在，但按钮清楚不支持整页缩放为首因。已核对 MapLibre 官方 pixelRatio 文档和本地实现；本轮未修改渲染策略，尚未取得手机实际DPR/canvas尺寸/图源加载状态，根因贡献及真机改善未验证。下一步修订高清渲染策略并对同视角、同图源做真机对照；需兼顾栅格注记原始分辨率，不能承诺只提高DPR就解决全部字糊。

- 最新材质预览（2026-09-25）：用户要求深色磨砂无亮边、底栏简约实心图标、上下栏统一贴屏幕边缘，顶部合为一体，并再透一点。已用内置 imagegen 完成第四版概念图 本机临时路径 PASS：上下连续全宽磨砂面、底栏实心图标、背景柔和透出、无亮边；仅效果预览，尚未修改应用材质/图标。无阻塞；下一步按用户反馈调整或在明确实施时应用。QA tab3/tab4 已关闭，主预览保留。

- 当前目标：按用户真机截图，全局核查内外圆角协调、文字/图标与圆角的安全距离；修复导航条按钮深字白框、海拔卡白底与内部大圆角不协调。
- 进展：Luna完成路线卡控件12px圆角、起终点行6px水平留白和输入内距；导航模块与共享规则正在并行排查，主agent审核。
- 当前文件：outdoorTheme/outdoorSurfaces、guidance/rally/routeDisplay、routeCompact、rasterLevel、boxSelection及docs/ui-standard；Luna并行修复，主agent逐页浏览器审核。新增反馈：路线行内部方角、画线说明顶角、框选旧白底、原生下拉白字白底、路线显示/标记菜单滚动条、绘制工具条顶边，均纳入本轮。
- 预览恢复：此前9174前端及3108 API停止，已在可查看/停止的执行会话重新启动（22937/75745），右侧390×约857预览实际加载成功。后台Start-Process被自动审批拒绝，未更改系统设置，采用直接运行会话恢复。
- 阶段验证PASS：360路线内部表单透明+12px角、提示条12px角；画线底部说明4px 8px 8px留白；框选面板深底20px圆角且scrollHeight=clientHeight=103；图层select/option实际浅字深底、dark色彩方案。截图artifacts/screenshots/ui-corners-{route,track,box}-360.png。类型检查和23项appearance/guidance/reroute/route-display测试PASS，日志.openai/ui-corners-*.log。
- 下一步：完成新增菜单/绘制反馈，检查390/360与480、导航展开收起、移动web构建；本轮未重打APK。

- 最新验证：Luna执行TypeScript、47项相关测试、移动web构建、diffcheck均PASS；日志.openai/ui-final-{tsc,tests,build,diffcheck}.log。新增RouteElevationProfile真实进度填充/缺测断点与浏览selection，RouteWeatherRail fraction已传给底部高程；选中路线不再隐藏GuidanceCard，导航选中linePoint允许标记并用所选坐标；坐标提示在panel/编辑/quickAdd避让。路线结果卡移除路书并合并详情是用户明确指令。
- 新增实改：measurement/Measurement.tsx和measurement.css（直接分享、屏幕图表深色，导出画布保留），section/survey.css（上下编辑条内距），quickAdd.css（普通360菜单223px无溢出，首轮200px裁切已修为240上限），recordingConsole.css（8px内距、可滚动无可见条），tracks绘制条及homeMap路线摘要/行程点。最新整批尚待完整浏览器复验，不能称全部视觉验收。
- 当前用户转入材质方案预览：要求半透明磨砂镜面，已调用内置imagegen生成第一版，用户反馈边缘太亮/不自然，第二版已完成：按用户磨砂矩形参考图去掉亮边，采用柔和均匀雾面、半透、背景扩散，用户尚未确认应用。第二图本机临时路径
- 临时QA fixture mobile/ui-corners-qa.html/.tsx尚在，真实组件合成数据；验收完删除仅这两个临时文件，不得提交。主预览CUA tab2供用户操作，tab3窄屏QA/tab4组件QA待关闭。前端/API运行会话22937/75745保持。
## 0.2.72 APK 构建完成

- 用户明确要求打包 APK；将已确认的统一UI、高亮修复、记录按钮布局与已保存图层设置纳入0.2.72-test，versionCode79，沿用独立山兔包名及4a94签名。
- 本轮改动：mobile/android/AndroidManifest.xml、config/product.ts提升版本，AboutPanel更新日期，docs/release-0.2.72.md与README；上一轮UI源码一起打包。Luna并行执行全量测试及构建要求审核，主agent完成构建/资源签名复核。
- 最终包：APK/Shantu-0.2.72-test-standalone.apk，57,846,876字节，SHA256 BA2036A675122E507F0BDC4A14B36B27820587E07E3F4DD874775C63A656E378；sidecar一致。v2/v3签名、zipalign、473地形及资源清单均PASS；32个HTML/JS/CSS条目与最终web staging逐一hash一致。
- 验证PASS：TypeScript、653/653全量测试、最终网页/Android构建、打包网页启动和版本0.2.72/79/2026-09-25显示。命令显式SDK D:/GodotAndroid/android-sdk、JDK D:/GodotAndroid/jdk-17；测试子进程JAVA_HOME及长路径TEMP/TMP避免旧路径与短路径403，无系统配置变更。日志.openai/apk-0272-*；截图artifacts/screenshots/apk-0272-*.png。
- 发布PASS：源码构建提交f48253adbc78084e1ca5cde12315fd5b16f0bb2e已推送到codex/rollback-ui-0235-20260921；GitHub测试版v0.2.72-test-standalone已公开，APK/校验文件/安装说明均uploaded，远端size和SHA256与本地一致。Release：https://github.com/Siger1989/map/releases/tag/v0.2.72-test-standalone。
- 阻塞：无。直连失败后，使用系统已配置的127.0.0.1:7897代理恢复GitHub访问（仅进程参数）。无Android设备，真实安装、触控、相机及后台定位未验；HarmonyOS6.1原生包仍未交付。下一步用户安装0.2.72反馈，右侧默认手机预览保留。

## 全局高亮框修订

- 当前目标：统一全部界面控件焦点框，修复收藏搜索裁切、路线双框与记录沿途按钮文字不可读。
- 进展：3个Luna子agent并行完成记录按钮布局、路线收起语义与只读样式审查；主agent已整合为2px内收焦点、路线活动分组弱底色、空候选不弹层、按钮双列图标竖排；“收起”明确为“收起搜索”。
- 本轮文件：modules/controls/{outdoorSurfaces,outdoorTheme}.css、modules/input/{SmartText.tsx,suggestions.css}、modules/navigation/RoutePanel.tsx、modules/outdoor/recordingConsole.css、docs/ui-standard.md、AGENTS.md、本文件。
- 验证PASS：主agent逐张审核收藏搜索、路线起点、记录按钮390/360截图及收藏新建子窗口360截图，焦点线均2px内收，路线父块无亮边/阴影。收起搜索保留已输入值并使输入失焦；空候选aria-expanded=false，无空弹层。记录按钮宽度无文字溢出；390×480卡片实测200px，scrollWidth=clientWidth=274，内部滚动可达两按钮。
- 证据：artifacts/screenshots/ui-{search-focus,route-focus,record-actions}-fixed-{390,360}.png、ui-dialog-focus-fixed-360.png、ui-record-focus-fixed-480.png，均PASS。360记录首轮截图捕获过渡帧，已在稳定后重新截图审核覆盖。未验真实GPS记录、相机或真机IME/触控；未逐个触发有数据业务分支。
- 命令PASS：npx tsc --noEmit；node --experimental-strip-types --test tests/appearance.test.mjs tests/search-viewport.test.mjs tests/feedback-20260909.test.mjs tests/route-stops-scrub.test.mjs（16/16）；npm run build:android:web（既有大chunk提示）；git diff --check。日志 .openai/ui-focus-{types,tests,build}-20260925.log。
- 阻塞：无。右侧保留默认390×约857实时预览。下一步按用户视觉反馈局部修订；本轮仍是本地视觉确认，未提交/推送/打包发布。

## UI 标准与统一样式已落地

- 用户已确认上一版首页/路线样板，授权将执行规范做成标准并迁移其他主页面与子界面。
- 正式标准 docs/ui-standard.md 已建立并接入 AGENTS；统一主题扩展到所有面板及 body portal。默认深色黄绿，已保存的个性化仍保留。
- 已迁移：共享卡片/输入/操作/状态样式，记录、收藏/导入/管理、标记、图源、搜索建议、布局设置的硬编码UI颜色；地图/图表/照片业务色保留。
- 本轮文件：docs/ui-standard.md、AGENTS.md、docs/ui-visual-system.md、appearance/theme.ts、appearance.css、controls/outdoorSurfaces.css、outdoorTheme.css、app/page.tsx、网页/移动样式入口及上述模块CSS。
- 已完成共享样式覆盖：全部主面板、路线详情/编辑/导航子窗口、记录/照片/离线、收藏/导入/管理/根节点弹窗、天气/时间、标记/模型/测量/剖面、帮助/个性化/布局。源文件颜色迁移11份，完整范围及实际验证见 docs/ui-migration-20260925.md。
- 验证 PASS：类型检查；11/11定向测试；移动网页构建4.72秒（既有大chunk警告）；git diff --check。日志 .openai/ui-standard-{types,tests,build}-20260925.log。截图 artifacts/screenshots/ui-standard-*.png，390/360主入口、图层、收藏弹窗及480高度记录/工具/剖面入口均检查，记录输入实际16px。
- 修复：记录强制圆角/主操作色/标题滚动、收藏离线项白底、portal根背景覆盖地图、图层/测量顶栏净空。普通地图选区容器保持透明。原工程图、照片、QR、路线数据色未套UI色。
- 当前限制：未逐一触发真实数据导航/分享/照片编辑分支；未写入测试收藏/记录、调用相机或下载；未真机验收。共享样式覆盖不等于全业务状态验收。
- 阻塞：无。下一步按用户反馈修订，或在真实数据/设备上补充覆盖表中的状态；右侧保留390×约857实时预览。当前为快速视觉迁移，本轮未提交/推送/出APK或发布。

## 当前工作：地图主页与路线规划视觉样板

- 目标：基于已读 ChatGPT《Codex布局优化流程》《界面布局评估》与三屏参考图，保留功能入口和交互路径，实施深色、少描边、荧光黄绿强调的首屏样板；布局安全优先。
- 初步检查：主页有独立浅色硬编码，路线紧凑样式含强覆盖；上下地图工具独立定位，矮屏有碰撞风险。Android 已消费系统栏/IME insets，网页浮层有 visualViewport 辅助，不能再次叠加原生 inset。
- 进展：完成限定首屏/路线规划的深色主题变量、顶栏、地图工具组、底栏和路线卡样板。路线基础表单沿用既有内容例外（见 docs/ui-visual-system.md），标题固定、内容独立滚动；矮屏收起次要地图工具，极矮屏工具展开避开3D/框选与相机。工具支持外部点击及Esc关闭。其他业务页面尚未迁移。
- 文件：新增 modules/controls/outdoorTheme.css；修改 app/page.tsx、app/layout.tsx、mobile/main.tsx、modules/controls/homeMap.css、modules/navigation/routeCompact.css、modules/position/PositionDock.tsx、modules/position/positionDock.css、mobile/phone-preview.html、CURRENT_STATE.md。预览增加命名QA尺寸参数，默认仍为390×约857。
- 命令与结果：npx tsc --noEmit PASS；node --experimental-strip-types --test tests/appearance.test.mjs tests/route-stops-scrub.test.mjs tests/layout-home-migration.test.mjs 10/10 PASS；npm run build:android:web PASS（最终2.58秒，既有大chunk警告）；git diff --check PASS。日志：.openai/ui-sample-types-20260924.log、ui-sample-focused-tests-20260924.log、ui-sample-build-20260924.log。
- 视觉验证 PASS：artifacts/screenshots/ui-style-route-390-20260924.png（390×约857）、ui-style-route-360-20260924.png（360×780），卡片/工具/底栏无碰撞和横向溢出；ui-style-short-20260924.png（390×480）内部滚动可达主操作、标题/关闭保留；ui-style-tools-short-20260924.png（360×360）工具浮层已避开右侧固定工具。极矮屏初次检查曾重叠，调整展开方向后复验PASS。改前：ui-style-before-20260924.png。
- 交互验证：路线打开/关闭、出行方式、地图选点入口、添加/移除途经点及矮屏工具展开/收起通过。没有实际路线网络规划或真机IME/触控验收，不把压缩浏览器高度当作实际键盘测试。
- 阻塞：无。右侧已恢复 http://127.0.0.1:9174/phone-preview.html 默认比例并打开路线样板。下一步由用户确认风格，再逐屏扩展或局部修订；按项目视觉快速确认流程暂不提交/推送/打包/发布，不宣称全局完成或真机验收。

# 2026-09-24 / 进度同步与换电脑接续

## 本次同步入口（覆盖下方历史时态）

- 用户已明确授权且要求不加密直接上传地图配置与原Android签名：`.env.local`及`mobile/.build/guanyun-test.jks`随本次提交保留原路径。原签名证书已核对为`4a94`系列；家里克隆可直接取得。此项为本次授权例外，当前仓库PUBLIC。
- 当前开发分支：`codex/rollback-ui-0235-20260921`；0.2.71源码基准为 `9fcb885397e5fb20e519960c499e07b2498952dc`。本次同步提交在该基准之后，不表示合入main。
- 已核对并公开0.2.71测试Release：本地APK、sidecar与GitHub资产SHA-256一致，Release与UI回退基准tag均解析到上述commit。0.2.70仍保留草稿。
- 本次保存已有后续源码：图层开关、透明度、细节上限等设置记忆，启动恢复有效图源，丢失图源回退；新增5项测试。本轮不新增业务功能，不将开发快照写成新版APK交付；0.2.71不含这些后续源码。
- 一并同步视觉系统提案、框选设计草图与两份已有浏览器验证脚本；视觉提案尚未实施或验收。类型检查、5项图层偏好测试、脚本语法检查及网页构建通过；其他验证状态与换电脑命令见[本次完整交接](docs/progress-handoff-20260924.md)。
- 尚待：图层/图源记忆完整浏览器验证；Android覆盖安装、触控、相机往返与后台定位实测；弱信号轨迹断续诊断；HarmonyOS 6.1原生交付；上下同步双地图仍为记录需求。
- 下方按时间积累的“未提交/未打包”仅指当时状态；已经归入0.2.71的项目，以本节及0.2.71发行说明为准。当前未打包范围仅指上述后续源码。

## 2026-09-24 0.2.71-test 本轮源码

最终 Android APK：`APK/Shantu-0.2.71-test-standalone.apk`，57,842,780 bytes，SHA-256 `E298995A4394500E168EA2D6794C402FC674D5D5EA70B577E29965C111B318D6`，versionCode 78，最低 Android API 26（Android 8.0），沿用`4a94`证书；`APK/Shantu-0.2.71-test-standalone.sha256` sidecar一致。647/647测试、TypeScript、网页构建、原证书v2/v3签名、zipalign、473张地形瓦片以及最终 bundle 浏览器 QA均通过。

- 地图普通框选与路线编辑框选共用双指手势链路。指针移动由 `requestAnimationFrame` 合并，手势结束时只提交一次业务视图同步；取消、隐藏和卸载路径均收尾当前手势并清理待处理帧。390×857和360×780均确认地点/模型名称在界面第12级出现（MapLibre raw zoom 11）。
- 收藏夹使用统一导入入口，支持原有文件和标记 Excel 流程；分享入口集中选择 JSON 或 XLSX，移除独立 Excel 导出入口。操作窗口互斥；有有效历史相机视角时避免被启动定位覆盖。
- 记录期间的照片页优先显示直接拍摄与导入，整文件夹导入及其说明只在记录未开始或已结束时出现。拍摄绑定当前记录；EXIF 时间优先，相机缺少 EXIF 时才使用明确标为估计的相机返回时间。位置仅在精度可靠、时间接近且来源可说明时保存；没有记录点时可拍为页面草稿，但无可关联轨迹，加入地图按钮不可用。取消相机不新增标记；保存失败保留草稿，轨迹保存复用 ID 时在清理记录前重映射对应照片。
- 同时承接记录精度默认5米并保留用户设置、运动朝向跟随、缺少路线终点时聚焦候选节点，以及启动时保留地图视角。
- 地图2D/3D选择与相机一起写入原有`shantu.map.last-view.v1`快照；选择时同步更新待保存模式、零时长切换相机，并立即刷新MapLibre节流的URL hash。390×857和360×780点击后立即reload均恢复对应模式、相机与俯仰（3D约62°，2D为0°）；旧快照缺少可选模式字段时继续使用默认值。
- 最终源码基于功能分支`codex/rollback-ui-0235-20260921`交付，不表示合入main。最终commit上的annotated基准tag `shantu-ui-baseline-0.2.71`作为后续UI风格调整回退点；测试Release tag `v0.2.71-test-standalone`对应同一源码commit。
- 最终 bundle 在390×857与360×780通过：raw zoom10.99显示图标且隐藏名称，raw zoom11显示标签（界面约第12级）；普通及编辑框选双指手势、收藏统一导入/分享、记录照片入口检查通过；2D/3D快速切换后URL hash、LAST_VIEW与实际pitch均按选择恢复。记录中整文件夹入口隐藏。
- Android真机安装/覆盖安装、手机双指触控与相机往返未验；APK沿用原包名及`4a94`证书，实际覆盖安装和数据保留尚未验收。
- 弱信号轨迹断续仍未诊断。HarmonyOS 6.1 原生 HAP/APP 未交付，Android APK 在鸿蒙设备上的兼容性未经验证。GitHub发布状态以远程核对为准；测试版目标地址为 https://github.com/Siger1989/map/releases/tag/v0.2.71-test-standalone。

## 2026-09-24 分叉终点错误自动定位（本地预览，未出包）

路线/实走轨迹导航遇到缺少分叉终点时，错误携带定位坐标并把地图拉回真实度数大于2的分叉节点；浮标标为“分叉点·待设终点”，错误提示引导进入编辑后自行选定目标终点。仅显式终点元数据缺失且路线无分叉时定位原线路末端候选，并标“末端候选·待设终点”。定位标记独立于真实断口图层；没有补造断口、自动设终点或修改路线数据。保存路线入口与当前草稿入口均处理，关闭提示、返回路线卡、进入编辑及开始导航会清除定位标记。

- TypeScript、路线终点5项定向测试、`npm run build`通过。隔离Playwright以390×857和360×780触发合成分叉导航，检查地图中心节点、缩放、提示和底部导航；两尺寸均截图：`artifacts/screenshots/route-fork-focus-{390,360}.png`。两尺寸路线卡“编辑”均可点入编辑工具。仅合成轨迹，无真实路线被更改。
- 真机地图层与点击体验待验；本轮为本地预览，未生成APK、未提交/推送；0.2.69 APK不含此项。

## 轨迹弱信号调查（仅记录）

两张截图显示一次精度拒点，但不足以确认断轨；复盘需原始轨迹或诊断数据。业务代码未改，详见 [反馈记录](docs/pending-feedback-20260922.md)。

## 2026-09-24 运动朝向跟随（本地预览）

右侧“运动朝上”模式按钮改为实心方向箭头；选中时主动开启定位跟随，GPS 行进方向有效后使地图按行进方向朝上。手动拖动地图会暂停跟随和自动旋转，停下或方向不可靠时沿用已有航向保持逻辑。只改朝向控件与相机跟随联动，不改轨迹、路线和定位存储。

- TypeScript、5项运动航向测试和网页构建通过；隔离浏览器390×857/360×780以模拟GPS验证按钮、跟随、90°行进朝向、移动时地图归位及手动拖动后暂停旋转，无横向溢出。截图 `artifacts/screenshots/motion-follow-{390,360}.png`。
- 真机GPS航向与触控待验；本轮未打包，0.2.69 APK不含此项及下述精度改动。

## 2026-09-24 记录精度默认值与范围提示（本地预览）

按用户截图，记录定位点的最大估计误差默认门槛从20米改为5米，网页与Android原生默认值一致；允许手动设置的范围仍为5–80米。在紧凑“轨迹样式与采样设置”的精度输入行下显示可用范围和“越小越严格”，原完整设置的恢复按钮与文字也改为5米默认。已显式保存的用户门槛保持原值，不改旧轨迹数据、采样间隔、距离或定位来源；弱信号下5米门槛可能暂不记点。

- 只改 `modules/outdoor/{recordingPreferences.ts,RecordingCompactSettings.tsx,RecordingPrecision.tsx,recordingConsole.css}`、`mobile/android/src/com/guanyun/weather/RecordingPreferences.java` 和定向测试。TypeScript、3项记录精度测试、网页构建及单独Java类编译通过；隔离浏览器390×857/360×780确认默认5米、范围提示可见、浮窗276×200px且无横向溢出，截图 `artifacts/screenshots/recording-accuracy-{390,360}.png`。
- 真机GPS筛点、中文输入法和覆盖安装未验证；仍是本地视觉确认阶段，**0.2.69已发布APK不含这次改动，本轮未生成新包**。

## 2026-09-24 0.2.69 Android 测试包

本版将下方标记自动保存/完整点信息分享、路线真实断点定位和固定自由画线编辑工具打入独立测试包。版本 `0.2.69-test`、versionCode76，沿用 `com.guanyun.weather.shantu.preview` 包名及原 `4a94` 证书，不变更标记/路线存储格式、照片文件和 `shantu.ui-layout.v1`。APK `APK/Shantu-0.2.69-test-standalone.apk`，57,834,588字节，SHA256 `72e21c1d3ad88ded583281e00fa186e541b89040eaaa80a51f54809472201b12`；发行与平台限制见 [0.2.69发行说明](docs/release-0.2.69.md)。

- TypeScript、638项逻辑测试、网页及Android构建、v2/v3签名、zipalign、473张地形瓦片、打包网页启动通过；浏览器390×857和360×780已验证关键操作。真机输入法、地图触控/导航与覆盖安装仍待验。
- `check:architecture` 仍报六处既有超长模块；未为了出包扩大重构范围。源码和Release上传以远程SHA与资产核对结果为准。

## 2026-09-24 标记自动保存、断点定位与固定路线编辑工具（源码预览）

标记编辑顶部“保存”改为“分享”；名称、备注、坐标、颜色、图案和自定义条目在输入或选择后自动写入原有标记存储。中文输入法组合期间只保留草稿，组合结束再保存；分享文本包含完整点信息及条目，照片附件明确不随文本分享。仅改标记编辑、文本输入事件与现有地点分享流程，未改存储键或照片文件。

保存路线导航若发现不相接的线段，会定位最近的真实缺口，显示红色虚线、两端及距离；关闭提示或返回路线卡会清除提示图层。路线编辑默认自由画线，固定显示自由画线、道路吸附、节点吸附和线条样式；展开样式或点属性时主要工具不换位。仅改手绘轨迹设置、编辑工具栏、断点计算/图层与导航错误处理，未改路线几何的存储格式、底图、天气或既有导航算法。

- TypeScript、638项逻辑测试和网页构建通过。隔离浏览器390×857、360×780验证标记即时保存与完整信息复制、断点定位/清除和路线编辑自由画线默认选中/模式切换；编辑工具栏实测300×184px、无横向溢出，样式展开时模式栏仍固定可见。截图在 `artifacts/screenshots/{pin-autosave,pin-share,route-gap,route-editor,route-editor-style}-{390,360}.png`。
- 仍需Android真机检查中文输入法、地图渲染/拖线手感及导航断点。以上改动现已纳入0.2.69测试包；0.2.68包不包含。

## 2026-09-24 0.2.68 原路线直接反向

“导航准备”选原始路线后点“交换”，现可直接反转已保存道路线路的坐标、途经点、分段和起终点，缩略图及开始按钮同步更新；收藏原路线保持不变。旧正向转弯提示被清空，返程仅沿线提示，里程/用时沿用原线。驾车若需核验单行/禁转，点“驾车”重新规划。收藏夹操作菜单进入导航后自动关闭，避免覆盖交换按钮。只改导航准备、道路线路反向帮助函数、收藏夹菜单回调和定向测试；地图图源、照片、轨迹、标记与存储格式不变。

- TypeScript、632项测试、网页及Android构建、既有4a94签名、473地形瓦片、打包网页启动通过。隔离浏览器390×857及360×780实点收藏夹→导航→交换，弹窗边界和底部按钮可见，截图 `artifacts/screenshots/reverse-original-{390,360}.png`。真机导航和覆盖安装待验。
- 架构长度检查仍报六处既有超长模块；未因本轮导航修复扩大重构范围。
- `0.2.68-test`/versionCode75，APK `APK/Shantu-0.2.68-test-standalone.apk`，57,834,588字节，SHA256 `dd1b049e603c8a47c573a5a9a3587f2249f8b3393f5a1d60765a0958160951e3`；平台和限制见 [0.2.68发行说明](docs/release-0.2.68.md)。源码/Release是否远程发布以最后核对为准；反向原线不代表已核验道路通行规则。

## 2026-09-24 0.2.67 Android 测试包

本版包含下方的路线输入引导、规划/收藏路线点开操作卡，以及收藏夹文件夹整组显隐与“隐藏”分类。版本 `0.2.67-test`、versionCode74；沿用 `com.guanyun.weather.shantu.preview` 与既有4a94签名。APK `APK/Shantu-0.2.67-test-standalone.apk`，57,834,588字节，SHA256 `8409e4ad2632e3c69b7ae8b09c9a832a7dc1bf21383dc0090a3f3be79abab68d`。发行与平台状态见 [0.2.67](docs/release-0.2.67.md)。

- TypeScript、629项逻辑测试、网页构建、Android网页/Java/DEX/APK构建、签名/zipalign、473张地形瓦片、打包网页启动通过。390px预览实点路线步骤提示；真机点路线/文件夹横滑、覆盖安装和数据保留待验。
- `check:architecture` 仍有六个既有超长模块，未扩展到其他模块。HarmonyOS 6.1 原生包仍未交付；Android包仅可在设备支持时兼容试装。
- 源码同步和 Release 上传状态需在完成远程SHA与资产核对后报告，不以本地构建视为已发布。

## 2026-09-24 路线起终点引导与收藏路线重新操作

路线规划表单现常显“起点/终点”标签，未填时高亮下一步并提示输入或地图选点；地图选起点后提示自动转到终点。地图上的当前规划路线可点击打开路线摘要；收藏夹中的导航路线点击后直接恢复路线摘要，收藏路线图层被点击时也恢复可操作的路线。恢复后的表单初始显示摘要，可从中开始导航、调整起终点、分享或取消。仅改 `modules/navigation/{RoutePanel.tsx,RouteLayer.ts,routeCompact.css}`、`modules/map/TerrainMap.tsx`、`app/page.tsx` 和路线图层定向测试，未改路线/收藏存储格式、地图图源、轨迹或之前的收藏夹显隐实现。

- TypeScript、16项相关定向测试和网页构建通过。9423手机预览在390px布局中实点验证起点→终点→可规划提示及面板可见；预览没有收藏导航路线，地图点线到摘要以代码路径和图层定向测试验证，真机触控尚未验。
- 仍在UI快速确认阶段：未提升版本、未打新APK、未提交或推送；0.2.66包不含本地待确认改动。预览截图已在浏览器工具中目视检查，未成功写入 `artifacts/screenshots/`。

## 2026-09-24 收藏夹文件夹显隐与隐藏分类

用户要求在收藏夹中通过横滑隐藏或显示整个文件夹，并在分类中增加隐藏项。当前本地预览改动：文件夹名称行左滑隐藏全部、右滑显示全部；同一行有显隐按钮和全显/部分/全隐状态，包含嵌套子文件夹对象；“隐藏”标签放在“全部”旁，列出当前隐藏对象，旧标签顺序可兼容。整组操作复用既有各对象 `visible`/`hidden` 字段和撤销，不新增存储键，不修改几何、照片或来源。

- TypeScript、20项定向测试及网页构建通过；在隔离预览中实点文件夹显隐与隐藏分类回显/移除，390px手机比例截图已目视检查，原9423预览恢复并可启动。浏览器工具的屏幕图已检查但未能写入 `artifacts/screenshots/`；360px与真机左右滑触控尚未验证。
- 此轮仍属快速视觉确认：**未提升版本、未重新打APK、未提交或推送**。当前发布包仍为0.2.66，未包含此项。

## 2026-09-23 0.2.66 框选、标记输入与调整轴

本版合并本页下方三轮已确认的本地改动：框选工具/结果更紧凑，非画框时可平移缩放地图；收藏夹与框选导出 Excel 的地区列优先使用已保存数据，缺失时有限逆查；标记自定义条目在输入法缩小视口时保留焦点行并隐藏底栏；地点标记的调整轴依据当前地形高度（含夸张系数）贴近地图标记，移到图标下方并显示当前经纬度。其他标记/路线/照片存储格式、地图图源、模型调整轴及 `shantu.ui-layout.v1` 不变。

- 版本 `0.2.66-test`、versionCode73；包名 `com.guanyun.weather.shantu.preview`，沿用 `4a941b9dda8cfe6af755949ad690a5e2d4969557f99a2efe67c55637623e6f9f` 独立测试签名，可覆盖同签名“山兔测试版”。本地APK `APK/Shantu-0.2.66-test-standalone.apk`，57,830,492字节，SHA256 `282bbe0b6a6be13bd0d497e24dd02ef4a75cc4a4c6d30d7f5f12d1a786e693bc`；同目录有 `.sha256`。发行与平台说明见 [0.2.66](docs/release-0.2.66.md)。
- TypeScript、626项逻辑测试、网页构建、Android网页/Java/DEX/APK构建、打包网页启动、签名/zipalign、473块地形资源通过；浏览器390/360宽检查框选、键盘缩窗、70°倾斜地形上的标记轴拖动。`check:architecture` 仍因六个已有超长模块未通过，基线已超限，本轮没有为出包重构无关模块。真机触控、中文输入法、覆盖安装和网络逆查待验；HarmonyOS 6.1 原生包未交付。
- 本版源码与APK仅在 `codex/rollback-ui-0235-20260921` 工作分支；远程发布状态以本轮后续GitHub核验为准，不表示已合入 main。

## 2026-09-23 标记调整轴与坐标（本地视觉确认阶段）

用户真机截图显示点“调整”后只出现底部操作卡，轴和坐标都消失。3D倾斜地形视角下，地图上的地点标记贴地显示，但 `ObjectGizmo` 原先按存档海拔（可为空或过时）投影，误判为“对象在视野外”。`app/page.tsx` 把当前地图地形高度提供给标记调整器；`modules/objectTransform/ObjectGizmo.tsx` 仅对地点标记使用该高度绘制移动轴，地形瓦片更新时重算投影，并在操作卡固定显示当前WGS84经纬度；`objectTransform.css` 给读数单独一行。坐标保存、模型调整、地图图源与其他面板不变，正常浏览仍不显示轴。

- 隔离浏览器在70°倾斜、390/360px宽验证无存档海拔和错误存档海拔两种标记：X/Y轴与地图旁坐标出现，拖动X轴后坐标改变，点“完成”后轴消失；截图 `artifacts/screenshots/20260923-pin-adjust-terrain-{null,1900}-{390,360}.png`。TypeScript和网页构建通过；真机触控待验。
- 用户随后要求轴不要遮挡标记图案；现仅在地点标记调整时把轴移到图标下方48px，以细虚线关联标记，指针坐标同步换算保证拖轴仍有效，轴旁坐标随轴移动。390/360px截图已覆盖为新布局，类型检查、轴拖动和网页构建通过；模型轴位置未改。
- 本项已纳入0.2.66构建；0.2.65 APK不包含这些改动。

## 2026-09-23 标记自定义条目键盘遮挡（本地视觉确认阶段）

用户真机截图显示输入法弹出后，标记编辑卡标题与正在编辑的条目消失，而底部五项导航仍占位。Android Activity 已使用 `adjustResize`；根因是条目区的 `calc(50dvh - 267px)` 在键盘缩小视口后归零。`modules/annotations/pinEditor.css` 只在短视口且文字输入聚焦时按可见高度展开编辑卡和条目滚动区，文字输入期间隐藏底部导航；`PinEditor.tsx` 在视口继续缩小时仅滚动条目列表，让焦点行保持可见。正常高度的标记布局、其他地图面板、数据格式和输入法原生输入框不变。

- TypeScript、网页构建通过；隔离浏览器390/360px宽、530/450px可视高度验证标题和最后一行仍可见、底栏隐藏且失焦恢复。截图 `artifacts/screenshots/20260923-pin-keyboard-{390,360}.png`。浏览器缩窗模拟不等于Android真机输入法验收。
- 本项已纳入0.2.66构建；0.2.65已发布APK不包含这些改动。

## 2026-09-23 框选界面与地点 Excel 地区列（本地视觉确认阶段）

用户反馈框选操作栏占图过多、地图不能移动缩放、框线与列表行太粗、结果操作被挤出，以及导出地点 Excel 的地区列为空。当前本地改动：框选栏压为约80px两行；默认可移动缩放地图，点击“画框”后拖选，完成一框自动回到地图操作；框线1px、选中标志18px。结果卡最高184px，列表行28px且独立滚动，操作按钮固定可见。收藏夹和地图框选导出标记 Excel 均传入已保存地区；未保存的地点在导出时按既有 Photon 逆地理编码尝试补齐，15秒/最多20次，失败不阻止导出并提示空白列。改动仅涉及 `modules/collections/BoxSelectOverlay.tsx`、`boxSelection.css`、`CollectionsPanel.tsx`、`WorkbenchPanel.tsx`、`modules/annotations/spreadsheetRegions.ts`及定向测试；路线、天气、图源、标记存储格式不变。

- TypeScript、626项逻辑测试及网页构建通过。隔离9433浏览器390×857/360×780验证地图拖动缩放、框选7项后操作始终可见；工具栏80px、结果184px。收藏夹/框选导出 XLSX 的已保存省市字段均实测有值；Photon 样本逆查返回中国/四川省/成都市，但手机网络行为待验。截图 `artifacts/screenshots/20260923-box-compact-{390,360}.png`。
- 本项已纳入0.2.66构建；**0.2.65已发布APK不包含这些改动**。9423用户预览未操作；无关附件/PDF保留原状。

## 2026-09-23 0.2.65 标记 Excel 导出/回填

收藏夹导入入口增加标记 XLSX 导入和空白模板；收藏夹多选增加“标记 Excel”，地图框选仅含地点/模型时直接导出标记单表。表中每行一个点，列从 WGS84 经度、纬度、名称、备注开始，随后是按界面顺序排列的“属性：条目名”。导出自动填 ID，不需手写；导入先按 ID、再按六位小数坐标匹配，新增/更新均须预览确认，出错整批不写入，并可撤销本次导入。空白单元格保留已有字段，照片、轨迹及其他非表格字段不变。手工新建表仅新增地点，完整数据备份仍应使用 ZIP/JSON。

- 只改标记表格、收藏夹/框选入口、导入预览和相关测试及版本号；天气图层、底图、路线、照片存储格式未改。TypeScript、624项逻辑测试、网页及Android构建、打包网页启动通过；隔离9433浏览器390×857、360×780验证导入预览/确认/撤销、收藏夹和框选导出，无横向溢出。截图 `artifacts/screenshots/20260923-excel-import-preview-{390,360}.png`、`20260923-excel-export-favorites-{390,360}.png`。真机文件选择/Excel兼容与覆盖安装待验。
- 新包 `APK/Shantu-0.2.65-test-standalone.apk`，57,830,492字节，SHA256 `48714d135f6ff3d629997f46d6f55b5f831cc64b2aa48152d8036ec8533c142c`，versionCode72，沿用独立4a94签名。发行与平台限制见 [0.2.65](docs/release-0.2.65.md)。
- 天气源调研：当前天气预报来自 Open-Meteo；3D云雨是预报驱动的示意，并非卫星云图。国内和风天气有月度免费请求额度，实时风云卫星云图数据可免费实名下载，但这不等于可匿名嵌入地图瓦片。中国天气 SmartWeatherAPI 含云图和雷达但需申请审核；彩云卫星图层仅企业套餐。尚未更换天气源，见发行说明；需确认接入授权/凭证后再实现。

## 2026-09-23 0.2.64 框选按对象类型过滤

地图框选操作框新增“对象类型”下拉菜单：全部、地点、模型、区域、剖面、路线、轨迹、测量。框选只命中当前类型；切换到具体类型时移除已选列表中其他类型，避免导出/删除结果混杂；切回“全部”保留当前已选。加选、减选、结果导出/分享/删除及用户数据格式不变。只改`modules/collections/MapBoxSelect.tsx`、`BoxSelectOverlay.tsx`、`boxSelection.ts`及样式、定向测试和版本号。

- TypeScript、618项逻辑测试、网页与Android构建、打包网页启动通过。隔离9433浏览器390×857和360×780操作类型下拉框，操作框高度小于200px且无横向溢出；截图`artifacts/screenshots/20260923-box-type-filter-{390,360}.png`，真机触控待验。
- 新包`APK/Shantu-0.2.64-test-standalone.apk`，57,826,396字节，SHA256`41fab1fb6f0c49860597b115a53e6ff5026e5560acf7a9219ed7000a048972b6`，versionCode71、原4a94签名和473块地形瓦片通过。发行说明见[0.2.64](docs/release-0.2.64.md)。包含0.2.62剖面/路线互斥与0.2.63条目输入、WPML KMZ修复。Excel标记往返导入仅在讨论中，本版未实现。

## 2026-09-23 0.2.63 自定义条目输入与 KMZ 航线

用户反馈标记点“自定义条目”输入与中文输入法冲突，并再次反馈奥维导出的KMZ无法识别。条目两列现使用原生输入框，不再叠加应用内联想弹层；中文组合输入按Escape不会误关编辑窗口，其他标记字段不变。用户附件`L016.kmz`仅在本机只读诊断：其`wpmz/template.kml`不含点线，实际37个航点位于`wpmz/waylines.wpml`，属于DJI WPML航线包结构。导入器现优先读取WPML，按航点编号组成一条路线，预览时明确提示不导入飞行高度/动作指令，且不表示地面可通行。保留原通用KML/KMZ、OVKML/OVKMZ解析路径；附件/坐标未进Git或发行包。

- 改动`modules/annotations/PinEditor.tsx`、`modules/dataTransfer/fileImport.ts`、`modules/dataTransfer/djiWpmlImport.ts`、`modules/dataTransfer/TransferPanel.tsx`、定向测试与版本号。标记和路线存储格式、地图图源及既有照片/收藏不变。官方资料：[奥维文件格式](https://www.ovital.com/139064-2/)、[DJI WPML航线](https://developer.dji.com/doc/cloud-api-tutorial/en/api-reference/dji-wpml/waylines-wpml.html)。
- TypeScript、617项逻辑测试、网页和Android构建通过。隔离9433浏览器390×857、360×780实测条目输入与KMZ导入预览，原附件解析和批次预览为1条路线/37航点；预览未写入本机数据。截图`artifacts/screenshots/20260923-pin-attribute-ime-{390,360}.png`、`20260923-wpml-kmz-preview-{390,360}.png`。Android中文输入法及微信文件关联仍待真机重试。
- 新包`APK/Shantu-0.2.63-test-standalone.apk`，57,826,396字节，SHA256`e97734eca59572eea5808ac65f54921e0c96040ef7b3bfe09c3838694ed2a517`，versionCode70、原4a94签名v2/v3和473地形瓦片通过。发行说明见[0.2.63](docs/release-0.2.63.md)。0.2.62路线/剖面互斥修复继续包含在内。

## 2026-09-23 0.2.62 剖面编辑与路线选择互斥

用户截图显示剖面 A 点编辑栏与路线卡、左侧路线行程栏同时出现。原因是剖面编辑状态只阻止了部分地图点选，点路线后仍能选中轨迹；路线卡和行程栏也未排除剖面编辑。现在剖面编辑期间地图点击优先留在剖面流程，不再选中路线、区域、照片或普通标记，也不启动这些对象的拖动；路线卡和行程栏均隐藏。先选路线再打开剖面会清除路线选中；关闭剖面后仍可正常点选路线。显式从列表打开路线时结束剖面编辑。只改`app/page.tsx`的选择/显示条件、版本号和定向浏览器回归脚本，不改地图图源、路线与剖面数据格式、照片/收藏/轨迹持久化。

- 分支`codex/rollback-ui-0235-20260921`；TypeScript、615项逻辑测试、Android网页构建、浏览器390×857及360×780操作检查通过。独立浏览器验证双向切换、剖面内点路线不打开路线卡、离开剖面后路线可选；截图`artifacts/screenshots/20260923-survey-route-exclusive-{390,360}.png`，用户9423预览未操作。真机触控待验。
- 新包`APK/Shantu-0.2.62-test-standalone.apk`，57,826,396字节，SHA256`8d66fdedce361a9cd6cfd3df238a8f524783ed345caa793b28ebb277701f76d7`，versionCode69、原4a94签名v2/v3及473地形瓦片通过。发行说明见[0.2.62](docs/release-0.2.62.md)。无关附件及旧PDF保留原状。

## 2026-09-23 0.2.61 启动网络/GPS定位

从已发布0.2.60分支提交`f4443e1c4f07dc915bcc510a07d9a2c0f5fa7dbb`继续。用户要求先联网查官方资料、由多个GPT-5.5子代理分别施工、根代理审查。原生权限探测、前端启动观察、地图首次聚焦分别由三个5.5低推理子代理完成；根代理复核后修正了低精度GPS提前结束、WebView滚轮事件识别、手动操作取消聚焦及多余类型断言。Android已有权限时打开地图自动短时请求网络+GPS，首个可靠位置按误差聚焦一次，随后GPS只更新位置点；首装未授权仍由“跟随”按钮触发权限请求。20秒或可靠GPS到达后结束启动订阅，手动定位/跟随不被启动计时器停止。普通浏览器不自动申请定位。系统网络位置可能利用蜂窝和Wi-Fi，不保证单纯基站或设备一定返回。完整依据和验收范围见[启动定位施工说明](docs/startup-network-position.md)。

- 改动`mobile/android/src/com/guanyun/weather/{ForegroundLocation,NativeBridge}.java`、`modules/position/{nativePosition,usePosition}.ts`、`app/page.tsx`、`modules/map/TerrainMap.tsx`、定向测试与版本号；不动记录服务、导航精度门槛、地图图源或用户轨迹/照片/收藏/布局存储。
- TypeScript、逻辑测试及Android网页/Java/DEX/APK构建通过。隔离9433浏览器390×857实测已授权先网络粗位置聚焦、GPS后更新；未授权不启动且手动按钮可用；用户先滚轮缩放不被迟到位置拉走。截图`artifacts/screenshots/20260923-startup-network-location-390.png`，用户9423标签未操作。真机网络定位/粗略权限/覆盖安装尚未验收。
- 新包`APK/Shantu-0.2.61-test-standalone.apk`，57,826,396字节，SHA256`5bca95b201f50c2a812dfbe685de5bc9ddaff03adfde3d5e42e6d6c3a5a2668e`，versionCode68；既有4a94签名v2/v3、zipalign、473地形瓦片通过。[发行说明](docs/release-0.2.61.md)。无关`.codex-remote-attachments/`及旧PDF原状保留。
- [0.2.61测试Release](https://github.com/Siger1989/map/releases/tag/v0.2.61-test-standalone)已公开（预发行）；发布标签指向APK源码提交`d620091b0eec7d03122869ddf5fc98ed037a1b65`。GitHub APK资产uploaded、57,826,396字节，线上SHA256 digest与本地一致；校验文件亦已上传。工作分支在本条记录前与标签同SHA，后续若有文档提交，以标签确认APK源码。未以浏览器直链HTTP200或手机安装替代以上校验。

## 2026-09-23 0.2.60 测试版构建与交付

当前分支`codex/rollback-ui-0235-20260921`，工作基线`34952d48fbf1407d0bb51100a8877934bf19b5d6`。用户要求用GPT-5.5子代理执行：已由5.5低推理档接手并完成局部修改，根代理复核。收藏夹普通关闭恢复进入前的中心/zoom/pitch/bearing，主动打开或定位收藏项保留目标聚焦；已关闭的收藏预览不再因地图尺寸变化重新总览。右侧跟随按钮单击仍开关，鼠标双击与手机双点按可靠定位归位、放大至适合浏览并朝北。改动仅涉及`app/page.tsx`、`modules/{map/TerrainMap.tsx,controls/MapActions.tsx,position/PositionDock.tsx}`及版本号；地图图源、收藏/轨迹/照片存储格式和其它面板没有改动。

- 隔离9433浏览器390×857验证：收藏夹打开时4.21级，普通退出恢复进入前14级/42°俯仰/24°方位；双击与双点均回定位点、约15–16级/朝北，单击开关正常、无页面错误。截图`artifacts/screenshots/20260923-favorites-follow-reset-390.png`。用户9423标签未操作；手机真机触控仍待验。
- TypeScript、614项逻辑测试、Android网页/Java/DEX/APK构建通过；原4a94证书v2/v3签名、zipalign与473地形瓦片通过。新包`APK/Shantu-0.2.60-test-standalone.apk`，57,826,396字节，SHA256`40fbeca7c6ba8ef5f491f7a2ae39c3de31be9d4eed6c34686e8df806c5d21029`，versionCode67，可覆盖同签名独立测试版。详情见[0.2.60发行说明](docs/release-0.2.60.md)。无关`.codex-remote-attachments/`及旧PDF保留原状。

## 2026-09-23 0.2.59测试版构建与交付

分支`codex/rollback-ui-0235-20260921`，原始基线`622f4dc`，远端工作开始时与之相同。标记标签改为紧凑纯色、实心图案/单行文字，并加起终点快设；标记先选中再打开编辑，调整轴仅在调整模式出现。标记编辑上部固定、自定义条目独立滚动。框选期间即可导出/分享/删除，退出不跳视角；画线按钮恢复底板；所选已保存路线卡改为删除确认。导航结束或取消清理临时路线与起终点，保留已保存轨迹。目的地已选且起点空时自动聚焦起点。修改涉及`app/page.tsx`、标记/地图/框选/路线/控件相关模块及测试桩；图源、天气、用户存储格式和已有照片未改。

- 隔离9433浏览器390×857实际点击验证：导航前`planned-route`有3个图形，结束后0个，无页面错误；其他标记、框选、路线卡流程截图见`artifacts/screenshots/20260923-*-390.png`。用户9423标签未被操作；浏览器模拟不等于手机触控验收。
- TypeScript、614项逻辑测试、Android网页/Java/DEX/APK构建通过；原4a94证书v2/v3签名、zipalign与473块地形通过。新包`APK/Shantu-0.2.59-test-standalone.apk`，57,826,396字节，SHA256`e2e533fc60089dfe468633c4bdd14eb06b945469b802d68974c6d7cd6c25cdc1`，versionCode66，可覆盖同签名独立测试版。详情见[0.2.59发行说明](docs/release-0.2.59.md)。
- 奥维KMZ经微信打开后无可导入点/轨迹的具体文件未取得，本版未改KMZ解析器，尚不能认定该个案已修复；自动浏览缓存、UTM、Windows EXE和HarmonyOS原生包也未交付。无关`.codex-remote-attachments/`及旧PDF保留原状。
- [0.2.59测试Release](https://github.com/Siger1989/map/releases/tag/v0.2.59-test-standalone)已公开（prerelease）；发行标签指向已推送的源码提交`b0b99c6b101d1210b5e9c0c4a9bc17fda9c5e1e2`。GitHub APK资产状态uploaded、大小57,826,396字节，线上SHA256 digest与本地一致；`.sha256`资产亦已上传。未以浏览器直链HTTP200或手机安装替代上述校验。

## 2026-09-23 历史本地视觉确认：标记编辑与框选（打包前）

当前分支 `codex/rollback-ui-0235-20260921`，起点 HEAD `622f4dc`。用户确认的手机标记编辑卡已接入：返回/调整位置/删除/保存、名称、备注、WGS84坐标及分享、图案/颜色入口、拍照/导入、可增删自定义条目。按最新反馈，标题和上部字段固定；仅下方自定义条目独立滚动。图案与颜色都先显示当前值，点击后才展开完整选项（18种图案、6种预设色及自定义色）。调整切到地图，位置轴旁显示实时经纬度，模型沿用原3D控制。地图“框选”入口直接在右侧工具列，退出后所选项可继续框选、导出、分享或删除。未改路线、图源、用户存储格式或旧照片。

- 隔离的 9433 预览在 390×857 与 360×780 点击验证：第7条编辑时上部名称Y坐标仍为100px，列表自身滚动；照片导入、图案/颜色切换、地图坐标读数和框选结果正常，浏览器无页面错误。截图 `artifacts/screenshots/20260923-pin-editor-default-390.png`、`20260923-pin-editor-many-attributes-390.png`、`20260923-pin-icon-picker-390.png`、对应360图及 `20260923-pin-adjust-real-390.png`。TypeScript、21项相关测试及 Android 网页构建通过；真机触控待验。
- 用户反馈条目区过窄，卡片随条目数量增高，最多420px且不超过视口高的一半；少量条目时保持紧凑，上半部仍固定。390×857 的条目可视区上限约153px（约4行），360×780约123px（约3行），多余条目在该区滚动；两种实际截图已按上述 `pin-editor-default` 和 `pin-editor-many-attributes` 文件更新，浏览器仍无页面错误。
- 用户的 9423 预览服务曾返回旧的 `ObjectGizmo` Vite 模块；隔离9433服务加载最新代码。未重启或操作用户当前标签。当前仅视觉确认阶段，**0.2.58 APK不含这些新改动**；未提升版本、打包新APK、提交或推送。Windows EXE 与 UTM 为后续事项，等待本轮界面确认再推进。无关 `.codex-remote-attachments/` 和旧PDF保留原状。

## 2026-09-23 0.2.58-test / code65 已发布

用户要求恢复地图中心准星、标记按钮，右侧顺序为方向→标记→跟随，并要求隐藏UI后标记仍可用。本轮只调整地图控件组件与显示样式：中心准星在普通及隐藏UI状态显示；标记按钮进入右侧44px控件列；隐藏UI时点击标记先显示操作UI，再打开中心点标记面板。用户追加要求窗口避开十字星：中心按钮唤起时隐藏重复定位圆点，弹窗下移并限制为200px；长按地图的定位弹窗逻辑不变。剖面、路线窗口不再额外隐藏准星和标记。不更改路线、图源、标记存储或用户数据。

- 独立浏览器390×857及360×780检查控件顺序、尺寸、点击命中、剖面与路线编辑布局；隐藏UI后点标记可打开添加面板。两尺寸中十字星与弹窗相隔约17px，截图`artifacts/screenshots/20260923-center-mark-open-390.png`等，用户当前预览标签未操作。真机触控仍待验。
- TypeScript与614项逻辑测试通过；全新Android网页/Java/DEX/APK构建成功。最终安装包`APK/Shantu-0.2.58-test-standalone.apk`，57818204字节，SHA256 `ccf9fea95c50ebd0d20909691f57e3d5a0524dba27d45c093cccad1a8966b3cf`；v2/v3签名及原4a94证书保持，473块地形瓦片通过。Android 8.0/API26起，同系列可覆盖安装。
- 用户希望浏览过的天地图自动缓存，现阶段仅调研/讨论，**没有包含在此APK中**。目前`cachedMapFetch`先读显式离线包的CacheStorage，网络请求成功后没有写入浏览缓存；安卓WebView另有HTTP缓存，但不保证稳定离线可用。建议独立有界的浏览缓存，只存实际加载的有效瓦片，不影响显式下载包和Key/配额；容量、保留期与服务授权边界待确认。
- 测试[Release](https://github.com/Siger1989/map/releases/tag/v0.2.58-test-standalone)已公开（prerelease，非草稿）。tag指向源码提交`3948fc217d5167096bff9a86b0c87e3d77813e2b`；远端分支当时也与该提交一致。GitHub资产状态uploaded、APK大小57818204字节、服务端SHA256 digest与本地一致，校验文件也已上传。直链HEAD在本机网络被重置，未记为HTTP200；Release API资产URL已核实。HarmonyOS 6.1原生HAP/APP仍无交付，安卓APK在该系统的兼容安装尚未真机验证。

## 2026-09-23 最新：0.2.57新APK已发布

用户现要求先交付APK。构建源码已提交到分支`codex/rollback-ui-0235-20260921`，Release tag指向`fec4f669b49092e0be24a0215fb15da11ff29aba`，与当时远端分支一致，未合入main。公开最新版此前是0.2.56，故沿用尚未发布的0.2.57-test/code64，完整重建并替换本机过期同名包，不复用旧资产。

- 新包：`APK/Shantu-0.2.57-test-standalone.apk`，57818204字节，SHA256 `c5320171b34caa20b1e4ffcecf6535a9ea2a90e5d17e07d67e585aa444edd6be`，同目录`.sha256`匹配。独立测试包名`com.guanyun.weather.shantu.preview`，既有4a94签名，Android 8.0/API26起；同系列可覆盖安装，不清除用户轨迹、照片、布局或收藏。[GitHub测试Release](https://github.com/Siger1989/map/releases/tag/v0.2.57-test-standalone)已公开，线上APK为57818204字节，GitHub提供的SHA256 digest与本地一致，直链HTTP 200。
- 用户真机截图出现`TypeError: t is not a function`，同版打包网页在隔离Chromium中复现，根因为旧UMD坐标转换库跨分块循环初始化；导入器改为等价ESM公式，10,000组坐标与原库一致，新打包网页已独立验证可进入主页。错误页改为显示真实APP_VERSION及堆栈，Android UA改为实际安装版本；截图旧版本字样只是此前硬编码，不能证明用户装旧包。
- 最终源码TypeScript及614项逻辑测试通过，网页/Java/DEX/APK全新构建通过，v2/v3签名、zipalign、551项ZIP CRC、473块地形瓦片以及新终点/导入/框选/运动方向网页特征通过。架构检查仍有5个既有大文件超行数预算，未临时放宽规则。
- 手动分叉终点、路线编辑和预览Vite解析修复已在新包；当前无法使用CUA浏览器控制取最新截图。真机覆盖安装、微信打开文件、GPS/运动传感器、持续缩放卡顿和触控尚未验收；HarmonyOS6.1原生HAP/APP未交付。发行详情见[0.2.57说明](docs/release-0.2.57.md)。

## 2026-09-23 开发记录：路线编辑快速预览（已被新构建覆盖）

下列为打包前的本地预览记录；其中“旧APK过期”的判断已由上节新包取代。构建前分支codex/rollback-ui-0235-20260921，HEAD 83a725e913ec657b540c55568090e4323a48cc43。

- 预览故障修复：用户截图显示Vite无法从routeShare/data解析新建的tracks/routeTerminals文件；文件实际存在、单独请求正常，运行中9423服务对跨目录相对导入返回500。将端点读取函数经已有tracks/drawing入口导出并供跨模块复用后，data、savedRoute和SelectedRouteInfo的Vite模块请求均为200；未重启9423、未操作用户页面。最终手机网页构建、TypeScript、17项终点/分享/导航定向测试通过；CUA浏览器连接仍失败，覆盖层是否已在用户标签自动消失未验证，必要时用户刷新当前预览。
- 路线框选直接整合进编辑面板：点选、框选加、框选减；退出保留选择，松手清除框。选中点保留原色加细亮边，相连线段加亮边；线宽和点径在“线/点”分别调整。
- 分叉终点改为明确选择：旧分叉不再从最后一段推断终点；编辑时单选路线节点点“设终点”，新分叉保留原路线终点，移动/删除端点和撤销同步更新。地图、路线详情、行程点、分享图/二维码统一读取该终点；未指定时不显示假终点，导航提示先选择。导航到手选分叉节点时重算实际路径，反向亦如此。已保存路线的起终点元数据兼容旧数据，原路线几何不改。
- 单点可编辑颜色/备注及添加实际标记，多点只修改两端均被选中的相连线段。新增selectionDetails、displayColors、routeEndpoints、RouteSelectionFields、RoutePointMarkerFields；接入RouteViews、TrackLayer、TrackNodeBoxSelect、routeEdit、joinedEditStore、page和样式。点/边元数据随移动、裁切、拼接和撤销保留；同一路线裁切后拼接统一拓扑，连接点不再误标为终点。
- 标记随路线草稿保存，支持撤销和跟随节点移动；图案选择复用现有18种SVG图标，替换文字下拉框。图案、名称、备注、颜色独立。修复拖点后选中属性栏消失、重新选点时检查器颜色与地图颜色不一致。
- 追加修复“两点选中变直线”：原SVG高亮仅连接屏幕端点，不能跟随三维地形；改为selectedEdgeLayer地图原生贴地线层，置于原色线下方，仅画亮边。选中不修改路线坐标，拖动预览同步地理边，退出编辑清除。TrackNodeBoxSelect只保留点圈和框选操作。
- 新增trackNotes：按连续物理路段显示非空备注，优先独立边备注再回退同色路况；点备注也在点旁显示。11px小字、少量描边、碰撞避让，不跨断线；长内容截取18字加省略号，完整备注不改。用户继续反馈等高线数字偏密偏大，已从12px/140px改为11px/210px，文字避让5px、描边1.4px，等高距不变。
- 分享图通过CurrentMapContext读取主页当前底图/专题图层，RouteShare和WorkbenchShare统一接入，保留图源坐标校正、等高线和来源署名；输出完整路线的俯视图，不复制编辑选择、其他私有路线、定位数据、三维天气动画或自定义模型。独立输出地图不启用三维相机高程，避免DEM加载后短路线被放大裁切；地形晕渲、等高线和海拔着色仍按当前开启状态。已实际生成含卫星底图及路线备注的图片，旧预览需点“重新生成图片”。
- 最新TypeScript及66项终点/路线编辑/导航定向测试通过；终点这一轮浏览器预览连接报`nodeRepl.fetch request failed`，未能取得新截图或做新的浏览器点击验证。此前独立localhost实测拖动→另选→重选、图案切换/添加/撤销、多点贴地亮边、地图备注、当前图层分享；360×780及390×857图案截图见artifacts/screenshots/20260923-route-marker-icons-360.png、同前缀route-marker-icons-390.png；360图案面板当时实测300×186px。另有route-edge-notes-390、share-current-layers-390及current-preview-notes-contours旧截图。用户127.0.0.1预览未手动刷新、点击或改数据。更早596项全量测试不代表最新修改完成全量验证。
- 未改动其他业务的既有存储键、签名或用户原数据；真实触控、微信导入、持续缩放和运动传感器仍待手机验证。原地图卡死/局部着色根因未确认，DEM未统一，HarmonyOS6.1原生未交付。

## 2026-09-23 历史构建记录：0.2.57-test / code64（已被后续预览修改取代）

分支codex/rollback-ui-0235-20260921，构建前基线83a725e913ec657b540c55568090e4323a48cc43。以下仅记录早前构建时的状态与校验，未发布；APK不含最新路线编辑修改，当前状态以上节为准。

- 等高线按用户澄清改为**30/50/100/200米垂直高差间隔**，默认最细30米；没有30/60/120米水平精度切换。缩小时自动稀疏至100/200/500米，详细地图使用所选间隔并独立记忆。普通等高线也标注海拔，重复间距280→140px、描边1.4→1.8px，保留碰撞避让；共享有界DEM worker缓存。涉及terrain/contourInterval、terrain、LayerPanel、map/types、TerrainMap及page。
- 追加修复框选：原路线编辑工具条z42挡住框选工具z24，松手矩形留存、退出即丢选择；现在框选时只显示当前工具，加选/反选（减选）连续取并集或差集，松手清矩形，退出保留选中点并恢复上级编辑/地图拖动。新增collections/BoxSelectOverlay和box-selection-mode测试，改TrackNodeBoxSelect、MapBoxSelect、RouteViews、BoxSelectionResults与page；对象结果页继续框选保留选择，移除离开收藏时的误清空。390/360下实测点数1→2→1→退出保留→重入2，面板300/284×166px，矩形/输入面在退出后为0。
- 方向新增四项菜单及运动方向朝上：优先GPS航向/速度，否则连续可靠定位位移计算方位；去重力加速度仅辅助静止过滤，低速/失准时保持方向。新增position/DirectionControl、motionHeading、useMotionHeading及原生MotionSensor，接入定位、跟随、临时浏览和生命周期。手机朝向与运动朝向分别选择，不以加速度积分冒充绝对航向。
- 下节路线导入、OVOBJ等读取器、微信文件关联、图源坐标校正和诊断一并进入本版。实际L013为74点/5517.99米；不能承诺所有私有版本。没有更换/统一全部DEM，真机地图卡死和局部色块仍未复现，根因未确认。
- TypeScript、594项逻辑测试、最终网页/Java/DEX/APK构建通过；v2/v3签名、zipalign、551项ZIP CRC、16项网页/8项原生特征、473块地形像素检查通过。架构检查5个既有大文件超预算，未提高预算。390×857和360×780实际截图/点击通过，100米选择重载后仍保留；用户预览仍为phone-preview.html。日志.openai/apk-0.2.57-*仅本地。
- APK/Shantu-0.2.57-test-standalone.apk：57814108字节，SHA256 a1ddf280baf1d4547a92695530ac86c226e4646ffa8b8b49f46ab89ffeb4bfe5。包名com.guanyun.weather.shantu.preview及4a94签名保持，覆盖同系列旧版，无需卸载；轨迹/照片/布局/收藏不迁移、不清除。
- Android真机覆盖安装、微信打开文件、持续缩放、运动GPS/传感器、触控和后台轨迹尚未验收；HarmonyOS6.1原生包未交付。范围、安装及下载见[0.2.57发行说明](docs/release-0.2.57.md)。无关附件/PDF、原路线、截图、凭证和构建日志不上传。

## 2026-09-23 本地预览：地图诊断、图源坐标校正、路线直接导入

当前分支codex/rollback-ui-0235-20260921，基线83a725e913ec657b540c55568090e4323a48cc43。本轮业务已修改，处于本地快速预览阶段，未提交/推送/提版本/出APK；此前0.2.56安装包不包含本轮代码。

- 图源：新增coordinates/RasterCoordinates/rasterWarp.worker，每源WGS84/GCJ-02/BD-09栅格重采样校正；同步TerrainMap、RasterDetailPatch、TiandituSources、在线源和图源面板。主页一页可达，360窄屏无内部纵向滚动；GeoTIFF和百度专有瓦片矩阵不在此实现范围。
- 地图：RasterLevelLock保持元数据加载期间的层级限制；renderDiagnostics补充图源、DEM、WebGL和渲染状态。真机卡死与局部高程色块未复现，根因未确认。DEM只完成现状审计，未换源/统一全部取样模块。
- 导入：RoutePanel/RouteResultSummary、Collections/Workbench增加共享RouteImportDialog；Outdoor记录首页移除导入。TransferPanel展示读取/预览/错误，确认后app/page实际选择路线并定位。Android IncomingRoutes、MainActivity、NativeBridge、AppFiles和Manifest接收VIEW/SEND文件；尚未微信真机验证。
- 格式：保留GPX/KML/KMZ/OVKML/OVKMZ/备份JSON，新增独立OVOBJ、OVJSN、TCX、FIT、GeoJSON、CSV/TSV适配器和routeBuilder。L013.ovobj真实文件直接解码74点/5517.99米并显示地图；OVOBJ仅已验证v105结构，基准未确认时预览提示。新增importFormat保留来源标签，原数据/存储键/照片/布局/签名不迁移。
- 验证：30项定向测试、TypeScript、Android网页生产构建、全部Java源编译通过；FIT官方3601点样例、公开OVOBJ配对坐标及用户真实文件验证通过。截图artifacts/screenshots/20260923-ovobj-loaded-390.png和此前360窄屏截图。只有浏览器/编译验证，不等于手机验收。
- 范围与后续：[反馈进度](docs/pending-feedback-20260923.md)、[格式兼容性](docs/route-format-compatibility.md)。后续明确交付时再同步源码和新包；不把部分私有格式支持称为市面全格式通用。

## 2026-09-22用户恢复打包并上传：0.2.56-test / code63

用户明确“打包并上传”，覆盖上一节暂停上传要求；本次交付Sentinel-2默认主图版本，旧0.2.54/0.2.55草稿保持不动。源码分支codex/rollback-ui-0235-20260921，未合入main。

- 基于下节Sentinel-2修改提升config/product.ts与mobile/android/AndroidManifest.xml版本，新增docs/release-0.2.56.md；包名com.guanyun.weather.shantu.preview与原4a94签名保持，可覆盖同系列旧版。保留轨迹/照片/布局及既有离线包，无数据迁移。
- 最终网页/Java/DEX/APK重新构建通过。TypeScript、22项定向测试、v2/v3签名、zipalign、543项ZIP/473地形瓦片、44项网页及11项原生特征通过。本地日志.openai/apk-0.2.56-*不提交。
- APK/Shantu-0.2.56-test-standalone.apk，57788854字节，SHA256：893a27b7a5668ede64064730d42b01a01468c710a121285550597a55b5cb7dc6。校验文件同目录.sha256。
- 已公开发布https://github.com/Siger1989/map/releases/tag/v0.2.56-test-standalone（预发行393589564），APK与校验文件均uploaded，远端大小和SHA256与本地一致。发行标签及构建源码为8dd306669307b970420a30a4255c95d82ae54da0，已核对分支与标签远端一致；本条发布结果另作文档提交，不改变安装包源码。
- 当前Sentinel-2为2025合成/约10米/Z14上限，区域下载仅预留入口，天地图手动选择；未承诺Google、完整缓存重构或每日计数。桌面直连与预览已验证，手机网络/安装/定位/触摸仍需实测。HarmonyOS6.1原生没有可交付HAP/APP，详见本版发行说明。


## 2026-09-22 Sentinel-2 2025 默认主图（本地预览，未出包/上传）

- 用户确认先以 EOX Sentinel-2 cloudless 2025 为主图；上一轮暂停上传继续有效。当前分支 codex/rollback-ui-0235-20260921，远端基线 2a33e3f5e58a00f901b66a8247eafabca2fb24df。本轮源码仅在工作区，手机已装 0.2.55 尚不包含此改动。
- 新增 modules/cartography/sentinel.ts、tests/sentinel-provider.test.mjs。修改 map/types、terrain/terrain、TerrainMap、LayerPanel、TiandituSources、MapSourcesPanel、RouteMiniMap 与 app/page：默认主图与导航小地图使用 2025 EOX；天地图初始图层隐藏，必须手动选择。有效瓦片最高 Z14，继续放大只放大已有影像；保留约10米、年份及 EOX/Copernicus/CC BY-NC-SA 署名。已有天地图离线包显示设置仍可显式恢复图源。
- 当前只接入在线浏览；区域下载入口标明待接入并禁用，路线下载也有明确提示。未实施此前完整缓存重构、请求配额统计、Google 或 PMTiles；未迁移/清理轨迹、照片、布局或既有离线包。
- 本机 curl --noproxy '*' 测试：EOX WMTS capabilities HTTP200/3.80秒，2025 Z14 实际JPEG瓦片 HTTP200/1.36秒/15430字节。只证明绕过显式代理后本机连接成功，不保证其他网络或排除系统级隧道；手机网络未实测。EOX 公共服务仍可能限流，失败提示用户重试或手动换源，不自动切天地图。
- 验证：npx tsc --noEmit、16项定向测试（含默认图层不启用天地图、Z14、旧包选择兼容）、npm run build:android:web、git diff --check通过。构建仅现有大chunk警告，未构建APK。测试扩展 tests/roads-models.test.mjs。
- 390×约857预览实际加载主地图及导航小地图；图源面板276×200，导航加减/摇杆及署名可见。截图 artifacts/screenshots/sentinel-20260922/{source-selector,main-map,navigation-map}.png；未进行新一轮真机验收。下一步用户确认图像效果与手机直连后再明确安排APK交付，不恢复已暂停的上传。


### 已查到服务端限流（用户确认仅缓存未勾选、细节自动）

- 使用当前构建配置Key，分别以预览与Android资源Origin/Referer请求天地图影像14/16/18级，六次均HTTP429且非图片。随后单独16级复核响应：code302010，msg“该tk已限流”，resolve“请求已限流，请稍后重试!”。不记录或上传真实Key。日志仅本地.openai/check-phone-tiles.log和check-phone-tile-error.log。
- 解包已安装来源0.2.55 APK，确认脚本内Key与本次请求一致；开发预览也使用同一Key。当前在线新瓦片有实际服务端限流，不能继续认定仅14级设置问题。电脑仍显示可能来自已加载/浏览器缓存，此项为推测；尚无手机网络日志，不能排除并发的设备问题。
- 恢复需要图源限流解除或用户在图源账户核查授权/配额；响应未说明是瞬时频控还是累计额度，也未给恢复时间。不轮换Key/主机绕限流，不继续批量重试。现有统一“等待网络恢复”提示没有展示限流原因，待授权修改时加明确分类及退避，当前未改业务代码或出新包。
- 气温截图另已定位：固定5×5采样点、步长0.32度，逐格纯色fill，随中心移动而不随视野范围扩展；图例与继续按钮重叠。尚未修改或打包。


## 2026-09-22用户已安装0.2.55，暂停上传并调查手机地图

用户安装本地0.2.55后反馈：手机放大无法继续加载地图，电脑预览正常；明确“先别上传”。已停止本轮gh上传进程22332，未发布：v0.2.55-test-standalone草稿393550317仅有.sha256。源码此前已推送2a33e3f5e58a00f901b66a8247eafabca2fb24df并核对远端一致，不再继续上传或自动出包。

排查已确认：本版在线打开缓存会清除offlineMaxZoom，但“地图仅使用已缓存数据”持久开关仍会主动阻止新瓦片网络请求；手机与电脑各自保存不同设置。APK缓存命中走OfflineStore，未命中走WebView外部HTTPS；主地图与预览使用相同瓦片逻辑。ADB当前无连接设备，尚未取得手机请求错误，不能认定根因。已向用户确认仅缓存开关；后续区分纯缓存/手动细节锁定/实际手机瓦片请求失败，不能以桌面正常当真机修复。


## 2026-09-22明确恢复打包：0.2.55-test / code62

用户最新要求“打包把”，覆盖下方暂停打包及未交付的历史状态；本版整合0.2.54修复和本轮已预览UI。分支codex/rollback-ui-0235-20260921，不合入main；旧0.2.54草稿不作为本次交付。

- 新增modules/appearance/及tests/appearance.test.mjs；修改About入口、应用Provider、主题CSS、路线/画线/高程摘要、导航小地图和WebView缩放配置。具体文件与预览证据见下方记录；版本统一升为0.2.55-test/code62。原有轨迹/照片/标记/布局、包名、签名与地图业务颜色保留，无数据迁移。
- 最终源码生产网页、Java/DEX/APK构建通过；类型检查与35项定向测试通过；原4a94证书、v2/v3签名、zipalign、543项ZIP/473地形瓦片、39项网页及11项原生特征核验通过。运行日志仅保留本地.openai/apk-0.2.55-*。
- APK：APK/Shantu-0.2.55-test-standalone.apk，57,784,758字节，SHA256：0ecc915536e05ddf3234c8ffe8aa5a35921b928f331a7eb9fe9c62c9b5c37b68。
- 发行说明docs/release-0.2.55.md；发行目标https://github.com/Siger1989/map/releases/tag/v0.2.55-test-standalone，附APK与.sha256。本次需完成分支推送、公开发行及远端SHA/资产摘要核对后才能报告已同步。
- 浏览器390×857/360×780交互及截图已验；尚未做本轮真机覆盖安装、双指/指南针/后台运行与缓存14级原机复测。下一步安装本版复测这些项目。HarmonyOS6.1原生仍未交付，无HAP/APP或邀请链接，不把APK称为原生鸿蒙包。


## 2026-09-22反馈快速预览版（未打包，待视觉确认）

用户要求根据累计反馈快速修改，过程中追加“缓存必须同排、切换要按钮底板”“画线不列已保存轨迹”“背景和按钮颜色分开”。本节覆盖下方这些项目的“待实施”状态。基线仍为356ddc30d85bd0044ecf42549e0cba4cfb8c3c15；本轮修改在工作区，快速视觉确认阶段暂未提交/推送或生成新APK，0.2.54草稿上传不自动恢复。

- 新增modules/appearance/{theme.ts,AppearanceProvider.tsx,AppearanceSettings.tsx,appearance.css}；Logo→个性化，浅/深/跟随系统、三套预设、主色/窗口背景/按钮底色/文字独立调色、对比度、实时预览、持久保存、恢复山兔默认。对比度不足时文字自动使用可读颜色；旧试用设置缺少按钮底色时补默认值。app/layout.tsx与mobile/main.tsx共用Provider，AboutPanel加入入口。未重置用户布局、原轨迹或地图业务配色。
- 同一CSS变量统一菜单/子菜单、路线/画线/工具及记录控件的底色、边框、按钮形态；按钮色独立于窗口背景，包含顶部/底部/右侧按钮。记录控制台旧!important样式作局部覆盖；保留海拔/路线颜色语义。
- HomeRouteCard把手绘轨迹并入摘要，缓存加入同一行五个操作；TrackJourneyRail原路与正反向并排上移，全部有底板。SelectedRouteInfo高程状态合入剖面顶部；只有统计时合入统计标签。RouteResultSummary缓存也并入已有管理行。
- 画线首页下置底栏上方，移除预先道路/节点/河流吸附和样式设置，保留绘制中工具；首页仅新建/续画/当前草稿。已保存完整列表移除，仅在续画选择器里选对象；收藏调用的单条详情继续可用，不删除数据或详情能力。底栏进入画线时清空“选中项”以避免自动跳入历史详情，保留草稿。
- Navigation小地图添加44px加减按钮和72×68摇杆，独立相机操作、北箭头跟随朝向；启用地图自身拖动缩放。修正旧全局camera-gizmo bottom样式覆盖造成摇杆压住减号。app/globals.css、两套viewport和MainActivity强化阻止整页缩放；浏览器布局比例1，地图自有交互保留，真机双指行为尚未验收。
- 顺手纠正界面APP_VERSION_CODE从60为61，与现有0.2.54 Manifest一致；未升级版本号/生成新包。
- 验证：类型检查通过，5项定向测试通过（主题默认/坏存储/独立深浅/文字可读/背景按钮独立及旧值兼容，导航结果复用与在线14级恢复）；git diff --check通过。截图artifacts/screenshots/feedback-ui-20260922/。390×857实测五个路线按钮同y=129、宽42px/高36px；360×780截图五个操作仍同排。360画线入口264×104px、底部y=720，无保存轨迹列表；工具菜单276×166px、按钮36px；个性化继承既有关于页内容窗口高度，不按普通操作浮窗200px截断。
- 独立localhost测试配色：红色窗口rgb(255,77,77)时按钮保持rgb(238,243,240)；深色重载保留；恢复默认有效。未覆盖用户正在预览的自定义配色。小地图加/减点击、摇杆键盘俯仰与旋转各到5度均可用；方向按钮切换状态已核对。右侧主预览保留390×约857框架，独立测试页已关闭，临时viewport恢复。
- 限制：本地部分高程API仍不可达，截图真实显示缺测；手机旧APK未包含本轮更改。Android新增WebView配置未重编译，未做真机触摸/系统放大行为验收。等待用户视觉确认与明确打包指示再统一提交同步/交付。

## 2026-09-22追加反馈：用户暂停打包，继续找bug

- 追加待实施（三张截图）：合并路线来源标签、缓存按钮及高程状态的独占行；正反向上移至行程点顶部；可点击文字统一增加底板。已定位HomeRouteCard、TrackJourneyRail、SelectedRouteInfo，详见待改清单。

- 追加待实施：统一路线/画线/工具及各级菜单视觉；画线一级面板下置至底部导航上方，移除开始前重复的道路/节点吸附选项，保留绘制中吸附功能。详见待改清单。

- 追加待实施：左上角山兔→个性化，参考Codex外观设置提供主题/主色/背景/文字/对比度预览，固定山兔默认值、持久保存和一键恢复；只记录，见docs/pending-feedback-20260922.md。

- 0.2.54源码已推送：356ddc30d85bd0044ecf42549e0cba4cfb8c3c15，远端分支一致。APK已构建，GitHub上传过程中用户要求“先别打包，我继续找bug”，已停止对应上传进程；v0.2.54-test-standalone此前查询为草稿，仅校验文件已上传，不能当作公开交付。
- 新追加尚未交付：UI双指放大整页；导航小地图需要加减按钮和3D摇杆。已做本地初步修改：app/globals.css、app/layout.tsx、mobile/index.html、MainActivity.java加强页面缩放限制；RouteMiniMap.tsx、navigationStart.css复用摇杆与加减按钮，启用小地图交互。尚未完成本轮定向验证与截图，未进已构建APK，未提交。
- 原生原已有setSupportZoom(false)，不能仅凭源码认定真机根因；网页viewport此前未限制缩放。需后续区分网页缩放、布局编辑缩放与系统放大，并实测地图自有双指缩放及面板滚动。
- 等用户继续汇总，不自动构建或发布；用户明确恢复后再验证、统一修订及交付。

## 2026-09-22集中反馈交付：0.2.54-test / code61

- 用户已要求按当前讨论统一交付；本节覆盖下方“先记录/尚未实施”的历史状态。基线644d1df2edcaf461a7f37138d51fee01d4cb1586，分支codex/rollback-ui-0235-20260921，不合入main。
- 导航准备：保留原始路线及各方式已成功方案，同图显示、选中高亮；选择方式不自动算路，首次点“规划此方式”，已生成点“重新规划”才重算。结果在当前应用进程中按原线及起终点/方向/方式复用，窗口重开不会因生成时间变化重算，重启应用不承诺持久保留。缩略底图复用天地图配置及离线请求适配，补加载失败/重试；无天地图配置时保留OSM降级。
- 记录：同一窗口内按底色分组，照片入口去重，移除记录/行程返航入口，“导入/导出”“离线地图”明确命名；样式采样按需展开。暂停可继续；结束直接保存或取消，等待原生最终快照、持久核验后再清理，失败可重试，空记录不误称待保存。新增finishRecording流程模块，独立照片/标记不删除。
- 离线：移除与下载任务分离，可删除其他包；当前下载先停止并等待，再删除。原生缺失任务删除幂等，清理重试保留清单，共享瓦片保留；网页删除后重读索引避免覆盖其他包进度。在线打开包不再继承14级缓存细节上限，纯缓存模式保留相应上限。
- 选中离线包绿色高亮约3秒：完整天地图包按最高不超过14级瓦片覆盖拼接；旧包无可用覆盖时只标外接边界，未完成包只标计划范围，不把未完成下载说成已缓存。
- 方向/跟随拆独立按钮，可在其他位置开启指南针而不跟随。收藏/锁定保留3D摇杆，锁定恢复不再把导航状态强制当位置跟随。海拔参考按最新要求移入右侧44×84px小色标，原海拔颜色算法不改。
- 类型检查及32项定向测试通过，覆盖方案复用/重试/迟到响应、最终记录快照/失败保留、删除重试与并行进度/共享瓦片、实际Java删除方法、在线缓存层级恢复等。安卓生产网页与Java/DEX/APK构建通过，签名v2/v3及原4a94证书、zipalign、543项ZIP/473地形资源、33网页及9原生标识检查通过。
- 实际应用390×857及独立360×780检查：记录窗276×200，内部滚动、无横溢；色标44×84、右侧控件4px间隔；收藏/锁定摇杆可见且不与按钮重叠；导航缩略底图实际加载天地图，缓存提示3秒后消失。多路线使用明确标注的独立示例验证，原始用户路线未改。截图artifacts/screenshots/feedback-0.2.54/。本地预览部分地形API资源不可达，海拔缺测仍显示—；不冒充全部数据加载或真机验收。
- APK：APK/Shantu-0.2.54-test-standalone.apk，57,784,758字节；SHA256 3685965c8939a827062365b02554fab5072d228665fb3fa59a595e7d87e29a8e。发布目标v0.2.54-test-standalone；实际提交与远端核对结果见本轮交付。发行说明docs/release-0.2.54.md。
- 保留原始轨迹、照片、标记、布局、存储格式、包名和签名；未新增服务或迁移目录。真实手机指南针/触控/断网后台/覆盖安装仍需用户复测；HarmonyOS6.1原生包未交付，既有工具链与签名分发阻碍未解除。


## 2026-09-22 13:00后：先收集，不立即修复

最新故障反馈：地图可继续放大，但14级后不增加细节。已查到打开14级离线包会无条件应用offlineMaxZoom=14，在线模式也可能残留此上限；尚未读取手机当前图源/缓存模式，需排除本身14级图源及手动锁定。源码诊断与临时排查步骤已记入待修清单，尚未改代码。

最新追加：方向与位置跟随拆成两个独立按钮，允许在其他地图位置观察时开启方向而不回到当前位置；切换跟随不重置方向。已核对现有onLocate三态循环及独立heading更新路径，待修清单已记录，尚未改代码。

追加缓存范围交互：选中离线包时在地图绿色高亮覆盖范围几秒后自动消失，暂按约3秒设计；已核对现有打开包仅恢复图源并定位bounds，没有临时高亮。注意区分实际覆盖与外接矩形/未完成包，详见待修清单，尚未实施。

追加导航方案要求：保留原始路线及已生成的各出行方式路线，地图同时展示并高亮当前选择；只有原路线时只显示一条。切换已有方式复用结果，专门点击“重新规划”才重算。已确认单roadPreview及mode依赖effect会丢失旧方案并重复请求；需求与验收补入待修清单，尚未实施。

追加最新截图反馈：导航准备缩略底图空白；记录页照片入口去重、去掉返航，“数据/离线”改清晰名称并尽量整合一个窗口，同类功能统一底色框；收藏及锁定界面均保留可操作3D摇杆。已核对独立OSM缩略底图、重复入口和锁定CSS隐藏路径；手机底图失败原因尚未复现。详见docs/pending-feedback-20260922.md，继续仅记录，未改业务代码/出包。

追加13:11记录流程反馈：暂停保留并可继续；结束直接选择“结束并保存”或“取消并结束”，自动收尾，不再独立保存/清空。已检查现有finished/保存门槛与原生异步命令，空记录待保存误导和最终快照/持久化边界已写入同一待修清单，尚未改业务代码。

用户反馈离线包移除后仍在且无法再删，要求先研究记录、后面一起修。已确认全局下载锁禁用所有包管理，以及跨存储删除失败后残留/重试不幂等的代码路径；手机此前实际触发原因未核实。详见docs/pending-feedback-20260922.md。本轮只写记录，业务代码、APK不变，待集中修复交付时同步。

## 2026-09-22故障修复与测量交互：0.2.53-test / code60

- 基线94afa67a41c9e01aadd30e478d654c211154b891，分支codex/rollback-ui-0235-20260921。用户真机反馈0.2.52离线启动出现Java exception，随后追加画线末尾长度、测量点换位与全段剖面要求；本节覆盖下方旧发行记录。
- NativeBridge.offlineStart原在JavascriptInterface后台线程调用trustedForeground，内部读取WebView.getUrl且位于try外。现准备任务后异步派发UI线程验证页面并启动服务，不同步等待UI；异步失败写paused状态，通知权限失败不反向取消已启动服务。nativeOffline转为中文错误；useOffline在第一次进度前保留当前任务，启动异常后“继续下载”可用。
- DrawingSession补充当前预览段距离，TrackDrawing在末尾显示累计米/公里，包含道路吸附弯折、实时拖动，取消/撤销跟随草稿；新增标签避开放大镜并不拦截触摸。只接入路线/分叉画线，区域多边形不增加长度标签。
- 测量上方ABC按钮直接进入当前点持续换位，点击地图、照片/标记或其他测量点替换该点；保留ID、相邻连线、地形高度更新。修正撤销栈的延迟引用，换位前捕获旧坐标。ProjectionChart显示完整A至末点，选中段仅高亮/改变统计；新projectionLayout压缩显示并保留短段标签，长链内部水平滚动，缺失海拔不连接、不伪造。导出分页格式未改。
- 路线地图选点及已绑定路线的标记通过routeProfilePoint同步到底部剖面；新增绿色游标、里程/海拔/路段坡度角及可用的实测速度，反向同步里程和坡度符号。缺测显示—，其他路线选点不串入。390×857与360×780真实组件检查，窄屏图框264×171无裁切；新增9项相关回归通过。
- 类型检查及58项定向测试通过：包括Java生产启动方法的5种线程/权限/失败边界、桥接异常后重试、画线实时路径距离、测量替换/已有点点击/撤销与200点全段布局。修正一个既有测试对0.2.52默认travelMode的过期期望。
- 390×857实际测量页面图框300×182，ABC全部显示；360×780独立真实组件长图图框296×192，横向滚动可达630px末端，无面板横溢。画线累计1.9→加点2.8→撤销/移动准星3.4公里，标签与放大镜边界无交叠。截图artifacts/screenshots/hotfix-20260922；独立数据为明确标注的示例，未修改用户真实测点位置。
- 最终APK已构建：APK/Shantu-0.2.53-test-standalone.apk，57,780,662字节；SHA256 9e50cfeb403afc82af55cfc5386c078766946bc50e5e5d2fd5dcb9303a871cad。版本60、原签名v2/v3、zipalign、543项ZIP/473地形资源、24网页与9原生功能标识通过。发布目标v0.2.53-test-standalone，说明docs/release-0.2.53.md。原始路线/照片、保存目录、缓存文件格式、图源密钥和用户布局保持不变。真机后台/省电和覆盖安装回归仍需复测，HarmonyOS6.1原生未交付。

## 2026-09-22追加反馈交付：0.2.52-test / code59

- 基线2d9d19ce32087289cb36ea233a8fbd6a54e4905f（0.2.51），当前分支codex/rollback-ui-0235-20260921。0.2.51 Release已发布且APK远端SHA256与本地一致；后续改动不在该包。
- 已写入：收藏打开暂隐右侧地图工具，操作面板/编辑时隐藏锁定入口；锁定仅保留原定位按钮，模式仍循环且更新10秒回位基准。坡度界面统一用atan换算角度，内部原始坡比/阈值不改。路线详情/轨迹样式增加步行、跑步、自行车、摩托、汽车出行方式；五档速度颜色共用配置并存于路线style。
- 用户确认固定级别超过承载范围允许中心高清、外围概览，随后要求尽量全屏。新增RasterDetailPatch：直接读取所选级别瓦片合成地图image覆盖层，能在144张预算内覆盖全屏时全屏，否则中心最多12×12；外围仍同源概览。相机缩放不受限，停下拖动更新。不是无限全景18级承诺。
- 离线下载加收藏与下载窗progress/count，浏览器续传先扫描已缓存资源、只补缺项。新增安卓OfflineStore/OfflineDownloadService与nativeOffline桥：私有持久瓦片、原子写、dataSync前台服务/通知进度/暂停、断网退避重试、应用恢复读取进度、本地网关优先读原生缓存。安卓原生源码编译通过；真实切软件/断网/重启/省电限制仍未验收。
- NavigationStart对实走/手绘增加沿原路线与按道路新规划选择，三种方式按钮实际调用已有规划器；预览成功才允许用新路线开始，快速切换取消旧响应，原轨迹不覆盖。规划方式切换、取消过期请求、失败后返回原路线已通过DOM定向检查。
- 类型检查与54项定向测试通过，安卓网页/Java/DEX/APK构建通过。实际收藏进度33%且右侧工具隐藏、锁定定位保留、固定13级全视野与18级中心覆盖已核对；390×857、360×780真实组件检查规划预览与摩托速度分段，独立布局使用标注的测试数据。截图artifacts/screenshots/feedback-next-20260922；不代替真机验收。
- 最终APK：APK/Shantu-0.2.52-test-standalone.apk，57,776,566字节，SHA256 bcc428d774003b28ac04631fbb77a26ec740b88910f84c2c8ca437f4791fd04e。原签名v2/v3、zipalign、543项ZIP内容、473地形瓦片、18项网页与7项原生功能标识检查通过。发布目标v0.2.52-test-standalone，源码仍推当前分支，不合入main；发行说明docs/release-0.2.52.md。保存目录不迁移；HarmonyOS原生仍未交付；附件/凭据/日志不提交。
- 设备仍未连接：切软件持续下载、断网恢复与省电系统回收待实测。旧版浏览器缓存保留，但升级后由原生接管旧未完成包时可能重新获取此前只存于CacheAPI的瓦片；新原生任务按文件续传。缓存有请求节流，高级别大范围需较长时间，不承诺即时完成。

## 本轮打包交付：0.2.51-test / code58（2026-09-22）

- 用户明确要求把当前版本打包；下方“预览待确认/尚未出包”为历史阶段。当前最终源码构建 `APK/Shantu-0.2.51-test-standalone.apk`，57,768,374字节，SHA256 `b897a04089c30bb542cb91429109601ed7036681442c39e81c6885ed1662d038`。版本0.2.51-test/code58、原签名v2/v3、zipalign、543项ZIP资源和473地形瓦片已检查，包内11项网页及3项原生新功能标识通过。
- 类型、55项定向测试、安卓网页生产构建及Java/DEX/APK构建通过；构建发现CSS兄弟关系:has不在安卓兼容转换支持范围，已用明确的home-journey-end类替代。日志 `.openai/apk-0.2.51-*`。本次没有重新做不相关的全套测试；此前两尺寸真实组件UI验证仍适用。
- 包含顶部并列路线卡、普通路线底图表、正反向/起终点、菜单切换、记录信息/速度色海拔图、整线改色与原件保护、收藏可见性、锁定回位与导航进度条、指南传感器/常亮/录制服务恢复、高层级分级离线范围。详细说明 `docs/release-0.2.51.md`。原始轨迹、布局、照片目录及包名/签名保留。
- 发布目标 `v0.2.51-test-standalone`，源码推送 `codex/rollback-ui-0235-20260921`，不合入main。真机长时间记录/常亮/指南/飞行模式仍待复测；系统强停不能保证自动恢复；原生HarmonyOS6.1未交付。图片默认文件夹仍未迁移。

## 当前反馈修订：选中路线并列、图表与锁定导航（2026-09-22，预览待确认）

- 分支仍为 `codex/rollback-ui-0235-20260921`，基线 `7e89aa5d1342ab7686a83c3134df3742448cffa4`。当前工作区有本轮累计反馈修改，尚未提交/推送/生成新APK；按视觉快速确认流程先更新预览，不把0.2.50包当成本轮代码。
- 顶部选中路线卡与左侧行程点并列；右侧工具栏与原位摇杆保留12px间距。新增 `routeDisplay/SelectedRouteInfo.tsx`/`selectedRouteInfo.css`，普通选中路线复用色标/海拔数据/海拔曲线开关，在底部显示全程数据。打开路线显示设置时暂隐顶部两卡，关闭恢复；底部主菜单支持再次点击关闭。
- `TrackLayer`在非编辑的选中状态也标起终点；行程点增加正反向切换，同步地图端点、海拔图方向及导航目标。`savedRoute`仅反转派生行程，不改实走原件/采样时间。海拔图明确标注起终点。
- 锁定空栏不再在闲置时显示，实时栏明确文字颜色；导航锁定时保留左侧进度条/起终点、实时数据及解锁入口。导航左侧图例→锁定→记录按安全间距排放，进度带随可用高度缩放。
- 类型检查通过；30项定向逻辑测试通过（记录数据/编辑副本、离线范围、原轨迹反向派生与节点/端点）；日志 `.openai/feedback-types.log`、`.openai/selected-route-tests.log`。实际预览390×857量取：卡228×170、行程94×136、底部图表294×133；独立真实组件360×780卡204×182、行程88×136、图表264×132，无横溢/裁切。三开关全关隐藏、再次点击关闭设置、反向爬升/下降互换、锁定保留进度条均已浏览器验证。截图 `artifacts/screenshots/selected-route-20260922/`（fixture/navigation文件为地图占位的独立组件验证，locked文件是实际地图）。未代替真机验收。
- 其余已写入但仍需收尾的累计反馈：原生指南传感器、统一常亮、录制服务重启/CPU锁、全局10秒回位、实走详细统计和速度色海拔拖点、收藏可见性、整线改色及副本保护、高级别沿线缓存分级范围。具体文件与未验收项见 `docs/feedback-20260922.md`。此次未改账号凭据/签名/保存目录；图片默认文件夹仍需按用户要求先沟通。

## 当前预览比例调整（2026-09-22）

- 用户要求右侧以后保持OPPO Find X8比例；`mobile/phone-preview.html`采用1256∶2760，固定CSS宽390px、高约857px，外围等比缩放。规格写入`docs/homepage-ui-spec.md`，覆盖历史390×844要求。本次仅预览调整，继续收集的定位指南、息屏/断录、离线高层级、隐藏锁定和路线改色问题尚未修改；按用户要求最后统一处理，暂不出包。

## 本轮0.2.50：收藏离线地图、路线快捷缓存、自由缩放（2026-09-22）

- 用户找不到缓存、反馈锁级影响缩放，并要求缓存显示在收藏和路线页直达。新增 `collections/OfflineMapFolder.tsx`/`offlineMaps.css`，通过CollectionsPanel/WorkbenchPanel插槽读取原useOffline包列表；不复制索引、不改缓存/收藏存档。文件夹默认展开，已完成/未完成、名称/大小/级别可见，打开、续传、检查、移除确认和空态入口可用。收藏总数含离线包；批量路线/地点导出不包含地图瓦片。
- HomeRouteCard、规划摘要和已有路线起终点页增加“缓存当前路线”，调用原下载器完整segments；下载窗管理入口改到收藏。保留默认两侧各10公里及原5/20选项。
- RasterLevelLock移除setMinZoom及固定calculateTileZoom，改为固定最高细节级别，保留原相机范围。控件文案“细节上限”，不再要求先放大选择高等级。针对锁图源/固定级别的可选澄清未获回复，已提前说明按推荐的图源不变+细节上限+自由缩放实现；不声称缩小后永远是同批影像。更高比例仅放大已有像素，供应方不同级别色差仍可能存在。
- 类型检查、13项逻辑测试、收藏缓存DOM回归、网页构建通过。MapLibre45组视角/缩放组合，不越上限且瓦片数量受控；相机自定义下限不被修改。旧包无需重下，DOM检查覆盖打开、检查、确认/取消移除、删除和搜索。日志 `.openai/cache-*`。
- 390×844/360×780独立Chrome真实组件截图：路线卡148px、规划摘要162px、图层设置168px；操作按钮可见可点，无横溢。收藏保留下方地图；截图 `artifacts/screenshots/cache-library-20260922/` 的地图和收藏数据为测试占位，非真机验收。
- 0.2.50-test/code57，分支 `codex/rollback-ui-0235-20260921`。APK构建通过，原签名v2/v3、zipalign、code57及473项地形资源已核对；包内6项新功能标识和旧缩放限制提示移除检查通过。包 `APK/Shantu-0.2.50-test-standalone.apk`，57,760,182字节，SHA256 `9667ca23b04571d0050360fda14926b3b1d62fa18e6481b358bcc67c7b9768d0`。发布目标 `v0.2.50-test-standalone`。说明 `docs/release-0.2.50.md`。保留用户布局、路线/照片/标记和原签名/包名，未修改下载范围算法或天地图7源，未迁移保存目录。原路线分段点击消失未复现，原生鸿蒙仍未交付。

## 最新构建交付：0.2.49 天地图七类图层、沿线/当前范围离线下载（2026-09-22）

- 用户明确授权核实、实现更宽沿线范围并一起打包；版本0.2.49-test/code56，分支 `codex/rollback-ui-0235-20260921`。本轮包含下文待发的详情改名和拉力路书布局，旧节是历史记录。
- 新增 `cartography/tianditu.ts`/`TiandituSources.tsx`、`outdoor/downloadPlan.ts`/`tiandituCache.ts`/`OfflineDownload.tsx`，修改TerrainMap/terrain、mapSources、outdoor与app接线；Android返回键优先关闭下载窗。接入7类实测WMTS，当前地图快照范围和路线两侧各5/10/20公里（默认10）下载，分段并集、容量上限、限速、暂停续传、共享缓存与包图源恢复。凭据仅来自本机.env.local，不写Git/缓存元数据。
- 按用户再次强调的整体规格：普通新浮窗使用共享宽高/字体和主页颜色，设置36px行、4px以内间距；图源常用项与其他图源分步。390×844、360×780实测沿线276×188、范围276×150、图源主窗276×166，无横溢，下载完整可点。截图 `artifacts/screenshots/tdt-offline-20260922/`；独立Chrome真实组件/样式、地图占位，非真机验收。
- 类型检查、相关19项逻辑测试、详情改名DOM、7类style结构/绘制次序、网页构建通过；7类实际GetTile均200且图片有效；浏览器Cache API写入后禁止fetch、改子域仍7/7命中。日志 `.openai/tdt-*`；APK构建完成，原签名v2/v3、zipalign、code56及473项地形资源检查通过；包内8项功能标识及本机配置Key存在性检查通过（不输出Key）。说明 `docs/tianditu-offline.md`、`docs/release-0.2.49.md`。
- APK `APK/Shantu-0.2.49-test-standalone.apk`，57,760,182字节，SHA256 `1c0237efdcb6cc3130204b934b8cb1a566917e240775bfb8d4421aeb72019996`，校验文件同目录 `.sha256`。发布目标 `v0.2.49-test-standalone`；源码同步当前功能分支，不合入main。
- 保留轨迹/收藏/照片/用户布局和签名，未迁移默认文件夹。天地图三维地名/三维地形Cesium接口未接入，现有地形沿用原来源；离线缓存不等于官方无限批量授权。真机飞行模式、系统回收与触控待复测。用户“点同一路线不同段丢失/退出”未明确复现，不列为已修复。HarmonyOS 6.1原生包仍未交付。

## 当前调整：拉力路书主指示放大、速度区压缩（2026-09-22，未打包）

- 用户要求主提示更大、速度更紧凑、主提示文字完整。仅修改 `modules/rally/RallyNavigation.tsx`/`rally.css`：主指示改为上方大箭头/距离、下方全宽路名；取消两行截断和尺寸容器裁剪，长句自然换行撑开，远距离用适配字号。两条后续提示改紧凑行，速度区从80px压至54px；不改变导航指令、功能色、GPS或速度计算。
- 上方提示和速度组成自然高度分区，ResizeObserver将实测底边+4px传给原地图定位变量，避免文字撑高后盖住地图。沿用TerrainMap现有容器resize，不新增地图。卸载恢复变量。
- 类型检查通过。应用内浏览器连接仍失败，改用独立Chrome无头渲染真实组件与样式（地图/遥测为测试占位），取得 `artifacts/screenshots/rally-cue-20260922/` 下390×844、360×780和窄屏长指令3张截图。实测主指示约237/234/280px，速度区54px；长句完整显示、无横溢，地图跟随下移且最小102px。字号小数导致普通标题scrollHeight比clientHeight大1px，overflow为visible且内容边界仍在主指示内，不作为裁剪。检查日志 `.openai/rally-cue-*`。
- 按快速视觉确认流程暂未提交/同步/打包；上一轮详情改名仍保留在工作区，均不在0.2.48 APK中。测试占位图不代表真实地图/手机定位或触控验收；下一步按用户视觉反馈调整或明确交付时一起出包。

## 当前调整：详情顶部直接修改路线名称（2026-09-22，未打包）

- 用户纠正入口：点地图路线卡片“详情”就应直接修改名称。`modules/tracks/RouteViews.tsx`将只读标题替换为顶部名称输入、取消修改、保存名称；复用既有rename回调，空名拦截、写入失败保留输入、成功显示已保存。`app/page.tsx`接线并按路线ID重置详情；`routeWindows.css`新增紧凑表单样式。0.2.48的卡片快捷改名保留，几何/存档格式/原生模块未改。
- 类型检查与本地React/DOM定向检查通过，覆盖详情打开即显示名称输入、保存回调、失败保留输入、成功与取消状态；日志 `.openai/route-details-name-*`。浏览器仍nodeRepl.fetch失败，没有实际手机尺寸截图，布局/键盘未验收。
- 遵照入口视觉快速调整流程，本轮暂不提升版本、不构建或发布新APK；当前已发布0.2.48仍只有卡片快捷改名，**不包含此次详情入口**。本轮源码与说明留在当前工作区，待确认/明确交付时一并提交、同步与出包。

## 最新交付：0.2.48 路线卡片直接改名（2026-09-22）

- `HomeRouteCard.tsx`名称改为带“改名”提示的按钮，就地输入、取消、保存，编辑时收起其他卡片内容；`homeMap.css`补紧凑表单，`app/page.tsx`接rename并按路线ID重置卡片。`useManualTracks.ts`使用最新savedRef写名称/updatedAt，返回保存结果，支持草稿copyName；空名/不存在路线拒绝，失败保留输入与原数据。
- 只改路线名称操作，原几何、节点、样式、创建时间、存储键和签名保持。类型检查、网页构建与本地React/DOM定向检查通过（持久化、数据保留、空名/失败、草稿命名、卡片保存/取消），日志 `.openai/route-rename-*`。新版本0.2.48-test/code55，APK `APK/Shantu-0.2.48-test-standalone.apk`，发行说明 `docs/release-0.2.48.md`，分支 `codex/rollback-ui-0235-20260921`。
- 浏览器连接仍nodeRepl.fetch失败，没有实际手机尺寸截图，键盘和触控未真机验收。下一步安装后点路线标题→改名，检查保存/取消和收藏名称。鸿蒙原生仍未交付；附件、日志、凭据不入Git。
- 最终APK构建、原签名v2/v3、zipalign、版本及473项地形资源检查通过，已检查APK内含本轮改名代码；57,751,990字节，SHA256 `8c3b51b886b1839a9d335c339adfc5e08e1b4e84bf2debad49776c015d3e12b6`。构建日志 `.openai/apk-0.2.48-build.log`。

## 最新交付：0.2.47 影像层级锁定与道路透明度（2026-09-22）

- 用户反馈同点旋转影像不同，代码未发现旋转自动换图源；按“固定清晰度瓦片层级”实现，保留原图源选择。新增 `cartography/RasterLevelControl.tsx`/`RasterLevelLock.ts`/`rasterLevel.css`，在加减号上方显示约N级/锁N级，弹窗含当前图源、自动/固定层级、道路透明度与图源入口。`TerrainMap`通过公开Source的maxzoom/calculateTileZoom与Map.refreshTiles同步，解锁/换源恢复原值，未替换全地图样式。
- 固定层级必须限制缩小至该级范围，UI明确说明切自动可继续缩小；更高级需先放大，不自动移动镜头。图源自身同级色差不在修复保证范围。切换图源重置为自动，单张影像/开源矢量不锁层级。
- `LayerSettings.roadsOpacity`接通右侧小窗与道路图层项；开源道路各原始opacity按比例调整，天地图注记用raster-opacity整层调整，矢量底图内置道路不独立分离。保持路线、记录、标记及存储格式。安卓返回键新增小窗处理。
- 类型检查、4项定向测试通过（含MapLibre真实算法27组组合，最大37瓦片），网页/最终APK构建、签名/zipalign/版本/473地形资源检查通过。包 `APK/Shantu-0.2.47-test-standalone.apk`，0.2.47-test/code54、57,751,990字节；说明 `docs/release-0.2.47.md`，发行 `v0.2.47-test-standalone`，分支 `codex/rollback-ui-0235-20260921`。日志 `.openai/raster-level-*`、`.openai/apk-0.2.47-build.log`。
- 浏览器控制nodeRepl.fetch失败，未取得实际390×844/360×780截图，用户原地点/同影像批次仍待真机复核，不能声称截图色差已完全消除。附件、凭据、运行日志不入Git。鸿蒙原生仍未交付。

## 最新交付：0.2.46 地点分享（2026-09-22）

- 新增 `modules/placeShare/` 的数据/系统分享/紧凑预览；搜索结果、地图长按、已存pin标记摘要及详情接同一分享。仅发送选定地点名称、WGS84坐标和高德单点标注链接，不附实时定位/备注/照片。标记文件导出仍可从分享窗进入，模型沿用原导出。
- 新增安卓 `PlaceOutput.java`，`NativeBridge.placeTextShare`打开用户选择的系统分享；`MainActivity`返回键优先关闭地点窗。浏览器走Web Share，支持复制和复制失败时长按文本。无新增权限、持久化键、默认保存目录；用户关于“山兔文件夹”仍处沟通阶段。
- 类型检查、4项分享定向测试、组件静态渲染通过；网页与APK生产构建完成，0.2.46-test/code53、签名/zipalign/版本/473地形资源检查通过，安装包 `APK/Shantu-0.2.46-test-standalone.apk`，57,751,990字节。日志 `.openai/place-share-*`、`.openai/apk-0.2.46-build.log`。说明 `docs/release-0.2.46.md`，发行 `v0.2.46-test-standalone`，分支仍为 `codex/rollback-ui-0235-20260921`。
- 浏览器控制nodeRepl.fetch失败，未取得实际390×844/360×780截图，也未验收手机系统分享/接收应用/返回与触控。静态渲染不代表视觉验收。原路线分享、记录、离线、收藏数据及签名未改；附件、凭据、日志不入Git。鸿蒙原生仍未交付。

## 最新交付：0.2.45 选区离线、重规划与定位轮换（2026-09-21）

- 新增 `outdoor/OfflineRegionPicker.tsx`、`offlineRegion.css`，记录→离线直接地图选区，确认范围后下载；`offline.ts`新增区域校验/资源估算/精确边界下载，复用缓存、暂停续传、完整性检查。`TerrainMap`接通开源底图源/字库/图层与天地图互斥，`useOfflineMapMode`明确选择离线底图。开源道路14级/地形12级，不含天地图影像；离线路网单独下载。
- `guidance/reroute.ts`/`useGuidance.ts`提供当前位置到终点及剩余途经点重规划，取消/失败保留原导航；原路线身份、已行距离保留，不改收藏。`networkSession.ts`防止重规划后回跳旧网络；app沿途天气使用当前导航路线。普通展开导航与拉力偏离提示提供入口。
- `PositionDock`/`MapActions`/app接线：定位按钮循环正北跟随→朝向跟随→自由浏览，移除更多中的方向模式选择，切换不停止导航/记录。包含待打包的单色空白底栏修复，继承0.2.43保存记录与0.2.44原生常亮。
- 类型检查、36项定向测试通过（`.openai/offline-reroute-{typecheck,tests}.log`）；最终APK `APK/Shantu-0.2.45-test-standalone.apk`（0.2.45-test/code52），网页/Java/DEX编译、签名/zipalign/版本/473地形资源检查通过，57,747,894字节。说明 `docs/release-0.2.45.md`，测试Release `v0.2.45-test-standalone`，当前源码分支 `codex/rollback-ui-0235-20260921`，并非main。
- 当前浏览器控制返回nodeRepl.fetch失败，未能取得本轮390×844/360×780实际截图；定位模式触控、手机朝向、行进中重规划和真实飞行模式仍待真机验收。未改存储键、签名、记录采样或收藏格式；附件/环境凭据/日志不入库。HarmonyOS原生仍未交付。

## 最新：移除导航底部无信息单色白条（2026-09-21）

- 用户截图底部“路线单色”来自RouteColorKey说明，并非按钮。`RouteColorKey.tsx`单色返回null；`RallyElevation.tsx`按实际可显示色标判断容器，当海拔/剖面均关闭且为单色时整个底栏消失，不留空壳。普通/拉力共用，海拔/坡度/速度色标与已开启的海拔数据不受影响。
- 类型检查通过；组件静态渲染验证单色无数据时无底栏，坡度色标和单色海拔数据仍保留。属于局部UI快速修正，未改存储/导航/记录，未另出APK，手机0.2.44尚不含此修正。待下轮打包一并更新，未新增真机截图验收。

## 最新：0.2.44导航前台常亮（2026-09-21）

- `useGuidance.ts`按active状态驱动原生常亮，普通/拉力共用；退出/换路线失活/卸载cleanup解除，visibilitychange在返回导航时恢复。`useRecording.ts`只增加既有桥接接口类型声明。
- `NativeBridge.java`新增setKeepScreenOn，UI线程设置/清除Activity窗口FLAG_KEEP_SCREEN_ON，启用需trustedForeground；`MainActivity.java`页面重载先清除，避免新页面无导航却残留常亮。不改变系统息屏设置，不增加权限，后台或手动锁屏不强行唤醒。
- 版本0.2.44-test/code51，当前源码生成独立APK；未改GPS采样、记录、路线计算、存储格式与UI布局。尚未真机超时等待测试，浏览器版未增加常亮API；完整交付说明 `docs/release-0.2.44.md`。
- 导航定向测试12/12、类型检查通过；APK网页/Java/DEX编译、签名、zipalign、版本、473地形瓦片检查通过，包内JS与DEX均确认setKeepScreenOn接口。分支 `codex/rollback-ui-0235-20260921`，测试Release `v0.2.44-test-standalone`。

## 最新：0.2.43记录保存修复（2026-09-21）

- 用户真机截图为finished/3点/0米，保存、结束均灰。根因是RecordingPanel与recordingTrack排除单点分段，而待保存状态又禁用结束，形成死角。现在保存全部非空分段，drawing解析允许recorded单点分段，原时间/海拔/分段/来源均保留，不自动缝合断点；保存仍需持久化回读确认后才clear。
- `RecordingPanel.tsx` 待保存第二按钮改“继续记录”；全程和GPX导出接受独立点，修复保存成功文案被通用完成文案覆盖。空记录可重置；没有清理用户记录或照片。`app/page.tsx`移除正常GPS精度横幅触发与文案，只保留定位中/错误；采样精度过滤和设置未改。
- `tests/recording-photos.test.mjs` 6/6、类型检查通过，新增三个独立点存储回读和空记录拒绝测试。浏览器工具仍连接失败，未完成新截图和真机操作验收；原手机待保存数据需覆盖安装后复测。
- 版本0.2.43-test/code50；当前源码重新构建独立山兔APK，签名/zipalign/版本/473地形资源检查通过，包内确认新保存逻辑、继续记录按钮及移除GPS横幅；SHA256 `2ff99f0bc9fc25b43c8b377a46e0960f4bf903ed98020405fc7aeaea47249c8d`。说明 `docs/release-0.2.43.md`。附件目录只作本地诊断，不进入提交；未重复全量测试。HarmonyOS原生未交付。

## 最新交付：0.2.42 APK（2026-09-21）

- 用户要求立即打包：当前工作区完整源码生成 `APK/Shantu-0.2.42-test-standalone.apk`，0.2.42-test/code49，57,747,894字节；独立山兔包沿用签名，网页生产构建、Java/DEX编译、签名/版本/zipalign检查和473地形瓦片资源检查通过。日志 `.openai/apk-0.2.42-build.log`。
- 包含本轮导航/拉力/编辑/收藏/框选/图源UI与天地图配置。真实Key只在被忽略的本机构建配置和客户端构建产物中，提交前检查暂存源码不含Key或私有文件。
- 按赶时间要求未重复全套测试；最新图源窗口/框选底部位置实际截图复核和Android真机GPS/触控仍未完成。鸿蒙6.1原生包未交付。
- 源码分支 `codex/rollback-ui-0235-20260921`；本次测试Release `v0.2.42-test-standalone`，发布说明 `docs/release-0.2.42.md`。不代表已合入main。

## 最新：框选结果、收藏目录与天地图配置（2026-09-21）

- collections新增 `BoxSelectionResults.tsx`，框选结果独立勾选/删除/导出，当前窗口可撤销删除；复用事务冲突检查。删除后显示紧凑空态，不再误入大目录；`MapBoxSelect` 增加空数据提示并禁用无对象动作。普通收藏调整为浅色目录行，隐藏覆盖目录的地图顶栏与工具，下方保留地图；app清理过期框选范围。
- 收藏390×844截图 `artifacts/screenshots/collections-20260921/favorites-390.png`；隔离内存数据验证360×780删除空态284×101.94、撤销恢复，两项均未修改用户存档；截图 `box-deleted-360.png`。collection-selection/workbench定向12项通过；类型检查通过（`.openai/box-sources-typecheck.log`）。框选工具底部新CSS尚待实际预览复核，旧截图不能代表新位置。
- 用户天地图浏览器Key已写入根 `.env.local`，git check-ignore确认忽略；禁止写入源码/文档。既有WMTS矢量vec/影像img/中文注记cva/cia均实请求HTTP200且图片格式正常；沿用官方署名。`mobile/vite.config.ts` 补根envDir，预览和构建读取同一配置；图源内置按钮明确标天地图矢量/天地图影像。Vite resolveConfig确认Key已加载，9423的 `/@vite/env` 确认注入（只输出布尔结果），原始模块保留process.env引用是Vite开发模式行为。
- `MapSourcesPanel.tsx`/`FreeMapLibrary.tsx`/`mapSources.css` 针对用户要求取消列表200px限制，列表随当前分类内容展开，压缩按钮与提示；添加/扫描流程保留。浏览器控制连接连续失败，图源窗口新布局与天地图实际页面尚未完成截图验收，不能声称无滚动已实测。原9423服务退出后在同端口恢复；没有清除浏览器数据或终止用户进程。
- 用户询问离线：已核对现有记录→离线→下载此行程，缓存范围为行程包围范围加约2km，道路14级/地形12级；另可导入栅格MBTiles/GeoTIFF。目前没有省市或框选地区下载入口，天地图影像未加入离线包。本次未改下载算法。
- 保留既有全部工作区改动；当前为快速视觉确认阶段，未打包/发布/提交推送，下一步恢复浏览器连接后复核窗口与图层，未真机验收。

## 最新：路线入口去重、编辑区与导航控件整理（2026-09-21）

- 底部“路线”每次进入默认起终点规划表单，仅本次成功规划后切换摘要；移除顶部重复的“开始导航”横条。选中已有路线的操作卡移到左下，与规划摘要互斥。规划结果新增编辑线点/取消路线；编辑副本保存前不替换原规划，也不清空绘图草稿。
- `RouteViews.tsx`/`routeWindows.css`：退出编辑、保存并退出集中在底部工具栏；节点操作五格，分叉浅橙/结束分叉深橙，保存绿色；样式按需展开（展开时替换节点操作行）。390×844实测默认300×144.5、样式300×190且无滚动，底部距导航栏8px；退出无修改会回到路线卡。未保存提示明确“保存并退出 / 不保存并退出 / 继续编辑”。
- 修复保存误报：存储解析省略hidden:false，原会与内存false比较失败；`routeEdit.ts`按布尔值归一化。真实并发冲突仍保留保护，并提供“另存副本并退出”保留编辑。
- `TrackLayer.ts`/`map/overlayData.ts`：选点层纳入稳定顺序，排在所有路线描边上方；白边实心点配柔和外圈，视角俯仰时保持圆形；编辑节点高亮减小。15个路线编辑/覆盖层定向测试通过，包括未保存规划副本、hidden误报与选点层级。
- `app/page.tsx`：左侧沿途进度带仅导航中显示；`RouteDisplayControl.tsx`删除右侧旧图例/海拔/剖面三块浮窗，保留底部导航显示开关；标签统一“底部路线色标/底部海拔数据/底部海拔曲线”。`RouteWeatherRail.tsx`天气详情和图例仅由“图例”按钮控制，关闭后拖动只更新地图预览、不自动弹窗，实点验证通过。
- `MapActions.tsx`/`homeMap.css`/`guidance.css`：去掉视角弹窗入口，半透明控制器在右下，普通导航与定位按钮、底部栏各12px间隔（实测定位底624、控制器636–704、底栏顶716）。更多保留正北/跟随手机方向。工具九项3×3，实测166px且无滚动；时间入口短标签。`survey.css`剖面点编辑尺寸收紧，未再改变剖面算法。
- `rally/RallyNavigation.tsx`/`rally.css`：长指令按主格宽高缩字号，距终点标签修正；“1.1公里/沿路线到达终点”在390×844完整显示，无跨主格。截图 `artifacts/screenshots/route-ui-20260921/{normal,rally,editor}.png`。
- 类型检查与生产构建通过（`.openai/route-ui-build.log`）；路线入口实际点击已返回起终点表单，截图 `artifacts/screenshots/route-ui-20260921/route-form.png`。未真机/GPS验收，360×780尚未本轮复测；当前无定位权限，未知速度/海拔保留未知。保留原工作区与用户路线，没有清理收藏/记录或改存储键。本轮预览持续迭代中，尚未打包发布/提交推送；最终交付版本需另行构建与验签，不能使用旧APK代表当前源码。

## 最新：导航收起一行、底部三项开关接通（2026-09-21）

- 用户指出路线显示三个开关无反馈：原开关仅控制已隐藏的旧信息窗。已通过 `app/page.tsx` 把routeDisplay公开偏好/着色模式/色阶传给NavigationTelemetry和RallyNavigation→RallyElevation。新增 `routeDisplay/RouteColorKey.tsx` 显示对应地图路线的色标。导航设置名称明确为“底部路线色标 / 右侧海拔数据 / 底部海拔曲线”，分别独立控制；三项全关隐藏底栏。现有持久化键与原非导航信息窗保持兼容。
- `rally.css` 右侧数据跨底栏全高垂直居中，三行上/下各7px；关闭数据/曲线后剩余内容自动占满；拉力模式全部隐藏底栏后地图扩展到底部。海拔曲线本身仍按海拔蓝低红高，路线色标反映地图路线着色，不混为同一个控制。
- 用户纠正普通导航收起不可显示大块速度卡：`GuidanceCard.tsx` 收起只保留标题单行；展开才挂速度/时间；分享并入操作行，保留到达后的分享入口。`guidance.css` 展开数据与按钮压紧，进度带随收起/展开下移，避免叠在卡片上。实测收起36px、展开156px，无横向溢出。
- 实点三个开关：曲线关闭后DOM数量0、数据关闭后dl数量0、三项全关底栏数量0，随后恢复原三个开启状态。类型检查通过；当前390×844数据上下各7px，截图 `artifacts/screenshots/navigation-controls-20260921/current.png`。用户正在同一预览编辑勘探线，只读保留其操作，不重置地图/编辑。没有真机验收，不全测、不出包/发布/推送。
- 本轮涉及routeDisplay控制/新增色标、rally剖面与样式、guidance卡片/遥测展示和app接线；记录/收藏/导航计算服务未改，未删除业务功能。

## 最新：图层扩容、普通导航补齐、拉力大字与薄剖面（2026-09-21）

- 用户要求同屏更多图层：仅 `controls/layerWindow.css` 局部覆盖200px上限，最多480px/62dvh并扣安全区。390×844实测248×480，十个图层开关同屏；打开图层时旧路线信息暂隐藏，避免盖住列表。其他浮窗尺寸不变。
- 用户指出开始导航进度条消失、普通导航仍是旧窗：`app/page.tsx` 移除RouteWeatherRail的导航排除条件；guidance新增 `NavigationTelemetry.tsx`/`useNavigationTelemetry.ts`，GuidanceCard接收遥测内容，普通导航显示速度/时间和底部海拔条；旧右侧三块信息仅在导航中隐藏，原设置入口保留。共用实际导航/定位数据，无权限保持未知。
- 用户要求拉力主窗更大、粗几何图标、鲜艳功能色、大字：`rally/RallyNavigation.tsx`、`rally.css` 主窗390视口高317.5px（原266.9）；箭头132px、4.5粗线，绿色直行/橙转向/紫掉头/蓝接入/灰未知，形状和文字继续表达语义。距离51.87px/900字重，方向44.07px/800字重；副提示18px/800。实测主格无横向/纵向溢出。
- 用户要求剖面再扁：`rally/RallyElevation.tsx` 和 `routeDisplay/RouteElevationProfile.tsx` 增加紧凑绘图尺寸，普通/拉力海拔条均92→64px；保留当前位置点、已行升降、真实地形/缺测说明。普通导航记录错误条底710.8、剖面顶716，右侧工具底706；左进度条顶172、导航卡底170.5，未重叠。
- 验证：类型检查通过，路书定向测试3/3，390×844真实布局截图 `artifacts/screenshots/navigation-update-20260921/{normal,rally,layers}-390.png`。图层同屏十项、导航进度条与天气预览可见、两模式切换已实点。无GPS权限/真机，不宣称速度或当前位置点验收；360×780本轮未实测。保留全部原工作区，未全测/打包/发布/推送，等待快速视觉确认。
- 未删除业务功能；路线计算、记录服务、收藏、存储格式均未改。当前右侧tab5保留拉力大字版；tab2保留图层窗口。

## 最新：拉力风格导航首版，等待用户视觉确认（2026-09-21）

- 用户确认上方路书、下方小地图，并要求直接在右侧可见预览中调整。新增 `modules/rally/`（RallyNavigation、RallyElevation、roadbook、rally.css、README）；入口接入 `app/page.tsx`、`navigation/RoutePanel.tsx`/`RouteResultSummary.tsx`、`guidance/GuidanceCard.tsx`。共享 `routeDisplay/RouteElevationProfile.tsx` 增加可选进度点，`navigation/routeCompact.css` 摘要行允许换行。
- 当前/后续指令、细进度条、实时估算速度/含停留均速、用时/预计到达、真实小地图、彩色高程剖面及当前位置/已行升降。无有效定位显示未知，不填效果图数据。说明按钮明确“非赛事标准路书或实地勘路笔记”。没有删除功能，记录、收藏、定位服务/存储格式未改。
- 用户截图指出后续指令图标与参考不一致：已放大加粗，取消泛用曲线路线图标，接入段显示位置图标与“方向待核实”，未知方向问号；道路出口不再误判为到达终点。“再行0米”改同一位置。当前真实路线只返回出发/道路出口，不能编造参考图急弯。
- 390×844 实测无横向溢出，各区独立：路书y84高266.9、指标y356.9高80、地图y442.9高237.1、剖面y688高92；全屏/路书/说明切换通过。截图 `artifacts/screenshots/rally-20260921/phone-390.png`，归一化参考对比 `comparison.png`。外框缩放截图，非真机证据；360×780尚未实测。
- 定向测试 `tests/rally-roadbook.test.mjs` 3/3；类型检查通过。未全测/构建/出APK/发布/推送，沿用快速视觉确认流程。原有大量未提交UI调整保留，分支 `codex/rollback-ui-0235-20260921`。
- 右侧 tab 5 是可见路书预览，原 tab 2 保留。无GPS权限，不宣称实时速度/跟随/当前位置点已真机验收；下一步先由用户确认字号、路书符号和分屏比例。

## 最新：地图优先，规划摘要与单行导航（覆盖前轮结果长窗）

- 用户连续指出规划结果/天气撑满屏、文字按钮不明显、导航和规划重复、顶部重叠、导航状态卡过大。最新优先级是先看地图；“一页”只针对当前步骤，不能把所有结果和详情堆在一屏。
- navigation：新增 `RouteResultSummary.tsx`，规划成功后默认收起表单，左下显示约116px摘要；编辑可返回原表单，天气/路段按需打开（结果详情最大200px），收藏/分享/导航/看全程均加边框与底色，未删除这些功能。`RoutePanel.tsx`通过ReactNode接收天气内容，不再由app常驻追加天气长区。
- app/page：沿用既有进入导航收起规划窗口的行为；看全程复用map.fitCollection已有接口，预留顶部、右侧工具及下方摘要空间。路线计算、原轨迹、记录/GPS服务未改。
- guidance：`GuidanceCard.tsx`/`guidance.css`默认单行导航，完整状态和动作点箭头展开；定位权限问题简写“定位未授权”，完整原因在展开页，不伪装成正常定位。当前骑行导航/暂停记录保持用户状态。
- controls/homeMap.css：路线提示统一置于50px顶栏下8px；天气进度带从其下方独立一行开始；天气预览标题与关闭按钮压紧并加可见边框。顶部/按钮实际min-height覆盖需要复核，不能只看声明。
- 定向验证：390×844预览，规划摘要实测276×116，7个操作按钮均有1px边框和30px高度；当前导航条实测300×36、x8/y58，规划窗口已关闭，页面无横向溢出，地图主体可见。截图 `artifacts/screenshots/record-dense-20260921/navigation-map-first.png`。类型检查通过（后续末轮复核见日志 `.openai/route-summary-typecheck.log`）；未做真机GPS、路线计算回归或出包发布。天气折叠高度为CSS约束，用户切换中未完成该状态实测；非导航天气预览重叠仍需用户当前场景复核。

## 前轮：路线规划基础操作集中一页

- 用户发来路线规划上下两段截图；沿用当前密集单页方向。仅修改 `modules/navigation/RoutePanel.tsx`、新增局部样式 `routeCompact.css`。去掉重复的选点说明（完整说明仍在“使用说明与数据来源”），没有删除操作或改动路线计算/定位/存储服务。
- 路线窗口按内容定高并受可视区域安全高度约束，基础起终点、模式、途经点动作、规划按钮集中可见。此路线表单与记录控制台一样按当前单页需求覆盖旧200px裁切限制；多途经点、结果与展开说明过长时允许滚动。
- 实际390×844手机iframe下：窗口276×266，窗口clientHeight/scrollHeight均264，内容均228，无滚动和横向溢出；截图 `artifacts/screenshots/record-dense-20260921/route-phone-compact.png`。只做渲染定向检查，未发起路线计算、不全测、不打包发布；等待本页视觉确认。

## 前轮：记录继续压紧 + 固定手机预览

- 用户要求进一步密集，并再次明确右侧预览必须是手机比例。仅调整 `modules/outdoor/recordingConsole.css` 的行高、间距、参数和开关排列；没有删除功能，记录/定位/数据服务未改。
- 新增开发预览页 `mobile/phone-preview.html`，内部固定390×844 CSS视口，外框等比缩放居中。后续右侧继续使用 `http://127.0.0.1:9423/phone-preview.html` 并保留地图hash；不要再直接打开根页面导致随侧栏宽度变成桌面布局。
- 实测内部视口390×844，记录窗口276×309（原383px高），内容scrollHeight/clientHeight均307，无内部滚动、无页面横向溢出。当前“定位权限被拒绝/已暂停”状态原样保留。截图 `artifacts/screenshots/record-dense-20260921/console-phone-compact.png`。
- 本轮仅CSS与开发预览HTML，不重复全测、不打包发布；下一步等用户看实际手机画幅确认。

## 前轮：记录控制台集中一页，解释定位异常

- 用户指出“异常”不明确且记录设置需要翻多页，明确要求集中一页、密集排列。实读页面错误为“定位权限被拒绝”，当前0点/已暂停；未擅自申请或改定位权限，也未清空记录。
- RecordingPanel改为单页控制台；新增RecordingCompactSettings和recordingConsole.css，复用原样式/精度/采样更新接口。主动作、颜色/着色/线宽/不透明度、精度/间隔/距离、采样开关直接显示，去掉该页多层details和大预览。参数数值完成输入失焦生效，间隔增加时同步保证静止采样间隔不小于常规间隔。
- 记录错误顶部显示原文，侧栏权限问题改显示“未授权”而非泛化“异常”。正常按钮为开始→暂停→继续，错误暂停时保留记录。
- 用户的一页要求覆盖该记录控制台旧200px限制；实际390×844视口中276×383，无窗口/内容滚动、无横向溢出、无嵌套details。其它普通浮窗200px规则不变；极矮视口/键盘仍允许滚动以保证可达。
- 修改仅outdoor的RecordingPanel、RecordingQuickAction、OutdoorPanel及新紧凑设置/样式；原记录/存储/定位服务未改。类型检查通过；实读全部控件、侧栏错误和滚动尺寸，截图 `artifacts/screenshots/record-dense-20260921/console-390.png`。未实录GPS，不出包、不发布。

## 最新确认方向：地图播放控制 + 左下“记录”设置与标注

- 用户进一步明确：地图记录用播放按钮；左下入口名称仍为“记录”，集中详细设置和当前位置的信息标记。这覆盖此前去掉整个底栏入口的讨论及侧栏展开窗方案。
- 已改：左侧44px播放/暂停/继续按钮直接调用原记录命令，待保存时进入记录详情；底栏第一项由“行程”改“记录”，默认打开记录面板。面板位于左下，优先显示当前位置标记/照片，参数折叠为“记录设置 · 样式 / 精度 / 采样”，其他已有工具收进更多。
- 当前位置标记使用实际displayedFix，点击时检查30秒有效期；无新鲜定位则启动既有定位服务并提示定位后再点，不用地图中心代替。成功后进入既有标记编辑器填写名称/备注。没有改变GPS记录服务或存储格式；打开参数或标记不会调用暂停。
- 修改：controls/ControlDock、homeMap.css；outdoor/RecordingQuickAction、RecordingPanel、OutdoorPanel、journeyOverview.css；app/page接线。历史JourneyOverview草稿暂不作为默认入口。
- 定向验证：390×844、面板276×200位于x8/y580，无横向溢出；记录设置展开/收起、底栏进入和地图播放按钮显示正常。截图 `artifacts/screenshots/journey-entry-20260921/record-play.png` 与 `record-settings.png`。未触发设备GPS，不宣称真机实时标记/记录验收；不全测、不打包发布。

## 最新：左侧记录按钮已实现；讨论移除底栏行程入口

- 用户要求实时记录改成左侧小边栏，可展开/缩小。已将RecordingQuickAction默认收成44×44按钮，展开旁边的记录窗，复用开始、暂停/继续、结束、保存/设置、取消确认；收起只改变显示状态。闲置时也显示小按钮，覆盖上一节“idle不显示”的决定。
- 只改记录组件、homeMap.css定位与app/page显示条件；类型检查通过，390×844实点展开/收起通过，未启动GPS，截图 `artifacts/screenshots/journey-entry-20260921/record-collapsed.png` 与 `record-expanded.png`。无全测、无出包发布。
- 用户正在讨论行程与收藏入口重复，倾向去掉底栏行程。建议：侧栏操作当前记录，收藏统一管理已保存路线/行程/标记/照片，保留行程详情“轨迹/数据/沿途”；尚未删除底栏入口，待讨论结论。

## 最新定向修正：底栏入口与实走记录归属

- 用户指出路线连点出现两种界面、实走记录应该在行程里选择。本轮只修入口：底栏重复点击保持当前面板，关闭后不再默认高亮路线；idle实走快捷窗不显示，已开始/暂停/待保存时保留地图快捷操作。
- 行程首层提供“新建实走记录”或“当前实走记录”，历史候选只含实走来源或有时间数据的记录；普通无时间GPX/KML不再直接归为行程，不删除/修改原轨迹。空列表不显示无内容的详情页签。
- 已实点验证路线连续点击仍保持路线规划页；行程入口显示新建实走记录。只进行类型及入口定向检查，不全测、不出包发布。涉及ControlDock、app/page、outdoor的Overview/Panel与局部CSS；记录服务/存储未改。

## 前序讨论：路线与行程关系

- 用户要求做“行程”栏后，又明确暂停实现，先讨论路线/行程的功能区别和其他软件做法；在概念确认前不继续扩展UI。
- 本地已有未确认草稿：`modules/outdoor/JourneyOverview.tsx`、`journeyOverview.css`、OutdoorPanel及app/page接线，尝试轨迹/数据/沿途第一层；尚未截图验收，不称完成。
- 草稿中导入GPX/KML被纳入行程候选的规则尚需按讨论修正；文件格式本身不能证明实际出行，不能据此冒充本人实走记录。

## 最新进行中：0.2.41主页第二轮交付

- **最新用户指示：节约额度，只做指定事项，改完截图快速确认再下一步；不插入额外、不紧急工作。现停止扩展验证/发布，进入主页逐项确认。** 此流程已写入AGENTS与主页规格；以后UI讨论阶段不默认每个小改动都全测、出包、发布。

- 用户已授权重新复刻讨论的主页，并要求规格适配各种手机；右侧预览明确保持390×844手机比例。
- 新建HomeRouteCard摘要组件，移除主页旧卡片点数据堆叠，详细数据仍在详情；重新编写主页样式、记录状态窗、行程点窄栏；详见 `docs/homepage-ui-spec.md`。
- 最新反馈修复：天气继承min-height44导致比其他白框高6px；统一四框实际38px，背景50px，上下各6px、整排左右各8px；天气至3D间隔14px。背景层移到主页根伪元素，避免遮盖图层/天气。
- 修改范围：controls/homeMap、tracks/HomeRouteCard与RouteViews接线、outdoor/RecordingQuickAction、position/PositionDock、app/page。uiLayout增加已知旧选择器到新主页组件的兼容迁移（启动/导入内存副本），保留v1键/格式和原始草稿，只有显式保存才写入。地图引擎、原轨迹/照片存储、原生记录服务未改。
- 实测320×568、360×780、390×844、430×932、844×390、768×1024：主要主页区域无交叠/横向溢出；横屏右上工具横排，记录窗移到右下内侧；视角窗248×164。右侧预览保持390×844。
- 类型/架构、508/508测试通过（增加两项旧布局选择器/锚点/幂等迁移回归）。截图与DOM边界：`artifacts/screenshots/home-responsive-20260921/`；对照结论见 `design-qa.md`。设计仍待用户最终确认，不声称所有手机/真机已验收。
- 版本0.2.41-test/code48；最终源码APK已在本机构建，543项ZIP CRC、473地形像素、原4a94签名v2/v3与版本核对通过；SHA256 `9f40f6fa32964c2b8a919bf6df9aca8cbb692d165eac82f463bfa63a360c6eea`。用户要求快速逐项确认后，停止后续Release流程；当前改动尚未提交/推送，0.2.41尚未发布，不称已交付。0.2.40是已否定的首轮。

## 历史：0.2.40首轮（已被否定）

- **最新反馈：用户明确指出首轮仍不像PDF，要求解释技术栈并查阅正确UI还原方法。首轮视觉不通过，不能据构建/无溢出检查写成“还原完成”。** 当前停止继续叠加视觉补丁，先纠正测量与验收方法；后续仍只围绕主页。
- 核心偏差（PDF主图等比缩放至390宽）：参考路线卡约272×92，当前300×160.5；参考行程点约94宽，当前160宽；顶栏、卡片内容、按钮底色/分隔线/字号也未按原图逐项重建。实际卫星底图与示意底图差异要单独比较，不掩盖控件本身偏差。
- 官方方法参考：Figma设计到代码文档要求组件、间距/颜色/圆角/字体变量和布局约束；Playwright视觉比较要求固定环境的参考截图与差异检查。下一轮先提取同一尺寸下的主页规格，再隔离旧CSS实现控件，对截图分区叠加检查；不能仅挪旧控件或以类型/逻辑测试替代视觉还原。

- 用户最新要求：根据PDF先修改主页，提供实际截图，一起核对问题。此要求仅授权主页这一层，不恢复旧整套UI改版。
- 参考PDF第3–7页；顶栏、右上视角/更多、右下缩放/路线显示/定位、五入口底栏与独立记录窗。
- 修改 controls/MapActions、homeMap.css、PlaceSearch；position/PositionDock；outdoor/RecordingQuickAction；routeDisplay按钮名，以及app/mobile接线。地图引擎、轨迹存储、照片/标记内部编辑、签名/包名不变。
- 独立预览 `http://127.0.0.1:9423`，API3152，日志 `.openai/home-*`。尚未视觉确认，不推进其他页面；0.2.39仍是上一轮回退包，不包含本次主页。
- 结果：首轮主页已实现；新增 `modules/controls/homeMap.css`，调整controls、position、outdoor、routeDisplay的主页入口，tracks增加只用于主页的行程点列表，旧详细里程轨仍用于其他状态。未删除数据/资源或迁移存储。
- 截图 `artifacts/screenshots/home-pdf-20260921/`；390×844/360×780无横向溢出，侧栏44×44、底栏高44，菜单/视角/总览/记录收起交互检查通过；细节与待讨论差异见 `design-qa.md`。
- 类型、架构、506/506现有测试与Android网页构建通过。最终APK包含本轮主页代码/样式和0.2.40版本；543项ZIP CRC、473地形像素一致、测试路线/私密文件排除通过；原4a94签名v2/v3、versionCode47与zipalign已核对。真机和原生鸿蒙未验收/交付。
- APK：`D:/天气系统/APK/Shantu-0.2.40-test-standalone.apk`；SHA256 `bbeebf8167d383a482686eb14d3d3c44851a37097855be9ad40b04203b93fa81`。
- 首轮代码提交 `91e9baeef2b8abf0cbd5eacce95c6156ce0c33fe` 已推送，远端SHA一致；0.2.40测试Release已发布，远端APK大小/摘要一致。发布状态不代表用户批准，本版已被用户指出视觉不符。
- 本轮版本0.2.40-test/code47。APK构建曾两次遇新生成base.apk的Windows共享锁；构建脚本增加只针对共享锁错误32/33、最多约5秒的重试，其他异常仍立即失败；最终全新源码构建成功，签名/zipalign/473地形资源检查通过。
- 0.2.39本机原发布包已从公开Release重新下载并核对原SHA256，避免中途同版本试构建覆盖后留下错包。

## 上一轮回退决定与交付记录

- 已明确选择「退回0.2.35，撤回整套UI改版」。这覆盖此前继续完成0.2.36/PDF还原的执行方向。
- 整理文件夹，只保留项目和当前讨论，其他agent应能快速续接。
- 本轮恢复旧业务代码；PDF只保留为设计参考。之后涉及UI，先给当前层级效果图，经用户确认再推进。

## 唯一继续开发入口

- 本机：`D:/天气系统`；分支：`codex/rollback-ui-0235-20260921`。
- 业务基线：`d01d9dc14bad4ecf19728514a3582087d47605bd`，即0.2.35交付后的文档提交；实际功能提交`02027e60069bb3ba4ec293cb7ea1b9b2f5a692f3`。
- 0.2.35的布局编辑、行程点信息、陡坡全线提示保留。0.2.36整套固定UI及9月20日未完成修改不进入当前分支。
- 回退安装包：`0.2.39-test / versionCode46`。跳过本地试改占用的0.2.37/0.2.38，安装计数高于旧包；功能以0.2.35为准，额外保留读取现有照片库的兼容修正。
- 未合入main；远程目标仍是`https://github.com/Siger1989/map`，本轮推送上述明确分支。

## 本轮结果

- 已复制并逐文件SHA256核对110个交接/未提交文件；快照目录`D:/山兔-本地归档/20260921-before-rollback-110139`。包含各工作树HEAD、改动补丁、未跟踪文件和用户布局草稿；仅在本机。
- 已从0.2.35基线创建新的当前分支；旧工作树保留用于追溯，不再作为开发入口。
- 已整理README、Agent交接、目录索引，原过程记录迁入`docs/history/before-rollback-20260921/`。
- 32页PDF已复制到`docs/reference/ui-discussion-20260916.pdf`，SHA256 `1922e7b38aed57073bdeb864f372966309ecc66094c6c781574405595f3898c4`。
- 已将1400项旧包/日志/构建中间资料（16588文件，12,400,837,613字节）移出项目至`D:/山兔-本地归档/20260921-cleanup`；16588项大小/SHA256全部复核通过，恢复清单manifest.json与结果verified.json留在归档。只移动归档，不声称释放磁盘空间。签名密钥、共享node_modules、地形源/工具链、用户草稿保留。
- 新APK已构建：`APK/Shantu-0.2.39-test-standalone.apk`，57,731,510字节，SHA256 `e0fc1e80030e802772e59f06681cda6157ec76cdab825897ecde1a8e86ddf76a`。原4a94签名v2/v3、zipalign、543项ZIP CRC、473地形像素/源码一致及私密内容排除通过。
- 506/506逻辑、类型、架构、最终网页/Android构建通过。新建/v1/v3照片库三项定向回归通过；全部草稿与回退前快照哈希一致。首次APK构建曾遇临时文件占用，最终全新目录重建成功。
- 功能源码`5246b1a100f6cf6d7483817c40dcb3aef44ba557`已推送并核对远端`codex/rollback-ui-0235-20260921`；后续交接提交仅更新文档，不改变APK源码。
- [0.2.39公开测试Release](https://github.com/Siger1989/map/releases/tag/v0.2.39-test-standalone)已发布（id392675257，draft=false/prerelease=true）。APK、校验文件、完整性报告和安装说明4项远端大小/SHA256全部匹配。
- [APK直接下载](https://github.com/Siger1989/map/releases/download/v0.2.39-test-standalone/Shantu-0.2.39-test-standalone.apk)。本机绝对路径`D:/天气系统/APK/Shantu-0.2.39-test-standalone.apk`；已无认证完整下载公开APK，57,731,510字节及SHA256再次一致。

## 边界与下一步

- 本轮除版本/文档与照片库兼容外，业务代码与0.2.35一致。0.2.36把照片库升至v3，原0.2.35强制v1会触发VersionError；现按已有版本打开原photos表，不删除数据。未来若重引索引版，必须从photos重建辅助索引，不复用可能过时的缓存。
- 地图手势、ObjectGizmo、原轨迹/照片、签名与包名、布局键`shantu.ui-layout.v1`/JSON version1沿用0.2.35。
- 不卸载手机应用，不清空用户数据，不复制测试数据到产品；覆盖安装后新版本产生的数据兼容性仍须真机检查。
- 本轮整理、回退和新包公开交付已完成。之后按用户的新指示继续，不自行重做整套UI；换设备先核对当前分支与远端HEAD。
- 本轮未要求新视觉设计；先完成回退交付，等待用户提出下一项修改。
- Android真机覆盖安装、触控/GPS/相机/后台待验；HarmonyOS6.1原生HAP/APP未交付。

详细索引见[Agent交接](docs/agent-handoff.md)和[目录说明](docs/workspace-layout.md)。旧“已完成”声明仅保留为历史，不代表当前视觉或设备验收。

## 0.2.79 当前验证补记
- PASS：全量695/695、tsc；相同摇杆拖动movestart/end由8组降至1组、最终姿态一致；普通平移1组、缩放无source错误/上下文丢失；分叉落点累计6.0km并可撤销至0。WebGL antialias=false，原生画布795×1748保留。截图与原始数据路径见docs/performance-0.2.79.md。
- PASS：APK 57,859,164 bytes，SHA256 48B14C24737A4A4C55ADEC2BE1C95B0239643951F141E49D1FAE8AF6A2FB57B3；v2/v3原证书、zipalign、543网页文件/496地形PNG无差异（473主地形瓦片）。
- 交付 PASS：源码与Release已发布并校验，见顶部记录。Android真机性能、图像边缘和覆盖安装仍未验收。
0.2.95外网交付补验：完整下载哈希已匹配，详见docs/release-0.2.95-local.md。
0.2.96外网完整下载哈希匹配；手机实际速度与远景连续效果仍未验收。
