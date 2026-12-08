<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Android Release 出包落地：1.28 本地构建全链路

- 日期：2026-11-28
- 背景：App 版本号多端统一为 `1.28`（真源 `app-version.json`），需要在本机（Windows + Node 22.23.2）产出正式签名的 arm64 Release APK。
- 结论：**已产出并验证** `zh.ai.sq` / `versionName=1.28` / `versionCode=26112806` / `CN=IHUI AI` 正式签名 / arm64-v8a / 内嵌 JS bundle。

## 1. 版本号口径

| 端 | 落点 | 形态 |
| --- | --- | --- |
| 真源 | `app-version.json` | `1.28` |
| RN | `apps/mobile-rn/package.json` + `app.json`(expo.version) | `1.28.0` |
| 小程序 / Web / 扩展 / Capacitor | 各自 `package.json` | `1.28.0` |
| 桌面 | `package.json` + `src-tauri/tauri.conf.json` | `1.28.0` |

- 门：`node scripts/sync-app-version.mjs --check`、`node scripts/sync-mobile-app-json-version.mjs --check`、`node scripts/check-version-drift.mjs`。
- Postinstall 与 CI 都会跑同一道 freshness 门；口径细节见 `docs/engineering/app-version-unified-2026-11-28.md`。

## 2. 本地出包为什么此前必败（三个独立真因）

### 2.1 Expo SDK 57 的 Node 侧配置求值（主因）

- `expo@57.0.13` 的包入口是 `src/Expo.ts`，包内 `build/` 只有 `.d.ts`、没有 JS；ESM 产物还按 Metro 规则省略扩展名（`import './Asset.fx'`）。
- Node ≥22.18 默认开启类型剥离，但**禁止对 `node_modules` 下文件剥离** ⇒ `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`；加 `--no-experimental-strip-types` 又会撞 ESM 语法错误。
- 受影响的不是业务代码，而是 Gradle 的原生 node 任务：`:expo-constants:createExpoConfig`、`:app:createDebugUpdatesResources`。

**正解（已入仓）**：`scripts/expo-node-hooks/`

- `ts-require-hook.cjs`：注册 `.ts/.tsx` 的 require 扩展，用仓库 `.pnpm` 里的 `@babel/core` + `preset-typescript` + `transform-modules-commonjs` 就地编译成 CJS；
- `esm-resolve.mjs`：ESM `resolve` 补扩展名、`load` 对 node_modules 下的 TS 做类型剥离；
- 由钩子按调用栈判断：**Metro 打包进程（`cli.js bundle`）不注册 loader**。`--loader` 会随 worker 线程复制，多 worker 下实测以 `0xC0000409` 崩溃，而打包本身不需要它。

用法：`NODE_OPTIONS="--require <repo>/scripts/expo-node-hooks/ts-require-hook.cjs"`（`scripts/build-mobile-rn-release.ps1` 已自动设置）。

### 2.2 node_modules 里两个 expo 包被截断

- `expo-camera@57.0.6` 目录没有 `package.json` / `app.plugin.js` / `android/`；
- `expo-media-library@57.0.4` 缺 `app.plugin.js`（`exports["./app.plugin"]` 指向不存在的文件）。
- 症状不是报错“包缺失”，而是 config plugin 解析回落到运行时入口，连带拉入 `expo` / `react-native` 的 Flow 源码：`import typeof * as ...` 直接语法错误，或 `Failed to resolve plugin for module "expo-camera"`。
- **`pnpm install` 不会自愈**：它按 `node_modules/.modules.yaml` 判定“已安装”，5.9s 报 Done，坏目录原样保留。
- 修复：按官方 tarball 原样恢复两个目录（`registry.npmmirror.com` 的 `expo-camera-57.0.6.tgz`、`expo-media-library-57.0.4.tgz`）。下次再遇到，先核对目录里有没有 `package.json` / `app.plugin.js`，不要先怀疑配置。

### 2.3 Gradle 8.14.3 在 Windows 上的 workspace rename 缺陷

