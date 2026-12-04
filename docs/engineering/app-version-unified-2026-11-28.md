<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 全端版本号统一（1.28 起）· 2026-11-28

配套：`app-version.json`（仓库根）、`scripts/sync-app-version.mjs`、`scripts/check-version-drift.mjs`

## 1. 结论与口径

从 1.28 开始，**对外展示的版本号只有一个真源**：仓库根 `app-version.json` 的 `version`。
其余六端全部是它的派生物，由 `node scripts/sync-app-version.mjs` 一次写齐，任何人改一端都会被 CI 门拦住。

| 项 | 口径 |
| --- | --- |
| 真源 | `app-version.json` → `{ "version": "1.28" }` |
| 对外展示 | 两段，`1.28`（RN 原生 + 界面、Web、小程序、Capacitor 全部这个串） |
| 语义版本 | 两段自动补 `.0` ⇒ `1.28.0`（npm / electron-builder / Tauri 要求三段） |
| 下一版 | 只改 `app-version.json` 为 `1.29`，跑一次 `pnpm version:sync` |
| Android versionCode | **不参与统一**，仍由 `app.config.js` 的 UTC `YYMMDDHH` 单调派生（Android 硬约束，不能回退） |
| OTA runtimeVersion | 取 `apps/mobile-rn/package.json` 的语义版本 `1.28.0`（原生基座桶，与展示号解耦） |

### 1b. 形态硬约束（2026-12-05 机主定档）

对外版本号**只允许两个点、三段、末位个位数**（例 `1.28.6`）：

- 末位 9 之后必须进位到次版本：`1.28.9 → 1.29.0`，不得出现 `1.28.10`；
- **禁止任何日期/时间后缀**：`1.28.6.2026120101` 这类四段串是历史事故形态 —— 2026-11-30 的包原样上了手机更新卡，2026-12-05 被机主点名废止；
- 把守点三处同规则：服务端 `POST/PUT /api/app-version` 写侧硬校验 `^\d+\.\d+\.\d$`；发布腿 `mobile-auto-release.ps1` 派生末位时 9 进位；`resolve-mobile-version.mjs` 的 nightly **不再拼日期戳**（严格递增由 versionCode 承担，它才是 Android 覆盖安装的判据）；
- 读侧兼容：客户端上报的"当前安装版本"不校验形态（老装机包可能仍带日期后缀），只拦写入 —— 否则旧包永远收不到更新。

## 2. 各端落点

| 端 | 落地文件 | 值 | 谁消费 |
| --- | --- | --- | --- |
| RN 原生 | `apps/mobile-rn/package.json`、`app.json`（expo.version） | 1.28.0 | `app.config.js` → versionName / CFBundleShortVersionString = **1.28** |
| RN 界面 | `app.config.js` 的 `extra.appVersion` | 1.28 | `src/lib/config.ts` 的 `APP_VERSION`（expo-constants 读 extra） |
| 小程序 | `apps/miniapp-taro/package.json` | 1.28.0 | `scripts/upload-miniapp.mjs` 缺省 `--version` = **1.28**；线上版由 `getAccountInfoSync().miniProgram.version` 回读 |
| Web | `apps/web/package.json` | 1.28.0 | `next.config.ts` 注入 `NEXT_PUBLIC_APP_VERSION=1.28` → `app-version-gate.ts` |
| 桌面（Tauri 壳） | `apps/desktop/package.json` + `apps/desktop/src-tauri/tauri.conf.json` | 1.28.0 | 两处必须同笔，`check-version-drift` 的 A 维就是抓这个 |
| 浏览器扩展 | `apps/extension/package.json` | 1.28.0 | Chrome 清单 version / 关于页 |
| Capacitor | `apps/mobile-cap/package.json` | 1.28.0 | 安卓 `versionName` 由构建期 `IHUI_MOBILE_VERSION` 注入（1.28） |

## 3. 发版流程（下一版照抄）

```powershell
# 1) 改真源（唯一需要人动的地方）
#    app-version.json → { "version": "1.29" }
pnpm version:sync          # 写齐六端派生值
pnpm version:check         # 断言无陈旧
node scripts/check-version-drift.mjs

# 2) 出包（本地 gradlew 出包时必须显式带展示版本，android/ 是 prebuild 产物不会自动跟）
$v = node scripts/sync-app-version.mjs --print
.\gradlew.bat :app:assembleDebug -PversionName=$v -PallowDebugSigning=true ...

# 3) 登记服务端 latest（更新卡读的是 status='latest' 的那一行，不是最大构建号）
node scripts/register-app-version-latest.mjs --apply --via api --admin-token "$JWT"

# 4) 小程序：上传时版本即对外版本
node scripts/upload-miniapp.mjs            # 缺省读真源 = 1.29
```

## 4. 门与自愈

- 根 `postinstall`：`node scripts/sync-app-version.mjs` → 装依赖即自愈六端派生值。
- CI 第 113 行前新增 `App version single-source freshness`：**排在 `pnpm install` 之前**，
  否则 postinstall 先把提交里的漂移自愈，门就再也抓不到。
- `check-version-drift`：A 维（桌面 package.json ↔ tauri.conf.json）、I 维（app.json ↔ package.json）
  在本次改动后 **PASS**；`sync-mobile-app-json-version --check` 同步 PASS。

## 5. 已知边界

1. **本地 `android/` 是 prebuild 产物**，`versionName` 默认取 `apps/mobile-rn/package.json`（1.28.0）。
   要出展示号 1.28 的包，必须 `-PversionName=1.28` 或先 `expo prebuild` 让 `app.config.js` 重写。
2. **Web 版本策略不是自动生效**：`NEXT_PUBLIC_APP_VERSION` 注入后，`app-version-gate` 仍要求
   `app_versions` 表里登记同名版本（1.28）才会真正拦旧版本；没登记时按既有设计降级。
3. **小程序 `getMiniappVersion()`** 只有线上版才非空，开发/体验版依旧显示「不显示」——
   这是平台事实，不拿假版本号补位。
4. **桌面 / 扩展展示 1.28.0**：两端的打包工具强制三段语义版本，界面读的是包元数据；
   若必须显示两段，需要在各自关于页做展示层剥离，属于后续单独一笔。
5. iOS `CFBundleShortVersionString` 接受两段，`1.28` 无需补段。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
