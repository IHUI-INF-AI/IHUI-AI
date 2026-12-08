<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# RN 端端侧模型接入说明（2026-11-28）

## 1. 结论与边界

手机端接端侧模型，接的是**入口层小模型**，不是把 agent 主循环搬到手机上。

| 能力 | 位置 | 说明 |
| --- | --- | --- |
| 意图分类（决定这轮带不带 `mobile_ui_*` / `api_*` 工具） | 端侧模型 + 关键词双判 | 关键词零延迟短路；模型只补漏 |
| 发送前脱敏（身份证 / 银行卡 / 手机号 / 邮箱） | 端侧纯函数 | 默认只检测、不静默改文本，显式调用才掩码 |
| 断网兜底短答 | 端侧模型 | 仅在网络失败且模型就绪时追加，原错误提示保留 |
| 主 agent 循环 / 工具编排 / 上下文压缩 | **仍在服务端** | ai-service 的 tool loop、`api_endpoints_search`、MCP、浏览器控制都不搬 |

小程序端不做端侧 LLM：主包 2MB / 总分包 20MB，`wx.createInferenceSession` 只收 ONNX 且面向 CV 小模型，没有 LLM 需要的 tokenizer / KV cache / 流式；微信小程序 AI 的推理也在微信后台。详见上一轮分析。

## 2. 代码落点

新增目录 `apps/mobile-rn/src/lib/on-device/`：

| 文件 | 职责 |
| --- | --- |
| `types.ts` | 引擎/意图/脱敏/模型规格类型 |
| `policy.ts` | 系统门槛（iOS 17 / Android API 26）、内存门槛、超时、缓存上限、下载源 env |
| `device.ts` | 设备能力探测（平台、版本、内存） |
| `model-catalog.ts` | 默认模型 Qwen3-1.7B-Instruct Q4_K_M（GGUF，约 1.1GB） |
| `model-store.ts` | 模型文件路径、存在性、体积、下载、本地导入、删除 |
| `engine.ts` | 引擎抽象 + 注册式工厂（llama.rn 未装时整层 unavailable） |
| `intent.ts` | ChatML 分类 prompt、标签解析、关键词并集、工具族映射 |
| `redact.ts` | Luhn 校验 + 身份证/银行卡/手机号/邮箱检测与掩码 |
| `facade.ts` | 状态机、预热、同步判据、出站脱敏、离线兜底、测试复位 |
| `use-on-device-intent.ts` | 输入期 280ms 防抖预热 + 发送时同步读取 |
| `index.ts` | 对外出口 |

接入点：

- `src/screens/ChatScreen.tsx`
  - 输入变化 → `onDeviceIntent.warm(value)`
  - 发送 → `agentTools = onDeviceIntent.resolveTools(text)`（替换原 `uiControlToolsFor`）
  - 发送链**零 await**：模型只读预热缓存，不会增加首字延迟
- `src/screens/AgentChatScreen.tsx`
  - 网络失败分支 → `tryOfflineReply(text)`，成功则追加一条带「端侧离线回复」标注的本地消息
- `packages/i18n/messages/mobile-rn/{zh-CN,en,ja,ko,zh-TW}.json`
  - 新增 `agentChat.offlineReply`

## 3. 关键设计：为什么不 await 模型

`uiControlToolsFor`（关键词）是同步判据，是首字延迟的起点。端侧 1.7B 即便量化后一次分类也要几十到几百毫秒，放在发送链上会让流式第一帧明显变慢。

所以拆成两段：

1. **输入停顿期**（280ms 防抖）跑分类，结果进 LRU 缓存（64 条）；
2. **发送时**同步读缓存，未命中回落关键词。

模型超时（1.5s）、加载失败、设备不达标、引擎未注册，全部只降级、不抛错。

## 4. 模型与性能预期

