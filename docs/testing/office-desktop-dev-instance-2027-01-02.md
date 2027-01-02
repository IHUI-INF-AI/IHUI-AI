# 桌面端开发实例独立重编译与实机验证（2027-01-02）

## 目标与边界

- 对应任务：`OFFICE-CLOSE-13`（桌面端开发实例重新编译 Rust/Tauri 并实机验证）。
- 全程只使用开发标识 `com.ihui.desktop.dev` 的开发实例，未启动、停止、转发或写入生产客户端 `ihui-app`。

## 首次编译与启动（14:35）

- 工具链：`C:\Users\admin\.cargo\bin\cargo.exe` 1.99.0（调用时临时前置到 PATH）。
- 编译：首次增量编译在 `tray_icon` 的 rmeta 编码阶段出现 rustc panic；设置 `CARGO_INCREMENTAL=0` 后重新编译成功，667 步，耗时 2 分 42 秒；产物 `C:\IHUI-Build\target\debug\ihui-desktop.exe`，112,983,552 字节。
- 启动：`scripts/desktop-dev-saas.mjs --keep-dev-server --visible`（复用 `http://localhost:8801`，`GET /` 200）。
- 进程 pid `15932`，启动时间 `2027-01-02 14:35:14`，窗口标题「智汇AI」，主窗口句柄 `7538416`。
- 独立数据目录：`C:\Users\admin\AppData\Local\com.ihui.desktop.dev`；日志 `logs\ihui-desktop_2027-01-02_06-35-22.log` 记录：
  - `C:\Users\admin\AppData\Roaming\com.ihui.desktop.dev\ai-browser-request-rules.json`（独立 dev 应用标识）；
  - `frontend=http://localhost:8801/`（本地开发前端地址）；
  - `启动探活成功 → 在线态落定`、`启动后按当前显示器落定尺寸:after=Some(PhysicalSize { width: 1843, height: 1008 })`。
- 验证结束后由启动脚本超时机制自动回收 dev 进程，生产客户端未受影响。

## 窗口级复核（15:41）

- 复跑 `desktop-dev-saas.mjs --keep-dev-server --visible`：独立 dev 实例重新编译完成（667 步，1 分 43 秒）；进程 pid `68704`，启动时间 `2027-01-02 15:41:27`，窗口标题「智汇AI」，主窗口句柄 `40437734`，窗口矩形 `1843×1008`。
- 通过 Win32 `PrintWindow` 抓取该开发实例主窗口真实画面（非模拟图、非浏览器测试内核），截图见 `assets/office-close-13/desktop-dev-window.png`（等比缩至 `960×525`）：主导航（AI总管、新建任务、插件市场、自动化、产物、全部功能、模型市场等）、AI 面板与首页主内容均已真实渲染。
- 本次仍只操作 `C:\IHUI-Build\target\debug\ihui-desktop.exe`，未对生产客户端 `ihui-app.exe` 执行任何启动、停止、置前台或数据写入操作。

## 真实鼠键自动交互复核（2027-01-02 19:15）

- 复用独立开发实例（`C:\IHUI-Build\target\debug\ihui-desktop.exe`，开发标识 `com.ihui.desktop.dev`），设置 `IHUI_DEV_CDP_PORT=9333` 通过 `scripts/desktop-dev-saas.mjs --keep-dev-server --visible` 启动，进程 pid `14216`、主窗口句柄 `104007508`、窗口标题「智汇AI」，页面 `http://localhost:8801/`。
- 新增可复现脚本 `scripts/verify-desktop-dev-cdp.mjs`，经开发实例 WebView2 调试口发送真实鼠标与键盘事件（CDP `Input.dispatchMouseEvent` / `Input.dispatchKeyEvent`）：
  - 鼠标点击侧栏折叠按钮，`aria-label` 在「收起」与「展开」间真实切换；
  - 键盘 Tab 按键使焦点从 `INPUT` 移到 `BUTTON`（「AI 对话与 AI 助手开始对话」）。
- 验证期间生产客户端 `ihui-app`（pid `33956`）未被启动、停止、置前台或写入数据。
- 边界：覆盖开发窗口真实鼠键自动交互冒烟，不宣称穷举全部业务页面流程组合。

## 结论与边界

- 已完成独立 dev 标识真实重新编译、实机启动、独立数据目录、真实窗口、窗口级界面渲染、页面加载与在线态验证。
- 未对生产客户端执行任何进程操作或数据写入。
- 窗口级真实界面渲染已留截图证据；真实窗口自动交互复核见下节，生产客户端全程未触碰。