<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# iOS 模拟器版构建 SOP（macOS 虚拟机内，免签名）

> 2026-12-27 立。适用：**没有苹果手机、不走 Apple 开发者账号/付费签名**，但要在 iOS 模拟器里看 IHUI 客户端真实界面的场景。
> 一键入口：`bash scripts/build-ios-simulator.sh`（本文件是它的说明与踩坑记录，两者同批维护）。

## 为什么是模拟器版

- 真机 IPA 走 `.github/workflows/mobile-ios-ipa-build.yml`（iphoneos，未签名，给巨魔 TrollStore 用户），**它进不了模拟器**（架构与平台都不对）。
- 模拟器版是 `iphonesimulator` SDK 的 `Release` 构建，免签名，产物是一个 `AI.app` 目录，用 `xcrun simctl install` 装进 iOS 模拟器。
- 本次在 Reims-Go macOS 虚拟机 `ihui-ios`（Xcode 26.x / iOS 26.5 运行时 / 模拟器 iPhone 17）里完成，首装即跑通到登录页。

## 前置条件

| 项 | 要求 |
| --- | --- |
| 宿主 | macOS + Xcode（`xcodebuild` 在 PATH），已装 CocoaPods |
| Node / pnpm | 在 PATH 里（虚拟机里是 `/Users/ihui/tools/node-v22.24.0-darwin-x64/bin`，v22.24.0 + pnpm 11.18.0） |
| 模拟器 | 已 `xcrun simctl boot`（本次用 iPhone 17，iOS 26.5 (23F77)，UDID `1E822A6A-5840-465E-8158-32594C7736D4`） |
| 工程 | 仓库源码（虚拟机里是 `~/ihui-ai`，**无 .git** 的构建副本；更新用 `git archive` 覆盖 `apps/mobile-rn packages scripts tsconfig.base.json pnpm-workspace.yaml app-version.json`） |

更新虚拟机内源码（在 Windows 开发机上执行）：

```powershell
git archive --format=tar -o head-src.tar HEAD apps/mobile-rn packages scripts tsconfig.base.json pnpm-workspace.yaml app-version.json
# 拷进共享目录 → 虚拟机里：cd ~/ihui-ai && tar -xf ~/Desktop/ReimsShare/ReimsShareMount/head-src.tar
```

## 一条命令

```bash
bash scripts/build-ios-simulator.sh
```

脚本做的事（每一步的取值都来自仓库既有单一真源，不另造第二份）：

1. **导出构建环境**：读 `apps/mobile-rn/eas.json` 的 `build.ios-simulator.env`（8 个变量，含 `EXPO_PUBLIC_API_BASE_URL=https://fast.aizhs.top:8443`）。
2. **算版本号 / 构建号**：`app-version.json` 的 `1.40.8` 经 `scripts/app-version-code.mjs` 的 `versionToCode` → `104008000`（`major*100000000 + minor*100000 + patch*1000`）。
3. **构建 workspace 依赖闭包**：`pnpm --filter "@ihui/mobile-rn^..." run build`（`packages/*` 的 exports 指向 `dist`，不先构建，打 JS 包时 metro 会找不到 `@ihui/design-tokens/dist/...`）。
4. **原生工程只在缺失时生成**：`npx expo prebuild --platform ios --no-install` → 删 `react-native-wechat-lib.podspec` 里的 `RCT-Folly` 行（RN 0.80+ 已移除该 pod）→ `pod install`。
5. **回填 Info.plist 版本**：`PlistBuddy Set CFBundleShortVersionString=1.40.8 / CFBundleVersion=104008000`（原因见坑 4）。
6. **xcodebuild**：见下节参数。
7. **构建后自检**：产物 `Info.plist` 的版本/构建号必须等于第 2 步算出的值；`main.jsbundle` 里正式 API 域命中数 ≥1、`localhost:8802` 命中数 =0，否则 exit 1。