| 项 | 值 |
| --- | --- |
| 默认模型 | Qwen3-1.7B-Instruct Q4_K_M（GGUF，ChatML） |
| 体积 | 约 1.1GB |
| 峰值内存 | 约 2.2~2.6GB（权重 + KV cache） |
| 门槛 | iOS 17+ / Android API 26+ / 内存 ≥ 6GB |
| 预期生成速度 | 旗舰机 15~25 tok/s；分类只需 1~8 token，单次约 80~300ms |
| 平板 | iPad M 系列可换 4B/7B：在 `model-catalog.ts` 追加 spec 并改默认 id |

## 5. 启用状态（2026-11-28 已执行）

已落地：

1. **依赖登记**：`apps/mobile-rn/package.json` 增加 `"llama.rn": "0.13.0-rc.12"`；`pnpm-lock.yaml` 的 importer / packages / snapshots 三处已同步。
2. **JS 包**：npmmirror tarball（10.9MB）解到 `apps/mobile-rn/node_modules/llama.rn`。
3. **原生库**：
   - iOS `ios/rnllama.xcframework`：1.13GB（ios-arm64 / simulator / tvos 多架构）
   - Android `android/src/main/jniLibs`：133MB（arm64-v8a + x86_64）
   - 两处 `.llama-rn.sha256` marker 已写入，`postinstall` 不会重复下载
4. **引擎**：`src/lib/on-device/llama-engine.ts` 实现 `OnDeviceEngine`（n_ctx 4096 / n_gpu_layers 99 / n_threads 4 / use_mlock）；`App.tsx` 顶层调用 `activateLlamaRnEngine()` 注册工厂，只注册不加载。
5. **plugin**：`app.config.js` 条件挂载 `llama.rn`，装包后自动生效。

Windows 构建实测注意：

- **必须 JDK 17**：这台机器 `JAVA_HOME` 指向 `D:\DevEnv\runtimes\jdk`（JDK 26），Gradle 8.14 直接报 `Unsupported class file major version 70`；构建时显式 `JAVA_HOME=C:\Program Files\Microsoft\jdk-17.0.18.8-hotspot`。
- **Gradle home 不要放 `C:\Users\Administrator\.gradle`**：该目录下建 `.tmp` 会失败（`Failed to make directory`），改用项目内 `GRADLE_USER_HOME=D:\IHUI-AI\.tmp\gradle-home`。
- **只编 arm64**：`-PreactNativeArchitectures=arm64-v8a`；llama.rn 预编译库只有 arm64-v8a / x86_64，四个 ABI 全开会把其余两个交给 CMake 现场编译。
- **签名门禁**：`app/build.gradle` 第 130 行要求 `IHUI_RELEASE_*` 凭据；本地/CI 调试构建必须显式传 `-PallowDebugSigning=true`，否则直接拒绝出包（这是项目既有的防误装纪律，不是本轮新加）。
- **iOS**：xcframework 已就位，仍需 macOS 侧 `pod install` 与签名。

模型文件仍未预置（1.1GB 不该进安装包）：

- 上传 OSS 后配置 `EXPO_PUBLIC_ON_DEVICE_MODEL_URL`（支持 `{file}` 占位）；
- 或调用 `importModelFromUri(uri)` 把 `.gguf` 复制进 `document/on-device-models/`。

注意：`node_modules/llama.rn` 是手工解包产物。下次 `pnpm install` 会把该目录换成 store 链接；正式安装会跑 `postinstall` 自动下载同一批 artifacts，行为一致。


## 6. 验收

已跑：

- `pnpm exec vitest run src/lib/on-device`：3 个文件 / 23 条用例全过
  - 身份证掩码、Luhn 银行卡掩码、订单号不误伤、手机号默认只统计、邮箱可选掩码
  - 标签解析容错（markdown / 大小写 / BUILD 不误判）
  - 关键词短路、模型补漏、NONE 不带工具、无引擎降级、无模型降级、离线兜底、出站脱敏
