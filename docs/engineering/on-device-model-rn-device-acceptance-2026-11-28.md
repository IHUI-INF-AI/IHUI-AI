<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# RN 端侧模型 · 真机验收记录表（2026-11-28）

配套文档：`docs/engineering/on-device-model-rn-2026-11-28.md`
被验对象：`apps/mobile-rn/src/lib/on-device/`（意图分类 / 离线兜底 / 出站脱敏）
包名：`zh.ai.sq`　产物：`android/app/build/outputs/apk/debug/app-arm64-v8a-debug.apk`

---

## 1. 一次性前置

### 1.1 构建环境（Windows 本机）

```powershell
$env:JAVA_HOME='C:\Program Files\Microsoft\jdk-17.0.18.8-hotspot'
$env:GRADLE_USER_HOME='D:\IHUI-AI\.tmp\gradle-home'
$env:NODE_ENV='development'          # 缺它 :expo-constants:createExpoConfig 直接失败
Set-Location D:\IHUI-AI\apps\mobile-rn\android
# 依赖重装或换过 node_modules 后，先删过期自动链接产物（指向旧 pnpm 哈希会让社区库零 variant）
Remove-Item -LiteralPath .\build\generated\autolinking -Recurse -Force -ErrorAction SilentlyContinue
.\gradlew.bat :app:assembleDebug -PreactNativeArchitectures=arm64-v8a -PallowDebugSigning=true --no-parallel
```

| 约束 | 值 | 违反后果 |
| --- | --- | --- |
| JDK | 17（勿用 `D:\DevEnv\runtimes\jdk` 的 26） | `Unsupported class file major version 70` |
| Gradle home | 项目内 `.tmp\gradle-home` | `C:\Users\...\.gradle` 建 `.tmp` 失败 `Failed to make directory` |
| ABI | 仅 `arm64-v8a` | 其余 ABI 交给 CMake 现场编译，llama.rn 只带 arm64-v8a / x86_64 |
| 签名 | 必须 `-PallowDebugSigning=true` | `app/build.gradle` 签名门禁拒绝出包 |
| 并行 | Windows 下加 `--no-parallel` | 偶发 `Could not move temporary workspace ... to immutable location`（transform 目录被占用） |
| NODE_ENV | 必须 `development` | `:expo-constants:createExpoConfig` 报 `The NODE_ENV environment variable is required` |

### 1.2 装包与起服务

```powershell
adb install -r D:\IHUI-AI\apps\mobile-rn\android\app\build\outputs\apk\debug\app-arm64-v8a-debug.apk
adb shell am start -n zh.ai.sq/.MainActivity
# Metro（debug 包依赖它，另开一个窗口）
pnpm --filter @ihui/mobile-rn start
```

### 1.3 灌模型（两条路，二选一）

| 路线 | 操作 | 适用 |
| --- | --- | --- |
| A. OSS 下载 | `.env` 写 `EXPO_PUBLIC_ON_DEVICE_MODEL_URL=<指向 GGUF 的 https 地址>`，重新打包 | 量产 / 免手动 |
| B. 本地导入 | 调 `importModelFromUri(content:// 或 file:// 的 .gguf)`，复制进 `document/on-device-models/` | 内测 / 免 OSS |

模型规格（`model-catalog.ts` 默认）：Qwen3-1.7B-Instruct Q4_K_M，GGUF，约 1.1GB，ChatML 模板。
落盘校验：`getModelBytes()` 应 ≈ 1.1GB 且 ≤ `MAX_MODEL_BYTES`(3GB)；文件必须在 `document/on-device-models/` 下。

### 1.4 灰度开关（随时可回滚，无需重发版）

```env
EXPO_PUBLIC_ON_DEVICE_MODEL=off   # 整层旁路，行为与未接端侧一致
```

---

## 2. 主验收表（逐条填，可直接复制到工单）

