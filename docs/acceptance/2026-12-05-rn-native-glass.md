<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 顶栏/底栏原生玻璃与 Android 13+ 取样边界

- 日期：2026-12-05
- 任务：现场修复（RN 端玻璃边界，无 PROJECT_PLAN 编号）
- 变更范围：`apps/mobile-rn` 顶栏、底栏、取样层、平台判据与测试；`packages/app` 共享屏页头插槽与 192 个 `*Screen.tsx` 页头接入；未改 Web、API、ai-service、小程序
- 是否新增用户可见页面或功能：否，仅替换既有顶栏/底栏/二级页页头材质与取样实现

## 验证证据

- 7 个玻璃/明文测试文件（`nav-glass-overlay`、`native-glass-wiring`、`nav-chrome-route-parity`、`glass-bar-surface`、`tab-bar-blur-target-coverage`、`native-glass-platform`、`debug-cleartext-config`）→ 27 passed（2026-12-06 03:55 现跑）
- 8 个玻璃/明文测试文件（再加 `shared-header-glass`）→ 32 passed（2026-12-06 09:06 现跑）；共享页头一组 5 条，覆盖插槽只在 Provider 注入时铺背景、RN 根部接线、`GlassHeaderBackdrop` 与 `NavChrome` 同源、代表页接线、覆盖量 ≥185 且两处已带 `NavChrome` 页头的屏不重复叠玻璃
- 4 个玻璃接线测试文件（`shared-header-glass`、`nav-glass-overlay`、`native-glass-wiring`、`debug-cleartext-config`）→ 19 passed（2026-12-06 11:26 现跑）；`shared-header-glass` 新增第 6 条，锁住本地环境底必须是半透明 `withAlpha(card, 0.26/0.36)` 且带左右红/青棱镜色散，禁止退回实心卡底
- 共享页头插槽（2026-12-06）：`packages/app` 同时跑 Web / 小程序，不能依赖原生玻璃包，只留 `GlassHeader` + `GlassHeaderProvider` 插槽；RN 宿主在 `ThemedNavigation` 外注入 `GlassHeaderBackdrop`。iOS 走 `GlassView`，Android 13+ 走同尺寸 `GlassBackdropSource` + `AndroidGlassView`（`clear`、`blurRadius=8`、本地 `NavGlassAmbient`），旧二进制 / Expo Go 返回 null、页头保持原透明布局，不补假渐变。192 个共享 `*Screen.tsx` 页头由 AST codemod 从 `<View style={styles.header}>` 改为 `<GlassHeader>`，圆角从页头样式读取；`LetterChatScreen`、`ModelPlazaScreen` 的实底页头背景已去掉，`VideoPlayerScreen` 的沉浸黑页头保持原样、不纳入
- `@ihui/rn-app` 与 `@ihui/mobile-rn` 定向 `tsc --noEmit` → 2026-12-06 09:05 为 0 错误；11:18 复跑 `@ihui/mobile-rn` 被既有 `apps/mobile-rn/src/screens/LiveDetailScreen.tsx` 2 条 `renderVideo` 类型错误挡住（非本次两文件），本次 `NavGlassAmbient` / 测试文件无新增类型错误
- Android 开发 bundle `expo export:embed` → 成功，5920 modules，40,575,231 字节（2026-12-06 09:00）；11:18 调优 `NavGlassAmbient` 后重编 40,595,106 字节，证明共享页头与半透明环境底可被 Metro 正常解析打包
- 共享页头真机视觉 → **已判定（代表性页面）**：Android 16 `24018RPACC`（2032×3048，`sdk_full=36.0`）安装 debug 1.28.7（versionCode 26160108）并加载一次性 `expo export:embed` 产物；用生产 admin 账号在密码页登录成功，依次打开 `意见反馈`、`我的订单`、`我的钱包`、`设置` 四个二级页。日志 `GlassLab effect=liquid-blur mode=CAPTURE applied=true sdk=36.0` 证明原生 `AndroidGlassView` 的 CAPTURE 模式在共享页头实际生效；截图中页头为半透明，左朱砂、右山青与红/青色散边可见，不再是改造前的深灰实心条。证据：`.screenshots/rn-shared-header-20261206/ambient-feedback.png`、`ambient-orders.png`、`ambient-settings2.png`。其余 188 个页头未逐屏截图，仍以静态接线与覆盖量测试为准
- 定向 `tsc --noEmit` → 本次改动文件 0 错误；仓库既有图片模块声明缺失、`@ihui/shared/icons` 缺失不在本次范围
- 69 个 `NavChrome` 入口 / 66 个屏的二级页边界（2026-12-06）：主 Tab 继续用页面级 `BlurTargetView` 取样；其余没有页面取样源的页头，由 `NavChrome` 自动创建**与玻璃同尺寸**的本地 `GlassBackdropSource`，不新增全屏 RenderNode。`NavGlassAmbient` 只铺顶栏自身，2026-12-06 把实心卡底改为 `withAlpha(surface.card, 0.26/0.36)` 半透明底，品牌朱砂/山青收在左右上角（半径 0.42/0.36），另加左红右青棱镜色散与左右边缘受光带；`blurRadius=8`
- Android 16 真机（`24018RPACC`，SDK 36.0）设置二级页：
  - `android16-settings.png`（旧版）：顶栏左端 `#514846`、右端 `#333634`，偏棕的高饱和红绿渐变
  - `android16-settings-corner2.png`（本次）：左端 `#525557`、右端 `#35393C`，中性冷灰玻璃，左右上角仅剩极轻品牌色边
  - `android16-settings-light3.png`（本次浅色）：顶栏 `#FFFFFF` 半透明白玻璃，四角圆角、下投影和上缘受光可见
  - 三张图同为 3048×2032；本次截图由一次性 `expo export:embed` 产物经 `adb reverse` 静态服务加载，未走 Metro watch（本工作区 `metro-file-map` 的 240s watch 启动上限被超大 `.pnpm` 目录超时，属本机环境问题，不影响打包产物）
