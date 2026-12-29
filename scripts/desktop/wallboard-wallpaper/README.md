<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI 桌面壁纸宿主（WallWebViewer）

把 IHUI 页面作为**可交互桌面壁纸**铺在 Windows 桌面上：无边框、无地址栏、不遮挡任务栏，鼠标可直接点页面里的按钮。
`WallWebViewer.exe`（WinForms + WebView2）把窗口挂进资源管理器桌面层 `SHELLDLL_DefView`，所以它是桌面的一部分，不是浏览器窗口。

## 两种模式

| 模式                 | 页面                       | 谁能用                      | 令牌                     | 热键         | CDP  |
| -------------------- | -------------------------- | --------------------------- | ------------------------ | ------------ | ---- |
| admin 大屏（默认）   | `/admin/monitor/panels?view=wallboard` | 仅 admin（令牌 `roleId=1`） | 本机注入长期令牌         | `Ctrl+Alt+B` | 9224 |
| 首页常驻（`--user`） | 站点首页                   | 任意已登录用户              | 不注入令牌，用户自行登录 | `Ctrl+Alt+H` | 9225 |

两种模式互斥：同一时刻只挂一种。互斥锁分别为 `Local\IHUI.Wallboard.WebView2.Host` 与 `...Host.User`，进程不会互相踢掉。

admin 大屏模式加载完成后会自动折叠左侧导航（收成图标条）并最小化 AI 面板（只留拖拽手柄条），同时隐藏工作区标签条、监控版块导航与外层滚动条，并按 90% 页面缩放显示（可多露一截面板），让大屏内容从屏幕顶端铺满；大屏页头保留页面自带的视图切换器（只显示「数据大屏」「成本利润」两个按钮），可在生产监控大屏与模型成本利润大屏之间一键切换。切交互窗口后手动重开的面板不会被反复收起。WebView2 渲染进程异常退出时宿主会自动重载页面恢复显示；登录态 cookie 丢失落到 `/sso/login` 时宿主会自动补种令牌并返回大屏（5 分钟最多一次）；每 6 小时还会主动整页重载一次，清理长挂机积累的渲染状态。

## 目录内容

| 文件                                                                                             | 说明                                                                                                                      |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `WallWebViewer.cs`                                                                               | 宿主源码（双模式、自启管理、任务栏配色、巡检自愈）                                                                        |
| `WallWebViewer.exe`                                                                              | 编译产物，随仓库入库，现场无需编译                                                                                        |
| `Microsoft.Web.WebView2.Core.dll` / `Microsoft.Web.WebView2.WinForms.dll` / `WebView2Loader.dll` | WebView2 运行库，与 exe 同目录即可运行                                                                                    |
| `ensure-wallpaper.ps1`                                                                           | 装配入口：注册计划任务与会话引导；仅 admin 机器继续执行，普通机器直接跳过                                                 |
| `session-boot.ps1`                                                                               | 登录或触发时补齐令牌、自启项、任务栏配色并启动宿主；`%LOCALAPPDATA%\IHUIWallpaper\mode.txt` 为 `user` 时不装配 admin 大屏 |
| `setup-wallpaper.ps1`                                                                            | 可选手动入口：立刻在当前会话生效，或 `-Uninstall` 卸载                                                                    |
| `.admin-token`                                                                                   | 本机令牌缓存，不入库、不随仓库分发                                                                                        |

## 自动链路

`IHUI-DEPLOYLOOP` 每轮调用 `ensure-wallpaper.ps1` → 注册计划任务 `IHUI-DesktopWallpaper` → 用户登录时由 `session-boot.ps1` 启动宿主。
宿主每 3 秒巡检一次：桌面层句柄丢失、被别的窗口盖住、被资源管理器重挂，都会自动挂回去。

## 常用命令

```powershell
# admin 大屏：安装自启并立即挂载
WallWebViewer.exe --install-autostart

# 首页常驻模式（普通用户由桌面端设置页一键开启，命令行等价写法如下）
WallWebViewer.exe --user --install-autostart
WallWebViewer.exe --user

# 切换 / 停止（--stop 同时停两种模式并还原桌面与任务栏）
WallWebViewer.exe --toggle
WallWebViewer.exe --stop

# 移除自启
WallWebViewer.exe --remove-autostart
WallWebViewer.exe --user --remove-autostart
```

桌面端「设置 → 桌面端 → 首页常驻桌面」调用同一能力（命令 `set_home_wallpaper_mode`），用户无需记命令。

## 重新编译

```bat
csc /nologo /codepage:65001 /target:winexe /out:WallWebViewer.exe ^
  /r:System.Windows.Forms.dll /r:System.Drawing.dll ^
  /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll ^
  WallWebViewer.cs
```

编译后同步一份到 `apps/desktop/src-tauri/wallboard/`，安装包按 `tauri.conf.json` 的 `bundle.resources` 一起分发。

## 排障

| 现象                     | 处理                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| 桌面没有壁纸             | 看 `%LOCALAPPDATA%\IHUIWallpaper\host.log`，确认有 `mounted defview=<句柄> 1920x1020`     |
| 被任务栏挡住或只显示一半 | 工作区取 `SystemParametersInfo(SPI_GETWORKAREA)`；任务栏若未自动隐藏需检查任务栏设置      |
| 页面空白                 | 确认站点可访问；缺运行时装 Edge WebView2 Runtime                                          |
| 大屏模式未登录           | 令牌过期时以 admin 身份重跑 `ensure-wallpaper.ps1`                                        |
| 想彻底退出               | `WallWebViewer.exe --stop`，再删自启项与计划任务，或运行 `setup-wallpaper.ps1 -Uninstall` |
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
