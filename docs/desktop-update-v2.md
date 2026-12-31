<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 桌面端 v2 更新链（稳定 Launcher）

> 适用：Windows 桌面端 `apps/desktop`。目标只有一句：**更新全程不碰运行中的进程，装完只出常驻胶囊，点一下或下次启动才切新版。**

## 目录与指针

```
<安装根>/
  智汇AI.exe              # 稳定 Launcher（约 490KB，几乎不更新）
  state.json              # 原子指针：current / previous / pending / fail_count / bad
  versions/
    0.1.94/
      ihui-app.exe        # 真正的 Tauri 载荷；稳定态只保留当前版本一个目录
  updates/staged/
    0.1.95/               # 已下载校验、等待重启交接的暂存载荷（不算已安装版本）
  update-ready.json       # 已 stage 的胶囊凭据
  rollback-notice.json    # 自动回滚一次性通知
```

- `state.json` 由 Launcher 独占写，先写 `.tmp` 再原子替换；`.bak` 只用于读恢复。
- 快捷方式、`ihui://` 深链、开机自启、文件关联都只指向 Launcher。
- 开机自启：Tauri 插件默认按 `current_exe` 写 `HKCU\...\Run`，会落到 payload；
  `update_v2::sync_autostart` 在每次 setup（以及启用自启的同一时刻）把属于本安装目录的
  Run 值改写为 `"<根>\智汇AI.exe" --minimized`，不存在则绝不新建。
- **单版本铁律**：载荷永远从 `versions/<ver>/ihui-app.exe` 启动；稳定态 `versions/`
  只保留 `state.current` 一个版本目录。新版本下载校验后先放 `updates/staged/<ver>/`，
  重启交接前才搬入 `versions/<ver>`；健康确认（Launcher 10 秒健康窗，或新载荷启动后
  12 秒兜底清理）立即清空 `previous` 并删除旧版本目录，绝不再长期留两代。若旧目录被杀软
  或残留进程占用删不掉，新载荷每 30 秒重试直到 `versions/` 只剩当前版本。`pending` 绝不
  允许留在 `versions/`，清理函数只允许 `current` 与十秒健康窗内的 `previous`。重启交接
  `promote_staged_payload` 与 GC 共用进程内 `SINGLE_VERSION_LOCK` 互斥并持锁到退出，
  防止重试中的 GC 把刚搬进 `versions/<pending>` 的交棒目录当成旧版删掉。
- 安装器覆盖安装不保留 `previous`：`state.json` 固定写 `previous: null`，`state.json.bak`
  与新主文件一致；`versions/` 下除本次安装版本外的旧目录（含历史 previous/bad/暂存）一律删除。
  遍历 `versions/*` 时必须显式跳过 `.` 与 `..`：NSIS `FindFirst/FindNext` 会返回这两项，
  漏跳会把整个 `versions/` 乃至安装根目录删空（真机 e2e 已抓到并回归钉住）。
  `pending`/`updates` 属于上一轮更新事务，随显式安装重置。检测到 v2 `state.json` 时，
  安装器 `/UPDATE` 直接以退出码 2 中止（任何模式都不弹窗），防止旧更新链抹掉已暂存版本。
  硬闸同时检查 `/D` 目标目录与注册表里的原安装目录，且不只看 `state.json`：主指针被误删后
  `.bak` / `.tmp` / `launcher-version.txt` 任一仍在，也按 v2 安装拒绝放行，过期注册表不能绕过。
- 安装器写 `state.json` 同样走 `.tmp` + `MoveFileEx(REPLACE_EXISTING|WRITE_THROUGH)` 原子替换，
  写成功后再把新 state 复制为 `.bak`，不会在写失败时留下半截 JSON 或留下指向旧目录的旧备份。
- 安装/卸载发现 Launcher、payload 或旧主程序仍在运行时，**绝不杀进程**：静默安装以退出码 5
  结束且不弹窗；卸载器壳进程的退出码由 NSIS 固定为 0，但同样不弹窗、不杀进程、不继续删除；
  交互模式只提示“请关闭后重试”后退出。用户未保存的草稿不能被安装器替他们关掉。
- WebView2 下载失败、嵌入式安装失败、已有运行时升级失败三条路径，静默安装统一以退出码 6
  结束且不弹窗；交互模式只提示一次，不再使用上游 `Abort "..."` 或重试模态框。
