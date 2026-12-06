# 山兔接手交接

核对日期为 2026 年 12 月 6 日。先读本页，再读[当前状态](CURRENT_STATE.md)和[项目协作规则](AGENTS.md)。按工作范围查阅[项目四项规则](docs/project-rules.md)和[历史交接](docs/agent-handoff.md)。

> [!IMPORTANT]
> 远端仓库 [Siger1989/map](https://github.com/Siger1989/map) 是**公开仓库**。天地图 Key、社交云地址、签名私钥、恢复码和含私人配置的 APK 都不能提交，也不能上传到 Release。私人 APK 仅存放在本机 `.openai/finalNNN-neo/`（或主开发机 `D:/天气系统/APK/`），均由 `.gitignore` 忽略。

## 1. 工作目录和版本

| 项目 | 当前状态 |
| --- | --- |
| 实际开发目录 | 本机 `D:/山兔地图`（原主开发机 `D:/ShantuEngineResearch/old-engine-20261105`），共用分支 `codex/old-engine-tilt-dual-20261105` |
| 分支 | `codex/old-engine-tilt-dual-20261105`，推送到 `origin`（Siger1989/map）。不是 `main`。 |
| 交付目录 | 本机 `D:/山兔地图/.openai/final251-neo/`（历史主开发机另有一份归档在 `D:/天气系统/APK/`） |
| 最新私人安装包 | `.openai/final251-neo/Shantu-0.2.251-oldengine-neo.apk`，版本 `0.2.251-neo`，构建号 258，包名 `com.shantu.oldengine`，应用名「山兔·优化」 |
| 安装包校验 | 166,075,144 字节，SHA-256 `ae0781561340695df424f4faf9aca8e3a06065a0d0833a851118b2aa73382e77`。原签名（证书 SHA-256 `4a941b9d…6f9f`）、16 KiB 对齐、私人天地图配置及 39 项私有图源一致、8 份原生 `.so` 一致、1,979 项 `assets/` 一致；已通过无线 ADB `192.168.0.203:33155` 保留数据覆盖安装到用户 OPPO `PKJ110`。 |
| 源码与 APK 的关系 | 本次推送的源码就是 `0.2.251-neo`（构建号 258）的完整构建源码，没有超出 APK 的未打包功能。 |

开工先执行 `git status --short --branch`。工作树里有几项**不属于本项目提交**的未跟踪内容，提交时不要 `git add -A`：`.agents/`（技能文件）、`.stitch/`（Stitch 设计稿元数据）、`tests/jilin1-source-preparation.test.mjs`（旧的吉林一号试验）。

## 2. 技术路线（2026-10-28 用户批准，仍然有效）

- 界面和业务：React / TypeScript / CSS（`app/`、`modules/`）。
- 安卓：`mobile-native` 的 `:hybrid` 模块。地图用 WorldWind 原生渲染，WebView 只承载 React 界面，叠在地图上方。
- 定位、轨迹记录、通知、文件、分享：原生系统服务，Java 源码在 `mobile/android/src/com/guanyun/weather/`，hybrid 专用的 Kotlin/Java 在 `mobile-native/hybrid/src/main/java/com/guanyun/weather/`，清单在 `mobile-native/hybrid/src/main/AndroidManifest.xml`。
- 启动 Activity 是 `NativeReactActivity.kt`，它继承 `MainActivity.java`。
- `mobile-native/app/src/main/java/com/shantu/nativeapp/recording/` 下还有一套纯原生重写的记录代码（`recording-v1.json`），**不在当前 APK 里使用**，不要和 hybrid 的记录栈混淆。
- 本机浏览器预览用 MapLibre 渲染地图，只能验证界面和交互；地图渲染效果（发光线、箭头等）要在 MuMu 或真机上看。

## 3. 最近几轮做了什么（0.2.247 → 0.2.251）

详细版本记录见 [CURRENT_STATE.md](CURRENT_STATE.md)。下面是接手时最需要知道的部分。

### 0.2.251（12-06）跨品牌防冻结指引与冻结自愈

起因：实机 ADB 排查用户 OPPO `PKJ110`（Android 17 / ColorOS `V17.0.0`，原装 `0.2.250-neo`）16:30–17:25 记录断档，确认 `pid=16742` 全程未崩溃（`exit-info` 0 次退出）、前台服务持续运行，但退后台约 2 分钟后（`16:32:25–17:02:22`）被 ColorOS Hans 墓碑列入黑名单冻结，系统停用 GPS（`Gps Stop`）并阻碍 `Shantu:Recording` 唤醒锁续约，而旧看门狗只判 `activeSessionId` 非空导致假死未唤醒。

| 改动 | 位置 |
| --- | --- |
| 90 秒心跳 / 180 秒无定位冻结检测、自动重绑 GPS/Network 监听与唤醒锁、写质量提示并弹窗告警；正常 `pause`/`finish`/`clear` 取消看门狗闹钟 | [RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java)、[RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java)、[RecordingPreferences.java](mobile/android/src/com/guanyun/weather/RecordingPreferences.java)、[NativeBridge.java](mobile/android/src/com/guanyun/weather/NativeBridge.java) |
| 跨品牌后台防冻结与自启动路由（OPPO/一加/真我、小米/红米、华为/荣耀、vivo/iQOO、三星、魅族及通用系统），`isLaunchable` 校验导出和权限后再按优先级跳转（ColorOS 17 受签名权限保护页自动回退至应用详情页并 Toast 提示操作路径） | [OemBackgroundKeepalive.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/OemBackgroundKeepalive.kt)、[RecordingSystemBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/RecordingSystemBridge.kt)、[AndroidManifest.xml](mobile-native/hybrid/src/main/AndroidManifest.xml) |
| 前端显示品牌防冻结文字提示、「开始/继续」前门禁项及「后台记录与快捷按钮」直达入口；检测到系统后台冻结后清除已确认标记以便再次提示 | [recordingSystem.ts](modules/outdoor/recordingSystem.ts)、[RecordingPermissionPrompt.tsx](modules/outdoor/RecordingPermissionPrompt.tsx)、[useRecordingPermissionGate.ts](modules/outdoor/useRecordingPermissionGate.ts)、[RecordingSystemSettings.tsx](modules/outdoor/RecordingSystemSettings.tsx)、[neoTheme.css](modules/appearance/neoTheme.css) |
| 补充冻结恢复、`OemBackgroundKeepalive` 与前端门禁测试（Robolectric 13/13 与 Node 记录套件全通过） | [RecordingRecoveryTest.kt](mobile-native/hybrid/src/test/java/com/guanyun/weather/RecordingRecoveryTest.kt)、[OemBackgroundKeepaliveTest.kt](mobile-native/hybrid/src/test/java/com/guanyun/weather/OemBackgroundKeepaliveTest.kt)、[recording-system.test.mjs](tests/recording-system.test.mjs)、[recording-permission-gate.test.mjs](tests/recording-permission-gate.test.mjs) |

### 0.2.250（12-06）轨迹记录可靠性 + 权限提示

起因：朋友户外记录全是长直线，暂停键下一直显示「记录错误」。

| 改动 | 位置 |
| --- | --- |
| 默认精度门槛 5 米 → 30 米；老用户存的旧默认值 5 会自动迁移成 30（只迁移一次，标记 `default-accuracy-v2`） | [RecordingPreferences.java](mobile/android/src/com/guanyun/weather/RecordingPreferences.java)、[recordingPreferences.ts](modules/outdoor/recordingPreferences.ts)、[RecordingPrecision.tsx](modules/outdoor/RecordingPrecision.tsx) |
| 线**永远连续**：断档不分段，只有手动暂停→继续才新开一段（用户明确要求，不要加按时间/距离自动分段） | [RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java) |
| 优先 GPS：GPS 点在 20 秒内被接受过，就忽略网络定位点；GPS 断了网络定位补位 | `RecordingStore.add`（`lastGpsAcceptedAt`） |
| 晚到的定位点超时从 20 秒放宽到 120 秒 | `RecordingStore.add`、`RecordingService.observeMotion`、[recording.ts](modules/outdoor/recording.ts) |
| 静止抖动：移动门槛取 `max(采样距离, min(15, ceil(误差×0.5)))` | `RecordingStore.add`、`recording.ts` |
| 「误差太大没记」「已自动恢复」改为快照里单独的 `quality` 字段，界面显示为灰色状态文字，不再触发红色「记录错误」 | `RecordingStore.snapshot/materializeSnapshot`、[nativeRecordingSnapshot.ts](modules/outdoor/nativeRecordingSnapshot.ts)、[useRecording.ts](modules/outdoor/useRecording.ts) |
| 超过 2 分钟没有新定位点，显示灰色提示（刚继续记录时不计暂停时间） | [recordingStale.ts](modules/outdoor/recordingStale.ts)、`useRecording.ts` |
| 后台看门狗：AlarmManager 每 5 分钟检查一次，服务不在就尝试拉起；拉不起来弹高优先级通知「轨迹记录被系统中断」（通知 id 52，渠道 `trip-recording-alert`）。重启/更新后只弹通知提醒，不自启前台服务 | [RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java) |
| 清单新增 `ACCESS_BACKGROUND_LOCATION`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`，注册看门狗接收器（`BOOT_COMPLETED`、`MY_PACKAGE_REPLACED`） | [AndroidManifest.xml](mobile-native/hybrid/src/main/AndroidManifest.xml) |
| 权限检测桥新增 `backgroundLocation`；「关闭电池优化」直接弹系统对话框；新增「后台定位」跳转 | [RecordingSystemBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/RecordingSystemBridge.kt)、[recordingSystem.ts](modules/outdoor/recordingSystem.ts) |
| 权限不足提示：记录面板顶部常驻提醒 + 点「开始/继续」时先弹清单（精确定位、系统定位、通知、电池优化、后台定位始终允许、后台运行限制）。精确定位和系统定位缺失每次都提示，其他同一次打开只提示一次 | [useRecordingPermissionGate.ts](modules/outdoor/useRecordingPermissionGate.ts)、[RecordingPermissionPrompt.tsx](modules/outdoor/RecordingPermissionPrompt.tsx)、[RecordingPanel.tsx](modules/outdoor/RecordingPanel.tsx)、[RecordingQuickAction.tsx](modules/outdoor/RecordingQuickAction.tsx)、[RecordingSystemSettings.tsx](modules/outdoor/RecordingSystemSettings.tsx) |

### 0.2.249（12-04）导航 HUD 与路线卡片

- 导航头部去掉无动画的伪滑块，改为单个中性按钮「第一人称 / 切回俯视」，不用激活色黄色（[GuidanceCard.tsx](modules/guidance/GuidanceCard.tsx)、[guidance.css](modules/guidance/guidance.css)）。
- 折叠和展开的导航卡片顶部都显示指北刻度条。
- 「锁定 隐藏UI」：俯视时左上角显示「方向刻度 + 实时/均速」；第一人称时保留顶部渐透驾驶舱条不变；两种模式右侧「标记」按钮都保留（[app/page.tsx](app/page.tsx)、[homeMap.css](modules/controls/homeMap.css)、[focusLockMotion.css](modules/controls/focusLockMotion.css)、[guidanceProgress.css](modules/guidance/guidanceProgress.css)）。
- 路线规划「我的位置」允许直接用 IP 估算坐标，名称标「当前位置（IP估算）」。实时导航的 GPS 校验（`planningFix`）没有放宽。
- 路线结果卡片压缩并可折叠：展开约 300px，折叠约 134px（[RouteResultSummary.tsx](modules/navigation/RouteResultSummary.tsx)）。

### 0.2.248（12-04）连续发光路线与导航界面

- 安卓路线改为单次 GPU 绘制的连续径向发光：新增 [NativeGlowLineProgram.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeGlowLineProgram.kt)（继承 WorldWind `TriangleShaderProgram`，`NativeGlowPath` 设 `isDynamic = true` 避免污染普通图形批次），[NativeBridgeOverlayRenderer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeBridgeOverlayRenderer.kt) 改用它，箭头改为贝塞尔弧线 + 模糊发光。
- 节点处断线修复：[departure.ts](modules/guidance/departure.ts) 端点桥接，[routes.ts](modules/map/native/routes.ts) 合并相邻同状态路段。
- 「开始导航时同步记录轨迹（默认关闭）」开关挪到记录主面板（默认仍为关）。

### 0.2.247 及更早

见 [CURRENT_STATE.md](CURRENT_STATE.md)。0.2.242–0.2.246 的改动集中在标记浮卡、选中动画和第一人称驾驶舱（Option B），每版的 SHA-256 已列在当前状态里。

## 4. 如何复现、构建与验收

### 本机预览

~~~powershell
# 终端 1 · 轻量 API（地形瓦片等）
$env:SHANTU_LAYOUT_ROOT='D:\ShantuEngineResearch\old-engine-20261105'; $env:SHANTU_SERVER_LIBRARY='1'; $env:SHANTU_NO_OPEN='1'
node .openai/web-layout-api/server.mjs          # 127.0.0.1:3108

# 终端 2 · 手机预览（读取本机已有的天地图 Key，不打印）
npm run dev:apk-preview                          # http://127.0.0.1:9174/phone-preview.html
~~~

预览手机框为 390×857（OPPO Find X8 比例）。浏览器里没有安卓桥接，所以权限提示、电池优化等原生功能不会出现，要在 MuMu 或真机上看。

### 检查命令

~~~powershell
npx tsc --noEmit --pretty false
# 记录相关（46 项，0.2.250 时全部通过）
node --experimental-strip-types --test tests/recording-accuracy.test.mjs tests/native-recording-snapshot.test.mjs tests/use-recording-browser.test.mjs tests/modular-outdoor.test.mjs tests/outdoor.test.mjs tests/position-follow.test.mjs tests/recorded-details.test.mjs tests/native-track-archive-storage.test.mjs tests/mac-recording-config-hooks.test.mjs tests/recording-system.test.mjs tests/recording-permission-gate.test.mjs tests/navigation-card.test.mjs tests/forward-navigation-ui.test.mjs
# 导航与路线
node --experimental-strip-types --test tests/navigation-route-summary.test.mjs tests/route-removal-control.test.mjs tests/guidance-reroute-hook.test.mjs tests/search-quick-navigation-hook.test.mjs tests/navigation-cue-layer.test.mjs
~~~

### 打私人 APK

构建脚本在本机 `.openai/`（Git 不管理该目录），公开可读的副本放在 [scripts/release/](scripts/release/)。

1. 改 [config/product.ts](config/product.ts) 的 `APP_VERSION` 和 `APP_VERSION_CODE`（每次 +1）。**不要用 PowerShell 的 `Get-Content`/`Set-Content` 改这个文件**：PS 5.1 会把中文按 GBK 读坏，0.2.250 第一次打包就因此失败。用编辑器或 UTF-8 方式写。
2. 复制上一版的 `.openai/buildNNN-neo.ps1` 和 `.openai/verifyNNN.py`，改版本号、`$prior`（上一版 APK）、产物目录和日志名；在 `verify` 里加上本版新功能的 JS/CSS/DEX 标记。
3. 运行 `powershell -ExecutionPolicy Bypass -File .openai/build250-neo.ps1`（约 5–10 分钟）：先 `vite build --mode native-hybrid`，再 Gradle `:hybrid:assembleOptimized -PisolatedOldEngine=true -PbuildStage=D:/ShantuNativeTools/candidate-stage-214 --offline`，最后用 verify 脚本核对签名、对齐、天地图、Web 资源和原生库。
4. 社交云地址从 `.env.local` 的 `VITE_SHANTU_SOCIAL_API_URL` 读取，脚本不打印它。
5. 产物在 `.openai/finalNNN-neo/`，校验通过后复制到 `D:/天气系统/APK/`，再用 `Get-FileHash` 核对一次。

工具链：
- 当前开发机（`D:/山兔地图`）：JDK 17 `D:/GodotAndroid/jdk-17`，Android SDK `D:/GodotAndroid/android-sdk`，预编译 `cadJni` 位于 `D:/ShantuNativeTools/mobile-native-build`，Gradle `9.5.0` Wrapper（需走本地代理时设 `-Dhttp.proxyHost`/`-Dhttps.proxyHost`）；若重跑 `mobile-native/worldwind-labels/build.py`，需确保 Gradle 缓存已有 `org.jetbrains:annotations:26.1.0` JAR；跑 Android Robolectric 单测需用临时 `-I` init 脚本排除既有的 `NativeBridgeCameraScaleTest.kt` 编译错误。
- 原主开发机（`D:/ShantuEngineResearch/old-engine-20261105`）：JDK 17 `D:/GodotAndroid/jdk-17-portable/jdk-17.0.19+10`，SDK `D:/GodotAndroid/sdk`，Gradle `D:/ShantuNativeTools/gradle-9.5.0`，`GRADLE_USER_HOME=D:/ShantuNativeTools/.gradle`，`-PbuildStage=D:/ShantuNativeTools/candidate-stage-214`。

### MuMu 模拟器

`D:/GodotAndroid/sdk/platform-tools/adb.exe -s 127.0.0.1:16384`，横屏 1600×900。常用坐标：底栏 `记录 (440,858)`、`路线 (620,858)`、`画线 (800,858)`、`收藏 (980,858)`、`工具 (1160,858)`；右上 `图层 (1555,75)`。截图用 `adb shell screencap -p` 后 `adb pull`。0.2.250 已装在 MuMu 上，并已允许电池优化豁免。

## 5. 未验证和已知问题

| 项目 | 状态 |
| --- | --- |
| 户外真机长时间记录与 ColorOS 17 跳转实测 | **未验证**。`0.2.251-neo`（构建号 258）已通过无线 ADB `adb install -r` 覆盖安装到用户 OPPO `PKJ110`，重点待用户实测：点击“防冻结保护 / 自启动”跳转及说明是否顺畅、息屏退后台长距离记录不再被 Hans 冻结断档、被冻结时是否能触发提示与重绑自愈。 |
| 原生记录单元测试 | `RecordingRecoveryTest.kt`（10/10）与 `OemBackgroundKeepaliveTest.kt`（3/3）已在本机通过；`mobile-native/hybrid/src/test/java/com/shantu/nativeapp/hybrid/NativeBridgeCameraScaleTest.kt:48` 仍有既有编译错误（引用不存在的 `setTerrainExaggeration`），本次通过临时 `-I` init 脚本排除该文件运行单测，未改原文件。 |
| 后台恢复能力的上限 | Android 12+ 与各厂商省电/墓碑机制仍受系统策略约束；App 已增加品牌自启动/耗电跳转与 90s/180s 冻结检测自愈，但若用户在系统里仍禁止后台活动，彻底免杀仍需手动开启「允许后台高耗电 / 完全允许后台行为 / 自启动」。 |
| 站立时轨迹 | 门槛放宽后静止时会有少量抖动点，已用移动门槛缓解。 |
| 网页版（无安卓桥接）记录 | 只做了最小同步（120 秒、防抖规则），切后台会暂停；APK 不走这条路径。 |
| 发光路线和导航界面 | 已在 MuMu 截图核对（0.2.248），真机效果待用户确认。 |

## 6. 下一位 agent 的优先事项

1. 跟进用户 OPPO `PKJ110` 实测 `0.2.251-neo` 的户外后台记录和 ColorOS 17 防冻结页面跳转反馈；若跳转某页仍失效或冻结再次出现，通过无线 ADB 检查 `RecordingService` logcat、`RecordingPreferences` 状态及 Hans 日志。
2. 择机修复既有 `NativeBridgeCameraScaleTest.kt:48` 的编译错误，使 `:hybrid:testDebugUnitTest` 无需 `-I` 排除即可直接全量运行。
3. 若极端机型仍杀主进程或长期冻结主 WebView 线程，进一步评估把 `RecordingService` 拆到独立 `:recording` 进程（需同步改造 `RecordingStore` 静态内存缓存与跨进程状态读取）。
4. 每轮改完：按项目规则更新 [CURRENT_STATE.md](CURRENT_STATE.md)、[HANDOFF.md](HANDOFF.md) 与 [docs/agent-handoff.md](docs/agent-handoff.md)，提交并推送到 `codex/old-engine-tilt-dual-20261105`；快速视觉阶段不打包，用户说「打包」再出包。

## 7. 从哪里改

| 任务 | 入口 |
| --- | --- |
| 首页、地图和界面模块 | [app/page.tsx](app/page.tsx)、[模块架构](docs/architecture.md)、[UI 标准](docs/ui-standard.md)、[UI 验收](docs/ui-quality-gate.md) |
| 轨迹记录（原生） | [RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java)、[RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java)、[RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[RecordingPreferences.java](mobile/android/src/com/guanyun/weather/RecordingPreferences.java)、[OemBackgroundKeepalive.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/OemBackgroundKeepalive.kt)、[RecordingSystemBridge.kt](mobile-native/hybrid/src/main/java/com/guanyun/weather/RecordingSystemBridge.kt) |
| 轨迹记录（界面） | [useRecording.ts](modules/outdoor/useRecording.ts)、[RecordingPanel.tsx](modules/outdoor/RecordingPanel.tsx)、[RecordingQuickAction.tsx](modules/outdoor/RecordingQuickAction.tsx)、[recordingSystem.ts](modules/outdoor/recordingSystem.ts)、[RecordingPermissionPrompt.tsx](modules/outdoor/RecordingPermissionPrompt.tsx)、[RecordingSystemSettings.tsx](modules/outdoor/RecordingSystemSettings.tsx)、[recording.ts](modules/outdoor/recording.ts) |
| 导航卡片、驾驶舱、锁定隐藏 | [GuidanceCard.tsx](modules/guidance/GuidanceCard.tsx)、[guidance.css](modules/guidance/guidance.css)、[neoTheme.css](modules/appearance/neoTheme.css)、[homeMap.css](modules/controls/homeMap.css) |
| 安卓路线发光与箭头 | [NativeGlowLineProgram.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeGlowLineProgram.kt)、[NativeBridgeOverlayRenderer.kt](mobile-native/app/src/main/java/com/shantu/nativeapp/hybrid/NativeBridgeOverlayRenderer.kt) |
| 路线规划与结果卡片 | [RoutePanel.tsx](modules/navigation/RoutePanel.tsx)、[RouteResultSummary.tsx](modules/navigation/RouteResultSummary.tsx) |
| 好友、队伍、聊天、通知、恢复 | [teammates.tsx](modules/social/teammates.tsx)、[FriendsPanel.tsx](modules/social/FriendsPanel.tsx)、[client.ts](modules/social/client.ts)、[SocialNotifications.java](mobile-native/hybrid/src/main/java/com/guanyun/weather/SocialNotifications.java) |
| 云端函数 | [uniCloud 说明](uniCloud-alipay/README.md)、[服务实现](uniCloud-alipay/cloudfunctions/shantu-team-social/index.js) |

## 8. 社交功能约定（沿用 0.2.237）

- 好友和队伍从地图首页进入。队伍聊天及同队非好友私聊校验当前队伍成员。
- 队内共享默认关，关闭或退队时云端撤销；共享位置最多在采样后 4 小时内可见。
- 上传只接收合格的 GPS；网络定位精度圈只在本机显示。
- 设备身份恢复在「好友 → 账号恢复与备份」，需要原恢复码和原好友码。
- 支付宝云测试空间的活动函数为 `shantu-team-social`，HTTP 路径 `/shantu-social`。本机部署资料在 `D:/ShantuNativeTools/shantu-social-cloud`。

对公众开放前的身份核验、APP 备案、地图审核及资质问题，见本机 `D:/天气系统/山兔-中国大陆运营合规核对-20261130.md`。当前只交付安卓私人测试包，鸿蒙状态见 [鸿蒙说明](docs/harmonyos-6.1-install.md)。