| 编号 | 用例 | 前置 | 操作 | 预期 | 实测值 | 判定 |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | 引擎就绪 | 模型已落盘，内存≥6GB | 冷启动进对话页，等 3s | `getOnDeviceStatus()` 由 `loading` → `ready`；无崩溃 | | |
| A2 | 长尾意图补漏（主链路） | A1 通过 | 输入关键词词表外的操控语，如「帮我把页面滚到最底部，然后把设置面板拉出来」 | 模型判为 UI 操控族，`resolveAgentToolsFor()` 返回 `mobile_ui_*`；发送时不阻塞 | | |
| A3 | 意图超时降级 | A1 通过 | 注入 1.6s 推理延迟（或低端机实测） | 超 `INTENT_TIMEOUT_MS`(1500ms) 自动回落关键词，发送零阻塞、无报错 | | |
| A4 | 发送链零 await | A1 通过 | 同句输入后立刻点发送 | 首字延迟与「关端侧」基线相比，增幅 ≤50ms | | |
| A5 | 断网兜底 | A1 通过；飞行模式 | 断网后发普通提问 | 网络失败分支调 `tryOfflineReply()`，追加一条标注「端侧离线回复」的本地消息；原错误提示仍在 | | |
| A6 | 脱敏：聊天不静默改文本 | A1 通过 | 输入含身份证 / 银行卡 / 手机号的话术并发送 | 原文照发，服务端收到的明文与输入一致（不掩码） | | |
| A7 | 脱敏：显式导出才掩码 | A1 通过 | 调 `prepareOutbound(text, {mask:true})` 或触发分享/导出 | 身份证、Luhn 通过银行卡、手机号被掩码；订单号不误伤 | | |
| A8 | 设备门槛降级 | 内存<6GB 或 Android API<26 或 iOS<17 | 安装启动 | 引擎 `disabled`，全走云端，无额外内存占用、无报错弹窗 | | |
| A9 | 灰度 kill switch | 任意机 | 以 `EXPO_PUBLIC_ON_DEVICE_MODEL=off` 打包启动 | 端侧整层不注册，行为与旧版一致 | | |
| A10 | 模型缺失回落 | 手动删模型文件 | 重启 App 后发操控语 | 状态回到 `no-model`，意图全走关键词，聊天、离线兜底降级但不崩 | | |
| A11 | 长会话内存 | A1 通过 | 连续 30 轮含推理的对话 | PSS 峰值 ≤ 约 2.6GB（权重+KV）；30 轮后不呈单调上涨（无泄漏） | | |
| A12 | 推理吞吐 | 旗舰机 / 中端机各一台 | 连续 10 次分类 | 单次分类 80~300ms（旗舰），输出 15~25 tok/s 量级 | | |
| A13 | 前后台切换 | A1 通过 | 推理中切后台 5 分钟再回 | 引擎不崩、不重复加载，恢复后首次推理仍 ≤ 1.5s | | |
| A14 | 小程序端不受影响 | — | 打开小程序端对话 | 无端侧推理，行为与改前一致（端侧只做 RN） | | |

判定口径：A1–A10 必须全过；A11 允许单次峰值超 2.6GB 但不得持续上涨；A12 只记录、不作为门禁。

---

## 3. 采集命令

```powershell
# 端侧日志（引擎状态机 / 意图标签 / 降级原因）
adb logcat -c; adb logcat ReactNativeJS:V *:S | Select-String -Pattern 'on-device|onDevice|llama'

# 内存曲线（每 2s 采一次，跑满 30 轮）
adb shell "while true; do dumpsys meminfo zh.ai.sq | grep -E 'TOTAL PSS'; sleep 2; done"

# 进程/线程 CPU
adb shell top -p $(adb shell pidof zh.ai.sq) -o PID,%CPU,RES

# 崩溃与 ANR
adb logcat -b crash -d
```

首字延迟口径：点发送 → 首字符渲染，录屏逐帧数或用 Metro 日志时间戳；对比基线 = `EXPO_PUBLIC_ON_DEVICE_MODEL=off` 的包。

---

## 4. 异常速查

| 症状 | 大概率原因 | 处置 |
| --- | --- | --- |
| 状态卡 `loading` 不转 `ready` | 模型未落盘 / 体积不符 / 路径不对 | 查 `modelFilePath()` 与 `getModelBytes()`；重新导入 |
| 加载即崩或 `mmap failed` | 可用连续内存不足（`use_mlock` 抢页） | 关 `use_mlock`；`n_ctx` 4096 → 2048 |
| 意图标签乱码 / 判不出 | 模型输出带解释文本、换行污染 | `parseIntentLabel` 清洗；或把 prompt 收敛为纯标签输出 |
| 首字延迟反增 | 发送链里误 await 了 `warmIntent` | 确认发送只读缓存 `peekIntentSignals`，不走 `ensureOnDeviceReady` |
| 发热明显 | `n_gpu_layers=99` 在无 OpenCL/Hexagon 的机型退化为 CPU 满核 | `n_threads` 4 → 2~3；或直接 `EXPO_PUBLIC_ON_DEVICE_MODEL=off` |
| 30 轮后 OOM | 会话上下文 / 缓存未释放 | 查 LRU 上限 64；确认每轮不新建 engine 实例 |

---

## 5. 结论汇总（验收后填）

| 项 | 结果 |
| --- | --- |
| 通过 / 总数 | / 14 |
| 阻塞级问题 | |
| 真机机型 / 系统 / 内存 | |
| 分类 P50 / P95 延迟 | / ms |
| 峰值 PSS | MB |
| 是否可放行 | 是 / 否 |

放行条件：A1–A10 全过且 A11 无泄漏，才允许进入灰度；否则保持 `EXPO_PUBLIC_ON_DEVICE_MODEL=off`。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
