<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 本地自测包（zh.ai.sq.dev）

## 为什么要独立包名

以前本地调试包和商店包共用 `zh.ai.sq`，两者签名不同，装上必然出现：

- `INSTALL_FAILED_VERSION_DOWNGRADE`：商店包 versionCode 领先，本地包装不上；
- 手工抬 versionCode 覆盖装 → `INSTALL_FAILED_UPDATE_INCOMPATIBLE`：签名不符，只能卸载商店包，手机上 App 数据全清。

现在 `app.config.js` 里的 env 口 `WX_ANDROID_PACKAGE` 同时决定 `android.package`（applicationId）与微信支付插件包名。设成 `zh.ai.sq.dev` 就得到一个完全独立的包：能跟商店包并存，不动商店包任何数据。

## 变更点

- `apps/mobile-rn/app.config.js`：`android.package: androidPackage`（来自 `WX_ANDROID_PACKAGE`，默认仍是 `zh.ai.sq`）。
- 新增 `hasGoogleServicesClient(packageName)`：只有 `google-services.json` 里存在对应包名的 client 时才注入 FCM 配置，否则跳过。dev 变体没有推送属于预期（`:app:processReleaseGoogleServices` 曾因此报 `No matching client found for package name 'zh.ai.sq.dev'`）。

## 构建与安装

```powershell
cd D:\IHUI-AI-ui-gate-20261130\apps\mobile-rn
$env:WX_ANDROID_PACKAGE = "zh.ai.sq.dev"
pnpm exec expo prebuild --platform android --no-install
cd android
$env:EXPO_PUBLIC_API_BASE_URL = "https://api.aizhs.top"
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```

产物：`android/app/build/outputs/apk/release/app-release.apk`
本机验证到的那一版：174.4 MB，`versionCode 26113013`（UTC `YYMMDDHH` 号段），`versionName 1.28.1`。

安装（真机 2411DRN47C，Android 16，arm64-v8a）：

```powershell
adb -s adb-c12617dd-BjhBSz._adb-tls-connect._tcp install -r app-release.apk
```

首次会报 `INSTALL_FAILED_USER_RESTRICTED`（MIUI 拦截），先执行
`adb shell settings put global verifier_verify_adb_installs 0` 再装即可。

## 验证结果（2026-11-30）

| 项 | 结果 |
| --- | --- |
| 与商店包并存 | `pm list packages zh.ai` → `zh.ai.sq` 与 `zh.ai.sq.dev` 同时在列，商店包未受影响 |
| 冷启动 | 首启隐私政策 → 密码登录（admin）→ 通知授权 → 进入 AI 资讯首页，数据正常 |
| 深链 `ihui://live` | `[deeplink] initialURL = 'ihui://live'` → `apply -> Live`，画面直达直播列表（6 条直播，GPT-5.6 Sol 4053 人等） |
| 深链 `ihui://ai-world` | `apply -> AiWorld`，画面直达 AI 世界工具列表（Fabric / VoiceStudio / OpenMontage / HyperFrames） |
| 深链 `ihui://publish` | `apply -> Publish`，屏直达；内容列表接口报"网关异常,请稍后重试"（接口侧问题，非深链问题） |

截图：`dev-live-20261130.png`、`dev-ai-world-20261130.png`、`dev-publish-20261130.png`（720x1640 真机实拍）。

## 注意

- `android/app/**` 是 `expo prebuild` 产物（gitignore），口径只改 `app.config.js` / `plugins/*.cjs`。
- prebuild 会按 `YYMMDDHH` 重算 versionCode；要和商店包比大小就不必了 —— 包名已分开，两者互不约束。
- dev 包没有 FCM（google-services 里没这个包名的 client），推送在 dev 上收不到属正常。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
