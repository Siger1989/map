# 2026-11-09 路线节点与浮窗快速预览

用户反馈来自手机已安装的山兔：路线节点难点选，同一路线点选后的绿色亮度不同，暗点不能拖动；同时要求浮窗向内移动、规范布局，并移除户外等高线/3D组合入口。手机当前实际版本未核实。本轮只修改源码和本机私人预览，不升版、不生成安装APK、不安装、不提交推送。既有性能专项不自动恢复。

## 原因与修改

- 原生GPU精确命中编辑中的线条后直接返回，跳过附近节点44 CSS px范围补选。现在仅对当前可编辑路线的线条继续查询同路线节点，精确标记/照片/其它路线等仍保持优先级。
- 点击和拖动原先分别取候选，密集节点可能选到不同点。现在共享最近节点排序，使用实际地形帧投影，距离相同时稳定排序；不以海拔0的投影替代地形节点投影。
- 浏览路线的线段定位点与真实编辑节点是两种状态，过去可同时残留，造成高亮与可拖动状态不一致。进入编辑时把恰好位于真实顶点的浏览选择转为节点；点线段、点节点、框选、添加、撤销和清空同步互斥状态。线段位置明确提示“点＋添加可拖动节点”，真实节点提示“可拖动调整”。此为源码发现的缺陷，不认定已在用户手机复现其全部现象。
- 原拖动尾部600ms保护也阻止下一次独立点击。新手势DOWN立即恢复响应，上一手势尾部仍由时限和原生手势身份拦截。
- 浮窗共用左右16px安全边距。路线编辑内操作36px、返回/保存44px；宽度最多300px、高度最多200px，避开右侧摇杆；双图进一步保留摇杆空间。主图标记、照片、路线摘要、规划及图层入口一并沿用安全边距，未宣称其它页面全部视觉验收。
- 删除 `LayerPresets.tsx` 及主/双图插槽，移除“看清地形”一键开启terrain+contours的组合。独立2D/3D及等高线开关保留；先前2D摇杆锁定修改保留。

## 文件范围

选择与交互：`app/page.tsx`、`modules/map/FeatureDragBridge.ts`、`modules/map/native/{NativeTerrainMap.tsx,interaction.ts,tapSemantics.ts}`、`modules/tracks/TrackLayer.ts`、原生 `NativePickTouchTarget.kt` / `NativeReactMapHost.kt`。

浮窗与图层：`modules/tracks/{RouteViews.tsx,routeWindows.css}`、`modules/controls/{homeMap.css,outdoorSurfaces.css,outdoorTheme.css,layerWindow.css,LayerPanel.tsx,LayerWindow.tsx}`、`modules/mapComparison/{mapComparison.css,ComparisonLayerWindow.tsx}`。相关测试随改动更新，旧测试补齐真实Map接口mock，保留断言。

用户既有 `TrackDrawing.tsx` / `drawing-commit-handoff.test.mjs`、数据、私人Key、历史APK和其它工作区产物保留。本轮不调整几何数据格式、历史兼容或路线存储协议。

## 定向验证

| 项目 | 结果 | 边界 |
| --- | --- | --- |
| 路线相关Node检查 | PASS，98/98 | 会话、反馈、UI/键盘、可见节点移动/预览、选择编辑、节点拾取、原生tap/gesture及图层入口 |
| Kotlin编译与原生拾取测试 | PASS，6/6 | Robolectric SDK35，`:hybrid:testDebugUnitTest`，隔离D盘buildStage，跳过无关CAD JNI；不是实机GPU命中或安装验收 |
| TypeScript、移动网页构建 | PASS | 最终源码，`apk-preview`私人配置；没有生成应用安装APK |
| 主图编辑交互 | 浏览器PASS | 真实点击顶点→线段→添加节点→拖动→撤销→重选；新增/删除/撤销、备注/样式页及返回 |
| 主图布局 | 浏览器PASS | 390×857、360×780、390×480；左边距16px、卡高不超200px、操作不低于36px；390实测294×198px、底距72px、8px外圆角、返回/保存44×44px；最终截图主agent实际查看 |
| 双图布局 | 浏览器PASS | 390×857、360×780；左边距16px、无按钮文字裁切、卡片避开摇杆；最终截图主agent实际查看 |
| 手机暗点、密集节点和连续拖动 | 未验证 | 用户已确认发生在已安装APK，本轮不更新手机，不称手机已修好 |
| 全部地图/平台能力 | 未验证 | 浏览器部分DEM/IP定位请求失败，不以此证明真实GPS、原生地图/照片/传感器或网络覆盖 |

预览隔离Chrome profile，仅用 `qa-route-edit-1109` / `qa-route-line-1109` 两条模拟路线，不冒充GPS。完成后按ID清理，2→0条；不清空用户存档。主图实际展开“说明与来源”，无“看清地形”组合。Vite曾断开，重启后重新打开页面并重做最终交互和截图，早期缓存页面不作为最终源码证据。独立API3108已恢复，Logo请求200；9174私人预览保持运行，最终恢复 `phone-preview.html` 的390×857.006px手机框，禁止网页全屏。API恢复不补算先前失败的DEM/IP请求为PASS。

截图：`artifacts/screenshots/20261109-route-editor-{390x857,360x780,390x480}.png`、`20261109-route-comparison-{390x857,360x780}.png`、`20261109-route-line-location.png`、`20261109-route-line-promoted-moved.png`、`20261109-route-node-notes.png`、`20261109-route-style.png`。本机日志：`.openai/route1109-{all-verified,types-verified,build-verified,native-tests-verified}.log`。

下一步由用户继续看预览；明确进入交付后再用同一私人天地图配置出候选包，并在手机核对密集节点、快速重选、线段插点、双图、俯仰旋转及息屏恢复。用户确认前不把视觉候选或原生逻辑测试当手机验收。