`xcodebuild` 关键参数与理由：

| 参数 | 值 | 为什么 |
| --- | --- | --- |
| `-sdk` | `iphonesimulator` | 模拟器版 |
| `-configuration` | `Release` | 打的就是正式 JS 包（内置 `main.jsbundle`），不连 Metro |
| `ARCHS` / `ONLY_ACTIVE_ARCH` | `x86_64` / `NO` | 坑 1 |
| `-jobs` | `3` | 坑 2 |
| 签名 | `CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""` | 模拟器免签名 |
| `-derivedDataPath` | `apps/mobile-rn/ios/build-sim` | 与真机 `build/` 隔离 |

## 踩坑记录（2026-12-27 从零到跑通，共 9 次 xcodebuild）

| # | 现象 | 根因 | 处置 |
| --- | --- | --- | --- |
| 1 | 链接失败（第 4 次）：`libWeChatSDK.a[arm64]` 只有真机切片，模拟器 arm64 链接不过 | 微信 SDK 静态库没给模拟器 arm64 | `ARCHS=x86_64 ONLY_ACTIVE_ARCH=NO`（x86_64 模拟器切片可链） |
| 2 | 编到 ~25 分钟虚拟机 kernel panic（`pmap_page_protect`） | 虚拟机并行编译压力 | `-jobs 3`；期间重启过一次 VM 后稳定跑完 |
| 3 | 装好后启动弹「AI 意外退出」 | 打 JS 包时没带 env，包里 `EXPO_PUBLIC_API_BASE_URL` 是 `http://localhost:8802`，被 `[ihui-rn] 拒绝启动`（日志在容器 `Library/Application Support/expo-error.log`） | 用 `eas.json` 的 `ios-simulator.env`（脚本第 1 步） |
| 4 | App 里版本还是 `1.40.7` / `104007000`，源码已是 1.40.8 | `expo prebuild` 只在生成工程那一刻把 `app.json` 的版本**写死**进 `ios/AI/Info.plist`，之后升版本重编不会自更新 | 每次构建前用 `PlistBuddy` 回填并自检（脚本第 5、7 步） |
| 5 | `xcrun simctl io booted screenshot <共享目录>/x.png` 报 Cocoa 513 权限错 | 模拟器进程无共享目录写权限 | 先写 `$HOME/x.png` 再 `cp` 到共享目录 |
| 6 | 有些 `vm type` 命令没生效、`nohup` 类操作难确认 | 虚拟机桌面焦点不在终端窗口，键盘输入落到别的窗口 | 先确认焦点（`Cmd+Tab` / 点终端窗口）再输；关键动作落文件自证（`*.txt` 日志） |
| 7 | 2026-12-28 重编自检失败：`Print: Entry, ":CFBundleVersion", Does Not Exist`（`[ios-sim] 版本 104008000 → 构建号 ` 空） | 脚本第 2 步用 `node -e` 把 `scripts/app-version-code.mjs` 路径塞进 `process.argv[1]` 再 `import`，正好撞上它末尾的 `isDirectRun` 判断 → 模块 CLI 的 `main()` 先多打一行纯数字 `104008000`，`read` 把首行当成 `APP_VERSION`、`APP_BUILD` 拿空 | 第 2 步改走 CLI `node scripts/app-version-code.mjs --json`（单 token `{"version":"1.40.8","code":104008000}`）再解析；实测打印 `版本 1.40.8 → 构建号 104008000`、回填与自检通过 |

## 验收判据（构建后必须现读）

```bash
APP=~/ihui-ai/apps/mobile-rn/ios/build-sim/Build/Products/Release-iphonesimulator/AI.app
plutil -p "$APP/Info.plist" | grep -E 'CFBundleShortVersionString|CFBundleVersion'   # 1.40.8 / 104008000
strings "$APP/main.jsbundle" | grep -c 'fast.aizhs.top:8443'                       # ≥1
strings "$APP/main.jsbundle" | grep -c 'localhost:8802'                            # =0
xcrun simctl install booted "$APP" && xcrun simctl launch booted ai.ihui.mobile    # 进隐私政策 → 登录页
```