- `pnpm exec tsc --noEmit`：本轮改动 0 新错误；仅剩 2 条 `AgentCreateScreen` 既有错误（文件未被本轮修改）
- `pnpm exec eslint`（新模块 + 两个屏 + app.config.js）：通过
- i18n parity（mobile-rn）：5 语言各 6903 键，缺失 0 / 多余 0
- Android autolinking 已识别：`android/build/generated/autolinking/autolinking.json` 里
  `llama.rn` → `packageImportPath: com.rnllama.RNLlamaPackage`、sourceDir 指向包内 `android/`
- Gradle 已配置 `:llama.rn`：`Hexagon SDK not found — building CPU-only`（无 OpenCL/Hexagon 变体，CPU 推理可用）

阻塞项（2026-11-28 下午复测，已逐项定位）：

1. ~~`:llama.rn:generateCodegenSchemaFromJavaScript` 跨盘 `different roots`~~ —— **已消失**。
   依赖已链接到仓库根 `.pnpm`（同盘 D:），`:llama.rn` 正常配置，输出
   `Hexagon SDK not found — building CPU-only`，`llama.rn` 的 sourceDir 为
   `apps/mobile-rn/node_modules/llama.rn/android`（应用内路径）。
2. **Gradle 发行版下载卡死（已修）**：`D:\IHUI-AI\.tmp\gradle-home\wrapper\dists` 里
   `gradle-8.14.3-bin.zip.part` 恒为 0MB（services.gradle.org 不可达）。本机
   `C:\Users\Administrator\.gradle\wrapper\dists\gradle-8.14.3-bin\cv11ve7ro1n3o1j4so8xd9n66`
   已有解压好的发行版，直接 robocopy 到 D 盘 gradle-home 后 `gradlew --version` 通过。
3. **社区库零 variant（已修）**：`:react-native-screens` 等工程被 include 但没有任何 AGP 任务，
   报 `No matching variant ... No variants exist`。根因是
   `android/build/generated/autolinking/autolinking.json`（10:11 生成）里
   sourceDir 指向旧 pnpm 哈希（`react-native-screens@4.30.1_61feb185…`），而实际目录是
   `…_3c875530…`；Gradle 去求值一个不存在的 build.gradle，工程等于空壳。
   删除该生成目录后重新配置，autolinking 以正确哈希重建，174 个任务正常执行。
4. **未解（本轮终点）**：`:expo-constants:createExpoConfig` 失败
   —— `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING: expo/src/Expo.ts`。
   `expo@57.0.13` 的 `main` 就是 `src/Expo.ts`（包内无 `build/Expo.js`），
   而 Gradle 的 Node 脚本走原生 `require`；本机 Node v22.23.2 不允许对 `node_modules`
   下文件做类型剥离。独立复现：
   `node -e "require('expo')"` 在 `apps/mobile-rn` 下必报同错；加
   `--no-experimental-strip-types` 转为 `SyntaxError: Unexpected token 'export'`。
   这是 SDK/运行时层面的问题，与端侧代码无关。
5. `:react-native-video:compileDebugKotlin` 偶发
   `Could not move temporary workspace ... to immutable location`，Windows 文件占用导致，
   `--no-parallel` 可规避。

未验：

- 真机端侧推理（无设备接入；模型文件也未上传）
- 实际首字延迟对比（需真机 + 模型）

## 7. 未做事项

1. **模型分片下载**：当前 `downloadModel` 是单流；1GB 跨境链路可复用 `src/lib/ranged-download.ts`（512KB × 4 并发）做分片。
2. **设置页管理 UI**：状态/下载/导入/删除目前只有 API，没有屏。新增屏会动 932 条路由契约门禁，需单独一轮做。
3. **远程配置与灰度**：当前只有 `EXPO_PUBLIC_ON_DEVICE_MODEL` 环境开关，没有服务端下发的模型清单/灰度策略。
4. **端侧脱敏接入聊天**：`prepareOutbound` 已可用，但聊天默认不静默改文本 —— 掩码会破坏"让 AI 处理身份证号"这类语义，需要产品先定交互。
5. **小程序端**：不做端侧 LLM，理由见第 1 节。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