- 已知缺陷 [gradle#31438](https://github.com/gradle/gradle/issues/31438)，9.1 修复：`Could not move temporary workspace ... to immutable location`。
- 表现：每次构建停在不同任务（`mergeDebugAssets`、`mergeExtDexRelease`、`generateReleaseLintModel` …），重跑不复位。
- 处理：构建前把 `caches/8.14.3/transforms/<hash>-<uuid>` 归一化（目标不存在就改名、存在就删临时件）。`scripts/build-mobile-rn-release.ps1` 已内置 `Repair-GradleTransformWorkspaces`。

### 2.4 脚本整跑才暴露的三处「环境桥接」缺口（2026-11-28 补）

- **自定义 `GRADLE_USER_HOME` 丢签名凭据**：脚本把 Gradle 用户目录指到 `D:\IHUI-AI\.tmp\gradle-home`，而 `build.gradle` 读的是**当前** gradle 用户目录里的 `IHUI_RELEASE_*` ⇒ 配置期直接抛「缺凭据 ⇒ 拒绝产出 debug 签名的包」。修复：`Sync-GradleUserHomeProperties` 从 `~/.gradle/gradle.properties` 桥接 4 条 `IHUI_RELEASE_*`。
- **AGP 要 JDK17 toolchain，daemon 却是 JDK21**：Gradle 会去 GitHub 下 Adoptium JDK17；本机实测 12 分钟零字节（`jdks/OpenJDK17U-...zip.part` 停在 0），整条链静默卡死。修复：同一函数写入 `org.gradle.java.installations.paths=<本机 JDK17>` + `auto-download=false`。
- **生产基址的 301 陷阱**：脚本拒绝 `https://aizhs.top`（apex 301 到 www，POST 会掉）；本机实测必须 `API=https://api.aizhs.top`、`WEB=https://www.aizhs.top`、`WS=https://api.aizhs.top`。`eas.json` 的 production env 在这条 gradlew 链上**从不生效**，必须显式传参。
- 另修一处门链误判：`mobile-release-artifact-check.mjs` 在「超基线 +30%」时即使带 `--update-baseline` 也判红且不写基线（「基线落后 → 判红 → 不许写」死锁）。现改为显式 `--update-baseline` + 签名全过时按新体积登记，并打印实增比例。

## 3. 产物与验证

| 项 | APK | AAB |
| --- | --- | --- |
| 路径 | `apps/mobile-rn/android/app/build/outputs/apk/release/app-release.apk` | `apps/mobile-rn/android/app/build/outputs/bundle/release/app-release.aab` |
| 体积 | 173.6 MiB（arm64-v8a 单 ABI） | 137.8 MiB |
| 包名 | `zh.ai.sq` | 同 |
| versionName | `1.28` | 同 |
| versionCode | `26112806` | 同 |
| 签名 | `CN=IHUI AI, OU=IHUI-AI, O=Jilin Aizhihui AI Technology, L=Changchun, ST=Jilin, C=CN` | 同 |
| 证书 SHA-256 | `62b0ff0e950125230683aacfb5d0b110d93d30a229ca5df1950a572255b82514` | 同 |
| JS bundle | `assets/index.android.bundle`，14.40 MB | 同源 |
| 原生库 | `lib/arm64-v8a/` 38 个，合计 122.3 MiB（llama.rn 七套 GGML 变体约 92 MiB、libreactnative.so 6.7MB） | 同 |
| 归档路径 | `artifacts/android/ihui-ai-1.28-arm64-release.apk` | `artifacts/android/ihui-ai-1.28-arm64-release.aab` |
| 归档 SHA-256 | `a935baedee180a554e9db56e0c8f8b5aa7423d6e036c9c22c54bd17dae2bca21` | `9976de2b2630d2382b090df6b65ed5dcff79645d05b89d411c793bc66b963ac0` |

- 整跑结论：`.tmp/official-build11.log` 全程 `EXIT=0`——prebuild → patch（签名/版本/OTA/权限）→ `assembleRelease + bundleRelease` → 基址回读 → 签名验收 → 体积基线 → ABI 白名单门，六个阶段全绿；`-NoPublish` 只跳过公网发布。
- 包里回读（不信任「我传了 env」）：bundle 内 `https://api.aizhs.top` ×1、`https://www.aizhs.top` ×2，无 `localhost:8802/8801`、无 `10.0.2.2` 回环残留；客户端签名密钥前 10/后 6 与 `ihui-app` 均在包内。
- 体积基线：`scripts/data/mobile-release-size-baseline.json` 由 2026-11-03 的 APK 83.2 MiB / AAB 64.0 MiB 更新为本次 173.6 / 137.8 MiB——增量来自端侧模型 `llama.rn`（`lib/arm64-v8a` 内多套 GGML 变体），属已知且必要的增长；后续再超 +30% 仍会判红。

校验命令：

```powershell
& 'D:\DevEnv\android-sdk\build-tools\36.0.0\aapt.exe' dump badging <apk> | Select-String 'package:'
& 'D:\DevEnv\android-sdk\build-tools\36.0.0\apksigner.bat' verify --print-certs <apk>
```

## 4. 复现（推荐走脚本，不再手拼 gradlew）

```powershell
$env:JAVA_HOME='C:\Program Files\Microsoft\jdk-17.0.18.8-hotspot'
$env:ANDROID_HOME=$env:ANDROID_SDK_ROOT='D:\DevEnv\android-sdk'
$env:GRADLE_USER_HOME='D:\IHUI-AI\.tmp\gradle-home'
pwsh -File scripts/build-mobile-rn-release.ps1 -VersionCode 26112806 -VersionName 1.28 `
  -Abi arm64-v8a -NoPublish `
  -ApiBaseUrl https://api.aizhs.top -WebBaseUrl https://www.aizhs.top -WsBaseUrl https://api.aizhs.top
```

- 脚本会先 `expo prebuild`（重建 `android/`、写入 OTA manifest），再 `assembleRelease + bundleRelease`；
- `-VersionName` 缺省时现在读 `app-version.json`（1.28），不再回落 `package.json` 的三段形态；
- lint 任务已跳过（lint 不进产物，却会额外派生一批 lint model transform，是 2.3 的高发区）；
- `Sync-GradleUserHomeProperties` 会在每次构建前补齐 JDK17 指路与签名凭据，换机/清 `.tmp` 后不必手工再配；
- **门链现状**：`mobile-release-gate.mjs` 仍红在 `mobile-rn` 包既有 UI 契约用例（`dialog-geometry` / `search-overlay` / `agent-screen` / `device-screen` 等，见 §5.2），与本包构建链无关；本次用 `-SkipGate` 显式跳过，交付记录按脚本要求点名。门链绿之前，正常出包不应带该开关。

## 5. 已知边界与后续

### 5.1 本轮已闭环

1. 标准脚本**整跑成功**：prebuild → patch → `assembleRelease` + `bundleRelease` → 基址回读 → 签名验收 → 体积基线，全程一次跑通（最后一次全量约 14 分钟）。
2. AAB 已产出并通过 `jarsigner` 验签，可与 APK 一同上架/分发。
3. 端侧模型文件已托管（1.28.1 起）：`Qwen3-1.7B-Q4_K_M.gguf`，1,107,409,472 bytes，SHA-256 `b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897`，GitHub Release 资产零托管费；App「设置 → 端侧模型」可下载/导入/删除/重载，安装包本身仍不含 1.1GB 模型。
4. 真机验收 14 条用例未跑（当前 `adb devices` 无设备；本机两个 AVD 均为 x86_64，装不了 arm64 生产包）；验收表见 `docs/engineering/on-device-model-rn-device-acceptance-2026-11-28.md`。

### 5.3 1.28.1 追加（端侧模型下载入口）

- 版本：`1.28.1` / `26112807`，六端同步（三版本门全 exit 0）；APK/AAB 归档 `artifacts/android/ihui-ai-1.28.1-arm64-release.*`，SHA-256 见 `artifacts/android/SHA256SUMS`。
- 构建：`.tmp/official-build15.log` 整跑成功；bundle 内已含模型下载地址串，APK 173.6 MiB、AAB 137.8 MiB、arm64 单 ABI、签名与 1.28.0 同证书。
- 发布：固定地址已翻到 `ihui-ai-1.28.1-26112807.apk`，`app_versions latest=1.28.1/26112807`。
- 下载源：`https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/models-qwen3-1.7b-q4-k-m-20261128/Qwen3-1.7B-Q4_K_M.gguf`；有 `EXPO_PUBLIC_ON_DEVICE_MODEL_URL` 时 env 优先，可换自建 CDN。
- 取舍：GitHub Release 单文件 2GB 内免费，故选它；Gitee 免费版单附件仅 100MB、整仓附件 1GB，放不下 1.1GB 单文件（拆片需 App 多片合并，暂不做）。

### 5.2 门链基线红（本轮顺手修掉 7 条，剩余未修）

已修（均有回归）：

- shared：`personalHub` 在 web 五语言端包重复登记（第二真相源）→ 译文并回 shared 后删除重复块；`tabs-spec` / `section-header-spec` 为取 design-tokens 而破坏「纯数据零 import」契约 → 改回数字字面量；`stepDecision` 缺后端新字面量 `itcp_contract_requires_approval` → 补词表 + 五语言标签；`sse/contract` ② 扫描在并行下 38.6s 超 30s → 抬到 60s。
- api-client：`buildBrowserWsUrl` 未实现 `NEXT_PUBLIC_BROWSER_WS_ORIGIN` 覆盖（测试先写了契约）→ 实现并保持未配置时原行为。
- web：`personalHub` 文案测试改读 `shared ⊕ web` 合并包（与运行时同序）。
- RN：`Drawer` 重命名输入接 `onFocus/onBlur`（TextInput 普查锁）；`config.ts` 引入 `expo-constants` 导致全部触到它的套件收集期失败 → 增加 `tests/__mocks__/expo-constants.ts` 并接入 vitest alias；`apk-update` 夹具版本写死 1.0.0，落后于 1.28 → 改为按 `package.json` 动态取「下一版」。
- 体积基线死锁与 shared/app 的 5s 并行超时，见 §2.4。

剩余（**未修，属既有 UI 契约漂移，不是本次构建引入**）：

- `dialog-geometry` 4 条：新增弹层未登记进单一真相源清单；限高容器未叠加运行时数值高度。
- `search-overlay` 10 条：搜索浮层 DOM 契约（props 透传、段落/历史/热门）与实现分叉。
- `agent-screen` / `device-screen` / `category-bar` / `input-area-model-props` 若干条：样式与交互契约漂移。
- 另有若干 0-test 收集失败：Vitest forks worker 在整包并行下被拆（资源争用），单文件直跑不复现。

门链要转绿，应按文件逐条对齐实现与契约（或明确废弃旧契约），不宜在出包任务里盲改 UI。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
