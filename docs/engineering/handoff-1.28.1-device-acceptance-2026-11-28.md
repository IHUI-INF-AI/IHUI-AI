<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 1.28.1 真机验收 / 上架收尾交接（2026-11-28）

## 一、现在的确定状态

| 项 | 值 |
| --- | --- |
| 版本 | `1.28.1`，Android `versionCode=26112807` |
| 包名 / 签名 | `zh.ai.sq` / `CN=IHUI AI`，SHA-256 `62b0ff0e…b82514`（与 1.28.0 同证书） |
| APK | `artifacts/android/ihui-ai-1.28.1-arm64-release.apk`，173.6MB，SHA-256 `f5e61836e2a1262b1898cf7a36468a716ed426c31be526ad32b200a58be4cf3f` |
| AAB | `artifacts/android/ihui-ai-1.28.1-arm64-release.aab`，137.8MB，SHA-256 `6c25e28bc4e6d98feec696acfb4bddc2ed022e0267aeacdeda148607fd611ef4` |
| 固定下载 | https://www.aizhs.top/downloads/mobile/ihui-ai-latest.apk （302 → `ihui-ai-1.28.1-26112807.apk`） |
| 版本接口 | `GET https://api.aizhs.top/api/app-version/latest?platform=android` 现读 `1.28.1/26112807` |
| 模型资产 | `Qwen3-1.7B-Q4_K_M.gguf`，1,107,409,472 bytes，SHA-256 `b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897`，GitHub Release 直链（见 App 内默认值） |
| 模型入口 | App「设置 → 端侧模型」：下载（带进度）/ 本地 `.gguf` 导入 / 删除 / 重载 |
| 构建记录 | `.tmp/official-build15.log` 整跑成功；APK/AAB 签名、回读、体积、ABI 四道验收全过 |

**未完成**：真机安装与 14 条验收（本机无 Android 设备）；AAB 未上传 Google Play；1.28.1 代码改动尚未提交（仓库里另一个 `git commit` 持有 `index.lock` 已超 15 分钟，不要硬抢锁）。

## 二、给接手机器人 / 另一个 Agent 的提示词（可直接整段复制）

> 你接手 IHUI AI 1.28.1 的真机验收与收尾。仓库在本机 `D:\IHUI-AI`，HEAD `6e8e6f3c50`，但 1.28.1 的改动还在工作区未提交；另有一个 typography 提交进程长期持有 `D:\DevEnv\ihui-recover.git\index.lock`，**先等锁释放再 `git add/commit`，禁止删锁或 kill 别人的 git 进程**。
>
> 已产出并发布：
> - APK：`D:\IHUI-AI\artifacts\android\ihui-ai-1.28.1-arm64-release.apk`（173.6MB，sha256 `f5e61836…cf3f`），固定地址 https://www.aizhs.top/downloads/mobile/ihui-ai-latest.apk 已指向它；
> - AAB：`D:\IHUI-AI\artifacts\android\ihui-ai-1.28.1-arm64-release.aab`（137.8MB，sha256 `6c25e28b…1ef4`），只在有 Play 服务账号时上传内部测试，不要擅自发正式版；
> - 模型：GitHub Release 的 `Qwen3-1.7B-Q4_K_M.gguf`（1.1GB，sha256 `b139949c…81897`），App「设置 → 端侧模型」可下载，安装包不含模型。
>
> 你的任务按顺序做：
>
> 1. 用一台 **arm64 Android 真机**（开启 USB 调试并授权），`adb install -r` 上面的 APK；`adb shell dumpsys package zh.ai.sq | grep versionName` 必须是 `1.28.1`、versionCode `26112807`；`adb shell am start -n zh.ai.sq/.MainActivity` 能正常进首屏，`adb logcat -d | grep -E "FATAL|AndroidRuntime"` 无崩溃。
> 2. 按 `docs/engineering/on-device-model-rn-device-acceptance-2026-11-28.md` 的 14 条用例逐条跑，重点：设置→端侧模型→下载模型（记录耗时/峰值空间/断网后意图识别）、杀进程重进模型仍可用、低存储/弱网失败提示、卸载重装不残留 1.1GB 文件。
> 3. 每条填「实测值/判定」，截图存 `docs/engineering/evidence/1.28.1/`；失败项抓 logcat + 录屏，不要只看“能打开”就判过。
> 4. 真机通过后，再提交 1.28.1 工作区改动：`app-version.json`、六端 manifest、`apps/mobile-rn/src/lib/on-device/**`、`OnDeviceModelScreen.tsx`、`RootNavigator.tsx`、`SettingsScreen.tsx`、`ChatScreen.tsx`、`apk-update.test.ts`、`docs/engineering/android-release-build-1.28-2026-11-28.md`。提交信息写清 1.28.1/26112807 与模型资产 sha；不要夹带无关 WIP；提交后 `git push origin HEAD:main`。
> 5. 可选收尾：mobile-rn 包剩余 UI 契约（dialog-geometry/search-overlay/agent-screen/device-screen/category-bar/input-area-model-props）逐条对齐后，把 `build-mobile-rn-release.ps1` 的 `-SkipGate` 从常规流程移除；这是独立任务，不要和真机验收混在一个提交里。
>
> 约束：禁用 Docker；不新买任何云服务；模型流量优先 GitHub Release，别迁回自建服务器；所有产物归档 `artifacts/android/`，截图归档 `docs/engineering/evidence/1.28.1/`；不确定的先取证再下结论。

## 三、给用户的收尾命令（自己跑也行）

```powershell
adb install -r "D:\IHUI-AI\artifacts\android\ihui-ai-1.28.1-arm64-release.apk"
adb shell dumpsys package zh.ai.sq | Select-String versionName
adb shell monkey -p zh.ai.sq -c android.intent.category.LAUNCHER 1
```

模型下载不走 adb，装完进 App 里点「设置 → 端侧模型 → 下载模型」即可；1.1GB 建议 Wi-Fi。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