- 全新安装的默认目录会做一次真实写探针；`D:\software` 等归集目录对当前用户不可写时，
  自动回退 `%LOCALAPPDATA%\Programs\<产品名>`，不会等到复制载荷才失败。

回归门禁：

- `node scripts/check-installer-assets.mjs`（guardian 门 61，提交链/安装器改动自动触发）
  同时校验单版本铁律 DSV1-DSV6：Launcher 健康确认必须清空 `previous`、`cleanup_versions`
  不得保留 `bad`/`pending` 目录、更新链只能经由 `staged_version_dir` 暂存并在交接时
  `promote_staged_payload`、应用启动必须接线恢复与兜底 GC、安装器必须写 `previous=null`/
  `pending=null` 并删除 `versions/` 其他目录、安装器 e2e 必须断言只剩当前版本。判据单源
  `scripts/lib/desktop-single-version.mjs`；推送中继接收端复用同一份判据，客户端
  `--no-verify`/commit-tree 绕不过。注入式回归测试见
  `node --test scripts/tests/desktop-single-version.test.mjs`。
- `node scripts/desktop-nsis-template.mjs --check` 会拒绝 `/UPDATE` 硬闸里的 `MessageBox`
  与带字符串的 `Abort`，并强制保留 `/D` 目标 + 注册表目录双路径的
  `state.json` / `.bak` / `.tmp` / `launcher-version.txt` 识别和退出码 2。
- `node scripts/check-desktop-installer-e2e.mjs --installer <setup.exe>` 做真机
  同名进程探针（必须 exit 5 且进程仍活着）→ 安装 → 静默/非静默两次 `/UPDATE`
  → 删掉主 state、只留 `.bak` 或只留 `launcher-version.txt` 再各跑一次 `/UPDATE`
  → 卸载；任何弹窗都会让子进程超时并判红，任何 KillProcess 都会让探针进程消失并判红。
  若本机已有同名客户端在运行（例如生产版开着），按“未判定”exit 2 并说明原因，不误报红；
  运行前快照并在结束后原样恢复 URL 协议、Run 自启值、卸载表与快捷方式，避免测试污染生产
  登记。开发机验证同模板逻辑时可用 `--payload-name <测试载荷名>` 搭配改名测试包隔离进程名。

## 一次更新的完整时序

1. 前端 `useUpdateReady` 启动/每 4 小时/窗口重新可见时拉 feed。
2. feed v2 判定：灰度桶、撤版、回退、`minSupported`、`minLauncher`。
3. 后台下载签名 zip 到 `updates/`，流式 sha256；minisign 验签覆盖整包。
4. 解压到 `updates/staged/<ver>.tmp-*`，逐文件核对 `manifest.json` 的 sha256/大小，再原子改名到 `updates/staged/<ver>`；不提前写进 `versions/`。
5. 只写 `state.pending` + `update-ready.json`，发 `update-v2` 事件；后端自动把主窗口带到前台（show + unminimize + focus），界面出右下角胶囊。**就绪不会自动重启**，安装必须由用户点“立即重启”。
6. 用户点“立即重启”：前端先广播 `desktop-before-close` flush 草稿，250ms 后
   `update_v2_restart` 把 `updates/staged/<ver>` 搬入 `versions/<ver>`，再以退出码 42 交棒。
   兼容旧 Launcher（只认 `versions/<pending>`）也走同一条搬运路径；若旧 Launcher 开机自启时
   把 pending 当缺失丢掉，新载荷启动后会按 `update-ready.json` 恢复 pending。
7. Launcher 收到 42，重新读盘，把 `current` 切到 `pending`，启动新 exe；不重启也行，
   下次正常打开走同一条路径（新 Launcher 启动时自己会把暂存载荷搬入 versions）。
8. Launcher 等 10 秒健康窗：进程提前退出记一次失败；连续两次启动即崩 → 自动切回
   `previous`，写 `rollback-notice.json`，再启动旧版；一旦健康确认立即清空 `previous`
   并删除旧目录（新载荷启动 12 秒后也会做同一兜底清理），磁盘始终只留当前版本。

## 回滚与“不再推坏版本”

- 自动回滚只发生在升级后的首启健康观察窗内：超过 10 秒确认健康后旧版本目录即被删除，
  不再提供“长期保留上一版”的本地回退；设置页/接口的手动回退在健康确认后会返回
  `no-previous-version`。