- Android 17 真机（`2604FRK1EC`，`ro.build.version.sdk_full=37.0`）→ `android17-final10.png`：顶栏 clear 透出轮播图，底栏 0.32 tint + 14px 模糊后图标可读
- Android 16 真机（`2411DRN47C`，SDK 36.0）→ 现有 debug APK 报 `Unable to load script`，Metro 与 `adb reverse` 均正常但应用未发起 bundle 请求；本项未判定
- Android 16 debug 明文根因 → main 的 `network_security_config.xml` 写了 `cleartextTrafficPermitted="false"`，它的优先级高于 debug 清单的 `usesCleartextTraffic="true"`，Metro 的 HTTP 被系统拦掉。已新增 debug 源集同名资源覆盖（插件 `withDebugNetworkSecurityConfig.cjs`），合并后的 `merged_res/debug` 已证 `cleartextTrafficPermitted=true`；`pm clear` 冷启动后设备出现 Metro `Bundling 81%` 进度条，证明 HTTP 已放行。完整首屏仍受并发 `pnpm install --force` 破坏 node_modules（`lucide-react-native`、`react-native-css-interop` 文件被裁剪）影响，本项未判定
- iOS 26 → GitHub Actions run `47510061453`（commit `82e35cc8942030c315cc6c9bb9bfb85c1cb6c1ea`，已包含玻璃提交 `260e600e`）→ **success**：prebuild、CocoaPods、Xcode Release 编译、IPA 打包、Release 资产发布全部通过；证明 `expo-glass-effect` 能在 macOS 26 / Xcode 26 工具链中编译进包，但尚未做模拟器或真机截图
- 双远端 → 共享页头两个提交 `dc31e48617a4a97845ee19866a79a02c9d8f3b6d`（插槽）与 `a0e2da50bbefb0a3ba67ee3d1a70f1b7a2dd79be`（192 个页头）已在 `origin/main` 与 `gitee/main`；本轮半透明环境底提交 `601b4f9060fec4616ac81d087feefe6805740aca` 已推双远端，核对时两支 tip 同为 `70fbefd0ab82edeeff43431f09d72952f8cb9ac9`（含共享工作区其他会话并行提交）

## AI 增量

不适用：本次只调整移动端顶栏、底栏与共享页头的原生玻璃材质和取样边界，不新增用户可见的 AI 能力入口或智能体工具。

## 后续工作

- Android 17 QPR（SDK 37.2）真机或云真机视觉验收
- iOS 26 模拟器或真机截图验收（编译、打包与 IPA 发布已由 run 47510061453 证明）
- Android 16 debug 明文运行时复验（HTTP 已放行并有 Metro 打包进度证据；node_modules 被并发 `pnpm --force` 破坏，首屏待依赖完整后复验）
- Android 16 二级页已从“只做主 Tab”推进到 `NavChrome` 69 个入口 / 66 个屏，再推进到共享层 192 个 `*Screen.tsx` 页头；共享页头已完成 `意见反馈`、`我的订单`、`我的钱包`、`设置` 四个代表性真机验收，其余 188 个未逐屏截图。后续若要进一步接近 Glisse 的“背景真实折射”，需要逐屏把正文滚动进页头后方，属于布局级改造，不再作为本次范围
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
