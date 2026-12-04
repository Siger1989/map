# 2026-11-09：2D锁定、标记照片和罗盘恢复

本轮用户恢复的范围仅为：2D下摇杆不能自动进入3D；放大标记照片预览；改善“等待罗盘”；加快添加照片。用户明确“先别急着打包，我还要看看”。仍处快速预览阶段，不升版、不生成APK、不提交推送。既有双图性能专项没有自动恢复。

## 原因和改动

- `app/page.tsx`、`modules/mapComparison/MapComparisonHost.tsx`：摇杆原来在俯仰大于0时自动开启地形。现在按已有地形模式约束俯仰；2D下保持0，旋转仍可用，主动切3D才恢复倾斜。双图按钮同步两窗模式，摇杆不再改图层设置。
- `modules/annotations/PinEditor.tsx`、`AnnotationWorkspace.tsx`、`MarkerPhotos.tsx`及对应CSS、`modules/controls/compact.css`：编辑区照片从操作按钮网格分离，单张100×76px、完整包含图像，横向滚动查看多张；摘要照片96×72px。短屏基础字段可滚动，返回固定。原实测图片内容约67×26px。
- `modules/photos/photos.css`：点开预览的图片高度由18dvh/155px提升至32dvh/280px，卡片按可用高度限高，沿用放大查看、编辑、分享和返回。
- `modules/photos/import.ts`：先读取最多256KiB图像头，对可确认尺寸与方向的大图进行有界解码；JPEG/PNG/WebP头不完整或HEIC等未知情况回原解码。保留2560px清晰副本、960px预览、原JPEG编码参数、原文件SHA和EXIF业务信息。缩放沿用原canvas默认双线性采样预算；测试中额外高质量重采样反而较慢，因此未采用。编码后释放临时画布和位图。
- `modules/photos/useMarkerCamera.tsx`：960px预览一完成就显示临时图片及“保存中”，清晰副本和元数据继续处理；真正写入成功后才显示已保存。失败保留预览和重试，已有完整草稿重试不重复处理，成功/替换/卸载释放临时URL。
- `mobile/android/src/com/guanyun/weather/CompassSensor.java`、`modules/position/usePosition.ts`：恢复前台不再先丢弃原生带时间戳读数，传感器注册幂等；前台/页面恢复立即读取。隐藏期间清空显示，超过3秒的旧读数不当作实时方向。Hybrid通过`mobile-native/hybrid/build.gradle.kts`的共享Java源使用此类。没有强制改变默认朝向或在息屏期间持续采集。

## 验收

| 项目 | 结果和证据 |
| --- | --- |
| 主图2D | PASS（本机浏览器）：真实鼠标拖动和键盘End/ArrowUp保持俯仰0，主动3D恢复倾斜，再2D后刷新仍限制为0。 |
| 双图2D | PASS（本机浏览器）：继承2D、主动3D/2D、鼠标拖动和键盘End后保持0。 |
| 照片主图布局 | PASS（本机浏览器）：390×857、360×780、390×480实际截图；缩略图可点击、放大查看和Escape/返回操作完成。 |
| 双图照片 | PASS（本机浏览器）：390/360实际上传和截图，临时预览显示“保存中”，真正完成后替换为可点开的已保存照片。预览先于保存的截图通过暂缓清晰副本回调取得，只证明异步状态正确，不是速度样本。 |
| 照片异步/错误 | PASS：`tests/marker-photo-progress.test.mjs`覆盖提前预览、保存未完成、失败重试复用草稿和URL回收。 |
| 大图方向和尺寸 | PASS：图像头测试覆盖小图不放大、JPEG旋转6/8、PNG eXIf、WebP及未知格式回退；真实浏览器JPEG方向6/8前后均1920×2560，普通图均2560×1920，SHA一致。 |
| 罗盘逻辑 | PASS：Hook测试覆盖立即读取、隐藏清空、过期拒绝和首条新读数不与旧方向混合。Android Java编译、实际传感器、长时间息屏恢复耗时未验证，不能宣称真机秒开。 |
| 定向检查 | 44/44 Node测试、TypeScript与最终移动网页构建通过；diff空白检查通过。网页检查产物只在`.openai/ui1109-web-check/`，没有APK。 |
| 数据恢复 | 专用Playwright配置中只删除本轮两个QA标记及其两张QA照片；最终标记0，未触及用户实际浏览器/手机数据。 |

截图位于`artifacts/screenshots/20261109-*`，原始检查、计时与脚本在本机`.openai/`。主agent实际查看了修改前后、窄屏、矮屏、放大照片、双图保存中/已保存截图。

### 添加速度实测范围

本机Chrome、4032×3024合成JPEG（702279字节）、同一双图场景交错比较。最终源码需用带时间戳的模块URL读取，不能复用浏览器此前缓存的旧模块。最终记录`.openai/photo1109-bench-accepted.log`：首轮旧版1185ms有明显冷态/调度扰动，不纳入稳定比较；后两轮旧版完整处理173/193ms，新版178/182ms，临时预览142/149ms。说明预览更早出现，稳定总处理时间没有显著改善证据；不宣传手机速度百分比。较早的高质量重采样候选曾比旧版慢，已不采用。

这些时间不包含手机相册返回、用户真实大图、Android WebView或存储写入耗时。真实手机待后续用户进入交付阶段用相同照片验证；不得以浏览器结果保证立即显示可靠罗盘或手机照片秒存。

## 配置、差异和下一步

- 工作目录`D:\天气系统`，分支`codex/tianditu-loading-20261027`；开工已有`TrackDrawing.tsx`和`drawing-commit-handoff.test.mjs`修改及未跟踪附件等，均不纳入本轮改动。
- 本机`npm run dev:apk-preview`已启动，私有Key与39源种子文件存在性核对通过，未打印凭据。API另在3108启动。预览入口`http://127.0.0.1:9174/phone-preview.html`保持Find X8比例和禁止网页全屏。
- 此次预览为当前React源码的浏览器验证，用户手机当前安装版本未核对；不冒称已和手机/原生地图渲染对齐。本轮出现地形/网络502及定位不可用提示，这些不记作已解决，也不将其归因手机版本。
- 新增检查文件：`tests/photo-import.test.mjs`、`tests/marker-photo-progress.test.mjs`；扩充`tests/use-position-retry.test.mjs`。无功能删除，不改变照片持久化格式、图源配置、路线/记录和用户签名。
- 服务器/账号为可行性讨论：寻宠本地记录有CloudBase环境，但当前月费29.9套餐、有效期及App接入权限未实查；未登录/修改或复用寻宠云端数据。山兔账号、好友、坐标分享尚未开发；确定要做时先确认本项目四项规则中的具体增量。
- 下一步继续用户预览反馈；新APK、原生传感器与手机照片性能验收待明确交付，不自动发布。

参考：[Android传感器生命周期](https://developer.android.com/reference/android/hardware/SensorManager)、[CloudBase身份认证](https://cloudbase.cloud.tencent.com/products/auth)。
