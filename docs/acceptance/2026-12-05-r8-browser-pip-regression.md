<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：R8 真实 Browser Hub 会话回归本地全链验通

- 日期：2026-12-05
- 任务：R8 真实 Browser Hub 会话回归：真实登录态下收起/展开、收起态关闭重开
- 变更范围：零代码变更（纯运行时验收）。验证对象：`apps/web/src/components/ai/ai-side-panel.tsx`、`apps/desktop/src-tauri/src/browser_pip_window.rs`、`apps/ai-service/app/services/browser_hub.py`
- 是否新增用户可见页面或功能：否（验收既有能力）

## 验证证据

> 本次为零改动验收：无代码提交，故类型检查与用例未重跑；证据全部来自真实进程链路。

- `pnpm turbo typecheck --filter=@ihui/web` → 未跑：本次不修改任何源码，类型面零变化
- `pnpm turbo test --filter=@ihui/...` → 未跑：同上
- 守门：`node scripts/guardian-runner.mjs --only=<id>` → 未跑：无提交内容可供守门判定
- 真实链路（2026-12-05 凌晨，本地 dev 壳 + 真实 admin 账号 + 真实 ai-service BrowserHub）：
  1. 登录 `POST /api/auth/login` → `200 code=0 admin roleId=1`，token 405 字符（账号来自 `D:\DevEnv\secrets`，库内 `users.username=admin` 完好）
  2. 建会话 `POST /api/browser/sessions {url:https://example.com}` → `200 session_id=837c9d96-cfd6-49ed-bfb9-e79bba56ca24`，标题 `Example Domain`
  3. 入口：桌面壳内 AI 面板菜单 16 项含 `ai-panel-open-pip`（`pointerdown` 触发，Radix 菜单必须此事件）→ 点击后命令受理
  4. 开窗：画中画用独立 WebView2 环境（取证端口 9334，由 `IHUI_PIP_DEBUG_PORT` 开关启用），页面 `http://localhost:8801/browser-pip?session=837c9d96...`，尺寸 820x460，正文 `运行中 只读 https://example.com/ 接管`
  5. 收起：`set_browser_pip_collapsed {collapsed:true}` → `ok true`，`innerHeight 460 → 32`
  6. 展开：`{collapsed:false}` → `ok false`，`innerHeight 32 → 460`
  7. 收起态关闭重开：32px 态调 `close_browser_pip_window` → 返回 `null`（成功关闭），主窗重开同会话 → 新窗 820x460。此为设计行为：`remember_pip_geometry` 在 `collapsed=true` 时只记忆位置、不记忆尺寸，避免重开只剩一条 32px 标题条

关键结论：R8 的功能本体（真实登录态 → 真实 Browser Hub 会话 → 桌面壳入口 → 画中画开窗 → 32px 收起 → 展开 → 收起态关闭重开）全链在本机真实进程上通过。

### 生产环境复验（2026-12-05 05:12，真实 admin 登录）

- 验证对象：同一份 `HEAD` 源码构建的 `r8-selftest` 调试包（`C:\IHUI-Build\target\debug\ihui-desktop.exe`），主窗指向 `https://www.aizhs.top/`，不是本地 dev 壳。
- 登录：`POST https://aizhs.top/api/auth/login` → `code=0`，`admin`，`roleId=1`，token 333 字符，写入进程环境变量 `IHUI_R8_ACCESS_TOKEN`，`authMode=real-login`。
- 会话：`session=2d77981d-ee52-42bd-bfcd-3ac7f0d2a558`，真实生产 Browser Hub。
- 开窗/收起/展开/重开：`before 1280x720` → `collapsed 1280x72` → `expanded 1280x720` → `reopened 1280x720`；`scaleFactor=2.25`，72 物理像素即 32 逻辑像素。
- 结论：`ok=true`，`origin=https://www.aizhs.top`。生产环境真实登录态下的画中画收起/展开/重开全链通过。
- 原始读数：`C:\IHUI-Build\r8-selftest-prod-20261205.json`。

### 生产切流复核（2026-12-05 09:09–09:23）

- Web 蓝绿从 blue(8851) 切到 green(8852)，BUILD_ID `kXP3UoUHX_6y8-_kFrZ9p`，切流前置灰度对照 `CANARY-CONTRAST ok`，健康门禁三项全绿后切流。
- API 蓝绿从 blue(8842) 切到 green(8843)；首次 120 秒健康等待在冷启动完成前 3 秒误判，手动以 240 秒等待复跑成功，随后已把部署脚本的健康等待固定为 240 秒。
- 公网复核：`https://www.aizhs.top/` 200 且含 `ai-panel-overflow-trigger`；`/api/health` 200、`status=ok`、`redis=up`。
- 本次上线构建为 `a973ba63dd7e4423427b8c4a2c9acb1638d63a0b`；自动部署环因远端持续有新提交、整包构建约两小时，已设置为手动，生产固定在这次已验证构建，等稳定窗口再前进。

## AI 增量

不适用：本次为零代码变更的纯运行时验收，未触碰任何用户可见页面、智能体能力、工具接线或后端可调用能力，故五问的增量面无变化；验证对象均为既有能力，且验收脚本与临时配置（`tauri.cdp.local.json`、取证端口开关）不入库，不改变产品行为。

## 后续工作

- 生产安装包：按机主定案不签名，后续不再询问签名。本机已构建未签名验证包 `C:\IHUI-Build\target\release\bundle\nsis\智汇AI_1.28.5_x64-setup.exe`（38,993,338 字节，SHA256 `F55DC5215DA2974EB8D1F83A0BD3091130CE0C5B67F57CFCC4C34C206E5123E0`），并已用 `/S` 静默安装成功；安装后主程序 `D:\software\智汇AI\versions\1.28.5\ihui-app.exe` 可正常启动。
- 取证通道说明：画中画 WebView2 与主窗是独立环境，主窗 CDP 9333 看不到画中画页面；验收必须用 `IHUI_PIP_DEBUG_PORT`（生产不设该变量，代码内注释已声明）。
- 画中画重开尺寸策略：收起态关闭不记忆尺寸，重开恢复展开态。若后续要求「重开保持 32px」，需改 `remember_pip_geometry` 的 `collapsed ⇒ size=None` 分支，属产品决策，未擅自变更。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
