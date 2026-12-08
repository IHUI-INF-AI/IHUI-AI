<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：桌面端内置浏览器的 AI 操作加了页内确认与交收权闭环

- 日期：2026-12-05
- 任务：现场修复（桌面端内置浏览器 AI 自主操控三处收尾）
- 变更范围：桌面（Tauri/Rust：`embedded_browser_agent.rs`、`embedded_browser.rs`、`embedded_browser_dock.rs`、`desktop_browser_selftest.rs`、`Cargo.toml`）、web（`use-agent-control.ts` 与测试）、`packages/types`（`agent-control.ts`）、ai-service（`mcp_server.py` 动作清单）、docs（`docs/engineering/desktop-browser-ai-control.md` 与 29 步绿证）
- 是否新增用户可见页面或功能：是（页内确认条、交收权胶囊与顶部提示条首次在停靠形态可见）

## 验证证据

- `cargo test --lib embedded_browser` → 40 passed（含 8 个确认状态机单测与 1 个「审计目录名 = 打包标识符」防漂移断言）
- `node scripts/check-desktop-browser-actions-parity.mjs --worktree` → Rust / web / ai-service 三处动作表各 19 项逐项一致
- web `use-agent-control-desktop-browser.test.ts` → 3 passed（断言动作清单含 `confirm`、长度 19）
- api `agent-control-ui.test.ts` → 28 passed
- 守门：`node scripts/check-gate-wiring.mjs --staged` → rc=0，R1/R2/R4 零红，R5 撞号 0
- 真实链路：`IHUI_DESKTOP_BROWSER_SELFTEST=1` 真机自检 → `ok=true`、29 步、22882ms、截图 123200 字节；四步 `ok=false` 是预期否定断言（`USER_TAKEOVER` / `CONFIRM_REQUIRED` / `CONFIRM_REJECTED` / `CONFIRM_TIMEOUT`）。其中 `confirm_approved` 在等条子出现后先 `location.reload()`，断言新文档里确认条仍为 flex（停靠形态 `on_page_load` 补推状态，2026-12-05 修）；`confirm_remembered` → `remember_first_click` → `remember_second_click` 三连证明「记住 5 分钟」窗口有效；新增 `audit_log` 一步按自检开始时的行数基线取新写行（本轮 148 → 160，新增 12 行），断言 `requested`/`approved`/`consumed`/`remembered_hit` 四类事件都在，历史行不作数
- ai-service 配套（2026-12-05 补修）：`confirm` 分支整单超时抬到 65 秒、并随 `waitSecs` 联动抬到 `max(65000, waitSecs*1000+5000)`，其中 `waitSecs` 先按端侧上限钳进 5..180（不钳的话模型传 999 会白等 1004 秒）；`tests/test_mcp_server_coverage.py::TestDesktopBrowserTool` → 11 passed
- 端侧配套（2026-12-05）：`waitSecs` 可调 5..180 秒；`CONFIRM_BUSY` 并发拒绝（已有未决条时第二次 confirm 不覆盖）；确认条带剩余秒数倒计时；「同意并记住 5 分钟」只认一对完全相同的动作+目标指纹、拒绝即收回；关窗即取消（独立窗销毁或停靠栏关闭时等着的确认立刻到期，走同一 `CONFIRM_TIMEOUT` 出口）；本地审计落在 `%APPDATA%\com.ihui.desktop\agent-confirm-audit.jsonl`（目录名 = 打包标识符，单测钉住防漂移；旧 `ihui-desktop` 目录的历史文件首次写审计时自动搬迁）

## AI 增量

### 它让 AI 多做了什么

智能体能在用户的真实桌面浏览器里连续操作网页，遇到提交表单、支付、删除这类敏感动作时会停下来等用户在页面内点「同意执行」，不再靠模型在对话里自报"用户已同意"就把动作做掉。

### 用户从哪个入口交给 AI

桌面端内置浏览器右侧停靠栏的页面内胶囊「AI 操作中」；AI 主动交还控制权时同一位置变「等你操作」，顶部另有一条 32 像素高的非阻断提示条带「我已完成」按钮。

### 空态与错误态能否交给 AI

能。窗口没开或标签页被全部关掉时，发起交收权会先自动开一张兜底页并挂上提示条，用户点「我已完成」后 AI 拿到结论继续；容器找不到可挂提示的页面时返回 `openedPage` 标记，调用方据此知道是自己开的页。

### 后端能力是否可被智能体调用

可。19 个浏览器动作经 Tauri 命令 `embedded_browser_agent` 暴露，`confirm` 已同时登记进 Rust `AGENT_ACTIONS`、web `DESKTOP_BROWSER_ACTIONS`、ai-service `_DESKTOP_BROWSER_ACTIONS` 三处，并可通过 MCP 的浏览器工具被编排。

### 上下文是否贯通

贯通。交收权有 `idle/operating/waiting_user/user_taken` 四相，`operating` 状态 120 秒无新动作按 idle 上报；确认凭据绑定动作、选择器、地址、方向、金额、标签页、序号、清空标志、文本哈希共九元指纹，指纹不符回 `CONFIRM_MISMATCH` 并带原始动作，AI 能据此换选择器或放弃。

## 后续工作

- 真机自检里的 api 链探针在主窗无有效登录态时如实返回 401、未纳入本次绿证；12-01 那次 api 链绿证仍然有效，待有登录态的环境补跑。
- 共享工作树仍有 16 个他人暂存区里的旧 blob（`[298]` 门会拦提交），另有 2 个正在被编辑的文件，需归属会话各自收敛。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