- 自动回滚后 `state.bad = 坏版本`，`state.previous = null`，旧版成为 `current`；
  坏版本目录随单版本清理一起删除，只在 state 里保留版本号用于抑制重复下载。
- 客户端 `update_v2_check` 看到 feed 仍在推 `bad` 版本会直接抑制（`known-bad`），
  避免“下载→崩溃→回滚→再下载”的死亡循环；发布方修复后必须发**新版本号**。
- 服务端撤版不能依赖本地旧版本回退：单版本策略下本地没有额外版本目录，撤版后应发布
  更高版本号的修复包；`rollbackTo` 仅保留给旧客户端的历史兼容字段。
- 已 stage 的版本被服务端撤版、灰度收缩、或被更强回退目标取代时，客户端会自动
  清 `pending`、`update-ready.json` 和 `updates/staged/`，胶囊消失。
- Launcher 起来的当前版本目录被误删/杀软隔离时，会从 `versions/` 里挑最高且真有
  `ihui-app.exe` 的版本自愈，不会停在“打不开”。

## 发布

```powershell
# 1) 构建 exe（本机 CARGO_TARGET_DIR 可能是 C:\IHUI-Build\target）
pnpm --dir apps/desktop tauri build --no-bundle

# 2) zip + minisign + feed（需 TAURI_SIGNING_PRIVATE_KEY / PASSWORD）
node scripts/desktop-release-v2.mjs `
  --exe C:\IHUI-Build\target\release\ihui-desktop.exe `
  --version 0.1.94 `
  --base-url https://github.com/OWNER/REPO/releases/download/desktop-v0.1.94 `
  --rollout 5 `
  --ts-out apps/web/src/config/desktop-feed-v2.generated.ts
```

- `desktop-payload-v2.mjs` 生成固定布局：根目录 `ihui-app.exe` + `manifest.json`。
- `desktop-feed-v2.mjs` 生成 `schema=2` feed，写入 `payload{url,size,sha256,signature}`；
  `--ts-out` 烘焙进 Web 仓库后，`/desktop-feed.json` 优先返回 v2。
- `--ts-out` 烘焙 v2 时会自动把同目录的 `desktop-feed.generated.ts`（官网下载页快照）里的
  Windows 资产与更新器条目同步成同一版本号，官网下载页与更新源始终同号，无需再手补；
  macOS 等其它平台资产不动，`--no-download-snapshot` 可跳过。
  CI 侧由 `scripts/tests/desktop-feed-snapshot-parity.test.mjs` 对账两快照同号同值，漏同步即红。
  运行期兜底（2026-12-31）：Web 端读取桌面下载快照统一经 `apps/web/src/config/desktop-feed-effective.ts` 派生 —— v2 快照合法时版本号、Windows 资产与 windows-x86_64 更新器条目以 v2 为准，即使快照漏同步，官网下载页、`downloads.json` 与详情页仍与更新源同号。
- 灰度从 1%→5%→25%→100%，`--revoked` 撤版；单版本策略下撤版后发布更高版本修复包，
  `--rollback-to` 仅保留旧客户端兼容语义。
- 低于 `minSupported` 的客户端显示强制更新胶囊，但仍**不自动退出/重启**。

## 已知边界（必须诚实说明）

- 正式对外发布仍需 **Authenticode 代码签名**（Launcher 与 payload exe）；minisign 只保证
  更新包字节完整，不等于 Windows 代码签名信誉。CI 现有的 SignPath 只签安装器，
  zip 载荷需要单独的代码签名步骤。
- 生产 minisign 私钥不在本机；没有生产 key 时 `tauri build` 会在 updater 签名阶段报错。
  本次已用一次性测试 key 跑通完整 build（产物验完即删 key），但测试签名不能对外发布；
  生产环境必须由 CI secret `DESKTOP_TAURI_PRIVATE_KEY` 提供。
- feed v2 前端快照默认 `null`，迁移期继续吐 legacy 安装器 feed；未烘焙 v2 前客户端
  不会走 zip 链，也不会误装安装器。
- 热更新要求安装根对当前用户可写（Tauri NSIS 默认按用户安装；现有 `D:\software\智汇AI`
  可写）。若装进 `Program Files` 且 ACL 只读，下载/解压会失败，但 Launcher 仍会尽力
  启动现有版本；这类机器需要管理员安装包，不能依赖静默热更新。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
