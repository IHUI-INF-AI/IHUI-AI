<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI 数据大屏 · 可交互桌面（v2）

把 `https://www.aizhs.top/admin/monitor/wallboard` 大屏**嵌进桌面本体**：
页面铺满工作区（自动避让底部任务栏）、**鼠标可直接点击操作**、Win+D 显示桌面后页面仍在、
桌面图标自动隐藏、任务栏纯黑，开机自动启动，窗口丢失自动重建。

## 文件

| 文件 | 说明 |
| --- | --- |
| `WallBoardWallpaper.exe` | 守护主程序（编译产物） |
| `WallBoardWallpaper.cs` | 源码（csc 重新编译：`csc /target:winexe /out:WallBoardWallpaper.exe WallBoardWallpaper.cs`） |
| `sign-admin-token.js` | 用 `.env` 的 `JWT_SECRET` 自签 admin 长效 access token（10 年），输出到 `.admin-token` |
| `cdp-inject.js` | 通过 CDP 把 token（httpOnly cookie）与登录快照写进壁纸专用 Chrome 配置目录 |
| `.admin-token` | 当前生效的 admin token 明文（勿外传、勿提交仓库） |
| `ChromeWinDump.exe` / `DefViewLab.exe` / `Q.exe` / `TrayGrab.exe` / `Clicker.exe` / `GrabWin.exe` / `DeskShot.exe` | 排查与验证小工具 |
| `theme-backup.json` | 修改任务栏颜色前的原始注册表值（回退用） |

## 本机永久登录（2026-12-13）

桌面大屏**不需要再登录**：壁纸专用 Chrome 配置目录
`%LOCALAPPDATA%\IHUIWallpaper\profile` 里已注入：

1. admin 的 httpOnly cookie `auth_token`——用本机 `.env` 的 `JWT_SECRET` 自签、**10 年有效**，
   服务端只验签名与用户状态，不依赖数据库会话；
2. localStorage 登录快照 `ihui-auth`（`isAuthenticated + user.roleId=1`），
   admin 页面守卫据此直接放行，冷启动不会跳登录页。

作用范围**仅限这个专用配置目录**：你日常用的 Chrome、其他设备、其他浏览器都不受影响。
守护程序启动 Chrome 时固定带 `--user-data-dir=%LOCALAPPDATA%\IHUIWallpaper\profile`。

### token 失效 / 重建 profile 后如何恢复

```powershell
# 1) 停守护
D:\IHUI-AI\scripts\desktop\wallboard-wallpaper\WallBoardWallpaper.exe --stop
# 2) 重新签 token（读 D:\IHUI-AI\.env 的 JWT_SECRET）
node D:\IHUI-AI\scripts\desktop\wallboard-wallpaper\sign-admin-token.js
# 3) 启动一个带调试端口的临时 Chrome（用壁纸专用目录）
& "C:\Users\Administrator\AppData\Local\Google\Chrome\Application\chrome.exe" `
  --user-data-dir="$env:LOCALAPPDATA\IHUIWallpaper\profile" --remote-debugging-port=9223 about:blank
