<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 空态「交给 AI」预填落地实测（2026-12-08 深夜）

## 验证证据

- 浏览器（内置浏览器，`http://localhost:8801/master/agents`，1280x960）：点「交给 AI 排查」后右侧 `aside` 展开「AI总管」，输入框出现完整提示词「我在使用 IHUI AI 时遇到问题,帮我排查一下:渠道 list,错误码 —,发生时间 2026-12-08T13:54:23.435Z,错误原文 —」，按钮态转「已交给 AI」。
- 门 338：`face=head total=936 shell=776 pageLevel=158 exempt=2 missing=0 coverage=100.0% state=ok`。
- 门 337：HEAD 面 `已接 AI=122 白名单=130 非空态=37 未覆盖=0`。
- 门 334：`ok=23 exempt=8 bad=0 undetermined=0 state=ok`（含本报告）。
- 单测：`ai-entry-coverage` 7 例、`ai-ask-bridge` 6 例、`prompt-draft-prefill` 5 例，共 18 例全绿。
- 浏览器二次实测（2026-12-09 凌晨，热更新后）：点「交给 AI 排查」→ 按钮转「已交给 AI」、输入框出现**本次新**提示词（发生时间 `2026-12-08T15:14:43.138Z`）、消息自动发出并进入「AI 正在生成中」；模型侧仍返回失败，已在 `llm_gateway.py` 定位到全局 `LLM_PROXY_URL` 覆盖本地 Ollama 的根因方向。
- 三边同源：以 `git ls-remote origin refs/heads/main` 现读为准（本轮末次读数 `2898dabd303c6098d208cdfff0d01490bd0ff9b6`），交付提交为两远端祖先。

## AI 增量

### 它让 AI 多做了什么

页面空态不再只丢一句「暂无数据」：点一下按钮，智能体拿到的是一句带渠道、错误码、时间与空态原文的完整请求，并且它一定会出现在输入框里（不再出现「点了没反应」「面板开了输入框却空」）。另外共享屏推广中心补上了空态出口，RN 与小程序共用同一份实现，三端同时获得该能力。

### 用户从哪个入口交给 AI

Web 空态/错误态里的「交给 AI 排查」按钮（`AiAssistButton`，渠道 `list`），点击调用 `handoffToAi`；面板本身另有侧栏 AI 总管（Ctrl+U）、面板顶部 `PageAssistChip`、手机底栏 `mobile-ai-button` 三处常驻入口，本轮实测走空态按钮这条最短路径。

### 空态与错误态能否交给 AI

能，且本轮修了三个真实故障：一是草稿水合把刚写入的提示词覆盖成空串（抽出纯判据 `shouldKeepPrefill` 拦截，5 例单测）；二是面板会话区跑独立窗格 store，根单例写入流不到（`handoffToAi` 补 `broadcastToChatPanes` 广播 + `setPendingAiPrompt` 一次性交接槽双保险，输入框首挂载取走并落桶）；三是点击瞬间的动态 chunk 加载失败降级为「不影响预填」（先写交接槽、后懒加载 store）。

### 后端能力是否可被智能体调用

不新增后端能力：预填只写前端草稿（本地加密桶 + 既有 `/api/chat/drafts`），发送走既有 `/api/chat` 会话链路，错误态诊断走 `POST /api/ai-assist/diagnose`；两者都在带权限契约的工具清单内，智能体可直接编排。

### 上下文是否贯通

贯通：提示词由 `buildAiAssistPrompt` 单源生成（渠道、错误码、发生时间、原文）；跨实例交接由一次性槽保证「同一段提示词只被一个输入框消费一次」，落桶后切端/刷新可读回；面板侧 `PageAssistChip` 另带当前路由与可见错误，两者不冲突。

## 后续工作

- 小程序「空态点问 AI 跳 `/pkg-ai/ai/chat?prompt=…`」仍只有静态实现与共享层契约，需开发者工具或真机回归一次。
- 模型生成侧本轮仍失败，根因已定位：ai-service 的 `LLM_PROXY_URL=http://127.0.0.1:7897` 把所有出网请求（含本地 Ollama）一并走代理；本机 Ollama 已用静默启动器拉起（模型 `qwen3.5:4b`，`/api/chat` 与 `/v1/chat/completions` 直连均通）。下步在 `llm_gateway.py` 为本地地址补 NO_PROXY 或对 ollama provider 显式绕开代理，重启后复测一次完整对话。
- RN 端 `ai-ask-pending` 跨屏交接只有单测覆盖，未上真机。

## 环境修复记录（2026-12-09 凌晨）

- lint-staged 由空目录修成可执行实体：解包 `lint-staged@17.3.0` 到 `node_modules/lint-staged`，并按包内依赖把 `picomatch@4.0.5` 放进嵌套 `node_modules`；`node node_modules/lint-staged/bin/lint-staged.js --version` 输出 `17.3.0`，pre-commit 链不再因 `MODULE_NOT_FOUND` 打回。
- `~/.ssh/config` 首字节带 UTF-8 BOM 导致 `Bad configuration option`：因 `.ssh` 目录 ACL 拒绝原地改写，改为写无 BOM 副本 `D:/DevEnv/secrets/ssh-config-ihui` 并设仓库级 `git config core.sshCommand "ssh -F D:/DevEnv/secrets/ssh-config-ihui"`；`git ls-remote origin refs/heads/main` 已验证成功。
- 本机 Ollama 服务：`D:\DevEnv\Ollama\ollama.exe serve` 经 `deploy/silent-guard/run-hidden.py` 静默拉起（零控制台窗口），模型目录沿用 `C:\IHUI-AI\.DevEnv\cache\ollama\models`（`qwen3.5:4b`、`qwen2.5:7b-local`、`qwen2.5:3b-local`）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