2026-12-27 实测记录（第 9 次构建，源码 = 当日 HEAD）：

- `** BUILD SUCCEEDED **`，`CFBundleShortVersionString=1.40.8`、`CFBundleVersion=104008000`
- JS 包：`fast.aizhs.top:8443` 命中 1，`localhost:8802` 命中 0
- 模拟器 iPhone 17（iOS 26.5）：启动出隐私政策弹窗 → 点「同意并继续」→ 进 IHUI 登录页（邮箱登录 / 验证码登录 / 密码登录、微信登录、第三方登录图标、立即注册、访问令牌入口）
- 截图存档：`dist/ios/ios-simulator-1-40-8-privacy.png`、`dist/ios/ios-simulator-1-40-8-login.png`（`dist/` 被 `.gitignore` 忽略，属本机交付物）

## 登录闭环：钥匙串授权（2026-12-27 晚补，同日第 10 次构建）

- **现象**：免签名构建能到登录页，但「用访问令牌登录」点下后回到登录页；`xcrun simctl spawn booted log show --last 90s --style compact --predicate 'process == "AI"'` 里抓到 `[rn-auth] initApi: credential storage is unreadable, continuing startup as "no credentials"` 与 `[expo-notifications] ... ERR_NOTIFICATIONS_KEYCHAIN_ACCESS ... code: '-34018'`（errSecMissingEntitlement，缺钥匙串授权）。
- **根因**：`CODE_SIGNING_ALLOWED=NO` 的免签产物没有钥匙串访问授权 → `expo-secure-store` 的 `getItemAsync/setItemAsync` 直接抛错 → `initApi` 把读失败当「无凭据」；即使 `/api/auth/me` 成功，`setAuth → tokenStore.setToken → setSecureItem` 也会抛、被 `handleTokenLogin` 的 catch 吞掉 → 永远停在登录页。
- **死路（别再试）**：事后手工 `codesign --force --sign - --entitlements <带 keychain-access-groups>` 补签 → SpringBoard 拒启动 `Code has restricted entitlements, but the validation of its code signature failed`（restricted entitlement 没有描述文件，模拟器也不认）。
- **正解**：用 xcodebuild 自带的 ad-hoc 签名 `CODE_SIGNING_ALLOWED=YES CODE_SIGNING_REQUIRED=YES CODE_SIGN_IDENTITY=-`（脚本第 6 步已固化）；产物 `codesign -d --entitlements :-` 是空 `<dict/>`，但钥匙串可用、App 正常启动。同时构建前 `xcrun simctl shutdown all`、`-jobs 2`：`-jobs 3` 且模拟器还开着时曾把虚拟机 macOS 干到 kernel panic。
- **实测（1.40.8 / 104008000，iPhone 17 · iOS 26.5 模拟器）**：
  - 启动后日志无 `-34018`、无 `rn-auth` 报错；
  - 新装 App 后向 `<data container>/Library/Application Support/ai.ihui.mobile/RCTAsyncLocalStorage_V1/manifest.json` 写入 `ihui_token`（现签短期令牌）与 `ihui_privacy_policy_accepted="true"` → 冷启动后旧明文被 `secure-store.ts` 的迁移路径自动搬进钥匙串（manifest 里 `ihui_token` 键消失），App 直接进登录后主页：横幅轮播、最近使用、小方卡片「剩余智汇值 50.1 万」、底部 AI 应用 / 社区 / 公司 / 资讯 / 我的；
  - 再次 terminate + launch：从钥匙串读回令牌，仍直接进主页且数据正常加载（登录态跨冷启动保持）；
  - 截图存档：`dist/ios/ios-simulator-1-40-8-home-logged-in-1.png`、`-2.png`（本机交付物）。
