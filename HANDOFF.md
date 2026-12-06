# 山兔接手交接

核对日期为 2026 年 12 月 6 日。先读本页，再读[当前状态](CURRENT_STATE.md)和[项目协作规则](AGENTS.md)。按工作范围查阅[项目四项规则](docs/project-rules.md)和[历史交接](docs/agent-handoff.md)。

> [!IMPORTANT]
> 远端仓库 [Siger1989/map](https://github.com/Siger1989/map) 是**公开仓库**。天地图 Key、社交云地址、签名私钥、恢复码和含私人配置的 APK 都不能提交，也不能上传到 Release。私人 APK 只放在本机 `D:/天气系统/APK/`。

## 1. 工作目录和版本

| 项目 | 当前状态 |
| --- | --- |
| 实际开发目录 | `D:/ShantuEngineResearch/old-engine-20261105`（所有源码改动都在这里） |
| 分支 | `codex/old-engine-tilt-dual-20261105`，推送到 `origin`（Siger1989/map）。不是 `main`。 |
| 交付目录 | `D:/天气系统/APK/`：只复制已校验的私人 APK 和 `.sha256`。`D:/天气系统` 的源码不要改，它停在旧分支 `codex/tianditu-loading-20261027`。 |
| 最新私人安装包 | `D:/天气系统/APK/Shantu-0.2.250-oldengine-neo.apk`，版本 `0.2.250-neo`，构建号 257，包名 `com.shantu.oldengine`，应用名「山兔·优化」 |
| 安装包校验 | 166,073,996 字节，SHA-256 `d146b6a9e3a78841850d3790b91e76ac02c2aa14242b90a4911ba3904094ca87`。原签名（证书 SHA-256 `4a941b9d…6f9f`）、16 KiB 对齐、私人天地图配置一致、无 Earthdata、8 份原生 `.so` 一致、1,957 份网页资源一致。 |
| 源码与 APK 的关系 | 本次推送的源码就是 0.2.250 的构建源码，没有超出 APK 的未打包功能。 |

开工先执行 `git status --short --branch`。工作树里有几项**不属于本项目提交**的未跟踪内容，提交时不要 `git add -A`：`.agents/`（技能文件）、`.stitch/`（Stitch 设计稿元数据）、`tests/jilin1-source-preparation.test.mjs`（旧的吉林一号试验）。

## 2. 技术路线（2026-10-28 用户批准，仍然有效）

- 界面和业务：React / TypeScript / CSS（`app/`、`modules/`）。
- 安卓：`mobile-native` 的 `:hybrid` 模块。地图用 WorldWind 原生渲染，WebView 只承载 React 界面，叠在地图上方。
- 定位、轨迹记录、通知、文件、分享：原生系统服务，Java 源码在 `mobile/android/src/com/guanyun/weather/`，hybrid 专用的 Kotlin/Java 在 `mobile-native/hybrid/src/main/java/com/guanyun/weather/`，清单在 `mobile-native/hybrid/src/main/AndroidManifest.xml`。
- 启动 Activity 是 `NativeReactActivity.kt`，它继承 `MainActivity.java`。
- `mobile-native/app/src/main/java/com/shantu/nativeapp/recording/` 下还有一套纯原生重写的记录代码（`recording-v1.json`），**不在当前 APK 里使用**，不要和 hybrid 的记录栈混淆。
- 本机浏览器预览用 MapLibre 渲染地图，只能验证界面和交互；地图渲染效果（发光线、箭头等）要在 MuMu 或真机上看。

## 3. 最近几轮做了什么（0.2.247 → 0.2.250）

详细版本记录见 [CURRENT_STATE.md](CURRENT_STATE.md)。下面是接手时最需要知道的部分。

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

工具链：JDK 17 `D:/GodotAndroid/jdk-17-portable/jdk-17.0.19+10`，SDK `D:/GodotAndroid/sdk`，Gradle `D:/ShantuNativeTools/gradle-9.5.0`，`GRADLE_USER_HOME=D:/ShantuNativeTools/.gradle`。

### MuMu 模拟器

`D:/GodotAndroid/sdk/platform-tools/adb.exe -s 127.0.0.1:16384`，横屏 1600×900。常用坐标：底栏 `记录 (440,858)`、`路线 (620,858)`、`画线 (800,858)`、`收藏 (980,858)`、`工具 (1160,858)`；右上 `图层 (1555,75)`。截图用 `adb shell screencap -p` 后 `adb pull`。0.2.250 已装在 MuMu 上，并已允许电池优化豁免。

## 5. 未验证和已知问题

| 项目 | 状态 |
| --- | --- |
| 户外真机长时间记录 | **未验证**。0.2.250 交给用户朋友实测，重点看：线是否连续、红色「记录错误」是否消失、锁屏被杀后是否收到中断通知并能续上。 |
| 原生记录单元测试 | `RecordingRecoveryTest.kt` 已补用例并能编译，但 `:hybrid:testDebugUnitTest` 被另一个测试文件 `mobile-native/hybrid/src/test/java/com/shantu/nativeapp/hybrid/NativeBridgeCameraScaleTest.kt:48` 卡住（引用不存在的 `setTerrainExaggeration`），所以没跑起来。先修这个测试文件再跑。 |
| 后台恢复能力的上限 | Android 12+ 从后台拉起定位前台服务受限：需要关闭电池优化，最好再选「后台定位始终允许」。华为、小米、OPPO 等还要在手机管家允许「后台活动/自启动」，这一项 App 检测不到。服务被杀期间没有点，恢复后仍会连成一段直线（用户要求线连续）。 |
| 站立时轨迹 | 门槛放宽后静止时会有少量抖动点，已用移动门槛缓解。 |
| 网页版（无安卓桥接）记录 | 只做了最小同步（120 秒、防抖规则），切后台会暂停；APK 不走这条路径。 |
| 发光路线和导航界面 | 已在 MuMu 截图核对（0.2.248），真机效果待用户确认。 |

## 6. 下一位 agent 的优先事项

1. 等用户朋友反馈 0.2.250 的户外记录结果。若仍有长直线，先让对方打开记录面板截图完整状态文字，区分「精度不够」「系统杀后台」「权限不足」三种情况。
2. 修好 `NativeBridgeCameraScaleTest.kt` 的编译错误，再跑 `RecordingRecoveryTest`。
3. 若用户要求，进一步考虑把记录服务拆到独立进程，避免 WebView + WorldWind 主进程被系统回收时连带杀掉记录（需要改 `RecordingStore` 的静态缓存与跨进程读取，风险较大）。
4. 每轮改完：按项目规则更新 [CURRENT_STATE.md](CURRENT_STATE.md)，提交并推送到本分支；快速视觉阶段不打包，用户说「打包」再出包。

## 7. 从哪里改

| 任务 | 入口 |
| --- | --- |
| 首页、地图和界面模块 | [app/page.tsx](app/page.tsx)、[模块架构](docs/architecture.md)、[UI 标准](docs/ui-standard.md)、[UI 验收](docs/ui-quality-gate.md) |
| 轨迹记录（原生） | [RecordingService.java](mobile/android/src/com/guanyun/weather/RecordingService.java)、[RecordingStore.java](mobile/android/src/com/guanyun/weather/RecordingStore.java)、[RecordingWatchdog.java](mobile/android/src/com/guanyun/weather/RecordingWatchdog.java)、[SamplingPreferences.java](mobile/android/src/com/guanyun/weather/SamplingPreferences.java) |
| 轨迹记录（界面） | [useRecording.ts](modules/outdoor/useRecording.ts)、[RecordingPanel.tsx](modules/outdoor/RecordingPanel.tsx)、[RecordingQuickAction.tsx](modules/outdoor/RecordingQuickAction.tsx)、[recording.ts](modules/outdoor/recording.ts) |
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
