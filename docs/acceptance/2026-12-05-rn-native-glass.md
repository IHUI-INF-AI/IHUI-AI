<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 顶栏/底栏原生玻璃与 Android 13+ 取样边界

- 日期：2026-12-05
- 任务：现场修复（RN 端玻璃边界，无 PROJECT_PLAN 编号）
- 变更范围：`apps/mobile-rn` 顶栏、底栏、取样层、平台判据与测试；未改 Web、API、ai-service、小程序
- 是否新增用户可见页面或功能：否，仅替换既有顶栏/底栏材质与取样实现

## 验证证据

- 6 个玻璃测试文件（`nav-glass-overlay`、`native-glass-wiring`、`nav-chrome-route-parity`、`glass-bar-surface`、`tab-bar-blur-target-coverage`、`native-glass-platform`）→ 24 passed
- 定向 `tsc --noEmit` → 本次改动文件 0 错误；仓库既有图片模块声明缺失、`@ihui/shared/icons` 缺失不在本次范围
- Android 17 真机（`2604FRK1EC`，`ro.build.version.sdk_full=37.0`）→ `android17-final10.png`：顶栏 clear 透出轮播图，底栏 0.32 tint + 14px 模糊后图标可读
- Android 16 真机（`2411DRN47C`，SDK 36.0）→ 现有 debug APK 报 `Unable to load script`，Metro 与 `adb reverse` 均正常但应用未发起 bundle 请求；本项未判定
- Android 16 debug 明文根因 → main 的 `network_security_config.xml` 写了 `cleartextTrafficPermitted="false"`，它的优先级高于 debug 清单的 `usesCleartextTraffic="true"`，Metro 的 HTTP 被系统拦掉。已新增 debug 源集同名资源覆盖（插件 `withDebugNetworkSecurityConfig.cjs`），合并后的 `merged_res/debug` 已证 `cleartextTrafficPermitted=true`；`pm clear` 冷启动后设备出现 Metro `Bundling 81%` 进度条，证明 HTTP 已放行。完整首屏仍受并发 `pnpm install --force` 破坏 node_modules（`lucide-react-native`、`react-native-css-interop` 文件被裁剪）影响，本项未判定
- iOS 26 → GitHub Actions run `47510061453`（commit `82e35cc8942030c315cc6c9bb9bfb85c1cb6c1ea`，已包含玻璃提交 `260e600e`）→ **success**：prebuild、CocoaPods、Xcode Release 编译、IPA 打包、Release 资产发布全部通过；证明 `expo-glass-effect` 能在 macOS 26 / Xcode 26 工具链中编译进包，但尚未做模拟器或真机截图
- 双远端 → `260e600eb9a49915e030a13da670bdfa33f52807` 已同时进入 `origin/main` 与 `gitee/main`

## AI 增量

不适用：本次只调整移动端顶栏与底栏的原生玻璃材质和取样边界，不新增用户可见的 AI 能力入口或智能体工具。

## 后续工作

- Android 17 QPR（SDK 37.2）真机或云真机视觉验收
- iOS 26 模拟器或真机截图验收（编译、打包与 IPA 发布已由 run 47510061453 证明）
- Android 16 debug 明文运行时复验（HTTP 已放行并有 Metro 打包进度证据；node_modules 被并发 `pnpm --force` 破坏，首屏待依赖完整后复验）
- 69 个二级页保持现有受光层兜底，不逐屏改全屏取样源
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