- **网络注意**：`fast.aizhs.top:8443` 偶发 TLS 握手被重置（本机与虚拟机都实测约 1/3 次），App 会显示「请求超时 (30s)」+ 重试按钮；重新 launch 或点重试即可恢复，不是 App 缺陷。

## 界面级登录验收（2026-12-27 深夜，无手工种子）

- **路径**：`xcrun simctl erase` 抹机重装 → 启动出隐私政策弹窗 → 点「同意并继续」→「用访问令牌登录」展开面板 → 粘贴令牌 → 点「用令牌登录」→ 直接进登录后「智能体」主页（轮播 / 最近使用 / 剩余智汇值 50.1 万 / 我的 AI APP 全量加载）。
- **踩坑（QMP 逐键输入不可靠）**：用 QEMU QMP 逐键敲 361 位令牌（13s）后点「用令牌登录」，`log show` 里 `Task <E8E4…>.<80> response_status=401`（request_bytes=463）；同一枚 `tok.txt` 原文在虚拟机里 `urllib /api/auth/me` 返回 200 ⇒ 逐键模拟丢/错了字符（对比可见尾串由 `E6wJ25pWarTff3ckk` 变成 `E6w5parTff3ckk`）。
- **正解（走模拟器剪贴板）**：`xcrun simctl pbcopy booted < tok.txt` 把原文塞进模拟器剪贴板；先点输入框聚焦，再用 QMP 发 ⌘A（`meta_l+a`）+ ⌘V（`meta_l+v`）粘贴原文，然后点「用令牌登录」→ 立刻进主页（`/api/auth/me` 200）。
- **冷启动复验**：`simctl terminate` + `launch` 后直接进「智能体」主页（不回登录页），钥匙串登录态跨冷启动保持；随后在主页点「重试」加载列表。
- **小缺口已修（2026-12-28）**：原主页列表错误态的「重试」按钮只调 `load()` 重取智能体列表，不调 `loadTokenBalance()`（`AgentScreen.tsx` `onRetry`）——超时重试后「剩余智汇值」仍显示「—」，切一次页签（回屏 focus 刷新）才补上 50.1 万。修法：`AgentScreen` 抽 `reloadAll = Promise.allSettled([load(), loadTokenBalance()])`，回屏刷新 `useRefreshOnFocus(reloadAll)`、下拉刷新 `onRefresh`、列表错误态 `onRetry` 三处统一调 `reloadAll()`；回归用例 `apps/mobile-rn/tests/agent-screen.test.tsx`「列表『重试』与『下拉刷新』都会连带重取智汇值余额」钉住（7/7 通过，ESLint 0 错，改动文件 tsc 0 错）。重编模拟器复验（2026-12-28 00:51，构建自检通过、install rc=0、launch pid 64942）：新包启动后主页正常、钥匙串登录态保持、「剩余智汇值」显示 50.1 万。
- **「我的」页签实测**：系统管理员、5***@qq.com、186\*\*\*\*9808、已认证、智汇值 501303、我的订单 4。
- **网络注意再证**：`fast.aizhs.top:8443` 断断续续超时（`Operation timed out @30s`），点重试或重启 App 即可恢复。
- **截图存档**：`dist/ios/ios-simulator-1-40-8-ui-login-home.png`（本机交付物，界面登录后主页全量加载态）。
## 已知限制

- 只编 `x86_64` 模拟器切片（受微信 SDK 限制，见坑 1）；在 ARM 的 Mac 上需要 Rosetta 转译跑模拟器，本虚拟机本身是 x86_64，不受影响。
- 模拟器版 `CFBundleIdentifier` 与真机同为 `ai.ihui.mobile`，但只能装在模拟器里，不能装真机；真机包仍走 CI 的 IPA。
- 未改动任何真机 IPA 链路（`mobile-ios-ipa-build.yml` 原样）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
