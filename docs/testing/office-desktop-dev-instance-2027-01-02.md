# 桌面端开发实例独立重编译与实机验证（2027-01-02）

## 目标与边界

- 对应任务：`OFFICE-CLOSE-13`（桌面端开发实例重新编译 Rust/Tauri 并实机验证）。
- 全程只使用开发标识 `com.ihui.desktop.dev` 的开发实例，未启动、停止、转发或写入生产客户端 `ihui-app`。
- 本机生产客户端 `ihui-app.exe` 在验证前后保持同一运行实例（pid `58912`，启动时间 `2027-01-02 14:04:11`，窗口标题「智汇AI」）。

## 编译产物

- 工具链：`C:\Users\admin\.cargo\bin\cargo.exe` 1.99.0（本次调用时临时前置到 PATH）。
- 过程：首次增量编译在 `tray_icon` 的 rmeta 编码阶段出现 rustc panic；设置 `CARGO_INCREMENTAL=0` 后重新编译成功，667 步，耗时 2 分 42 秒。
- 产物：`C:\IHUI-Build\target\debug\ihui-desktop.exe`，112,983,552 字节，修改时间 `2027-01-02 14:35:12`。
- 目标目录由仓库 `scripts/lib/build-dir.mjs` 统一指定为 `C:\IHUI-Build\target`；本轮未触碰安装版客户端目录。

## 启动与实机证据

启动入口：`scripts/desktop-dev-saas.mjs --keep-dev-server --visible`（复用 `http://localhost:8801` 现有开发服务，`GET /` 返回 200）。

- 进程：`ihui-desktop.exe` pid `15932`，启动时间 `2027-01-02 14:35:14`，窗口标题「智汇AI」，主窗口句柄 `7538416`。
- 独立数据目录：`C:\Users\admin\AppData\Local\com.ihui.desktop.dev`（WebView2 数据与日志均在 dev 目录落盘；生产目录 `C:\Users\admin\AppData\Local\com.ihui.desktop` 未写入）。
- 开发实例日志：`C:\Users\admin\AppData\Local\com.ihui.desktop.dev\logs\ihui-desktop_2027-01-02_06-35-22.log`（本地时间 `2027-01-02 14:35:21` 起记录）：
  - `[browser-adblock] ... C:\Users\admin\AppData\Roaming\com.ihui.desktop.dev\ai-browser-request-rules.json` 证明运行在独立 dev 应用标识下。
  - `[auto-refresh] 后端基址: frontend=http://localhost:8801/ ... 来源=配置初始 URL` 证明加载的是本地开发前端。
  - `[window-show] site=page_load_started_or_finished ...` 与 `[auto-refresh] 启动探活成功 → 在线态落定` 证明页面实际开始加载并进入在线态。
  - `[desktop] 启动后按当前显示器落定尺寸:after=Some(PhysicalSize { width: 1843, height: 1008 })` 证明真实物理窗口创建完成。
- 验证结束后，由启动脚本的超时机制自动回收了本次 dev 实例进程树；再次查询 dev 进程已退出，生产客户端仍为原 pid 运行中。

## 结论与边界

- 已用独立 dev 标识真实重新编译并实机启动桌面端开发实例，完成独立数据目录、真实窗口、页面加载与在线态验证。
- 未对生产客户端执行任何进程操作或数据写入；验证期间未触碰 `ihui-app.exe`。
- 本机桌面窗口级鼠标交互未纳入本次自动证据（桌面窗口抓取接口多次超时），已如实标注在交付的未解决边界中。