# 4) 注入 cookie + 登录快照（脚本末尾会优雅关闭 Chrome 让 cookie 刷盘）
node D:\IHUI-AI\scripts\desktop\wallboard-wallpaper\cdp-inject.js
# 5) 重新启动守护
D:\IHUI-AI\scripts\desktop\wallboard-wallpaper\WallBoardWallpaper.exe
```

注意：注入后必须让 Chrome **正常退出**（脚本里的 `Browser.close`）。直接强杀进程会导致
cookie 没有写盘，下次启动仍是未登录。

## 实现要点

1. Chrome 以 `--app` 模式打开大屏，使用**壁纸专用配置目录**（与日常 Chrome 完全隔离，无地址栏）；
2. 找到桌面图标层 `SHELLDLL_DefView`，把 Chrome 窗口 `SetParent` 进去——成为"桌面本体的子窗口"，
   因此鼠标点击直接生效、Win+D 不会被最小化、也不会出现在 Alt+Tab；
3. 窗口精确铺满工作区（`SPI_GETWORKAREA`，1536×816），避开底部 48px 任务栏；
4. 壁纸模式下隐藏 `SysListView32`（桌面图标列表），切换/退出时恢复；
5. 守护循环每 3 秒巡检：窗口丢失→重建、Explorer 重启→重挂、分辨率变化→校正；
6. 任务栏纯黑 = 系统强调色设为纯黑 + 任务栏使用强调色 + 关闭透明效果（注册表，重启 Explorer 生效一次）。

## 日常操作

- **桌面内嵌 ⇄ 普通窗口**：`Ctrl+Alt+B`（或 `WallBoardWallpaper.exe --toggle`）
  - 需要键盘输入（登录、搜索）、或要把桌面图标拿出来用时，切到普通窗口
- **停止并恢复原桌面**：`WallBoardWallpaper.exe --stop`（恢复图标显示、窗口还原）
- **任务栏纯黑开关**：`--taskbar-black` / `--taskbar-restore`（写注册表，需重启 Explorer 生效）
- 开机自启：启动文件夹 `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\IHUI 数据大屏壁纸.lnk`

## 登录过期怎么办

正常情况下**不需要再登录**（见上方「本机永久登录」）。若哪天页面又显示"登录已过期"
（比如手工清过 `%LOCALAPPDATA%\IHUIWallpaper\profile`、或服务端 JWT_SECRET 轮换）：

1. 按上文「token 失效 / 重建 profile 后如何恢复」五步重跑一遍注入；
2. 或者临时人工登录：`Ctrl+Alt+B` 切出普通窗口 → 登录 `aizhs.top` → 再 `Ctrl+Alt+B` 回桌面。

## 实现要点

1. Chrome 以 `--app` 模式打开大屏（复用默认用户目录的登录态，无地址栏）；
2. 找到桌面图标层 `SHELLDLL_DefView`，把 Chrome 窗口 `SetParent` 进去——成为"桌面本体的子窗口"，
   因此鼠标点击直接生效、Win+D 不会被最小化、也不会出现在 Alt+Tab；
3. 窗口精确铺满工作区（`SPI_GETWORKAREA`，1536×816），避开底部 48px 任务栏；
4. 壁纸模式下隐藏 `SysListView32`（桌面图标列表），切换/退出时恢复；
5. 守护循环每 3 秒巡检：窗口丢失→重建、Explorer 重启→重挂、分辨率变化→校正；
6. 任务栏纯黑 = 系统强调色设为纯黑 + 任务栏使用强调色 + 关闭透明效果（注册表，重启 Explorer 生效一次）。

## 已知边界

- 页面内键盘输入在"桌面内嵌"模式下不一定可靠，需要打字时按 `Ctrl+Alt+B` 切出来；
- Explorer 崩溃/重启后，页面窗口会被重建（约 5~15 秒恢复），属预期行为；
- 打开其他应用窗口会正常盖住桌面页面，最小化后恢复显示。

## 2026-12-13 补充（PWA 提示改版与部署修复）
- PWA「安装到桌面」提示已改为整个界面右下角紧凑小卡片，弹出后 30 秒自动关闭（改动在 apps/web/src/components/common/PWAInstallPrompt.tsx 与 layout/GlobalShell.tsx）。
- 壁纸 Chrome 启动参数已加 `--remote-debugging-port=9223`（仅本机回环），用于登录态注入与截图诊断；cookie 丢失时：停守护 → 手动起带 9223 的 profile 实例 → `node cdp-inject.js` → 优雅关闭 → 重启守护。
- 生产绿实例 nssm 环境变量 IHUI_BUILD_DIST 已从 .next-green6 修正为 .next-green（与 deploy-main 部署目录一致）；蓝实例仍为 .next-blue4（回滚位，未动）。

## 2026-12-13 夜间：去掉浏览器顶部栏
- Chrome --app 窗口自带一条深色标题栏（"IHUI AI · 生产在线监控大屏"），属 Chrome 自绘，系统样式去不掉。
- 方案：挂载时把窗口整体上移 CaptionH=36px、高度加回同值，标题栏被 SHELLDLL_DefView 裁剪出可见区，页面内容正好从工作区 0 像素铺满到 816（视口实测 1524×818），底部任务栏（纯黑）不受影响。
- 若 Chrome 版本升级导致标题栏高度变化：改 WallBoardWallpaper.cs 的 CaptionH 常量（当前 36 = 标题栏 30 + 边框 6），重新 csc 编译并重启守护即可。

## 2026-12-13 深夜：改用原生 WebView2 宿主（彻底无浏览器 UI）
- 新宿主 WallWebViewer.exe（源码 WallWebViewer.cs）：无边框 WinForms 窗口承载 WebView2，直接挂进桌面层（SHELLDLL_DefView）。没有标题栏、没有地址栏、没有任何 Chrome 元素，页面从工作区 0 像素铺满，不需要负偏移裁切。
- 依赖：系统需已安装 WebView2 Runtime（本机 C:\Program Files (x86)\Microsoft\EdgeWebView\Application\158.0.4370.61）；SDK DLL 从 NuGet 包 Microsoft.Web.WebView2 1.0.2903.40 解压（本机解压目录 D:\DevEnv\Tools\webview2-sdk），把 lib\net462 下 Core/WinForms 两个 DLL 和 runtimes\win-x64\native\WebView2Loader.dll 复制到本目录。
- 登录：读取同目录 .admin-token，注入 auth_token cookie + localStorage 登录快照；用户数据目录 %LOCALAPPDATA%\IHUIWallpaper\wv2 持久化，一次登录长期有效，仅本机。
- 调试：内置 --remote-debugging-port=9224（仅本机回环），可用 CDP 截图/取值/点击。
- 命令与热键与旧版一致：--stop / --toggle / --taskbar-black / --taskbar-restore，Ctrl+Alt+B 切换内嵌/普通窗口。
- 开机自启 lnk 已改为 WallWebViewer.exe；旧 WallBoardWallpaper.exe 保留作后备，不再自启。
- 编译：csc /nologo /target:winexe /out:WallWebViewer.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /r:Microsoft.Web.WebView2.WinForms.dll WallWebViewer.cs

## 2026-12-13：大屏专注默认布局
- 壁纸首次加载注入 localStorage `sidebar-collapsed=true`（仅当用户从未手动调过），左侧导航默认收成 60px 图标条，之后尊重用户手动展开/收起。
- 前端 `stores/ai-panel.ts` 调整：`?view=wallboard` 大屏视图默认不弹 AI 面板（壁纸/投屏首屏只有数据），用户仍可手动点开；其他页面维持原规则。
- 生产 BUILD_ID=jyeH5K12cNgV6AYaHfTYG 已部署并验证（AI 面板不在、侧栏折叠）。

## 2026-12-13：一键安装（迁移新电脑自动生效）
新电脑克隆仓库后，一条命令完成全部配置（无需管理员）：
```
powershell -ExecutionPolicy Bypass -File scripts\desktop\wallboard-wallpaper\setup-wallpaper.ps1
```
脚本做的事：
- 检查 WebView2 运行时，缺失时自动下载静默安装
- 校验运行文件（WallWebViewer.exe + 3 个 WebView2 DLL，均已随仓库入库），缺失才从 NuGet 下载 SDK 本地编译
- 写入 admin 10 年登录令牌（内嵌默认值，可用 -Token 覆盖）
- 创建开机自启快捷方式（当前用户 Startup）
- 任务栏设为纯黑（已是纯黑则跳过，避免重复重启资源管理器）
- 启动壁纸并挂载到桌面，输出最近日志

可选参数：`-Token <jwt>` 覆盖令牌；`-SkipTaskbar` 不改任务栏；`-NoStart` 只安装不启动；`-Uninstall` 卸载（停壁纸、恢复任务栏、删自启）。

## 2026-12-13：项目自带自动装配（迁移新电脑无需任何手动脚本）
- IHUI-DEPLOYLOOP 服务每轮（120s）自动调用 `ensure-wallpaper.ps1`：检测桌面会话（无桌面自动跳过）→ 注册计划任务 `IHUI-DesktopWallpaper`（用户登录触发、交互式、最高可用权限）。
- 计划任务执行 `session-boot.ps1`：补齐 `.admin-token`（内嵌 10 年令牌）、开机自启快捷方式、任务栏纯黑，启动壁纸并做 10 秒健康检查（WebView2 未初始化则自愈重试一次）。
- 迁移新电脑：clone 仓库 + 恢复 IHUI-DEPLOYLOOP 服务（原有运维流程）即可——壁纸自动装配、登录自动挂载，不需要再单独跑任何脚本。
- `setup-wallpaper.ps1` 仅作为「立刻在当前会话生效 / 卸载」的可选手动入口。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
