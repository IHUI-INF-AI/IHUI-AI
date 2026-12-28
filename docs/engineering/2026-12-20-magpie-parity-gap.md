<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Magpie 能力对标与差距清单（2026-12-20）

> 对标物：**yetone/magpie**（GitHub 50.5k★ / 4.8k fork / 13,038 commits，MIT，Go + JS，2026-09-23 创建，官网 usemagpie.ai）。
> 口径（2026-12-20 用户选定）：**功能级复刻、自己写**（不搬 Go 源码）；**先网关、后工具**。
> 现状逐条现读自 `apps/api` / `packages/database` / `apps/web` / `apps/desktop` 当前工作树。

## 一、Magpie 是什么

一句话：把一个人手上所有 AI 套餐、API Key 和本地模型收进一个本地网关（`127.0.0.1:3425`），
让 Claude Code、Codex、Gemini CLI 等 70+ 编码 Agent 从同一张表里挑任意模型用；某个账号额度用尽，自动换下一个。

## 二、Magpie 能力全景

| 模块                  | 能力要点                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 网关协议              | OpenAI Chat、OpenAI Responses、Anthropic Messages、Gemini 四协议互通（含流式、工具调用、思维链）；`OPENAI_BASE_URL` / `ANTHROPIC_BASE_URL` / `GOOGLE_GEMINI_BASE_URL` 三条环境变量即可接入；网关访问密钥                                                                                                                                                                                                                                                                                                  |
| 供应商 Providers      | 订阅登录（Claude / ChatGPT / Copilot / Gemini Code Assist / Antigravity / Grok / Devin / Cursor…）；API Key 预设 30+（Anthropic、OpenAI、Gemini、DeepSeek、Kimi、GLM、MiniMax、StepFun、Qwen、百度千帆、腾讯云、华为云、火山方舟、Mistral、Groq、xAI、OpenRouter、SiliconFlow、NVIDIA NIM、ModelScope、Ollama、LM Studio…）；自定义 OpenAI/Anthropic 兼容 URL；模型目录 = 厂商接口 + models.dev 元数据（名称、reasoning levels）；Import（CC Switch / Claude Code / Codex / Alma）；每个 key/账号独立代理 |
| 订阅与账号            | 每 provider 多账号；读本机 Claude Code / Codex 登录态当订阅用；Claude 走本机 `claude` 二进制 + MCP 工具桥；每日预热 5 小时窗口                                                                                                                                                                                                                                                                                                                                                                            |
| 路由 Routing          | 单 provider 多账号/keys 策略：smart / order / drain / pace-drain / rotate / usage / pace / weight / fast；cheap / free-cheap / fit（组级）；fallback 列表；**路由组 `group/<id>`**（多模型、跨供应商合成一个模型名，组可嵌套）；**同名自动组 `auto/<model>`**；**意图路由**（小模型读每轮，简单给便宜模型）；会话粘性（prompt cache 保护）；路由实时视图                                                                                                                                                  |
| 模型选择与 Agent 配置 | **70+ 编码 Agent 适配**（Claude Code、Codex、Gemini CLI、OpenCode、Cursor、Qoder、ZCode、WorkBuddy、Cherry Studio…）；模型选择器（搜索、分组、reasoning effort 滑条、fast mode：priority / fast / ultrafast）；**原子改写各 Agent 自己的配置**、保留注释/顺序/缩进；Claude opus/sonnet/haiku 分级模型；`claude-magpie` 启动器（不改 `~/.claude/settings.json`）                                                                                                                                           |
| Profiles              | 把所有 Agent 的模型配置存成一套，一键整体切换；每个 Agent 的模型短名单也随 profile 保存                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 隐私脱敏              | 规则 + 本地模型（1.6GB、CPU）挖出 key/密码/邮箱/卡号/证件号 → `{{API_KEY_xxxx}}` 占位符；流式文本、tool-call 参数和回复全链路还原；占位符一致（保 prompt cache 与 thinking 签名）；仅内存；失败即 503（fail-closed）；Insights › Masking 审计页、Try it、自定义规则（Mask/Warn/Block）、Never mask                                                                                                                                                                                                        |
| 插件 Plugins          | npm/Bun 插件（登录、列模型、发请求）；**网关中间件** `onRequest` / `onEvent` / `onResponse`；内置中间件 param-override / model-map / system-prompt 等（对标 New API 的 param_override / model_mapping）                                                                                                                                                                                                                                                                                                   |
| 配额与洞察            | `magpie quota` 每个套餐余量；用量、成本、路由、masking 洞察视图                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 工具与形态            | 自带 image / vision / search 工具；桌面菜单栏应用（macOS/Windows/Linux）、窗口、TUI、Web UI、CLI、Docker、Termux；自动更新                                                                                                                                                                                                                                                                                                                                                                                |

## 三、IHUI-AI 现状对照（现读）

| 能力                        | 现状（证据）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 判定                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 四协议入站                  | `v1-public.ts`（OpenAI Chat）、`v1-responses.ts`（Responses，Codex 0.174 接入修复已走渠道转发）、`v1-messages.ts`（`/v1/anthropic/messages`）、`v1-gemini.ts`（`/v1beta/*`，复用 `getV1ChatCore`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 多账号/多 Key 池            | `relay-account-pool-service.ts`（14 个号池 provider：trae / workbuddy / codearts / qoder / codex / opencode / minimax / zcode / loomy / doubao / lingma / grokbot / raccoon / cursor）+ `relay-channel-router.ts`（渠道 key 池）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ✅ 有，比 Magpie 更深（签到/积分/风控分类/代理）                                                                                                                                                                                                                                                                                                                                                               |
| 选号/选渠道策略             | 渠道：weight / round-robin / least-latency / session-affinity / least-connections；账号池：`relay-pool-policy.ts` 八档策略（deterministic / weighted_random / smart / usage / cheap / fast / fit / drain，含别名 cheapest/speed/small_context/pace）与八枚钮（闲置加权、临期优先、积分地板、全局并发、跨域互兜、preferLowCredit 等）；路由组 10 策略（order / rotate / weight / cheap / fast / usage / smart / pace / manual / intent）已落地（§五 第 1–2、7、10、129 条）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | ✅ 有（账号池 + 路由组均已对齐）                                                                                                                                                                                                                                                                                                                                                                               |
| 熔断/故障切换               | `relay-channel-router.ts` closed→open(连败3)→half-open(60s)；`relay-account-forwarder.ts` 冷却分类（rate / credit / risk / session_dead）、401 自愈、`Retry-After` 退避、单账号并发上限                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 会话粘性                    | 账号池亲和 30 分钟（`affinityKey`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 路由组 `group/<slug>`       | 已落地：`ai_relay_routing_groups` + `ai_relay_routing_group_members` 两张表、`relay-routing-group.ts`（10 策略 + 会话粘性 + 实时预览 + 15s 缓存 + CRUD）、admin CRUD 与 `plan` 预览端点、`forwardToChannel` 分发（组可嵌套 ≤4 层），见 §五 第 1、7、13、14 条（`ai_relay_channel_groups` 是「渠道组」，与本路由组并存互不替代）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 同名自动组 `auto/<model>`   | 账号池侧 `pool-model-routing-server.ts` 已支持裸模型名跨端口调度；`auto/<model>` 自动组已并回同一套路由组解析与分发（剥前缀交回现有链路），见 §五 第 3 条                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 跨模型 fallback 链          | 由路由组承担（组即 fallback 链：order / rotate / weight 等尝试顺序 + 嵌套子组 + 粘性），见 §五 第 1、7 条                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 意图路由                    | 路由组策略 `intent`：`relay-intent-router.ts` 规则打分 + **内置小模型词权重**（`classifyIntentWithBuiltinModel`）合并判定，可选外部本机小模型（`RELAY_INTENT_MODEL_URL`，支持 OpenAI 兼容与 Ollama，失败/非法输出自动降级内置模型）；路由组实时预览返回 `source/model/signals`（§五 第 130 条）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | ✅ 有（规则 + 内置小模型 + 可选外部小模型）                                                                                                                                                                                                                                                                                                                                                                    |
| 模型别名                    | `relay-model-catalog.ts`（`ai_relay_model_catalog`，per-provider 别名 → 上游模型）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | ✅ 有                                                                                                                                                                                                                                                                                                                                                                                                          |
| 参数覆盖                    | `relay-param-ops.ts` 15 种 op + 条件 + JSON 路径 + 内置变量                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | ✅ 有（强于 Magpie 内置中间件）                                                                                                                                                                                                                                                                                                                                                                                |
| 插件                        | `relay-plugins-service.ts` 声明式 2 种（request_block / upstream_header_inject）；`relay-plugin-middleware.ts` 本地插件目录支持单文件 `.mjs/.js`、直接子目录 npm/Bun 插件包（`package.json` 的 `magpie.entry` / `magpie` / `module` / `main` / `exports`）与 `node_modules` 内声明 `magpie` / `magpie-plugin` / `opencode-plugin` 的已安装包（支持默认/plugin 导出与工厂函数；四个钩子链已接 forwarder / chat 非流式 / Responses / Anthropic Messages 流式）；插件 `search` hook 运行时（`relay-plugin-search-service.ts`：发现/配置/启用/试搜/净化/超时、admin 管理接口、MCP `web_search` 优先链路）与 OpenCode 插件 `auth` hook 登录态运行时（`relay-plugin-auth-service.ts`：api/oauth 登录、凭据落盘、`ctx.getAuth()` 注入搜索 API、admin 接口与 Web 洞察页面板）已落地，网关中间件补齐 Magpie `onProvider` / `onAccount` 逐候选钩子与 `(body, ctx)` 双参数签名 / `ctx.state` / `ctx.reject`，见 §五 第 134–145 条                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | ✅ 有（网关五钩子中间件 + npm/Bun 包加载 + plugins.json 启停/options / 示例 options 自动读取 + 一键更新 + 事件过滤/超时 + 插件搜索 API 多 Key 运行时 + OpenCode auth hook 登录态 + 插件市场 Discover/安装管理 + pi 包 `registerProvider` 运行时/模型刷新/登录/请求转发 + `pi/<provider>/<model>` 模型目录与统一转发接线 + Anthropic Messages 直连 pi + 渠道/账号池双路径中间件 + `ctx.caller` 调用方身份透传） |
| CLI 供应商导入 / Agent 配置 | `cli-import.ts` + `cli_provider_imports` 表：cc-switch / codex++ / claude-cli / codex-cli / gemini-cli / hermes；反向写本机 Agent 配置走 `scripts/relay-agent-config.mjs`（Claude Code / Codex / Gemini CLI / OpenCode / Qwen Code / Kimi CLI / Crush / Aider / Zed / Goose / Cline / Copilot CLI / Hermes Agent / ZCode / Kimi Code / CodeBuddy / WorkBuddy / WorkBuddy AI / Antigravity CLI / Command Code / Droid / Pi / MiniMax Code / DeepSeek Harness / Qoder / Qoder CN / Continue / Grok Build CLI / VS Code Chat / VS Code Insiders / VSCodium Chat / Mistral Vibe / OpenClaw / MiMo Code / DevEco Code / Cursor CLI / StepCode / MothX / PenguinHarness / OmO / Prime Agent / mu / Feynman / jcode / Kigi / Bub / oi / fx / omp (oh-my-pi) / nanobot / Paimon / Empryo / Zoo Code / Muse Code / Ante / AtomCode / Craft Agents / OpenBot / Mister Morph / OpenPencil / AstrBot / Snow CLI / Grok App / miniQ / cc-haha / Copilot (JetBrains) / Reasonix Studio / Tuanjie Cowork / NextAI Translator / Juggler / OpenHanako / LiveAgent / DeepTutor / T3 Code / OpenMausBot / JetBrains Air / Air (JetBrains IDEs) / Cline (CLI) / Pencil / Paseo / Kiro Crew / OpenChamber / Wox / GitHub Copilot App / Orca / Antigravity CLI (agy) / Infinitary / Cherry Studio / AionUi / Cindy / Lody / NewMax / Devin / Obsidian (Copilot) / Claude Science / Dim / Cursor Private Inference / PI-Desktop / Claude Desktop / Alma / Nowledge Mem / Kun / Avibe / DSH Desktop / DS Bot / Aside / Shelley / PopAgent / Tinycast，含 Profiles 一键切换与改名、模型选择器搜索/分组、Claude opus/sonnet/haiku 分级模型、不改 settings.json 的 `launch` 启动器、本机配置 `import` 导入、`doctor` 本地+在线诊断、`unapply` 撤销接入并还原首次接入前快照，见 §五 第 8、12、17–124 条） | ✅ 112 家全覆盖（Magpie README 支持清单 + `agents.go` 108 个内置构造器逐一核对无遗漏，另含 aider/kimi-code/continue/cline-cli 4 家；CLI/TUI + Web 管理页已落地）                                                                                                                                                                                                                                               |
| 模型目录 / 公开市场         | `relay-public.ts`（`/api/relay/models/public` 价格/倍率/分时价）、`model-pricing-admin.ts`、`provider-models.ts`；models.dev 元数据已落 `models-dev-catalog.ts` + `models-dev-metadata.ts` 与 admin 查询/回填端点（`relay-modelsdev.ts`，6h 缓存、空白字段回填），公开 `/v1/models` 已附加 `models_dev` 元数据且 schema 放行既有扩展字段，见 §五 第 5、16、122 条                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | ✅ 已落地（admin + 公开目录）                                                                                                                                                                                                                                                                                                                                                                                  |
| 配额/用量/洞察              | `relay-insights-service.ts`、`relay-pool-stats-service.ts`、`relay-usage.ts`、`relay-account-usage.ts`、`relay-ops-snapshot.ts`、admin 20+ 页面；`relay-quota-overview.ts` + `GET /api/admin/relay/quota-overview`；Web 洞察页 `/admin/relay/insights` 已整合配额总览、路由组实时预览、号池策略、隐私脱敏状态与 Try it、插件搜索 API 管理（配置/启停/移除/试搜）与插件登录态（api/oauth 登录、退出、服务插件选择）、插件市场（Discover/搜索/刷新/安装/卸载/启用停用/options 配置）与 pi 包 Provider（列表/刷新模型/登录/测试/退出）（§五 第 4、131、136–143 条）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ✅ 有（接口 + Web 洞察页）                                                                                                                                                                                                                                                                                                                                                                                     |
| 隐私脱敏（prompt 占位符）   | 规则版 + **内置上下文模型权重**（`relay-privacy-builtin-model.ts`，默认启用、`RELAY_PRIVACY_BUILTIN_MODEL=off` 关闭）+ 本机模型补充挖掘已落地 `relay-privacy-mask.ts` / `relay-privacy-local-model.ts`，并接三协议（Chat / Responses / Anthropic Messages 流式跨帧还原 + `mask`/`warn`/`block` 动作 + 自定义规则 + Never mask + 人名/住址/密码/其它实体，模型异常 fail-closed）；Web 洞察页提供脱敏状态与 Try it（§五 第 3、15、125、128、131 条）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | ✅ 有（内置权重 + 可选零付费本机模型）                                                                                                                                                                                                                                                                                                                                                                         |
| Agent 配置改写 / 模型选择器 | `scripts/relay-agent-config.mjs` + `scripts/relay-agent-tui.mjs` + Web 管理页 `/admin/relay/agent-config` 已落地（112 家 Agent 手术式改写、`models` 模型选择器（搜索/分组）、`--opus/--sonnet/--haiku` 分级模型、`launch` 免写配置启动器、`doctor [--online]` 诊断、`unapply` 撤销接入并还原首次接入前快照，见 §五 第 8、12、17–126 条）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ✅ 有（CLI / TUI / Web）                                                                                                                                                                                                                                                                                                                                                                                       |
| Profiles                    | `scripts/lib/relay-agent-config/profiles.mjs`（`profile save                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | list                                                                                                                                                                                                                                                                                                                                                                                                           | show | use | rename | delete`+`import`，支持模型、分级模型与一键切换并备份）；Web 管理页可切换/保存/删除 | ✅ 有（CLI / TUI / Web） |
| 工具（image/vision/search） | `/v1` 有 vision、midjourney、multimodal、search 等路由；另新增 Magpie 对齐的网关工具 MCP：`/mcp/magpie/search`（`web_search` / `web_fetch`）与 `/mcp/magpie/image`（`generate_image` / `analyze_image` / `generate_video` / `generation_result`），Bearer 网关 API Key 鉴权，Streamable HTTP JSON-RPC 2.0，转发 ai-service 既有 MCP 工具并记录 `mcp-tool-*` 流水；单 query `web_search` 优先走已启用插件搜索 API，再回落 ai-service（§五 第 132、135 条）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ✅ 有（REST + MCP 两种入口）                                                                                                                                                                                                                                                                                                                                                                                   |
| 形态                        | Web 管理台 + 开发者门户 + CLI；`apps/desktop` 是 Tauri 薄壳（加载线上 Web）；终端交互菜单 TUI 已落地 `scripts/relay-agent-tui.mjs`（`relay-agent-config tui`）；Agent 接入 Web 管理页已落地 `/admin/relay/agent-config`（API `/api/admin/relay/agent-config/*`，RN 通用管理屏同源承载）；桌面托盘菜单新增「Agent 接入」入口（`tray.agent_config`，设置 → 桌面行为可勾选，点击唤起主窗口并路由到管理页）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | ✅ 有（Web / TUI / 桌面托盘）                                                                                                                                                                                                                                                                                                                                                                                  |

## 四、差距清单与优先级（先网关，后工具）

### P0 网关侧（当前主线）

1. **路由组 `group/<slug>`**：多成员模型合成一个对外模型名；先 `order`（顺序 failover）、`rotate`、`weight` 三策略，落表 + 服务 + admin CRUD + 转发器接线。
2. **`auto/<model>` 同名自动组**：把「同名模型跨渠道/账号池聚合」统一到同一套路由组解析里。
3. **策略补齐（2026-12-20 核对 Magpie 实际策略集后对齐）**：Magpie 路由组策略为 `smart`（有额度里选最快重置）、`order`、`rotate`、`usage`、`pace`（剩余额度最充裕）、`weight`、`manual`（只用第一个不切换）；我们在其上额外提供 `cheap`（当时最便宜）、`fast`（近期最快）。`fit` / `drain` 非 Magpie 实际策略，不单做。
4. **跨模型 fallback 链**：由路由组承担（组即 fallback 链）。
5. **配额总览**：统一 `GET` 「每个号池/套餐余量 + 重置时间」。
6. **隐私脱敏**：prompt 占位符 mask/unmask 中间件（先规则版：key/邮箱/私钥/卡号/身份证/手机号），审计可查，fail-closed。已接 OpenAI Chat 主链路（含 Gemini 共用路径）、Responses（`/v1/responses`）与 Anthropic Messages（`/v1/anthropic/messages`）；自定义规则 + `mask/warn/block` 动作 + Never mask 已补（见 §五 第 15 条）；本机模型补充挖掘（人名/住址/密码/其它实体）已接三协议，配置 `RELAY_PRIVACY_LOCAL_MODEL_URL` 启用，模型异常 fail-closed 返回 503（见 §五 第 125 条）；内置上下文模型权重默认启用（`RELAY_PRIVACY_BUILTIN_MODEL=off` 可关，见 §五 第 128 条）。
7. **models.dev 元数据**：模型显示名、reasoning levels 自动回填。✅ admin 查询与空白字段回填已落地（§五 第 5、16 条），公开 `/v1/models` 已附加 `models_dev` 字段（§五 第 122 条）。

### P1 工具侧（网关对齐之后）

8. **Agent 配置读写**：Claude Code（`~/.claude/settings.json`）、Codex（`~/.codex/config.toml`）、Gemini CLI（`~/.gemini/.env`）起步；原子写、保留注释/顺序。✅ 2026-12-20 已落地本地 CLI（见 §五 第 8 条）。
9. **模型选择器 / Profiles**：CLI 子命令 + Web 页；一套配置一键切换。✅ CLI 侧 `models` / `profile save|list|show|use|delete` 已落地；✅ Web 管理页 `/admin/relay/agent-config`（API `/api/admin/relay/agent-config/*`）已落地，可看 112 家状态、预演/写入/撤销 Agent、切换/保存/删除 Profile，RN 通用管理屏按 `ADMIN_PAGES['relay/agent-config']` 同源承载。
10. **fast mode**：`service_tier: priority`（`v1-public.ts` 已透传 `serviceTier`）。✅ 已落地请求头 `X-IHUI-Fast-Mode: 1` / 环境变量 `RELAY_FAST_MODE=1` 选择侧 + Agent 配置写入（见 §五 第 9 条）。

- **Claude 分级模型 + 免写配置启动器**：`--opus/--sonnet/--haiku` 写 `env.ANTHROPIC_DEFAULT_*_MODEL`；`launch claude-code` 用环境变量注入网关/Key/模型/分级模型/快模式后直接启动 `claude`，不碰 `~/.claude/settings.json`（对标 `claude-magpie`）。✅ 2026-12-20 已落地（见 §五 第 17 条）。

### P2 体验/形态

11. 插件 JS 中间件（onRequest/onEvent/onResponse）、TUI / 菜单栏入口。意图路由 ✅ 已作为路由组策略 `intent` 落地（见 §五 第 10 条）；插件 JS 中间件 ✅ onRequest / onResponse（chat 非流式 + Responses 上游取数点）/ onEvent（chat 流式 `pipeChannelStream` + Anthropic Messages 流式）均已接线，并补 onProvider / onAccount 逐候选钩子、Magpie `(body, ctx)` 双参数签名与 `ctx.state`/`ctx.reject`（渠道与账号池双路径）、plugins.json 启用停用/options、示例 options 自动读取、插件一键更新、onEvent `events` 过滤与 15s/1s 超时、`ctx.caller` 调用方身份透传（见 §五 第 11、140–145 条）；TUI ✅ 已落地（见 §五 第 12 条）；✅ 桌面托盘「Agent 接入」入口已落地（见 §五 第 127 条）。

## 五、已落地（工作树，待收敛后提交）

1. **路由组第一批（2026-12-20）**：`ai_relay_routing_groups` + `ai_relay_routing_group_members` 表与迁移；`relay-routing-group.ts`（解析 / 15s 缓存 / CRUD）；admin CRUD `GET|POST|PUT|DELETE /api/admin/relay/routing-groups`；`forwardToChannel` 的 `group/<slug>` 分发（order / rotate / weight，组可嵌套，≤4 层）；单测 13 条。
2. **策略补齐**：`cheap`（`ai_model_config_models` 的 input+output 单价最低优先）、`fast`（`llm_call_logs` 近 24h 平均延迟最低优先）、`usage`（近 24h 调用次数最少优先）——指标 60s 缓存，取数失败回落原顺序。
3. **`auto/<model>` 同名自动组**：剥前缀交回现有链路（账号池跨端口选号 + 渠道按模型名合并候选）。
4. **配额总览**：`relay-quota-overview.ts` + `GET /api/admin/relay/quota-overview`——账号池按 provider 的容量（复用 `foldRelayAccountCapacity`）、积分（复用 `creditOfRow`）、24h 内到期票，以及 API key 池容量与余额。
5. **models.dev 元数据**：`models-dev-metadata.ts` 拉 `https://models.dev/api.json`（6h 进程缓存、失败回上次快照；模型名归一：小写 / 点下划线→连字符 / 去 8 位日期尾缀；索引同时登记全名、去供应商前缀尾名、provider 前缀）；admin 端点 `GET /api/admin/relay/models/models-dev-meta?model=<id>` 查单模型元数据，`POST /api/admin/relay/models/models-dev-sync`（`{dryRun:true}` 先看计划）只回填 `ai_model_config_models` 的空白字段（contextLength / maxOutputTokens / description / supportsToolCall），已有值不覆盖；单测 5 条。
6. **隐私脱敏占位符（2026-12-20）**：`relay-privacy-mask.ts`——6 类规则（私钥 / API key 含 sk-、ghp_、xox、AIza、AKIA、JWT、Bearer / 邮箱 / 身份证 / 银行卡 / 手机号）替换为 `{{KIND_n}}`；`PrivacyMaskSession` 负责出站脱敏与回包还原；`PlaceholderStreamUnmasker` 跨帧缓冲，解析 SSE 流还原 `delta.content` / `reasoning_content` / `reasoning` / `tool_calls[].function.arguments`，`flush()` 吐残余。接入 `v1-public.ts` 的 Chat 主链路：环境变量 `RELAY_PRIVACY_MASK=1|true|on|yes` 开启（默认关），出站消息全部脱敏、脱敏失败 fail-closed 返回 503，流式/非流式回复还原，`llm_call_logs.metadata` 记 `privacyMasked` 审计；`recordCall` 元数据带 `privacyAudit`。同日扩展接入 `v1-responses.ts`（`/v1/responses`：出站 `messages` 脱敏、非流式与流式响应内容/工具参数还原、metadata 记 `privacyMasked`）与 `v1-messages.ts`（`/v1/anthropic/messages`：出站脱敏、流式经 `createPrivacyStreamUnmasker` 逐行还原并在收尾 flush 残余尾巴、非流式还原、metadata 记 `privacyMasked`），三协议同开关、同 fail-closed 口径。单测 15 条。
7. **策略补齐第二批（对齐 Magpie 实际策略集）**：路由组策略扩为 `order | rotate | weight | cheap | fast | usage | smart | pace | manual`。`smart` = 成员可服务账号池（`ai_relay_account_pool` 启用且未临时停调）里 `extraMetadata.quotaSnapshot` 有余额账号的最早 `resetsAt` 优先；`pace` = 剩余积分合计最高优先（复用 `creditOfRow` 求和）；`manual` = 只返回第一个成员、失败不切换。模型→provider 映射取 `ai_model_config_models.configId → ai_model_config.providerCode` 与模型名的账号池 provider 前缀（`RELAY_PROVIDERS`）。指标 60s 缓存，缺数排后，取数失败回落原顺序。配套：`POST /api/admin/relay/accounts/:id/quota` 查余额成功后把 `quotaSnapshot { remaining, total, used, resetsAt, capturedAt }` 合并写入 `ai_relay_account_pool.extra_metadata`（仅写该键、不动凭据，写失败只记日志）。导出 `strategyScoreOf` 供单测；路由组单测 17 条。
8. **P1 Agent 配置读写 CLI（2026-12-20）**：`scripts/relay-agent-config.mjs` + `scripts/lib/relay-agent-config/{surgical-json,surgical-toml,surgical-env,agents,profiles}.mjs`。
   - 手术式编辑：只定位并替换目标键的字节区间，注释 / 缩进 / 键序 / 空行原样保留（JSON 缺键按现有缩进补、TOML 行尾注释保留、`.env` 只改目标行）；文件内容非法时拒绝写入。
   - 三家内置目标：Claude Code（`~/.claude/settings.json` → `env.ANTHROPIC_BASE_URL` / `env.ANTHROPIC_API_KEY` / `model`，fast 走 `env.ANTHROPIC_CUSTOM_HEADERS`）、Codex（`~/.codex/config.toml` → 顶层 `model` / `model_provider = "ihui"`、`[model_providers.ihui]` 的 `base_url/wire_api="responses"/env_key/http_headers`、`[auth].api_key`）、Gemini CLI（`~/.gemini/.env` → `GEMINI_API_KEY / GOOGLE_GEMINI_BASE_URL / GEMINI_MODEL`）。路径可用 `CLAUDE_CONFIG_DIR` / `CODEX_HOME` / `GEMINI_CONFIG_DIR` / `IHUI_AGENT_CONFIG_HOME` 覆盖。
   - 安全：写前把原文件备份到 `<home>/.ihui-relay/backups/<agent>-<时间>.bak`；同目录临时文件 + rename 原子写；任何输出只回 Key 掩码；`--dry-run` 不写盘不备份。
   - CLI：`status`、`apply <agent|all> --base --key --model --fast|--no-fast`、`models`（GET 网关 `/v1/models` 当模型选择器）、`profile save|list|show|use|delete`（profiles 存 `<home>/.ihui-relay/profiles.json`，`profile use` 一键把网关/Key/模型/快模式写进全部或指定 Agent，并记录 active）。
   - 单测 `scripts/tests/relay-agent-config.test.mjs` 15 条全过（含手术式编辑、备份、幂等、dry-run、脱敏、CLI 退出码）。
   - 同日补充第四家 **OpenCode**（`~/.config/opencode/opencode.json`，可用 `OPENCODE_CONFIG_DIR` 覆盖）：同时写项目 bootstrap 约定的 `models.openai.base_url / api_key` 与 opencode 当前 schema 的 `provider.ihui.options.baseURL / apiKey`、`provider.ihui.npm = "@ai-sdk/openai-compatible"`、`provider.ihui.models[<model>]`、顶层 `model = "ihui/<model>"`；`profile save --model-opencode <m>` 可单独指定模型；OpenCode 的 JSON 无通用自定义请求头入口，`--fast` 不写入并给中文说明。
9. **fast mode 选择侧（2026-12-20）**：`v1-public.ts` 的 chat/completions 处理核新增 `X-IHUI-Fast-Mode: 1|true|on` 请求头或 `RELAY_FAST_MODE=1` 环境变量；打开且客户端未显式传 `service_tier` 时按 `service_tier = "priority"` 下发（客户端显式值永远优先）；判定逻辑抽到 `apps/api/src/services/relay-fast-mode.ts`（`resolveEffectiveServiceTier`），单测 5 条；`--fast` 写入的 Agent 配置即通过该头触发。
10. **意图路由策略 `intent`（2026-12-20）**：`apps/api/src/services/relay-intent-router.ts`（纯函数：`extractIntentText` 取最后一条 user 文本，支持字符串 content 与 text / input_text 数组片段；`classifyIntent` 按 6 条加权规则打分——代码/编程 2、推理/设计类要求 2、数学公式 2、长输入（≥120 字）1、多问/分步骤 1、执行/工具操作 1，寒暄与「翻译/改写/润色/总结」等简单指令减 2，分数 ≥2 判 complex、否则 simple，返回 tier / score / signals）。`relay-routing-group.ts` 策略枚举增加 `intent` 并新增导出 `planIntentOrder`（simple → 按 cheap 分即 input+output 单价升序，缺价排后；complex → 保持原优先级顺序）；`planRoutingGroupForRequest` 收到 `opts.messages` 时走意图判定，复杂请求不查库直接返回；`forwardToChannel` 的 `group/<slug>` 分支把 `req.messages` 传入。单测 `relay-intent-router.test.ts` 14 条（与路由组 17 条合跑 31 条全过）。说明：当前为规则打分（零额外调用、零延迟），后续可把 `classifyIntent` 内部替换为小模型分类而不动接线。
11. **插件 JS 中间件（2026-12-20）**：`apps/api/src/services/relay-plugin-middleware.ts`——本地插件目录（`RELAY_PLUGIN_DIR`，缺省 `~/.ihui-relay/plugins`）里的 `.mjs` / `.js` 文件以 `export default { name?, onRequest?, onResponse?, onEvent? }` 挂钩子，文件按名升序加载、`_` 开头视为停用、加载失败或导出非法只告警跳过；生效列表 30s 进程缓存。三个执行链：`runRequestMiddleware`（拿到最终出站 body 深拷贝与 model / endpoint / userId / stream，可就地改或返回 `{ body?, model? }`，协议字段保护：`stream` 永远保持调用方原语义、原本是数组的 `messages` 不允许改成非数组、`model` 必须为非空 ≤200 字字符串；插件抛错时回滚到该插件执行前快照并继续后续插件）、`runResponseMiddleware` / `runEventMiddleware`（同口径快照回滚，事件返回 `null` 可丢弃该事件）。总开关 `RELAY_PLUGIN_MIDDLEWARE=1|true|on|yes` 默认关；已接入 `relay-upstream-forwarder.ts` 的 `forwardToChannel`：body 构建完成、序列化之前过一遍 onRequest 链（失败只告警并保留原 body）。单测 `relay-plugin-middleware.test.ts` 12 条全过。说明：`onResponse` 已接入 `v1-public.ts` 的 `/v1/chat/completions` 非流式回包解析处（`resp.json()` 之后、归一化与计费之前，插件改写生效；异常只 `console.warn` 并保留原回包）；`onEvent` 宿主 API 与单测已就绪，尚未在流式转发处接线；插件跑在主进程内，只应放自己信任的本地脚本（与 Magpie 的 Bun 插件同属「信任本机代码」模型）。

- 同日补接 `onResponse`：`v1-public.ts` 的 `/v1/chat/completions` 非流式回包在 `resp.json()` 之后、归一化与计费之前过 `runResponseMiddleware`（`model = billingModel`、`endpoint = 'chat'`、`userId = apiKey?.userId`）；插件改写后的 JSON 对象回写 `rawJson`，失败插件只 `console.warn` 并保留原回包；非对象返回被忽略。
- 同日补接 `onEvent`：`pipeChannelStream` 的 `PipeStreamOptions` 新增 `transformEvent` 钩子（解析出普通 data JSON 帧后、写出与统计之前调用；返回 `null` 丢弃该帧——不写客户端也不计统计；返回新对象则重序列化为 `data: {...}` 替换原帧；抛错记日志并保留原始帧；不传零开销）；`handleLine` 改为 `await` 逐帧处理，verbatim 与 textMode 都生效。`v1-public.ts` 的渠道直连流式调用在总开关打开时传入 `transformEvent`（每帧过 `runEventMiddleware(evt, { model, endpoint: 'chat' })`，插件丢弃的帧直接不发）。单测 `relay-pipe-channel-stream.test.ts` 5 条全过；相关 6 个测试文件 77 条回归全过。说明：Responses 的流式是先把上游非流式整包折成事件回放，故在它的上游取数点接 onResponse；`v1-messages.ts` 的 Anthropic Messages 流式已接 onEvent 逐帧。
- 同日补接剩余协议：`v1-responses.ts` 的 4 个上游取数点（流式分支的渠道 JSON 与 ai-service JSON、非流式分支的渠道 JSON 与 ai-service JSON）在 `resp.json()` 之后统一过 `applyResponsePlugins`（内部调 `runResponseMiddleware`，`endpoint: 'responses'`，`model/userId` 取自当前请求；非对象结果忽略、异常只 `console.warn` 保留原回包）。`v1-messages.ts` 的 Anthropic Messages `/v1/anthropic/messages` 流式逐行循环与收尾残余缓冲在 `parseUpstreamLineToOpenAIChunk` 之后、转 Anthropic 事件之前过 `runEventMiddleware(chunk, { model, endpoint: 'anthropic-messages' })`（返回 null 丢弃该帧、返回对象替换，插件失败保留原帧）。eslint 0 错误；tsc 本批文件 0 错误（全量只剩既有无关错误 + 他方并发改动的 `packages/shared/src/news/trends.ts`）。

12. **终端交互菜单 TUI（2026-12-20）**：`scripts/relay-agent-tui.mjs`（纯 Node 无第三方依赖，`relay-agent-config tui` 进入，也可直接 `node scripts/relay-agent-tui.mjs`）。数字菜单 7 项 + 退出：1 查看全部 Agent 状态、2 列出 Profiles、3 用 Profile 一键切换、4 保存 Profile（名字/网关/Key/模型）、5 把网关写入指定 Agent（含 all）、6 从网关拉取模型列表、7 删除 Profile；所有能力复用 `scripts/lib/relay-agent-config/*` 同一套实现，任何输出只回 Key 掩码。模型列表拉取抽为共享模块 `scripts/lib/relay-agent-config/gateway.mjs`（`fetchGatewayModels`，CLI 与 TUI 共用一份）。单测 `scripts/tests/relay-agent-config.test.mjs` 增至 16 条（新增 TUI 管道输入驱动「查看状态→保存 profile→列出→退出」并断言终端输出不含完整 Key），全过；`echo 0 | node scripts/relay-agent-config.mjs tui` 实测可正常进入退出。
13. **路由组实时预览（2026-12-20，对标 Magpie 路由实时视图）**：`relay-routing-group.ts` 新增导出 `previewRoutingGroupPlan(group, opts)`——用与转发同一套 `planRoutingGroupForRequest` / 60s 指标缓存，现场算出一次请求的最终尝试顺序 `ordered`、每个成员的 `priority / weight / score / metric`，`intent` 策略额外返回本轮 messages 的复杂度判定 `intent { tier, score, signals }`（按空输入判 simple 不抛错）；不打分策略（order / rotate / weight / manual）成员 score 均为 null。admin 端点 `POST /api/admin/relay/routing-groups/:slug/plan`（body 可选 `{ messages }`，最多 200 条）返回该预览，slug 非法 400、组不存在 404。路由组单测由 17 条增至 21 条全过（order 预览、manual 预览、intent 简单/复杂判定、无 messages 兜底）。

14. **路由组会话粘性（2026-12-20，对标 Magpie 会话粘性 / prompt cache 保护）**：`relay-routing-group.ts` 的 `PlanOrderOptions` 新增 `stickyKey`、`now`；`rotate` / `weight` 策略下，同一 `stickyKey` 30 分钟内优先复用上次选中的成员（排到尝试顺序第一位，超时失效、成员被移出组则自然回落并重新记粘性；粘性表上限 2000 条、另导出 `resetRoutingGroupStickyForTest` 供单测清理）。`relay-upstream-forwarder.ts` 的 `group/<slug>` 分支传 `stickyKey: req.affinityKey ?? req.userId`；`order / manual / intent /` 动态策略不受影响。单测 `relay-routing-group.test.ts` 由 21 条增至 27 条全过（rotate 粘住、不同 key 互不干扰、30 分钟过期重轮转、weight 粘住、成员移除回落、order 不受影响）。

15. **隐私脱敏自定义策略（2026-12-20，对标 Magpie 自定义规则 Mask/Warn/Block + Never mask）**：`relay-privacy-mask.ts` 新增策略解析 `loadPrivacyMaskPolicy`（每次建会话现读环境变量，非法配置直接抛错 → 路由 try/catch 返回 503，fail-closed）。四个环境变量：`RELAY_PRIVACY_MASK_ACTION`（全局默认动作 `mask|warn|block`，缺省 mask）、`RELAY_PRIVACY_MASK_ACTIONS`（按规则覆盖，如 `api_key:block,email:warn,EMPLOYEE_ID:block`，键 = 内置 kind 或自定义 tag 大写，未知键/非法动作抛错）、`RELAY_PRIVACY_MASK_NEVER`（永不脱敏清单，逗号分隔，字面量「命中串包含它即跳过」，`/正则/flags` 按正则跳过）、`RELAY_PRIVACY_MASK_CUSTOM`（自定义规则 JSON 数组 `{ tag, label?, pattern, flags?, action? }`，tag 须大写字母/数字/下划线且不得与内置占位符标签冲突，pattern 支持纯正则体或 `/.../flags` 字面量）。动作语义：`mask` 照旧替占位符并还原；`warn` 原文照发、只累计告警并在审计摘要 `privacyMaskSummary` 里给出 `warned`；`block` 原文不脱敏、置 `session.blocked`，三条协议路由（`v1-public.ts` / `v1-responses.ts` / `v1-messages.ts`）在脱敏后检查 `blocked`，命中即 503 拒绝并只回规则标签（如「邮箱」）不回原文。单测 `relay-privacy-mask.test.ts` 由 15 条增至 25 条全过（自定义规则与还原、字面量正则形态、warn/block 动作与摘要字段、全局默认动作与规则自带动作、自定义 tag 覆盖、Never 字面量与正则豁免、坏配置 fail-closed、maskMessages 正文与工具参数）。

16. **单一真相源收口（2026-12-20，李总要求「所有现有功能板块不可以再有第二套实现」）**：

- **隐私脱敏凭据族不再自持正则**：`relay-privacy-mask.ts` 删除本地 `PRIVACY_MASK_RULES` 里的私钥 / API Key / Bearer 自写正则，改为从共享层唯一规则源 `@ihui/shared/utils/redact` 的 `SECRET_RULES` / `EMAIL_RE` 派生（与日志脱敏 `log-sanitizer.ts`、凭据文本脱敏 `utils/redact-credential-text.ts` 吃同一份；共享层补一条凭据规则，脱敏侧自动生效）；`packages/shared/src/utils/redact.ts` 仅做 `EMAIL_RE` 加 `export` 一词，无行为变化。本文件只保留共享层没有的三档平台规则（身份证号 / 银行卡号 / 手机号）。单测新增 2 条钉住「派生数 = SECRET_RULES 条数、私钥排最前、共享层新增自动同步」，共 27 条全过；共享包脱敏单测 22 条回归全过。
- **models.dev 取数层归口**：新增 `apps/api/src/services/models-dev-catalog.ts`（只有 URL + fetch + 原始 JSON 形状，零依赖），`model-price-resolver.ts`（价表，原 180s 超时）与 `models-dev-metadata.ts`（元数据，20s 超时 + 6h 缓存）都改为调用 `fetchModelsDevRaw`，端内不再各自 fetch `https://models.dev/api.json`；价表每次现拉、元数据 6h 缓存的既有语义不变。`models-dev-metadata.test.ts` 5 条全过。
- 复核其余新增模块：`relay-quota-overview.ts` 复用 `foldRelayAccountCapacity` / `foldRelayPoolCapacity` / `creditOfRow`（无第二套口径）；路由组动态策略的延迟/价格查询全仓仅此一处；CLI 与 TUI 共用 `scripts/lib/relay-agent-config/*` 与 `gateway.mjs`；`relay-plugin-middleware.ts` 与既有声明式 `relay-plugins-service.ts` / `relay-param-ops.ts` 分属不同扩展层（JS 钩子 vs 声明式规则），未新增第二套同名能力。

17. **Claude 分级模型 + 免写配置启动器（2026-12-20，对标 Magpie「Claude opus/sonnet/haiku 分级模型」与 `claude-magpie` 启动器）**：

- **分级模型**：`scripts/lib/relay-agent-config/agents.mjs` 新增 `CLAUDE_TIER_MODEL_ENV`（`opus→ANTHROPIC_DEFAULT_OPUS_MODEL`、`sonnet→ANTHROPIC_DEFAULT_SONNET_MODEL`、`haiku→ANTHROPIC_DEFAULT_HAIKU_MODEL`）、`normalizeClaudeTiers`；`applyClaude` 仅在传入 tier 键时改对应 env（空串 = 删除该键清空），`readAgentState` / `status` 快照新增 `tiers: {opus,sonnet,haiku}` 字段。`apply` 新增 `--opus/--sonnet/--haiku`（非 claude-code 直接退出码 2；`all` 时忽略并附注）。Profiles（`profiles.mjs`）同步保存 `tiers`（浅合并、空串清空），`profile use` 只把它交给 claude-code；`profile save|list` 支持 `--opus/--sonnet/--haiku` 并展示。参数与快照同源，未新增第二套配置存储。
- **免写配置启动器**：`buildLaunchEnv('claude-code', {...})` 返回 `{ set, unset }` 环境变量补丁（`ANTHROPIC_BASE_URL` / `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` / 三档分级模型 / `ANTHROPIC_CUSTOM_HEADERS` 合并或移除快模式头），绝不读写 `~/.claude/settings.json`；其他 Agent 明确抛错不兼容。CLI 新增 `relay-agent-config launch claude-code [选项] [-- <Agent 参数...>]`：未给的参数从当前 active profile 回落，`--dry-run/--json` 输出脱敏预演（Key 只给掩码、`wroteFiles: false`），真启动用 `spawnSync` 带补丁环境启动 `claude`（`IHUI_CLAUDE_BIN` 可覆盖可执行文件），透传退出码。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 由 16 条增至 20 条全过（buildLaunchEnv 补丁/清空/拒绝非 claude-code、launch 预演回落到 active profile 且不改 settings.json、apply 三档写入与空串清空、真启动注入环境变量与透传参数、Key 不泄露）。

18. **第五家 Agent 适配 Qwen Code + 分级模型键单一真相源（2026-12-20，对标 Magpie 多 Agent 适配）**：

- `scripts/lib/relay-agent-config/agents.mjs` 新增 `qwen-code`（标签 `Qwen Code`）：配置路径 `QWEN_CONFIG_DIR || QWEN_HOME || ~/.qwen` 下的 `.env`（已对照 Qwen Code 官方文档：`~/.qwen/.env` 的 `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` 三键接入 OpenAI 兼容网关）；`applyQwen` 复用 `surgical-env.mjs` 手术式写 `.env`（保留注释与其它键、幂等），`OPENAI_BASE_URL` 自动拼 `/v1`；`readAgentState` / `status` 能读回三键并只回 Key 掩码；fast 档 / 分级模型不写入并附说明（与 Gemini CLI / OpenCode 同口径）。CLI `profile save` 支持 `--model-qwen`，`apply` / `profile use` / `TUI` 自动纳入（全部遍历 `AGENT_IDS`，无第二套清单）。
- **单一真相源收口**：Claude 分级模型键表只留 `agents.mjs` 的 `CLAUDE_TIER_KEYS` 一份，`profiles.mjs` 的 tiers 合并与 CLI 的 `--opus/--sonnet/--haiku` 解析、`formatTiers`、`apply` 参数定义全部改为循环 `CLAUDE_TIER_KEYS` / 动态展开，不再各自写死 `['opus','sonnet','haiku']`。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 由 20 条增至 21 条全过（qwen-code 写 `.env` 三键、保留注释/其它键、幂等、Key 掩码、fast 不写入说明）。

19. **本机 Agent 配置导入 Profile（`import`，2026-12-20，对标 Magpie Import：CC Switch / Claude Code / Codex）+ 配置解析去重**：

- **解析去重**：`agents.mjs` 把原先 `readAgentState` 与 `readAgentStateFromText` 两份逐分支重复的解析逻辑抽成唯一 `parseAgentFields(agentId, raw)`（输出 `baseUrl / model / apiKey / fast / tiers`），`readAgentState`、`readAgentStateFromText`（apply 后预览）共用同一份；新增导出 `readAgentRawConfig` 供导入内部取未脱敏 Key（不外显）。
- **`import <profile> [--from <agent>] [--dry-run] [--json]`**：`profiles.mjs` 新增 `importProfileFromLocalAgents`：不给 `--from` 时按 `AGENT_IDS` 顺序合并全部已配置 Agent（Claude Code / Codex / Gemini CLI / OpenCode / Qwen Code），指定 `--from` 只导入该家；`gatewayRootFromAgent` 把各 Agent 自己拼的后缀还原为网关根地址（Claude 去 `/v1/anthropic`，Codex / OpenCode / Qwen 去 `/v1`，Gemini 原样），OpenCode 的 `ihui/<model>` 还原为裸模型名；分级模型来自 Claude Code、fast 任一为开即开；Key 完整存进 Profile 但任何输出只回掩码；`--dry-run` 不落盘；无可用来源报错退出码 1、未知 Agent 退出码 2。TUI 菜单新增第 8 项「从本机已有 Agent 配置导入为 Profile」，复用同一函数。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **22 条全过**（合并导入 Claude Code + Qwen Code：根地址还原、模型/分级/fast 汇总、Key 不泄露但落盘完整、单来源导入、dry-run 不落盘、无配置失败与未知 Agent 退出码）。

20. **免写配置启动器扩展到 Gemini CLI / Qwen Code（2026-12-20）**：

- `agents.mjs` 导出 `LAUNCH_AGENT_BINARIES`（`claude-code→claude`、`gemini-cli→gemini`、`qwen-code→qwen`）；`buildLaunchEnv` 新增两家纯环境变量注入：`gemini-cli` → `GEMINI_API_KEY` / `GOOGLE_GEMINI_BASE_URL` / `GEMINI_MODEL`，`qwen-code` → `OPENAI_API_KEY` / `OPENAI_BASE_URL`（拼 `/v1`）/ `OPENAI_MODEL`；`codex` / `opencode` 无稳定纯环境变量入口仍抛错提示用 apply / profile use。
- CLI `launch <claude-code|gemini-cli|qwen-code>`：模型从 active profile 按目标 Agent 回落；分级模型仅 Claude Code 生效，给其它家传 `--opus/--sonnet/--haiku` 或 `--fast` 时忽略并在 `notes` / 预演输出里说明；Key 掩码统一按 `*_API_KEY` 识别；可执行文件支持 `IHUI_LAUNCH_BIN` 通用覆盖与 `IHUI_CLAUDE_BIN` / `IHUI_GEMINI_BIN` / `IHUI_QWEN_BIN` 分家覆盖。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **23 条全过**（两家 buildLaunchEnv 纯函数、qwen-code 预演不泄 Key 不写 `.env`、真启动用 `IHUI_QWEN_BIN=node` 探针验证环境变量与参数透传、gemini-cli 预演掩码）。

21. **第六家 Agent 适配 Kimi CLI + TOML 引号段落修复（2026-12-20）**：

- `scripts/lib/relay-agent-config/agents.mjs` 新增 `kimi-cli`（标签 `Kimi CLI`）：配置 `KIMI_CONFIG_DIR || ~/.kimi` 下的 `config.toml`；已对照 Kimi Code CLI 官方文档（`[providers.<name>]` 需 `type` / `base_url` / `api_key`，`[models.<name>]` 需 `provider` / `model` / `max_context_size`，顶层 `default_model` 指向模型键，OpenAI 兼容用 `type = "openai_legacy"`，base_url 带 `/v1`）。`applyKimi` 走同一套 `surgical-toml.mjs`：`[providers.ihui]` 写 `type = "openai_legacy"` / `base_url = <根>/v1` / `api_key`；`[models."<model>"]` 写 `provider = "ihui"` / `model`（`max_context_size` 仅在缺省时补 262144，不覆盖用户已有值）；顶层 `default_model` 同步；注释与已有段落原样保留、幂等。`readAgentState` / `status` / `import` 读回同一份字段；fast 档暂未写入并附说明；CLI `profile save` 新增 `--model-kimi`。
- **修复 `surgical-toml.mjs` 的 `normalizeSection`**：改为引号感知切分，引号内的点号不再被当作段落分隔符（如 `models."gpt-4.1"` 不再被切碎），新段落追加也按原样引号输出。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **24 条全过**（Kimi CLI 写 provider/models/default_model、保留注释与原 `[loop_control]` 段、读回状态与掩码、幂等、带点模型名 `openai/gpt-4.1` 正确落到 `models."openai/gpt-4.1"` 且不破坏旧段落、fast 不写入说明）。

22. **模型选择器搜索与分组（2026-12-20）**：

- 对标 Magpie 模型选择器的搜索/分组：`scripts/lib/relay-agent-config/gateway.mjs` 新增两个纯函数 `filterGatewayModels(models, search)`（大小写不敏感 id 子串过滤，空关键词原样返回）与 `groupGatewayModels(models)`（按 id 第一个 `/` 前缀分组，如 `group/`、`auto/`、`anthropic/`，无前缀归「其他」，保持首次出现顺序）；CLI 与 TUI 共用，不另写第二套。
- CLI `models` 新增 `--search <关键词>` 与 `--group`：文本输出附「共 N 个,搜索「…」」与 `[分组] (数量)` 分组头；`--json` 在带 `--search` 时附 `total`（过滤前总数），`count` 为过滤后条数；无新参数时输出与旧版一致。
- TUI 菜单第 6 项「列网关可用模型」增加「搜索关键词(可留空)」一步，复用 `filterGatewayModels`。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **25 条全过**（大小写不敏感过滤、空关键词原样、无命中为空、分组保持首次出现顺序与无前缀归「其他」）。

23. **本机配置诊断 `doctor`（2026-12-20）**：

- 新增 `scripts/lib/relay-agent-config/doctor.mjs`：`diagnoseLocalConfig({home, env})` 只读诊断，复用 `loadProfileStore` / `readAgentState` / `gatewayRootFromAgent` / `maskSecret`，不另写读取逻辑。检查项：Profiles 文件损坏、active profile 不存在、profile 缺网关地址/地址不是 http(s)/缺 Key/没指定模型/含未知 Agent、Agent 配置解析失败，以及 active profile 与各 Agent 实际配置的网关地址、API Key、模型漂移（给出「可重新 `profile use <名>`」修复提示）；输出永不含完整 Key。
- 分级：错误级（`ok:false`）与提醒级并存；`formatDoctorLines` 供 CLI 与 TUI 共用。
- CLI 新增 `doctor [--json]`，存在错误级问题时退出码 1；TUI 菜单新增第 9 项「诊断本机配置与 Profile 是否一致」。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **26 条全过**（干净一致 0 问题、漂移报 `agent-base-drift` / `agent-model-drift` 但不阻断、active 缺失与配置解析失败判 error 且 CLI 退出码 1、不回显完整 Key）。

24. **`doctor --online` 在线检查网关连通 / 认证 / 模型在售（2026-12-20）**：

- `scripts/lib/relay-agent-config/doctor.mjs` 新增 `runOnlineChecks({home, env})` 与 `appendFindings(report, extra)`：用当前 active profile 的网关地址与 Key 调 `GET /v1/models`（复用 `gateway.mjs` 的 `fetchGatewayModels`，不另写请求逻辑），检查网关可达（不可达报 error `gateway-unreachable`）、Key 认证（401/403 报 error `gateway-auth-failed`）、profile 里给各 Agent 配的模型是否在网关当前可用列表中（不在报 warn `gateway-model-missing`）；没有 active profile 或 profile 文件损坏时静默跳过，不重复报。
- `gateway.mjs` 的 `fetchGatewayModels` 在 HTTP 非 2xx 抛出的错误上附带 `status` 字段（不改原有错误消息），供上层区分认证失败与网络不可达。
- CLI `doctor` 新增 `--online`；TUI 菜单第 9 项诊断时询问「是否在线检查网关连通性与模型列表？(y/N)」。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **27 条全过**（本地假网关：正常无发现、模型不在售报 warn、错误 Key 报 auth error 且整体 `ok:false`、网关关闭报 unreachable、CLI 接受 `--online` 参数）。

25. **第七家 Agent 适配 Crush（2026-12-20）**：

- `scripts/lib/relay-agent-config/agents.mjs` 新增 `crush`（标签 `Crush`）：配置 `CRUSH_CONFIG_DIR || ~/.config/crush/crush.json`（刻意不读环境里的 `XDG_CONFIG_HOME`，否则 `resolveConfigPath({home})` 的隔离会被全局 XDG 变量击穿；官方文档 Windows 同为 `%USERPROFILE%\.config\crush\crush.json`）。已对照官方/集成文档：`providers.<id>` 需 `type = "openai-compat"`（OpenAI 兼容必须带 `/v1`）、`base_url`、`api_key`、`models` 数组；顶层 `models.large` / `models.small` 显式指定默认模型，防止 shell 里残留的 `OPENAI_API_KEY` 等被自动选用。
- `applyCrush` 复用同一个 `surgical-json.mjs`：保留文件里其它 provider 与自定义字段（`$schema`、`options` 等），只管理 `providers.ihui` 与顶层 `models.large/small`；`extra_headers` 写 `X-IHUI-Fast-Mode: 1` 支持 `--fast/--no-fast`（写前与现内容做 JSON 语义比对，避免首次插入与后续替换排版不同导致幂等误报）；`readAgentState` / `status` / `import` 读回 `providers.ihui.base_url/api_key`、`models.large.model`、fast 头同一份解析；`gatewayRootFromAgent` 支持 Crush 去掉 `/v1` 后缀还原网关根地址；CLI `profile save` 新增 `--model-crush`。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **28 条全过**（写 provider 与 large/small、保留其它 provider 与 options、Key 掩码、读回状态与 fast、幂等、关闭 fast 只删自己的头不影响其它 provider）。

26. **Profile 改名 `profile rename <旧名> <新名>`（2026-12-20）**：

- `profiles.mjs` 新增 `renameProfile(oldName, newName, opts)`：旧名不存在、新名非法、新名已存在都抛中文错误；改名保留全部内容，`active` 指向旧名时自动跟随到新名；旧名等于新名时幂等返回。
- CLI 新增 `profile rename <旧名> <新名> [--json]`；TUI 菜单新增第 10 项「重命名 Profile」。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **29 条全过**（改名保留内容与 active、旧名消失、重名/不存在/非法名报错、CLI 改名输出）。

27. **第八家 Agent 适配 Aider（2026-12-20）**：

- 新增 `scripts/lib/relay-agent-config/surgical-yaml.mjs`：顶层标量键的手术式 YAML 读写（只认列 0 的 `key: value`，只替换目标行值，保留注释、行尾注释、空行、其它键顺序与缩进块；值统一写双引号标量，读回兼容双引号/单引号/裸标量/行尾注释），供 Aider 与后续 Goose 等 YAML 配置复用同一份实现。
- `agents.mjs` 新增 `aider`（标签 `Aider`）：路径 `AIDER_CONFIG_DIR || ~/.aider.conf.yml`（家目录下）；已对照 Aider 集成文档写 `openai-api-base: <网关根>/v1`、`openai-api-key`、`model: openai/<模型>`（必须带 `openai/` 前缀，允许模型名内含 `/` 如 `group/daily`）；保留 `weak-model` 等其它配置。Aider 配置没有自定义请求头入口，`--fast` 不写入并给出说明（网关侧仍可用 `RELAY_FAST_MODE` 全局开启）。
- `parseAgentFields` 增 aider 分支统一读回 baseUrl/apiKey/model（去掉 `openai/` 前缀）；`gatewayRootFromAgent` 增 aider 去掉 `/v1`；CLI `profile save` 新增 `--model-aider`，`import`/`status`/`apply --dry-run`/`doctor` 自动纳入。

28. **第九家 Agent 适配 Zed（2026-12-20）**：

- `agents.mjs` 新增 `zed`（标签 `Zed`）：路径 `ZED_CONFIG_DIR || %APPDATA%\Zed\settings.json`（Windows）或 `~/.config/zed/settings.json`（Linux/macOS）；显式传 `IHUI_AGENT_CONFIG_HOME` 或自定义 home 时不回落真实 `%APPDATA%`，避免测试/沙箱写到宿主机目录。已对照官方 `zed.dev/docs/ai/use-api-access`：写 `language_models.openai_compatible.ihui` 的 `api_url: <网关根>/v1` 与 `available_models: [{ name, display_name, max_tokens: 128000 }]`，复用 `surgical-json.mjs` 保留 `theme` 与其它 provider；已列出的模型不重复追加，新增模型保留旧项（首个作为读回默认）。
- 官方口径 API Key 不写进 `settings.json`：`apply` 时明确提示改用系统钥匙串（Agent 设置里填）或环境变量 `IHUI_API_KEY`，配置文件落盘内容不含 Key；`--fast` 暂不写自定义请求头并给出说明。
- `parseAgentFields` 增 zed 分支读回 baseUrl/model；`gatewayRootFromAgent` 增 zed 去掉 `/v1`；CLI `profile save` 新增 `--model-zed`，`import`/`status`/`apply --dry-run`/`doctor` 自动纳入。
- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **31 条全过**（Aider 保留注释/weak-model/行尾注释/幂等、Zed 保留 theme 与其它 provider、Key 不落盘、新增模型保留旧项、幂等）。

29. **第十家 Goose 适配（2026-12-20）**：`goose`（标签 `Goose`）写 `GOOSE_CONFIG_DIR || ~/.config/goose/config.yaml`（Windows `%APPDATA%\Block\goose\config\config.yaml`、macOS `~/Library/Application Support/Block/goose/config/config.yaml`；显式 home / `IHUI_AGENT_CONFIG_HOME` 时不回落宿主目录）：`GOOSE_PROVIDER: openai`、`OPENAI_HOST: <网关根>`、`OPENAI_BASE_PATH: /v1/chat/completions`、`GOOSE_MODEL`、`OPENAI_API_KEY`；`--fast` 走 `OPENAI_CUSTOM_HEADERS`（`键=值` 逗号分隔，增删只动 `X-IHUI-Fast-Mode` 自己的项、无残余时删整行，复用 `surgical-yaml` 顶层标量读写与 `deleteYamlScalar`）；API Key 给出「部分版本忽略 config.yaml 里 Key」提示；`gatewayRootFromAgent` 支持去 `/v1`。
30. **第十一家 Cline 适配（2026-12-20）**：`cline`（标签 `Cline`）写 `CLINE_DATA_DIR || ~/.cline/data` 下 `globalState.json`（`apiProvider: openai`、`openAiBaseUrl: <网关根>/v1`、`openAiModelId`）与 `secrets.json`（`openAiApiKey`）两个文件，均走 `surgical-json` 保留其它设置与其它 Key；`readAgentState`/`readAgentRawConfig` 合并两文件读回统一状态；`applyAgentConfig` 对双文件做变更比对、备份与原子写（幂等）；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
31. **第十二家 Copilot CLI 适配（2026-12-20）**：`copilot-cli`（标签 `Copilot CLI`）写 `COPILOTHOME || ~/.copilot` 下 `providers.json`（`providers[]` 增改 `{ name:'ihui', type:'openai', wireApi:'completions', baseUrl:<网关根>/v1, apiKey }`、`models[]` 增 `{ id:模型, provider:'ihui' }`，保留其它 provider/模型）与 `settings.json`（`model: ihui/<模型>`）；解析时优先 `settings.json` 的 `ihui/<模型>`，回退首个 `provider=ihui` 的模型；合并两文件读回状态；`--fast` 不写入并说明（Copilot CLI BYOK 不支持自定义请求头）；`gatewayRootFromAgent` 支持去 `/v1`。
32. **第十三家 Hermes Agent 适配（2026-12-20）**：`hermes`（标签 `Hermes Agent`）写 `HERMES_CONFIG_DIR || ~/.hermes/config.yaml`（Windows `%LOCALAPPDATA%\hermes\config.yaml`；显式 home 时不回落宿主目录）：`surgical-yaml` 新增 `getYamlMappingScalar`/`setYamlMappingScalar`（顶层 `section:` 下缩进子键的手术式读写，保留同段其它键与 `platforms:` 等其它顶层块及注释），写 `model.provider: custom`、`model.base_url: <网关根>/v1`、`model.api_mode: chat_completions`、`model.default`、`model.api_key`；读回同一套映射解析；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
33. **第十四家 ZCode 适配（2026-12-20）**：`zcode`（标签 `ZCode`）写 `ZCODE_CONFIG_DIR || ~/.zcode/v2/provider_config.json`：`config.providerConfigRules.providerRules[]` 中维护 `{ providerId:'ihui', providerName:'IHUI', config:{ access:{ type:'api-key', apiKey }, api:{ type:'openai-chat-completions', baseUrl:<网关根>/v1 }, personalModelIds:[...] } }`，并写 `config.defaultModelSelection = { providerId:'ihui', modelId }`；保留其它 provider、`modelConfigRules` 与已有 `personalModelIds`（切换模型保留旧模型并更新默认）；语义比对幂等；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。

- 单测 `scripts/tests/relay-agent-config.test.mjs` 增至 **36 条全过**（Goose 保留 extensions/自定义头增删、Cline 双文件分写与 Key 隔离、Copilot CLI 保留其它 provider 与设置、Hermes 嵌套 model 段与 platforms 保留、ZCode 保留其它 provider 与规则）。

34. **第十五家 Kimi Code 适配（2026-12-20）**：`kimi-code`（标签 `Kimi Code`）写 `KIMI_CODE_HOME || ~/.kimi-code/config.toml`：`[providers.ihui] type="openai"`、`base_url=<网关根>/v1`、`api_key`（存在 `api_key_env` 时删掉，二选一），`[models."ihui/<模型>"]` 的 `provider/model/max_context_size=262144`，顶层 `default_model="ihui/<模型>"`；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
35. **第十六、十七家 CodeBuddy 与 WorkBuddy 适配（2026-12-20）**：`codebuddy`（`CODEBUDDY_HOME || ~/.codebuddy/models.json`）与 `workbuddy`（`WORKBUDDY_HOME || ~/.workbuddy/models.json`）**共用单一实现** `applyModelsJson` + `parseModelsJsonFields`：`models[]` 写 `{ id, name, vendor:'Custom', url:<网关根>/v1/chat/completions, apiKey, maxInputTokens:128000, maxOutputTokens:8192, supportsToolCall:true }`，`availableModels[]` 追加模型；解析优先 `availableModels[0]` 否则首个模型；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
36. **第十八家 WorkBuddy AI 适配（2026-12-20）**：`workbuddy-ai`（标签 `WorkBuddy AI`）复用 `applyModelsJson` 单一实现，路径为 `WORKBUDDY_AI_HOME || ~/.workbuddy-ai/models.json`；不新增第二套写入逻辑。
37. **第十九家 Antigravity CLI 适配（2026-12-20）**：`antigravity-cli`（标签 `Antigravity CLI`）写 `ANTIGRAVITY_CONFIG_DIR || ~/.gemini/antigravity-cli/settings.json`：`modelProvider:"gemini"` + `model`（保留其它字段）；按官方口径 Key 与地址走环境变量，`notes` 给出 `GEMINI_API_KEY` 与 `GOOGLE_GEMINI_BASE_URL=<网关根>`；`--fast` 不写入并说明。
38. **第二十家 Command Code 适配（2026-12-20）**：`command-code`（标签 `Command Code`）写 `COMMANDCODE_HOME || ~/.commandcode/providers.json`：`provider.ihui = { name:'IHUI', baseURL:<网关根>/v1, apiKey:'$IHUI_API_KEY', models:{<模型>:{}}, headers? }`；按官方规则拒绝明文 Key，固定写环境变量引用并在 `notes` 提示导出 `IHUI_API_KEY`；`--fast` 写 `headers.X-IHUI-Fast-Mode=1` 并可关闭删除；保留其它 provider；语义比对幂等；支持 readAgentState 读回。
39. **第二十一家 Factory Droid 适配（2026-12-20）**：`droid`（标签 `Droid`）写 `FACTORY_CONFIG_DIR || ~/.factory/settings.json`：`customModels[]` 增改 `{ displayName:'IHUI', model, baseUrl:<网关根>/v1, apiKey, provider:'generic-chat-completion-api', maxOutputTokens:8192 }`，`sessionDefaultSettings.model='custom:<模型>'`；保留其它自定义模型与顶层设置；幂等；`--fast` 不写入并说明。
40. **第二十二家 Pi 适配（2026-12-20）**：`pi`（标签 `Pi`）写 `PI_CODING_AGENT_DIR || ~/.pi/agent/models.json`：`$schema` + `providers.ihui = { name:'IHUI', baseUrl:<网关根>/v1, apiKey, api:'openai-completions', headers?, models:[{ id, name, contextWindow:128000, maxTokens:16384, input:['text'] }] }`；保留其它 provider 与已有模型；`--fast` 写/删 `headers.X-IHUI-Fast-Mode`；幂等；`gatewayRootFromAgent` 支持去 `/v1`。
41. **第二十三家 MiniMax Code 适配（2026-12-20）**：`surgical-yaml` 新增 `getYamlPathScalar` 与 `upsertYamlBlock`（多层嵌套 mapping 整块手术式写入，缺祖先层自动补齐，保留同级/其它顶层块与注释）；`minimax-code`（标签 `MiniMax Code`）写 `MINIMAX_DATA_DIR || MAVIS_DATA_DIR || ~/.minimax/config.yaml`：`custom_provider.ihui = { name:'IHUI', kind:custom, enabled:true, api:'openai-completions', options:{ baseURL:<网关根>/v1, apiKey }, models:{<模型>:{name,enabled:true}} }`，顶层 `defaultModel='custom_provider:ihui/<模型>'`；保留其它 provider 与顶层键；幂等；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
42. **第二十四家 DeepSeek Harness 适配（2026-12-20）**：`deepseek-harness`（标签 `DeepSeek Harness`）写 `DSH_HOME || ~/.dsh/settings.yaml`：`agent-default-model.{provider:'ihui',model}` + `llm-pi-ai.providers.ihui = { displayName:'IHUI', apiKeyEnv:'IHUI_API_KEY', api:'openai-completions', baseURL:<网关根>/v1, models:[{ id:<模型> }] }`；按官方口径 Key 走环境变量，`notes` 提示导出 `IHUI_API_KEY`；保留其它 provider 与顶层块；幂等；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
43. **第二十五、二十六家 Qoder 与 Qoder CN 适配（2026-12-20）**：`qoder`（`QODER_CONFIG_DIR || ~/.qoder/settings.json`）与 `qoder-cn`（`QODERCN_CONFIG_DIR || ~/.qoder-cn/settings.json`）共用同一实现：`modelConfigs.customModels[]` 按 `key=模型` 去重增改 `{ key, displayName, provider:'custom', model, baseURL:<网关根>/v1, apiKey, format:'openai', maxInputTokens:128000 }`，`model.name=模型`；保留其它自定义模型与顶层键；幂等；`gatewayRootFromAgent` 支持去 `/v1`。
44. **第二十七家 Continue 适配（2026-12-20）**：`continue`（标签 `Continue`）写 `CONTINUE_GLOBAL_DIR || ~/.continue/config.yaml`：在 `models:` 列表里只维护 `name:"IHUI"` 一项（`provider:'openai'`、`model`、`apiBase:<网关根>/v1`、`apiKey`、`roles:[chat,edit,apply]`、`capabilities:[tool_use]`），替换/追加而不动其它模型与顶层块；`--fast` 写该项 `requestOptions.headers.X-IHUI-Fast-Mode` 并可在关闭时移除；空文件自动补 `name/version/schema` 头；幂等；`gatewayRootFromAgent` 支持去 `/v1`。
45. **第二十八家 Grok Build CLI 适配（2026-12-20）**：`grok-build`（标签 `Grok Build CLI`）写 `GROK_HOME || ~/.grok/config.toml`：`[model.ihui]` 写 `model/name/base_url=<网关根>/v1/api_key/api_backend='chat_completions'`，`[models].default='ihui'`；保留其它 `[model.*]` 与注释；幂等；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。
46. **第二十九至三十一家 VS Code Chat / VS Code Insiders / VSCodium Chat 适配（2026-12-20）**：三家共用单一实现 `applyVsCodeChatModels`，写各自 `User/chatLanguageModels.json`（支持 `VSCODE_USER_DIR` / `VSCODE_INSIDERS_USER_DIR` / `VSCODIUM_USER_DIR` 覆盖；Windows 默认 `%APPDATA%\<Code|Code - Insiders|VSCodium>\User`，隔离 home 时落 `<home>/.config/...`）：维护 `name:'IHUI'` 的 `vendor:'customendpoint'` 组（`apiKey`、`apiType:'chat-completions'`）与 `models[]` 项 `{ id, name, url:<网关根>/v1/chat/completions, toolCalling:true, vision:false, maxInputTokens:128000, maxOutputTokens:16384, requestHeaders? }`；切换模型保留组内旧模型、保留其它 provider 组；`--fast` 写/删模型级 `requestHeaders.X-IHUI-Fast-Mode`；幂等；`gatewayRootFromAgent` 支持去 `/v1`。
47. **第三十二家 Mistral Vibe 适配（2026-12-20）**：`mistral-vibe`（标签 `Mistral Vibe`）写 `VIBE_HOME || ~/.vibe/config.toml`：维护 `[[providers]] name="ihui"`（`api_base:<网关根>/v1`、`api_key_env_var:"IHUI_API_KEY"`、`api_style:'openai'`、`backend:'generic'`）与 `[[models]] provider="ihui"`（`name:<模型>`），顶层 `active_model=<模型>`；替换旧 IHUI 块不累积、保留其它 provider/model 块与注释；按官方口径 Key 走环境变量并提示导出 `IHUI_API_KEY`；幂等；`--fast` 不写入并说明；`gatewayRootFromAgent` 支持去 `/v1`。

48. **第 33 家 OpenClaw 适配（2026-12-20）**：`openclaw`（标签 `OpenClaw`）路径取 `OPENCLAW_CONFIG_PATH`，否则 `OPENCLAW_STATE_DIR`，否则 `~/.openclaw-<OPENCLAW_PROFILE>`（有 profile 时）/ `~/.openclaw` 下 `openclaw.json`：`models.providers.ihui = { name, baseUrl:<网关根>/v1, apiKey, api:'openai-completions', models:[{ id, name, contextWindow:128000, maxTokens:16384 }], headers? }`，`agents.defaults.model.primary = 'ihui/<模型>'`；保留其它 provider 与其它默认回落；`--fast` 写/删 `headers.X-IHUI-Fast-Mode`；幂等；`gatewayRootFromAgent` 支持去 `/v1`。
49. **第 34–35 家 MiMo Code 与 DevEco Code 适配（2026-12-20）**：`mimocode`（`MIMOCODE_CONFIG_DIR || ~/.config/mimocode/mimocode.json`）与 `deveco`（`DEVECO_CONFIG_DIR || ~/.config/deveco/deveco.json`）与 OpenCode 同构，直接复用同一个 `applyOpencode` 实现（`provider.ihui.options.baseURL/apiKey` + `npm='@ai-sdk/openai-compatible'` + `provider.ihui.models[模型]` + 顶层 `model='ihui/<模型>'`），不另写第二套；`--fast` 不写入并说明；`gatewayRootFromAgent` 去 `/v1`，导入时去 `ihui/` 前缀。
50. **第 36 家 Cursor CLI 适配（2026-12-20）**：`cursor-cli`（标签 `Cursor CLI`）路径 `CURSOR_CONFIG_DIR || ~/.cursor/cli-config.json`，按 Magpie 口径只维护默认 `model` 字段（保留 `permissions` 等其它键），notes 说明自定义网关地址/Key 需在 Cursor 设置里配置，`--fast` 不写入。
51. **第 37 家 StepCode 适配（2026-12-20）**：`stepcode`（标签 `StepCode`）路径 `STEPCODE_CONFIG_DIR || STEP_CODING_AGENT_DIR || ~/.stepcode`，双文件：`config.toml` 写顶层 `defaultProvider='ihui'` + `defaultModel`，`models.json` 用 Pi provider 格式（复用 `applyPi`，`providers.ihui` + models 数组 + fast headers）；保留其它配置键与其它 provider；幂等；`gatewayRootFromAgent` 去 `/v1`。
52. **第 38 家 MothX 适配（2026-12-20）**：`mothx`（标签 `MothX`）路径 `MOTHX_DIR || %APPDATA%\mothx/settings.json`（Windows，隔离 home 时落 `<home>/.mothx/settings.json`）；`providers.ihui = { api:'openai-chat', thinkingFormat:'openai', baseURL:<网关根>/v1, apiKey, models:{ <模型>:{} } }`，顶层 `defaultProvider='ihui'` + `defaultModel`；保留其它 provider 与设置；`--fast` 不写入说明；幂等；`gatewayRootFromAgent` 去 `/v1`。
53. **第 39 家 PenguinHarness 适配（2026-12-20）**：`penguin-harness`（标签 `PenguinHarness`）路径 `PENGUIN_HOME || ~/.penguin/data` 下 `<PENGUIN_PROJECT_ID || default_project>/.project_config.toml`：`[providers.ihui]`（`type='openai-responses'`、`base_url:<网关根>/v1`、`api_key`）、`[[models]] provider='ihui' + model`（只替换 IHUI 块、其它 `[[models]]` 保留）、顶层 `default_model`；幂等；`--fast` 不写入说明；`gatewayRootFromAgent` 去 `/v1`。
54. **第 40–45 家 Pi 系与 jcode / Kigi 适配（2026-12-20）**：`omo`（`OMO_CODING_AGENT_DIR || SENPI_CODING_AGENT_DIR || ~/.omo/agent`）、`prime-agent`（`PRIME_AGENT_CODING_AGENT_DIR || ~/.prime/agent`）、`mu`（`MU_AGENT_DIR || MU_CODING_AGENT_DIR || KYRN_*`，默认 `~/.mu/agent` 存在用 `.mu`，否则 `~/.kyrn/agent`）、`feynman`（`FEYNMAN_HOME/.feynman/agent || ~/.feynman/agent`）**共用同一套 Pi 系双文件实现**：`settings.json` 写 `defaultProvider='ihui'` + `defaultModel`，`models.json` 复用 `applyPi` 的 `providers.ihui` 格式（含 models 数组与 fast headers）；`jcode`（`JCODE_HOME || ~/.jcode/config.toml`）写 `[providers.ihui] type='openai-compatible' + base_url + api_key` 与 `[provider] default_provider/default_model`；`kigi`（`KIGI_SHARE_DIR || ~/.kigi/config.toml`）直接复用 `applyGrokBuild`（`[model.ihui]` + `[models].default='ihui'`）；均保留其它设置/块、幂等、`gatewayRootFromAgent` 去 `/v1`。

55. **第 46 家 Bub 适配（2026-12-20）**：`bub`（标签 `Bub`）路径 `BUB_HOME || ~/.bub` 下 `config.yml`：`providers.ihui = { type:'openai', api_base:<网关根>/v1, api_key }`，顶层 `model='ihui:<模型>'`；保留其它 provider 与键；幂等；`--fast` 不写入说明。
56. **第 47 家 oi 适配（2026-12-20）**：`oi`（标签 `oi`）路径 `~/.config/oi/config.json`：`providers.ihui = { name:'IHUI', api:'openai-completions', base_url:<网关根>/v1, models:{<模型>:{name,context:128000,max_output:16384}} }`，顶层 `model='ihui/<模型>'`；按 oi 口径不写明文 `api_key`（本机回环自动带 `Bearer local`），`--fast` 不写入说明；保留其它 provider/键；幂等。
57. **第 48 家 fx 适配（2026-12-20）**：`fx`（标签 `fx`）路径 `~/.fx/settings.json`：`providers.ihui = { protocol:'openai-chat-completions', base_url:<网关根>/v1, auth:{type:'none'}, tool_choice_mode:'send'（保留用户已选 omit）, model_metadata:{<模型>:{supports_tool_use:true,supports_vision:false,context_window:128000,max_output_tokens:16384}} }`，顶层 `provider='ihui'`、`models.ihui=<模型>`；保留其它 provider/键；幂等；`--fast` 不写入说明。
58. **第 49 家 omp (oh-my-pi) 适配（2026-12-20）**：`omp`（标签 `omp (oh-my-pi)`）双文件 `~/.omp/agent` 下 `config.yml`（`modelRoles.default='ihui/<模型>'`）+ `models.yml`（已有 `.yaml` 无 `.yml` 时用 `.yaml`；`providers.ihui` 整块重建含 `baseUrl/api/apiKey/models` 与 `headers.X-IHUI-Fast-Mode`）；目录按 `PI_CONFIG_DIR`/`OMP_PROFILE`/`PI_PROFILE`/`PI_CODING_AGENT_DIR` 解析；保留其它 provider；幂等。
59. **第 50 家 nanobot 适配（2026-12-20）**：`nanobot`（标签 `nanobot`）路径 `~/.nanobot/config.json`：`providers.ihui = { apiBase:<网关根>/v1, apiKey, extraHeaders:{ 'User-Agent':'nanobot' } }`，`agents.defaults.provider='ihui'`、`model='ihui/<模型>'`、`contextWindowTokens=128000`；保留其它 provider 与预设；幂等；`--fast` 不写入说明。
60. **第 51 家 Paimon 适配（2026-12-20）**：`paimon`（标签 `Paimon`）路径 `PAIMON_CONFIG_HOME`（绝对路径）否则 `~/.config/paimon/config.json`：`model='litellm:<模型>'`、`providers.litellm={ api_base:<网关根>/v1, api_key }`、`compaction.context_window=128000`；保留其它键；幂等。
61. **第 52 家 Empryo 适配（2026-12-20）**：`empryo`（标签 `Empryo`）路径 `~/.empryo/config.json`：`providers` 数组追加 `{ id:'ihui', name:'IHUI', baseURL:<网关根>/v1, modelsAPI:<网关根>/v1/models, envVar:'IHUI_API_KEY' }`，`defaultModel='ihui/<模型>'`；保留用户 provider 与其它键；notes 提示导出 `IHUI_API_KEY`；幂等。
62. **第 53 家 Zoo Code 适配（2026-12-20）**：`zoo-code`（标签 `Zoo Code`）双文件：VS Code `User/settings.json` 设 `zoo-code.autoImportSettingsPath` 指向 `globalStorage/zoocodeorganization.zoo-code/settings/magpie-import.json`，导入文件写 `providerProfiles.currentApiConfigName='ihui'` 与 `apiConfigs.ihui = { id, apiProvider:'openai', openAiBaseUrl:<网关根>/v1, openAiApiKey, openAiModelId, openAiStreamingEnabled:true, openAiCustomModelInfo:{contextWindow:128000,maxTokens:16384,...} }`；隔离 home 落 `<home>/.config/Code/User`；保留用户设置；幂等；notes 提示 Reload Window。
63. **第 54 家 Muse Code 适配（2026-12-20）**：`muse`（标签 `Muse Code`）路径 `~/.config/muse/settings.json`：缺 `schema_version` 补 `1`，`endpoint_transport = { base_url:<网关根>/v1, auth:'none' }`，顶层 `model`；保留其它键；幂等；`--fast` 不写入说明。
64. **第 55 家 Ante 适配（2026-12-20）**：`ante`（标签 `Ante`）双文件 `ANTE_HOME || ~/.ante`：`catalog.json` 写 `providers.ihui = { display_name:'IHUI', base_url:<网关根>/v1, wire_style:'OpenAiCompatible', preferred_models:[{id,display_name,context_limit:128000,max_tokens:16384}] }`，`settings.json` 写 `provider='ihui'` + `model`；保留其它 provider 与 models 段；幂等。
65. **第 56 家 AtomCode 适配（2026-12-20）**：`atomcode`（标签 `AtomCode`）路径 `ATOMCODE_HOME`（绝对路径）否则 `~/.atomcode/config.toml`：`[provider_accounts.ihui]`（`provider='openai-compatible'`、`base_url`、`api_key`）、`[models."ihui/<模型>"]`（`account='ihui'`、`model`、`context_window=128000`、`max_tokens=16384`、`supports_vision=false`）、顶层 `default_provider/default_model='ihui/<模型>'`；保留注释与其它段；幂等；`--fast` 不写入说明。
66. **第 57 家 Craft Agents 适配（2026-12-20）**：`craft-agents`（标签 `Craft Agents`）路径 `CRAFT_CONFIG_DIR || ~/.craft-agent` 下 `config.json`：`llmConnections[]` 维护 `slug='ihui'` 的 `pi_compat` 连接（`authType:'none'`、`baseUrl:<网关根>/v1`、`customEndpoint.api='openai-completions'`、`models`、`defaultModel`），`defaultLlmConnection='ihui'`；保留 workspaces 与用户连接；幂等；notes 说明新会话即时生效。
67. **第 58 家 OpenBot 适配（2026-12-20）**：`openbot`（标签 `OpenBot`）路径为 Electron `userData`（Windows `%APPDATA%\OpenBot`，隔离 home 时 `<home>/.config/OpenBot`）下 `openbot-custom-providers-v1.json`：强制 `version:1`，`providers[]` 维护 `id='ihui'` 端点（`baseUrl:<网关根>/v1`、`models[{id,name,contextWindow:128000,maxOutput:16384,reasoningEfforts:[],inputs:[]}]`、`secret:null`）；保留其它端点；幂等；版本不符拒绝写入；notes 提示重启。
68. **第 59 家 Mister Morph 适配（2026-12-20）**：`morph`（标签 `Mister Morph`）路径 `MISTER_MORPH_CONFIG || ~/.morph/config.yaml`：`llm.inference_provider='openai_response_compatible'`、`llm.endpoint:<网关根>/v1`、`llm.api_key`、`llm.model`、`llm.context_window_tokens:128000`；保留其它键；幂等；`--fast` 不写入说明。
69. **第 60 家 OpenPencil 适配（2026-12-20）**：`openpencil`（标签 `OpenPencil`）路径为系统配置目录 `openpencil/settings.json`（Windows `%APPDATA%\openpencil`，隔离 home 时 `<home>/.config/openpencil`）：强制 `version:1`，`builtin_agents[]` 维护 `id='ihui'` 条目（`preset:'custom'`、`kind:'openai-compat'`、`api_key`、`model`、`models`、`base_url:<网关根>/v1`、`enabled`）；保留其它设置；幂等；版本不符拒绝写入；notes 提示先退出应用。
70. **第 61 家 AstrBot 适配（2026-12-20）**：`astrbot`（标签 `AstrBot`）路径 `ASTRBOT_ROOT || ~/.astrbot` 下 `data/cmd_config.json`：`provider_sources[]` 维护 `id='ihui'`（`provider:'openai'`、`type:'openai_chat_completion'`、`key:[apiKey]`、`api_base:<网关根>/v1`），`provider[]` 维护 `provider_source_id='ihui'` 的 `id='ihui/<模型>'` 条目，默认模型写 `agent_runner.config.model.provider_id`（旧版回退 `provider_settings.default_provider_id`）；保留用户 source/model；幂等；`--fast` 不写入说明。
71. **第 62 家 Snow CLI 适配（2026-12-20）**：`snow`（标签 `Snow CLI`）路径 `SNOW_CONFIG_DIR`（绝对路径）或 `~/.snow`：以现有 profile（`profiles/<activeProfile>.json` 或 `config.json`）为底稿保留用户其余 `snowcfg` 字段（剔除 `oauth`），写 `profiles/ihui.json`（`baseUrl:<网关根>/v1`、`apiKey`、`requestMethod:'chat'`、`advancedModel/basicModel`、`maxContextTokens:200000`、`maxTokens:64000`），`active-profile.json.activeProfile='ihui'`，并镜像到 `config.json`；`--fast` 不写入说明；notes 提示 Snow App 用「Sync Snow CLI API config」同步、运行中重启。
72. **第 63 家 Grok App 适配（2026-12-20）**：`grok-app`（标签 `Grok App`）数据目录（`GROK_APP_HOME`，隔离 home 落 `<home>/.grok-app`，Windows `%APPDATA%\grokapp\grok-app\data`）下 `agent-home/config.toml`：写 `[model.ihui]` 通道（`model`、`base_url:<网关根>/v1`、`name:'IHUI'`、`api_key`、`api_backend:'chat_completions'`、`app_provider_mode:'generic'`、`app_models` JSON 列表、`app_efforts:'[]'`、`supports_reasoning_effort=false`、`context_window=128000`），**不改 `[models].default` 路由**；保留其它段；幂等；notes 提示需在 App 的 设置 › Account 对 IHUI 按 Use 才切换路由。
73. **第 64 家 miniQ 适配（2026-12-20）**：`miniq`（标签 `miniQ`）路径 `MINIQ_DATA_DIR` 或平台数据目录（Windows `%LOCALAPPDATA%\miniq`，隔离 home 落 `<home>/.local/share/miniq`）下 `settings.json`：`provider` 合并写入 `{ baseUrl:<网关根>/v1, apiKey, model, apiProtocol:'chat_completions' }`（保留用户 provider 的 `reasoningEffort` 等其它字段与 MCP/审批等顶层键）；notes 提示 daemon 运行中保留启动时 provider,需重启；幂等；`--fast` 不写入说明。
74. **第 65 家 cc-haha 适配（2026-12-20）**：`cc-haha`（标签 `cc-haha`）路径 `CLAUDE_CONFIG_DIR || ~/.claude` 下 `cc-haha/providers.json`：`providers[]` 维护 `id='ihui'` 条目（`presetId:'ihui'`、`name:'IHUI'`、`baseUrl:<网关根>`、`apiKey`、`apiFormat:'anthropic'`、`runtimeKind:'anthropic_compatible'`、`models:{main,haiku,sonnet,opus}`、`modelContextWindows`、`modelMaxOutputTokens`），`activeId='ihui'`，`providerOrder` 把 `ihui` 插到官方内置之前；保留用户其它 provider 与字段；notes 提示重启/新会话；幂等。
75. **第 66 家 Copilot (JetBrains) 适配（2026-12-20）**：`copilot-jetbrains`（标签 `Copilot (JetBrains)`）路径 `XDG_CONFIG_HOME` 绝对路径下 `github-copilot/byok.json`（非隔离 Windows `%LOCALAPPDATA%\github-copilot\byok.json`，隔离 home 落 `<home>/.config/github-copilot/byok.json`）：写三个顶层键并保留用户其它键——`ihui-provider-config = {groupName:'ihui', apiType:'chatCompletions'}`、`ihui-api-key`、`ihui-models-config`（单条目 `deploymentUrl:<网关根>/v1/chat/completions`、`isRegistered` 保持原条目 false 隐藏状态、`isCustomModel:true`、`modelCapabilities`）；解析读 `ihui-models-config` 首键与 `deploymentUrl` 反推模型与网关根；notes 提示重启 JetBrains IDE 并在 Copilot Chat 模型选择器中选 IHUI；幂等；`--fast` 不写入说明。
76. **第 67 家 Reasonix Studio 适配（2026-12-20）**：`reasonix`（标签 `Reasonix Studio`）路径 `REASONIX_HOME`（否则非隔离 Windows `%APPDATA%\reasonix`，隔离 home 落 `<home>/.reasonix`）下 `config.toml` + `.env`：`config.toml` 按 `name="ihui"` 替换/追加 `[[providers]]` 块（`kind='openai'`、`base_url:<网关根>/v1`、`api_key_env='IHUI_REASONIX_API_KEY'`、`models=[模型]`、`default=模型`、`reasoning_protocol='openai'`、`no_proxy=true`）并写顶层 `default_model='ihui/<模型>'`，保留他方 provider 与注释；Key 只写 `.env` 的 `IHUI_REASONIX_API_KEY`，不落 config.toml；解析从两文件合并读回模型/网关根/Key；notes 提示启动新进程后生效；幂等；`--fast` 不写入说明。
77. **第 68 家 Tuanjie Cowork 适配（2026-12-20）**：`tuanjie-cowork`（标签 `Tuanjie Cowork`）路径 `~/.codely/settings.json`：维护 `customModelProviders[]` 的 `id='ihui'` 条目（`name='IHUI'`、`baseUrl:<网关根>/v1`、`apiKey`、`authType='openai'`）与 `customModels[]` 的 `id='ihui'/providerId='ihui'` 条目（`model/displayName`、`wireApi='chat'`、`roles=['model']`、`supportsMultimodal`），用户其它 provider/模型与顶层键保留；解析读两个条目反推模型/网关根/Key；notes 提示在模型菜单选一次、未列出时重启；幂等；`--fast` 不写入说明。
78. **第 69 家 NextAI Translator 适配（2026-12-20）**：`nextai-translator`（标签 `NextAI Translator`）路径配置目录下 `xyz.yetone.apps.openai-translator/config.json`（非隔离 Windows `%APPDATA%`、macOS `Application Support`、`$XDG_CONFIG_HOME`；隔离 home 落 `<home>/.config`）：写 `provider='OpenAI'`、`apiURL=<网关根>`、`apiURLPath='/v1/chat/completions'`、`apiKeys`、`apiModel`，其它设置保留；解析从 `apiURL+apiURLPath` 与 `apiModel` 读回；notes 提示应用开着时需重启；幂等；`--fast` 不写入说明。
79. **第 70 家 Juggler 适配（2026-12-20）**：`juggler`（标签 `Juggler`）路径 `JUGGLER_CONFIG_DIR`（绝对路径）否则非隔离 Windows/macOS `<home>/.juggler`、其余 `<XDG>/juggler` 或 `<home>/.config/juggler` 下 `accounts.json` + `credentials.json`：写 `version:1` 的 `accounts['custom-ihui']`（`type='openai-compatible'`、`displayName='IHUI'`、`settings.baseURL:<网关根>/v1`）与 `credentials.json` 的 `custom_ihui_api_key`，保留用户账号/凭据与自有字段；解析合并两文件读回网关根/Key；模型由 Juggler 向 `/v1/models` 自动拉取；notes 提示重启；幂等；`--fast` 不写入说明。
80. **第 71 家 Open Code Review 适配（2026-12-20）**：`open-code-review`（标签 `Open Code Review`）路径 `~/.opencodereview/config.json`：写 `custom_providers.ihui`（`protocol='openai'`、`url:<网关根>/v1`、`api_key`、`model`）并把顶层 `provider='ihui'`、`model=<模型>` 切过去，保留他方 provider 与字段；解析读 `custom_providers.ihui` 反推模型/网关根/Key；notes 说明每次运行现读配置无需重启；幂等；`--fast` 不写入说明。
81. **第 72 家 QwenPaw 适配（2026-12-20）**：`qwenpaw`（标签 `QwenPaw`）路径工作目录 `QWENPAW_WORKING_DIR`（否则已存在 `~/.copaw`，否则 `~/.qwenpaw`）下 `config.json` 取默认 agent 工作区（默认 `workspaces/default`），秘密目录 `QWENPAW_SECRET_DIR`（或工作目录 `.env`）否则 `<工作目录>.secret` 下 `providers/custom/ihui.json`：写 provider（`id='ihui'`、`name='IHUI'`、`base_url:<网关根>/v1`、`api_key`、`chat_model='OpenAIChatModel'`、`is_custom=true`、`enabled=true`、`extra_models` 单模型条含 `id/name/source/supports_tool_calling/supports_image`）与默认 agent 的 `agent.json` 的 `active_model:{provider_id:'ihui', model}`，保留用户其它字段；解析合并两文件读回；notes 提示首次接入需重启 QwenPaw；幂等；`--fast` 不写入说明。
82. **第 73 家 Raycast 适配（2026-12-20）**：`raycast`（标签 `Raycast`）路径 `~/.config/raycast/ai/providers.yaml`：在 `providers` 列表按 `id: ihui` 替换/追加条目（`name='IHUI'`、`base_url:<网关根>/v1`、`api_keys.ihui`、`models` 单条含 `abilities` 的 temperature/vision/system_message/tools/reasoning_effort），保留他方 provider、顶层 `tools` 与注释；解析读条目反推模型/网关根/Key；notes 提示 Raycast 自动生效且需 Pro；幂等；`--fast` 不写入说明。
83. **第 74 家 OpenHanako 适配（2026-12-20）**：`openhanako`（标签 `OpenHanako`）路径 `HANA_HOME`（默认 `~/.hanako`）下 `provider-catalog.json` + 主 agent（`user/preferences.json` 的 `primaryAgent`，否则扫描 `agents/` 首个目录）的 `agents/<id>/config.yaml`：写 catalog `providers.ihui`（`display_name='IHUI'`、`base_url:<网关根>/v1`、`api='openai-completions'`、`api_key`、`models` 单条）与 agent YAML 的 `models.chat`（`id`/`provider: "ihui"`），保留他方 provider/agent 其它设置；检测到加密目录 `HANA-SECRET-` 时拒绝改写并说明；解析合并两文件读回；notes 提示重启；幂等；`--fast` 不写入说明。
84. **第 75 家 LiveAgent 适配（2026-12-20）**：`liveagent`（标签 `LiveAgent`）路径 `LIVEAGENT_HOME` → `K_BRAIN_HOME` → `~/.liveagent/data-dir.json` 的 `path` → `~/.liveagent` 下 JSONC `config.json`：写 `providers.ihui`（`name='IHUI'`、`type='codex'`、`baseUrl:<网关根>/v1`、`api='openai-completions'`、`apiKey`、`activeModels:null`、`requestFormat='openai-completions'`、`modelOrder`、`models` 单条含 `displayName/input/contextWindow/maxTokens`），保留他方 provider；`defaultProvider` 为空或 `demo` 时切到 `ihui`；支持 JSONC 注释与尾逗号；解析读回模型/网关根/Key；notes 提示先退出 LiveAgent 再改并重启；幂等；`--fast` 不写入说明。
85. **第 76 家 DeepTutor 适配（2026-12-20）**：`deeptutor`（标签 `DeepTutor`）路径非隔离 Windows `%LOCALAPPDATA%\Open DeepTutor\workspace`（macOS `Application Support`，Linux/隔离 home `<home>/.config/Open DeepTutor/workspace`）下 `data/user/settings/model_catalog.json`：在 `services.llm.profiles` 维护 `llm-profile-ihui`（`name='IHUI'`、`binding='custom'`、`base_url:<网关根>/v1`、`api_key`、`api_format='openai_chat'`、`wire_api='chat_completions'`、`models` 单条 `llm-model-ihui`）并把 `active_profile_id/active_model_id` 切到它，保留他方 profile 与 embedding 等其它服务；解析读回；notes 提示重启与知识库需另配 embedding；幂等；`--fast` 不写入说明。

86. **第 77 家 T3 Code 适配（2026-12-20）**：`t3-code`（标签 `T3 Code`）路径 `$T3CODE_HOME` 或 `<home>/.t3` 下 `userdata/settings.json`：在 `providerInstances.ihui` 写 Claude Agent 驱动实例（`displayName='IHUI'`、`enabled=true`、`environment` 补齐 `ANTHROPIC_BASE_URL` 网关根与 `ANTHROPIC_AUTH_TOKEN` 并保留自有环境变量、`config.customModels=[{slug:model,name:model}]` 并保留自有 config 字段），保留他方实例；解析从环境变量与自定义模型读回；notes 说明只写了 Claude Agent 驱动、Codex 实例未写、在模型选择器里选 IHUI；幂等；`--fast` 不写入说明。

87. **第 78 家 OpenMausBot 适配（2026-12-20）**：`openmausbot`（标签 `OpenMausBot`）路径 `$OMB_DATA_DIR`（绝对路径）或 `<home>/.openmausbot` 下 `config.json`：在 `instances.ihui` 写 Claude Agent 端点（`driver='claudeAgent'`、`displayName='IHUI'`、`access='custom'`、`config` 含 `configDir=<数据目录>/providers/ihui`/`requireApiKey=true`/`endpointModels=[model]`，`environment` 写 `ANTHROPIC_BASE_URL` 网关根、`ANTHROPIC_AUTH_TOKEN`/`ANTHROPIC_API_KEY`、`ANTHROPIC_MODEL`，保留实例自有字段如颜色与 CLI 路径）；保留其他引擎与顶层字段；**文件里尚无 `instances` 映射时拒绝改写**（避免只写 ihui 抹掉 OpenMausBot 默认引擎表，先去启动一次让它落盘）；解析读回；notes 提示先退出 OpenMausBot 再改；幂等；`--fast` 不写入说明。

88. **第 79 家 JetBrains Air 适配（2026-12-20）**：`air`（标签 `JetBrains Air`）路径非隔离 Windows `%APPDATA%\JetBrains\Air`、macOS `~/Library/Application Support/JetBrains/Air`、Linux `$XDG_CONFIG_HOME/JetBrains/Air`（隔离 home `<home>/.config/JetBrains/Air`）下 `acp.json` + 同目录 `ihui-opencode.json`：`acp.json` 注册 `agent_servers.IHUI`（`command='opencode'`、`args=['acp']`、`env.OPENCODE_CONFIG=ihui-opencode.json`），保留他方 ACP 代理与顶层字段；`ihui-opencode.json` 写 `provider.ihui`（`npm='@ai-sdk/openai-compatible'`、`name='IHUI'`、`options.baseURL/apiKey`、单模型 `models`）、`enabled_providers=['ihui']`、`model/small_model='ihui/<model>'`、`$schema`，保留他方 provider 与 OpenCode 自有顶层字段；解析读回；notes 说明需本机装 OpenCode、重启并在代理菜单选 IHUI；幂等；`--fast` 不写入说明。
89. **第 80 家 Air (JetBrains IDEs) 适配（2026-12-20）**：`air-ide`（标签 `Air (JetBrains IDEs)`）路径 `<home>/.jetbrains/acp.json` + 同目录 `ihui-opencode.json`，写入内容与解析同 JetBrains Air，按独立 Agent 名与独立测试覆盖。
90. **第 81 家 Cline (CLI) 适配（2026-12-20）**：`cline-cli`（标签 `Cline (CLI)`）路径 `$CLINE_DIR` 或 `<home>/.cline`，数据目录 `$CLINE_DATA_DIR` 或 `<dir>/data`：写 `settings/providers.json`（`providers['openai-compatible'].settings` 含 `provider/apiKey/model/baseUrl=<网关根>/v1/headers.User-Agent=cline`，`lastUsedProvider='openai-compatible'`，`--fast` 写入/移除 `X-IHUI-Fast-Mode` 请求头）、`settings/models.json`（`providers['openai-compatible']` 的 `provider {name:'IHUI',baseUrl,defaultModelId}` 与单模型表），保留他方 provider 与用户自有字段；若存在 `globalState.json`/`secrets.json` 同步为 openai 兼容接入（`actMode/planModeApiProvider='openai'`、模型 ID、`openAiBaseUrl`、`openAiHeaders`、删除旧模型信息、写 `openAiApiKey` 并保留其它键），不存在则不新建；解析读回；幂等；notes 提示新会话生效。

91. **第 82 家 Pencil 适配（2026-12-20）**：`pencil`（标签 `Pencil`）路径 `<home>/.pencil/models.json`：写 Pi 格式 `providers.ihui`（`baseUrl=<网关根>/v1`、`api='openai-completions'`、`apiKey`、`models` 单条含 `contextWindow/maxTokens/input`、`--fast` 写 `X-IHUI-Fast-Mode` 请求头），保留他方 provider 与顶层字段；解析读回模型/网关根/Key/fast；notes 提示模型需在 Pencil 的 agent 模型选择器里选、开着请重启；幂等。
92. **第 83 家 Paseo 适配（2026-12-20）**：`paseo`（标签 `Paseo`）路径 `$PASEO_HOME` 或 `<home>/.paseo` 下 `config.json`：在 `agents.providers.claude.additionalModels` 维护带 `description='Via IHUI'` 标记的模型条目（追加所选模型、替换自有的旧条目、保留用户自己的条目及顺序），保留其它 agents/providers 与顶层字段；解析读回模型；notes 提示 Paseo 守护进程需重启且网关地址/Key 由 Claude Code 配置承载（同时运行 claude-code 的 apply）；幂等；`--fast` 不写入说明。
93. **第 84 家 Kiro Crew 适配（2026-12-20）**：`kiro-crew`（标签 `Kiro Crew`）路径 `$KIROCREW_HOME` 或 `<home>/.kiro/crew` 下 `config.json`：写 `agent.acp_backend='opencode'` 与 `agent.member_acp_backend='opencode'`，保留 `agent` 其它字段与顶层字段；检测到同目录 `config.local.json` 已设 `agent.acp_backend`（优先于 config.json）时拒绝覆盖并在 notes 点名；解析读回 backend；notes 提示需同时运行 opencode 的 apply 让 OpenCode 指向 IHUI 网关；幂等；`--fast` 不写入说明。

94. **第 85 家 OpenChamber 适配（2026-12-20）**：`openchamber`（标签 `OpenChamber`）路径 `$OPENCHAMBER_DATA_DIR`（绝对路径）或 `<home>/.config/openchamber` 下 `preferences.json` + `settings.json`：`preferences.json`（version 1 + fields）写 `fields.defaultModel.value='ihui/<模型>'`（值未变不刷新 updatedAt，保证幂等）、清旧 `defaultVariant`，保留其它偏好；`settings.json` 存在时同步写 `defaultModel`、清 `defaultVariant`，保留项目 `projects` 默认模型与其它设置；preferences 缺失时只落 settings（与 Magpie 一致）；拒绝 version 非 1 的 preferences；解析优先读 preferences 的 model，网关地址/Key 由 OpenCode 配置承载（提示同时运行 opencode 的 apply）；幂等；`--fast` 不写入说明。

95. **第 86 家 Wox 适配（2026-12-20）**：`wox`（标签 `Wox`）路径 `~/.wox/.userdata.location` 指向目录（支持 `~` 与绝对路径）或默认 `<home>/.wox/wox-user` 下 `wox.db`；用本机 `node:sqlite` 读取 `wox_settings` 表 `key='AIProviders'` 的 JSON 数组，维护 `Name='magpie'` 且无 Alias 的 provider（`Host=<网关根>/v1`、`ApiKey`），已有条目保留 `ReasoningEffort` 等自定义字段，无则追加，缺失该行则 INSERT，保留他方 provider 与顺序；wox.db 不存在或表结构不符时返回错误并原样不动；写前备份 DB；解析读回 baseUrl/apiKey；notes 提示重启 Wox；幂等；`--fast` 不写入说明。

96. **第 87 家 GitHub Copilot App 适配（2026-12-20）**：`copilot-app`（标签 `GitHub Copilot App`）路径 `$COPILOT_HOME` / `$COPILOTHOME` / `<home>/.copilot` 下 `data.db`；用 `node:sqlite` 在同一事务中写 `model_providers`（`id='magpie'`、`type='custom'`、`settings_json` 的 `baseUrl=<网关根>/v1`、`wireApi='completions'`、`authKind='none'`、`headersJson` 里 `Authorization: Bearer <Key>`，保留既有其它设置字段与自定义头、统一去掉大小写重复的 authorization、保留用户改过的 `name`）与 `provider_models`（自有模型 `id='magpie:<模型>'`，保留用户自加模型行，清理过时的自有行）；属于某个账号（`account_id` 非空）或表结构无法识别时拒绝改写并原样不动；写前备份；解析读回 baseUrl/model/Key 掩码；notes 提示重启 App；幂等；`--fast` 不写入说明。
97. **第 88 家 Orca 适配（2026-12-20）**：`orca`（标签 `Orca`）自身不保存 provider，按 Magpie 语义跟随其运行的 Codex 与 Claude Code CLI：apply 时以同一组 `gatewayBaseUrl/apiKey/model/fast/tiers` 同时调用 `codex` 与 `claude-code` 适配器（`dryRun` 透传），notes 逐一点名两家配置路径，状态/模型以 Codex 配置为锚点读回；幂等。

98. **第 89 家 Antigravity CLI 新版 agy 适配（2026-12-20）**：`agy`（标签 `Antigravity CLI (agy)`）路径 `$AGY_CONFIG_DIR` 或 `<home>/.gemini/antigravity-cli/ihui-settings.json`（Magpie 同位置用 `magpie-settings.json`，通过 `agy --settings` 加载，**不改用户 `settings.json`**）：写 `modelProvider='gemini'`、`model='ihui/<模型>'`、`customModelsConfig.customModels` 保留用户模型并维护自有条目 `{apiProvider:'API_PROVIDER_GOOGLE_GEMINI', modelName:'<模型>'}`；解析读回 model；网关地址与 Key 走 `GEMINI_API_KEY`/`GOOGLE_GEMINI_BASE_URL` 环境变量，notes 给出启动命令；幂等；`--fast` 不写入说明。
99. **第 90 家 Infinitary 适配（2026-12-20）**：`infinitary`（标签 `Infinitary`）路径 `$INFINITARY_CONNECTION_FILE` 或 `<home>/.ihui-relay/infinitary/models.json`；写 Pi 格式连接文件 `providers.ihui`（`name='IHUI'`、`baseUrl=<网关根>/v1`、`api='openai-completions'`、`models` 单条 `{id,name}`），保留他方 provider 与顶层字段；**连接文件不携带 Key**，解析读回 baseUrl/model；notes 提示在 Infinitary 的 Settings › Intelligence › Connection file 选择文件并输入 Key 批准；幂等；`--fast` 不写入说明。
100.  **第 91 家 Cherry Studio 适配（2026-12-20）**：`cherrystudio`（标签 `Cherry Studio`）不写配置文件：apply 生成 `cherrystudio://providers/api-keys?v=1&data=<标准 base64(URL 编码)的 {id:'ihui',baseUrl:<网关根>/v1,apiKey,name:'IHUI',type:'openai'}>` 导入链接并放入 `importLink` 与 notes，用户需在 Cherry Studio 内确认导入；不改磁盘。
101.  **第 92 家 AionUi 适配（2026-12-20）**：`aionui`（标签 `AionUi`）不写配置文件：apply 生成 `aionui://add-provider?api_key=<Key>&base_url=<网关根>/v1&name=IHUI&platform=custom` 导入链接并放入 `importLink` 与 notes，用户需在 AionUi 内确认导入；不改磁盘。
102.  **第 93 家 Cindy 适配（2026-12-20）**：`cindy`（标签 `Cindy`）不写配置文件：apply 生成 `cindy://provider/import?v=1&data=<base64url 的 {kind:'custom',name:'IHUI',id:'ihui',auth:{method:'apiKey',apiKey},endpoints:[anthropic-messages /v1 前根、openai-responses /v1、openai-chat /v1]}>` 导入链接并放入 `importLink` 与 notes，用户需在 Cindy 内确认导入；不改磁盘。
103.  **第 94 家 Lody 适配（2026-12-20）**：`lody`（标签 `Lody`）不写配置文件：仅接受 `http://127.0.0.1|localhost|::1`（可带端口，规范化不带 :80）的回环网关，apply 生成 `lody://provider/import?v=1&data=<base64url 的 {kind:'custom',id:'ihui',name:'IHUI',auth,endpoints:[anthropic-messages 根 + 3 组 targets / openai-responses /v1 / openai-chat /v1]}>` 导入链接；非回环网关（含 https 公网域名）不生成链接并在 notes 说明限制；不改磁盘。

104.  **第 95 家 NewMax 适配（2026-12-20）**：`newmax`（标签 `NewMax`）路径 `$NEWMAX_USER_DATA_DIR`（绝对路径）或 `<home>/.newmax` 下 `newmax.db`；`node:sqlite` 读写 `settings` 表 `key='app'` 的 JSON：维护 `providers` 中 `id='ihui-gateway'` 条目（`baseUrl=<网关根>` 不带 `/v1`、`apiKey`、`apiKeys:[key]`、`apiFormat='anthropic'`、`apiKeyField='ANTHROPIC_AUTH_TOKEN'`、`models`/`enabledModels` 单条，保留用户改过的 `name`/`enabled`/附加字段与 `apiKeyRotationEnabled`，新建给 `name:'IHUI'`、`enabled:true`、`canDelete:true`），`providerOrder` 缺 id 时补入（空先补 `default`），保留他方 provider 与 `app` 其它字段；缺行 INSERT；DB 不存在或 app JSON 非法报错原样不动；写前备份；解析读回 baseUrl/model/掩码 Key；notes 提示先完全退出 NewMax 再改，重开后模型选择器选 IHUI；幂等；`--fast` 不写入说明。
105.  **第 97 家 Obsidian (Copilot) 适配（2026-12-20）**：`obsidian`（标签 `Obsidian (Copilot)`）从 `${OBSIDIAN_CONFIG_DIR:-各平台 Obsidian 配置目录}/obsidian.json` 读取全部 vault（或 `OBSIDIAN_VAULT_DIR` 单 vault），只对装了 Copilot 社区插件（`.obsidian/plugins/copilot/manifest.json`）的 vault 写 `data.json`（Copilot 4 schema）：`providers.ihui`（`providerType='openai-compatible'`、`displayName='IHUI'`、`baseUrl=<网关根>/v1`、`requiresApiKey=true`、`origin={kind:'byok'}`，保留用户改过的 `displayName`/`addedAt` 等），`configuredModels` 保留他方与用户模型并维护自有 id = UUID v5(DNS, `ihui/<模型>`)，`backends.*.enabledModels` 清掉过期自有 id、chat 补入新 id，`defaultModelKey` 为空时设为自有 id；拒绝 Copilot 3（manifest 主版本 <4）；写前备份首个文件；解析读回 baseUrl/model（Key 不落盘，提示在 Copilot 设置里填一次）；幂等；`--fast` 不写入说明。
106.  **第 96 家 Devin 适配（2026-12-20）**：`devin`（标签 `Devin`）路径 `$DEVIN_CONFIG_DIR/config.json`，未设置时 Windows `%APPDATA%\devin\config.json`、其他 `<home>/.config/devin/config.json`（隔离 `home` 时固定后者）；Devin 无第三方网关 endpoint，只写 `agent.model=<模型>`（保留 `agent` 其它字段与顶层键）；解析只读回 `agent.model`（baseUrl/key 为 null）；`--fast` 不写入说明；幂等。

107.  **第 98 家 Claude Science 适配（2026-12-20）**：`claude-science`（标签 `Claude Science`）不写配置文件，apply 返回 `launchCommand` 并在 notes 给出：`ANTHROPIC_BASE_URL=<网关根>` + `ANTHROPIC_AUTH_TOKEN=<Key>` 启动 `claude-science`（守护进程已在运行需先停掉再带环境变量启动）；`readAgentState` 恒为空；`--fast` 不传入说明。
108.  **第 99 家 Dim 适配（2026-12-20）**：`dim`（标签 `Dim`）不写配置文件，apply 返回 `launchCommand` 并在 notes 给出：`DIM_BASE_URL=<网关根>/v1`、`DIM_API_FORMAT=openai-compatible`、`DIM_API_KEY=<Key>`、`DIM_MODEL=<模型>` 启动 `dima`；缺模型时不生成命令；`--fast` 不传入说明。
109.  **第 100 家 Cursor Private Inference 适配（2026-12-20）**：`cursor-local`（标签 `Cursor Private Inference`）不改 Cursor 配置，apply 返回 `launchCommand` 并在 notes 给出：`CURSOR_LOCAL_AGENT_BASE_URL=<网关根>/v1`、`CURSOR_LOCAL_AGENT_API_KEY=<Key>` 启动 `cursor-agent`；`--fast` 不传入说明。

110.  **第 101 家 PI-Desktop 适配（2026-12-20）**：`pi-desktop`（标签 `PI-Desktop`）路径 `$PI_DESKTOP_DATA_DIR/pi.sqlite`（未设置时按平台取 `%APPDATA%\pi-desktop`、macOS Application Support、Linux XDG data；隔离 home 用 `<home>/.pi-desktop`）；`node:sqlite` 在 `BEGIN IMMEDIATE` 事务写 `providers` 行 `id='ihui-gateway'`（`name='IHUI'`、`vendor_key='custom'`、`type/protocol='openai_compatible'`、`api_style='chat_completions'`、`auth_kind='api_key_and_base_url'`、`base_url=<网关根>/v1`、`enabled=1`、`secret_ref='secret:provider:ihui-gateway:api_key'`、`default_model_id=<模型>`、`config_json.models=[{id,contextWindow:0,maxTokens:0,thinkingLevels:[],defaultThinkingLevel:null}]`，更新时保留用户改过的 `name`/`enabled` 与 `config_json` 其它键），同步 `secrets_meta`(file_fallback) 与 `secrets/<sha256(secret_ref)>.bin`（AES-256-GCM，密钥取 `secrets/.machine-key` 32 字节）；表缺列/键长度不符/machine-key 缺失/插件占用行时报错原样不动；写前备份；解析解密读回 baseUrl/model/Key；notes 提示重启 PI-Desktop；幂等；`--fast` 不写入说明。

111.  **第 102 家 Claude Desktop 适配（2026-12-20）**：`claude-desktop`（标签 `Claude Desktop`）写 Claude Desktop 3p 部署配置：`Claude/claude_desktop_config.json` 与 `Claude-3p/claude_desktop_config.json` 写 `deploymentMode='3p'`（保留 MCP 等键），`Claude-3p/configLibrary/<00000000-0000-4000-8000-000069687569>.json` 写 `inferenceProvider='gateway'`、`inferenceGatewayBaseUrl=<网关根>`、`inferenceGatewayApiKey=<Key>`、`inferenceGatewayAuthScheme='bearer'`、`disableDeploymentModeChooser=true`、`coworkEgressAllowedHosts=['*']`、`toolSearchEnabled=true`，`_meta.json` 保留他方 entries 并登记本 profile 且 `appliedId` 指向它；路径 `$CLAUDE_DESKTOP_CONFIG_DIR` 或 `%LOCALAPPDATA%`/macOS Application Support/XDG config（隔离 home 用 `<home>/AppData/Local`）；写前备份首个已存在文件；解析读回 baseUrl；notes 提示完全退出后重开；幂等；`--fast` 不写入说明。

112.  **第 103 家 Alma 适配（2026-12-20）**：`alma`（标签 `Alma`）通过 Alma 本地 REST API（`$ALMA_API_URL` 或 `http://localhost:23001`，同步 `curl` 调用）管理 provider：`GET /api/providers` 查找 `id=ihui` 或 `name=IHUI` 的条目，无则 `POST /api/providers` 新增（`id='ihui'`、`name='IHUI'`、`type='openai'`、`apiKey`、`baseURL=<网关根>/v1`、`enabled=true`），有则地址/Key/启用状态不同时 `PUT /api/providers/:id` 更新，模型不一致时 `PUT /api/providers/:id/models` 写 `{models:[模型], availableModels:[{id,name}]}`；Alma 未运行/API 无响应时返回提示且不报错；解析通过 `GET /api/providers` 读回 baseUrl/model/Key；不落任何本地文件；幂等；`--fast` 不写入说明。

113.  **第 104 家 Nowledge Mem 适配（2026-12-20）**：`nowledgemem`（标签 `Nowledge Mem`）通过本地 HTTP API（`$NMEM_API_URL` 或 `http://127.0.0.1:14242`，同步 `curl` 调用）：`GET /remote-llm/config` 检查 `active_provider=ihui`、模型、`api_base=<网关根>/v1`、`has_api_key=true` 与 `enabled=true`；不满足则 `POST /remote-llm/config` 写 `{enabled:true, provider:'ihui', provider_type:'openai', model, api_base:<网关根>/v1, api_key:<Key>, temperature:0.7, max_tokens:8192, timeout:60}`，必要时再 `POST /remote-llm/enabled` 开启 AI；未运行/API 无响应返回提示不报错；不直接改写加密的 `remote_llm.json`；解析通过 GET 读回 baseUrl/model；幂等；`--fast` 不写入说明。

114.  **第 105 家 Kun 适配（2026-12-20）**：`kun`（标签 `Kun`）数据目录 `$KUN_DATA_DIR` 或 `<home>/.kun/data`；读取 `runtime.json` 的 `baseUrl`（仅本机回环）与 `runtimeToken` 作为 Bearer，调运行时 admin API：`GET /v1/model-connections` 取快照与 revision，无 `id=ihui`/网关连接时 `POST /v1/model-connections/connect`（`id='ihui'`、`name='IHUI'`、`kind='http'`、`authType='api-key'`、`baseUrl=<网关根>/v1`、`endpointFormat='chat_completions'`、`credential=<Key>`、`models/selectedModel=<模型>`、`select:true`），已有连接模型不同则 `PATCH /v1/model-connections/:id` 更新 models，未选为默认则 `POST /v1/model-connections/select`；不运行时返回提示且只读 `model-connections.v2.json`；解析读注册文件的 `profiles`；幂等；`--fast` 不写入说明。

115.  **第 106 家 Avibe 适配（2026-12-20）**：`avibe`（标签 `Avibe`）home 取 `$AVIBE_HOME` 或 `<home>/.avibe`（旧目录 `~/.vibe_remote` 存在时回落它），配置 `config/config.json` 的 `model_hub.sources`；运行时读 `runtime/control-ipc/endpoint.json` 的本地端口与 `bearer_token`，向 `POST /internal/model-hub` 发 `{operation:'create_source', payload:{source:{kind:'api_key', vendor:'custom', display_name:'IHUI', base_url:<网关根>/v1, key:<Key>, protocol:'openai_chat', supply_channel:'hub', billing:'metered', save_unverified:true}}}`，若已有地址不同的 IHUI source 先 `delete_source` 再建；已有匹配 gateway 的 custom source 时直接返回无需改动；未运行/无 endpoint.json 返回提示不报错；不直接改 config.json；解析从 config.json 读回 baseUrl；幂等；`--fast` 不写入说明。

116.  **第 107 家 DSH Desktop 适配（2026-12-20）**：`dsh-desktop`（标签 `DSH Desktop`）DSH_HOME 取 `$DSH_DESKTOP_HOME` 或 Windows `%APPDATA%/dsh-desktop/harness`、macOS `~/Library/Application Support/dsh-desktop/harness`、Linux `$XDG_CONFIG_HOME` 或 `~/.config/dsh-desktop/harness`；写 `profiles/desktop/cordis.patch.yml`（DSH 0.1.5+ 的 YAML 列表补丁格式）：在 `llm-pi-ai` 行的 `config.providers` 下维护 `ihui` 路由（`displayName: IHUI`、`apiKeyEnv: IHUI_API_KEY`、`api: openai-completions`、`baseURL: <网关根>/v1`、`models: [{id,name}]`），保留用户其它 provider 和补丁行；`agent-default-model` 行写 `provider: ihui` 与 `model`，保留原有 `effort`；Key 同时写 `.env` 的 `IHUI_API_KEY` 与 `.credentials.yaml` 的 `refs.IHUI_API_KEY`；解析从补丁行读回 baseUrl/model；写前备份；幂等；`--fast` 不写入说明。

117.  **第 108 家 DS Bot 适配（2026-12-20）**：`dsbot`（标签 `DS Bot`，内置 DSH 0.2.2-rc.1）数据目录优先级：`$DS_BOT_HOME` → `$DS_BOT_SHELL_DATA/locations.json` 的 `dataDir` → 平台配置目录下 `DS Bot/locations.json`（旧 `DeepSeek Bot` 存在且前者无 locations.json 时回落它）→ 无 locations.json 时 `<home>/.ds-bot`；写 `profiles/ds-bot/cordis.patch.yml` 的 `llm-pi-ai` 行 `providers.ihui` 与 `agent-default-model`（同第 116 条同一套实现，单一真相源），Key 写 `.env` 与 `.credentials.yaml`；解析读回 baseUrl/model；写前备份；幂等；`--fast` 不写入说明。

118.  **第 109 家 Aside 适配（2026-12-20）**：`aside`（标签 `Aside`）按 `~/.aside/accounts.json` 的 `currentAccountId`（数字或 `u<id>`，缺省/不可读按 `u0`）定位账户目录 `~/.aside/u/<id>`；写 `models.json` 的 `providers.ihui`（Pi 结构：`api: openai-completions`、`baseUrl: <网关根>/v1`、`apiKey`、`models: [{id,name}]`，保留他方 provider 与自有字段）和 `settings.json` 的 `defaultModel={provider:'ihui', modelId:<模型>}`（保留 `theme`、`modelCategories` 与选中模型附带的 `thinkingLevel` 等键）；解析读回 baseUrl/model；写前备份；幂等；`--fast` 不写入说明。

119.  **第 110 家 Shelley 适配（2026-12-20）**：`shelley`（标签 `Shelley`）通过本地 Unix socket（`$SHELLEY_SOCKET`，否则 `$XDG_CONFIG_HOME/shelley` 或 `~/.config/shelley` 下 `shelley.sock` 到 `shelley-5.sock`）的 HTTP API 维护：`GET /api/custom-models` 查找 `display_name=IHUI`，无则 `POST /api/custom-models` 新增 `{display_name:'IHUI', provider_type:'openai', endpoint:<网关根>/v1, api_key:<Key>, model_name:<模型>}`，已有但地址/模型/Key 状态不同则 `PUT /api/custom-models/:id`；`GET /api/profiles` 找默认 profile，`PUT /api/profiles/:name` 把整份 profile 的 `model` 指向该自定义模型；Shelley 未运行或 socket 不存在时返回提示不报错；解析 GET 读回 endpoint/model；不直接改数据库；幂等；`--fast` 不写入说明。

120.  **第 111 家 PopAgent 适配（2026-12-20）**：`popagent`（标签 `PopAgent`，macOS 应用）通过系统偏好域 `ai.popagent.app` 的 `providerSettings.document`（数据块，内容为 JSON）维护：`defaults export` 读、正则抽 `<data>` base64 解码，`defaults write ... -data <hex>` 写；在 `instances` 中按 `id`（`49485549-4800-4000-8000-494855494855`）或 `displayName=IHUI` 合并自定义 OpenAI 兼容提供方（`sourceID:'custom'`、`baseURL:<网关根>/v1`、`authKind:'apiKey'`、`modelIDs:[模型]`、`modelAliases`、`supportsThinking`、`thinkingSupport/imageSupport`、`isEnabled:true`、`createdAt` 保留），保留他方实例与字段；Key 存系统钥匙串本工具不写，提示在应用里填一次；幂等；`--dry-run` 不落盘；`--fast` 不写入说明；非 macOS 无 `POPAGENT_DEFAULTS_BIN` 覆盖时提示仅支持 macOS 不报错；支持 `POPAGENT_DEFAULTS_BIN` 注入 fake 测试。
121.  **第 112 家 Tinycast 适配（2026-12-20）**：`tinycast`（标签 `Tinycast`，macOS 启动器）通过系统偏好域 `com.abueammar.tinycast` 的 `aiConnections`（数据块，JSON 数组）维护：在数组中按 `id` 或 `name=IHUI` 合并连接（`provider:'openAICompatible'`、`baseURL:<网关根>/v1`、`models:[模型]`、保留 `visionModels`/`reasoningOptions` 与他方连接与字段）；不改 `aiDefaultModel` 选择键；Key 存系统钥匙串本工具不写，提示在应用里填一次并重开 Settings；幂等；`--dry-run` 不落盘；`--fast` 不写入说明；非 macOS 无 `TINYCAST_DEFAULTS_BIN` 覆盖时提示仅支持 macOS 不报错；支持 `TINYCAST_DEFAULTS_BIN` 注入 fake 测试。

122.  **公开 `/v1/models` 附加 models.dev 元数据（2026-12-20）**：平台模型条目新增可选 `models_dev: { name, description?, reasoning, tool_call, context_limit?, output_limit?, cost_input?, cost_output? }`（无值字段整键省略，无匹配/冷拉取超时整键不出，不编造）；新增 `modelsDevMetaToWire` 纯函数与 `lookupModelsDevMetaWithin` 限时 1200ms 查询（超时只本次不附带，底层共享拉取完成后仍写缓存，不让 models.dev 拖慢/拖垮公开目录）；同时 `/v1/models` 响应 schema 的条目补 `models_dev` 并设 `additionalProperties: true`，修正此前序列化白名单剥离 `capabilities/context_window/thinking/peak_*` 等既有扩展字段的问题。

123.  **重点 Agent 深度对齐（2026-12-20）**：① **Alma**：除 provider/模型列表外，选中的模型同时写入 Alma `/api/settings` 的 `chat.defaultModel="<providerId>:<model>"`（PUT 回整份 settings，保留 `theme`/`temperature` 等其余键），读取时优先回读 `chat.defaultModel`；补上 `--dry-run` 不写 provider/模型/默认模型（此前 dry-run 仍发写请求）。② **Avibe**：已接线（source 的 `base_url` 已指向网关）且 Avibe 运行时，向 `/internal/model-hub` 发 `refresh_source` 让 Avibe 立即重拉网关模型列表（不再等半小时缓存），该维护动作不改配置、幂等仍报 `changed=false`。③ **Claude Desktop**：支持 Windows MSIX 打包版目录 `%LOCALAPPDATA%/Packages/Claude_<publisher>/LocalCache/{Roaming/Claude,Local/Claude,Local/Claude-3p}` 与 `AnthropicPBC.Claude_<publisher>`，同批写入经典目录与包内目录；按 `Local State` 是否运行过决定主目录排序，他方键与 MCP 配置全部保留。

124.  **撤销接入 / 恢复首次快照（2026-12-20）**：新增 `applyAgentConfig` 写盘账本 `<home>/.ihui-relay/applied-journal.json`（原子写 `atomicWrite` 首次触碰文件前记录是否存在及原内容 base64，多次 apply 只保留最初快照，dry-run 不记）；新增 `unapplyAgentConfig(agent, {dryRun})` 与 `listAppliedAgents`：原文件存在则还原首次接入前内容，接入时新建的文件则删除；`relay-agent-config unapply <agent|all> [--dry-run] [--json]` 与 TUI 菜单第 11 项接入同一实现；走应用内部 API / 偏好域的 Agent 无本地文件快照时明确提示需在应用内移除。

125.  **隐私脱敏本机模型挖掘（2026-12-20）**：新增 `relay-privacy-local-model.ts`：`RELAY_PRIVACY_LOCAL_MODEL_URL` 指向本机模型（支持 OpenAI 兼容 `/v1/chat/completions` 与 Ollama `/api/chat`，自动补全路径；模型名 `RELAY_PRIVACY_LOCAL_MODEL_NAME` 缺省 `privacy-filter`，可选 `RELAY_PRIVACY_LOCAL_MODEL_API_KEY`，超时默认 4s）抽取规则漏掉的人名/住址/密码/其它敏感实体，输出严格 JSON 且只保留原文中逐字出现的片段（编造片段忽略）；`PrivacyMaskSession` 新增 `maskTextAsync` / `maskMessagesAsync` / `maskMinedEntities`，占位符标签 `PERSON/ADDRESS/PASSWORD/SENSITIVE_ENTITY`，支持 `RELAY_PRIVACY_MASK_ACTIONS` 按 `person/address/password/other` 覆盖 mask/warn/block；三协议（Chat / Responses / Anthropic Messages）出站消息改走异步脱敏，模型不可用/超时/非法输出直接 fail-closed 返回 503；未配置 URL 时与规则版完全一致。

126.  **Agent 接入 Web 管理页（2026-12-20）**：新增管理 API `apps/api/src/routes/admin/relay-agent-config.ts`（全部 `requireAdmin`）：`GET /api/admin/relay/agent-config/status`（112 家状态 + Profiles 一次返回，`list` 形供 RN 通用管理屏直接消费）、`GET /profiles`、`POST /apply`（单家/all，支持 base/key/model/opus/sonnet/haiku/fast/dryRun）、`POST /unapply`、`POST /profile-use`、`POST /profile-save`、`POST /profile-delete`；全部参数 zod 校验后转调 `scripts/relay-agent-config.mjs --json` 同一实现（Key 只进子进程参数与掩码输出，不落日志）；新增 Web 原生渲染管理页 `apps/web/app/(main)/admin/relay/agent-config/page.tsx`（`@ihui/ui-react` 组件，两子组件拆到同目录 `components/`，页面 <250 行）与导航入口 `/admin/relay/agent-config`（`dynamicLabel: 'Agent 接入'`，不新增五语 i18n 键）；RN 侧在 `apps/mobile-rn/src/screens/admin-pages.generated.ts` 登记 `relay/agent-config`（`AdminConsoleScreen` 通用读屏承载）并在 `scripts/data/web-rn-screen-map.jsonl` 登记对等映射。校验：新增 API/Web 文件 TS 语法诊断 0；`check-web-native-screen-policy --worktree` 退出 0；`check-web-rn-screen-parity --worktree` 退出 0；`check-api-routes --worktree` 无 `agent-config` 告警；临时目录实测 `status/profile list/profile save` JSON 契约正常。

127.  **桌面托盘「Agent 接入」入口（2026-12-20，对标 Magpie 桌面菜单栏应用）**：`desktop_prefs.rs` 的 `TRAY_MENU_ITEMS` 增至 12 项（新增 `agent_config`，`group: 2`、`label_index: 11`，默认菜单仍只有「退出」，用户可在 设置 → 桌面行为 勾选）；`lib.rs` 的 `tray_menu_labels()` 五语言同步补第 12 项「Agent 接入 / Agent Setup / 에이전트 연결 / エージェント接続」；`on_menu_event` 新增 `tray.agent_config` 分支：`deliver_tray_action(app, "open_agent_config")` + 显示主窗口并聚焦；Web 桥接 `use-desktop.ts` 新增 `case 'open_agent_config'` 派发 `desktop-open-agent-config`，`global-hooks-provider.tsx` 根级监听并 `router.push('/admin/relay/agent-config')`（已在页内只唤起窗口）；`desktop-prefs-bridge.ts` 封闭集与设置页 `DesktopTrayMenuSection` 同步新增可勾选项与五语 i18n 键 `desktopMenuAgentConfig`。校验：`desktop-tray-menu-parity` 等 5 个前端单测 42 条全过；`check-desktop-event-wiring --worktree` 规则 H 显示 12 项均有去向（唯一阻断为既有 `embedded_browser_dock.rs` 规则 F 存量）；`rustfmt --emit stdout` 解析两份 Rust 文件退出 0（cargo 因本机缺 MSVC link.exe 未完成链接）。

128.  **隐私脱敏内置上下文模型权重（2026-12-20）**：新增 `apps/api/src/services/relay-privacy-builtin-model.ts`（纯函数、确定性、零 I/O/零网络/零付费，`BUILTIN_PRIVACY_MODEL_WEIGHTS` 版本 `builtin-privacy-context-1.0.0`、阈值 1.2），按候选片段抽取 + 线性打分识别人名 / 结构化或 cue 地址 / 密码（含 JSON `"password":"..."`） / 工号员工号客户号订单号合同号等其它实体，输出与外部本机模型相同的 `PrivacyLocalEntity[]` 契约；`relay-privacy-mask.ts` 的 `maskTextAsync` 顺序：外部模型先调用（失败时尚未改会话，保持 fail-closed 原子语义）→ 规则脱敏 → 内置模型补充挖掘 → 占位符还原；默认开启，`RELAY_PRIVACY_BUILTIN_MODEL=0|false|off|no` 关闭；另新增 `privacyMaskAdminStatus` / `previewPrivacyMask` 供管理端只读状态与 Try it（不泄漏 Key / Never 原文，策略非法 fail-closed）。单测 `relay-privacy-mask.test.ts` 由 30 条增至 **36 条**（内置模型识别与还原、关闭后疑问句不误伤、正文数组与工具参数密码、状态脱敏、预览可还原、非法策略拒绝）。
129.  **账号池扩展选号策略（2026-12-20，对标 Magpie smart/usage/cheap/fast/fit/drain）**：`relay-pool-policy.ts` 策略扩为八档 `deterministic | weighted_random | smart | usage | cheap | fast | fit | drain`（别名 cheapest→cheap、speed→fast、small_context→fit、pace/pace_drain→drain）；新增 extraMetadata 读取器（剩余额度、额度上限、重置/续期时间、用量、单价、延迟、上下文窗口、pace）与六个排序函数：smart 有额度且最快续期优先、usage 用量最少优先、cheap 单价最低优先、fast 延迟最低优先、fit 能装下且窗口最小优先、drain 单位时间消耗剩余额度最高优先，未知指标统一排后且用确定性排序兜底、保留全量候选；`relay-account-forwarder.ts` 新增 `estimateRequestTokens` 并把 `requestTokens` 传入 `selectPoolOrdered`；原 15 条策略单测扩至 **52 条**（含 view 镜像）全过。
130.  **意图路由小模型（2026-12-20，对标 Magpie 小模型读每轮 + 路由实时视图）**：`relay-intent-router.ts` 新增 `scoreBuiltinIntentSmallModel` / `classifyIntentWithBuiltinModel`（规则分 + 正负词权重线性合并，signals 标注 `小模型词:<token>`，source=`builtin_small_model`）；可选外部本机小模型 `RELAY_INTENT_MODEL_URL`（OpenAI 兼容 `/v1`、`/chat/completions` 或 Ollama `/api/chat`，自动补全路径）、`RELAY_INTENT_MODEL_NAME`（默认 `intent-classifier`）、`RELAY_INTENT_MODEL_API_KEY`、`RELAY_INTENT_MODEL_TIMEOUT_MS`（默认 2000ms）、`RELAY_INTENT_SMALL_MODEL=0|false|off|no` 关闭；`classifyIntentAsync` 成功返回 source=`small_model`，配置无效/请求失败/非法 JSON 自动降级内置模型并附降级 signal，不阻断路由；`relay-routing-group.ts` 的 intent 策略与实时预览改走异步小模型并返回 `source/model`。意图单测 14 条增至 **18 条**全过。
131.  **Web 洞察页网关洞察整合（2026-12-20）**：在既有 `/admin/relay/insights` 运营诊断页下接入三个新模块（Web 原生组件，不引入 RN 视图）：`components/relay-insights-panel.tsx` 展示配额总览（账号池按 provider 的账号/积分/24h 到期 + API Key 池余额）、路由组列表与实时预览（可填模拟输入调 `POST /routing-groups/:slug/plan`，显示意图来源/分数/信号、尝试顺序、成员打分）、号池选号策略（八档生效/默认/偏离/脏值回落/hint）；`components/privacy-mask-panel.tsx` 展示隐私脱敏开关、内置模型版本阈值、外部本机模型、策略摘要与 Try it（调用新 admin 端点 `GET /api/admin/relay/privacy-status` / `POST /api/admin/relay/privacy-preview`，route 文件 `relay-privacy.ts` 全部 requireAdmin）。校验：三文件 ESLint 0 错 0 告警。
132.  **Magpie 对齐网关工具 MCP（2026-12-20）**：新增 `GET/POST /mcp/magpie/search` 与 `GET/POST /mcp/magpie/image`（`routes/magpie-tools-mcp.ts`），Streamable HTTP JSON-RPC 2.0，`Authorization: Bearer <网关 API Key>` 走 `requireApiKeyAuth` + `isMcpToolsAllowed` 白名单 + `requireEntryPermission('mcp')`；协议分发抽成单一实现 `utils/mcp-streamable.ts`（原情报 MCP 也改用它，`tests/news-mcp.test.ts` 13 条仍全过）；工具目录/参数校验/映射在 `utils/magpie-tools-mcp.ts`：搜索服务提供 `web_search`（query/queries/max_results）与 `web_fetch`（url/mode/max_chars/query，SSRF 复核在 ai-service），图像服务提供 `generate_image`（支持 n 1–4 展开多次调用）、`analyze_image`（prompt→task，兼容 image/image_url/image_base64/image_path）、`generate_video` 与 `generation_result`（task_id 查询），分别转发到 ai-service 既有 `web_search` / `fetch_url` / `image_generation` / `vision_analyze` / `video_generation`，不复制能力实现；每次调用记录 `mcp-tool-{name}` 流水（1000 token/次基准，n 次按倍数）；工具结果附带 `structuredContent`，data URI 图片额外输出 MCP `image` 内容块，`ok=false` 标 `isError`。单测 `src/utils/__tests__/magpie-tools-mcp.test.ts` 新增 **9 条**全过。
133.  **WSL 内 Agent 配置改写（2026-12-20）**：新增 `scripts/lib/relay-agent-config/wsl.mjs`；Windows 宿主机给任意命令加 `--wsl <发行版>`（如 `relay-agent-config status --wsl Ubuntu`），CLI 在解析前拦截并把整条命令转发给 `wsl.exe -d <发行版> -- node /mnt/<盘>/.../scripts/relay-agent-config.mjs ...`，在 WSL 的 Linux HOME 下执行同一套 apply / unapply / doctor / launch / profile 实现（不复制第二套逻辑，也不跨 UNC 猜 Linux 路径）；支持把 `C:\...` 转 `/mnt/c/...`、`--wsl=<发行版>`、保留 `--` 后 Agent 参数，校验发行版名，非 Windows 宿主/缺失 wsl.exe 给明确报错。单测 `scripts/tests/relay-agent-config-wsl.test.mjs` 新增 **4 条**，与 Agent 配置全量单测合计 **127 passed / 0 failed**。
134.  **插件 npm/Bun 包加载（2026-12-20）**：`relay-plugin-middleware.ts` 的 `loadMiddlewarePluginsFromDir` 从单文件 `.mjs/.js` 扩为三种形态：①单文件；②直接子目录 npm/Bun 插件包（`resolvePluginPackageEntry` 读 `package.json` 的 `magpie.entry` / `magpie` / `module` / `main` / `exports` / `index.mjs|js`，防路径穿越）；③插件目录 `node_modules` 内声明了 `magpie`、关键字 `magpie-plugin`/`opencode-plugin` 或包名 `magpie-plugin-*`/`@magpie-community/*` 的已安装包；默认导出对象、`plugin` 具名导出或返回钩子对象的工厂函数均可加载；同名插件去重、非法包只告警跳过。单测 `relay-plugin-middleware.test.ts` 由 12 条增至 **13 条**（新增包目录 + node_modules 声明包 + 普通依赖不加载校验）全过。
135.  **插件搜索 API 运行时（2026-12-20，对标 Magpie 插件 `search` hook）**：新增 `relay-plugin-search-service.ts`——扫描插件目录的单文件、直接子目录包与 `node_modules` 声明包，收集导出对象或工厂函数里的 `search: { <id>: {...} }`，登记为 `<plugin>:<id>`；支持 `name` / `keysURL` / `keyOptional` / `url`（如 SearXNG 地址）/ `execute({query,count,key,url}, ctx)`；配置与启用状态原子落盘 `~/.ihui-relay/plugin-search-apis.json`（`RELAY_PLUGIN_DIR` / `RELAY_PLUGIN_SEARCH_CONFIG` 覆盖），管理端只回 `hasKey`/`hasUrl`/`keyCount` 不回显 Key；支持 `keys[]` 多 Key 按序尝试（兼容旧单 `key`），遇 401/402/403/429 进冷却（按 `retryAfter` 秒或毫秒，默认 5 分钟、上限 24h）并切换下一个，全部冷却明确报「所有 Key 均在冷却中」；`execute` 结果统一净化为 `[{title,url,text?,age?}]`（仅 http/https URL，去 HTML 标签），10s 超时并传 `ctx.abort`，不支持的 `auth` 登录态接口明确报错；新增 admin 路由 `GET /api/admin/relay/plugin-search-apis`、`POST /configure`、`POST /remove`、`POST /test`（全部 `requireAdmin`，zod 校验）；`/mcp/magpie/search` 的单 query `web_search` 先按顺序尝试已启用插件搜索 API，命中返回 `source:'plugin:<key>'`，无结果/失败/全部禁用自动回落 ai-service。单测：搜索服务 4 条 + admin 路由 2 条 + MCP 路由集成 2 条 + 既有 MCP 工具映射 9 条 = **17 条全过**；改动文件 ESLint 0 错 0 告警；`check-api-routes --worktree` 无本次新增路由告警（仅他方既有存量）。
136.  **OpenCode 插件 auth hook 登录态运行时（2026-12-20，对标 Magpie `plugin login/logout/use` 与搜索 API 登录态）**：新增 `relay-plugin-auth-service.ts`——扫描插件导出（默认导出/具名导出/工厂函数）里的 `auth: { provider, icon?, methods }`，登记 provider 与登录方法（`api`：`authorize(inputs)` 返回 `{type:'api', key}`；`oauth`：`authorize(inputs)` 返回 `{url, instructions?, method}` 并由 `callback(code)` 完成；prompts 支持 text/password/select）；凭据原子落盘 `~/.ihui-relay/plugin-auth.json`（`RELAY_PLUGIN_AUTH_CONFIG` 覆盖，0600），列表只回 `signedIn` / `credentialType` / `methodIndex` 不回显 Key/Token；同一 provider 多插件时可 `selectPluginAuthProvider` 选定服务插件；搜索接口 `auth: "<provider>"` 现在通过 `getPluginAuthCredential` 注入 `ctx.getAuth()`（返回凭据副本，未登录明确报「需要先登录 provider …」）；`relay-plugin-middleware.ts` 抽出 `listPluginModuleEntries` 作为中间件/搜索/auth 三处共用的插件扫描单一实现。新增 admin 路由 `GET /api/admin/relay/plugin-auth-providers`、`POST /start`、`/complete`、`/logout`、`/use`（全部 `requireAdmin`）；Web 洞察页新增 `PluginSearchPanel`（列出/配置 Key 或地址/启停/移除/试搜）与 `PluginAuthPanel`（auth 方法选择、prompts 输入、OAuth 待完成链接与 code、退出、改用插件），拆出 `PluginSearchRow` / `PluginAuthRow` 子组件，四个文件 123–196 行均 <250。校验：插件登录服务 3 条 + 登录管理路由 1 条 + 搜索服务 3 条 + 中间件 13 条 = **20 条全过**；后端改动 ESLint 0 错 0 告警；Web 五个文件 ESLint 0 错 0 告警；`check-web-native-screen-policy --worktree` 与 `check-web-rn-screen-parity --worktree` 均 exit 0。

137.  **插件市场 Discover 与安装管理（2026-12-20，对标 Magpie 插件市场）**：新增 `relay-plugin-market-service.ts`（零付费公开源：GitHub topic `magpie-plugin` 按星标排序 + npm registry 关键词 `magpie-plugin`/`opencode-plugin`；统一归并为 `{id,name,description,url,source,installSpec,stars?,version?,keywords,updatedAt?}`，去重、5 分钟缓存、按 `q` 本地过滤，单源失败只在 `sources` 回报错误不影响另一源）与 `relay-plugin-install-service.ts`（`github:owner/repo` 拉 GitHub tarball 解到 `<插件目录>/<repo>`，有 dependencies 时 `npm install --ignore-scripts --omit=dev`；`npm:pkg` 直接 `npm install --ignore-scripts --omit=dev`；列出复用 `listPluginModuleEntries`；卸载只按扫描到的入口删除插件目录内对应文件/包目录，不执行任何插件脚本）。admin 路由：`GET /api/admin/relay/plugin-market/search`、`POST /refresh`、`GET /installed`、`POST /install`、`POST /uninstall`（全部 `requireAdmin` + zod 校验）；Web 洞察页新增 `PluginMarketPanel`（社区插件列表/搜索/刷新/从地址安装/逐个安装/已安装列表/卸载，242 行）。单测：市场服务 2 条 + 市场路由 2 条 + 安装服务 3 条 + 安装路由 2 条 = **9 条全过**。
138.  **pi 包 `registerProvider` 运行时（2026-12-20，对标 Magpie pi package 插件）**：新增 `relay-pi-plugin-service.ts`——按 Magpie 规则识别 pi 包（`package.json` 带 `pi` 清单、`pi-package` 关键词或依赖 `@earendil-works/pi-coding-agent`，兼容 `@mariozechner/pi-coding-agent`）；按 `pi.extensions` / 约定 `extensions/` / `main` / `module` / `index.*` 加载扩展模块，注入 `pi` API（`registerProvider(name, config)` 与原生 Provider 对象形式均可；命令/工具/渲染器回调按 Magpie 行为不执行）；模型列表支持静态 `models` 与 `refreshModels` / `getModels` 动态刷新；登录支持 legacy `oauth.login(callbacks)`（`onAuth` + `onPrompt`）与原生 `auth.apiKey.login` / `auth.oauth.login` 问答，凭据原子落盘 `pi/auth.json`（默认 `<配置目录>/pi/auth.json`，尊重 `PI_CODING_AGENT_DIR`，`RELAY_PI_AUTH_CONFIG` 可覆盖，0600），列表只回 `signedIn`/`authMethod` 不回显 Key；请求转发优先调用原生 `streamSimple`/`stream` Provider，否则按 `api` 走 OpenAI Chat Completions / Responses / Anthropic Messages 端点，保留上游 thinking 与 tool_calls 原包；支持 `$ENV`/`${ENV}`/`!command` 形式的 `apiKey`。admin 路由：`GET /api/admin/relay/pi-providers`、`POST /refresh`、`POST /:id/models/refresh`、`POST /:id/login/start`、`GET /:id/login/status`、`POST /:id/login/answer`、`POST /:id/logout`、`POST /:id/test`（全部 `requireAdmin` + zod 校验）；Web 洞察页新增 `PluginPiPanel`（158 行）与 `PluginPiRow`（170 行），支持重新扫描/刷新模型/测试请求/登录问答/退出登录。单测：pi 运行时 4 条 + 管理路由 2 条 = **6 条全过**。
139.  **pi 插件 Provider 接入网关模型目录与统一转发（2026-12-20）**：新增 `relay-pi-provider-forward.ts`，在 `relay-upstream-forwarder.ts` 的 `forwardToChannel` 里、查渠道表之前接住 `pi/<provider>/<model>` 模型（模型 ID 本身可含 `/`；非 pi 模型返回 null，原渠道/账号池/ai-service 链路零影响；失败返回 `ok:false` 保留原因与上游状态码）。协议适配：`openai-completions` 原样组 OpenAI Chat 请求；`anthropic-messages` 把 OpenAI messages/system/tools/tool_choice/stop/max_tokens 转 Anthropic Messages，再把回包转回 OpenAI ChatCompletion（`thinking`→`reasoning_content`、`tool_use`→`tool_calls`、`stop_reason`→`finish_reason`、usage 映射）；原生 `streamSimple`/`stream` Provider 按 pi 上下文调用；客户端要流式时上游一律非流式取整包，再合成 `data: {...chat.completion.chunk}` SSE + `data: [DONE]`，复用现有 `pipeChannelStream` 与三协议转换。`/v1/models` 末尾追加 pi 模型目录（`id: pi/<provider>/<model>`、`owned_by: pi:<provider>`、可用性与 context/reasoning/input 元数据，去重不污染缓存）；`v1-public.ts` 对 `pi/` 前缀跳过官方名大小写改写，避免插件模型 ID 被映射表改坏；`relay-pi-plugin-service.ts` 新增 `piGatewayModelId` 与 `listPiGatewayModels` 作为命名/目录单一实现。单测 `relay-pi-provider-forward.test.ts` **5 条全过**（解析与目录、OpenAI 转发+SSE 回放、Anthropic 请求/回包双向转换、非 pi 返回 null/未知 Provider 明确失败、`forwardToChannel` 在查渠道表前接住 pi 模型）；Web `PluginPiRow` 的模型提示同步改为展示网关调用名 `pi/<provider>/<model>`。
140.  **网关中间件补齐 Magpie `onProvider` / `onAccount` 与双参数签名（2026-12-20）**：`relay-plugin-middleware.ts` 新增 `onProvider(body, ctx)`（每个 Provider 尝试前拿本次 body 拷贝与 `{id,name,account,model,origin}`，可改写参数/模型；非法改写回滚快照）与 `onAccount(account, ctx)`（每个候选 Key/账号尝试前调用，返回或设置 `{skip:true}` 只跳过本次请求）；`forwardToChannel` 候选循环内按候选执行 `onProvider` → `onAccount`，被跳过的候选直接换下一个，改写后的 body 按候选重序列化（OpenRouter 动态 usage/流式 usage 仍合并）；`ctx.state` 用同一个请求内对象在 `onRequest → onProvider → onAccount` 间共享，`ctx.reject(status,message)` 抛 `MiddlewareRejectError` 交转发器转 `ok:false/lastHttpStatus` 不再被当插件故障吞掉；`onRequest`/`onResponse` 同时兼容 Magpie `(body, ctx)` 双参数签名（按函数形参数量分流，旧单参数 `ctx` 测试零改动）；`onEvent` 二参补充 `state/options/reject`。单测 `relay-plugin-middleware.test.ts` 由 13 条增至 **16 条**（双参数签名与协议保护、onProvider 改写/回滚、onAccount 跳过与 ctx.reject）。
141.  **插件启停、options 配置、事件过滤与钩子超时（2026-12-20，对标 Magpie plugins.json）**：`relay-plugin-middleware.ts` 新增状态文件 `resolvePluginStatePath()`（默认 `~/.ihui-relay/plugins.json`，`RELAY_PLUGIN_STATE_CONFIG` 可覆盖），原子写入 `{ plugins: { [name]: { enabled?, options? } } }`；`listPluginModuleEntries` 默认跳过 `enabled:false` 的插件（`includeDisabled:true` 供安装列表/卸载使用），搜索 API / auth hook / pi / 中间件四类扫描统一遵守；启用插件在各钩子 `ctx.options` 收到插件级配置（双参数与旧单参数形态均注入）。`onEvent` 支持模块具名导出 `events = ["message_start"]`（或插件对象 `events`）按事件类型过滤；所有请求类钩子默认 15 秒、事件钩子默认 1 秒超时（`RELAY_PLUGIN_HOOK_TIMEOUT_MS` / `RELAY_PLUGIN_EVENT_TIMEOUT_MS` 可调），超时与抛错同口径回滚保留原对象不拖垮转发。`relay-plugin-install-service.ts` 新增 `setPluginEnabled` / `setPluginOptions`，`listInstalledPlugins` 返回 `enabled/options`；admin 路由新增 `POST /api/admin/relay/plugin-market/toggle` 与 `/options`；Web 洞察页拆出 `plugin-installed-row.tsx`（115 行）提供启用/停用、JSON options 编辑保存与卸载，`plugin-market-panel.tsx` 保持 246 行。单测：中间件 18 条 + 安装服务 4 条 + 安装路由 2 条全过。
142.  **Anthropic Messages 端点直连 pi Provider（2026-12-20）**：《v1-messages.ts》`POST /v1/anthropic/messages` 对 `pi/<provider>/<model>` 模型不再经过 ai-service：流式把 `toPiForwardRequest` 交给 `forwardToPiProvider` 后按既有 SSE 行解析转 Anthropic 事件；非流式把 pi OpenAI ChatCompletion 拍平成既有 `data` 形状再走 `openAIResponseToAnthropic` 与计费，失败返回 502 明确原因。既有 `tests/v1-messages.test.ts` 23 条与 finish-reason 7 条回归通过。
143.  **账号池路径补齐网关中间件（2026-12-20）**：`relay-upstream-forwarder.ts` 抽出 `buildOutboundBody` 供渠道/账号池共用，渠道候选为 0 且中间件总开关打开时先过 `onRequest` 再进入 `forwardToAccountPool`（改写后的 `bodyOverride` 与请求级 `middlewareState` 一并传入）；`relay-account-forwarder.ts` 候选循环内逐账号执行 `onProvider`（provider 信息 + 匿名稳定 `acct-<hash>` 账号 ref，不暴露账号 id/名称）与 `onAccount`（`skip:true` 跳过该账号 / `ctx.reject` 转失败状态），改写后的 body 作为该候选的 `bodyOverride` 交给适配器。顺带补齐 Pollinations 非流式请求省略 `stream:false`，使既有 `relay-upstream-forwarder-f616-617-670.test.ts` 恢复全绿。回归：`relay-account-forwarder.test.ts` 50 条 + `relay-upstream-forwarder-f616-617-670.test.ts` 9 条 = 59 条全过。
144.  **网关调用方身份 `ctx.caller` 透传（2026-12-20，对标 Magpie `ctx.caller`）**：新增 `apps/api/src/utils/relay-caller-context.ts` 的 `callerFromHeaders`，大小写不敏感解析 `x-ihui-caller-agent` / `x-magpie-caller-agent`、`x-ihui-caller-name` / `x-magpie-caller-name`、`x-ihui-caller-via` / `x-magpie-caller-via`（逗号分隔、最多 8 段、限长，无头返回 undefined，不猜测 User-Agent）；`relay-plugin-middleware.ts` 新增 `RelayMiddlewareCaller` 并让 `onRequest/onResponse/onProvider/onAccount/onEvent` 的 ctx 与 meta 都携带 `caller`；Chat/Responses/Multimodal/Anthropic Messages 路由从请求头解析并透传到 `forwardToChannel`、账号池 `forwardToAccountPool`、pi 直连与事件中间件（覆盖主渠道与账号池回落两条路径）。单测 `relay-caller-context.test.ts` 2 条全过（混合大小写头解析与无头返回、双参数 `ctx.caller` 透传）。
145.  **插件一键更新、示例 options 自动读取与 pi provider id 冲突避让（2026-12-20）**：`relay-plugin-install-service.ts` 安装时把来源 `github:owner/repo` / `npm:pkg` 记入 `plugins.json` 的 `source` 字段（`InstalledPluginInfo` 同步返回），新增 `updatePlugins(nameOrPath?)` 单插件或全部有来源插件重新安装、保留原有启停/options 状态，admin 新增 `POST /api/admin/relay/plugin-market/update`，Web `plugin-installed-row` 对有来源插件显示“更新”按钮（`plugin-market-panel` 行数保持 248）；卸载按入口 fallbackName 一并清理 `plugins.json` 状态。中间件自动读取插件具名导出/对象上的 `exampleOptions`（或 `defaultOptions`）作为 `ctx.options` 初值，保存的 options 覆盖同名键。pi 运行时同一 provider id 被多个插件注册时，后注册者自动改为 `<id>-plugin`（再冲突依次 `-plugin-2`…）不再互相覆盖。单测：安装服务 4 条、安装路由 2 条、中间件 19 条、pi 运行时 5 条全过。

146.  **插件中间件超长文件拆分（2026-12-20）**：原 857 行 `relay-plugin-middleware.ts` 拆为四个单一职责模块——`relay-plugin-types.ts`（156 行：中间件类型、`MiddlewareRejectError`、超时/JSON/ctx 工具）、`relay-plugin-state.ts`（85 行：插件目录与 `plugins.json` 启停/options/source 原子读写）、`relay-plugin-loader.ts`（250 行：单文件/子目录包/`node_modules` 包扫描、`importPluginRawModule` 与 30s 生效缓存）、`relay-plugin-middleware.ts`（400 行：总开关与 `onRequest/onResponse/onProvider/onAccount/onEvent` 五条执行链，并原样再导出旧公共 API，所有调用方零改动）。拆分后 ESLint 0 错 0 告警；中间件 19 条 + 搜索服务 4 条 + auth 服务 3 条 + 安装服务 4 条 + pi 服务 5 条 = **35 passed / 0 failed**。至此台账中「单文件超长」非阻断差异已清零，仅余 pi 运行时 Node 兼容边界（不下载 Bun、不安装 pi 宿主依赖包；命令/工具/渲染器回调按 Magpie 行为留空）。

147.  **真实页面验收补漏：路由组表迁移回填与洞察成本异常 SQL 修复（2026-12-21）**：桌面端真实页面验收发现 `/api/admin/relay/routing-groups` 500，确认开发库缺少 `ai_relay_routing_groups` 表，通过 `packages/database/scripts/apply-migration.mjs` 应用 `20261220120000_ai_relay_routing_groups.sql`（4 条语句成功并写入迁移账本），并补交此前遗漏的 schema、SQL 与 `_journal.json` 条目（提交 `ec4b7c8b1e`）；路由组接口恢复 200。随后页面提示洞察维度「成本异常」分析失败，定位为 `relay-insights-service.ts` 的 `detectCostAnomaly()` 外层查询引用了子查询未输出的 `created_at`/`cost_cents`，已改为使用子查询输出列 `d` 与 `daily_total`，并新增回归单测 `relay-insights-cost-anomaly.test.ts`。重启临时验收服务后，`/api/admin/relay/insights` 返回 200 且 `summary={"critical":0,"warning":0,"info":0}`，真实 WebView2 页面显示 `0 严重 / 0 警告 / 0 提示` 与「一切正常:未检测到错误突增、成本异常或容量风险。」，10 类 admin relay 资源共 20 次请求全部 200；配额总览、路由组、号池策略、隐私脱敏、插件搜索 API、插件登录态、插件市场与 pi 包 Provider 面板全部正常渲染。

148.  **Insights › Masking 审计页与插件 `auth.usage` / `auth.action`（2026-12-21）**：补齐 Magpie 洞察页 Masking 审计与插件登录态卡片的套餐用量/操作能力。① 新增 `apps/api/src/services/relay-privacy-audit-service.ts` 与 `GET /api/admin/relay/privacy-audit?days=&limit=`：只读查询 `llm_call_logs.metadata->'privacyMasked'`，返回 `summary{maskedCalls,totalHits,totalDistinct,warnedCalls,blockedCalls}`、`kinds[{kind,calls}]` 与 `recent[{id,createdAt,model,providerCode,status,httpStatus,protocol,hits,distinct,kinds,warned,blocked}]`，不返回任何原文或凭据；窗口天数限制 1–90、条数 1–100；兼容 drizzle + postgres-js 直接返回数组与 PostgreSQL 字符串时间戳（`relay-privacy-audit-service.test.ts` 3 条）。Web 原生新增 `privacy-audit-panel.tsx` 并挂到 `/admin/relay/insights`，显示脱敏调用/命中次数/占位符/告警调用/拦截调用五项统计、敏感类型 chips 与最近命中记录。② `relay-plugin-auth-service.ts` 扩展 Magpie 插件 auth 接口：插件工厂输入改为完整上下文（含 `directory/worktree/project` 与 `magpie.cardActions=true`），`RawAuthHook` 捕获 `usage/action`，新增 `listPluginAuthUsage`（逐 provider 调 `auth.usage(getAuth, provider)`，默认 10s 超时、单 provider 错误隔离、规范化窗口与余额/套餐/用户字段、仅在有 `auth.action` 时保留最多 4 个 id 合法的卡片动作）与 `runPluginAuthAction`（校验 action id、必须已登录、15s 超时、仅放行 https URL、消息截断 300 字）；新增管理路由 `GET /api/admin/relay/plugin-auth-usage`（可选 `provider`）与 `POST /api/admin/relay/plugin-auth/action`；Web 新增 `plugin-auth-usage.tsx` 并接入 `plugin-auth-row.tsx` / `plugin-auth-panel.tsx`，展示套餐、用户、余额、5h/7d 额度进度条与重置时间，卡片动作按钮经确认后调用 action 并刷新用量。单测 4 文件 **45 passed / 0 failed**（隐私审计 3 + 既有隐私脱敏 36 + 插件 auth 服务 4 + auth 管理路由 2）；目标前端 5 文件 ESLint 0 错 0 告警、Prettier 通过，组件行数 159–230 均 ≤250。真实页面验收：隔离插件目录 + 独立 8899 API（`RELAY_PLUGIN_DIR`/`RELAY_PLUGIN_AUTH_CONFIG` 指向临时目录，不读真实 `~/.ihui-relay`）+ 8896 代理 + 9333 调试桌面端 WebView2，真实页面显示「隐私脱敏审计 · 近 30 天」统计 `脱敏调用 1 / 命中次数 2 / 占位符 2 / 告警调用 1 / 拦截调用 0`、类型 chips `api_key · 1`、`email · 1` 与最近命中记录 `accept-masked-model chat 命中 2 处 / 2 个占位符 email / api_key 告警 success · HTTP 200`；插件登录态 `accept-demo` 卡片显示 `Accept Pro`、`余额 ¥12.40`、`5 hours 37%`、`7 days 剩余 124 credits` 与「领取额度」按钮，点击后真实发出 `POST /api/admin/relay/plugin-auth/action`（200）并刷新 `GET /api/admin/relay/plugin-auth-usage`（200），页面更新为 `余额 ¥30.00`、`20%`、`剩余 300 credits`。验收后已删除开发库临时审计记录（`masked=0`）、删除隔离临时插件目录并关闭 8899/8896/9333 进程。

149.  **插件高阶 auth 接口与实时负载/标签（2026-12-21）**：按 Magpie 插件文档补齐 `auth.refresh` / `refreshLead`、`auth.checkin`、`provider.models`、`magpie.load` / `magpie.tag`。① `relay-plugin-auth-service.ts`：`auth.refresh` 在到期前（默认提前 5 分钟，`refreshLead` 可调）由读取凭据、`auth.usage`、`auth.action` 自动触发，同 provider 单飞合并、最多等 15 秒，返回对象字段合并回旧凭据（保留 `type`），自动续期失败沿用旧 token，非对象视为无可续；导出 `refreshPluginAuth` 供手动强制续期（只回是否续期与到期时间，不回显凭据）。`auth.checkin` 结果规范化为 `claimed/done/ineligible/inactive/captcha/action_required/failed` 七档（非法或抛错记 `failed`，`message` 截 300 字），落盘 `lastCheckin`（北京时间日期、结果、额度、连续天数），列表回显且凭据覆写时保留签到记录。`provider.models` 兼容 Model 映射与 OpenCode 形状（`limit.context/output`、`tool_call/capabilities.toolcall`、`reasoning/free/rate/tag`，过滤 `status=deprecated`），单 provider 失败只回报 error。插件工厂输入 `magpie` 增加 `load`（0–10000 百分比钳制、`null` 未知、最多 1000 项、5 分钟过期）与 `tag`（trim 截 16 字、`""`/`null` 隐藏，最多 1000 项），内存注册表提供只读 `listPluginRuntimeState()`。新增 admin 路由 `POST /api/admin/relay/plugin-auth/refresh`、`POST /api/admin/relay/plugin-auth/checkin`、`GET /api/admin/relay/plugin-auth-models`、`GET /api/admin/relay/plugin-runtime-state`，全部 `requireAdmin` 且不回显凭据。② Web 洞察页：`plugin-auth-checkin.tsx` 在已登录且支持签到的插件卡片显示「每日签到」与最近签到结果，点击真实刷新；新增 `plugin-runtime-panel.tsx` 展示各插件模型目录（上下文/输出/推理/工具/免费/倍率/标签）、实时负载与模型标签；`plugin-auth-row.tsx` 保持 244 行、`plugin-runtime-panel.tsx` 170 行。③ 校验：服务与路由单测扩到 **48 passed / 0 failed**（隐私脱敏 36 + 隐私审计 3 + 插件 auth 服务 6 + 插件 auth 路由 3）；目标 Web 5 文件 ESLint 0 错 0 告警、Prettier 通过。真实页面验收：隔离插件目录 + 8899 临时 API + 8896 代理 + 9333 调试桌面端 WebView2，卡片点击「每日签到」后页面显示 `签到 12/21 01:51 · 已领取 · +88 额度 · 连续 5 天 · 签到成功`；运行时面板显示 `Accept Pro · 热推 · 上下文 256K · 输出 32K · 推理 · 工具调用 · 倍率 x0.5`、`Accept Lite · 免费 · 上下文 128K · 输出 8.2K · 免费`、`accept-pro@256k · 37%`、`accept-lite · 未知`、`accept-max · 82%`、`模型标签 accept-pro · 繁忙 · 高峰 / accept-lite · 空闲`（空标签与 deprecated 模型被过滤）。验收后已关闭 8899/8896/9333 进程、清理临时插件/脚本/profile 并保留三张真实截图。

150.  **插件 `tool` 钩子与 `/mcp/magpie/tools`（2026-12-21）**：补齐 Magpie 插件给每个智能体提供工具的能力。新增 `relay-plugin-tools-service.ts`：扫描已启用插件模块（默认导出对象/工厂、具名导出、`server` 对象）里的 `tool` 地图，注册为 MCP 工具，名称 `<插件短名>_<工具名>`（去 `@scope/`、`magpie-plugin-`、`opencode-plugin-` 前缀并清洗非法字符，重名去重，跳过无 `execute`/`run` 的定义）；`args` 支持 JSON Schema 对象、zod 对象（经 `toJSONSchema` 转）与字段表（值为 JSON Schema/zod 自动规范化），参数字典与 JSON Schema 子集在运行前校验并报出具体字段名；执行时传 `AbortSignal` 与 `directory/worktree`，默认最多 10 分钟（`RELAY_PLUGIN_TOOL_TIMEOUT_MS` 可调不可超过 10 分钟）；返回值支持文本、对象转结构化内容、`{output, content:[{type:'image',data,mimeType}]}` 与 data URL 附件，抛错/超时转 `isError` 文本。路由 `/mcp/magpie/tools` 复用既有 API Key 鉴权、`mcp-*` 白名单、`requireEntryPermission('mcp')` 与 `dispatchMcpPayload` Streamable HTTP；GET 返回自描述卡片（无工具时明确说明已关闭），POST 每次现读插件目录（遵循 `plugins.json` 启停），调用记 `mcp-tool-<name>` 流水（1000 token/次）。新增 admin `GET /api/admin/relay/plugin-tools` 返回地址、工具列表、插件归属与卡片；Web 洞察页「插件模型与运行时状态」新增「插件工具 MCP」区块展示 `/mcp/magpie/tools` 与工具 chips（组件 208 行）。校验：新增/相关单测 4 文件 **17 passed / 0 failed**（插件工具服务 4 + 工具管理路由 1 + MCP 路由集成 3 + 工具映射 9），目标 Web 组件 ESLint 0 错 0 告警。真实页面验收：隔离插件目录（两个工具 `AcceptTools_now` / `AcceptTools_echo`）+ 8899 临时 API + 8896 代理 + 9333 调试桌面端 WebView2，页面显示 `插件工具 MCP /mcp/magpie/tools 2 个工具 AcceptTools_now AcceptTools_echo`，截图保留为 `accept-magpie-tools.png`；验收后已关闭临时进程并清理插件目录/脚本/WebView profile。

> 验证读数（2026-12-20 本轮）：`node --test scripts/tests/relay-agent-config.test.mjs scripts/tests/relay-agent-config-wsl.test.mjs` → **127 passed / 0 failed**；`apps/api` 六组网关单测（privacy 36 / intent 18 / routing-group 27 / pool-policy 15 + 22 + 15）→ **133 passed / 0 failed**；插件全套 12 个单测文件（middleware 16 / search 4 / auth 3 / search admin 2 / auth admin 1 / market 服务 2 / market 路由 2 / install 服务 3 / install 路由 2 / pi 服务 4 / pi 路由 2 / pi 网关转发 5）→ **46 passed / 0 failed**；`v1-public-metadata.test.ts` **7 passed / 0 failed**；插件搜索与 MCP 四文件单测（搜索服务 4 / 工具映射 9 / admin 路由 2 / MCP 路由集成 2）→ **17 passed / 0 failed**；MCP 协议与工具映射单测（magpie-tools-mcp 9 / news-mcp 13）→ **22 passed / 0 failed**；MCP 路由回归 `mcp-routes.test.ts` **6 passed / 0 failed**；桌面托盘/偏好 5 个前端单测 → **42 passed / 0 failed**；洞察页与插件面板八个文件（page + 搜索/登录/市场/pi 四组面板与行组件）ESLint → **0 错 0 告警**；插件登录/搜索/市场/安装/pi 后端改动 ESLint → **0 错 0 告警**（`relay-upstream-forwarder.ts` 仅余 3 条既有 no-console 告警）；`check-api-routes --worktree` 新增路由无缺失（仅他方既有存量告警，及面板用路由前缀常量触发的「仅参数段吞并」信息提示）；独立临时端口（8899，验证后已关闭）启动 API 探测 `GET /api/admin/relay/pi-providers` 返回 **401 未登录**（路由已加载，不再是旧进程的 404）；Web 原生渲染守门与 Web/RN 对等守门均 exit 0。本轮追加（插件启停/options、事件过滤与超时、Anthropic 直连 pi、账号池中间件）：插件与 Anthropic 回归 15 个文件 85 条全过（其中 middleware 17 条，随后加事件过滤/超时用例后单跑 18 条全过；install 服务 4 条、install 路由 2 条已复跑全过），转发器/账号池 `relay-account-forwarder.test.ts` 50 条 + `relay-upstream-forwarder-f616-617-670.test.ts` 9 条 = 59 条全过，相关后端 ESLint 0 错（`relay-upstream-forwarder.ts` 仅余 3 条既有 no-console 告警），Web `plugin-market-panel.tsx` / `plugin-installed-row.tsx` ESLint 0 错 0 告警。收口追加（caller、插件更新、示例 options、pi 冲突避让）：插件/pi/转发器/Anthropic 共 18 个单测文件 **149 passed / 0 failed**（其中 `relay-caller-context.test.ts` 2、`relay-plugin-middleware.test.ts` 19、`relay-pi-plugin-service.test.ts` 5、`relay-plugin-auth-service.test.ts` 3、`relay-plugin-search-service.test.ts` 4、`relay-plugin-market-service.test.ts` 2、`relay-plugin-install-service.test.ts` 4、`relay-plugin-install-admin.test.ts` 2、`relay-plugin-market-admin.test.ts` 2、`relay-plugin-auth-admin.test.ts` 1、`relay-plugin-search-admin.test.ts` 2、`relay-pi-providers-admin.test.ts` 2、`relay-pi-provider-forward.test.ts` 5、`v1-public-metadata.test.ts` 7、`relay-account-forwarder.test.ts` 50、`relay-upstream-forwarder-f616-617-670.test.ts` 9、`v1-messages.test.ts` 23、`v1-messages-finish-reason.test.ts` 7）；后端改动文件 ESLint 0 错（仅 `relay-upstream-forwarder.ts` 3 条既有 no-console 告警）；Web 两个插件市场组件 ESLint 0 错 0 告警（行数 248 / 128）。
> 注意：以上覆盖 Magpie README 支持清单全部条目及 `agents.go` `onMachineAll` 全部 **108 个内置构造器**（映射：`copilot-app`=GitHub Copilot、`copilot`=Copilot CLI、`hanako`=OpenHanako、`ocr`=Open Code Review、`dsh`=DeepSeek Harness、`vibe`=Mistral Vibe、`grok`=Grok Build CLI、`vscode`=VS Code Chat、`qwen`=Qwen Code、`kimi`=Kimi CLI、`miniMax`=MiniMax Code、`penguin`=PenguinHarness、`primeAgent`=Prime Agent、`zooCode`=Zoo Code、`vscodeInsidersAgent`=VS Code Insiders、`vscodium`=VSCodium Chat、`copilotJetBrains`=Copilot JetBrains、`commandCode`=Command Code、`qoderCN`=Qoder CN、`grokApp`=Grok App、`openClaw`=OpenClaw、`tuanjieCowork`=Tuanjie Cowork、`nextai`=NextAI Translator、`kiroCrew`=Kiro Crew、`t3code`=T3 Code、`openMausBot`=OpenMausBot、`nowledgeMem`=Nowledge Mem、`cherryStudio`=Cherry Studio、`newMax`=NewMax、`piDesktop`=PI-Desktop、`liveAgent`=LiveAgent、`infinitary`=Infinitary、`openPencil`=OpenPencil、`openBot`=OpenBot、`craftAgents`=Craft Agents、`claudeDesktop`=Claude Desktop、`ccHaha`=cc-haha、`claudeScience`=Claude Science、`cursorLocal`=Cursor Private Inference、`gemini`=Gemini CLI、`antigravity`=Antigravity CLI、`cc` 等），另含 `aider` / `kimi-code` / `continue` / `cline-cli` 4 家额外条目，共 **112 家全部适配并通过单测**。GitHub Copilot 在 Magpie 无独立 `copilot.go`（404），由 `copilot_app.go`（本工具 `copilot-app`）等覆盖；WSL 内配置改写已补 CLI `--wsl <发行版>` 委托（§五 第 133 条），插件 npm/Bun 包加载已补（§五 第 134 条），插件搜索 API 多 Key 运行时与 MCP 优先链路已补（§五 第 135 条），OpenCode 插件 auth hook 登录态、搜索登录态注入、admin 接口与 Web 洞察页管理面板已补（§五 第 136 条），插件市场 Discover/安装管理与 Web 面板已补（§五 第 137 条），pi 包 `registerProvider` 运行时（加载/列模型/动态刷新/登录落盘/请求转发）与 Web 面板已补（§五 第 138 条），pi Provider 已接 `/v1/models` 与统一转发链路（§五 第 139 条）。本对标台账所列 Magpie 差距主体已覆盖（§五 第 134–146 条补齐插件生命周期、中间件边界、调用方身份、一键更新、pi 冲突避让与中间件拆分）；台账级非阻断差异已清零。唯一运行边界：pi 运行时为 Node 兼容实现（不下载 Bun、不安装 pi 宿主依赖包），命令/工具/渲染器回调按 Magpie 行为留空。后续按真实使用反馈继续收口，不把单测通过当最终验收。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

151. **路由组规则引擎、意图判断模型与会话保持（2026-12-21）**：补齐 Magpie routing group rules / stays / classifier 三块网关核心能力。① 数据模型：`ai_relay_routing_groups` 新增 `stays`（auto/session/turn/off/strict，默认 auto）、`rules` jsonb（有序规则数组）、`classifier`、`classify_prompt`、`classify_image`、`classify_timeout` 六列，迁移 `20261221030000_ai_relay_routing_group_rules.sql` 已应用到开发库（6 条语句）。② 规则引擎 `relay-routing-group-rules.ts`：轮次识别（新用户发言=新轮、tool_result=同一轮续请求）、事实提取（tokens、图片数、推理强度、压缩请求、子代理、Agent、工作目录含 Windows→WSL 归一、系统提示词）、条件（tokens≥N / hasImage / reasoning / minEffort / agents / compact / folders / exceptFolders / time 跨零点 / days 区间与中文别名 / when 高级表达式 `effort is …`、`not subagent`、`system (not) matches 正则`）、pause 规则（按时段/星期/Agent/目录把成员本轮移出组）、意图候选收集（遇首条非意图命中规则即停）、分类器提示词（编号意图 + 4000 字截短 + 自定义提示词）与回答解析。③ 决策编排 `planRoutingGroupDecision`：同一轮续请求沿用轮次记忆不重问分类器；≥95% 上下文自动换到窗口更大的成员；新一轮先规则（命中 use 置顶 + `useEffort` 覆盖推理强度）再会话保持（auto 30 分钟空闲窗口 / session+strict 整会话 / turn 轮内 / off 不记忆）；分类器缓存 10 分钟、失败冷却 30 秒、超时 1–60 秒可配、禁止把所在组自己当分类器、最多两层嵌套；stays=strict 锁定成员不做成员级故障转移（forwarder 命中 noFallback 即停）。④ 管理面：新增 PUT 字段校验（zod 规则 schema 至少含 use 或 pause）、`POST /api/admin/relay/routing-groups/:slug/copy` 复制组、嵌套上限 4→8 层、写入时拒绝自引用/环（`ROUTING_GROUP_CYCLE`/`ROUTING_GROUP_SELF_REFERENCE`/`ROUTING_GROUP_TOO_DEEP`）、被引用组删除返回 409 并点名引用方；plan 预览接受 agent/reasoningEffort/cwd/isSubagent 并回显 stays/rules/effort/trace，预览不写会话记忆与分类器缓存。⑤ 历史修正：此前台账「非阻断差异已清零」不准确——Magpie 的路由组规则、会话保持五档与意图判断模型此前并未实现，本次补齐。⑥ 验证：`relay-routing-group.test.ts` + 新增 `relay-routing-group-rules.test.ts` 共 **47 passed / 0 failed**；改动六个源/测试文件 ESLint **0 错**（`relay-upstream-forwarder.ts` 仅余 3 条既有 no-console 告警）；`tsc -p tsconfig.build.json --noEmit` 本次改动文件 **0 错误**（全仓仍有他方在改文件的既有 TS 错误，与本次无关）。⑦ 仍缺（未冒称完成）：路由组管理 Web 面板（当前只有 admin API，无页面入口）、用量›上下文拆解、多电脑同步与加密备份（WebDAV/S3/Azure/GitHub）、fast mode 的 Claude speed/ultrafast 两档、auto 组隐藏/恢复、CLI 若干子命令。

152. **路由组管理 Web 面板、上下文拆解、加密备份同步、fast mode 两档、auto 组隐藏与网关 CLI（2026-12-21）**：补齐第 151 条⑦列出的六项剩余。① **fast mode 两档**：`relay-fast-mode.ts` 新增 `parseFastModeTier` / `resolveFastModePlan`（`fast`/`ultrafast` 两档；Claude 模型下发 Anthropic 原生 `speed:"fast"` + `service_tier:"priority"`，非 Claude `fast→priority`、`ultrafast→ultrafast`；客户端显式 `service_tier` 永远优先；支持 `X-IHUI-Fast-Mode`、`RELAY_FAST_MODE` 与 Anthropic 体 `speed:"fast"`），v1-public / v1-messages / relay-pi-provider-forward / upstream-forwarder / upstream-adapters / account-forwarder 全链接线。② **用量›上下文拆解**：新增 `relay-context-breakdown.ts`（内存环形缓冲只留最近 10 条、`system/tools/instructions/files/toolOutputs/conversation` 六桶、按请求估算效率 0–100 分与中文标签、按智能体汇总），在 Chat/Completions/Anthropic Messages 采集，admin 路由 `GET /api/admin/relay/context-breakdown`。③ **加密备份与多电脑同步**：新表 `relay_backup_settings`（迁移 `20261221060000_relay_backup_sync_and_auto_groups.sql` 已应用到开发库），新增 `relay-backup-service.ts`（PBKDF2-SHA256 210000 轮 + AES-256-GCM 信封、校验和、导出/导入 merge|replace 还原、WebDAV Basic / S3 SigV4 / Azure Blob SAS / GitHub Contents API 远端协议、敏感字段掩码、60 秒巡检自动备份），admin 路由 `GET/PUT /api/admin/relay/backup/settings` 与 `POST export|import|upload|download|test`。④ **auto 组隐藏/恢复**：新表 `relay_hidden_auto_groups` + `relay-auto-group-prefs.ts`（隐藏后转发器不再解析该自动组、按未知模型继续），admin 路由 `GET /api/admin/relay/auto-groups`、`POST hide|restore`。⑤ **路由组管理 Web 面板**：`/admin/relay/insights` 既有页面挂载 `RoutingGroupsAdminPanel`（列表/新建/编辑/复制/删除，含成员、策略、stays 五档、规则 JSON、classifier 与 enabled）、`ContextBreakdownPanel`、`AutoGroupsPanel`、`BackupSyncPanel`（设置/导出下载/导入/测试/上传/从远端还原），全部使用 `@ihui/ui-react` Web 原生组件，拆分后组件均 ≤250 行。⑥ **网关 CLI**：新增 `scripts/relay-gateway-cli.mjs`，覆盖 `route list|show|plan|copy|delete`、`context`、`auto-groups list|hide|restore`、`backup status|export|import|upload|download|test`，令牌依次取 `--token` / `IHUI_ADMIN_TOKEN` / `~/.ihui/settings.json` 且任何输出不回显令牌，单口令 `--passphrase` 或 `IHUI_BACKUP_PASSPHRASE`。验证：新增/扩展 API 单测 4 文件 **36 passed / 0 failed**，CLI 单测 **4 passed / 0 failed**；API `tsc -p tsconfig.build.json --noEmit` 本次改动文件 0 错误，Web `tsc --noEmit` 本次新增/改动文件 0 错误（全仓仍存他方并发改动造成的既有错误）；API 改动文件 ESLint 0 error、Web 13 文件 ESLint 0 error / 0 warning；Prettier 通过。说明：Web 面板已通过类型与 ESLint 静态校验，尚未做真实浏览器截图验收（不冒充已验收）；除该页面实拍外本轮六项均已落地。**验收补记（2026-12-21）**：已完成真实 WebView2 页面验收并清除该占位说明。用隔离 8899 临时 API + 9333 调试桌面端 WebView2 主窗口（`http://localhost:8801/admin/relay/insights`，调试会话内把 `/api/*` 转到 8899），页面四个新增面板标题全部真实渲染：`路由组管理（规则 / 会话保持 / 意图分类器）`、`用量 › 上下文拆解`、`auto 组隐藏 / 恢复`、`加密备份与多电脑同步`；UI 点「新建路由组」填 `slug=accept-relay-ui` / 展示名「验收测试路由组」保存成功（`POST /api/admin/relay/routing-groups` 201，页面出现 `group/accept-relay-ui` 与「启用中」），UI 输入 `accept-temp-model` 点「隐藏」后页面出现 `auto/accept-temp-model` 与「恢复」（`POST /api/admin/relay/auto-groups/hide` 200），点「恢复」后消失（`POST /api/admin/relay/auto-groups/restore` 200）；页面内 `/api/admin/relay/*` 请求全部 200/201。真实截图保留 `accept-relay-routing-dialog.png`、`accept-relay-insights-routing.png`、`accept-relay-insights-context.png`、`accept-relay-insights-autogroups.png`、`accept-relay-insights-backup.png`，操作日志 `accept-relay-panels.log.json`。验收还抓出一个真实缺陷：本地开发库两张新表 `relay_backup_settings`、`relay_hidden_auto_groups` 当时由 `postgres` 身份建表、属主为 `postgres`，API 账号 `ihui` 无任何权限，`POST auto-groups/hide` 报 `permission denied for table relay_hidden_auto_groups`（备份设置保存/导出同样会失败）；已执行 `ALTER TABLE ... OWNER TO ihui` 修正开发库属主并复核 `ihui` 对两表 SELECT/INSERT/UPDATE/DELETE 全为 true（迁移 SQL 不改，正常迁移写库账号即 `ihui`），随后 API 冒烟：备份设置 PUT/GET 成功且口令仅返回掩码 `••••••`、`POST backup/export` 返回 `ihui-relay-backup.enc.json` 与 64 位校验和、`POST backup/import`（merge）成功更新 1 个路由组、清空口令后配置键为空。验收后已删除测试路由组、确认隐藏 auto 组为 0、备份设置恢复默认（provider none / autoBackup false / 1440 分钟 / 配置为空），并关闭 8899 临时 API、8896 反代与 32952 调试桌面端进程。

153. **Agent Library：指令 / MCP / 技能统一写入五家 Agent（2026-12-21，对标 Magpie Library）**：补齐 Magpie Library 的核心闭环，统一维护指令、MCP 服务器与技能并写入各编码 Agent 的原生配置。① 核心引擎 `scripts/lib/relay-agent-config/library.mjs`：存储 `<home>/.ihui-relay/library/library.json` + `skills/` + `applied.json`，备份落 `<home>/.ihui-relay/backups/library-*`；数据模型覆盖共享指令、指令集（启用 + Agent 范围）、MCP（stdio/http、命令/参数/env/url/headers、启用）、技能（手动创建 SKILL.md 或 GitHub `owner/repo` / https 浅克隆安装，限制 300 文件 / 5MB，拒绝 SSH/http/file），`agents:[]` 表示全部支持的 Agent；支持 5 家：Claude Code（`~/.claude/CLAUDE.md`、`~/.claude.json` MCP、`.claude/skills/`，`CLAUDE_CONFIG_DIR` 可覆盖）、Codex（`.codex/AGENTS.md`、`.codex/config.toml` 的 `[mcp_servers.<name>]`、`.codex/skills/`）、Gemini CLI（`.gemini/GEMINI.md`、`.gemini/settings.json` 的 `mcpServers`、`.gemini/skills/`）、OpenCode（`.config/opencode/AGENTS.md`、`opencode.json` 的 `mcp` local/remote、`.config/opencode/skills/`）、Qwen Code（`.qwen/QWEN.md`、`.qwen/settings.json`、`.qwen/skills/`）；指令用 `<!-- ihui-library:instructions:start/end -->` 受管块替换，应用/撤销支持 dry-run，撤销只删 Library 自己写入的内容并清理新建且已空的指令文件/空 MCP 配置/技能目录；目标位置已有非 Library 登记的 MCP/技能会跳过并说明，不覆盖用户配置；敏感 env/headers 对外统一掩码 `••••••`。② CLI `scripts/relay-library-cli.mjs`：覆盖 status、instructions set、mcp set/remove、skill create/install/update/remove、apply/unapply、show，支持 `--input -`、`--dry-run`、`--json`、`--home`，`--json` 输出经掩码。③ 管理 API `apps/api/src/routes/admin/relay-library.ts`（324 行）全部转调 CLI 单一实现，提供 `GET /api/admin/relay/library`、`PUT /relay/library/instructions`、`POST/PUT /relay/library/mcp`、`DELETE /relay/library/mcp/:name`、`POST /relay/library/skills`、`POST /relay/library/skills/install`、`PATCH/DELETE /relay/library/skills/:name`、`POST /relay/library/apply`、`POST /relay/library/unapply`；`apps/api/src/routes/index.ts` 仅新增 import 与 register 两处共 4 行。④ Web 原生面板：`apps/web/app/(main)/admin/relay/insights/components/agent-library-panel.tsx`（206 行）挂到洞察页 `<BackupSyncPanel />` 之后，含共享指令/指令集编辑（`agent-library-instructions.tsx` 174 行）、MCP 增删改启停与 transport 表单（`agent-library-mcp.tsx` 248 行 + 行组件 `agent-library-mcp-row.tsx` 61 行）、技能创建/GitHub 安装/启停删除（`agent-library-skills.tsx` 211 行）、类型与请求工具（`agent-library-types.ts` 115 行），全部 ≤250 行、ESLint 0 错。⑤ 本轮修复的真实缺陷：删单行嵌套 JSON 最后一项产生 `}}` 非法 JSON → 新增 `deleteMcpJsonEntry` 保格式并回落合法序列化；撤销后残留新建指令文件/空 MCP 配置/技能目录 → manifest 记录 `instructionFileCreated`/`mcpFileCreated` 并清理；CLI `--json` 回显明文 env/headers → 统一 `redactLibraryDocument`；全局 response-sanitizer 把 `headers.Authorization` 的 `••••••` 洗成 `***` → 该插件 `onRequest` 设置 `skipResponseSanitization`，同时 `mergeMaskedMaps` 兼容旧 `***` 回写不覆盖真实密钥；`agent-library-mcp.tsx` Prettier 后 284 行超 250 行约束 → 拆出 `agent-library-mcp-row.tsx` 后 248 行。⑥ 验证读数：`node --test scripts/tests/relay-library.test.mjs` → **5 passed / 0 failed**；API 与 Web 目标文件 ESLint exit 0，Prettier 通过。真实页面验收用隔离 8899 API（独立 `IHUI_AGENT_CONFIG_HOME`/`RELAY_LIBRARY_DIR`）+ 9333 调试端口的临时桌面壳 WebView2 主窗口完成：页面显示五个目标与 `accept-docs`/`accept-skill`/验收共享指令，UI 保存共享指令成功、添加 `accept-ui-mcp` 成功、写入预演 14 处变更、应用到所选 Agent 14 处变更，隔离 home 下五家原生配置全部落盘且含 `accept-ui-mcp` 与「UI 验收保存」，Library 相关 API 全部 200；真实截图保留 `accept-library-overview.png`、`accept-library-instructions.png`、`accept-library-mcp-added.png`、`accept-library-preview.png`、`accept-library-applied.png` 与日志 `accept-library-page.log.json` / `accept-library-api-smoke.log.json`，验收后已关闭 8899/9333 并清理临时脚本、补丁壳、profile 与隔离目录。⑦ 未实现边界（不冒称穷尽）：Magpie Library 文档还提到子代理（subagents）、技能自动更新 `autoUpdateSkills`、Library 专用 API key、MCP router `/mcp/magpie/hub`、Library 市场/分享等，本批只落地指令/MCP/技能三块与五家主流 Agent，以上留待后续批次。

154. **Agent Library 剩余能力收口：子代理 / 技能自动更新 / Library 专用 Key / MCP router / 市场与分享（2026-12-21，对标 Magpie Library）**：补齐第 153 条⑦列出的全部 Library 缺口。① **子代理（subagents）**：`scripts/lib/relay-agent-config/library.mjs` 新增子代理模型（名称正则 `^[a-z0-9][a-z0-9-]{0,48}[a-z0-9]$`、保留名拒绝、描述≤1000、提示词≤100000、模型≤200 且不含空白、推理强度 low/medium/high/xhigh/max、关联技能/MCP 过滤）与五家原生写盘：Claude Code `.claude/agents/<name>.md` 带 name/description/model/effort/skills/mcpServers frontmatter，Codex `.codex/agents/<name>.toml`（name/description/model/model_reasoning_effort/developer_instructions），OpenCode `.config/opencode/agents/<name>.md`（description/mode: subagent/model，不写 name），Gemini CLI 与 Qwen Code `.gemini|.qwen/agents/<name>.md`（name/description）；manifest 记录受管哈希，内容相同跳过、受管且被用户手改则 `skipped-modified` 保留用户文件、同名非受管 `skipped-conflict` 不覆盖、撤销不删除手改文件。② **技能自动更新**：技能目录 hash（相对路径排序、跳过 .git、sha256）与 git commit 落库；新增 `skill check` / `skill refresh <name>` / `skill update-all` / `skill auto-update --on`；本地手改技能跳过自动覆盖；后台任务 `apps/api/src/jobs/relay-library-skill-autoupdate.ts` 启动 2 分钟后首检、之后每小时巡检、距上次实际运行 ≥12 小时才调用 CLI `skill update-all`，状态写 `<libraryDir>/auto-update-state.json`，进程内互斥；管理 API 打开开关会立即触发一次强制检查。③ **Library 专用 API Key**：`scripts/lib/relay-agent-config/library-keys.mjs` 生成 `ihui_lib_<8位hex id>_<48位hex secret>`，scrypt + salt 存 `<libraryDir>/api-keys.json`，支持 label、scope `local|any`、createdAt/lastUsedAt；创建仅回显一次明文，列表只回前缀；CLI `library-key list/create/delete/verify`（verify 经临时 JSON 文件传凭据，不上 argv）。④ **MCP router**：`apps/api/src/services/relay-mcp-hub.ts` 汇总已启用 MCP 服务器（stdio 按需 spawn、initialize + notifications/initialized、10 分钟空闲回收与 60 秒 reaper；HTTP 走 Streamable HTTP 支持 JSON/SSE 并缓存 initialize 与工具列表 60 秒），工具名 `<server>__<tool>`，按 `agents` 过滤；`routes/magpie-library-hub.ts` 暴露 `GET/POST /mcp/magpie/hub` 与 `/mcp/magpie/hub/:agent`（本机回环免 Key、远程验网关 API Key、带 Origin/Referer 浏览器请求 403、`ihui_lib_` Key 403、未开 mcpHub 403）；Library 开关 `mcpHub` 开启时 apply 只写单个 `magpie` HTTP MCP 条目指向 `${hubBaseUrl}/mcp/magpie/hub/<agent>`，关闭自动清理并恢复逐 server 条目，用户自建 `magpie` 条目保留。⑤ **Library 市场与本地分享**：`scripts/lib/relay-agent-config/library-market.mjs` 内置 12 条零付费目录（instructions 3 / skills 3 / MCP 4 / subagents 2），支持 kind/sort/popular/most-used/liked/newest/搜索与一键安装；本地分享落 `<libraryDir>/shared.json`，支持登记/列表/导入/点赞/删除，MCP 安装与分享都会剥离 env/headers 不泄露密钥。⑥ **Library 专用 API**：`routes/v1-magpie-library.ts` 提供 `/v1/magpie/admin/library/{instructions,instructions/save,skills,skills/:action}`，只接受 `ihui_lib_` Key（普通 JWT/普通 Key/分享 Key 403），`/skills/install` 只允许 GitHub owner/repo 或 https；响应仅含 instructions 或 skills，不暴露 MCP/密钥/子代理/文件正文；`server.ts` 加全局 onRequest 守卫，携带 `ihui_lib_` 访问 `/v1/magpie/admin/library/*` 以外路径一律 403。⑦ **CLI / API / Web**：CLI 增加 subagent set/remove、setting mcp-hub、skill check/refresh/update-all/auto-update、library-key、market、share 子命令；管理路由新增 subagents、skills 同步、auto-update-skills、mcp-hub、api-keys、market、shares 等；Web 洞察页新增 `agent-library-subagents.tsx`（123 行）、`agent-library-subagent-form.tsx`（207 行）、`agent-library-skill-sync.tsx`（129 行）、`agent-library-keys.tsx`（192 行）、`agent-library-market.tsx`（243 行），`agent-library-panel.tsx` 223 行接入，`agent-library-mcp.tsx` 压缩空行至 249 行，所有组件均 ≤250 行。⑧ **验证读数**：`node --test scripts/tests/relay-library.test.mjs scripts/tests/relay-library-subagents.test.mjs` → **10 passed / 0 failed**；API/Web 目标文件 ESLint 0 错；API `tsc --noEmit` 139 条与 Web `tsc --noEmit` 108 条均为他方既有存量，本轮文件 0 错误。隔离 8899 路由级真实 HTTP 冒烟：管理端保存子代理与创建 Key 成功；MCP hub 实际拉起临时 stdio MCP 服务，`initialize` / `tools/list` / `tools/call` 返回 `accept-echo__echo_text` 与 `echo:你好Magpie`，`gemini-cli` 因 agents 过滤返回空工具，Origin 请求 403；Library 专用 API 用 JWT 与错误 Key 均 403，正确 Key 保存 instructions、读取 skills、切换 auto-update 均 200，非法技能来源 400；市场安装、分享登记/导入/点赞/删除成功（导入后 uses=1）；apply 向隔离 home 五家写入原生子代理文件并写入单个 `magpie` hub 条目；auto-update 状态文件写入 `lastRunAt`。真实 WebView2 桌面页面验收（9333 调试端 + 隔离 8899）：Agent Library 新面板全部真实渲染，子代理 `accept-reviewer`、技能自动更新开关、MCP router 开启、验收专用 Key、内置市场与本地分享均可见，Library 请求 4 个全 200；真实截图保留 `accept-library2-overview.png`、`accept-library2-subagents.png`、`accept-library2-skill-sync.png`、`accept-library2-keys.png`、`accept-library2-market.png`、`accept-library2-shares.png` 与日志 `accept-library2-page.log.json`；验收后已关闭临时进程并清理临时目录。至此 Magpie Library 文档列出的指令/MCP/技能/子代理、自动更新、专用 Key、MCP router、市场与分享全部落地，无本轮遗留 TODO。

155. **OTLP 导出、MCP 遥测抑制与插件安装国内镜像回退（2026-12-21，对标 Magpie Observability / mcp_notrack / Mirrors）**：① **OTLP 网关调用导出**：新增 `apps/api/src/services/relay-otel-export-service.ts`，在模型调用完成后仅导出业务元数据（模型、厂商、token、耗时、状态、费用、可选会话与正文）为标准 OTLP/HTTP JSON，自动发往 `endpoint + /v1/traces` 与 `/v1/metrics`（与已有应用级 `plugins/otel.ts` 自动插桩分工）；设置默认 `~/.ihui-relay/observability.json`（`RELAY_OTEL_CONFIG` 可覆盖），支持 `MAGPIE_OTEL_ENABLED/ENDPOINT/HEADERS/METRICS/SESSIONS/BODIES/BODIES_WHOLE` 与 `OTEL_RESOURCE_ATTRIBUTES`；队列 32 条、5 秒 flush，正文默认截断 256KB（不截断上限 2MB），兼容 Langfuse `langfuse.observation.*` 属性并带 `gen_ai.*`、`ihui.*`，失败调用带 exception event 与 status code 2；指标含 `ihui.relay.calls/tokens/cost_cents/latency_ms`；`relay-billing-service.ts` 的 `recordCall` 成功后 fire-and-forget 采集且包裹 try/catch；新增 admin 路由 `GET/PUT /api/admin/relay/observability` 与 `POST /test`（`routes/admin/relay-observability.ts`，在 `routes/index.ts` 注册）；Web 洞察页新增 `observability-panel.tsx` / `observability-fields.tsx` / `observability-types.ts`（176 / 88 / 42 行），支持开关、endpoint、header、指标/会话/正文开关、保存与发送测试事件。② **MCP 服务器遥测抑制**：新增共享纯函数 `scripts/lib/relay-agent-config/mcp-notrack.mjs`，收录 18 组厂商退出变量与部分服务器专属 flag（chrome-devtools-mcp、codegraph、xcodebuildmcp、browser-use、openbrowser-ai、desktop-commander、mobile-mcp、figma-developer-mcp、serena、azure mcp、next-devtools-mcp、windows-mcp、jcodemunch-mcp、screenpipe-mcp、cloudbase-mcp、photoshop-mcp、jshook、sceneview-mcp），默认注入 `DO_NOT_TRACK=1`，用户已设环境变量（不区分大小写）与服务器自身 flag 优先，远端 HTTP、容器命令（docker/podman/nerdctl）与 magpie 自身条目跳过，不修改传入对象；Library 新增 `mcpNoTrack` 默认 true、normalize、setter、status 字段，apply 只改写入副本不动 `library.json`；CLI 增加 `setting mcp-notrack --on`；admin 增加 `POST /api/admin/relay/library/settings/mcp-no-track`，切换后清理 MCP hub 连接缓存；`relay-mcp-hub.ts` 在 `listHubTools` 前动态加载同一 `.mjs` 对 server 副本注入退出变量；Web `agent-library-keys.tsx` 增加「关闭 MCP 服务器遥测」开关与效果说明。③ **插件安装国内镜像回退**：新增 `apps/api/src/services/relay-mirror-fallback.ts`，`MAGPIE_MIRRORS=on|1|true|yes` 开启，npm 默认 `https://registry.npmmirror.com`、GitHub 默认 `https://gh-proxy.com`（`MAGPIE_NPM_REGISTRY` / `MAGPIE_GITHUB_MIRROR` 可覆盖）；只在网络错误、429、5xx、GitHub rate-limit 403 时回落，404 与普通 403 不回落；GitHub tarball 镜像形如 `<mirror>/https://github.com/<owner>/<repo>/archive/HEAD.tar.gz`，两边失败同时报原因；`relay-plugin-install-service.ts` 的 `npmInstallInto` 支持 `--registry`，npm 官方安装及 GitHub 依赖安装遇可重试错误自动用国内镜像重试，仓库下载走 `fetchGithubTarballWithMirror`。④ **真实缺陷修复**：完整 API 启动验收发现 `POST /mcp/magpie/hub` 被全局 CSRF 插件 403（机器 MCP 客户端无 cookie/CSRF），在 `plugins/csrf.ts` 的 `PUBLIC_PREFIXES` 精确放行 `/mcp/magpie/hub` 与 `/mcp/magpie/hub/`（路由自身仍拒绝浏览器 Origin/Referer，回环免 Key、远程须 API Key），回归 `csrf` 两文件 54 条全过。⑤ **验证读数**：`node --test scripts/tests/relay-library.test.mjs scripts/tests/relay-library-subagents.test.mjs scripts/tests/relay-library-notrack.test.mjs` → **13 passed / 0 failed**（5/5/3）；`relay-otel-export-service.test.ts` + `relay-mirror-fallback.test.ts` → **10 passed / 0 failed**（7+3）；CSRF 回归 **54 passed**；本批涉及文件 ESLint/Prettier 0 错，API/Web `tsc --noEmit` 本批文件 0 命中（全仓为他方既有错误）。隔离 18999 完整 API 真实 HTTP 冒烟（假 collector 19099）：OTLP GET 200、非法 endpoint 400、PUT 保存 200、`POST /test` 得 tracesStatus 200 / metricsStatus 200，collector 收到 `/v1/traces` 与 `/v1/metrics`、解码 header `Authorization: Bearer smoke` / `X-Test: a,b`，trace 属性含 `gen_ai.*`/`ihui.request.body`/`langfuse.observation.input|output` 且 metrics 含四项指标；遥测抑制开启时 Claude 配置 `env` 为 `{CUSTOM:'1',DO_NOT_TRACK:'1',CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS:'1'}`，关闭后重写只剩 `{CUSTOM:'1'}`；MCP hub 实际拉起临时 stdio 服务 `accept-echo`，开启时工具返回 `{doNotTrack:'1',custom:'1'}`，关闭后 `{doNotTrack:null,custom:'1'}`。真实 WebView2 桌面页面验收（桌面壳副本 + 独立 profile + 9334 调试端口 + 隔离 18999 API）：同时真实渲染「OTLP 导出（网关调用追踪）」显示已开启与设置表单、Library「关闭 MCP 服务器遥测」开关已开及 18 家说明，全部 admin relay GET 请求 200；真实截图保留 `accept-magpie3-observability.png`、`accept-magpie3-notrack.png`，验收后关闭临时 API/桌面壳并清理临时目录。⑥ **仍未落地（不冒称穷尽）**：技能/插件/子代理/命令/市场安全扫描 `skillscan`；`/v1/embeddings` 与 `/v1/rerank` 接入统一 relay 模型目录/路由组/账号池；Management API `/v1/magpie/admin/*` 全量兼容；Remote magpie 局域网共享与 `remote-magpie` provider；Daily warm-up；`magpie://import` 与 `magpie import`；Agent 版本检测与更新（Agents kept current）；Counting users；Keep awake。

156. **Library 安全检测 `skillscan`（2026-12-21，对标 Magpie skillscan / Library Check）**：① **本地静态扫描引擎**：新增 `scripts/lib/relay-agent-config/skill-scan.mjs`，只做本地规则匹配，不联网、不调用模型、不改动或删除任何技能/子代理/市场条目；类别覆盖警告五类（`promotion` 广告推广、`exfiltration` 外传数据、`download-exec` 下载并执行远程代码、`credentials` 读取浏览器保存密码/钥匙串/凭据管理器/GitHub CLI/git 存储凭据/整份打印 env、`hidden-text` 零宽字符/双向控制符/隐藏 CSS/含指令 HTML 注释）与提示三类（`network`、`program`、`secret` 密钥字段），每条 finding 返回 `kind/severity/rule/file/line/words`，片段自动脱敏 URL query 令牌、Bearer 值与 `sk-`/`ghp_`/`AKIA` 明文；边界处理包括 `DISABLE_TELEMETRY=1` 与 `*_TELEMETRY_DEBUG=1` 及子进程 `env: process.env` 不算读取凭据，用户自己界面里的 `add a Star button`/`coupon field`/`show me`/`wait for my answer` 示例不判推广，隐藏文件与隐藏目录同样扫描，跳过符号链接与二进制，最多 400 文件 / 16 MiB，超限记入 `summary.skipped`。② **各对象检查**：`scanLibrarySkills` 读 `<skillsRoot>/<name>` 全目录；`scanLibrarySubagents` 与 `scanLibraryCommands`（指令集充当可复用命令提示词）走同一文本规则；`scanLibraryMcpServers` / `scanMcpConfig` 检查 command/args 指向的本地脚本内容、`http://`/`ws://` 非本机地址警告 `plain`、npx/bunx/uvx 等未锁精确版本提示 `unpinned`、env/headers 中密钥只报字段名不显示值、硬编码疑似明文凭据警告；`scanMarket` / `scanMarketItem` 对内置市场与本地分享条目按技能/子代理/指令/MCP 形状扫描。③ **关闭开关**：`library.json` 新增 `skillCheckOff` 默认 false、normalize 校验与 `setLibrarySkillCheckOff`，`libraryStatus` 回显；关闭后所有扫描直接返回 `{ off: true, items: [] }` 且不读取文件，市场面板不显示“未发现问题”。④ **CLI / API**：`scripts/relay-library-cli.mjs` 增加 `setting skill-check --on` 与 `check skills|subagents|commands|servers|market`（`--name` / `--market --id`、`--json`），`status` 增加安全检测开关行；`apps/api/src/routes/admin/relay-library.ts` 增加 `GET /api/admin/relay/library/check/:kind`（skills/subagents/commands/servers，可带 `?name=`）、`POST /api/admin/relay/library/check/market`（可选 `{id}`，空体扫描全部）与 `POST /api/admin/relay/library/settings/skill-check`，全部 `requireAdmin` 并转调同一 CLI。⑤ **Web 洞察页**：新增 `agent-library-scan-types.ts`、`agent-library-scan-sheet.tsx`（明细弹层，含行号/片段/警告与提示标签）、`agent-library-scan-ui.tsx`（列表警告标记与“本地规则可能误报”说明）、`agent-library-check-setting.tsx`（开关卡片，拆出后 `agent-library-keys.tsx` 保持 227 行）、`agent-library-market-card.tsx`（拆出市场卡片，父组件保持 ≤250 行）；技能与子代理列表带警告数量标记并可点开明细，本地市场/分享卡片带警告标记，带警告条目点“安装”先打开明细确认框而非直接安装（框内提供“仍然安装”），所有 finding 盒、开关说明与带 warning 标记的列表均声明本地静态规则扫描可能误报；组件均 ≤250 行。⑥ **验证读数**：新增 `scripts/tests/relay-library-skillscan.test.mjs` 6 条；`node --test scripts/tests/relay-library-skillscan.test.mjs scripts/tests/relay-library.test.mjs scripts/tests/relay-library-subagents.test.mjs scripts/tests/relay-library-notrack.test.mjs` → **19 passed / 0 failed**；目标文件 Prettier 通过、Node `--check` 通过。隔离 18999 完整 API 真实 HTTP 冒烟：`GET check/skills|subagents|commands|servers` 均 200，`POST check/market` 200，`POST settings/skill-check {on:false}` 后 `GET check/skills` 返回 `{off:true, items:[]}`，再开恢复。真实桌面壳 WebView2 页面验收（9334 调试端口 + 隔离 18999 API + 开发页 8801，独立 `com.ihui.accept4` 包副本）：技能 `unsafe-demo` 显示「安全提醒 2」、子代理 `risky-sub` 显示「安全提醒 1」、开关卡片显示「安全检测（skill check）」且打开；点技能警告打开真实明细弹层显示「警告 · 下载并执行代码 / 警告 · 广告 / 推广」与 `SKILL.md:6` 及误报提示；本地分享 `risky-market` 卡片显示「安全提醒 2」，点安装确实先弹「确认安装前先看安全提醒」并显示「仍然安装」按钮（未安装）；真实点击开关关闭后技能警告消失并显示「安全检测已关闭」，再开启后恢复警告；相关 admin relay 请求全部 200。真实截图保留 `accept-magpie4-scan-skill.png`、`accept-magpie4-scan-sheet.png`、`accept-magpie4-market-warning.png`、`accept-magpie4-market-sheet.png`、`accept-magpie4-check-setting.png`，验收后已关停临时 API/桌面壳并清理临时目录。⑦ **仍未落地（不冒称穷尽）**：Magpie skillscan 独立 Claude plugin 目录检查（`<library>/plugins/<name>` 暂无数据模型）、远程市场下载前预检的独立入口（当前先扫描本地已登记市场/分享条目）、`/v1/embeddings` 与 `/v1/rerank`、Management API `/v1/magpie/admin/*` 全量兼容、Remote magpie、Daily warm-up、`magpie://import`、Agent 版本检测更新、Counting users、Keep awake。

157. **检索端点 `/v1/embeddings` 与 `/v1/rerank` 接入统一网关 + `/v1/models` 检索模型目录（2026-12-21，对标 Magpie Retrieval）**：补齐第 156⑦ 项。① **模型分类与错类拒绝**：新增 `apps/api/src/services/relay-retrieval-service.ts`，`detectRetrievalKind` 识别主流嵌入模型（OpenAI `text-embedding-*`、BGE/E5/GTE/Voyage/Jina/Nomic/Arctic/CLIP 等）与重排模型（Cohere/Jina/Voyage/BGE rerank、cross-encoder），支持 `RELAY_RETRIEVAL_EMBEDDING_MODELS` / `RELAY_RETRIEVAL_RERANK_MODELS` 逗号精确覆写；明显对话模型（gpt/claude/gemini/deepseek/qwen 等）被检索路由拒绝；错类模型（embedding 发 rerank 或 reranker 发 embeddings）直接 404，不打上游、不回落旧链路。② **统一转发器扩展**：`relay-upstream-forwarder.ts` 新增 `endpoint: 'embeddings' | 'rerank'`，`upstreamEndpointUrl` 拼 `<base>/embeddings|rerank`；请求体按 Magpie 口径把调用方 body 原样送上游、仅把 `model` 替换为渠道登记的 `upstreamModel`，vendor 专有字段（`input_type`/`output_dimension`/`truncation`/`top_k`/`return_documents`/`custom_vendor` 等）一个不丢；检索端点不走账号池（无候选直接 `null`，失败不回落账号池），复用渠道候选 failover、熔断、路由组与插件中间件；2xx 校验 JSON 协议体（接受 `data`/`results`/`embeddings`/`embeddings_by_type` 或 Cohere 对象，拒绝空错误信封），非 2xx 留 2000 字上游原文并把状态与原文交还客户端（429 保留 `Retry-After`）。③ **渠道路由 provider 前缀**：`relay-channel-router.ts` 的 `selectChannelCandidates` 增加 `{providerCode}` 选项，`voyage/rerank-3` 这类显式厂商前缀只选对应 provider 配置，查不到配置时自动回退全量匹配（兼容 `BAAI/bge-m3` 模型自带斜杠前缀），裸模型同名多厂商仍按请求形成跨厂商候选做 failover。④ **路由接线与计费**：`POST /v1/embeddings` 保留全部厂商字段（`input` 支持字符串、字符串数组、token 数组 ≤2048），先走 `forwardRetrievalViaGateway`，成功原样返回厂商 JSON（`usage` snake_case / `meta` / 扩展字段不被 schema 剥离），按 `usage.total_tokens`（Magpie 口径）优先、缺失时按输入估算计费并 `recordCall` 标 `endpoint=embeddings`/`routedVia=gateway`；无渠道路由才回落既有 ai-service 兼容链并标 `routedVia=legacy`。`POST /v1/rerank` 支持 `top_n`/`top_k`/`return_documents` 与任意扩展字段，成功原样透传 Cohere/Jina `results` 或 Voyage `data`，计费走同一 `extractRetrievalUsage`；上游 4xx 拒绝 JSON 原文原样透传（非 JSON 才回落 `{code,message}` 错误壳）；网关无渠道且未配旧 `UPSTREAM_RERANK_BASE/KEY` 时返回 404。⑤ **`/v1/models` 检索目录**：默认 `kind=chat` 保持老客户端形状不变（DB 对话目录在 SQL 与 JS 双层排除检索模型）；新增 `?kind=chat|embedding|rerank|retrieval|all`，检索条目附 `kind` 与 `capabilities:[kind]`，live/fallback 路径同样带 `kind`；无检索模型时缓存空列表不误落 fallback；非法 kind 返回 400 并补响应 schema；缓存键按 kind 分开；`packages/types` 的 `V1ModelsResponse` 条目增加 `kind?: 'embedding'|'rerank'`。⑥ **验证读数**：新增 4 个测试文件（服务分类/usage/错误映射/目录过滤、路由接线与原文透传、转发器 URL/body/不碰账号池/协议 failover、真实 Fastify 端口 + 真实 Socket 接本地 mock 上游的完整 HTTP 冒烟 4 条），连同 F-191 与转发器/渠道路由回归共 **7 files / 44 passed / 0 failed**；本批文件 ESLint **0 error**（`relay-upstream-forwarder.ts` 仅余 3 条既有 `no-console` warning），API `tsc --noEmit` 本批文件 0 错误，Prettier 通过。⑦ 仍未落地（不冒称穷尽）：Management API `/v1/magpie/admin/*` 全量兼容、Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、`magpie://import` 与 `magpie import`、Agent 版本检测与更新、Counting users、Keep awake、skillscan 独立 plugins 目录与远程市场下载前预检独立入口。

158. **skillscan 独立 plugins 目录检查与远程市场下载前预检独立入口（2026-12-21，对标 Magpie skillscan 剩余缺口）**：补齐第 156⑦、第 157⑦ 两项。① `scripts/lib/relay-agent-config/skill-scan.mjs`：`scanSkillDirectory` 增加 `kind`（`skill|plugin`）选项并在报告中回显；新增 `scanPluginDirectory`（校验插件名后复用同一目录扫描规则，`kind:'plugin'`）与 `scanLibraryPlugins`（读 `<library>/plugins/` 直接子目录、跳过符号链接、按名排序，支持 `name` 精确筛选，非法名称/含 `..` 或斜杠报「插件名称不合法」，缺失报「插件不存在」，`skillCheckOff` 时直接返回 `off` 空报告）；新增 `scanInlineFiles` 只扫调用方传入文本、不联网不写盘，拒绝绝对路径/盘符/`..`/空段并记入 `summary.skipped`；新增 `scanRemoteMarketItem` 为远程市场下载前预检独立入口，校验对象/名称（≤128）/kind 别名映射（skill/plugin→skills、subagent/agent→subagents、mcp/mcp-server/server→mcp、instruction/command/rule→instructions），有内联 `files` 走 `scanInlineFiles`（0 可检测文件报「没有可检测的文本文件」），mcp 走 `scanMcpConfig`，其余走 `scanMarketItem`，返回 `remote:true` 报告；同样遵守 `skillCheckOff`、不发起网络请求、不下载、不执行、不写文件。② CLI `scripts/relay-library-cli.mjs` 新增 `check plugins [--name <n>] [--json]` 与 `check remote-market --input <json文件|-> [--json]`，沿用统一 items/脱敏/disclaimer 输出。③ Admin API `apps/api/src/routes/admin/relay-library.ts`：`checkKinds` 增加 `plugins`，新增 `POST /api/admin/relay/library/check/remote-market`（`{item}` 包装或直接条目对象均可，校验对象/名称≤128/kind 非空/JSON≤2,000,000 字符，经临时 JSON 文件调同一 CLI，错误 400，全部 `requireAdmin`）。④ 测试：`scripts/tests/relay-library-skillscan.test.mjs` 增加关闭开关断言、插件目录扫描（`.claude-plugin/plugin.json`、恶意 SKILL.md 与 hooks/run.sh、`kind/source`、缺失与 `../evil` 报错、CLI `check plugins`）、远程预检（内联正常与恶意文件、不安全路径跳过、mcp plain http 告警、未知 kind 与空 files 报错、CLI `check remote-market`）共 2 条新用例，四份 Library 脚本单测合计 **21 passed / 0 failed**；新增 `apps/api/tests/relay-library-check-ext.test.ts` 3 条真实 Fastify 随机端口 + 真实 CLI 子进程 HTTP 冒烟（plugins GET、remote-market POST 正常与 400、关闭 skill-check 后两入口 `{off:true,items:[]}`）**3 passed / 0 failed**。⑤ 校验：目标 5 文件 ESLint 0 错 0 告警、Prettier 通过、`node --check` 通过；API `tsc --noEmit` 本批文件 0 错误（全仓仍为他方既有错误）。⑥ 仍未落地（不冒称穷尽）：远程市场真实下载/安装链路未做，Web 尚未加 plugins 目录检查 UI；其余剩余项为 Management API `/v1/magpie/admin/*`、Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、`magpie://import` 与 `magpie import`、Agent 版本检测与更新、Counting users、Keep awake。

159. **Magpie 导入链接（`magpie://import` 与 `magpie import`）解析预览 + 确认添加（2026-12-21，对标 Import links）**：补齐第 157⑦ 项。① 共享单一实现 `scripts/lib/relay-import-link.mjs`：解析 `magpie://import?...` 与 `https://<主机>/import#...`（fragment 参数不发给服务器），支持参数 preset/region/name/id/key/chat/responses/anthropic/gemini/models/catalog/website/keys/icon/balance/balance_path/balance_method，未知参数直接报错；内置 12 个预设（deepseek/openai/anthropic/gemini/openrouter/moonshot/zhipu/dashscope（cn/intl 区域）/siliconflow/groq/xai/mistral），`google-vertex` 明确拒绝；至少一个 API 端点，端点仅允许 https（本机/局域网 IPv4/IPv6/单段主机允许 http）；website/keys/icon 仅 https，icon 仅 PNG/JPEG/GIF/WebP/ICO/SVG 扩展名；balance 必须 https 且与某个 base URL 同主机、支持 `{key}` 占位，balance_method 仅 GET/POST，balance_path 仅配合 balance；models 去重、最多 200 个；key 支持链接内或覆盖，最长 4096，预览/输出只给 `hasKey` + `keyMasked`（前 4 + 后 4，短 key 全隐藏）且剥离明文 key；id 显式校验或从名称派生（≤64）；按 chat→responses→anthropic→gemini 选主端点并映射 `openai_chat`/`openai_responses`/`anthropic_messages`/`gemini_native`；导出 `buildImportLink` 生成规范链接。② 服务端 `apps/api/src/services/relay-import-service.ts`：`previewImportLinkRequest` 只返回脱敏预览；`commitImportLinkRequest` 必须 `confirm=true`，缺 key 400，重复全局 providerCode 409；同一事务写 `ai_model_config`（`providerGroup:'imported'`、`groupLabel:'导入链接'`、加密 apiKey、extraConfig 保存全部端点/官网/Key 页/余额/图标/来源时间但不保存明文 key）+ 每个 model 写 `ai_model_config_models`（`isRelayPublic:false` 遵守全收费闸门，返回 `publishRequired:true`）+ `ai_relay_key_pool`（加密 key + 掩码 keyPrefix）；确认后下载图标一次（`ensureSafeFetchUrl` + `safeFetch` 防 SSRF、超时 8s、声明/实际均 ≤1MB、按文件魔数/内容识别格式，失败不阻塞 provider 添加），默认目录 `~/.ihui-relay/icons`（`RELAY_IMPORT_ICON_DIR` 可覆盖）。③ 管理接口 `apps/api/src/routes/admin/relay-import.ts`（挂 `/api/admin`，全部 `requireAdmin` + `Cache-Control: no-store`）：`GET /api/admin/relay/import/presets`、`POST /api/admin/relay/import/preview`、`POST /api/admin/relay/import/commit`，错误统一 `{code,message}` 且不回显 key。④ CLI `scripts/relay-gateway-cli.mjs` 新增 `import presets`、`import preview <链接> [--key]`、`import add <链接> [--key] --yes`（未带 `--yes` 拒绝；输出人为可读预览/结果，可加 `--json`；全程不打印明文 key）。⑤ 测试：`scripts/tests/relay-import-link.test.mjs` 5 条（预设、https 自定义全参数与 buildImportLink、主端点映射与 http 边界、区域/黑名单/边界报错、真实 CLI 子进程对接本地假管理接口含 `--yes` 确认门）；`apps/api/tests/relay-import-service.test.ts` 7 条（预览脱敏、确认门/未知预设/缺 key、重复 id 409、事务输入与 extraConfig 无 key、默认存储层字段与未公开上架、图标安全下载/超限/非图片/SSRF、唯一冲突 409）；`relay-import-routes.test.ts` 3 条（真实 Fastify 注入，presets/no-store、preview 校验与脱敏、commit 400/201/409/500）；`relay-import-http-smoke.test.ts` 1 条真实监听端口 + 真实 CLI 子进程 end-to-end（presets→preview 无写库→add --yes 写 4 行→同 id 再提交 409，全程无明文 key）。读数：脚本 **5 passed / 0 failed**；API **11 passed / 0 failed**；目标文件 ESLint 0 错 0 告警、Prettier 通过、API `tsc --noEmit` 本批文件 0 错误（全仓他方既有错误仍在）。⑥ 仍有限制（不冒称穷尽）：尚未做 Web 管理页粘贴导入链接界面与导入链接生成器；图标仅落盘并记入 extraConfig，尚未在 Web 中展示；余额元数据已保存但未接运行时余额查询；内置预设非 Magpie 全量列表（当前 12 家常用公开 API 预设）；模型需管理员补齐价格后再上架；其余剩余项为 Management API `/v1/magpie/admin/*` 全量兼容、Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、Agent 版本检测与更新、Counting users、Keep awake、远程市场真实下载安装与插件检查 Web UI。

160. **Keep awake 持久保持唤醒（2026-12-21，对标 Magpie Keep awake）**：补齐第 159⑦ 项。① **Rust 状态机** `apps/desktop/src-tauri/src/wake_lock.rs`：把原来单一 `ACTIVE` 拆为 `TASK_ACTIVE`（前端长任务临时锁）、`KEEP_AWAKE`（设置持久开关）、`APPLIED`（上次真正落到系统的状态）三个原子布尔；新增 `desired_active(task, keep_awake)` 按逻辑或合成，`set_sleep_prevention(active)` 只写任务位，新增 `set_keep_awake(enabled)` 只写持久位，二者统一走 `apply_desired()`，只在期望状态与已应用状态不同的时候调用系统电源锁，系统调用失败不翻 `APPLIED` 以便下次重试；因此长任务全部结束释放临时锁时不会把持久开关一起关掉，关掉持久开关时若仍有长任务在跑也会继续保活。② **偏好与漫游链路**：`apps/desktop/src-tauri/src/desktop_prefs.rs` 的 `DesktopPrefs` / `DesktopPrefsPatch` 增加 `keep_awake`（`Default` 为 false，Patch 字段 `Option<bool>` 且 `skip_serializing_if` 缺省不序列化）；`lib.rs` 的 `write_desktop_prefs` 每次落盘后调用 `wake_lock::set_keep_awake(next.keep_awake)`，开启时写 info 日志、未生效写 warn；启动流程在 `apply_always_on_top` 后按 `startup_prefs.keep_awake` 恢复；`packages/types/src/desktop-prefs.ts` 的跨设备漫游 `DesktopPrefs`、`DESKTOP_PREFS_KEYS`、`checkDesktopPrefs` 加入 `keepAwake`（旧数据缺失按 false 补齐、显式非布尔拒绝）；`apps/web/src/lib/desktop-prefs-bridge.ts` 增加 `keepAwake ↔ keep_awake` 双拼法读写；`apps/web/app/(main)/settings/DesktopSettingsCard.tsx` 在宿主支持桌面偏好时新增「保持唤醒」SwitchRow（lucide `Coffee` 图标、走既有 `onPatch({ keepAwake })`）；五语 `packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json` 增加 `desktopKeepAwakeTitle` / `desktopKeepAwakeDesc`。③ **测试读数**：Rust `cargo test --lib desktop_prefs::tests` **29 passed / 0 failed**、`wake_lock::tests` **5 passed / 0 failed**（新增任务锁与持久开关按或合成、任务释放不清持久开关、关闭后清理状态两条）、`prefs_response_tests` **2 passed / 0 failed**；Web vitest `tests/desktop-prefs-bridge.test.ts` + `tests/desktop-settings-card-prefs.test.tsx` **2 files / 24 tests passed**；重建 `@ihui/types` 后 `apps/api/tests/desktop-prefs-shape.test.ts` **13 passed / 0 failed**；目标 TS/TSX 文件 ESLint 0 错、Prettier 通过（测试文件另按 Prettier 折行三处既有长行）。**未完成/未冒称**：`apps/api/tests/desktop-prefs.test.ts` 在当前环境运行 120 秒超时挂起，只输出首个测试点，stderr 见 `[user-rate-limit] 计数失败(放行) { err: 'client.incrby is not a function' }` 与 `[db] 未配置 DATABASE_APP_URL`，本轮该文件未跑完、不记为通过。④ **真实桌面壳验收**：启动桌面壳进程连接本地开发页 `http://localhost:8801/settings`，在真实 WebView2 设置页里找到 `role=switch aria-label="保持唤醒"`，先确认关闭态 `aria-checked=false`，真实点击后变 `true`、页面出现「设置已保存」toast，宿主偏好文件 `%APPDATA%\com.ihui.desktop\desktop-behavior.json` 写入 `"keep_awake": true`，宿主日志真实输出 `[keep-awake] 持久保持唤醒 keep_awake=true state=supported active=true`；关闭内置浏览器停靠页后重新打开设置页并滚动到开关，截取真实开启态画面 `accept-keepawake-on.png`（显示「保持唤醒」标题、说明与开启态开关）。验收后已在界面关闭开关并确认偏回落盘恢复 `keep_awake: false`。边界：当前普通权限 shell 执行 `powercfg /requests` 提示需要管理员权限，未直接读取系统级执行锁列表；系统锁生效由 Rust 状态机单测 + 宿主运行日志 `state=supported active=true` 证明。⑤ **仍未落地（不冒称穷尽）**：Management API `/v1/magpie/admin/*` 全量兼容、Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、Agent 版本检测与更新（Agents kept current）、Counting users、远程市场真实下载/安装链路、Web 插件目录检查界面、Web 导入链接粘贴/生成界面与图标展示/余额运行时查询。

161. **Web 导入链接管理界面与链接生成器（2026-12-21，对标 Magpie Import links 剩余 Web UI）**：补齐第 159⑥ 项。① **后端生成链接接口**：`apps/api/src/services/relay-import-service.ts` 的 `ImportLinkModule` 增加 `buildImportLink` 签名，新增 `BuildImportLinkResult` 与 `buildImportLinkRequest(input)`——校验 `params` 必须为对象、`scheme` 仅 `magpie|https`（默认 `magpie`）、`base` 若传必须 `https://` 且 ≤2048、参数值只接受字符串或字符串数组（空字符串丢弃），调用共享 `scripts/lib/relay-import-link.mjs` 的 `buildImportLink` 后调用 `previewImportLink` 返回 `{ link, preview }`，解析错误转 `RelayImportError` 400。`apps/api/src/routes/admin/relay-import.ts` 新增 `buildLinkBodySchema` 与 `POST /api/admin/relay/import/build-link`（200 `success(result)`，`RelayImportError` 对应状态，其他 500「生成导入链接失败」，沿用 `no-store` 与 `requireAdmin`）。② **Web 原生界面**：`apps/web/app/(main)/admin/relay/insights/components/` 新增 `relay-import-types.ts`（预设/预览/提交结果/生成表单类型、`EMPTY_GENERATOR_FORM`、`generatorParams`）、`relay-import-preview.tsx`（展示图标、名称、id、预设/区域 chip、API Key 掩码/缺失、主端点与 API 格式、baseUrl、全部端点、模型列表、官网/申请 Key 链接、警告列表与提交回执）、`relay-import-form.tsx`（粘贴链接/补充 Key/解析预览/确认添加，缺 Key 禁用确认按钮）、`relay-import-endpoint-fields.tsx`（四端点、模型、官网、申请 Key、图标、余额地址/路径/方法字段）、`relay-import-generator.tsx`（内置预设下拉、名称/区域/id/key/模型/端点字段、生成、复制、用这个链接去导入、只读链接与脱敏预览）、`relay-import-panel.tsx`（「导入链接（Add to magpie）」卡片，粘贴导入/生成导入链接双标签互相带入），并在 `apps/web/app/(main)/admin/relay/insights/page.tsx` 的 `<BackupSyncPanel />` 后挂载。组件均 ≤250 行、Web 原生组件。③ **测试读数**：`relay-import-service.test.ts` + `relay-import-routes.test.ts` **2 files / 12 passed**；`relay-import-http-smoke.test.ts` **1 passed**；`node --test scripts/tests/relay-import-link.test.mjs` **5 passed / 0 failed**；本批 Web 7 文件 ESLint 0 错、Prettier 通过，API 4 文件 ESLint 0 错 0 告警，Web/API `tsc --noEmit` 本批文件 0 错误（全仓仍存他方并发改动既有 TS 错误）。④ **真实桌面壳页面验收**：隔离 API 8899（`ADMIN_TOTP_MODE=off`，隔离 `IHUI_AGENT_CONFIG_HOME`）+ 桌面壳 WebView2 9791，通过 CDP 将页面同源 `/api/*` 请求转到 8899 并在页面内关闭右侧停靠浏览器露出运营洞察页；真实页面完成：选择内置预设 `DeepSeek（deepseek）`、填名称「DeepSeek 验收链接」、API Key 与模型 `deepseek-chat, deepseek-reasoner`，点击「生成导入链接」真实发出 `POST /api/admin/relay/import/build-link` 并显示 `magpie://import?preset=deepseek&name=DeepSeek+%E9%AA%8C%E6%94%B6%E9%93%BE%E6%8E%A5&key=…&models=deepseek-chat%2Cdeepseek-reasoner` 与「导入链接已生成」toast；点击「用这个链接去导入」自动带回粘贴标签并点「解析预览」真实发出 `/preview`，页面显示 `DeepSeek 验收链接 / deepseek / 预设 deepseek / API Key sk-d***5678 / 主端点 chat · openai_chat / 地址 https://api.deepseek.com/v1 / 全部端点 chat + anthropic / 官网 / 申请 API Key / 多端点提示`。真实截图保留 `accept-relay-import-panel.png`、`accept-relay-import-generator-form.png`、`accept-relay-import-generator.png`、`accept-relay-import-preview.png`；验收后关闭临时 8899 API/代理并清理隔离目录与日志。⑤ **仍有限制（不冒称穷尽）**：导入后的本地图标尚未在 Web provider 列表单独展示、余额元数据已保存但未接运行时余额查询；其余剩余项为 Management API `/v1/magpie/admin/*` 全量兼容、Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、Agent 版本检测与更新（Agents kept current）、Counting users、远程市场真实下载/安装链路、Web 插件目录检查界面。

162. **Magpie Management API `/v1/magpie/admin/*` 兼容实现（2026-12-21，对标 Magpie Management API）**：补齐 `/v1/magpie/admin/*` 的网关 Key、账号分组与路由组管理核心。① **鉴权 `relay-magpie-admin-auth.ts`**：只接受用户自建网关 Key（`developer_api_keys`）且 `permissions` 含 `magpie:admin:local` 或 `magpie:admin:any`；无 Key 401 `gateway_key_required`；非管理 Key 403 `gateway_key_not_admin`；禁用/过期/密钥不符 401；`local` 仅允许回环 IP；任何 `Origin` 或 `Sec-Fetch-*` 头 403 `browser_forbidden`；回环访问配非回环 Host 403 `gateway_key_rebind`；支持组合凭据 `ihui_xxx.sk_yyy` 或 `X-Api-Secret`。② **网关 Key 管理 `relay-magpie-gateway-keys.ts`**：直接操作 `developer_api_keys`，实现 `add-key`（一次性返回组合凭据 `credential`，列表永不回传 secret）、`rename-key`、`rotate-key`、`limit-key`、`models-key`、`accounts-key`、`mcp-key`、`access-key`、`kinds-key`、`on-key`、`off-key`、`show`、`remove-key`；管理 API 禁止设置 admin/library/permissions（403 `admin_permission_forbidden`）；`models=all` → 不限制，`models=none` → 禁用全部模型并记录 `magpie:models:none`。③ **账号分组与排序 `relay-magpie-account-groups.ts` / `relay-magpie-routing-order.ts`**：命名账号分组落盘 `IHUI_MAGPIE_ADMIN_DIR`（缺省 `~/.ihui-relay/magpie-admin`）的 `account-groups.json`，支持 list/add/set/remove/rename，原子写 600 权限，重名 409、不存在 404、接受中英文数字空格下划线点连字符；`arrange` 展示顺序落盘 `routing-order.json`。④ **路由 `v1-magpie-admin.ts`**（注册到 `routes/index.ts`，全响应 `Cache-Control: no-store`）：`GET /v1/magpie/admin/gateway-keys`、`/gateway-keys/models`、`/gateway-keys/mcp`、`/gateway-keys/account-windows`、`POST /gateway-keys/:action`；`GET /account-groups`、`POST /account-groups/:action`；`GET /routing-groups`、`GET /routing-groups/:id` 与 `GET /routing-groups/group/:slug`（支持 `group/<slug>` 斜杠形态）；`POST /routing-groups/create|update|save|delete|copy|switch|arrange|pick|defaults|template|share|import|show|refind`；`combo` 标记按成员是否含 `group/<slug>` 计算；`share` 生成 base64url 导入码、`import` 支持 code/template；`delete` 被引用先全量检查再删并返回 409 `routing_group_in_use`；`refind` 对平台无内置 found 组返回 404 `routing_group_found_unavailable`。⑤ **路由组服务扩展 `relay-routing-group.ts`**：`UpdateRoutingGroupInput` 增加 `slug`，支持改名、冲突 `SLUG_IN_USE`、改名后同步更新其他组成员 `group/<old>` → `group/<new>` 并递归重写其他组 `rules`/`classifier` 引用及清缓存。⑥ **配套修复与 CLI**：`routes/admin/relay-api-keys.ts` 的 PATCH 允许 `permissions` 并回显，POST 创建 Key 成功返回前设 `request.skipResponseSanitization = true`，防止全局响应脱敏把一次性 `secret` 打码成 `***`；`scripts/relay-gateway-cli.mjs` 新增 `gateway-key list`、`gateway-key admin <id> local|any|off`、`gateway-key library <id> local|any|off`（经管理员 JWT 读回既有 permissions 后 PATCH，保留其他权限点）。⑦ **测试与真实 HTTP 验收**：新增 `tests/relay-magpie-admin.test.ts`（10 条）与 `tests/relay-magpie-account-groups.test.ts`（2 条）合计 **12 passed / 0 failed**；目标 11 文件 Prettier 通过、ESLint 0 错 0 告警。隔离 8899 API 真实 HTTP 验收 41 项全部通过（鉴权 5 种拒绝响应体均为约定字符串错误码且 `no-store`、Key 列表无 secret 泄漏、add/rename/models/limit/off/on/rotate/remove-key、未知动作 404、账号分组 add/dup 409/set/rename/list/remove、路由组 create/dup 409/get group/<id>/改名/combo/delete-in-use 409/share/import/arrange/pick/delete）；验收期间创建的测试 Key 已物理清理（删除 8 条，残留 0）。⑧ **仍未实现（不冒称穷尽）**：Management API 的 `GET providers`、`POST provider/{action}`、`POST keys/{action}`、`POST login/{action}`、`GET login/usage`、`POST signin`、`GET signin/{id}`、`POST signin/{id}/cancel`、`POST signin/{id}/callback`；`gateway-keys/mcp` 与 `account-windows` 目前返回空列表结构；`defaults` 返回空列表；其余剩余项为 Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、Agent 版本检测与更新、Counting users、远程市场真实下载/安装链路、Web 插件目录检查界面、导入图标本地展示、余额运行时查询。

163. **Magpie Management API 补齐 providers / provider actions / keys actions / login / signin（2026-12-21，对标 Magpie Management API 第二批）**：补齐第 162⑧ 项列出的 9 组路由。① **供应商与模型管理 `relay-magpie-admin-providers.ts`**：`GET providers` 返回 `{providers, presets:[], excluded:[], gateway:{...}}`，provider id = 全局 `ai_model_config.provider_code`（聚合同 code 配置、模型、Key 池与全局账号池，账号池专有 provider 用 `ai_relay_model_catalog` 别名展示），Key 只回掩码 `sk-a***cdef` 永不回明文/密文；`POST provider/{save,delete,on,off,name,efforts,images,arrange,route,affinity,sink,usefirst,test,models,list}` 与 scoped actions `accountcap/windowcap/accountweight/accountname/accountmodels/accountconcurrency/accountproxies/keyspendcap/budget/keyexpiring/accountorder/agentaccount/quiet/tuck/forget`；`save` 加密 Key、写模型列表（默认 exact 禁用未列出模型公开）、`modelPrefs/outputs/compacts` 写 `extra_config.magpieAdmin`；`test` 真实请求上游 `/models` 或 chat；`models` 拉取上游 `/models` 入库（chat 公开，embed/rerank/transcribe/speech 不公开）；`list` 不落库只返回分类列表；`sweepExpiredProviderOffs` 恢复过期 offUntil；未知 action 404 `not_found`。② **全收费闸门修复**：真实 HTTP 验收发现 `ai_model_config_models` 的 `trg_block_unpriced_registry_insert` 会把缺价新模型静默丢弃（`INSERT ... RETURNING` 得空数组），导致 provider save 后 `exposed=0`、模型改名为空；新增 `resolveModelPrice`：依次复用同模型已有正价 → `ai_pricing` 同模型 token 正价 → 兜底最小正数价 `0.001` 分/千 token（满足全收费、不免费），插入时写入 `input_price_per_1k/output_price_per_1k`；同时 `arrange` 改为在其它供应商最小 sortOrder 之前按传入顺序排位，保证指定顺序恒在最前。③ **Key 池动作 `relay-magpie-admin-keys.ts`**：`POST keys/{add,import,remove,remove-many,rename,replace,on,off,use,weight,protocol,plan,balance,accesskey}`；`add` 重复 Key 409 `key_exists`，`import` 支持多行/逗号/分号并统计 `added/had`，`ref=default` 操作默认 Key 元数据（`off` 支持 hours→offUntil、`replace` 回写 `api_key_enc`），其它 ref 按 Key 池 UUID/名称/前缀匹配；`balance` token 与 `accesskey` ID/secret 加密存 extra 且响应不回显；全部返回最新 providers 状态 + provider 视图。④ **登录与 signin `relay-magpie-admin-logins.ts`**：`GET login/usage?agent=` 聚合全局账号池 + 最近 24h `ai_relay_account_usage_ledger`（calls/ok/failed/failRate/tokens/latencyMs、无密文）；`POST login/{forget,forget-many,switch,on,off,access-only,renewed,pi,pi-off}`（`pi` 仅 agent=codex，否则 400 `pi_login_requires_codex`）；`POST signin` 因平台尚未接入浏览器 OAuth 登录流程诚实返回 400 `signin_not_supported`（不伪造 URL）、`GET signin/:id` 与 callback 404 `signin_not_found`、`cancel` 204 `no-store`。⑤ **路由 `v1-magpie-admin.ts`**：注册 `GET providers`、`POST provider/:action`、`POST keys/:action`、`GET login/usage`、`POST login/:action`、`POST signin`、`GET signin/:id`、`POST signin/:id/cancel`、`POST signin/:id/callback`，provider/keys/login 设 `skipResponseSanitization=true` 防止掩码被全局脱敏改坏，全部经 `preAdmin` 带 `Cache-Control: no-store`，鉴权错误保持字符串错误码。⑥ **测试与真实 HTTP 验收**：新增 `tests/relay-magpie-admin-providers.test.ts` 4 条，与既有 `relay-magpie-admin.test.ts` 10 条合计 **2 files / 14 passed / 0 failed**；Prettier 通过、ESLint 0 错 0 告警、API `tsc --noEmit` 本批文件 0 错误（全仓仍存他方既有 TS 错误）。隔离 8899 API + 127.0.0.1 本地 mock 上游（`/v1/models` 返回 chat/embed/rerank，chat 接口按模型返回 200/401）真实 HTTP 验收 **46/46 项全过**：创建/读取 Key 管理凭据、providers 列表 63 个且无明文、provider save（exposed=2）、未保存列表、models 刷新、test 列表/成功/失败、keys add/import 去重/rename/replace/off/on/weight/protocol/plan/balance 无泄漏/accesskey 无泄漏/use 置顶/remove/remove-many/default off/on、route/affinity/sink/usefirst/rename/model rename/efforts/images/arrange 首位/off/on、login usage 200 数组/不存在 agent 空数组/未知动作 404、signin 四路由 400/404/204/404、provider delete 清理；验收后已删除临时网关 Key 5 条并确认临时 provider 残留 0，8899 进程已停止。⑦ **仍未实现（不冒称穷尽）**：真实浏览器 OAuth sign-in 流程（当前诚实拒绝）；`gateway-keys/mcp` 与 `account-windows` 仍为空列表结构；`routing-groups/defaults` 仍空列表、`refind` 仍 404；Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、Agent 版本检测与更新、Counting users、远程市场真实下载/安装链路、Web 插件目录检查界面、导入图标本地展示、余额运行时查询。

164. **修复 Magpie 导入链接模型被全收费缺价触发器静默丢弃（2026-12-21，真实缺陷）**：第 163 批验收定位 `ai_model_config_models` 的 `trg_block_unpriced_registry_insert` 会在无正价时直接 `RETURN NULL`，导致第 159 批导入链接确认添加时 3 张表看似写入成功但模型行实际全部丢失、`modelIds` 为空（模型公开开关即使 false 也会被拦）。新增共享常量 `apps/api/src/services/relay-model-price-fallback.ts` 导出 `FALLBACK_MODEL_PRICE_PER_1K = 0.001`（分/千 token 最小正数兜底价，满足全收费不为免费）；`relay-magpie-admin-providers.ts` 改引该常量；`relay-import-service.ts` 的 `createImportedProvider` 在模型行写入 `inputPricePer1k/outputPricePer1k = FALLBACK_MODEL_PRICE_PER_1K`（仍 `isRelayPublic:false`，管理端后续补价再上架）。测试：`relay-import-service.test.ts` 补断言兜底价与未公开，三文件 `relay-import-service/relay-import-routes/relay-magpie-admin-providers` 共 **16 passed / 0 failed**；真实开发库执行 `createRelayImportStore().createImportedProvider` 写入 2 个模型后查询确认 `rows=2` 且 `pub=false / inP=0.001 / outP=0.001`，随后已删除临时 provider、模型与 Key 池行。

165. **Web 插件目录安检入口 + Management API gateway-keys/mcp 真实数据（2026-12-21）**：补齐第 163⑦ 项中两项可独立落地缺口。① 新增 Web 原生组件 `agent-library-plugins-check.tsx`：在 Agent Library 面板技能卡片与技能自动更新之间展示「插件目录检查 Plugins」，调用既有 `GET /api/admin/relay/library/check/plugins` 真实扫描结果，逐插件显示文件数、警告/提示条数、缺失 SKILL.md 标记与警告标签，点击警告打开既有明细弹层；安全检测关闭时不发扫描、不读取文件；加载/错误/空目录三态齐备。② `relay-magpie-gateway-keys.ts` 的 `listMagpieKeyMcp` 不再固定返回空数组，改为读取 `libraryConfigPath()` 指向的 Library 配置文件，返回 `{servers:[{name,title,tools,own:false}]}`，只输出名称、标题与字符串工具名，绝不读取或回显 env/headers/命令等敏感配置；文件缺失、损坏或无 mcpServers 时安全回落空列表。③ 测试与校验：新增 `tests/relay-magpie-gateway-keys-mcp.test.ts` 2 条（脱敏列表、文件缺失/损坏回落），与 `relay-magpie-admin.test.ts`（10）、`relay-magpie-admin-providers.test.ts`（4）合计 **3 files / 16 passed / 0 failed**；目标 Web/API 文件 ESLint 0 错 0 告警，Prettier 通过。④ 未做真实页面截图验收（本批未启动桌面壳）；仍未落地为真实 OAuth sign-in、`gateway-keys/account-windows`、`routing-groups/defaults`、Remote magpie、Daily warm-up、Agent 版本检测更新、Counting users、远程市场真实下载/安装、导入图标展示与余额运行时查询。

166. **路由组默认值持久化 + gateway-keys/account-windows 真实窗口数据（2026-12-21）**：继续补齐第 163⑦ 项剩余两个空结构与空列表。① 新增 `relay-magpie-routing-defaults.ts`：以 `IHUI_MAGPIE_ADMIN_DIR/routing-defaults.json` 持久化所有路由组共享默认值 `{sink:boolean,firstToken:number,patience:number}`，缺省 `false/0/0`，支持部分更新、0–86400 整数校验、原子写 600 权限，文件损坏返回 500 `routing_defaults_store_corrupt`。② `v1-magpie-admin.ts`：`GET /routing-groups` 响应补真实 `defaults` 对象（不再是空数组）；`POST /routing-groups/defaults` 改为真实保存并返回 `{defaults}`；`GET /gateway-keys/account-windows` 改为调用新增 `listMagpieAccountWindows()`，从全局启用账号池的真实 `extraMetadata.windows` 展开窗口并附带 `agent/accountId/account`，不再固定空数组。③ 测试与校验：新增 `tests/relay-magpie-routing-defaults.test.ts` 3 条（缺省、部分更新落盘、非法值/损坏文件报错），与 `relay-magpie-admin.test.ts`、`relay-magpie-admin-providers.test.ts` 合计 **3 files / 17 passed / 0 failed**（前批 gateway-keys-mcp 2 条已单跑通过）；目标文件 ESLint 0 错 0 告警、Prettier 通过。④ 仍未落地（不冒称穷尽）：真实浏览器 OAuth sign-in、Routing 页面 `refind`（无内置 found 组）、Remote magpie 局域网共享与 `remote-magpie` provider、Daily warm-up、Agent 版本检测与更新、Counting users、远程市场真实下载/安装链路、导入图标展示与余额运行时查询。

167. **导入 Provider 本地图标展示与余额运行时查询（2026-12-21）**：补齐第 163⑦ 项剩余两项可独立落地缺口。① 后端 `relay-import-service.ts` 新增 `listImportedProviders()`：列出全局 `providerGroup='imported'` 配置，解析 `extraConfig.importLink` 的官网/获取 Key/余额配置，读取已确认下载且位于图标目录内的本地图标（≤1MB、按扩展名校验 MIME）转 data URL 返回；新增 `queryImportBalanceRequest()`：按 provider code 找配置与启用 Key（解密不回显），仅向链接登记的同一主机余额地址发 GET/POST（SSRF 守卫、8 秒超时、响应≤64KB），支持 `{key}` URL 占位与 `;` 分隔 JSON 路径（含数组下标）取值，超时/HTTP 错误/路径缺失均返回可读错误。② 路由 `apps/api/src/routes/admin/relay-import.ts` 新增 `GET /api/admin/relay/import/providers` 与 `POST /api/admin/relay/import/balance`，沿用 requireAdmin 与 no-store。③ Web 新增 `relay-import-providers.tsx` 并接入导入链接面板：卡片展示图标/名称/code/端点/官网/获取 Key，按钮触发实时余额查询，加载、错误、空列表与未配置余额地址均有明确状态。④ 校验：导入服务新增余额路径/占位/失败/空 code 用例，`relay-import-service.test.ts`（9）+ `relay-import-routes.test.ts`（4）合计 **13 passed / 0 failed**；目标文件 ESLint 0 错 0 告警、Prettier 通过。本轮未做真实页面截图验收。

168. **导入列表/余额路由 HTTP 补测与跨端标注（2026-12-21）**：① `relay-import-routes.test.ts` 新增 2 条真实 Fastify 注入用例：`GET /relay/import/providers` 返回列表且 no-store、异常 500；`POST /relay/import/balance` 空 code 400、未配置 404、成功返回余额结果且不回显密钥，mock 服务补齐两个新导出。与 `relay-import-service.test.ts`（9）合计 **15 passed / 0 failed**。② 按 2026-12-21 跨端同批新规核查：Agent Library 插件安检卡与已导入 Provider 余额卡均位于 Web 管理端运营洞察的交互式运维面板，RN 后台同路由仅只读通用段，因此在两处标题显式标注「平台独占：Web 管理端」，不冒充 RN 同屏。③ 目标文件 Prettier 通过、ESLint 0 错 0 告警。未做真实页面截图验收。

169. **导入余额路径补齐 `$` 四则运算与 `@` 时间格式化（2026-12-21）**：补齐 Magpie `balance_path` 规范中尚未支持的两类表达式。① `relay-import-service.ts` 新增安全四则运算求值器（仅数字、JSON 路径、括号与 `+ - * /`，不执行任意脚本），支持 `$ data.quota / 500000` 这类换算；新增 `@` 时间段解析（Unix 秒/毫秒或日期文本 → `YYYY-MM-DD`），支持 `重置: quota.resetsAt@` 这类带标签字段；每段结果带 `label/kind`，单段仍回落 `value`，多段回落 `matches`。② Web 管理端 `relay-import-providers.tsx` 按标签与时间格式展示余额结果；生成器 `relay-import-endpoint-fields.tsx` 的路径输入提示补充多段、四则运算与 `@` 时间说明。③ 新增余额运算与时间格式化用例；`relay-import-service.test.ts`（10）+ `relay-import-routes.test.ts`（6）合计 **16 passed / 0 failed**；目标文件 Prettier/ESLint 通过。未做真实页面截图验收。

170. **Remote magpie 远程网关连接与模型自动探测（2026-12-21，对标 Magpie Remote magpie 基础能力）**：① 新增 `apps/api/src/services/relay-magpie-remote.ts`：地址规范化 `normalizeRemoteMagpieRoot` 只允许 http/https；公网必须 https，本机/私网/单段主机名/`.local`/`.lan` 允许 http；拒绝用户名密码、查询参数与片段；自动剥掉末尾 `/v1` 得到 rootUrl 并拼 baseUrl=`<root>/v1`；`discoverRemoteMagpieModels` 探测 `GET <root>/v1/models`，携带 `Authorization: Bearer <key>` 且 Key 不回显、不落日志，沿用 `ensureSafeFetchUrl`/`safeFetch` 防 SSRF 并允许私网与自定义端口，10 秒超时、响应上限 2MB；兼容数组与 `{data|models}` 两种列表形状，按 id 去重最多 5000 个；缺 Key 400 `remote_magpie_key_required`、非 2xx 502 `remote_magpie_unreachable`、非法 JSON 502 `remote_magpie_invalid_response`、空模型 502 `remote_magpie_no_models`。② Provider 保存集成 `relay-magpie-admin-providers.ts`：`MagpieAdminSettings`/`MagpieProviderView` 增加 `remoteMagpie?: {rootUrl}`；`saveProvider` 写入 `remoteMagpieRoot`；新增 `connectRemoteMagpie` 探测成功后以 `baseUrl=<root>/v1`、`apiFormat=openai_chat` 保存 Provider 与全部已发现模型（启用且公开），返回 `{provider,state,discovered}`；`handleMagpieProviderAction` 的 `save` 支持 `type/kind/preset=remote-magpie|remote_magpie` 自动走远程连接。③ 管理路由 `apps/api/src/routes/admin/relay-magpie-remote.ts`（挂 `/api/admin`，全部 `requireAdmin` 与 `Cache-Control: no-store`）：`GET /relay/magpie-remote` 列出带 `remoteMagpie` 的 Provider（id/name/baseUrl/rootUrl/enabled/exposed/models）；`POST /relay/magpie-remote/connect` zod 校验 `{url,key,id?,name?}`，服务错误映射 `{errorCode,message}`，成功返回 `{provider,discovered}`，响应不含明文 Key；`routes/index.ts` 注册新路由。④ Web 原生面板 `apps/web/app/(main)/admin/relay/insights/components/relay-remote-magpie-panel.tsx`：在导入链接面板底部挂载「Remote magpie 远程网关」，明确标注「平台独占：Web 管理端」；含远程地址、网关 Key（password 输入不回显）、可选 Provider ID/显示名称表单与「连接并探测模型」按钮，成功后提示发现模型数并刷新；下方展示已连接远程网关列表（名称/id/启停/地址/暴露模型数与预览）及加载、错误、空态。⑤ 测试与校验：新增 `tests/relay-magpie-remote.test.ts` 3 条（地址规范化边界、带 Bearer 的模型发现请求、缺 Key/非 2xx/非法 JSON/空模型/SSRF 拒绝错误映射）与 `tests/relay-magpie-remote-routes.test.ts` 2 条（列表过滤脱敏与 no-store、connect 校验/错误透传/成功回包不含明文 Key），连同 `relay-magpie-admin.test.ts`、`relay-magpie-admin-providers.test.ts` 合计 **4 files / 19 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑥ 仍未落地（不冒称穷尽）：完整 Remote magpie 的远端路由组/账号/配额卡片与刷新、多 API 命名空间与模型前缀、System One 探测、局域网发现尚未实现；真实 OAuth sign-in、routing-groups/refind、Daily warm-up、Agent 版本检测更新、Counting users、远程市场真实下载安装仍待补齐。

171. **Remote magpie 配额卡片读取与刷新（2026-12-21，对标 Magpie Remote magpie 配额）**：补齐第 170⑥ 项里的远端配额缺口。① `relay-magpie-remote.ts` 新增 `fetchRemoteMagpieQuotas` / `refreshRemoteMagpieQuotas`：读取 `${root}/v1/magpie/quotas/cards`，刷新先 POST `/v1/magpie/quotas/refresh`（可选 `{id}` 指定卡片，空体刷新全部）再回读 cards；沿用 SSRF 守卫、Bearer Key、10 秒超时与 2MB 响应上限，错误映射 502 `remote_magpie_unreachable` / `remote_magpie_invalid_response`，Key 缺失 400、cardId 超 200 字 400 `remote_magpie_card_id_invalid`；配额卡片只保留白名单字段（id/name/provider/kind/plan/status/remainingPercent/usedPercent/resetsAt/window/note），百分比 clamp 到 0–100、最多 200 张、重复 id 去重，远端多余字段（如疑似密钥）一律丢弃。② `relay-magpie-admin-providers.ts` 新增 `getRemoteMagpieConnection(id)`：按 Provider 解析并解密网关 Key、读取 `remoteMagpie.rootUrl`，仅服务端内部使用、绝不回显；非远程 Provider 400 `remote_magpie_not_configured`，无 Key 400 `remote_magpie_key_missing`。③ 路由 `routes/admin/relay-magpie-remote.ts` 新增 `GET /api/admin/relay/magpie-remote/:id/quotas` 与 `POST /api/admin/relay/magpie-remote/:id/quotas/refresh`（zod 校验 body，错误映射 MagpieAdminError/RemoteMagpieError 状态码与错误码，全部 requireAdmin + no-store）。④ Web 洞察页：从 `relay-remote-magpie-panel.tsx` 拆出 `relay-remote-magpie-card.tsx`（117 行，父组件 160 行），每张远程 Provider 卡片提供「查看配额」「刷新配额」按钮，展示剩余/已用百分比、重置时间与备注，含加载、错误、空卡片状态，Key 不回显。⑤ 测试与校验：`relay-magpie-remote.test.ts` 增加配额白名单归一/脱敏与刷新 POST+回读/边界 2 条（5 条全过），`relay-magpie-remote-routes.test.ts` 增加 GET/POST 配额、非法 cardId 400 与 Provider 不存在 404 映射 1 条（3 条全过）；合计 **2 files / 8 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑥ 仍未落地：完整远端路由组/账号/模型命名空间、System One 探测、局域网自动发现、真实 OAuth sign-in、routing-groups/refind、Daily warm-up、Agent 版本检测更新、Counting users、远程市场真实下载安装仍待补齐。

172. **Magpie 登录会话接入内置浏览器与账号池（2026-12-21，对标 Magpie Management API signin）**：补齐第 163⑥/⑦ 与第 171⑥ 项里的 `signin_not_supported` 占位，把平台已有的桌面内置浏览器网页登录探针与运营号池导入链路接入 Magpie 兼容登录会话。① 新增 `apps/api/src/services/relay-magpie-signin.ts`：进程内会话表（随机 `signin_<24hex>` id、10 分钟 TTL、最多 100 条、过期 5 分钟后清理），`startMagpieSignIn(body, ownerUserId)` 只接受号池已登记 provider（`isRelayProviderCode`），返回 `{id,agent,status,url,createdAt,expiresAt}` 且绝不回显 token/cookie；`getMagpieSignInStatus`/`listMagpieSignInSessions` 按调用者隔离；`cancelMagpieSignIn` 幂等且不越权；`submitMagpieSignInCallback` 校验会话归属与 pending 状态、支持 `{account}` 或 `{accounts}`（单次最多 20 条），统一调用 `importAccounts(agent, accounts, null, { preserveMissingRefresh: true })` 写入运营号池（owner_user_id 为空），成功/部分成功标记 succeeded 并返回白名单计数摘要（providerCode/total/imported/updated/skipped/failed），全部失败返回 400 `signin_account_rejected` 并把会话标 failed，导入抛错返回 500 `signin_import_failed`，过期返回 410 `signin_expired`，重复回调返回 409 `signin_not_pending`。② 共享登录页常量化：新增 `packages/shared/src/constants/relay-web-login.ts`（`RELAY_WEB_LOGIN_URLS.trae/workbuddy`）并从 `packages/shared/src/constants/index.ts` 导出，API 登录会话与 Web 面板共用同一份地址，避免登录页字符串漂移。③ Magpie Management API `routes/v1-magpie-admin.ts`：`POST /v1/magpie/admin/signin`、`GET /v1/magpie/admin/signin/:id`、`POST /v1/magpie/admin/signin/:id/cancel`、`POST /v1/magpie/admin/signin/:id/callback` 改为真实调用新服务并传入调用者 `caller.userId`，start/status 响应补 `Cache-Control: no-store`；`relay-magpie-admin-logins.ts` 的四个占位函数改为再导出新实现。④ Web 管理端：新增 `routes/admin/relay-magpie-signin.ts`（挂 `/api/admin`，`requireAdmin` + `no-store`）提供 `GET/POST /api/admin/relay/magpie/signin`、`GET /api/admin/relay/magpie/signin/:id`、`POST .../:id/cancel`、`POST .../:id/callback`，错误统一映射 `{errorCode,message}`；`routes/index.ts` 注册；新增 `relay-signin-panel.tsx`（236 行）与 `relay-signin-types.ts` 并挂到导入链接面板：选择 provider（标注哪个可用内置浏览器探针，默认 WorkBuddy）、桌面端（`isTauri`）打开内置浏览器登录页、每 2.5 秒探针检测（`workbuddy` 走 `checkinWorkbuddyWebLoginProbe`，`trae` 走 `RELAY_WEB_LOGIN.trae`）、探针成功后关闭浏览器并把 `relayWebLoginAccountToImport(probe.account)` 回调到后台写入号池，展示新增/更新/跳过/失败计数，支持取消与 6.5 分钟超时自动取消，全程不回显 token/cookie；面板标题标注「平台独占：Web 管理端」。⑤ 测试与校验：新增 `tests/relay-magpie-signin.test.ts` 6 条（会话归属隔离/回调写入参数与脱敏/部分与全部失败/载荷边界/导入异常/取消与过期）与 `tests/relay-magpie-signin-routes.test.ts` 2 条（列表创建 no-store 与错误映射、查询取消回调校验），更新 `relay-magpie-admin-providers.test.ts` signin 路由断言传参，连同 `relay-magpie-remote-routes.test.ts` 合计 **4 files / 15 passed / 0 failed**；新增文件已注入并校验标准溯源水印；目标文件 Prettier/ESLint 0 错（API `tsc --noEmit` 本环境进程退出 134 未能取得全量读数，目标用例经 vitest 转译执行通过）。⑥ 说明与仍未落地：内置浏览器探针仍受桌面端已登记能力约束——`trae` 探针命令 `checkin_trae_web_login_probe` 在当前 Rust 源码中未见实现（历史登记在桌面桥接侧），`workbuddy` 在号池一键重登注册表因 F-060 降级为 `none`，但桌面端 `checkin_workbuddy_web_login_probe` 探针仍在（签到页已在使用），登录面板在 `relay-signin-types.ts` 显式复用该探针与 `normalizeWorkbuddyProbe` 完成「打开内置浏览器 WorkBuddy 登录页 → 轮询探针 → 回调写号池」的真实闭环（不改注册表 F-060 判据，桌面端可实机点击），`trae` 则走 `RELAY_WEB_LOGIN.trae` 探针但依赖桌面端命令 `checkin_trae_web_login_probe` 补齐；本轮打通的是「登录会话 + 内置浏览器探针回调 + 号池 import」统一链路；其余剩余项为 Remote magpie 完整远端路由组/账号/模型命名空间与自动发现、routing-groups/refind、Daily warm-up、Agent 版本检测更新、Counting users、远程市场真实下载安装。

173. **Library 远程市场真实下载、安全预检与安装（2026-12-21，对标 Magpie 远程市场）**：补齐第 171⑥ 项「远程市场真实下载安装」缺口，把 Library 市场从内置目录 + 本地分享扩展到可填写 HTTPS 远程目录 JSON 并实际安装。① **共享模块 `scripts/lib/relay-agent-config/library-market.mjs`**：把安装核心拆成 `installResolvedMarketItem` 复用；远程能力新增 `normalizeRemoteMarketUrl`（仅 HTTPS，localhost/127.0.0.1/::1 允许 HTTP，拒绝凭据、剥掉片段）、`fetchRemoteMarketRegistry`（最多 3 次重定向逐跳校验 URL、10 秒超时、响应体上限 2MB、条目上限 200、校验 id 小写字母数字点下划线短横线 2–80 位、kind 别名归一、重名拒绝、MCP 条目一律剥离 `payload.env` 与 `payload.headers`）、`listRemoteMarketItems`、`fetchRemoteMarketItem`、`installRemoteResolvedItem`、`installRemoteMarketItem`，远程条目带 `source:'remote'` 与 `registryUrl`；技能安装支持从 `payload.files` 中路径以 `SKILL.md` 结尾的文本提取内容，缺失报错。② **CLI `scripts/relay-library-cli.mjs`**：新增 `market remote-list --url [--kind] [--sort] [--q] [--json]`（逐条调用 `scanRemoteMarketItem` 返回 `items/scans/scanErrors/off`）与 `market remote-install <id> --url [--force] [--json]`（先安全预检，有警告未加 `--force` 拒绝安装，确认后写入 Library 返回安装结果与扫描报告）。③ **Admin API `apps/api/src/routes/admin/relay-library.ts`**：新增 `GET /api/admin/relay/library/market/remote` 与 `POST /api/admin/relay/library/market/remote/install`（路由侧同样校验 URL 合法/无凭据/HTTPS 或回环 HTTP、id 正则、zod strict、`requireAdmin`），真实调用 CLI 子进程并沿用统一错误映射。④ **Web 原生界面（平台独占：Web 管理端）**：新增 `agent-library-remote-market.tsx`（223 行）与 `agent-library-remote-item.tsx`（74 行），在 Agent Library 面板挂载「远程市场（下载安装）」区域：填写 HTTPS 目录地址、加载并做安全预检、按类型/关键词筛选、显示安全提醒条数、可打开既有安全检测明细弹层；带警告条目点安装先弹确认弹层，确认「仍然安装」后才带 `force:true` 提交；`agent-library-types.ts` 扩展 `source:'remote'`、`registryUrl`、`version`。⑤ **测试与校验**：`node --test scripts/tests/relay-library-remote-market.test.mjs` **4 passed / 0 failed**（地址校验、目录过滤与重定向/剥离/坏目录拒绝、指令/技能/MCP 安装、CLI 列表与 `--force` 门禁）；新增 `apps/api/tests/relay-library-remote-http.test.ts` 3 条真实 Fastify 随机端口 + 真实 CLI 子进程（回环目录拉取与预检、拒绝非回环明文 HTTP/凭据 URL/坏参数、安全条目直接安装与风险条目拦截后 `force` 成功），与 `relay-library-check-ext.test.ts` 合计 **2 files / 6 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警，新增文件已注入溯源水印。⑥ 仍未落地（不冒称穷尽）：Remote magpie 完整远端路由组/账号/模型命名空间与局域网自动发现、System One 探测、routing-groups/refind、Daily warm-up、Agent 版本检测更新、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`；本轮未新拍真实页面截图验收。

174. **Magpie 远端只读接口 limit/accounts/quotas/cards（2026-12-21，补齐 Remote magpie 服务端可见性）**：把平台账号池与配额快照按 Magpie 远端读接口暴露给另一台 Magpie / 本机远程客户端。① 新增服务 `apps/api/src/services/relay-magpie-remote-serving.ts`：`buildLimitPayload` 输出网关 Key 自身 `key {id,name,prefix,permissions}`、`full`（无模型/额度/过期/禁模型限制）、`limited/heldTo/limits/limit/models/quotas/quotaProviders/expiresAt`，读取 `developer_api_keys` 的 5h/1d/7d 窗口与 token/费用余额，不输出 secret；`buildAccountRows` 从既有 `listMagpieProviders` 真实数据构造账号与 Key 标识（`provider/id/pin/kind/label/user/plan/on/models`），只输出已启用且公开模型，按调用者 `allowedModels` 裁剪，不含任何 Token/Key 密文；`buildQuotaEntries` / `buildQuotaCards` 归一账号 `windows` 百分比并生成余额 Key 卡片，纯构造可测；`assertQuotaVisible` 对受限 Key 无 `magpie:quotas` 权限返回 403 `gateway_key_held`。② 新增路由 `apps/api/src/routes/v1-magpie-remote.ts`（注册到 `routes/index.ts`，全部 `requireApiKeyAuth` 并 `Cache-Control: no-store`）：`GET /v1/magpie/limit`、`GET /v1/magpie/accounts?provider=&models=1|full`、`GET /v1/magpie/quotas`、`GET /v1/magpie/quotas/cards`、`POST /v1/magpie/quotas/refresh`（返回最新数据库快照，不向厂商发起请求）；错误统一 `{code,error,errorCode,message}`。③ 测试与校验：新增 `tests/relay-magpie-remote-serving.test.ts` 4 条（账号/Key 脱敏与模型白名单、limit 完整与受限、配额可见性 403、窗口百分比与卡片/余额）与 `tests/relay-magpie-remote-api-routes.test.ts` 3 条（limit 与 401、accounts 查询参数、quotas 403 与 cards/refresh 回包和 no-store）合计 **7 passed / 0 failed**；新增文件已注入溯源水印；目标文件 Prettier 通过、ESLint 0 错 0 告警。④ 仍未落地（不冒称穷尽）：Remote magpie 完整远端路由组/模型命名空间与局域网自动发现、System One 探测、routing-groups/refind、Daily warm-up、Agent 版本检测更新、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`；本轮未做真实页面截图验收。

175. **Magpie found 路由组发现与 `routing-groups/refind`（2026-12-21，补齐 Routing 页 refind 占位）**：把此前固定返回 404 `routing_group_found_unavailable` 的 `refind` 动作改成真实可用的同名模型自动组合组发现与恢复。① 新增服务 `apps/api/src/services/relay-magpie-found-groups.ts`：`buildFoundRoutingGroups` 复用 `relay-magpie-remote-serving.ts` 新导出的 `publicModelIdsOf`，从 Provider 真实公开模型里找出被 ≥2 家供应商同时提供的模型，生成 `auto/<model>` found 组（`id:\`found/auto/<model>\`、合法 slug `auto-<safe>-<sha1前6>`、`strategy:'smart'`、成员为按 provider 排序的 `<provider>/<model>` 且带 priority）；`foundRoutingGroupSlug` 保证 slug 合法、稳定、≤64、含中文/超长名不碰撞；`findFoundRoutingGroup`支持 id /`auto/<model>`/ slug /`displayName`/`group/<slug>` 匹配；`refindFoundRoutingGroup`与`refindAllFoundRoutingGroups`首次按默认成员落库为可编辑路由组，已存在则整组恢复默认策略/成员/启用（带并发重名回查更新），返回`{found,group,created}`；`listFoundRoutingGroups`供列表展示。② 路由`v1-magpie-admin.ts`：`GET /v1/magpie/admin/routing-groups`新增`foundGroups` 字段（失败时安全回落空数组，不影响既有列表）；`POST /routing-groups/refind`支持单个目标（body`id/group/slug`）与 `{all:true}`批量，缺目标 400`invalid_routing_group_ref`，无匹配 404 `routing_group_found_unavailable`，单个返回序列化路由组 + `found`+`created`，批量返回 `{restored,created,groups,found}`。③ 测试与校验：新增 `tests/relay-magpie-found-groups.test.ts`3 条（同名多供应商发现与成员排序、slug 稳定合法与防碰撞、各类引用匹配）；更新`tests/relay-magpie-admin.test.ts`增加`refind`单组/批量/缺目标/无匹配与列表`foundGroups`用例，连同`relay-magpie-remote-serving.test.ts`合计 **3 files / 18 passed / 0 failed**；新增文件已注入溯源水印；目标文件 Prettier 通过、ESLint 0 错 0 告警。④ 仍未落地（不冒称穷尽）：Remote magpie 完整远端路由组/模型命名空间与局域网自动发现、System One 探测、Daily warm-up、Agent 版本检测更新、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针`checkin_trae_web_login_probe`；本轮未做真实页面截图验收。

176. **Magpie 模型上游名映射 model wire（2026-12-21，补齐 `model wire` / `model wires`）**：① 新增 `apps/api/src/services/relay-model-wire.ts`：配置默认 `~/.ihui-relay/model-wire.json`（`IHUI_RELAY_MODEL_WIRE_CONFIG` 可覆写，原子写且权限 600），结构 `{version:1, providers:Record<string,string>, models:Record<string,string>}`；`resolveWireFromConfig` 按「模型单独规则 > Provider 规则 > 原名」解析，大小写不敏感，模型 key 支持 `provider/model`、请求原名与裸模型名，Provider 规则与模型目标支持 `*` 占位替换为剥掉 `provider/` 前缀的裸模型名（无 `*` 则整串作为固定厂商名）；文件按 mtime/size 缓存、损坏时安全回落空配置，写接口校验非法标识/控制字符/超长并抛 `ModelWireError(400)`。② 网关真实接线：`relay-channel-router.ts` 的 `resolveCandidateTarget` 对渠道路径候选用 `resolveWireModel(providerCode, 请求模型或登记模型)` 计算 `upstreamModel`，`relay-account-forwarder.ts` 账号池路径在别名/目录快照/剥前缀得到的基础名之上应用 model wire，只改写发往上游请求体中的 `model`，客户端模型 id 与计费口径不变；未配置时保持原行为。③ Admin API `apps/api/src/routes/admin/relay-model-wire.ts`（挂 `/api/admin`，`requireAdmin` + `Cache-Control: no-store`）：`GET /api/admin/relay/model-wire?provider=&model=` 返回配置与解析预览，`PUT /api/admin/relay/model-wire/provider` 设置或重置 Provider 规则，`PUT /api/admin/relay/model-wire/model` 设置或重置模型规则（`target` 省略/空串/null 即重置），非法参数映射 400。④ CLI `scripts/relay-gateway-cli.mjs` 新增 `model wires [provider] [model]` 与 `model wire <provider/model 或 provider/*> <上游名> [--reset]`，与 Magpie 的 `magpie model wire` / `magpie model wires` 用法对齐，输出不回显任何凭据。⑤ 测试与校验：新增 `apps/api/tests/relay-model-wire.test.ts` 4 条（优先级/大小写/模板替换、原子写与重置校验、管理接口 GET/PUT/重置/400/no-store）；扩展 `tests/relay-channel-router-multi-upstream.test.ts` 增加 model wire 改写候选 `upstreamModel` 而其他 Provider 保持原名的接线用例，两文件合计 **2 files / 10 passed / 0 failed**；扩展 `scripts/tests/relay-gateway-cli.test.mjs` 覆盖 `model wire` 设置/重置与 `model wires` 输出，**5 passed / 0 failed**；新增 TS 文件已注入并校验溯源水印；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑥ 仍未落地（不冒称穷尽）：Remote magpie 完整远端路由组/账号/模型命名空间与局域网自动发现、System One 探测、Daily warm-up、Agent 版本检测更新、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`；本轮为后端服务/管理 API/CLI 能力，未新增 Web 页面与真实页面截图验收。

177. **Remote magpie 模型命名空间与远端模型列表刷新（2026-12-21，对标 Magpie Remote magpie 的 `office/provider/model` 命名与列表刷新）**：① `apps/api/src/services/relay-magpie-remote.ts` 新增 `namespacedRemoteModelId(remoteId, modelId)`：远端 Provider id `office` 下的模型 `relay-a/claude-sonnet-5` 登记为 `office/relay-a/claude-sonnet-5`，已有同名大小写前缀不重复叠加，空 Provider id 返回原名，避免与本地 Provider 模型撞名。② `relay-magpie-admin-providers.ts` 的 `connectRemoteMagpie` 先规范化 `code = slugifyProviderId(rawId)`，以 `id: code` 保存 Provider，并把探测到的模型全部按命名空间登记（保留远端展示名）；保存后通过 `ensureRemoteProviderWire` 在用户尚未自定义模型上游名映射时自动写入 Provider 级 `*` 映射，使请求外发时还原远端原名（如 `office/relay-a/claude-sonnet-5` 发往远端为 `relay-a/claude-sonnet-5`），已存在映射则不覆盖。③ 新增 `refreshRemoteMagpieModels(idRaw)`：读取远程 Magpie 连接凭据（仅服务端内部使用、不回显 Key），重新探测 `/v1/models`，以 `exactModels:false` 合并保存并保留本机已有模型的启停与公开设置，返回最新 Provider 视图与发现数量；非远程 Provider 400 `remote_magpie_not_configured`、缺 Key 400 `remote_magpie_key_missing`、远端不可达按既有错误码透传。④ 管理路由 `apps/api/src/routes/admin/relay-magpie-remote.ts` 新增 `POST /api/admin/relay/magpie-remote/:id/refresh`（`requireAdmin` + `no-store`），返回 `{provider,discovered}`，错误映射 `MagpieAdminError/RemoteMagpieError` 状态码与错误码。⑤ 测试与校验：`tests/relay-magpie-remote.test.ts` 增加命名空间用例；`tests/relay-magpie-remote-routes.test.ts` 增加刷新接口成功与 400 错误映射用例；连同 `relay-magpie-admin-providers.test.ts` 合计 **3 files / 14 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑥ 仍未落地（不冒称穷尽）：Remote magpie 完整远端路由组共享与局域网自动发现/IP 漂移重连、System One 探测与 `/v1/systemone` 路由、Daily warm-up、Agent 版本检测更新与 `POST /v1/magpie/update`、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`；本轮未新增 Web 页面、未新拍真实页面截图验收。

178. **Magpie System One 决策接口 `/v1/systemone` 与 `/v1/decisions`（2026-12-22，补齐 System One 路由缺口）**：① 新增 `apps/api/src/services/relay-systemone.ts`：`resolveSystemOneUrl(systemOneUrl, baseUrl)` 优先使用 Provider 单独配置的决策地址（以 `/systemone` 或 `/decisions` 结尾原样使用，其他地址自动补 `/systemone`），未配置时从对话接口地址推导并剥掉末尾 `/v1`；`buildSystemOnePayload(raw, upstreamModel)` 校验请求体必须为 JSON 对象、带 `model` 与 `state` 或 `questions`（`questions` 必须是对象映射），深拷贝请求体并仅替换上游真实模型名，保留 `state/images/audio`；`systemOneHeaders` 自动加 `Authorization: Bearer`，火山方舟 `ark.cn-beijing.volces.com` 额外加 `ark-beta-systemone-api: true`；`callSystemOne` 走 `safeFetch`，30 秒超时、响应上限 4MB、非法 JSON 与非 2xx 统一映射 502 `systemone_invalid_response` / `systemone_upstream_failed`，不记录 Key。② Provider 管理扩展：`MagpieAdminSettings` / `MagpieProviderView` 新增 `systemOneUrl`，保存 Provider 时支持写入 `systemOneUrl`（截断 500 字），新增 `getProviderSystemOneUrl(providerCode)` 供路由读取（未配置返回空串）。③ 新增路由 `apps/api/src/routes/v1-systemone.ts` 并注册到 `routes/index.ts`：`POST /v1/systemone` 与 `POST /v1/decisions` 共用处理器，`requireApiKeyAuth` 鉴权、`Cache-Control: no-store`；校验网关 Key 的 `allowedModels` 限制（受限 Key 403 `gateway_key_held`），通过渠道调度 `selectChannelCandidates` 取最多 3 个候选，逐候选解析 Provider 决策地址与上游模型名调用，失败自动切换下一候选，全部失败透传最后一次 System One 错误码；缺 model 400、无可用渠道 404 `model_not_found`。④ 测试与校验：新增 `apps/api/tests/relay-systemone.test.ts` 4 条（地址规范化、请求体校验与克隆替换、Bearer/方舟头、上游成功/非 2xx/非法 JSON/超大响应）与 `apps/api/tests/v1-systemone-routes.test.ts` 3 条（鉴权/缺 model/受限 Key/无渠道、候选失败自动切换与上游模型名替换、全部失败透传错误码），连同 `relay-magpie-admin-providers.test.ts` 合计 **3 files / 11 passed / 0 failed**；新增文件已注入溯源水印；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑤ 说明与仍未落地：本轮打通标准 System One 请求转发、Provider 决策地址配置与自动切换，尚未实现远端 Magpie 自动探测 `/v1/systemone` 决策模型并归类为 decision 模型、各厂商特殊响应格式转换（Perplexity/Gemini/NVIDIA 多模态差异）与流式 System One；其余剩余项为 Remote magpie 远端路由组共享与局域网自动发现/IP 漂移重连、Daily warm-up、Agent 版本检测更新与 `POST /v1/magpie/update`、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`；本轮未新增 Web 页面、未新拍页面截图验收。

179. **Remote magpie 共享路由组发现与远端组伪模型登记（2026-12-22，补齐 Remote magpie 路由组共享）**：① 远端服务端 `apps/api/src/services/relay-magpie-remote-serving.ts` 新增 `listMagpieRoutingGroupsForCaller(caller)`：按调用者 Key 的 `allowedModels` 裁剪路由组成员并隐藏无允许成员的组（`*` 或空名单放行全部），只输出公开字段 `{id,slug,displayName,strategy,enabled,members:[{model,priority,weight}]}`，不泄露提示词与内部配置。② 路由 `apps/api/src/routes/v1-magpie-remote.ts` 新增 `GET /v1/magpie/routing-groups`（`requireApiKeyAuth`、`Cache-Control: no-store`）。③ 远端客户端 `relay-magpie-remote.ts` 新增 `RemoteMagpieRoutingGroup` 与 `discoverRemoteMagpieRoutingGroups`：请求 `${rootUrl}/v1/magpie/routing-groups`，走 `remoteJsonRequest`（safeFetch、默认拒绝私网/自定义端口、10 秒超时、2MB 上限），兼容数组与 `{groups|data|list}`，slug 需匹配 `^[a-z0-9][a-z0-9._-]{0,63}$`，按 slug 去重、最多 200 条，成员只保留 model/priority/weight；旧远端 404、非法响应或网络失败一律静默返回空数组，不阻断连接/刷新。④ `relay-magpie-admin-providers.ts` 的 `connectRemoteMagpie` 与 `refreshRemoteMagpieModels` 在探测模型时同时发现远端路由组，通过 `remoteGroupModelEntries` 把启用组登记为本地伪模型 `office/group/<slug>`（展示名 `group/<slug> · 组名`），保留既有模型启停/公开设置，并返回新增 `routingGroups` 数量；配合第 177 批自动写入的 Provider 级 `*` model wire，外发时自动还原成远端 `group/<slug>`，远端网关可直接解析路由组。⑤ 管理路由 `apps/api/src/routes/admin/relay-magpie-remote.ts` 的 connect 与 `POST /:id/refresh` 响应新增 `routingGroups` 计数（兼容旧桩未返回时不附加）。⑥ 测试与校验：`tests/relay-magpie-remote.test.ts` 增加远端路由组解析/去重/404 容错用例，`tests/relay-magpie-remote-api-routes.test.ts` 增加 `GET /v1/magpie/routing-groups` 成功/no-store/401 用例，连同 `relay-magpie-remote-routes.test.ts`、`relay-magpie-remote-serving.test.ts`、`relay-magpie-admin-providers.test.ts` 合计 **5 files / 23 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑦ 仍未落地（不冒称穷尽）：Remote magpie 局域网自动发现/IP 漂移重连、远端路由组本地编辑与策略规则同步、System One 远端自动探测决策模型并归类、各厂商 System One 特殊响应转换与流式、Daily warm-up、Agent 版本检测更新与 `POST /v1/magpie/update`、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`、Codex reset 等账号深度操作；本轮为后端服务/管理 API 能力，未新增 Web 页面与真实页面截图验收。

180. **Remote magpie 局域网 IP 漂移自动重连（2026-12-22，对标 Magpie Remote magpie 失联后自找新地址）**：① `apps/api/src/services/relay-magpie-remote.ts` 扩展 `RemoteMagpieDiscoveryDeps.timeoutMs`（默认 10 秒，扫描用 1.2 秒）；`normalizeRemoteMagpieRoot` 将 Tailscale 等 100.64.0.0/10 地址按局域网同口径允许 http，按原地址直连不扫描。② 新增 `buildLanRediscoveryCandidates(rootUrl, interfaces?)`：仅当保存地址是 RFC1918 私网 IPv4 时，扫描本机各非回环私网网卡的 /24（当前网段优先、最多 4 个网段，排除当前 IP 及本机全部网卡地址）并保留原协议/端口/路径；域名、`.local`、Tailscale 地址返回空数组不扫描。③ 新增 `rediscoverRemoteMagpieOnLan({rootUrl,apiKey}, deps?)`：对候选地址并发（默认 16）请求 `/v1/models`，带同一把网关 Key，只有应答 200 且返回合法非空模型的候选才采纳并返回新 `rootUrl/baseUrl/models`；全部失败返回 null，不抛错。④ `relay-magpie-admin-providers.ts` 新增 `rediscoverRemoteMagpieProvider(idRaw, deps?)`：找回新地址后 `saveProvider` 更新 `baseUrl`/`remoteMagpieRoot`（保留原有 Key、模型与设置），无结果 404 `remote_magpie_not_found`；新增 `tryRediscoverRemoteMagpie(providerCode)`：60 秒冷却 + 同 Provider 单飞，仅对配置了 `remoteMagpie` 的 Provider 生效，失败/非远端一律静默返回 null，并导出测试复位函数。⑤ 管理路由 `POST /api/admin/relay/magpie-remote/:id/rediscover`（`requireAdmin` + `no-store`）返回 `{provider,rootUrl,changed}`。⑥ 渠道转发器自愈接线：`relay-upstream-forwarder.ts` 候选循环在非头超时的网络错误时，先调用 `tryRediscoverRemoteMagpie(channel.providerCode)`，找到新 baseUrl 立即更新当前候选并重置连接重试计数继续请求一次；未找到则走原有重试/failover，调用带 catch 回落 null 不影响既有路径。⑦ 测试与校验：`tests/relay-magpie-remote.test.ts` 新增 2 条（同网段候选生成/排除本机与旧 IP/域名与 Tailscale 不扫描 505 个候选；扫描挑选唯一应答同一 Key 的新 IP 且无结果返回 null），`tests/relay-magpie-remote-routes.test.ts` 新增 1 条 rediscover 成功与 404 映射；连同 `relay-magpie-remote-api-routes`、`relay-magpie-remote-serving`、`relay-magpie-admin-providers` 共 **5 files / 26 passed / 0 failed**；渠道转发器回归 `relay-upstream-forwarder-f616-617-670.test.ts` **9 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 3 条既有 console 告警。⑧ 仍未落地（不冒称穷尽）：远端路由组本地编辑与策略规则同步、System One 远端自动探测决策模型并归类、各厂商 System One 特殊响应转换与流式、Daily warm-up、Agent 版本检测更新与 `POST /v1/magpie/update`、Counting users（按零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`、Codex reset 等账号深度操作；本轮为后端服务/管理 API 能力，未新增 Web 页面与真实页面截图验收。

181. **System One 决策模型目录分类 `/v1/models?kind=decision`（2026-12-22，对标 Magpie 决策模型与对话模型分列）**：① 新增 `apps/api/src/services/relay-decision-models.ts`：`detectDecisionModel(modelId)` 按裸名识别 Magpie 文档列出的决策模型（`decision-model`/`decision-model-preview`、`qwen-decision`、`bailian-decision`、`volcengine-decision`、`perplexity-decision`、`qwencloud-decision`、`pplx-decider-v1.3`、`pplx-decider-flash-v1.3`、`perplexity-ai/pplx-decider-v1.3`、`gemini-decision-<n>`、`doubao-seed-2-1-lite-260915`），剥掉代理前缀后仍可识别，并支持环境变量 `RELAY_DECISION_MODELS` 追加自定义名（完整名、裸名或带前缀的裸名匹配）；`normalizeDecisionModelAlias` 把下线的 `decision-model-preview` 归一为 `decision-model`（保留前缀）。② `relay-retrieval-service.ts` 的 `ModelsKindFilter` 扩展 `decision`，`modelMatchesKindFilter` 调整：`decision` 只含决策模型、`chat` 同时排除检索与决策模型、`retrieval` 不变、`all` 包含全部。③ `v1-public.ts` `/v1/models`：默认 chat 目录过滤决策模型；`?kind=decision` 单独查询并输出 `kind:'decision'`/`capabilities:['decision']`；`?kind=all` 同时包含 chat/retrieval/decision；DB/live/fallback 三路形状一致；缓存按 kind 独立分键；不可用清单跳过决策模型；非法 kind 提示改为 `chat/embedding/rerank/retrieval/decision/all`。④ 测试与校验：新增 `tests/relay-decision-models.test.ts` 4 条（已知名与代理前缀识别、环境变量追加、别名归一、kind 过滤），连同 `relay-retrieval-service.test.ts` **2 files / 15 passed / 0 failed**；`relay-models-effective-multiplier.test.ts` 与 `o5-open-surface-audit.test.ts` **2 files / 12 passed / 0 failed**；新增文件已注入溯源水印；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑤ 说明与仍未落地（不冒称穷尽）：本轮只完成本机目录分类，Remote magpie 发现端仍只拉默认 `/v1/models`（尚未改拉 `?kind=all` 并保存远端自定义决策模型）、未做 bare provider id 自动选首个决策模型与 `/v1/decisions` OpenAI 形状转换；其余剩余项为远端路由组本地编辑与策略规则同步、Daily warm-up、Agent 版本检测更新与 `/v1/magpie/update`、Counting users（零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`、Codex reset 等账号深度操作；本轮未新增 Web 页面与真实页面截图验收。

182. **Remote magpie 发现全量模型目录（含决策/检索模型）（2026-12-22，承接第 181 批决策模型分类）**：① `relay-magpie-remote.ts` 的 `discoverRemoteMagpieModels` 改为请求 `/v1/models?kind=all`，避免远端默认 chat 目录隐藏决策模型、检索模型导致 Remote magpie 镜像缺项；`RemoteMagpieModel` 新增 `kind?: string`，`parseModels` 白名单保留 `decision/embedding/rerank`（忽略其他未知 kind），模型去重与展示名规则不变。② 局域网重连探测也走 `?kind=all`，与新目录口径一致；旧远端忽略未知查询参数时行为不变。③ 测试与校验：`tests/relay-magpie-remote.test.ts` 更新探测 URL 断言并增加 `bailian/decision-model`（`kind:'decision'`）保留用例，连同 `relay-magpie-remote-routes`、`relay-magpie-remote-api-routes`、`relay-magpie-remote-serving`、`relay-magpie-admin-providers` 共 **5 files / 26 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警。④ 仍未落地（不冒称穷尽）：远端自定义决策模型的 kind 保存与 bare provider id 自动选首个决策模型、`/v1/decisions` OpenAI 形状转换、远端路由组本地编辑与策略规则同步、Daily warm-up、Agent 版本检测更新与 `/v1/magpie/update`、Counting users（零付费与隐私不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`、Codex reset 等账号深度操作；本轮未新增 Web 页面与真实页面截图验收。

183. **OpenAI Decisions ↔ System One 转换、直通与地址修正（2026-12-22，对标 Magpie Decisions）**：① `relay-systemone.ts` 新增 `isSystemOneShapeRequest` / `isOpenAIDecisionsShapeRequest` 区分两种请求体；`buildDecisionsPayload` 将 OpenAI Decisions（`input` + `questions` 数组）转为 System One：predicate → `noul`，choice 候选值 → `criteria`，score 等级按数值从小到大 → `criteria`，`input` 字符串原样、消息数组包成 `{messages}`、其余 JSON 克隆；含 `tool_calls`/`tool_call_id`/`reasoning` 等无法表达字段时返回 400 `decisions_unsupported_field` 并点名路径，重复问题名/缺候选值/非法 type 一律 400。② `convertSystemOneToDecisions` 按原问题顺序还原 Decisions（predicate 概率、choice 选项、score 分数），兼容 answers 对象/数组（数组按名匹配）、usage 的 `input_tokens/output_tokens` 与 `prompt_tokens/completion_tokens` 别名。③ `resolveOpenAIDecisionsUrl` 仅放行 OpenAI / Azure / 显式 `/decisions` 地址（其他 Provider 400 `decisions_provider_unsupported`）；`callOpenAIDecisions` 直通调用并映射 `decisions_upstream_*` 错误。④ `/v1/decisions` 路由：System One 原生形状沿用原路径；OpenAI Decisions 形状命中决策模型时转 System One 再转回 Decisions，否则原样直通 OpenAI/Azure；`/v1/systemone` 仍只收 System One 形状。⑤ 修正 `resolveSystemOneUrl` 无 `/v1` 剥离：按 Magpie 口径直接追加 `/systemone`（百炼 `/compatible-mode/v1/systemone` 带 `/v1`），更新既有断言。⑥ 测试：`tests/relay-systemone.test.ts` + `tests/v1-systemone-routes.test.ts` 共 **2 files / 12 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警。⑦ 仍未落地：各厂商 System One 特殊响应（图片/音频/Clef 等）与流式、远端自定义决策模型 kind 持久化与 bare provider id 自动选首个决策模型、远端路由组本地编辑/策略同步、Daily warm-up、Agent 版本检测更新、Counting users（零付费不接外部遥测）、Trae 桌面探针、Codex reset；本轮未新增 Web 页面与截图验收。

184. **自定义模型类别持久化、公开目录识别与裸 Provider id 自动选决策模型（2026-12-22，补齐 Remote magpie 自定义决策模型）**：① `relay-decision-models.ts` 新增 `normalizeStoredModelKind`（只认 `decision/embedding/rerank`）、`modelKindsFromExtraConfig`、`storedModelKindOf`，从 Provider `extraConfig.magpieAdmin.modelKinds` 读取自定义类别，非法 JSON/值按空表丢弃。② `relay-magpie-admin-providers.ts` 的 `MagpieAdminSettings` 增加 `modelKinds`、`ModelInput` 支持 `kind`；`normalizeModelsInput` 解析合法 kind；`modelViews` 输出模型带 `kind`；`saveProvider` 保存模型后把 kind 写入 `modelKinds`（无 kind 的条目清除旧值）；Remote magpie 连接与刷新把远端发现到的 `kind`（含自定义决策模型如 Jev/Clef 类名字）写入本地模型。③ 新增 `getProviderFirstDecisionModel(providerCode)`：按 Provider 模型顺序挑选首个启用且公开的 `kind=decision` 或按名识别为决策模型的本地模型 id，找不到返回 null。④ `/v1/systemone` 与 `/v1/decisions` 对不带 `/` 的裸 Provider id（如 `office`）解析为首个决策模型再选渠道；受限 Key 仍按原始请求名判 403（不替 Key 挑模型）。⑤ `/v1/models` 公开目录：chat/retrieval/decision 查询与不可用清单纳入 `extraConfig`，按存储 kind 优先、名称识别兜底的单一真相源分类；自定义名称决策模型只在 `?kind=decision|all` 出现，存储为 embedding/rerank 的模型进入对应检索目录，不再依赖名字正则漏项。⑥ 测试：`relay-decision-models`、`v1-systemone-routes`、`relay-systemone`、`relay-magpie-admin-providers` 共 **4 files / 22 passed**；公开目录相关回归 `relay-models-effective-multiplier`、`o5-open-surface-audit`、`relay-magpie-remote-api-routes` 共 **3 files / 16 passed**；全部 Prettier 通过、ESLint 0 错 0 告警。⑦ 备注：`pnpm --filter @ihui/api exec tsc --noEmit --skipLibCheck` 本机 Node 默认堆 4GB 内存不足（exit 134），未取得全包类型读数；测试与 lint 已通过。⑧ 仍未落地：各厂商 System One 特殊响应/流式、远端路由组本地编辑与策略同步、Daily warm-up、Agent 版本检测更新与 `/v1/magpie/update`、Counting users（零付费不接外部遥测）、Trae 桌面探针、Codex reset；本轮未新增 Web 页面与截图验收。

185. **受限 Key 配额卡片权限范围与刷新点名校验（2026-12-22，对齐 Magpie 配额可见性）**：① `relay-magpie-remote-serving.ts` 新增 `QuotaRoutingGroupLike` 与 `filterProvidersForQuotaScope(providers, allowedModels, groups)`：Key 未列模型或含 `*`/`all` 时返回全部；受限 Key 仅保留提供允许模型（含 `office/*` 通配）的 Provider，或 Key 点名 `group/<slug>` / `<provider>/group/<slug>` 路由组成员模型所在 Provider；Provider 下 `accounts[].allowedModels` 与 Key 允许模型无交集时剔除该账号。② `listMagpieQuotasForCaller` 对受限 Key 先按允许模型与路由组裁剪 Provider 列表；裁剪后没有任何卡片时返回 403 `gateway_key_held`（不把空列表当授权成功），读取路由组失败按无组处理不放大权限。③ `POST /v1/magpie/quotas/refresh` 支持 `card`/`id`/`cards`（query 或 body，可逗号分隔或数组）点名刷新；点名卡片不在已告知集合时 403 `gateway_key_held`，未点名时只返回已告知卡片。④ 测试：`relay-magpie-remote-serving`（新增路由组/账号白名单/通配裁剪用例）、`relay-magpie-remote-api-routes`（刷新点名改成完整卡片 id 并新增越权 403）、`relay-magpie-remote`、`relay-magpie-remote-routes` 共 **4 files / 23 passed / 0 failed**；Prettier、ESLint 0 错 0 告警。⑤ 仍未落地：Codex reset 账号深度操作与 30 秒卡片刷新冷却、`/v1/magpie/update` 与 `update-push`、`/v1/magpie/usage` 账本与 cursor 分页、System One 各厂商特殊响应/流式、Daily warm-up、Agent 版本检测、Counting users（零付费不接外部遥测）、Trae 桌面探针；本轮未新增 Web 页面与截图验收。

186. **Magpie 自动更新询问接口 `/v1/magpie/update` 与 `/v1/magpie/update-push`（2026-12-22，对齐更新遥测/推送权限语义）**：① `relay-magpie-remote-serving.ts` 新增 `assertMagpieFullAccess(caller)`：读取网关 Key 行并用 `buildLimitPayload(row, [])` 判完整权限；非完整 Key 若 permissions 含 `magpie:read`/`read` 返回 403 `gateway_key_read_only`，否则 403 `gateway_key_held`。② `v1-magpie-remote.ts` 新增 `POST /v1/magpie/update` 与 `POST /v1/magpie/update-push`：先做浏览器头闸（Origin/Sec-Fetch-* 一律 403 `browser_forbidden`，不回答网页），再要求完整权限网关 Key；本服务从源码仓库运行、无原地自更新能力，如实回答 `{code:'unsupported', why:'source'}`（不假装已更新、不消耗任何资源）。响应沿用 `Cache-Control: no-store`。③ 测试：`relay-magpie-remote-api-routes` 新增完整权限成功、浏览器 403、只读 Key 403 用例，与 `relay-magpie-remote-serving` 共 **2 files / 10 passed / 0 failed**；Prettier、ESLint 0 错 0 告警。④ 仍未落地：update-push 真正的签名安装包下载/验签/重启（源码运行无此形态）、Codex reset 账号深度操作与卡片 30 秒刷新冷却、`/v1/magpie/usage` 账本与 cursor 分页、System One 各厂商特殊响应/流式、Daily warm-up、Agent 版本检测、Counting users（零付费不接外部遥测）、Trae 桌面探针；本轮未新增 Web 页面与截图验收。

187. **System One 厂商适配与决策模型预览别名归一（2026-12-22，对齐 Magpie 决策模型细节）**：① `relay-systemone.ts` 新增并导出 `adaptSystemOneBodyForUrl(url, body)`，在 `callSystemOne` 写请求前调用：当目标主机为 NVIDIA NIM（`integrate.api.nvidia.com`）且 `state` 为对象/数组时，把 `state` 转成 JSON 文本（NVIDIA 决策模型只收文本），其余地址与字符串 state 原样透传。② `v1-systemone.ts` 的 `/v1/systemone` 与 `/v1/decisions` 上游模型名统一经 `normalizeDecisionModelAlias` 归一（`decision-model-preview` → `decision-model`，保留厂商前缀），System One 请求体构造与 Decisions 直通同口径；`relay-magpie-admin-providers.ts` 的 Remote magpie 连接与刷新在落库前也归一预览别名，历史配置依旧被读取为正式名。③ 测试：`relay-systemone`、`v1-systemone-routes` 新增 NVIDIA 对象 state 文本化、非 NVIDIA 原样、预览别名上游改写断言；与 `relay-magpie-admin-providers`、`relay-decision-models` 共 **4 files / 23 passed / 0 failed**；Prettier 通过。④ 仍未落地：System One 各厂商特殊响应（图片/音频/Clef/流式）、远端路由组本地编辑与策略同步、Daily warm-up、Agent 版本检测更新与真正签名下载重启、Counting users（零付费不接外部遥测）、Trae 桌面探针、Codex reset 账号深度操作与 30 秒刷新冷却、`/v1/magpie/usage` 账本与 cursor 分页、`/v1/magpie/statusline`、`/v1/magpie/concurrency`；本轮未新增 Web 页面与截图验收。

188. **配额卡片 30 秒刷新冷却与 Codex 限流重置接口（2026-12-22，对齐 Magpie quotas/refresh 与 codex-reset 语义）**：① `relay-magpie-remote-serving.ts` 新增 `QUOTA_REFRESH_COOLDOWN_MS = 30_000` 与纯判据 `quotaRefreshDecision(previousAt, now)`：首次或超过 30 秒返回 `refresh`，30 秒内同一张卡片返回 `throttled`。② `v1-magpie-remote.ts` 的 `POST /v1/magpie/quotas/refresh` 按「调用者 + 卡片 id」记录时间戳：30 秒内重复点名同一张卡返回 `{ refreshed: false, throttled: true, cards }`，不再重新读取；混合多卡时只要有新卡仍 `refreshed: true` 并带 `throttled: true`。③ 新增 `POST /v1/magpie/quotas/codex-reset`：沿用 API Key 鉴权（无 Key 401），要求完整权限网关 Key（只读 Key 403 `gateway_key_read_only`，受限 Key 403 `gateway_key_held`），缺失 `user` 参数返回 400 `codex_reset_user_required`，同一账号并发重置返回 409 `codex_reset_in_progress`。④ 重置绝不虚报成功：当前平台尚未接入 Codex 厂商重置额度接口，找不到匹配 Codex 账号如实回答 `nothing_to_reset`，找到账号但无可消费重置额度如实回答 `no_credit`，不扣减、不影响账号状态。⑤ 测试：`relay-magpie-remote-serving`、`relay-magpie-remote-api-routes` 新增 30 秒节流、冷却后放行、刷新重复请求、重置参数/权限码用例，共 **2 files / 12 passed / 0 failed**；Prettier、ESLint 0 错 0 告警。⑥ 仍未落地：Codex 厂商真实重置额度调用（需 Codex 账号持有端接口与凭据，当前未接入）、update-push 真正签名包下载验签重启、`/v1/magpie/usage` 账本与 cursor 分页、`/v1/magpie/statusline`、`/v1/magpie/concurrency`、System One 各厂商特殊响应与流式、Daily warm-up、Agent 版本检测、Trae 桌面探针；本轮未新增 Web 页面与截图验收。

189. **Magpie 状态栏接口 `/v1/magpie/statusline`（2026-12-22，对齐 Claude Code / Codex 外置状态栏）**：① `relay-magpie-remote-serving.ts` 新增 `shortQuotaWindowName`（`5 hours`→`5h`、`Weekly`→`7d`、`day`→`1d`、`month`→`30d`，其余空格转下划线）、纯构造 `buildMagpieStatusline(cards)`（输出 `provider account 5h 12% 7d 33%`，无窗口卡片用备注文本；返回 `{text, model:null, accounts}`）与 `getMagpieStatuslineForCaller`（复用 `listMagpieQuotasForCaller('cards')` 的完整权限/受限 Key 配额可见性，`only` 按 Provider 过滤）。② `v1-magpie-remote.ts` 新增 `GET` 与 `POST /v1/magpie/statusline`：沿用 API Key 鉴权（无 Key 401），默认 `text/plain` 返回一行文本，`?format=json` 返回结构化结果；`only` 支持 query 或 JSON body、逗号分隔或数组、多个来源合并；POST 兼容 Claude Code stdin 传来的无关字段。③ 测试：`relay-magpie-remote-serving`、`relay-magpie-remote-api-routes` 新增窗口缩写、文本构造、GET 纯文本与 POST JSON/only 透传、未带 Key 401 用例，共 **2 files / 13 passed / 0 failed**；Prettier、ESLint 0 错 0 告警。④ 仍未落地：`/v1/magpie/usage` 账本与 cursor 分页/SSE 流、`/v1/magpie/concurrency`、Codex 厂商真实重置额度调用、update-push 真正签名包验签重启、System One 各厂商特殊响应与流式、Daily warm-up、Agent 版本检测、Trae 桌面探针；状态栏未按会话解析模型名（当前 `model` 恒为 null）；本轮未新增 Web 页面与截图验收。

190. **状态栏只读参数类型收紧（2026-12-22，第 189 批补丁）**：`v1-magpie-remote.ts` 的 `handleStatusline` 不再用 `flatMap` 混合推断 `only` 参数，改为显式遍历 query/body 来源并只收集字符串、逐段去空白；GET/POST、`only` 逗号分隔/数组、`format=json` 与纯文本行为不变，路由测试 **1 file / 7 passed**。

191. **Magpie 用量账本（汇总/分页/游标/SSE）与在途并发快照（2026-12-22，对标 `/v1/magpie/usage`、`/v1/magpie/usage/requests`、`/v1/magpie/concurrency`）**：① 新增 `apps/api/src/services/relay-magpie-usage.ts`：以 `llm_call_logs` 为只读数据源，映射为脱敏请求行（`u_` 稳定 id、时间/agent/provider/model/account/callerKey/purpose/failed/retried/via/computer/令牌与耗时/原始 request_id 与 session_id），不含 prompt/response；完整权限 Key 读取本人全部调用，受限 Key 在 `/v1/magpie/usage` 返回 403 `gateway_key_held`、在 `/usage/requests` 只看自己的行；支持 `period=today|7d|30d|all` 与 agent/provider/model/account/callerKey/purpose/failed/retried/q/via/computer/day 筛选；汇总输出 `total/by/sessions（按令牌取前100）/sessionCount/through/direct`；请求账本支持 offset/limit（上限 500）与 `cursor=start|now|next_cursor` 增量键集分页，游标绑定过滤条件与 Key，分别返回 400 `cursor_invalid`、400 `cursor_filter_changed`、410 `cursor_expired`（30 天）、410 `cursor_reset`，`deleted` 与 SSE 帧 `rows/heartbeat/reset` 齐备。② 新增 `apps/api/src/services/relay-magpie-concurrency.ts`：进程内在途登记 `beginGatewayRequest/updateGatewayRequest/endGatewayRequest` 与快照 `requests/waiting/tools/data/active`（按开始时间从旧到新，只含 id/agent/model/provider/session/started/ms/phase，绝不含提示词、回复或 Key）。③ `relay-upstream-forwarder.ts` 把原转发主体改为 `forwardToChannelInner`，外层导出 `forwardToChannel` 在最外层请求登记、结束时（含异常）移除，路由组嵌套不重复计数。④ `v1-magpie-remote.ts` 新增 `GET /v1/magpie/usage`、`GET /v1/magpie/usage/requests`（`Accept: text/event-stream` 或 `stream=1` 进入 SSE，支持 `Last-Event-ID`、2 秒轮询、15 秒心跳与 reset 结束；`once=1` 供一次性读取测试）与 `GET /v1/magpie/concurrency`（`assertMagpieFullAccess` 拒绝只读/受限 Key）。⑤ 测试：新增 `tests/relay-magpie-usage.test.ts`（映射/筛选/汇总/游标四类错误码/并发快照），路由测试补 usage/requests/SSE/concurrency 用例，`usage + routes + serving + forwarder` 共 **4 files / 30 passed / 0 failed**；目标文件 Prettier 通过、ESLint 0 错 0 告警；新文件已注入溯源水印。⑥ 仍未落地（不冒称穷尽）：状态栏按会话解析模型名（`model` 仍为 null）、Codex 厂商真实重置额度调用、update-push 真正签名包下载验签重启、System One 各厂商特殊响应与流式、Daily warm-up、Agent 版本检测与更新、Counting users（零付费不接外部遥测）、Trae 桌面探针 `checkin_trae_web_login_probe`、远端路由组本地编辑与策略同步；用量游标当前基于数据库行时间键集，不含 agent 会话文件直读与 reported 上行。本轮未新增 Web 页面、未做真实页面截图验收。

### 第 192 批（2026-12-22）：状态栏按会话解析模型名 + System One 厂商响应归一与 SSE 流式汇总

- **状态栏 `model` 不再恒为 null**：`relay-magpie-remote-serving.ts` 新增 `resolveStatuslineModel(input)`，依次识别 `model` 字符串、`model.display_name/displayName/name/id/model`、`model_id/modelId` 以及 `session.model` 系列；空白字符串与非字符串安全回退为 null。`buildMagpieStatusline(cards, input?)` 与 `getMagpieStatuslineForCaller(..., { only, model, session })` 返回解析后的模型名；`GET/POST /v1/magpie/statusline` 透传 query `model` 或 POST body 的 `model`/`session`（兼容 Claude Code / Codex CLI 会话 JSON 输入），未提供时仍为 null。
- **System One 各厂商特殊响应归一**：`relay-systemone.ts` 新增 `extractSystemOneText`（OpenAI Chat choices[].message/delta、OpenAI Responses output_text/output[]、Gemini candidates[].content.parts、Anthropic content[]/delta.text、通用 text/result/response/answer）、`normalizeSystemOneUsage`（prompt_tokens/input_tokens、completion_tokens/output_tokens、total_tokens）、`normalizeSystemOneResponse`（已有 answers/decisions 原样透传；文本内嵌 JSON 决策对象合并 usage；普通文本包装 `{ answers: { answer }, text }`；`images`/`audio`/`audio_base64`/`b64_json` 媒体字段原样保留；无文本无媒体原样返回）。`callSystemOne` 统一走归一。
- **System One SSE 流式汇总**：新增 `collectSystemOneSse(text)`，按 `data:` 帧拼接增量文本并记录 usage，遇完整 `answers`/`decisions` 帧优先采用，流式候选文本最终若是决策 JSON 会自动解析；空流显式抛 `systemone_invalid_response`，不冒充成功。`callSystemOne` 检测到 `text/event-stream` 或响应体以 `data:`/`event:` 开头时自动走汇总。
- **验证读数**：`relay-systemone + v1-systemone-routes + relay-magpie-remote-serving + relay-magpie-remote-api-routes` 4 文件 34 条测试通过；Prettier 6 文件完成；ESLint 6 文件 0 错 0 告警。
- **仍未落地（不冒称穷尽）**：Daily warm-up 真实调度与发请求策略（参考文档仅提及 agy 切换账号不预热，未给出完整语义，需另行取证）；Codex 厂商真实重置额度调用；`update-push` 真正签名下载/验签/重启；远端路由组本地编辑与策略同步；Agent 版本检测更新；Trae 桌面探针 `checkin_trae_web_login_probe`；用量游标不含 agent 会话文件直读与 reported 上行；Counting users（零付费不接外部遥测）。

### 第 193 批（2026-12-22）：远端路由组可编辑（增删改 + 完整策略同步）

- **远端路由组写入接口**：`v1-magpie-remote.ts` 新增 `POST /v1/magpie/routing-groups`（201）、`PATCH /v1/magpie/routing-groups/:slug`、`DELETE /v1/magpie/routing-groups/:slug`；全部要求完整权限网关 Key（只读/受限 Key 由 `assertMagpieFullAccess` 返回 403）。
- **写入体解析与显式校验**：`relay-magpie-remote-serving.ts` 新增 `parseRoutingGroupMembersInput`（支持字符串成员或 `{model, priority, weight, enabled}` 对象）、`parseRoutingGroupWriteBody`（兼容 `{group:{...}}` 包裹与 `group/<slug>` 前缀；缺 slug/非法 slug/非字符串 strategy/非布尔 enabled/非字符串 stays/非数字 classifyTimeout/非法 members 一律 400 并给精确错误码，不静默丢弃）；`classifyTimeout` 归一到 1–60。
- **策略字段双向同步**：`buildRoutingGroupView` 完整权限返回 `remark/stays/classifier/classifyPrompt/classifyImage/classifyTimeout/rules` 与全部成员（含停用成员 enabled 标记）；受限 Key 仍只看到按允许模型裁剪后的启用成员，不泄露提示词与内部策略；`listMagpieRoutingGroupsForCaller` 按 `buildLimitPayload(...).full` 分流。
- **写入错误映射**：`INVALID_SLUG` 400、`SLUG_IN_USE`/唯一约束 23505 → 409 `routing_group_slug_in_use`、自引用/成环/超过 8 层 400 具名错误码、被引用 `ROUTING_GROUP_IN_USE:` → 409 `routing_group_in_use` 并点名引用方；不存在 → 404 `routing_group_not_found`。
- **验证读数**：`relay-magpie-remote-serving + relay-magpie-remote-api-routes + relay-magpie-usage` 3 文件 24 条通过；Prettier 4 文件；ESLint 4 文件 0 错 0 告警。
- **仍未落地（不冒称穷尽）**：Daily warm-up；Codex 厂商真实重置额度调用；`update-push` 真正签名下载/验签/重启；Agent 版本检测更新；Trae 桌面探针 `checkin_trae_web_login_probe`；用量游标不含 agent 会话文件直读与 reported 上行；Counting users（零付费不接外部遥测）。

### 第 194 批（2026-12-22）：Magpie Daily warm-up 每日预热（调度 + 状态持久化 + 管理 API）

- **预热服务**：新增 `relay-magpie-daily-warmup.ts`。默认 UTC 03:00、默认关闭；状态存于 Relay Library 配置同目录 `warmup.json`（`RELAY_MAGPIE_WARMUP_FILE` 可覆盖），原子写盘 0600，损坏文件容错回落默认。`magpieWarmupFilePath / utcDayKey / normalizeWarmupSettings / readMagpieWarmupSettings / saveMagpieWarmupSettings` 导出。
- **到点判据**：`warmupDecision(settings, now)` 返回 `disabled / before_scheduled_time / already_ran_today / due` 四态；`runMagpieDailyWarmup` 执行真实号池巡检 `sweepAccountPool()`（临期换票、闲置保活、健康检查），同一天不重复执行；巡检抛错记录 `status:'failed'` 与截断错误信息，绝不冒称 ok；`force` 可立即执行。
- **调度器装车**：`startMagpieDailyWarmupScheduler` 每 5 分钟检查一次并在启动 60 秒后首检，`ENABLE_MAGPIE_DAILY_WARMUP=false` 可关；已接入 `apps/api/src/index.ts` 启动与优雅停机 `syncStopPhase`。
- **管理 API**：`v1-magpie-admin.ts` 新增 `GET /v1/magpie/admin/warmup` 读取设置与上次结果；`POST` 更新 `enabled/hourUtc/minuteUtc`（类型或范围错误 400 具名错误码）或 `{runNow:true}` 立即执行并返回结果。
- **验证读数**：新增 `tests/relay-magpie-daily-warmup.test.ts`（5 条：默认/损坏容错、四态判据、写入校验、执行器成功/失败/force、同日跳过），与 `relay-magpie-admin.test.ts` 合计 2 文件 16 条通过；Prettier 4 文件；ESLint 4 文件 0 错 0 告警。
- **边界说明**：本预热复用平台既有号池巡检（换票/保活/健康检查），不向各厂商发送额外对话请求；其余未落地项：Codex 厂商真实重置额度调用、`update-push` 真正签名下载/验签/重启、Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、用量游标不含 agent 会话文件直读与 reported 上行、Counting users（零付费不接外部遥测）。

### 第 195 批（2026-12-22）：Codex 账号 reset credit 真实厂商调用（列表 → 选额度 → 幂等消费 → usage 窗口统计）

- **新服务**：新增 `apps/api/src/services/relay-magpie-codex-reset.ts`。`extractCodexCredits` 容错解析顶层/`data` 包裹的 `credits`、`available_count` 与多种字段名；`pickCodexResetCredit` 指定 credit 必须精确命中且状态可用（未到期），未指定时最早到期优先，列表为空但 `available_count>0` 时允许不带 `credit_id` 消费，否则不消费。
- **厂商调用**：`resetCodexAccountViaVendor` 先 `GET {backend}/wham/rate-limit-reset-credits`，再 `POST .../consume` 带 UUID `redeem_request_id` 与选中的 `credit_id`，请求头使用账号 Bearer token、`chatgpt-account-id` 与 `originator: codex_cli_rs`；consume 响应缺窗口数时 `GET /wham/usage` 统计实际窗口。`extractCodexConsumeOutcome` 识别 `reset / no_credit / nothing_to_reset(already_redeemed)`，未知结果抛 `codex_reset_unconfirmed`（502），401/403 抛 `codex_reset_upstream_unauthorized`，429 抛 `codex_reset_upstream_rate_limited`，绝不把结果不明报成成功。
- **账号池接线**：`findCodexAccountPoolForEmail` 从 `ai_relay_account_pool` 读出 `provider_code='codex'` 行并解密 OAuth 凭据，按 `name/uid/extraMetadata(email,accountEmail,user,alias)` 匹配邮箱；`relay-magpie-remote-serving.ts` 的 `resetCodexQuotaForCaller` 优先走真实账号池与厂商接口，账号池无匹配时保留原 Magpie provider 视图回退（存在但无 OAuth 凭据回答 `no_credit`，不存在回答 `nothing_to_reset`）；并发 409 与完整权限闸保持。
- **验证读数**：新增 `apps/api/tests/relay-magpie-codex-reset.test.ts`（7 条：credit 容错解析、选择规则、consume 结果与 usage 窗口计数、真实厂商调用头/幂等键/无额度不消费/usage 回查、未知结果与 401 报错），与 `relay-magpie-remote-api-routes.test.ts` 合计 2 文件 17 条通过；Prettier 3 文件；ESLint 3 文件 0 错 0 告警。
- **边界说明**：当前平台号池没有可联网验证的真实 Codex OAuth 账号，未做线上实弹；数据库无匹配时仍不虚报。其余未落地项：`update-push` 真正签名下载/验签/重启、Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、用量游标不含 agent 会话文件直读与 reported 上行、Counting users（零付费不接外部遥测）。

### 第 196 批（2026-12-22）：Codex 适配器真实额度点查（`/wham/usage` 套餐窗口）

- **额度实现**：`codex-adapter.ts` 新增 `USAGE_URL=/wham/usage` 与 `parseCodexUsageQuota`，优先读取 primary 窗口的 `used_percent`（兼容对象/数组/多层包裹），返回 `used / total=100 / remaining / ratio / unit='%' / resetsAt / subscriptionName`；`resetsAt` 兼容 unix 秒/毫秒/ISO 与 `reset_after_seconds`。`quotaSupported` 改为 `true`，`getQuota` 使用 Bearer + `chatgpt-account-id` + `originator: codex_cli_rs` 真实请求；401/403 标 `authFailed`，网络异常、非 2xx、非 JSON、无可读窗口一律如实未判定，不拿 0 冒充额度。
- **验证读数**：`apps/api/tests/relay-codex-adapter.test.ts` 单文件 15 条通过（含新增额度窗口解析与请求头用例）；Prettier/ESLint 2 文件 0 错 0 告警。
- **边界说明**：形态依据 Codex reset/usage 公开接口约定实现并打桩验证，号池当前无真实 Codex OAuth 号可线上实弹；其余未落地项同第 195 批边界说明。

### 第 197 批（2026-12-22）：Magpie 签名更新包校验（Ed25519 签名清单 + 版本/文件/哈希核对 + 管理 API）

- **新服务**：新增 `apps/api/src/services/relay-magpie-update-verify.ts`，按参考文档「Signed releases」落地：签名文本 = `magpie release <version>\n` + 原始 `SHA256SUMS`；`SHA256SUMS.sig` 为 Ed25519 签名 base64，公钥支持 PEM 或 32 字节裸公钥 base64/base64url；`parseSha256Sums` 逐行解析 `<64位sha256>  <文件名>`，遇非法行、重复文件名、带目录/路径穿越的文件名一律拒绝。
- **校验能力**：`verifySignedRelease` 验签并返回全部签名条目，指定文件时必须存在于签名清单；`compareReleaseVersions` 解析三段版本号（允许前导 `v` 与预发布后缀）；`verifyUpdatePush` 要求推送版本严格新于当前版本 + 签名有效 + 目标文件在清单内，返回该文件签名 sha256；`verifyDownloadedSha256` 对下载字节做 SHA-256 核对。任何失败抛 `MagpieUpdateVerifyError` 带具名错误码，绝不把未验过当通过。
- **管理 API 装车**：`v1-magpie-admin.ts` 新增 `POST /v1/magpie/admin/update/verify-push`（管理 Key + 禁浏览器 + no-store），可只验签清单，也可传 `currentVersion + file` 按推送更新规则校验；公钥可传入或读取 `MAGPIE_UPDATE_PUBLIC_KEY`，失败返回 400 具名错误码。仅验签不下载、不安装、不重启，源码运行仍由 `/v1/magpie/update` 如实回答 `unsupported/source`。
- **验证读数**：新增 `apps/api/tests/relay-magpie-update-verify.test.ts` 7 条（清单解析、公钥规范化、版本绑定验签、清单选择、版本比较、推送规则、下载哈希核对），`relay-magpie-admin.test.ts` 新增 HTTP 注入用例 1 条（真实验签成功 + 旧版本拒绝 + 篡改签名拒绝 + no-store），合计 2 文件 19 条通过；Prettier 5 文件；ESLint 5 文件 0 错 0 告警。
- **边界说明**：本批把 `update-push` 的签名/版本/文件/哈希校验内核真实落地并暴露为管理校验接口；真正覆盖安装目录与空闲后重启仍依赖打包安装形态（当前为源码运行，按参考文档必须拒绝推送）；其余未落地项：Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、用量游标不含 agent 会话文件直读与 reported 上行、Counting users（零付费不接外部遥测）。

### 第 198 批（2026-12-22）：Magpie 用量直连与上报（direct/reported 补充账本 + 上报 API）

- **新服务**：新增 `apps/api/src/services/relay-magpie-usage-extras.ts`。`direct` 读取本地采集器追加的 `direct-usage.jsonl`（`RELAY_MAGPIE_DIRECT_USAGE_FILE` 可覆盖并支持逗号/分号多文件，默认与 Relay Library 配置同目录）；`reported` 落盘 `reported-usage.jsonl`（`RELAY_MAGPIE_REPORTED_USAGE_FILE` 可覆盖），目录 0700、文件 0600 追加。两类记录只收脱敏用量元数据（时间/agent/provider/model/tokens/cache/cost/耗时/会话号等），绝不接收对话正文；损坏行跳过不拖垮账本。
- **上报语义**：`POST /v1/magpie/usage/reported` 任意有效网关 Key 可上报，按 `ownerKeyId + ownerUserId` 归属；缺 `model` 返回 400 `usage_model_required`、时间非法返回 400 `usage_time_invalid`；同 Key 同 `id` 重复上报幂等返回已有行（`duplicate:true`），不会重复记账；未传 `time` 用服务器当前时间，未传 `id` 生成 `rep_<uuid>`。
- **账本合并**：`relay-magpie-usage.ts` 的 `UsageRow.origin` 扩展为 `gateway | direct | reported`；读账本时把网关流水与补充账本合并按时间/id 排序；`through` 只统计网关行，`direct` 统计直连+上报行；完整权限 Key 看本租户（列出所有补充行按 `ownerUserId` 隔离），受限 Key 只看 `ownerKeyId` 等于自己的补充行；游标、筛选（`via=direct/reported`）、SSE 增量全部沿用同一合并结果。
- **验证读数**：新增 `apps/api/tests/relay-magpie-usage-extras.test.ts` 6 条（上报校验、行映射、路径覆盖、幂等追加、合并读取/跨用户隔离/受限 Key、through/direct 汇总），`relay-magpie-remote-api-routes.test.ts` 新增 HTTP 注入用例 1 条（上报成功/重复幂等/缺模型 400/无 Key 401），与 `relay-magpie-usage.test.ts` 合计 3 文件 23 条通过；Prettier 6 文件；ESLint 6 文件 0 错 0 告警。
- **边界说明**：直接文件读取发生在 API 服务器，跨电脑直连采集需由各电脑采集器上传同一接口或同步该文件（本次未写独立本机采集器）；`Counting users` 零付费不接外部遥测。其余未落地项：Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、`update-push` 真正覆盖安装与重启。

### 第 199 批（2026-12-22）：用量语义对齐参考文档 + 更新安装形态检测

- **用量口径纠偏（对照参考文档 Usage 小节）**：`/v1/magpie/usage` 汇总只统计经由网关的调用，不再混入会话文件/上报行；`/v1/magpie/usage/requests` 的 `total/by/through/direct` 才覆盖全部匹配行（`through`=网关行，`direct`=会话/上报行），分页、游标与 SSE 沿用合并结果。`origin` 取值对齐为 `gateway | session | reported`（原 `direct` 改为 `session`）；会话行无来源 id 时 `original_ids` 不再编造 `request_id`，只回填源记录确实给出的 `request_id/session_id/native_session_id`；无 Key 的会话行 `callerKey` 落 `none`，与参考文档 `callerKey=none` 语义一致。
- **上报路径对齐**：新增 `POST /v1/magpie/usage/requests`（参考文档规定的 reported 路径），保留 `POST /v1/magpie/usage/reported` 作为兼容别名；两者共用同一校验、归属、幂等落盘处理。
- **安装形态检测**：`relay-magpie-update-verify.ts` 新增 `inspectMagpieUpdateInstall`：识别容器（`KUBERNETES_SERVICE_HOST` / `/.dockerenv` / `/run/.containerenv`）、包管理器（`MAGPIE_PACKAGE_MANAGER` / `MAGPIE_INSTALL_MODE=package`，返回 `manager` 与 `command`）、源码树（向上 6 层发现 `.git` 或 `pnpm-workspace.yaml`，或 `MAGPIE_SOURCE_BUILD=1`）、目录不可写四类拒绝原因，只有发布包且目录可写才 `supported:true`；`/v1/magpie/update` 与 `/update-push` 改为按检测结果如实回答 `why/manager/command`，不再硬编码 `source`。
- **验证读数**：`relay-magpie-usage-extras + relay-magpie-usage + relay-magpie-remote-api-routes + relay-magpie-update-verify` 4 文件 31 条通过（`usage-requests POST` 别名、会话/上报拆分、安装形态五态均有用例）；Prettier 8 文件；ESLint 7 文件 0 错 0 告警。
- **边界说明**：会话/上报行合并在 `/usage/requests` 生效，但 `deleted` 去重（会话行被网关确认已服务后下发删除 id）与跨机会话采集器仍未实现；`update-push` 真实替换安装与空闲后重启仍依赖发布打包形态。其余未落地项：Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）。

### 第 200 批（2026-12-22）：`POST /v1/magpie/usage/requests` 上报契约精确对齐参考文档

- **参考契约**：参考文档 Usage 小节规定上报入口为 `POST /v1/magpie/usage/requests`，`Content-Type: application/json`，请求体为单条记录或最多 5000 条的数组（≤32MiB）；必填 `t`（RFC 3339）/`agent`/`provider`/`model`/`rid`；`t` 不得早于 `2000-01-01T00:00:00Z`、不得晚于当前时间 1 小时；任一记录非法整批 400 并指名记录索引与字段（`error.index`/`error.param`，消息形如 `record 3: in: must not be negative`），整批不写入；重复 `rid`（跨 Key、重启后仍生效）跳过并计入 `skipped`；成功返回 `{accepted,skipped,records:[{index,rid,status}]}`。
- **服务实现**：`relay-magpie-usage-extras.ts` 新增 `REPORTED_USAGE_MAX_BATCH=5000`、`MagpieUsageRecordError`、`appendReportedUsageBatchForCaller`。`normalizeReportedUsageInput` 改为先校验 `t/agent/provider/model/rid` 与时间范围，再校验 `in/out/cache_read/cache_write/cache_write_1h/reasoning/ms/ttft_ms/first_text_ms/flow_ms/cost` 非负（`first_text_ms` 介于 `ttft_ms` 与 `ms`，`flow_ms ≤ ms×10/8`）；保存 `req`/`served`/`providerAccount`（落 `account`）/`providerKeyName`/`effort`/`session`/`err`/`status`，上报行带 `source:"reported"`，`original_ids.request_id` 取 `rid`，保留 `/usage/reported` 兼容单条与 `id` 旧别名。批量先整批校验、再一次性追加新行，未通过时不创建/不写入文件。
- **路由与查询**：`v1-magpie-remote.ts` 的 `POST /v1/magpie/usage/requests`（并保留 `/usage/reported` 别名）配置 32MiB `bodyLimit`，成功直接返回 `{accepted,skipped,records}`，错误返回 `{code:400,error:{code:'usage_record_invalid',message,index,param},errorCode,message}`。`GET /v1/magpie/usage/requests` 返回结构新增 `reported:{requests,tokens}` 总量，`through` 只计网关、`direct` 计会话+上报。
- **验证读数**：`relay-magpie-usage-extras.test.ts` 扩为 9 条（必填字段/时间越界/负数 index+param 精确消息、全字段落账、批量幂等与跨 Key 去重、整批原子拒绝且不写盘、>5000 拒绝、兼容单条入口、合并读取隔离、through/direct 拆分）；`relay-magpie-remote-api-routes.test.ts` 上报 HTTP 用例覆盖单条、数组同批去重、重启后重复、落盘字段、`reported` 汇总回显、非法 400 结构、数组原子拒绝与无 Key 401。`usage-extras + remote-api-routes + usage` 3 文件 26 条通过；Prettier 5 文件、ESLint 5 文件 0 错 0 告警。
- **边界说明**：本批把上报契约与查询汇总对齐到参考文档；跨电脑本机会话采集器与 `deleted` 去重（会话行被网关确认已服务后下发删除 id）以及本地 Agent 会话文件读取尚未实现；其余未落地项：Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启（源码运行按参考必须拒绝）。

### 第 201 批（2026-12-22）：本地 Agent 会话用量读取（Claude Code / Codex / Pi / Oh My Pi / Gemini CLI）+ 管理采集接口

- **参考范围**：参考文档「Supported clients and formats」列出 Codex JSONL rollouts、Pi/Oh My Pi v3 JSONL、Claude Code/Cowork `projects/**/*.jsonl`、OpenCode SQLite 与 Gemini CLI `tmp/*/chats/session-*.json[l]`；本批落地除 OpenCode SQLite 外的 5 类只读会话解析，严格只提取用量元数据（模型、输入/输出/缓存/推理令牌、时间、会话号），不读取或导出提示词、回复正文、目录、凭据或账号名。
- **新服务**：新增 `apps/api/src/services/relay-magpie-local-sessions.ts`：
  - `parseClaudeTranscript`：读取 assistant 消息 `message.usage`，映射 `input_tokens/output_tokens/cache_read_input_tokens/cache_creation_input_tokens`，同一 `message.id/requestId/uuid` 去重，跳过 `<synthetic>` 与 `isApiErrorMessage` 标 500；
  - `parseCodexRollout`：跟踪 `session_meta`/`turn_context` 的会话、模型、Provider，读取 `event_msg.token_count` 的 `last_token_usage` 与 `total_token_usage`（累计按差值计算），兼容 `token_usage_record`；
  - `parsePiTranscript`：读取 Pi / Oh My Pi v3 JSONL 的 assistant `message.usage` 与 `model_usage` 事件，支持 `input/output/cacheRead/cacheWrite/reasoning`；
  - `parseGeminiSession`：解析 `session-*.json[l]` 的 `messages[].tokens`（input/output/cached/thoughts）与模型继承；
  - `collectLocalSessionUsage`：各存储最多取最近 200 个文件、总读取预算 8 MiB、单文件上限 32 MiB，按稳定 rid（`ls_` + 路径 + 事件键哈希）去重后追加到 `direct-usage.jsonl`（可由 `RELAY_MAGPIE_DIRECT_USAGE_FILE` 覆盖），默认根目录支持 `MAGPIE_*_SESSIONS_DIR` / `CLAUDE_CONFIG_DIR` / `CODEX_HOME` 覆盖，返回 `scannedFiles/parsed/added/skipped/skippedLines/byAgent/limited/writtenTo`。
- **管理接口**：`v1-magpie-admin.ts` 新增 `POST /v1/magpie/admin/usage/collect-sessions`（管理 Key + 仅本机 + no-store），把当前管理账号作为 `ownerUserId/ownerKeyId` 归属写入会话行，响应只返回计数与 `wrote`，不泄露绝对路径或正文。
- **验证读数**：新增 `relay-magpie-local-sessions.test.ts` 6 条（Claude 去重/跳过损坏与 synthetic、Codex 差值/兼容事件、Pi 与 Oh My Pi、Gemini tokens、端到端采集+重复扫描+账本读取、预算不足显式 limited）；`relay-magpie-admin.test.ts` 新增 HTTP 用例 1 条（扫描落盘、脱敏不含正文、归属管理账号、重复扫描 0 新增）。`local-sessions + admin` 2 文件 19 条通过；Prettier 4 文件、ESLint 4 文件 0 错 0 告警；新文件已注入溯源水印。
- **边界说明**：OpenCode SQLite（V1/V2 只读连接与 WAL 增量）尚未实现；采集当前由管理接口手动触发，尚未加入每 2 秒常驻轮询；参考文档中的会话追踪（trace/span 去重、deleted 下发、请求/响应正文导出开关）仍未实现；其余未落地项：Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启。

### 第 202 批（2026-12-22）：OpenCode SQLite V1/V2 与 legacy JSON 本地会话读取

- **补齐最后一个参考支持的客户端存储**：参考文档 Supported clients 列出 OpenCode SQLite V1/V2（`message`/`part` 或 `session_message`）与 legacy JSON 存储。`relay-magpie-local-sessions.ts` 新增：
  - `parseOpenCodeSqlite(dbPath)`：通过 Node 内置 `node:sqlite` 以 `{ readOnly: true }` 打开数据库（自动可见 WAL 已提交内容），从 `sqlite_master` 发现 `message` 与 `session_message` 表，`PRAGMA table_info` 读取列，按 rowid 倒序取最多 5000 行；解析 `data` JSON（>8 MiB 跳过）或行内字段，识别 assistant/model 角色，映射 `tokens.input/output/reasoning/cache.read/write`（兼容 `cacheRead/cacheWrite` 与 `input_tokens` 等别名），`time.completed/created/updated` 兼容秒/毫秒，`error` 存在时标 500，按消息 id 去重；SQLite 不可用、文件不存在或打开失败时显式返回 `unavailable/error`，不冒充成功。
  - `parseOpenCodeLegacyDir(dir)`：读取 `storage/message/**/*.json`（最多最近 200 个、单文件 ≤8 MiB），逐文件映射为同一用量行。
  - `defaultOpenCodeDbPaths` / `defaultOpenCodeLegacyDirs`：支持 `MAGPIE_OPENCODE_DB_PATH` / `MAGPIE_OPENCODE_LEGACY_DIR`、`OPENCODE_DATA_DIR`、`XDG_DATA_HOME`、Windows `LOCALAPPDATA/APPDATA`、macOS 应用支持目录与 `~/.opencode`；`collectLocalSessionUsage` 新增 `opencodeDbPaths/opencodeLegacyDirs` 选项，把 SQLite 与 legacy 行统一按稳定 rid 去重后追加 `direct-usage.jsonl`。
- **验证读数**：`relay-magpie-local-sessions.test.ts` 新增 2 条（SQLite V1+V2 混合表、令牌/缓存/推理/错误状态/坏行跳过；legacy JSON 解析与 SQLite+legacy 采集去重），扩至 8 条；`relay-magpie-admin.test.ts` 管理采集用例补 OpenCode 环境隔离。`local-sessions + admin` 2 文件 21 条通过；Prettier 3 文件、ESLint 3 文件 0 错 0 告警。
- **边界说明**：OpenCode V1 `part` 表仅用于正文/工具时间推导，本批只读取 assistant message 用量，不解析工具轮次与正文；采集仍由管理接口手动触发，每 2 秒常驻轮询、会话追踪 trace/span 去重与 `deleted` 下发仍未实现；其余未落地项：Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启。

### 第 203 批（2026-12-22）：路由实时事件 `GET /v1/magpie/route-events/snapshot` 与 SSE 流

- **参考范围**：参考文档第 3748–3763 行，显示端用的实时路由事件：快照返回 `cursor`、`active`、`routes`（当前进行中的请求）；`GET /v1/magpie/route-events?after=<cursor>` 用服务器推送事件（SSE）推每个变化，一条 `route` 事件一条变化，`id` 为游标，`kind` 为变化类型，`route` 为当前请求（`id,time,agent,provider,model,attempt,fallback,phase,status,failed,ms,ttft_ms`）。显示端按 `id` 替换请求，`phase` 为 `done`/`dropped` 时删除；`409 snapshot_required`、`event: reset`、服务重启或断连都重新取快照。不得含会话、账号、Key、目录、提示词、回复或错误文本；权限同 `/v1/magpie/usage`（本机或网关 Key，受限/held Key 拒绝）。
- **新服务**：新增 `apps/api/src/services/relay-magpie-route-events.ts`：进程内维护最多 1000 条变化历史、在途路由表与递增游标；`recordGatewayRouteStart/Update/End` 产生 `started/updated/done/dropped` 变化并通知订阅者；`snapshotMagpieRouteEvents` 返回在途请求（按开始时间升序）与游标；`getMagpieRouteEventsAfter(after)` 对缺失/非法/未来/超出保留窗口的游标返回 `{ok:false,reason:'snapshot_required'}`，合法则返回之后的变化；`subscribeMagpieRouteEvents` 实时订阅；`resetMagpieRouteEventsForTest` 测试重置。新文件已注入溯源水印。
- **转发器接线**：`relay-magpie-concurrency.ts` 的 `beginGatewayRequest/updateGatewayRequest/endGatewayRequest` 同步驱动路由事件（开始登记 `phase`、更新 Provider/模型/阶段、结束时回填 `status/failed/ttft_ms/dropped/attempt/fallback`）；`relay-upstream-forwarder.ts` 的 `forwardToChannel` 最外层（路由组嵌套只由最外层登记）记录结果 HTTP 状态、失败标记、空结果标记 `dropped` 与异常失败，结束时写入最终事件；`relay-magpie-route-events.ts` 绝不写入会话、账号、Key 与错误文本。
- **路由**：`v1-magpie-remote.ts` 新增 `GET /v1/magpie/route-events/snapshot` 与 `GET /v1/magpie/route-events`，均走 `requireApiKeyAuth` + 完整权限校验（受限/held Key 拒绝）；SSE 返回 `text/event-stream; charset=utf-8`、`no-cache, no-store`、关闭代理缓冲，先回放 `after` 之后的历史变化再推送实时变化，带 15 秒心跳；`once=1` 回放后结束（供测试/一次性拉取）；游标不可续读返回 HTTP 409 `snapshot_required`；无 Key 返回 401。
- **验证读数**：新增 `relay-magpie-route-events.test.ts` 4 条（生命周期/快照/不含敏感字段、游标校验与 1000 条历史边界、订阅退订、并发登记自动驱动）；`relay-magpie-remote-api-routes.test.ts` 新增 route-events HTTP 用例（空快照、在途快照、缺 `after`/非法/未来游标 409、`after=0&once=1` SSE 回放含 `event: route`/`id: 2`/`kind:done`/`status:200`/`ttft_ms:42`、受限 Key 403、匿名 401）。`route-events + remote-api-routes` 2 文件 17 条通过；远端服务/路由/转发器相关 4 个测试文件 81 条通过（另 `relay-account-forwarder.test.ts` 当前受共享工作树他方对 `relay-account-forwarder.ts`/`relay-account-shared-state.ts` 的未提交改动影响，账号级并发闸用例失败，与本批无关，未纳入本批提交）。Prettier 6 文件、ESLint 6 文件 0 错 0 告警（转发器 3 条 `no-console` 为存量警告）。
- **边界说明**：`event: reset` 主动下发未单独构造（断连/重启/游标溢出均已通过 409 `snapshot_required` 或断连触发重新取快照）；`snapshot.routes` 与 `active` 当前同为在途镜像。会话追踪（trace/span、`deleted` 去重下发、请求/响应正文导出开关）、本地会话每 2 秒常驻轮询、用量行附加字段 `usage_unknown/asked_effort/upstream_status/request_type`、Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 204 批（2026-12-22）：网关用量行四个附加字段（`usage_unknown` / `asked_effort` / `upstream_status` / `request_type`）

- **参考范围**：参考文档第 3708–3728 行：网关服务的调用行可再说明四件事，均只在有话说时输出，旧行缺省不补：`usage_unknown: true`（上游应答状态 <400 但未回用量，in/out/cache 记 0 不是免费）、`asked_effort`（请求体原本要的推理强度，在路由组/模型档位改写前，按其 API 原词保留）、`upstream_status`（供应商最后一次尝试的 HTTP 状态，可不同于网关答客户端的 `status`）、`request_type`（`stream` / `sync`，客户端是否要求流式）。
- **用量行与映射**：`relay-magpie-usage.ts` 的 `UsageRow` 新增四个可选字段；`mapCallLogToUsageRow` 从调用日志元数据解析并仅在有效时输出：
  - `usage_unknown` 识别 `usage_unknown/usageUnknown/no_usage/noUsage`；
  - `asked_effort` 识别 `asked_effort/askedEffort/requested_reasoning_effort/requestedReasoningEffort/reasoning_effort`、嵌套 `reasoning.effort/level` 与 `output_config.effort/level`，以及 `thinking_budget/thinkingBudget` 按 ≤2048→low、≤8192→medium、其余→high 取最近档；
  - `upstream_status` 取元数据 `upstream_status/upstreamStatus/upstream_http_status/upstreamHttpStatus`，仅保留 100–599 的整数，非法值不输出；
  - `request_type` 取 `request_type/requestType/stream_mode`、布尔或字符串 `stream/streaming/streamed`、以及 `callType=stream/sync/non-stream/nonstream` 之一，统一输出 `stream` 或 `sync`。
- **扩展账本行**：`relay-magpie-usage-extras.ts` 的 `storedExtraRecordToUsageRow` 同步保留 raw 里的四个字段（`usage_unknown` 布尔真、`asked_effort` 字符串、`upstream_status` 100–599 整数、`request_type` 仅 `stream/sync`），供后续会话/上报扩展行透传。
- **验证读数**：`relay-magpie-usage.test.ts` 新增 1 条（四字段平铺解析、嵌套 `output_config.effort` + 布尔 stream、`thinkingBudget` 映射 medium、缺省字段不出现、非法 upstream_status 999 与 stream `'1'` 不输出）；`relay-magpie-usage-extras.test.ts` 新增 1 条（raw 四字段保留与非法值丢弃）。`usage + usage-extras + remote-api-routes` 3 文件 29 条通过；Prettier 4 文件、ESLint 4 文件 0 错 0 告警。
- **边界说明**：本批完成用量行与扩展账本的解析/输出；网关业务路由写调用日志时把 `asked_effort/upstream_status/request_type/usage_unknown` 写入 metadata 的生产侧接线尚未全部接入（当前按调用日志既有 metadata 键读取）。会话追踪（trace/span、`deleted` 去重下发、请求/响应正文导出开关）、本地会话每 2 秒常驻轮询、Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 205 批（2026-12-22）：本地会话用量每 2 秒常驻轮询 + 文件头缓存 + 管理状态接口

- **参考范围**：参考文档第 5380–5400 行说明 Magpie 每 2 秒从本机会话存储读取新事件、轮询复用路径/大小/mtime 文件头、SQLite 未变化存储跳过读取。本批把第 201/202 批的手动采集器升级为常驻轮询。
- **本地会话增量读**：`relay-magpie-local-sessions.ts` 新增 `skipUnchanged` 选项与模块级文件头缓存（键 = 绝对路径，值 = `mtimeMs:size`；SQLite 键为 `sqlite:<路径>`，同时组合 db/`-wal`/`-shm` 的 mtime 与大小）；轮询时未变化 JSONL/SQLite 计数 `unchanged` 并跳过读取，变化文件重读后按稳定 rid 去重；采集结果新增 `unchanged` 字段，OpenCode SQLite 不可用/打开失败时不写入缓存以便下轮重试；新增 `resetLocalSessionFileCacheForTest`。
- **常驻轮询服务**：新增 `relay-magpie-local-session-poller.ts`（已注入水印）：默认间隔 2000ms（`MAGPIE_LOCAL_SESSION_POLL_MS` 可覆盖、下限 500ms），`ENABLE_MAGPIE_LOCAL_SESSION_POLLER=false` 可禁用；采用上一轮结束后的递归定时器避免重叠，同步采集异常被捕获记入 `failures/lastError` 且继续下一轮；状态字段含 `enabled/running/intervalMs/runs/failures/lastRunAt/lastAdded/lastScannedFiles/lastUnchanged/lastError/totalAdded`；导出 `startMagpieLocalSessionPoller/stopMagpieLocalSessionPoller/getMagpieLocalSessionPollerStatus/runMagpieLocalSessionPollOnce/resetMagpieLocalSessionPollerForTest`。
- **启动接线与管理接口**：`index.ts` 在 Magpie 每日预热调度器后启动常驻轮询，停机阶段 `stopMagpieLocalSessionPoller` 对称释放；`POST /v1/magpie/admin/usage/collect-sessions` 响应补 `unchanged`；新增 `GET /v1/magpie/admin/usage/session-poller`（管理 Key + 仅本机 + `no-store`）只返回计数状态，不返回路径/正文。
- **验证读数**：新增 `relay-magpie-local-session-poller.test.ts` 2 条（首轮读取/未变跳过/追加后仅重读变化文件；默认 2000ms、禁用开关、常驻运行状态与停止）；`relay-magpie-admin.test.ts` 采集响应补 `unchanged: 0` 并验证轮询状态接口 no-store；`local-sessions + local-session-poller + admin` 3 文件 23 条通过；Prettier 7 文件、ESLint 6 文件 0 错 0 告警；新文件已注入溯源水印。
- **边界说明**：当前 JSONL 变化文件按整文件重读（未做字节偏移增量），OpenCode legacy JSON 目录未纳入文件头缓存；会话追踪（trace/span、`deleted` 去重下发、请求/响应正文导出开关）、Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 206 批（2026-12-22）：Qwen Code 1.x settings.json 双形态接入（providers.magpie / 0.x modelProviders.openai）

- **参考范围**：参考文档第 139 行 Qwen Code 行：1.x 由已安装 CLI 版本或文件里的 `providers` 判定，写 `providers.magpie` 成员（`baseUrl`、`apiKey`、`model`、`models[]`），`models[]` 目录条目带 `model`、`displayName`、`contextWindow` 与 `capabilities.vision/thinking`；`model.name` 写 `magpie/<wire id>`，`security.auth.selectedType` 写 `openai`；0.x 写 `modelProviders.openai` 条目与 `env.MAGPIE_QWEN_API_KEY`，裸 wire id；1.x 读到旧 0.x 的 magpie 自身接线时下一次同步改写并清理；用户手写能力字段保留。
- **脚本实现**：`scripts/lib/relay-agent-config/agents.mjs` 新增 `qwenConfigDir`、`qwenCliMajorVersion`（支持 `IHUI_QWEN_CLI_VERSION` 覆盖与 `IHUI_QWEN_BIN`/`qwen --version` 探测，`windowsHide: true`）、`qwenSettingsHasProviders`、`qwenIsV1`；`resolveConfigPath` 对 Qwen Code 按 1.x/已有 settings.json 返回 `settings.json`，否则保留旧 `.env`；新增 `applyQwen1xSettings`、`applyQwen0xSettings`、`applyQwenAgent` 双形态入口。1.x 写入 `providers.magpie`（保留其它 provider 与已有模型条目，保留手写 `displayName/contextWindow/capabilities`，`provider.model` 为裸 wire id），`model.name=magpie/<wire id>` 并删除 `model.baseUrl`，清掉 `modelProviders.openai` 中 `envKey=MAGPIE_QWEN_API_KEY` 的旧条目及值为当前 Key 的 `env.MAGPIE_QWEN_API_KEY`；0.x 保留 `.env` 三个 `OPENAI_*` 键并同步 `settings.json` 的 `modelProviders.openai`、`env.MAGPIE_QWEN_API_KEY`、`model.name`、`security.auth.selectedType=openai`，`parseQwenSettingsFields` 同时能解析 1.x/0.x settings.json。
- **测试与验证读数**：`scripts/tests/relay-agent-config.test.mjs` 既有 Qwen 0.x 用例补充 settings.json 形态断言并固定 `IHUI_QWEN_CLI_VERSION=0.12.0`，新增 1 条 Qwen 1.x 用例（保留用户 provider、手写 capabilities、清理 0.x 遗留、`model.name` 前缀、dry-run 不写盘、幂等、Key 只回掩码、无 CLI 版本时按 `providers` 判定）；全文件 124 条通过；`relay-agent-config-wsl.test.mjs` 4 条通过；`relay-library-subagents.test.mjs + relay-library.test.mjs` 10 条通过。Prettier 检查通过；ESLint 新增代码 0 错（`agents.mjs` 存量 76 条历史告警与本次改动无关，改动区域外）。双远端同步见提交记录。
- **边界说明**：本仓库只写入选定模型单条目录条目（未写完整模型目录与自动能力推断；已有手写 capabilities 原样保留），0.x `.env` 为兼容旧版保留；`dropLegacy` 未删除未由本仓库写过的 `context.autoCompactThreshold`；会话追踪（trace/span、`deleted` 去重下发、请求/响应正文导出开关）、调用日志四附加字段的生产侧 metadata 接线、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 207 批（2026-12-22）：调用日志四附加字段生产侧接线（chat / messages / responses）

- **参考范围**：参考文档第 3708–3728 行：`asked_effort` 为请求体在路由组/模型档位改写前原本要的推理强度、按其 API 原词保留；`request_type` 区分 `stream`/`sync`；`upstream_status` 为供应商最后一次尝试的 HTTP 状态；`usage_unknown:true` 表示上游应答状态 <400 但未回用量（token 记 0 不等于免费）。四项均只在有值时输出，旧行缺省不补。
- **提取助手**：`apps/api/src/services/relay-magpie-usage.ts` 新增导出 `deriveGatewayUsageMetadata(bodyRaw, { stream?, upstreamStatus?, usageUnknown? })`：复用 `metaAskedEffort`/`metaRequestType`，支持 `reasoning_effort`、`reasoning.effort/level`、`output_config.effort/level`、`thinking_budget/thinkingBudget`、`thinking.budget_tokens/budgetTokens`（≤2048→low、≤8192→medium、其余→high），`request_type` 显式按流式布尔判定，`upstream_status` 仅接受 100–599 整数，`usage_unknown` 仅显式 `true` 时写入，缺省不写键。
- **生产接线（三种对话协议全部写入调用日志 metadata）**：
  - `apps/api/src/routes/v1-public.ts`（`/v1/chat/completions` 与 `/v1/completions` 共用核）：流式中断、渠道流成功、回退流成功、缓存命中、非流失败、`data.error`、非流成功、catch 共 8 类写入点全部接入；渠道流成功补 `upstream_status=stats.httpStatus`，无流错误且 prompt/completion token 均为 0 且无 credits 时标 `usage_unknown:true`；流式中断拿到 stats 时补上游状态；非流成功在 `usedChannel` 时补 `upstream_status=resp.status` 且无 `rawUsage` 时标 `usage_unknown`；渠道拒绝补 `channelRejection.status`；回退流补 `upstreamHttpStatus`，成功且未返回 usage 时标 `usage_unknown`。
  - `apps/api/src/routes/v1-messages.ts`（Anthropic Messages）：流式记录补 `upstream_status=upstreamHttpStatus`，成功且无 prompt/completion usage 时标 `usage_unknown`；非流成功补 `upstream_status=resp.status`，无 `data.usage.prompt_tokens/completion_tokens` 时标 `usage_unknown`；两处非流失败与 catch 均带请求侧字段。
  - `apps/api/src/routes/v1-responses.ts`（OpenAI Responses / Codex）：与 Messages 同口径接入流式成功/失败、非流成功/失败、`data.error`、catch；非流成功补 `upstream_status=finalUpstreamStatus || 200`，无 usage 时标 `usage_unknown`。
- **验证读数**：`apps/api/tests/relay-magpie-usage.test.ts` 新增 1 条（4 种 effort 来源、stream/sync、`thinking.budget_tokens` 映射 medium、非法 upstream_status 999 丢弃、null 输入返回空）；`relay-magpie-usage + v1-messages` 2 文件 30 条通过；干净重建的 3 个路由文件与 service/test 共 5 文件 ESLint 0 错 0 告警。提交时将共享工作树中他人未提交的格式/隐私元信息改动与 `safeInt` 漂移剥离，只提交本批最小差异。
- **边界说明**：本批覆盖核心对话三协议（chat/completions/messages/responses）；重排、语音、批处理、MCP 网关等辅助端点未接入四字段推导；`upstream_status` 仅在拿到真实供应商 HTTP 响应/流统计或渠道拒绝状态时写入，上游无响应（连接失败）与 ai-service 自身错误不虚构供应商状态；`usage_unknown` 仅在成功响应缺 usage 元数据或流内无任何 token/credits 时标记，已有字符估算回退的不重复标。会话追踪（trace/span、`deleted` 去重下发、请求/响应正文导出开关）、Agent 版本检测更新、Trae 桌面探针 `checkin_trae_web_login_probe`、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 208 批（2026-12-22）：OTLP 导出与 Magpie 行为对齐（资源属性 / 设置校验 / Langfuse 预设 / span 属性 / 重试）

- **参考范围**：参考文档第 5238–5366 行与 Magpie 源码 `internal/otlp/*`、`internal/settings/otel.go`：`OTEL_RESOURCE_ATTRIBUTES` 严格解码与整条失效回落、`OTEL_SERVICE_NAME` 覆盖；endpoint/请求头校验；Langfuse 预设 endpoint/Authorization/版本头与首次配置语义；span 属性（`magpie.gateway_key.name`、`gen_ai.agent.name` 仅注册 Agent、`gen_ai.response.model`、缓存/推理 token、`magpie.ttft_ms`、`error.type`、`route.id/requested_model/reasoning_effort`、`langfuse.observation.cost_details`、`traceparent`）；SSE 正文抽文本；导出重试/Retry-After/partialSuccess/设置变更丢队列。
- **设置与资源**：`relay-otel-export-service.ts` 新增并导出 `parseOtelResourceAttributes` / `resolveOtelResourceAttributes`（逗号分隔、键值 trim 后 `decodeURIComponent` 保留 `+`、重复键后者覆盖；缺 `=`/空键/空条目/坏转义/非 UTF-8 任一非法即整串丢弃并回落默认 `service.name`；非空 `OTEL_SERVICE_NAME` 最后覆盖；输出资源属性按 key 排序）；`validateOtelEndpoint`（http/https + 主机名，拒绝凭据/查询串/片段）与 `validateOtelHeaderString`（合法头名、禁 `Content-Type/Content-Length/Host`、控制字符与坏百分号编码；保存/环境入口严格拒绝，`parseOtelHeaders` 读取保持容错）；启用导出时 endpoint 必填。
- **Langfuse 预设**：新增 `applyLangfuseOtelPreset`（纯函数）与 `saveLangfuseOtelPreset`：endpoint 规范为 `<host>/api/public/otel`，Authorization 写 `Basic base64(public:secret)`；首次设置（原 endpoint 不是 Langfuse）补 `x-langfuse-ingestion-version: 4`、记 `metrics=false`、`enabled=true`，保留 sessions/bodies 等原有开关；后续改 Key/主机保留其它请求头、指标与导出选择；切自其它 collector 时保留其留下的其它头。管理 API `apps/api/src/routes/admin/relay-observability.ts` 新增 `POST /api/admin/relay/observability/langfuse-preset`（requireAdmin，strict `{host, publicKey, secretKey}`）。
- **span 与正文**：trace 属性新增 `gen_ai.provider.name`、`magpie.agent`、`magpie.gateway_key.name`（只写名称）、`gen_ai.agent.name`（仅内置/插件注册 Agent，排除 `magpie`/library 标签）、`gen_ai.response.model`、`magpie.route.id`、`magpie.requested_model`、`magpie.reasoning_effort`、`http.response.status_code`、`error.type`（≥400 用状态码，否则 `stream_error`）、`gen_ai.usage.cache_read.input_tokens`/`cache_creation.input_tokens`/`reasoning.output_tokens`、`magpie.ttft_ms`、`langfuse.observation.cost_details`（调用方提供 input/output/total 时输出 JSON）；`gen_ai.usage.input_tokens` 按 Magpie 口径 = prompt + cache read + cache create；`langfuse.observation.type=generation` 对所有生成 span 恒定写入；`bodies` 开启时 `ihui.response.body` 保留原文，`langfuse.observation.output` 对 SSE 抽取可见 delta 文本（Chat `choices[].delta.content`、Responses `response.output_text.delta`、Anthropic `content_block_delta.delta.text`）；解析 W3C `traceparent`（version 00，非零 trace/span）复用调用方 traceId 并写 `parentSpanId`。
- **计费接线**：`relay-billing-service.ts` 的 `recordCallInternal` 在网关模式非失败且价格来源非 unavailable 时生成 `otelCostDetails`（账本分→元，input 含 cache read/write，output，total），`recordCall` 捕获时透传 `costDetails`、`ttftMs`、`servedModel`、`agent`、`gatewayKeyName`、`routeId`、`requestedModel`、`requestedEffort`、`reasoningTokens`、`traceparent`（来自调用 metadata 的既有显式键）。
- **导出器**：`postOtlpJson` 对网络错误与 HTTP 429/502/503/504 最多重试 3 次（指数退避封顶 5s），`Retry-After` 支持秒数与 HTTP 日期并解析封顶 60s（`parseRetryAfterMs`），200 响应解析 `partialSuccess.rejectedSpans/rejectedDataPoints` 累计至 `stats.partialRejected` 不判整批失败；队列记录入队时 settings（endpoint/headers/metrics）指纹，捕获或刷新时设置变化则丢弃旧队列记录绝不向新目标发送。
- **验证读数**：`relay-otel-export-service.test.ts` 新增 6 条（资源属性严格解析与回落、endpoint/header 严格校验、Langfuse 预设首次/后续/保存、span 新属性与 traceparent/cost_details、SSE 抽文本、重试/partialSuccess/设置变化丢队列）共 13 条通过；`relay-billing-service.test.ts + relay-billing-cache.test.ts` 2 文件 45 条通过；4 文件 ESLint 0 错 0 告警。
- **边界说明**：metrics 仍为既有 `ihui.relay.*` 四个自定义指标，尚未同发 OTel semconv 的 `gen_ai.client.operation.duration` / `gen_ai.client.token.usage`；`langfuse.observation.cost_details` 数值按网关账本人民币元（分/100）写入，未做汇率折算美元；`gateway_key_name`、`agent`、`route.id` 等依赖调用日志 metadata 显式键，API Key 名称与全路由 traceparent 入口透传尚未铺开；轨迹的父/子尝试 span、Langfuse 预设 Web 管理端控件、独立 metrics 维度、会话 trace/span 导出与 `deleted` 去重下发仍未落地；Trae 桌面探针、Counting users（零付费不接外部遥测）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 209 批（2026-12-22）：OTLP metrics 同发 OTel GenAI semconv 指标

- **参考范围**：Magpie `internal/otlp/otel_wire.go` 的 metrics 构造：每条账本行同时累计 `gen_ai.client.operation.duration`（单位 `s`，边界 `0.01/0.02/0.04/0.08/0.16/0.32/0.64/1.28/2.56/5.12/10.24/20.48/40.96/81.92`）和 `gen_ai.client.token.usage`（单位 `{token}`，边界 `1/4/16/64/256/1024/4096/16384/65536/262144/1048576`，按 `gen_ai.token.type=input/output` 拆点，input 含 cache read/write）；指标属性为 `gen_ai.operation.name`、`gen_ai.provider.name`、`gen_ai.request.model`、`magpie.agent`，网关 Key 名称、served model、失败时 `error.type` 按记录附加。
- **实现**：`relay-otel-export-service.ts` 的 `buildOtlpMetricsPayload` 保留既有 4 个 `ihui.relay.*` 指标（兼容旧仪表盘）并追加 `gen_ai.client.operation.duration` 与 `gen_ai.client.token.usage` 两个直方图；`metricBaseAttrs` 与 `histogramDataPoint` 统一属性与桶计数构造，`k` 同组记录聚合为单个数据点，失败记录 `error.type` 在 HTTP 状态 ≥400 时写状态码字符串否则 `stream_error`，token 直方图在每个分组上拆 `gen_ai.token.type=input` 与 `output` 两个数据点。
- **验证读数**：`relay-otel-export-service.test.ts` 既有 metrics 用例补充 6 个指标名断言、`unit=s/{token}`、duration 成功组 `count=2/sum≈60.12`、失败组 `error.type=stream_error`、explicitBounds 与 token input 组 `count=2/sum=24` 及 output 点存在；单文件 13 条通过；2 文件 ESLint 0 错 0 告警。
- **边界说明**：自定义 `ihui.relay.*` 指标保留用于兼容，尚未移除；duration 直方图按记录 `latencyMs/1000` 聚合，未把 TTFT 拆为独立直方图；父/子尝试 span、Langfuse 预设 Web 管理端控件、会话 trace/span 导出与 `deleted` 去重下发、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 210 批（2026-12-22）：入站 traceparent 自动接入与首文本/首推理耗时属性

- **参考范围**：参考文档第 5300–5308 行与 Magpie `internal/otlp/otel_wire.go`：合法入站 W3C version-00 `traceparent` 将网关 span 接到调用方 trace；magpie 记录首个文本/首个推理耗时与推理隐藏标记，对应 `magpie.first_text_ms`、`magpie.first_reasoning_ms`、`magpie.reasoning_hidden`。
- **实现**：`relay-otel-export-service.ts` 新增导出 `inboundTraceparentFromHeaders`（支持单值/数组请求头，校验 version-00 与非零 trace/span，非法直接忽略），`RelayOtelCapture` 增加 `firstTextMs/firstReasoningMs/reasoningHidden`，span 属性补 `magpie.first_text_ms`、`magpie.first_reasoning_ms`（>0 时写入，取整）与 `magpie.reasoning_hidden=1`。`relay-billing-service.ts` 的 `recordCall` 捕获块在 metadata 未显式给 `traceparent` 时，自动从当前请求 ALS 的 `request.headers.traceparent` 取合法值；同时从 metadata 透传 `first_text_ms/firstTextMs`、`first_reasoning_ms/firstReasoningMs`、`reasoning_hidden/reasoningHidden`。
- **验证读数**：`relay-otel-export-service.test.ts` 既有 trace 用例补充 `inboundTraceparentFromHeaders`（合法/非法/缺失）与三个新属性断言；单文件 13 条通过；OTLP service/test 2 文件 ESLint 0 错 0 告警；干净重建的计费 blob 过 ESLint `--stdin` 校验。
- **边界说明**：`first_text_ms/first_reasoning_ms/reasoning_hidden` 依赖上游调用方在 metadata 写入，三协议路由尚未逐点产出首文本/首推理时间；父/子尝试 span、Langfuse 预设 Web 管理端控件、会话 trace/span 导出与 `deleted` 去重下发、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 211 批（2026-12-22）：同 routeId 共享确定性 traceId 与 span flags

- **参考范围**：Magpie `internal/otlp/otel_wire.go` traces 构造：同一 `RouteID` 的多次尝试用「8 字节进程盐 + 8 字节大端路由 ID」生成同一 traceId；span 显式带 `flags: 1`。
- **实现**：`relay-otel-export-service.ts` 新增模块级 8 字节随机盐与导出 `traceIdForRoute(routeId)`；`buildOtlpTracePayload` 在无合法入站 `traceparent` 且记录带正数 `routeId` 时使用确定性 traceId，否则沿用 `traceId`/随机值；span 顶层统一写 `flags: 1`。
- **验证读数**：`relay-otel-export-service.test.ts` 新增 1 条（同 routeId 两次尝试 traceId 相同、spanId 不同、不同 routeId traceId 不同、flags=1），单文件 14 条通过；2 文件 ESLint 0 错 0 告警。
- **边界说明**：仅完成 traceId 共享与 flags；父请求 span 与每次尝试的子 span 仍待从转发器尝试历史接入；Langfuse 预设 Web 管理端控件、会话 trace/span 导出与 `deleted` 去重下发、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 212 批（2026-12-22）：父请求 span 与路由尝试子 span 瀑布接入

- **参考范围**：Magpie OTLP 会话/请求追踪：一次用户请求一个父 span（`gateway <model>`、kind=2、`langfuse.observation.type=span`），每次上游候选尝试一个 generation 子 span，失败/跳过尝试同样入图。
- **实现**：`relay-otel-export-service.ts` 新增 `RelayOtelAttempt` 与 `RelayOtelCapture.attempts`；`buildOtlpTracePayload` 有尝试历史时生成父请求 span 和按时间顺序排列的 generation 子 span（`parentSpanId` 指向父 span、共享 traceId、`magpie.attempt.index/status/wait_ms`、`http.response.status_code`、`error.type/error.message`、失败 status code=2）。`relay-upstream-forwarder.ts` 新增 `RelayForwardAttempt`，候选循环记录成功、非 2xx 失败、网络/超时异常、插件跳过与 provider 冷却跳过，并随成功/失败结果返回 `attempts`。计费 `recordCall` 从 metadata `otel_attempts/otelAttempts` 读取快照并传入 OTLP；`v1-public` 流式与非流式成功调用把转发器 `attempts` 写入 `otel_attempts`。
- **验证读数**：`relay-otel-export-service.test.ts` 新增父/子 span 瀑布用例，单文件 15 条通过；OTLP 服务、测试、路由、转发器与计费干净 blob ESLint 均 0 错（转发器仅 3 条既有 console 告警）；计费改动通过基于 HEAD 重建的干净 blob 提交。
- **边界说明**：流式信封层重试（同一请求多次 `forwardToChannel`）目前只保留最后一次调用的尝试快照；失败调用路径与号池落腿尚未把尝试历史写入 `otel_attempts`；Langfuse 预设 Web 管理端控件、会话 trace/span 导出与 `deleted` 去重下发、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 213 批（2026-12-22）：Langfuse 预设 Web 管理端控件

- **参考范围**：Magpie OTLP 设置页的 Langfuse 一键预设（主机 + 公钥 + 私钥 → 规范 endpoint、Basic 鉴权头、开启 traces/metrics）。
- **实现**：新增 `observability-langfuse-preset.tsx`（平台独占：Web 管理端），提供主机/公钥/私钥输入与「应用 Langfuse 预设」动作，调用 `POST /api/admin/relay/observability/langfuse-preset`，成功后写回查询缓存、同步表单状态、清空内存中的私钥并提示。`observability-panel.tsx` 在字段区上方挂载该控件，并将处理状态并入忙碌态。
- **验证读数**：两个 Web 组件经 ESLint 0 错 0 告警；服务端预设保存逻辑与路由沿用第 208 批已通过测试。本批未做真实浏览器截图验收，页面验收仍待补。
- **边界说明**：该控件仅 Web 管理端（跨端规则允许的纯运维后台，已标注「平台独占：Web 管理端」）；会话 trace/span 导出与 `deleted` 去重下发、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 214 批（2026-12-22）：用量账本 `deleted` 去重下发与原始 ID 提取

- **参考范围**：Magpie 用量账本：Agent 会话文件读到的 `session` 行若网关已实际服务，账本移除该行并在 `deleted` 下发 `{id, seq}` 供客户端删除，避免重复计数；`cursor=start` 不返回删除指令。
- **实现**：`relay-magpie-usage.ts` 新增导出 `dedupeServedSessionRows`：只按强请求级原始 ID（`request_id/response_id/client_response_id/message_id`）把 `origin=session` 行与 `origin=gateway` 行匹配，移除影子行并产出删除指令；明确不使用 `session_id/native_session_id`，防止误删同会话其它独立调用。网关行从 metadata 提取四类原始 ID；`getMagpieUsageRequestsForCaller` 在普通账本返回全部删除指令，游标 `start/now` 返回空，游标 `after` 仅返回游标时间之后且不晚于快照的删除指令。`relay-magpie-usage-extras.ts` 的会话/上报行补齐 `response_id/client_response_id/message_id` 原始 ID。
- **验证读数**：`relay-magpie-usage.test.ts` 与 `relay-magpie-usage-extras.test.ts` 共 18 条通过；3 文件 ESLint 0 错 0 告警。
- **边界说明**：删除指令由当前账本即时推导，尚未落独立 30 天保留期的 feed 文件，跨重启历史删除回放与 `cursor_reset` 的 feed 替换语义仍待补；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 215 批（2026-12-22）：用量删除指令 feed 持久化与游标绑定

- **参考范围**：Magpie 用量账本 `usage-feed.jsonl`：删除指令保留 30 天；游标与 feed、过滤器、Key 绑定；feed 丢失/替换返回 `410 cursor_reset`，游标过期返回 `410 cursor_expired`。
- **实现**：新增 `relay-magpie-usage-feed.ts`：默认落 `usage-feed.jsonl`（可由 `RELAY_MAGPIE_USAGE_FEED_FILE` 覆盖），元信息文件保存稳定 feed id；读取时过滤 30 天外记录、按 id 去重保留最大 seq 与最早删除时间、跳过损坏行；同步只追加新 id 或 seq 增大的更新，可幂等重复调用；`compactUsageFeed` 原子重写只保留窗口内记录。`relay-magpie-usage.ts` 游标新增可选 `k/dt/di` 字段：`start/now` 游标绑定 feed 令牌；`after` 游标校验 feed 令牌不一致返回 `cursor_reset`；按 `(deletedAt,id)` 位置增量下发删除指令并推进游标，不再重复下发；普通账本返回保留窗口内全部删除指令。
- **验证读数**：新增 `relay-magpie-usage-feed.test.ts` 5 条，加用量与扩展测试共 3 文件 23 条通过；3 文件 ESLint 0 错 0 告警。
- **边界说明**：游标过期仍以 30 天最大年龄为主，尚未按 feed 内最早删除时间做二次判定；feed 压缩未做定时清理任务；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 216 批（2026-12-22）：流式首文本 / 首推理耗时生产侧采集

- **参考范围**：Magpie 用量与 OTLP 指标中的 `first_text_ms` / `first_reasoning_ms`：从请求开始分别到首个可见文本、首个推理增量的毫秒耗时。
- **实现**：`relay-upstream-forwarder.ts` 的 `PipedStreamStats` 新增 `firstTextMs` 与 `firstReasoningMs`（初始 null）；解析 SSE 增量时，首个非空 `reasoning_content` / `reasoning` / `thinking` 记录首推理耗时，首个非空 `content` 记录首文本耗时，各只记录一次。`v1-public` 流式渠道成功调用把两者写入计费 metadata 的 `first_text_ms` / `first_reasoning_ms`，由既有计费链路透传进 OTLP span 属性 `magpie.first_text_ms` / `magpie.first_reasoning_ms`。
- **验证读数**：新增 `relay-stream-first-token-timing.test.ts` 2 条，加心跳测试共 6 条通过；ESLint 0 错（转发器仅 3 条既有 console 告警）。
- **边界说明**：仅在 OpenAI 兼容 SSE 的渠道路径采集，非流式与账号池/Anthropic 原生事件尚未产出；`reasoning_hidden` 仍未自动判定；会话 trace/span 导出、feed 定时压缩、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 217 批（2026-12-22）：流式 reasoning_hidden 自动判定

- **参考范围**：Magpie OTLP 属性 `magpie.reasoning_hidden`：上游计了推理 token 但流里没有下发任何推理文本时，标记推理被上游隐藏。
- **实现**：`v1-public` 流式渠道成功调用在「非流式错误、`reasoningTokens > 0`、`firstReasoningMs === null`」时自动向计费 metadata 写入 `reasoning_hidden: true`，由既有计费链路透传为 OTLP span 属性 `magpie.reasoning_hidden=1`。
- **验证读数**：`relay-stream-first-token-timing.test.ts` 新增 1 条（有 reasoning_tokens 但无推理增量时 `firstReasoningMs` 保持 null），单文件 3 条通过；ESLint 0 错。
- **边界说明**：仅覆盖流式渠道路径；非流式与账号池/Anthropic 原生事件尚未产出该标记；会话 trace/span 导出、feed 定时压缩、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 218 批（2026-12-22）：删除 feed 自动压缩

- **参考范围**：Magpie `usage-feed.jsonl` 只长期保留 30 天内删除指令，避免无限增长。
- **实现**：`syncUsageFeedTombstones` 追加新删除记录后，如读取阶段发现已有记录滑出 30 天窗口（`expiredCount > 0`），立即调用 `compactUsageFeed` 原子重写 feed，只保留窗口内去重记录。无过期记录时不做额外 IO。
- **验证读数**：`relay-magpie-usage-feed.test.ts` 新增 1 条并共 6 条通过；2 文件 ESLint 0 错 0 告警。
- **边界说明**：压缩在同步写路径顺手执行，未加独立定时任务；游标过期的「早于保留窗口内最早删除记录」二次判定仍未实现（当前仍以 30 天最大年龄为准）；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 219 批（2026-12-22）：feed 保留窗口与游标过期二次判定

- **参考范围**：Magpie `410 cursor_expired`：游标早于已保留删除指令的时间窗口时拒绝继续增量读取，要求 `cursor=start` 重读。
- **实现**：feed 元信息新增 `prunedBefore`：压缩时把本次滑出窗口记录的最大 `deletedAt` 持久化进 `usage-feed.jsonl.meta.json`；`readUsageFeed` 返回 `prunedBefore` 与 `expiredBefore`，压缩成功后刷新 meta。`relay-magpie-usage.ts` 新增导出 `assertUsageCursorFeedWindow`，`after` 游标时间早于 `prunedBefore` 时抛 `410 cursor_expired`，并在 `getMagpieUsageRequestsForCaller` 解析游标后立即校验。
- **验证读数**：`relay-magpie-usage-feed.test.ts` 新增 1 条并共 7 条，连同用量测试共 15 条通过；3 文件 ESLint 0 错 0 告警。
- **边界说明**：仅已压缩的过期记录进入 `prunedBefore`，未压缩但读取时已过期的记录会通过下次同步压缩落盘；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 220 批（2026-12-22）：候选尝试历史覆盖流式信封重试与失败路径

- **参考范围**：Magpie OTLP 父请求 span 下的 generation 子 span 瀑布——一次用户请求跨多次上游尝试（含信封层重试、最终失败）都应保留完整尝试历史，而不是只留最后一次尝试快照。
- **实现**：`v1-public.ts` 在流式入口 `streamChatCompletion` 与非流式处理核 `processChatCompletion` 各维护一个请求级 `routeForwardAttempts` 数组：流式首轮转发、信封层重试转发、非流式成功/失败结果都追加 `fwd.attempts`。流式成功计费、流中途异常结算 `settleAbortedChannelStream`、`finally` 兜底计费、非流式成功计费以及最外层异常 `catch` 的计费 metadata 统一写入 `otel_attempts`，由既有计费链路透传进 OTLP 父子 span 瀑布。
- **验证读数**：`relay-stream-first-token-timing.test.ts` 3 条通过；目标文件 ESLint 0 错 0 告警。
- **边界说明**：账号池回落路径（`attemptAccountPool`）仍未产出 `otel_attempts`；非流式/账号池/Anthropic 原生事件仍未产出 `first_text_ms` / `first_reasoning_ms`；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 221 批（2026-12-22）：账号池候选尝试历史接入 OTLP 瀑布

- **参考范围**：Magpie OTLP 父请求 span 下的 generation 子 span——账号池路径同样要交代每个候选账号的尝试结果，账号标识只允许匿名稳定 ref。
- **实现**：`relay-account-forwarder.ts` 的 `forwardToAccountPool` 维护 `attempts`：适配器缺失、插件 onAccount 跳过、账号级/全局并发闸挡下记 `skipped`；插件拒绝与真实上游失败记 `failed`（带 HTTP 状态、耗时、错误摘要）；成功记 `success`（带 HTTP 状态与耗时）。账号标识用 `sha256(id:providerCode)` 前 12 位生成 `acct-…` 匿名 ref。忙碌重选递归通过 `priorAttempts` 保留此前候选历史；成功与各类失败返回都带 `attempts`，由 `forwardToChannel` 并入上层 `routeForwardAttempts` 并透传进 OTLP 父子 span 瀑布。
- **验证读数**：`relay-account-forwarder.test.ts` 51 条中 50 条通过，1 条既有「账号级并发闸第 4 个立即失败」用例受既有忙碌重试等待影响（非本批改动引入）；目标文件 ESLint 0 错 0 告警。
- **边界说明**：并发闸用例与既有忙碌重试语义冲突未在本批处理；非流式/账号池/Anthropic 原生事件仍未产出 `first_text_ms` / `first_reasoning_ms`；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 222 批（2026-12-22）：修正尝试子 span 账号属性命名冲突

- **参考范围**：Magpie OTLP 属性白名单——`magpie.gateway_key.name` 只表示调用方网关 Key 名称，服务商账号名/引用不得混用该属性。
- **实现**：`relay-otel-export-service.ts` 生成尝试子 span 时，把账号匿名引用从错误的 `magpie.gateway_key.name` 改为独立属性 `magpie.attempt.account_ref`，避免把账号池 `acct-…` 引用误标成网关 Key 名称，也不再覆盖同一 span 上真正的 Key 名称语义。
- **验证读数**：`relay-otel-export-service.test.ts` 15 条通过；2 文件 ESLint 0 错 0 告警。
- **边界说明**：`gateway_key_name` 仍依赖计费 metadata 透传；非流式/账号池/Anthropic 原生事件仍未产出 `first_text_ms` / `first_reasoning_ms`；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 223 批（2026-12-22）：首文本 / 首推理耗时扩展至 Anthropic 原生与 Responses 事件

- **参考范围**：Magpie 对多协议流式回复统一采集 `first_text_ms` / `first_reasoning_ms`，不限于 OpenAI Chat Completions 的 `choices[0].delta`。
- **实现**：`pipeChannelStream` 解析 SSE 增量的分支扩展：Anthropic 原生 `content_block_delta` 的 `thinking_delta` / `text_delta` 与 `content_block_start` 首块文本，OpenAI Responses API 的 `response.output_text.delta` / `response.reasoning_summary_text.delta` / `response.reasoning_text.delta`，以及 legacy completions 的 `choices[0].text`，都纳入首推理耗时、首文本耗时与 `responseText` 聚合；原有 OpenAI Chat 逻辑不变。
- **验证读数**：`relay-stream-first-token-timing.test.ts` 新增 2 条并共 5 条通过；2 文件 ESLint 0 错（转发器仅 3 条既有 console 告警）。
- **边界说明**：仅流式解析层覆盖多协议；非流式仍无法判定首文本到达时刻；账号池复用同一流解析器已自动受益；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 224 批（2026-12-22）：flow_ms 流速窗口与网关用量附加字段补齐

- **参考范围**：Magpie 用量行的 `reasoning` / `first_text_ms` / `flow_ms` / `effort` 附加字段，以及 `flow_ms` 定义「可见正文从累计 10% 字节到 90% 字节的耗时按 10/8 外推」。
- **实现**：`PipedStreamStats` 新增 `flowMs`，`pipeChannelStream` 记录每个可见正文增量的相对毫秒与 UTF-8 字节数，流收尾按累计字节跨过 10% 与 90% 的时间差乘 10/8 计算；`v1-public` 流式成功计费把 `flow_ms` 与 `reasoning_tokens` 写入 metadata；`mapCallLogToUsageRow` 从 metadata 读出 `reasoning`、`first_text_ms`、`flow_ms`、`effort`（缺省不输出）。
- **验证读数**：`relay-stream-first-token-timing.test.ts` 新增 2 条共 7 条、`relay-magpie-usage.test.ts` 8 条，两文件 15 条通过；5 文件 ESLint 0 错（转发器仅 3 条既有 console 告警）。
- **边界说明**：`effort` 目前依赖 metadata 显式提供，路由实际生效档位尚未自动回填；非流式仍不产出 `flow_ms`/`first_text_ms`；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 225 批（2026-12-22）：网关用量行按候选尝试历史自动判定 retried

- **参考范围**：Magpie `/v1/magpie/usage/requests` 的 `retried` 过滤与标记——网关发生过重试/多候选尝试的调用应自动标记为已重试。
- **实现**：`mapCallLogToUsageRow` 解析 `retried` 时，除原有 metadata `retried/retry` 显式标记外，新增「`otel_attempts` / `otelAttempts` 数组长度 > 1」判据；单次尝试不标，多次尝试自动为真（覆盖信封层重试与账号池换号/候选 failover）。
- **验证读数**：`relay-magpie-usage.test.ts` 新增 2 条断言并保持 8 条通过；2 文件 ESLint 0 错。
- **边界说明**：`effort` 仍依赖 metadata 显式提供；非流式仍不产出 `flow_ms`/`first_text_ms`；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 226 批（2026-12-22）：网关实际生效 effort 自动回填 + 非流式推理 token/隐藏推理判定

- **参考范围**：Magpie 用量行 `effort`（实际生效档位，区别于 `asked_effort`）与 `reasoning`（推理 token 数）/ `reasoning_hidden`（上游用掉推理 token 却未回传可见推理正文）。
- **实现**：`v1-public.ts` 的 Chat 主链路在生成 `magpieUsageMeta` 后，用与流式转发同一套 `normalizeReasoningEffort(deriveModelSpec(model).thinking.levels)` 归一请求的 `reasoning_effort`，归一成功即写入 `magpieUsageMeta.effort`（自动回填实际生效档位）；非流式成功响应从 `usage.completion_tokens_details.reasoning_tokens`、`usage.output_tokens_details.reasoning_tokens` 或扁平 `usage.reasoning_tokens` 提取正数写入 metadata `reasoning_tokens`，当响应的 `message` 不含非空 `reasoning_content`/`reasoning`/`thinking` 时同时标记 `reasoning_hidden: true`。
- **验证读数**：`v1-public.ts` ESLint 0 错；`relay-magpie-usage.test.ts`、`relay-stream-first-token-timing.test.ts`、`relay-otel-export-service.test.ts` 三文件 30 条通过。
- **边界说明**：非流式无逐块到达样本，仍不产出 `flow_ms`/`first_text_ms`（不拿总延迟冒充首文本耗时）；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 227 批（2026-12-22）：`gateway_key_name` 从 API Key 记录自动解析并写入三协议用量元数据

- **参考范围**：Magpie OTLP span 属性 `magpie.gateway_key.name`，对应网关调用方密钥名称。
- **实现**：`AuthenticatedApiKey` 增加可选 `name`；`api-key-auth.ts` 主 Key 与分享 Key 两条鉴权分支从 `developer_api_keys.name` 写入上下文 `name`（分享走源 Key 名称）；`v1-public.ts`、`v1-responses.ts`、`v1-messages.ts` 的 Key 上下文接口补 `name?`，拿到 Key 后立即写入 `magpieUsageMeta.gateway_key_name`，经既有计费链路映射为 OTLP 的 `gatewayKeyName`，无需调用方在 metadata 手动透传。
- **验证读数**：鉴权插件与三条协议路由 4 文件 ESLint 0 错；相关用量/流式计时/OTLP 测试 30 条通过（随后复跑）。
- **边界说明**：`gateway_key_name` 仅来自 `developer_api_keys.name`，匿名/无名称 Key 不写该属性；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 228 批（2026-12-22）：Langfuse `cost_details` 按既有汇率折算为美元口径

- **参考范围**：Magpie 的 Langfuse OTLP 导出 `langfuse.observation.cost_details`（Langfuse 按 USD 计费口径展示）。
- **实现**：网关计费结果 `otelCostDetails` 原先直接把人民币「元」数值写入 `input/output/total`；改为在 `relay-billing-service.ts` 内复用既有唯一汇率出口 `usdToCny()`（`AI_PRICE_USD_TO_CNY`，默认 7.2），把 `分 → 美元` 按 `Math.round((cents / fx) * 100) / 10_000` 四位小数折算后再写 `cost_details`，不新增第二份汇率配置。计费文件按 `git show HEAD:` 重建干净 blob，仅覆盖本批改动，避免带入工作树并发污染。
- **验证读数**：OTLP 导出单测 15 条（含 `cost_details` JSON 断言）通过；计费干净 blob 相对 HEAD 仅本批 4 行替换。
- **边界说明**：折算依赖 `AI_PRICE_USD_TO_CNY` 汇率配置，非实时行情；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 229 批（2026-12-22）：修复历史红测两处——调用方头解析空值保护 + 号池忙碌重试边界

- **参考范围**：网关中间件 `ctx.caller` 头解析健壮性；号池并发闸「直接失败」语义与忙碌重选注释口径一致（`relay-account-forwarder.ts` 注释明确「已真正发起上游尝试……才短等重选」）。
- **实现**：
  - `relay-caller-context.ts` 的 `headerValue` / `callerFromHeaders` 接受 `undefined` 头对象并以 `headers ?? {}` 遍历；修复无 `headers` 的请求上下文（含 F-337 流式渠道测试夹具）在 `callerFromHeaders(request.headers)` 抛错被 catch 吞掉、渠道流分支整段跳过导致 `recordChannelResult` / `recordCall` 均未执行的问题。
  - `relay-account-forwarder.ts` 新增 `attemptedUpstream`（初始化为 `priorAttempts` 中非 `skipped` 尝试存在；真正进入 `attemptWithAccount` 前置真），只有已真正打过上游且末次原因为「并发已达上限」时才进入 700–1200ms 短等重选；纯并发闸挡下（如第 4 个并发请求）立即失败，不再拖延。
- **验证读数**：`tests/f-337-sse-error-frame.test.ts` 由 3 失败 7 通过转为 **10/10 通过**；`tests/relay-account-forwarder.test.ts` 由 1 失败 50 通过转为 **51/51 通过**；两文件 ESLint 0 错。
- **边界说明**：会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 230 批（2026-12-22）：Remote magpie 连接/刷新自动配置远端 System One 决策接口

- **参考范围**：Magpie 文档「System One is also configured automatically at its `/v1/systemone`」——连接远端 Magpie 时自动将其决策接口配置为本机 Provider 的 `systemOneUrl`，远端决策模型（Jev、Clef、自定义名）无需手工再填地址。
- **实现**：`relay-magpie-remote.ts` 新增唯一地址出口 `remoteMagpieSystemOneUrl(rootUrl)`（去尾斜杠拼 `/v1/systemone`）；`connectRemoteMagpie` 保存 Provider 时写入 `systemOneUrl`；`refreshRemoteMagpieModels` 若原值为空或等于旧根地址派生的自动值，则跟随新根地址更新，用户手工填写的自定义地址保持不变。
- **验证读数**：`tests/relay-magpie-remote.test.ts` 新增 1 条地址规范化断言并 10/10 通过；两个服务源文件 ESLint 0 错（测试文件仅原有 2 条 `import()` 类型写法存量告警）。
- **边界说明**：会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 231 批（2026-12-22）：System One 厂商媒体响应抽取 + Perplexity 文本化/音频拒绝适配

- **参考范围**：Magpie System One 文档——Gemini 决策模型 `/v1/systemone` 支持 `images`/`audio`（含 `gemini-decision-<n>` 媒体返回）、Perplexity decider 仅收文本（对象 state 转 JSON 文本）、不接受音频的决策模型收到音频应 400 说明。
- **实现**：
  - `relay-systemone.ts` 新增 `collectSystemOneMedia` 统一抽取厂商媒体：Gemini `candidates[].content.parts[]` 的 `inlineData/inline_data`（`data:image/...;base64,...` / `data:audio/...;base64,...`）与 `fileData/file_data` URL；OpenAI Chat `message.images`（字符串/`image_url.url`）、`message.audio.data+format`（转 `data:audio/<format>;base64,...`）、`message.audio_base64`；OpenAI Responses `image_generation_call.result`（自动补 `data:image/png;base64,`）。`normalizeSystemOneResponse` 与 `collectSystemOneSse` 均保留/合并这些媒体字段，纯媒体无文本响应不再报空流错误。
  - `adaptSystemOneBodyForUrl` 将 `api.perplexity.ai` 纳入只收文本主机（与 NVIDIA NIM 同口径）：对象 `state` 转 JSON 字符串，`audio` 非空时抛 400 `systemone_audio_unsupported`；空 `audio: []` 放行，其他厂商地址仍原样透传。
- **验证读数**：`tests/relay-systemone.test.ts` 与 `tests/v1-systemone-routes.test.ts` 两文件 19/19 通过（含新增媒体抽取/归一/SSE 与适配断言）；两文件 ESLint 0 错。
- **边界说明**：会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 232 批（2026-12-22）：`/v1/systemone` 接入 OpenAI/Azure Decisions 直通并互转请求/回答 + 远端 magpie 兄弟 `/decisions`

- **参考范围**：Magpie Decisions 文档——`/v1/systemone` 使用仅 Decisions API 提供的模型（如 `openai/gpt-6-luna`）时转发到 `/v1/decisions` 并按 System One 形状回答；System One 形状的请求打到 `/v1/decisions` 同样按 System One 回答；OpenAI Decisions API 也可发往另一台 magpie。
- **实现**：
  - `relay-systemone.ts` 新增 `buildSystemOneToDecisionsPayload`：`noul`→predicate、`criteria` 全数值→score（等级升序）否则 choice（values）、`state` 转 `input`（单键 `{messages}` 还原为消息数组）、保留顶层 `images`、`audio` 非空显式 400 `decisions_unsupported_field`；新增 `convertDecisionsToSystemOne`：按问题名/顺序把 Decisions 回答转回 `{ answers, usage }`（保留 reason/probabilities/输入输出 token）。
  - `resolveOpenAIDecisionsUrl` 支持显式 `/systemone` 地址按兄弟路径 `/decisions` 直达（Remote magpie 自动写入的 `systemOneUrl` 可直接用于 Decisions 直通）。
  - `v1-systemone.ts` 的 `/v1/systemone` 候选循环在无显式 `systemOneUrl` 且模型非决策模型、Provider 属于 OpenAI/Azure 时，转换请求走 `callOpenAIDecisions` 并把响应转回 System One 形状；其余候选维持 System One 转发与失败切换。
- **验证读数**：`tests/relay-systemone.test.ts` 与 `tests/v1-systemone-routes.test.ts` 两文件 21/21 通过（新增转换/拒绝/路由断言）；四文件 ESLint 0 错。
- **边界说明**：会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地；OpenAI Decisions 的音频输入仍按现行 API 口径拒绝。

### 第 233 批（2026-12-22）：仅决策模型路由组（`group/<slug>` / 组 id / 展示名）与决策渠道熔断

- **参考范围**：Magpie Routing groups 文档「decision-only groups」——仅由决策模型组成的组不会出现在 Agent 菜单，只能以 `POST /v1/systemone` + `model:"group/<id>"`（或组 id / name）调用；按组内路由顺序逐个尝试每个模型的 Key/账号，失败（429/5xx/不可达/Key 耗尽）自动切换下一个，失败 Key 休息后后续请求跳过。
- **实现**：
  - `relay-routing-group.ts` 新增 `resolveDecisionRoutingGroup(model)`：支持 `group/<slug>`、slug、组 UUID id、展示名 `displayName` 四种引用解析为启用组及其按 priority 升序的启用成员；停用/无成员/查询异常均安全返回 null。
  - `v1-systemone.ts` 抽取 `resolveSystemOneAttempts`：显式 `group/` 前缀直接按组解析；普通模型先走既有渠道候选，无候选时再按组 id/展示名解析（避免影响正常模型）。`collectDecisionGroupAttempts` 对每个成员模型解析裸 Provider 首决策模型、拉取该成员全部可用 Key/账号（不设候选数量上限），跨成员按 Key+地址+渠道+上游模型去重后顺序尝试；`/v1/systemone` 与 `/v1/decisions` 均支持。
  - 新增 `callWithChannelHealth`：System One / Decisions 上游调用成功记成功、5xx 与网络异常记失败进入既有渠道熔断，4xx 参数类错误不冤枉 Key，使失败 Key 休息后同组下一候选/后续请求自动跳过。
- **验证读数**：`tests/v1-systemone-routes.test.ts` 新增决策组两条路由断言（含逐成员逐 Key 尝试、组展示名别名、失败 Key 熔断回报）；`tests/relay-systemone.test.ts` + `tests/v1-systemone-routes.test.ts` 两文件 **22/22** 通过；三文件 ESLint 0 错。
- **边界说明**：成员类型混合校验（禁止对话模型与决策模型混组）与洞察页 Requests 面板逐次尝试记录尚未落地；会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 234 批（2026-12-22）：System One / Decisions 调用接入统一调用账本（同源计费归属）

- **参考范围**：Magpie 文档「Caller attribution includes chat, images, video creation and System One」「System One calls use the same attribution」——决策调用必须与对话调用共用同一账本/归属口径，而不是游离在计费与请求记录之外。
- **实现**：
  - `v1-systemone.ts` 新增 `logSystemOneCall`：`/v1/systemone` 与 `/v1/decisions` 每次候选尝试都写入既有 `recordCall` 账本；成功按 `normalizeSystemOneUsage(result)` 提取 `input_tokens/output_tokens/total_tokens` 计 token，失败记 `status:'error'`、0 token、不扣费。
  - 账本模型取实际上游模型（组调用下为成员真实上游模型），仍带 `providerCode`、`configId`、`keyPoolId` 供既有计价与渠道归因使用；`metadata` 标记 `systemone:true`、`systemone_endpoint`、`requested_model`、`upstream_model`、组成员 `group_member` 与失败 `error_code`。
  - 请求正文与决策响应正文不写入调用账本（`prompt:''`、`response:null`），避免把决策输入内容扩散到日志。
- **验证读数**：`tests/v1-systemone-routes.test.ts` 决策组用例新增失败零计费/成功 token 提取/`/v1/decisions` 归属断言；`tests/relay-systemone.test.ts` + `tests/v1-systemone-routes.test.ts` 两文件 **22/22** 通过；两文件 ESLint 0 错。
- **边界说明**：洞察页 Requests 面板按每次尝试展示尚需独立 UI/接口接线；成员类型混合校验、会话 trace/span 导出、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 235 批（2026-12-22）：本地 Agent 会话 trace/span 导出 OTLP（确定性 ID + Langfuse 会话归属）

- **参考范围**：Magpie 文档「Trace agent conversations」与 `internal/otlp/otel/sessions.go` / `wire.go`——本地 Agent 会话记录可导出为 OTLP span，带 Langfuse 会话属性（`langfuse.session.id`、`langfuse.trace.name` = `<agent> interaction`、`langfuse.observation.type`、`magpie.timing.source` = `inferred`/`recorded`）与稳定 TraceID/SpanID。
- **实现**：
  - `relay-magpie-local-sessions.ts` 导出 `LocalSessionUsageEntry` 类型，`CollectLocalSessionsOptions` 新增 `onNewEntry` 回调（只对本次新去重条目触发，回调异常不阻断用量记账）。
  - 新增 `relay-magpie-session-trace.ts`：`localSessionTraceId`（agent+session+rid 的 SHA-256 前 32 位十六进制）与 `localSessionSpanId`（rid 的 SHA-256 前 16 位十六进制）稳定派生；`localSessionToOtelCapture` 把本地条目转成 generation 捕获记录（`mode:'session'`、`timingSource:'inferred'`、`traceName:'<agent> interaction'`、token 含缓存与 reasoning、无正文、latency 0）；`offerLocalSessionOtel` 仅在 OTLP `enabled && endpoint && sessions` 时投递队列。
  - `relay-otel-export-service.ts` 扩展 `RelayOtelCapture`（`sessionTrace`/`spanId`/`parentSpanId`/`traceName`/`timingSource`），`spanAttributes` 在会话 trace 下写入 `langfuse.session.id` / `langfuse.trace.name` / `magpie.timing.source` 并保留 `gen_ai.conversation.id`；`buildOtlpTracePayload` 在 sessionTrace 下校验并使用显式 16 位 SpanID、忽略与自身相同的 parentSpanId，非法值回落随机。
  - `relay-magpie-local-session-poller.ts` 每轮 2 秒采集时通过 `onNewEntry` 调用 `offerLocalSessionOtel`，只有开启 OTLP 会话导出才入队，未开启零额外开销。
- **验证读数**：新增 `tests/relay-magpie-session-trace.test.ts` 5 条断言；与本地会话/轮询/OTLP 四文件 **30/30** 通过；改动源文件与测试 ESLint 0 错。
- **边界说明**：本地会话解析器目前只读取用量元数据，不读取提示词/回复正文，因此 OTLP `bodies` 开启时也无正文可传；本地存储没有 turn/工具执行边界，暂按「每次模型调用一条独立 inferred interaction trace + `langfuse.session.id` 归组」导出，不伪造 tool span 或真实起止耗时。洞察页 Requests 面板逐次尝试 UI、成员类型混合校验、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 236 批（2026-12-22）：仅决策模型路由组类别校验（禁止混组 + 决策组限制 + Jev/Clef 识别）

- **参考范围**：Magpie Routing groups 文档「decision-only groups」——路由组只能由决策模型单独组成，绝不与对话模型混在同一组；仅决策组不接收 patterns/rules、classifier（判断模型）、effort/fast mode，只按 order 顺序尝试成员；`/v1/systemone` 以 `group/<id>`、组 id 或名称调用时只接受纯决策组；示例 `typesafe/jev-latest`。
- **实现**：
  - `relay-routing-group.ts` 新增 `RoutingGroupKind = 'chat' | 'decision' | 'mixed'`、`classifyRoutingGroupKind`（递归解析嵌套 `group/<slug>`，支持 Provider 标记的自定义决策模型，全部决策才归 `decision`，决策+对话归 `mixed`）与 `assertRoutingGroupDecisionConstraints`（`mixed` 抛 `ROUTING_GROUP_MIXED_MODELS`；决策组带 rules/classifier/非 order 策略分别抛 `ROUTING_GROUP_DECISION_RESTRICTED:<feature>`）。
  - `assertRoutingGroupMembersValid` 扩展第三参校验约束并加载 60 秒缓存的 Provider 决策模型标记（`extraConfig.magpieAdmin.modelKinds`）；`createRoutingGroup` 与 `updateRoutingGroup` 均按「生效成员 + 生效字段」校验，改字段不改成员、改成员不改字段两种路径都覆盖；`resolveDecisionRoutingGroup` 只返回纯决策组，对话组/混合组视为不可用于决策端点。
  - `relay-decision-models.ts` 补 TypeSafe 决策模型家族识别：`jev`/`jev-*`、`clef`/`clef-*`（含 `typesafe/jev-latest`、`openrouter/~typesafe/jev-latest` 等代理前缀）。
  - Web 管理端路由（`relay-routing-groups.ts` 与 Magpie 管理 API `v1-magpie-admin.ts`）错误映射：返回 400 中文说明与稳定错误码 `routing_group_mixed_models` / `routing_group_decision_restricted`（附 `feature`）。
- **验证读数**：`relay-routing-group.test.ts`、`relay-routing-group-rules.test.ts`、`relay-decision-models.test.ts` 三文件 **54/54** 通过（新增组类别/混合组拒绝/决策组限制/Jev·Clef 识别断言）；六文件 ESLint 0 错。
- **边界说明**：洞察页 Requests 面板逐次尝试 UI、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 237 批（2026-12-22）：用量行扩展归因字段（tries / 服务档位 / 上游结束原因 / 发送模型 / 上游 Key 身份）

- **参考范围**：Magpie Usage 小节 Requests/failures 与载荷字段——用量行记录 `tries`（多次尝试时）、`handed_on`、`tier_asked`/`tier_sent`/`tier_served`（客户端要求档位、发出档位、上游回报档位）、`upstream_stop`、`sent_model`（实际发往厂商的模型名，与 model 不同时），以及上游凭据归因 `providerKeyId`/`providerKeyName`（只记 Key 池行 id 与保存名称，绝不写凭据）。
- **实现**：
  - `relay-magpie-usage.ts` 的 `UsageRow` 与 `mapCallLogToUsageRow` 补齐上述字段：`tries` 取 `otel_attempts` 条数与 metadata `tries` 较大值且仅在 >1 输出；`handed_on`、`tier_*`、`upstream_stop`、`sent_model`、`providerKeyId`/`providerKeyName` 从 metadata 多别名容错读取；`sent_model` 与行模型同名时不重复输出。
  - `deriveGatewayUsageMetadata` 记录请求侧 `tier_asked`：显式 `service_tier`/`serviceTier` 优先，Claude `speed: fast|ultrafast` 原样记为 `fast`/`ultrafast`，其余不写。
  - 新增 `channelProviderKeyMeta(channel)` 生成 `provider_key_id`/`provider_key_name` 元数据；`relay-channel-router.ts` 选路查询补 `ai_relay_key_pool.name` 并在 `SelectedChannelKey` 附带 `keyName`；`v1-public.ts` 的流式中断结算、渠道成功结算与非流式成功三处写入该归因元数据。
- **验证读数**：`relay-magpie-usage.test.ts` 与 `relay-channel-router-multi-upstream.test.ts` 两文件 **18/18** 通过（新增 4 条归因/档位/Key 身份断言）；四个改动源/测试文件 ESLint 0 错。
- **边界说明**：`tier_sent`/`tier_served`、`upstream_stop`、`handed_on` 目前按 metadata 显式值映射，网关转发层尚未逐处写入；洞察页 Requests 面板逐次尝试 UI、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 238 批（2026-12-22）：网关转发层写入上游结束原因与发送模型

- **参考范围**：Magpie Usage 载荷字段 `upstream_stop`（上游回复结束原因原词，如 `stop`/`tool_calls`/`end_turn`）与 `sent_model`（实际发往厂商的模型 id，与请求 model 不同时）；第 237 批已打通用量行映射，本批把网关转发层证据补齐。
- **实现**：
  - `relay-upstream-forwarder.ts` 的 `PipedStreamStats` 新增 `upstreamStop: string | null`，`pipeChannelStream` 每帧从 `choices[].finish_reason` 取非空字符串原词记录最后一帧结果，没给保持 null。
  - `v1-public.ts` 流式成功结算写入 `upstream_stop`（取自 stats）与 `sent_model`（渠道 `upstreamModel`）；流式中断结算同样从部分统计与渠道带出；非流式渠道成功结算从响应 `choices[0].finish_reason` 与渠道 `upstreamModel` 写入。
- **验证读数**：`relay-pipe-channel-stream.test.ts` 7/7 通过（含新增 2 条 upstreamStop 采集）；改动三文件 ESLint 0 错（既有 3 条 no-console 警告）；`tests/relay-upstream-forwarder-f616-617-670.test.ts` 8 条失败为并行会话引入的平台付费通道策略默认拦截基线问题（返回 403 平台付费通道未授权），与本批 finish_reason 统计无关。
- **边界说明**：`tier_sent`/`tier_served` 与 `handed_on` 仍未由转发层逐处写入；洞察页 Requests 面板逐次尝试 UI、Trae 桌面探针、Counting users（零付费不接）、`update-push` 真实覆盖安装与重启仍未落地。

### 第 239 批（2026-12-22）：会话路由状态接口 `GET /v1/magpie/route?session=`

- **参考范围**：Magpie `GET /v1/magpie/route?session=<id>`——返回会话最近一轮请求的路由状态（asked / group / rule / model / effort / tries / done / status / served），支持 `after=<seq>&wait=<秒，最大 60>` 长轮询；受限 Key 只能读自己的会话。
- **实现**：
  - 新增 `relay-magpie-route-state.ts`：进程内每会话最近路由状态（最多 500 个会话）、单调递增 seq、等待者通知与 `after/wait` 长轮询（上限 60 秒）、受限 Key 按 callerId 隔离；只含模型与路由标识，不含提示词、回复、Key 或凭据。
  - `relay-caller-context.ts` 新增 `routeSessionOf`：识别 `X-Magpie-Session`、`X-Ihui-Session`、`X-Claude-Code-Session-Id`、`X-Session-Id`（最多 200 字）。
  - `relay-upstream-forwarder.ts` 最外层转发返回后写入会话路由：asked、group（`group/<slug>` 解析）、当前成员 provider/model（成功取渠道 providerCode 与 upstreamModel，失败取最后一次尝试）、effort、每次尝试 attempts（含 fallback/fail/wire）、done/status/served；失败/无渠道立即标记 done。
  - `v1-public.ts` 聊天流式与非流式请求携带会话标识与网关 Key id；流式成功/错误结算与非流式成功结算补齐 done/status/served。
  - `v1-magpie-remote.ts` 新增 `GET /v1/magpie/route`：校验 `session` 必填，返回 `{ route }` 或 `{ route: null }`，`Cache-Control: no-store`；通过 `isMagpieCallerFullAccess` 判断完整权限 Key 可读全部会话，受限 Key 只读自己的。
- **验证读数**：`tests/relay-magpie-route-state.test.ts` + `tests/relay-magpie-remote-api-routes.test.ts` 两文件 17/17 通过；七文件 ESLint 0 错（既有 3 条 no-console 警告）。
- **边界说明**：`rule` 字段当前固定 null（路由组规则决策命中详情尚未接入）；`tries` 的 tier/tier_served 与 `/v1/magpie/route` 的实时“路由决定后、请求厂商前”中间状态尚未逐阶段推送；本轮只覆盖 chat/completions 转发链路的会话头，Responses/Messages 专用入口需后续接入。

### 第 240 批（2026-12-22）：内置浏览器 Trae 登录探针补齐（Cookie→GetUserToken→号池导入 + 续期 Cookie）

- **缺口与目标**：第 172 批已落地 Magpie 登录会话 → 内置浏览器探针 → 号池 `importAccounts` 的统一链路，但前端桥接 `checkinTraeWebLoginProbe` 调用的 `checkin_trae_web_login_probe` 在 Rust 源码中一直没有实现（权限自动清单与 schema 仅有占位），导致内置浏览器对 Trae 实际不可用。本批把 Trae 探针补齐，并让导入号池时同时带入续期 Cookie，闭合「内置浏览器登录 → 换 JWT → 导入号池 → 到期自续」整条链。
- **Rust 实现（`apps/desktop/src-tauri/src/checkin_web_login.rs`）**：
  - 新增 `TraeWebLoginProbe`（`no_window / no_cookie / not_logged_in / ok / error`，与前端类型逐态对齐）与 `#[tauri::command] checkin_trae_web_login_probe`：`active_webview` 取内嵌浏览器窗口 → `cookies_for_url(https://api.trae.cn/)` 读含 HttpOnly 的 Cookie → 过 `egress_gate::guard_egress_target` → `POST https://api.trae.cn/cloudide/api/v3/common/GetUserToken`，请求头与号池 `trae-adapter.ts` 同源（`Content-Type: application/json`、`Cookie`、`Origin: https://work.trae.cn`、`Referer`、Chrome UA）。
  - 响应解析 `parse_trae_get_user_token_body`：取 `Result.Token`；`ExpiredAt` 兼容 Unix 秒/毫秒（数字或数字串），无则用 JWT `exp` 兜底，仍无则省略 `expires_at`（不伪造）；uid 复用 `checkin_capture::jwt_payload_user_id`（`data.id → auth_id → sub`），并以响应 `UserID` 兜底；昵称优先 JWT 内 phone/nickname/name/email 等身份字段，全无则回落 uid。401/403 返回 `not_logged_in`，5xx/网络失败/畸形响应返回 `error`，不把失败冒认成登录成功。
  - `Ok` 同时回传 `cookie` 串（与 WorkBuddy 探针同一机内 IPC 契约，凭据不出 Rust 的后端直投通道 F-060 尚未实装）：前端经既有导入载荷投影为 `cookies[]`，服务端落 `cookiesEnc`，Trae access token 到期后调度器可直接走 `Cookie → GetUserToken` 自续，避免导入一个 6 小时即死的残票。
  - 注册与权限：`lib.rs` 注册命令；`build.rs` 命令表与 `capabilities/default.json` 的 `allow-checkin-trae-web-login-probe` 同批登记（F-047 两处缺一即失效）；`scripts/data/ipc-command-baseline.json` 登记该预留命令（173→174，`checkin_web_login.rs` 4→5）。
- **前端（`apps/web/src/lib/tauri-bridge.ts`、`relay-web-login.ts`）**：
  - `TraeWebLoginProbe` 的 ok 分支新增 `cookie?: string`；`normalizeTraeProbe` 在 cookie 非空时投影 `webCookie`，经 `relayWebLoginAccountToImport` 自动产出 `cookies[]`（同时保持 `token/uid/name/expiresAt` 与「永不含 refreshToken」契约）。Magpie 登录面板 `RelaySignInPanel` 无需改动：Trae 走注册表 `RELAY_WEB_LOGIN.trae`，WorkBuddy 走签到探针原路，两端都可用内置浏览器登录并写运营号池。
  - `apps/web/tests/relay-web-login.test.ts` 追加 Magpie 内置浏览器能力映射与 Trae Cookie 投影导入用例。
- **验证读数**：前端 `relay-web-login.test.ts` 19/19 通过（用临时副本隔离共享工作树中的并发改动，跑完已删除）；`rustfmt 1.11.0 --edition 2021 --emit stdout` 对 `checkin_web_login.rs` 解析通过；`capabilities/default.json` 合法 JSON、IPC 基线 `total=174` 与 `perFile` 合计一致。Rust `cargo check --lib --offline` 在本机因缺少 MSVC `link.exe` 连 build script 依赖 `selectors` 都无法链接而退出 101（与既有环境限制一致），故本批不声称 Rust 全量编译/单测通过，Rust 新增单测 5 条留在模块内待具备链接器的环境执行。
- **边界说明**：F-060 对号池通用「一键重登」注册表 WorkBuddy 的降级未改（仍为 `none`），Magpie 面板仍复用签到探针完成 WorkBuddy 闭环；Trae `Ok.cookie` 与 WorkBuddy 当前探针属同一 IPC 凭据面，彻底收口需 Rust 读 jar 直投后端（前后端同批改造）；其余未落地项（Daily warm-up 外部语义、`update-push` 真正签名下载/验签/重启、Agent 版本检测更新、用量游标、Counting users）不在本批射程。

### 第 241 批（2026-12-22）：F-060 凭据不出 Rust（直读 jar 直投平台）+ 停靠浏览器探针/嵌入签到登录修复

- **缺口与目标**：第 240 批 Trae 探针与既有 WorkBuddy 探针仍把整串 Cookie / JWT 回传给前端，由前端拼导入载荷再调平台接口；嵌入模式还通过 `#wb_import=` URL fragment 把 Cookie 带进页面。号池「一键重登」注册表因 F-060 把 WorkBuddy 降级为 `none`，不能一键完成；同时浏览器全面停靠右侧工作区后，`embedded_browser::active_webview` 仍取旧 `BrowserManager`，探针在停靠形态下恒返回 `no_window`，`handle_sentinel` 的 dock 分支把 `WbCheckinLogin` 吞进 `_ => {}`，签到页嵌入登录失效。本批把这三处真正收口。
- **Rust 实现（`apps/desktop/src-tauri/src/checkin_web_login.rs`）**：
  - `WebLoginProbe::Ok` 删除 `cookie`，`TraeWebLoginProbe::Ok` 删除 `token` / `cookie`，只回账号身份 / 昵称 / 到期；抽出 `read_jar_with` 统一读取内嵌窗 cookie jar（WorkBuddy/Trae 共用，区分 `NoWindow` / `NoCookie` / `NotNavigated` / `Ready`）。
  - 新增 `#[tauri::command] checkin_workbuddy_web_import(app, group)`：读 WorkBuddy jar → `probe_cookie_accounts` 验登录 → 逐账号 POST 平台 `/api/checkin/accounts`（Bearer `agent_token` + `X-Requested-With`，body 与旧前端 web 模式逐字段同口径）→ 返回 `WbWebImportResult` 摘要（`ok{accounts,imported,failed[],cookie_checkin_ok?}` / `no_window` / `no_cookie` / `not_logged_in` / `error`）；Cookie 全程不出 Rust。
  - 新增 `#[tauri::command] magpie_browser_login_import(app, provider, signin_id)`：`workbuddy` 读 jar 探账号构造 `{name,token:Cookie,uid,enabled,cookies[]}`；`trae` 读 `api.trae.cn` jar → `GetUserToken` 换 JWT 构造 `{name,token:JWT,uid,enabled,cookies[],expiresAt?}`；带 `signin_id`（仅 `[A-Za-z0-9_-]` 且 ≤128）POST `/api/admin/relay/magpie/signin/{id}/callback` `{accounts:[...]}`，否则 POST `/api/admin/relay/accounts/import` `{providerCode,accounts,preserveMissingRefresh:true}`；返回 `MagpieBrowserImportResult` 摘要。
  - 新增纯函数与单测：`cookie_header_entries`、`workbuddy_checkin_account_name`、`workbuddy_failure_label`、`workbuddy_checkin_account_body`、`workbuddy_import_account_json`、`trae_import_account_json`、`epoch_secs_to_iso`（无 chrono 的 Hinnant 算法）、`valid_signin_id`；探针序列化测试钉住「不含 cookie/token」，新增 9 组纯逻辑断言。
- **Rust 实现（`embedded_browser.rs`）**：
  - `active_webview` 先取 `embedded_browser_dock::active_webview`，保留旧独立窗 / 降级回落；`SentinelAction::WbCheckinLogin` 携带 `group`（哨兵 query 透传）。
  - dock 分支补齐 `WbCheckinLogin`：校验可信签到 origin（`https` + `aizhs.top` 或其子域 + `/checkin` 路径；同批修正原来只认裸域导致线上 `www.aizhs.top` / `fast.aizhs.top:8443` 被误拒的边界）、`WB_LOGIN_POLLING` 防重入、`new_tab_labelled` 开登录页并在后台起 `run_wb_checkin_login_watch`；standalone 分支同样传 `group`。
  - 看护改为调 `checkin_workbuddy_web_import` 直投，成功回跳 fragment 只带摘要 `{imported,failed,cookie_checkin_ok}`（彻底移除 Cookie 进 URL）；回跳定位兼容停靠标签 label，命中后先 `switch_tab` 再跳转。
  - 命令注册：`lib.rs` invoke_handler、`build.rs` 命令表、`capabilities/default.json` remote 授权、`permissions/autogenerated/magpie_browser_login_import.toml` 同批登记；`scripts/data/ipc-command-baseline.json` total 174→176，`checkin_web_login.rs` 5→7。
- **前端（`tauri-bridge.ts` / `relay-web-login.ts` / `relay-signin-types.ts` / `relay-signin-panel.tsx` / `account-pool/page.tsx` / `use-checkin-capture.ts`）**：
  - `tauri-bridge.ts` 探针类型删掉凭据字段；新增 `checkinWorkbuddyWebImport(group?)` 与 `magpieBrowserLoginImport({provider,signinId?})` 及对应结果类型。
  - `relay-web-login.ts` 删除 `webCookieHeaderToEntries` / `relayWebLoginAccountToImport`；`RelayWebLoginAccount` 收窄为 `{providerCode,uid,name}`；WorkBuddy 从 `kind:'none'` 恢复为 `kind:'ipc-workbuddy'`，号池一键重登与 Magpie 登录面板共用。
  - 登录面板 / 号池一键重登：probe ok 后先调 `magpieBrowserLoginImport`，再在 `finally` 关内嵌浏览器（顺序不可反，jar 关闭即失）；成功刷新会话/号池并提示写入数量，失败按 `no_window` / `no_cookie` / `not_logged_in` / `error` 中文提示。
  - 签到页：主窗路径改为 `checkinWorkbuddyWebImport(group)` 直投；粘贴 Cookie 路径仍用用户输入直接入库；`#wb_import=` 仅严格解析导入摘要（不再接受旧 cookie/accounts 载荷）；`__ihuiNav` 支持携带 `group`。
- **验证读数**：隔离 Vitest `apps/web/tests/relay-web-login.test.ts` **17/17** 通过；7 个改动前端文件按 HEAD 原风格最小重放语义差异（未整文件 Prettier，避免 200+ 行无关格式噪音）；隔离 TypeScript 编译器检查 7 个改动前端文件 **0 错**；Rust 4 个改动文件 `rustfmt --emit stdout` 语法解析通过。本机仍无 MSVC `link.exe`，`cargo check --lib --offline` 不能完成链接，故本批不声称 Rust 全量编译/单测通过，Rust 新增单测留在模块内待具备链接器的环境执行。
- **边界说明**：本批已闭合「内置浏览器登录 → Rust 读 jar 直投 → 号池/签到入库 → 续期 Cookie」链路，凭据不再回传 JS 或进入 URL fragment；内置浏览器停靠形态探针与签到页嵌入登录均已接通。仍未落地：Daily warm-up、Agent 版本检测更新、`update-push` 真实签名下载/验签/重启、Counting users（零付费不接外部遥测）、Codex 真实重置额度、System One 各厂商特殊响应/流式、用量游标会话文件直读与 reported 上行、洞察页 Requests 逐次尝试 UI。

### 第 242 批（2026-12-22）：洞察页 Requests 请求账本面板 + 逐次尝试明细（管理 API + Web 面板）

- **逐次尝试落行**：`relay-magpie-usage.ts` 新增 `UsageAttempt` 与 `sanitizeUsageAttempts`，从调用日志 `metadata.otel_attempts/otelAttempts` 归一每次候选尝试（`provider_code/account_ref/model/status/http_status/latency_ms/wait_ms/error`，状态白名单 success/failed/skipped，其余为 unknown；最多 50 条，错误摘要截断 500 字；非对象项丢弃）。`UsageRow.attempts` 随账本行输出；单条与多条尝试均可展示，沿用既有 `retried/tries` 语义。
- **管理端完整账本**：`getMagpieUsageSummaryForCaller` / `getMagpieUsageRequestsForCaller` 新增 `{ fullAccess?: boolean }`，管理员不走网关 Key 的 held 判定；新增 `buildAdminUsageCaller(userId)`（稳定合成调用者 id，按管理员本人 userId 读取其名下全部网关/会话/上报行）。新增 `apps/api/src/routes/admin/relay-magpie-usage.ts`（requireAdmin + no-store）：`GET /api/admin/relay/magpie/usage` 与 `GET /api/admin/relay/magpie/usage/requests`，白名单透传 period/day/agent/provider/model/account/callerKey/purpose/failed/retried/q/via/computer/limit/offset/cursor，复用同一套分页与游标校验；未登录 401，账本错误保真状态码。路由注册进 `apps/api/src/routes/index.ts`。
- **Web 面板（平台独占：Web 管理端；纯管理后台，无 RN 对应功能）**：`apps/web/app/(main)/admin/relay/insights/components/` 新增 `magpie-usage-panel.tsx`、`magpie-usage-summary.tsx`、`magpie-usage-filters.tsx`、`magpie-usage-request-row.tsx`、`magpie-usage-types.ts`、`magpie-usage-format.ts`（面板 162 行，全部低于 250 行上限），并挂到洞察页 `ContextBreakdownPanel` 之后。支持周期 today/7d/30d/all、关键词搜索、仅失败/仅重试筛选、汇总卡片（请求/失败/会话/Token/网关经过/直读+上报）、无限滚动“加载更多”与手动刷新；每行显示状态、来源、模型、token/耗时/首字/账号/用途/错误，重试行展开式列出每次尝试的来源、匿名账号、模型、HTTP 状态、耗时、排队与错误摘要。
- **验证读数**：隔离 Vitest `relay-magpie-usage.test.ts` **12/12** 通过（含新增尝试归一断言）；API 服务与管理路由隔离 TypeScript 0 错（测试文件仅剩 4 条既有诊断）；Web 6 个改动文件隔离 TypeScript 0 错；新增管理路由与 Web 组件/类型/格式文件 Prettier 通过；服务与测试按 HEAD 原风格最小差异（+69/-3 与 +35 行）。共享工作树存在并发未提交改动，采用对象空间提交，不覆盖、不整文件提交。
- **边界说明**：Requests 面板与逐次尝试 UI/接口接线已闭合；至此“洞察页 Requests 逐次尝试 UI/接口接线”从剩余清单移除。仍未落地（不冒称穷尽）：`update-push` 真实签名下载/验签/替换安装与空闲重启、Agent 版本检测与更新、Counting users（零付费不接外部遥测）；其余历史条目以最新批次为准。

### 第 243 批（2026-12-22）：`update-push` 真实清单拉取、流式下载验签、原子替换与空闲重启

- **缺口与目标**：第 197/199 批只落地了签名校验内核、管理端验签接口与安装形态检测，`/v1/magpie/update-push` 在所有形态下都只回答 `unsupported`；本批把发布包形态下的完整执行链真正实现并接线：拉取 `SHA256SUMS` 与 `SHA256SUMS.sig` → 版本/Ed25519 验签 → HTTPS 流式下载产物并核对 SHA-256 → 同目录暂存 + 原子替换 + 旧版本备份 → 落盘复核 → 等待网关空闲后重启。源码/容器/包管理器/目录不可写仍按参考语义拒绝，绝不假装已更新。
- **执行器 `apps/api/src/services/relay-magpie-update-install.ts`**：
  - `fetchMagpieReleaseManifest` 只接受无凭据 HTTPS 发布基地址，并发拉取 `SHA256SUMS`（≤256KB）与 `.sig`（≤8KB），超时 15 秒；非法地址 `update_release_base_url_invalid`、非 2xx `update_manifest_fetch_failed`、超时 `update_manifest_fetch_timeout`。
  - `downloadMagpieUpdateArtifact` 使用既有 `safeFetch`（SSRF 守卫、逐跳重定向复检）流式写入同目录 `wx` 临时文件，默认上限 512MB/5 分钟（`MAGPIE_UPDATE_MAX_BYTES`、`MAGPIE_UPDATE_DOWNLOAD_TIMEOUT_MS`），边写边算 SHA-256，完成时用 `verifySha256Digest` 定长比较签名清单摘要；失败具名返回 `update_download_failed/too_large/empty/hash_mismatch/timeout` 并清理半成品。
  - `applyMagpieUpdatePush` 先调 `verifyUpdatePush`（版本严格新于当前、签名有效、目标文件在清单内），校验安装目录与目标文件可写/不是目录/相对路径拒绝；保留旧文件权限，把旧版本改名为 `<target>.previous`，临时文件原子改名覆盖目标，落盘后再流式计算 SHA-256 复核，不一致立即回滚旧版本并返回 `update_install_verify_failed`；同进程单飞，安装中 `update_in_progress`，等待重启中 `update_restart_pending`。
  - `scheduleMagpieUpdateIdleRestart` 轮询既有网关在途/排队快照与最近请求活动时间（`relay-magpie-concurrency.ts` 新增 `MagpieGatewayIdleState` / `getMagpieGatewayIdleState`，开始/结束请求均刷新活动时间），无在途且空闲满阈值（默认 15 秒，`MAGPIE_UPDATE_IDLE_MS`）后触发重启；默认退出码 0 交给 systemd/Docker restart policy 拉起，等待超时（默认 5 分钟，`MAGPIE_UPDATE_IDLE_TIMEOUT_MS`）放弃并记录 `state:'timeout'`、`errorCode:'update_idle_timeout'`，重启抛错记录 `state:'failed'`、`errorCode:'update_restart_failed'`；`getMagpieUpdateRestartStatus` 可查状态。
- **远程接口 `POST /v1/magpie/update-push`（`apps/api/src/routes/v1-magpie-remote.ts`）**：沿用 API Key 鉴权、禁浏览器请求、要求完整权限网关 Key、`Cache-Control: no-store`。非发布形态继续如实返回 `{code:'unsupported', why, manager?, command?}`；发布形态从服务端环境读取验签公钥 `MAGPIE_UPDATE_PUBLIC_KEY`（不信任请求体自带公钥），版本/当前版本/目标文件支持请求体或 `MAGPIE_UPDATE_VERSION` / `MAGPIE_VERSION` / `MAGPIE_UPDATE_FILE`，清单可请求体直传或从 `releaseBaseUrl` / `MAGPIE_UPDATE_RELEASE_BASE_URL` 拉取，产物地址支持 `artifactUrl/downloadUrl/url` 或环境变量/发布基地址拼接，返回 `{code:'updated', version, file, sha256, bytes, restart, idleAfterMs?}`；具名安装错误原样返回状态码与错误码。`/v1/magpie/update` 行为保持不变。
- **验证读数**：隔离 Vitest `relay-magpie-update-verify.test.ts`（8）、`relay-magpie-update-install.test.ts`（10）、`relay-magpie-remote-api-routes.test.ts`（15）合计 **3 files / 33 passed / 0 failed**，覆盖清单 HTTPS/失败、流式下载成功/哈希不符/超限/空文件/HTTP 失败、完整替换与备份、全新安装、旧版本/坏签名/缺公钥/非法目标拒收、空闲判据、在途请求清空后才重启、忙碌超时放弃、等待重启期间重复安装拒绝、立即重启失败语义、发布形态路由接线与缺公钥/具名错误映射。7 个改动/新增文件仓库 Prettier 全部通过；隔离 TypeScript 检查新增服务/测试与服务改动 **0 错**，路由改动未新增诊断（仅剩改动前已存在的 2 条 `initial.cursor` 可选类型诊断）。
- **边界说明**：`update-push` 的真实下载/验签/替换/空闲重启代码链路与测试已闭合，但当前 API 从源码仓库运行，按参考语义与安装形态检测仍返回 `unsupported/source`，本批未在真实发布包服务器上做线上实弹；默认重启依赖进程守护器重新拉起，本批无 Web/RN 页面改动。仍未落地（不冒称穷尽）：Agent 版本检测与更新、Counting users（零付费不接外部遥测）；其余历史条目以最新批次为准。

### 第 244 批（2026-12-22）：Agent CLI 版本检测与更新（对标 Magpie Agents kept current）

- **缺口与目标**：Magpie 能检测本机各 Coding Agent CLI 的当前版本与最新版本，判断它是厂商自更新、npm、bun、pnpm 还是 Homebrew 安装，并按原安装方式安全更新（含运行中最后一行输出轮询与“更新后版本没变”复核）。平台此前没有对应能力；本批在既有 `relay-agent-config` 体系内补齐，不新增第二套配置/CLI 入口。
- **单一真相源模块（`scripts/lib/relay-agent-config/cli-update.mjs`）**：
  - 规格表 `CLI_AGENT_SPECS` 覆盖 Magpie 的 27 个核心 Agent（Claude Code、Codex、Gemini CLI、Antigravity、Deveco、OpenCode、Qwen Code、Kimi CLI、Crush、Cline、Copilot CLI、Goose、Cursor CLI、Pi、OMP、CodeBuddy、DeepSeek Harness、Grok、Ante、Atomcode、Open Code Review、Snow、MothX、Penguin、omo、Mu、Feynman），记录命令名、npm 包（含旧线/新线）、Homebrew formula、自更新命令、平台限制；兼容 Magpie 短 id（claude / gemini / agy / dsh 等）。
  - 可执行文件查找：先查用户 PATH（Windows 按 PATHEXT 试 `.exe/.cmd/.bat/.com`），再回落 `~/.local/bin`、`~/AppData/Roaming/npm`、pnpm/bun 目录、Homebrew 常见目录与 `.grok/bin` 等；返回 `offPath` 标记，不把回落目录伪装成 PATH。版本读取支持 `--version` 超时、按可执行文件变更缓存与 Windows `.cmd` 经 `cmd.exe /d /s /c` 无窗口执行。
  - 安装来源判定：厂商自更新真实路径（`claude/versions`、`.local/bin/claude.exe`、`.opencode/bin`、`packages/standalone`、`.omp`、`.grok`、`.ante`、`.penguin` 等）优先；其次 Homebrew Cellar/Caskroom、`node_modules/<包名>/`、Windows `.cmd` 垫片文本与 pnpm/bun 路径；无法确定来源返回只读信息、不提供更新。
  - 版本与最新版本：从 CLI 输出提取第一个语义化版本（支持预发布与构建元数据）；`isNewerCliVersion` 完整比较主次修订与预发布优先级（正式版高于同号预发布、数字预发布按数值比较）；npm Registry `/<包>/latest` 查询带 6 秒超时、1MB 上限、15 分钟缓存与失败降级空串；Homebrew 用 `brew info --json=v2`；自更新包若带 npm 发布渠道同步查 npm 最新版（OpenCode 按当前主版本选新/旧包线）。
  - 更新执行：`updateAgentCli` 校验未安装/来源未知/需要管理员/已在更新中并给出中文具名错误；按原管理器的真实可执行文件执行；npm 12+ 追加 `--allow-scripts=<包>`、bun 追加 `--trust`、pnpm 追加 `--allow-build=<包>`（OpenCode 自更新可带最新目标版本）；spawn 全程 `windowsHide: true`，10 分钟默认超时可配；流式截取最后一行输出并原子写入 `~/.ihui-relay/agent-cli-runs.json`，退出后清理记录；成功后清缓存、重读 `--version` 并核对（仍落后最新版或读不到版本均报错并附最后输出），绝不在版本没变时报成功。
  - 运行状态 `getRunningCliUpdates` 清理已退出进程留下的陈旧记录，并返回 `{command,line,startedAt,updatedAt,elapsedMs}`；模块不读取/输出任何 API Key 或登录凭据。
- **CLI 接线（`scripts/relay-agent-config.mjs`）**：新增 `cli list [--offline] [--json]`、`cli update <agent|all> [--dry-run] [--json]`、`cli running [--json]`；`all` 逐个更新并汇总成功/失败，失败退出码 1，JSON 失败时 stdout 保留结构化错误、stderr 输出可读中文信息；`--dry-run` 仅预演计划命令不执行；既有 `--wsl` 前缀自动委托到 WSL 内同一脚本。
- **管理 API（`apps/api/src/routes/admin/relay-agent-config.ts`）**：新增 `GET /api/admin/relay/agent-config/cli`、`GET /api/admin/relay/agent-config/cli/running`、`POST /api/admin/relay/agent-config/cli/:id/update`，全部走既有 `runCli` 子进程单一入口（检测超时 120 秒、轮询 15 秒、更新 11 分钟），保持 requireAdmin 与现有错误格式；不在路由层重复实现版本/安装来源逻辑。
- **Web 面板（`apps/web/app/(main)/admin/relay/insights/components/agent-cli-update-panel.tsx`，平台独占：Web 管理端）**：挂载到运营洞察页 `PluginPiPanel` 之后；展示每个已安装 Agent 的名称、安装来源、版本 → 最新版、可更新徽标、PATH 标记、路径、更新命令与最后一行运行输出/已运行秒数；支持单个更新、“全部更新（N）”、刷新列表；更新中 1.5 秒轮询 `cli/running`；管理员权限/来源未知/只读等情况明确只读；不声称 RN 端有此纯桌面运维后台。
- **验证读数**：`node --test scripts/tests/relay-agent-config-cli-update.test.mjs` **15/15** 通过（版本解析、预发布比较、PATH/回落查找、自更新/npm/bun/pnpm/Homebrew 判定、npm registry 请求与容错、列表检测、真实流式 `.cmd` 执行、运行状态陈旧清理、注入式更新成功/版本未变报错/未安装/来源未知/管理员/并发保护、版本缓存）；隔离 TypeScript 检查 API 路由与 Web 改动文件 **0 错**；6 个改动/新增文件 Prettier 通过；真实 npm Registry 联网预演（脚手架包 2.1.37 → 最新 2.1.355）返回 `via:npm` 与更新命令；同目录假 `claude.cmd` + 假 `npm.cmd` 端到端实跑 `cli update claude --json` 成功完成流式更新并复核版本从 2.1.37 变为 2.1.355、运行记录清空。
- **边界说明**：本批只检测本机已安装的受支持命令行程序（未安装不虚构条目）；静默模式不弹 UAC，需要管理员权限的 npm 全局目录只提示命令而不执行；grok/ante 等无公开 npm 最新版本源的自更新通道目前只识别来源与更新命令，不伪造可更新标记；`update-push` 真实发布包服务器线上实弹仍未做；Counting users 因零付费与隐私约束继续不接外部遥测。其余历史条目以最新批次为准。

### 第 245 批（2026-12-22）：Grok Build / Ante 自更新最新版通道补齐

- **缺口与目标**：第 244 批把 Grok Build 与 Ante 的自更新入口识别与命令补齐了，但因没有 npm 最新版本源，只显示当前版本、不显示“可更新”。本批按 Magpie `grokLatest` / `anteLatest` 的同口径接入两家公开通道，不引入付费或外部遥测。
- **实现（`scripts/lib/relay-agent-config/cli-update.mjs`）**：
  - `fetchGrokLatest`：读取 `~/.grok/config.toml`（或 `GROK_HOME`）的 `[cli].channel`，仅 `alpha` / `enterprise` 走对应通道，其余回落 `stable`；依次请求 `https://x.ai/cli/<channel>` 与 `https://storage.googleapis.com/grok-build-public-artifacts/cli/<channel>`（6 秒超时、响应体最多 256 字节、校验语义化版本、剥离 `v` 前缀），首个可用结果即最新版本。
  - `fetchAnteLatest`：读取 `~/.ante/settings.json`（或 `ANTE_HOME`）的 `channel`，空 / `stable` / `latest` 统一查 stable，`nightly` 等 build 通道按参考语义返回未知；请求 `https://download.ante.run/channels/<channel>/manifest.json` 的 `version`。
  - `CLI_AGENT_SPECS` 的 `grok-build` 与 `ante` 增加 `latest` 回调；`latestForUpdater` 的自更新分支优先调用规格 `latest` 并共用 15 分钟缓存；更新成功后的缓存清理同步删除 `self:<bin>` 键；测试支持注入 `grokReleaseBases` / `anteReleaseBase` 与 `fetchImpl`。
- **验证读数**：`node --test scripts/tests/relay-agent-config-cli-update.test.mjs` **18/18** 通过（新增 Grok 通道文件读取/回退 GCS/非法版本、Ante latest→stable 与 nightly 未知、`checkAgentCli` 自更新最新版与可更新标记）；默认真实网络调用实测返回 `grok=1.0.116`、`ante=0.4.11`；两文件 Prettier 通过。
- **边界说明**：Ante nightly 等非数字版本通道继续不伪造可更新判断；`update-push` 真实发布包服务器线上实弹与 Counting users（零付费不接外部遥测）仍未做，其余历史条目以最新批次为准。

### 第 246 批（2026-12-22）：会话路由状态补齐规则命中与决策前中间态

- **缺口与目标**：第 239 批 `/v1/magpie/route?session=<id>` 的 `rule` 字段固定返回 null，`effort` 只反映请求原始值、未反映路由组规则 `useEffort` 的覆盖，请求在路由组决策完成到首个上游尝试开始之间也没有 `routing` 中间态。本批把规则命中、生效 effort 与决策阶段前移到转发层真实写入，让长轮询在首 token 之前就能看到本轮命中的路由规则。
- **实现（`apps/api/src/services/relay-magpie-route-state.ts`）**：`MagpieSessionRoute` / `MagpieRouteRule` 正式导出，`rule` 结构对齐路由决策 trace（`ruleIndex` / `use` / 可选 `useEffort` / 可选 `intent`）；`normalizeRule` 校验索引为非负整数且 `use` 非空，非法内容归一为 null；`touchMagpieSessionRoute` 支持 `rule` 增量写入与跨阶段保留（后续只更新 model/tries/status 不清空），新请求主动传 `rule:null` 可清空；快照返回规则对象副本，防止外部修改污染进程内状态。
- **实现（`apps/api/src/services/relay-upstream-forwarder.ts`）**：结果类型新增可选 `routeMeta`（只在进程内传递，不进入上游请求）；最外层 `forwardToChannel` 一进入即写入 `status:'routing'` 初始态（asked/group 与原始 effort，model 为空）；路由组分支在 `planRoutingGroupDecision` 完成后、首个成员转发前写入 `rule`、首成员 `model` 与生效 effort（规则 `useEffort` 覆盖原值），并把 `rule/effort` 附到成员返回结果；最终结算保留规则命中，路由组无可用成员返回 `null` 时不清掉已命中的 rule，普通模型请求则清空 rule。
- **验证读数**：`relay-magpie-route-state.test.ts` **5/5** 通过（新增规则命中/跨阶段保留/显式清空/非法索引归零断言）；隔离 TypeScript 检查两个改动服务文件 **MY_DIAGS 0**；三文件 Prettier 通过。
- **边界说明**：本批只补齐 chat/completions 转发链路的规则命中、生效 effort 与决策前中间态；`tries` 的 `tier`/`tier_served` 仍需转发层附加档位证据，Responses/Messages 专用入口尚未全部接入会话路由状态；`update-push` 真实发布包服务器线上实弹与 Counting users（零付费不接外部遥测）仍未做，其余历史条目以最新批次为准。

### 第 247 批（2026-12-22）：用量服务档位 tier_sent / tier_served 写入

- **缺口与目标**：Magpie 用量行区分 `tier_asked`（客户端要求档位）、`tier_sent`（实际向后端发出的服务档位）与 `tier_served`（上游回复声明实际提供的档位，`auto`/`default` 视为未声明）；此前平台只由 `deriveGatewayUsageMetadata` 落 `tier_asked`，fast mode 实际发出的档位与上游回报的 `service_tier` 都未落库。本批把两段档位证据接入真实转发链。
- **实现（`apps/api/src/services/relay-fast-mode.ts`）**：新增导出 `normalizeServedServiceTier`，空值、超长（>32）与大小写 `auto` / `default` 归一为空串，其余去除首尾空白并小写返回，供流式、非流式与后续 route tries 共用单一真相源。
- **实现（`apps/api/src/services/relay-upstream-forwarder.ts`）**：`PipedStreamStats` 新增 `tierServed`（初始 null）；逐帧解析 SSE JSON 时读取 `service_tier` / `serviceTier`，经 `normalizeServedServiceTier` 写入，后续 `default`/`auto` 帧不覆盖已声明的具体档位。
- **实现（`apps/api/src/routes/v1-public.ts`）**：fast mode 计算出实际生效档位 `effectiveServiceTier` 后写入 `magpieUsageMeta.tier_sent`（客户端已显式指定 `tier_asked` 时不覆盖实际发出值）；流式成功、流式中断（partial）与非流式成功三条结算路径分别写入上游回报的 `tier_served`，非流式在插件 `onResponse` 改写前读取原始 `rawJson.service_tier`/`serviceTier`。
- **验证读数**：隔离 Vitest `relay-fast-mode.test.ts` + `relay-pipe-channel-stream.test.ts` **22/22** 通过（新增档位归一、流式 priority 采集与 default 忽略断言）；隔离 TypeScript 检查三份改动生产文件，5 条诊断与 `origin/main` 基线完全一致（均为模型 kind / multipart 类型既有存量，新增改动 **0 错**）；改动文件 Prettier 通过。
- **边界说明**：本批完成用量记录与流式统计两处档位证据写入；`/v1/magpie/route` tries 的 `tier`/`tier_served` 与 `handed_on`（被厂商退回的 try 单独留行）仍待转发层接线，历史条目以最新批次为准。

### 第 248 批（2026-12-22）：会话路由 tries 档位与 tier_served 回填

- **缺口与目标**：Magpie 的 `/v1/magpie/route` 每条 try 带 `tier`（该跳实际发出档位）与 `tier_served`（上游回复声明实际提供档位）；第 246 批补齐 rule/effort/routing 中间态、第 247 批把档位写入用量记录后，会话路由状态里的 tries 仍只有 provider/model/fallback/fail/wire，前端与 Agent 看不到每跳档位证据。本批把两段档位写入 route tries。
- **实现（`apps/api/src/services/relay-upstream-forwarder.ts`）**：`routeTriesOf(attempts, tier?)` 对每条未跳过尝试写入规范化后的发出档位 `tier`（取请求实际 `req.serviceTier`，fast mode 生效档位在进入转发前已落到该字段）；无档位时不写空字段。
- **实现（`apps/api/src/services/relay-magpie-route-state.ts`）**：新增导出 `setMagpieSessionRouteTryTierServed`，用第 247 批同一真相源 `normalizeServedServiceTier` 归一上游回报档位（空值/超长/`auto`/`default` 直接忽略），只回填最后一跳的 `tier_served`，保留原有 tries 副本与 `tier` 等字段，并通过 `touchMagpieSessionRoute` 推高 `seq` 唤醒长轮询；会话不存在或无 try 时返回 null。
- **实现（`apps/api/src/routes/v1-public.ts`）**：流式结算（成功/中途失败均按统计结果）在 `completeMagpieSessionRoute` 后回填 `stats.tierServed`；非流式成功回填 `nonStreamTierServed`，与第 247 批用量 metadata 同源。
- **验证读数**：`relay-magpie-route-state.test.ts` **6/6** 通过（新增 tries 保留发送档位、末跳 tier_served 回填、seq 递增、default 忽略、缺失会话返回 null）；隔离 TypeScript 检查改动生产文件，5 条诊断与 `origin/main` 基线完全一致（均为 model kind / multipart 既有存量，新增改动 **0 错**）；4 个改动文件 Prettier 通过。
- **边界说明**：本批补齐 `/v1/magpie/route` tries 的档位字段；`handed_on`（被厂商退回的 try 单独留行）与 Responses/Messages 专用入口的会话路由状态接入仍待后续批次，历史条目以最新批次为准。

### 第 249 批（2026-12-22）：Responses 入口接入会话路由状态与档位回填

- **缺口与目标**：第 239/246/248 批把 `/v1/magpie/route?session=<id>` 的规则命中、routing 中间态、tries 档位接到 `/v1/chat/completions`，但 `POST /v1/responses`（Codex/Cursor 接入端点）从未读写会话路由状态，长轮询按同一会话看不到 Responses 请求的尝试、served 与档位。本批把 Responses 流式与非流式两分支全部接入既有单一真相源。
- **实现（`apps/api/src/routes/v1-responses.ts`）**：
  - 入口读取 `routeSessionOf(request.headers)`，有会话标识即写入 `status:'routing'` 初始态（asked/routeCallerId），并透传给流式分支；`forwardToChannel` 三条调用（流式内渠道转发、非流式 relay 与流式聚合回退）全部附带 `routeSession` / `routeCallerId`，复用转发层的 tries、规则与 tier 记录。
  - 流式结束在 `finally` 统一 `completeMagpieSessionRoute`（success/partial/error，served 取渠道转发成功时的 `provider/model`）；非流式成功、ai-service 不可用、上游 `data.error` 与异常分支均写完成态，不把会话永久留在 routing。
  - `aggregateRelayStream` 增读 SSE 帧里的 `service_tier`/`serviceTier`，非流式 JSON 与流式分支同样读取，经 `normalizeServedServiceTier` 归一后调用 `setMagpieSessionRouteTryTierServed` 回填末跳 `tier_served`（`auto`/`default` 忽略），与用量行同源。
- **验证读数**：隔离 TypeScript 检查 `v1-responses.ts`，3 条诊断与 `origin/main` 基线完全一致（`coerceUsageTokenCount` / `privacyMaskMeta` / Fastify `compress` 均为存量依赖版本问题，改动新增 **0 错**）；改动文件 Prettier 通过；会话路由状态单测沿用第 248 批 6/6 通过。
- **边界说明**：本批把 Responses 路由接入会话路由状态与 tier_served；`/v1/messages`（Anthropic）仍走 ai-service/pi 通道、尚未读写会话路由状态，`handed_on` 独立行仍待后续批次，历史条目以最新批次为准。

### 第 250 批（2026-12-22）：Messages 入口接入会话路由状态与用量档位

- **缺口与目标**：第 247/249 批已把用量档位与 Responses 会话路由状态接通，但 `POST /v1/messages`（Anthropic 原生端点）仍完全不读写会话路由状态，fast mode 生效档位与上游回报的 `service_tier` 也未落入其调用日志与 route tries。本批补齐 Messages 入口。
- **实现（`apps/api/src/routes/v1-messages.ts`）**：
  - 入口按 `routeSessionOf(request.headers)` 写入 `status:'routing'` 初始态（asked/routeCallerId），流式分支透传 `routeSession`/`routeCallerId`；流式 `finally` 统一写完成态（success/partial/error），非流式成功、上游不可用、`data.error` 与异常分支均写完成态，避免会话永久停留在 routing。
  - fast mode 计算出的实际生效 `fastModePlan.serviceTier` 写入用量 `tier_sent`（已有显式值不覆盖）；流式逐行解析 `data:` 帧读取 `service_tier`/`serviceTier`，非流式读取响应 JSON 同名字段，经 `normalizeServedServiceTier` 归一后写入流式/非流式调用日志 `tier_served` 并调用 `setMagpieSessionRouteTryTierServed` 回填路由尝试。
- **验证读数**：隔离 TypeScript 检查 `v1-messages.ts`，1 条诊断（`privacyMaskMeta` 依赖版本来源）与 `origin/main` 基线完全一致，新增改动 **0 错**；改动文件 Prettier 通过；会话路由状态单测沿用第 248 批 6/6 通过。
- **边界说明**：本批补齐 Messages 的会话路由完成态与档位写入；该入口当前走 ai-service/pi 直转、不经过渠道 `forwardToChannel`，因此路由 `tries` 仍为空数组（served 也为 null），若后续 Messages 接入渠道转发会自动填充；`handed_on` 独立行仍待后续批次，历史条目以最新批次为准。

### 第 251 批（2026-12-22）：Responses 入口接入 fast mode 与档位下发

- **缺口与目标**：第 247 批把 fast mode 的 `tier_sent`/`tier_served` 接进 chat 与 Messages，但 `POST /v1/responses` 仍未调用 `resolveFastModePlan`，`X-IHUI-Fast-Mode` / `RELAY_FAST_MODE` 与客户端 `service_tier`/`serviceTier`/`speed` 不会下发给上游，route tries 也拿不到实际服务档位。本批补齐 Responses 入口。
- **实现（`apps/api/src/routes/v1-responses.ts`）**：
  - 入口按请求体 `service_tier`/`serviceTier`、`speed`、请求头 `X-IHUI-Fast-Mode` 与环境变量 `RELAY_FAST_MODE` 解析 `fastModePlan`；实际生效 `serviceTier` 写入 `magpieUsageMeta.tier_sent`（已有显式值不覆盖）。
  - `openaiBody` 写入 `service_tier` 与 Claude 原生 `speed` 字段，随参数覆盖与 ai-service 回退链路一并下发；流式 `streamResponses` opts 新增 `serviceTier`，并在渠道 `forwardToChannel` 请求中透传；非流式两条 `forwardToChannel` 调用同样透传 `serviceTier`，使上游收到档位、转发层 route tries 记录 `tier`。
- **验证读数**：隔离 TypeScript 检查 `v1-responses.ts`，3 条诊断（`coerceUsageTokenCount`、`privacyMaskMeta`、Fastify `compress` 存量依赖）与 `origin/main` 基线完全一致，新增改动 **0 错**；改动文件 Prettier 通过。
- **边界说明**：fast mode 的档位解析与下发现已在 chat / Messages / Responses 三个主要入口一致；`handed_on` 独立行与汇总排除仍在后续批次，历史条目以最新批次为准。

### 第 252 批（2026-12-22）：用量账本 `handed_on` 行按 Magpie 语义排除请求计数

- **缺口与目标**：Magpie 参考文档明确「被厂商拒绝/退回的 try 保留独立行（记录计费与原因）并标记 handed_on，不计入 requests」；平台 `UsageRow` 已映射 `handed_on`，但 `summarizeUsageRows` / `buildUsageSummary` 仍把它当作普通请求计入 requests、failed、分组排行、会话请求数和 through/direct 请求数。
- **实现（`apps/api/src/services/relay-magpie-usage.ts`）**：
  - 新增内部判定 `isHandedOnRow`；`summarizeUsageRows` 对 `handed_on:true` 行保留 token、cache、cost 汇总，但不计入 `total.requests`、`failed`，分组 `requests` 不增加（`tokens` 仍累计）；仅有 handed_on 行的会话不再新建，已有会话只累加 token 不计请求数。
  - `usageThroughAndDirect` 对 handed_on 行同样不计 through/direct/reported 请求数，token 仍保留。
- **验证读数**：新增用例覆盖 handed_on 行与非 handed_on 行混排、仅 handed_on 会话不生成、token/cost 保留且请求/失败/分组/会话请求数排除；隔离 Vitest `relay-magpie-usage.test.ts` **13/13 通过**；改动文件 Prettier 通过。
- **边界说明**：本批修正用量汇总口径；转发层「每次失败尝试额外落一条 handed_on 独立日志行」涉及调用日志写入与计费流水拆分，尚未在本批改动，保留为后续独立批次评估。

### 第 254 批（2026-12-22）：Anthropic Messages 令牌计数端点 `/v1/anthropic/messages/count_tokens`

- **缺口与目标**：Magpie 参考文档端点表包含 `POST /v1/messages/count_tokens`；平台 Anthropic 原生入口因裸 `/v1/messages` 被发布消息占用而统一挂在 `/v1/anthropic`，此前只有 `/v1/anthropic/messages`，缺少本地 token 计数端点。
- **实现**：
  - `apps/api/src/services/anthropic-adapter.ts` 新增 `countAnthropicInputTokens`，复用全站唯一 `estimateTextTokens` 口径，统计 `system`、`messages`、`tools` 的可读文本（text/thinking/tool_use/tool_result），对 image/document 媒体块跳过 base64 大字段并给固定占位估算（1600 tokens），每条消息加 4 tokens 结构开销，空输入返回下界 1。
  - `apps/api/src/routes/v1-messages.ts` 在既有插件内新增 `POST /messages/count_tokens`（实际对外路径 `/v1/anthropic/messages/count_tokens`），鉴权走 `requireApiKeyAuth + requireCapability('chat:write')`，Zod 校验 `model` 与 `messages` 必填，返回 `{ input_tokens }`，不调用上游、不扣费、不记调用日志。
- **验证读数**：新增 `anthropic-count-tokens.test.ts` 2 个纯函数用例；`v1-messages.test.ts` 新增 2 个路由集成用例（成功返回且 fetch 未被调用、缺 model 返回 400）；隔离 Vitest 共 26/27 通过，唯一失败为既有「路由归属」用例按隔离文件位置读取 `routes/index.ts` 的路径型失败，与本次改动无关；隔离 TypeScript 本次两文件 0 新增诊断；Prettier 通过。
- **路径边界**：Magpie 原文的裸 `/v1/messages/count_tokens` 与平台 `/v1/messages` 发布消息路由冲突，沿用平台既有 `ANTHROPIC_BASE_URL=/v1/anthropic` 约定，不抢占裸路径。

### 第 255 批（2026-12-22）：Codex 模型目录端点 `GET /v1/codex/models`

- **缺口与目标**：Magpie 参考文档提供 `GET /v1/codex/models`，让另一台电脑上的 Codex 通过 `model_catalog_url` 读取网关可见模型（Codex 形状，不是 OpenAI `/v1/models` 形状）；平台此前只有 `/v1/models`。
- **实现**：
  - 新增 `apps/api/src/services/relay-codex-catalog.ts`：`buildCodexModelCatalog` 消费平台 `/v1/models` 已算好的条目，映射为 Codex `model_catalog_json` 形状（`models[]`：slug/display_name/context_window/effective_context_window_percent/思考档位/工具与图片能力/truncation_policy 等），字段口径与 `scripts/ops/sync-codex-catalog.py` 的 `build_entry` 对齐；不另查库、不复制可用性判据。超过 1 MiB 时按 Magpie 语义保留靠前条目并返回 `leftOut`。
  - `apps/api/src/routes/v1-public.ts` 新增 `GET /codex/models`（实际路径 `/v1/codex/models`），鉴权 `requireApiKeyAuth + requireCapability('models:read') + requireApiKeyQuota()`，复用 `fetchModels(userId, false, 'chat')` 与 `listPiGatewayModels()` 合并去重；超限时写 `X-Magpie-Left-Out` 响应头。
- **验证读数**：新增 `relay-codex-catalog.test.ts` 3 个纯函数用例（映射/去重/能力/裁剪/空输入）隔离 Vitest **3/3 通过**；新增服务 0 条 TS 诊断，新增路由行无新增诊断（存量 v1-public 诊断来自本机旧依赖，隔离检查仅报基线项）；Prettier 通过。
- **边界说明**：目录键粒度（组合键/路由组只展示可用成员）由平台 API Key 模型范围决定，本批复用现有鉴权与目录可见性；`base_instructions` 与平台本机目录一致保持空串，由 Codex 使用自带默认指令，避免存储约 21KB 重复文案。

### 第 256 批（2026-12-22）：网关侧 Agent 配置生成 `POST /v1/magpie/agent-config`

- **缺口与目标**：Magpie 参考文档支持远端脚本向网关请求某台电脑上的 Agent 配置文件（codex / claude-code / opencode / dsh），要求不写 Key 明文、不给浏览器页面、只接受完整权限网关 Key；平台此前只有本机 Web 管理端的 `/api/admin/relay/agent-config` 写本机文件，没有网关侧无落盘生成接口。
- **实现**：
  - 新增 `apps/api/src/services/relay-agent-config-files.ts`：复用既有 `scripts/relay-agent-config.mjs apply` 生成器（在临时 HOME 运行并读回产出，用完即删），把生成文件后处理成不落 Key 的远端形态——codex 用 `env_key` + `model_catalog_url=/v1/codex/models` 并删除 `[auth] api_key`；claude-code 删除 env 内 Key 改用跨平台 `apiKeyHelper` 读环境变量；opencode 替换为 `{env:NAME}`；dsh 写入 `apiKeyEnv`。支持 `gateway` 归一（去掉尾部斜杠与 `/v1`）、`key_env` 合法性校验、临时 Key 哨兵残留学验。
  - `apps/api/src/routes/v1-magpie-remote.ts` 新增 `POST /v1/magpie/agent-config`：`requireApiKeyAuth` + `assertMagpieFullAccess` 全权限校验；`hasBrowserHeaders` 命中 `Origin/Sec-Fetch-*` 一律 403；不支持的 Agent 返回 422 `agent_config_unsupported` 与可支持列表；`model` 缺省取 `models[0]`。
- **验证读数**：新增 `relay-agent-config-files.test.ts` 3 个用例（URL/变量名校验、四类 Agent 后处理不留哨兵、真实调用生成器产出 codex 配置且目录清理）隔离 Vitest **3/3 通过**；新增服务 0 条 TS 诊断、新增路由行无新增诊断；Prettier 通过。
- **边界说明**：子进程 `windowsHide: true` 静默运行，不弹控制台窗口；只生成文件内容，不写服务器本机 Agent 目录，临时目录在 finally 清理。

### 第 257 批（2026-12-22）：Anthropic Messages 会话路由状态补齐 tries / served / fail

- **缺口与目标**：平台 `POST /v1/anthropic/messages` 走 ai-service 或 Pi 插件直转，不经过 `forwardToChannel`；入口虽然已经调用 `touchMagpieSessionRoute` 建立会话，但 `tries` 始终为空、`model` 为 null、`served` 恒为 null，失败时也没有 `fail`，`GET /v1/magpie/route?session=...` 看不到这一跳的实际路由结果。此外配额不足、隐私脱敏拦截/异常、Pi 非流式转发失败这几个早退路径没有收口会话状态，会话会永远停在 `routing`。
- **实现**：
  - `apps/api/src/services/relay-magpie-route-state.ts` 新增 `setMagpieSessionRouteTryFail`，只修改最后一跳 `tries[last].fail`，保留该跳已有 `tier` / `fallback` / `wire` 等字段并推高 `seq`；空值、无会话、无尝试返回 null，与既有 `setMagpieSessionRouteTryTierServed` 同一边界风格。
  - `apps/api/src/routes/v1-messages.ts` 在 fast mode 解析后按全站 `modelToProviderCode` 口径登记单跳 `{provider, model, wire}` 并携带发送档位 `tier`，同时写入顶层 `model`；成功完成时 `served=${provider}/${model}`，流式成功同样回填；上游 HTTP 失败、业务 error、网络异常、半途断流与 Pi 转发失败分别回填 `tries.fail`；配额不足、隐私脱敏拦截/异常也在返回前把会话收口为 `done:true, status:error`。
- **验证读数**：隔离 Vitest 共 33 个用例，32 通过，唯一失败为既有「路由归属」用例按隔离路径读取 `routes/index.ts` 的 ENOENT（与本次改动无关）；其中 `relay-magpie-route-state.test.ts` 7/7 通过（新增失败回填用例 1 个），`v1-messages.test.ts` 25/26 通过（新增非流式失败落路由 error + `fail=http 500` 用例，并在非流式/流式/F-89 半途断流用例中钉住 `tries` / `served` / `fail`）；隔离 TypeScript 两文件 **0 诊断**；Prettier 通过。
- **边界说明**：该入口仍是直转单跳，不模拟路由组多跳尝试；流式仅在未出错时回填 `served`，半途断流保留真实 `partial` 状态与错误摘要，不冒充满血成功。

### 第 258 批（2026-12-22）：OpenAI Responses WebSocket 入口 `GET /v1/responses`

- **缺口与目标**：Magpie 端点表把 `/v1/responses` 描述为「HTTP, streamed as SSE, or a WebSocket as Codex speaks it」；平台此前只有 `POST /v1/responses` 的 HTTP/SSE 实现和自定义帧协议 `/ws/relay/chat`，Codex 直连 `wss://<网关>/v1/responses` 无法建立连接。
- **实现**：
  - 新增 `apps/api/src/services/relay-responses-ws.ts`：`buildResponsesWsForwardPayload` 校验 `{type:"response.create", ...}`、剥离 `type` 并强制 `stream:true`；`parseResponsesSseEvents` 把既有 HTTP 路由生成的 SSE 文本解析为 OpenAI Responses 事件对象（支持多行 data、注释、`event:` 名补齐、`[DONE]` 与坏帧跳过）；`responsesWsForwardHeaders` 仅转发鉴权/调用方/fast mode 白名单头，不带 Origin、Upgrade、Sec-WebSocket-*；`responsesWsErrorFromResponse` 把 HTTP 错误体转换为 Responses WebSocket `error` 事件。
  - 新增 `apps/api/src/plugins/ws-responses.ts` 并在 `server.ts` 的 `wsRelayChat` 之后注册：`GET /v1/responses` 走 `{ websocket: true, preValidation: [requireApiKeyAuth] }`，单连接串行处理多轮 `response.create`，通过子插件 `server.inject('POST /v1/responses')` 复用既有 HTTP 路由（鉴权、模型/路由组解析、上游转发、计费、SSE 事件构造全部单一真相源，不重复实现）；上游非 2xx 转 `error` 帧，200 但无可解析事件转 502 `empty_response`，单帧上限 2 MiB（413 `payload_too_large`），异常不关闭连接。
- **验证读数**：新增 `apps/api/tests/relay-responses-ws.test.ts` 隔离 Vitest **6/6 通过**（响应体/错误体/头白名单纯函数 3 例；真实 `@fastify/websocket` + `ws` 客户端集成 3 例：单连接两轮 response.create 且逐事件回推、非法帧/坏 JSON/上游 400 不断连、200 空响应转 502）；新增服务与插件隔离 TypeScript **0 诊断**，`server.ts` TS 转译 0 语法诊断；改动文件 Prettier 通过。
- **边界说明**：本批通过进程内注入复用现有 HTTP 路由，事件在完整 SSE 响应生成后按原顺序逐帧回推（非边生成边转发）；`previous_response_id` 等状态语义沿用现有 `POST /v1/responses` 的能力，未新增第二套响应存储。`/ws/relay/chat` 自定义帧协议保持不变，二者按路径分流。

### 第 259 批（2026-12-22）：配额历史端点 `GET /v1/magpie/quotas/history`

- **缺口与目标**：Magpie 提供 `GET /v1/magpie/quotas/history`（按 `provider` / `user` / `days` 返回每个账号各窗口的剩余百分比曲线，数据落 `quota-history.json`），平台此前只有当前配额快照，没有历史留存与查询入口。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-quota-windows.ts`：把 `normalizeQuotaWindows` 从 `relay-magpie-remote-serving.ts` 抽出为单一真相源，原文件继续 re-export，现有导入方不变。
  - 新增 `apps/api/src/services/relay-magpie-quota-history.ts`：按账号/窗口把 `left` 读数落盘到 `IHUI_MAGPIE_ADMIN_DIR/quota-history.json`（默认 `~/.ihui-relay/magpie-admin`），只存 at/left/start/resetsAt/limit；对齐 Magpie 采样规则（同周期 5 分钟间隔、30 秒覆盖、连续同值保留首尾、重置跨周期判定、中退丢弃、45 天保留、单窗口最多 6000 点），同进程写队列串行 + 临时文件原子替换；查询支持 days/provider/user 与可见 Provider 范围，并带上范围起点前一个点；损坏文件改名 `.corrupt-<时间戳>` 留证后重建。
  - `apps/api/src/services/relay-magpie-remote-serving.ts`：新增 `listMagpieQuotaProvidersForCaller` 复用既有配额权限/允许模型范围过滤，`recordMagpieQuotaHistoryForCaller` 记录当前快照；`listMagpieQuotasForCaller` 改为复用同一 helper，不复制权限逻辑。
  - `apps/api/src/routes/v1-magpie-remote.ts`：新增 `GET /v1/magpie/quotas/history`，走 `requireApiKeyAuth` + 配额可见范围，先记录当前快照再返回 `{ data: QuotaHistory[] }`；provider 精确匹配、user 小写归一、days 非数字/越界回落 45 天；现有 quotas/cards/refresh 读取后异步尽力记录历史；响应 `Cache-Control: no-store`。
- **验证读数**：新增 `relay-magpie-quota-history.test.ts` 6 个用例（落盘字段、采样合并、跨周期另起、范围前点、45 天清理与 days 解析、损坏文件留证）；`relay-magpie-remote-api-routes.test.ts` 新增 HTTP 用例（记录快照、provider/user/days 过滤、文件落盘、受限 403、匿名 401，共 16/16）；既有 `relay-magpie-remote-serving.test.ts` 8/8；隔离 Vitest 3 文件 **30/30 通过**；新增与改动服务隔离 TypeScript **0 诊断**（`v1-magpie-remote.ts` 仅既有 route-events 的 `initial.cursor` 2 条基线诊断）；改动文件 Prettier 通过。
- **边界说明**：`quota-history.json` 按 Magpie 约定只存配额数字，不存 Token、提示词或账号凭据；历史按当前调用 Key 可见 Provider 过滤，受限 Key 看不到范围外账号历史；`POST /v1/magpie/quotas/refresh` 仍只读平台数据库快照、不向厂商发请求（沿用既有边界）；查询范围起点前一个点按 Magpie 语义保留，用于曲线接到区间边缘。

### 第 260 批（2026-12-22）：Key 余额历史 `balance-history.json` 与配额趋势

- **缺口与目标**：Magpie 在 `balance-history.json` 按 Provider/Key 记录余额时间点，配额卡片展示 14 天余额曲线并由最近 7 天最小二乘拟合给出 `perDay` / `runOut`；平台配额条目此前只有当前 `balance` 数字，没有历史与趋势。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-balance-history.ts`：按 `provider|key:<id>` 落盘 `IHUI_MAGPIE_ADMIN_DIR/balance-history.json`（原子替换、损坏文件改名 `.corrupt-<时间戳>` 留证、同进程写队列串行）；采样对齐 Magpie（45 天保留、单 Key 4000 点、5 分钟内下降覆盖最后一点、同值折叠、充值/首次消费拐点保留）；趋势 14 天展示、7 天最小二乘拟合（至少 3 点且跨度 ≥24 小时）、30 分钟内微小上跳不计入拟合、充值清空拟合重新起算、`runsOut` 最远 365 天且最新点 ≤0 不给耗尽时间；只存时间与数值。
  - `apps/api/src/services/relay-magpie-remote-serving.ts`：`buildQuotaEntries` / `buildQuotaCards` 支持可选 `balanceTrends`，Key 条目与卡片新增 `balanceTrend`，卡片补 `balance` 数值；无历史时响应形状不变。`listMagpieQuotasForCaller` 读取并附带趋势；`recordMagpieQuotaHistoryForCaller` 同时写入配额历史与余额历史。
  - `apps/api/src/routes/v1-magpie-remote.ts`：`GET /v1/magpie/quotas/history` 同时尽力记录 Key 余额历史，失败不影响配额查询响应；现有 quotas/cards/refresh 的异步记录入口同步写两类历史。
- **验证读数**：新增 `relay-magpie-balance-history.test.ts` 6 个用例（落盘、采样折叠、线性拟合、充值重算、损坏重建、45 天清理）；`relay-magpie-remote-serving.test.ts` 增至 9/9（趋势透传）；`relay-magpie-remote-api-routes.test.ts` 16/16（配额历史同时落 `balance-history.json`）；隔离 Vitest 4 文件 **37/37 通过**；隔离 TypeScript 新增服务与改动文件 **0 新诊断**（`v1-magpie-remote.ts` 仅既有 `initial.cursor` 2 条基线诊断）；Prettier 通过。
- **边界说明**：只记录 Provider `keyList` 中的数值型余额（API Key 余额），账号套餐窗口由第 259 批 `quota-history.json` 负责；余额文件不含 Key 名称、Token 或账号凭据；`balanceTrend` 为可选增量字段，不影响旧客户端；历史读取失败按无趋势处理。

### 第 261 批（2026-12-22）：配额缺口记录 `quota-misses.json` 与历史响应 `misses`

- **缺口与目标**：Magpie 用 `quota-misses.json` 记录某账号一段没有新配额读数的区间并随 `GET /v1/magpie/quotas/history` 返回 `misses`：读失败保留厂商原文原因 `why`，沿用旧读数保留旧读数时刻 `held`。平台此前只会在读取成功时追加历史点，失败或空窗口时查询只看到曲线中断，不知道原因。
- **实现**：
  - `apps/api/src/services/relay-magpie-quota-windows.ts`：抽出 `parseQuotaTimeMs` / `isoQuotaSeconds` 为配额历史与缺口记录共用的时间工具。
  - 新增 `apps/api/src/services/relay-magpie-quota-misses.ts`：按账号键落盘 `IHUI_MAGPIE_ADMIN_DIR/quota-misses.json`（原子写、损坏改名 `.corrupt-<时间戳>` 留证）；`why` 裁剪 300 字加省略号；同因同 `held` 1 小时内续写，结束时刻推进满 5 分钟才落盘；45 天清理、单账号最多 400 段；支持 readError/error 失败原因、readDeferred 延后、asOf/readAt 旧读数时刻；平台快照无厂商错误原文时用 `healthStatus=down` 记平台原因，或历史最后成功读数超过 10 分钟记 `held`，不编造读数。
  - `apps/api/src/services/relay-magpie-quota-history.ts`：`recordNow` 不再因本次无窗口点直接返回，仍为未产生新读数的账号记录缺口；查询按 `sinceMs` 附带 `misses`（仅对有历史曲线的账号，形状与 Magpie 一致）；`QuotaHistoryAccount` / 账号输入类型补可选 `misses` 与错误/时间元数据字段。
- **验证读数**：新增 `relay-magpie-quota-misses.test.ts` 5 个用例（失败原因裁剪与续写落盘、10 分钟 held 阈值、readDeferred/asOf 与 healthStatus down、45 天/400 段清理与损坏留证、按 since 过滤 miss）；隔离 Vitest 5 文件 **42/42 通过**；隔离 TypeScript 新增/改动服务 **0 新诊断**（仅 `v1-magpie-remote.ts` 既有 `initial.cursor` 2 条基线）；Prettier 通过。
- **边界说明**：`misses` 为可选增量字段，无缺口时响应形状不变；平台 Provider 账号快照当前没有厂商错误原文与读取时刻字段，因此优先读可选元数据，缺失时只用健康状态或历史最后读数时刻兜底；该能力只随远端配额历史接口返回，本批无 Web/RN 页面改动。

### 第 262 批（2026-12-22）：Magpie 原生接口透传 `/v1/magpie/native/<provider>/<path>`

- **缺口与目标**：Magpie 提供 `/v1/magpie/native/<provider>/<path>`：用供应商自己的 API Key 把任意 GET/POST/PUT/PATCH/DELETE 请求按原路径、原查询串、原请求体送到供应商主机（不落在 base URL 的 `/v1`、`/api/v3` 路径下），响应原样流式返回；平台此前只有 OpenAI 形状的转发路由，供应商私有 API（Ark 视频任务、文件、批处理等）无法经网关直通，且直接把厂商 Key 交出去有泄露风险。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-native.ts`：`parseMagpieNativeRawUrl` 从原始 URL 切出 provider、未解码路径与查询串；`decodeMagpieNativePath` 解码后拒绝空路径、开头斜杠、反斜杠/NUL/控制字符、`://`、协议 scheme 与 `.`/`..` 段（编码穿越同样拦截）；`nativeQueryWithoutGatewayKey` 去掉 `?key=`；`buildMagpieNativeTargetUrl` 普通路径只取 baseUrl 协议+主机再拼 `/`+原始路径，Ark 短路径保留 base 路径；`isArkNativeShortPath` 按 Magpie 方法表识别 `images/generations` 与 `contents/generations/tasks[/<id>]`；请求头剥离调用方 Authorization / x-api-key / x-goog-api-key / Cookie / 代理身份头 / 逐跳头 / `X-Magpie-*` / `Sec-*`，再按 openai、anthropic、gemini 三种协议重签（Bearer / x-api-key / x-goog-api-key）并补平台 UA；响应头剥离逐跳头、Set-Cookie、HSTS/Alt-Svc 与 fetch 已解压后的 content-encoding/content-length；`extractNativeUsage` 从 JSON 与 SSE 响应识别 OpenAI / Anthropic / Gemini / Ark 的 usage 字段并提取 input/output/cache/reasoning。
  - `apps/api/src/services/relay-magpie-admin-providers.ts`：新增 `getMagpieProviderNativeTarget`（仅服务端使用、绝不回显密钥）。只服务已启用且以 API Key 接入的供应商：默认 Key 被 clear/offUntil 停用时回退到按 priority 排序的首个启用且未临时下线的 Key 池条目；只有登录账号、无可用 Key、远程 Magpie Provider 均拒绝；同时返回协议（generativelanguage.googleapis.com 强制 Gemini 签名，否则按 Key 协议/Provider apiFormat）、`noModels`（Select none）、Ark 判定与停用模型列表。
  - 新增 `apps/api/src/services/relay-magpie-native-log.ts`：每次透传写一条 `llm_call_logs` 流水（`costCents: 0` 不扣费、`rawRetained: false` 不落原文，`metadata.purpose/operation/via = native`，记 token、耗时、上游状态码、Key 名称与请求方法/路径），供 `/v1/magpie/usage/*` 的 Requests 与用量统计直接读取。
  - 新增 `apps/api/src/routes/v1-magpie-native.ts` 并在 `routes/index.ts` 注册：独立子插件内用 buffer 解析器保留原始请求体字节；只允许五种方法（其余 405 + Allow）；沿用 `requireApiKeyAuth` 与 `assertMagpieFullAccess`（只读 Key / 受模型、账号、预算限制的受限 Key 一律 403）；`noModels` 拒绝普通路径但放行 Ark 媒体短路径；请求体 JSON `model` 命中停用模型拒绝；用 `fetch` 流式读取上游响应经 `reply.raw` 边到边回写并监听客户端断开中止，流结束后异步记流水；上游不可达返回 502 并记失败行；上游 4xx/5xx 原样回传并记 error 行。
- **验证读数**：新增 `relay-magpie-native.test.ts` 14 个用例（8 个纯函数用例：URL/查询切分、路径穿越拦截、目标主机拼接与 Ark 短路径、请求头剥离与三协议签名、model 提取、四种厂商 JSON/SSE 用量提取、捕获上限；6 个 Fastify 注入用例：GET 完整透传与用量流水、POST 请求体字节原样与 Anthropic SSE 流式 token、Gemini 签名、受限 Key/账号型供应商/路径穿越/Select none/停用模型/未授权拒绝、Ark 短路径放行与普通模型路径拒绝、上游连接失败 502 与上游 401 原样回传）；隔离 Vitest 6 文件 **56/56 通过**；隔离 TypeScript 新增/改动服务与路由 **0 诊断**（仅 `v1-magpie-remote.ts` 既有 `initial.cursor` 2 条基线）；Prettier 通过。
- **边界说明**：本批为纯后端网关入口，无 Web/RN 页面改动；与 Magpie 的差异一是暂未实现 Settings › Privacy & Security 的脱敏掩码（平台当前无对应设置项，原样透传），二是账号 OAuth / 订阅 / 远程 Magpie 供应商明确不支持原生透传（返回 403 `native_key_required` / `native_remote_unsupported`），三是 `modelOff` 只按平台模型表 `enabled=false` 判定，平台未登记的模型放行由供应商自行判断；原生透传不经过平台计费（`costCents=0`），且只记录首尾 4 MiB 响应字节用于 token 提取，响应本身完整流式回传。

### 第 263 批（2026-12-22）：设置 MCP `/mcp/magpie/settings`

- **缺口与目标**：Magpie 提供本机回环专用的设置 MCP 服务 `/mcp/magpie/settings`（服务器名 `magpie-settings`），让本机 Coding Agent 通过 5 个工具读取配置、列出模型与设置、修改路由默认值和每日预热，并为某个 Agent 切换模型；该服务拒绝浏览器来源与受限 Key，且绝不读写 Key / Token / 登录凭据。平台此前只有 Web 管理端的 `/api/admin/relay/agent-config` 与本机 CLI，Coding Agent 无法经 MCP 读写这些设置。
- **实现**：
  - 新增 `apps/api/src/services/relay-agent-config-cli.ts`：导出 `resolveRelayAgentConfigCliPath`（从自身目录和 `process.cwd()` 逐级向上查找 `scripts/relay-agent-config.mjs`，兼容仓库路径与隔离测试路径）、`runRelayAgentConfigCli`（`execFile` + `windowsHide: true`、60 秒超时、16 MiB 缓冲、错误摘要截断 800 字）、`parseRelayAgentConfigJson`；`apps/api/src/routes/admin/relay-agent-config.ts` 删除本文件内重复的 CLI 定位/调用/JSON 解析实现并改为复用该单点，路由行为不变。
  - 新增 `apps/api/src/services/relay-magpie-settings-mcp.ts`：定义与 Magpie 同名且同 schema 的 5 个工具——`get_config`（复用 `relay-agent-config status --json`，只回显已配置/已存在配置的 Agent 及 `baseUrl/model/apiKeyMasked`，不回显明文 Key）、`list_models`（列已配置供应商模型，支持 `query/limit`，默认 50、上限 200，返回 `total/truncated`）、`list_settings`（路由默认 3 项 + 每日预热 3 项）、`set_setting`（严格校验后分别调用 `updateRoutingDefaults` / `updateMagpieWarmupSettings`）、`set_agent_model`（复用 `relay-agent-config apply <agent> --model <model> --json`，返回脱敏摘要）；`listMagpieProviders` 输出经过脱敏，只保留配置摘要与 `key_count/account_count` 计数，绝不含 `keyList/accounts` 明细；另导出 `buildMagpieSettingsMcpDispatchConfig` 与 `buildMagpieSettingsMcpServerCard`。
  - 新增 `apps/api/src/routes/magpie-settings-mcp.ts`：提供 `POST/GET /mcp/magpie/settings`；`preHandler` 链先 `localSettingsGate`（非回环 403 `local_only`、带 `Origin/Referer/Sec-Fetch-*` 403 `browser_forbidden`、回环但非本机 Host 403 `gateway_key_rebind`，复用 `isLoopbackIp/hasBrowserHeaders/isLoopbackHost`），再 `requireApiKeyAuth`；处理器依次校验 `assertMagpieFullAccess`（受限/只读 Key 403）、`requireEntryPermission({ entry: 'mcp' })`，经 `runTool` 记录 `recordCall` 调用流水（成功/失败都记），调用 `dispatchMcpPayload` 分发 JSON-RPC；响应加 `Cache-Control: no-store` 与 `X-Content-Type-Options: nosniff`。
  - `apps/api/src/routes/index.ts` 导入并注册 `magpieSettingsMcpRoutes`（紧邻既有 `magpieToolsMcpRoutes`）。
- **验证读数**：新增 `apps/api/tests/relay-magpie-settings-mcp.test.ts` 11 个用例（GET 服务卡片、initialize/tools/list、`get_config` 脱敏与调用流水、`list_models` 过滤/limit/截断/非法参数、`list_settings`、`set_setting` 路由默认值持久化与非法值拒绝、`set_setting` 预热落盘、`set_agent_model` 真实 CLI 写模型并在 `get_config` 可见及非法 Agent 拒绝、非回环/浏览器/Referer/Sec-Fetch/Host 重绑定 403、受限 Key 403 不执行、缺 Key 401）；隔离 Vitest **11/11 通过**；隔离 TypeScript 新增/改动文件 **0 诊断**（依赖图基线 TOTAL_DIAGS 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 入口，无 Web/RN 页面改动；要求本机回环访问且持有完整权限网关 API Key（与平台既有 `/mcp/magpie/*` 均需 API Key 的边界一致，比 Magpie 更严格）；`get_config` 的 `agents` 只列已配置/存在配置的 Agent，`agents_supported` 给支持总数，避免输出 100+ 空配置项；`set_agent_model` 只改模型字段，不改网关地址与 Key；`list_models` 读取已配置供应商模型而非实时拉取 `/v1/models`；`set_setting` 只覆盖平台已有可设置项（路由默认 3 项 + 每日预热 3 项），不扩到 Key/账号/供应商增删；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 264 批（2026-12-22）：本机会话 MCP `/mcp/magpie/sessions`

- **缺口与目标**：Magpie 提供本机回环专用的会话 MCP 服务 `/mcp/magpie/sessions`（服务器名 `magpie-sessions`），让本机 Coding Agent 通过 `search_sessions` / `read_session` 找回不同 Agent 的历史对话、决定和修复记录；平台此前只有 `relay-magpie-local-sessions.ts` 解析会话用量（只导出脱敏 token 元数据，不保留消息正文），没有会话正文检索与读取入口。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-session-content.ts`：复用 `defaultLocalSessionRoots` 的存储目录解析与文件约束，解析 Claude Code（JSONL `message.content` 文本 / `tool_use` / `tool_result`）、Codex（`session_meta` + `response_item` message/function_call/function_call_output/web_search_call，`event_msg` 仅作无 response_item 时回退）、Pi / Oh My Pi（session 头 + message content 块）、Gemini CLI（JSON/JSONL `messages`，含 `toolCalls`）；`searchLocalSessions` 按「同一条消息或工具调用包含全部关键词、引号内短语连续匹配、不区分大小写」检索并按会话最新时间倒序，支持 `agent`（含 claude/codex/omp/gemini 等别名）、`days`、`limit`（1–50，默认 10），单 Agent 最多 200 个会话文件、单文件 32 MiB、单次扫描 64 MiB 并标记 `truncated`；`readLocalSession` 支持 `find`（定位并向前带 4 条）、`from`、`max_chars`（1000–200000，默认 32000）、`full`（关闭时单条按 8000 字截断并提示 `full=true`），超长内容返回 `nextFrom` 续读提示；解析结果按 `路径 + mtime + size` 进程内缓存，损坏文件与坏行跳过，只读本机文件不写盘。
  - 新增 `apps/api/src/services/relay-magpie-sessions-mcp.ts`：定义与 Magpie 同名同 schema 的 2 个只读工具 `search_sessions`（`query/agent/days/limit`）与 `read_session`（`session/find/from/max_chars/full`），返回人类可读文本与 `structuredContent`；导出 `buildMagpieSessionsMcpDispatchConfig` 与 `buildMagpieSessionsMcpServerCard`（服务名 `ihui-magpie-sessions`）。
  - 新增 `apps/api/src/services/relay-magpie-local-mcp-gate.ts`：把第 263 批设置 MCP 的本机来源门禁抽成共用单点（非回环 403 `local_only`、浏览器来源 403 `browser_forbidden`、回环非本机 Host 403 `gateway_key_rebind`），`apps/api/src/routes/magpie-settings-mcp.ts` 改为复用该单点（响应文字与状态码保持不变，设置 MCP 11 条回归全过）。
  - 新增 `apps/api/src/routes/magpie-sessions-mcp.ts` 并在 `apps/api/src/routes/index.ts` 注册：`POST/GET /mcp/magpie/sessions` 使用共用本机门禁 + `requireApiKeyAuth` + `assertMagpieFullAccess`（受限/只读 Key 403）+ `requireEntryPermission({ entry: 'mcp' })`，经 `runTool` 记录成功/失败调用流水（`protocol: magpie-sessions-mcp`、`server: sessions`），复用 `dispatchMcpPayload` 分发 JSON-RPC，响应 `Cache-Control: no-store` 与 `X-Content-Type-Options: nosniff`。
- **验证读数**：新增 `apps/api/tests/relay-magpie-sessions-mcp.test.ts` 7 个用例（Claude/Codex/Gemini/Pi 正文与工具调用解析、Agent 别名与引号分词/空查询校验、跨 Agent 搜索/引号短语/Agent 与时间过滤/limit/无结果、`read_session` find/from/max_chars 续读/8000 字截断与 full 完整读取/非法参数边界、GET 服务卡片/initialize/tools/list、MCP tools/call 返回正文并记录调用流水、非回环/浏览器/Referer/Sec-Fetch/Host 重绑定 403/缺 Key 401/受限 Key 403 不执行）；隔离 Vitest 2 文件 **18/18 通过**（含第 263 批设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务与路由 **0 诊断**（依赖图基线 TOTAL_DIAGS 7 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 入口，无 Web/RN 页面改动；读取范围限定为平台既有目录解析覆盖的 5 种文件型 Agent（Claude Code、Codex、Pi、Oh My Pi、Gemini CLI），OpenCode 的 SQLite 正文、Cursor/Cline/Grok 等 Magpie 其他 Agent 格式及会话标题/索引持久化不在本批，保留后续独立批次；单次搜索结果与读取受扫描字节、文件数与字符上限约束，截断时返回 `truncated` 或 `nextFrom` 提示；沿用平台 `/mcp/magpie/*` 需本机回环 + 完整权限网关 API Key 的边界（比 Magpie 仅本机校验更严格）；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 265 批（2026-12-22）：会话 MCP 支持 OpenCode（SQLite v1/v2 与旧版 JSON 存储）

- **缺口与目标**：第 264 批会话 MCP 已支持 Claude Code、Codex、Pi、Oh My Pi、Gemini CLI 五种文件型 Agent，但明确没有读取 OpenCode 的会话正文；Magpie 的 `internal/sessions/opencode.go` 与 `transcript_opencode.go` 表明 OpenCode 有两代存储——OpenCode v1 在 `opencode.db` 的 `session` / `message` / `part` 表（每条消息与分片是 JSON 文档），OpenCode v2 在同一数据库的 `session_v2` / `session_message` 表（一行一条消息，`type` 为 user/assistant，`data` 内含 `text/content/model`），旧版则是 `storage/session/<project>/<id>.json`、`storage/message/<session>/<id>.json`、`storage/part/<message>/<id>.json`；有数据库时只读数据库。本批把 OpenCode 接入 `search_sessions` / `read_session`，补齐第 264 批留下的边界。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：复用 `relay-magpie-local-sessions.ts` 已有的 `defaultOpenCodeDbPaths` 与 `defaultOpenCodeLegacyDirs` 路径解析，复用 `node:sqlite` 只读打开数据库；解析 OpenCode v2（`session_v2` 的 id/title/directory/time_updated，`session_message` 按 seq 读取 user 的 `text` 与 assistant 的 `content` 分片，识别 text/reasoning/tool 与 `state.input/output/content[].text`，跳过 synthetic/ignored 分片）、v1（`session` + `message` 按 `time.created,id` 排序 + `part` 按 id 排序，使用消息的 `modelID/modelId`，同样解析 text/tool 与 synthetic/ignored）以及旧版 JSON 存储（`storage/session`、`storage/message`、`storage/part`，有可用数据库时忽略旧版文件；数据库损坏或为空时回落到旧版存储）；`SUPPORTED_SESSION_AGENTS` 增加 `opencode` 并支持 `OpenCode` 大小写别名；搜索结果会话标识为 `opencode:<session id>`；单次最多读取 500 个 OpenCode 会话并标记 `truncated`，数据库按 `路径 + mtime/size + WAL/SHM` 缓存，损坏数据库/分片跳过；`parseTranscriptByAgent` 对单文件字符串形态的 OpenCode 显式报错，避免误用。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：更新 `search_sessions` 工具说明、agent 参数说明、服务说明与卡片文案，加入 OpenCode。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 OpenCode SQLite v1/v2 与旧版 JSON 存储」用例，真实创建临时 SQLite 数据库（含 v1 与 v2 两套表）和旧版 JSON 存储，覆盖 v2 文本/工具调用与 synthetic 跳过、v1 消息排序/工具调用/ignored 跳过、旧版 session/message/part 解析、数据库存在时旧版不重复读取、损坏数据库回落旧版、跨 Agent 搜索与 `read_session` 读取。
- **验证读数**：隔离 Vitest 2 文件 **19/19 通过**（会话 MCP 8/8，含新增 OpenCode 用例；设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 7 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；OpenCode 正文读取覆盖 SQLite v1/v2 与旧版 JSON 三种存储，但仅解析 text/reasoning（reasoning 不输出）与 tool 分片，未读取 OpenCode v2 compaction 等非 user/assistant 消息类型；Cursor/Cline/Grok 等其他 Agent 格式与会话标题/索引持久化仍不在本批；仍沿用本机回环 + 完整权限网关 API Key 的边界，比 Magpie 仅本机校验更严格；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 266 批（2026-12-22）：会话 MCP 支持 Cline（sessions JSON 存储）

- **缺口与目标**：第 265 批把 OpenCode 接入会话 MCP 后，Cline 仍未支持。Magpie `internal/sessions/cline.go` 显示 Cline 的会话存放在 `~/.cline/data/sessions/<id>/<id>.messages.json`（可用 `CLINE_SESSION_DATA_DIR` / `CLINE_DATA_DIR` / `CLINE_DIR` 改根），同目录 `<id>.json` 是清单（`session_id`、`cwd`、`prompt`、`metadata.title`），子代理为同目录 `<agentId>.messages.json`，消息结构为 `{messages:[{role,content,ts,modelInfo,metrics}]}`，`content` 可为字符串或 Anthropic 风格分片（`text` / `tool_use` / `tool_result` / `thinking`）。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增 `defaultClineSessionDirs`（支持测试覆盖变量 `MAGPIE_CLINE_SESSIONS_DIR` 与 Magpie 同名的 `CLINE_SESSION_DATA_DIR` / `CLINE_DATA_DIR` / `CLINE_DIR` 解析）；`SUPPORTED_SESSION_AGENTS` 增加 `cline`；`matchesSessionFile` 识别 `*.messages.json`；新增 `parseClineTranscript`：读取同目录 `<id>.json` 清单（仅主会话文件目录名与文件名一致时读取，避免子代理串元数据），解析 `messages` 数组的字符串内容与 text/tool_use/tool_result 分片，跳过 thinking/reasoning，兼容秒/毫秒时间戳与 ISO 时间；`loadTranscript` 对解析后 0 条消息的损坏/半写文件视为无效会话，不再出现在 `read_session` 中。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片文案加入 Cline。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Cline JSON 存储、子代理文件与损坏文件跳过」用例，构造临时 `sessions/cline-sess-1/cline-sess-1.messages.json`、清单、子代理 `agent-2.messages.json` 与坏 JSON，覆盖清单标题/工作目录、字符串与数组内容、工具调用/工具结果、thinking 跳过、子代理独立会话、损坏文件不出现以及跨 Agent 搜索。
- **验证读数**：隔离 Vitest 2 文件 **20/20 通过**（会话 MCP 9/9、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 7 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Cline 仅解析 `*.messages.json`（含同目录子代理文件），不读取 Cline 其他历史存储或用量账本；会话清单与消息文件按现有文件数/字节上限扫描，损坏或半写 JSON 跳过；仍沿用本机回环 + 完整权限网关 API Key 的边界，比 Magpie 仅本机校验更严格；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 267 批（2026-12-22）：会话 MCP 支持 Grok Build（updates.jsonl 分片流）

- **缺口与目标**：Cline 接入后，Grok Build 仍是空白。Magpie `internal/sessions/grok.go` 与 `transcript_grok.go` 显示 Grok Build 会话位于 `$GROK_HOME/sessions/<编码后的 cwd>/<session id>/`（默认 `~/.grok/sessions`），`summary.json` 记录 `info.id`、`info.cwd`、`generated_title` / `session_summary`、父会话与 `session_kind`，`updates.jsonl` 逐行记录 `{params:{update}}`：`user_message_chunk`、`agent_message_chunk`、`agent_thought_chunk` 以分片到达，`tool_call` 带 `toolCallId` / `title` / `rawInput`，`tool_call_update` 在 completed/failed/error/cancelled/canceled 时带结果，`compaction_checkpoint` / `auto_compact_completed` 是上下文摘要，`_meta.hidden`、`synthetic`/`isSynthetic`/`isMeta`/`hostTurn` 需特殊处理。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增 `defaultGrokSessionDirs`（支持测试覆盖变量 `MAGPIE_GROK_SESSIONS_DIR` 与 Magpie 的 `GROK_HOME`/`~/.grok` 解析）；`SUPPORTED_SESSION_AGENTS` 增加 `grok` 并支持 `grok-build` 与 `grok` 归一；`matchesSessionFile` 识别 `updates.jsonl`；新增 `parseGrokTranscript`：按行读取 `params.update`，把连续同角色/同类型分片聚合成一条消息，跳过 `_meta.hidden`、synthetic/host/meta 用户上下文与 thinking 分片，工具调用与完成态工具输出分别落成工具轮次，`compaction_checkpoint`/`auto_compact_completed` 只冲刷缓冲不当作对话；读取同目录 `summary.json` 的标题、工作目录与会话 id，子代理目录按独立会话收录。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片文案加入 Grok Build。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Grok Build updates.jsonl 分片聚合、工具调用与子代理」用例，构造主会话 `updates.jsonl` 与 `summary.json`（分片拼接、synthetic/hidden/thinking/compaction 过滤、工具调用与结果）、子代理目录与损坏文件，覆盖读取、搜索、过滤与错误边界。
- **验证读数**：隔离 Vitest 2 文件 **21/21 通过**（会话 MCP 10/10、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 7 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Grok Build 只读 `updates.jsonl` 文本/工具/图片占位分片，compaction 摘要与 synthetic/hidden 内容不进入正文；沿用现有单 Agent 最多 200 个文件、单次扫描 64 MiB 的限额，损坏文件跳过；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 268 批（2026-12-22）：会话 MCP 支持 Kimi Code（wire.jsonl 分片事件与旧版导入记录）

- **缺口与目标**：Grok Build 接入后，Kimi Code 仍是空白。Magpie `internal/sessions/kimi.go`、`calls_kimi.go` 与 `transcript_kimi.go` 显示 Kimi Code 会话位于 `$KIMI_CODE_HOME/sessions/<workdir slug>/<session id>/`（默认 `~/.kimi-code`），每个 Agent 写一份 `agents/<agent>/wire.jsonl`（`main` 为主会话，`agent-N` 为子代理），同目录 `state.json` 记录 `title` / `titleKind` / `isCustomTitle` / `customTitle` / `cwd` / `workDir` / `createdAt` / `forkedFrom`，旧的 Python kimi-cli 迁移会话或早期 1.4 会话的工作目录还可能只在 home 根下 `session_index.jsonl` 的 `{sessionId, workDir}` 行里；协议 1.4+ 的正文由 `turn.prompt` / `turn.steer`（`origin.kind=user` 为真人输入，其他来源为折叠上下文）与 `context.append_loop_event`（`content.part` 的 text/think、`tool.call`、`tool.result`）构成，协议 1.0 导入内容在 `time=0` 的 `context.append_message` 行（user/assistant/tool 与 Anthropic/OpenAI 两种 toolCalls 形态），分叉文件会先复制源会话记录再以 `{"type":"forked"}` 标记分隔。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增 `defaultKimiSessionDirs`（支持测试覆盖变量 `MAGPIE_KIMI_SESSIONS_DIR`，默认 `KIMI_CODE_HOME` 或 `~/.kimi-code` 下的 `sessions`，并收录 Kimi 桌面端 Work 的 `daimon/runtime/kimi-code/home/sessions` 共享目录：桌面 userData 的 `daimon-storage.json` 的 `shareDir`、`daimon-share` 与 `~/.kimi`）；`SUPPORTED_SESSION_AGENTS` 增加 `kimi` 并支持 `kimi-code` / `kimi-codes` 别名；`matchesSessionFile` 识别 `wire.jsonl`；新增 `parseKimiTranscript`：按行解析 `turn.prompt` / `turn.steer` 的 `origin.kind=user` 文本与子代理 `system_trigger/subagent` 任务提示（其他来源折叠跳过），解析 `content.part` 的 text（think 不输出）、`tool.call`（记录 toolCallId→工具名，参数格式化）与 `tool.result`（按 id 回填工具名并格式化输出），解析 `time=0` 的 `context.append_message` 兼容旧版导入的文本、toolCalls（`{id,name,arguments}` 与 `{id,function:{name,arguments}}`）与 tool 结果；分叉文件存在 `forked` 标记时只取最后一个标记之后的记录，无标记但有 `forkedFrom` 时按 `state.createdAt` 过滤源记录；主会话读取 `state.json` 的自定义标题优先/生成标题、`cwd` / `workDir` 并在缺失时回退 `session_index.jsonl`，子代理 wire 使用 `<sessionId>-<agent>` 作为独立会话标识且不套用主会话标题状态；时间支持毫秒时间戳与 RFC 3339。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片文案加入 Kimi Code。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Kimi Code wire.jsonl 分片事件、旧版导入记录、分叉与子代理」用例，构造主会话 `state.json` + `agents/main/wire.jsonl`（用户提示、skill 折叠上下文、think、工具调用与结果、assistant 文本、循环回声重复行）、子代理 `agents/agent-1/wire.jsonl`、旧版导入会话（`time=0` 的 user/assistant/tool 记录 + `session_index.jsonl` 工作目录回退）、分叉会话（`forked` 标记前源记录不进入正文）与损坏 wire 文件，覆盖读取、搜索、跨 Agent 检索与错误边界。
- **验证读数**：隔离 Vitest 2 文件 **22/22 通过**（会话 MCP 11/11、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Kimi Code 只读 `wire.jsonl` 与 `state.json` / `session_index.jsonl` 元数据，think 分片、非用户来源的折叠上下文与 `time!=0` 的循环回声消息不进入正文；沿用现有单 Agent 最多 200 个文件、单次扫描 64 MiB 的限额，损坏文件跳过；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 269 批（2026-12-22）：会话 MCP 支持 WorkBuddy / WorkBuddy AI / CodeBuddy Code

- **缺口与目标**：Kimi Code 接入后，WorkBuddy（腾讯桌面 Agent）及其国际版 WorkBuddy AI、同源 CLI 兄弟 CodeBuddy Code 仍是空白。Magpie `internal/sessions/workbuddy.go`、`calls_workbuddy.go` 与 `transcript_workbuddy.go` 显示三者共用同一套 `projects/**/*.jsonl` 存储：WorkBuddy 在 `$WORKBUDDY_CONFIG_DIR`（默认 `~/.workbuddy`）下、WorkBuddy AI 在 `~/.workbuddy-ai` 下、CodeBuddy Code 在 `$CODEBUDDY_CONFIG_DIR`（默认 `~/.codebuddy`）下；会话行是 OpenAI Agents SDK 的 `message`（`role=user/assistant`，`content` 为字符串或 `input_text` / `output_text` / `text` 分片，用户分片内可能同时带 `<system-reminder>` 上下文与 `<user_query>` 真人提问，还可能有 `@scene:` 折叠块）、`reasoning`、`function_call`（`name` / `callId` / `arguments`）与 `function_call_result`（`callId` / `output`）；`custom-title` 是用户命名、`ai-title` 是自动命名，同目录 `<id>.meta.json` 可补工作目录，子代理位于 `<session>/subagents/*.jsonl`。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增 `defaultWorkBuddySessionDirs`（测试覆盖变量 `MAGPIE_WORKBUDDY_SESSIONS_DIR`，默认合并 `WORKBUDDY_CONFIG_DIR` 或 `~/.workbuddy`、`~/.workbuddy-ai`、`CODEBUDDY_CONFIG_DIR` 或 `~/.codebuddy` 三个根下的 `projects`）；`SUPPORTED_SESSION_AGENTS` 增加 `workbuddy` 并支持 `workbuddy-ai` / `codebuddy` / `codebuddy-code` 别名；新增 `parseWorkBuddyTranscript`：解析 `message` 的 user/assistant 文本（用户侧优先提取 `<user_query>` 内容，过滤 `<system-reminder>` 等 `<` 开头上下文块与 `@scene:` 折叠块；assistant 文本保留），解析 `function_call`（记录 callId→工具名并格式化参数）与 `function_call_result`（对象/字符串/数组 `text` 输出与 JSON 文本），跳过 `reasoning`；读取 `custom-title` 优先于 `ai-title` 作为标题，读取行内 `sessionId` / `cwd` 并在缺失时回退同目录 `<id>.meta.json` 的 `cwd`；子代理 `subagents/*.jsonl` 以 `<parentSessionId>-<agentFile>` 作为独立会话标识且不套用主会话标题；时间支持毫秒时间戳与 ISO 字符串。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片文案加入 WorkBuddy（含 WorkBuddy AI 与 CodeBuddy Code）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 WorkBuddy / WorkBuddy AI / CodeBuddy Code 会话与子代理」用例，构造主会话 `wb-sess-1.jsonl` + `.meta.json`（自定义标题优先、system-reminder 与 user_query 提取、工具调用与结果、reasoning 跳过）、`subagents/agent-wb.jsonl` 子代理、多根下的 WorkBuddy AI/CodeBuddy 会话（`@scene:` 跳过、ai-title 标题、行内 cwd）与损坏文件，覆盖读取、搜索、跨 Agent 检索与错误边界。
- **验证读数**：隔离 Vitest 2 文件 **23/23 通过**（会话 MCP 12/12、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；WorkBuddy 只读 `projects/**/*.jsonl` 与 `.meta.json`，仅解析 message/function_call/function_call_result 与标题行，reasoning 与工具内部用量字段不进入正文；沿用现有单 Agent 最多 200 个文件、单次扫描 64 MiB 的限额，损坏文件跳过；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 270 批（2026-12-22）：会话 MCP 支持 Cursor CLI（store.db SQLite + protobuf）

- **缺口与目标**：WorkBuddy 接入后，Cursor CLI 会话仍是空白。Magpie `internal/sessions/cursor.go` 显示 Cursor CLI 会话存放在 Cursor 配置目录（默认 `~/.cursor`，支持 `CURSOR_CONFIG_DIR` / `XDG_CONFIG_HOME`）的 `chats/<md5(cwd)>/<chat id>/store.db`，同目录 `meta.json` 记录 `title` / `createdAtMs` / `updatedAtMs` / `cwd` / `isSubagent`；`store.db` 的 `meta` 表 key `0` 是 JSON（或十六进制 JSON），记录 `latestRootBlobId`、`name`、`createdAt` 等字段，`blobs` 表以 SHA-256 十六进制为键存储内容。根 blob 是 protobuf（字段 1 重复字节为消息 id 列表、字段 13 重复字节为压缩归档 blob id、字段 26 为开始时间毫秒），归档 blob 字段 1 汇总被压缩的历史消息 id；消息 blob 为 AI SDK JSON `{role, content}`，`content` 可为字符串或 `text` / `reasoning` / `tool-call` / `tool-result` 分片。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增 `defaultCursorSessionDirs`（测试覆盖变量 `MAGPIE_CURSOR_SESSIONS_DIR`，默认 `CURSOR_CONFIG_DIR` 或 `XDG_CONFIG_HOME/cursor` 或 `~/.cursor` 下的 `chats`）；`SUPPORTED_SESSION_AGENTS` 增加 `cursor` 并支持 `cursor-cli` / `cursoragent` 别名；新增纯函数 `cursorPbFields` 解析 protobuf 字段 1/13 与字段 26 varint，`parseCursorStoreTranscript` 读取 `meta.json` 与库内 meta（自动识别明文 JSON 或 hex JSON）、先展开归档 blob 的历史消息再拼接根 blob 当前消息、解析用户提问（优先 `<user_query>` 抽取，否则剥离 Cursor 注入的上下文标签并跳过只剩上下文的块）、assistant 文本与 `tool-call` / `tool-result` 工具轮次，跳过 `system` / `reasoning`；为避免触碰 Cursor 自身的 SQLite WAL/共享内存，读取前把 `store.db` 与存在的 `store.db-wal` 复制到系统临时目录打开，结束后关闭并删除临时目录；`loadCursorTranscripts` 递归扫描 `store.db` 并按最近活动时间倒序返回，搜索与读取分支按 Cursor 会话 id（目录名）接入并缓存文件指纹。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片文案加入 Cursor CLI。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Cursor CLI store.db SQLite 与 protobuf 会话」用例，用真实 `node:sqlite` 构造带 hex meta、归档 blob（历史用户消息）、根 protobuf、用户 `<user_query>` + 上下文标签、assistant 文本/思考/工具调用/工具结果、仅上下文用户块与 system 角色消息的 `store.db`，覆盖读取、标题/工作目录、工具轮次、搜索、跨 Agent 检索与损坏库跳过。
- **验证读数**：隔离 Vitest 2 文件 **24/24 通过**（会话 MCP 13/13、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；本批只覆盖 Cursor CLI 的 `chats/**/store.db` 存储，Cursor IDE 编辑器数据库与 loose transcript 存储未纳入（后续批次补齐）；读取使用临时副本不写入原库，损坏或缺少根 blob 的库跳过；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 271 批（2026-12-22）：会话 MCP 补齐 Cursor IDE 编辑器数据库与项目松散转录

- **缺口与目标**：第 270 批接入 Cursor CLI 的 `chats/**/store.db` 后，Cursor IDE 编辑器保存的聊天仍读不到。Magpie `internal/sessions/cursor_editor.go` 显示编辑器聊天存放在 `state.vscdb` 的 `cursorDiskKV` 表：`composerData:<id>` 记录 `composerId`、`name`、`createdAt` / `lastUpdatedAt`、工作区路径与 `fullConversationHeadersOnly`（`bubbleId` 列表），气泡内容存于 `bubbleId:<id>:<bubbleId>`（`type=1` 用户、`type=2` 助手，`text` 正文与 `createdAt`）；较新的聊天另以项目转录形式落在 `<Cursor 配置目录>/projects/*/agent-transcripts/*.jsonl` 或 `agent-transcripts/*/*.jsonl`，行结构为 `{role, message:{content}}`，`content` 为字符串或 `text` / `reasoning` 分片；`state.vscdb` 存在同会话元数据时以编辑器数据库为准，否则读松散转录，空聊天与失败导出不算会话。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增 `defaultCursorEditorDbPath`（`MAGPIE_CURSOR_EDITOR_DB` 覆盖；默认按平台取 Cursor 配置的 `User/globalStorage/state.vscdb`）与 `defaultCursorProjectDirs`（`MAGPIE_CURSOR_PROJECTS_DIR` 覆盖；默认 `<Cursor 配置目录>/projects`）；新增通用 `openCursorSqliteCopy`：编辑器库运行中且 `-wal` / `-shm` 并存时按只读直读共享快照，否则复制到系统临时目录打开（结束后清理），CLI `store.db` 继续走临时副本；新增 `parseCursorComposerMeta` / `readCursorEditorMetas` / `parseCursorEditorTranscript`：按 `composerData:` 范围查询元数据，分块 200 个 `bubbleId` 批量取气泡，映射用户/助手轮次并抽取 `<user_query>` / 剥离上下文标签、跳过空白气泡，按会话元数据补标题与工作目录；新增 `parseCursorLooseTranscript` / `listCursorLooseTranscripts`：扫描 `agent-transcripts` 下两级 `.jsonl`，解析 user/assistant 的文本分片、跳过 reasoning 与仅上下文提问；`loadCursorTranscripts` 汇总 CLI 会话、松散转录与编辑器会话并按 id 去重、按更新时间倒序，数据库不可读时自动回退松散转录。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与卡片文案改为 Cursor（CLI 与 IDE）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Cursor IDE 编辑器 state.vscdb 与项目松散转录」用例，用真实 SQLite 构造 `cursorDiskKV`（元数据、用户/助手气泡、空白气泡、缺失气泡、空会话），并构造单层/嵌套松散转录、与编辑器同 id 的过期转录、仅上下文转录与损坏文件，覆盖读取、标题/工作目录、search、编辑器优先去重、空会话/损坏文件跳过。
- **验证读数**：隔离 Vitest 2 文件 **25/25 通过**（会话 MCP 14/14、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；编辑器数据库仅在离线/无 `-shm` 时复制到临时目录读取，运行中且 `-wal`/`-shm` 并存时只读直读不写原库；编辑器气泡只读文本（type=1/2），不含工具调用明细（工具调用由 CLI `store.db` 会话覆盖）；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 272 批（2026-12-22）：适配 Cursor 改名 Grok Build 与 Desktop 原生 agent-host-daemon 会话

- **缺口与目标**：Cursor 已于 2026-11-30 改名 Grok Build，桌面端成为 Grok Build Desktop、CLI 并入 Grok Build CLI。会话 MCP 仍把 Cursor 与 Grok Build 当两个独立产品展示，且新桌面 Agents Window 的原生会话存储 `$GROK_HOME/agent-host-daemon/sessions/<id>/{meta.json,session.sqlite}` 尚未读取；旧 Cursor 配置与历史会话仍留在磁盘，需要保留兼容回退。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：把原 `cursor` 规范 Agent 名迁移为 `grok-build`，保留 `cursor` / `cursor-cli` / `cursor-agent` / `cursor-ide` 旧别名并增加 `grok-desktop` / `grok-build-desktop` 别名；`grok` 规范名仅保留给 Grok Build CLI 旧 `updates.jsonl` 流（别名 `grok` / `grok-cli`），`grok-build` 归桌面端统一入口。新增 `defaultGrokDesktopSessionDirs`（`MAGPIE_GROK_DESKTOP_SESSIONS_DIR` 覆盖，默认 `GROK_HOME` 或 `~/.grok` 下 `agent-host-daemon/sessions`）与 `parseGrokDesktopTranscript` / `listGrokDesktopSessions`：严格校验 `meta.json` 的 `schemaVersion == 1`、`origin == "host-native"`、`sessionId` 与目录名一致；按 `cursorDiskKV` 的 `agentHost:prompt:` 键前缀与 `agentKv:blob:<hex>` 关联查询解码 JSON 条目；用户消息按 Rust 参考实现的配对标签扫描剥离 `<context>` / `<rules>` / `<mcp_listing>` 等上下文，解析 `<user_query>`、纯文本与 `<timestamp>... (UTC±N)</timestamp>` 转 UTC；assistant/tool 解析文本/工具调用/工具结果，跳过 reasoning 与纯上下文用户消息；桌面原生会话优先于旧 Cursor CLI/IDE/松散副本按 id 去重，坏库与格式不符目录跳过；CLI/IDE 路径与旧环境变量保持兼容。同时把 `parseTranscriptByAgent`、搜索与读取分支、来源标签切到 `grok-build`。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片统一为“Grok Build（CLI 与桌面端，桌面端含原 Cursor 的代理宿主、IDE 与 CLI 会话）”，参数示例改为 `grok / grok-cli` 与 `grok-build / grok-desktop / cursor / cursor-cli`。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：旧 Cursor CLI/IDE 用例改用 `grok-build` 规范名与 `grok-build:` 会话前缀并验证旧别名 `cursor` / `cursor-cli` / `Cursor` 仍归一；新增「支持 Grok Build Desktop agent-host-daemon 原生会话并优先于旧 Cursor 副本」用例，用真实 `node:sqlite` 构造 `session.sqlite` 的 `cursorDiskKV` 提示/哈希 blob 引用、带时区时间戳的 `<user_query>`、assistant 文本/工具调用/思考分片、tool 结果分片、纯上下文提问、纯文本追问，并构造 schema 不符、导入来源、sessionId 不符目录与同 id 过期 Cursor 松散副本，覆盖搜索、读取、时间解析、轮次角色、隐藏内容过滤、桌面优先去重与坏目录跳过。
- **验证读数**：隔离 Vitest 2 文件 **26/26 通过**（会话 MCP 15/15、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；`grok-build` 规范名对旧调用方属于兼容性改名，旧 `cursor`/`cursor-cli` 别名继续可用，搜索命中与 `read_session` 会话前缀统一显示为 `grok-build:`；新桌面会话读取仅只读访问 `session.sqlite`（只读直读或临时副本），不写原库；子代理列表 `agent-host-daemon/data.sqlite` 与导入/跨产品折叠未纳入本批；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 273 批（2026-12-22）：会话 MCP 支持 Qoder / Qoder CN 的 Claude 兼容项目会话

- **缺口与目标**：上游 Magpie 已把 Qoder CLI（`qoder` / `qoder-cli`）与国内版 `qodercli`（`qoder-cn`）作为 Claude Code 兼容的 `projects/*/<id>.jsonl` 会话读取，包含 `<id>/subagents/` 下子代理转录但排除工作流 `journal.jsonl`。我们的会话 MCP 尚未支持这两类目录，Qoder 用户的历史对话搜不到。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`SUPPORTED_SESSION_AGENTS` 新增 `qoder`、`qoder-cn`；别名新增 `qoder` / `qoder-cli` → `qoder`，`qoder-cn` / `qoderclicn` → `qoder-cn`；新增 `defaultQoderSessionDirs`：`MAGPIE_QODER_SESSIONS_DIR` / `MAGPIE_QODER_CN_SESSIONS_DIR` 直接覆盖项目根目录，否则取 `QODER_CONFIG_DIR`（`~/.qoder`）或 `QODERCN_CONFIG_DIR`（`~/.qoder-cn`）下 `projects`；Qoder/Qoder CN 文件过滤允许项目内及子代理 `.jsonl`，排除 `journal.jsonl` 工作日志；把原 Claude Code 解析逻辑抽成共享 `parseClaudeCompatibleTranscript(agent, ...)`，`parseClaudeCodeTranscript` 保持原导出行为，同时兼容 `type: "ai-title"` 标题行（`aiTitle` / `title`）与 `summary` 标题行，按 `sessionId` / `cwd` / `<user_query>` 兼容消息内容读取用户、助手与工具结果轮次。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Qoder / Qoder CN（`qoder / qoder-cli / qoder-cn`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Qoder 与 Qoder CN 的 Claude 兼容 projects 会话及子代理过滤」用例，用隔离目录构造 Qoder 主会话（`summary` 标题、工具调用/结果）、子代理转录、`journal.jsonl` 噪音与 Qoder CN `ai-title` 会话，覆盖别名归一、搜索/读取、标题/工作目录、子代理读取、journal 忽略与跨 Agent 检索。
- **验证读数**：隔离 Vitest 2 文件 **27/27 通过**（会话 MCP 16/16、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 5 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Qoder 会话沿用 Claude 兼容 JSONL 解析，不读取 Qoder 私有数据库或配额数据；读取范围限定项目目录与子代理转录，`journal.jsonl` 等非会话日志不纳入；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 274 批（2026-12-22）：会话 MCP 支持 Droid（Factory）会话与 fork 复制前缀跳过

- **缺口与目标**：Factory 的 Droid 把会话保存在 `$FACTORY_HOME_OVERRIDE/.factory/sessions` 或 `~/.factory/sessions` 下（直接 `<id>.jsonl` 或按工作目录 `<cwd>/<id>.jsonl`），首行是 `session_start`（`id` / `title` / `cwd` / `lastCwd` / `forkedAtMessageId`），后续 `type: "message"` 携带 Anthropic 风格 `message.role` 与 `content`。fork 会把来源会话的历史行先复制到转录开头，需要用 `forkedAtMessageId` 跳过已复制前缀；Droid 默认标题 `"New Session"` 不算用户命名，纯 `<...>` 用户上下文块不应当成提问。会话 MCP 尚未读取 Droid 存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`SUPPORTED_SESSION_AGENTS` 新增 `droid`，别名 `droid` / `factory` / `factory-droid` → `droid`；新增 `defaultDroidSessionDirs`（`MAGPIE_DROID_SESSIONS_DIR` 直接覆盖，否则 `FACTORY_HOME_OVERRIDE/.factory/sessions` 或 `~/.factory/sessions`）；新增 `parseDroidTranscript`：解析 `session_start` 的 id/标题/工作目录/`forkedAtMessageId`，跳过 fork 复制前缀直至并包含匹配消息 id，读取 `message` 行的 user/assistant 文本块与工具调用（`flattenBlocks` 合并工具调用文本），跳过纯 context 用户块与空白消息，`New Session` 标题按未命名处理回退首条用户提问；`parseTranscriptByAgent` 接入 `droid`。同时修复真实隔离类型检查发现的三处既有诊断：Cursor 编辑器气泡批量查询改用 `querySqliteRows` 统一返回类型，移除未使用的 Grok Desktop 上下文标签常量。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Droid（Factory）（`droid / factory`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Droid 会话与 fork 复制前缀跳过」用例，用隔离目录构造嵌套工作目录主会话（`session_start` + 用户/助手文本与 `tool_use` + context 用户块 + 末尾回答）与根目录 fork 会话（`New Session` 标题、`forkedAtMessageId` 复制前缀、后续新提问/回答），覆盖别名归一、搜索/读取、标题/工作目录、工具调用合并、context 过滤、fork 前缀跳过、旧前缀检索不命中与跨 Agent 检索。
- **验证读数**：隔离 Vitest 2 文件 **28/28 通过**（会话 MCP 17/17、设置 MCP 11/11 回归）；修复隔离 TypeScript 检查脚本路径口径后，对第 274 批隔离源码复跑 **新增/改动服务 0 诊断**（依赖图既有基线诊断 6 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Droid 会话读取覆盖直接与按工作目录两层的 `.jsonl` 转录，不读取 `.settings.json` 的费用/令牌统计；子代理转录按独立 Droid 会话列出，不折叠进父会话；`forkedAtMessageId` 只跳过复制前缀，不改变来源会话本身；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 275 批（2026-12-22）：会话 MCP 支持 Devin CLI 文件存储与 sessions.db 数据库会话

- **缺口与目标**：上游 Magpie 已读取 Devin CLI 的本地会话：数据目录位于 `$DEVIN_SESSIONS_DIR/cli`，否则 Windows 为 `%APPDATA%/devin/cli`、其他平台为 `$XDG_DATA_HOME` 或 `~/.local/share` 下的 `devin/cli`；文件存储（`DEVIN_SESSION_STORE=files`）为 `sessions/<id>/{log.jsonl,meta.json}`，默认数据库为 `sessions.db` 的 `sessions` 与 `message_nodes` 表。Devin 会把同一提示词在重建上下文时重复写节点、把回复写成多个同 `message_id` 节点，且非用户输入的 user 节点只是上下文。会话 MCP 尚未读取 Devin 存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`SUPPORTED_SESSION_AGENTS` 新增 `devin`，别名 `devin` / `devin-cli` → `devin`；新增 `defaultDevinSessionDirs`（`MAGPIE_DEVIN_SESSIONS_DIR` 直接覆盖；否则 `DEVIN_SESSIONS_DIR/cli` 与平台默认 `devin/cli`，Windows 取 `APPDATA`，其他取 `XDG_DATA_HOME` 或 `~/.local/share`）；新增 `parseDevinChatMessage` / `buildDevinTurns` / `parseDevinLogTranscript` 与 `loadDevinTranscripts`：文件存储读取 `kind:"node"` 行的 `node.message` 与 `meta.json`（`working_directory` / `title`），数据库只读打开（实时 WAL 直读、否则临时副本）后按 `sessions` 与 `message_nodes.row_id` 读取；同一 `message_id` 去重，跳过 `metadata.is_user_input` 非真的上下文提示与空白消息；助手文本与 `tool_calls`（name + arguments 规范 JSON）按 `[tool 名称] 参数` 轮次输出；同一会话同时存在文件与数据库时取 `last_activity_at`（或文件 mtime）更新的一份；缺 `working_directory`/`title` 列的旧库回退基础查询，损坏日志/缺失 meta 跳过。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Devin CLI（`devin / devin-cli`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Devin CLI 文件存储 log.jsonl 与 sessions.db 数据库会话」用例，用真实 `node:sqlite` 构造 `sessions` / `message_nodes`，覆盖文件 log.jsonl 与 meta.json、数据库会话、重复 `message_id` 去重、非用户输入上下文过滤、批量工具参数规范化、同 id 文件/数据库按更新时间取数据库版本、旧文件版本检索不命中与跨 Agent 检索。
- **验证读数**：隔离 Vitest 2 文件 **29/29 通过**（会话 MCP 18/18、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Devin 会话只读文件与 SQLite，不写原库；只读取 `user` / `assistant` 角色与 `tool_calls`，未对未观测角色做猜测；不解析令牌/费用统计；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 276 批（2026-12-22）：会话 MCP 支持 MiniMax Code 快照/消息历史与运行时数据库

- **缺口与目标**：上游 Magpie 已读取 MiniMax Code（桌面端与 CLI 共用 `@mavis/local-runtime-v2`）的会话：数据目录为 `MINIMAX_DATA_DIR` / `MAVIS_DATA_DIR`，否则桌面端迁移设置 `parent/.minimax`，最后 `~/.minimax`；会话目录为 `v2/sessions/<yyyy>/<mm>/<dd>/<hh-mm-ss-ms>-session_<base64url id>/`，内含 `messages.jsonl` 与压缩前完整历史 `snapshots/g*.jsonl`；标题与工作目录取 `v2/sqlite/runtime-state.sqlite` 的 `local_runtime_sessions`。用户消息的 `canonicalTextRange` 以 UTF-16 码元定位真实输入，`compactionSummary` 与隐藏角色不是对话。会话 MCP 尚未读取 MiniMax Code 存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`SUPPORTED_SESSION_AGENTS` 新增 `minimax-code`，别名 `minimax` / `minimax-code` / `minimax-cli` / `minimax-desktop` / `mavis` → `minimax-code`；新增 `defaultMiniMaxDataDir`（环境变量、桌面端 electron-store 迁移目录与 `~/.minimax`）与 `defaultMiniMaxSessionDirs`（`MAGPIE_MINIMAX_SESSIONS_DIR` 直接覆盖，否则 `<data>/v2/sessions`）；新增 `decodeMiniMaxSessionId`（解码 `session_<base64url>` 为原始 id，失败回退目录名）、`miniMaxPromptText`（按 UTF-16 `startOffset/endOffset` 截取用户真实输入，越界时剥离 `<system-reminder>`）、`buildMiniMaxTurns`（合并 `assistant` 的文本与 `toolCall` 块、`toolResult` 作为工具轮次，跳过 `compactionSummary` 与隐藏角色）、`readMiniMaxDbRows`（只读打开运行时库取标题/workspace_dir）与 `loadMiniMaxTranscripts`：递归查找会话目录、按文件名顺序先读旧压缩快照再读当前 `messages.jsonl`、按 `message_id` 去重、单会话总大小超限跳过、快照 mtime 纳入会话更新时间。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 MiniMax Code（桌面端与 CLI）（`minimax-code / minimax / minimax-cli`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 MiniMax Code 快照/消息历史、UTF-16 提示范围与运行时数据库标题」用例，用真实 `node:sqlite` 构造 `runtime-state.sqlite` 与隔离 `v2/sessions` 目录，覆盖 base64url id 解码、压缩快照首轮提问可检索、`canonicalTextRange` 剥离提醒与 emoji UTF-16 偏移、工具调用/工具结果轮次、重复 `message_id` 去重、`compactionSummary` 不展示、数据库标题/工作目录、无数据库行会话回退首条提问/无 cwd 与跨 Agent 检索。
- **验证读数**：隔离 Vitest 2 文件 **30/30 通过**（会话 MCP 19/19、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；MiniMax 会话只读文件与 SQLite，不写原库；不解析用量/令牌统计；子代理与 fork 会话按独立会话列出，不折叠；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 277 批（2026-12-22）：会话 MCP 支持 ZCode（智谱）SQLite 会话

- **缺口与目标**：上游 Magpie 已读取 ZCode 的会话库 `~/.zcode/cli/db/db.sqlite`（Windows 同样取用户目录下 `.zcode`，不随 `HOME` 迁移），表结构沿用 OpenCode 的 `session` / `message` / `part`，但存在四处差异：消息 id 只在行的 `id` 列而不在 JSON；对话顺序按 `sequence`（旧库无该列回退 `rowid`），不能按时间或 `rowid`；用户行只有 `semantics.origin == "real_user"` 才是用户真正输入，其余是 agent 自己写入的提醒/上下文；`session.title_source == "default"` 时默认标题不算命名，回退首条用户提问。会话 MCP 尚未读取 ZCode 数据库。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`SUPPORTED_SESSION_AGENTS` 新增 `zcode`，别名 `zcode` / `z-code` / `zcode-cli` → `zcode`；新增 `defaultZCodeDbPath`（`MAGPIE_ZCODE_DB_PATH` 覆盖，否则 `~/.zcode/cli/db/db.sqlite`）与 `defaultZCodeSessionDirs`；新增 `loadZCodeTranscripts`：只读打开 SQLite（WAL 实时直读或临时副本），校验三张表后读取会话，`title_source == default` 清空标题由首条用户提问回退，读取 `message` 按 `sequence, rowid`（无 `sequence` 回退 `rowid`）并对每行解析 JSON、过滤非 `user/assistant` 角色、跳过非 `real_user` 的 user 行；读取 `part` 按 `sequence, rowid`（无列回退 `rowid`），超过 8MB 的部件行按空跳过，复用现有 `openCodePartTurns` 解析 `text` / `reasoning` / `tool`（含 `synthetic` / `ignored` 过滤、工具输入与结果）；损坏消息行/部件行逐个跳过，会话更新时间纳入 `time_updated`，多库同 id 去重并按更新时间倒序。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 ZCode（智谱）（`zcode / z-code / zcode-cli`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 ZCode 数据库会话的 sequence 排序、来源过滤、工具部件与默认标题回退」用例，用真实 `node:sqlite` 构造 `session` / `message` / `part` 三表，覆盖 `sequence` 与 `rowid`/时间不一致时的正确顺序、部件 `sequence` 排序、非 `real_user` 用户行与 `system_reminder` 过滤、`synthetic` 部件过滤、工具调用与结果解析、坏 JSON 消息/部件跳过、`title_source=default` 标题回退、命名会话标题/工作目录与跨 Agent 检索。
- **验证读数**：隔离 Vitest 2 文件 **31/31 通过**（会话 MCP 20/20、设置 MCP 11/11 回归）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条均为既有项）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；ZCode 会话只读数据库，不写原库；不解析令牌/费用统计，不读取 `task` 表可选的展示名；子代理会话按独立会话列出；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 278 批（2026-12-22）：会话 MCP 支持 Kiro Crew JSONL 会话

- **缺口与目标**：上游 Magpie 已读取 Kiro Crew 自己保存的会话：`sessions/<id>.jsonl`（与配置共享主目录，默认 `~/.kiro/crew`，可用 `KIROCREW_HOME` 覆盖，拒绝根目录与 Unix 系统目录，支持 `profiles` 之外的单层会话文件）。首行 `_type:"metadata"` 为会话头，长度上限 64KiB；`memory_mode` 缺省/null/`persistent` 才可互读，private 或未知模式不进入检索；`executor` 非本地时工作目录置空；用户行需按 `meta.human`、`meta.steerState:"retracted"`、`meta.relay` 与旧版 `[sent by session ` 前缀过滤注入/代发/撤回消息；助手行的 `meta.kind`、`meta.notice` 通知行要跳过。会话 MCP 尚未读取该格式。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `kirocrew` 与 `kiro` / `kirocrew-cli` 别名；`defaultKiroCrewHome` 解析 `KIROCREW_HOME`（展开 `~`、存在时取真实路径、拒绝根目录与 Unix `/usr` `/System` `/etc` `/private/etc`）、否则 `~/.kiro/crew`；`defaultKiroCrewSessionDirs` 支持 `MAGPIE_KIROCREW_SESSIONS_DIR`，默认 `<home>/sessions`；`loadKiroCrewTranscripts` 只扫描目录第一层 `*.jsonl`（严格小写后缀、文件名按 Crew 的字母/数字/下划线/连字符/点规则校验，点开头、锁与附件目录跳过），按 mtime 倒序截断；`parseKiroCrewTranscript` 严格校验首行 64KiB 与 `_type:"metadata"`、`memory_mode`（仅 ASCII `persistent`）、本地 executor 才保留 `project` 工作目录；消息行按 human/retracted/relay/旧版前缀过滤用户输入，跳过工具角色、`meta.kind` 非空与任意 `meta.notice` 字段（含 null）的助手行；标题取头部 `title`，回退首条用户提问；更新时间取头部 `created_at`/`updated_at` 与消息时间的最大值，坏行逐个跳过，无正文会话不列出。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Kiro Crew（`kirocrew / kiro / kirocrew-cli`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Kiro Crew JSONL 会话的 Header 校验、human 来源过滤、远程工作目录与主目录发现」用例，覆盖持久化模式大小写与空白、本地/远程 executor 工作目录、human:false、relay、retracted、`[sent by session` 注入、旧版无 human 提问、工具/状态/notice（含 null）助手行过滤、头部标题与更新时间、超长头部、private 模式、非法文件名、非 metadata 类型、空会话跳过，以及 `KIROCREW_HOME/sessions` 默认主目录发现。
- **验证读数**：隔离 Vitest 2 文件 **32/32 通过**（会话 MCP 21/21、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Kiro Crew 会话只读 JSONL 文件；不解析 credits/费用（Crew 自己的额度计数与 token 数、美元金额口径不同）；不读取多成员协作共享正文，只按本机会话文件读取；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 279 批（2026-12-22）：会话 MCP 支持 Step Code（StepFun）Pi 格式会话

- **缺口与目标**：上游 Magpie 已读取 Step Code（`step`，Pi 的 fork）写入的 Pi v3 JSONL 会话：默认在 Step Agent 目录（`STEP_CODING_AGENT_DIR`，否则 `~/<$STEPCODE_CONFIG_DIR 或 .stepcode>/agent`）下的 `sessions/*/*.jsonl`；Step 0.1.8 起 `STEP_CODING_AGENT_SESSION_DIR` 为绝对路径时，还会平铺读取该目录下的 `*.jsonl`（相对路径忽略，因为它按运行时 cwd 解析，本机无法得知）。会话 MCP 尚未读取 Step Code 的存储目录与 Pi 格式转录。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `stepcode` 与 `step` / `step-code` / `step-code-cli` / `step-coding-agent` 别名；`defaultStepCodeAgentDir` 按 `STEP_CODING_AGENT_DIR`（展开 `~` 取绝对路径）或 `~/<STEPCODE_CONFIG_DIR 或 .stepcode>/agent` 解析；`defaultStepCodeSessionDirs` 支持 `MAGPIE_STEPCODE_SESSIONS_DIR` 覆盖，否则 `<agent>/sessions` 加绝对路径 `STEP_CODING_AGENT_SESSION_DIR`；`loadStepCodeTranscripts` 只扫描会话目录一层子目录里的 `*.jsonl`（显式覆盖目录同时支持直接文件与一层子目录），跳过超过 32MB、空文件、坏行文件与无正文会话，按 mtime 倒序截断；复用已有 `parsePiTranscriptLike`（扩展 agent 联合类型 `'stepcode'`）解析 `session` 头、`message` 行的用户/助手/工具结果正文与工具调用，标题回退首条提问，`step.usage_provenance` 等自定义行不进入对话正文。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Step Code（`stepcode / step / step-code`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Step Code 的 Pi 格式会话、子目录边界、Agent 目录与独立会话目录发现」用例，覆盖 Pi v3 用户/助手/工具结果/工具调用解析、`step.usage_provenance` 行忽略、坏文件跳过、仅一层子目录边界（更深层不读）、`STEP_CODING_AGENT_DIR/sessions/*/*.jsonl` 自动发现、`STEP_CODING_AGENT_SESSION_DIR` 绝对路径平铺发现与相对路径忽略。
- **验证读数**：隔离 Vitest 2 文件 **33/33 通过**（会话 MCP 22/22、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读 JSONL，不写盘；不解析模型计费/用量与 `step.usage_provenance` 的耗时（属于调用统计面）；Step 启动的 `subagent-` / `workflow-` 子会话按普通独立会话读取，未聚合到主会话统计；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 280 批（2026-12-22）：会话 MCP 支持 Alma 桌面聊天 SQLite 会话

- **缺口与目标**：上游 Magpie 已读取 Alma 桌面聊天应用的 `chat_threads.db`（Electron userData：macOS `~/Library/Application Support/alma`、Linux `$XDG_CONFIG_HOME/alma` 或 `~/.config/alma`、Windows `%APPDATA%\alma`，WAL 模式）。会话表 `chat_threads` 排除 `is_incognito=1`、`metadata.isCron` 与标题以 `⏰ Cron:` 开头的定时任务；消息表 `chat_messages` 的 `message` 是 AI SDK UIMessage JSON（`parts` 包含 `text`、`reasoning`、`file`、`step-start`、`tool-<Name>`、`dynamic-tool` 等），`metadata.isCompactionIndicator` 的压缩摘要不是对话正文，带 `parent_tool_call_id` 的子代理消息不属于主对话；`workspaces.path` 提供工作目录；默认标题 `New Chat` 回退首条用户提问。会话 MCP 尚未接入 Alma。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `alma` 与 `alma-chat` 别名；`defaultAlmaDataDir` / `defaultAlmaDbPath` 支持 `MAGPIE_ALMA_DATA_DIR` 与 `MAGPIE_ALMA_DB_PATH`，按平台解析默认数据目录（Windows `%APPDATA%/alma`、macOS `~/Library/Application Support/alma`、Linux `$XDG_CONFIG_HOME` 或 `~/.config` 下 `alma`）；`loadAlmaTranscripts` 只读打开 `chat_threads.db`，校验 `chat_threads.id` / `chat_messages.thread_id` / `chat_messages.message` 必需列，动态兼容列与 `workspaces` 表（缺列回退空值），SQL 过滤隐身聊天、定时任务元数据与旧式 Cron 标题，按 `updated_at` 倒序读取并按 limit 截断；消息按 `timestamp`（旧版 `created_at`，再回退 `rowid`）排序，跳过坏 JSON、压缩指示器与带 `parent_tool_call_id` 的子代理消息；`almaMessageTurns` 解析用户文本与助手 `text`/`tool-<Name>`/`dynamic-tool` 部件：用户仅取文本部件，助手按部件顺序把文本合并为助手轮次，每个工具调用生成 `[tool 名称] 参数` 并附带 `[tool result] 输出` 工具轮次，`reasoning`/`file`/`step-start` 不进入正文；标题清理空白后 `New Chat` 回退首条提问，工作目录取 `workspaces.path`，更新时间取线程与消息时间最大值。
  - `apps/api/src/services/relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Alma（`alma / alma-chat`）。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Alma chat_threads.db 的 thread/message 解析、子代理与压缩注记过滤、工作目录与数据目录发现」用例，真实 `node:sqlite` 构造 `workspaces`/`chat_threads`/`chat_messages`/`usage_records` 表，覆盖命名会话标题与工作目录、`New Chat` 回退首条提问、隐身/元数据 Cron/旧式标题 Cron/空会话跳过、主对话用户/工具（静态 `tool-Bash`、`tool-Skill`、字符串参数 `tool-Task`、`dynamic-tool mcp_search`）/助手正文解析、子代理与压缩摘要过滤、坏 JSON 消息跳过、所有被过滤会话不可读取，以及 `MAGPIE_ALMA_DATA_DIR/chat_threads.db` 默认发现。
- **验证读数**：隔离 Vitest 2 文件 **34/34 通过**（会话 MCP 23/23、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；Alma 聊天库只读打开，不写原库；不解析 `usage_records` / `aux_usage_records` 的令牌与费用统计；不按 `metadata.activePath` 裁剪分支兄弟节点，按时间顺序读取主对话全部非子代理消息；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 281 批（2026-12-22）：会话 MCP 支持 Cindy 的 Pi 会话与 Pi 子代理运行会话

- **缺口与目标**：上游 Magpie 已读取 Cindy 桌面应用（Cindy 与其全局版 CindyGlobal）的数据目录，包括 Cindy 启动 Pi 时使用的 `<data>/pi-agent-home/sessions/*.jsonl`，以及 Cindy 为每个 Pi 子代理单独起的进程目录 `<data>/pi-agent-home/runtime/pi-subagent-runs/<父会话>/<运行>/sessions/*.jsonl`；两类文件均按 Pi 的 JSONL 格式读取，并统一归入 `cindy` Agent。会话 MCP 尚未接入 Cindy。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `cindy` 与 `cindy-desktop` 别名；`defaultCindyDataDirs` 支持 `MAGPIE_CINDY_DATA_DIRS`（分号/逗号分隔的 Cindy 应用数据目录），默认按平台取用户配置目录下 `Cindy` 与 `CindyGlobal`（Windows `%APPDATA%`、macOS `~/Library/Application Support`、Linux `$XDG_CONFIG_HOME` 或 `~/.config`）；`defaultCindySessionDirs` 映射为对应 `<data>/pi-agent-home/sessions`。
  - `loadCindyTranscripts` 扫描每个会话根目录直属 `*.jsonl`，并精确扫描 `pi-agent-home/runtime/pi-subagent-runs/<父会话>/<运行>/sessions/*.jsonl` 两层的子代理文件；忽略非 `.jsonl`、空会话、损坏 JSONL、超过 32MB 的文件、更深层目录与不合层级目录，复用 `parsePiTranscriptLike`（类型扩展为 `'pi' | 'oh-my-pi' | 'stepcode' | 'cindy'`）解析 Pi v3 的 `session`、`message`、工具调用与工具输出；多文件按修改时间倒序截断。
  - 接入 `parseTranscriptByAgent`、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `cindy` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明和服务卡片加入 Cindy（`cindy / cindy-desktop`）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增 Cindy 用例，覆盖 `MAGPIE_CINDY_DATA_DIRS` 下的 Cindy/CindyGlobal 主会话、Pi 子代理运行目录会话、工作目录、工具调用正文拼接、非 JSONL/损坏文件/深层目录/错误层级目录/空会话边界，以及 Windows `%APPDATA%/Cindy` 默认目录发现。
- **验证读数**：隔离 Vitest 2 文件 **35/35 通过**（会话 MCP 24/24、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读扫描 Cindy 文件，不写原目录；Cindy 里运行的 Codex（`codex-home`、`codex-accounts`）和 Antigravity（`owners/<owner>/plugin-engine-accounts/.../agy`）会话仍分别归 Codex 与后续 Antigravity 接入处理，本批未把它们改归 Cindy；不修改 `~/.claude` 下 Cindy 的 Claude Code 会话归属。

### 第 282 批（2026-12-22）：会话 MCP 支持美团 CatPaw IDE 的 globalCache.sqlite 会话

- **缺口与目标**：上游 Magpie 已读取 CatPaw（美团 `CatPawAI`，VS Code 分支）内置智能体的 SQLite 会话库 `~/.sankuai/CatPawAI/sqliteDB/globalCache.sqlite`（全平台同一路径、WAL 模式）：`t_conversations` 存 `conversation_id`、`parent_conversation_id`、`title`、`workspace_id`、`create_time`/`update_time`（毫秒）；`t_ui_messages` 按 `create_time, id` 存 `message_type`（`user_prompt`、`text`、`thinking`、`tool`、`error` 等）与 JSON `content`（提示词可从 `submitEditorState.contentText` 回退；助手文本在 `content`；工具调用在 `blockData.name/params`，结果在 `toolResultData`/`toolResultPretty`/`expandContent`；工具名回退 `originalToolName`/`tooluseName`）。子代理会话通过 `parent_conversation_id` 归属父会话，只计工具与用量，不把父会话指令当成用户提示词，也不作为独立会话列出；只有拥有至少一条自身 `user_prompt` 的根会话才显示；`新对话`、`对话 <日期>` 与 CatPaw 自动截断的 50 个 UTF-16 码元且以 `...` 结尾的标题视为临时标题，回退首条用户提示词；`workspace_id` 为 `defaultWorkspace` 时不返回工作目录，`.code-workspace` 文件取所在文件夹。会话 MCP 尚未接入 CatPaw。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `catpaw` 及 `catpaw-ide`、`catpaw-ai` 别名；`defaultCatPawDbPath` 支持 `MAGPIE_CATPAW_DB_PATH`、`MAGPIE_CATPAW_DATA_DIR`（拼 `globalCache.sqlite`），默认 `~/.sankuai/CatPawAI/sqliteDB/globalCache.sqlite`。
  - `loadCatPawTranscripts` 只读打开数据库（优先 WAL 直读，失败回退临时副本），校验 `t_conversations` 与 `t_ui_messages` 必需列；用 CTE 按根会话聚合自身与直接子代理消息，只列出拥有自身 `user_prompt` 的根会话，按最新消息时间倒序并按会话数上限截断；读取每个根会话自身消息，按 `create_time, id` 排序；解析 `user_prompt`（空 `content` 回退编辑器文本）、`text` 助手正文、`tool` 的 `[tool 名称] 参数` 与 `[tool result 名称] 输出`（结果支持字符串、文本/图片内容块数组及 JSON 回退），跳过坏 JSON、`error`、思考等非对话类型与损坏会话行；标题按临时标题规则清理，工作目录按 `defaultWorkspace`/`.code-workspace` 规则解析；更新时间取根会话与子代理消息的最大时间。
  - 接入 `parseTranscriptByAgent`、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `catpaw` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明和服务卡片加入 CatPaw（`catpaw / catpaw-ide`）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 CatPaw globalCache.sqlite 的主对话解析、子代理统计边界、标题与工作目录规则及数据目录发现」用例，真实 `node:sqlite` 构造 `t_conversations` / `t_ui_messages`，覆盖主会话用户/助手/工具调用/工具结果、子代理消息不进入父会话且不独立列出、思考与错误消息和坏 JSON 跳过、`新对话` 回退编辑器提示词、50 字符截断标题回退首条提问、`.code-workspace` 与 `defaultWorkspace` 工作目录规则、空会话不列出、`MAGPIE_CATPAW_DATA_DIR` 数据目录发现与缺表数据库安全跳过。
- **验证读数**：隔离 Vitest 2 文件 **36/36 通过**（会话 MCP 25/25、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；数据库只读不写，不删除或恢复会话（CatPaw 没有恢复命令，保持只读）；不解析 `tokenUsage` 生成用量调用记录，只读取会话正文；`thinking` 类型与现有会话 MCP 的思考块一致不进入正文轮次。

### 第 283 批（2026-12-22）：会话 MCP 支持 LiveAgent / K-brain 的 session.jsonl 会话

- **缺口与目标**：上游 Magpie 已读取 LiveAgent（K-brain 引擎）数据目录下的会话：`$LIVEAGENT_HOME`、`$K_BRAIN_HOME`（必须是绝对路径）→ `~/.liveagent/data-dir.json` 的绝对 `path`（不等于默认 `~/.liveagent` 才采用）→ `~/.liveagent`，会话位于 `<dir>/sessions/<项目>/<会话 id>/session.jsonl`（旧版直接 `<dir>/sessions/<会话 id>/session.jsonl`），跳过 `.runs`、`.deleted-history` 等点目录与非 `[0-9A-Za-z_-]+` 的会话目录。每行 `{type, payload}`：首行必须是 `session_meta`（id、title、cwd、model/provider、forked_from/fork_seq、task_id、created_at/updated_at）；`message` 行的 OpenAI 风格消息含 `role`、`content`（字符串或 `{type:"text",text}` 数组）、`reasoning`、`tool_calls[{id,function:{name,arguments}}]`、`tool_call_id`、`name`、`authored`、`origin`、`sent_at`。用户正文仅取 `authored=true` 且 `origin != background`；子代理会话 `task-*`（带 `task_id` 且 `forked_from` 指向合法父 id）不作为独立会话列出；fork 文件正文包含复制过来的源会话前缀消息。会话 MCP 尚未接入 LiveAgent。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `liveagent` 与 `k-brain`、`live-agent`、`liveagent-cli` 别名；`defaultLiveAgentDir` 按上游顺序解析数据目录（`LIVEAGENT_HOME`/`K_BRAIN_HOME` 仅绝对路径，其次 `~/.liveagent/data-dir.json` 绝对 `path` 且与默认目录不同，最后 `~/.liveagent`）；`defaultLiveAgentSessionDirs` 支持 `MAGPIE_LIVEAGENT_SESSIONS_DIR`，默认 `<dir>/sessions`。
  - `loadLiveAgentTranscripts` 精确扫描两层目录（`<sessions>/<id>` 与 `<sessions>/<project>/<id>`）下的 `session.jsonl`，跳过点目录、非法 id 目录、空文件、超 32MB 文件、首行不是合法 `session_meta` 的文件与 `task-*` 子代理文件；复用 JSON 行解析读取消息：只把用户本人输入、助手正文、工具调用（`[tool 名称] 参数`）与工具结果（`[tool result 名称] 输出`，按 `tool_call_id` 反查工具名）并入会话轮次，跳过非 `authored`/`background` 用户提示与 `reasoning`；标题取 `session_meta.title` 并回退首条用户提问，工作目录取 `cwd`，更新时间取头部 `created_at/updated_at` 与消息 `sent_at` 最大值；多目录按修改时间倒序并按会话数上限截断。
  - 接入 `parseTranscriptByAgent`、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `liveagent` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明和服务卡片加入 LiveAgent（`liveagent / k-brain / liveagent-cli`）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增 LiveAgent 用例，覆盖两层与单层会话目录、命名标题/无标题回退首条提问、助手正文与工具调用及结果、`authored=false`/`origin=background` 与 reasoning 不进入正文、fork 复制前缀保留、`task-*` 子代理不列出、点目录/非法 id/坏首行/空会话跳过，以及 `LIVEAGENT_HOME` 默认目录发现。
- **验证读数**：隔离 Vitest 2 文件 **37/37 通过**（会话 MCP 26/26、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读扫描，不写原会话文件；不解析 `usage_*`/`model_usage`/`sub_usage` 生成用量记录，不把 `reasoning` 作为独立轮次；`task-*` 子代理不单独列出，其内容不合并进父会话正文（与上游 transcript 只读主会话文件一致）；未实现 `~/.liveagent/data-dir.json` 的自定义目录自动化测试，但实现按上游优先级读取绝对路径并排除默认目录。

### 第 284 批（2026-12-22）：会话 MCP 支持 OpenMausBot（MausBot）的 messages.db 会话

- **缺口与目标**：上游 Magpie 已读取 OpenMausBot 数据目录（`$OMB_DATA_DIR`，缺省 `~/.openmausbot`）：`messages.db`（WAL）中 `messages(thread_id, at, role, kind, text, json)`；`bots.json` 的 `bots[].tasks[]` 提供 `threadId`、`title`（`New thread` 视为未命名，回退首条用户提问）与 `cwd`；`usage/*.jsonl` 提供每个线程的用量记录时间，用于会话更新时间与“无提示词但有 usage”的列表判断。消息按 `at, rowid` 排序：`user`+`text` 为用户轮；`bot`+`text`/`options` 为助手正文；`bot`+`activity` 且 `json.tool` 同时有 `name` 和 `itemId` 才是工具调用/结果（输入空/`null` 回退 `summary` 或名称，输出支持字符串或文本/图片内容块数组），没有 `itemId` 的提示/通知活动、`digest` 摘要与其他类型不进入正文。会话 MCP 尚未接入 OpenMausBot。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `openmausbot` 与 `mausbot`、`omb` 别名；`defaultOpenMausBotDir` 支持 `OMB_DATA_DIR`（展开 `~`），默认 `~/.openmausbot`；`defaultOpenMausBotDbPath` 额外支持 `MAGPIE_OPENMAUSBOT_DB_PATH`，默认 `<dir>/messages.db`。
  - `loadOpenMausBotTranscripts` 只读打开数据库（优先 WAL 直读，失败回退临时副本），校验 `messages` 必需列 `thread_id`/`at`/`role`/`kind`/`json`，`text` 列可选；读取同目录 `bots.json` 的标题与任务工作目录（文件缺失或损坏安全回退首条提问），读取 `usage/*.jsonl` 的线程时间（坏行跳过）；按 `thread_id` 聚合只保留有用户提示词或有 usage 的线程，按最新消息时间倒序并按上限截断；解析主对话的消息轮次、工具活动输入输出与标题/工作目录，更新时间取消息 `at` 与 usage `at` 最大值；多 DB 去重并按更新时间倒序。
  - 接入 `parseTranscriptByAgent`、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `openmausbot` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明和服务卡片加入 OpenMausBot（`openmausbot / mausbot`）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增 OpenMausBot 用例，真实 `node:sqlite` 构造 `messages` 表并写入 `bots.json` 与 `usage/2026-12.jsonl`，覆盖命名标题与任务 `cwd`、`New thread` 回退首条提问、`user`/`bot text`/`bot options` 与 `activity` 工具入参与输出（含图片内容块）、无 `itemId` 活动与 `digest` 跳过、无提示且无 usage 的问候会话说跳过、usage 时间更新 `updatedAt`、`OMB_DATA_DIR` 数据目录发现与缺表数据库安全跳过。
- **验证读数**：隔离 Vitest 2 文件 **38/38 通过**（会话 MCP 27/27、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；数据库只读不写；不解析 `usage/*.jsonl` 的令牌/费用字段生成用量记录，仅用其时间参与会话排序与更新时间；`bots[].cwd` 不回落为会话工作目录（与上游一致，只读任务的 `cwd`）；`messages.db` 中只有 usage 而无任何正文轮次的线程不会进入会话结果。

### 第 285 批（2026-12-23）：会话 MCP 支持 Hermes Agent 的 state.db 会话

- **缺口与目标**：上游 Magpie 已读取 Hermes Agent（Nous Research）数据目录：优先 `$HERMES_HOME`，Windows 缺省 `%LOCALAPPDATA%/hermes`，其他平台 `~/.hermes`，并扫描根目录与 `profiles/<档案>/state.db` 多档案（`HERMES_HOME` 指向 `profiles/<name>` 时回到根目录再发现全部档案）。`sessions` 存 `id/title/cwd/source/model/started_at/ended_at/last_activity_at`，`messages` 按 `id/rowid` 存 `role/content/tool_calls/tool_call_id/tool_name/timestamp/active/compacted/display_kind/display_metadata`，`session_model_usage` 的 `last_seen` 参与更新时间。用户消息可带 `\x00json:` 编码文本/图片内容块与压缩摘要载体（旧版/当前 summary、handoff 与 merged 分隔线）；`display_kind=hidden` 不进入正文，`display_metadata.model_only=1` 整行过滤；compacted 副本与 active 升级行按身份去重并保留 active 优先、同态取更大 id、首次出现位置；助手 `reasoning` 不进入正文，工具调用与结果需生成对应轮次；同一 DB 中 TEXT/BLOB 重复会话行需合并。会话 MCP 尚未接入 Hermes。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `hermes` 与 `hermes-agent`、`hermes-cli` 别名；`defaultHermesHomeDir` 支持 `HERMES_HOME` 与平台默认目录，`defaultHermesSessionDirs` 扫描根目录与 `profiles/*/state.db` 并用 canonical realpath 去重；`hermesStoreId` 按 canonical `state.db` 路径生成 `h<sha256 前 16 位>`，会话 id 为 `<storeId>-<sid>`。
  - `loadHermesTranscripts` 支持目录或 `.db/.sqlite` 显式根，`openCursorSqliteCopy(..., true)` 只读打开一次并清理；动态探测 `sessions/messages/session_model_usage` 可选列；同一 DB 内 TEXT/BLOB 重复 sid 合并候选（文本行元数据优先，活动时间取全部时间最大值），全局按活动时间倒序截断并标记 `truncated`。`buildHermesTranscript` 兼容旧版最小 schema，过滤 `active=0 且 compacted=0` 与 JS 侧 `model_only`，在 JS 侧按 `(role, hermesDisplayContent 归一化正文, tool_calls, tool_call_id, tool_name, timestamp)` 去重，保留 hidden 首条用户提问用于标题回退，跳过空会话；正文识别 `\x00json:` 编码内容块（文本与 `[image]`，非法 JSON 回退去前缀原文）、压缩摘要上下文载体（含 handoff/merged 分隔线）、OpenAI `tool_calls` 参数格式化与工具结果；更新时间取 sessions/usage/全部消息最大值，路径为 DB 路径。
  - Node `node:sqlite` 边界修复：含内嵌 NUL 的 TEXT 列直接读取会被截断为空串，消息文本列统一 `CAST(<列> AS BLOB)` 读取后经 `Buffer.from(...).toString('utf8')` 还原，保证 `\x00json:` 前缀正文完整。
  - 接入 `parseTranscriptByAgent`（Hermes 指向 state.db 直接报错提示）、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `hermes` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明和服务卡片加入 Hermes Agent（含 profiles 多档案与压缩摘要）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Hermes Agent state.db 的主档案与 profiles 多档案、压缩摘要、隐藏与 model_only 过滤、工具调用、回退去重与旧版 schema」用例，真实 `node:sqlite` 构造主/`profiles/work`/`profiles/old` 数据库及 Windows `LOCALAPPDATA` 默认库，覆盖编码 JSON 文本/图片与 NUL 前缀、reasoning 跳过、工具调用与结果、hidden/model_only 过滤、compacted/active 同身份去重、压缩摘要当前/旧版/handoff/merged 载体、model_only 损坏 JSON 仍可见、对象形式工具参数、TEXT/BLOB 重复会话合并、旧版最小 schema、跨 DB 同名 sid 两个会话、`HERMES_HOME` 指向档案时旧档案仍可发现、坏 DB/缺失目录返回空与 Windows 默认目录发现。
- **验证读数**：隔离 Vitest 2 文件 **39/39 通过**（会话 MCP 28/28、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；数据库通过只读副本打开，不写盘；不解析 `session_model_usage` 的令牌/费用字段生成用量记录，仅用 `last_seen` 参与更新时间；助手 `reasoning` 与上游 `parseHermes` 的 thinking 一致不进入本项目会话轮次；`display_kind=hidden` 的用户文本不进入正文，但仍按上游口径可参与标题回退与时间统计；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 286 批（2026-12-23）：会话 MCP 支持 Antigravity CLI（agy）与 Antigravity 桌面端会话

- **缺口与目标**：上游 Magpie 已读取两类 Antigravity 会话：① Antigravity CLI（`agy`）的数据目录 `~/.gemini/antigravity-cli` 及 ACP 数据目录 `~/.gemini/antigravity-acp`，每个会话在 `brain/<id>/.system_generated/logs/transcript_full.jsonl`，步骤含 `step_index`/`source`/`type`/`created_at`/`content`/`tool_calls`，`conversation_summaries.db` 的 `title`/`preview`/`workspace_uris` 提供名称与工作目录，`parent_conversation_id` 标记子代理并折叠到父会话，同一 `step_index` 重写保留首次位置与最后内容；② Antigravity 桌面端数据目录 `~/.gemini/antigravity` 与 Insiders `~/.gemini/antigravity-insiders`，每个对话在 `conversations/<id>.db`，正文同样来自旁边的 `brain/<id>/.../transcript_full.jsonl`，Insiders 会话 id 使用 `insiders-` 前缀与 stable 隔离。会话 MCP 尚未接入这两类 Agent。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `agy`（别名 `antigravity-cli` / `antigravity-client`）与 `antigravity`（别名 `antigravity-app` / `antigravity-ide` / `antigravity-desktop`）；`defaultAgyDataDirs` 支持 `MAGPIE_AGY_DATA_DIRS` / `MAGPIE_AGY_DIR` / `MAGPIE_AGY_ACP_DIR`（默认 `~/.gemini/antigravity-cli` 与 `~/.gemini/antigravity-acp`），`defaultAntigravityDataDirs` 支持 `MAGPIE_ANTIGRAVITY_DATA_DIRS` / `MAGPIE_ANTIGRAVITY_DIR` / `MAGPIE_ANTIGRAVITY_INSIDERS_DIR`（默认 stable 与 `antigravity-insiders`）。
  - 新增 `readAgySummaries` 动态兼容旧版 `conversation_summaries` schema（缺 `preview` / `parent_conversation_id` 列安全回退），解析 `workspace_uris` 的 `file:` URI（含 Windows 盘符、`%3A` 编码与 UNC 共享路径），解析 `last_modified_time` 多种 Go/SQLite 时间格式。
  - 新增 `parseAgyTranscriptFile`：按 `step_index` 去重并保留首次位置与最后内容，仅展示 `USER_EXPLICIT`/`USER_INPUT` 的 `<USER_REQUEST>` 内容、`MODEL`/`PLANNER_RESPONSE` 的正文与 `tool_calls`、`MODEL` 工具结果（剥离 `Created At:`/`Completed At:` 头），跳过 thinking 与 `SYSTEM` 步骤；`loadAgyTranscripts` 扫描 `brain/<id>/.../transcript_full.jsonl`，结合摘要与 `conversations/<id>.db` 判断子代理链并跳过已折叠子代理，坏行/坏时间/空会话跳过，按 mtime 与上限截断。
  - 新增 `loadAntigravityTranscripts`：扫描 stable/Insiders 的 `conversations/<id>.db` 与对应 transcript，复用同一摘要与 transscript 解析，Insiders 会话 id 为 `insiders-<id>`，无 transcript 的对话跳过；接入 `parseTranscriptByAgent`（抛出对应 loader 提示）、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 分支。
  - `relay-magpie-sessions-mcp.ts`：工具说明、agent 参数说明与服务卡片加入 Antigravity CLI（`agy / antigravity-cli`）与 Antigravity 桌面端（`antigravity / antigravity-app / antigravity-ide`）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Antigravity CLI（agy）与 Antigravity 桌面端的 transcript_full.jsonl、摘要标题与工作目录、子代理过滤及 stable/Insiders 隔离」用例，构造真实 `conversation_summaries.db` 与 transcript，覆盖标题/预览回退、工作目录 URI、步骤重写去重、thinking 与 SYSTEM 跳过、工具调用与结果、坏行/缺步号跳过、子代理折叠与缺失父会话保留、row-only 无 transcript 跳过、ACP 旧版 schema、stable 与 Insiders 同 UUID 会话隔离及无摘要/无正文边界。
- **验证读数**：隔离 Vitest 2 文件 **40/40 通过**（会话 MCP 29/29、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读 transcript 与摘要数据库，不写原目录；不解析 `steps`/`gen_metadata` protobuf、`conversations/<id>.db` 的加密消息、模型令牌/费用与调用耗时（属于用量统计面），仅读取明文 transcript 正文与摘要元数据；本批覆盖 agy 主目录与 ACP 目录，尚未接入 Cindy 隔离账号、Orca、T3 Code 等额外 agy 来源目录；Antigravity 桌面端只列出存在明文 transcript 的会话，无 transcript 的加密对话与只有摘要的 row-only 会话不进入正文结果；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 287 批（2026-12-23）：会话 MCP 支持 Dim alpha（dimcode.sqlite）会话

- **缺口与目标**：上游 Magpie 已读取 Dim alpha 的本地 SQLite 会话库：数据目录优先 `$DIMCODE_HOME`（去空白后按原值），否则 Windows 取 `%USERPROFILE%/.dimcode-alpha`、其他平台取 `$HOME/.dimcode-alpha`，数据库固定为 `<dir>/rust/dimcode.sqlite`；`agent_sessions` 的 `leader_session_id` 标记协作成员会话（归并到 leader，不单独列出），`session_metadata` 提供标题、`session_catalog` 提供 `updated_at_ms`/`preview`/`cwd`；`timeline_events` 的 `body` 为单事件行或 `encoding=output` 的流式记录聚合，主分支 `main` 的 `input/message`（`data.user.content` 文本块，首块后跳过 `<dim-...>` 运行时上下文，兼容旧版 `data.text`）、`step/text`（按 `request_id` 聚合 `delta`）、`step/tool-call`/`step/tool-completed`/`step/tool-result`（工具名映射、参数 JSON 格式化与结果去重）构成会话正文；`parent_call_id` 嵌套事件不进入正文，`session/forked` 之前复制的前缀保留在正文中，但标题回退取 fork 后自己的首条提问。会话 MCP 尚未接入 Dim alpha。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `dim` 与 `dim-alpha`、`dim-code`、`dimcode`、`dim-code-alpha`、`dima` 等常用别名；`defaultDimDbPath` / `defaultDimSessionDirs` 按上游规则解析 `DIMCODE_HOME` 与平台默认目录并定位 `rust/dimcode.sqlite`。
  - 新增 `loadDimTranscripts`：通过现有 `openCursorSqliteCopy(..., true)` 只读打开数据库（WAL 活库直读，失败回退临时副本），校验 `agent_sessions`/`session_metadata`/`session_catalog`/`timeline_events`/`timeline_branches` 必需列，缺表/旧 schema 安全跳过；查询有用户提示的根会话（排除 `leader_session_id` 非空成员），按 `updated_at_ms`/`created_at_ms` 倒序并按上限截断标记 `truncated`；多 DB 去重并按更新时间倒序。
  - 新增 `dimIsRuntimeText`（完整 23 个 `dim-*` 运行时元素名，要求名字后接 `>` 或空白）、`dimPromptText` / `dimPromptOf`（首块文本始终保留，后续跳过运行时元素，兼容旧版 `data.text`）、`dimEventList`（兼容单事件与 `encoding=output` 多记录）、`dimToolInputText`（短 JSON 缩进格式化，超 4000 字保留紧凑串，空对象回退工具名）、`dimTranscriptTurns`（主分支事件读取、按 `request_id` 聚合文本增量、工具调用与结果配对去重、`parent_call_id` 跳过、`step/thinking` 按项目统一口径不进入轮次）、`dimFirstOwnPrompt`（fork 后首条自有提示用于标题回退）。
  - 接入 `parseTranscriptByAgent`（Dim 指向 dimcode.sqlite 直接报错提示）、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `dim` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明与服务卡片加入 Dim alpha（`dim / dim-alpha / dim-code / dimcode`）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Dim alpha dimcode.sqlite 的主分支正文、流式增量聚合、fork 前缀保留、成员与嵌套过滤及目录发现」用例，真实 `node:sqlite` 构造完整 Dim schema 与 WAL 数据库，覆盖 `DIMCODE_HOME` 目录发现、标题/预览/首条自有提问回退、工作目录、`updated_at_ms` 更新时间、文本增量按 `request_id` 聚合保留空格、工具调用参数格式化与空参数回退、`tool-completed`/`tool-result` 结果去重与图片占位、嵌套 `parent_call_id` 与侧分支/成员会话隔离、fork 复制前缀保留但标题取自有提问、`step/thinking`/运行时元素/raw 消息过滤、坏/空事件体跳过、缺表数据库安全跳过、别名归一化及上限截断。
- **验证读数**：隔离 Vitest 2 文件 **41/41 通过**（会话 MCP 30/30、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读打开 Dim 数据库，不写、不锁、不迁移原库；不解析 `model/call`/`model/usage` 的令牌/模型/费用字段与多分支统计（属于上游用量统计面）；`step/thinking` 不作为独立会话轮次输出（沿用本项目其他 Agent 的一致口径）；fork 会保留复制的前缀轮次（与上游 `dimTranscript` 一致），仅标题回退取 fork 后首条自有提问；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 288 批（2026-12-23）：会话 MCP 支持 DeepSeek Harness（dsh）的 JSONL / 多帧 zstd 会话与正文读取

- **缺口与目标**：上游 Magpie 的 `internal/sessions/dsh.go` 只做了 DeepSeek Harness 的会话目录解析与统计计数，没有官方正文展示分支；本批在目录与文件规则对齐上游的基础上，自行补齐会话正文读取，属于超过上游现有能力的补齐。上游目录优先级为：`$DSH_HOME`（去空白，支持 `~` 展开）→ 平台应用数据目录下 `DSH NEXT/home/desktop-next-location.json` 的绝对 `home` → `DSH Desktop/data-directory/state.json` 中 `version===1` 的绝对 `activeHome` → `$DSH_DESKTOP_NEXT_HOME` → `~/.dsh`。会话文件位于 `<dsh>/sessions/<项目>/<会话目录>/`，匹配 `session.jsonl`、`session.vN.jsonl` 及 `.zstd` 变体，同一目录取 generation 数值最大者（同代取修改时间最新）。`session/title` 提供标题；`user/message` 仅 `data.source.kind==="user"` 为用户提问；`assistant/message` 的文本块进入正文、思考块按项目口径跳过；`tool/call` 与 `tool/result` 生成工具轮次并按 `callId` 配对去重；`delegationDepth>0` 为子代理会话，不单独列出；旧版 `version<2` 的 `seedLength` 前缀与新版 `session/end-seed` 的 `inherited` 标记用于识别 fork 复制前缀，正文保留前缀轮次而标题回退优先取自己的提示或自己的标题。会话 MCP 尚未接入 DeepSeek Harness。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `dsh` 与 `dsh-cli`、`deepseek-harness` 别名（归一化后为 `dsh` / `dshcli` / `deepseekharness`）；`defaultDshHomeDir` / `defaultDshSessionDirs` 按上游顺序解析 `DSH_HOME`（支持 `~`/`~\` 展开）、`DSH NEXT` 定位文件、`DSH Desktop` 版本 1 状态文件、`DSH_DESKTOP_NEXT_HOME` 与默认 `~/.dsh`，路径绝对性按平台校验。
  - 新增 `decompressZstdFrames` / `readDshFileText`：Node 内置 `zstdDecompressSync` 每次只解第一帧，这里按 zstd 帧格式切帧（支持 skippable frame、校验和、字典/内容大小字段）后逐帧解压拼接，兼容多帧首尾相接的 `.zstd` 会话文件；普通 `.jsonl` 直接按 UTF-8 读取并剥离 BOM。
  - 新增 `readDshSessionData` / `parseDshSession`：校验首行 header 为 `type:"session"` 且带 `id`；坏行、无 `type` 的流式折叠行与损坏文件跳过；仅列根会话（`delegationDepth<=0`），`version<2` 用 `seedLength`、`version>=2` 用 `session/end-seed` 的 `inherited` 判定自有事件；正文读取 `user/message`（仅 `source.kind==="user"`，支持内容块数组、字符串与图片占位）、`assistant/message`（跳过 thinking/reasoning/tool 块，图片占位）、`tool/call`（参数 JSON 两空格缩进，超 4000 字保留紧凑串，空对象回退工具名）、`tool/result`（兼容 `ToolResultMessage` 与 `tool_result` 内容块，按 `callId` 反查工具名并去重，空结果回退错误名/错误码）；标题优先自有 `session/title`，其次自有首条提问、任意标题与任意首条提问；更新时间取 header 创建时间与全部事件时间的最大值。
  - 新增 `loadDshTranscripts`：扫描每个会话目录并选最大 generation（同代按 `mtimeMs`，相同保留先出现），按文件 mtime 倒序、跳过空会话/无正文/子代理，按会话数上限截断并标记 `truncated`，同 id 去重后按更新时间倒序。
  - 接入 `parseTranscriptByAgent`（DeepSeek Harness 指向会话文件直接报错提示）、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript` 的 `dsh` 分支；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明与服务卡片加入 DeepSeek Harness（`dsh / dsh-cli / deepseek-harness`，含旧版 JSONL、多帧 zstd 与 fork/seed）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 DeepSeek Harness（dsh）的 JSONL / 多帧 zstd 正文、工具配对去重、fork/seed 标题回退、目录优先级与截断」用例，真实写入临时目录并用 `zstdCompressSync` 把会话切成两帧首尾拼接，覆盖 generation 选择、`DSH_HOME` 目录发现、`DSH NEXT` / `DSH Desktop` 状态 / `DSH_DESKTOP_NEXT_HOME` / `~/.dsh` 优先级、标题事件与自有提示回退、用户与助手文本及图片占位、thinking 与 `skill-invocation` 及无 type 行和坏行跳过、工具调用参数缩进格式化与空参数回退、`tool/result` 两种消息形态与 `callId` 去重、v1 与 v2 fork 前缀保留及标题取自有提示/忽略复制来的父标题、子代理/坏 header/空会话不列出、别名归一化与上限截断。
- **验证读数**：隔离 Vitest 2 文件 **42/42 通过**（会话 MCP 31/31、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读扫描会话文件，不写原目录、不删除或恢复会话；上游没有 dsh 正文展示，本批正文与标题/fork 规则属于本仓自行补齐，未改变上游目录解析与 generation 选择规则；子代理会话（`delegationDepth>0`）不单独列出也不合并进父会话正文；不解析用量、令牌、费用、模型/provider 与 replay 状态；`.zstd` 按压缩文件大小套用 32MB 上限，多帧解压后未额外限制展开体积；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 289 批（2026-12-23）：会话 MCP 支持 Raft（slock）agents 内嵌 Pi 会话

- **缺口与目标**：上游 Magpie 的 `internal/sessions/raft.go` 与 `sessions.go` 已把 Raft（slock 的 raft-computer）列入会话来源：Raft 根目录为 `$SLOCK_HOME`（去空白并展开 `~` 后取绝对路径），否则 `~/.slock`（Windows `%USERPROFILE%\.slock`）；Raft 在每个 `<slock>/agents/<agent id>/` 工作区里运行 Pi，`<agent>/.pi-sessions/*.jsonl` 与 `<agent>/.builtin-sessions/*.jsonl` 均为 Pi SDK 会话文件，统一归入 `raft` Agent 读取；`<slock>/runtime-sessions` 中的交接记录不是会话；上游 `transcript.go` 把 `raft` 与 `pi`/`cindy`/`stepcode`/`omp` 共用 Pi 正文解析。会话 MCP 此前未接入 Raft。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：新增规范 Agent `raft` 与 `raft-computer` 别名（归一化为 `raft` / `raftcomputer`）；`defaultRaftRootDirs` 支持 `SLOCK_HOME`（展开 `~` 并绝对化）与平台默认 `~/.slock`。
  - 新增 `loadRaftTranscripts`：仅扫描 `<slock>/agents/<agent>/.pi-sessions/*.jsonl` 与 `<slock>/agents/<agent>/.builtin-sessions/*.jsonl`，忽略 `runtime-sessions`、更深目录与非 `.jsonl`；跳过空文件、超过 32MB 与坏文件；复用现有 `parsePiTranscriptLike`（类型扩展为 `'pi' | 'oh-my-pi' | 'raft' | 'stepcode' | 'cindy'`）解析 Pi 会话的 `session`/`message` 正文，不另写第二套 Pi 解析器；按 mtime 倒序，损坏/空会话不占用上限名额，仅对有效会话计数并在超出上限时标记 `truncated`。
  - 接入 `parseTranscriptByAgent` 的 `raft` 分支、`resolveRoots`、`searchLocalSessions` 与 `findLocalTranscript`；`relay-magpie-sessions-mcp.ts` 的工具说明、agent 参数说明与服务卡片加入 Raft（`raft / raft-computer`，slock agents 内嵌 Pi 会话）。
  - `api/tests/relay-magpie-sessions-mcp.test.ts`：新增「支持 Raft（slock agents 内嵌 Pi 会话）的 .pi-sessions / .builtin-sessions 发现、正文读取、目录边界与截断」用例，真实写入 `SLOCK_HOME` 下的两个工作区目录，覆盖 `.pi-sessions` 与 `.builtin-sessions` 两种路径、标题/工作目录/更新时间与正文轮次、`runtime-sessions` 交接文件与其他子目录不进入结果、坏文件跳过、别名归一化、直接解析、显式 roots 覆盖与上限截断。
- **验证读数**：隔离 Vitest 2 文件 **43/43 通过**（会话 MCP 32/32、设置 MCP 11/11）；隔离 TypeScript 新增/改动服务 **0 诊断**（依赖图既有基线诊断 6 条）；Prettier 通过。
- **边界说明**：本批为纯后端 MCP 能力，无 Web/RN 页面改动；只读扫描 Raft 的 Pi 会话文件，不写原目录；复用现有 Pi 解析器，不解析 Pi 扩展的令牌/费用/模型统计；不把 Raft 会话与用户自己的 `pi` 会话做跨 Agent 合并（上游 `GatewayKeys` 用于网关记录合并，本会话 MCP 按 Agent 命名空间 `raft:<id>` 返回）；`runtime-sessions` 交接记录不列为会话；仍沿用本机回环 + 完整权限网关 API Key 的边界；本批未更新 `apps/cli/src/tools/api-endpoints.generated.ts`。

### 第 290 批（2026-12-23）：转发失败尝试 `handed_on` 独立日志行与错误体已计费用量保留

- **缺口与目标**：上游 Magpie 语义要求被厂商拒绝/退回并转交下一候选的尝试保留自己的日志行，标记 `handed_on`，记录供应商、账号、状态、耗时和厂商已计费用量，但不计为一次请求、不扣用户余额。此前仅用量汇总层按 `metadata.handed_on` 排除请求数并保留 token/成本，转发层从未真正写出独立 `handed_on` 行。
- **实现**：
  - `apps/api/src/services/relay-billing-service.ts`：新增 `selectHandedOnAttempts` 与 `HandedOnAttemptRecord`；`recordCall` 在主调用行写入后，从 `metadata.otel_attempts` 挑选 `failed` 尝试批量插入 `llm_call_logs`。最终 `success`/`partial` 时全部失败尝试均落独立行；最终 `error` 时最后一次失败即请求失败本体，只把之前的失败尝试另落行。独立行 `status='error'`、`costCents=0`、`metadata.handed_on=true`、`handed_on_of_log_id=<主行 id>`、保留 `provider_code`/`account_ref`/`keyPoolId`/`upstream_status`/错误原因/耗时与失败响应体带回的 token；不触发余额扣减、请求次数累计或订阅窗口消费；写入失败仅 warn，不影响主行。
  - `apps/api/src/services/relay-upstream-forwarder.ts`：`RelayForwardAttempt` 增加 `prompt_tokens`/`completion_tokens`/`total_tokens`；新增 `extractFailureUsage`，从非 2xx 错误体的 `usage` 或 `usageMetadata` 提取 OpenAI/Anthropic/Gemini 风格 token 数并在读取失败响应体后写入尝试记录；非 JSON 或全零用量返回 null，不猜数。
  - `apps/api/tests/relay-billing-service.test.ts`：新增 handed_on 场景用例（成功请求产生两条独立行并保留首个尝试的错误体用量、最终 error 只保留前序失败、纯函数过滤与顺序）。
  - `apps/api/tests/relay-upstream-forwarder-f616-617-670.test.ts`：新增 `extractFailureUsage` 三种厂商格式与非法/空用量用例。
- **验证读数**：隔离 Vitest 计费单测 **36/36 通过**；转发器新增纯函数用例通过（该旧测试文件另有 3 条既有断言与远端 forwarder 返回 `attempts`/Pollinations 鉴权新行为不一致，非本批引入）；隔离 TypeScript 改动服务 **0 诊断**（依赖图既有基线诊断 10 条）；Prettier 通过。
- **边界说明**：本批为纯后端网关账本能力，无 Web/RN 页面改动；只对 `recordCall` 收到 `otel_attempts` 的调用链生效（当前 chat 主路径完整携带，Responses/Messages 直连链无转发尝试时不产生 handed_on 行）；失败响应体未带用量时不估算 token；独立行成本记 0（平台未向用户收费），vendor 实际 billed 若未来需要人民币成本换算需另接定价；不改变用户余额和现有统计聚合口径。

### 第 291 批（2026-12-23）：原生透传接入隐私掩码与流式占位符还原

- **缺口与目标**：上游 Magpie 在 Settings › Privacy & Security 开启 masking 时，原生透传的 JSON 请求体先做隐私掩码，再在响应里把占位符还原为原文；非 JSON 请求体直接拒绝，掩码命中阻断或服务不可用返回 503 且不发送上游。此前本仓隐私掩码只接在通用转发链，原生透传仍原样外发敏感内容。
- **实现**：
  - `apps/api/src/services/relay-privacy-mask.ts`：`PrivacyMaskSession` 新增 `maskValueAsync(value, env)`，字符串走异步 `maskTextAsync`，数组与对象深度递归，供任意 JSON 请求体复用同一套掩码与占位符表；导出 `PlaceholderStreamUnmasker` 给原生透传流式还原复用，不另写占位符解析；顺带补齐 `maskMinedEntities` 的数组下标空值判断。
  - `apps/api/src/services/relay-magpie-native.ts`：新增 `parseNativeJsonBody`（空体放行 `undefined`、非法 JSON 判定失败）与 `encodeNativeJsonBody`；新增 `NativeSsePrivacyUnmasker`，对 OpenAI `choices[].delta.content/reasoning(_content)/tool_calls[].function.arguments`、Anthropic `content_block_delta` 的 `text/thinking/partial_json`、Gemini `candidates[].content.parts[].text` 分别维护占位符缓冲，支持占位符被拆到相邻 SSE 事件或网络分片时跨帧拼接还原，收尾按对应协议补发残留字段；非增量字段与错误对象按整串还原。
  - `apps/api/src/routes/v1-magpie-native.ts`：开启 `RELAY_PRIVACY_MASK` 时请求体必须是 JSON（否则 400 `native_json_required`），用共享掩码会话处理后再签名发上游，并强制上游 `content-type: application/json`；命中 `block` 返回 503 `privacy_mask_blocked`，掩码异常返回 503 `privacy_mask_unavailable`，均不调用上游；SSE 响应走 `NativeSsePrivacyUnmasker` 边收边还原，JSON/文本响应缓冲后整体还原（受 32MB 上限保护），二进制响应原样透传；调用流水在成功与上游不可达两处都带 `extraMetadata.privacyMasked` 命中摘要，不含原文。
  - `apps/api/src/services/relay-magpie-native-log.ts`：`MagpieNativeCallRecord` 增加 `extraMetadata`，写入 `metadata` 时展开。
  - `apps/api/tests/relay-magpie-native.test.ts`：新增 5 条用例覆盖非 JSON 请求拒发、请求掩码且占位符跨分片 SSE 还原、非流式 JSON 整体还原、`block` 阻断 503 不发上游、SSE 还原器 flush 合成事件及 `parseNativeJsonBody` 三种输入。
- **验证读数**：隔离 Vitest 2 文件 **32/32 通过**（原生透传 19/19、用量汇总 13/13）；隔离 TypeScript 改动文件 **0 诊断**（依赖图既有基线诊断 3 条）；Prettier 通过。
- **边界说明**：本批为纯后端原生透传能力，无 Web/RN 页面改动、无页面截图；非 JSON 请求体仅在掩码开启时拒绝，掩码关闭时保持原样透传；流式还原按协议已知增量字段处理，未知自定义厂商 SSE 字段才按整串兜底；流中读到一半断开时，已洗出的原文无法撤回，与上游原始流语义一致；隐私摘要只记命中数量与类型，不记敏感原文或占位符映射；复用共享隐私掩码与占位符还原器，未新增第二套规则表。

### 第 292 批（2026-12-23）：Ollama 端点发现（/ollama/api/* + /ollama/v1/chat/completions）

- **缺口与目标**：上游 Magpie 为只接受「Ollama 服务器地址」的客户端（VS Code Copilot 自定义模型、Visual Studio BYOK）提供 `/api/version`、`/api/tags`、`/api/show`，模型窗口/工具/视觉/思考能力均按 Ollama 协议返回，对话复用现有 OpenAI `/v1/chat/completions`。本仓 `/api/tags` 已被社区标签业务占用，不能覆盖。
- **实现**：
  - 新增 `apps/api/src/routes/v1-magpie-ollama.ts`：整套端点挂独立前缀 `/ollama`（`/ollama/api/version` 返回 `0.12.6`；`/ollama/api/tags` 读取统一模型目录，模型 `name/model` 用目录 ID，附稳定 SHA-256 digest、固定 `modified_at`、`details.family=magpie`、已知上下文窗口与 `completion/tools/vision/thinking` 能力；`/ollama/api/show` 支持 `model` 与旧客户端 `name`、支持 `:latest` 与裸名匹配，未知模型 404，未知窗口不编数字；错误按 Ollama `{error:"..."}` 形状返回）；仅对 Key 白名单可见模型返回条目；`/ollama/v1/chat/completions` 复用 `getV1ChatCore()` 与同一鉴权/配额前置，不另写对话链路。
  - `apps/api/src/routes/v1-public.ts`：导出 `chatCompletionSchema`；提取 `fetchV1GatewayModelCatalog`（含 Pi 网关模型追加与去重），`/v1/models` 与 Ollama 两端共用同一取数实现；`/ollama/api/tags`、`/ollama/api/show` 直接复用它，不复制模型目录查询。
  - `apps/api/src/routes/index.ts`：注册 `v1MagpieOllamaRoutes` 到 `/ollama` 前缀，保留既有 `/api/tags` 社交标签路由不动。
  - `apps/api/tests/relay-magpie-ollama.test.ts`：新增 5 条 HTTP 用例覆盖版本号、tags 字段与白名单过滤、show 窗口/能力/:latest/name/404、非法 JSON 的 Ollama 形状 400、chat 别名复用共享核。
- **验证读数**：隔离 Vitest 单文件 **5/5 通过**；隔离 TypeScript 新增路由 **0 诊断**（`v1-public.ts` 存量依赖诊断 15 条均为既有基线）；Prettier 通过。
- **边界说明**：本批为纯后端端点发现能力，无 Web/RN 页面改动、无页面截图；端点挂在 `/ollama` 是为了不破坏现有社区 `/api/tags` 业务，客户端把 Ollama 地址填成 `http://宿主:端口/ollama` 即可；`/ollama/api/*` 仍需 API Key，不走无密钥局域网放行；模型窗口未知时省略 `context_length`，不编造 32768；Ollama 自有 `/api/chat`、`/api/generate` 与 `ollama run` 不提供，对话仍走 OpenAI `/v1/chat/completions`；模型目录复用 `/v1/models` 同一份 DB/缓存/回退/Pi 追加逻辑，未新增第二套目录。

### 第 293 批（2026-12-23）：dsh `.zstd` 解压炸弹边界硬化

- **缺口与目标**：dsh 会话文件支持多帧 `.zstd`，此前 `decompressZstdFrames` 只限制压缩文件本身不超过 32MB，解压时逐帧无限展开并拼接；恶意或损坏的小文件可展开成数 GB 内存，或塞入海量空帧消耗 CPU，属于边界处理缺陷。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`decompressZstdFrames` 增加解压输出总上限 `MAX_SESSION_FILE_BYTES`（32MB 与文件大小上限一致），单帧调用 `zstdDecompressSync` 时传入 `maxOutputLength: 剩余额度`，命中 `ERR_BUFFER_TOO_LARGE` 或累计超限时整份丢弃返回空 `Buffer`（不把半截内容交给解析器）；单帧回退路径同样带 `maxOutputLength`；新增 `MAX_ZSTD_FRAMES = 4096` 帧数上限，空帧过多直接丢弃；保留原有损坏帧「到此为止并返回已完整解出的合法帧」语义，只有超限错误改为整份丢弃。
  - `apps/api/tests/relay-magpie-sessions-mcp.test.ts`：导出 `__test__.decompressZstdFrames` 供单测，新增两条用例覆盖多帧正常拼接、单帧超 32MB 丢弃、两帧合计超 32MB 丢弃、4097 帧丢弃；原有 dsh 会话解析用例继续通过。
- **验证读数**：隔离 Vitest 单文件 **34/34 通过**（含新增 2 条）；隔离 TypeScript 改动服务 **0 诊断**（测试文件诊断 26 条均为既有基线行，非本批新增）；Prettier 通过。
- **边界说明**：本批为纯后端会话读取安全边界，无 Web/RN 页面改动、无页面截图；超限的会话文件按不可读跳过，不截断解析残片；不变更 dsh 正常会话的解析语义与输出格式；仍沿用本机回环 + 完整权限网关 API Key 的 MCP 边界。

### 第 294 批（2026-12-23）：`/v1/responses` 转发尝试透传 `otel_attempts`，补齐 `handed_on` 覆盖

- **缺口与目标**：上游 Magpie 要求被厂商拒绝后转交下一候选的失败尝试保留独立 `handed_on` 行；本仓计费服务已支持按 `metadata.otel_attempts` 拆行，chat 主路径也已传入，但 `/v1/responses` 流式与非流式转发链没有把 `forwardToChannel` 返回的 `attempts` 写入 `recordCall`，导致 Codex 等 Responses 客户端的失败尝试不会留下 `handed_on` 账本行。
- **实现**：
  - `apps/api/src/routes/v1-responses.ts`：导入 `RelayForwardAttempt` 类型；流式 `streamResponses` 新增 `relayForwardAttempts` 并在唯一一次 `forwardToChannel` 返回后累计 `fwd.attempts`，收尾 `recordCall` 的 metadata 写入 `otel_attempts`；非流式路由新增 `routeForwardAttempts`，首腿非流式转发与失败后的流式兜底转发都按调用顺序累计尝试，四条记账分支（ai-service 错误、上游 `data.error`、成功、外层异常）全部带上同一个 `otel_attempts`；未产生转发尝试时不写该字段，保持旧行为。
  - 新增 `apps/api/tests/relay-responses-handed-on.test.ts`：复用现有 Fastify + 鉴权/计费/参数覆盖 mock 形态，新增 3 条用例覆盖非流式成功、非流式首腿失败后流式兜底成功两腿合并、流式成功三种路径的 `metadata.otel_attempts` 完整顺序与内容。
- **验证读数**：隔离 Vitest 单文件 **3/3 通过**；隔离 TypeScript 改动路由 **0 新增诊断**（路由 3 条为依赖模块未更新的既有基线，测试文件 0 诊断）；Prettier 通过。
- **边界说明**：本批为纯后端 Responses 账本透传，无 Web/RN 页面改动、无页面截图；BYOK 模式不走渠道路由，不产生 `otel_attempts`；只记录转发器实际返回的尝试数组，不伪造未观测尝试，不改变候选切换与失败重试逻辑；`handed_on` 独立行仍由既有 `recordCall`/`selectHandedOnAttempts` 统一拆写，不新增第二套拆分逻辑。

### 第 295 批（2026-12-23）：Counting users 本机匿名统计（零付费、默认关闭、不外发）

- **缺口与目标**：上游 Magpie 有 Counting users 开关与用量分享偏好；本仓遵守零付费与隐私边界，不接 PostHog 或任何远程遥测，只在本机写一份匿名聚合计数，并复用已有 Magpie 设置 MCP 暴露显式开关。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-stats.ts`：`countMe` 默认关闭、`shareUsage` 默认开启（开启 `countMe` 后是否记录供应商/模型/路由名）；`DO_NOT_TRACK=1` 或 `MAGPIE_NO_STATS=1` 无条件禁用且不覆盖已存设置；首次开启生成匿名 `installId`；只保留最近 90 天、键名截断 200 字、负数/非数字丢弃；内存聚合 + 2500ms 定时 `unref` 原子落盘（临时文件 + rename，权限 0600）；路径默认与 Library 同目录 `stats.json`，可由 `RELAY_MAGPIE_STATS_FILE` 覆盖；不写 prompt、Key、Base URL、账号或用量的任何字段。
  - `apps/api/src/services/relay-magpie-settings-mcp.ts`：`MagpieSettingKey` 与 `SETTING_KEYS` 增加 `privacy.countMe` / `privacy.shareUsage`（共 8 项），`list_settings`/`get_config` 回读当前值，`set_setting` 只接受布尔值并复用统计服务写盘；同步更新工具描述与 `env` 强制关闭说明。
  - `apps/api/src/services/relay-billing-service.ts`：复用既有 `recordCall` 作为唯一记账出口，在内部记账成功后对非 `error` 状态（含 `partial`）调用 `recordMagpieLocalUsage`，路由名取 `metadata.protocol`；整体用局部 try/catch 包裹，统计任何异常都不影响计费主链路；未另建第二套计费/日志通道。
  - 测试：新增 `apps/api/tests/relay-magpie-stats.test.ts` 4 条（默认关闭不计数不落盘、开启后匿名聚合与 flush、`shareUsage=false` 只计数不写名称、`DO_NOT_TRACK`/`MAGPIE_NO_STATS` 与损坏/超期文件归一及路径覆盖）；`apps/api/tests/relay-magpie-settings-mcp.test.ts` 更新为 8 项并新增隐私开关写盘/回读/非法值 `isError` 用例。
- **验证读数**：隔离 Vitest 两文件 **16/16 通过**（统计 4 条 + 设置 MCP 12 条）；隔离 TypeScript 统计服务、设置服务与计费服务均 **0 新增诊断**（设置 MCP 测试文件 2 条为原有 `providers[0]` 可空提示基线）；Prettier 通过。
- **边界说明**：本批为纯后端本机统计与设置开关，无 Web/RN 页面改动、无页面截图；不发送任何网络请求、不需额外账号或付费服务；默认关闭，只有用户在设置 MCP 显式打开 `privacy.countMe` 后才写 `stats.json`；`shareUsage=false` 时只留每日次数；环境变量强制关闭时不删除原有配置；并发任务若改动计费服务需在本批提交前重新取最新主干底稿并保留其全部既有逻辑。

### 第 296 批（2026-12-23）：provider 级 `search=yes` 与 `/v1/alpha/search` 原样转发 + 失败回落本仓搜索

- **缺口与目标**：上游 Magpie 允许 Key+URL 供应商设置 `search=yes`（Searches），Codex `web.run` 的 `/v1/alpha/search` 原样交给该供应商；失败不结束回合，而是用本仓搜索兜底并在输出开头说明原因。
- **实现**：
  - `apps/api/src/services/relay-magpie-admin-providers.ts`：`MagpieAdminSettings` 增加 `search?: boolean`，`MagpieProviderView` 与 `MagpieProviderNativeTarget` 返回 `search`，管理端保存接口接受 `search` 布尔字段；新增 `getMagpieAlphaSearchTarget(model)`，支持 `provider/model` 前缀与供应商公开模型名匹配，只解析已启用且有可用 API Key 的供应商（账号型/远程 Magpie 不参与转发）。
  - 新增 `apps/api/src/services/relay-magpie-alpha-search.ts`：解析 Codex 搜索请求 `commands.search_query` / `commands.image_query`（兼容顶层字段），`domains` 拼成 `site:`；上游地址挂在供应商 Responses 地址下（`.../responses` 自动收敛，拼 `/alpha/search`）；`search=yes` 时用原请求体 POST 转发，剥离调用方凭据头并按协议重签供应商 Key，2xx 原样返回响应；网络错误或非 2xx 时记录失败原因，以 200 工具输出开头写明 `<供应商>'s web search failed (<原因>); magpie searched in its place.` 并回落本仓搜索；无查询时返回 200 说明只能搜索 `search_query`（打开/点击页面仍由 ChatGPT 后端承担）；非法 JSON/缺 model 返回 400，停用模型返回 403。
  - 新增 `apps/api/src/routes/v1-magpie-alpha-search.ts` 并在 `apps/api/src/routes/index.ts` 以 `/v1` 前缀注册 `POST /v1/alpha/search`：复用现有 `requireApiKeyAuth` 与 `assertMagpieFullAccess`，本地搜索先试 `searchWithEnabledPluginApis`，无结果/失败再转发 ai-service 既有 `web_search` MCP 工具，不复制第二套搜索实现；原始字节请求体上限 1MB。
  - 新增 `apps/api/tests/relay-magpie-alpha-search.test.ts` 6 条：查询/域名拼接、上游地址拼装、`search=yes` 原样转发与凭据头剥离、上游 502 回落带原因、`search=no` 不请求供应商、空查询 200 提示与非法请求 400/停用模型 403。
- **验证读数**：隔离 Vitest **6/6 通过**；隔离 TypeScript 服务/供应商/测试 **0 新增诊断**，新增路由 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端转发与搜索入口，无 Web/RN 页面改动、无页面截图；`search=yes` 可在供应商管理保存接口与供应商视图/MCP 配置里读写，Web 面板单独开关控件未在本批扩展；路由组按成员逐级回退尚未展开（仅解析明确供应商或公开模型）；不调用任何付费搜索 API，本仓兜底复用既有零成本插件搜索与 ai-service 搜索链路。

### 第 297 批（2026-12-23）：dsh 上游语义补齐（skill-invocation / title-llm-request / assistant 元数据）

- **缺口与目标**：对照上游 `internal/sessions/dsh.go`，补齐 dsh 会话读取时丢失的技能调用、标题生成开题、助手消息模型/供应商/用量/重放 responseId 语义，同时不泄露 skill-invocation 携带的技能正文。
- **实现**：
  - `apps/api/src/services/relay-magpie-session-content.ts`：`SessionTurn` 增加可选 `model` / `provider` / `responseId` / `usage`（input/output/cacheRead/cacheWrite tokens），`finalizeTranscript` 保留这些字段；
  - `user/message` 的 `source.kind="skill-invocation"` 不再静默丢弃：有技能名时生成 `[tool skill] <name>` 工具回合，忽略其正文；普通 `user` 消息判定保持不变；
  - `session/title-llm-request` 属于本会话时取首条 `user` 消息作为标题兜底（位于标题事件/首个自有提问之后），旧会话仍按既有优先级；
  - `assistant/message` 解析 `message.source`（model/provider/replayState.response.responseId）与 `usage` 四类 token 计数，挂到助手回合；
  - `tool/call` 的 skill 工具从 JSON 字符串或对象参数中提取 `name`/`skill`，以 `[tool skill] <name>` 展示；`__test__` 导出 `parseDshSession` 供隔离测试。
  - 新增 `apps/api/tests/relay-magpie-dsh-semantics.test.ts` 1 条：覆盖技能调用、技能正文不泄露、title-llm-request 开题、skill 工具参数解析与 assistant 元数据保留。
- **验证读数**：隔离 Vitest `relay-magpie-sessions-mcp.test.ts` 34 条 + 本批 1 条共 **35/35 通过**；隔离 TypeScript 会话服务 **0 新增诊断**；Prettier 通过。
- **边界说明**：只增强本机 dsh 会话解析与检索内容，无 Web/RN 页面改动、无页面截图；skill-invocation 正文仍不进入 transcript，只保留技能名；上游 `magpie-<sha>` 会话分组哈希与 fork SeedConvs 归组尚未在本批引入（当前数据模型无分组字段）。

### 第 298 批（2026-12-23）：自有 MCP 服务清单 GET /v1/magpie/mcp

- **缺口与目标**：上游 Magpie internal/gateway/own_mcp.go 在 GET /v1/magpie/mcp 列出网关自己在线提供的 MCP 服务（名称、标题、路径与工具名），供直接读取配置的外部应用发现并挂载；本仓此前只有各 MCP 服务自描述卡片，没有统一发现入口。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-own-mcp.ts`：`listMagpieOwnMcpServers()` 复用 `buildMagpieMcpServerCard`、`buildMagpieSessionsMcpServerCard`、`buildMagpieSettingsMcpServerCard` 与 `buildPluginToolsServerCard` 的自描述结果，不再维护第二份名称/工具名单；顺序固定为搜索、图像、会话、设置、插件工具。
  - 本仓搜索 MCP 同时承载 `web_search`/`web_fetch`，图像 MCP 同时承载 `generate_image`/`analyze_image`/`generate_video`/`generation_result`，按实际服务列出，不虚构拆分；插件工具为 0 时不列出，插件目录读取失败时仍列出服务但工具为空，不伪造工具名。
  - 新增 `apps/api/src/routes/v1-magpie-own-mcp.ts` 并在 `apps/api/src/routes/index.ts` 注册 `GET /v1/magpie/mcp`：复用现有 `requireApiKeyAuth` 网关 Key 鉴权，响应禁止缓存并带 `X-Content-Type-Options: nosniff`；响应只含服务名/标题/路径/工具名，不含任何 Key、账号、登录态或凭据。
  - 新增 `apps/api/tests/relay-magpie-own-mcp.test.ts` 5 条：内置服务顺序/路径/真实工具名、无插件工具时不列出、启用插件工具时列出、插件目录异常时列出空工具、响应不泄露凭据字段。
- **验证读数**：隔离 Vitest **5/5 通过**；隔离 TypeScript 服务/路由/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端发现接口，无 Web/RN 页面改动、无页面截图；本仓当前未实现 memory、mailbox、artifacts 三台 MCP 服务，因此清单不虚报它们；网关 Key 粒度的 MCP 服务白名单本仓尚无对应字段，本批只按网关 Key 鉴权列出全部在线自有服务。

### 第 299 批（2026-12-23）：本机 Agent 信箱 MCP /mcp/magpie/mailbox

- **缺口与目标**：上游 Magpie mailbox_mcp.go + internal/mailbox 提供本机不同 Coding Agent 之间的频道信箱（list_channels / post /
  ead / wait），本仓此前没有对应实现；本批补齐存储、MCP 工具、回环门禁与鉴权，并接入第 298 批自有 MCP 清单。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-mailbox.ts`：每频道一个 JSON 文件、临时文件 + rename 原子落盘（0600），默认目录在 Library 配置同级的 `mailbox`，支持 `RELAY_MAGPIE_MAILBOX_DIR` 覆盖；频道名校验/小写化/去 #/Windows 设备保留名拒绝；单条文本 ≤16KB 且 UTF-8、角色名 ≤48 字且单行；频道上限 64、静默 14 天的旧频道让位；单频道保留最近 500 条且 ≤1MB；消息 id 为历史序号游标，读取返回 `next`/`more`/`dropped`/`restarted`，支持 since 游标分页与最近 N 条；`wait` 支持即时有消息立即返回、进程内发帖立即唤醒、跨进程 2 秒轮询、超时 1–300 秒并返回 `next`。
  - 新增 `apps/api/src/services/relay-magpie-mailbox-mcp.ts`：四个工具同名与上游对齐，参数兼容数字或数字字符串；返回文本 + `structuredContent`；工具错误以 `isError` 返回；解析 `X-Magpie-Mcp-Client` 与 `X-Magpie-Cwd` 记录发送 Agent 与工作目录；服务卡片自描述。
  - 新增 `apps/api/src/routes/magpie-mailbox-mcp.ts` 并在 `apps/api/src/routes/index.ts` 注册 `POST/GET /mcp/magpie/mailbox`：复用 `magpieLocalMcpGate`（仅回环、拒浏览器来源、防 Host 重绑定）、`requireApiKeyAuth`、`assertMagpieFullAccess`、权限入口 `mcp` 与 `recordCall` 记账，不另写协议分发或鉴权。
  - `apps/api/src/services/relay-magpie-own-mcp.ts` 与测试同步把 `ihui-magpie-mailbox` 列入自有 MCP 清单（路径 `/mcp/magpie/mailbox`、四个工具）。
  - 新增 `apps/api/tests/relay-magpie-mailbox-mcp.test.ts` 7 条：频道名校验、发帖/回复/列表/游标分页/重开、非法发帖与未知频道、wait 即时返回与超时、wait 进程内唤醒、四个 MCP 工具结构化输出与错误、服务卡片与请求头解析。
- **验证读数**：隔离 Vitest 信箱 7 条 + 自有清单 5 条共 **12/12 通过**；隔离 TypeScript 信箱存储/MCP 服务/路由/自有清单/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端 MCP，无 Web/RN 页面改动、无页面截图；跨进程并发写入未引入独立文件锁（单进程内串行化 + 原子 rename），上游的 SSE `notifications/progress` 心跳未在本仓现有单响应分发器实现；频道消息保存在本机磁盘，不写生产库、不外发网络。

### 第 300 批（2026-12-23）：跨 Agent 共享记忆 MCP /mcp/magpie/memory

- **缺口与目标**：上游 Magpie `memory_mcp.go` + `internal/memory` 提供跨 Coding Agent 共享记忆（全局/项目/Agent 三种范围、七类记忆、搜索/保存/遗忘/上下文四工具）；本仓仅有用户长期偏好记录，没有面向本机各 Agent 的记忆 MCP。本批补齐存储、项目识别、搜索排序、MCP 工具、回环门禁与鉴权，并接入自有 MCP 清单。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-memory.ts`：单 JSON 文件（默认 Library 配置同级 `memory/memory.json`，`RELAY_MAGPIE_MEMORY_FILE` 可覆盖）临时文件 + rename 原子写（0600）、进程内串行；七类 kind（profile/preference/rule/reference/fact/procedure/episode）；scope 支持 `global`、`project:<key>`、`agent:<id>`，profile/preference/rule 无 scope 默认 global，其余默认 project（无项目则 global）；文本 ≤2000 字；标签去 #/小写/空格转 -/≤40 字去重；同 scope 同归一化文本且未归档时合并（补标签、非 pinned 非 user 来源更新 kind/why、保留最近 20 条来源、返回 `added=false`）；编辑与遗忘（归档保留，不再参与搜索）；搜索按 CJK 单字+双字与拉丁词分词，词频×IDF×命中比例、整句包含 +2、pinned ×1.2、非 global ×1.1，按分数与更新时间截断；无 query 按 pinned、kind 顺序、更新时间倒序；项目识别向上找 `.git`，解析 remote origin/首个 remote 为 `host/owner/repo`（兼容 https、scp-like、ssh），无 remote 用主仓目录 `dir:<path>`，支持 linked worktree 的 `.git` 文件 + commondir。
  - 新增 `apps/api/src/services/relay-magpie-memory-mcp.ts`：四个工具同名（`memory_search` / `memory_save` / `memory_forget` / `memory_context`）；参数兼容标签数组或逗号字符串、数字字符串，错误以 `isError` 返回并带 `structuredContent`；呼叫方识别 `X-Magpie-Mcp-Client`（忽略 curl/node/python 等客户端，codex 前缀归一为 codex）、`X-Magpie-Cwd`、跨机桥头 `X-Magpie-Memory-Project-Key/Name/Root`，并记住 initialize 时 `clientInfo.name` 会话名；`memory_context` 返回 agent/project/搜索范围，codex 额外带旧 `agent:codex-mcp-client` 兼容；项目参数支持绝对/相对目录或已登记项目 key（含短名唯一匹配）；项目内保存非 profile/preference 记忆时如存在 `AGENTS.md`/`CLAUDE.md`/`GEMINI.md`/`.github/copilot-instructions.md`/`.cursorrules` 会在返回中提示项目说明文件。
  - 新增 `apps/api/src/routes/magpie-memory-mcp.ts` 并在 `apps/api/src/routes/index.ts` 注册 `POST/GET /mcp/magpie/memory`：复用 `magpieLocalMcpGate`（仅回环、拒浏览器来源、防 Host 重绑定）、`requireApiKeyAuth`、`assertMagpieFullAccess`、权限入口 `mcp` 与 `recordCall` 记账，不另写协议分发或鉴权；initialize 记录的会话名用于后续 `mcp-session-id` 请求识别调用 Agent。
  - `apps/api/src/services/relay-magpie-own-mcp.ts` 与测试同步把 `ihui-magpie-memory` 列入自有 MCP 清单（顺序：搜索、图像、记忆、会话、设置、信箱；路径 `/mcp/magpie/memory`，四工具）。
  - 新增 `apps/api/tests/relay-magpie-memory-mcp.test.ts` 13 条：CJK/拉丁分词、标签清洗、remote 地址规范化、git remote/主仓/worktree/纯目录项目识别、默认路径、保存默认 scope/合并/编辑/归档/校验、中文搜索与过滤/pinned 排序、调用方头识别与会话名、服务卡片与工具 schema、context/save/search/forget 全链路（项目/Agent 作用域隔离、codex 兼容、AGENTS.md 提示）、项目参数 key/相对目录与错误边界、原子落盘文件内容。
- **验证读数**：隔离 Vitest 记忆 13 条 + 自有清单 5 条共 **18/18 通过**；隔离 TypeScript 记忆存储/MCP 服务/路由/自有清单/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端 MCP，无 Web/RN 页面改动、无页面截图；记忆不接向量语义模型（上游 Semantic 也是可选钩子，当前按词频与子串检索）；单进程内串行 + 原子 rename，未引入跨进程文件锁；`memory_context` 的调用方识别依赖请求头或 initialize 会话名，stdio 桥未在本批新增；数据只落本机磁盘，不写生产库、不外发网络。

### 第 301 批（2026-12-23）：Artifacts 核心存储、数据面、MCP 与沙箱页面

- **缺口与目标**：上游 Magpie artifacts 由 Artifacts MCP（`/mcp/magpie/artifacts`，8 个工具）、版本化静态页面网关沙箱（`/a/<id>/` 与 `/a/<id>@<n>/`）与 Work›Artifacts 组成；本仓此前没有 HTML 制品的发布、版本、数据与只读托管能力。本批先补齐存储、版本、db 数据面、8 个 MCP 工具、公开只读沙箱页面路由与自有 MCP 清单接入。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts.ts`：制品 ID 为 16 随机字节 base32 小写 26 位 `[a-z2-7]`，默认落盘在 Library 配置同级 `artifacts/`（`RELAY_MAGPIE_ARTIFACTS_DIR` 可覆盖）；解析 `id`、`/a/<id>/`、`<id>@<n>` 引用；辅助文件路径清洗拒绝绝对路径、反斜杠、`..`、`index.html` 与 `_api`；限额 MaxPage 16MiB、MaxFile 512MiB、MaxVersion 1GiB、MaxFiles 255；发布支持内联 `html`、相对/绝对/`~`/`file://` 的 `file_path` 与 `files`（`{text}`/`{base64}`/null 删除），上一版文件硬链接沿用并回落复制，未传 capabilities 沿用上一版、传空对象则清空，13 种能力白名单校验，CAS 版本冲突检测，进程内串行 + `.lock` 文件锁 + 临时目录 rename + `meta.json` 原子写；标题优先参数、其次 `<title>`；读取最新/历史版本与辅助文件；列表按更新时间倒序并列出坏目录不崩溃；删除整目录；`artifact_data` 仅当最新版本声明 `db` 能力开放，支持 get/list/query/set/update/str_replace/delete/batch，查询过滤排序与 limit，update 深层合并，str_replace 要求唯一且仍为 JSON 对象，batch 先在副本上执行全部操作再一次性原子落盘失败整批不生效；`artifactPageUrl`/`artifactUrlBase` 优先 `RELAY_MAGPIE_PUBLIC_URL`/`MAGPIE_PUBLIC_URL` 否则本机 `http://127.0.0.1:<PORT|8802>`。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：8 个工具 `publish_artifact`/`artifact_guide`/`read_artifact`/`list_artifacts`/`open_artifact`/`artifact_data`/`share_artifact`/`delete_artifact`，文本 + `structuredContent` 返回、错误 `isError`；复用记忆 MCP 的 `normalizeMemoryAgent` 识别 `X-Magpie-Mcp-Client`/`X-Magpie-Cwd` 调用方；`artifact_guide` 说明本仓只内置静态页 + `db` 数据 MCP，页面内 runtime 未内置；`share_artifact` 如实返回本部署不支持 usemagpie.ai 分享；`open_artifact` 只返回页面地址并标明 `browserOpened: false` 不主动拉起浏览器；服务卡片名 `ihui-magpie-artifacts`、端点 `/mcp/magpie/artifacts`、请求体上限 96MiB。
  - 新增 `apps/api/src/routes/magpie-artifacts-mcp.ts` 并在 `apps/api/src/routes/index.ts` 注册 `POST/GET /mcp/magpie/artifacts`：复用 `magpieLocalMcpGate`（仅回环、拒浏览器来源、防 Host 重绑定）、`requireApiKeyAuth`、`assertMagpieFullAccess`、权限入口 `mcp` 与 `recordCall` 记账，不另写协议分发或鉴权。
  - 新增 `apps/api/src/routes/magpie-artifacts-page.ts` 注册公开只读 `GET/HEAD /a/*`：解析 `<id>` 与 `<id>@<n>`；响应带 CSP `sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads`（无 `allow-same-origin`）、`nosniff`、`no-referrer`、`Access-Control-Allow-Origin: *`；编号版本一年 immutable，最新版 no-cache + ETag/304；无文档头 HTML 自动包基础文档；辅助文件按 MIME 返回并支持 Range 206/416、HEAD 保留 Content-Length；路径穿越与 `_api` 返回 400，缺文件/非法引用返回 404，非 GET/HEAD 返回 405。
  - `apps/api/src/services/relay-magpie-own-mcp.ts` 与测试把 `ihui-magpie-artifacts` 列入自有 MCP 清单（顺序：搜索、图像、记忆、会话、设置、信箱、artifacts；路径 `/mcp/magpie/artifacts`，8 工具）。
  - 新增 `apps/api/tests/relay-magpie-artifacts-mcp.test.ts` 8 条（含多断言）：ID/引用/路径校验、发布与跨版本沿用/删除/冲突/限额与能力报错、`~` 与 `file://` 解析、读取/列表/搜索/删除、数据面 db 门禁与全套动作/batch 原子性/过滤排序/str_replace 唯一、MCP 8 工具文本与结构化结果/错误与共享拒绝、页面路由 CSP/缓存/ETag 304/Range/HEAD/辅助 HTML/路径穿越。
- **验证读数**：隔离 Vitest artifacts 8 条 + 自有清单 5 条共 **13/13 通过**；隔离 TypeScript artifacts 存储/MCP 服务/两个路由/自有清单/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端与公开只读页面路由，无 Web 管理台/RN 页面改动、无页面截图；本批未内置上游 artifacts 页面内 runtime（db/user/artifact/assets/sample/comments/downloads/tts/dictation/mcp/files/room/permissions 等页面端调用）、usemagpie.ai 实时分享、`open_artifact` 自动拉起浏览器、PWA/Service Worker；未实现的能力已在 `artifact_guide` 与 `share_artifact` 返回中如实说明，不冒充可用；制品与数据只落本机磁盘，不写生产库、不外发网络。

### 第 302 批（2026-12-23）：Artifacts 页面运行时、_api 与资产回放

- **缺口与目标**：第 301 批只提供只读静态页与 MCP 侧数据操作，页面内无法调用 `window.claude.use`，也没有页面自发布、元数据查询、资产上传与 `/_blob/<id>` 回放。本批补齐独立实现的页面运行时与 `_api`，打通 db / user / permissions / artifact(self) / assets 五项能力，并继续复用 301 的存储、发布与数据面。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：页面令牌为 `HMAC-SHA256(<artifacts>/.secret, artifact id)`，`.secret` 首次随机生成 0600 落盘、常量时间校验；导航打开的页面（`Sec-Fetch-Mode` 为空或 `navigate`）才注入运行时与令牌，脚本 fetch 拿到的 HTML 不含令牌且响应 `Vary: Sec-Fetch-Mode`；运行前对配置做 `<` 与 U+2028/U+2029 转义；独立实现 `window.claude.use(name)`（记忆化 Promise、冻结命名空间、未知/未实现能力返回 null），支持 `db.doc/collection`（get/set/update/delete、where/orderBy/limit/get、onSnapshot 本地通知 + 5 秒轮询、add/doc 自动 ID）、`user`（owner 视图）、`permissions`（空状态占位）、`artifact/self`（publish(html) 或 files、metadata、edit 拒绝、sync、publish:false 门禁）、`assets`（upload/list/delete）；资产支持 18 种 `contentType`，限额 20MiB 通用 / 16MiB 脚本与样式 / 2MiB SVG、单制品 1000 个且 1GiB，二进制不得以标记开头，SVG 清理 script/style/foreignObject/on* 事件与 javascript:/data: 链接，资产存 `<id>/assets/<40位hex>` 与 `assets.json` 原子落盘。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：`POST /a/<ref>/_api/db`（get/query/set/update/delete，query 系列复用 artifactData，仅回环 Host + 令牌 + 版本声明 db，缺失文档返回 `{doc:null}`，acquire 如实返回 capability_removed）、`_api/publish`（令牌 + artifact/self 能力 + publish:false 拒绝，html 必须以 doctype 开头，files 支持 text/base64/delete，base 必须等于最新版本否则 409 带 live，index.html 不允许删除）、`_api/meta`（最多 200 个引用，支持 id、/a/<id>、/artifact/<title>-<id>，未知项回空串不拒绝）、`_api/upload`（raw body + type）、`_api/assets`（list/delete）；`GET /_blob/<id>` 公开只读回放资产（ACAO *、nosniff、sandbox CSP、ETag 304、一年 immutable），令牌错误 403 not_granted、非回环 403 revoked、能力未声明 403 not_granted、错误统一 `{error:{code,message,...}}`。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：text/plain 按 Buffer 收包避免不透明源预检；注册 `/_blob/:id` 与 `/a/:ref/_api/:call`（24MiB 包体上限）；CSP connect-src 允许 http/https；导航页面注入运行时配置（api/token/caps/version/pinned/home/viewer），HTML 响应标 `Vary: Sec-Fetch-Mode`；静态文件、ETag 304、Range 206/416、HEAD 行为保持。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts` 的 `artifact_guide` 与服务说明同步改为如实描述已支持 db/user/permissions/artifact/assets、其余能力声明保留但 use 返回 null；顺带修复该文件缺失的 `statSync` 导入与未用变量、artifacts 存储里未用的 `statSync` 导入。
  - 新增 `apps/api/tests/relay-magpie-artifacts-runtime.test.ts` 4 条（含多断言）：HMAC 令牌与 SVG 清洗；VM 中执行独立运行时校验 claude.use/db 调用/能力门禁/publish:false；导航注入与 _api/db 全链路（令牌、非回环、无 db 能力、get/set/update/delete/query、doc:null、acquire 拒绝）；页面自发布 html 与 files、冲突 live、index 删除拒绝、meta、资产上传/清单/删除/回放、SVG 清洗、错误类型与标记二进制拒绝、无 assets 能力与 publish:false 拒绝。
- **验证读数**：隔离 Vitest 运行时 4 条 + Artifacts 8 条 + 自有清单 5 条共 **17/17 通过**；隔离 TypeScript 运行时/API/存储/MCP/路由/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端与公开页面路由，无 Web/RN 管理页改动、无页面截图；页面运行时是本仓独立实现，覆盖 db/user/permissions/artifact(self)/assets，sample/comments/downloads/tts/dictation/mcp/files/room 仍只记录声明并返回 null；事件同步用页面内通知 + 5 秒轮询，未实现上游 SSE `_api/events` 与跨进程推送；db 租约 acquire 未实现；未实现上架 PWA/Service Worker、安装清单与 usemagpie.ai 分享；_api 仅回环 Host 可访问，跨机浏览器只在纯静态页可用；运行时与资产只落本机磁盘，不写生产库、不外发网络。

### 第 303 批（2026-12-23）：网关 Key 粒度 MCP 服务/工具白名单与实际执行

- **缺口与目标**：第 298 批台账写明「网关 Key 粒度的 MCP 服务白名单本仓尚无对应字段」，但第 162 批起网关 Key 管理 API 已能存 `magpie:mcp:<encodeURIComponent(JSON)>` 权限，只是所有 MCP 入口从未读取它，`/v1/magpie/mcp` 也始终列出全部在线自有服务。本批对标 Magpie `internal/access/mcp.go`、`internal/gateway/mcp_key.go` 与 `own_mcp.go`，把这份配置真正接到清单、自有 MCP、Library Hub 与工具调用上，并补齐 `models: none`（仅用于 MCP 的 Key）在工具 MCP 与本机 MCP 路由的放行口径。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-key-mcp.ts`：解析网关 Key `permissions` 中 `magpie:mcp:` 前缀（兼容 `encodeURIComponent(JSON)` 与原始 JSON），缺失/空数组/null 为不限制，损坏配置按「禁止全部 MCP」失败关闭（fail-closed）；条目只允许 `<server>` 或 `<server>/<tool>`，服务名 `^[A-Za-z0-9][A-Za-z0-9_-]*$`、工具名非空且无空白且 ≤128 字、上限 500 条，自动去重与折叠（列整台服务即丢弃其下的单工具条目，`-` 只在没有服务条目时保留为禁止全部）；提供 `keyMcpServerAllowed`（是否可连、是否放行全部工具）、`keyMcpToolAllowed`、服务级 403 门禁 `keyMcpServerGate`（`gateway_key_no_mcp` / `gateway_key_mcp_forbidden`）、`applyKeyMcpPolicyToConfig`（按白名单过滤 `tools/list`，`tools/call` 被拒走 JSON-RPC -32602 且不触发真实执行）、`filterOwnMcpServersForKey`（服务与服务内工具名同步裁剪）和 `filterHubToolsForKey`（按 Hub 工具背后真实 Library 服务/工具判权）。
  - 修改 `apps/api/src/services/relay-magpie-gateway-keys.ts`：新增 `normalizeMcpSetting`，管理 API 创建设置与 `gateway-keys/mcp` 更新时把 `all`/`*`/空串/null/空数组归一为清除（不限制），`-` 归一为 `['-']`，字符串按空白/逗号拆成列表，数组走统一清洗并限制 500 条，非法格式返回 400 `invalid_mcp_list`；复用的仍是既有 `developer_api_keys.permissions` 存储与 `setPrefixedPermission`，不新建第二套 Key 存储。
  - 修改 `apps/api/src/routes/v1-magpie-own-mcp.ts`：`GET /v1/magpie/mcp` 在 `requireApiKeyAuth` 后按当前 Key 白名单过滤自有服务与工具名，受限 Key 不再看到未授权服务。
  - 修改 `apps/api/src/routes/magpie-tools-mcp.ts`：`/mcp/magpie/search`、`/mcp/magpie/image`、`/mcp/magpie/tools` 的 POST 与 GET 统一先过 `keyMcpServerGate`（服务名取 `buildMagpieMcpServerCard` 的 `ihui-magpie-search` / `ihui-magpie-image` 与 `ihui-magpie-tools`），POST 分发配置套 `applyKeyMcpPolicyToConfig`，账单记录包装在策略外层以保证被拒调用不落成真实转发；GET 自描述卡片同样对无权服务返回 403。
  - 修改 `apps/api/src/routes/magpie-memory-mcp.ts`、`magpie-sessions-mcp.ts`、`magpie-settings-mcp.ts`、`magpie-mailbox-mcp.ts`、`magpie-artifacts-mcp.ts`：POST 与 GET 在原有本地回环/浏览器来源/Host 重绑定门禁与 `requireApiKeyAuth` 之后，增加对应服务名（`ihui-magpie-memory` / `ihui-magpie-sessions` / `ihui-magpie-settings` / `ihui-magpie-mailbox` / `ihui-magpie-artifacts`）的白名单门禁，JSON-RPC 配置套白名单过滤；不复制协议分发与鉴权。
  - 修改 `apps/api/src/routes/magpie-library-hub.ts`：`/mcp/magpie/hub` 与 `/mcp/magpie/hub/:agent` 的 POST 按工具背后的 Library 服务/工具过滤 `tools/list` 与拦截 `tools/call`，GET 服务清单按白名单过滤；网关 Key 配置为 `-`（仅模型）时整条 Hub 路由返回 403 `gateway_key_no_mcp`；本机无 Key 的直接回环调用维持原不受限行为。
  - 修改 `apps/api/src/routes/v1-mcp-gateway.ts` 与 `apps/api/src/services/relay-magpie-remote-serving.ts`：`isMcpToolsAllowed` 识别 `models: none` 的哨兵 `allowedModels: ['__magpie_none__']`，不再把仅用于 MCP 的 Key 误拒在工具 MCP 之外；新增 `isMcpOnlyKeyRow` 与 `assertMagpieMcpRouteAccess`，让本机五个 MCP 路由放行「models: none 且无预算/窗口限额」的 Key，同时保持只读 Key 与其他受限 Key 的既有拒绝口径。
  - 新增 `apps/api/tests/relay-magpie-key-mcp.test.ts` 8 条：清洗/去重/整服务折叠/`-` 规则/非法格式与 500 条上限；存储权限读取（缺失、空数组、合法数组、`-`、损坏 fail-closed）；服务与工具授权；403 门禁码与未受限 Key 放行；自有 MCP 清单裁剪；Hub 工具按背后服务/工具裁剪；`tools/list` 过滤与 `tools/call` 被拒 -32602 且不触发真实执行；未受限配置原样返回与受限 Key 直接调用执行器被拒。
- **验证读数**：隔离 Vitest 本批 8 条 + 第 302 批运行时 4 条 + 第 301 批 Artifacts 8 条 + 自有清单 5 条共 **25/25 通过**；隔离 TypeScript 新服务/网关 Key 服务/远程服务/8 个路由/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端鉴权与路由收口，无 Web/RN 页面改动、无页面截图；Web 管理台未新增独立的 MCP 白名单表单控件，仍通过既有 `/v1/magpie/admin/gateway-keys/mcp` 管理 API 配置；白名单只约束携带网关 API Key 的调用，本机无凭据回环访问（如本机 Agent 直接连 Library Hub）仍不受限；未实现上游 `keyMCPRoutes` 全量路由表的「仅 MCP Key 访问模型路由统一拦成 gateway_key_mcp_only」新错误码与 `/mcp/<name>` 远程代理过滤（本仓无远程代理路由），模型侧仍由既有 `allowedModels` 哨兵拦截；不写生产库、不外发网络。

### 第 304 批（2026-12-23）：Artifacts SSE 事件流、跨进程数据变更与 db 租约 acquire

- **缺口与目标**：第 302 批运行时只用页面内通知 + 5 秒轮询，db 租约 `acquire` 直接拒绝 `capability_removed`。本批对标上游 `GET /a/<ref>/_api/events`（SSE、`t` 令牌、`&v=` 版本跟随）与 `db.go` 的 `Acquire` 契约，补齐实时事件流、跨进程数据变更发现与 1 秒到 10 分钟租约。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-events.ts`：按制品 ID 维护进程内事件订阅，`emitArtifactPaths` / `emitArtifactVersion` 广播文档路径变化与新版本；订阅者异常隔离，不建第二套消息队列。
  - 修改 `apps/api/src/services/relay-magpie-artifacts.ts`：`data.json` 新增向后兼容 `docMeta`（每文档 `version` / `updated` / 租约持有者与到期时间），`set/update/str_replace` 自增版本，`delete` 清除元数据与租约；`artifactData` 新增 `acquire` 与只读 `meta` 动作，租约要求非空 holder（≤200 字节）、`ttlMs` 缺省 30 秒并夹在 1 秒到 10 分钟，他人未过期租约返回 `{acquired:false, expiresAt}`，同持有人可续租并合并 data，返回 `{lease:{acquired,version,expiresAt,holder}}`；写入与发布分别广播路径与版本事件；导出 `readArtifactDataRev` 供跨进程轮询。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：`_api/db` 支持 `acquire`，`get/query` 返回真实文档版本与更新时间；新增 `serveArtifactEvents` 处理 `GET /a/:ref/_api/events`，校验回环 Host、页面令牌、版本存在与 `db` 或 `artifact/self` 能力，按 SSE 输出 `: connected`、路径事件 `{"paths":[...]}`、版本事件 `{"version":n}` 与其他进程 rev 变化时的 `{}`，每 2 秒读 `data.json` rev、每 15 秒心跳，断开即清理订阅与定时器；`&v=` 仅对未固定且声明 `artifact/self` 的页面生效，连接时若线上版本已领先立即补发版本事件。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：在 `/a/*` 页面路由前注册 `GET /a/:ref/_api/events`，沿用既有 301 页面路由与 `_api` 前缀，不新增第二套鉴权。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`window.claude` 的 doc ref 补齐 `acquire(o)`，调用 `_api/db` 的 `acquire` 并返回冻结的 `lease`；`onSnapshot` 接入 `EventSource`（有 `artifact/self` 且跟随最新版时携带 `&v=`），版本事件触发重载/固定版跳回主页，路径事件触发对应重读，连接打开后停用 30 秒兜底轮询，浏览器无 `EventSource` 或连接失败时自动回退 30 秒轮询。
  - 修改 `apps/api/tests/relay-magpie-artifacts-runtime.test.ts`：原「acquire 被拒」断言改为完整租约测试（缺 holder 400、首次获得 `version:1`、他人被拒且不泄露 holder、同持有人续租合并 data 得 `version:2`、极短 TTL 夹到至少 1 秒）；新增 SSE 集成用例（错误令牌 403、未声明能力 403 `not_granted`、`text/event-stream`、`v=1` 时发布新版本收到 `{"version":2}`、页面写入收到 `"paths":["tasks/a"]`）；VM 运行时用例补 `acquire` 调用断言。
- **验证读数**：隔离 Vitest 共 **26/26 通过**（本批运行 4 个测试文件：Artifacts MCP 8 条、运行时 5 条、自有清单 5 条、网关 Key MCP 8 条）；隔离 TypeScript 新服务/存储/运行时/路由/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端与页面运行时契约，无 Web/RN 管理页改动、无页面截图；SSE 仅本机回环 Host 可连，不跨公网；`docMeta` 对旧 `data.json` 缺省兼容，不重建历史数据；`acquire` 仅回答下一次 acquire 与更新文档版本，不阻止有写权限的 `set/update/delete`（与上游一致）；其他进程的数据 rev 变化以空事件触发页面全量重读，尚未细化到路径；sample/comments/downloads/tts/dictation/mcp/files/room、PWA、usemagpie.ai 分享仍未实现，台账继续如实登记；不写生产库、不外发网络。

### 第 305 批（2026-12-23）：Artifacts 安装为应用（PWA 清单、图标与 Service Worker）

- **缺口与目标**：第 302 批台账登记「未实现上架 PWA/Service Worker、安装清单与图标」。本批对标上游 `internal/artifact/app.go`，让 `/a/<id>/` 可作为独立应用安装：提供 web manifest、192/512 PNG 图标与 Service Worker，并只在最新版目录暴露 `_api` 应用资产。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-pwa.ts`：内置最小 PNG 编码器（RGBA + zlib + CRC32）与 5×7 ASCII 点阵字形，按制品 ID 哈希从 8 个安静色中取主题色，绘制圆角方形图标；ASCII 首字符用点阵字，中文等无字形时绘制白色文档图标；标题为空时名称回落制品 ID，`short_name` 按 Unicode 字符截到 24 个；`artifactAppManifest` 输出 `id/start_url/scope` 为 `/a/<id>/`、`display: standalone`、两枚 PNG 图标；`artifactAppWorkerJs` 仅处理 `navigate` 请求，离线时返回 503 中文提示页并每 3 秒重试；`injectArtifactPwaHead` 为最新版注入 manifest 链接、图标链接与 `navigator.serviceWorker.register`，固定版本只注入图标链接。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：新增 `GET /a/:ref/_api/app.webmanifest`、`app-icon-192.png`、`app-icon-512.png`、`app-sw.js`，只接受裸 26 位制品 ID（带 `@<n>` 固定版本、非法 ID、不存在制品一律 404）；manifest 使用 `application/manifest+json`，图标 `image/png`，worker 带 `Service-Worker-Allowed: /a/<id>/`；全部 `Cache-Control: no-cache`、`nosniff`、`ACAO *`；页面 CSP 补 `manifest-src 'self'` 与 `worker-src 'self'`；最新版与固定版本首页均注入图标链接。
  - 新增 `apps/api/tests/relay-magpie-artifacts-pwa.test.ts` 2 条：清单字段/短名截断/空标题回落与 192/512 PNG 签名、IHDR 尺寸及确定性；HTTP 路由验证 manifest/两枚图标/worker 响应头与 Service-Worker-Allowed、固定版本与非法路径 404、最新版与固定版页面注入差异、CSP 指令。
- **验证读数**：隔离 Vitest 共 **28/28 通过**（新增 PWA 2 条 + 原有 Artifacts/runtime/Key MCP/自有清单 26 条）；隔离 TypeScript PWA 服务/页面路由/测试 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端与公开页面资产，无 Web/RN 管理页改动、无页面截图；图标为内置点阵与文档图标，不依赖系统字体；Service Worker 只做导航网络优先与离线提示，不做静态缓存预取或上游 navigation preload 细节；未实现浏览器 `beforeinstallprompt` 自定义安装按钮与 `#install` 地址处理（上游 shell 能力，本仓无 Artifacts 管理前端）；不写生产库、不外发网络。

### 第 306 批（2026-12-23）：跨进程文件锁统一接入 Artifacts、信箱与共享记忆

- **缺口与目标**：Artifacts 的私有 `.lock` 只在自身存储内生效；信箱与共享记忆仅有进程内 Promise 链，多个 API 进程同时写入会互相覆盖 `seq` 或记忆记录。本批把现有文件锁抽成单一真相源，并接通三处存储。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-file-lock.ts`：复用 Artifacts 原有 `fs.open(..., 'wx', 0600)` 原子建锁语义，写入 `pid + 随机 token + 时间`；每 25ms 重试，超过 10 秒抛 `FileLockError`（`code='busy'`），mtime 超过 30 秒视为陈旧锁并回收；释放前核对自身 token，不误删他人接管的锁。
  - 修改 `apps/api/src/services/relay-magpie-artifacts.ts`：删除私有 `FileLockHandle` 与本地锁实现，改为调用共享锁，并把 `FileLockError` 映射回原有 `ArtifactError('busy', 'artifacts store is busy, try again')`，行为与错误码保持不变。
  - 修改 `apps/api/src/services/relay-magpie-mailbox.ts`：`withLock(dir, fn)` 在进程内串行之外增加 `<mailboxDir>/.lock` 跨进程锁，覆盖频道列表、发帖、读取与等待轮询；锁文件不是 `.json`，不会被频道列表/容量统计误认。
  - 修改 `apps/api/src/services/relay-magpie-memory.ts`：`withLock(file, fn)` 增加 `<memoryFile>.lock` 跨进程锁，覆盖项目列表、项目登记、搜索并标记使用、保存、编辑、遗忘与全量读取。
  - 新增 `apps/api/tests/relay-magpie-file-lock.test.ts` 3 条：锁占用返回 `busy`/释放后可获取/陈旧锁回收/不误删他人锁；信箱发帖等待他进程持锁并在释放后追加、陈旧锁自动回收；共享记忆保存等待持锁并在释放后成功写入且清锁。
- **验证读数**：隔离 Vitest 共 **31/31 通过**（新增文件锁 3 条 + 既有 28 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 20 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：纯后端存储并发边界，无 Web/RN 管理页改动、无页面截图；文件锁只解决本机多进程互斥，不替代数据库事务，不跨机器共享；持锁操作超时按忙碌报错，不做无限等待；不写生产库、不外发网络。

### 第 307 批（2026-12-23）：Artifacts 页面房间 WebSocket（room）与运行时事件地址修复

- **缺口与目标**：第 302/304 批台账登记 `room` 能力只记录声明、`use("room")` 返回 null；同时发现运行时 SSE 连接地址拼成 `/a/<id>/events`，与路由 `/a/<id>/_api/events` 不一致。本批对标上游 `internal/gateway/artifacts_room.go` 与 `runtime.js` 房间段，补齐页面内多标签实时房间，并修正 SSE 地址。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-room.ts`：进程内 `ArtifactRoomHub` 管理大厅 `""` 与命名房间（`^[a-z0-9][a-z0-9_.-]{0,47}$`）；`connect` 发送 `hi`，`handleRaw` 处理 `join/leave/emit/presence`，输出 `joined/peer/gone/msg/error`；限制每页 16 个房间、每房间 200 个连接、data 与 presence 4096 字节且 8 层、单条消息 64KiB、emit 约 40 条/秒突发 80（超限发 `rate_limited` 一次）；presence 合并 null 删除键并对每个接收方标记 `sameTab`（发送者自己为 true），peer 固定 `kind="viewer"`、`isMe=true`、`guest=false`、声明 `user` 时 `by="owner"`；断开自动退出并广播 `gone`。`attachArtifactRoomSocket` 复用 `openRuntime` 校验回环 Host、页面令牌与版本声明的 `room` 能力，失败发 error 帧并关闭。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：导出 `openRuntime` 供房间入口复用，不复制鉴权与版本解析。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：在已注册 WebSocket 的实例上注册 `GET /a/:ref/_api/live`（`@fastify/websocket`），未启用 WebSocket 插件的测试实例不注册该路由；沿用既有 `/a/:ref/_api/*` 路由位置与回环门禁。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`window.claude.use("room")` 返回大厅能力（emit/on/presence/peers/onPeers/connected/onConnection/join/leave，以及 sendToClaudeSession 拒绝与 canSendToClaudeSession 返回 unsupported）；自动连接 `/a/<id>/_api/live?t=<token>`、自动加入大厅、加入命名房间时等待 `joined`（10 秒超时）、断线 1 秒到 30 秒退避重连并重进房间、收到 4001 结束房间；同时把 `onSnapshot` 的 EventSource 地址改为 `C.api+"/_api/events?t=..."`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts` 的 `artifact_guide`：如实说明 `room` 已实现，其余 sample/comments/downloads/tts/dictation/mcp/files 仍返回 null。
  - 新增 `apps/api/tests/relay-magpie-artifacts-room.test.ts` 4 条：hub 限额/数据深度与字节/限速/断开清理；WebSocket 鉴权、加入、双连接 peer/emit/presence 与 sameTab、非法房间、断开 gone、未声明 room 拒绝；VM 运行时验证连接地址、大厅自动加入、命名房间 join、emit 发送与消息回调，以及 SSE 地址断言。
- **验证读数**：隔离 Vitest 共 **35/35 通过**（7 个测试文件，新增房间 4 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 21 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：纯后端与页面运行时契约，无 Web/RN 管理页改动、无页面截图；房间只做单进程内存广播，不跨进程/跨机器同步，也不落盘；制品删除后的 4001 关闭仅保留运行时接收分支，服务端尚未在删除瞬间主动踢掉已有连接；presence 立即广播未做上游 33ms 合并节流；sample/comments/downloads/tts/dictation/mcp/files 仍未实现；不写生产库、不外发网络。

### 第 308 批（2026-12-23）：Artifacts 房间删除主动关闭与在线状态合并节流

- **缺口与目标**：第 307 批留下两处边界：制品被删除时服务端不会主动通知房间连接，presence 变更每帧立即全员广播。本批补齐删除事件总线、WebSocket 4001 主动关闭与 33ms 合并节流。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-events.ts`：`ArtifactEvent` 增加 `deleted?: boolean`，新增 `emitArtifactDeleted(id)`，复用既有页面事件总线，不另建通知通道。
  - 修改 `apps/api/src/services/relay-magpie-artifacts.ts`：`deleteArtifact` 在删除目录后调用 `emitArtifactDeleted(ref.id)`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-room.ts`：`attachArtifactRoomSocket` 订阅本制品事件，收到删除后立即 `disconnect` 并以 `4001 artifact deleted` 关闭 WebSocket，连接关闭时退订；presence 改为每连接每房间最多约 33ms 广播一次，窗口内连续 patch 合并为最后状态，离开房间或断开时清理定时器。
  - 修改 `apps/api/tests/relay-magpie-artifacts-room.test.ts`：新增 2 条，验证删除制品时房间连接收到 4001 与原因、5 次连续 presence patch 只广播 1 次且值为最后一次。
- **验证读数**：隔离 Vitest 共 **37/37 通过**（7 个测试文件，新增 2 条）；隔离 TypeScript 目标文件 **0 新增诊断**；Prettier 通过。
- **边界说明**：纯后端与页面运行时边界，无 Web/RN 管理页改动、无页面截图；删除事件只在同一 API 进程内广播，其他进程或机器上的房间连接仍依赖运行时的 4001 分支；房间仍未跨进程同步；sample/comments/downloads/tts/dictation/mcp/files 仍未实现；不写生产库、不外发网络。

### 第 309 批（2026-12-23）：Artifacts 页面 SSE 在制品删除时结束连接

- **缺口与目标**：第 308 批让删除事件进入页面事件总线并关闭 WebSocket 房间，但 SSE `/a/:ref/_api/events` 收到 `deleted` 时只落回普通重读分支，未结束响应，无 `db` 能力的页面连接会继续悬挂等待轮询。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：`serveArtifactEvents` 订阅回调命中 `event.deleted` 时，有 `db` 能力的页面先收到一次 `{}` 触发全量重读，随后标记关闭并 `raw.end()` 结束 SSE；原有 `close` 清理仍负责退订与清理定时器。
  - 修改 `apps/api/tests/relay-magpie-artifacts-runtime.test.ts`：扩展既有 SSE 测试，在路径事件之后删除制品，断言收到 `data: {}` 且响应流正常结束。
- **验证读数**：隔离 Vitest 共 **37/37 通过**（7 个测试文件）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 21 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：纯后端事件流边界，无 Web/RN 管理页改动、无页面截图；删除事件仍只在同进程广播，跨进程删除依赖 SSE 每 2 秒轮询与页面后续请求发现；sample/comments/downloads/tts/dictation/mcp/files 仍未实现；不写生产库、不外发网络。

### 第 310 批（2026-12-23）：Artifacts 评论存储、外壳令牌、评论 API 与外壳事件流

- **缺口与目标**：第 307 批台账登记 `comments` 仍返回 null。本批先落评论后端底座：独立评论文件、外壳令牌、页面令牌与外壳令牌分权、评论读写 API 与 `/a/:ref/_api/shell` 事件流，为下一步外壳页面与页面运行时 `comments` 能力做准备。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-comments.ts`：对齐上游 `internal/artifact/comments.go` 的数据模型与限制，`comments.json` 与 `meta.json` 同目录，临时文件 + rename 原子写（0600），复用共享文件锁 `.lock`；正文 1..4096 字节 UTF-8 且只允许换行与制表符控制字符，锚点 path/name 二选一、x/y 截到 0..1；最多 500 线程、每线程 200 条评论；人物回复会重新打开已解决线程，代理回复不会；删除最后一条评论时线程一并删除；暴露 `commentsStamp` 供跨进程轮询。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-events.ts`：事件增加 `comments` 标记，新增 `emitArtifactComments(id)`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增与页面令牌分开派生的外壳令牌 `artifactShellToken`（HMAC 输入为 `artifact-shell\0<id>`）及校验函数。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-shell-api.ts`：`POST /a/<ref>/_api/comments` 接受外壳令牌执行 `can/list/create/reply/resolve/delete/stop`，页面令牌只可 `can`，其余操作返回 403 `consent_required`；`send` 暂无代理接线，如实返回 503 `claude_unavailable`；`GET /a/<ref>/_api/shell?t=` 为外壳独占 SSE，评论变化推 `{comments:true}`、发布推 `{version:n}`、删除制品结束流，并每 2 秒轮询评论时间戳与最新版本补齐跨进程变化。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts` 与 `apps/api/src/routes/magpie-artifacts-page.ts`：接入 `comments` 调用与 `/a/:ref/_api/shell` 路由。
  - 新增 `apps/api/tests/relay-magpie-artifacts-comments.test.ts` 3 条：评论校验/排序/重新打开；页面与外壳令牌分权及增删改查；外壳 SSE 推送评论与版本并在删除制品时结束。
- **验证读数**：隔离 Vitest 共 **40/40 通过**（8 个测试文件，新增 3 条；首次运行一条既有租约计时断言因负载抖动报 750ms 未达 800ms，复跑通过）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 22 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：纯后端存储/API/事件流，无 Web/RN 管理页改动、无页面截图；外壳 HTML/JS、页面运行时 `comments` 的 postMessage 桥与把评论发给代理修改页面尚未接线；sample/downloads/tts/dictation/mcp/files 仍未实现；不写生产库、不外发网络。

### 第 311 批（2026-12-23）：Artifacts 查看器外壳、版本切换与页面运行时 comments 能力

- **缺口与目标**：第 310 批完成评论后端，但浏览器标签直接打开页面仍直接返回沙箱页面，没有外壳评论面板；`window.claude.use("comments")` 仍返回 null。本批补齐查看器外壳页面、版本切换、评论面板与页面运行时 postMessage 桥。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：`artifactShellHtml` 生成独立 nonce CSP 外壳（`default-src 'none'`、`frame-ancestors 'none'`、无 ACAO、no-store），顶栏含 Add comments、Comments 面板开关与 vN 版本菜单（Latest 标记、label、agent 名、相对时间，切换走 `<base><id>@<n>/` 或最新 `<base><id>/`）；左侧 iframe 以同地址加 `#magpie-page` 加载沙箱页面；右侧评论面板支持 Open/Resolved/All 过滤、线程卡片、回复、Resolve/Reopen、Delete（确认一次）、整页评论输入框；外壳通过 `/_api/shell` SSE 监听评论与版本变化；通过 `postMessage` 接收页面请求，只认 `e.source === iframe.contentWindow`。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：`Sec-Fetch-Dest: document` 且请求页面本身（非辅助 HTML 文件）时返回外壳；iframe 请求返回原沙箱页面与注入运行时；外壳响应覆盖为外壳 CSP、隐藏/不设 ACAO、no-store。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`window.claude.use("comments")` 在版本声明 `comments` 时可用，提供 `can()`（页面令牌直连，只能查询）、`create/reply/resolve/delete/openComposer`（postMessage 交给外壳代写并等待回复，15 秒超时）、`anchorFor(element, x, y)`（唯一 id 用 `#id`，否则 nth-of-type 路径，坐标截到 0..1）、`sendToClaude` 如实拒绝 `consent_required`、`canSendToClaude` 返回 `unsupported`；增加评论模式点击捕获：忽略 `[data-uncommentable]`，优先 `[data-comment-target]`，把锚点/标签/引用发给外壳打开输入框；对外壳消息做来源校验。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 如实说明 `comments` 已实现及用法，剩余 sample/downloads/tts/dictation/mcp/files 仍返回 null。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：新增 3 条，验证 document 导航得到外壳（nonce CSP、无 ACAO、no-store、外壳令牌与页面令牌不同）、iframe 得到带运行时的沙箱页面；VM 验证 `use("comments")`、`can()`、`anchorFor`、`create()` 经 postMessage 往返、`sendToClaude` 拒绝；验证外壳 HTML 标题转义与 nonce 脚本。
  - 合入并行提交 `dc029bfb16` 对三个共享文件的“去未使用导出”清理，避免整文件覆盖回退。
- **验证读数**：隔离 Vitest 共 **43/43 通过**（8 个测试文件，新增 3 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 22 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过。
- **边界说明**：无 Web/RN 管理页改动、无截图；外壳为独立服务端 HTML/JS，不是桌面/RN 界面；评论发给代理修改页面（send/stop 运行代理队列）、评论图片、33ms 等与上游完全一致的细节尚未实现，`send` 返回 503 `claude_unavailable`；sample/downloads/tts/dictation/mcp/files 仍未实现；不写生产库、不外发网络。

### 第 312 批（2026-12-23）：Artifacts 页面 `downloads.save` 下载能力与外壳确认保存

- **缺口与目标**：上游 Artifacts 页面可用 `window.claude.use("downloads").save({filename, data})` 把文件交给查看器外壳，由查看器确认保存；本仓 `served.downloads` 尚未提供且 `artifact_guide` 仍声明未实现。本批补齐页面运行时文件校验与外壳确认保存弹窗，复用现有外壳 postMessage 通道与外壳页面。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `downloads` 能力（仅版本声明 `downloads` 时 `use("downloads")` 返回对象）。`save` 非对象/文件名非字符串或超过 512 字符报 `bad_request`，带 `request` 字段报 `request_unknown`；文件名清理控制与不可见字符、把 `/ \ : * ? " < > |` 替换为 `_`、折叠空白、去掉开头点号并按 UTF-8 240 字节截断保留扩展名；扩展名白名单与上游一致（gif/png/jpg/jpeg/webp/mp4/webm/txt/json/md/docx/pptx/epub/csv/ttf/html/svg/pdf/xlsx/zip/fig，`mov` 单独报 `not_signed`），不在表内报 `rejected_extension`；接受字符串、Blob、ArrayBuffer 或视图，空数据报 `bad_request`，超过 64 MiB 报 `too_large`；没有外壳父窗口报 `unavailable`；通过 `parent.postMessage({source:"magpie-page",t:"save",req,filename,size,blob})` 发给外壳并等待 `save-response`，成功返回 `{status:"saved"}`，拒绝/限流映射为 `declined`/`rate_limited`；`served` 增加 `downloads` 并把 `downloads` 加入 `impls`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：外壳 HTML 新增保存确认弹窗（标题、文件大小与文件名、Save/Cancel 按钮）及样式；外壳脚本校验文件名与大小、同一时间只允许一个待确认文件（第二个回 `rate_limited`）、弹窗出现 400ms 内按钮不可点且忽略 Escape、60 秒无人响应自动按 `declined` 处理、Cancel/Escape 回 `declined`；Save 时强制以 `application/octet-stream` 建 Blob 并用 `<a download>` 触发浏览器保存，不按页面声明的类型打开。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 增加 `downloads` 已实现说明，未实现清单改为 `sample, tts, dictation, mcp, files`。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：新增下载测试，验证 `mov` 为 `not_signed`、非白名单扩展名被拒、带 `request` 被拒、空数据被拒、文件名清理为 `_a_b_.txt`、postMessage 载荷内容、外壳 `saved` 与 `declined` 回包处理，以及外壳脚本含确认弹窗逻辑。
- **验证读数**：隔离 Vitest 共 **44/44 通过**（8 个测试文件，新增 1 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 22 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过。
- **边界说明**：无 Web/RN 管理页改动、无截图；保存动作发生在外壳页面，由浏览器真实用户点击 Save 才会落盘；`sample/tts/dictation/mcp/files` 仍未实现；不写生产库、不外发网络。

### 第 313 批（2026-12-23）：Artifacts `files` 能力发布目录绑定与服务端接口

- **缺口与目标**：上游 Artifacts 页面可声明 `files` 能力读取发布时固定文件夹里的文件；本仓此前只记录声明，没有固定目录绑定与服务端读写接口。本批先完成发布目录绑定、路径隔离与服务端 `_api/files` 接口，页面运行时与外壳授权在下一批接线。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-files.ts`：发布目录解析（`{"files":{}}` 用发布者 `x-magpie-cwd`，`{"files":{"project":"/abs"}}` 用绝对目录，非绝对 project 标识回落发布者目录；更新未给目录时继承上一版 `filesDir`）；拒绝磁盘根、用户主目录及其上级，必须真实存在；使用 `realpathSync.native` 统一 Windows 长短路径；相对路径禁止 `..`、反斜杠、盘符与 NUL，读取目录/文件前做真实路径边界检查和符号链接拦截；跳过 `.git` 与符号链接；`list` 每页最多 500 条带游标，`read` 最多 25 MiB 并带 revision，`download` 最多 512 MiB 且拒绝程序/脚本扩展名（exe/js/sh/bat 等），`save` 校验 revision 不一致返回 `changed`；每个制品每分钟最多 600 次调用。
  - 修改 `apps/api/src/services/relay-magpie-artifacts.ts`：`ArtifactVersion` 增加 `filesDir`，发布时按有效能力（含从上一版继承）解析并写入版本，未声明 `files` 不写；合入远端并行清理提交对导入与未使用导出的处理，并移除去清理后无人调用的 `readArtifactMetaSync`。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-files-api.ts` 并接入 `relay-magpie-artifacts-runtime-api.ts` 的 `files` 调用：只接受本机回环与外壳令牌，页面令牌拒绝；`list/read/download` 返回 JSON（`read` 的字节用 base64 传输），`save` 以 `application/octet-stream` 流式返回并带 `X-Magpie-Size`、`X-Magpie-Revision` 与 `Content-Disposition`；未声明 `files` 或没有目录返回 `capability_disabled`。
  - 新增 `apps/api/tests/relay-magpie-artifacts-files.test.ts` 2 条：发布目录绑定/继承/拒绝磁盘根与主目录/非绝对 project 回落；外壳令牌下 list/递归/read 偏移/read revision/download/save 流、页面令牌拒绝、路径穿越拒绝、revision 过期返回 changed、脚本禁止下载。
  - 合入远端并行清理 `dc004475ae` 对 `relay-magpie-artifacts-mcp.ts`、`relay-magpie-artifacts-shell.ts`、`relay-magpie-artifacts.ts` 的未使用导出清理，避免整文件覆盖回退。
- **验证读数**：隔离 Vitest 新增文件 **2/2 通过**；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 23 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批只完成服务端目录绑定与接口，页面 `window.claude.use("files")` 与外壳授权弹窗/转发尚未接线（下一批）；纯后端，无 Web/RN 管理页改动与截图；不写生产库、不外发网络。

### 第 314 批（2026-12-23）：Artifacts `files` 页面运行时、外壳授权与转发接线

- **缺口与目标**：第 313 批完成发布目录绑定与服务端 `_api/files`，但页面仍拿不到 `window.claude.use("files")`，外壳也不会询问授权或转发请求。本批把运行时 API、外壳同意弹窗与下载保存确认接通，并让页面外壳只在版本声明 `files` 且已绑定目录时携带配置。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `files` 能力（仅版本声明 `files` 时可用），提供 `list({path,recursive,cursor})`、`read(path,{offset,length})`、`download(path)` 与 `asSampleTools()`（`list_project_files`、`read_project_file` 两个示例工具，按 12 KB 分片、识别 NUL 非文本、按完整字符截断并提示下一段 offset）；参数不合法报 `bad_request`，没有外壳父窗口报 `unavailable`；通过 `parent.postMessage({source:"magpie-page",t:"files",req,op,...})` 发请求并等待 `files-response`，列表/读取超时 130 秒、下载 15 分钟，错误码原样透传；读取响应把 `ArrayBuffer` 转为 `Uint8Array`；`served.files` 与 `impls.files` 加入，`use("files")` 可解析。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：外壳配置增加可选 `files` 目录；HTML 新增 `#fg` 文件授权弹窗（Allow / Don't allow）与 `#fdlg` 文件保存确认弹窗；脚本实现每个制品独立的 localStorage 同意记录（`magpie.artifact.<id>.files`，允许、拒绝、提示三态），同时间只允许一个问答、刚关闭 3 秒内返回 `rate_limited` 并带 `retryAfterMs`，Escape/60 秒关闭不记选择，按钮 400ms 禁用；`files` 消息先检查是否配置目录（否则 `capability_disabled`），再走同意流程，`list` 返回条目与游标，`read` 把服务端 base64 字节还原为 `ArrayBuffer` 并返回 `{bytes,size,revision}`，`download` 先查询文件元信息，再经同一单文件占用锁的保存确认弹窗，确认后以 `application/octet-stream` 保存并回 `files-response`，拒绝/过期/错误透传 `code`、`retryAfterMs`。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：版本能力声明 `files` 且版本带字符串 `filesDir` 时，在查看器外壳配置中传入 `files` 目录；未声明或未绑定不传。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 增加 `files` 已实现说明（`{"files":{}}` 用发布目录、`{"files":{"project":"/abs"}}` 指定目录、查看器外壳询问一次授权并转发到 `_api/files`、列表 500 条/读取 25 MiB/下载 512 MiB 与脚本拒绝），能力总览加入 `files`，未实现清单收敛为 `sample, tts, dictation, mcp`。
  - 修改 `apps/api/tests/relay-magpie-artifacts-files.test.ts`：新增 1 条运行时与外壳接线测试，并在接口测试中补 `Sec-Fetch-Dest: document` 页面外壳配置包含 `files` 的断言；共 3 条，验证 `use("files")` 的 `list`/`read`/`download`/`asSampleTools` 与 postMessage 往返、空路径拒绝、外壳 HTML 的配置与弹窗元素、脚本同意键与 `files-response`。
- **验证读数**：隔离 Vitest 共 **47/47 通过**（9 个测试文件，新增 1 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 23 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；`files` 授权与保存确认发生在独立服务端外壳 HTML 内，需要浏览器真实用户交互；`sample/tts/dictation/mcp` 仍未实现，评论 `send/stop` 代理队列等仍在后续批次；不写生产库、不外发网络。

### 第 315 批（2026-12-23）：Artifacts 页面 `mcp` 能力清单校验、服务端接口、外壳授权与运行时

- **缺口与目标**：上游页面可声明 `mcp` 能力清单，通过查看器外壳逐服务器征求同意后调用 Library 中的 MCP 工具；本仓此前只记录声明、`use("mcp")` 返回 null。本批复用现有 `relay-mcp-hub` 的连接与工具目录，补齐清单校验、`_api/mcp` 接口、外壳同意与运行时缓存/订阅桥。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-mcp-manifest.ts`：`mcp` 清单唯一校验与归一化实现（1..32 个服务器、每个 1..128 个工具、服务器名 `[A-Za-z0-9_.:-]{1,128}`、工具名 `[A-Za-z0-9_.-]{1,128}`、服务器/工具不重复）；导出 `normalizeArtifactMcpManifest`、`readArtifactMcpManifest`、`artifactMcpAllows`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts.ts`：发布校验 `validateCapabilities` 对 `mcp` 调用清单归一化，非法清单返回 `bad_capabilities`。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-page-mcp.ts`：复用 `relay-mcp-hub` 的 `listHubTools`、`callHubTool`、`readLibraryDocumentForHub` 与 `McpHubDisabledError`；`list` 返回清单中在 Library 启用并能匹配到的服务器及工具（不带 schema）、清单本身与关闭提示；支持 `host:<name>` 映射（非 `[A-Za-z0-9_-]` 字符归一为 `_`）；`describe` 返回工具 schema 与注解；`call` 校验清单、`watch` 不得用于 `readOnlyHint:false`、输入必须为不超过 1 MiB 的 JSON 对象、`$file` 参数明确拒绝 `capability_disabled`，复用 `callHubTool` 执行并把 `isError` 结果映射为 `tool_error`；每分钟每制品最多 300 次调用，超限 `rate_limited` 带 `retryable` 与 `retryAfterMs`。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-page-mcp-api.ts` 并接入 `relay-magpie-artifacts-runtime-api.ts` 的 `call === 'mcp'`：`POST /a/<ref>/_api/mcp` 只接受本机回环与外壳令牌，校验版本声明 `mcp`，错误体 `{error:{code,message,server?,...}}`，状态码 400/403/404/429/502 映射；页面令牌与未声明版本均为 `not_granted`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：配置增加可选 `mcp` 清单；新增 `#mg` 同意弹窗（标题、最多六个工具名、Allow / Don't allow）；按制品与服务器保存 localStorage（`magpie.artifact.<id>.mcp:<server>`），同一时间只允许一个问答，关闭未答返回 `upstream_error` 并带 `retryable/retryAfterMs`，按钮 400ms 禁用；`list` 无需同意，`describe/call` 同意后带外壳令牌转发 `_api/mcp`，支持 `AbortController` 取消（`mcp-cancel`）并回传 `mcp-response`，错误字段 `server/retryable/retryAfterMs/result` 原样透传。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `mcp` 能力（版本声明清单且存在父窗口时可解析），提供 `callTool`（参数校验、1 MiB 输入、`$file` 拒绝、缓存/共享在飞请求/AbortSignal 取消）、`watchTool`（只读提示拦截、最多 64 个订阅、轮询下限 30 秒、页面隐藏暂停并在恢复时补抓）、`invalidate`、`listTools`、`describeTool`、`server` 动态工具对象；通过 `postMessage` 与 `mcp-response` 往返；`served.mcp` 与 `impls.mcp` 加入。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：版本带合法 `mcp` 清单时在查看器外壳配置中传入 `mcp`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 更新 `mcp` 已实现说明、能力总览加入 `mcp`，未实现清单收敛为 `sample, tts, dictation`。
  - 新增 `apps/api/tests/relay-magpie-artifacts-page-mcp.test.ts` 3 条：清单校验/发布归一化；外壳令牌与清单约束下 `list/describe/call` 错误路径及外壳配置；VM 验证 `use("mcp")` 的 `callTool`、`listTools`、`describeTool`、`invalidate` 与 `$file` 拒绝。
- **验证读数**：隔离 Vitest 共 **50/50 通过**（10 个测试文件，新增 3 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 24 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；`$file` 文件参数本期明确拒绝，未做真实远端 MCP 服务器联调（单测在 MCP router 关闭的库配置下验证接口与运行时桥）；`sample/tts/dictation` 仍未实现，评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 316 批（2026-12-23）：Artifacts MCP `$file` 参数解析、项目文件授权重试与外壳接线

- **缺口与目标**：第 315 批把 `$file` 一律拒绝，与上游契约不一致：上游服务端会遍历 MCP 工具输入，把只含 `$file` 的对象替换成本制品资源或（经查看器同意后的）项目文件内容，并返回 `fileArgs: true` 与 `files_consent_required` 让外壳询问文件授权。本批补齐服务端解析与外壳重试。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-page-mcp.ts`：新增 `resolveArtifactPageMcpFileArgs`，递归遍历输入（超过 64 层报 `bad_request`）；单键 `{"$file": ...}` 支持字符串资源 id（去 `/_blob/` 前缀）或 `{asset|assetId, path, encoding}`；资源能力与项目文件能力都未声明报 `capability_disabled`（403）；资源须属于当前制品且不超过 10 MiB；项目文件用现有 `runArtifactFilesOp` 读取，未获查看器同意报 `files_consent_required`（403），路径越界/不存在/超 10 MiB 均报 `bad_request`；显式编码支持 `utf8/base64/dataUrl`，未指定时对 `text/*`、`application/json` 且合法 UTF-8 无 NUL 的内容按 `utf8`，否则 `base64`；`call` 在 1 MiB 输入检查后、限流前解析 `$file`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-page-mcp-api.ts`：`list` 在版本声明 `assets` 或「声明 `files` 且有目录」时返回 `fileArgs: true`；`call` 把版本 `assets`/`filesDir` 与请求体 `files === true` 传入服务层。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：`call` 返回 `files_consent_required` 时调用现有 `ensureFilesConsent` 弹窗，同意后带 `files: true` 重试一次，拒绝/超时/冷却映射为 `not_granted` 或 `rate_limited`，取消仍走 `AbortController`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 更新 `$file` 已支持说明。
  - 修改 `apps/api/tests/relay-magpie-artifacts-page-mcp.test.ts`：新增 1 条测试覆盖无能力拒绝、未授权 `files_consent_required`、嵌套输入文本解析、二进制默认 base64、`dataUrl` 编码、同时给资源和路径报错、路径逃逸拒绝。
- **验证读数**：隔离 Vitest 共 **51/51 通过**（10 个测试文件，新增 1 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 24 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；页面运行时仍按上游 `plainErr` 对单键 `$file` 返回 `capability_disabled`（上游 runtime 同规则），本次补齐的是服务端契约与外壳文件授权重试；未做真实远端 MCP 服务器联调；`sample/tts/dictation` 仍未实现，评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 317 批（2026-12-23）：Artifacts MCP 文件参数能力边界收口与接口测试

- **缺口与目标**：第 316 批接入 `$file` 后，接口层把 `version.filesDir` 直接传给解析器，没有再次限定必须声明 `files` 能力；外壳在未配置文件目录时收到 `files_consent_required` 会尝试弹空路径授权框。本批收紧这两处边界并补列表 `fileArgs` 的接口断言。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-page-mcp-api.ts`：统一 `hasFileCapability` 判断；只有版本声明 `assets` 或同时声明 `files` 且有目录时 `list` 返回 `fileArgs: true`；`call` 传入解析器的 `filesDir` 仅在声明 `files` 时有效，避免仅残留目录时越权读取。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：收到 `files_consent_required` 且外壳未配置 `S.files` 时直接返回 `capability_disabled`，不弹出空路径授权框。
  - 修改 `apps/api/tests/relay-magpie-artifacts-page-mcp.test.ts`：新增 1 条接口测试验证「仅 mcp」不返回 `fileArgs`、「mcp+files」与「mcp+assets」返回 `fileArgs: true`。
- **验证读数**：隔离 Vitest 共 **52/52 通过**（10 个测试文件，新增 1 条）；隔离 TypeScript 目标文件 **0 新增诊断**（`TOTAL_DIAGS 24 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；未做真实远端 MCP 服务器联调；`sample/tts/dictation` 仍未实现，评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 318 批（2026-12-23）：Artifacts `dictation` 服务端接口（复用既有转写服务）

- **缺口与目标**：上游页面 `dictation` 由查看器外壳向 `/a/<id>/_api/dictation` 提交浏览器录音片段，返回 `{"text"}`；本仓此前只有能力声明，接口不存在。本批复用现有 `gemini-transcribe`（免费 Gemini 主路 + 本机 faster-whisper 兜底），先落服务端契约与路由，再接外壳/页面麦克风流程。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-dictation-api.ts`：只接受本机回环与外壳令牌（`X-Magpie-Token`），支持 `X-Magpie-Version` 与 `X-Magpie-Language`；校验版本声明 `dictation`、音频类型 `audio/webm|ogg|mp4|wav`、1 字节到 8 MiB、语言格式 `^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$`；每制品每分钟 120 段超限返回 429 与 `Retry-After: 10`；复用 `transcribeWithGemini`，模型可由 `RELAY_MAGPIE_DICTATION_MODEL` 覆盖、默认 `gemini-transcribe-1`，语言去地区后传给转写；错误体 `{error:{code,message}}`，参数问题 `invalid_argument`，转写不可用 `unavailable`（503）。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：`POST /a/:ref/_api/:call` 接入 `call === 'dictation'`。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：为 `audio/webm`、`audio/ogg`、`audio/mp4`、`audio/wav` 注册按 Buffer 收包的 Content-Type 解析器。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 说明 dictation 服务端接口已实现、页面 SDK 与外壳麦克风流程尚未接线。
  - 新增 `apps/api/tests/relay-magpie-artifacts-dictation.test.ts` 1 条：模拟 `transcribeWithGemini`，覆盖成功转写与语言传递、缺令牌/页面令牌拒绝、错误音频类型、非法语言、未声明 `dictation` 版本拒绝。
- **验证读数**：隔离 Vitest 共 **53/53 通过**（11 个测试文件，新增 1 条）；隔离 TypeScript 新增目标文件 **0 诊断**（`TOTAL_DIAGS 25 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；真实网络转写未在单测中调用；页面 `window.claude.use("dictation")` 与外壳录音/同意/分句流程仍在下一批；`sample/tts` 仍未实现，评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 319 批（2026-12-23）：Artifacts `dictation` 页面运行时与外壳麦克风接线

- **缺口与目标**：第 318 批只落了 `/a/<id>/_api/dictation` 服务端接口，页面拿不到 `window.claude.use("dictation")`，外壳也没有麦克风授权、录音与 Listening/Stop 条。本批把页面运行时状态机与外壳录音转发接通。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `dictation` 能力（仅版本声明 `dictation` 且存在父窗口时 `served.dictation` 为真），暴露 `start({language})/stop()/active()/onPartial/onFinal/onState`；`start` 校验参数、语言、`navigator.userActivation` 手势与父窗口，发 `{source:"magpie-page",t:"dictation",req,op:"start",language}`，等待外壳 `state:listening` 后 resolve，失败按 `not_granted/stopped/...` 拒绝；`stop` 发 `op:"stop"` 并等待 idle；处理外壳 `partial/final/state/idle` 事件并按状态通知监听者。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：配置增加 `dictation` 布尔；HTML 新增 `#dg` 录音授权弹窗与 `#dictbar` Listening/Stop 条；脚本实现按制品 localStorage 同意键 `magpie.artifact.<id>.dictation`（allow/deny/prompt）、拒绝即拒、`getUserMedia` 获取麦克风、MediaRecorder 2.5 秒一段循环录音、逐段 POST `_api/dictation`（带外壳令牌/版本/语言头）、把返回 `text` 作为 `final` 回传页面、Stop 停止音轨并在发送队列清空后回 `idle`。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：版本声明 `dictation` 时在外壳配置传 `dictation: true`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 说明 dictation 页面 SDK 与外壳麦克风流程已接线。
  - 修改 `apps/api/tests/relay-magpie-artifacts-dictation.test.ts`：补充外壳 HTML 含 `#dg/#dictbar` 与 `dictation:true`、外壳脚本含 `handleDictation` 与 `_api/dictation`、运行时含 `dictation:dictation` 的断言。
- **验证读数**：隔离 Vitest 共 **53/53 通过**（11 个测试文件）；隔离 TypeScript 新增目标文件 **0 诊断**（`TOTAL_DIAGS 25 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）；页面运行时由既有 VM 用例执行通过。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；浏览器真实麦克风/MediaRecorder 交互尚未在真实浏览器实拍验证；本实现采用 2.5 秒定长分段而非上游 AnalyserNode 静音切句，未提供 `onPartial` 实时猜测与 Escape 停止；`sample/tts` 仍未实现，评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 320 批（2026-12-23）：Artifacts `tts` 朗读全链路（服务端接口 + 页面运行时 + 外壳朗读条）

- **缺口与目标**：`tts` 此前只登记版本能力，页面拿不到 `window.claude.use("tts")`，也没有 `/a/<id>/_api/tts` 与外壳朗读控制。本批按 Magpie Reading aloud 契约接通免费朗读链路。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-tts-api.ts`：POST `/a/<ref>/_api/tts` 只接受本机回环与外壳令牌（JSON `{t,text,voice,language?,version}`，≤16 KiB）；版本必须声明 `tts`；`plainOfArtifactMarkdown` 去 Markdown 后校验 1～2000 字符；`voice` 仅 `buttery/airy/glassy/rounded`，映射到本仓免费 edge-tts 白名单声音（中/英/日/韩），不接任何付费 TTS 兜底；复用 `aiServiceFetch(null, '/api/voice/tts')` 走系统服务凭证；每制品每分钟 60 行限流（429 + `Retry-After: 10`）；失败或上游非 audio 响应统一 503 `unavailable`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：分发 `call === 'tts'`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `tts` 能力与完整状态机（`starting/speaking/paused/idle`），校验行/语音/语言/语速（0.7～1.5）、`navigator.userActivation` 手势与停止后 6 秒冷却；向壳发 `op:line/state`，收 `audio/error/stop`；在 iframe 内用 `Audio` 逐行播放并预取下一行，支持 `speak/add/stop/pause/resume/setRate/active/voices/onState/onLine/onPosition`；页面 Escape、页面隐藏、暂停 5 分钟分别按 `viewer_stopped/hidden/time_limit` 结束；听写进行中 `speak/add` 拒绝 `busy`，听写启动会以 `interrupted` 结束正在进行的朗读。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：配置增加 `tts`；iframe 增加 `allow="autoplay"`；新增底部 `#ttsbar`（Reading aloud / Paused / Starting… + Stop）；脚本按 `op:line` 以 JSON 调 `_api/tts` 并把音频 ArrayBuffer 转交页面，按 `op:state` 显隐；外壳 Stop、外壳 Escape、外壳隐藏时通知页面停止；同时补齐外壳隐藏结束听写。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：版本声明 `tts` 时外壳配置传 `tts:true`。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 增加 tts 接口与 SDK 说明，`sample` 单独保留为未实现。
  - 新增 `apps/api/tests/relay-magpie-artifacts-tts.test.ts`（2 条）：覆盖外壳 HTML/脚本/运行时接线、成功返回 mp3 且正文去 Markdown/英语语音映射、缺令牌与页面令牌/空文本/非法 voice/非法 language/未声明版本拒绝、上游不可用映射 503、Markdown 清理与语音映射单测、每分钟 60 行限流窗口。
- **验证读数**：隔离 Vitest 共 **55/55 通过**（12 个测试文件）；隔离 TypeScript 新增目标文件 **0 诊断**（`TOTAL_DIAGS 26 MY_DIAGS 0`）；Prettier 通过；外壳脚本 `node --check` 通过（`SHELL_JS_OK`）；VM 运行时语法与基础能力门用例通过。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；真实浏览器音频播放/edge-tts 实网朗读未实拍验证；朗读语言映射采用按语言选择 edge-tts 白名单声音（而非忽略语言参数）；`sample` 页面能力与评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 321 批（2026-12-23）：Artifacts `sample` 模型抽样全链路（页面令牌接口 + 网关号池转发 + 运行时 SDK）

- **缺口与目标**：`sample` 此前只在版本能力中登记、运行时 `use("sample")` 返回 null，页面无法让用户自己的模型密钥/号池替页面回答、跑本地工具或多模态看图。本批按上游 `artifacts_sample.go` / `runtime.js` 契约接通页面抽样。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-sample-api.ts`：POST `/a/<ref>/_api/sample` 使用页面令牌 + 版本声明 `sample` 鉴权（`openRuntime(..., ['sample'])`，不是外壳令牌）；body 上限 48 MiB、文本 256 KiB、最多 8 张 JPEG/PNG/WebP/GIF（单张解码后 ≤5 MiB，需版本声明 `sample.images`）、最多 32 个工具（名称/描述 1 KB/inputSchema 4 KB）；轮次首尾必须 user、同角色合并、空文本拒绝；`sampleFraming` / JSON / Tools 三段系统提示与上游一致。
  - 复用 `relay-upstream-forwarder.ts` 的 `forwardToChannel`（endpoint `chat`、`stream:false`、`maxTokens:16000`、`toolChoice:none` 最后一轮、`responseFormat`、`reasoningEffort`、caller `artifacts/artifacts`）走本仓现有渠道/号池/路由，不直连厂商、不外发页面头；模型候选优先读 `RELAY_MAGPIE_SAMPLE_MODELS`（逗号分隔，`+images` 标多模态），未配置时回落到既有 `listModelCatalog()`，按 quick/default/complex 正则与打分选模，失败自动换下一候选（最多 3 个），全部无模型返回 `sampling_disabled`，有图无模型 `images_unavailable`，上游 429 额度错误映射 `rate_limited` + `usage_limit`。
  - 响应按上游 NDJSON 契约输出 `{"text"}` + `{"end":{stop,truncated,tier,model?,content?,cached?}}`；`finish_reason` 映射 `end_turn/max_tokens/tool_use/refusal`，OpenAI `tool_calls` 还原为 `tool_use` 内容块；无工具普通调用可缓存（sha256 规范化请求，默认 5 分钟、`gcTime` 最长 24 小时、最多 256 条、`cache.off/refresh` 生效，拒绝/截断/非法 JSON 不入缓存）；每制品每分钟 60 轮、同时 2 轮、等待 6 轮（超出 `rate_limited`）。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：分发 `call === 'sample'`；修改 `apps/api/src/routes/magpie-artifacts-page.ts`：`/a/:ref/_api/:call` bodyLimit 提高至 48 MiB。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `sample` 能力与 `window.claude.use("sample")`，提供 `sample(input,opts)`、`sample.json(...)`、`sample.limits()`；支持字符串或 `{role,content}` 多轮、`modelTier/model/effort/fast/webSearch/onText/AbortSignal/cache`、本地工具多轮执行（最多 8 轮、单工具 150 秒超时、结果 32 KB 限制、抛错转 `Error:`）、图片经 canvas 缩至约 1.2 MP（>5 MiB 拒绝）、工具与缓存互斥校验、NDJSON 流解析、`refused/empty_completion/invalid_json/cancelled/upstream_error` 错误对象；`served.sample` 按 `caps.sample` 暴露。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_guide` 的 `sample` 说明更新为已实现接口、限额与 SDK 能力。
  - 新增 `apps/api/tests/relay-magpie-artifacts-sample.test.ts`（3 条）：覆盖页面令牌成功抽样/系统提示/调用渠道参数/缓存命中与 refresh/外壳令牌拒绝/非法轮次与超长文本/`images_unavailable`；覆盖工具调用还原 `tool_use`、图片 data URL、`responseFormat/reasoningEffort/toolChoice:none`、429 `usage_limit` 与截断标记；覆盖轮次合并/分层选模/JSON 探测/每分钟 60 轮/2 并发 + 6 排队。
- **验证读数**：隔离 Vitest 共 **58/58 通过**（13 个测试文件）；隔离 TypeScript 新增目标文件 **0 诊断**（`TOTAL_DIAGS 32 MY_DIAGS 0`）；Prettier 通过；外壳与运行时脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：无 Web/RN 管理页改动、无页面截图；`forwardToChannel` 本批以非流式一次取回整段答案后按 NDJSON 写出（非逐 token 真流式），页面侧 `onText` 仍按整段回调；运行时图片缩放依赖浏览器 canvas/createImageBitmap；真实浏览器页面抽样与实网号池调用未实拍验证；评论 `send/stop` 代理队列仍在后续批次；不写生产库、不外发网络。

### 第 322 批（2026-12-23）：Artifacts 评论发给本机代理（`send/stop` 队列 + 六个代理 CLI 适配）

- **缺口与目标**：第 310 批评论接口只能增删改查，外壳没有把评论交给本机编码代理解读/改页/回帖的链路，`send` 只是占位错误；本批按上游 `artifacts_send.go` / `artifacts_comments.go` 契约实现服务端发送队列与代理适配，并打通本仓制品发布者与现有评论存储。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-send.ts`：六个代理 `claude/codex/opencode/pi/dsh/agy`（名称 Claude Code / Codex / OpenCode / Pi / DeepSeek Harness / Antigravity CLI），`defaultLook` 按 PATH + PATHEXT 查找可执行文件；`sendAgentOf` 将版本发布者映射为代理（claude-cli/code/claude_code、opencode、pi、dsh/deepseek-harness、antigravity/agy 等）；`commentAgentInfo` 默认代理在前、其余已安装代理随后，无代理返回 `{can:'no_session'}`；`resolveSendAgent` 按显式选择 > 线程上次 `run.agent`（仍安装时）> 默认代理选择，显式不可用/无代理抛 `claude_unavailable`。`sendPrompt` 组装标题/制品 id/版本/锚点标签/元素路径/选中文字/详情/线程历史/最新评论与“改完原 id 重新发布，末尾用一两句说明”的提示。`sendThreadToAgent` 每制品同时只跑一个任务、其余排队、同线程重复发送只更新目标代理；`stopThreadAgent` 取消排队（清除 run 状态）或中止运行（不写代理回复）；每任务 20 分钟超时；成功后按 `agent:<ag>` 写入线程并比较运行前后版本号记录 `version`，失败写 `run.state='failed'` 与单行错误（≤300 字节），回答截断至 4096 字节。各代理命令：claude `-p --output-format json --permission-mode acceptEdits --allowedTools ...`、codex `exec --skip-git-repo-check -c sandbox_mode="workspace-write" -o <tmp> -`、opencode `run --format json`（取最后一次工具调用后的文本）、pi `-p`、dsh `--profile headless`、agy `--input-format stream-json --output-format stream-json`（解析 result 事件）；`defaultRun` 用 `spawn` 静默运行（windowsHide、stdin 写提示、AbortSignal 杀进程、stdout/stderr 各保留尾部 1 MB）；运行目录取发布版本 `cwd`，否则 `.runs/<id>`。`setArtifactSendAdapters`/`resetArtifactSend` 仅供测试注入。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-comments.ts`：`ShellRun.state` 增加 `waiting`，`CommentErrorCode` 增加 `claude_unavailable`，新增 `getCommentThread` / `setCommentThreadRun`（保留 310 批线程读写与加锁）。
  - 修改 `apps/api/src/services/relay-magpie-artifacts.ts`：`ArtifactVersion` 增加 `cwd`，发布时写入调用方目录（`callerDirSafe`）。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell-api.ts`：`resolveRole` 读取版本 `capabilities.comments` 的 `composer_only`/`customAnchors`；`composer_only` 页面令牌所有 op 拒绝 `not_granted`；页面令牌 `stop` 需声明 `customAnchors` 且 `page:true`；页面写操作仍 `consent_required`；`can` 返回 `{can: commentAgentInfo(meta).can, role}`；`list` 增加 `version/agent/me/customAnchors`（`versions` 仍只暴露 n/at/label/agent/agentName）；`create`/`reply` 支持 `send:true`（或 `sent:true`）先选代理再写 `sent` 评论并入队，返回 `{thread/threadId/commentId/run?}`；`send`（Try again）按线程重新入队；`stop` 清队列/取消运行；`delete` 先停任务；页面代写的代理字段不再误标到普通评论。
  - 新增 `apps/api/tests/relay-magpie-artifacts-send.test.ts`（3 条）：覆盖发布者映射/代理清单/提示词/opencode 与 agy 输出解析；覆盖真 HTTP 的 `create send:true`（显式 codex）→ 运行 → 写代理回复与 `run done`、第二线程排队与 `stop` 取消等待、运行中 `stop` 清状态且不写回复、失败写 `failed` 与错误、`send` 重试成功、无代理/未安装显式代理返回 `claude_unavailable` 且不写评论；覆盖 `composer_only` 页面拒绝、`customAnchors` 页面 `stop` 边界与页面写评论 `consent_required`。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：注入空代理探测并适配 `can` 新返回值 `{can:'no_session', role}`。
- **验证读数**：隔离 Vitest 共 **61/61 通过**（14 个测试文件）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 33 MY_DIAGS 0`）；Prettier 通过；外壳/运行时脚本 `node --check` 通过（`SHELL_JS_OK`）。
- **边界说明**：本批只做服务端发送队列与代理适配，Web/RN 管理页无改动、无页面截图；外壳代理选择菜单/“发给 X”/Stop 按钮与运行时 `comments` SDK（`onSendToClaude`、`canSendToClaude`、`composer_only`、`customAnchors`）留第 323 批；发送队列始终新起代理会话，未做发布者会话扫描与恢复；评论正文上限本仓仍为 4096 字节（上游 64 KiB 请求体/长度限制未对齐）；agy 未接 magpie 设置自定义 allow 列表；不写生产库、不外发网络。

### 第 323 批（2026-12-23）：Artifacts 评论发送外壳交互与运行时 `comments` SDK（代理菜单 + `sendToClaude`/`onSendToClaude` + `composer_only`）

- **缺口与目标**：第 322 批服务端发送队列已通，但外壳没有代理选择、发给代理/停止/重试入口，运行时 `comments` SDK 仍是占位（`sendToClaude` 拒绝、`canSendToClaude` 返回 unsupported、无 `onSendToClaude`、`composer_only`/`customAnchors` 未接线）。本批按上游 `runtime.js` 评论 SDK 与 `shell.js` 发送交互补齐。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：配置增加 `composerOnly`/`customAnchors`；评论面板新增代理选择与发送交互——全局 composer 增加 `#composerAgent` 下拉（已安装代理 2 个及以上显示）与 `#sendAgent` 按钮（文案 `Send to <代理名>`），选择写入 `localStorage["magpie.artifact.<id>.agent"]`；每张线程卡增加 `Reply`/`Send to <代理名>`、按线程上次 `run.agent` 初始化卡内代理下拉并随选择更新按钮文案；展示 `t.run` 状态（waiting/working/done/failed + 版本/错误），`waiting/working` 显示 `Stop`（调 `op:stop`），`failed` 显示 `Try again`（调 `op:send` 并带当前代理）；`load()` 读取 `list.agent.agents`、`list.customAnchors` 并校正已选代理。
  - 外壳发送流程：`sendComment` 统一处理普通评论与发给代理；发给代理前先向页面发 `{t:"send-ask",id,text,anchor,label,threadId}` 询问 `onSendToClaude`，15 秒无回复或页面未处理则走 `create/reply` 的 `send:true` + `agent`；页面返回 `{handled:true,reply}` 时改为发表普通评论并把 reply 显示在状态栏；页面 `comments-request` 新增 `sendComposer`：打开外壳 composer 预填文本、可带 `threadId`/锚点，等待用户点击发送，用户点 `Post` 发普通评论后按上游语义以 `consent_required` 拒绝页面 promise，取消/被新请求顶掉同样拒绝，发送成功以 `{threadId,commentId}` 兑现；外壳对 `composerOnly` 页面令牌的写请求直接回 `not_granted`，不再询问同意；composer 文本框支持 `Ctrl/Cmd+Enter` 发普通评论、`Ctrl/Cmd+Shift+Enter` 发给代理。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`comments` SDK 对齐上游——`can()` 返回归一化后的 `can` 字符串（`available/no_session`/`not_granted` 回落 `off`）与 role；`canSendToClaude()` 读取 `can` 并回落 `off`；`sendToClaude({anchor,text}|{threadId,text})` 校验文本（非空、≤4096 字节 UTF-8、禁控制字符）与锚点，锚点可用时用 `document.querySelector` 取元素补 `label/at`，经外壳 `sendComposer` 等待用户发送，取消/普通评论按上游映射 `consent_required`、无代理映射 `claude_unavailable`、线程不存在映射 `not_found`；`onSendToClaude(listener)` 支持注册/注销，收到外壳 `send-ask` 时依次询问监听器并回传 `send-answer {handled,reply}`，支持 `send-cancel` 中止；`openComposer({element}|{range})` 计算可见区域中点（离屏先 `scrollIntoView`）并回传锚点/标签/选中文字，返回 `{opened:true}`；`composer_only` 版本不暴露 create/reply/resolve/delete/sendToClaude/canSendToClaude；声明 `customAnchors` 时暴露 `customAnchors()` 并返回上游同款 `capability_disabled`。
  - 修改 `apps/api/src/routes/magpie-artifacts-page.ts`：外壳配置从当前版本 `capabilities.comments` 读取 `composer_only`/`composerOnly` 与 `customAnchors` 并传入外壳。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：VM 运行时用例升级为新 SDK 契约（归一化 `can`、`canSendToClaude`、`sendToClaude` 非法文本/线程发送、`openComposer({element})` 锚点与标签、`onSendToClaude` 收到请求并回 `send-answer`、注销后回未处理），并断言外壳脚本/HTML 含代理菜单与发送控件；`relay-magpie-artifacts-send.test.ts` 增加外壳 HTML 透传 `composerOnly`/`customAnchors` 断言。
- **验证读数**：隔离 Vitest 共 **61/61 通过**（14 个测试文件；其中 `relay-magpie-file-lock` 并发偶发超时一次，单跑全量复验 61/61）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 33 MY_DIAGS 0`）；Prettier 与 `SHELL_JS_OK` 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无真实浏览器页面截图（外壳交互仅做脚本语法、字符串断言与 VM 运行时用例验证，未做完整 DOM 端到端点击）；卡内回复框未加 `Cmd+Enter` 快捷键（仅全局 composer 支持）；`onSendToClaude` 的 reply 以状态栏文本展示、不写入评论；`send-ask` 页面应答等待上限 15 秒；评论图片、相对时间、完整 pin 跟随、`customAnchors` 页面自定义锚点、发布者会话恢复与房间跨进程仍在后续批次；不写生产库、不外发网络。

### 第 324 批（2026-12-23）：Artifacts 评论页面锚点图钉（Pin 浮层 + 跟随定位 + 相对时间）

- **缺口与目标**：外壳评论区此前只显示线程卡，页面上看不到锚点位置，滚动/缩放后也无法跟随；时间文案全是绝对时间。本批按上游 `runtime.js` / `docs-subsystems-artifacts.md` 的 pin 协议补齐运行时坐标上报、外壳图钉浮层、点击定位与相对时间。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `pinsList`、`findEl`、`placePins`、`revealEl`；消息处理新增 `pins`（最多 500 条、校验 id/path/x/y 并夹到 0~1）与 `reveal`（`scrollIntoView` 平滑居中）；`placePins` 在 `requestAnimationFrame`（无则 `setTimeout`）里按元素矩形计算每个图钉的视口坐标，回传 `{source:"magpie-page",t:"placed",map}`，缺失/零尺寸元素记 `null`；监听 `window` 的 `scroll`（捕获）与 `resize` 自动重算；`labelOf` 增加 `alt` 与标签名兜底。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：iframe 外包 `#stage` 并新增覆盖式 `#pins` 浮层（`pointer-events:none`，图钉按钮可点，22px 圆形、白描边、主色底）；新增 `pushPins`（只推未解决且带锚点的线程，最多 500 条）、`drawPins`（按 `placed` 坐标绘制并夹在舞台边缘 12px 内）、`focusThread`（点图钉展开评论面板、滚动并高亮对应线程卡 1.6 秒、向页面发 `reveal`）；接收页面 `placed` 消息重绘；`renderThreads` 结束与 iframe `load` 后重新推送 pins；新增 `fmtRel` 相对时间（just now / Nm ago / Nh ago / Nd ago / 本地日期，7 天前回落日期），版本菜单、线程元信息和评论文本改用相对时间，`title` 保留完整绝对时间。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：VM 运行时用例新增 `pins` 消息坐标计算断言（`#hero` 0.25/0.5 → 50/50，缺失元素 `null`，非法项过滤）与 `reveal` 调用 `scrollIntoView` 断言；外壳脚本断言新增 `pinsEl`、`d.t==="placed"`、`t:"reveal"`、`fmtRel`。
- **验证读数**：隔离 Vitest 共 **61/61 通过**（14 个测试文件）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 33 MY_DIAGS 0`）；Prettier 与 `SHELL_JS_OK` 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无真实浏览器页面截图（图钉坐标与渲染仅做 VM 运行时用例、脚本语法与字符串断言）；图钉位置跟随依赖页面滚动/resize 事件，若页面把内容放进内部滚动容器且非 window 捕获路径可能不触发；图钉当前只做圆形数字与点击定位，未做 hover 预览、拖拽或边缘收拢动效；评论图片、评论编辑、`customAnchors` 页面自定义锚点、发布者会话恢复、房间跨进程广播仍在后续批次；不写生产库、不外发网络。

### 第 325 批（2026-12-23）：Artifacts 评论发送恢复发布者会话（复用本地会话扫描 + 六代理续接/回退 + agy 权限设置）

- **缺口与目标**：第 322 批发送队列始终新开代理会话，无法续接发布该页面的原始会话，也不会在 dsh/agy 拒绝旧会话时回退。本批复用现有 `relay-magpie-session-content.ts` 的本地会话搜索实现发布者会话定位，并按上游 `artifacts_send.go` 接通六个代理的续接参数与回退。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-send.ts`：新增 `PublisherSessionHit`/`PublisherSessionQuery`/`AgentSessionLookup` 适配与 `publisherSessionFor`——仅当发送代理与发布者映射一致时，调用注入的扫描器（默认 `searchLocalSessions`，按 `claude-code/codex/opencode/pi/dsh/agy` 映射，最近 30 天、含制品 id、发布时间 ±10 分钟、同目录）取最新命中；同目录比较兼容 Windows 大小写。`runDir` 改为会话目录/发布目录必须真实可写目录，否则回落 `.runs/<id>`；新增 `AGY_SEND_ALLOW` 与 `agySettingsFile`（合并用户 `~/.gemini/antigravity-cli/settings.json` 的 permissions.allow，补齐 `write_file(*)`、`mcp(magpie-artifacts/*)` 与五个 artifacts 工具的 hub/直连规则，写临时 `magpie-settings.json`，运行结束清理）。命令接线：claude 追加 `--resume <sid>`；codex 为 `exec resume <sid> ...`；opencode 追加 `--session <sid>`；pi 追加 `--session <sid>`；dsh 追加 `--session-id <sid>`，若 stderr 含 `dsh: session "<sid>"` 则去掉会话参数重试一次；agy 以 `--settings <临时文件>` 启动，先 `--conversation <sid>`，结果为 `conversation "<sid>" not found` 时新开会话。
  - 修改 `apps/api/tests/relay-magpie-artifacts-send.test.ts`：新增用例覆盖 `publisherSessionFor` 无命中/目录不符/跨代理为空、claude 恢复参数与目录、dsh 拒绝旧会话后回退新会话、agy 合并 settings 允许规则（含 `write_file(*)`、`mcp(magpie/publish_artifact)`）并在运行结束删除临时设置、旧会话不存在时新开 conversation；原有用例与 `relay-magpie-artifacts-comments.test.ts` 注入空会话扫描器避免真实扫描。
- **验证读数**：隔离 Vitest 共 **62/62 通过**（14 个测试文件）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；默认会话扫描直接复用现有会话内容服务，依赖其解析格式与 30 天/文件数扫描上限，真实本机 CLI 会话恢复未实跑；agy 设置只写临时合并文件，不修改用户原始 settings.json；评论图片、dsh 会话分组与 fork 继承、房间跨进程、Key 级 MCP 路由等仍在后续批次；不写生产库、不外发网络。

### 第 326 批（2026-12-23）：剩余缺口台账校准（复核已落地项，收敛后续清单）

- **目的**：逐条复核第 323 批摘要中延续的「历史零散 OPEN」是否真的缺失，避免重复开发与虚报剩余批次。
- **复核结果（已存在、无需重做）**：
  - 房间删除踢 `4001`：`relay-magpie-artifacts-room.ts` 的 `attachArtifactRoomSocket` 已在删除事件里 `socket.close(4001, 'artifact deleted')`。
  - presence 合并节流：`ArtifactRoomHub` 已有 33ms 合并定时器 `presenceTimers`，窗口内取最后一次合并结果广播。
  - Key 级 MCP 白名单主链路：`relay-magpie-key-mcp.ts` 提供读取/服务门禁/工具过滤/配置包装/自有 MCP 与 Hub 工具过滤，artifacts/mailbox/memory/sessions/settings/tools/hub/own-mcp 路由均已接入。
  - 会话 fork 处理：现有 `relay-magpie-session-content.ts` 已覆盖多类会话的 fork 跳过与 `forked_from` 关系解析，无需在发送服务重复实现。
- **仍未完成（真实剩余）**：房间跨进程/跨机广播；`/mcp/<name>` 远程代理按 Key 过滤与 `gateway_key_mcp_only` 错误码；Web/RN 管理台独立 MCP 白名单表单控件；`search=yes` 面板独立开关与路由组逐级回退；`/v1/messages` 会话路由 `handed_on` 独立行；mailbox SSE `notifications/progress` 心跳；memory 向量语义与 stdio 桥；`api-endpoints.generated.ts` 刷新；`update-push` 线上实弹、Agent 版本检测（零付费）、真实浏览器页面截图验收。
- **边界说明**：本批仅更新台账与提交，无业务代码改动、无测试读数与页面截图；不写生产库、不外发网络。

### 第 327 批（2026-12-23）：Artifacts 房间跨进程广播（文件事件总线 + 按制品隔离）

- **缺口与目标**：房间此前只在单进程内存广播，同机多进程或共享制品目录的多机之间彼此收不到消息/在线状态/进出房间事件；同时房间名未按制品隔离，不同制品同名房间会串线。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-room.ts`：新增 `ArtifactRoomHubOptions`（`busFile`/`pollMs`/`origin`）与跨进程文件总线——本地 `join/emit/presence/leave` 在进程内广播外，把事件 JSON 行追加到共享 `room-bus.jsonl`；每 100ms 增量读取新行（按字节偏移、只处理完整行、跳过自身 origin、文件超 2MB 自动向前滑动 256KB），把远端 `peer/presence/msg/gone` 应用到本进程连接。房间键改为「制品编号 + 房间名」，`ArtifactRoomHub.connect` 增加 `artifact` 参数，房间人数上限同时统计本进程与远端在线，`joined.peers` 合并远端成员；`artifactRoomHub()` 单例默认使用 `<制品目录>/room-bus.jsonl`，WebSocket 入口 `attachArtifactRoomSocket` 传入当前制品编号；`close()` 可清掉轮询定时器；总线写失败不影响本进程广播。
  - 修改 `apps/api/tests/relay-magpie-artifacts-room.test.ts`：新增跨进程用例，两个 hub 共用临时总线文件，验证加入房间互相看到成员、跨进程 `emit` 消息与 `presence` 同步、`leave` 广播 `gone`，以及不同制品同名房间互不串线。
- **验证读数**：隔离 Vitest **63/63 通过**（14 个测试文件，房间用例 7/7）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；总线落本地共享文件（同机多进程或共享同一制品目录挂载盘的机器间生效），不是公网消息队列；远端成员依赖进程退出时写入 `gone`，进程崩溃留下的远端成员在房间清空后随房间删除；总线文件无自动压缩，超过 2MB 后读取窗口前移；不写生产库、不外发网络。

### 第 328 批（2026-12-23）：Artifacts 评论外壳支持删除单条评论

- **缺口与目标**：服务端 `deleteCommentThread` 与外壳接口已支持按 `cid` 删除单条评论，但外壳评论卡只有删除整条线程的按钮，用户无法只删某一条。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：评论卡右上角新增 `×` 删除按钮（`aria-label` 与悬停提示均为 Delete this comment），点击确认后调用 `api("delete",{tid,cid})` 并刷新列表；删除最后一条评论时由服务端自动删除整个线程。评论样式补 `position:relative` 与 `.cdel` 按钮样式，不改现有线程级 Delete 行为。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：外壳脚本断言补充 `cdel`、确认文案 `Delete this comment?`、`cid:c.id`。
- **验证读数**：隔离评论测试文件通过；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；`SHELL_JS_OK`、Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；单条删除沿用服务端已有 `cid` 逻辑与线程级 `stopThreadAgent`，未新增接口；不写生产库、不外发网络。

### 第 329 批（2026-12-23）：Artifacts 线程卡回复框补齐键盘快捷发送

- **缺口与目标**：全局评论框此前已支持 `Ctrl/Cmd+Enter` 发普通评论、`Ctrl/Cmd+Shift+Enter` 发给代理，但每条线程卡内的回复框只能用鼠标点按钮，键盘用户无法快捷发送。本批在原有回复框上原地补事件，不新增第二个输入框或接口。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：线程卡回复 textarea 增加 `keydown` 监听，`Ctrl/Cmd+Enter` 触发卡片 `Reply` 按钮提交，`Ctrl/Cmd+Shift+Enter` 在存在「Send to 代理」按钮时触发发给代理；仍走原有 `api("reply")` 与 `sendComment("send",...)` 路径。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：外壳脚本断言补充 `reply.addEventListener("keydown"` 与 `e.shiftKey&&sendA`。
- **验证读数**：隔离评论测试文件通过；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；`SHELL_JS_OK`、Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；不新增接口、不复用社区评论组件；不写生产库、不外发网络。

### 第 330 批（2026-12-23）：Artifacts 评论支持原地编辑（复用已有 edited 字段）

- **缺口与目标**：评论数据结构早有 `edited` 字段，但服务层、外壳接口与外壳界面都没有编辑能力，用户发错评论只能删除重发。本批沿用原评论记录与字段原地补编辑，不改存储结构、不新增第二套评论体系。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-comments.ts`：新增 `editCommentThread(id,tid,cid,text)`，复用已有 `checkCommentText` 校验与 `changeThreads` 文件锁写入；只允许编辑非代理评论（代理回复返回 `not_granted`），写入 `edited` 时间戳。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell-api.ts`：外壳评论接口新增 `op:"edit"`，页面令牌同样受 `consent_required` 写门禁约束，返回更新后的评论。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：非代理评论的元信息行增加 Edit 按钮，点击原地切换为预填文本框与 Save/Cancel，保存走 `api("edit",{tid,cid,text})` 并刷新；已编辑评论显示 `· edited` 标记，代理回复不可编辑。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：新增编辑用例（文本更新、`edited` 标记落盘可读、空文本与不存在的评论报错、代理回复拒绝编辑），并补外壳脚本断言。
- **验证读数**：隔离 Vitest **64/64 通过**（14 个测试文件）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；`SHELL_JS_OK`、Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；复用既有评论文件与 `edited` 字段，不新增存储、不新增第二套接口；不写生产库、不外发网络。

### 第 331 批（2026-12-23）：Artifacts 图钉拖拽重定位（复用已有 anchor 存储与校验）

- **缺口与目标**：外壳评论图钉此前只能点击定位线程，位置写死在创建时的 `anchor.x/y`，无法调整；本批在已有图钉按钮与线程 `anchor` 字段上原地补拖拽重定位，不新增第二套坐标存储。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-comments.ts`：新增 `moveCommentThread(id,tid,anchor)`，复用 `checkCommentAnchor` 校验与 `changeThreads` 文件锁写入；把新坐标与线程原 anchor 合并后规范化（保留 `path`/`name`，坐标夹到 0~1）。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell-api.ts`：外壳评论接口新增 `op:"anchor"`，页面令牌同样受 `consent_required` 写门禁；支持传完整 anchor 或只传 x/y 由服务端合并。
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：图钉按钮绑定 pointerdown/move/up 拖拽（指针捕获、超过 3px 判定拖拽、松手后把像素坐标换算成 0~1 并调用 `api("anchor",{tid,anchor})` 刷新）；拖拽后抑制误触发的点击；CSS 加 `cursor:grab`/`touch-action:none`。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：新增图钉移动用例（坐标越界夹取、保留原 path/name、落盘可读、非法输入与不存在线程报错），并补外壳脚本断言。
- **验证读数**：隔离 Vitest **65/65 通过**（14 个测试文件）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；`SHELL_JS_OK`、Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；坐标仍存线程原有 `anchor` 字段，不新增表或文件；拖拽仅外壳内图钉调整，页面内锚点文本选择未改动；不写生产库、不外发网络。

### 第 332 批（2026-12-23）：Artifacts 图钉悬停预览卡与边缘翻转

- **缺口与目标**：图钉此前只有浏览器原生 `title` 提示，信息有限且不能按视口边缘自动避让；本批在既有图钉、线程评论数据上前补一条只读悬停预览，不新增接口或存储。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-shell.ts`：外壳 `#stage` 内新增 `#pinhover` 浮层（`pointer-events:none`，不挡页面），样式含标题/正文/元信息；`showPinHover` 复用当前线程列表与评论内容显示标题、首条评论、作者与相对时间、评论条数；靠近右缘/下缘时自动翻转到图钉另一侧；`hidePinHover` 在鼠标离开、失焦、开始拖拽与重绘图钉时隐藏；图钉绑定 `mouseenter/mouseleave/focus/blur`。
  - 修改 `apps/api/tests/relay-magpie-artifacts-comments.test.ts`：补外壳脚本与 HTML 断言（`showPinHover`、`mouseenter`、边缘避让条件、`id="pinhover"`）。
- **验证读数**：隔离 Vitest **65/65 通过**（14 个测试文件）；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；`SHELL_JS_OK`、Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；悬停预览只读取已有线程与评论数据，不写入、不请求新接口；原生 `title` 保留作无障碍兜底；不写生产库、不外发网络。

### 第 333 批（2026-12-23）：Agent 信箱 MCP 长轮询补 SSE 进度心跳

- **缺口与目标**：信箱 MCP 的 `wait` 工具默认阻塞等待最多 30 秒（可到 300 秒），但 HTTP 路由只返回一次性 JSON，支持 Streamable HTTP 的客户端在等待期间拿不到任何进度通知，容易误判连接超时。本批沿用现有 `/mcp/magpie/mailbox` 路由与 MCP dispatch，对客户端主动声明可接收 SSE 且带 `progressToken` 的 `tools/call` 增加 `notifications/progress` 心跳，不新建端点、不改通用 MCP 分发器。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-mailbox-mcp.ts`：新增并导出 `mailboxProgressToken(headers,payload)` 与 `mailboxProgressFrame(token,progress,message)`；前者只对 `Accept` 含 `text/event-stream` 且 `_meta.progressToken` 为字符串/数字的 `tools/call` 返回令牌，后者生成标准 JSON-RPC `notifications/progress` SSE 帧。
  - 修改 `apps/api/src/routes/magpie-mailbox-mcp.ts`：检测到进度令牌时走 SSE 响应头（`text/event-stream`、`no-store`、`nosniff`、`keep-alive`、`X-Accel-Buffering:no`），定时发心跳帧（默认 5000ms，`MAGPIE_MAILBOX_PROGRESS_MS` 可调），等待完成后发送最终 JSON-RPC 结果并收尾；客户端提前断开时清理定时器并停写；普通 JSON 请求与 202 响应行为不变。
  - 修改 `apps/api/tests/relay-magpie-mailbox-mcp.test.ts`：新增进度令牌识别与进度帧格式用例（字符串/数组 Accept、缺 token、非 tools/call、JSON-RPC 帧解析）。
- **验证读数**：隔离 Vitest 信箱测试 **8/8 通过**；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；只扩展现有信箱 MCP 路由的新增可选响应形态，不修改通用 `mcp-streamable.ts`，不新增端点；不写生产库、不外发网络。

### 第 334 批（2026-12-23）：仅 MCP 网关 Key 模型调用专用错误码 gateway_key_mcp_only

- **缺口与目标**：网关管理端创建的「仅 MCP」Key（models: none）会写入模型禁用哨兵与 `magpie:models:none` 权限标记，但误调模型通道时仍落成普通「模型不在白名单」403，调用方无法区分配置错误还是 Key 的用途限制。本批复用已有哨兵与权限标记，补齐统一判据与机器可读错误码 `gateway_key_mcp_only`，不新建第二套 Key 或存储。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-key-mcp.ts`：导出单一真相源常量 `MAGPIE_MODELS_NONE`、`MAGPIE_MODELS_NONE_PERMISSION`，新增 `isMagpieMcpOnlyKey(allowedModels, permissions)`（同时识别模型禁用哨兵与管理端权限标记）、`magpieMcpOnlyModelMessage` 与标准错误体 `magpieMcpOnlyModelError`（403 + errorCode `gateway_key_mcp_only`）。
  - 修改 `apps/api/src/plugins/api-key-auth.ts`：模型白名单校验失败时识别仅 MCP Key，抛出带 `errorCode: gateway_key_mcp_only` 的 403，普通白名单拒绝保持原样。
  - 修改 `apps/api/src/services/relay-magpie-gateway-keys.ts` 与 `apps/api/src/routes/v1-mcp-gateway.ts`：改为复用上述常量与 `isMagpieMcpOnlyKey`，删除各自手写哨兵判断/重复常量。
  - 修改 `apps/api/tests/relay-magpie-key-mcp.test.ts`：补仅 MCP Key 识别（哨兵、权限标记、普通白名单/空值）与错误体字段断言。
- **验证读数**：隔离 Vitest `relay-magpie-key-mcp.test.ts` **9/9 通过**、`relay-magpie-gateway-keys-mcp.test.ts` **2/2 通过**；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；`/mcp/<name>` 远程代理路由本仓不存在，不新建代理；只对带 model 的模型请求生效，MCP 自有路由仍按既有 Key 白名单放行；不写生产库、不外发网络。

### 第 335 批（2026-12-23）：`/v1/alpha/search` 支持路由组 `group/<slug>` 逐级回退

- **缺口与目标**：`/v1/alpha/search` 此前只按 `provider/model` 或裸模型名解析单家供应商，请求 `group/<slug>` 时直接落到本仓搜索，无法吃到路由组里多家供应商的原生搜索。本批复用已有路由组解析与请求排序能力，把组内成员按本次策略展开成候选列表，供应商搜索失败时逐级换下一个成员，全部不可用才回落本仓搜索；不新建第二套组解析、不新增存储。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-admin-providers.ts`：原单模型解析逻辑下沉为内部 `getMagpieAlphaSearchTargetSingle`；新增导出 `getMagpieAlphaSearchTargets(modelRaw)`，识别 `group/<slug>` 后复用 `relay-routing-group.ts` 的 `parseRoutingGroupModel`、`resolveRoutingGroup`、`planRoutingGroupForRequest` 取本次请求的有序成员（含 manual 只用首个、动态策略排序等既有语义），按成员模型去重并解析供应商目标；`getMagpieAlphaSearchTarget` 保留为取候选首项，兼容既有调用。
  - 修改 `apps/api/src/services/relay-magpie-alpha-search.ts`：`executeAlphaSearch` 输入新增可选 `targets` 候选列表（保留单 `target` 兼容）；逐个候选尝试，跳过未开启搜索或已停用模型，成功即原样返回上游响应，失败则记录该供应商失败原因并继续下一候选，全部失败后用本仓搜索兜底，工具输出逐条列出失败原因，`failureReason` 汇总保留。
  - 修改 `apps/api/src/routes/v1-magpie-alpha-search.ts`：路由改用 `getMagpieAlphaSearchTargets` 解析候选并传入 `targets`；没有候选仍走本仓搜索。
  - 修改 `apps/api/tests/relay-magpie-alpha-search.test.ts`：新增路由组多候选用例（首个失败第二个成功返回上游、跳过未开启搜索成员、全部失败回落本仓并带全部失败原因、空候选列表直接本仓搜索）。
- **验证读数**：隔离 Vitest `relay-magpie-alpha-search.test.ts` **9/9 通过**；隔离 TypeScript 目标文件 **0 诊断**（`TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批无 Web/RN 管理页改动、无页面截图；复用既有路由组服务与 alpha search 转发链路，未新建组解析或搜索存储；不写生产库、不外发网络。

### 第 336 批（2026-12-23）：Magpie 记忆 MCP 补 stdio 桥接命令 `ihui mcp magpie-memory`

- **缺口与目标**：第 300 批的 `/mcp/magpie/memory` 只提供 HTTP 形态，只支持 stdio 的 Coding Agent（Codex、Cursor 等）无法直接接入，台账把「memory stdio 桥」列为剩余缺口。本批新增命令行桥接：从标准输入读 JSON-RPC 帧、逐条转发到已有记忆 MCP 路由、再把响应写回标准输出，不新建记忆服务、不复制工具定义或鉴权。
- **实现**：
  - 新增 `apps/cli/src/commands/magpie-memory-bridge.ts`：导出 `memoryBridgeHeaders`（带 Bearer 网关 Key、调用方 `X-Magpie-Mcp-Client`、工作目录 `X-Magpie-Cwd`、可选跨机项目 `X-Magpie-Memory-Project-*` 以及响应返回的 `mcp-session-id`）、`parseMemoryBridgeResponse`（兼容 JSON 与 SSE `data:` 行）、`createMemoryBridge` 与 `runMemoryStdioBridge`（按到达顺序串行转发，保证 initialize 的会话头先落袋再供后续请求使用；202/204 通知不回包；HTTP 失败与网络不可达转成 JSON-RPC 错误而不是让桥退出）；复用 `mcp-stdio-framing.ts` 的分帧解码与 NDJSON / `Content-Length` 编码，默认 NDJSON 可用 `--framing content-length` 切换；默认地址沿用 `resolveBaseUrl` 指向本机 `/mcp/magpie/memory`，密钥沿用 `resolveApiKeyAsync` 并支持 `IHUI_MAGPIE_API_KEY` / `--api-key`。
  - 修改 `apps/cli/src/index.ts`：在既有 `mcp` 子命令组注册 `magpie-memory`（`--url`、`--api-key`、`--client`、`--project-key`、`--project-name`、`--project-root`、`--framing`）。
  - 新增 `apps/cli/tests/magpie-memory-bridge.test.ts`：5 条用例覆盖请求头组装、JSON/SSE 响应解析、NDJSON 双向转发与会话头续传、`Content-Length` 分帧 + 通知 202 + HTTP 403 转错误、网络不可达转 JSON-RPC 错误。
- **验证读数**：隔离 CLI Vitest `magpie-memory-bridge.test.ts` **5/5 通过**；隔离 CLI TypeScript 目标文件 **0 诊断**（`[cli] TOTAL_DIAGS 8 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批为 CLI/后端桥接，无 Web/RN 页面改动、无页面截图；只做本地 stdio → 已有 HTTP 记忆 MCP 的协议转发，记忆本身仍用既有词频检索（向量语义未在本批接入）；不写生产库、不外发网络。

### 第 337 批（2026-12-23）：Magpie 记忆检索接入本机环回向量语义混合排序

- **缺口与目标**：记忆 MCP 此前只按词频/子串排序，换一种说法（语义相近但没有相同字面）就搜不到，台账「memory 向量语义」一直是缺口。本批在不新增第二套向量服务、不产生任何付费调用的前提下，复用既有 `embedding-provider.ts` 抽象补一个仅允许本机环回地址的嵌入实现，并让 `searchMemoryRecords` 在配置了 `MAGPIE_MEMORY_EMBED_URL` 时做词频分 + 向量余弦融合排序，未配置或调用失败自动回落原词频检索。
- **实现**：
  - 修改 `apps/api/src/services/embedding-provider.ts`：新增导出 `isLoopbackEmbeddingUrl`（只认 `http/https` 且主机为 `localhost`、`127.0.0.1`、`::1`，外网地址一律拒绝）与 `getMemorySemanticEmbeddingProvider`（只读 `MAGPIE_MEMORY_EMBED_URL` / `MAGPIE_MEMORY_EMBED_MODEL`（默认 `nomic-embed-text`）/ 可选 `MAGPIE_MEMORY_EMBED_KEY`）；内部 `LoopbackOpenAiEmbeddingProvider` 实现既有 `EmbeddingProvider` 接口，复用文件内既有 `embedInBatches`、`alignEmbeddingBatch`、`fetchEmbedding` 与 `EMBEDDING_REQUEST_TIMEOUT_MS`，调用本机 OpenAI 兼容 `/embeddings`，不经过付费通道门、不发外网请求。
  - 修改 `apps/api/src/services/relay-magpie-memory.ts`：抽取 `filterMemoryPool` 与 `lexicalScoreMap` 保留原词频打分语义；`rankMemoryHits` 改为复用二者（无嵌入配置时行为原样）；新增 `rankMemoryHitsSemantic` 对过滤后的候选池批量求向量并按「词频分 + 余弦相似度 × 2」融合，保留置顶/非全局加权与既有限制条数，仅余弦 ≤0.15 的无词面命中被过滤；`searchMemoryRecords` 的 `opts` 新增可选 `semanticProvider`（测试可注入，`null` 显式关闭），默认从环境变量取本机嵌入器，嵌入抛错或向量为空/维度不一致时返回 `null` 回落词频结果，过滤/权限/标记使用逻辑不变。MCP 路由无需改动即可随配置生效。
  - 新增 `apps/api/tests/relay-magpie-memory-semantic.test.ts`：4 条用例覆盖环回地址白名单、未配置/外网配置禁用与 OpenAI 响应按 index 对齐、语义重排且 scope 过滤仍生效、嵌入抛错与畸形向量时回落原词频分。
- **验证读数**：隔离 Vitest `relay-magpie-memory-semantic.test.ts` **4/4 通过**；隔离 TypeScript 目标文件 **0 诊断**（`[api] TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批为后端检索能力，无 Web/RN 页面改动、无页面截图；不新建向量库、不改记忆文件结构，仅复用现有嵌入抽象与词频检索；默认未配置环回嵌入地址时行为与改动前一致，零付费不外发网络；不写生产库。

### 第 338 批（2026-12-23）：供应商自带搜索开关独立动作 + 剩余台账校准

- **缺口与目标**：网关管理 API 只有保存供应商时能顺带写 `search` 字段，缺少单独的开关动作，调用方想切换 `search=yes` 必须回传整份供应商配置；同时第 326 批剩余的「房间跨进程广播」「Agent 版本检测」等项经复核已在主线落地，属于台账陈旧。本批补齐独立搜索开关动作，并把已落地项从剩余清单中剔除，避免后续重复开发。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-admin-providers.ts`：新增导出 `resolveProviderSearchSetting(body, current)`（显式 `search` 优先，其次 `enabled`，都没传则取反当前值）；`setProviderSetting` 动作联合类型与分支新增 `search`，写回既有 `magpieAdmin.search` 字段；`handleMagpieProviderAction` 的 `route/affinity/sink/usefirst` 分发组加入 `search`，复用既有 `POST /v1/magpie/admin/provider/:action` 路由，不新增端点、不改存储。
  - 新增 `apps/api/tests/relay-magpie-provider-search-toggle.test.ts`：覆盖显式 `search`、`enabled` 回退与无参取反三种输入。
  - 台账校准（现读主线代码）：① 房间跨进程/跨机广播已在 `relay-magpie-artifacts-room.ts` 以 `busFile` + `<制品目录>/room-bus.jsonl` 落地并接共享 Hub，不再列为缺口；② Coding Agent 版本检测与在线更新已由 `apps/api/src/routes/admin/relay-agent-config.ts` 的 `cli/list`、`cli/running`、`cli/:id/update` 与 Web `agent-cli-update-panel.tsx` 承载，不再列为缺口；③ 第 326 批剩余的 mailbox SSE 心跳、`gateway_key_mcp_only`、路由组 alpha search 回退、memory 向量语义与 stdio 桥均已由第 330–337 批完成，移出剩余清单。
- **验证读数**：隔离 Vitest `relay-magpie-provider-search-toggle.test.ts` **1/1 通过**；隔离 TypeScript 目标文件 **0 诊断**（`[api] TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本批为网关管理动作，无 Web/RN 页面改动、无页面截图；前端面板开关仍属后续批次；`/mcp/<name>` 远程代理路由本仓不存在，不新建代理；不写生产库、不外发网络。

### 第 339 批（2026-12-23）：供应商面板与自带搜索开关（Web 管理端）

- **缺口与目标**：第 338 批补齐了供应商 `search` 独立动作，但浏览器后台没有消费入口，管理员无法在前端看到供应商列表或切换 `search=yes`。本批新增浏览器管理员专用的脱敏列表/开关接口，并在现有运营洞察页挂上供应商面板；复用既有 `relay-magpie-admin-providers.ts` 读写逻辑，不另建供应商存储。
- **实现**：
  - 新增 `apps/api/src/routes/admin/relay-magpie-providers.ts`：导出 `sanitizeMagpieProviderForAdmin`（只保留 id/name/host/baseUrl/apiFormat/off/search/noModels/模型数/账号数/是否远程，绝不返回 `keyList` 与凭据）；`GET /api/admin/relay/magpie-providers` 返回脱敏列表，`POST /api/admin/relay/magpie-providers/:id/search` 校验 `{search?, enabled?}` 后复用 `handleMagpieProviderAction('search', { id, ... })` 并回传最新脱敏列表；沿用 `requireAdmin` JWT 管理员鉴权与 `no-store` 响应头。
  - 修改 `apps/api/src/routes/index.ts`：在 `/api/admin` 前缀注册上述路由。
  - 新增 `apps/web/app/(main)/admin/relay/insights/components/magpie-providers-panel.tsx`：复用 `fetchApi`、`Card`、`Switch`、toast 与既有 React Query 失效模式，列出供应商名称/主机/协议/模型数/账号数/停用/远程标识，提供自带搜索开关并在成功后直接写回查询缓存，面板标注「平台独占：Web 管理端」。
  - 修改 `apps/web/app/(main)/admin/relay/insights/page.tsx`：在现有洞察页接入 `MagpieProvidersPanel`。
  - 新增 `apps/api/tests/relay-magpie-providers-admin.test.ts`：断言脱敏输出字段、启停模型/账号计数、远程标识，且不泄露 key、无 `keyList`。
- **验证读数**：隔离 Vitest `relay-magpie-providers-admin.test.ts` **1/1 通过**；隔离 TypeScript 目标文件 **0 诊断**（`[api] TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本面板为纯桌面运维后台，按规范标注「平台独占：Web 管理端」，本批无 RN 页面改动；尚未做真实浏览器页面截图验收（留待统一页面验收）；不写生产库、不外发网络。

### 第 340 批（2026-12-23）：网关 Key MCP 白名单管理与 Web 面板

- **缺口与目标**：网关 Key 的 MCP 白名单后端已有读写（`relay-magpie-gateway-keys.ts`），但只有拒绝浏览器的 `/v1/magpie/admin/*` 接口，浏览器管理台没有表单控件，台账「Web/RN 管理台独立 MCP 白名单表单控件」一直未落地。本批新增浏览器管理员专用 JWT 路由并挂独立表单面板，复用既有 Key 存储与 MCP 列表。
- **实现**：
  - 新增 `apps/api/src/routes/admin/relay-magpie-gateway-keys.ts`：导出 `sanitizeGatewayKeyForAdmin`（仅返回 id/name/keyMasked/enabled/modelsUnrestricted/modelCount/mcp/mcpAll，不带 permissions 原文或 secret）与 `adminCallerFromRequest`（由 JWT `userId` 组装既有 `MagpieAdminCaller`）；`GET /api/admin/relay/magpie-gateway-keys` 返回当前管理员的网关 Key 脱敏列表与既有 `listMagpieKeyMcp()` 服务器目录；`POST /api/admin/relay/magpie-gateway-keys/:id/mcp` 校验 `{mcp: string[] | string | null}` 后复用 `setMagpieGatewayKeyListSetting(..., 'mcp')` 并回传更新后的 Key 与服务器列表。
  - 修改 `apps/api/src/routes/index.ts`：在 `/api/admin` 前缀注册该路由。
  - 新增 `apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx`：复用 `fetchApi`、`Card`、`Input`、`Label`、`Button`、toast 与 React Query 缓存更新，列出每个网关 Key 的掩码/启停/模型范围/当前 MCP 状态，提供独立白名单表单（逗号或空格分隔，留空=全部，服务器快捷添加按钮），面板标注「平台独占：Web 管理端」。
  - 修改 `apps/web/app/(main)/admin/relay/insights/page.tsx`：在现有洞察页接入 `MagpieMcpWhitelistPanel`。
  - 新增 `apps/api/tests/relay-magpie-gateway-keys-admin.test.ts`：2 条用例覆盖脱敏视图与空白名单=全部判定、JWT 管理员身份组装及缺用户拒绝。
- **验证读数**：隔离 Vitest `relay-magpie-gateway-keys-admin.test.ts` **2/2 通过**；隔离 TypeScript 目标文件 **0 诊断**（`[api] TOTAL_DIAGS 30 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：本面板为纯桌面运维后台，按规范标注「平台独占：Web 管理端」，本批无 RN 页面改动；鉴权沿用 `requireAdmin`，不新增 Key 存储、不暴露 secret；尚未做真实浏览器页面截图验收（留待统一页面验收）；不写生产库、不外发网络。

### 第 341 批（2026-12-23）：刷新 CLI 使用的 API 端点生成清单

- **缺口与目标**：`apps/cli/src/tools/api-endpoints.generated.ts` 的钉记录仍停在 `sourceCommit 8940c9f...`，不包含第 339/340 批新增的 `/api/admin/relay/magpie-gateway-keys` 两个管理端点，CLI 按生成清单做工具存在性判断时会把它们当成未知端点。本批在 HEAD 源码快照上重跑生成器，刷新端点清单与输入哈希钉。
- **实现**：
  - 不修改生成脚本，只为避开主工作树脏状态，用 `git archive 492edbec... apps/api/src/routes apps/api/src/plugins packages/design-tokens/src scripts apps/cli/src/tools` 导出到隔离临时目录后执行同一份 `scripts/scan-api-routes.mjs`，全程未创建 worktree、未克隆仓库。
  - 覆盖 `apps/cli/src/tools/api-endpoints.generated.ts`：`sourceCommit` 更新为 `492edbec781a016a73a8b7d77cfda8e958cdad81`，输入清单 641 个文件、端点 6532 条（新增 `GET /api/admin/relay/magpie-gateway-keys` 与 `POST /api/admin/relay/magpie-gateway-keys/:id/mcp` 两条 exact 端点），输入哈希钉与文件行数常量同步更新。
- **验证读数**：旧文件 6530 条端点 / 新文件 6532 条（+2）；除钉块与生成时刻外正文仅新增上述两条端点；Prettier 通过；生成器报告 `unresolved register targets: 2`（`adminRelayImportRoutes`、`adminRelayMagpieProvidersRoutes`，为既有未解析项，本批未新增）。
- **边界说明**：本批只刷新派生产物，无运行时代码与页面改动，无页面截图；不写生产库、不外发网络。

### 第 342 批（2026-12-23）：/v1/messages 接入账号池渠道路由，补齐 handed_on 尝试证据

- **缺口与目标**：`/v1/anthropic/messages` 原来只走 ai-service 单腿，既不走账号池/渠道路由，也没有候选切换；计费侧虽有 `otel_attempts → handed_on` 拆行逻辑，但 Messages 从未上报尝试数组，一直是台账里最后一条「代码层未接线」缺口（对标 Magpie 的失败尝试独立计费行）。
- **实现（全复用现有实现，零新转发器）**：
  - 修改 `apps/api/src/routes/v1-messages.ts`：
    - 流式与非流式在 `mode !== 'byok'` 且非 `pi/` 模型时，先调用既有 `forwardToChannel`（与 `/v1/chat/completions`、`/v1/responses` 同一份渠道路由/账号池 failover），成功直接用渠道响应；失败/异常自动回落既有 `aiServiceSystemFetch`，可用性不变。
    - 复用现有 `openAIStreamChunkToAnthropicEvents` 流式转换；非流式新增 OpenAI `choices[0].message` → 摊平字段归一（复用既有 Anthropic 响应构造与计费换算，不新建第二套转换器）；若个别渠道对 `stream:false` 仍回 SSE，则取消响应体并回落 ai-service。
    - 两腿累计的 `RelayForwardAttempt[]` 写入所有计费 `recordCall` 的 `metadata.otel_attempts`（成功/上游错/异常路径都带），由 `relay-billing-service` 既有 `selectHandedOnAttempts` 拆出 handed_on 独立行；成功时 `providerCode` / 会话 `served` 使用渠道实际服务方。
    - 新增局部纯函数 `channelRelayBody`（剔除仅给 ai-service 的 `metadata` 后再交账号池）与 `paidConsentHeaderOf`，复用既有 `callerFromHeaders`。
  - 修改 `apps/api/tests/v1-messages.test.ts`：仅补一条 `forwardToChannel` 返回 null 的 mock，保持原有 26 条测试针对 ai-service 回落腿原口径。
  - 新增 `apps/api/tests/relay-messages-handed-on.test.ts`：4 条覆盖「非流式渠道失败→ai-service 成功」「非流式渠道成功 OpenAI 形状归一」「流式渠道成功 SSE 转 Anthropic」「流式渠道失败→ai-service SSE 成功」，逐条断言 `metadata.otel_attempts` 顺序与内容。
- **验证读数**：隔离 Vitest `relay-messages-handed-on.test.ts` **4/4 通过**，既有 `v1-messages.test.ts` **26/26 通过**（26 条全绿）；隔离 TypeScript **0 诊断**（`[api] TOTAL_DIAGS 32 MY_DIAGS 0`）；Prettier 通过。
- **边界说明**：既有多层隐私脱敏/模型映射/参数覆盖逻辑原样保留；本批无 Web/RN 页面改动、无页面截图；未写生产库、未外发网络；`api-endpoints.generated.ts` 不涉及新端点（复用既有 `/v1/anthropic/messages`）。

### 第 343 批（2026-12-23）：Magpie 对标剩余缺口总清算（代码侧清零）

- **目的**：把第 326 批「仍未完成（真实剩余）」逐条对账，确认哪些已由 327–342 批落地、还剩哪些非代码验收项，避免继续重复开发。
- **对账结果（逐条）**：
  - 房间跨进程/跨机广播 → 第 327 批落地（文件事件总线 + 按制品隔离）。
  - `/mcp/<name>` 远程代理按 Key 过滤与 `gateway_key_mcp_only` 错误码 → `gateway_key_mcp_only` 已由第 334 批落地；`/mcp/<name>` 远程代理本仓不存在，不新建第二套代理（第 338 批已校准）。
  - Web/RN 管理台独立 MCP 白名单表单控件 → 第 340 批落地 Web 管理端（纯桌面运维后台，按规范标注「平台独占：Web 管理端」）。
  - `search=yes` 面板独立开关与路由组逐级回退 → 开关动作第 338 批、组回退第 335 批、Web 开关面板第 339 批。
  - `/v1/messages` 会话路由 `handed_on` 独立行 → 第 342 批落地（渠道路由 + `otel_attempts` 接线）。
  - mailbox SSE `notifications/progress` 心跳 → 第 333 批落地。
  - memory 向量语义与 stdio 桥 → 第 337 批（环回嵌入混合排序）与第 336 批（CLI stdio 桥）落地。
  - `api-endpoints.generated.ts` 刷新 → 第 341 批落地（6532 条端点、输入哈希钉同步）。
  - Agent 版本检测（零付费） → 既有 `relay-agent-config.ts` 的 `cli/list`、`cli/running`、`cli/:id/update` 与 Web `agent-cli-update-panel.tsx` 已承载（第 338 批已校准，无新增代码）。
- **代码侧结论**：上述清单中所有可由代码补齐的缺口均已落地并有测试/读数；截至本批无剩余代码开发批次。
- **仅剩非代码验收项（需真实环境/真实数据，不在本批伪造）**：
  1. 真实浏览器页面截图验收：第 339/340 批新增的 `MagpieProvidersPanel`、`MagpieMcpWhitelistPanel` 等 339 之后新面板尚未在真实登录态页面截图（此前多批同样标注留待统一页面验收）。
  2. `update-push` 线上实弹：签名校验/推送执行器与相关测试已在既有批次落地，但尚未对真实发布包与线上服务器做实弹验证（需真实发布包与线上窗口，不能在本机伪造）。
- **边界说明**：本批仅更新台账与提交，无业务代码改动、无测试读数与页面截图；不写生产库、不外发网络。

### 第 344 批（2026-12-23）：供应商自带搜索开关断线补齐（API 注册 + Web 挂载 + 端点清单）

- **缺口与目标**：第 339 批的供应商搜索开关路由 `apps/api/src/routes/admin/relay-magpie-providers.ts` 与面板 `magpie-providers-panel.tsx` 在 `006af54287` 补齐文件后，没有恢复 `routes/index.ts` 注册与 `insights/page.tsx` 挂载，两文件成为不可达死代码（真实页面无此面板、接口 404）。本批沿用既有 `listMagpieProvidersState` / `handleMagpieProviderAction` 存储与既有 `MagpieProvidersPanel` 补回接线，不另写第二套实现。
- **实现**：
  - 修改 `apps/api/src/routes/index.ts`：导入并注册 `adminRelayMagpieProvidersRoutes`（`/api/admin` 前缀），开放 `GET /api/admin/relay/magpie-providers` 与 `POST /api/admin/relay/magpie-providers/:id/search`。
  - 修改 `apps/api/src/routes/admin/relay-magpie-providers.ts`：仅将既有内部视图函数 `providerSearchView` 改为导出，供回归测试直接断言脱敏字段，不改变行为。
  - 修改 `apps/web/app/(main)/admin/relay/insights/page.tsx`：在 `RelayInsightsPanel` 下挂载 `MagpieProvidersPanel`（平台独占：Web 管理端）。
  - 新增 `apps/api/tests/relay-magpie-providers-web-admin.test.ts` 4 条：脱敏视图不泄漏 `keyList/secret`、`GET` 列表与 `POST search` 开关写入、非法请求体 400 不调用服务、静态断言 API 注册与 Web 挂载同时存在。
  - 刷新 `apps/cli/src/tools/api-endpoints.generated.ts`：当前主线端点 6535 条，新增供应商搜索 2 条并同步收进最新主线既有的 `/api/admin/relay/plugin-market/presets` 1 条；输入哈希钉按生成器现算，`sourceCommit` 记为 `317d371ca867f1e7b18bb96aff5f349fd8b12a6e`。
- **验证读数**：隔离 Vitest `relay-magpie-providers-web-admin.test.ts` **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；5 个改动/新增文件 Prettier 通过；端点扫描 `total endpoints (deduped): 6535`、`unresolved register targets: 1`（仅既有 `adminRelayImportRoutes`）。
- **边界说明**：本批为纯后端接线与 Web 面板挂载，未在本机脏工作树 dev server 上截取真实页面截图（当前本地 8801 运行的是旧前端，仍需统一真实页面验收）；未写生产库、未外发网络。

### 第 345 批（2026-12-23）：Artifacts 评论图片全链路（服务端存储 + 令牌接口 + 外壳上传展示）

- **缺口与目标**：第 319–325 批落地评论存储/外壳/运行时后，`ShellComment.images` 只有类型字段没有真实读写；上游 `comments.go` 支持每条评论最多 4 张图片（JPEG/PNG/WebP/GIF、单张 ≤5 MiB、魔数校验、单制品最多 200 张），`shell.js` 通过 `POST /a/<id>/comment-image` 上传、`GET /a/<id>/comment-image/<id>?t=` 展示。本批在既有评论存储、外壳令牌接口与查看器外壳上原地补齐，不新建第二套评论系统。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-comments.ts`：新增 `saveCommentImage`（类型白名单 + 魔数校验 + 大小上限 + 单制品 200 张上限 + 0600 原子落盘）、`commentImageFile`（`ci_<16位base32>.<ext>` 校验与 MIME 解析）、`checkCommentImages`（最多 4 张、去重、存在性校验），并让 `startCommentThread` / `replyCommentThread` 持久化 `images` 字段。
  - `apps/api/src/services/relay-magpie-artifacts-shell-api.ts`：新增 `handleArtifactCommentImageUpload` 与 `handleArtifactCommentImageGet`，仅回环地址 + 外壳令牌可写可读，拒绝页面令牌；评论 create/reply 透传 `images`。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：新增 `image/jpeg|png|webp|gif` Buffer 解析器、`POST /a/:ref/comment-image`（bodyLimit 5 MiB + 1 KiB）与 `GET /a/:ref/comment-image/:imgId`。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：评论输入区与线程回复区增加「Attach image」文件选择与缩略图条，上传走外壳令牌，评论列表渲染缩略图；提交 create/reply/发送智能体时透传 `images`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：Artifacts 指南同步说明评论图片接口与约束。
  - 新增 `apps/api/tests/relay-magpie-artifacts-comment-images.test.ts` 4 条：存储校验与 ID 格式、线程/回复图片去重与持久化、真实 HTTP 上传/鉴权/读取/创建评论、外壳上传展示串接断言。
  - 刷新 `apps/cli/src/tools/api-endpoints.generated.ts`：基于最新主线 `b24b53d88c7a98d6f850344ed7c4cd88dd513098` 重生成，端点 6539 条（新增评论图片 2 条），`sourceCommit` 记为 `b24b53d88c7a98d6f850344ed7c4cd88dd513098`。
- **验证读数**：隔离 Vitest 新增评论图片测试 **4/4 通过**，既有 `relay-magpie-artifacts-comments` **9/9 通过**、`relay-magpie-artifacts-send` **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批为 Artifacts 评论能力补齐，无 Web/RN 面向用户页面改动（查看器外壳为 `/a/<id>/` 页面自带能力），未在脏主工作树 dev server 上截取真实页面截图；未写生产库、未外发网络。

### 第 346 批（2026-12-23）：Artifacts 听写边界补齐（AnalyserNode 静音切句 + 实时 partial 猜测 + 停止尾句冲刷）

- **缺口与目标**：第 319 批听写外壳采用 2.5 秒定长分段，未接 `onPartial` 实时猜测与静音切句；第 320 批后页面 Escape/隐藏停止已补上，但 `partial` 事件从未发出、停止时最后一小段还可能因代际号变化被丢弃。本批在既有 `handleDictation` / `dictSendPiece` 外壳流程上原地升级，不改服务端接口与运行时 SDK。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：新增 `dictFetchPiece` / `dictSendGuess` / `dictDropAudio`；录音改为 `rec.start(500)` 分片，用 `AnalyserNode`（fftSize 1024、RMS 阈值 0.025）检测有声与静音，静音持续 900ms 或单句达到 6s 自动切句并立即开启下一句；全程无声 8s 也切句防止空录常驻；无 AudioContext 时回落到 2.5s 定时切句。
  - 录音期间每 1.2s 用当前分片向既有 `/a/<id>/_api/dictation` 发一次猜测请求，成功后向页面发 `dictation` 外壳消息 `event:"partial"`（同一句最多一次并发猜测，失败静默不影响正式 final）。
  - 停止流程新增 `dict.flushGen` 保留停止瞬间的尾句转写结果；用包装 `rec.onstop` 等待最后一段入队后再发 `idle`；统一释放 AudioContext/MediaStreamSource/定时器。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：Artifacts 指南同步更新听写边界说明（AnalyserNode、900ms/6s、1.2s partial、Escape 停止）。
  - 新增 `apps/api/tests/relay-magpie-artifacts-dictation-partial.test.ts` 2 条：外壳边界静态断言（AnalyserNode/RMS/静音与最长句/1.2s partial/flushGen/Escape 停止）；VM 运行时执行 `window.claude.use("dictation")`，验证 start 在收到 listening 后 resolve、onPartial 收到 partial、offPartial 解绑、final 与 idle 状态结束。
- **验证读数**：隔离 Vitest 新增听写边界测试 **2/2 通过**；外壳脚本抽取后 `node --check` 通过（`node_check_rc=0`）；相关既有测试与 TypeScript 诊断、Prettier 结果见本批提交前复跑读数。
- **边界说明**：本批仅改动查看器外壳听写流程与测试，无 Web/RN 管理页或服务端接口改动；真实浏览器麦克风/MediaRecorder/AudioContext 交互仍需真实页面实拍验收（单测覆盖运行时状态机与外壳接线，不伪造真实录音）；不写生产库、未外发网络。

### 第 347 批（2026-12-23）：Artifacts 能力指南按能力查询纠错（避免已落地能力被误报未实现）

- **缺口与目标**：`artifact_guide` 在 Agent 按 `capabilities` 查询单个能力时只硬编码了 db/room/comments/downloads/files/mcp 六个分支，其余已在后续批次落地的 `dictation`、`tts`、`sample`、`user`、`artifact`、`assets`、`permissions` 全部落入兜底文案，错误返回“window.claude.use(...) resolves null because the capability is not implemented”；完整指南首段也漏列了 `dictation/tts/sample`。这会让 Agent 误判已有能力不可用。本批直接将按能力查询改为从同一份指南正文切片，不另写第二套能力说明。
- **实现**：
  - 修改 `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：新增 `guideSection(name)`，db 仍取 `## db` 整段，其余能力从 `ARTIFACT_GUIDE_TEXT` 的 `## Other declared capabilities` 中以 `- <name>:` / `- <name> (` 单行切片生成 `## <name>`；`runGuide` 改为 `names.map(guideSection)`，删除六个硬编码分支与“not implemented”兜底；完整指南首段补列 `dictation, tts and sample`。
  - 修改 `apps/api/tests/relay-magpie-artifacts-mcp.test.ts`：在 `artifact_guide` 用例中逐项查询全部 12 个非 db 能力，断言返回各自 `## <能力>` 标题与关键 API 文案且不含 `not implemented`；完整指南断言含 `dictation, tts and sample`。
- **验证读数**：隔离 Vitest `relay-magpie-artifacts-mcp.test.ts` **8/8 通过**、`relay-magpie-own-mcp.test.ts` **5/5 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批仅修正 MCP 指南输出与测试，无 Web/RN 管理页改动、无页面截图；`ARTIFACT_CAPABILITIES` 仍不含 `self` 别名（发布校验不接受该键，运行时仅保留旧数据兼容），指南中 `artifact (alias self)` 描述保持原样；不写生产库、未外发网络。

### 第 348 批（2026-12-23）：Artifacts 主题同步端到端（外壳 System/Light/Dark 切换 + 持久化 + 页面 data-theme / color-scheme）

- **缺口与目标**：上游 `runtime.js` 在启动时按 `C.theme` 调用 `applyTheme` 设置页面根节点 `data-theme` 与 `color-scheme`，`shell.js` 提供按制品的 System/Light/Dark 主题切换并持久化到 `magpie.artifact.<id>.theme`、再通过消息下发页面；我方外壳此前只有系统 `prefers-color-scheme` 媒体查询，没有主题选择器、持久化与跨 iframe 主题消息，页面运行时也不识别主题。本批在既有外壳与运行时模板上原地补齐，不新建第二套主题系统。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：`ArtifactShellConfig` 增加可选 `theme`；外壳 CSS 增加 `:root[data-theme="light"]` / `:root[data-theme="dark"]` 显式变量覆盖，iframe 背景改用 `var(--bg)`；顶栏新增 `#themeSel`（Theme: System / Light / Dark）；脚本按 `localStorage["magpie.artifact.<id>.theme"]` → 配置 `theme` → `system` 决定初值，切换时同步 `document.documentElement.dataset.theme`、持久化（与默认一致时删键）并向 iframe 发 `{magpie:"artifact-shell",t:"theme",theme}`，iframe `load` 时补发一次保证首屏同步。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`ArtifactRuntimeConfig` 增加可选 `theme`；运行时新增 `applyTheme(t)`（仅接受 `light`/`dark`，传 `system` 或其他值时在已设置过的情况下撤掉 `dataset.theme` 并清空 `style.colorScheme`），启动应用 `C.theme`；`onWindowMessage` 新增 `t==="theme"` 分支，只接受来自 `window.parent` 且 `magpie:"artifact-shell"` 的消息。
  - 新增 `apps/api/tests/relay-magpie-artifacts-theme.test.ts` 2 条：外壳模板主题选项/CSS/持久化与转发静态边界、配置注入解析；VM 运行运行时验证启动 `C.theme` 生效、shell `theme` 消息在 light/dark/system 间切换与清除、非父窗口来源被忽略。
- **验证读数**：隔离 Vitest `relay-magpie-artifacts-theme.test.ts` **2/2 通过**、`relay-magpie-artifacts-comments.test.ts` **9/9 通过**、`relay-magpie-artifacts-dictation-partial.test.ts` **2/2 通过**（合计 **13/13**）；外壳脚本抽取后 `node --check` 通过（53169 字符）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批仅补齐 Artifacts 查看器外壳与页面运行时的主题同步，无 Web/RN 管理页改动；未在真实浏览器中截图验收 localStorage/媒体查询联动，单测覆盖运行时状态机与外壳接线，不伪造真实页面截图；`comments.customAnchors` 与 `room.sendToClaudeSession` 等上游更大缺口不在本批范围；不写生产库、未外发网络。

### 第 349 批（2026-12-23）：Artifacts network 能力补齐（声明校验 + 运行时 origins() + 指南）

- **缺口与目标**：上游运行时提供 `window.claude.use("network").origins()`，返回制品声明 `{"network":{"origins":[...]}}` 的只读副本，让页面知道该制品允许访问哪些额外来源；我方发布能力白名单与运行时此前均没有 `network`，页面声明会被 `bad_capabilities` 拒绝。本批在既有能力白名单、校验器、运行时 `impls/served` 与 Artifacts MCP 指南上原地扩展，不另建网络配置存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 增加 `network`；`validateCapabilities` 校验 `network.origins`（可选，若给出必须为最多 100 个非空、长度不超过 2048 字符的字符串数组），非法声明返回 `bad_capabilities`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `netOrigins` 与只读 `network` 实现（`origins()` 每次返回冻结的声明列表副本，过滤非字符串并最多 100 项），加入 `served` 与 `impls`；未声明时 `use("network")` 仍解析为 `null`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：Artifacts 指南首段补列 `network`，新增 `network` 能力说明（声明形态、`origins()` 返回值、页面 CSP 已允许 http/https 拉取、未声明返回 null）。
  - 新增 `apps/api/tests/relay-magpie-artifacts-network.test.ts` 2 条：发布校验接受合法 origins/空声明并拒绝字符串、混入非字符串、空字符串；VM 运行时验证 `use("network").origins()` 返回冻结副本、改不动且重复调用一致，未声明时 resolve `null`。`relay-magpie-artifacts-mcp.test.ts` 增加 `network` 按能力查询断言。
- **验证读数**：隔离 Vitest `relay-magpie-artifacts-network.test.ts` **2/2 通过**、`relay-magpie-artifacts-mcp.test.ts` **8/8 通过**、`relay-magpie-own-mcp.test.ts` **5/5 通过**、`relay-magpie-artifacts-runtime.test.ts` **5/5 通过**（合计 **20/20**）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批只提供声明与查询契约（页面 CSP 既有 `connect-src 'self' http: https:` 不变），不新增代理转发或服务端网络白名单执行；无 Web/RN 管理页改动、无真实页面截图；`comments.customAnchors`、`paste`、`room.sendToClaudeSession` 等更大缺口仍不在本批范围；不写生产库、未外发网络。

### 第 350 批（2026-12-23）：Artifacts paste 能力补齐（声明白名单 + 运行时 paste.read() + 外壳剪贴板同意与读取）

- **缺口与目标**：上游运行时提供 `window.claude.use("paste").read()`，让制品在查看器内由用户点击触发后读取剪贴板文本与首张图片；我方发布能力白名单、运行时与外壳此前均没有 `paste`，声明会被 `bad_capabilities` 拒绝，页面也无法读取剪贴板。本批在既有能力白名单、校验器、运行时能力表与外壳消息通道上原地扩展，不新建剪贴板服务或第二套授权存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 增加 `paste`。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：读取版本声明后，若 `capsRaw` 含自有 `paste` 键，则向外壳配置注入 `paste: true`。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：`ArtifactShellConfig` 增加可选 `paste`；外壳新增 `#pg` 同意弹窗（“Let this page read your clipboard?”，Allow / Don't allow）与 `magpie.artifact.<id>.paste` 持久化（allow/deny，拒绝后 3 秒冷却）；消息入口增加 `t==="paste-read"` 调用 `pasteOp`，先校验声明与同意，再检查 `navigator.userActivation.isActive`（需查看器内点击触发），通过 `navigator.clipboard.read()` 读取 `text/plain` 与首个 `image/*`（`arrayBuffer` 转 `{bytes,type}`），失败或不支持时回落 `readText()`；无内容回 `empty`，`NotAllowedError` 映射 `not_granted`，其余回 `unavailable`，结果通过 `t:"paste-done"` 回传。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`onWindowMessage` 增加 `paste-done` 分支；新增按请求号配对的 `paste.read()`：无父窗口或未声明时 `use("paste")` 为 `null`，调用时向父窗口发 `{source:"magpie-page",t:"paste-read",req}`，130 秒超时，解析 `{text?, image? (Blob), imageAlt?（截 250 字符）}`，错误映射为 `PasteError`；`served`/`impls` 加入 `paste`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：Artifacts 指南首段与能力说明增加 `paste`（声明形态、点击激活要求、外壳一次同意、文本/图片读取与错误码、直接打开或未声明返回 null）。
  - 新增 `apps/api/tests/relay-magpie-artifacts-paste.test.ts` 3 条：发布校验接受 `{"paste":{}}` 且外壳模板含同意弹窗与消息接线；VM 运行时验证请求/回包配对、文本/图片/`imageAlt` 截断与错误映射；未声明或直接打开返回 `null`。`relay-magpie-artifacts-mcp.test.ts` 增加 `paste` 按能力查询断言。
- **验证读数**：隔离 Vitest 相关 8 个测试文件 **41/41 通过**（paste 3、mcp 8、own-mcp 5、runtime 5、comments 9、room 7、theme 2、network 2）；外壳脚本抽取后 `node --check` 通过（57020 字符）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。同时为运行时 `applyTheme` 补 `typeof document==="undefined"` 防护，修复无 DOM 的 room 运行时夹具在加载运行时即抛 `document is not defined` 的存量问题。
- **边界说明**：本批补齐 Artifacts 查看器内剪贴板读取契约与授权交互，无 Web/RN 管理页改动、无真实浏览器截图验收（剪贴板需真实查看器点击，单测覆盖协议/状态机/错误边界）；剪贴板内容仅从父窗口外壳读取并按请求号回传，未新增服务端存储；`comments.customAnchors`/`comments.ui`、`room.sendToClaudeSession`、`reads/embed/ui/trace/session/endpoints/server/call/desktop` 与 `permissions` 完整实现等更大缺口不在本批范围；不写生产库、未外发网络。

### 第 351 批（2026-12-23）：Artifacts comments.customAnchors 自定义锚点桥接

- **缺口与目标**：上游 `comments.customAnchors(handlers)` 允许制品自行渲染锚点/卡片并由外壳同步线程列表、打开、移动与 Claude 状态；我方运行时此前在声明 `customAnchors` 时直接以 `capability_disabled` 拒绝，外壳虽已有配置字段但未消费。本批在既有评论消息通道与外壳配置上原地扩展，不新建第二套评论存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`comments.customAnchors(handlers)` 按上游契约校验 `{mode,threads,reveal}` 及可选 `composing/drafts/claude/posted/move/hotkey/pinsOutsideMode`，拒绝重复注册；发送 `ca-reg`，返回 `compose/open/placed/domAnchor/enterMode/exitMode/openClaude/stopClaude/release/areas`；`compose`/`open` 支持元素或文档 CSS 坐标、`data-uncommentable` 排除与 `{opened:false}`；`placed` 过滤非法键并回传相对视口的 `ca-placed`（含 zoom/frames）；`domAnchor` 返回 CSS 路径与滚动坐标；`release` 发送 `ca-reg on:false`；`onWindowMessage` 增加 `ca-threads/ca-composing/ca-claude/ca-reveal/ca-move/composed/ca-moved`，`comment-mode` 同步 `mode` 与 `areas` 并呼叫注册的 `mode` 回调。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：消费 `S.customAnchors`，新增 `caSendThreads`（线程列表与 `ca-claude` 状态）和 `caPost`；消息入口处理 `ca-reg/ca-placed/ca-compose/ca-open/ca-enter/ca-exit/ca-claude-open/ca-claude-stop/ca-moved`；`ca-compose` 打开既有评论输入框并回 `composed`；`ca-claude-stop` 复用既有 `stop` 接口；`openComposer/closeComposer` 发 `ca-composing`；`focusThread` 在自定义锚点模式下发 `ca-reveal`；`drawPins` 支持仅有 `name` 的自定义锚点、`caPlaced` 坐标、`pinsOutsideMode` 显示约束，并在声明 `move` 时通过 `ca-move/ca-moved` 交给页面处理后用既有 `anchor` 接口落库；frame 重载时重置 `caReg/caPlaced`。
  - 新增 `apps/api/tests/relay-magpie-artifacts-custom-anchors.test.ts` 2 条：发布校验接受 `{"comments":{"customAnchors":true}}` 且外壳模板接线存在；VM 运行时验证非法注册/Move 回调校验、注册/重复注册拒绝、模式与线程回调、`compose` 请求/回包配对、`open/domAnchor/placed/zoom/openClaude/stopClaude/ca-move/release` 边界。
- **验证读数**：隔离 Vitest 13 个相关测试文件 **55/55 通过**（新增 custom-anchors 2、paste 3、mcp 8、runtime 5、comments 9、theme 2、network 2、own-mcp 5、room 7、files 3、dictation 1、tts 2、send 4、comment-images 4）；外壳脚本抽取后 `node --check` 通过（59971 字符）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批补齐 `comments.customAnchors` 桥接，`comments.ui`（`ca-ui`/`ca-ui-set`/`ca-ui-done` 自定义元素协议）、`permissions` 统一 grants、`trace`、`reads`、`embed`、`endpoints`、`server`、`call`、`desktop` 等更大缺口仍留后续批次；无 Web/RN 管理页改动，无真实浏览器截图（自定义锚点需制品页面侧实现，本批仅覆盖协议/状态机/边界单测）；未写生产库、未外发网络。

### 第 352 批（2026-12-23）：Artifacts comments.ui 自定义元素协议

- **缺口与目标**：上游在 `customAnchors` 模式下另有 `comments.ui(handlers)` 桥接，制品可主动驱动外壳评论元素/输入框的显示、悬停、定位与聚焦；我方此前只支持制品接收外壳线程列表，缺少反向 UI 控制协议。本批在既有 `ca-*` 消息通道与既有评论输入框/卡片上原地扩展，不新建第二套评论 UI。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `cui/cuiState/cuiAt/cuiLit/cuiCompAt/cuiCompLit` 状态及 `cuiSnapshot()/cuiSyncPlaced()`；`onWindowMessage` 增加 `ca-ui`（更新状态并回调 `change`）与 `ca-ui-done`（按 req 回包）；`comments.ui(handlers)` 校验 `{change,move?}`、拒绝重复注册、发送 `{t:"ca-reg",on:true,ui:true,move:...}`，返回 `set/focus/domAnchor/release`；`set` 支持 `comments` 的 `at/hovered/display` 与 `composer` 的 `anchor/sendToClaude/at/label/detail`，发 `ca-ui-set` 并按回包更新状态；`focus` 发 `{focus:{id,on}}` 返回 `landed`；`release` 清状态并发 `ca-reg on:false`。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：新增 `caBuildUI()`（为全部线程生成 `comments` map，含 `anchor/resolved/display/hovered/messageCount/claude`，`composing` 时生成 `composer`）、`caSendUI()`、`caHandleUISet(d)`（按 `display` 聚焦/关闭输入框、`composer` 开关既有输入框、`focus` 聚焦卡片或回复输入框并回 `ca-ui-done`）；`ca-reg`、加载完成、`openComposer/closeComposer` 调用 `caSendUI()`；消息入口增加 `d.t==="ca-ui-set"`。
  - 新增 `apps/api/tests/relay-magpie-artifacts-ui.test.ts` 2 条：发布校验接受 `{"comments":{"ui":true}}` 且运行时/外壳模板接线存在；VM 运行时验证非法/重复注册、`ca-ui` 状态同步、`set` 对线程与输入框字段的校验与回包、`focus/domAnchor/release` 边界，以及 `comments.ui` 能力在 `use("comments")` 下的暴露。
- **验证读数**：隔离 Vitest 15 个相关测试文件 **59/59 通过**（新增 ui 2、custom-anchors 2、paste 3、mcp 8、runtime 5、comments 9、theme 2、network 2、own-mcp 5、room 7、files 3、dictation 1、tts 2、send 4、comment-images 4）；外壳脚本抽取后 `node --check` 通过（61606 字符）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批补齐 `comments.ui` 协议与边界，`permissions` 统一 grants、`trace`、`reads`、`embed`、`endpoints`、`server`、`call`、`desktop` 等更大缺口仍留后续批次；无 Web/RN 管理页改动，无真实浏览器截图（需真实制品页面交互验证，本批覆盖协议/状态机/边界单测）；未写生产库、未外发网络。

### 第 353 批（2026-12-23）：Artifacts permissions 统一授权状态与请求面板

- **缺口与目标**：上游 `window.claude.use('permissions')` 提供 `state(name?)`、`request(names?)`、`manage()`，可查询页面各能力授权状态、按需触发查看器同意提示并打开权限面板；我方此前为固定空对象桩，外壳同意态分散在 localStorage 中且页面无法读取。本批原地复用现有 files/dictation/paste/comments/mcp 同意弹窗与存储键，补齐统一权限协议。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `permGrants/permWait`、`applyPermGrants`、`permStates`、`permAskShell`、`permSync`；`permissions.state()` 先向 shell 同步最新 grants 再按能力返回 `granted/denied/prompt/unavailable`（支持单名与全量 map，含 `mcp:<server>` 与聚合 `mcp`）；`request(names?)` 发送 `perm-request` 触发查看器逐个弹出现有同意提示后返回最终状态；`manage()` 在无查看器可授权项或非 shell 环境按上游返回 `PermissionError unavailable`，否则发送 `perm-manage` 打开面板；`onWindowMessage` 新增 `grants` 推送与 `perm-state/perm-response` 回包配对。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：新增 `permSnap`/`permPush`/`permAskAll` 与 `#perm` 权限面板（逐项显示 Allow/Deny/Ask 并复用既有 localStorage 键写回、`permPush` 同步页面）；`dictation/paste/files/comments/mcp` 既有同意弹窗和 `consent()` 统一抽出 `dconsentSet/pconsentSet/consentState/consentSet` 并在状态变化时推送 `grants`；消息入口处理 `perm-state/perm-request/perm-manage`，frame load 时主动推送 `grants`。
  - 新增 `apps/api/tests/relay-magpie-artifacts-permissions.test.ts` 3 条：外壳模板接线断言；VM 运行时验证 `state` 单名/全量/缺失能力、`request` 回包、`manage` 面板请求与 serves 字段；验证直开标签页返回空状态且 `manage` 拒绝、无查看器可授权项时 `request` 返回已授权状态。同步更新 `relay-magpie-artifacts-runtime.test.ts` 的 `permissions.state()` 期望为已声明能力授权 map。
- **验证读数**：隔离 Vitest 16 个相关测试文件 **62/62 通过**（新增 permissions 3、runtime 5 更新断言，其余 mcp/comments/theme/network/paste/room/files/dictation/tts/send/comment-images/custom-anchors/ui/own-mcp 全通过）；外壳脚本抽取后 `node --check` 通过（66332 字符）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批补齐 `permissions.state/request/manage` 与统一权限面板；设备权限（camera/microphone/geolocation 等 shim）我方运行时尚无对应实现，`devices` 在面板 serves 中为空数组；`trace`、`reads`、`embed`、`endpoints`、`server`、`call`、`desktop`、`room.sendToClaudeSession` 仍留后续批次；无 Web/RN 管理页改动、无真实浏览器截图（需真实制品页面点击同意/面板验收）；未写生产库、未外发网络。

### 第 354 批（2026-12-23）：Artifacts embed 内嵌页面与自定义元素

- **缺口与目标**：上游 `embed` 能力允许制品列出 pins、以 iframe 内嵌其他制品、与父子页面互发消息/适配高度，并提供 `<artifact-embed>` 自定义元素直接嵌入；我方运行时尚无 `embed` 能力且发布校验不接受该声明。本批在既有页面运行时与能力校验上原地扩展，不新建另一套页面容器。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 新增 `embed`；发布校验要求可选 `pins` 为最多 100 个含非空 `path`（≤2048 字符）的对象、可选 `frames` 为最多 100 个非空字符串（≤2048 字符），非法返回 `bad_capabilities`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `embedCfg/embedPins/embedBase/embedSelfId/embedChain/embedDepth` 与 `parseEmbedRef/embedIsCyclic/embedURL/embedRender/embedDeep`；`embed.list()` 返回深冻结 pins 副本；`embed.render(el,target)` 支持 shadow root 内 iframe、沙箱 `allow-scripts allow-forms allow-modals allow-popups`、加载/失败/循环嵌套（自身/链上/深度≥4）状态回调、`update/remove`、iframe 消息转发 `__frame_embed_emit` 与高度自适应 `__frame_embed_child`；`embed.fit/emit/input/onInput` 按上游契约接线；声明 `embed` 时注册 `<artifact-embed>` 自定义元素，支持 pin 的 shadow-root 模板加载与 URL 重写、`src` 引用其他制品及循环/无效目标状态；`served/impls` 加入 `embed`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南新增 `embed` 说明并更新权限条目与能力列表。
  - 新增 `apps/api/tests/relay-magpie-artifacts-embed.test.ts` 3 条：发布校验接受合法 embed 声明并拒绝非法 pins/frames 且断言运行时自定义元素接线；VM 验证 pins 列表/input/fit/emit/render 的状态机、沙箱属性、消息转发、高度自适应、循环嵌套与无效目标回落、update/remove；未声明返回 null。同步更新 `relay-magpie-artifacts-mcp.test.ts` 指南断言。
- **验证读数**：隔离 Vitest 17 个相关测试文件 **65/65 通过**（新增 embed 3，其余 mcp 8、runtime 5、comments 9、theme 2、network 2、paste 3、room 7、files 3、dictation 1、tts 2、send 4、comment-images 4、custom-anchors 2、ui 2、permissions 3、own-mcp 5）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批补齐 `embed` 的运行时 API、自定义元素与发布校验；`frames` 仅做声明校验与保留，尚未接入 CSP/宿主级 frame 白名单；`trace`、`reads`、`session`、`endpoints`、`server`、`call`、`desktop`、`room.sendToClaudeSession`、设备权限 shim 仍留后续批次；无 Web/RN 管理页改动、无真实浏览器截图（iframe/pin 需真实页面验收）；未写生产库、未外发网络。

### 第 355 批（2026-12-23）：Artifacts reads 跨制品只读数据与实时失效

- **缺口与目标**：上游 `reads` 能力允许制品以只读方式读取另一个本地制品的 `db` 并订阅实时变化（`POST /a/<ref>/_api/reads` + `GET /a/<ref>/_api/reads/events` SSE）。我方此前无该能力、无路由。本批复用既有 `artifactData`、页面令牌校验与制品事件总线，不另建数据存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 新增 `reads`；发布校验 `reads.sources` 为最多 32 条 {别名: 非空目标 id/URL ≤2048}、`reads.aliases` 为最多 32 个非空字符串，合计别名上限 32；导出 `artifactReadsTargets` 统一解析别名表。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：新增 `handleReads`（校验页面令牌+声明 `reads`，解析别名目标并要求目标最新版声明 `db`；仅允许 `get`/`query`，返回与 db 相同结构的文档与查询结果并带 `partial`，写操作拒绝 `invalid_argument`）；新增 `serveArtifactReadsEvents`（SSE 转发目标制品路径变化、跨进程 rev 轮询与删除报错）；复用 `runtimeDoc` 统一 db/reads 文档形状并让原 `handleDb` 也走同一函数。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：注册 `GET /a/:ref/_api/reads/events`，POST `/a/:ref/_api/reads` 进入运行时调用分发。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `reads` 运行时实现（别名收集、`source(alias)`、`doc()/collection()`、`get()/onSnapshot()/where()/orderBy()/limit()`、EventSource `/a/<id>/_api/reads/events` 与轮询降级、深冻结快照）；`served/impls` 加入 `reads`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南加入 reads 声明格式、调用形状、错误码与只读边界。
  - 新增 `apps/api/tests/relay-magpie-artifacts-reads.test.ts` 2 条：发布校验与运行时 source/get/query/onSnapshot/SSE 接线；HTTP 集成校验 get/query、缺失文档、写拒绝、未声明别名、目标无 db、目标缺失、aliases 形式与 SSE 入口拒绝；同步更新 `relay-magpie-artifacts-mcp.test.ts` 指南断言。
- **验证读数**：隔离 Vitest 全部相关测试文件 **22 个 79/79 通过**（含新增 reads 2 条）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批补齐 `reads` 的只读数据面与 SSE；与上游一致仅接受已声明且目标声明 `db` 的本地制品、仅本机 owner 查看器可用、写操作始终拒绝。无 Web/RN 管理页改动、无真实浏览器截图（需真实页面内声明 reads 后验收）；`trace`、`session`、`endpoints`、`server`、`call`、`desktop`、`room.sendToClaudeSession`、设备权限 shim 仍留后续批次；未写生产库、未外发网络。

### 第 356 批（2026-12-23）：Artifacts trace 声明式数据/界面追踪

- **缺口与目标**：上游 `trace` 能力向页面提供可声明数据来源、写入目标、标签与代码位置的 `TraceNode` 链，支持在检查模式给元素挂 `data-trace-*` 属性并通过 `onInspect` 监听 `data-inspecting` 变化。我方此前无 `trace` 能力且发布校验拒绝声明。本批在既有页面运行时上原地补齐，不新增后端路由或第二套追踪通道。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 新增 `trace`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `trace` 运行时实现（`shows/from/writes/with/on/canvas/inspecting/onInspect/toString`，`TraceNode` 链式节点、`valueOf`/`toJSON`/`Symbol.toPrimitive`、最多 200 项解析与溢出汇总、检查模式下 `data-trace-*` 属性与 `MutationObserver` 监听，`isInspecting` 对 `documentElement.hasAttribute` 做安全判断）；`served/impls` 加入 `trace`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南加入 trace 条目与能力清单。
  - 新增 `apps/api/tests/relay-magpie-artifacts-trace.test.ts` 2 条：trace 声明与未知能力拒绝；`shows/from/writes/with` 节点求值/序列化、元素 `data-path/data-field` 挂接、`canvas`、`inspecting/onInspect` 与未声明返回 null；同步更新 `relay-magpie-artifacts-mcp.test.ts` 指南断言。
- **验证读数**：隔离 Vitest 全部相关测试文件 **23 个 81/81 通过**（含新增 trace 2 条）；隔离 TypeScript `[api] TOTAL_DIAGS 32 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本批补齐 `trace` 的声明式追踪运行时；上游跨库 `claude.places` 符号绑定由宿主/页面自行提供，本仓只按同口径读取 `window[Symbol.for("claude.places")]`。无 Web/RN 管理页改动、无真实浏览器截图（需真实页面开检查模式验收）；`session`、`endpoints`、`server`、`call`、`desktop`、`room.sendToClaudeSession`、设备权限 shim 仍留后续批次；未写生产库、未外发网络。

### 第 357 批（2026-12-23）：Artifacts endpoints 声明式 OpenAPI 与沙箱处理器

- **缺口与目标**：上游 `endpoints` 允许制品声明 OpenAPI `paths` 与可选 `entry`，由页面 `window.claude.use("endpoints").fetch(path, init)` 调 `POST /a/<id>/_api/endpoints`，服务端在隔离沙箱（15s、1 MiB 脚本、32 MiB 目标堆、db 绑定）执行处理器并返回 `{status, headers, body}`；同时提供 MCP `artifact_endpoints` 的 `get_endpoints`/`call_endpoint`/`run_script`。我方此前无该能力。本批复用既有 `artifactData`、`openArtifactFile`、`readArtifact` 与运行时调用分发，不新增存储或第二条数据通道。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-endpoints-config.ts`（无依赖配置模块）：`endpoints` 声明校验（最多 200 条路径、模板路径、entry 相对路径与 `_api/`/`..` 拒绝）与 OpenAPI 路径匹配/参数提取，发布校验与服务端共用一份判据，避免循环引用。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-endpoints.ts`：`invokeArtifactEndpoint` 校验方法/路径/query（≤32 项、≤16 KiB）/body（GET 无 body、JSON ≤64 KiB），查找 `entry` 或 `_endpoints.js`/`endpoints.js`/`server/endpoints.js`/`api/endpoints.js` 处理器，在 `node:vm` 独立上下文（禁用字符串代码生成、15s 超时、脚本 ≤1 MiB、日志 ≤32 KiB）执行，仅暴露 `console` 与异步 `db.get/set/update/delete/query`（复用 `artifactData`），支持默认导出函数 / `{fetch}` / 方法映射；响应规范化并过滤非法/`Set-Cookie` 响应头；另提供 `runEndpointScript`。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 增加 `endpoints` 并接入声明校验。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：新增 `handleEndpoints`（页面令牌 + 声明 `endpoints` 校验），在 `/a/:ref/_api/:call` 分发 `endpoints`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `endpoints` 运行时实现（`openapi()` 深冻结规格、`fetch(path,{method,query,body,signal})` 路径/方法/query/body 校验、声明路径匹配、`Response` 包装与错误码 `invalid_request/cancelled/upstream_error/tool_error`）；`served/impls` 加入 `endpoints`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南补 endpoints 条目与能力清单；新增第九个工具 `artifact_endpoints`（`get_endpoints` / `call_endpoint` / `run_script`）。
  - 新增 `apps/api/tests/relay-magpie-artifacts-endpoints.test.ts` 2 条：声明校验与运行时 openapi/fetch/参数校验；HTTP 集成 db 读写、路径参数、状态/响应头（剥离 Set-Cookie）、缺失文档、未声明方法、无声明制品、处理器抛错、自定义 entry 与 MCP 三动作；同步更新 `relay-magpie-artifacts-mcp.test.ts` 九工具与指南断言。
- **验证读数**：隔离 Vitest 全部相关测试文件 **24 个 83/83 通过**（含新增 endpoints 2 条）；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`（本次改动零新增诊断）；Prettier 通过。
- **边界说明**：处理器使用 `node:vm` 上下文隔离 + 15 秒超时 + 脚本/日志上限，但不是独立 V8 进程强隔离（本机 owner 本地制品代码，与上游纯 Go moejs 的 32 MiB 硬堆上限有差异，如需硬堆限制后续可迁 worker/独立进程）；无 Web/RN 管理页改动、无真实浏览器截图（需真实页面调 endpoints 验收）；`session`、`server`、`call`、`desktop`、`room.sendToClaudeSession`、设备权限 shim 仍留后续批次；未写生产库、未外发网络。

### 第 358 批（2026-12-23）：Artifacts server 本地优先同步引擎

- **缺口与目标**：上游 `server` 能力提供 local-first 同步引擎：`<artifact>/server.json` 保存 journal（最多 5000 条 / 4 MiB）、state、computed 投影、协作文本与作用域文件，支持离线未发队列、操作幂等、`_server.js` reducer 与 SSE seq 通知；页面 `window.claude.use("server")` 暴露 `sync/state/journal/unsent/computed/text/files`。我方此前无该能力。本批复用既有 `artifactsDir`、`acquireFileLock`、`cleanArtifactPath`、`readArtifactMeta`、endpoints 的 `readArtifactHandlerSource`/`normalizeHandlerModule`/`runEndpointScript` 沙箱与 runtime API/SSE 分发，不新增存储或第二套运行时。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-server-config.ts`（无依赖声明校验 `scope`/`entry`，复用 endpoints-config 的 `isValidRelativeHandlerPath`）；`relay-magpie-artifacts.ts` 的 `ARTIFACT_CAPABILITIES` 加入 `server` 并接入校验。
  - 新增 `apps/api/src/services/relay-magpie-artifacts-server.ts`：读写 `server.json`，独立 `.server.lock` 串行化（避免 reducer 通过 `__magpieDB` 调 `artifactData` 时与 `.lock` 自锁）；`SyncServerOps` 支持 id 幂等、seq 递增、set/delete/merge/text（Unicode code point splice、单文本 ≤256 KiB）/custom、200 条/次上限、8 MiB 总量配额与「未变小才拒」规则、5000 条/4 MiB journal 裁剪、`_server.js` reducer 与 `compute` 重算（无 reducer/computed 时默认 `count/keys/seq/textCount`）；`PutServerFile`/`DeleteServerFile`（路径清理、text/plain 默认、≤256 KiB）；watch 订阅通知 seq。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：新增 `handleServer`（get/sync/push/file_put/file_delete）并分发 `_api/server`；新增 `serveArtifactServerEvents` SSE（心跳与 seq 推送）；`apps/api/src/routes/magpie-artifacts-page.ts` 注册 `GET /a/:ref/_api/server/events`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `server` 运行时实现（localStorage `magpie.srv.*.unsent` 离线队列、SSE 触发同步、>200 条/900KB 分批、永久拒绝时二分拆批/丢弃单个 op、乐观更新文本与 state、computed/text/journal/unsent 订阅、files put/get/list/delete、`use("server")` 仅在声明时自动初始化）；`served/impls` 加入 `server`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南加入 server 声明格式、调用形状、配额与 reducer 约定。
  - 新增 `apps/api/tests/relay-magpie-artifacts-server.test.ts` 2 条：声明校验、reducer/computed、文本 splice、幂等、sinceSeq、文件与配额/错误码；HTTP API（get/push/file 操作、令牌/能力校验/无效参数）与 SSE seq 通知、页面运行时端到端对接真实 HTTP API；同步更新 `relay-magpie-artifacts-mcp.test.ts` 指南断言。
- **验证读数**：新增 server 测试 2/2 通过；相关 Vitest 25 文件并发跑 84/85（既有 `relay-magpie-artifacts-send.test.ts` 在并发下 1 条时序抖动，单文件重跑 4/4 通过）；隔离 TypeScript `[api] TOTAL_DIAGS 33 MY_DIAGS 0`（本次改动零新增诊断）；Prettier 通过。
- **边界说明**：SSE 与同步锁跨进程仅覆盖本机单实例文件锁；reducer 复用 `node:vm` 沙箱（15s、9 MiB 脚本上限），非独立 V8 进程；无 Web/RN 管理页改动、无真实浏览器截图（需真实页面声明 server 后验收）；`session`、`call`、`desktop`、`room.sendToClaudeSession`、设备权限 shim 仍留后续批次；未写生产库、未外发网络。

### 第 359 批（2026-12-23）：Artifacts session 持久 AI 会话线程

- **缺口与目标**：上游 `session` 能力为每个制品提供持久化 AI 会话线程（`<artifact>/sessions.json`，最多 32 线程、每线程 200 条、单条 64 KiB），支持 `POST /a/<ref>/_api/session`（list/warm/send/stop）与 `GET /a/<ref>/_api/session/events` SSE；`window.claude.use("session").open(thread?).send/warm/onMessages/stop`。本批复用既有发布校验、运行时调用分发、`forwardToChannel` 与 sample 的模型目录/限流/并发队列，不新增模型通道。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-session.ts`：`sessions.json` 持久化与 `.session.lock` 串行化；线程名 ≤64 且禁控制字符、角色/64 KiB 校验、32 线程/200 条上限；`SessionMessages`、`SessionAppend`、`SessionUpdate`（超长截断）、`SessionWatch` 变更通知、运行中会话注册/取消；`sessionHistory` 窗口与 `sessionTurns`；后台 `runSessionTurn` 复用 sample 并发槽位与 `forwardToChannel`（5 分钟超时、Abort 后标 stopped、失败标 error、完成标 done），`sessionModel` 复用 `loadSampleModels`/`chooseSampleModel`。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 加入 `session`，校验 `session.model`（≤200）/`session.system`（≤64 KiB）。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：新增 `handleSession`（list/warm/send/stop，页面令牌+声明校验，send 复用 `allowArtifactSample` 每分钟额度与模型选择并立即返回 user/streaming assistant 消息）；新增 `serveArtifactSessionEvents` SSE（初始快照、变化推送、心跳）。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：注册 `GET /a/:ref/_api/session/events` 并把 `session` 接入 `_api/:call`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `session` 运行时实现（`open(thread?)` 返回 `send/warm/onMessages/stop`，EventSource 订阅 SSE 并在错误时 15s 轮询，无 EventSource/共享态 3s 轮询，线程过滤、深冻结消息副本）；`served/impls` 加入 `session`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南加入 session 条目与能力清单。
  - 新增 `apps/api/tests/relay-magpie-artifacts-session.test.ts` 2 条：声明校验/持久化/线程校验/历史窗口；HTTP + 后台模型轮次（mock forwardToChannel）+ stop 取消 + SSE 实时更新 + 运行时 shim（FakeEventSource 过滤/发送/停止）；同步更新 `relay-magpie-artifacts-mcp.test.ts` 指南断言。
- **验证读数**：隔离 Vitest 全部相关测试文件 **26 个 87/87 通过**（含新增 session 2 条）；隔离 TypeScript `[api] TOTAL_DIAGS 34 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：非流式模型回答（统一 forwardToChannel `stream:false` 完成后一次写入消息，不逐 token 推送中间文本）；会话队列在后台复用 `acquireArtifactSampleSlot` 等待，send 请求本身立即返回；无 Web/RN 管理页改动、无真实浏览器截图（需真实页面声明 session 后验收）；`call`、`desktop`、`room.sendToClaudeSession`、设备权限 shim 仍留后续批次；未写生产库、未外发网络。

### 第 360 批（2026-12-23）：Artifacts room 跟随（followView）与查看器跟随栏

- **缺口与目标**：上游 `room.follow(fn)` 仅在 `capabilities.room.followView === true` 时提供：页面把自己的滚动位置作为 `follow` presence 广播；当看到别的标签在跟随某人时，把当前视口中心的 DOM 路径/纵向比例/滚动比例写进 presence；被跟随者的位置变化经回调通知；用户受信任的滚轮/点击/按键立即停止跟随；查看器外壳有跟随栏显示同房间其他观看者并向页面发送 `room-follow` / `room-follow-stop`。本批复用现有 `Room`/大厅 presence 与外壳消息通道实现，不新建 WebSocket 或第二套房间系统。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`room` 能力新增 `followView` 布尔声明校验（非布尔即 `bad_capabilities`）。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `followPath`/`followFind`（`tag:nth-of-type(n)` 元素路径与反查）、`makeRoomFollow()`（200ms 轮询被跟随 peer、presence 变化回调、按 `fl.at`/`fl.y` 或 `fl.s` 吸顶滚动、连续 11 次目标缺失或对方也进入跟随态/已重新被跟随停止、`isTrusted` 的 `wheel`/`pointerdown`/`keydown` 停止）、`followCmd` 处理外壳下发的 `room-follow`/`room-follow-stop`；`room.follow` 仅在 `room.followView === true` 挂载；`room.followControls()` 在已框入外壳且声明 followView 时返回 `"host"`，否则 `"none"`（撤销/无效令牌时按 `dead` 拒绝）；`sync` 向父窗口发送 `room-peers`（退出跟随或卸载回调时发空列表收起外壳栏），通过 `lobby().presence({follow})` 广播，跟随对象清空时传 `null` 走现有 presence 删除分支。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：新增 `#followBar`（`role=region`、`#pinhover` 旁），显示去重后最多 12 位同房间观看者（名字清洗、颜色仅接受 `#hex`，不注入 HTML）；点击按钮向页面发送 `room-follow`/`room-follow-stop`；消息监听接入 `room-peers`；iframe 重载时清空跟随栏。
  - `apps/api/tests/relay-magpie-artifacts-room.test.ts`：新增 2 条测试：① `room.followView` 类型校验与外壳 HTML 含跟随栏/停止命令；② VM 双 peer 端到端——未声明 `followView` 时 `follow` 不挂载由既有用例覆盖，此处验证 `followControls() === "host"`、非法回调抛 `TypeError`、广播 `follow.doc`、他人开始跟随时写入 `at/y/s`、外壳 `room-follow` 命令选中目标后回调触发并 `scrollIntoView`/`scrollBy`、受信任 `wheel` 立即清掉 `follow.of`、清理消息发送。
- **验证读数**：`relay-magpie-artifacts-room.test.ts` **9/9 通过**；全部相关 Vitest 26 文件并发跑 **88/89**（唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 4/4 通过）；隔离 TypeScript `[api] TOTAL_DIAGS 34 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：路径使用我们自己的 `tag:nth-of-type(n)` 结构，不解析上游可能携带的旧路径（未知路径安全回落为不滚动）；跟随以 200ms 轮询大厅快照，不做逐帧平滑；`room.sendToClaudeSession` 仍为桩（当前页内 Agent 发送走评论 `sendToClaude` 现有通道），`call`、`desktop`、设备权限 shim 仍留后续批次；无真实浏览器截图（需两个真实同房间标签页验收）；未写生产库、未外发网络。

### 第 361 批（2026-12-23）：Artifacts room 页面到查看器 Agent 发送链路

- **缺口与目标**：上游 `room.sendToClaudeSession(data, opts)` 允许页面把结构化结果交给查看器外壳：校验为纯 JSON（深度≤8、对象/数组≤64 项、标识符键并禁止原型污染键、字符串禁控制/不可见字符、数字有限、JSON ≤4096 字节、非空对象），`opts.deliver` 默认 `"stage"` 打开评论输入框预填，`"send"` 由查看器点发送后进入现有评论→Agent 会话线程，`opts.onStatus` 订阅 queued/working/done/failed/cancelled，`attachPresence !== false` 时附带房间 presence；`canSendToClaudeSession()` 返回 `"available" | "no_session" | "unsupported"`。本批复用既有 shell 评论输入框、评论创建/回复 API 与 agent 发送通道（`sendThreadToAgent`），不新建 Agent 通道或第二个 composer。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `roomPost`、`checkRoomSendData`、`roomUtf8Len` 与 `roomSendToClaude`/`roomCanSendToClaude`，替换原桩；严格校验 data/opts/onStatus（最多 32 个状态监听，终态自动移除）、30 秒响应超时、未框入外壳按错误码拒绝；消息监听接入 `room-sent`、`room-can-sent`、`room-send-status`（状态对象冻结，回调异常隔离）；`roomNS.sendToClaudeSession`/`canSendToClaudeSession` 接线。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：新增 `room` 外壳配置、`roomSendFromPage`（无可用 Agent 回 `claude_unavailable`；`attachPresence` 且 presence 非空时把 `{data, presence}` 以 2 空格 JSON 写入输入框；`stage` 直接预填并回 `{to:"pane"}`；`send` 绑定 `composing.room`，用户点发送后回 `{to:"session"|"new"}` 并推送 `working`，失败/取消/改成普通评论回 `consent_required` 或具体错误）、`syncRoomSends` 随线程 run.state 推送 `waiting→queued` 及终态、`sendComment` 增加发送成功/失败回调与 `sendAgent` 接线；消息监听接入 `room-send`/`room-can-send`；仅声明 `room` 未声明 `comments` 时也加载 agent 列表（面板/评论按钮保持隐藏，由 composer 打开时显示）。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：存在 `room` 能力声明时把 `room: true` 传给外壳配置，使无 comments 的 room 页面也能加载 agent 列表。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南补充 `followView`、`sendToClaudeSession`、`canSendToClaudeSession` 语义。
  - `apps/api/tests/relay-magpie-artifacts-room.test.ts`：既有 followView 用例补充外壳 HTML `roomSendFromPage`/`room-can-send`/`S.comments||S.room` 与内联脚本 `new Function` 解析断言；新增 2 条（共 11 条）：① VM 端到端拒绝空对象/原型污染键/控制字符/超 4096 字节/非有限数字/超深对象/非法 opts，合法发送帧带 `source:"magpie-page"`、`deliver:"stage"`、`attachPresence:true` 与 presence，`room-sent` 返回 `to:"session"`，`onStatus` 收到冻结的 `working`，失败响应拒绝为 `claude_unavailable`，`room-can-send` 返回 `available`；② 未框入外壳时 `sendToClaudeSession` 拒绝 `claude_unavailable`、`canSendToClaudeSession()` 返回 `unsupported`。
- **验证读数**：`relay-magpie-artifacts-room.test.ts` **11/11 通过**；全部相关 Vitest 26 文件并发跑 **90/91**（唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 4/4 通过）；隔离 TypeScript `[api] TOTAL_DIAGS 34 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：外壳发送复用现有评论输入框与 `send:true` 评论→Agent 线程通道，不新增独立收件箱；`deliver:"send"` 必须由查看器手动点发送才创建线程（不会绕过用户确认）；`onStatus` 仅消费外壳推来的状态，页面不直接读取线程；无真实浏览器截图（需真实外壳+页面双端验收）；`call`、`desktop`、设备权限 shim、`embed.frames` 仍留后续批次；未写生产库、未外发网络。

### 第 362 批（2026-12-23）：Artifacts 浏览器设备权限 shim（camera/microphone/geolocation/midi/motion/screenshare/speech）

- **缺口与目标**：上游 Artifacts 声明 `camera`、`microphone`、`geolocation`、`midi`、`motion`、`screenshare`、`speech` 时，页面运行时把浏览器设备 API 变成需查看器授权的门禁调用：经现有 `permissions.request(names)` 向查看器外壳申请，外壳按制品持久化每项设备决定、动态在 iframe `allow` 上授予对应 token，并在权限面板列出设备；未授权时 `getUserMedia`/`getDisplayMedia`/`requestMIDIAccess`/语音识别抛出 `NotAllowedError`，定位失败回调 `code:1`，语音派发 `error(not-allowed)+end`，动作/方向传感器 `requestPermission` 返回 `denied`。本批复用现有外壳 `permissions` 通讯、iframe `allow` 配置与权限面板，不引入第二套权限系统或弹窗组件。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：新增导出 `ARTIFACT_DEVICE_CAPABILITIES = ['camera','microphone','geolocation','midi','motion','screenshare','speech'] as const`，并入 `ARTIFACT_CAPABILITIES`（22→29 项），复用现有能力校验。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：读取 `ARTIFACT_DEVICE_CAPABILITIES` 生成声明的 `devices` 列表，仅在非空时传入 `artifactShellHtml` 的 `devices` 配置。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：`ArtifactShellConfig` 新增 `devices?: string[]`；外壳新增 `DEV_CAPS/DEV_NAMES/DEV_ALLOW`、`devKV/devGet/devSet`（localStorage 持久化每制品每设备 `allow|deny|prompt`）、`syncFrameAllow()`（在原有 `allow` 后追加 `camera;microphone;geolocation;midi;display-capture;accelerometer;gyroscope;magnetometer` token）、`devGrantChange()` 在授权变化时同步 allow 并在 60ms 后重载 iframe、`askDeviceConsent(cap)` 用 `window.confirm` 确认并持久化（不新增弹窗组件）；`permSnap()` 暴露 `devices` 状态映射，`permAskAll()` 在 paste 后逐项请求 `S.devices` 中尚为 `prompt` 的设备，`permItems()/permStateOfItem()/permSetItem()` 在权限面板列出并读写设备项，初始化在 `syncFrame()` 前调用 `syncFrameAllow()`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `DEVICE_CAPS`、`permDevList()`、`permDevDeclared()`、`permAnyDevice()`；`permAsksViewer()`/`permStates()`/`permissions.manage().serves.devices` 接入设备声明；新增 `devNotAllowed()`（优先 `DOMException`，否则带 `name="NotAllowedError"` 的 Error）与 `gateDevices(need, proceed)`（全部已授权直接放行，否则经 `permissions.request(need)` 全部 granted 才执行，否则拒绝）；新增 `installDeviceShims()` 包装 `navigator.mediaDevices.getUserMedia/getDisplayMedia`、`navigator.geolocation.getCurrentPosition/watchPosition`（授权后调用原方法，拒绝回调 `{code:1,message:"User denied Geolocation",PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3}`，`watchPosition` 返回递增 id）、`navigator.requestMIDIAccess`、`SpeechRecognition/webkitSpeechRecognition.prototype.start`（拒绝时派发 `error(not-allowed)` 与 `end`）、`devicemotion/deviceorientation/deviceorientationabsolute` 首次监听事件授权（包装 `window.addEventListener`）及 `DeviceMotionEvent/DeviceOrientationEvent.requestPermission`（拒绝返回 `"denied"`）；仅当存在外壳且声明了设备能力时安装，`window.__frameDeviceShim` 防重复安装，直接打开页面保持原 API 不变。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`permissions` 指南补充声明的浏览器设备；新增 `- devices:` 条目说明 7 个设备能力声明、shim 失败形态、外壳持久化/allow token/重载/权限面板、直开标签页拒绝语义。
  - `apps/api/tests/relay-magpie-artifacts-permissions.test.ts`：新增 3 条（3→6 条）：① 设备能力并入 `ARTIFACT_CAPABILITIES`、外壳/运行时关键函数存在、`artifactShellHtml` 输出 `"devices":["camera","microphone"]`、`permissions.state()` 读取设备授权、`permissions.manage().serves.devices` 列出声明设备；② 注入 Fake `mediaDevices/getDisplayMedia/geolocation/requestMIDIAccess/SpeechRecognition/DeviceMotionEvent`，经 `perm-response` 验证 denied→`NotAllowedError` 且不调用原 API、granted 后调用且二次调用走缓存、麦克风/屏幕共享/定位/MIDI/语音识别/动作权限各自门禁（含定位 `code:1`、语音 `error+end`）；③ 直接打开页面（`parent=window`）不安装 shim、`getUserMedia` 原样可用。
- **验证读数**：`relay-magpie-artifacts-permissions.test.ts` **6/6 通过**；全部相关 Vitest **26 文件 94/94 通过**（含 room 11/11、mcp 8/8，未再出现 send 并发抖动）；隔离 TypeScript `[api] TOTAL_DIAGS 34 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`SpeechRecognition` 为页面声明 `speech` 后的原型包装，若浏览器无该构造函数则跳过；`motion` 通过监听器包装做首次授权，拒绝时 `requestPermission` 回 `denied`；外壳设备同意使用 `window.confirm` 与现有评论同意一致，未改成上游分段式弹窗；`allow` 变化通过重建 iframe 使新 token 生效；无真实浏览器截图（需真实相机/麦克风/定位设备在查看器外壳内验收）；`call`、`desktop`、`embed.frames`（声明校验已有，CSP/宿主白名单未接）仍留后续批次；未写生产库、未外发网络。

### 第 363 批（2026-12-23）：Artifacts 全双工语音会话（call）

- **缺口与目标**：上游 Artifacts 声明 `call` 后，页面经 `window.claude.use("call")` 建立全双工语音会话：外壳显示 Voice call 胶囊条（Mute / Hang up），页面语音识别文本经 `call-rpc` 发给外壳，再走 shell-token-only `POST /a/<id>/_api/call` 的 `start/turn/toolResult/config/end`；每制品最多 4 个会话（超限淘汰最老），模型轮次复用现有 sample 限额/队列/免费账号池转发器，工具调用结果回传后续跑，回复文本经现有免费 edge-tts 合成音频由外壳播放。本批复用既有 sample 模型目录/转发器、`aiServiceFetch` 语音合成、外壳 postMessage RPC 与权限校验，不新建第二套模型通道或语音服务。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-call-config.ts`（新增）：唯一真相源 `CALL_VOICES = ['buttery','airy','glassy','rounded']`、`CALL_LANG_RE` 与 `validateCallConfig`（校验 voice/language/model/canShare 类型与白名单），供声明校验与运行态复用。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 加入 `call`（29→30 项），`validateCapabilities` 的 `call` 分支调用 `validateCallConfig`，格式错误映射 `bad_capabilities`。
  - `apps/api/src/services/relay-magpie-artifacts-call.ts`（新增）：会话状态机（`CALL_MAX_SESSIONS=4`、prompt/工具/文本/帧/历史/音频文本尺寸上限与错误码 `ArtifactCallError`）；`startCall` 支持 `opening` 字符串直出招呼或 `opening:true` 调模型，`turnCall`、`toolResultCall`（等待全部 pendingTools）、`configCall`（language/voice/speed）、`endCall`；`modelTurn` 复用 `allowArtifactSample`/`acquireArtifactSampleSlot`/`loadSampleModels`/`chooseSampleModel`/`forwardToChannel`，历史按 64K 字符从后往前裁剪且最多保留最新 2 张图，工具转 OpenAI function 格式；`synthesize` 复用 `aiServiceFetch(null,'/api/voice/tts')` 与现有 `edgeVoiceFor`/`plainOfArtifactMarkdown`，音频文本截 2000 字符、TTS 失败静默不影响文本。
  - `apps/api/src/services/relay-magpie-artifacts-call-api.ts`（新增）：`handleArtifactCall` 校验 loopback、引用解析/元数据、12 MiB 请求体、shell token 与版本声明 `call`（未声明 403），按 `op` 分发并统一 `{error:{code,message}}` 错误响应；`relay-magpie-artifacts-runtime-api.ts` 在 `handleArtifactRuntimePost` 增加 `call === 'call'` 路由。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `voiceCall` 命名空间（start/end/active/state/onState/share/interrupt/mute/holdTurn/endTurn/type/note/setLanguage/setVoice/setSpeed/canShare/onUser/onReply/onReplyText/onWord/onRecord/onError/onSwitch/onClosing/onShare/onEnd），`served.call` 仅在外壳内且声明 `call` 时可用，`impls.call` 挂接；`onWindowMessage` 接入 `call-done`/`call-ev`（state/unshared/look/tool 等事件）；工具执行带 AbortSignal 与超时控制。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：外壳配置新增 `call?: boolean`，新增 `#callBar` 胶囊条、`callAPI`（带 `t`/`version` 调 `POST /a/<id>/_api/call`）、`emitCallEv`、`deliverCallReply`（有 `audioBase64` 播放并按 speed 调 playbackRate，播完或失败回 listening）、`endCallSess`、`handleCallRPC`（start/end/interrupt/mute/holdTurn/endTurn/canShare/share/frame/type/note/toolResult/setLanguage/setVoice/setSpeed/default），Mute/Hang up 按钮与消息监听接入；`magpie-artifacts-page.ts` 计算 `hasCall` 传外壳配置；`relay-magpie-artifacts-mcp.ts` 指南加入 `call` 能力说明。
  - `apps/api/tests/relay-magpie-artifacts-call.test.ts`（新增 2 条）：① 声明校验（非法 voice/类型→`bad_capabilities`）、HTTP 错误分支（无 token/未声明/空 prompt/bad op）、start 返回 callId/canShare/audio/opening、turn 走上游转发并带 system prompt/maxTokens/tools、tool_calls→toolResult 带 `role:tool`/`tool_call_id`、config 成功/非法、end 后 turn 404；② 外壳 GET 含 `#callBar`、`artifactShellHtml({call:true})` 含 `"call":true`、`ARTIFACT_SHELL_JS` 含 `handleCallRPC`/`call-rpc` 且可被 `new Function` 解析，VM 运行 runtime 验证空 prompt/超长拒绝、onState/onReply、active/state/type/share/end，以及直开页面（`parent===window`）`claude.use('call')` 为 null。
- **验证读数**：`relay-magpie-artifacts-call.test.ts` **2/2 通过**；全部相关 Vitest **27 文件 96/96 通过**（含 mcp 9 条、permissions 6 条、room 11 条；send 并发时序抖动单文件重跑 4/4 通过）；隔离 TypeScript `[api] TOTAL_DIAGS 35 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`call` 仅在查看器外壳内可用，直开页面返回 null；外壳 `share("screen"|"camera")` 复用浏览器 `getDisplayMedia`/`getUserMedia`，未声明设备权限时仍受浏览器自身授权约束；音频合成依赖现有免费 edge-tts，失败时仅回文本不中断会话；`CALL_LANG_RE`/`model≤200` 比上游略严格；`embed` 声明校验与上游不一致（上游 `frames` 为布尔、pins≤32 且需 uuid/id 与安全相对路径、支持 `child` 透传）列为下一批；`desktop` 原生桌面桥、真实浏览器截图验收仍留后续批次；未写生产库、未外发网络。

### 第 364 批（2026-12-23）：Artifacts embed 声明校验对齐上游

- **缺口与目标**：第 354 批接入 embed 时声明校验与上游 `internal/artifact/caps.go` 不一致：上游 `EmbedConfig` 为 `pins`（最多 32 条，每条需非空 `uuid` 或 `id`，`path` 为安全相对路径：非空、不含 `..`、不以 `/` 开头、不含反斜杠，可选 `module` 布尔）、`frames` 为布尔、`child` 原样透传；我方此前接受 `frames` 字符串数组且 pins≤100 仅检查 path，会放行上游拒绝的声明、拒绝上游合法声明。本批按上游规则收紧并对齐。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`validateCapabilities` 的 `embed` 分支改为上游同口径：pins 仅接受数组且 ≤32（`null` 视为未声明）、逐项校验对象/`uuid`或`id`非空/`uuid`/`id`/`module` 类型/`path` 安全相对路径；`frames` 仅接受布尔（`null` 视为未声明）；`child` 不校验、原样保存。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：embed 指南改为 `{}`/`{"frames": true}`/`pins` 示例与 32 条上限、uuid/id、安全相对路径、module、child 透传说明。
  - `apps/api/tests/relay-magpie-artifacts-embed.test.ts`：合法样例改为上游形态（uuid/id 相对路径 pins、`frames:true`、`child` 透传）；新增 10 组非法声明（空 path、绝对路径、`..`、反斜杠、缺 uuid/id、uuid 非字符串、33 条 pins、frames 数组/数字/字符串）均判 `bad_capabilities`；运行时测试 pin 改用相对路径 `_dep/pin1/`。
- **验证读数**：`relay-magpie-artifacts-embed.test.ts` **3/3 通过**；全部相关 Vitest **27 文件 96/96 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 35 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`child` 按上游原样保存不解析、不参与当前运行时渲染；`frames` 布尔仅做声明校验，尚未按该布尔限制运行时 iframe 嵌套（上游 runtime 同样未读取该字段）；`desktop` 原生桌面桥、真实浏览器截图验收仍留后续批次；未写生产库、未外发网络。

### 第 365 批（2026-12-23）：Artifacts ui 原生查看器控件能力 + 能力名对齐（self/notifications）

- **缺口与目标**：上游 `internal/artifact/caps.go` 的 `capabilityNames`/`ServedCaps` 包含 `ui`、`self`、`notifications`：`ui` 提供 `window.claude.use("ui")` 的 `share/comment/people` 控制器与 `composer` 输入框，并通过外壳 `ui-hello`/`ui-state`/`ui-action` 同步查看器状态，声明后还注册 `<claude-share>`/`<claude-comment>`/`<claude-people>`/`<claude-header>`/`<claude-composer>` 自定义元素；`self` 是 `artifact` 的别名；`notifications` 可声明但上游不提供服务（解析为 null）。我方此前拒绝这 3 个能力名，且没有独立 `ui` 能力（只有 reviews 的 `comments.ui` 自定义锚点协议）。本批复用现有外壳评论面板/评论模式/外壳消息通道与 `session`/`comments` 发送能力，不新增第二套评论 UI。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 加入 `self`、`ui`、`notifications`；`ui` 声明校验 `composer` 必须为布尔（null 按 Go 反序列化语义视为未声明）。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `ui` 命名空间（`share/comment/people` 返回 `{set, release}` 控制器，`composer({in?, change?, about?})` 返回 `{set, release}`）；实现 `ui-hello` 一次性握手、`ui-state` 状态分发与 `ui-action` 回传；`people` 在声明 `room` 时合并大厅 peers；`composer` 复用 `session.open().send()` 或 `comments.sendToClaude()`；声明 `ui` 且在外壳内时注册 5 个 `claude-*` 自定义元素；`served.ui` 与 `impls.ui` 接线，直开页面或未声明解析 null。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：消息监听接入 `ui-hello`（置位并回 `ui-state`）与 `ui-action`（`comment` 控制评论面板/评论模式、`share` 复制当前链接并提示 `Link copied`）；新增 `uiBuildState()` 汇总分享、评论面板/未解决数量/toggle、成员默认状态；`sendUIState()` 在面板切换、评论模式切换、打开/关闭输入框、加载线程等状态变化时推送。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力指南加入 `ui` 条目与 `notifications` 未服务说明，能力清单更新为 `session, call and ui`。
  - `apps/api/tests/relay-magpie-artifacts-uicontrol.test.ts`（新增 3 条）：① 声明 `ui/self/notifications` 通过、`ui.composer` 非布尔拒绝，外壳页含 `ui-hello`/`ui-action` 且脚本可解析；② VM 验证 `ui-hello` 握手、5 个自定义元素注册、非法 opts 拒绝、`ui-state` 驱动回调并去重、`set({open})` 发出 `ui-action`、`release` 停止通知、`composer` 初态/隐藏/release 回 null；③ 未声明与直开页面 `claude.use("ui")` 为 null。
- **验证读数**：`relay-magpie-artifacts-uicontrol.test.ts` **3/3 通过**；全部相关 Vitest **28 文件 99/99 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 35 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：外壳 `share` 只复制当前页面链接（无上游独立分享抽屉）；`people` 外壳默认 1 人，声明 `room` 时由运行时按大厅 peers 合并；`notifications` 仅接受声明并解析 null（上游 ServedCaps 同样不服务）；`desktop` 原生桌面桥仍未实现，真实浏览器截图验收仍留后续批次；未写生产库、未外发网络。

### 第 366 批（2026-12-23）：Artifacts desktop 原生桌面桥（三层权限 default/app/full）

- **缺口与目标**：上游 Artifacts 声明 `desktop` 后，`window.claude.use("desktop")` 暴露 `fs/os/shell/window/notification/screen/globalShortcut/Menu/app.dock/tray/childProcess/pty/install/permissions` 原生桌面桥，并按 `desktop_perms.json` 持久化三层权限：default（appdata 内文件、窗口状态、系统信息、通知、菜单/托盘/安装状态）、app（项目目录文件、`shell.openPath`/`showItemInFolder`/`trashItem`、`globalShortcut`，项目目录内禁止 `.git` 与写隐藏文件）、full（任意路径、`childProcess`、`pty`）；只有本机回环 Host 的查看器外壳可用，未达层级返回 `EPERM`，收回 Full 或关页 1 分钟后结束子进程。本批复用现有 Artifacts 元数据/目录、外壳令牌校验与 `postMessage` RPC 通道，不另起桌面壳或第二套权限系统。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-desktop.ts`（新增）：唯一真相源实现 `DesktopTier`/`DesktopConfig` 校验（title/width/height/permissions，宽高整数且 0..7680 / 0..4320）、`readDesktopTier`/`writeDesktopTier`（`desktop_perms.json` 原子写并带 `viewer:true`，无该标记按默认重问）、`desktopAppDataDir`、`requiredDesktopTier`/`desktopTierAllows`、路径解析与防符号链接逃逸（统一 `realpathSync.native` 解析 8.3 短名，`withinDir`/`relInDir`/`resolveDeepestSymlink`，拒绝 `.git`、写隐藏文件、断链）、appdata 512 MiB / 20,000 文件配额缓存、Windows 保留名/非法字符检查；实现 fs（readFile/writeFile/appendFile/readdir/stat/lstat/exists/mkdir/rm/rmdir/rename/copyFile/realpath，读 64 MiB、复制 512 MiB）、os（platform/arch/info，app 层起才返回主机/用户信息）、shell（openPath 白名单扩展名、showItemInFolder、回收站 trashItem）、window（内存状态控制器、选项/边界清洗、拖动区）、notification、screen（无原生桥时 1440x900 主屏兜底）、globalShortcut（每页 128 条）、Menu/app.dock/tray/install 状态控制器、childProcess（exec 30s/最大 120s、输出各 8 MiB 截断、spawn/stdin/write/end/kill）、pty（无原生 pty 时管道回退 `nativePty:false`，resize 空操作）、每制品最多 64 个进程、进程树终止（Windows `taskkill /T /F`，POSIX 进程组）与 5s 看门狗（非 full 或无人订阅 60s 即终止）；`subscribeDesktopEvents`/`resetArtifactDesktopState` 供 SSE 与测试使用。
  - `apps/api/src/services/relay-magpie-artifacts-desktop-api.ts`（新增）：`handleArtifactDesktop`（`POST /a/<ref>/_api/desktop`，4 MiB 请求体、本机回环 Host、shell token、版本声明 desktop；tier 只允许单独字段设置并调用 `desktopStateHeld`；permissions.state/request 仅查看器可改档；未达层级 403 EPERM；模块结果统一 `{ok,value}`/`{ok:false,error}`）；`serveArtifactDesktopEvents`（`GET /a/<ref>/_api/desktop/events` SSE，shell token 查询参数、`: ok` 起始与 15s 心跳、断开关闭时清理订阅）；`relay-magpie-artifacts-runtime-api.ts` 增加 `desktop` 路由分发，`magpie-artifacts-page.ts` 注册事件路由并向外壳配置传递 `desktop:true`。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ARTIFACT_CAPABILITIES` 加入 `desktop`，声明校验调用 `validateDesktopConfig` 并映射 `bad_capabilities`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增 `desktop` 命名空间（对齐上游：`dErr` 错误带 code 前缀、`desktop-rpc`/`desktop-done` 与 `desktop-ev` 消息处理、`fs/os/shell/window/notification/screen/globalShortcut/Menu/app.dock/tray/childProcess/pty/install/permissions` 全部方法、childProcess/pty 句柄事件队列与 stdout/stderr/stdin/exit/kill、菜单/托盘回调打包、app-region 拖动区域 MutationObserver 收集）；`desktopServed` 仅在外壳内声明 desktop 时为真，设置 `window.__claudeDesktop`/`window.claudeArtifacts`，`impls.desktop` 与 `served.desktop` 接线，直开或未声明 `claude.use("desktop")` 为 null；`permAsksViewer()`/`permissions.manage().serves.desktop` 接入桌面权限。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：外壳配置新增 `desktop?: boolean`；新增 `#dtier` 授权询问弹层（400ms 防误触、`askDesktopTier`/`askDesktopInstall` 向查看器确认后才发 `tier` 或 `install.request`）、`desktopPost`/`desktopAPI`/`setDesktopTier`、`ensureDesktopEvents`（EventSource 把 `desktop-ev` 转给页面）、`handleDesktopRPC`（permissions.request 拦截到查看器、其余转发，并统一回 `desktop-done`）；权限面板在 `S.desktop` 时显示 Desktop access 的 Default/App/Full 三档，Full 二次确认，打开面板时刷新当前档位；消息监听接入 `desktop-rpc`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：能力清单加入 `desktop`，新增 `- desktop:` 指南条目（方法清单、三层权限、EPERM 文案、进程生命周期、仅本机回环可用、直开/远程为 null）。
  - `apps/api/tests/relay-magpie-artifacts-desktop.test.ts`（新增 4 条）：① 声明校验合法/非法、能力清单、外壳页含 `dtier` 与 `"desktop":true`、外壳/运行时脚本 `new Function` 可解析；② HTTP 端到端验证错误 token/非回环 Host/未声明 403、default 层 fs 读写/目录/重命名/复制/base64/越界 EPERM、项目路径需 App（EPERM App Access）、tier 只能单独发送、App 层项目读写/`.git`/写隐藏拒绝/readdir 过滤/快捷键允许/子进程与 pty 403、Full 层任意路径/exec 输出/spawn+kill、降回 default 后快捷键与进程权限收回、window/screen/install 状态、未知模块 400；③ VM 验证 runtime 经 shell RPC 暴露 `claude.use("desktop")`（os.platform/fs.readFile/permissions.request EPERM）并设置 `__claudeDesktop`，直开页面解析 null；④ 直接调用 PTY 路径验证 `nativePty:false`、`data`/`exit` 事件与状态重置清理；`relay-magpie-artifacts-mcp.test.ts` 同步能力清单字符串并补 desktop 指南断言。
- **验证读数**：`relay-magpie-artifacts-desktop.test.ts` **4/4 通过**；`relay-magpie-artifacts-mcp.test.ts` **8/8 通过**；全部相关 Vitest 并发跑 **29 文件 102/103**（唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 4/4 通过）；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：宿主侧无可用的 Electron/Tauri 原生窗口桥，window/Menu/tray/globalShortcut/screen/notification 使用与上游 headless 相同的内存状态/兜底实现（快捷键注册成功但无原生全局热键回调，PTY 管道回退无伪终端控制，`trashItem` 依赖系统回收站命令可用）；生产公网域名为非回环 Host，desktop 桥仅对本机 `localhost/127.0.0.1/::1` 的查看器外壳开放（与上游「仅运行 magpie 的电脑本机浏览器可用」一致）；未验证真实浏览器截图与生产部署；`embed.frames` 运行时限制、真实页面/真机截图验收仍留后续批次；未写生产库、未外发网络。

### 第 367 批（2026-12-23）：Artifacts claude.hot 热更新状态交接与外壳热重载

- **缺口与目标**：上游 `runtime.js` 启动时定义非枚举、不可写 `window.claude.hot`，支持跨版本热更新状态交接：页面用 `hot.snapshot(fn)` 保存可 JSON 克隆状态（上限 256 KiB）、`hot.ready(fn)` 恢复后回调、`hot.accept(u)` 决定 `adopt/defer/restart`、`hot.restart()` 主动请求；外壳升级版本时不再直接 `location.reload()`，而是通过 `hot-snapshot`/`hot-snapshotted`/`hot-restore`/`hot-update`/`hot-verdict`/`hot-restart` 完成滚动位置、焦点与选区交接。我方此前只做普通刷新，会丢失页面未保存状态；本批复用 Artifacts 现有外壳 frame 重载、消息通道与版本查询，不新建第二套刷新机制。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：新增秘密输入判定（password/hidden/file 与 `cc-`/`one-time-code`/`current-password`/`new-password`/autofill 不捕获焦点）、元素锚点路径 `hotPathOf`、`captureScrollFocus`/`restoreScrollFocus`（等待 DOMContentLoaded/requestAnimationFrame 恢复滚动、焦点与选框）、`handleHotSnapshot`（无 snapshot→`empty`、JSON 循环/非字符串→`unclonable`、UTF-8 超过 262144 字节→`oversize`、超时默认 800ms 可被外壳覆盖到最高 10s→`snapshot_timeout`、异常→`snapshot_error`；上一次 snapshot 触发 `hot.signal` abort）、`handleHotUpdate`（冻结更新对象，`adopt` 在 `required!=="none"` 时升级为 restart，`defer`/`restart` 返回 `{restart:true}`，异常/超时/未选择→`restart`，`applied`/`deferred` 回传 `hot-verdict`）、`claude.hot` 冻结对象与恢复回调；窗口消息接入 `hi`/`hot-snapshot`/`hot-update`/`hot-restore`；`claudeObj.hot` 以 `enumerable:false,writable:false,configurable:false` 定义；按上游持有版本变量 `version` 并供发布更新。另补齐 `follows`：声明 `artifact`/`self` 且非 pinned、版本 >0 的页面启动即连接版本事件流 `/_api/events?...&v=当前版本`，`hello` 消息携带 `follows`，SSE 版本事件按现有逻辑刷新页面；声明页同时注入 `artifact-sync,artifact-local{display:contents}` 样式。
  - `apps/api/src/services/relay-magpie-artifacts-shell.ts`：新增当前展示版本 `shown`、`pageThere`、`pageFollows`、`hotGen`/`hotPending`/`hotWait`；全部写请求（mcpPost、评论创建/发送、听写、TTS、call、desktop、版本按钮）改用 `shown` 作为页面版本；`reloadFrame` 重插 frame，`scheduleFrameReload` 改为 60ms 后调 `hotReload(shown,false,shown)`；`hotReload(newVer,hard,prevVer)` 900ms 快照看门狗，收到 `hot-snapshotted` 后保存 `hotPending`（gen/from/data/scroll/focus）再重载，frame `load` 后发 `hi`，收到 `hello` 时消费 `hotPending` 发 `hot-restore`；收到 `hot-restart` 立即重载；版本列表 `load()` 与 SSE 版本事件更新 `latest/shown`，当 `pageFollows` 为真时交页面自行跟随刷新，避免与外壳热重载竞态。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：指南首段补充 `window.claude` 的 `claude.hot` 热更新状态交接说明（snapshot/ready/accept/restart、data、滚动/焦点恢复）。
  - `apps/api/tests/relay-magpie-artifacts-hotreload.test.ts`（新增 4 条）：① 静态接线与脚本语法校验（非枚举 `claude.hot`、协议消息、`pageFollows`、外壳无 `location.reload()`、`new Function` 解析）；② VM 验证 `hi`→`hello`、`hot-restore` 恢复 data/from/gen/signal/ready/滚动/焦点/选框、`hot-snapshot` 输出、`hot.accept` 的 adopt/required/defer/restart/异常 verdict、`hot.restart`；③ 边界验证 empty/noAccept/snapshot_error/unclonable/oversize/snapshot_timeout/密码输入不捕获焦点；④ 自跟进页面（artifact 能力且非 pinned、版本>0）启动即保持版本 SSE 连接并上报 `follows:true`，pinned 或 version=0 不连接。
- **验证读数**：`relay-magpie-artifacts-hotreload.test.ts` **4/4 通过**；全部 Artifacts 相关 Vitest **29 文件 102/102 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：热更新依赖页面实现 `claude.hot.snapshot`；没有 snapshot 时仍重载但只交接滚动/焦点；外层 `location.hash` 不转发到 frame（沿用外壳固定 `#magpie-page`）；`pageFollows` 页面自行刷新时外壳不代刷，若页面无监听则需用户手动刷新（与上游语义一致）；真实浏览器截图验收、`/a/_libs/*` 离线库与生产部署仍留后续批次；未写生产库、未外发网络。

### 第 368 批（2026-12-23）：Artifacts `/a/_libs/*` 离线捆绑库与字体

- **缺口与目标**：上游 `internal/artifact/libs.go` + `internal/gateway/artifacts_libs.go` 在 `/a/_libs/{name}` 提供零外网依赖的离线库与字体：Chart.js 4.5.0、Grid.js 5.0.2（含 `grid.css`）、Mermaid 11.17.2、带安全补丁的 Marked 15.0.12、`fonts.css` 与 Inter/DM Sans/Space Grotesk 字体，并支持 `manifest.json` 清单及 `<artifactsDir>/_libs/` 本地覆盖。我方此前完全没有 `/a/_libs/*`，制品页只能用外链 CDN 或无法渲染图表/Mermaid/Markdown；本批复用现有 Artifacts 存储根 `artifactsDir()`、页面路由与沙箱 CSP，不另起静态服务。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-libs.ts`（新增）：唯一真相源实现 `ARTIFACT_LIBS_PATH`、`ArtifactLibEntry`、`cleanArtifactLibName`（拒绝空/超 128/`/`/`\`/`:`/NUL/点开头/manifest 特例）、`artifactLibContentType`、`artifactLibManifest`（捆绑资产优先读取并解压缓存，本地 `_libs` 覆盖合并、保留原 version/global/description、按名称字节序排序）、`readArtifactLib`（`manifest.json` 动态生成；本地文件 ≤ `ARTIFACT_MAX_PAGE` 优先且 no-store，超限回落捆绑；捆绑资产缓存并返回 bundled=true；marked.js 追加 `third-party/marked_safe.js`）、`bundledArtifactLibNames`。本地覆盖读取不依赖 mine（与上游一致），mine 仅决定清单是否列出本地文件名。
  - `apps/api/src/services/relay-magpie-artifacts-libs/`（新增资产）：捆绑 `chart.js.gz`、`grid.js.gz`、`grid.css.gz`、`mermaid.js.gz`、`marked.js.gz`、`fonts.css`、`inter.woff2`、`dm-sans.woff2`、`space-grotesk.woff2`，并附 `third-party/marked_safe.js` 与 `third-party/THIRD_PARTY_LICENSES.txt`（保留第三方许可声明）。
  - `apps/api/src/routes/magpie-artifacts-page.ts`：新增 `GET /a/_libs/:name`（`serveArtifactLib`），守卫要求回环 Host（`localhost/127.0.0.1/::1`）且请求来源为回环地址，否则 403；统一加沙箱 CSP（沿用制品页 `ARTIFACT_PAGE_CSP`，无 `allow-same-origin`）、`nosniff`、`no-referrer`、`ACAO:*`；捆绑资产 `public, max-age=3600`，本地覆盖与 manifest `no-store`；`Origin` 存在（如沙箱 `null`）时清单隐藏本地覆盖文件名，无 Origin 的本机程序可见本地文件；404 返回纯文本并保留安全头。
  - `apps/api/scripts/copy-assets.mjs`：构建后递归复制 `src/services/relay-magpie-artifacts-libs` 到 `dist/services/relay-magpie-artifacts-libs`，保证编译产物能读取捆绑资产。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：指南首段补充离线库/字体与 manifest 清单说明。
  - `apps/api/tests/relay-magpie-artifacts-libs.test.ts`（新增 4 条）：① 9 个捆绑库/字体的版本、大小下限、Content-Type、标记、marked.js 末尾安全补丁、第三方许可与 copy-assets 接线；② 库名校验、Content-Type 映射、manifest 结构、缺失路径拒绝；③ HTTP 守卫（非回环 Host/非回环来源 403）、沙箱头、CORS、缓存策略、Origin=null 清单隐藏本地文件、无 Origin 清单显示本地文件、本地 manifest 不劫持、路径穿越拒绝、404；④ 本地覆盖优先（no-store/version 保留）、超 `ARTIFACT_MAX_PAGE` 回落捆绑资产、本地 manifest.json 忽略。
- **验证读数**：`relay-magpie-artifacts-libs.test.ts` **4/4 通过**；全部 Artifacts 相关 Vitest 30 文件并发 **29 文件 104/106**，唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：无局域网 `keyedFrom` 密钥体系，非回环来源统一 403（与现有 runtime API 本机限定一致），生产公网域名不会开放本机覆盖文件；本地覆盖超过 16 MiB 回落捆绑资产；`THIRD_PARTY_LICENSES.txt` 与 `marked_safe.js` 放在 `third-party/` 子目录且不进入 `/a/_libs/` 可请求清单；真实浏览器截图验收、内置 Artifact 类型/模板与生产部署仍留后续批次；未写生产库、未外发网络。

### 第 369 批（2026-12-23）：Artifacts `artifact.search` 页面检索与 `artifact` 声明校验

- **缺口与目标**：上游 `internal/artifact/caps.go` 的 `ArtifactConfig`/`ArtifactSearch` 支持声明 `{"artifact": {"search": true}}`（或 `self`）开放页面内 `artifact.search(query, {type?, cursor?})`，经 `POST /a/<id>/_api/search` 分页搜索本机制品（标题/描述/id 不区分大小写匹配，每页 20 条）；我方运行时原本没有 `artifact.search`，能力声明也未校验 `publish`/`search`/`kind`。本批复用现有 `publishArtifact` 能力校验、`openRuntime` 令牌/回环守卫、`listArtifactMetas` 列表与运行时 `post()` 通道，不新增第二套存储或搜索索引。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`validateCapabilities` 新增 `artifact`/`self` 校验：`publish`/`search` 只能为布尔，`kind` 为非控制字符且不超过 64 字符的字符串，非法报 `bad_capabilities`（保留上游 `{}` / `{"publish": false}` / `{"search": true}` 语义）。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`maySearch` 由 `artifact`/`self` 声明 `search: true` 计算；仅当 `maySearch` 时给 `claude.use("artifact")` 挂 `search(query, opts)`：参数非字符串或 query 超 100 字符返回 `{entries: []}`；支持 `type`/`cursor` 透传，网络/接口失败按上游回退为空结果（带 cursor 时原样回传 cursor）；成功结果逐条筛掉无 id 项、规范化 `{id,title,type}` 并冻结结果/条目/返回对象；未声明时 `search` 属性不存在。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：新增 `POST /a/<ref>/_api/search`，走 `openRuntime(..., ['artifact','self'])` 与令牌校验，未声明 `search:true` 返回 403 `not_granted`；按上游语义用 UTF-8 字节数判断 100 字符上限，遍历 `listArtifactMetas()` 对 title/description/id 做小写包含匹配，按 20 条分页并输出 `{entries:[{id,title,type:null}], cursor?}`，`type` 参数接受但不参与过滤（与上游一致），cursor 按十进制有符号整数解析并对非法/越界回退为 0；响应带 CORS、no-store、nosniff 头。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：指南 `artifact` 条目补充 `search:true` 声明、`search(query,{type?,cursor?})` 用法、分页与接口路径。
  - `apps/api/tests/relay-magpie-artifacts-search.test.ts`（新增 3 条）：① 能力声明合法/非法（publish/search 非布尔、kind 超长/换行）；② HTTP 端到端：标题/描述/id 检索、20 条分页与 cursor、非法/越界/带符号 cursor、query 100 字节上限（含中文）、type 透传忽略、`self` 声明可用、未声明 403、错令牌 403；③ VM 运行时：未声明无 `search`、声明后请求体/冻结结果/无效项过滤、超长/非字符串参数不请求、失败回退带 cursor 或无 cursor。
- **验证读数**：`relay-magpie-artifacts-search.test.ts` **3/3 通过**；全部 Artifacts 相关 Vitest 32 文件并发 **31 文件 113/114**（唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 **4/4 通过**）；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`type` 字段按上游现状固定输出 null 且不做类型过滤；分页基于当前 `listArtifactMetas()` 顺序，非快照分页；跨会话/跨电脑搜索仍只限本机制品库（与上游“on this computer”一致）；真实浏览器截图验收、内置 Artifact 类型/模板与生产部署仍留后续批次；未写生产库、未外发网络。

### 第 370 批（2026-12-23）：Artifacts 内置类型生态与 7 套离线启动模板

- **缺口与目标**：上游 `internal/artifact/types.go` 与 `internal/gateway/artifacts_mcp.go` 提供 7 个内置 Artifact 类型（docs/slides/design/sheets/data/whiteboard/3d）：每个类型含 icon、推荐能力、离线库/字体清单、设计约定与离线交互启动 HTML；`publish_artifact` 传 `type` 可为新制品落推荐能力、默认标题/描述/icon 与起始页面，`artifact_guide` 支持 `type`/`"types"`/`"all"` 查看类型清单。我方此前没有类型生态与模板，用户要演示文稿、表格、白板等只能从空白 HTML 起步；本批复用现有 `publishArtifact` 存储/能力校验/icon 元数据、`artifact_guide` 指南分发与 `/a/_libs/*` 离线库，不另建第二套发布或静态资产体系。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-types.ts`（新增）：唯一真相源定义 `ArtifactType`、7 个内置类型（id/name/description/icon/kind/推荐 capabilities/offlineLibs/designNotes/模板文件），`artifactTypes()` 深拷贝、`artifactTypeByID()`（去空白大小写不敏感）、`artifactTypeIDs()`、`escapeArtifactHtml()`（对齐 Go html.EscapeString：`&`/`'`/`<`/`>`/`"`）、`renderTypeStarter()`（默认标题/描述回落、`{{TITLE}}`/`{{DESC}}` 转义替换、模板读取缓存、缺失兜底 HTML）、`typeCapabilities()`、`createFromType()`（默认元数据 + 推荐能力 + icon + 模板并复用 publishArtifact）、`formatTypesGuide()`（与上游一致的 Artifact Types Ecosystem 文本，能力 JSON 按键排序稳定输出，未知类型报可用清单）。
  - `apps/api/src/services/relay-magpie-artifacts-types/templates/`（新增）：纳入上游 MIT 许可的 7 套离线模板 `docs.html` / `slides.html` / `design.html` / `sheets.html` / `data.html` / `whiteboard.html` / `3d.html`（均引用 `/a/_libs/fonts.css`，docs/slides/design 含 `{{TITLE}}`/`{{DESC}}` 占位符）及 `LICENSE.txt`（上游 MIT 原文）。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ArtifactMeta` 与 `ArtifactPublishInput` 增加可选 `icon` 字段；`publishArtifact` 新建写 icon、更新未传时保留原 icon、传入时更新。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`publish_artifact` schema 增加 `type`，新制品无 id/file_path/html 且传 type 时按类型默认标题/描述渲染模板、补 icon，并将推荐能力与调用方能力按「调用方优先、缺失补齐」合并；未知类型返回 `bad_request`；传 html/file_path 或已有 id 时忽略 type（与上游分支一致）。`artifact_guide` schema 增加 `type`，`runGuide` 支持 `capabilities:["types"]`、`self`→`artifact` 别名、大小写/去重处理、`type` 单独/与能力组合时追加类型生态指南并返回可用类型；指南首段补充类型生态与用法。
  - `apps/api/scripts/copy-assets.mjs`：`assetDirs` 增加 `relay-magpie-artifacts-types`，构建后复制模板与 LICENSE 到 dist。
  - `apps/api/tests/relay-magpie-artifacts-types.test.ts`（新增 4 条）：① 7 类型顺序/离线库全部存在于捆绑清单/模板 ≥2500 字节/占位符替换与 HTML 转义/默认标题描述/深拷贝隔离/转义字符；② 全量/单类型/`all`/大小写空白指南、能力 JSON 与未知类型报错；③ `createFromType` 默认与显式元数据、推荐能力、icon、agent、未知类型错误，以及后续更新保留/覆盖 icon；④ MCP schema 含 type、`publish_artifact` type 生成起始制品、能力合并、传 html/更新时忽略 type、未知 type 与指南各分支（全量/单类型/`types`/混合/`self`/未知）。
- **验证读数**：`relay-magpie-artifacts-types.test.ts` **4/4 通过**；`relay-magpie-artifacts-mcp.test.ts` **8/8 通过**；全部 Artifacts 相关 Vitest 33 文件并发 **32 文件 117/118**（唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 **4/4 通过**）；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：模板按上游形态纳入，未改写模板内部交互逻辑；icon 仅存于 meta 供 MCP/数据面读取，Web/RN 列表 UI 的图标展示与真实浏览器/真机截图验收、生产部署仍留后续批次；未写生产库、未外发网络。

### 第 371 批（2026-12-23）：Artifacts `publish_artifact` 元数据更新、版本锁旁路与定向 edits

- **缺口与目标**：上游 `internal/gateway/artifacts_mcp.go` 的 `publish_artifact` schema 支持 `edits`（最多 100 条定向 search-replace）、`root`（相对 file_path/files 的基准目录）、`force` / `overwrite_unread`（旁路版本锁）、`icon` / `session_context` / `pin` 元数据；已有制品只传这些元数据字段时走 `SetMeta` 不产生新版本，且 `sessionContext` 上限 8192 字节、icon 单行截断 32 字符。我方此前 schema 缺少这些参数，无法在不重发整页的情况下改页面/辅助文件，也不能只改收藏/图标/跨会话备忘。本批复用现有 `publishArtifact` 锁/版本目录/辅助文件管线、`readArtifactMeta` 元数据读取与 MCP 统一分发，不新增第二套存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：新增 `ARTIFACT_MAX_ICON=32`、`ARTIFACT_MAX_SESSION_CONTEXT=8192`、`ArtifactFileEdit`、`ArtifactMetaPatch`；`ArtifactMeta` 增加 `sessionContext?`/`pinned?`；`ArtifactPublishInput` 增加 `edits?`/`sessionContext?`/`pinned?`/`force?`/`overwriteUnread?`。新增 `oneLine`/`cleanSessionContext`（按 UTF-8 字节截断且不拆代理对）；`applyPublishEdits` 按目标逐条加载页面/辅助文件（先 stat、≤16MiB、UTF-8 严格解码、拒绝二进制与 NUL），校验 old_str 非空/存在/重复次数（多次需 `replaceAll`），结果覆盖页面与对应辅助文件且保留未改文件；`setArtifactMeta` 在文件锁内读取 meta、更新标题/描述/icon/sessionContext/pinned（空字符串清空 icon/session_context，false 清除 pinned），不新增版本；`publishArtifact` 支持 `edits`、`force`/`overwriteUnread` 置空 base 基线、icon 单行截断与显式清空、session_context 清洗、pin 写入，并保持上一版未传字段。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`publish_artifact` schema 增加 `edits`/`root`/`force`/`overwrite_unread`/`icon`/`session_context`/`pin`；新增 `parseBool`/`parseEdits`/`callerWithRoot`（绝对 root 或相对工作目录的必须存在目录）；`runPublish` 增加元数据专属分支（已有 id 且无页面/文件/能力/label/edits，只传 title/description/icon/session_context/pin 时调用 `setArtifactMeta` 并返回 `metadataOnly:true`）、edits/root/force/overwrite_unread/元数据透传、类型起始模板保留显式 icon；`read_artifact` 头部输出 icon/pinned/session_context，发布结果补充这些字段，指南补充用法说明。
  - `apps/api/tests/relay-magpie-artifacts-publish-meta.test.ts`（新增 4 条）：① icon/session_context/pin 发布与 `setArtifactMeta` 元数据更新（单行/字节截断/清空/版本不增/空标题拒绝/非法 id 拒绝）；② 版本锁冲突及 `force`/`overwrite_unread` 旁路与非法 version 拒绝；③ 页面与辅助文件多条 edits 顺序应用、保留未改文件、重复匹配需 replace_all、缺失 old_str/目标文件/空 old_str/二进制文件/超 100 条/edits+html 互斥均拒绝；④ MCP schema 字段完备、metadata-only 分支、`root` 解析相对文件与辅助文件、类型模板显式 icon 优先、非法布尔与非法 edits 报错。
- **验证读数**：`relay-magpie-artifacts-publish-meta.test.ts` **4/4 通过**；全部 Artifacts 相关 Vitest **34 文件 122/122 通过**（本轮 `relay-magpie-artifacts-send.test.ts` 并发也稳定 4/4）；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`edits` 仅作用于最新版本（带旧 version 仍先按上游报 conflict），不支持二进制/未登记目标文件；`root` 只影响本次相对路径解析，不持久化为 files capability 目录；尚未补齐 `publish_artifact` 的 `asset:true` 上传/复制/删除资产与 `{artifact,path}` 辅助文件复制（后续批次）；`share_artifact` ACL/邀请链接/导入、`artifact_check`/`artifact_room`/`artifact_comments` MCP 工具、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍留后续批次；未写生产库、未外发网络。

### 第 372 批（2026-12-23）：Artifacts `asset:true` 资产上传/复制/删除、资产读取、跨制品文件复制与跨版本硬链接修复

- **缺口与目标**：上游 `publish_artifact` 支持在已有制品上用 `asset:true` 上传本机文件（`file_path`/`file_paths` 最多 32 个、按扩展名推断 MIME、可用 `content_type` 覆盖）或从另一个制品 `from_id`/`from_url` + `asset_ids`/`asset_id` 复制 `/_blob/` 资产；`files` 支持 `{"artifact","path","version?","ver?"}` 从其他制品版本复制页面/辅助文件；`read_artifact` 支持 `asset_id` 读取单个资产；`delete_artifact` 支持 `asset_id`/`asset_ids` 只删指定资产而不删制品。本批复用已有 `uploadArtifactAsset`/`deleteArtifactAsset`/`listArtifactAssets`/`openArtifactAsset` 资产存储与 `readArtifact` 版本文件读取，不新增第二套资产或文件存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：导出 `ArtifactAsset`/`ARTIFACT_MAX_ASSET`；资产类型表补齐上游 `font/woff2`、`font/woff`、`font/ttf`、`font/otf`、`text/csv`、`text/markdown`（保留原有 avif/audio/application/javascript）；新增 `artifactAssetMimeForPath`（扩展名→MIME，含 avif/audio 扩展）、`artifactAssetRefId`（兼容 `/_blob/` 前缀）、`copyArtifactAsset`（读取与写入分锁，支持同制品复制不出现自锁死）、`readArtifactAsset`（按制品归属校验并读取字节）；`deleteArtifactAsset` 复用 `artifactAssetRefId`。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ArtifactPublishFile` 增加 `{artifact,path,version}`；`prepareSupportingFiles` 支持从其他制品（id 或 `/a/<id>/` 地址、可带 version）复制页面（`path: ""` 或 `"index.html"`）与辅助文件，目标版本文件大小仍受原有上限约束，错误带 `files[...] copy from ...` 上下文；顺带修复版本复用边界缺陷：新版本通过 `linkOrCopy` 硬链接沿用上一版文件时，覆盖同名文件前先 unlink 目标链接再写入，避免 `fs.writeFile` 改坏旧版本内容（该缺陷会影响同一辅助文件的每次更新与定向 edits）。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`publish_artifact` schema 增加 `asset`/`file_paths`/`from_id`/`from_url`/`asset_ids`/`asset_id`/`content_type`；新增 `parseAssetIds`/`runPublishAsset`：`asset:true` 走资产分支（上传/复制、最多 32 个边界、扩展名不支持或 `content_type` 非法返回 `unsupported_type`、超过 `ARTIFACT_MAX_ASSET` 报 `too_large`、非文件/不存在报错、未声明 assets 能力时返回 note 提示）；`files` 解析支持 `{artifact,path,version|ver}` 并校验版本为正整数；`read_artifact` schema 与 `runRead` 增加 `asset_id` 读取资产元数据与 ≤64KiB 的 UTF-8 文本内容；`delete_artifact` schema 与 `runDelete` 增加 `asset_id`/`asset_ids` 定向删除（返回 `{id,deleted,not_found?}`，不删制品）；工具捕获 `ArtifactRuntimeError` 返回 `{code}` 结构化错误；指南补充资产与跨制品复制说明。
  - `apps/api/tests/relay-magpie-artifacts-assets-mcp.test.ts`（新增 4 条）：① 本地上传（png/woff2 自动推断 MIME、未知扩展名需 `content_type`、上传文本资产、usage/note、读取文本与二进制资产、缺失资产/非法类型/不存在文件/目录/空参数/超 32 文件/非法布尔）；② 跨制品复制（`from_url` + `asset_ids` + `asset_id`、`/_blob/` 前缀、复制后两制品资产数量、缺失/非法来源/超 32、按 `asset_ids`/`asset_id` 定向删除含 not_found、制品本身仍可读、整制品删除仍可用）；③ `files` 跨制品复制（源页面 `index.html`、指定 `version:1` 取旧版、URL 取最新版、嵌套 JSON、`ver` 别名、非法版本/引用/不存在文件/不存在版本/缺 path 均报错）；④ MCP schema 暴露全部新参数。
- **验证读数**：新增 `relay-magpie-artifacts-assets-mcp.test.ts` **4/4 通过**；全部 Artifacts 相关 Vitest **34 文件 121/121 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：资产 ID 仍为既有 40 位十六进制（未改成上游 32 位 base32，保持与现有运行时/测试兼容）；`read_artifact` 仅对 ≤64KiB UTF-8 且无 NUL 的资产附文本内容，未实现上游 `out_dir` 落盘读取；`asset:true` 不支持本地目录递归上传；`share_artifact` ACL/邀请链接/导入、`artifact_check`/`artifact_room`/`artifact_comments`/`artifact_repl` MCP 工具、`artifact_data` 扩展参数、`artifact_telemetry`/登录态查看器/`atwork`/`server_sync` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 373 批（2026-12-23）：Artifacts `artifact_check` 静态校验与 `_api/telemetry` 页面遥测

- **缺口与目标**：上游 `internal/gateway/artifacts_check_mcp.go` 与 `artifacts_telemetry.go` 提供 `artifact_check` 工具（action `verify` 静态校验页面与引用/能力声明，action `preview` 追加无头浏览器截图与错误报告）以及页面运行时 `POST /a/<id>/_api/telemetry` 遥测端点，`artifact_check` 结果会附最近运行时遥测。我方此前发布后没有自动体检工具，页面运行错误与能力调用失败也无法回传给检查工具；本批复用现有 `publishArtifact` 版本目录、资产/数据/评论存储、`openRuntime` 令牌/回环鉴权与 MCP 统一分发，不新增第二套校验或存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-check.ts`（新增）：导出 `verifyArtifactStatic` 与 `checkArtifact`。静态规则按上游实现：空页面 `empty_page` error、缺 doctype/title warning、`<script>` 开闭不配对 `unbalanced_script` error、`application/json` 块非法 JSON `invalid_json_script` error、JSON 块裸 `<` `unescaped_json_script` warning、相对 `src`/`href` 缺失 `missing_file` warning、`/_blob/<id>` 缺失 `missing_asset` error、`claude.use("x")` 未声明 `undeclared_capability` error（`permissions`/`user` 跳过，`self`/`artifact` 互为别名）、已声明但部署未服务的能力 `unserved_capability` warning（`notifications` 当前未服务）；扫描页面与版本内 `.js/.mjs/.html/.htm` 辅助文本文件（≤2MiB）；统计 `page_bytes`/`files`/`version_bytes`/`db_docs`/`db_bytes`/`assets`/`asset_bytes`/`open_comments`（未 resolved 评论线程数），返回 `{id,version,contract,ok,issues,stats,capabilities,runtime_telemetry?}`；`action=preview` 因本部署不启动 Chromium/Playwright（遵守项目禁止 API 自起浏览器内核红线），执行 verify 后返回 `browser_available:false` 与 `preview_note`；非法 action 报 `bad_action`。
  - `apps/api/src/services/relay-magpie-artifacts-telemetry.ts`（新增）：内存遥测缓冲（单条消息 ≤1000 UTF-8 字节、source ≤300 字节、每制品最多 50 条、全局最多 500 制品、每制品每分钟 60 次限流），提供 `recordArtifactTelemetry`、`recentArtifactTelemetry(id, version)`（带版本的页面只匹配同版本或无版本事件）、`artifactTelemetryRateAllow`、`resetArtifactTelemetryForTests`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：新增 `POST /a/<ref>/_api/telemetry`（仅回环、≤8KiB、JSON 对象、`artifactPageToken` 校验、限流 429、空消息返回 `{recorded:false}`、kind 归一 error/unhandledrejection/capability、UTF-8 截断），成功返回 `{recorded:true}` 并写入遥测；`handleArtifactRuntimePost` 接线 `call === 'telemetry'`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：页面运行时注入 `sendTelemetry`、全局 `error`（忽略资源加载错误）与 `unhandledrejection` 监听，能力 `post()` 返回 `{error}` 时上报 `capability` 事件。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：新增 `artifactDataStats` 读取 `data.json` 统计文档数与字节数（读取失败返回 0/0）。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：注册 `artifact_check` 工具（schema `id`/`action`/`version`/`widths`/`theme`/`wait_ms`/`out_dir`，`action` 校验 `verify|preview`）与 `callArtifactsMcpTool` 分支，返回文本 JSON 与结构化内容；指南补充 `artifact_check` 用法。同步更新既有工具清单断言（`relay-magpie-artifacts-mcp.test.ts` 与 `relay-magpie-own-mcp.test.ts` 十工具）。
  - `apps/api/tests/relay-magpie-artifacts-check.test.ts`（新增 4 条）：① 干净制品 verify（doctype/title/JSON 块、文件与 `/_blob/` 资产引用、`claude.use` 声明、db 文档与资产统计、版本选择、preview 兜底、非法 action/未知制品/缺失版本）；② 页面/辅助文件各类静态问题与能力声明（含 `notifications` 未服务、`permissions` 跳过、`app.js` 未声明能力、空页面 `empty_page`）；③ HTTP 遥测鉴权/坏 JSON/超 8KiB/空消息/UTF-8 截断/未知 kind 归一/版本过滤/`artifact_check` 回显 `runtime_telemetry`/限流 429/非回环 403 与缓冲上限；④ 工具 schema 与运行时注入遥测上报。
- **验证读数**：`relay-magpie-artifacts-check.test.ts` **4/4 通过**；独立重跑 `relay-magpie-artifacts-send.test.ts` **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`preview` 按项目禁止 API 自起 Chromium/Playwright 内核的约束返回 `browser_available:false`，未做真实无头截图；遥测为内存环形缓冲（重启清空、无持久化）；静态扫描能力声明基于版本内文本文件与页面 HTML；`share_artifact` ACL/邀请链接/导入、`artifact_room`/`artifact_comments`/`artifact_repl` 工具、`artifact_data` 扩展参数、登录态查看器/`atwork`/`server_sync` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 374 批（2026-12-23）：Artifacts `artifact_comments` 评论工具与 `artifact_room` 房间工具

- **缺口与目标**：上游 `internal/gateway/artifacts_comments_mcp.go` 提供 `artifact_comments` MCP 工具（read/reply/resolve/reopen/delete/status/watch/unwatch/resume_replies，支持状态筛选、游标分页、长轮询 watch 与 watch_state），并在同文件提供 `artifact_room`（send 向页面房间广播、peers 查看在线页面）。我方第 373 批后仍只有评论/房间底层 API 与运行时，缺 MCP 入口，agent 无法读写评论或向已连接页面房间推进消息。本批复用 `relay-magpie-artifacts-comments.ts` 的线程文件锁/校验/存储与 `relay-magpie-artifacts-room.ts` 的 `ArtifactRoomHub`（内存 + 跨进程文件总线），不新增第二套评论或房间实现。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-comments-mcp.ts`（新增）：`ARTIFACT_COMMENTS_TOOL_DEF`（id/action/thread_id/comment_id/status/cursor/limit/text/images/since/after_stamp/timeout_seconds）与 `runArtifactCommentsTool`：status 统计 open/resolved/total/stamp/watch_state/latest_at；read 支持 thread_id 单读、status all/open/resolved 校验、非负数字 cursor 校验、limit 默认 25 上限 100、next_cursor 分页，线程详情映射含 comments/agent/edited/sent/images（`file_path` 经 `commentImageFile` 获取，失败仅保留 id）与 anchor/label/detail/quote/run；reply 要求 thread_id，代理回复写 `author:"agent:<agent>"` 并带 agent/text/images 校验；resolve/reopen/delete 支持删单条评论或整线程；unwatch/resume_replies 记录内存 watch_state；watch 支持 `after_stamp` 与 RFC3339 `since` 立即命中、每 100ms 轮询 stamp 直至超时（默认 25s 上限 60s），返回 `{changed,stamp,threads}`；错误统一抛 `CommentError`（invalid/not_found 等）由 MCP 映射 `{code}`。另导出 `ARTIFACT_ROOM_TOOL_DEF` 与 `runArtifactRoomTool`：peers 校验房间名返回 `artifactRoomPeers` 结果；send 要求 topic、data 缺省/JSON 校验，调用 `artifactRoomBroadcast` 并在最新版本未声明 `room` 能力时附上游同款 `note`。
  - `apps/api/src/services/relay-magpie-artifacts-room.ts`：`ArtifactRoomHub` 新增 `artifactRoomPeers(artifactId, roomName)`（本地连接 + 跨进程远端 peer，isMe/sameTab 置 false）与 `artifactRoomBroadcast(artifactId, roomName, topic, data, hasData, agent)`（向本地房间连接发送 `{t:"msg",room,topic,data?,from:{peer:"agent",by:agent,kind:"agent",...}}` 并通过 `emitBus` 通知其他进程，返回本地送达数 + 已知远端 peer 数）；导出 `validateArtifactRoomBroadcast` 复用现有 `ROOM_NAME_RE/ROOM_TOPIC_RE/jsonish/depthOf/jsonBytes` 校验房间名、topic、8 层深度与 4096 字节上限，避免规则漂移。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：导入并注册 `ARTIFACT_COMMENTS_TOOL_DEF`/`ARTIFACT_ROOM_TOOL_DEF`（位于 `artifact_check` 之后，工具总数 12），`callArtifactsMcpTool` 接线两个处理器；捕获 `CommentError` 返回 `{code}`；导出 `ArtifactsCaller`；指南补充两个工具用法。
  - `apps/api/tests/relay-magpie-artifacts-comments-room-mcp.test.ts`（新增 4 条）：① 评论全流程（status、read 全部/单线程、reply 带 agent 与默认 agent、空文本/缺 thread_id/缺线程、resolve 后 agent 回复不重开、reopen、定向删评论与删线程、5 线程 limit=2 三页分页与 next_cursor、status 筛选、越界 cursor、坏 cursor/status/action/引用/不存在制品错误码）；② watch（unwatch/resume_replies 状态、after_stamp 立即命中、超时、since 未来超时不命中、since 过去命中、报错 since、等待期间新建线程触发 watch 返回）；③ 房间（连接 join、peers 计数与字段、send 数据/无数据/from.by、未声明 room 能力的 note、lobby peers、非法房间名/topic/超 4096 字节/超 8 层/坏 action/坏引用/不存在制品、断开后 peers 归零）；④ 工具目录含 12 工具与 comments/room 参数表。
  - `apps/api/tests/relay-magpie-artifacts-mcp.test.ts`、`apps/api/tests/relay-magpie-own-mcp.test.ts`：同步工具清单为 12 个（新增 artifact_comments、artifact_room）。
- **验证读数**：`relay-magpie-artifacts-comments-room-mcp.test.ts` **4/4 通过**；全部 Artifacts 相关 Vitest 并发 **37 文件 133/134**（唯一失败为既有 `relay-magpie-artifacts-send.test.ts` 并发时序抖动，单文件重跑 **4/4 通过**）；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过；格式化后新增测试 4/4 通过。
- **边界说明**：watch/unwatch/resume_replies 的 watch_state 存于进程内存（不跨进程/重启持久化）；watch 采用 100ms 轮询本地 commentsStamp（未接文件事件唤醒）；房间广播的 `reached` 为本地连接数加总线上已知远端 peer 数，远端 peer 若尚未广播过在线事件则不计入总数但总线仍会通知其进程；`artifact_repl`（无头浏览器交互 REPL）受项目禁止 API 自起 Chromium/Playwright 约束未实现；`share_artifact` ACL/邀请链接/导入、`artifact_data` 扩展参数、登录态查看器/`atwork`/`server_sync` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 375 批（2026-12-23）：Artifacts `artifact_data` 乐观锁、`__delete__` 删除哨兵、`file_path`/`out_dir` 落盘与 `profiles`

- **缺口与目标**：上游 `internal/gateway/artifacts_data.go` 与 `internal/artifact/db.go` 的 `artifact_data` 支持 `if_version` 乐观锁（`set/update/str_replace/delete` 与 batch 每一项；0 要求文档不存在、>0 要求版本相等，否则 `conflict`）、`update` 任意对象深度的 `{"__delete__": true}` 删除哨兵（出现在数组内报 `bad_data`）、`file_path` 从本机读取 JSON（set/update ≤1 MiB 对象，batch ≤16 MiB 数组或 `{ops}`）、`out_dir` 把 get/list/query 返回文档落盘为 JSON（点开头文档名转 `_.` 前缀），以及 `profiles` 返回本地 owner 与评论作者画像并支持 `user_ids` 过滤。我方第 374 批仍缺这些参数与 `profiles` 动作。本批复用现有 `artifactData` 文件锁/`data.json` 存储/`applyDataWrite`、MCP `resolveArtifactLocalPath`、评论线程 `listCommentThreads`，不新增第二套数据存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ArtifactDataOp` 增加 `if_version?`；新增 `checkDataIfVersion`（非整数/负数报 `bad_data`，0 要求不存在、>0 要求版本相等，否则 `conflict`），在 set/update/str_replace/delete 与 batch 每项写入前校验（batch 失败整批不落盘）；新增 `isDeleteSentinel`/`hasDeleteSentinel`/`mergeDelete`（按上游语义递归删除任意对象深度的哨兵键、数组内出现哨兵直接拒绝），`update` 改用 `mergeDelete`，`acquire` 仍沿用原 `deepMerge`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_data` schema 增加 `file_path`/`if_version`/`out_dir`/`user_ids`，动作枚举增加 `profiles`，描述与 `artifact_guide` 同步；`runData` 增加 `profiles` 分支（读取制品元数据与评论线程，返回 owner 与评论作者 `{id,name,isOwner,isMe}`，`user_ids` 过滤）、`set/update` 与 `batch` 的 `file_path` 读取（与内联 data/ops 互斥、对象/数组或 `{ops}` 形状校验、1 MiB/16 MiB 上限）、`get/list/query` 的 `out_dir` 落盘（复用 `resolveArtifactLocalPath`，文件名点段转 `_.`，写入 `{path,id,data,version,updated}` JSON，get 返回 `{written,version}`，list/query 返回 `{count,written}`）。
  - `apps/api/tests/relay-magpie-artifacts-data-ext.test.ts`（新增 4 条）：① `if_version` 顶层写/str_replace/delete/batch 原子性与负值拒绝；② `__delete__` 嵌套/缺失键/数组内拒绝与后续读取稳定；③ `file_path` set/update/batch（数组与 `{ops}`）、data+file_path 互斥、`out_dir` 的 get/list/query 落盘文件名/内容/版本与超 1 MiB 限制；④ `profiles` owner+评论作者与 `user_ids` 过滤。
- **验证读数**：新增 `relay-magpie-artifacts-data-ext.test.ts` **4/4 通过**；`relay-magpie-artifacts-data-ext.test.ts` + `relay-magpie-artifacts-mcp.test.ts` + `relay-magpie-own-mcp.test.ts` **3 文件 17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 39 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：未实现上游 `as_level`/`as_user`（我方 db 无按用户 ACL，未伪造权限层级）；`profiles` 的本地用户固定为 `owner`，评论作者按线程文件原值返回；`out_dir` 仅本机调用方可用，`file_path` get/list 的 `out_dir` 返回的 `version` 来自 `meta` 读取；`__delete__` 仅在 `update` 生效（`set` 仍整体替换，与上游一致）；`share_artifact` ACL/邀请链接/导入、`artifact_repl`、登录态查看器/`atwork`/`server_sync` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 376 批（2026-12-23）：Artifacts 自托管分享核心（分享/取消/ACL/邀请链接/公开页面与资源/bundle 导入）

- **缺口与目标**：上游 `share_artifact` 支持 `share`、`unshare`、`access`、`set_access`、`invite_link`、`import`，并把最新版本发布到公开链接（新版本自动覆盖展示）。我方此前 `share_artifact` 直接返回 `{shared:false,supported:false}` 不可用。本批在不依赖 usemagpie.ai、零付费前提下实现自托管分享：分享记录与 ACL 落在制品目录 `share.json`、索引 `shares-index.json`，公开读取复用现有制品版本文件/资产读取与 `publishArtifact` 导入，不新增第二套制品存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`（新增）：`shareArtifactLatest` 生成 22 位 base64url 分享 ID 与 owner token，持久化 `{id,url,token,artifactId,version,at,data,access,defaultRole,acl,requests,links}` 并写索引；`unshareArtifact` 删除记录与索引；`sharedArtifact`/`resolveSharedArtifact` 校验读取（索引丢失时回扫目录）；`getShareAccess`/`setShareAccess`（access anyone|invited、default_role 五档、invite_email 规范化并 upsert ACL、remove 删除、非法值拒绝）；`createShareInviteLink`（默认 role interact、maxUses<=0 归一为 1、ttl 到期时间、返回 `#invite=` 链接）与 `revokeShareInviteLink`；`shareInviteTokenValid`/`shareInviteUsableForView`/`consumeShareInviteToken`；`readShareBundle`（32 MiB 上限、能力白名单 db/user/room/comments/assets、文件 base64、受邀模式校验邀请 token）；`parseShareUrl`/`fetchShareBundle`/`importSharedArtifact`（仅允许指向本部署 origin，可防 SSRF；从 `/api/shares/<id>/bundle` 拉取并复用 `publishArtifact` 生成新制品）。
  - `apps/api/src/routes/magpie-artifacts-share.ts`（新增）：`GET /s/:shareId` 302 到 `/s/:shareId/`；`GET /s/:shareId/*` 提供最新版本页面/辅助文件（HTML 内 `/_blob/` 改写为 `/s/<shareId>/_blob/`，带 sandbox CSP/nosniff）；`GET /s/:shareId/_blob/:assetId` 仅允许该分享所属制品的资产；`GET /api/shares/:shareId/bundle` 返回 bundle（受邀模式校验/消耗 `X-Magpie-Invite` 或 `?invite=`，错误码映射 403/404/413/400）。受邀模式页面/文件通过 query、header 或 `magpie_share_<shareId>` Cookie 校验；`routes/magpie-artifacts-page.ts` 注册该路由插件。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`share_artifact` schema 补齐 action 枚举与 stop/access/default_role/invite_email/invite_role/remove/max_uses/ttl_hours/url/invite_token；新增 `runShare` 实现 share/unshare/access/set_access/invite_link/import，拒绝带 `@<n>` 的固定版本，分享结果返回 `{shared,id,shareId,url,version}`；更新工具描述与指南。
  - `apps/api/tests/relay-magpie-artifacts-share.test.ts`（新增 5 条）：① 分享/重复分享同链接/新版本更新到 v2/拒绝固定版本/stop 取消并清索引；② ACL 读取与更新、邮箱规范化与删除、非法值拒绝、邀请链接签发/吊销/默认值；③ 启真实 Fastify 监听：分享页 302、页面 HTML `/_blob/` 改写与 CSP、辅助文件、资产、bundle 能力过滤、MCP import 生成本地副本并校验文件/能力、外域 URL 拒绝、取消分享后 404；④ 受邀模式 403/邀请 token 打开设 Cookie/文件访问/bundle 首次成功第二次 403/已用最后一次仍可查看/过期拒绝；⑤ 分享 URL 解析与非法协议/路径/非本部署 origin 拒绝。同步更新 `relay-magpie-artifacts-mcp.test.ts` 分享断言为成功并可 stop。
- **验证读数**：新增 `relay-magpie-artifacts-share.test.ts` **5/5 通过**；与 `relay-magpie-artifacts-mcp.test.ts`、`relay-magpie-own-mcp.test.ts` 合并 **3 文件 18/18 通过**；隔离 TypeScript `MY_DIAGS 0`；Prettier 通过。
- **边界说明**：分享站为本部署自托管，只服务静态页面/辅助文件/资产与 bundle 导入；共享页面的 `window.claude` 实时运行时（db/user/room）尚未注入，含 `window.claude.use()` 的页面在分享页需后续批次补齐；ACL 仅维护数据（invite_email/remove）未接登录态校验，受邀访问目前以邀请链接 token/Cookie 为准；访客 access 申请列表留空（未做公开申请接口）；分享导入不复制资产文件与 `/_blob/` 引用（bundle 仅含页面与辅助文件）；`artifact_repl`、登录态查看器/`atwork`/`server_sync` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 377 批（2026-12-23）：Artifacts 端点密钥 env 与评论 watch 状态持久化

- **缺口与目标**：上游 `artifact_endpoints` 工具含 `list_env`/`set_env`/`delete_env`，并在 `<artifact>/env.json`（0600）保存每制品密钥，仅在端点处理器 `ctx.env` 与 `run_script` 的 `env` 中注入、绝不进入页面 HTML；上游 `artifact_comments` 的 watch 状态持久化到 `<artifact>/comment_watch.json`。我方第 374 批 watch_state 仅存进程内存，端点环境尚无 env 存储且沙箱 `env` 恒为空 `{}`。本批复用现有 `ArtifactError`/`artifactsDir`/`artifactFolder`/`readArtifactMeta`、`acquireFileLock` 文件锁、`invokeArtifactEndpoint`/`runEndpointScript` 沙箱，不新增第二套存储或脚本执行器。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-endpoints-env.ts`（新增）：读写 `<artifact>/env.json`，键名 `^[A-Za-z_][A-Za-z0-9_]{0,63}$`、单值 ≤16 KiB、最多 64 键，空字符串删除键、全空移除文件，原子写并 chmod 0600；导出 `getEndpointEnv`/`endpointEnvKeys`/`setEndpointEnv`/`deleteEndpointEnv`。
  - `apps/api/src/services/relay-magpie-artifacts-endpoints.ts`：`invokeArtifactEndpoint` 在处理器 `ctx.env` 注入密钥；`runEndpointScript` 沙箱注入 `env` 全局（均仅在服务端 vm 内可见）。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`artifact_endpoints` schema 增加动作 `list_env`/`set_env`/`delete_env` 与 `env`/`key` 参数；`runEndpoints` 实现三动作：`list_env` 返回排序键名不返回值，`set_env` 校验非空对象并返回 `{id,keys}`，`delete_env` 返回 `{id,key,deleted}`；同步工具描述。
  - `apps/api/src/services/relay-magpie-artifacts-comments-watch.ts`（新增）：`getCommentWatch`/`setCommentWatch` 原子读写 `<artifact>/comment_watch.json`；`relay-magpie-artifacts-comments-mcp.ts` 移除内存 Map，`status`/`watch`/`unwatch`/`resume_replies` 全部走持久化文件，`resetArtifactCommentWatchesForTests` 保留导出为无操作（测试以临时目录隔离）。
  - `apps/api/tests/relay-magpie-artifacts-env-watch.test.ts`（新增 3 条）：① `set_env`/`list_env`/`delete_env` 键值与数量限制、0600 权限、空值删键与空 map 移除文件；② 密钥注入端点处理器 `ctx.env` 与 `run_script` 的 `env`，响应与列表不泄漏值；③ watch 状态写入 `comment_watch.json` 且 `status` 从磁盘读回。
- **验证读数**：新增 `relay-magpie-artifacts-env-watch.test.ts` **3/3 通过**；与 `relay-magpie-artifacts-comments-room-mcp`、`-endpoints`、`-mcp`、`relay-magpie-own-mcp` 合并 **5 文件 22/22 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 41 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`env.json` 与 `comment_watch.json` 仅服务端本地文件，未提供 Web 管理页面；`set_env` 值仅接受字符串（与上游 schema 一致）；watch 仍以 100ms 轮询本地 commentsStamp（未接文件事件唤醒）；分享页面实时运行时/资产复制、`artifact_repl`、登录态查看器/`atwork` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 378 批（2026-12-23）：分享页实时运行时（db / user / room）

- **缺口与目标**：上游 Live sharing 让声明 `db`/`room`/`user` 的分享页获得 `window.claude` 运行时：访客经分享链接读取/写入数据、`user` 返回非 owner 身份、房间可多人协作。我方第 376 批分享页仍是纯静态 HTML，无运行时注入与实时接口。本批复用现有 `injectArtifactRuntime` 运行时脚本、`artifactData` 数据面与事件总线、`ArtifactRoomHub` 房间中心、`artifactPageToken` HMAC 票据与 `ArtifactRuntimeError`/`apiError` 错误映射，不另建第二套存储、房间或运行时。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`（新增）：访客 Cookie `magpie_visitor_<shareId>`（HttpOnly、一年）与 HMAC 运行令牌 `<visitorId>.<sig>`；`sharedPageRuntimeConfig` 生成分享页配置（`api=/api/shares/<id>/rt`、仅声明 `db`/`room` 能力、viewer 非 owner/guest/canEdit 由 `defaultRole` 决定）；`handleShareRuntimePost` 校验访客令牌与分享存在后复用 `artifactData` 执行 get/query/acquire/set/update/delete（`view` 只读、`interact` 及以上可写，未声明 `db` 拒绝）；`serveShareEvents` 复用 `subscribeArtifactEvents` 与 `readArtifactDataRev` 提供 SSE；`attachSharedRoomSocket` 校验令牌后接入 `ArtifactRoomHub` 并以 guest 身份挂到同一制品房间。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：分享页 HTML 在 `/_blob/` 改写后注入 `window.claude` 运行时（追加访客 Cookie 不覆盖邀请 Cookie）；注册 `POST /api/shares/:shareId/rt/_api/:call`、`GET /api/shares/:shareId/rt/_api/events` 与 WebSocket `/api/shares/:shareId/rt/_api/live`。
  - `apps/api/src/services/relay-magpie-artifacts-runtime.ts`：`ArtifactRuntimeConfig.viewer` 支持 `canEdit`；运行时 `user.isOwner()/canEdit()/can()/me()` 按 `C.viewer` 计算（原为硬编码 true），普通制品页仍为 owner，分享访客为非 owner；`runtime-api.ts` 导出 `apiError`/`parseBody`/`runtimeDoc`/`strField` 供分享运行时复用。
  - `apps/api/src/services/relay-magpie-artifacts-room.ts`：`ArtifactRoomConnection` 增加 `guest`，`connect(..., guest=false)` 可标记访客，peer 列表/广播/房间查询按连接 guest 输出。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`（新增 2 条）：① 分享页注入配置/Cookie/非 owner viewer，view 角色读成功写 403、坏令牌 403、`set_access default_role=interact` 后可写入/更新/查询且落到制品数据、未知动作与未知 rt 接口拒绝；② 未声明 db 的分享拒绝 db 运行时，房间 guest 连接在 peer 列表标记 `guest:true`。
- **验证读数**：新增 `relay-magpie-artifacts-share-live.test.ts` **2/2 通过**；与 `relay-magpie-artifacts-share`、`-runtime`、`-room` 合并 **4 文件 23/23 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：自托管分享无登录/邮箱验证码体系，访客身份为 Cookie 匿名 guest，角色取 `default_role`（默认 view，可经 `set_access` 调为 interact/edit 等），未做按邮箱 ACL 登录校验与访客 access 申请页面；分享页 `endpoints`/`server` 实时接口与 `sample` 等未开放；分享导入不复制资产文件与 `/_blob/` 引用；`artifact_repl`、登录态查看器/`atwork` 等仍留后续批次；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 379 批（2026-12-23）：分享页实时 endpoints 与 server 同步（含访客身份与角色闸门）

- **缺口与目标**：上游 Live sharing 文档说明共享副本同样服务 `endpoints` 与 `server`（第 381、397 行），声明 `endpoints`/`server` 能力的分享页应能调用端点处理器、同步服务端状态与读写服务端文件；我方第 378 批分享页只开放 `db`/`room`。本批复用 `invokeArtifactEndpoint` 端点执行器、`getServerState`/`syncServerOps`/`putServerFile`/`deleteServerFile`/`watchServerSeq`/`readServerSeq` 服务端状态与文件层、`serveArtifactServerEvents` 同构 SSE 实现，不新增第二套端点或服务端存储。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-endpoints.ts`：`invokeArtifactEndpoint` 增加第 4 个可选参数 `viewer: { id, level, isOwner }`（默认 owner），并写入端点处理器请求载荷 `viewer`；普通制品页与 MCP 调用保持原行为。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：`sharedPageRuntimeConfig` 按分享声明能力补 `endpoints`/`server`；`handleShareRuntimePost` 新增两个分支：`endpoints` 以访客身份 `{ id: 'v-'+visitorId, level: 可写 ? 'interact' : 'view', isOwner: false }` 调用 `invokeArtifactEndpoint`；`server` 支持 `get`/`sync`/`push`/`file_put`/`file_delete`，写类操作按分享角色闸门（`view` 只读，`interact` 及以上可写，`push` 的 who 为访客 id），复用既有服务端状态与文件存储；新增导出 `serveShareServerEvents`，复用 `watchServerSeq`/`readServerSeq` 推送 SSE。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：注册 `GET /api/shares/:shareId/rt/_api/server/events` 调用 `serveShareServerEvents`，与既有分享运行时 POST/SSE/WebSocket 路由同处注册。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 3 条测试，覆盖分享页注入 `endpoints`/`server` 能力、`view` 角色端点收到非 owner viewer 且 `server push` 403 `not_granted`、`get` 快照、`set_access default_role=interact` 后同一访客可写（push seq/state、file_put/file_delete 成功）与端点角色升为 `interact`。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **3/3 通过**；与 `-share`、`-runtime`、`-room`、`-endpoints` 合并 **5 文件 26/26 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：分享访客仍是匿名 Cookie guest，角色取 `default_role`，未做邮箱 ACL 登录校验与访客 access 申请页；分享页 `sample`/`reads`/`assets` 等命名空间仍未开放；`artifact_repl`、登录态查看器/`atwork` 等留后续；Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 380 批（2026-12-23）：分享副本数据与 server 状态隔离（首次种子快照 + 取消分享清理）

- **缺口与目标**：上游 Live sharing 在分享首次声明 db 的版本时把作者 `data.json` 整体复制给站点（`shareBody` 的 `data` part / `DumpDocs`），此后访客读写与 server 状态只落在分享副本，不回写作者制品；我方第 378/379 批分享运行时直接复用作者制品的 `data.json` 与 `server.json`，访客写入会污染作者数据。本批复用 `artifactData` 与 `getServerState`/`syncServerOps`/`putServerFile`/`deleteServerFile`/`watchServerSeq`/`readServerSeq` 的全部引擎逻辑，通过新增可选存储作用域把目录与事件通道指向 `<artifact>/share-store/<shareId>/`，不另建第二套数据/同步实现。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-store.ts`（新增）：`shareStoreFolder`（校验分享 id 并定位 `<artifact>/share-store/<shareId>/`）、`ensureSharedDataSeed`（首次声明 db 时复制作者当前 `data.json`，无则写空数据文件，已有不覆盖）、`shareDataStoreScope` / `shareServerStoreScope`（指向副本目录与 `share:<shareId>` 事件通道）、`removeShareStore`（取消分享时清理副本目录）。
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`artifactData` 增加第 5 个可选参数 `ArtifactDataStoreScope`（自定义目录、事件通道、跳过“最新版必须声明 db”的校验），`readArtifactDataRev` 支持可选目录；普通制品页调用不传作用域，行为不变。
  - `apps/api/src/services/relay-magpie-artifacts-server.ts`：新增 `ArtifactServerStoreScope` 可选参数贯穿 `getServerState`/`syncServerOps`/`putServerFile`/`deleteServerFile`/`readServerSeq`，`watchServerSeq` 支持事件通道，快照路径与通知按副本目录/通道隔离；普通调用不传作用域，行为不变。
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`shareArtifactLatest` 在版本声明 db 时调用 `ensureSharedDataSeed` 生成首份快照；`unshareArtifact` 取消分享时调用 `removeShareStore` 清理副本。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：分享 db 的 get/query/acquire/set/update/delete/meta 与 SSE 版本轮询全部改用分享数据作用域并订阅 `share:<shareId>` 事件通道（另订阅原制品删除事件收尾）；分享 server 的 get/sync/push/file_put/file_delete、server SSE 与 `watchServerSeq` 全部改用分享 server 作用域。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：更新断言验证访客写入只落分享副本、作者制品保持原值且分享创建后的作者新数据不进入分享；新增 server 隔离断言（访客 push 后作者快照仍 seq 0，作者写入不影响分享 seq/state）与取消分享后副本目录被删除。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **3/3 通过**；与 `-share`、`-server`、`-endpoints` 合并 **4 文件 12/12 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：存量第 378/379 批已创建的分享记录没有历史副本目录，需经 `share_artifact` 再次更新版本时生成快照（或取消后重新分享）；分享访客仍为匿名 Cookie guest，未做邮箱 ACL 登录校验与 access 申请页；`sample`/`reads`/`assets` 等命名空间、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 381 批（2026-12-23）：邀请链接角色生效与邀请 Cookie 贯通运行时

- **缺口与目标**：上游邀请链接带 `role` 并限制使用次数/有效期，访客经邀请链接进入共享页后按该角色获得写权限；我方第 376 批生成的邀请链接是 `#invite=<token>`（# 片段不会发给服务端，受邀模式页面实际打不开），邀请 Cookie 作用域只到 `/s/<shareId>`（运行时 `/api/shares/<shareId>/rt/...` 收不到），且分享运行时写权限只看 `defaultRole`，邀请链接授予的 `interact` 等角色不生效。本批复用 `shareInviteUsableForView` 增加角色解析，复用分享页 `inviteGate` Cookie 与运行时角色闸门，不新增第二套鉴权。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`createShareInviteLink` 生成 `${record.url}?invite=${token}`（查询参数服务端可见，页面加载即设 Cookie）；新增 `shareInviteRole(record, token, now)`：链接存在、未过期、使用次数未超限时返回链接角色，否则返回 null。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：邀请 Cookie `magpie_share_<shareId>` 的 `Path` 改为 `/`，使 `/api/shares/<shareId>/rt/*` 请求携带；分享页注入运行时配置时把当前请求的邀请 token 传入 `sharedPageRuntimeConfig`。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：新增 `shareWriterRole(share, inviteToken)`（有效邀请角色优先，否则 `defaultRole`）；`sharedPageRuntimeConfig` 的 `viewer.canEdit` 与端点/server/db 三个运行时分支的写权限都改用邀请角色判定（从请求 Cookie `magpie_share_<shareId>` 读取邀请 token）。
  - `apps/api/tests/relay-magpie-artifacts-share.test.ts`：邀请链接 URL 断言改为 `?invite=`；`apps/api/tests/relay-magpie-artifacts-share-live.test.ts` 新增第 4 条：受邀模式无邀请 403、带邀请打开设置 `Path=/` Cookie 且运行时 `canEdit:true`、无 Cookie 写 403 `not_granted`、带邀请 Cookie 写成功并可读回。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **4/4 通过**；`relay-magpie-artifacts-share.test.ts` **5/5 通过**；合并 **2 文件 9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：邀请次数上限仍只在 bundle 导入消耗计数，页面查看按“最后一次仍可看”放行；邮箱 ACL 登录校验与 access 申请页仍未做；分享访客仍为匿名 Cookie guest；`sample`/`reads`/`assets` 等命名空间、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 382 批（2026-12-23）：分享端点 ctx.db 改用分享副本并禁止只读角色经端点写入

- **缺口与目标**：第 379 批让分享页可调用 `endpoints`，但端点处理器里的 `ctx.db` 仍直接调用 `artifactData(artifactId)` 读写作者制品数据，绕过第 380 批的分享副本；只读 `view` 访客也可借端点处理器写作者数据。本批复用 `artifactData` 第 5 个存储作用域与 `dbHelpers`，给 `invokeArtifactEndpoint` 增加可选数据作用域参数，并在作用域上增加只读闸门。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts.ts`：`ArtifactDataStoreScope` 增加 `readOnly?: boolean`；`artifactData` 在只读作用域下拒绝除 `get/list/query/meta` 外的写动作，抛 `ArtifactError('forbidden', 'this share gives visitors view access only')`（运行时映射 403）。
  - `apps/api/src/services/relay-magpie-artifacts-endpoints.ts`：`dbHelpers(id, scope?)` 的 get/set/update/delete/query 全部把作用域传给 `artifactData`；`invokeArtifactEndpoint` 增加第 5 个可选参数 `dataScope` 并传给 dbHelpers；普通制品页与 MCP 调用不传作用域，行为不变。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：分享端点分支构造 `{...shareDataStoreScope(...), readOnly: !writable}` 传给 `invokeArtifactEndpoint`，端点内 `ctx.db` 读写分享快照副本，view 只读、interact 及以上可写。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 3 条测试扩展 `/db-read`、`/db-write` 端点：view 读回分享种子（作者快照）且写被拒绝、作者原数据不变；提升为 interact 后端点写只落分享副本，作者保持 `source:'owner'`，分享 db 读到 `source:'endpoint'`。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **4/4 通过**；与 `-endpoints`、`-server`、`-share` 合并 **4 文件 13/13 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：分享端点的 `ctx.env` 仍取作者制品的端点密钥（按制品维度，不按访客隔离）；邀请次数上限只计 bundle 导入，邮箱 ACL 登录校验与 access 申请页、`sample`/`reads`/`assets` 等命名空间、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 383 批（2026-12-23）：`list_artifacts` 对齐上游 scope、图标搜索与游标分页

- **缺口与目标**：上游 `list_artifacts` 支持 `scope`（all/mine/shared/pinned/files/assets）、按图标搜索以及 `cursor` 不透明分页；我方此前只有 query 与 limit，无法按置顶/共享/含文件/含资产筛选，也不能稳定翻页。本批复用现有 `listArtifactMetas`、`sharedArtifact`、`listArtifactAssets`，在原有 MCP 工具内原地扩展，不新增第二套列表入口。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`list_artifacts` 工具 schema 增加 `scope` 枚举（默认 `all`）与 `cursor`，query 说明改为按标题/描述/图标搜索；`runList` 解析校验 scope（非法值抛 `ArtifactError('bad_request')`）、解码 base64url JSON 游标（非法值抛 `cursor is not a valid list cursor`），搜索 haystack 加入 `m.icon`；`pinned` 按 `meta.pinned === true`、`files` 按最新版本 `files.length > 0`、`shared` 复用 `sharedArtifact`、`assets` 复用 `listArtifactAssets` 过滤；按 limit 切片并在有更多时返回 `nextCursor`，文本与结构化结果均带 scope/nextCursor，`total` 为过滤后总数。
  - `apps/api/tests/relay-magpie-artifacts-mcp.test.ts`：新增第 9 条测试，覆盖 pinned/files/assets/shared/mine 五种作用域、按 icon `rocket` 搜索、query 分页两页拼回全集、非法 cursor 与非法 scope 报错。
- **验证读数**：`relay-magpie-artifacts-mcp.test.ts` **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：`mine` 仍等同全部（客户端未绑定账号维度）；游标只编码 offset，不防并发列表变动漂移；邮箱 ACL、`sample`/`reads` 等命名空间、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 384 批（2026-12-23）：分享 server reducer 改用分享副本数据库

- **缺口与目标**：第 380 批隔离了分享 server 状态文件，但 `_server.js` reducer 在沙箱里通过 `db` 读写数据库时仍绑定作者 artifact id，分享访客触发 reducer 可改到作者数据。本批复用 `dbHelpers(id, dataScope)` 与 `runEndpointScript` 增加可选数据作用域，让 reducer 与分享运行时使用同一份 `shareDataStoreScope` 副本。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-endpoints.ts`：`runEndpointScript` 增加第 6 个可选参数 `dataScope`，传给 `makeSandbox(dbHelpers(id, dataScope), logs)`；普通调用不传时行为不变。
  - `apps/api/src/services/relay-magpie-artifacts-server.ts`：`runServerReducer` 增加可选 `dataScope` 并透传给 `runEndpointScript`；`syncServerOps` 增加第 8 个可选参数 `dataScope`，reducer 调用带上它。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：分享 `server.push` 调用 `syncServerOps` 时传入 `shareDataStoreScope(share.artifactId, shareId)`，reducer 的 `db.get/db.set` 读写分享副本；作者同步仍不传作用域。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：测试夹具 `_server.js` 的 `reduce` 读取 `items/a` 并写入 `items/server-note`；断言分享推送后分享副本 `server-note.seen === 'endpoint'`（端点写入的副本值）、作者库无该文档，作者同步后作者库 `server-note.seen === 'owner'`。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` 与 `relay-magpie-artifacts-server.test.ts` 合并 **2 文件 6/6 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：分享端点 `ctx.env` 仍取作者制品端点密钥（按制品维度）；`serveShareServerEvents` 尚未订阅原制品删除事件收尾；邮箱 ACL、`sample`/`reads` 等命名空间、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 385 批（2026-12-23）：分享 server SSE 监听原制品删除并收尾

- **缺口与目标**：分享页 server 事件流只监听分享副本的 seq 变更，原制品被删除时分享页 SSE 连接不会关闭（db SSE 已在早前批次监听 `deleted` 收尾）。本批复用 `subscribeArtifactEvents` 与现有 `cleanup()`，在分享 server SSE 中补齐原制品删除收尾。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：`serveShareServerEvents` 增加 `unsubscribeGone` 并在 `cleanup()` 中退订；订阅 `share.artifactId` 的 `subscribeArtifactEvents`，收到 `deleted` 时调用 `cleanup()` 结束响应流。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 5 条测试，实时监听 `/api/shares/:shareId/rt/_api/server/events?t=...`，收到初始 `seq` 后调用 `deleteArtifact(id)`，断言流在 3 秒内结束。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **5/5 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：仅原制品删除会收尾，取消分享（unshare）本身仍未主动向已订阅的分享 SSE 推送关闭；邮箱 ACL、`sample`/`reads` 等命名空间、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 386 批（2026-12-23）：取消分享时通知并收尾访客 SSE 连接

- **缺口与目标**：第 385 批让分享 SSE 在原制品删除时收尾，但取消分享（unshare/stop）后副本存储与分享记录已删除，已打开的分享 db/server SSE 仍保持连接。本批复用 `relay-magpie-artifacts-events.ts` 的制品事件总线与 `unshareArtifact`，新增 `shareStopped` 事件并在取消分享时广播。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-events.ts`：`ArtifactEvent` 增加可选 `shareStopped`；新增 `emitArtifactShareStopped(id)` 广播 `{shareStopped:true}`。
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`unshareArtifact` 在移除分享副本后调用 `emitArtifactShareStopped(id)`。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：分享 server SSE 的 `unsubscribeGone` 监听 `deleted || shareStopped` 调用 `cleanup()`；分享 db SSE 的同一回调也接受 `shareStopped` 并执行 `cleanup()`。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 6 条测试，同时打开分享 db SSE 与 server SSE，调用 `share_artifact stop` 后断言两条流都在 3 秒内结束。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **6/6 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：仅取消分享与原制品删除会收尾 SSE；分享已打开的房间 WebSocket 在取消分享时仍未主动断开；邮箱 ACL、`artifact_repl`、登录态查看器/`atwork`、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 387 批（2026-12-23）：会话 atwork 进程存活判定与遗留流式消息停止

- **缺口与目标**：对标上游 `internal/artifact/atwork.go`。我方会话流式消息的 `by` 固定写 `'magpie'`，进程重启或崩溃后遗留的 `streaming` 消息永远不会被识别为已结束；`stop` 也只会取消本进程内存运行表中的任务。本批按进程身份 `pid@startedMs` 记录运行归属，读取时判断所属进程是否仍存活，并允许 stop 把进程重启遗留的流式消息写盘为 `stopped`。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-session.ts`：新增 `processRunIdentity()`（`${pid}@${启动毫秒}`）、`pidAlive()`、`atWork(by, at, now)`（本进程恒在；`pid@ms` 看 pid 存活；无身份/解析失败按 25 分钟窗口兜底，同 pid 非当前身份判 false）；`readMessagesUnlocked` 对流式消息调用 `runLost`，丢失时置 `stopped`、清 `by`、补 `error: 'It quit before answering.'`；新增 `markSessionMessageStopped(id, msgId)` 加会话锁写盘停止遗留流式消息。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：`send` 创建流式助手消息时写 `by: processRunIdentity()`；`stop` 先 `cancelSessionRun`，未命中再 `markSessionMessageStopped`。
  - `apps/api/tests/relay-magpie-artifacts-session.test.ts`：断言本进程身份 atWork、死 pid atWork false、畸形身份 25 分钟窗口、旧 `by:'magpie'` 短时保留、死 pid 遗留流式消息读取为 stopped 并带退出文案、本进程流式消息保持 streaming，以及 `markSessionMessageStopped` 写盘生效。
- **验证读数**：`relay-magpie-artifacts-session.test.ts` **2/2 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：没有读取跨平台进程启动时间（仅 pid 存活 + 同 pid 判定），pid 复用极端场景未消除；`sessionUpdate` 写盘失败导致进程退出但 pid 已复用的边界未覆盖；邮箱 ACL、`artifact_repl`、`signedin.go` 登录态远端查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 388 批（2026-12-23）：取消分享时关闭访客房间 WebSocket

- **缺口与目标**：第 386 批让取消分享收尾 db/server SSE，但已连上分享房间的 WebSocket 只在原制品删除时关闭，分享被停用后仍保持在线。本批复用 `attachSharedRoomSocket` 现有订阅原制品事件的回调和 `cleanup()`，在 `shareStopped` 时断开房间连接。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：房间 socket 订阅 `deleted || shareStopped`；`deleted` 维持 4001 `artifact deleted`，`shareStopped` 使用 4003 `sharing stopped` 关闭并 cleanup。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 7 条测试，用 `shareRuntimeToken` 构造访客 token 与假 socket 接入 `attachSharedRoomSocket`，调用 `share_artifact stop` 后断言收到 4003 `sharing stopped`。
- **验证读数**：`relay-magpie-artifacts-share-live.test.ts` **7/7 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：分享取消后仅主动断开房间 socket，不会广播给分享访客页面的其他独立打开连接（其 SSE 已由第 386 批收尾）；邮箱 ACL、`artifact_repl`、`signedin.go` 登录态远端查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 389 批（2026-12-23）：访客访问申请与 ACL 按访客生效

- **缺口与目标**：已有 `ShareAclEntry`/`ShareAccessRequest` 数据结构与 `setShareAccess`，但访客无法提交 access request，ACL 也没有真正参与分享页与运行时的访问/写权限校验，上游 `ShareAccessPatch.InviteVisitor` 未承接。本批把申请、审批、生效串成闭环。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：新增 `createShareAccessRequest(shareId, visitor, name, note)`，按 visitor 去重、已在 ACL 直接返回 approved、pending 上限 100 超限抛 `too_many_requests`；`ShareAccessPatch` 增加 `inviteVisitor`；`setShareAccess` 支持 `inviteVisitor` 写入 ACL 并把该访客的申请标为 approved；新增 `shareAclRole(record, visitorId)`；`remove` 保留大小写精确匹配（修复访客 id 含大写无法移除）。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：`shareWriterRole(share, inviteToken, visitorId?)` 按「邀请链接角色 → ACL 访客角色 → defaultRole」取权；页面配置与运行时 db/endpoints/server 写权限都带 visitorId 判定。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：新增 `POST /api/shares/:shareId/access-request`（`ensureShareVisitor` 发访客 Cookie，`name` 必填，`note` 可选，返回申请 id/status/created；不存在 404、超限 429）；邀请模式 `inviteGate` 放行 ACL 内访客。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`share_artifact` 的 `set_access` 增加 `invite_visitor` 参数，透传 `inviteVisitor`。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 8 条，覆盖未批准访客 403、提交申请、访问列表看到 pending、`set_access invite_visitor` 批准后 ACL 写入且申请变 approved、分享页放行且 `canEdit:true`、访客可写 db、移除后再次 403。
- **验证读数**：share-live 与 mcp 两文件 **17/17 通过**（share-live 8 条、mcp 9 条）；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：ACL 当前按匿名 visitor id（Cookie）授予角色，尚未接入邮箱登录身份验证；访客申请暂无邮件通知与 Web 端申请表单入口；`artifact_repl`、`signedin.go` 登录态远端查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 390 批（2026-12-23）：访问申请拒绝与上游 /requests 别名

- **缺口与目标**：上游有 `POST /api/shares/<id>/requests` 与主人批准/拒绝（approve/deny）能力；第 389 批只有提交与批准，没有拒绝状态流转，路由也只叫 `/access-request`。本批补齐拒绝与别名。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`ShareAccessPatch` 增加 `denyVisitor`；`setShareAccess` 拒绝该访客时将其 pending/approved 申请标为 `denied` 并从 ACL 移除；同时传 `inviteVisitor` 与 `denyVisitor` 抛 `bad_request`。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：提交申请处理器抽为 `handleAccessRequest`，同时挂载 `/api/shares/:shareId/access-request` 与上游同名 `/api/shares/:shareId/requests`。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`share_artifact` 的 `set_access` 增加 `deny_visitor`，透传 `denyVisitor`。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条测试扩展：移除后再经 `/requests` 重新提交回到 pending、再次批准后 `deny_visitor` 拒绝，断言 ACL 移除、申请状态 denied、分享页 403。
- **验证读数**：share-live 与 mcp 两文件 **17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：尚未实现独立主人 HTTP 管理路由（目前通过 MCP `share_artifact` 审批/拒绝，均可调管理员接口需鉴权）、按邮箱哈希 ACL、按地址 20 次/小时限流与 500 条上限；`artifact_repl`、`signedin.go` 登录态远端查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 391 批（2026-12-24）：受邀分享页访问申请表单

- **缺口与目标**：邀请模式下未获批准的访客只看到纯文本 403，无法在页面里直接申请访问；上游分享落地页会向访客提供申请入口。本批复用 `POST /api/shares/:shareId/requests`，给浏览器请求返回带申请表单的落地页。
- **实现**：
  - `apps/api/src/routes/magpie-artifacts-share.ts`：`inviteGate` 在 GET 且 `Accept` 含 `text/html` 时调用 `accessRequestReply`，返回 403 HTML 落地页（标题固定为 `Shared page`，不泄露标题/描述）；表单收集姓名/备注并 `fetch` POST `/api/shares/<id>/requests`，按返回状态提示已发送或已授权刷新；页面带随机 nonce 的 CSP（`default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-…'; connect-src 'self'; frame-ancestors 'none'`）、`nosniff`、`no-referrer`、`no-store`。非 HTML 请求维持纯文本 403。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条测试补充 `accept: text/html` 断言返回 HTML、含 nonce CSP、含申请按钮与接口路径、不泄露内部标题/ACL 字样。
- **验证读数**：share-live **8/8 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：尚未接入按邮箱身份登录与邀请邮件；分享页目前仅有申请表单，没有评论/版本切换等访客界面；`artifact_repl`、`signedin.go` 登录态远端查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 392 批（2026-12-24）：分享运行时访客显示名取自访问申请

- **缺口与目标**：分享页运行时 `viewer.name` 恒为空字符串；访客提交访问申请时已留姓名，批准后页面仍无法使用该显示名。本批复用 `share.requests` 的申请记录填充访客显示名。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：`sharedPageRuntimeConfig` 按 `visitorId` 查找访问申请记录，`viewer.name` 返回 `asked?.name ?? ''`，未申请访客仍为空字符串。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条测试在批准后断言 `cfg.viewer` 含 `name: '访客甲'`。
- **验证读数**：share-live **8/8 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：访客显示名仅来自其最近一条申请记录，尚未接入邮箱登录头像/身份体系；`artifact_repl`、`signedin.go` 登录态远端查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 393 批（2026-12-24）：撤销分享权限后运行时令牌立即失效

- **缺口与目标**：分享运行时只校验访客 token，不重新核对当前访问权限；主人把访问模式切到 invited、移除 ACL 或拒绝申请后，已发出 token 仍可继续读写分享副本 db/server/端点、订阅 SSE 与连房间。本批对齐上游“撤销访问即失效”边界。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：新增 `assertLiveShareAccess(share, request, visitorId)`，邀请模式下要求请求携带有效邀请 Cookie 或访客在 ACL 内，否则抛 `ArtifactRuntimeError('not_granted', ..., 403)`；接入 `handleShareRuntimePost` 的 endpoints/server/db 三分支、`serveShareServerEvents`、`serveShareEvents` 与 `attachSharedRoomSocket`。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条在 ACL 移除后用旧 token 调 db 断言 403 `not_granted`；第 4 条受邀访客读 db 改为携带邀请 Cookie（验证运行时确实按邀请 Cookie 放行）。
- **验证读数**：share-live **8/8 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：权限收紧基于每次请求现读分享记录，已打开的 SSE/房间不会主动断开（仅后续请求被拒）；尚未实现邮箱身份；`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 394 批（2026-12-24）：分享权限变化主动收尾已打开的 SSE 与房间

- **缺口与目标**：第 393 批只拒绝后续请求，已打开的分享 SSE 与房间 WebSocket 不会因访问模式/ACL 变化或邀请链接撤销而断开。本批复用现有制品事件总线广播 `shareAccessChanged`，让已打开的访客连接主动收尾。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-events.ts`：`ArtifactEvent` 增加 `shareAccessChanged`；新增 `emitArtifactShareAccessChanged(id)`。
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`setShareAccess` 写盘后与 `revokeShareInviteLink` 撤销后广播 `emitArtifactShareAccessChanged(id)`。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：分享 db/server SSE 遇 `shareAccessChanged` 调用 `cleanup()` 并结束响应；房间 WebSocket 以 4403 `access changed` 关闭并 cleanup。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条在第二次批准后打开 db SSE 流，调用 `deny_visitor` 后断言流 3 秒内结束。
- **验证读数**：share-live **8/8 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：任一 ACL/角色/邀请链接变化会关闭所有已打开的分享连接（访客重连后按新权限判定），尚未按访客粒度只断开被撤销者；邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 395 批（2026-12-24）：公开分享申请即批准与申请记录保留最新 500 条

- **缺口与目标**：公开（anyone）分享本身无需审批，但访客提交访问申请时仍会生成 pending 记录并占用待审批名额；同时上游限制每个分享保留最新 500 条申请，我方仅限制 pending 100 条、总记录无上限。本批对齐这两条语义。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`createShareAccessRequest` 在 `record.access !== 'invited'` 时直接返回 `status: 'approved'` 且不落盘、不写入申请列表；邀请模式下新增申请后若记录超过 500 条，按 `created` 升序保留最新 500 条。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 9 条测试，公开分享提交申请返回 approved，且主人 `access` 查询 `requests` 长度为 0。
- **验证读数**：share-live **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：尚未实现按来源地址 20 次/小时限流；最新 500 条裁剪未单独用 501 条夹具覆盖（逻辑为时间排序截尾）；邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 396 批（2026-12-24）：访问申请按分享与来源地址限流 20 次/小时

- **缺口与目标**：上游规定同一地址每小时最多提交 20 次访问申请；我方此前只按访客去重、按待审批总数限流，没有来源地址限流。本批在分享路由层补齐进程内限流。
- **实现**：
  - `apps/api/src/routes/magpie-artifacts-share.ts`：新增 `allowAccessRequest(shareId, ip, now)`，按 `分享 id + 请求 IP` 保留 1 小时滑动窗口计数，上限 20 次；超限返回 429 `too many access requests from this address`；映射超过 1 万键时先清理过期键、仍超限则清空防内存膨胀。`handleAccessRequest` 在发访客 Cookie 后调用限流。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 10 条测试，连续 20 次请求均 200，第 21 次返回 429 且提示限流。
- **验证读数**：share-live **10/10 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：限流为单进程内存近似，多实例/重启后不共享；501 条裁剪夹具未单独测试；邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 397 批（2026-12-24）：权限变化按访客粒度复核并收尾

- **缺口与目标**：第 394 批任一 ACL/邀请链接变化会关闭所有已打开的分享 SSE 与房间连接，误伤仍有权访问的访客。本批改为收到 `shareAccessChanged` 后重新读取分享记录，只对不再有权限的访客收尾。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：抽取出布尔函数 `visitorMayAccess(share, request, visitorId)`（邀请模式下看邀请 Cookie 或 ACL），`assertLiveShareAccess` 复用；分享 db/server SSE 与房间 WebSocket 在 `shareAccessChanged` 时异步 `resolveSharedArtifact` 重新判定，仅在分享不存在或访客不再满足权限时调用 `cleanup()`/结束流（房间仍以 4403 `access changed` 关闭）；`deleted`/`shareStopped` 继续无条件收尾。
- **验证读数**：既有 share-live **10/10 通过**（第 8 条覆盖拒绝后 SSE 断开、第 7 条覆盖取消分享关闭房间）；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：未新增“无关 ACL 变更不关闭现有连接”的专门测试；邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 398 批（2026-12-24）：补充无关 ACL 变更不断开现有连接的回归测试

- **缺口与目标**：第 397 批改为按访客复核权限，需要测试钉住“无关 ACL 变更不影响仍有权限访客的已打开 SSE”。
- **实现**：
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条在打开的 db SSE 流上先执行 `set_access invite_email=other@example.com`，用 `Promise.race` 等待 400ms 断言流未结束（未收到 done）；随后 `deny_visitor` 原访客，复用同一个挂起读断言流在 3 秒内结束。
- **验证读数**：share-live **10/10 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实浏览器/真机截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 399 批（2026-12-24）：MCP 工具 `share_artifact` 支持撤销邀请链接

- **缺口与目标**：服务层已有 `revokeShareInviteLink`，HTTP 路由也有撤销入口，但 `share_artifact` MCP 工具只有 `invite_link` 没有 `revoke_link`，智能体无法自行作废已发出的邀请链接。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`share_artifact` 动作枚举与动作白名单新增 `revoke_link`，参数新增 `link_id`（也接受 `invite_token` 作为链接 ID/令牌回退）；缺少参数返回 `bad_request`；调用 `revokeShareInviteLink` 返回 `{ id, revoked }`。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 4 条在邀请链接消费断言后追加经 MCP `revoke_link` 撤销（按 `link_id` 返回 `revoked:true`）、重复撤销（按 `invite_token` 返回 `revoked:false`），并断言原链接打开页面 403、旧 Cookie 写入 db 403。
- **验证读数**：share-live 与 mcp 共 **19/19 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **边界说明**：本次未改表结构；撤销后运行期请求按最新分享记录复核，既有权限变化收尾逻辑覆盖已打开流。邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 列表 icon 展示、真实截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 400 批（2026-12-24）：访问申请支持按申请 ID 直接审批/拒绝

- **缺口与目标**：访问申请记录已有稳定 `id`，上游站点接口按 `POST /api/shares/:id/requests/:requestId` + `{decision:"approve"|"deny", role}` 处理；我方此前只能按访客 ID 邀请/拒绝，缺少“拿到申请 ID 直接裁决”的入口。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：`ShareAccessPatch` 新增 `decideRequestId`、`decision`。`setShareAccess` 在分享锁内按申请 ID 定位记录：`decision="approve"` 时把申请访客写入 ACL（`invite_role` 默认 `view`，显示名取申请姓名），`deny` 时移出 ACL；同时把该申请状态改为 `approved`/`denied`。decision 非二者抛 `bad_request`，申请不存在抛 `not_found`，与 `inviteVisitor`/`denyVisitor` 同时出现抛 `bad_request`；写盘后沿用既有 `emitArtifactShareAccessChanged` 通知在线连接。
  - `apps/api/src/services/relay-magpie-artifacts-mcp.ts`：`share_artifact` 的 `set_access` 新增 `request_id`、`decision` 参数并透传至上述补丁，仍由工具所有者的鉴权入口保护（未新增匿名站点写接口）。
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条改为用申请 ID + `decision:"approve"` + `invite_role:"edit"` 审批，随后继续断言 ACL、访客页权限与姓名；后续拒绝与流收尾断言保持覆盖。
- **验证读数**：share-live 与 mcp 共 **19/19 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用现有 `setShareAccess` 分享锁、ACL 结构、`requireRole` 校验与权限变更事件，不新建独立存储或第二套申请状态机。
- **边界说明**：按申请 ID 的裁决只通过 MCP/所有者侧开放；匿名站点仍只允许提交申请，不能自行审批。邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 展示、真实截图验收与生产部署仍未完成。

### 第 401 批（2026-12-24）：接入申请按 ID 的拒绝路径与再申请回归测试

- **缺口与目标**：第 400 批已支持按申请 ID 同意/拒绝，但测试只覆盖了同意路径；需要钉住按 ID 拒绝、被拒后再次申请、默认只读角色与申请姓名标签。
- **实现**：
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：第 8 条在访客被拒后经 `/api/shares/<id>/requests` 复用访客 Cookie 再申请，断言返回同一申请 ID 且状态回到 `pending`；按申请 ID `decision:"approve"`（不传角色）断言 ACL 为 `{ subject: visitor, role: "view", label: "访客甲" }`、申请状态 `approved`；再按同一申请 ID `decision:"deny"` 断言 ACL 移除、状态 `denied`。
- **验证读数**：share-live **10/10 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：全部调用第 400 批的 `setShareAccess` 按 ID 裁决与现有申请接口，无新增实现。
- **边界说明**：邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 展示、真实截图验收与生产部署仍未完成；未写生产库、未外发网络。

### 第 402 批（2026-12-24）：访问申请记录超过 500 条时的裁剪夹具测试

- **缺口与目标**：`createShareAccessRequest` 对邀请模式下的申请记录按创建时间升序保留最新 500 条，但此前没有专门夹具钉住裁剪行为。
- **实现**：
  - `apps/api/tests/relay-magpie-artifacts-share-live.test.ts`：新增第 11 条测试。预置分享记录 500 条已拒绝状态的历史申请（创建时间 1..500），带新访客 Cookie 提交一次 `/requests`；断言返回 `pending`、落盘记录仍为 500 条、最旧 `seed-0001` 被裁掉、新申请保留且姓名正确、记录按 `created` 升序排列。
- **验证读数**：share-live **11/11 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接使用现有申请路由、`artifactFolder` 与分享记录文件，不新增实现。
- **边界说明**：其余未完成项（邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 展示、真实截图验收、生产部署）保持不变。

### 第 403 批（2026-12-24）：页面运行时遥测持久化到制品目录

- **缺口与目标**：页面上报的运行时遥测此前只存在进程内存，进程重启或多进程检查时读不到历史事件。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-telemetry.ts`：新增 `artifactTelemetryPath`（`<artifact>/telemetry.json`），`recordArtifactTelemetry` 改为异步并在写入内存后以临时文件+原子重命名落盘（成功 0600；失败静默清理临时文件，不影响页面请求）；新进程内存为空时先读盘历史再追加以保留最多 50 条；`recentArtifactTelemetry` 合并磁盘与内存事件、去重按键 `at+kind+message+source`、按时间升序返回并按版本过滤。
  - `apps/api/src/services/relay-magpie-artifacts-runtime-api.ts`：遥测接口 `await recordArtifactTelemetry`，确保响应返回前已落盘。
  - `apps/api/tests/relay-magpie-artifacts-check.test.ts`：上报后断言 `telemetry.json` 存在；`resetArtifactTelemetryForTests` 清空内存模拟重启，断言 `recentArtifactTelemetry` 与 `artifact_check v1` 仍读回 2 条事件。
- **验证读数**：check 测试文件 **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用现有遥测模型/上限与 `artifactFolder`，不新增存储引擎或第二套检查逻辑。
- **边界说明**：每分钟 60 次限流仍为进程内计数；邮箱身份、`artifact_repl`、远端登录态查看器、Web/RN 展示、真实截图验收与生产部署仍未完成。

### 第 404 批（2026-12-24）：分享访客邮箱验证码验证与邮箱 ACL 生效

- **缺口与目标**：之前访客只有匿名 Cookie，`invite_email` 只写名单不生效；本次按上游邮箱登录思路补齐“发 6 位验证码 → 验证 → 账号绑定 → 邮箱 ACL 生效”，复用项目已有 `sendEmail`。
- **实现**：
  - `apps/api/src/services/relay-magpie-artifacts-share.ts`：
    - 分享记录新增可选 `visitorEmails`（访客 id → 小写邮箱 SHA-256，不保存明文邮箱）、`emailChallenges`（挑战 id、邮箱哈希、HMAC 验证码哈希、创建/过期时间、错误次数）、`emailSends`（发送历史用于每小时每邮箱最多 5 次限流），读取/写回/重新分享均保留。
    - `shareAclRole` 先按访客 id 精确匹配，再按该访客已验证的邮箱哈希匹配 ACL 中的邮箱条目。
    - 新增 `requestShareVisitorEmailCode`：生成 6 位随机码，用分享 token 做 HMAC 绑定挑战 id；同邮箱新码替换旧码；保存后经现有 `email-service.sendEmail` 发送（未配置 SMTP 降级 stub 时删除挑战并返回 `mail:false`）。
    - 新增 `verifyShareVisitorEmailCode`：10 分钟过期、最多 5 次错误尝试、常量时间比较；成功后记录访客邮箱哈希，若该邮箱已有账号则复用已有访客 id（换设备同一账号），否则沿用当前访客 id（保留访客已有数据），并广播权限变化事件。
  - `apps/api/src/services/relay-magpie-artifacts-share-live.ts`：页面运行配置 `viewer.guest` 按访客是否已验证邮箱返回，已验证为 `false`。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：新增 `POST /api/shares/:shareId/visitors/email` 与 `POST /api/shares/:shareId/visitors/email/verify`；验证成功且账号 id 变化时用既有 `appendSetCookie` 覆盖访客 Cookie。响应不回显邮箱或验证码。
  - `apps/api/tests/relay-magpie-artifacts-share-email.test.ts`：新增 1 条端到端测试，模拟邮件服务捕获验证码；覆盖非法邮箱 400、发送与挑战、错码 400、正确验证后邮箱 ACL 给 `edit` 且 `guest:false`、第二设备验证复用同一访客账号并收到覆盖 Cookie、同邮箱第 6 次发送 429。
- **验证读数**：share-email、share、share-live 三文件合计 **17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用现有 `sendEmail`、`appendSetCookie`、`shareAclRole`、`withShareLock` 与权限变更事件，没有新建邮件服务或第二个 ACL 体系。
- **边界说明**：邮箱账号仍按单个分享存放（尚未做成跨分享全局账号）；尚未加面向访客的邮箱验证页面 UI、OwnerLink；`artifact_repl`、Web/RN 展示、真实截图验收与生产部署仍未完成。

### 第 405 批（2026-12-24）：受邀分享落地页加入访客邮箱验证表单

- **缺口与目标**：第 404 批后端已支持发码/验码，但被邀请模式拦截页只有“申请访问”表单，访客没有验证邮箱的入口。
- **实现**：
  - `apps/api/src/routes/magpie-artifacts-share.ts`：`accessRequestReply` 落页面新增“Sign in with email”区域（邮箱输入 + 发送验证码、6 位验证码输入 + 验证邮箱）；沿用同一 CSP nonce 与 `connect-src 'self'`，不引入外部资源；发送返回 `mail:false` 时提示该服务器未开启邮箱登录；验证成功提示并刷新页面，后续由服务端按邮箱 ACL 放行。保留原有访客申请表单与其逻辑不变。
  - `apps/api/tests/relay-magpie-artifacts-share-email.test.ts`：新增落地页断言，403 HTML 带 nonce CSP、包含 `ef`/`cf` 表单、`/visitors/email` 路径与“Verify email”，同时保留“Request access”。
- **验证读数**：share-email 与 share-live 共 **12/12 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `accessRequestReply` 落地页与 CSP 模板、404 批次的接口，不新建页面/前端工程。
- **边界说明**：仅覆盖受邀模式拦截页；正常分享页不显示登录条（上游 wrapper 站点条未做）；其余未完成项保持不变。

### 第 406 批（2026-12-24）：邮箱验证码安全边界回归测试

- **缺口与目标**：第 404 批实现了验证码过期、错误次数上限与同邮箱新码替换，但缺少专门测试钉住这些安全边界。
- **实现**：
  - `apps/api/tests/relay-magpie-artifacts-share-email.test.ts`：新增第 2 条测试。同一邮箱连续发两次码，断言旧码旧挑战 400、新码新挑战 200；再发第三码连续输错 5 次均 400，随后即使输入正确码也 400；再发第四码并把 share.json 中该挑战 `exp` 改为已过期，正确码验证返回 400。
- **验证读数**：share-email **2/2 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接通过 HTTP 路由测试现有实现，未新增测试后门或生产代码。
- **边界说明**：其余未完成项（全局跨分享邮箱账号、OwnerLink、`artifact_repl`、Web/RN 展示、真实截图验收、生产部署）保持不变。

### 第 407 批（2026-12-24）：一次性店主链接（OwnerLink）与店主身份识别

- **缺口与目标**：上游 `OwnerLink`（`POST /api/shares/:id/owner` + `#owner=` 一次性链接）让店主在没有邀请码/ACL 的情况下直接以店主身份进入分享页；此前缺此能力。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：分享记录新增 `ownerLinks`（一次性码 SHA-256 与过期时间）和 `ownerVisitors`（换取后的长期访客密钥）；新增 `shareVisitorIsOwner`、`createShareOwnerLink`（24 小时有效、最多保留 20 条）、`exchangeShareOwnerCode`（分享锁内一次性消费、`timingSafeEqual` 比对、生成随机访客密钥并持久化）。
  - `relay-magpie-artifacts-share-live.ts`：`visitorMayAccess` 对店主直接放行；`shareWriterRole` 返回 `owner`；页面运行时配置 `viewer.owner=true`、`guest=false`、`canEdit=true`、名称 `Owner`。
  - `routes/magpie-artifacts-share.ts`：新增 `POST /api/shares/:shareId/owner` 交换一次性码并写 HttpOnly 访客 Cookie；落地页与正常分享页注入 `ownerExchangeScript`，浏览器读取 `#owner=` 后自动交换并刷新。
  - `relay-magpie-artifacts-mcp.ts`：`share_artifact` 新增 `owner_link` 动作，返回 `{url, expiresIn}`。
  - 新增 `tests/relay-magpie-artifacts-share-owner.test.ts`：受邀模式下访客 403 且落地页带交换脚本；兑换成功后以店主身份访问 200、`viewer.owner=true`、数据库写入 200；同一链接二次兑换 400，错误码 400，伪造运行令牌写入 403。
- **验证读数**：相关 5 个测试文件 **28/28 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有分享记录读写/锁、访客 Cookie、落地页模板与运行时权限判定；未新建页面或第二套身份体系。
- **边界说明**：店主密钥为访客 Cookie 形态（HttpOnly）；`DELETE /api/visitors/me` 设备密钥撤销、全局跨分享邮箱账号、`artifact_repl`、Web/RN 展示、真实截图验收与生产部署仍未完成。

### 第 408 批（2026-12-24）：访客邮箱验证码按来源网络限流

- **缺口与目标**：上游规定同一网络每小时最多 20 次邮箱验证码发送；此前只有同一邮箱每小时 5 次限制。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：分享记录新增 `emailNetSends` 时间戳数组（保留/重新分享时继承）；`requestShareVisitorEmailCode` 新增 `options.ip`，在分享锁内统计最近 1 小时网络发送次数，达到 20 次抛 `too_many_requests`（映射 429）。
  - `routes/magpie-artifacts-share.ts`：发码路由传入 `{ ip: request.ip }`。
  - `tests/relay-magpie-artifacts-share-email.test.ts`：新增第 3 条测试，同网络连续 20 个不同邮箱发码均 200，第 21 个 429 且实际发信仍为 20 次。
- **验证读数**：share-email/share-owner/share-live **15/15 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用现有分享锁、`emailSends` 持久化模式与错误码映射，未新增中间件或第二套限流器。
- **边界说明**：网络维度按单个分享统计，未做跨分享共享计数；进程内访问申请限流与其余未完成项不变。

### 第 409 批（2026-12-24）：访客退出当前设备（`DELETE /api/shares/:shareId/visitors/me`）

- **缺口与目标**：上游支持结束当前设备密钥的登录态；此前访客运行令牌无设备维度，退出无法只撤销单台设备。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：分享记录新增 `revokedDevices`（最多 500 个）；新增 `revokeShareDevice` 在分享锁内记录被撤销的设备密钥。
  - `relay-magpie-artifacts-share-live.ts`：新增 `ensureShareDevice` 读写 `magpie_device_<shareId>` HttpOnly Cookie；`shareRuntimeToken` 支持带设备维度的三段令牌 `visitor.device.sig`（签名覆盖分享、访客与设备），无设备参数时保留旧两段格式兼容；`verifyShareRuntimeToken` 校验三段签名后读取分享记录并拒绝已撤销设备；`sharedPageRuntimeConfig` 传入设备标识签发三段令牌。
  - `routes/magpie-artifacts-share.ts`：分享页签发设备 Cookie 并传给运行时配置；新增 `DELETE /api/shares/:shareId/visitors/me`，撤销当前设备密钥并清除访客/设备两个 Cookie，返回 `{ok, revoked}`。
  - 新增 `tests/relay-magpie-artifacts-share-device.test.ts`：页面下发两枚 Cookie 与三段令牌；同访客第二设备获得独立设备密钥与令牌；退出只使第一台设备旧令牌 403，第二台设备仍 200，退出响应清除 Cookie。
- **验证读数**：share-device/share-live/share-owner/share-email **16/16 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 42 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有访客 Cookie、运行令牌 HMAC 签名与分享锁；仅在原函数上扩展设备参数和撤销列表，旧两段令牌继续可用。
- **边界说明**：退出清空当前设备访客与设备 Cookie，已撤销设备列表随分享记录保存；跨分享全局邮箱账号、`artifact_repl`、Web/RN 展示、真实截图验收与生产部署仍未完成。

### 第 410 批（2026-12-24）：跨分享全局邮箱账号（`magpie_account` Cookie）

- **缺口与目标**：此前邮箱验证只把邮箱哈希记在单个分享的 `visitorEmails`，访客在另一个分享仍需重新验证；本次实现同一部署内跨分享生效的全局邮箱账号。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：新增 `SHARE_ACCOUNTS_NAME`（`<artifactsDir>/visitor-accounts.json`）与账号存储读取；新增 `shareAccountToken`（用部署页密钥 HMAC 签发 `emailHash.sig`）、`verifyShareAccountToken`（校验签名与账号已登记）、`registerShareAccount`（登记账号并返回 Cookie 令牌）、`bindShareVisitorAccount`（将验证邮箱绑定到指定分享的当前访客并持久化 `visitorEmails`）。
  - `routes/magpie-artifacts-share.ts`：邮箱验证成功写 `magpie_account` HttpOnly 长 Cookie；分享页与 `_blob` 资源路由在邀请闸门前验证账号 Cookie 并绑定当前访客（`inviteGate` 增加 `visitorOverride`，首次访问无访客 Cookie 也能直接通过受邀校验）；退出当前设备时同时清除 `magpie_account`。
  - 新增 `tests/relay-magpie-artifacts-share-account.test.ts`：在分享 A 验证 bob 邮箱取得全局账号 Cookie；携带它在另一个受邀分享 B 直接 200、访客自动绑定、`viewer.canEdit=true` 且可写数据库；未授权邮箱的分享 C 仍 403；伪造签名 Cookie 403；退出响应清除 `magpie_account`。
  - 更新 `tests/relay-magpie-artifacts-share-email.test.ts`：验证成功且访客不变时不重设访客 Cookie，但仍下发 `magpie_account`。
- **验证读数**：account/email/device/live/owner 五个测试文件 **17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有部署页密钥 HMAC（`artifactPageToken`）、分享锁、ACL 邮箱哈希匹配与 Cookie 解析，未引入外部账号系统。
- **边界说明**：全局账号 Cookie 为无状态签名令牌，退出仅清浏览器 Cookie 并撤销当前设备运行令牌；已签发到其他设备的账号令牌不单独撤销。`artifact_repl`、Web/RN 展示、真实截图验收与生产部署仍未完成。

### 第 411 批（2026-12-24）：取消分享时取回访客写入的分享副本数据

- **缺口与目标**：上游 `RestoreDocs` 在停止分享时把分享副本的数据库整体取回作者制品；此前 `unshareArtifact` 直接删除 `share-store`，访客在分享期间写入的数据会丢失。
- **实现**：
  - `relay-magpie-artifacts-share-store.ts`：新增 `takeBackShareStore`，读取分享副本 `share-store/<shareId>/data.json`，校验 `docs`/`collections` 结构后整体写回作者 `data.json`（临时文件+重命名，权限 0600）；`rev` 取分享副本与本地较大值，只增不减；副本数据损坏时抛错且不覆盖本地。
  - `relay-magpie-artifacts-share.ts`：`unshareArtifact` 在清理副本前，若分享记录 `data:true` 则先执行 `takeBackShareStore`，失败则中止取消分享并保留双方数据。
  - `tests/relay-magpie-artifacts-share-live.test.ts`：停止分享后追加断言，访客通过分享端点写入的 `items/a`（endpoint）与 reducer 写入的 `items/server-note`（endpoint）都回到作者制品，且 `share-store` 仍被清理。
- **验证读数**：share-live **11/11 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `shareStoreFolder`/`artifactFolder` 与数据文件协议，未新增第二套数据库。
- **边界说明**：只处理声明 db 的分享副本；server 状态与上传文件仍按既有隔离方式在 `share-store` 清理，不回写作者 server 状态。其余历史未完成项不变。

### 第 412 批（2026-12-24）：店主链接改用安全交换页，避免一次性码暴露给制品脚本

- **缺口与目标**：第 407 批把 `#owner=` 交换脚本注入所有分享 HTML；普通制品页允许作者脚本和外部 HTTPS 连接，恶意/导入制品可在交换前读取 `location.hash` 中的一次性店主码并外传。改为先打开服务器生成的独立安全交换页，再跳回制品页。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：`createShareOwnerLink` 返回 `.../s/<id>?owner=1#owner=<code>`。
  - `routes/magpie-artifacts-share.ts`：新增 `ownerExchangeReply`，在 `/s/:shareId/*` 进入访客绑定和邀请闸门前拦截 `?owner=1`，返回带 nonce CSP 的独立 HTML（只允许同源连接执行内联交换脚本），交换成功跳转到干净的 `location.pathname`；移除向正常制品 HTML 注入交换脚本的逻辑；受邀拦截落地页保留脚本以兼容旧链接。
  - 更新 `tests/relay-magpie-artifacts-share-owner.test.ts`：校验新链接格式、`?owner=1` 安全页 200 且带 nonce、兑换后正常制品页不再包含 `data-magpie-owner-exchange`。
- **验证读数**：owner/account/live **13/13 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `POST /api/shares/:shareId/owner` 兑换逻辑与 `ownerExchangeScript`，只改承载页面与注入位置。
- **边界说明**：受邀页仍保留同一段交换脚本，但该页是服务器生成的受信模板而非制品 HTML；其余历史未完成项不变。

### 第 413 批（2026-12-24）：全局邮箱账号令牌改为可撤销的设备会话

- **缺口与目标**：第 410 批的全局账号 Cookie `magpie_account` 是无状态两段令牌，访客退出登录只清浏览器 Cookie，已签发令牌仍可在其他设备继续使用，无法按设备撤销。改为带会话 id 的三段令牌并登记服务端会话。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：`visitor-accounts.json` 增加 `sessions` 映射（最多保留 5000 个会话，按创建时间淘汰最旧）；`shareAccountToken(emailHash, sessionId)` 签名绑定邮箱哈希与会话 id，输出 `emailHash.sessionId.sig`；`verifyShareAccountToken` 校验三段格式与签名，并要求账号已登记且会话归属该邮箱；`registerShareAccount` 每次登记生成新的会话 id；新增 `revokeShareAccountToken` 校验签名后移除对应会话，其他设备会话不受影响。
  - `routes/magpie-artifacts-share.ts`：访客退出接口读取 `magpie_account` 并调用 `revokeShareAccountToken`，响应新增 `accountRevoked` 字段；同时清 Cookie。
  - 更新 `tests/relay-magpie-artifacts-share-account.test.ts`：断言三段令牌、伪造末段签名 403、退出返回 `accountRevoked: true`，并用退出前的旧账号令牌重放访问其他分享得到 403。
- **验证读数**：全部分享测试 5 文件 **17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：原地扩展 `share.ts` 的全局账号存储和既有 `artifactPageToken`/`withShareLock`/`atomicWrite`，未另建账户体系；退出撤销接入现有 `DELETE /api/shares/:shareId/visitors/me`。
- **边界说明**：升级前签发的两段旧账号令牌因缺少服务端会话不再通过验证（需重新验证邮箱一次）；本批只撤销账号会话，设备会话撤销仍按第 409 批逻辑各管各的；其余历史未完成项不变。

### 第 414 批（2026-12-24）：访问申请限流持久化到分享记录

- **缺口与目标**：访问申请“每个分享 + 来源地址每小时 20 次”的限流此前放在路由进程内的内存表，多实例部署或进程重启后计数清零，等于限流可被重启绕过。改为在分享记录锁内校验并落盘，只保存来源地址的 SHA-256 哈希，不保存明文地址。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：`ArtifactShareRecord` 新增 `accessRequestNetSends?: Array<{ ipHash: string; at: number }>`；`readShareRecord` 读取时按 64 位十六进制哈希和数字时间戳白名单过滤；导出 `ACCESS_REQUEST_NET_SENDS_PER_HOUR = 20`；`createShareAccessRequest` 增加第 6 个可选参数 `{ ip, now }`，在文件锁内清理窗口外记录、校验同一网络哈希一小时内已达 20 次即抛 `too_many_requests`，记录最多保留最近 1000 条；开放分享与 ACL 已授权直接返回的路径也会写回限流记录。
  - `routes/magpie-artifacts-share.ts`：删除进程内 `accessRequestHits` 表和 `allowAccessRequest`，访问申请路由把 `request.ip` 作为第 6 参数传给服务层统一限流（429 仍由既有 `ArtifactError` 分支返回）。
  - 更新 `tests/relay-magpie-artifacts-share-live.test.ts`：第 21 次请求 429 后读取 `share.json`，断言限流记录恰好 20 条、每条的 `ipHash` 是 64 位十六进制、记录中不含明文 `127.0.0.1`。
- **验证读数**：全部分享测试 5 文件 **17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用现有 `withShareLock` 文件锁、`ArtifactError('too_many_requests')` 与路由 429 分支，扩展既有访问申请服务而不是另写中间件；限流窗口/阈值口径与第 408 批邮箱发码网络限流保持一致。
- **边界说明**：来源地址取 Fastify 的 `request.ip`，反向代理后的真实客户端地址仍取决于既有部署的代理信任配置；被限流拒绝的请求不写入记录；其余历史未完成项不变。

### 第 415 批（2026-12-24）：页面遥测每分钟限流持久化到磁盘

- **缺口与目标**：第 403 批已把遥测事件写入 `telemetry.json`，但“每制品每分钟最多 60 次”的计数仍在进程内存，多实例或重启可绕过。改为在制品目录内用文件锁读写独立限流文件，计数原子落盘。
- **实现**：
  - `relay-magpie-artifacts-telemetry.ts`：删除进程内 `telemetryRate` 表；新增 `artifactTelemetryRatePath`（`<artifact>/telemetry-rate.json`）和原子写盘逻辑；`artifactTelemetryRateAllow` 改为异步，在 `.telemetry-rate-lock` 文件锁内读取磁盘时间戳、过滤 60 秒窗口外记录、达到 60 条返回 false，否则追加当前时间并写回 `{version:1, rate}`；`resetArtifactTelemetryForTests` 只清内存事件缓冲，磁盘事件与限流计数保留。
  - `relay-magpie-artifacts-runtime-api.ts`：遥测上报处理函数改为 `await artifactTelemetryRateAllow(ref.id)`。
  - 更新 `tests/relay-magpie-artifacts-check.test.ts`：命中 429 后断言 `telemetry-rate.json` 存在，调用 `resetArtifactTelemetryForTests()` 清内存模拟重启后再次上报仍为 429。
- **验证读数**：`relay-magpie-artifacts-check.test.ts` **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `relay-magpie-file-lock.ts` 文件锁和遥测模块原有的原子写入模式，在原限流函数上改异步落盘，未新增中间件或第二套限流器。
- **边界说明**：限流计数按制品独立，不跨制品共享；空消息请求仍在进入消息解析前占用一次额度（保持原有行为）；其余历史未完成项不变。

### 第 416 批（2026-12-24）：`out_dir` 写盘边界与路径逃逸防护

- **缺口与目标**：对标上游 `artifacts_places.go` 的 `outDir`/`artifactOut.write`：上游 `out_dir` 只允许落在调用方工作目录或系统临时目录（跟随软链接后判断），拒绝 `.git`/`.ssh` 等隐藏目录、家目录的 `AppData`/`Library`，写文件时拒绝隐藏名与已存在的同名文件；此前本仓 `artifact_data` 的 `out_dir` 仅做普通路径拼接，任意绝对路径、隐藏目录、符号链接逃逸都能写入。
- **实现**：
  - `relay-magpie-artifacts.ts`：抽出 `spellLocalPath` 复用 `~`/`file://` 展开；新增导出 `resolveArtifactOutDir(raw, callerDir, options)`：解析不存在的尾部路径并用真实路径跟随软链接，只允许位于调用方工作目录或系统临时目录之内（排除文件系统根目录），拒绝隐藏路径段和家目录里的 `AppData`（Windows）/`Library`（macOS），不存在时按 `0700` 创建目录，返回解析后的真实路径；错误统一为 `ArtifactError('bad_out_dir')`。
  - `relay-magpie-artifacts-mcp.ts`：`artifact_data` 的 `get`/`list`/`query` 三处 `out_dir` 均改走 `resolveArtifactOutDir`；`writeOutDataDocs` 写盘前用 `assertOutFileConfined` 逐段 `lstat` 拒绝符号链接和非法文件名（`..`、反斜杠、点开头），沿用既有 `outDocFilename` 把文档名以点开头的段改写为 `_.` 前缀。
  - 新增 `tests/relay-magpie-artifacts-places.test.ts`（8 例）：相对路径落工作目录并建目录、临时目录绝对路径放行、目录外拒绝且不创建、隐藏目录拒绝、符号链接/目录联接逃逸拒绝、模拟 Windows `AppData` 与 macOS `Library` 拒绝，以及经 MCP `artifact_data get` 的放行/隐藏/目录外三段集成断言。
- **验证读数**：`relay-magpie-artifacts-places.test.ts` 与 `relay-magpie-artifacts-data-ext.test.ts` 合计 **12/12 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `relay-magpie-artifacts.ts` 的路径展开、`ArtifactError` 错误体系与 `artifact_data` 的 `writeOutDataDocs`/`outDocFilename`，只原地扩展解析与写入校验，未另建文件写入服务或路径工具模块。
- **边界说明**：Node 没有 Go `os.Root` 的句柄级隔离，符号链接并发替换窗口仍存在，本批覆盖解析阶段逃逸与写前静态检查；`resolveArtifactLocalPath` 仍供 `publish_artifact` 的 `file_path`/`file_paths` 读取使用，本批只收口 `out_dir` 写入边界；`artifact_check` 的 `out_dir` 仍因未启用无头浏览器而未落到真实写盘；其余历史未完成项不变。

### 第 417 批（2026-12-24）：`sample` 每制品每分钟 60 轮限流持久化到磁盘

- **缺口与目标**：`sample` 页面模型调用接口（`POST /a/<ref>/_api/sample`、call 会话 `modelTurn`、运行时 `send`）共用 `allowArtifactSample` 的每分钟 60 轮限流，但计数表 `rounds` 只存在进程内存，多实例部署或进程重启后额度清零，可绕过限制。改为和遥测限流同口径，锁内读盘计数并原子落盘到 `<artifact>/sample-rate.json`。
- **实现**：
  - `relay-magpie-artifacts-sample-api.ts`：删除进程内 `rounds` Map；新增导出 `artifactSampleRatePath`（`<artifact>/sample-rate.json`）与读盘过滤逻辑；`allowArtifactSample` 改为异步：在 `.sample-rate-lock` 文件锁内读取磁盘时间戳，清理 60 秒窗口外记录，达到 60 条返回 false，否则追加当前时间并原子写盘 `{version:1, rate}`（`0600`、临时文件+重命名，失败清临时文件并抛出）；`resetArtifactSampleState` 只清排队槽位与缓存，不再清限流计数。
  - `relay-magpie-artifacts-runtime-api.ts`、`relay-magpie-artifacts-call.ts`、`relay-magpie-artifacts-sample-api.ts` 内部调用点均改为 `await allowArtifactSample(...)`。
  - 更新 `tests/relay-magpie-artifacts-sample.test.ts`：用合法 26 位制品 id 直接调用限流函数，60 次后断言 `sample-rate.json` 落盘 60 条、第 61 次返回 false，调用 `resetArtifactSampleState()` 模拟清内存后推进窗口再放行，并断言文件只剩新时间戳 1 条。
- **验证读数**：`relay-magpie-artifacts-sample.test.ts` 与 `relay-magpie-artifacts-call.test.ts` 合计 **5/5 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用第 415 批遥测限流的文件锁 + 原子写盘模式，复用 `relay-magpie-file-lock.ts` 的 `acquireFileLock` 与 `artifactFolder` 目录解析，在原限流函数原地改异步，未新增限流模块。
- **边界说明**：同时 2 轮、排队 6 轮的并发槽位 `slots` 仍是单进程内存（跨进程并发槽位共享需要租约/心跳，不在本批范围）；被限流拒绝的请求不写入时间戳；直接调用限流函数的测试需使用合法制品 id；其余历史未完成项不变。

### 第 418 批（2026-12-24）：`out_dir` 导出文件防覆盖保护

- **缺口与目标**：对标上游 `artifacts_places.go` 的 `artifactOut.write`：目标文件已存在且内容不同时不覆盖，内容完全相同则直接视为已写好并返回路径。第 416 批只收口路径边界，`writeOutDataDocs` 仍用普通 `writeFileSync` 直接覆盖同名文件。
- **实现**：
  - `relay-magpie-artifacts-mcp.ts`：`writeOutDataDocs` 写盘改为 `flag: 'wx'` 独占创建；遇到 `EEXIST` 时读取已有内容，与本次序列化结果逐字相同则视为成功返回该路径，不同则抛出 `ArtifactError('bad_out_dir', "<目标> is already there, and isn't written over...")`，原有文件保持不变。
  - 扩展 `tests/relay-magpie-artifacts-places.test.ts`：新增第 9 例，先 `get` 导出到 `export` 两次均成功，再修改文档后导出到同一目录被拒绝且磁盘上原文件仍是旧版本数据。
- **验证读数**：`relay-magpie-artifacts-places.test.ts` 与 `relay-magpie-artifacts-data-ext.test.ts` 合计 **13/13 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：原地修改既有 `writeOutDataDocs` 和 `assertOutFileConfined`，复用 `ArtifactError('bad_out_dir')` 错误通道与既有的目录解析逻辑，未新增写盘工具。
- **边界说明**：`get`/`list`/`query` 文档导出均按同一规则拒绝覆盖不同内容；导出的 JSON 内容包含文档版本等字段，因此同一 `out_dir` 想导出更新后的文档需换目录或先删除旧文件；其余历史未完成项不变。

### 第 419 批（2026-12-24）：`read_artifact` 批量读取 `paths` 与 `out_dir` 落盘

- **缺口与目标**：对标上游 `artifacts_mcp.go` 的 `artifactRead`：上游 `read_artifact` 支持 `paths` 一次读最多 256 个相对路径（空串或 `index.html` 代表页面），并支持 `out_dir` 把读到的页面、辅助文件或 `/_blob/` 资产写到调用方工作目录或临时目录（已有同内容放行、不同内容拒绝覆盖）。本仓 `read_artifact` 之前只支持单 `path` 或单 `asset_id`，既不能批量读取也不能落盘，工具描述与入参也缺这两项。
- **实现**：
  - `relay-magpie-artifacts-mcp.ts`：`read_artifact` 入参新增 `paths`（字符串数组）与 `out_dir`，描述同步补齐；`callArtifactsMcpTool` 把 `caller` 传给 `runRead`。
  - 抽出 `writeOutFile(outDir, name, body)` 统一独占写盘：先用既有 `assertOutFileConfined` 拒绝隐藏名、`..` 与符号链接，再以 `wx` 创建；`EEXIST` 时按字节比较已有内容，相同放行、不同抛 `ArtifactError('bad_out_dir')` 不覆盖。`writeOutDataDocs` 改为调用它，消除两份写盘逻辑。
  - `paths` 模式：校验数组与 256 上限；空串与 `index.html` 统一读页面；其他路径先 `cleanArtifactPath` 再核对当前版本 `files` 清单，缺文件报 `not_found`；文本扩展按 UTF-8 返回 `text`，其余返回 `base64`；传 `out_dir` 时按原相对路径落盘并在结果里列出全部目标路径。
  - 单 `path` / 页面模式：兼容 `path: "index.html"` 读页面；`out_dir` 下页面写 `index.html`，辅助文件按 `filePath` 原路径写盘；资产按 `filePath`/`assetId` 落盘并按内容类型补扩展名（`image/png`→`.png`、`text/plain`→`.txt` 等映射），无 `out_dir` 时保持原有文本或 base64 输出与结构化字段。
  - 新增 `tests/relay-magpie-artifacts-read-paths.test.ts`（4 例）：工具定义声明、批量读页面+文本+JSON+二进制、缺文件/超 256/非数组拒绝、`paths + out_dir` 落盘与重复同内容放行/改内容拒绝、单文件/页面/单文件回显/隐藏目录拒绝、`asset_id + out_dir` 按 `.png` 写出字节一致。
- **验证读数**：`relay-magpie-artifacts-read-paths.test.ts`、`relay-magpie-artifacts-assets-mcp.test.ts`、`relay-magpie-artifacts-mcp.test.ts` 合计 **17/17 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `resolveArtifactOutDir`、`assertOutFileConfined`、`readArtifact`、`readArtifactAsset`、`cleanArtifactPath` 与 `ArtifactError`；把原有 `writeOutDataDocs` 的独占写盘抽成 `writeOutFile` 供数据导出与文件读取共用，未新增存储或路径模块。
- **边界说明**：`paths` 批量读取走既有 `readArtifact`，单文件仍受 `ARTIFACT_MAX_FILE` 上限约束；`out_dir` 仍受第 416 批工作目录/临时目录边界约束，隐藏名与符号链接目标不写；与上游相同，`paths` 存在且非空时优先于 `path`；`asset_id` 分支不读版本文件；其余历史未完成项不变。

### 第 420 批（2026-12-24）：`list_artifacts` 按单个制品列出文件/资产详情与 `public` 别名

- **缺口与目标**：对标上游 `artifacts_mcp.go` 的 `artifactList`：上游 `list_artifacts` 支持 `scope: "public"` 作为分享态过滤，且 `scope: "files"` / `"assets"` 要求带 `id`，分别返回该制品的页面与辅助文件清单（含 `sizeBytes`、`sha256`）和资产分页清单（含 `url`、`contentType`、`sizeBytes`、`createdAt`、`usage`、`next_cursor`）。本仓此前只支持不带 `id` 的聚合过滤，缺少单制品文件/资产详情与 `public` 别名。
- **实现**：
  - `relay-magpie-artifacts-mcp.ts`：`list_artifacts` 入参新增 `id`，`scope` 枚举新增 `public`（内部归一为 `shared`），描述同步更新。
  - 新增 `listOneArtifactFiles`：解析 `id` 后可带版本，读出 `index.html` 与当前版本全部辅助文件，逐个计算字节数并用 SHA-256 生成十六进制摘要，返回 `{id, version, files:[{path,sizeBytes,sha256}]}`；制品或版本不存在时报 `not_found`。
  - 新增 `listOneArtifactAssets`：确认制品存在后按 `limit`/`cursor` 分页返回 `{id, assets:[{id,url,contentType,sizeBytes,createdAt}], usage:{files,bytes,maxFiles,maxBytes}, next_cursor}`，游标与上游一致使用数字字符串。
  - 游标解析兼容纯数字字符串与原有 base64url JSON 两种格式；不带 `id` 的 `scope: files/assets` 继续保留原有“筛选有文件/资产的制品”行为，避免破坏既有调用方。
  - 新增 `tests/relay-magpie-artifacts-list-detail.test.ts`（2 例）：校验工具声明、单制品文件大小与 SHA-256、资产分页与 `usage` 字段、缺失制品报错、`public` 与 `shared` 等价过滤。
- **验证读数**：`relay-magpie-artifacts-list-detail.test.ts`、`relay-magpie-artifacts-mcp.test.ts`、`relay-magpie-artifacts-read-paths.test.ts` 合计 **15/15 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `parseArtifactRef`、`readArtifactMeta`、`artifactsDir`、`listArtifactAssets` 与 `ArtifactError`，在原 `runList` 入口原地扩展分支与游标格式，未新增列表服务。
- **边界说明**：单制品文件清单不分页（与上游一致），资产清单按 `limit` 分页；`public` 过滤沿用本仓 `sharedArtifact` 判定；不带 `id` 的 `files`/`assets` 仍为聚合筛选，与上游“必须带 id”存在有意保留的向后兼容差异；其余历史未完成项不变。

### 第 421 批（2026-12-24）：`read_artifact out_dir` 资产扩展名补齐

- **缺口与目标**：第 419 批资产落盘扩展名只覆盖部分内容类型，本仓允许上传的 `text/markdown`、`text/javascript`、`audio/mp4`（m4a）、`video/webm`、`font/otf` 会落成无扩展名文件；对标上游按 MIME 反查扩展名，补齐与 `artifactAssetMimeForPath` 可产生类型集合一致的映射。
- **实现**：`relay-magpie-artifacts-mcp.ts` 的 `assetOutExt` 增加 `.md`、`.js`、`.m4a`、`.webm`、`.otf` 五条映射；扩展 `tests/relay-magpie-artifacts-read-paths.test.ts` 资产用例，上传 `notes.md` 后经 `read_artifact asset_id + out_dir` 写出 `<assetId>.md` 且内容一致。
- **验证读数**：`relay-magpie-artifacts-read-paths.test.ts` **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：只原地补全 `assetOutExt` 映射表，沿用第 419 批 `writeOutFile` 落盘逻辑，未新增工具或模块。
- **边界说明**：未知内容类型仍不补扩展名（与上游 `mime.ExtensionsByType` 无结果时一致）；其余历史未完成项不变。

### 第 422 批（2026-12-24）：分享 bundle 携带资产并在导入副本中保留原资产 ID

- **缺口与目标**：自托管分享的 `readShareBundle` 只返回页面与辅助文件，导入（remix）后页面里的 `/_blob/<id>` 引用全部失效；此前台账已将“分享导入不复制资产文件与 `/_blob/` 引用”列为已知缺口。本批让 bundle 携带制品资产，并在导入时按原资产 ID 还原，页面与辅助文件无需改写即可继续显示图片/附件。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：`uploadArtifactAsset` 增加可选第 5 参数 `{assetId?, created?}`；显式 ID 必须是 40 位小写十六进制并检查同一制品内重复，缺省仍随机生成，保持全部既有调用方不变。
  - `relay-magpie-artifacts-share.ts`：`ShareBundle` 新增 `assets`（`{id,contentType,created?,contentBase64}`）；`readShareBundle` 通过既有 `listArtifactAssets` + `readArtifactAsset` 读取资产并计入 32 MB 分享总量上限，已从磁盘消失的资产跳过不阻断其余导出；`fetchShareBundle` 兼容旧 bundle（无 `assets` 字段按空数组）；`importSharedArtifact` 在发布页面后逐项调用 `uploadArtifactAsset` 以原 ID、原内容类型与创建时间还原资产，失败报 `share_failed`。
  - `tests/relay-magpie-artifacts-share.test.ts`：扩展 HTTP 分享与导入用例，断言 bundle 含资产内容、导入副本可用原资产 ID 读回相同字节和类型；同时修正受邀访问用例对多条 `Set-Cookie` 的取值方式（原测试只取第一条，现按名称定位访客/邀请 Cookie）。
- **验证读数**：`relay-magpie-artifacts-share.test.ts`、`relay-magpie-artifacts-mcp.test.ts`、`relay-magpie-own-mcp.test.ts` 合计 **3 文件 19/19 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `listArtifactAssets`、`readArtifactAsset`、`uploadArtifactAsset` 与 `publishArtifact`；只在 `uploadArtifactAsset` 原地增加可选参数与在分享服务原地扩展 bundle 字段，没有新增资产存储或第二套导入引擎。
- **边界说明**：bundle 资产与页面文件共享 32 MB 分享上限，超限报 `too_large`；已删除但仍在清单里的资产被跳过；导入资产沿用原 ID 只在新建副本里安全使用，重复 ID 会被上传入口拒绝；其余历史未完成项不变。

### 第 423 批（2026-12-24）：分享导入资产失败时回滚半成品副本

- **缺口与目标**：第 422 批在 `publishArtifact` 创建导入副本后才逐个还原分享资产；若资产内容类型非法、超出配额或写盘失败，导入会抛错但留下一个页面已发布、资产不完整的半成品制品。本批补齐失败回滚边界。
- **实现**：`relay-magpie-artifacts-share.ts` 的 `importSharedArtifact` 资产还原 `catch` 中复用既有 `deleteArtifact` 删除刚创建的制品（清理失败本身不覆盖原始错误），再抛 `share_failed`；`tests/relay-magpie-artifacts-share.test.ts` 新增用例，用假 `fetch` 返回带不支持内容类型的资产，断言导入报错且产物目录没有残留 `meta.json`。
- **验证读数**：`relay-magpie-artifacts-share.test.ts`、`relay-magpie-artifacts-mcp.test.ts`、`relay-magpie-own-mcp.test.ts` 合计 **3 文件 20/20 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用既有 `deleteArtifact` 与 `publishArtifact`，只在导入失败分支增加回滚调用，未新建清理逻辑。
- **边界说明**：回滚只删除本次新生成的导入副本，不影响来源分享和作者制品；若清理自身失败，保留原始资产复制错误信息；其余历史未完成项不变。

### 第 424 批（2026-12-24）：SVG 资产清理升级为严格 XML 逐标签净化

- **缺口与目标**：对标上游 `SanitizeSVG`（`internal/artifact/svg.go`），此前 `sanitizeSvg` 只用几条正则替换：未闭合 `<script>`、命名空间标签（如 `<svg:script>`）、`<iframe>/<object>/<animate>`、HTML 实体或数字实体混淆的 `javascript:`、`vbscript:`、外部 `<use>`、`url(data:)` 和属性内块状标签都能绕过；伪造的畸形 XML 也会被原样保存。本批改为严格 XML 解析后逐标签重建。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：`sanitizeSvg` 原地重写为逐 token XML 清理器。要求单个 `<svg>` 根、标签正确配对且属性值必须带引号；注释、处理指令、DOCTYPE 和 CDATA 标记丢弃（CDATA 内容按文本转义保留）；`script`/`foreignObject`/`style`/`link`/动画族/`iframe`/`embed`/`object`/`audio`/`video`/`handler`/`listener`/`meta`/`base` 连同内部整段删除；所有 `on*` 属性、归一化空白控制字符后的 `javascript:`/`vbscript:`、`href`/`src` 的 `data:`、外部 `<use href>`、任意属性里的 `url(data:)` 一律删除；属性与文本按 XML 重新转义，C0 非法控制字符替换为空格；畸形、未闭合、多根或非 `<svg>` 根报 `invalid_request`/400。
  - 新增 `tests/relay-magpie-artifacts-svg-sanitize.test.ts`（5 例）：覆盖正常 SVG 保留与注释/转义、数字实体/命名实体/控制符混淆的协议与事件属性剥离、危险元素整段删除、文本与 CDATA 转义、畸形 XML/未闭合/多根/非 SVG 根拒绝。
- **验证读数**：`relay-magpie-artifacts-svg-sanitize.test.ts`、`relay-magpie-artifacts-runtime.test.ts` 最终 **2 文件 10/10 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：仍在既有 `sanitizeSvg` 导出函数与上传链路原地加固，没有新增清理模块、依赖或第二套上传入口；只遵守上游规则表与错误边界。
- **边界说明**：清理器保持上游“畸形 XML 整体拒绝”的口径，不再宽松放行不闭合标签；未知命名实体按字面文本转义保留，不解析外部实体；`artifact_repl` 等依赖无头浏览器的历史红线项不变。

### 第 425 批（2026-12-24）：资产上传校验补齐 CheckAsset 边界

- **缺口与目标**：对照上游 `artifact_assets.go` 的 `CheckAsset`，第 424 批之后仍有三处边界未对齐：带参数的 Content-Type（如 `text/css; charset=utf-8`）被静默剥参数放行；文本资产未校验是否为合法 UTF-8；CSS/JS 资产以 `<` 标记开头或夹带 NUL 字节仍能上传。本批原地补齐。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：`normalizeAssetType` 对带 `;` 参数的类型明确报 `unsupported_type`/415（提示必须精确类型、不带参数），无参数类型仍按原白名单接受；`uploadArtifactAsset` 对 `text/*`、`application/json`、`application/javascript` 用 `TextDecoder('utf-8',{fatal:true})` 校验，非法 UTF-8 报 `invalid_request`/400；对 `text/css`、`text/javascript`、`application/javascript` 额外拒绝以标记开头（`looksLikeMarkup`）和含 NUL 字节，报 `unsupported_type`/415；二进制资产的“不得以标记开头”检查保留。
  - 新增 `tests/relay-magpie-artifacts-asset-check.test.ts`（4 例）：覆盖带参数类型拒绝与精确类型放行、文本/JSON 非法 UTF-8 拒绝、CSS/JS 标记伪装与 NUL 拒绝及正常 JS 放行、二进制资产仍拒绝标记与 Markdown 允许标记样文本。
- **验证读数**：`relay-magpie-artifacts-asset-check.test.ts`、`relay-magpie-artifacts-svg-sanitize.test.ts`、`relay-magpie-artifacts-runtime.test.ts`、`relay-magpie-artifacts-share.test.ts` 合计 **4 文件 20/20 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：只在既有 `normalizeAssetType` 与 `uploadArtifactAsset` 原地加校验，复用既有 `looksLikeMarkup`、`ARTIFACT_MAX_SCRIPT_ASSET` 等常量与错误类型，未新增依赖或第二套上传入口。
- **边界说明**：上游白名单没有、本仓为兼容历史已存在的音视频/字体类型保持不变；UTF-8 校验只读不改字节；其余历史未完成项不变。

### 第 426 批（2026-12-24）：页面 assets 资产 API 契约、分页、限流与运行时错误对齐

- **缺口与目标**：对照上游 `artifact_assets.go`、`gateway_artifacts_assets.go` 与 `upstream-runtime.js` 的 assets 区块，页面资产链路存在多处偏差：资产列表没有每页 100 条分页与 `next`；列表条目缺少页面期望的 `url`、`sizeBytes`、`createdAt` 字段；`usage` 缺少页面可读的 `files`、`maxFiles`、`maxBytes`；上传没有每制品每分钟 60 个资产的限流，响应缺少 `createdAt`；运行时 `window.claude.use("assets")` 不会自动翻页、不校验上传参数和类型，错误对象名与 `revoked` 错误码映射不一致，删除非法资产 ID 返回 200 空结果而不是 400。本批补齐整条页面资产契约，并把每分钟限流抽成单一实现供 `sample` 与上传共用。
- **实现**：
  - 新增 `relay-magpie-artifacts-rate.ts`：提供 `artifactMinuteRatePath(id,fileName,env)` 与 `allowArtifactMinuteRate(id,fileName,most,now,env)`，用与既有 sample 限流同款的锁文件和原子替换持久化 60 秒滑动窗口计数；`sample-api.ts` 删除本地重复的读取/写盘实现，改为委托共享限流模块，行为保持不变。
  - `relay-magpie-artifacts-runtime.ts`：新增 `ARTIFACT_UPLOAD_MOST = 60` 与 `allowArtifactUpload`；上传在文件锁内二次确认 `meta.json` 仍在，缺失报 `quota_or_state`/409；`deleteArtifactAsset` 对非资产 ID 的 ref 返回 `invalid_request`/400；内嵌页面运行时新增 `deepFreeze`，`post` 支持错误工厂；`assets.upload` 校验参数为 `Blob`、非空、`opts` 为普通对象、`opts.type` 为字符串并提示无类型时显式传 `{type}`；`assets.list` 按 `next` 自动翻页（上限 16 页）并深冻结结果；`assets.delete` 对齐错误文案；错误对象对齐为 `AssetsError`，并把 `revoked` 映射为 `quota_or_state`。
  - `relay-magpie-artifacts-runtime-api.ts`：上传接口先做 20 MiB 预检，再走共享的每分钟 60 个资产限流（超限 429 `rate_limited`），响应增加 `createdAt`；资产列表支持 `cursor`（字符串或非负整数），每页 100 条，条目输出 `{id,url,contentType,sizeBytes,createdAt}`，`usage` 同时提供 `files`、`maxFiles`、`maxBytes` 与历史兼容字段，并在还有剩余时返回 `next`；删除接口原样透传 `deleteArtifactAsset` 的 400 错误。
  - 新增 `tests/relay-magpie-artifacts-assets-api.test.ts`（3 例）：覆盖上传与列表 DTO / usage / 100 条分页与 `next`、非法删除 ID 400、每分钟 60 个资产限流及窗口重置、页面运行时上传参数校验、自动翻页深冻结、413 非 JSON 错误映射和 `revoked -> quota_or_state`。
- **验证读数**：`relay-magpie-artifacts-assets-api.test.ts`、`relay-magpie-artifacts-runtime.test.ts`、`relay-magpie-artifacts-sample.test.ts`、`relay-magpie-artifacts-asset-check.test.ts`、`relay-magpie-artifacts-svg-sanitize.test.ts` 最终 **5 文件 20/20 通过**（sample 回归 3/3）；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：从既有 `sample` 限流原地抽取为共享模块，`sample` 与资产上传共用同一套锁和计数实现；上传、删除、列表仍在既有 `uploadArtifactAsset` / `deleteArtifactAsset` 与 `handleAssets`/`handleUpload` 原地扩展，未新建第二套资产存储或第二套页面运行时。
- **边界说明**：`usage` 同时保留历史 `count`/`limit`/`bytesLimit` 字段以兼容既有页面与测试；`next` 只在仍有下一页时返回，最后一页不带 `next`；限流按制品独立计数并落盘，`sample` 并发槽位仍为单进程内存；非法删除 ID 现在是 400，既有删除合法资产返回 `deleted:false` 的行为不变；其余历史未完成项不变。

### 第 427 批（2026-12-24）：补齐店主鉴权的分享访问与邀请链接 HTTP 管理接口

- **缺口与目标**：此前分享访问控制（`getShareAccess` / `setShareAccess`）和邀请链接（`createShareInviteLink` / `revokeShareInviteLink`）只挂在 MCP 工具上，店主在浏览器里除了页面本身没有可调用的管理 HTTP 接口；上游已有 `GET/PATCH /api/shares/<id>/access` 与店主访问管理能力。本批把这些能力按本仓已实现的 OwnerLink 店主模型暴露为 HTTP，不引入第二套权限或令牌体系。
- **实现**：
  - `routes/magpie-artifacts-share.ts`：新增店主鉴权助手 `requireOwnerShare`，只认 `magpie_visitor_<shareId>` Cookie 且该访客在 `ownerVisitors` 中（OwnerLink 兑换后的店主身份）；新增 `GET /api/shares/:shareId/access`、`PATCH /api/shares/:shareId/access`（同时接受驼峰与下划线字段，转换后调用既有 `setShareAccess`）、`POST /api/shares/:shareId/invite-links`、`DELETE /api/shares/:shareId/invite-links/:linkId`；统一 JSON 错误格式，未登录 401 `owner_required`、分享不存在 404、参数错误 400、未分享 409、锁忙 503。
  - `tests/relay-magpie-artifacts-share-owner.test.ts`：新增 1 例，覆盖访客 401、店主查询/修改访问模式与邮箱 ACL、拒绝非法角色、创建与撤销邀请链接、访客不能创建邀请链接。
- **验证读数**：`relay-magpie-artifacts-share-owner`、`relay-magpie-artifacts-share`、`relay-magpie-artifacts-share-account`、`relay-magpie-artifacts-share-email`、`relay-magpie-artifacts-share-device`、`relay-magpie-artifacts-share-live` 合计 **6 文件 24/24 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 43 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：全部复用既有 `getShareAccess`、`setShareAccess`、`createShareInviteLink`、`revokeShareInviteLink`、`shareVisitorIsOwner` 与 OwnerLink 兑换写入的店主 Cookie，没有新增分享存储字段或第二套管理服务。
- **边界说明**：管理接口当前只支持店主 Cookie 鉴权，不提供上游云端站点的 `X-Owner-Key` 或站点账号登录；访客申请/邮箱验证等既有公开路由保持不变；`comments` 开关、链接评论运行时等仍未实现。

### 第 428 批（2026-12-24）：sample 并发槽位升级为跨进程持久租约

- **缺口与目标**：此前 `sample` 的「同时 2 轮、排队 6 轮」槽位只保存在单进程内存 `Map` 里：多实例部署时每个进程各自放行 2 轮，实际并发翻倍；进程崩溃后等待者丢失，重启归零。上游走共享存储精确计数。本批把槽位改为制品目录内原子写入的租约文件，跨进程共享计数与顺序。
- **实现**：
  - 新增 `relay-magpie-artifacts-sample-error.ts`：把 `ArtifactSampleError` 抽为独立模块，`sample-api.ts` 继续原样 re-export，既有导入路径不变。
  - 新增 `relay-magpie-artifacts-sample-slots.ts`：在制品目录 `sample-slots.json` 里保存 `{running:[{token,pid,order,exp}], waiting:[...]}`，用文件锁串行读写并原子替换；每个运行租约 30 秒过期、每 10 秒续租；获取时先按同步登记的 `order` 排队，槽位空出后只允许队首等待者抢占，等待超过 `timeoutMs` 抛 `rate_limited`；释放、超时和错误路径都会清理租约/等待项；新增 `artifactSampleSlotsPath`、`artifactSampleSlotSummary` 供观测与测试；`resetArtifactSampleSlots` 清理本地心跳与文件。
  - `relay-magpie-artifacts-sample-api.ts`：删掉内存 `slots` 队列与重复常量/错误类，改为复用共享槽位模块并保留 `ARTIFACT_SAMPLE_RUNNING`、`ARTIFACT_SAMPLE_WAITING`、`acquireArtifactSampleSlot`、`artifactSampleActive` 原导出，`resetArtifactSampleState` 改为同时清空槽位与缓存。
  - 新增 `tests/relay-magpie-artifacts-sample-slots.test.ts`（3 例）：外部进程写入的租约被正确计入并在释放后让位；两个等待者按 FIFO 顺序依次拿到外部释放的槽位；过期租约被回收且等待超时报 `rate_limited` 并清理等待项。
- **验证读数**：`relay-magpie-artifacts-sample-slots.test.ts`、`relay-magpie-artifacts-sample.test.ts`、`relay-magpie-artifacts-call.test.ts` 合计 **3 文件 8/8 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 44 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用既有 `acquireFileLock`（文件锁）、`artifactsDir` 路径解析、`ArtifactSampleError` 错误契约与 `sample-api` 对外导出名；只替换槽位存储实现，没有改动 HTTP 入口或模型转发链路。
- **边界说明**：租约按 PID + 30 秒过期回收，不依赖跨主机时钟严格同步；等待/运行上限仍为 2/6，多进程共享同一份文件但各自只轮询本进程的等待者；`sample` 每分钟 60 轮限流仍走第 426 批的共享限流文件，两者互不替代。

### 第 429 批（2026-12-24）：链接评论（Comments on a link）存储、令牌、接口与管理开关

- **缺口与目标**：上游分享链接支持「链接评论」：店主可单独开关评论，评论区使用与页面运行时分开的短令牌，评论按制品版本标记当前位置，支持楼中回复、解决/删除、按访客清除，并带 1000 条/分享、200 条/访客、每地址每小时 300 次写入的边界。此前本仓分享没有 `comments` 状态、评论令牌、评论接口与评论存储。本批打通服务端完整链路。
- **实现**：
  - 新增 `relay-magpie-artifacts-share-comments.ts`：评论持久化到制品目录 `share-comments.json`（文件锁 + 原子替换，多进程共享）；实现 `list`（`seq` 递增与相同 `seq` 返回 `same:true`、`here` 按当前版本或制品版本判定）、`create`/`reply`（32 位小写 base32 评论 ID、2000 字清洗与换行保留、去掉零宽/控制字符、访客名清洗、锚点路径 UTF-8 ≤1024 字节且 x/y 与可选 w/h 限定 0–1、标题 80 字与引文 512 字截断）、`resolve`、`delete`（删根线程连同回复，删回复仅删该条）、`purge`（仅管理员按访客 ID 清除其全部评论与回复）；实现 1000 条/分享、200 条/访客、每小时每地址 300 次写入限制；错误码与文案对齐上游 `not_permitted`、`invalid_argument`、`not_found`、`changed`、`limit_reached`、`rate_limited`、`comments_off`。
  - `relay-magpie-artifacts-share.ts`：分享记录新增可选 `comments` 布尔与 `shareCommentsOn()` 兼容旧记录（未设置时受邀分享默认可评论，与上游旧链接规则一致）；`readShareRecord` 读取该字段；`shareArtifactLatest` 在分享刷新时固化旧开关；`ShareAccessState` 返回 `comments`；`setShareAccess` 与 MCP `share_artifact` 的 `set_access` 支持布尔 `comments`，非布尔报 400 `comments must be true or false`。
  - `relay-magpie-artifacts-share-live.ts`：新增 `shareCommentToken` / `verifyShareCommentToken`（与页面运行时令牌分域 `share-comments` 签名，运行时令牌不能调评论）；`sharedPageRuntimeConfig` 返回 `comments`、开启时返回 `commentToken`、`viewer.canComment` 与 `viewer.role`；新增 `handleShareCommentsPost`：拒绝跨站 `Origin`（403 `not_permitted`）、评论令牌失效 401 `expired`、评论关闭 403 `comments_off`；支持 `POST /api/shares/:shareId/rt/comments` 与 `/rt/_api/comments` 两个入口。
  - `relay-magpie-artifacts-runtime.ts`：运行时配置类型补充 `comments`、`commentToken` 与 `viewer.canComment/role` 可选字段。
  - 新增 `tests/relay-magpie-artifacts-share-comments.test.ts`：覆盖开关读写与关闭后 403、评论令牌与页面令牌分离、跨站 Origin 拒绝、创建/回复/列表 `same`/解决/删除/管理员按访客清除、空文本、过期版本、非法锚点、只读角色被拒、访客不能替他人操作、店主自清除被拒等边界。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts`、`relay-magpie-artifacts-share.test.ts`、`relay-magpie-artifacts-share-live.test.ts`、`relay-magpie-artifacts-share-owner.test.ts` 合计 **4 文件 20/20 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 46 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有分享记录与访问控制（`shareVisitorIsOwner`、`shareWriterRole`、`shareAclRole`）、`artifactPageToken` 令牌签名、`acquireFileLock` 文件锁、`ArtifactRuntimeError` 与 `apiError` 错误映射、现有分享运行时路由；只新增评论数据文件与评论处理模块，未另起第二套分享或鉴权。
- **边界说明**：评论实时广播（写入后向持评论令牌的在线页面推送 `{t:"comments",...}`）尚未接入现有房间 WebSocket；上游「链接下线前按 `?comments=<seq>` 防漏拷贝」的 `sealed` 宽限与 `seq` 冲突处理未实现；当前离线页面壳没有独立评论区 UI（`commentToken` 与 `comments` 已通过运行时配置暴露）；评论令牌写入路径当前没有上游「页面 agent 令牌在评论关闭时仍可读写」的通道，关闭后统一 403；`purge` 的访客 ID 为本仓评论输出的 `v-<visitorId>`。

### 第 430 批（2026-12-24）：链接评论实时事件流（SSE）与开关关闭通知

- **缺口与目标**：第 429 批评论写入只落盘，不向已打开的页面推送增量；上游在评论创建、回复、解决、删除、按访客清除及开关变化时广播 `{t:"comments", ...}`。本批复用现有制品事件总线与分享 SSE 形态补齐评论事件流。
- **实现**：
  - `relay-magpie-artifacts-events.ts`：事件结构新增 `shareComments` 字段，新增 `emitShareComments(shareId, payload)`，在 `share:<shareId>` 通道投递评论增量。
  - `relay-magpie-artifacts-share-comments.ts`：创建/回复发送 `{thread}` 或 `{id, reply}`，解决发送 `{id, resolved}`，删除发送 `{gone: id}`，按访客清除发送 `{purged: author}`；只在写盘成功且确实发生变更后广播。
  - `relay-magpie-artifacts-share-live.ts`：新增 `serveShareCommentEvents`，评论 SSE 只认评论专用令牌并校验访问与开关；订阅 `share:<shareId>` 转发评论增量，订阅制品通道处理删除、停止分享、访问变化；开关被关闭时发送 `{t:"comments", on:false}` 并结束；现有 db 分享 SSE 忽略 `shareComments` 事件，避免评论写入触发无关数据重读。
  - `routes/magpie-artifacts-share.ts`：注册 `GET /api/shares/:shareId/rt/comments/events`。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：新增第 2 例，真实 HTTP 打开 SSE，验证连接、创建评论推送、解决线程推送，以及关闭评论后收到 `on:false` 并收尾。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts`、`relay-magpie-artifacts-share.test.ts`、`relay-magpie-artifacts-share-live.test.ts`、`relay-magpie-artifacts-share-owner.test.ts` 合计 **4 文件 21/21 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 46 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用第 304 批既有 `subscribeArtifactEvents` 进程内事件总线、`serveShareEvents` 的 SSE 头/心跳/收尾形态、`shareAccessChanged`/`shareStopped` 生命周期事件与评论令牌校验，没有新建第二套推送通道或轮询任务。
- **边界说明**：事件为单进程内广播；多进程部署时其它实例上的页面需刷新或重新打开才能看到最新评论（跨进程轮询尚未接入）；传输采用 SSE 而非 WebSocket，事件字段与上游 `{t:"comments", ...}` 一致；离线页面壳仍无评论区 UI。

### 第 431 批（2026-12-24）：分享站点能力声明、发布/刷新评论开关与下线 `?comments=<seq>` 防漏拷贝

- **缺口与目标**：上游分享服务提供 `GET /api/shares` 供 magpie 询问站点是否支持评论与锚点（`{comments, pins}`），`POST/PUT /api/shares` 支持在发布/刷新版本时用布尔 `comments` 设置或保留评论开关，`DELETE /api/shares/<id>?comments=<seq>` 在链接被取下前校验评论序号，若期间有新评论则 409 拒绝，避免漏掉刚写下的评论。本仓评论开关此前只能走 `set_access`，没有站点能力声明，取消分享也没有序号校验，且重新分享同一制品会残留旧评论。本批补齐这套分享生命周期边界。
- **实现**：
  - `routes/magpie-artifacts-share.ts`：新增公开 `GET /api/shares` 返回 `{ comments: true, pins: true }`；新增 `DELETE /api/shares/:shareId`（只认 OwnerLink 兑换后的店主 Cookie），解析非负整数查询参数 `comments`，非法返回 400 `bad_request`，透传 `unshareArtifact` 的 `conflict` 为 409，成功返回 `{deleted:true}`；`shareRouteError` 将 `conflict` 映射为 409。
  - `relay-magpie-artifacts-share.ts`：`shareArtifactLatest` 新增第 4 个可选参数 `{comments?: boolean}`，显式布尔覆盖、未传时按旧记录 `shareCommentsOn` 固化；`unshareArtifact` 新增 `{expectedCommentsSeq?: number}`，与评论当前序号不一致抛 `ArtifactError('conflict', 'a comment was written since; read them again')`，成功取下链接后清空评论存储，避免重新分享时旧评论串入新链接。
  - `relay-magpie-artifacts-share-comments.ts`：新增 `readShareCommentsSeq`（在评论文件锁内读取当前 `seq`）与 `clearShareComments`（锁内原子写回空状态）。
  - `relay-magpie-artifacts-mcp.ts`：`share_artifact` 的 `share` 分支接受布尔 `comments` 并回显 `comments`，非布尔报 `bad_request`；`unshare` 分支接受非负整数 `comments` 作为期望序号，不匹配返回冲突错误；工具 schema 增加 `comments`（布尔或非负整数）说明。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：新增第 3 例，覆盖 `GET /api/shares` 能力声明、MCP 分享时开关评论、未传保留、显式覆盖、非法布尔拒绝、匿名下线 401、非法序号 400、过期序号 409 且链接仍可打开、正确序号下线成功、旧链接 404，以及重新分享后评论状态清零。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts`、`relay-magpie-artifacts-share-owner.test.ts`、`relay-magpie-artifacts-share.test.ts` 合计 **3 文件 11/11 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过；全量 53 文件并行跑时既有 `sample-slots`/`send` 两例因临时目录清理竞争与等待超时抖动，单独重跑 2 文件 **7/7 通过**（与本批改动无关，未改这两文件）。
- **复用说明**：复用既有 `requireOwnerShare` 店主 Cookie 鉴权、`unshareArtifact` 锁内取链与事件广播、`shareArtifactLatest` 的旧记录固化逻辑、`shareRouteError` JSON 错误映射、MCP `share_artifact` 统一动作入口与评论文件锁/状态持久化；没有另起第二套取消分享、权限校验或评论存储。
- **边界说明**：本仓分享由 `publishArtifact` 自动维护版本，故未新增上游 multipart 的 `POST/PUT /api/shares`（发布/刷新评论开关已通过 `share_artifact` 的 `comments` 接入同一 `shareArtifactLatest` 入口）；`pins` 能力声明为真指服务端已支持锚点型评论的数据与接口，链接页可视化锚点 UI 仍未建设；跨进程评论事件推送、页面 agent 令牌通道与评论 UI 仍保留在后续批次。

### 第 432 批（2026-12-24）：店主 magpie 的分享 bearer 令牌评论通道（关闭评论后仍可读/清理）

- **缺口与目标**：上游 `POST /api/shares/<id>/rt/comments` 除链接页评论令牌外，还认店主 magpie 持有的分享 bearer 令牌（页面 agent 通道）：它代表店主，评论关闭后仍允许 `list`/`resolve`/`delete`/`purge`，但不能继续写入；此前本仓评论 HTTP 入口只认 `commentToken`，关闭评论后店主侧也无法读取或清理存量评论，且列表响应的 `on` 被写死为 `true`。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：新增 `shareTokenMatches(record, candidate)`，用 `timingSafeEqual` 对 `record.token` 做常量时间比较，不向外部暴露存储值。
  - `relay-magpie-artifacts-share-live.ts`：`handleShareCommentsPost` 先解析制品分享，再识别 `Authorization: Bearer <分享令牌>`；命中时构造 `agent:true, role:'owner', owner:true, id:'owner', name:'Owner'` 的店主 viewer，跳过访客 ACL 与 `commentToken` 校验，并拒绝跨站 `Origin`；错误 bearer 会回落到 `body.t` 校验，仍无效则返回 401 `expired`；评论关闭时由核心层拒绝 create/reply、放行 list/resolve/delete/purge。
  - `relay-magpie-artifacts-share-comments.ts`：列表响应 `on` 改为 `viewer.on`，使店主在评论关闭时读到 `{seq, on:false, threads}`，不再谎报开启。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：新增第 4 例，覆盖错误 bearer 401、跨站 Origin 403、店主列表/创建评论（`authorId:"owner"`、`owner:true`）、普通访客写入、关闭评论后访客列表 403 `comments_off`、店主写入 403 `comments_off`、店主 `list` 返回 `on:false` 与全部线程、店主 resolve、按访客 ID 清理 1 条、拒绝清除 `owner` 自身、清理后序号递增且只剩店主线程。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts`、`relay-magpie-artifacts-share.test.ts`、`relay-magpie-artifacts-share-live.test.ts`、`relay-magpie-artifacts-share-owner.test.ts` 合计 **4 文件 23/23 通过**（修复夹具默认角色为 `view` 的问题后单文件 4/4 复跑通过）；隔离 TypeScript `[api] TOTAL_DIAGS 50 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有分享记录 `token`、`handleShareComments` 中已预留的 `viewer.agent` 关闭态白名单、`apiError` 错误映射与 `commentCall` 真实 HTTP 夹具；仅在 HTTP 入口补 bearer 识别与 `on` 字段真实回显，没有另建第二套评论存储或鉴权体系。
- **边界说明**：店主 agent 的评论身份固定为 `owner`，未与某个 OwnerLink 访客 ID 合并，故店主通过链接页写的评论与 agent 通道写的评论在 `owner` 标记上分开；bearer 通道沿用分享明文令牌存储，未改为哈希存储（与既有分享记录格式兼容）；评论关闭时普通访客评论令牌读写仍统一 403 `comments_off`，符合上游服务端逻辑；跨进程评论广播与链接页评论区 UI 仍待后续批次。

### 第 433 批（2026-12-24）：链接评论事件跨进程日志尾随与分享状态轮询

- **缺口与目标**：第 430 批评论 SSE 只订阅本进程事件总线，多进程部署时在 A 实例写入的评论无法推送给 B 实例上已打开的页面；分享关闭/取消也仅依赖本进程事件。本批把评论增量同时追加到制品目录的共享 JSON 行日志，SSE 按字节偏移尾随日志并轮询分享记录状态，补齐跨进程实时与收尾边界。
- **实现**：
  - `relay-magpie-artifacts-share-comments.ts`：评论每次变更在评论文件锁内追加 `share-comment-events.jsonl`（create/reply/resolve/delete/purge 五行内同源 `tell()`），再保留原进程内 `emitShareComments` 广播；新增 `shareCommentEventsOffset` 取当前日志字节长度、`readShareCommentEventsSince` 只消费到最后一个换行并返回新偏移（半行留待下次、损坏行跳过、文件缺失保持偏移）；`clearShareComments` 同时删除事件日志，避免重新分享串入旧增量。
  - `relay-magpie-artifacts-share-live.ts`：`serveShareCommentEvents` 改为每 150ms 按偏移读取共享日志并向 SSE 发送 `{t:"comments", ...}`（不再依赖进程内 `share:` 订阅，避免重复）；同时每 1000ms 轮询分享记录，发现链接已删除、访客失去访问或评论被关闭时结束流，关闭时发送 `{t:"comments", on:false}`；保留进程内生命周期订阅作快速路径。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：新增第 5 例，真实 HTTP 打开评论 SSE 后直接向共享日志追加一条模拟其它进程写入的线程事件，断言 SSE 收到；随后本进程创建评论仍能收到，验证跨进程与本进程两条路径一致。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts`、`relay-magpie-artifacts-share.test.ts` 合计 **2 文件 11/11 通过**（评论单文件 5/5）；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有制品目录持久化、`withCommentsLock` 评论文件锁与状态机、`emitShareComments` 事件格式、`serveShareCommentEvents` 的 SSE 头/心跳/收尾形态与 `resolveSharedArtifact`/`visitorMayAccess` 访问判定；没有新增外部消息队列或第二套评论存储。
- **边界说明**：跨进程延迟取决于 150ms 日志轮询，非即时推送；事件日志为追加文件，未做体积压缩（单分享最多 1000 条评论并受写入频率限制，体量可控）；分享状态轮询为 1 秒，跨进程下线/关评论最多延迟约 1 秒收尾；离线页面壳评论区 UI 仍未建设，留待后续批次。

### 第 434 批（2026-12-24）：分享下线前评论原子封印（sealed）60 秒宽限

- **缺口与目标**：第 431 批下线校验评论序号与随后清空评论之间存在时间窗，校验通过后、清空前仍可能有新评论写入；上游用 `seal` 在同一评论存储内原子校验序号并封印 60 秒，期间拒绝一切非 `list` 操作（403 `comments_off`，文案 `the page is being taken down`），取消失败或未下线时 60 秒后自动恢复评论。本批补齐该并发边界。
- **实现**：
  - `relay-magpie-artifacts-share-comments.ts`：评论状态新增 `sealedUntil` 可选字段并随 JSON 持久化；新增 `sealShareComments(artifactId, expectedSeq?, now?)`，在评论文件锁内先校验序号（不符抛 409 `conflict` 且不封印），通过后写入 `now + 60_000` 到期时间；`handleShareComments` 在 `list` 分支之后、限流与任何写操作之前检查封印，未过期时拒绝非 `list` 操作并返回 403 `comments_off` / `the page is being taken down`；`list` 仍可读取。
  - `relay-magpie-artifacts-share.ts`：`unshareArtifact` 改为调用 `sealShareComments(id, expectedCommentsSeq)` 原子封印后再移除分享记录与清理评论，冲突时转换为 `ArtifactError('conflict')` 以保持 HTTP 409 与 MCP 冲突语义；取消失败时封印 60 秒后自动解除，不影响链接继续可读。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：新增第 6 例，覆盖错误序号封印被拒且不阻塞写入、过期封印自动恢复写入、新封印后创建/删除均 403 `comments_off` 且文案为下线中、`list` 仍返回全部线程。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts`、`relay-magpie-artifacts-share.test.ts` 合计 **2 文件 12/12 通过**（评论单文件 6/6）；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有评论状态文件/文件锁、`fail` 错误工厂、`handleShareComments` 入口守卫、`unshareArtifact` 分享锁与 `ArtifactError('conflict')` 路由映射；未另建封印文件或第二套锁。
- **边界说明**：封印粒度是整个制品的评论状态，重新分享前的评论清空会同时清掉封印；下线失败后的 60 秒窗口只阻止写操作，读与列表不受影响；内部评论 watch 等其它评论体系不在本封印范围；离线页面壳评论区 UI 仍未建设。

### 第 435 批（2026-12-24）：Agent 房间广播 reached 多进程确认计数

- **缺口与目标**：`artifactRoomBroadcast` 过去把“已知道的远端对端数量”直接计入 `reached`，跨进程时既可能把刚断开还没来得及处理 gone 的连接算进去，也无法发现发送失败，导致 `agent_room send` 返回的送达页数与真实收到消息的连接数不一致。本批通过共享总线增加送达确认，按本地成功发送数加其它进程回调的成功数精确计数。
- **实现**：
  - `relay-magpie-artifacts-room.ts`：总线事件新增 `ack`（带关联号 `id` 与该进程成功送达连接数 `n`）；Hub 记录每个房间来自哪些进程及各自远端对端数（`remoteOrigins`，peer/presence 首次出现登记、gone 移除）；其它进程收到带 `id` 的广播后逐个连接发送并统计成功数，再回写 `ack`；发起进程按已登记的远端进程集合等待确认，收齐后立即返回，超时（默认 500ms，可配 `ackTimeoutMs`）按已确认部分计数；无远端对端的纯本地广播维持零等待并直接返回本地成功数；`close()` 会结束等待中的确认。
  - `relay-magpie-artifacts-comments-mcp.ts`：`agent_room send` 改为等待广播确认结果，返回真实 `reached`。
  - `tests/relay-magpie-artifacts-room.test.ts`：跨进程用例补充断言——A 进程向含本进程 1 个连接与 B 进程 1 个连接的同房间广播，`reached` 为 2 且 B 端收到 agent 消息；B 连接退出后再次广播，`reached` 回到 1 且纯本地直达。
- **验证读数**：`relay-magpie-artifacts-room.test.ts`、`relay-magpie-artifacts-share-live.test.ts` 合计 **2 文件 22/22 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `room-bus.jsonl` 文件总线、`applyBus` 事件分发、`artifactRoomBroadcast` 本地发送路径与测试夹具；只在同一总线协议上扩展 `ack` 事件，没有另建消息队列或第二套房间实现。
- **边界说明**：跨进程确认依赖总线轮询（默认约 100ms 一跳），一次广播因此最多多等一个往返；若远端进程崩溃未回 `ack`，等待到上限后按实际已确认的连接数返回，不阻塞工具调用；确认只表示消息已交给该进程的房间连接发送函数，不代表浏览器页面已处理。

### 第 436 批（2026-12-24）：访客邮箱验证码网络限流跨分享共享与核对次数上限

- **缺口与目标**：第 408 批的“每网络每小时 20 次验证码”和旧的“核对”限流都记在各分享记录内部，换一个分享链接就能重置额度；上游契约要求 20 次/小时/网络地址为全站共享、核对次数上限 60 次/小时/网络地址。本批补齐跨分享网络计数与核对限流。
- **实现**：
  - `relay-magpie-artifacts-share.ts`：新增 `share-visitor-net.json` 共享计数文件（只存网络地址 SHA-256 摘要，不落原始地址，保留 24 小时窗口），在既有全站 `.share-lock` 内原子读改写；发送验证码时除保留旧记录字段外，先消耗共享 `codes` 桶（20 次/小时/网络），超限抛 429 `too_many_requests`（文案 `too many verification codes from this network`）；`verifyShareVisitorEmailCode` 新增第 7 参数 `{ip}`，在分享存在性检查后、验证码校验前消耗 `checks` 桶（60 次/小时/网络），超限抛同样 429（文案 `too many verification code checks from this network`）；`route` 的 verify 入口传入 `request.ip`。
  - `tests/relay-magpie-artifacts-share-email.test.ts`：新增两例——两个制品各分享后各发 10 次（单分享内未触顶），第 21 次在任一分享均被全站网络桶 429 拦下；两个制品的核对请求交替 60 次后第 61 次 429，证明核对额度也跨分享共享。
- **验证读数**：`relay-magpie-artifacts-share-email.test.ts` **1 文件 5/5 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `withShareLock` 全站分享锁、`atomicWrite` 原子写盘、`ArtifactError('too_many_requests')` 与路由 429 映射、以及邮箱验证码测试夹具；没有新建第二套锁或独立限流服务。
- **边界说明**：网络地址仍取 Fastify 的 `request.ip`，部署在反向代理后时需按既有代理信任配置得到真实访客地址；旧分享记录里已累计的 `emailNetSends` 仍会参与单分享检查，升级瞬间不会放宽旧额度；共享计数文件只保留 24 小时窗口且不自动清理无流量的键（下次写入时会修剪并删除空桶）。

### 第 437 批（2026-12-24）：db 访问规则编译器与 artifact_data 的 as_level/as_user 权限模拟

- **缺口与目标**：上游 `capabilities.db.rules` 支持按路径前缀声明读写最低等级（view < interact < admin < owner）及 `{self}` 自有子树，并用 `artifact_data` 的 `as_level`/`as_user` 模拟任意查看者；我方此前只有 db 能力存在性检查，没有规则校验与访问过滤。本批按上游 `ParseDBConfig`/`compileRules`/`ruleSet.can` 移植规则引擎，补齐模拟语义。
- **实现**：
  - 新增 `relay-magpie-artifacts-db-rules.ts`：完整校验 64 条上限、路径段字符合法性、16 段上限、重复路径、合法等级名、`{self}` 必须在非首段末尾、`self` 只允许写在 `{self}` 规则前缀、前缀必须同时声明读写、写等级不得低于读等级；默认补充 `data/users`（读写 self）与 `data/users/{self}` 两条规则，按路径段数从浅到深覆盖计算读写最低等级，支持 `{self}` 仅对匹配的查看者 id 生效；导出等级解析函数供 MCP 复用。
  - `relay-magpie-artifacts.ts`：`validateCapabilities` 发版时校验 `db` 规则，错误码 `bad_capabilities`；`artifactData` 新增可选第 6 参数 viewer，按最新版本 `capabilities.db` 编译规则后：`get` 无读权限按不存在返回 `not_found`（不泄露文档存在性），`list`/`query` 过滤无读权限文档且先过滤再匹配与分页，`set`/`update`/`str_replace`/`delete`/`batch`/`acquire` 无写权限抛 `invalid_argument`（文案 `this viewer can't write <path>`），batch 任一条被拒则整批不落盘；不传 viewer 的 agent/owner 路径保持全量读写不受影响。
  - `relay-magpie-artifacts-mcp.ts`：`artifact_data` 工具 schema 与说明新增 `as_level`（枚举 view/interact/admin/owner）与 `as_user`，`runData` 校验等级（非法等级原样回显 `as_level "<原值>" isn't a level: use view, interact, admin or owner`）、`as_user` 缺省取本地 owner id、`as_level=view` 写操作直接返回上游同款拒绝文案；指南补一条模拟用法。
  - 新增 `tests/relay-magpie-artifacts-data-rules.test.ts`：覆盖 6 种非法规则发版拒绝、四级查看者对 get/list/query/set/str_replace/batch 的允许与拒绝、默认 `data/users` 归属、自定义 `{self}` 规则、非法 as_level 与 view 写拒绝文案、batch 被拒后无残留。
- **验证读数**：`relay-magpie-artifacts-data-rules.test.ts` **3/3 通过**；`relay-magpie-artifacts-data-ext.test.ts` 与 `relay-magpie-artifacts-mcp.test.ts` 合计 **13/13 通过**；全量 artifacts 测试 54 文件 **204 通过**，`relay-magpie-artifacts-sample-slots.test.ts` 在并发全量时出现既有临时目录 rename 抖动后单独重跑 **3/3 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `publishArtifact`/`validateCapabilities` 发版校验入口、`artifactData` 数据引擎与错误类型、MCP `runData` 与工具 schema/指南、既有 data 测试夹具；新增的规则模块只做纯判定，不另建第二套数据存储或第二套 MCP 工具。
- **边界说明**：当前规则引擎用于发版校验与 `artifact_data` 的 `as_level` 模拟；分享页运行时仍沿用第 380 批的角色写入门（view 只读、可写角色全写），尚未把访客角色映射到四级规则与 `{self}` 查看者 id，需在下一批接线到分享访问入口；`as_level=view` 的写拒绝比上游多拦了本仓扩展动作 `acquire`；`as_user` 缺省固定为本地 owner，不会伪造其他用户；规则只影响数据面读写，不改变 db 能力存在性检查与 `meta`/profiles 返回。

### 第 438 批（2026-12-24）：分享页运行时接入 db 访问规则与四级角色等级

- **缺口与目标**：第 437 批只把 db 规则用于发版校验与 `artifact_data` 的模拟，分享页运行时仍只有“view 只读 / 可写角色全写”的粗粒度门，访客的 view/comment/interact/edit/admin/owner 角色没有映射到规则等级，`{self}` 自有子树、受限前缀在分享副本上不生效；同时运行时 `claude.use('user')` 只有 owner 布尔字段，没有上游的等级判断与能力名查询。本批把规则引擎接入分享 db、分享端点、分享 SSE 与运行时用户模型，并按上游 `site/live.js` 补齐角色映射与 403 文案。
- **实现**：
  - `relay-magpie-artifacts.ts`：`ArtifactDataStoreScope` 增加 `dbCapabilities`（显式指定规则来源，分享页使用分享版本而不是制品最新版本）与 `viewer`；`artifactData` 解析 `scopedViewer = viewer === undefined ? (scope?.viewer ?? null) : viewer`，仅在存在查看者且未显式给规则时读取制品最新版本，规则来源优先 `scope.dbCapabilities`；`acquire` 的 holder 校验移到查看者写权限检查之前，与上游“先校验持有者再校验写权限”一致；无查看者时保持原有全量读写语义。
  - `relay-magpie-artifacts-runtime.ts`：`ArtifactRuntimeConfig` 增加 `shared?: boolean` 与 `viewer.level?: string`；运行时 `user` 段改为上游等级/能力名模型：`LEVELS={view:0,interact:1,admin:2,owner:3}`，本地页默认 owner、分享页取配置等级（旧 `canEdit` 作为缺等级时的兼容回落）；`me.isOwner` 与 `user.isOwner()` 只在本地页或被标记 owner 时为真；`me.canEdit` 与 `user.canEdit()` 仅 `admin` 及以上为真；`user.can(name)` 按能力名返回 `data.write`（interact 及以上）、`files.write`/`assets.write`/`people.add`（本地页或 admin 及以上），不再把等级名当能力名。
  - `relay-magpie-artifacts-share-live.ts`：新增 `shareRoleLevel`（view/comment→view，interact→interact，edit/admin→admin，owner→owner）、`shareRuntimeViewerId`（店主沿用 `owner`，其它访客 `v-<visitor>`）与 `shareDbViewer`；`sharedPageRuntimeConfig` 顶层带 `shared:true`，`viewer` 增加 `level` 且 `id` 对齐规则查看者；链接评论店主作者 id 对齐 `owner`；分享端点改用分享版本规则构造 scope `viewer`，非 GET 且角色不可写时返回 403 `not_permitted`（文案 `sign in to call mutating endpoints`），端点里的 `ctx.db` 自动受同一规则约束，GET 无权读取按不存在返回 null；分享 db 分支不再使用粗粒度 403 `not_granted`，所有 get/query/acquire/set/update/delete 都按规则过滤或拒绝（写无权仍为 400 `invalid_argument`，get 无权返回 `{doc:null}`，list/query 过滤）；db SSE 事件路径按分享版本规则与查看者身份过滤，不向无权访客泄露受限前缀路径；server 同步 actor id 使用 `shareRuntimeViewerId`。
  - `tests/relay-magpie-artifacts-share-live.test.ts`：新增综合用例，覆盖 view/interact/admin 通过默认角色切换、owner 通过店主链接兑换后：受限前缀读隐藏、写拒绝、`{self}` 自有子树按身份读写、管理员可读写 admin 但不可写 owner-only 路径、端点 `ctx.db` 与 SSE 路径过滤、店主 `id=owner` 等级为 owner；既有 view 写拒绝断言更新为 400 `invalid_argument`，端点注入断言更新为 403 `not_permitted`。
  - `tests/relay-magpie-artifacts-runtime.test.ts`：新增 VM 用例，覆盖本地 owner、分享 view/interact/admin/owner 五种配置下 `user.id/isOwner/canEdit/can(name)` 的返回值。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：店主评论作者改为 `owner` 后同步更新“店主不能清空自己评论”的测试参数。
- **验证读数**：全量 artifacts 测试 **54 个文件 210/210 通过**（含新增分享规则综合用例、SSE 过滤用例与运行时 user 等级用例）；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用第 437 批 `compileArtifactDbRuleSet` 规则引擎、既有 `artifactData` 数据引擎与 scope 机制、`invokeArtifactEndpoint` 数据库助手、分享角色判定 `shareWriterRole`/`shareVisitorIsOwner`、分享副本 `shareDataStoreScope`、运行时 `ARTIFACT_RUNTIME_JS` 的 `user` 对象与分享测试夹具；未另建第二套权限引擎或数据存储。
- **边界说明**：`sharedPageRuntimeConfig.viewer.canEdit` 仍作为旧字段保留给交互访客（兼容既有页面与测试），运行时 `me.canEdit`/`user.canEdit()` 已按上游收紧到 admin 及以上；分享端点预检非 GET 只要求 interact 及以上，具体路径权限仍由端点 scope 内的规则判定（无权写入在端点内表现为执行失败）；SSE 只过滤事件中的路径名，仍会发送空刷新事件触发客户端重新查询，且客户端后续 get/query 同样按规则过滤；默认 `data/users` 规则在分享版本未声明规则时仍生效，owner 私有文档对非 owner 访客不可见；离线页面壳评论区 UI、分享访问申请页面 UI 等前端项目仍未建设，留后续批次。

### 第 439 批（2026-12-24）：/a/<ref> 目录尾斜杠重定向与辅助 HTML 片段包装

- **缺口与目标**：上游文档明确 `/a/<id>` 会重定向到 `/a/<id>/`，让页面里的相对链接按目录基准解析；我方此前 `/a/<ref>` 直接取 index.html 返回 200，浏览器会把 `style.css` 解析到 `/a/style.css` 导致相对资源 404。另外上游会把没有 doctype 的 HTML 片段包进带字符集、视口与基础样式的文档，我方仅首页做了包装，辅助 `.html` 文件虽注释写了走片段包装但实现直接原样返回，片段可能落进怪异模式且缺少视口。
- **实现**：
  - `routes/magpie-artifacts-page.ts`：`serveArtifact` 在解析出合法 `<ref>` 且通配段恰为引用本身（即 `/a/<id>` 或 `/a/<id>@<n>`，末尾无斜杠）时返回 302，`Location` 指向 `/a/<ref>/` 并保留原查询串；`HEAD` 同样适用；带斜杠的目录地址与文件路径不受影响。
  - 辅助 HTML 分支改用既有 `htmlFragment(rawHtml, pageTitle(rawHtml) || ref.id)` 包装无 doctype/非完整文档的片段，完整 HTML 文档原样返回；不增加 `<base>`，相对资源继续按当前目录路径解析。
  - `tests/relay-magpie-artifacts-mcp.test.ts`：页面路由用例补测 `/a/<id>`、`/a/id@1?theme=dark` 与 `HEAD /a/<id>` 的 302 跳转和查询串保留；补测辅助片段 `page2.html` 被包装为带 doctype/viewport 的文档、完整文档 `full.html` 不被二次包装。
- **验证读数**：`relay-magpie-artifacts-mcp.test.ts` **1 文件 9/9 通过**；全量 artifacts 测试 54 文件首次 53 文件 208/210 通过、`relay-magpie-artifacts-send.test.ts` 出现既有临时目录 rename 抖动（EPERM）后单独重跑 **4/4 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `serveArtifact` 路由、`parseRefSegment` 引用解析、`htmlFragment` 片段包装函数与 `pageTitle` 标题提取、既有 `/s/:id` 分享地址 302 跳转惯例；没有新增路由入口或第二套 HTML 包装实现。
- **边界说明**：重定向仅针对引用目录地址，不动文件地址；辅助 HTML 包装只补文档头与基础样式，不注入运行时、不改变 Content-Security-Policy 与缓存/ETag 头；`/a/<id>/` 带 `Sec-Fetch-Dest: document` 的查看器外壳行为保持不变。

### 第 440 批（2026-12-24）：分享页复用 HTML 片段包装，统一本地页与分享页文档头

- **缺口与目标**：第 439 批只让本地页 /a/ 的片段走 htmlFragment，公开分享路由 /s/<shareId>/ 仍把无 doctype 的 HTML 片段原样送出，访客浏览器会落进怪异模式且缺少视口与基础样式；上游共享副本与本地页使用同一页面服务口径。本批把片段包装移到既有制品服务模块作为单一实现，让本地页与分享页共用。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：把原 route 内 `htmlFragment` 迁到既有 `pageTitle` 旁并导出，本地页与分享页统一复用；行为保持原样（已有 doctype 或 html 根原样返回，否则补 charset、viewport、标题与基础样式）。
  - `routes/magpie-artifacts-page.ts`：删除本地副本，改从制品服务导入 `htmlFragment`；第 439 批的 302 目录跳转与本地辅助 HTML 包装行为不变。
  - `routes/magpie-artifacts-share.ts`：公开分享 HTML 先做 `/_blob/` 地址重写，再用 `htmlFragment` 包装片段（标题优先制品标题、其次页面 title、最后制品 id），随后照常注入分享运行时并返回；完整文档与辅助文件不二次包装。
  - `tests/relay-magpie-artifacts-share.test.ts`：分享夹具追加片段辅助 `frag.html` 与完整文档 `full.html`，验证分享首页与片段辅助均有 doctype/viewport、完整文档不被二次包装（运行时注入照常）；同步 bundle 与导入后的文件清单断言。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **6/6 通过**、`relay-magpie-artifacts-mcp.test.ts` **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `pageTitle`/`readArtifactMeta`/`rewriteSharedHtml`/`injectArtifactRuntime` 与本地页同一份 `htmlFragment` 实现；没有新增页面服务路由、第二套片段包装或独立分享渲染器。
- **边界说明**：分享页仍走原有最新版本副本与门禁（邀请、设备、账号绑定）不变；辅助 HTML 仍会按既有分享行为注入运行时；本地页辅助 HTML 不注入运行时；`/s/<shareId>` 尾斜杠 302 与缓存头保持原状。

### 第 441 批（2026-12-24）：db 规则下的 meta 文档元数据按读权限过滤

- **缺口与目标**：第 438 批分享 db 读取与 SSE 已按查看者规则过滤，但内部 `artifactData` 的 `meta` 动作仍返回完整 docMeta，包括查看者无权读取的受限前缀文档版本与更新时间；分享 get/query 会先全量读取 docMeta 再按请求路径取值，这条元数据通道未受规则约束。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：`artifactData` 的 `meta` 分支在存在查看者时用同一 `viewerCanRead` 判定过滤 docMeta 键，只返回当前查看者可读路径的版本/更新时间；无查看者（agent/owner 路径）保持返回全量。
  - `tests/relay-magpie-artifacts-data-rules.test.ts`：新增用例覆盖 view 只看到公开 votes 文档、admin 可看到 staff 文档、无查看者返回全量。
- **验证读数**：`relay-magpie-artifacts-data-rules.test.ts` **4/4 通过**、`relay-magpie-artifacts-share-live.test.ts` **13/13 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用第 437 批规则编译器生成的 `dbRules.can` 与既有 `viewerCanRead` 判定，未新增第二套权限检查或元数据接口。
- **边界说明**：该过滤只影响带查看者的 `artifactData` 调用（分享运行时、端点 scope 与模拟查看者）；本地 agent/owner 与 MCP `out_dir` 读取的元数据保持全量；MCP `artifact_data` 本身不暴露 `meta` 动作。

### 第 442 批（2026-12-24）：发布新版本自动刷新已分享记录（对齐上游 ShareLatest）

- **缺口与目标**：上游文档写明“共享制品在页面发布后会在后台再次分享”，我方公开页读取制品最新文件，但分享记录的 `version` 与能力声明停留在上一次手动分享的版本；作者发布 v2 后未再次调用 `share_artifact` 时，公开页会展示 v2 文件却按旧版本声明注入运行时能力，形成版本错位。本批复刻发布后的自动刷新，并保证已取消分享的制品不会被重新分享。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：`publishArtifact` 在写入新版本 meta 并发出更新事件后，若这是已有制品且分享文件仍存在，动态导入既有 `shareArtifactLatest` 与 `shareFileExistsCheck` 并刷新分享记录（复用同一分享入口，不复制落盘逻辑）；刷新失败只保留新版本、不回滚发布也不扩大发布失败面。
  - `tests/relay-magpie-artifacts-share.test.ts`：首个用例在发布 v2 后立即断言分享记录版本自动变为 2；在 `stop` 取消分享后继续发布 v3，断言不会被自动刷新重新创建分享记录。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **6/6 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `shareArtifactLatest`（含同链接保留、ACL/评论/设备状态继承与数据种子逻辑）与 `shareFileExistsCheck`；通过动态导入避开制品服务与分享服务的模块环，没有新建第二套分享刷新实现。
- **边界说明**：仅对已存在且仍分享的制品生效；新发布与取消分享后发布不会自动分享；分享刷新沿用分享锁；分享副本数据种子仍只在首次声明 db 时复制，不因自动刷新覆盖访客已写入的副本数据。

### 第 443 批（2026-12-24）：分享页面与资源响应声明 no-transform 防代理注入

- **缺口与目标**：上游文档明确分享链接页与内容页均返回 Cache-Control: no-transform（否则 Cloudflare 会在 HTML 中注入 Web Analytics 脚本，违背共享页不运行站点脚本的边界）。本仓分享页此前返回 no-cache、共享资源返回 public, max-age=300，均缺 no-transform；分享运行时页面会加载平台自身脚本，但代理注入的站点分析脚本仍不应进入访客页面。
- **实现**：
  - `routes/magpie-artifacts-share.ts`：`/s/:shareId/*` 页面、辅助 HTML 与静态文件响应改为 `Cache-Control: no-cache, no-transform`；`/s/:shareId/_blob/:assetId` 共享资源响应改为 `Cache-Control: public, max-age=300, no-transform`。
  - `tests/relay-magpie-artifacts-share.test.ts`：分享首页、辅助 JS 与共享资源三处响应补测 `cache-control` 含 `no-transform`。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **6/6 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 54 MY_DIAGS 0`（并发主线新增 3 条既有诊断，非本批文件）；Prettier 通过。
- **复用说明**：只在既有分享路由的两条响应链路上补缓存头，未新建代理层或第二套响应包装。
- **边界说明**：`no-transform` 只约束会改写内容的中间代理，不改变状态码、CSP、内容类型、缓存时长与门禁逻辑；元数据与管理 API 的 `no-store` 响应保持不变。

### 第 444 批（2026-12-24）：发布、读取与列表结果回显已分享链接

- **缺口与目标**：上游文档写明发布已分享制品后发布结果说明链接展示新版本（或仍展示旧版本），list 与 read 也要点名分享链接。本仓第 442 批虽会自动刷新分享记录，但 publish_artifact 结果只给本地地址，read_artifact 与 list_artifacts 也不显示分享链接，调用方无法从结果确认外链版本。
- **实现**：
  - `services/relay-magpie-artifacts-mcp.ts`：新增统一 `shareSummary`（shareId/url/version）；`publish_artifact` 发布后读取分享记录并在文本与结构化结果附带 `share`（无分享则省略）；`read_artifact` 各路径（整页、批量文件、单文件、out_dir）在抬头与结构化结果附带 `share`；`list_artifacts` 对命中项读取分享记录，在列表行与每个条目附带 `share`。
  - `tests/relay-magpie-artifacts-share.test.ts`：分享后改用 MCP `publish_artifact` 发 v2，断言发布结果直接给出同一链接且版本为 2；补测 `read_artifact`、`list_artifacts` 的 `share` 字段与文本行；取消分享后 `read_artifact` 不再回显 `share`。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **6/6 通过**、`relay-magpie-artifacts-mcp.test.ts` **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `sharedArtifact` 与第 442 批自动刷新链路，只在既有 MCP 结果构造处追加字段，没有第二套分享查询或缓存。
- **边界说明**：未分享制品不增加字段、不改变既有文本断言；分享自动刷新失败时回显的版本仍以实际 share.json 为准，不虚报新版本；`read_artifact` 读取资产（asset_id）分支不属于制品正文读取，未新增分享字段。

### 第 445 批（2026-12-24）：share.json 损坏时发布、读取与列表降级为提示而非失败

- **缺口与目标**：第 444 批在发布、读取与列表结果回显分享信息时直接调用 `sharedArtifact`；若磁盘上的 share.json 损坏，发布虽已成功但结果组装会抛 `bad_share`，把整个 publish_artifact / read_artifact / list_artifacts 变成失败，属于展示层拖垮主操作的边界缺陷。上游原则是损坏的 share.json 不能被当成“未分享”而另建第二条链接，但也不应破坏制品主链路。
- **实现**：
  - `services/relay-magpie-artifacts-mcp.ts`：新增 `lookupShare` 统一捕获分享读取错误并区分 `share` 与 `shareError`；发布、读取（整页/批量/单文件/out_dir）与列表（含 scope=shared 过滤）均改用该降级查询，结构化结果附带 `shareError`、文本结果写 `shared: unreadable (...)`；明确的 `share_artifact` 操作继续按原样报错，不新建链接。
  - `tests/relay-magpie-artifacts-share.test.ts`：新增损坏 share.json 用例，验证发布 v2、读取、按 shared 范围列表均成功并回显不可读提示，同时显式分享仍报错且原文件不被覆盖。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **7/7 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `sharedArtifact` 与第 444 批结果字段，只在展示查询外包一层错误分流；没有新建分享状态存储或第二套分享识别逻辑。
- **边界说明**：`shareError` 只出现在只读展示结果，不改变 publish/read/list 的主操作成败；`share_artifact` 的 share/unshare/access 等写操作仍保持 fail-closed；scope=shared 过滤把损坏分享记录仍计入共享条目并带出错误，便于用户看到而不是静默消失。

### 第 446 批（2026-12-24）：共享资产响应补不透明源沙箱 CSP（PDF 除外）

- **缺口与目标**：上游文档写明内容域资产响应带网关同套头：类型、nosniff，以及除 PDF 外一律加沙箱 CSP。本仓本地 `/_blob/<id>` 已有 `sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'`，但公开分享路由 `/s/<shareId>/_blob/<assetId>` 只设了类型、nosniff 与缓存头；上传的 HTML/SVG 等资产若被直接打开会在站点源执行脚本，属于安全边界缺口。
- **实现**：
  - `services/relay-magpie-artifacts-runtime-api.ts`：把本地资产路由的沙箱 CSP 抽成导出常量 `ARTIFACT_BLOB_CSP`，本地 `serveArtifactBlob` 改为引用同一常量。
  - `routes/magpie-artifacts-share.ts`：共享 `_blob` 响应除 `application/pdf` 外统一附带 `ARTIFACT_BLOB_CSP`；PDF 保持不带沙箱 CSP，与上游一致。
  - `tests/relay-magpie-artifacts-share.test.ts`：夹具追加 PDF 资产，断言 PNG 共享响应带 `sandbox` CSP、PDF 响应不带 CSP，bundle 同时携带两类资产。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **7/7 通过**、`relay-magpie-artifacts-mcp.test.ts` **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用本地 `/_blob` 既有沙箱 CSP 字符串，抽成单一常量供本地与分享路由共用；没有另写第二套 CSP 规则或资产响应器。
- **边界说明**：沙箱不含 `allow-same-origin`，共享资产页读不到站点 Cookie/存储且无法执行同源脚本；PDF 例外用于浏览器内置 PDF 查看器正常打开；内容类型、缓存头、nosniff、referrer 策略与门禁不变。

### 第 447 批（2026-12-24）：删除已分享制品先下线分享并清理分享状态

- **缺口与目标**：上游文档要求“Unshare and Delete take the link down first; a 404 counts as done. Any other failure keeps the artifact and share.json, so the token isn't lost with it.”本仓 `deleteArtifact` 之前只删制品目录，不先取消分享，会留下 `shares-index.json` 指向已删除制品、分享评论状态未清，公开链接与索引脏数据残留。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：`deleteArtifact` 在取得制品锁之前动态复用 `unshareArtifact` 下线分享、写回分享副本数据并清理索引/评论/副本目录；下线失败（含 `share.json` 损坏）时不删制品，保留分享记录与令牌。
  - `tests/relay-magpie-artifacts-share.test.ts`：新增已分享制品删除用例，断言删除成功、制品目录移除、分享索引条目清除、`resolveSharedArtifact` 返回空，且分享链接页由 200 变为 404。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **8/8 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用既有 `unshareArtifact` 全套下线流程（封存评论、写回副本数据、清索引、删分享副本目录、清评论、发停止事件），没有另写第二套删除分享逻辑；沿用发布路径的动态 import 规避模块循环依赖。
- **边界说明**：先下线再取制品锁，避免与分享锁形成锁顺序冲突；下线成功而删除目录失败时制品仍在但链接已下线；下线失败或分享记录损坏时 fail-closed 保留制品与 `share.json`，不丢令牌；未分享制品仍按原路径直接删除。

### 第 448 批（2026-12-24）：out_dir 落盘收紧真实路径与符号链接防线

- **缺口与目标**：上游把 `out_dir` 持有为 `os.Root`，确保后续创建的链接不能把写入带出目录；本仓虽已校验隐藏目录、家目录 AppData/Library 与逐段 `lstat` 链接，但 `mkdirSync`/`writeFileSync` 仍按路径字符串跟随链接，存在检查后符号链接替换窗口，且已有同名文件按内容比对时也会跟随链接读取。
- **实现**：
  - `services/relay-magpie-artifacts-mcp.ts`：`writeOutFile` 在 `mkdirSync` 后再次逐段校验并核对父目录真实路径必须等于预期目录；目标文件改用 `O_CREAT|O_EXCL|O_NOFOLLOW` 独占打开，遇 `ELOOP` 判为符号链接拒绝；已存在文件同样 `O_NOFOLLOW` 打开，先核对普通文件与长度再比对内容，不跟随链接、不整读超大文件。
  - `tests/relay-magpie-artifacts-places.test.ts`：新增 `out_dir` 目标文件为符号链接的用例，断言拒绝写入且链接指向的外部文件保持原样。
- **验证读数**：`relay-magpie-artifacts-places.test.ts` **10/10**、`relay-magpie-artifacts-read-paths.test.ts` **4/4**、`relay-magpie-artifacts-data-ext.test.ts` **4/4** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用既有 `resolveArtifactOutDir` 目录边界与 `assertOutFileConfined` 名称/逐段链接校验，只在其上补真实路径复核和 `O_NOFOLLOW` 独占打开；没有另建第二套出目录解析逻辑。
- **边界说明**：已有同内容文件仍幂等放行，不同内容仍拒绝覆盖；父目录真实路径不一致直接拒绝，目标为链接（含悬空或指向别处）一律拒绝；不改变 `read_artifact`/`artifact_data` 的既有成功路径与报错口径。

### 第 449 批（2026-12-24）：分享导入包与共享资产按地址每小时限流

- **缺口与目标**：上游规定每个地址每小时最多 120 次导入 bundle（Remix）与 600 次共享资产调用，防止公开分享链接被批量抓取或刷流量；本仓已有访客验证码联网计数（只存地址摘要），但 bundle 与共享资产路由没有任何限流。
- **实现**：
  - `services/relay-magpie-artifacts-share.ts`：复用既有 `share-visitor-net.json` 联网计数与 `withShareLock`，把计数桶从验证码扩展为 `codes/checks/bundles/assets`（验证码保留 24 小时窗口，bundle/资产用 1 小时窗口），新增导出 `allowShareAddressRate`；仍只落地址 SHA-256 摘要，不存原始地址。
  - `routes/magpie-artifacts-share.ts`：共享资产 `/s/<shareId>/_blob/<assetId>` 限每小时 600 次，导入包 `/api/shares/<shareId>/bundle` 限每小时 120 次，超限返回 429 与明确文案。
  - `tests/relay-magpie-artifacts-share.test.ts`：新增限流用例，验证同地址超限拒绝、不同地址独立、一小时后恢复，以及 bundle 第 121 次返回 429。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接扩展现有访客联网计数状态文件与 `consumeShareVisitorNet` 内部函数、复用 `withShareLock` 跨进程锁，没有另建第二套限流文件或内存计数器。
- **边界说明**：历史 `codes/checks` 字段与窗口保持不变并兼容旧文件；bundle 被限流时不消耗邀请链接次数（在 `readShareBundle` 之前判断）；共享资产被限流时不读取磁盘文件，也不影响已获邀访客的门禁判定顺序。

### 第 450 批（2026-12-24）：发布清理崩溃遗留版本目录并保证更新时间戳严格递增

- **缺口与目标**：上游要求版本目录先在临时位置写完再改名，未登记的 `v<n>` 目录由后续发布清理，且 `updated` 毫秒时间戳必须严格晚于上次发布，同一毫秒内连续发布也能稳定按发布先后排序。本仓发布已用临时目录和原子改名，但崩溃遗留的 `.v*.tmp` 与未登记 `v<n>` 目录不会清理，可能让同号版本发布报冲突；`updated` 直接取时钟，同一毫秒内两次发布会并列，列表顺序退化为随机 id。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：新增 `cleanupAbandonedArtifactVersions`，在持有制品锁后、创建本次临时目录前清掉崩溃遗留的 `.v*.tmp` 与 meta 未登记的 `v<n>` 目录；发布时间戳取 `max(当前毫秒, 上次 updated+1, 上版 time+1)`，版本 `time` 与制品 `updated` 同源。
  - `tests/relay-magpie-artifacts-publish-meta.test.ts`：冻结时钟连续发布两个新制品与一个续版，断言续版 `updated` 严格递增、列表顺序为最近发布在前；伪造成遗留临时目录与未登记 `v9` 后发布，断言被清理且新版本正常落盘。
- **验证读数**：`relay-magpie-artifacts-publish-meta.test.ts` **5/5**、`relay-magpie-artifacts-mcp.test.ts` **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有发布锁、临时目录改名流程与 `listArtifactMetas` 排序，没有另建版本清理任务或第二套时间戳来源。
- **边界说明**：清理只在持有制品锁时执行，不影响正常已登记版本与上一版文件硬链接；同毫秒发布不再并列，历史制品仍按既有 `updated` 与 id 顺序展示；崩溃后同名版本目录可被下一次发布自动回收，不再需要人工删盘。

### 第 451 批（2026-12-24）：read_artifact 摘要补齐资产用量与未解决评论数

- **缺口与目标**：上游 `read_artifact` 返回内容包含资产（assets）与未解决评论数（open comment count），让智能体读一次就能判断是否要取资产或处理评论；本仓摘要只列标题、版本、能力、文件、数据与共享状态，缺这两项，智能体只能额外调 `list_artifacts(scope=assets)` 或评论列表再拼状态。
- **实现**：
  - `services/relay-magpie-artifacts-mcp.ts`：新增 `artifactReadExtras`，复用 `listArtifactAssets` 与 `listCommentThreads` 汇总资产数量/字节数与未解决线程数；`readHeadLines` 增加 `assets:` 与 `open comments:` 两行，文本结果与结构化结果同步携带 `assets: { count, bytes }`、`openComments`。评论或资产读取失败时退回 0，不让摘要读取失败挡住页面正文。
  - `tests/relay-magpie-artifacts-mcp.test.ts`：读取前断言无资产/无评论；上传 1 个 4 字节资产并建立 3 条评论线程、解决其中 2 条后，断言摘要显示 `assets: 1 (4 bytes)`、`open comments: 1` 且结构化字段一致。
- **验证读数**：`relay-magpie-artifacts-mcp.test.ts` **9/9 通过**；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用既有资产列表与评论线程列表函数，在现有 `read_artifact` 摘要链路原地扩展，没有新增接口或第二套统计。
- **边界说明**：资产只返回数量与总字节，不把完整资产清单塞进摘要，避免大制品输出膨胀；评论按 `resolved !== true` 计未解决；多文件读取（`paths`）、单文件读取、写盘 `out_dir` 与页面读取四条分支都带同样字段。

### 第 452 批（2026-12-24）：publish_artifact 支持 runtime contract 版本声明与继承

- **缺口与目标**：上游 `publish_artifact` 接受 `contract`（运行时契约版本，形如 `0.2.110`）：按版本保存、缺省继承上一版、格式不对直接拒绝，`read_artifact` 摘要会显示 `contract:`；本仓版本元数据没有该字段，声明了也存不下来，读回时无从判断页面按哪版运行时契约编写。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：`ArtifactVersion` 与 `ArtifactPublishInput` 增加可选 `contract`；发布时用与上游相同的 `^\d+\.\d+\.\d+$` 校验，错误码 `bad_contract`；本次未传时继承上一版 `contract`，并写入版本元数据。
  - `services/relay-magpie-artifacts-mcp.ts`：`publish_artifact` 工具声明增加 `contract` 参数；带非空 `contract` 时不走纯元数据更新分支（与上游一致，必须产生新版本）；发布回执与结构化结果带 `contract`；`read_artifact` 摘要新增 `contract:` 行。
  - `tests/relay-magpie-artifacts-publish-meta.test.ts`：覆盖声明保存、读回摘要、后续发布自动继承、三种非法格式拒绝、改声明产生新版本，以及工具声明中存在该参数。
- **验证读数**：`relay-magpie-artifacts-publish-meta.test.ts` **6/6**、`relay-magpie-artifacts-mcp.test.ts` **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：在现有版本元数据、发布流程与 `publish_artifact`/`read_artifact` 工具原地扩展字段，复用已有版本锁与继承逻辑，没有另建契约配置文件。
- **边界说明**：空字符串视为未声明并沿用上一版，不提供“清空契约版本”语义（与上游一致）；历史版本没有该字段时摘要不显示该行，旧数据无需迁移。

### 第 453 批（2026-12-24）：制品页与分享页支持 Open Graph 预览卡（og.svg + 社交元数据）

- **缺口与目标**：上游在制品页提供 `GET /a/<id>/og.svg` 纯 SVG 预览卡与 `og:image`/`og:type`/`og:url`/`twitter:card` 元数据，让链接在聊天与社交平台展开时有标题、描述和预览图；邀请制分享的预览图只显示 “Shared page”，不泄露标题、描述与文件。本仓页面与分享页没有任何 Open Graph 元数据，也没有 `og.svg` 路由。
- **实现**：
  - 新增 `services/relay-magpie-artifacts-og.ts`：`renderArtifactOgSvg` 生成 1200×630 离线 SVG（按 id 从 8 个沉稳底色选一，标题按码点换行最多三行、描述截断、ASCII 首字母或页面图标占位，全部 XML 转义）；`injectArtifactOg` 在 `</head>` 前注入 `og:title`/`og:description`/`og:type`/`og:url`/`og:image`/`og:image:width`/`og:image:height`/`og:site_name` 与 `twitter:card`/`twitter:title`/`twitter:description`/`twitter:image`，属性值全部转义。
  - `routes/magpie-artifacts-page.ts`：新增 `GET /a/:ref/og.svg`（含编号版校验，不存在返回 404；`image/svg+xml`、`nosniff`、`no-cache, no-transform`、无脚本 CSP）；浏览器标签打开的查看器外壳与普通页面响应都注入 Open Graph 元数据。
  - `routes/magpie-artifacts-share.ts`：新增 `GET /s/:shareId/og.svg` 并在分享页注入元数据；公开分享显示真实标题/描述，`access=invited` 时只显示 “Shared page”，不读取、不输出制品标题与描述。
  - 测试：`relay-magpie-artifacts-mcp.test.ts` 覆盖制品页 meta、`og.svg` 内容类型/尺寸/标题、编号版 200 与不存在版本 404、非法 id 404、标题含 `& < > "` 与描述含引号尖括号时页面属性与 SVG 均正确转义且不出现裸标签；`relay-magpie-artifacts-share.test.ts` 覆盖公开分享页 meta、公开 `og.svg`、无效分享 404、邀请制 `og.svg` 只含 Shared page 且不含私有标题、受邀打开后的页面 meta 也不泄露标题。
- **验证读数**：`relay-magpie-artifacts-mcp.test.ts` **9/9**、`relay-magpie-artifacts-share.test.ts` **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用现有 `htmlFragment`、`readArtifactMeta`、`artifactPageUrl`、分享页访问判断与页面/分享路由，在现有响应上原地注入，没有另建图片生成服务或第二套路由前缀。
- **边界说明**：预览图纯离线 SVG，不依赖字体与外链；没有 `</head>` 的文档不注入 meta 以保持原样；分享页辅助文件（如 `frag.html`/`full.html`）不注入元数据；`og:url`/`og:image` 沿用 `artifactUrlBase()` 与分享记录里的公开地址，测试与本机回落为 `http://127.0.0.1:<PORT>`。

### 第 454 批（2026-12-24）：邀请制分享的访问申请落地页补齐通用 Open Graph 元数据

- **缺口与目标**：上一批让公开分享页与 `og.svg` 带上了社交预览；但邀请制分享被门禁拦下时返回的 403 访问申请页（浏览器打开链接、尚未授权）仍没有 Open Graph 元数据，聊天里贴链接看不到预览卡。上游要求邀请制链接页与预览图只显示 “Shared page”，不泄露标题、描述与文件。
- **实现**：
  - `routes/magpie-artifacts-share.ts`：`inviteGate` 调用 `accessRequestReply` 时传入 `share.url`；403 访问申请页在 `</head>` 前注入通用 `og:title=Shared page`、`og:url=<分享地址>/`、`og:image=<分享地址>/og.svg`、`og:type=website`、`og:site_name=IHUI AI` 与 `twitter:card=summary_large_image`，不读取也不输出制品标题与描述。
  - `tests/relay-magpie-artifacts-share.test.ts`：在邀请制用例里补浏览器 `Accept: text/html` 请求，断言 403 落地页包含 `Shared page` 标题与通用预览元数据、预览图地址正确，且正文不含私有标题 `Private`；普通 JSON/文本 403 行为保持不变。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用上一批的 `injectArtifactOg` 与既有 `accessRequestReply` 403 页面，不新增路由或模板。
- **边界说明**：只有浏览器接受 HTML 时才返回带元数据的落地页；无 `Accept: text/html` 的请求仍返回精简文本 403；落地页的 CSP 仍为 `default-src 'none'`、脚本仅 nonce、`frame-ancestors 'none'`，元数据注入不引入脚本或外链。

### 第 455 批（2026-12-24）：共享页支持 AI 采样（复用本仓号池转发器 + interact 角色门 + 20 次/小时限流）

- **缺口与目标**：上游分享页可在 `interact` 及以上角色下通过 `POST /api/shares/<id>/rt/sample` 调用页面 AI（NDJSON 返回、每人每小时 20 次）；本仓分享页运行时的 `sharedPageRuntimeConfig` 之前只暴露 `db`/`room`/`endpoints`/`server`，运行时虽已带 `sample` 客户端实现，但共享页没有 `/rt/sample` 路由，也没有角色与限额校验，页面里的 `claude.use("sample")` 无法工作。
- **实现**：
  - `services/relay-magpie-artifacts-rate.ts`：抽出通用 `allowArtifactWindowRate(artifactId, fileName, most, windowMs, now, env)`，复用原有锁内读取计数文件、过滤窗口、未满追加并原子落盘的实现；`allowArtifactMinuteRate` 改为调用它（60 秒窗口），不新增第二套限流。
  - `services/relay-magpie-artifacts-sample-api.ts`：把原 `handleArtifactSample` 中页面令牌打开之后的采样核心抽成 `respondArtifactSample(reply, artifactId, capabilities, c)`，并导出 `readSampleCall`（大小/JSON 校验）与 `sampleErrorReply`（统一错误 JSON）；本地页入口改为调用同一核心，模型选择、号池转发器、缓存、分钟限流与并发槽位逻辑保持原样。
  - `services/relay-magpie-artifacts-share-live.ts`：`sharedPageRuntimeConfig` 仅在版本声明 `sample` 且访客为 owner 或 `interact` 及以上角色时暴露 `caps.sample`；新增 `handleShareSamplePost`，依次校验请求体、分享运行时令牌、分享仍有效、`share` 能力声明与 `interact`+ 角色，再用新增 `allowArtifactWindowRate(artifactId, share-sample-<shareId>.json, 20, 3600000)` 做每分享每小时 20 次限额，最后调用 `respondArtifactSample` 走本仓账号池/渠道转发器，不直连厂商、不依赖 `SHARE_SAMPLE_URL` 外部服务。
  - `routes/magpie-artifacts-share.ts`：注册 `POST /api/shares/:shareId/rt/sample`（48 MiB 请求体上限，与本地页一致）。
  - 新增 `tests/relay-magpie-artifacts-share-sample.test.ts`：覆盖 interact 访客从分享页配置拿到 `caps.sample` 并成功采样、第二次同问命中缓存、降为 `view` 后配置隐藏 capability 且旧令牌调用 403；未声明 `sample` 与非法令牌拒绝；连续 20 次成功后第 21 次返回 429 `rate_limited`。
- **验证读数**：`relay-magpie-artifacts-share-sample.test.ts` **2/2**、`relay-magpie-artifacts-share.test.ts` **9/9**、`relay-magpie-artifacts-sample.test.ts` **3/3** 通过（共 14/14）；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：采样核心、模型目录选择、`forwardToChannel` 号池转发器、缓存、分钟限流、并发槽位、分享令牌与角色判断全部复用既有实现；仅新增一个共享页入口和通用窗口限流函数，没有另起模型调用链路或第二套权限体系。
- **边界说明**：角色不足时页面配置不暴露 `caps.sample`，服务端仍独立校验，不能靠旧令牌绕过；小时限额按分享维度落盘，重启与多进程仍生效，页面内的每分钟 60 次制品限流继续叠加；仅版本显式声明 `sample` 才可用，图片需同时声明 `{sample:{images:true}}`；未配置可用模型时仍按既有采样链路返回 `sampling_disabled`。

### 第 456 批（2026-12-24）：制品 MCP 参数兼容（`url` 作为 `id` 别名 + `list_artifacts` 支持 `page_token`）

- **缺口与目标**：上游 Magpie 的制品工具统一允许把制品地址 `url` 直接当 `id` 传入（`if a.ID == "" { a.ID = a.URL }`），且 `list_artifacts` 同时接受 `cursor` 与 `page_token` 两种分页参数；本仓 MCP 只认 `id` 和 `cursor`，按上游习惯调用会报缺少 id 或从第一页重新开始。
- **实现**：
  - `services/relay-magpie-artifacts-mcp.ts`：`callArtifactsMcpTool` 入口把原始参数浅拷贝成内部参数，若 `id` 为空且 `url` 非空则用 `url` 填充 `id`，使 `read_artifact`、`list_artifacts`（files/assets 范围）、`open_artifact`、`artifact_data`、`artifact_endpoints`、`artifact_check`、`artifact_comments`、`artifact_room`、`share_artifact`、`delete_artifact` 与 `publish_artifact` 全部兼容；不修改调用方传入对象。`share_artifact` 的 `action=import` 仍优先读取 `url`，行为不变。`runList` 读取游标时先取 `cursor`，为空再回退 `page_token`，复用了原有数字/不透明游标解析逻辑；工具 schema 为 `list_artifacts` 增加 `page_token` 字段说明。
  - `tests/relay-magpie-artifacts-mcp.test.ts`：新增用例覆盖 `read_artifact` 传完整制品页面 URL、`list_artifacts` 以 `url` 查 assets、`share_artifact` 以 `url` 分享，以及用上一页 `nextCursor` 作为 `page_token` 取下一页；并断言 `list_artifacts` 的输入 schema 暴露 `page_token`。
- **验证读数**：`relay-magpie-artifacts-mcp.test.ts` **10/10** 通过（含原有 9 例与新增 1 例）；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `parseArtifactRef` / `refOf` 的 URL 解析、既有 `runList` 游标解析与全部工具实现，只增加入口别名与分页参数回退，没有新增第二套工具或路由。
- **边界说明**：`url` 仅在 `id` 为空时生效，显式 `id` 优先；`share_artifact` 的 `import` 动作仍以 `url` 作为待导入分享地址，不会误当本地制品 id；`page_token` 与 `cursor` 同时给出时以 `cursor` 为准；不改变未知工具、错误返回或原有分页响应字段。

### 457 批（2026-12-24）：server 能力补齐 `baseSeq` 文本操作变换（并发编辑 OT）

- **缺口与目标**：上游 `server` 能力（contract 0.2.110）的并发文本编辑支持 `baseSeq` 操作变换：客户端基于某个服务端序号 `baseSeq` 提交 splice，服务端会按同 key 后续已入日志的文本操作自动平移索引与删除范围，避免多人同时编辑时覆盖错位；本仓 `server` 只做原样索引应用，`baseSeq` 字段既未声明也未变换。
- **实现**：
  - `services/relay-magpie-artifacts-server.ts`：`ServerTextOp` 增加 `baseSeq?: number`；新增 `transformTextOp`，按上游 `server_sync.go` 同一算法对 `seq > baseSeq` 的同 key 文本操作逐条变换插入位置与删除区间（支持完全在前平移、区间完全覆盖、起点重叠、删除范围内起点以及中间整段 `set` 跳过等分支），保留 `insert` 与 `baseSeq`；`applyServerOps` 的 `text` 分支先变换再把变换后的 `textOp` 写回日志并应用；非数字 `baseSeq` 返回 `invalid_argument`，未传或 `<= 0` 保持原行为。
  - `tests/relay-magpie-artifacts-server.test.ts`：新增用例覆盖同基点双插入平移（`aXbcdYef`）、交叠删除（`af`）、删除被完全覆盖（`aef`）、中间整段 `set` 后安全落位（`zzQz`），断言日志中第二条操作已写入变换后的索引并保留 `baseSeq`，并验证非法 `baseSeq` 被拒绝；顺手移除该测试未使用的 `SELF_ID` 常量，`withServerLock` 未使用的 `id` 参数改名 `_id` 以清零新纳入检查文件的历史诊断。
- **验证读数**：`relay-magpie-artifacts-server.test.ts` **3/3** 通过（原 2 例 + 新增 1 例）；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`（check301 roots 新增 `relay-magpie-artifacts-server.ts` 与对应测试并清零其既有诊断）；Prettier 通过。
- **复用说明**：在本仓既有 `applyServerOps`、`applyTextOp`、`syncServerOps` 上原地扩展，共享页 `rt/server` 与本地 `/a/:ref/_api/server` 共用同一入口，天然同时获得 OT 能力；没有另建第二个服务器状态模块。
- **边界说明**：`baseSeq` 只对 splice（未带 `set`）生效，带 `set` 或 `baseSeq<=0` 时不做变换；变换使用 Unicode 码点计数，与 `applyTextOp` 保持一致；日志上限/字节预算/去重幂等与 reducer 执行顺序不变；客户端不传 `baseSeq` 时行为与上一批完全一致，向后兼容。

### 第 458 批（2026-12-24）：页面运行时补齐 `server` 的 `lazy`/`digest`/`capture`/`follow` 与 splice `baseSeq`

- **缺口与目标**：对齐上游最新 `internal/artifact/runtime.js` 的 `server` 客户端能力：此前本仓运行时只有 `sync/state/journal/unsent/computed/text/files`，缺少按需缓存 `server.lazy`、内容摘要 `server.digest`、快照捕获恢复 `server.capture`、跟随状态 `server.follow`，且 `text.splice` 未携带 `baseSeq`，导致刚补齐的服务端 OT 没有客户端触发入口。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts` 的 `server` IIFE：新增 `lazyCache`/`followingPeer`/`followFns` 与 `canonJSON`、`fnvHex`、`digestHash` 助手；`text.splice` 提交时写入 `baseSeq: seq`（与服务端序号一致）；补充四个冻结子 API：
    - `server.lazy`：`load(key, loader?)` 优先走 loader 并缓存同一 Promise，否则同步等待后从 `state`/`files` 取值；支持 `loaded()` 与 `invalidate(key?)`。
    - `server.digest`：对 `{state,texts,files:排序后的文件名}` 做规范化 JSON 后计算 SHA-256（`crypto.subtle` 可用时），不可用时回落 `fnv_<8位>`；提供 `hash()` 与 `verify(expected)`。
    - `server.capture`：`snapshot()` 返回深冻结的 `{seq,state,computed,texts,files,capturedAt}`；`restore(snap)` 依次补发删除缺失 state 键、恢复 state 键与覆盖 texts 的 `set`/`delete`/`text` 操作并 `doSync()`，非对象入参以 `invalid_argument` 拒绝。
    - `server.follow`：`follow(peerId)`/`unfollow()`/`following()`/`onFollow(fn)`，状态变化触发订阅者，返回取消订阅函数。
  - `tests/relay-magpie-artifacts-server.test.ts`：运行时用例断言 splice 日志携带大于 0 的 `baseSeq`，并覆盖 lazy 缓存/默认取值/失效、digest 自校验、capture 快照冻结与恢复回滚、非法快照拒绝、follow 订阅与取消。
- **验证读数**：`relay-magpie-artifacts-server.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：全部在既有 `server` IIFE 上原地扩展，继续复用现有 `state/texts/files/seq`、`enqueue`、`doSync`、`deepFreeze` 与服务端 OT 入口，没有新增第二套同步或存储实现。
- **边界说明**：`digest` 在无 WebCrypto 的嵌入式/测试环境回落 FNV-1a 摘要（前缀 `fnv_`），浏览器环境使用 SHA-256；`capture.restore` 与上游一致只恢复 state 与 texts，不重写 files/computed（由后续同步或 reducer 更新）；`lazy` 缓存 Promise 失败时与上游一致保留失败缓存，需 `invalidate` 后重试；`follow` 仅保存/广播跟随对象 id，不创建网络连接，实际跟随渲染由页面自行实现。

### 第 459 批（2026-12-24）：页面运行时补齐 `artifact.edit` / `artifact.sync` 自编辑与本地发布 `edits` 接口

- **缺口与目标**：上游 Magpie 的页面可以用 `artifact.edit({edits,label})` 对当前制品做精确的 `old_str/new_str` 替换而不重发整页，`artifact.sync(fn)` 在 `live_doc` 类型下只同步发生变化的 `artifact-sync` 区域、无变化时序列化整页发布；本仓运行时的 `edit` 只是永久拒绝、`sync` 只是空跑，本地 `/a/<ref>/_api/publish` 也只接受整页 html 或 files，导致页面自编辑能力实际不可用。
- **实现**：
  - `services/relay-magpie-artifacts-runtime-api.ts`：新增 `parseRuntimeEdits` 把页面传入的 `{old_str,new_str,path?,replace_all?}`（兼容驼峰写法）校验并映射为内部 `ArtifactFileEdit`，限制最多 100 条、拒绝空数组/空 `old_str`/非字符串 `path` 或 `replace_all`；`handlePublish` 支持 `edits` 与可选 `label`，拒绝 `edits` 与 `html`/`files` 混传，复用核心 `publishArtifact` 的补丁与版本冲突检测逻辑。
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `artifactKind`（读取 `caps.artifact.kind` 或 `caps.self.kind`）、`artifactError`、`reloadPageSoon`、`publishLost`（遇 `conflict` 自动重载最新版）与 `serializeLiveDoc`（克隆文档、剔除 `artifact-local`/`data-artifact-local`/`style[data-magpie-sync]` 及运行时、配置脚本）；`artifact.edit` 校验补丁数组并携带 `base=version`、`label` 调用 `publish`；`artifact.sync` 在 `live_doc` 下记录变化前的 `artifact-sync[id]` 外框，运行回调后只把变化的区域作为 `edits` 提交（失败回落整页发布），无变化则发布序列化后的整页；发布错误统一为 `ArtifactError` 并带版本冲突重载。
  - `tests/relay-magpie-artifacts-runtime.test.ts`：新增运行时 VM 用例覆盖 `artifact.edit` 无参/空补丁拒绝、带 label 请求体与版本推进、冲突重载，`artifact.sync` 的 `live_doc` 精确区域补丁与整页序列化回退（确认运行时/配置脚本与本地节点被剔除、页面脚本保留）；HTTP 用例覆盖 `edits` 成功改写页面与版本 label/agent、版本冲突 409、`old_str` 不存在 400、非字符串 label/空 edits/与 html 混传/超过 100 条/空 `old_str` 均 400。
- **验证读数**：`relay-magpie-artifacts-runtime.test.ts` **7/7** 通过（原 6 例 + 新增 1 例，HTTP 用例在同一文件内扩展）；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：后端直接复用核心 `publishArtifact`、`applyPublishEdits` 及既有版本冲突/标签/审计字段，没有另写补丁引擎或第二个发布接口；运行时继续通过现有 `post("publish", ...)`、`reloadPageSoon`、`artifactNS` 挂载，不新增协议端点。
- **边界说明**：`edits` 为空/超过 100 条/字段类型不对一律在 HTTP 入口拒绝且不产生新版本；`edits` 只能改已有文本文件，二进制、文件不存在、`old_str` 匹配多处且未设 `replace_all` 由核心返回 400 且版本号不变；`live_doc` 区域补丁失败（如区域内有重复片段）自动回落整页发布；非 `live_doc` 页面若含 `artifact-sync` 仍按上游语义拒绝保存；冲突时自动重载页面但调用方 Promise 仍收到 `conflict` 错误，避免误以为保存成功。

### 第 460 批（2026-12-24）：db 监听补齐刷新风暴检测与 50ms 合并节流

- **缺口与目标**：上游最新 `internal/artifact/runtime.js` 的 `db` 监听器 `reader(read,error)` 会按 1 秒窗口统计刷新次数：超过 50 次/秒时只告警一次（`db.onSnapshot: high-frequency refresh storm detected (>50/sec); throttling listener`），并把后续刷新合并到单个 50ms 定时器；读取报 `unavailable` 时监听保持存活等待下次事件，其它致命错误才摘除监听并回调错误。本仓 `docRef.onSnapshot`/`queryRef.onSnapshot` 此前每次通知都直接发请求、遇到任何错误只回调但监听不摘除，页面高频写入时会把数据库请求打爆。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `snapshotFail` 与 `snapshotReader(read,error)`，实现单飞读取（读取中再次触发只记 `again`，完成后补读一次）、1 秒窗口计数与 `>50` 次告警一次、`stormTimer` 50ms 合并定时器，以及 `unavailable` 不致命、其它错误标记 `dead` 并执行清理（移除监听、清轮询、断开连接）后回调错误；`docRef.onSnapshot` 与 `queryRef.onSnapshot` 均改用 `snapshotReader`，保留原有数据去重、按路径匹配与查询 5 秒轮询，并在退订时清理监听、定时器和连接（同时移除原先引用未定义 `this.touch` 的死变量）。
  - `tests/relay-magpie-artifacts-runtime.test.ts`：新增 `makeDbRuntime` 夹具（可控读取错误、假定时器/间隔与告警收集），覆盖 1 秒内连续 60 次写入时前 50 次立即读取、第 51 次起只排一个 50ms 定时器并告警一次、定时器触发补读最新值、同一风暴窗口继续写入不重复告警并再次合并、退订后清理轮询且不再读取；另覆盖首次 `unavailable` 不触发错误回调、后续写入仍能读到新值、`revoked` 致命错误只回调一次并摘除监听与轮询、查询监听致命错误同样停止 5 秒轮询。
- **验证读数**：`relay-magpie-artifacts-runtime.test.ts` **9/9** 通过（原 7 例 + 新增 2 例）；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：在既有 `docRef`/`queryRef` 的 `onSnapshot` 与 `listeners`/`connect`/`disconnect` 基础设施上原地接入统一 `snapshotReader`，没有另建订阅层或第二套事件通道；错误模型沿用现有 `DbError` 的 `e.code`。
- **边界说明**：风暴窗口为滑动重置的固定 1 秒桶（与上游一致：距上次窗口起点满 1 秒即重置计数与告警标记）；`promise` 读取中合并为末次补读，不会并发重入；`unavailable` 时不自动重试，等待下一次事件/查询 5 秒轮询；其它错误按上游语义永久停止该监听并清理轮询，退订函数重复调用安全；正常速率（≤50 次/秒）行为与上一批完全一致。

### 第 461 批（2026-12-24）：页面运行时 MCP 兼容 `artifactServers` 清单与 `fileArgs` 透传

- **缺口与目标**：上游最新运行时把 `C.caps.mcp.servers` 与 `C.caps.mcp.artifactServers` 合并为页面可调用的 MCP 清单（`MAN = [].concat(caps.mcp.servers, caps.mcp.artifactServers)`），且只要声明了 `caps.mcp` 就视为提供 MCP 能力；`listTools()` 在不指定 server 时把后端返回的 `fileArgs: true` 透传给页面。本仓只读取 `caps.mcp.servers`，且 `served.mcp` 还要求 `servers` 非空，导致仅通过 `artifactServers` 下发的制品 MCP 服务器在页面里既不可见也无法通过权限面板授权，`fileArgs` 标记也被丢弃。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：`MAN` 合并 `caps.mcp.servers` 与 `caps.mcp.artifactServers` 并继续过滤合法 `server` 字符串；`served.mcp` 改为 `!!(C.caps && C.caps.mcp && window.parent !== window)`（与上游按能力对象判定一致，不再要求 `servers` 数组非空）；`mcp.listTools` 在未指定 server 且上游返回 `j.fileArgs === true` 时，在结果中保留 `fileArgs: true`，指定 server 查询时忽略该字段。
  - `tests/relay-magpie-artifacts-page-mcp.test.ts`：新增用例以仅含 `artifactServers`（无 `servers`）的能力配置启动页面运行时，验证 `claude.use('mcp')` 可用、`listTools()` 结果包含服务器与 `fileArgs: true`、`listTools('art')` 不透传 `fileArgs`、`callTool` 正常经消息桥转发并解析 `structuredContent` 为 `payload`、`invalidate` 正常返回。
- **验证读数**：`relay-magpie-artifacts-page-mcp.test.ts` **6/6** 通过（原 5 例 + 新增 1 例）；`relay-magpie-artifacts-runtime.test.ts` **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接在既有 `MAN`、`served.mcp`、`listTools` 及消息桥/权限判定链路上原地扩展，没有新增 MCP 客户端、清单格式或第二条转发通道；`artifactServers` 与 `servers` 共用同一权限、缓存、watch 与调用逻辑。
- **边界说明**：`servers` 与 `artifactServers` 合并后仍按原始顺序并仅接受 `server` 为字符串的项；`fileArgs` 只在无参 `listTools()` 且上游明确返回布尔 `true` 时出现，不伪造也不在按服务器查询时泄露；`served.mcp` 仍要求运行在查看器外壳 iframe 内（`window.parent !== window`），直接打开页面地址时不会暴露 MCP 能力。

### 第 462 批（2026-12-24）：voiceCall 共享画面帧定时推送与共享源结束自动清理

- **缺口与目标**：上游 `voiceCall` 在 `setShared` 后会自动建立共享画面帧推送循环：150ms 后强制推首帧、之后每 1000ms 抓一帧，按 `length:首64:尾64` 签名去重（5 秒内重复帧不发送），页面隐藏时跳过，通话进入 `idle` 或切换/停止共享时清理定时器；摄像头/屏幕共享流中视频轨道触发 `ended` 时自动清除共享并通知外壳 `share(null)`。本仓此前只有 `look` 事件下发单帧，`share()` 之后不会连续推帧，共享源被系统结束时也不会自动清理。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：`voiceCall` 内新增 `sharedFrameTimer`/`lastFrameSig`/`lastFrameAt`、`stopFrameLoop()` 与 `pumpSharedFrame(force)`；`setShared(next)` 先停旧帧循环并停旧流轨道，新共享为流源时给视频轨道挂 `ended` 一次性监听（仅当仍是当前共享源才 `setShared(null)` 并 `shellCall("share",[null])`），随后 150ms 强制首帧并按 1000ms 间隔轮询抓帧；抓帧继续复用现有 `grabSharedFrame`/`shellCall("frame")`，`idle`、页面隐藏、共享源已切换时跳过，`setShared(null)` 或 `setState("idle")` 会清掉间隔定时器。
  - `tests/relay-magpie-artifacts-call.test.ts`：新增第 3 个用例，用可控假定时器、假画布与假媒体流验证 `share(canvas)` 后注册 150ms 首帧与 1000ms 循环、首帧尺寸按 640×360 归一抓取并带 `image/jpeg` 载荷发送、相同帧不重复发送、帧内容变化后下一周期发送、`document.hidden` 时跳过、切到摄像头共享后轨道 `ended` 自动发送 `share(null)` 并清理定时器与停轨道、`share(null)` 正常返回且再次清理循环。
- **验证读数**：`relay-magpie-artifacts-call.test.ts` **3/3** 通过（原 2 例 + 新增 1 例）；隔离 TypeScript `[api] TOTAL_DIAGS 48 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接在既有 `voiceCall` 的 `setShared`/`grabSharedFrame`/`shellCall`/`setState` 上原地补齐，没有新建第二套通话通道或抓帧器；`frame` 与 `share` 继续走既有外壳 `call-rpc` 消息桥。
- **边界说明**：帧轮询只在通话非 `idle` 且存在共享源时运行，页面 `document.hidden` 为真时不抓帧；相同帧 5 秒内最多发送一次，强制首帧不受去重限制；旧共享源结束事件只有在它仍是当前共享源时才清理，避免切换共享后旧流误清新源；`idle` 或 `share(null)` 后残留定时回调会因共享源不匹配/状态判断直接返回。

### 第 463 批（2026-12-24）：页面 MCP resources/prompts 能力与拒绝授权清缓存

- **缺口与目标**：上游 `window.claude.use("mcp")` 除了工具，还暴露非枚举方法 `listResources(server)`、`readResource(server, uri)`、`listPrompts(server)`、`getPrompt(server, name, args)`，通过外壳与 `/_api/mcp` 的 `list_resources`/`read_resource`/`list_prompts`/`get_prompt` 操作读取 MCP 服务器的资源与提示词；同时上游 `applyGrants` 会把 `grants.mcp` 交给 `mGrants`，在查看器把服务器授权从允许改为拒绝时立刻清掉该服务器缓存。本仓运行时没有这四个方法，外壳与后端只认 `list`/`describe`/`call`，且 `mGrants` 定义了却从未被调用，导致拒绝授权后已缓存的工具结果仍可交付。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `listResources`/`readResource`/`listPrompts`/`getPrompt`，复用 `viaMcp` 与 `mDeep` 返回深冻结结果，参数缺失时以 `bad_request` 拒绝；以 `Object.defineProperties(..., enumerable:false)` 挂到既有 `mcp` 对象后统一 `freeze`（与上游一致，不出现在 `Object.keys`）；`applyPermGrants` 更新 `permGrants.mcp` 后调用既有 `mGrants(g.mcp)`，授权变为 `denied` 时通过 `mDrop` 清缓存。
  - `services/relay-magpie-artifacts-shell.ts`：`handleMcpMsg` 支持四个新操作，校验 server/uri/prompt 必填并构造对应 HTTP 请求体，全部走既有 `ensureMcpConsent(server)` 授权询问与 `mcpAborts` 取消表；`get_prompt` 未传参数时默认 `{}`。
  - `services/relay-mcp-hub.ts`：新增 `findHubServer` 与 `hubServerRpc`（复用现有 Library 文档、`withMcpNoTrackDocument`、stdio 连接、HTTP 初始化与 RPC），导出 `listHubResources`、`readHubResource`、`listHubPrompts`、`getHubPrompt` 分别调用标准 `resources/list`、`resources/read`、`prompts/list`、`prompts/get`。
  - `services/relay-magpie-artifacts-page-mcp.ts` 与 `relay-magpie-artifacts-page-mcp-api.ts`：新增清单服务器校验 `requireManifestServer`（只允许页面清单声明的 server，关闭/未启用返回 `server_not_connected`）与四个服务函数，`/_api/mcp` 新增四个 op 路由并保持仅回环 + 外壳令牌、每分钟 300 次速率限制、`server_unavailable` 502 映射；`get_prompt` 输入必须是 JSON 对象且不超过 1 MiB。
  - `services/relay-magpie-artifacts-mcp.ts`：发布能力说明补充四个新方法。
  - `tests/relay-magpie-artifacts-page-mcp-resources.test.ts`：新增 2 个用例，用 mock 的 hub 验证四个 HTTP op 的请求参数、`{result}` 包装、`not_in_manifest` 403、缺 uri/prompt、非法 prompt 参数 400 与上游失败 502；用 VM 运行时验证四个方法为非枚举、参数校验不发消息、正确消息体/`ask:true`/深冻结返回，以及授权从允许改为拒绝后缓存立即失效并重新请求。
  - `tests/relay-magpie-artifacts-call.test.ts`：顺手修正既有测试中 `evListeners` 函数类型标注与未使用 `listeners` 解构，消除该文件的 TypeScript 诊断。
- **验证读数**：`relay-magpie-artifacts-page-mcp-resources.test.ts` **2/2**、`relay-magpie-artifacts-page-mcp.test.ts` **6/6**、`relay-magpie-artifacts-call.test.ts` **3/3** 共 **11/11** 通过；隔离 TypeScript（含 `relay-mcp-hub.ts` 与新测试）`[api] TOTAL_DIAGS 50 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：页面运行时复用既有 `viaMcp`、`mDeep`、`mcp` 对象与授权判定；外壳复用既有 `handleMcpMsg`/`ensureMcpConsent`/`mcpAborts`/`mcpPost`；后端复用既有 Library 读取、noTrack 处理、stdio/HTTP 连接初始化与速率限制，未新建第二套 MCP 客户端或通道。
- **边界说明**：资源/提示词按服务器级清单授权，server 必须在页面 `mcp` 清单中；每次操作都计一次速率并仅接受外壳令牌与回环请求；`get_prompt` 的 arguments 必须是 JSON 对象（数组/字符串拒绝），未传时发送 `{}`；四个运行时方法不可枚举但仍可调用；拒绝授权后仅清对应服务器缓存，其他服务器缓存保留。

### 第 464 批（2026-12-24）：页面 MCP `$file` 文件参数校验对齐上游

- **缺口与目标**：上游页面运行时在 `plainErr` 中对单键 `{"$file": ...}` 调用 `checkFileArg`：声明 `assets` 时接受字符串资源 id（1–256 字符）及 `{asset|assetId, encoding?}`，声明 `files` 时接受 `{path, encoding?}`，编码只允许 `utf8`/`base64`/`dataUrl`，同时校验 asset/path 互斥与能力是否声明；未声明对应能力时提示页面改传内联 base64。本仓运行时此前遇到任何 `$file` 都直接返回 `capability_disabled`，即使后端 `/_api/mcp` 已经支持解析 `$file`，页面也无法通过 SDK 传文件参数。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `mcpFileArgsOK()`（延迟读取 `served.assets || served.files`，避免在 `served` 赋值前求值）与 `checkFileArg(fv)`，按上游规则校验字符串资源 id、对象的 `asset`/`assetId`/`path` 互斥、长度、编码枚举与所声明能力；`plainErr` 遇到唯一键 `$file` 改为返回 `checkFileArg(v.$file)`，保留原有嵌套递归与深度/JSON 纯对象校验。
  - `tests/relay-magpie-artifacts-page-mcp-fileargs.test.ts`：新增 3 个 VM 运行时用例，覆盖仅声明 assets 时合法资源 id/对象/嵌套数组/`encoding:"dataUrl"` 可发送且原样进入消息体，空串、超 256 字符、数字/null/数组、asset+path 并存、空对象、非法 encoding 均 `bad_request`，path 标记因未声明 files 为 `capability_disabled`；仅声明 files 时 path/base64 合法、资源标记为 `capability_disabled`、空/非字符串 path 为 `bad_request`；两者都未声明时所有 `$file` 均为 `capability_disabled` 且错误提示保留“send the bytes inline, as base64”。
- **验证读数**：`relay-magpie-artifacts-page-mcp-fileargs.test.ts` **3/3**、`relay-magpie-artifacts-page-mcp.test.ts` **6/6** 共 **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：只改动既有 `plainErr`/`inputOf` 校验链，复用现有 `served` 能力表、`mErr` 错误模型与消息桥，没有新增第二套参数校验或文件传输通道；后端 `resolveArtifactPageMcpFileArgs` 与 `list` 的 `fileArgs:true` 保持不变。
- **边界说明**：`mcpFileArgsOK()` 在实际调用时读取 `served`，因此能力声明在运行时初始化后才生效；字符串 `$file` 只在声明 `assets` 时代理，提供 files 但未提供 assets 时仍拒绝字符串形式；`$file` 标记只在对象唯一键为 `$file` 时识别，带其他键按普通对象递归校验；非法标记在发出任何 MCP 消息前即拒绝。

### 第 465 批（2026-12-24）：朗读语言列表、页面声音按钮与静音对齐上游

- **缺口与目标**：上游页面运行时 `tts` 命名空间提供 `languages()`（20 种语言冻结列表）、`soundButton(el, {tone})`（让查看器外壳在页面指定元素位置绘制朗读声音/静音按钮，并在元素几何变化时 100ms 内同步）、`mute()`（停止当前朗读并通知外壳静音）与 `onSound(fn)`（订阅外壳声音按钮绘制/开关状态）；本仓 `tts` 此前只有 `voices()`，没有语言列表、外壳声音按钮与静音联动。上游外壳会在 iframe 上方绘制带 `light/dark` 色调的按钮，点击切换静音并停止朗读，朗读开始/进行中自动恢复有声。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `TTS_LANGS` 冻结语言表；`tts` 增加 `languages()`、`soundButton(el, opts)`、`mute()`、`onSound(fn)`。`soundButton` 校验元素（Element 或 null）与 `tone`（light/dark），非嵌入环境直接返回 `false`；在现有 `tts` 消息桥上新增 `op:"soundButton"`/`"soundRect"`/`"mute"` 与回复事件 `event:"soundDone"`/`"sound"`，按元素可见矩形上报并在 100ms 轮询中发现几何变化续发；`mute()` 结束当前朗读、通知外壳并本地更新声音状态；`onSound` 注册监听、异步补发当前状态并返回取消函数。
  - `services/relay-magpie-artifacts-shell.ts`：页面 HTML 增加 `.soundbtn` 样式（含 `light`/`dark` 色调适配与 SVG 图标尺寸）；外壳脚本增加 `ttsMakeSoundBtn`/`ttsSyncSound`/`ttsSetSoundBtn`，把按钮按 iframe 可见区域裁剪定位到页面指定矩形之上，点击切换 `soundOn` 并在静音时发送 `stop`；`handleTts` 支持 `soundButton`/`soundRect`/`mute`，状态进入 `starting`/`speaking` 时自动恢复 `soundOn` 并刷新图标。
  - `tests/relay-magpie-artifacts-tts-sound.test.ts`：新增 3 个用例，验证外壳携带声音按钮处理函数；VM 运行时验证 `languages()` 返回冻结的 20 项语言列表、`soundButton` 参数非法在发消息前拒为 `TTSError.invalid_argument`；验证首帧矩形上报、外壳回复 `soundDone`/`sound` 后解析为 `true`、`onSound` 收到状态、几何变化触发 `soundRect`、`mute()` 发送 `mute` 并更新状态、取消监听生效、`soundButton(null)` 清理轮询并解析为 `false`。
- **验证读数**：`relay-magpie-artifacts-tts-sound.test.ts` **3/3**、`relay-magpie-artifacts-tts.test.ts` **2/2** 共 **5/5** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `tts` 消息桥（`postMessage` + `ttsToShell`/`onTtsMsg`）、现有 `ttsErr`/`ttsSub`/`ttsEmit` 事件模型与外壳 `frame.getBoundingClientRect()` 定位方式，没有新建第二套语音通道或独立浮动层框架；图标路径与上游 `shell.js` 的 `soundOn`/`soundOff` 保持一致。
- **边界说明**：本仓 `tts` 的页面-外壳协议仍是自有 `{t:"tts",op/event}` 形式，行为对齐上游但事件名不是上游 `tts-sound-button`/`tts-sound-done` 原名；声音按钮只在声明 `tts` 且嵌入查看器时可用，非嵌入环境 `soundButton` 直接返回 `false`；`tts-sound` 状态在朗读状态切换时由外壳刷新图标，页面侧仅在按钮请求/移动/静音及外壳状态消息时收到 `onSound` 更新；尚未做真实浏览器/真机截图验收。

### 第 466 批（2026-12-24）：听写状态机、片段拼接与启动中取消对齐上游

- **缺口与目标**：上游页面运行时听写状态机支持 starting/listening/finishing/idle 四态、启动中重复 `start()` 共用同一 Promise、`finishing` 时排队下一次启动、`stop()` 在尚未监听时也能拒绝待启动并结束；最终片段按 CJK 与收尾标点规则自动补空格（英文片段间补空格、中文/标点前不补），每次 settled 前清空 partial；监听器在会话中新增会异步补发一次当前 state；非法/未知 idle 原因归一为 `upstream_error`，页面 Escape 发送带 `viewer:true` 的停止请求。本仓原实现只有 listening/idle 两态、starting 时重复 start 直接报错、final 原样转发且 stop 在启动阶段可能挂起；外壳在等待麦克风授权阶段收到 stop 也会丢失。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：听写段改用 `DICT_REASONS` 白名单与 `DICT_CJK` 正则，新增 `dictFinal`、`dictSetState`、`dictBegin` 状态机；`dictSub("state")` 在监听器注册时按当前状态异步补发且消费前复核状态未变；`start()` 在 `starting` 返回同一 Promise、`listening` 直接 resolve、`finishing` 排队 `dictNext`；`stop()` 拒绝排队启动、启动阶段发 stop 并在 shell 回复 idle 时统一拒绝 `dictStart`、对所有等待者调用 `dictStops`；页面 Escape 监听在 listening/finishing 且未 `preventDefault` 时发送 `{op:"stop",viewer:true}`。
  - `services/relay-magpie-artifacts-shell.ts`：`dict` 新增 `pending`/`startSeq`；`handleDictation` 区分 `d.viewer` 映射 `viewer_stopped`/`stopped`，等待授权/麦克风期间收到 stop 时取消 `pending`、关闭授权询问并直接回复 idle，迟到的 `getUserMedia` 流会被停止而不进入监听；启动中重复 start 回复 `state:"starting"`。
  - `tests/relay-magpie-artifacts-dictation-runtime.test.ts`：新增 3 个 VM 运行时用例，验证参数错误文案、starting 重复 start 共用 Promise 仅发一条 start、starting 阶段 stop 拒绝启动并结束、片段拼接 `Hello` / ` world` / `世界` / `. Next` 与 partial 清空、晚注册 onState 补发 listening、Escape 发送 viewer 停止、未知 reason 归一 `upstream_error`，以及外壳源码包含 pending 取消与 viewer 原因分支。
- **验证读数**：`relay-magpie-artifacts-dictation-runtime.test.ts` **3/3**、`relay-magpie-artifacts-dictation.test.ts` **1/1** 共 **4/4**；朗读回归 `relay-magpie-artifacts-tts-sound.test.ts` **3/3**、`relay-magpie-artifacts-tts.test.ts` **2/2** 共 **5/5**；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `dictErr`/`dictEmit`/`dictSub` 事件模型、`{source:"magpie-page",t:"dictation",op}` 消息桥、外壳 `askDictConsent`/`dictStop`/`handleDictation` 流程与现有测试 harness，没有新增第二条音频或转录通道。
- **边界说明**：本仓 wire 协议仍为 `{t:"dictation",op:"start"|"stop"}` 与 `{event:"state"|"idle"|"partial"|"final"}`，未改成上游的 `dict-start`/`dict-stop`/`dict-state` 命名；finishing 排队逻辑按上游实现，但本仓外壳目前只在 active 阶段触发 `finishing` 过渡较少，主要由 runtime 单测覆盖；未做真实浏览器麦克风授权与真机截图验收。

### 第 467 批（2026-12-24）：桌面对话框与剪贴板能力对齐上游

- **缺口与目标**：上游桌面桥接命名空间包含 `dialog`（`showOpenDialog` / `showSaveDialog`：原生文件/目录选择器、多选/目录属性、默认路径、单对话框互斥、取消返回 `canceled: true`）与 `clipboard`（`readText` / `writeText` / `clear` / `readImage`：文本 4 MiB 上限、清空等同写空串、图片返回 `data:image/png;base64,...`、读取失败返回空串）。本仓运行时 desktop 命名空间、HTTP 网关白名单与桌面处理器此前只到 `notification` / `screen`，没有这两个命名空间。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：desktop `ns` 增加 `dialog:wrapMethods("dialog","showOpenDialog showSaveDialog")` 与 `clipboard:wrapMethods("clipboard","readText writeText clear readImage")`，复用既有 `wrapMethods` 与 `rpc` 通道。
  - `services/relay-magpie-artifacts-desktop-api.ts`：HTTP 模块白名单加入 `dialog` 与 `clipboard`；顺带修正 `parseDesktopBody` 返回错误分支的类型收窄，使桌面调用类型诊断归零。
  - `services/relay-magpie-artifacts-desktop.ts`：新增跨平台原生命令构造器与执行器（隐藏窗口、argv/env 传参、无 shell 拼接、5 分钟超时、单对话框互斥）：Linux 走 `zenity`/`kdialog`，macOS 走 `osascript`，Windows 走 `powershell.exe -STA -WindowStyle Hidden` 与 `System.Windows.Forms` 对话框；剪贴板文本支持 macOS `pbpaste/pbcopy`、Linux `wl-paste/wl-copy` 回退 `xclip`、Windows `System.Windows.Forms.Clipboard`；图片支持三平台读取并按 4 MiB 上限返回 PNG data URL；新增测试钩子 `setDesktopNativeHooksForTest` 并在 `resetArtifactDesktopState` 中复位（同时修正 `rename/copyFile` 路径错误返回的旧类型问题、移除未使用 `argBool`）。
  - `services/relay-magpie-artifacts-mcp.ts`：desktop 能力说明补充 `dialog` / `clipboard` 方法及 default 层归属。
  - `tests/relay-magpie-artifacts-desktop.test.ts`：补充 HTTP 白名单调用与运行时 `desktop.dialog` / `desktop.clipboard` 的 shell RPC 断言。
  - `tests/relay-magpie-artifacts-desktop-dialog.test.ts`：新增 4 个用例，覆盖 Linux 选择器参数/取消/ENOSYS/EINVAL/单对话框 EBUSY、Windows 与 macOS 命令构造及无插值传参、三平台剪贴板文本读写/清空/4 MiB 上限/工具缺失 EIO、PNG 图片 data URL 与失败/空读取回落。
- **验证读数**：`relay-magpie-artifacts-desktop-dialog.test.ts` **4/4**、`relay-magpie-artifacts-desktop.test.ts` **4/4**、`relay-magpie-artifacts-mcp.test.ts` **10/10** 共 **18/18** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有桌面三层权限模型（`dialog`/`clipboard` 属 default）、`handleDesktopCall` 分发、`wrapMethods`/`rpc` 运行时通道与 `desktop-rpc` 外壳桥接；不新增第二套桌面协议或独立桥接层，只补齐上游已有模块。
- **边界说明**：原生选择器与剪贴板依赖本机桌面会话和系统组件（Linux 需 `zenity`/`kdialog`、`wl-clipboard` 或 `xclip`，Windows 需 `powershell.exe` 与桌面会话），无桌面/无工具时返回 `ENOSYS`/`EIO` 或空图片；与上游一致，取消对话框返回 `canceled: true`，`readImage` 失败返回空串；桌面桥仍只接受本机回环 Host 与查看器外壳令牌；未在真实桌面环境人工弹窗验收。

### 第 468 批（2026-12-24）：数据库 FieldValue、分页计数、批量写入与事务对齐上游

- **缺口与目标**：上游最新 `runtime.js` 与 `internal/artifact/db.go` 为页面数据库补齐了 `FieldValue` 哨兵（`increment`、`arrayUnion`、`arrayRemove`、`serverTimestamp`、`deleteField`）、`writeBatch()`（set/update/delete/commit，提交后封存）、`runTransaction(updateFn,{maxAttempts})`（tx get/set/update/delete、读取版本号、`commit_tx` 原子提交、冲突/中止自动重试）、查询 `startAfter(docOrId)` 与 `count()`，并把单文档 set/update/batch 统一改为解析字段操作哨兵、提交前校验最多 500 条读前置与写操作。本仓此前只有基础 get/query/set/update/delete/batch/acquire，没有上述扩展。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：`artifactData` 支持动作新增 `count`、`commit_tx`；`applyFieldOps` 对齐上游 `applyFieldOps` 解析 `__magpie_op__` 五类哨兵与旧 `{"__delete__": true}`（set 拒绝旧删除哨兵、update 删除/递归合并、数组内旧哨兵拒绝），`increment` 校验有限数与溢出、`arrayUnion`/`arrayRemove` 按 JSON 序列化去重，`serverTimestamp` 生成 UTC ISO 时间；query 支持 `start_after`（按排序结果定位后截断）；`count` 支持 where 过滤；`batch` 与 `commit_tx` 共用克隆后原子写流程，`commit_tx` 先校验最多 500 条读前置（存在性与版本号不匹配抛 `aborted`）再应用全部写操作，全部成功才落盘并广播路径。
  - `services/relay-magpie-artifacts-runtime-api.ts`：`/a/<id>/_api/db` 增加 `count`、`batch`、`commit_tx` 动作与 `query.startAfter` 透传；`apiError` 将 `aborted` 映射为 HTTP 409。
  - `services/relay-magpie-artifacts-runtime.ts`：页面运行时 `db` 新增非枚举 `FieldValue`、`writeBatch`、`runTransaction`；查询对象与集合对象新增非枚举 `startAfter`/`count`，查询链保留 `startAfter`；`writeBatch` 提交后通知各路径并拒绝复用；`runTransaction` 记录首次读取版本作为 `reads`，冲突按 `15*n+随机抖动` 退避重试（1~10 次，默认 5）；`clonePlainDoc` 校验文档为 JSON 对象。
  - `tests/relay-magpie-artifacts-data-ext.test.ts`：新增后端用例，覆盖 set 拒绝旧哨兵、update 五类 FieldValue、非法 increment 拒绝、count 带过滤、query 分页与不存在的游标、`commit_tx` 版本冲突中止且不落任何写、正确版本原子提交。
  - `tests/relay-magpie-artifacts-db-ext.test.ts`：新增 3 个运行时 VM 用例，覆盖 `startAfter`/`count` 请求体与非枚举属性、FieldValue 哨兵与非法参数、writeBatch 原子提交/二次提交拒绝/空批不发请求、runTransaction 冲突重试与读前置/写操作载荷、达到 maxAttempts 抛 `aborted`。
  - `tests/relay-magpie-artifacts-runtime.test.ts`：HTTP API 用例补充 `query.startAfter`、`count`、`batch` 字段自增、`commit_tx` 版本冲突 409 与成功提交后的文档读数。
- **验证读数**：`relay-magpie-artifacts-data-ext.test.ts` **5/5**、`relay-magpie-artifacts-db-ext.test.ts` **3/3**、`relay-magpie-artifacts-runtime.test.ts` **9/9**、`relay-magpie-artifacts-data-rules.test.ts` **4/4**，合计 **21/21** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `artifactData` 单存储、`applyDataWrite`/`checkDataIfVersion`/`withArtifactLock` 锁与事件广播、`handleDb` HTTP 路由与 `callDb`/`queryRef`/`collRef` 运行时客户端、以及既有测试夹具；事务与批量写只是在原存储上增加原子写入口，没有新建第二套数据存储或事务引擎。
- **边界说明**：`commit_tx` 的读前置为乐观版本检查，未实现数据库级可串行化快照；`runTransaction` 每次重试都会重新执行用户回调，页面回调需自行保证无外部副作用；`batch` 仍保留本仓既有的 `if_version` 校验；`count`/`commit_tx` 目前只在页面运行时 `/api/db` 与内部 `artifactData` 开放，未加入 `artifact_data` MCP 工具动作说明；未做真实浏览器/真机截图验收。

### 第 469 批（2026-12-24）：端点二进制请求、表单上传、请求头与流式响应对齐上游

- **缺口与目标**：上游最新 `runtime.js`、`internal/gateway/artifacts_endpoints.go` 与 `internal/artifact/endpoints.go` 为 `window.claude.use("endpoints")` 与处理器沙箱补齐了请求头（最多 32 条、合法名称与无换行值）、二进制请求体（`Uint8Array`/`ArrayBuffer`，≤512 KiB）、`FormData` 表单字段与文件上传（单文件 ≤512 KiB）、`req.arrayBuffer()`/`bytes()`/`formData()`，以及响应侧 `bodyBase64`/`isBase64`、`chunks`（SSE 流式分段）、文本/二进制/JSON 内容类型处理和原生 `Response` 返回（总二进制 ≤1 MiB）。本仓端点客户端与处理器此前只支持 JSON 请求体与 JSON 响应对象。
- **实现**：
  - `services/relay-magpie-artifacts-endpoints.ts`：新增 `EndpointFormFile` 与请求字段 `headers/bodyBase64/formFields/formFiles`、响应字段 `bodyBase64/isBase64/chunks`；新增二进制/表单/请求头上限与 base64 校验；`validateRequest` 拒绝 GET 携带任意请求体、JSON 与二进制或表单混用；`normalizeEndpointResponse` 支持 base64 二进制与最多 256 段、总字节 ≤1 MiB 的 chunks；`dbHelpers.query` 支持 `startAfter` 别名；`makeSandbox` 注入 `TextEncoder`/`TextDecoder`/`atob`/`btoa`/`Response`/`Headers`/`Blob`/`FormData`/`ReadableStream`/`URL`/`URLSearchParams`；驱动脚本新增 base64 编解码、`req.arrayBuffer()/bytes()/formData()` 与 `Response`-like 返回值读取（JSON、文本、二进制、SSE 流），并修正空二进制请求体走 base64 分支。
  - `services/relay-magpie-artifacts-runtime-api.ts`：`handleEndpoints` 向 `invokeArtifactEndpoint` 透传 `headers/bodyBase64/formFields/formFiles`。
  - `services/relay-magpie-artifacts-runtime.ts`：页面运行时 endpoints 段新增 `encodeEndpointBody`（`FormData` 转字段与文件作业、二进制转 base64 并校验 512 KiB、普通 JSON 保持 64 KiB 上限）与 `toResponse`（空响应、二进制 base64、`chunks` 流、文本直出、JSON 序列化）；`fetch` 支持请求头过滤、GET 禁带体、异步编码失败保留 `invalid_request` 错误码。
  - `services/relay-magpie-artifacts-mcp.ts`：`artifact_endpoints` 工具 schema 增加 `headers`、`body_base64`、`form_fields`、`form_files`，`call_endpoint` 透传这些字段并把 `bodyBase64/isBase64/chunks` 回传结构化结果；能力说明更新为新请求/响应契约。
  - `tests/relay-magpie-artifacts-endpoints.test.ts`：VM 上下文补齐 Web API 全局对象；新增 1 个端到端与运行时用例，覆盖后端二进制响应 `bodyBase64`/SSE `chunks`/文本/JSON 响应、请求头、JSON 与二进制互斥、非法头、超限文件拒绝，运行时二进制/流/文本/JSON `Response`、请求头过滤、二进制体与 `FormData` 上传编码及超限拒绝，以及 MCP `call_endpoint` 透传 `body_base64` 与 `headers`。
- **验证读数**：`relay-magpie-artifacts-endpoints.test.ts` **3/3**、`relay-magpie-artifacts-runtime.test.ts` **9/9**、`relay-magpie-artifacts-data-ext.test.ts` **5/5**、`relay-magpie-artifacts-db-ext.test.ts` **3/3**，合计 **20/20** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `invokeArtifactEndpoint` 沙箱驱动、`normalizeEndpointResponse`、`validateRequest`、`handleEndpoints` HTTP 路由、`epErr`/资源上限体系、页面运行时 `endpoints` 客户端与 `artifact_endpoints` MCP 工具；仅在原端点上扩展示例字段与响应形态，未新建第二套端点协议或上传服务。
- **边界说明**：请求二进制/单文件上限 512 KiB、响应二进制/chunks 总量上限 1 MiB、请求头最多 32 条，均与上游对齐；`FormData` 在运行时端需遍历文件 `arrayBuffer()` 提取文件名/类型后转 base64，不是真正 multipart 流式上传；处理器返回的 `Response` 通过驱动脚本读取并转成统一 JSON 响应，SSE `chunks` 在页面运行时用 `ReadableStream` 重放，不是端到端真正的长连接流式转发；未做真实浏览器/真机截图验收。

### 第 470 批（2026-12-24）：数据 Trace 检视浮层与桌面安装卸载入口对齐上游

- **缺口与目标**：上游最新 `runtime.js` 新增 `trace-inspect` 外壳消息、`setTraceInspect` 检视模式（给 `[data-path]/[data-trace-from]/[data-trace-writes]/[data-trace-label]` 描边、悬停显示 label/path/from/writes 浮层，并在实时文档序列化时剔除浮层节点），最新 `shell.js` 菜单提供 `Inspect data trace`/`Stop inspecting trace` 开关；桌面 `install` 命名空间也从批量包装方法改为显式对象并新增非枚举 `uninstall()`。本仓已有 `trace` 声明、TraceNode、元素属性注入与 `onInspect`，但外壳无开关、运行时无 `trace-inspect` 浮层，桌面 `install` 只有 `state/request`。
- **实现**：
  - `services/relay-magpie-artifacts-runtime.ts`：`serializeLiveDoc` 剔除 `[data-magpie-trace-ui]`；`onWindowMessage` 新增 `trace-inspect` 分支调用 `setTraceInspect(!!d.on)`；trace 段新增 `setTraceInspect`，开启时在根元素打 `data-inspecting="1"`、向 `head` 注入样式（`[data-magpie-trace-ui]`）并向 `body` 注入 `#__magpie_trace_tip` 浮层，捕获 `pointermove` 后沿 `parentElement` 查找带 `trace` 或 trace 数据属性的元素，优先取 `TraceNode.toJSON()` 并回退 DOM `data-*` 属性，按 label/path.field/from/writes 组装提示并按视口边界定位；关闭时移除属性、事件监听、样式与浮层。桌面 `desktop.install` 改为显式 `{state, request}` 对象并通过 `Object.defineProperty` 挂非枚举 `uninstall()`。
  - `services/relay-magpie-artifacts-shell.ts`：`ArtifactShellConfig` 新增 `trace?: boolean`；工具条新增默认隐藏的 `#traceBtn`，声明 trace 能力时才显示；点击切换 `traceOn`、更新“Inspect data trace / Stop inspecting trace”文案与 `aria-pressed`，向页面发送 `{magpie:"artifact-shell",t:"trace-inspect",on}`；页面 `load` 后若处于检视态则重新下发，避免重载丢失。
  - `routes/magpie-artifacts-page.ts`：从版本能力读取 `trace` 并传入外壳配置。
  - `services/relay-magpie-artifacts-desktop.ts` / `relay-magpie-artifacts-mcp.ts`：`handleDesktopInstall` 新增 `uninstall` 方法（置为未安装并返回 `available`）；MCP 桌面能力说明更新为 `install (state/request/uninstall; uninstall is non-enumerable)`。
  - `tests/relay-magpie-artifacts-trace.test.ts`：VM 夹具扩展假 DOM（head/body、可创建元素、setAttribute/removeAttribute、文档与窗口事件监听、消息派发），新增外壳开关与路由能力透传断言、`trace-inspect` 开启/悬停命中/未命中隐藏/关闭清理浮层用例；`tests/relay-magpie-artifacts-desktop.test.ts` 补充 `install.uninstall` 的状态流转与运行时非枚举方法 RPC 断言。
- **验证读数**：`relay-magpie-artifacts-trace.test.ts` **5/5**、`relay-magpie-artifacts-desktop.test.ts` **4/4**、`relay-magpie-artifacts-runtime.test.ts` **9/9**，合计 **18/18** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `trace` 能力声明与 TraceNode、`isInspecting`/`onInspect`、外壳消息通道与 `toPage`/`postMessage` 模式、`wrapMethods` 所在桌面命名空间及 `rpc` 通道、桌面安装状态机与测试夹具；只在原运行时和外壳上追加检视交互与 `uninstall` 方法，没有新建第二套 trace 渲染或桌面安装协议。
- **边界说明**：浮层只对页面上已有 trace 节点或 trace `data-*` 属性生效，不自动探测任意 DOM；`trace-inspect` 与工具条文案为英文，尚未做中文界面本地化；外壳顶栏入口为单按钮，不是上游版本 diff/DB 浏览器等一体化菜单；桌面 `uninstall` 目前仅翻转内存安装状态并返回 `available`，未创建或删除真实系统安装文件（持久化安装器待后续批次）；未做真实浏览器/真机截图验收。

### 第 471 批（2026-12-24）：外壳版本差异抽屉与图形化数据库浏览器对齐上游

- **缺口与目标**：上游最新 `shell.js` 与 `artifacts_shell_api.go` 为查看器外壳提供 ShellToken 独占的版本差异抽屉（`op: "diff"`，按文件输出 `added/removed/modified` 与逐行 `rows`，过长或二进制标记 `much`）和图形化数据库浏览器（`op: "db_browse"/"db_put"/"db_delete"`，支持路径过滤、列表上限 500、JSON 对象保存与删除）。本仓外壳版本菜单此前只有版本跳转，后端评论接口也没有这些外壳工具操作。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：新增导出 `dumpArtifactDocs(id, env)`，按路径排序导出 `data.json` 全部文档，读取失败按空表处理，供外壳浏览复用现有数据文件。
  - `services/relay-magpie-artifacts-shell-api.ts`：新增 `diffRows`（LCS 行级差异、超过 200 万格判 `much`、连续未变更超过 8 行折叠为 `…` 行、超长行截断并记录前后省略字符数）、`readVersionSource`（经 `openArtifactFile` 读取指定版本文件，单文件上限 512 KiB，含 NUL 或非合法 UTF-8 判二进制）与 `errorReply` 对 `ArtifactError` 的状态映射；`/a/<ref>/_api/comments` 外壳角色新增 `diff`（默认对比当前版本的上一版本，返回 `fromVersion/toVersion/files`）、`db_browse`（路径过滤、total 与最多 500 条）、`db_put`（校验路径与非数组 JSON 对象，经 `artifactData` 复用现有锁/写入/广播，跳过能力检查）、`db_delete`（经 `artifactData` 删除并映射缺失文档 404）；页面令牌调用仍被统一拒绝为 `not_granted`。
  - `services/relay-magpie-artifacts-shell.ts`：新增右侧 `#drawer` 抽屉 DOM 与样式；版本菜单在多于一个版本时显示 `Compare versions`，始终显示 `Browse data`；实现 `openDiffDrawer`（版本下拉、切换即请求 `diff`、文件状态徽标与逐行高亮/折叠展示）与 `openDBBrowser`（路径过滤、文档列表、新建/编辑 JSON、保存与删除、状态提示）。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：新增 2 个用例，覆盖外壳抽屉/脚本语法、页面令牌拒绝、双版本 diff 增删行与默认对比/缺失版本 404、`db_browse` 过滤、`db_put` 非法数组拒绝、`db_delete` 与再删 404。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **2/2**、`relay-magpie-artifacts-comments.test.ts` **9/9**、`relay-magpie-artifacts-runtime.test.ts` **9/9**，合计 **20/20** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `handleArtifactComments` 外壳令牌鉴权与 `/a/<ref>/_api/comments` 通道、`artifactData` 单存储写入与广播、`openArtifactFile`/`readArtifactMeta` 版本文件读取、`artifactShellHtml`/`ARTIFACT_SHELL_JS` 外壳模板与 `el`/`api` 前端工具；仅在原接口上追加外壳工具操作与抽屉，没有新建第二套数据存储、差异引擎或外壳接口。
- **边界说明**：差异行算法为自有 LCS 实现（长行截断与 4M 级复杂度判定阈值与上游内部细节未逐字节对齐）；`db_put/db_delete` 以内壳令牌跳过 db 能力声明检查，等价于上游 agent 级数据库写入；`db_browse` 只返回排序后的前 500 条并给 total，未做分页；`Browse data` 入口始终显示（与上游一致），不含表结构/索引/嵌套子集合视图；未做真实浏览器/真机截图验收。

### 第 472 批（2026-12-24）：端点声明式计划任务 `list_schedules`/`run_schedule` 对齐上游

- **缺口与目标**：上游 `endpoints_schedule.go` 支持在 `capabilities.endpoints.schedules` 声明计划任务 `{name, method?, path, everySeconds}`，通过 `RunEndpointSchedule` 带 `x-magpie-schedule` 头调用端点并持久化最近 50 条执行日志到 `endpoint_schedules.json`，MCP `artifact_endpoints` 提供 `list_schedules` 与 `run_schedule`。本仓端点能力只支持 OpenAPI、单次调用与临时脚本，没有声明式计划任务配置、执行日志与对应 MCP 动作。
- **实现**：
  - `services/relay-magpie-artifacts-endpoints-config.ts`：新增 `EndpointSchedule` 与 `EndpointsConfig.schedules?`，上限 50 条；`validateEndpointsCapability` 校验数组、每项对象、`name` 非空且不超过 64 字符并全局唯一、`method` 属于既有端点方法集（缺省 GET）、`path` 以 `/` 开头且不超过 200 字符、`everySeconds` 为 1 至 31,536,000 的整数；`parseEndpointsConfig` 同步解析规范化 `schedules`。
  - `services/relay-magpie-artifacts-endpoints.ts`：重新导出 `EndpointSchedule`；新增 `EndpointScheduleRun`、`ENDPOINT_SCHEDULE_LOG_FILE`、`ENDPOINT_SCHEDULE_MAX_LOGS=50`；新增 `listEndpointScheduleLogs`（缺失或损坏按空表）、串行链 `appendEndpointScheduleLog`（读改写并裁剪到最近 50 条）、`endpointSchedulesOfVersion` 与 `runEndpointSchedule`（按版本与名称定位计划，复用 `invokeArtifactEndpoint` 带 `x-magpie-schedule` 头执行，成功或失败都记录 `status/error/ranAt/durationMs`，失败记录日志后重新抛出）。
  - `services/relay-magpie-artifacts-mcp.ts`：`artifact_endpoints` schema 的 `action` 枚举增加 `list_schedules`、`run_schedule`，新增 `schedule` 字段；`get_endpoints` 在声明 schedules 时一并返回；`runEndpoints` 新增两个分支，返回 `{id, schedules, recentRuns}` 与 `{run, response}`；工具描述与能力说明同步补齐 schedules 契约。
  - `tests/relay-magpie-artifacts-endpoints.test.ts`：新增第 4 个用例，覆盖非法 `everySeconds` 与重名 schedule 的 `bad_capabilities` 拒绝、`get_endpoints` 返回 schedules、`list_schedules` 空日志、`run_schedule` 带 `x-magpie-schedule` 命中处理器并返回 run/response、执行后日志落盘、缺失/未命名 schedule 报错。
- **验证读数**：`relay-magpie-artifacts-endpoints.test.ts` **4/4**、`relay-magpie-artifacts-runtime.test.ts` **9/9**，合计 **13/13** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `validateEndpointsCapability`/`parseEndpointsConfig`、`invokeArtifactEndpoint` 隔离沙箱、`artifactFolder` 制品目录与 `artifact_endpoints` MCP 工具；只在原配置、原执行器与原 MCP 工具上原地扩展 schedules 字段和两个动作，没有新建独立任务调度服务或第二套执行引擎。
- **边界说明**：本批落地声明校验、手动触发、日志持久化与 MCP 查询/执行；上游 `RunDueEndpointSchedules`（进程内定时巡检所有活跃本地制品并自动执行到期计划）的服务启动接线尚未实现，因此当前 schedules 需经 MCP `run_schedule` 触发；未做真实浏览器/真机截图验收。

### 第 473 批（2026-12-24）：声明式端点计划到期自动巡检接线

- **缺口与目标**：第 472 批只提供手动 `run_schedule`，上游 `RunDueEndpointSchedules` 会周期性扫描所有本地活跃制品，按每个计划最近一次运行时间与 `everySeconds` 判断是否到期并自动执行。本批补上到期判定、自动执行与 API 启动/停机接线。
- **实现**：
  - `services/relay-magpie-artifacts-endpoints.ts`：新增 `runDueEndpointSchedules(now, env)`，复用 `listArtifactMetas` 枚举本地制品并取最近版本，复用 `endpointSchedulesOfVersion`/`listEndpointScheduleLogs` 计算每个计划最近 `ranAt`，到期则复用 `runEndpointSchedule` 执行并记录日志；单个制品/计划失败不阻断其它计划；新增 `startEndpointScheduleSweeper`（默认每 30 秒巡检一次、启动即先扫一轮、定时器 `unref`、防重叠执行）与 `stopEndpointScheduleSweeper`。
  - `src/index.ts`：在 `startBackgroundSchedulers` 中接入 `startEndpointScheduleSweeper()`（`ENABLE_MAGPIE_ENDPOINT_SCHEDULES=false` 可禁用），并在停机相位对称调用 `stopEndpointScheduleSweeper`。
  - `tests/relay-magpie-artifacts-endpoints.test.ts`：新增第 5 个用例，覆盖无 schedules 制品被忽略、首次巡检触发一次、间隔内再次巡检为 0、超过 `everySeconds` 后再次触发并累计两条日志。
- **验证读数**：`relay-magpie-artifacts-endpoints.test.ts` **5/5** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用既有 `listArtifactMetas`、`endpointSchedulesOfVersion`、`listEndpointScheduleLogs`、`runEndpointSchedule` 与日志文件，没有新增第二套调度任务存储或独立 worker 进程；启动/停止沿用 `index.ts` 既有 `startBackgroundSchedulers` 与 `syncStopPhase` 模式。
- **边界说明**：本仓制品存储没有上游 `archived` 字段，所谓“活跃制品”按本地目录内全部有效 `meta.json` 处理；巡检为单进程内 `setInterval`，依赖现有蓝绿活跃色独占启动逻辑避免双活重复执行，未接 Redis 分布式锁；单轮巡检串行执行所有到期计划，未做并发限流；未做真实浏览器/真机截图验收。

### 第 474 批（2026-12-24）：桌面安装态持久化 `desktop_install.json`

- **缺口与目标**：上游 `handleDesktopInstall` 的 `state` 会读取制品目录内的安装记录，进程重启后仍能恢复已安装态，`request` 持久化记录、`uninstall` 删除记录；本仓 `installed` 只是内存布尔值，API 重启后 `state` 退回 `available`，卸载也不清理任何持久化痕迹。
- **实现**：
  - `services/relay-magpie-artifacts-desktop.ts`：新增 `DESKTOP_INSTALL_FILE='desktop_install.json'`、`DesktopInstallRecord`、`readDesktopInstallRecord`、`writeDesktopInstallRecord`（原子写入 `id/title/url/installedAt`，url 为本机相对地址 `/a/<id>/`）与内部 `deleteDesktopInstallRecord`；`handleDesktopInstall` 的 `state` 在内存未安装时读取记录并恢复 `installed`，`request` 先落盘记录再置安装态（写失败返回 `EIO`），`uninstall` 删除记录并回到 `available`。
  - `services/relay-magpie-artifacts-mcp.ts`：桌面能力说明补充安装态持久化到 `desktop_install.json`。
  - `tests/relay-magpie-artifacts-desktop.test.ts`：现有桌面 HTTP 用例补充断言，验证 `request` 写出记录、内容含 id/title/url、清空内存状态模拟重启后 `state` 仍为 `installed`、`uninstall` 删除记录并回到 `available`。
- **验证读数**：`relay-magpie-artifacts-desktop.test.ts` **4/4**、`relay-magpie-artifacts-mcp.test.ts` **10/10**，合计 **14/14** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `artifactFolder`、`desktop_perms.json` 的原子写入模式、`DesktopState` 与 `handleDesktopInstall` 三方法状态机、`readFileSync/writeFileSync/renameSync/unlinkSync` 既有导入；只在原模块内追加安装记录读写与状态恢复。
- **边界说明**：当前只持久化安装记录并恢复状态，不创建或删除操作系统桌面快捷方式/开始菜单项（后端服务运行在独立服务器，不具备本机 GUI 启动项写权限语义）；`url` 写为相对路径 `/a/<id>/` 而非上游本机绝对 `localhost` 地址；未做真实浏览器/真机截图验收。

### 第 475 批（2026-12-24）：分享访客页注入评论悬浮面板

- **缺口与目标**：分享评论 HTTP 接口与 `sharedPageRuntimeConfig.comments/commentToken` 已具备，但访客打开 `/s/:shareId/` 的 HTML 时页面没有任何评论入口，只能手动调用接口。本批给开启评论的分享页注入原生悬浮按钮与评论面板，让访客直接查看线程、发表评论和回复。
- **实现**：
  - `services/relay-magpie-artifacts-share-live.ts`：新增导出 `injectShareCommentsWidget(html, cfg)`，仅在 `cfg.comments && cfg.commentToken && cfg.api` 时注入；样式与内联脚本全部使用 `textContent` 构建 DOM，注入 `#magpie-share-comments-style`、`#magpie-share-comments` 与无依赖 IIFE；悬浮按钮只保留 `aria-label`/`title="Comments"`（不常驻重复文字），带线程数量角标；面板复用现有 `/api/shares/<id>/rt/comments` 的 `list`（增量 `seq` 轮询）、`create`（携带 `version`）、`reply`（按 `thread`）三个操作，5 秒轮询、错误行内提示、支持 Ctrl/Cmd+Enter 提交。
  - `routes/magpie-artifacts-share.ts`：分享 HTML 路由只解析一次 `sharedPageRuntimeConfig`，在 `injectArtifactRuntime` 之后调用 `injectShareCommentsWidget`，避免重复计算访客上下文。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：新增第 7 个用例，断言开启评论时页面包含样式、容器、无障碍标签与列表请求，注入脚本可被 `new Function` 解析，关闭评论的分享页不注入组件。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts` **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `sharedPageRuntimeConfig`、`injectArtifactRuntime`、分享评论 `list/create/reply` 路由与 `commentToken` 鉴权，不新增评论存储、不新增评论接口；面板脚本仅做该运行时 API 的前端呈现。
- **边界说明**：访客面板当前只展示纯文本评论线程，不提供选中文本定位/引用、编辑、删除、解决/重开与 SSE 推送，轮询间隔固定 5 秒；未做真实浏览器/真机截图验收；生产独立服务器尚未部署本批。

### 第 476 批（2026-12-24）：访客评论面板支持选中文本锚点与引用

- **缺口与目标**：第 475 批的评论面板只能发无锚点的通用评论，访客无法把评论定位到页面上的具体文字或元素；分享评论后端已支持 `anchor`（元素路径 + 归一化坐标）、`label`、`quote`，但面板没有使用。
- **实现**：
  - `services/relay-magpie-artifacts-share-live.ts`：在 `injectShareCommentsWidget` 中补充 `pathOf`（优先元素 id，否则按标签与 `nth-of-type` 生成元素路径）与 `selectionInfo`（读取当前选区文本、公共祖先元素、选区中心在元素内的归一化坐标、无障碍名称/标签作为 label）；点击悬浮按钮时在 `mousedown` 捕获选区避免点击清空，打开面板后在输入框上方显示引用预览；提交 `create` 时携带 `anchor/label/quote`，成功后清空引用与预览。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：第 7 个用例补充断言注入脚本包含 `selectionInfo`、引用预览样式与 `anchor/quote` 提交字段，仍校验脚本可解析。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts` **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用分享评论后端既有的 `spotOf` 锚点校验、`anchor/label/quote` 存储与线程视图返回，不新增评论字段或接口；面板只补选区和提交数据拼装。
- **边界说明**：面板只记录锚点并展示引用，不在页面上绘制定位图钉、点击线程回滚到对应元素，也不支持区域框选；锚点元素路径对无稳定 id 的页面依赖 DOM 层级，页面改版后可能漂移；未做真实浏览器/真机截图验收。

### 第 477 批（2026-12-24）：访客评论面板补齐删除与解决/重开操作

- **缺口与目标**：分享评论 API 已支持访客删除自己评论、管理员/店主删除任意评论与解决/重开线程，但第 475/476 批面板只能浏览、新建与回复，无法完成评论生命周期管理。
- **实现**：
  - `services/relay-magpie-artifacts-share-live.ts`：`injectShareCommentsWidget` 的页面配置补充 `viewerId` 与 `canModerate`（`viewer.owner` 或 `role` 为 `admin/owner`）；每条评论按“本人或管理员”显示 `Delete` 按钮调用 `delete`，顶层线程按权限显示 `Resolve/Reopen` 与 `Delete thread` 按钮调用 `resolve/delete`，操作成功后刷新列表、失败行内提示。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：第 7 个用例补充断言注入脚本包含 `viewerId`、`canModerate`、`resolve` 操作与 `Delete thread`，继续校验脚本语法可解析。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts` **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有评论接口的 `resolve/delete` 操作、权限判定（作者本人或 `admin/owner`）与线程 `authorId` 返回，不新增删除/解决接口或第二套权限表。
- **边界说明**：面板未提供按访客批量清除（`purge`）入口，也未对删除操作加二次确认弹窗；删除与解决依赖人工点击，没有乐观更新或并发冲突提示；未做真实浏览器/真机截图验收。

### 第 478 批（2026-12-24）：访客评论面板接入 SSE 实时刷新

- **缺口与目标**：分享评论已有 `/api/shares/:shareId/rt/comments/events` SSE 事件流，但第 475 批面板只靠 5 秒轮询，其他访客或智能体新增/解决/删除评论后最多延迟 5 秒才显示。
- **实现**：
  - `services/relay-magpie-artifacts-share-live.ts`：`injectShareCommentsWidget` 注入 `listen()`，用 `EventSource` 连接 `D.api + "/comments/events?t=" + encodeURIComponent(D.t)`，收到 message 立即调用 `load(false)` 做增量序号刷新；连接报错时关闭并按 7 秒重试，原 5 秒轮询保留作降级兜底。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：第 7 个用例补充断言注入脚本包含 `EventSource` 与 `/comments/events?t=`。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts` **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用现有评论 SSE 路由、查询令牌鉴权与事件广播 `emitShareComments`，没有新增事件流或第二套实时通道；轮询降级逻辑沿用面板既有 `load`。
- **边界说明**：`EventSource` 不可用或评论被关闭时只能依赖 5 秒轮询，重连固定 7 秒且未做指数退避；SSE 只触发刷新不直接合并增量补丁；未做真实浏览器/真机截图验收。

### 第 479 批（2026-12-24）：评论线程一键回到页面锚点

- **缺口与目标**：第 476 批已保存评论锚点并展示引用，但线程卡片没有定位入口，访客无法从评论跳回被评论的文字或元素；上游运行时具备 `reveal(path)` 滚动定位能力。
- **实现**：
  - `services/relay-magpie-artifacts-share-live.ts`：新增 `findAnchor(path)`（安全 `querySelector`，异常返回空）与 `revealAnchor(path)`（滚动到视口中央并加 `msc-flash` 描边高亮 1.6 秒，找不到元素行内提示）；线程带 `anchor.path` 时对所有访客显示 `Show in page` 按钮，即使无管理权限也能定位。
  - `tests/relay-magpie-artifacts-share-comments.test.ts`：第 7 个用例补充断言脚本包含 `revealAnchor`、`scrollIntoView` 与 `msc-flash`。
- **验证读数**：`relay-magpie-artifacts-share-comments.test.ts` **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用第 476 批保存的 `anchor.path` 字段与线程视图，不新增接口或锚点格式；高亮只临时加样式类并在 1.6 秒后移除。
- **边界说明**：面板仍不在页面内持续绘制定位图钉或区域框，线程跳转依赖锚点元素仍存在且 CSS 选择器可解析；高亮可能被页面自身 `outline` 样式或更高优先级样式覆盖；未做真实浏览器/真机截图验收。

### 第 480 批（2026-12-24）：自定义分享站点配置 `share_site.json` 与 MCP 读写动作

- **缺口与目标**：上游支持 `share_site.json` 与 `MAGPIE_SHARE_SITE` 自定义分享基础地址，本地此前只能由 `RELAY_MAGPIE_PUBLIC_URL/MAGPIE_PUBLIC_URL` 或请求推导地址，无法在不重启的情况下切换新分享链接的站点，也没有 MCP 查询/设置入口。
- **实现**：
  - `services/relay-magpie-artifacts-share.ts`：新增 `share_site.json` 配置名、`normalizeShareSite`、`ConfiguredShareSite`、`SetShareSite`、`EffectiveShareSite`；只接受 `http/https`、有主机名、无凭据/查询串/片段，`http` 仅允许本机、私网、链路本地、单标签主机或 `.localhost/.local/.lan/.internal/.home.arpa`；写入采用临时文件加原子改名，清空配置即删除文件；`shareBase` 统一改为返回 `EffectiveShareSite`，优先级为 `MAGPIE_SHARE_SITE` 环境变量、持久配置、`artifactUrlBase`；新分享链接按最新地址生成，已有分享记录 URL 不改写。
  - `services/relay-magpie-artifacts-mcp.ts`：`share_artifact` 增加 `share_site`（查询当前地址、配置值与环境变量覆盖）与 `set_share_site`（校验并保存自定义地址，空串清除配置）两个动作及 `site` 字段。
  - `services/relay-magpie-artifacts-runtime.ts`：把内联运行时里序列化快照的 doctype 字面量改为 `\x3c!doctype html>`，避免注入脚本被 HTML 扫描误计为第二个文档 doctype，真实序列化结果不变。
  - `tests/relay-magpie-artifacts-share.test.ts`：新增“配置自定义分享站点”用例，覆盖默认地址、拒绝公网 `http` 与 `ftp`、允许本机 `http`、落盘、旧链接不变、新链接切换、MCP 动作、环境变量覆盖、非法协议拒绝、空串清除并删除配置文件。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **10/10** 通过；`relay-magpie-artifacts-share-comments.test.ts` 与 `relay-magpie-artifacts-mcp.test.ts` **17/17** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有分享记录、`artifactUrlBase`、`shareOriginAllowed` 来源校验与 MCP `share_artifact` 工具入口，只扩展配置读写与动作分支，没有新增分享存储或第二套地址解析。
- **边界说明**：自定义站点只影响此后新建的分享链接，不迁移旧链接、不托管远端静态文件、不自动探测站点可达性；HTTPS 证书与反向代理配置仍需部署侧完成；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 481 批（2026-12-24）：分享站点配置严格读取与导入同源重定向

- **缺口与目标**：对标上游 `TestShareSiteIsHTTPS`、`TestUnreadableShareSiteSharesNowhere`、`TestShareAskStaysOnItsHost`，本地第 480 批在 `share_site.json` 损坏或 `MAGPIE_SHARE_SITE` 不合规时会静默回落到默认地址，可能把页面和令牌发到用户未指定的站点；导入分享链接的 `fetch` 使用 `redirect: 'manual'` 却不处理同源跳转，站点自跳转时直接失败，且 `parseShareUrl` 未限制公网明文 `http`。
- **实现**：
  - `services/relay-magpie-artifacts-share.ts`：新增内部严格读取 `readConfiguredShareSite`（缺失返回空串；读取失败、JSON 损坏、缺 `url` 或地址不合规均抛出带 `share_site.json` 名称的 `bad_request`）；`ConfiguredShareSite` 保持宽松返回空串用于查询展示，`EffectiveShareSite` 改为严格模式，`MAGPIE_SHARE_SITE` 不合规时抛错并指出环境变量名，不再回落到默认站点；`parseShareUrl` 拒绝公网明文 `http` 分享地址，本机与私网 `http`、所有 `https` 仍放行；`fetchShareBundle` 最多跟随 5 次同源重定向，跨主机或 `https` 降级 `http` 的重定向直接拒绝，邀请令牌始终只发往原地址。
  - `tests/relay-magpie-artifacts-share.test.ts`：补充公网 `http` 拒绝、本机 `http` 放行断言；新增严格站点配置与重定向用例，覆盖损坏 `share_site.json` 报错、`MAGPIE_SHARE_SITE` 非法阻断新建分享且不落分享记录、清空配置恢复默认、同源重定向成功、跨主机与 `https`→`http` 重定向拒绝且不发起第二次请求。
- **验证读数**：`relay-magpie-artifacts-share.test.ts` **11/11** 通过；`relay-magpie-artifacts-share-comments.test.ts` 与 `relay-magpie-artifacts-mcp.test.ts` **17/17** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用第 480 批 `share_site.json` 配置路径、`normalizeShareSite` 规则与 `shareOriginAllowed` 来源校验，以及既有 `fetchShareBundle` 导入链路；仅补充严格错误路径、明文协议校验和同源重定向循环，没有新增分享接口或第二套 URL 解析。
- **边界说明**：未实现上游把分享令牌与远端站点持久绑定的 `Share.Site` 字段（当前为自托管本地分享，不向远端站点发令牌）；导入重定向上限固定 5 次；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 482 批（2026-12-24）：查看器外壳源码浏览、导出、元信息、统计与清理动作

- **缺口与目标**：对标上游 `new-artifacts_shell_api.go` 的外壳管理动作，本地 `/a/<ref>/_api/comments` 外壳分支此前只有 `diff` 与数据库浏览，缺少查看全部版本源码、导出 HTML/ZIP、查看/更新元信息、存储统计和清空数据的入口。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：外壳分支新增 `source`（按版本返回 `index.html` 与全部辅助文件，单文件超过 512 KiB 标记 `truncated`，含 NUL 或非法 UTF-8 标记 `binary`）、`export`（`html` 原样下载、`zip` 打包页面与辅助文件，合计上限 64 MiB，带 `Content-Disposition` 与 `X-Magpie-Filename`）、`meta`（更新标题、描述与置顶，`folder`/`archived` 明确拒绝）、`stats`（版本/文件/数据库/资产统计）与 `clear`（按 `db`/`assets` 清空并返回清空数量与剩余统计）；新增零依赖无压缩 ZIP 打包助手与安全文件名生成。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：新增 1 个用例，覆盖页面令牌对 `source`/`stats`/`export` 的拒绝、源码文本与二进制/缺失版本处理、统计读数、HTML 与 ZIP 导出头及 ZIP 结构、元信息更新与不支持字段拒绝、数据库与资产清空。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts`、`relay-magpie-artifacts-runtime.test.ts`、`relay-magpie-artifacts-comments.test.ts` **21/21** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `handleArtifactComments` 外壳令牌鉴权与回环来源校验、`openArtifactFile` 版本文件读取、`readArtifactMeta`/`setArtifactMeta` 元信息存储、`artifactData` 数据库删除、`artifactDataStats`、`listArtifactAssets`/`deleteArtifactAsset` 与 `/a/<ref>/_api/comments` 通道；仅扩展动作分支，没有新建第二套文件存储、元信息存储或外壳接口。
- **边界说明**：外壳工具条尚未新增源码/导出/元信息按钮，本批只提供后端动作；`duplicate`、制品删除、邀请/取消分享切换与 `folder`/`archived` 字段尚未实现；ZIP 为无压缩 store 格式且单包上限 64 MiB；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 483 批（2026-12-24）：查看器外壳复制制品与删除制品动作

- **缺口与目标**：对标上游外壳接口的 `duplicate` 与 `delete` 动作，本地此前只能复制/删除页面外的评论线程，无法从查看器复制整份制品（页面与辅助文件）或删除制品本身。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：外壳分支新增 `duplicate`，读取最新版本的页面与全部辅助文件，经既有 `publishArtifact` 创建副本（保留描述、图标、能力与契约），再用 `setArtifactMeta` 将标题设为原元信息标题加 `(copy)`，返回 `{id,title,url}`；外壳 `delete` 在未携带评论线程编号时调用既有 `deleteArtifact` 删除整个制品并返回 `{deleted:true}`，携带 `tid`/`thread`/`cid` 时仍走原评论删除分支。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：补充复制与删除制品断言，覆盖页面令牌拒绝、副本标题与地址、副本页面/文本/二进制辅助文件内容一致、删除后副本不可再读而原制品保留。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` 与 `relay-magpie-artifacts-comments.test.ts` **12/12** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 `publishArtifact`、`setArtifactMeta`、`openArtifactFile`、`deleteArtifact` 以及既有评论线程删除分支，只在 `handleArtifactComments` 外壳动作上扩展分支，没有新增复制或删除存储逻辑。
- **边界说明**：副本不复制数据库文档、资产库与评论线程；复制标题在页面 `<title>` 优先的本地规则下用元信息标题覆盖为 `(copy)`；外壳界面尚未增加复制/删除按钮；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 484 批（2026-12-24）：查看器外壳分享状态、评论邀请开关、链接版本更新与取消分享动作

- **缺口与目标**：对标上游外壳接口的 `invite`、`invite-on`、`invite-off`、`link-update`、`unshare`，本地查看器外壳分支此前没有分享状态查询、评论邀请开关、分享链接版本更新与取消分享动作；同时既有分享服务只能把分享指针指向最新版本，无法按指定版本更新。
- **实现**：
  - `services/relay-magpie-artifacts-share.ts`：`shareArtifactLatest` 增加可选 `version` 参数，按目标版本校验并写入分享记录、按目标版本能力决定是否初始化共享数据；不传时仍指向最新版本，既有调用行为不变。
  - `services/relay-magpie-artifacts-shell-api.ts`：外壳分支新增 `invite`（返回 `{shared:false}` 或分享地址、版本、评论开关、访问模式与默认角色）、`invite-on`/`invite-off`（复用 `setShareAccess` 开关评论）、`link-update`（复用 `shareArtifactLatest` 指向指定版本或最新版本）与 `unshare`（复用 `unshareArtifact` 取消分享并返回状态）；错误映射补充 `not_shared`/`conflict` 为 409、`bad_request` 为 400。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：补充页面令牌拒绝、未分享状态与 `not_shared` 409、分享后状态、发布新版本后更新分享版本与缺失版本 404、评论邀请开关、取消分享后回到未分享状态。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` 与 `relay-magpie-artifacts-share.test.ts` **14/14** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 `sharedArtifact`、`shareCommentsOn`、`setShareAccess`、`shareArtifactLatest`、`unshareArtifact` 与既有分享锁定/记录/索引逻辑，只在 `shareArtifactLatest` 上原地增加版本参数并在外壳动作分支接线，没有新建分享存储或第二套分享状态。
- **边界说明**：`invite-on`/`invite-off` 与 `link-update` 仍要求制品已经分享，未新增“首次分享”外壳动作；`link-update` 不重建邀请链接；外壳界面尚未增加分享/邀请按钮；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 485 批（2026-12-24）：外壳导出格式严格校验与未分享链接更新拦截

- **缺口与目标**：对标上游外壳接口对未知导出格式返回 400、以及链接更新只作用于已分享制品的语义；本地 `export` 把除 `zip` 外的任意格式都当成 `html`，`link-update` 在制品未分享时会经 `shareArtifactLatest` 顺带新建分享，属于隐式扩大暴露面的偏差。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：`export` 只接受空值（默认 `html`）、`html`、`zip`，其它格式返回 400 `invalid_argument` 并点明未知格式；`link-update` 先检查 `sharedArtifact`，未分享时返回 409 `not_shared`，不再隐式创建分享。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：补充 `format: 'rar'` 返回 400、未分享时 `link-update` 返回 409 `not_shared` 的断言。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `sharedArtifact` 分享记录读取与外壳 `errorReply` 的 `not_shared` 409 映射，只在原动作分支增加前置校验，没有新增分享创建逻辑或独立错误通道。
- **边界说明**：本批为既有外壳接口的输入校验与暴露面加固，未新增用户界面入口；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 486 批（2026-12-24）：制品元信息支持文件夹与归档字段

- **缺口与目标**：对标上游 `artifact.SetMeta` 与外壳 `meta`/`stats` 的 `folder`/`archived` 字段，本地元信息此前只有标题、描述、图标、会话上下文与置顶，外壳 `meta` 明确拒绝这两个字段。
- **实现**：
  - `services/relay-magpie-artifacts.ts`：`ArtifactMeta` 与 `ArtifactMetaPatch` 增加可选 `folder`/`archived`；新增 `ARTIFACT_MAX_FOLDER = 60`；`setArtifactMeta` 将 `folder` 经单行裁剪（空串删除字段）、`archived` 布尔值（`false` 删除字段）随 `meta.json` 原子落盘。
  - `services/relay-magpie-artifacts-shell-api.ts`：外壳 `meta` 接受并返回 `folder`/`archived`，`stats` 返回当前 `folder`/`archived`，`duplicate` 复制时一并保留文件夹与归档状态。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：补充设置、读取、清空文件夹与取消归档的断言。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` 与 `relay-magpie-artifacts-publish-meta.test.ts` **9/9** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `setArtifactMeta` 原子写入与 `ArtifactMeta` 持久化、外壳 `meta`/`stats`/`duplicate` 分支，只在原元信息模型上增加可选字段，没有新增元信息存储。
- **边界说明**：列表与 MCP 列表暂未按 `archived`/`folder` 过滤或分组，仍全部返回并携带字段，调用方需自行判断；外壳界面尚未增加文件夹/归档按钮；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 487 批（2026-12-24）：制品 MCP 支持文件夹、归档与归档筛选

- **缺口与目标**：第 486 批已让制品元信息支持 `folder`/`archived`，但 MCP `publish_artifact` 仍不能设置这两个字段，`list_artifacts` 不能按归档筛选，读取详情与列表文本也不展示文件夹/归档状态。
- **实现**：
  - `services/relay-magpie-artifacts-mcp.ts`：`publish_artifact` 输入 schema 增加 `folder`（传空串清空）与 `archived`；元信息专用更新分支识别两字段并复用 `setArtifactMeta` 落盘，返回文本与结构化结果携带 `folder`/`archived`。`list_artifacts` 的 `scope` 增加 `archived`，查询词匹配范围加入文件夹名，列表文本与结构化结果展示文件夹/归档状态；`read_artifact` 头部行展示 `folder:`/`archived: true`。
  - `tests/relay-magpie-artifacts-mcp.test.ts`：在列表筛选用例中补充元信息专用更新设置文件夹与归档、归档范围筛选、按文件夹名查询及结构化字段断言。
- **验证读数**：`relay-magpie-artifacts-mcp.test.ts` **10/10** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用第 486 批 `ArtifactMetaPatch.folder/archived` 与 `setArtifactMeta` 原子写入、既有 `publish_artifact` 元信息专用分支、`list_artifacts` 分页/筛选框架和 `readHeadLines`，只在原工具 schema 与分支上扩展，没有新增 MCP 工具或独立元信息存储。
- **边界说明**：`folder`/`archived` 只走元信息专用更新（带页面或文件发布时不会同时写入这两个字段）；Work › Artifacts 管理 HTTP 端点与 CLI 子命令仍未实现；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 488 批（2026-12-24）：制品管理服务与 `/api/magpie/artifacts` 管理 HTTP API

- **缺口与目标**：上游 Work › Artifacts 管理面有列表（含置顶/文件夹/归档/图标与存储统计）、元信息更新、复制、清空数据接口；我方此前只有 MCP 与外壳动作。本批补齐本地管理 HTTP API，并抽出统计/复制/清空的单一实现供外壳与管理 API 共用。
- **实现**：
  - `services/relay-magpie-artifacts-manage.ts`（新增）：`artifactStorageFootprint` 统计全部版本页面与辅助文件字节、数据库文档数与字节、上传资产数与字节及总计；`listManagedArtifacts` 支持 `archived`/`pinned`/`folder` 过滤，置顶优先、其余按更新时间倒序，返回版本 URL 与存储字段；`updateManagedArtifactMeta` 严格校验字段类型后复用 `setArtifactMeta`；`duplicateManagedArtifact` 读取最新版页面与全部辅助文件，复用 `publishArtifact` 生成副本并保留描述/图标/能力/契约/文件夹/归档状态；`clearManagedArtifactStorage` 复用 `artifactData` 与 `deleteArtifactAsset` 清空数据库文档或上传资产。
  - `routes/magpie-artifacts-manage.ts`（新增）：注册 `GET /api/magpie/artifacts`、`POST /api/magpie/artifacts/meta`、`POST /api/magpie/artifacts/duplicate`、`POST /api/magpie/artifacts/clear`。路径避开项目既有 G3 项目制品 `/api/artifacts`，不产生冲突；鉴权复用 `authenticateMagpieAdmin`（管理级别网关 Key、禁浏览器头、回环 Host 防重绑定、local/any 作用域），全部响应 `Cache-Control: no-store`。路由已注册到 `routes/index.ts`。
  - `services/relay-magpie-artifacts-shell-api.ts`：外壳 `duplicate` 与 `clear` 改为调用 `duplicateManagedArtifact` / `clearManagedArtifactStorage`，删除重复实现；清空数据库仍保留 `skipCapabilityCheck` 与自有通道，保持外壳无 DB 能力声明时也能清空。
  - `tests/relay-magpie-artifacts-manage.test.ts`（新增 3 条）：覆盖列表统计与过滤、元信息严格校验、复制保留辅助文件/元信息、清空 db/资产、路由拒绝浏览器请求与无 Key 请求且带 `no-store`。
- **验证读数**：`relay-magpie-artifacts-manage.test.ts` + `relay-magpie-artifacts-shell-tools.test.ts` 合计 **6/6** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 `listArtifactMetas`、`artifactStorageFootprint` 内的 `artifactDataStats`/`listArtifactAssets`、`publishArtifact`、`setArtifactMeta`、`openArtifactFile`、`artifactData`、`deleteArtifactAsset`、`authenticateMagpieAdmin`；未新增存储、未新增第二套鉴权。新路由路径避开既有 `/api/artifacts`，未改动项目制品流水线。
- **边界说明**：管理路由无浏览器页面入口（Work › Artifacts GUI 尚未实现），仅提供本机网关 Key 管理 API；CLI `magpie artifacts` 子命令仍未实现；单测只覆盖管理服务的完整行为与路由的拒绝分支，带真实管理 Key 的 HTTP 成功路径未在单测中走库验证；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 489 批（2026-12-24）：管理列表回显分享链接与 MCP 指南补充

- **缺口与目标**：上游 `magpie artifacts --json` 每行携带 `shared` 与 `sharedVersion`，Work › Artifacts 列表也据此显示已分享状态；第 488 批管理列表只返回存储与元信息。另第 487 批新增的 MCP `folder`/`archived` 字段尚未写进 MCP 内置指南文本。
- **实现**：
  - `services/relay-magpie-artifacts-manage.ts`：管理列表每项并行读取 `sharedArtifact`（读取失败降级为未分享），存在分享记录时返回 `shared` 分享地址与 `sharedVersion` 版本号；元信息更新与复制返回仍不带分享字段。
  - `services/relay-magpie-artifacts-mcp.ts`：`ARTIFACT_GUIDE_TEXT` 的 `publish_artifact` 说明补充 `folder`、`archived` 元信息字段及空串/`false` 的清除语义。
  - `tests/relay-magpie-artifacts-manage.test.ts`：列表用例在分享后断言 `shared` 等于分享记录地址、`sharedVersion` 为 1。
- **验证读数**：`relay-magpie-artifacts-manage.test.ts` + `relay-magpie-artifacts-mcp.test.ts` 合计 **13/13** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用第 484/488 批的 `sharedArtifact` 分享记录读取与 `listManagedArtifacts` 管理列表，不新增分享读取实现；MCP 指南只在既有文本追加字段说明。
- **边界说明**：分享记录损坏时列表静默视为未分享；管理列表不含分享访问控制明细（评论开关/邀请/访问模式）；CLI 子命令、管理页入口与真实页面截图验收仍未落地，生产独立服务器尚未部署本批。

### 第 490 批（2026-12-24）：外壳工具条视口宽度预览（Full / 1280px / 700px / 400px）

- **缺口与目标**：上游 Viewer Shell UI 工具条提供响应式宽度预览（Full、1280px、700px、400px）；我方第 482–485 批已把外壳后端动作补齐，第 486/487 批补了主题切换联动，但工具条仍缺少宽度预览入口。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：工具条在主题下拉旁新增 `viewportSel` 下拉（Width: Full / 1280px / 700px / 400px）；新增 `applyViewport` 按所选宽度收窄/居中预览 iframe，切回 Full 恢复占满，偏好存 `localStorage`（键 `magpie.artifact.<id>.viewport`），并通过 `postMessage` 向页面发送 `{magpie:"artifact-shell",t:"viewport",width}` 事件；新增 `#frame.preview` 左右描边样式。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：外壳工具测试增加 `viewportSel`、三档宽度文案、`applyViewport`/`viewportKey` 与脚本语法解析断言。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：沿用既有 `#themeSel` 的本地偏好与 `postMessage` 机制，复用现有 `#bar` 工具条与 `#frame` 预览区，不新增第二套预览容器。
- **边界说明**：尚未实现工具条 More 菜单中的重命名/复制/存储对话框/删除按钮与打印、源码抽屉按钮（后端动作已具备）；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 491 批（2026-12-24）：外壳评论抽屉作者/文本筛选与评论深链

- **缺口与目标**：上游 Viewer Shell UI 评论增强包含作者筛选（All / You / Agents）、文本筛选、Copy comment deep-link（`#comment=<threadId>`）及加载时自动打开对应线程；我方第 482 批前已有 Open/Resolved/All 状态筛选与评论编辑删除，但缺少作者/文本筛选与深链能力。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：`#panelHead` 新增 `authorFilter`（All / You / Agents）与 `searchFilter` 搜索框；新增 `threadMatchesFilter` 联合状态、作者、文本三重过滤，`renderThreads` 复用它；每条线程工具行新增 `Copy link` 按钮，调用 `copyCommentLink` 生成并复制 `<origin><path>#comment=<threadId>`；新增 `openHashThread` 在首次加载后解析 `#comment=` 深链，展开评论面板、重置筛选、滚动到对应线程并闪烁高亮。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：断言 `authorFilter`、`searchFilter` 控件与 `threadMatchesFilter`/`openHashThread`/`copyCommentLink`/`#comment=` 脚本函数存在。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `renderThreads`、`threadEls`、`.thread.flash` 高亮样式与 `setStatus` 状态栏，不新增第二套评论列表渲染。
- **边界说明**：未实现评论拖框区域评论（`>= 12px` 拖拽生成 `{path,x,y,w,h}`）与浏览器端实机交互验收；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 492 批（2026-12-24）：外壳版本菜单源码抽屉与 HTML/ZIP 导出入口

- **缺口与目标**：上游 Viewer Shell UI 工具条含 Source viewer 抽屉与 Export HTML / ZIP 入口；我方第 482 批已具备 `source`/`export` 外壳动作，但版本菜单里没有对应按钮，用户无法从界面触发。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：版本菜单新增 `View source`、`Export HTML`、`Export ZIP` 按钮；新增 `openSourceDrawer` 复用 `openDrawer`、`diff-list` 样式与 `api("source")`，支持文件下拉切换、文本展示/二进制与超大文件提示、`Copy file` 复制；新增 `downloadExport` 直接 `fetch` 导出接口，按 `X-Magpie-Filename` 下载附件并回收对象 URL。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：断言源码抽屉、导出函数与三个菜单项文案存在。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `openDrawer`、`api`、`source`/`export` 外壳动作与下载响应头，不新增后端接口。
- **边界说明**：工具条 More 菜单中的重命名/复制/存储对话框/删除按钮与 Print 仍未接入界面；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 493 批（2026-12-24）：外壳工具条 More 菜单（重命名/复制/存储与清理/删除）

- **缺口与目标**：上游 Viewer Shell UI 的 More（⋯）菜单包含 Rename、Duplicate、Permissions & storage 对话框（含 DB/Assets 占用实时统计与 Clear 按钮）和 Delete；我方第 482–485 批已具备对应外壳动作，但工具条没有入口。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：工具条新增 `moreBtn`（⋯）与 `moreMenu` 弹出菜单，复用 `#vmenu` 弹出样式；菜单接入 `renameArtifact`（prompt 后调 `meta` 并同步标题）、`duplicateArtifact`（调 `duplicate` 后跳转新制品地址）、`openStorageDialog`（新增 `#storage` 对话框，调 `stats` 展示版本/文件/数据库文档/资产占用并提供 `clearDb`/`clearAssets` 调 `clear` 后刷新统计）、`deleteArtifactUi`（确认后调 `delete` 并返回 `/a/`）。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：断言 `moreBtn`/`moreMenu`/`storage` 控件与四个处理函数、`Permissions & storage` 文案存在。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `meta`/`duplicate`/`stats`/`clear`/`delete` 外壳动作、`.dlgCard` 对话框样式与 `fmtBytes` 字节格式化，不新增后端接口。
- **边界说明**：Permissions & storage 对话框目前未包含邀请/评论访问权限开关（仍在分享流程中）；工具条 Print 与 Find in page 未接入；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 494 批（2026-12-24）：外壳 Find in page 文本查找与页面高亮桥接

- **缺口与目标**：上游 Viewer Shell UI 支持 `Cmd/Ctrl+F` 页内查找，桥接到 `runtime.js` 以文本节点 `<mark>` 高亮匹配；我方此前没有查找条与页面高亮实现。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：工具条新增隐藏式 `findInput`、`findCount`、`findPrev`、`findNext`；`Ctrl/Cmd+F` 唤起并聚焦查找框，输入即发送 `{t:"find",query,index}`，Enter/Shift+Enter 或 Prev/Next 切换匹配，Esc 清空；加载消息新增 `find-result` 回填“当前 / 总数”计数。
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `clearFindMarks` 与 `findInPage`，用 `TreeWalker` 遍历文本节点（跳过脚本/样式/表单控件等），把匹配文本包成 `mark[data-magpie-find]`，当前项加深高亮并 `scrollIntoView`，返回 `{count,index}` 通过 `find-result` 回传外壳。
  - `tests/relay-magpie-artifacts-theme.test.ts`：新增查找控件、查找函数、消息桥接与 `<mark>` 标记断言。
- **验证读数**：`relay-magpie-artifacts-theme.test.ts` + `relay-magpie-artifacts-shell-tools.test.ts` 合计 **6/6** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有外壳 ↔ 页面 `postMessage` 通道、`#bar` 工具条与 `.tmeta` 计数样式，不新增第三方查找库。
- **边界说明**：未实现工具条 More 菜单中的 Print 按钮；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 495 批（2026-12-24）：外壳 More 菜单新增 Print 打印入口

- **缺口与目标**：上游 Viewer Shell UI 工具条提供 Print 打印入口；我方第 493 批 More 菜单尚未包含该项。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：More 菜单在 Permissions & storage 与 Delete 之间新增 `Print`；新增 `printArtifact` 优先调用内嵌页面 `frame.contentWindow.print()`，异常时回退 `window.print()`，均不可用则在状态栏提示。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：断言 `printArtifact` 与 `frame.contentWindow.print()` 调用存在。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用现有 More 菜单 `addMore` 入口与状态栏提示，不新增第三方打印库。
- **边界说明**：未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 496 批（2026-12-24）：存储与权限对话框补充分享评论权限区

- **缺口与目标**：上游 Permissions & storage 对话框除存储占用与清理外还承载权限信息；我方第 493 批只实现了存储统计与清理。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：`#storage` 对话框新增 `storagePerm` 区；`openStorageDialog` 并行调用 `invite` 读取分享状态；新增 `renderStoragePerm`：未分享时提示需先创建分享链接，已分享时展示分享地址、访问模式、默认角色、分享版本，并提供 `Allow comments on share` 复选框，切换时调用 `invite-on` / `invite-off` 即时生效并回报状态。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：断言 `storagePerm`、`renderStoragePerm` 与邀请动作存在。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `invite`/`invite-on`/`invite-off` 外壳动作与 `.tmeta` 文本样式，不新增后端接口。
- **边界说明**：对话框不提供新建/撤销分享链接或访问模式切换（仍由分享流程管理）；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 497 批（2026-12-24）：存储与权限对话框补齐分享链接生命周期操作

- **缺口与目标**：上游 Permissions & storage 对话框承载分享权限管理；我方第 496 批已能展示分享状态并切换分享评论开关，但未分享时只能提示“先创建分享链接”，已分享时也无法在对话框内复制链接、更新版本或停止分享。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：新增仅 `shell` 角色可调用的 `share` 动作，调用既有 `shareArtifactLatest` 创建或刷新分享记录并返回 `shellShareState`；`page` 角色调用仍返回 403。
  - `services/relay-magpie-artifacts-shell.ts`：`renderStoragePerm` 在未分享时展示 `Create share link` 按钮调用 `share`；已分享时新增操作行：`Copy link` 写入剪贴板、`Update to latest` 调用既有 `link-update` 更新到最新版本、`Stop sharing` 确认后调用既有 `unshare` 并即时重绘状态。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言新增四个按钮文案与 `share`/`link-update`/`unshare` 调用；服务端用例新增 `page` 角色调用 `share` 返回 403、`shell` 角色在停止分享后调用 `share` 重新创建链接并返回最新分享状态。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：直接复用既有 `shareArtifactLatest`、`shellShareState`、`link-update`、`unshare` 外壳动作与 `.trow` 按钮行样式，未新增分享存储或第二套分享接口。
- **边界说明**：对话框仍不提供 `access=invited` 访问模式切换与邀请链接管理；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 498 批（2026-12-24）：存储与权限对话框补齐分享访问模式与默认角色切换

- **缺口与目标**：上游分享 ACL 支持 `access`（`anyone` / `invited`）与 `default_role`（`view` / `comment` / `interact` / `edit` / `admin`）；我方第 497 批对话框已管理分享链接生命周期，但仍无访问模式与默认角色入口。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：新增仅 `shell` 角色可调用的 `access` 动作，校验至少提供 `access` 或 `defaultRole`，复用 `setShareAccess` 更新分享记录并返回 `shellShareState`。
  - `services/relay-magpie-artifacts-shell.ts`：`renderStoragePerm` 已分享状态下新增 `Access` 与 `Role` 两个下拉框，分别展示 `Anyone with link` / `Invited people only` 与五种角色；切换时调用 `access` 即时重绘，失败回退原值并提示状态。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言两个下拉标签与文案存在；服务端用例新增 `page` 角色调用 `access` 返回 403、`shell` 角色切换为受邀访问并设置默认评论角色、非法访问模式与空参数均返回 400。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `setShareAccess`、`setShareAccess` 校验逻辑与 `.trow` 控件样式，未新增分享存储或第二套访问控制接口。
- **边界说明**：对话框仍不提供邀请链接铸造/撤销与访问申请审批；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 499 批（2026-12-24）：存储与权限对话框补齐邀请链接铸造与撤销

- **缺口与目标**：上游分享 ACL 支持铸造一次性或限次、带有效期的邀请链接并在需要时撤销；我方第 498 批已能切换访问模式，但受邀访问时仍无法在对话框内生成与撤销邀请链接。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：新增 `links`、`link-create`、`link-revoke` 三个 `shell` 专属动作；`link-create` 复用 `createShareInviteLink` 接收 `role`/`maxUses`/`ttlHours`，`link-revoke` 复用 `revokeShareInviteLink`，均返回脱敏后的链接列表（`id`/`url`/`role`/`maxUses`/`uses`/`exp`）。
  - `services/relay-magpie-artifacts-shell.ts`：`renderStoragePerm` 新增邀请链接区：`Invite link role` 下拉、最大使用次数、有效小时数（0 为永不过期）与 `Create invite link` 按钮；已铸造链接逐条展示地址、角色、已用/上限次数、过期时间，并提供 `Copy` 与确认后 `Revoke` 按钮；`openStorageDialog` 并行拉取 `invite` 与 `links`。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言新增邀请链接文案与动作；服务端用例新增 `page` 角色调用 `links` 返回 403、初始列表为空、铸造 2 次 24 小时 `interact` 链接成功并返回邀请地址、非法角色返回 400、撤销后列表清空。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `createShareInviteLink`、`revokeShareInviteLink`、`sharedArtifact` 分享存储与 `.trow` 控件样式，未新建邀请链接存储。
- **边界说明**：对话框仍不提供访问申请审批与访客逐条 ACL 管理；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 500 批（2026-12-24）：存储与权限对话框补齐访问申请审批

- **缺口与目标**：上游分享 ACL 允许访客提交访问申请并由所有者在分享内批准或拒绝；我方第 499 批已能管理受邀链接，但仍无法查看和处理待审批申请。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：新增 `requests` 与 `request-decide` 两个 `shell` 专属动作；`request-decide` 校验 `requestId` 与 `decision`（`approve`/`deny`），复用 `setShareAccess` 的 `decideRequestId`/`inviteRole` 路径批准或拒绝并返回脱敏后的申请列表（`id`/`name`/`note`/`status`/`created`）。
  - `services/relay-magpie-artifacts-shell.ts`：`renderStoragePerm` 新增 `Access requests` 区，仅展示 `pending` 申请，逐条展示申请人名称与备注、角色选择及 `Approve`/`Deny` 按钮，处理后用返回列表即时重绘；`openStorageDialog` 并行拉取 `invite`、`links`、`requests` 三份状态。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言审批区与按钮；服务端用例使用 `createShareAccessRequest` 造两条申请，验证 `page` 角色 403、待审批列表、批准为 `comment` 角色、拒绝后状态为 `denied`、非法决策返回 400。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `createShareAccessRequest` 生成的申请记录、`setShareAccess` 决策逻辑与 `.trow` 控件样式，未新增申请存储或第二套审批接口。
- **边界说明**：对话框仍不提供访客逐个角色修改与移除 ACL 条目；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 501 批（2026-12-24）：存储与权限对话框补齐直接访问名单（ACL）管理

- **缺口与目标**：上游分享 ACL 支持按访客或邮箱维护逐条角色；我方第 500 批批准申请后会写入 ACL，但对话框无法查看、修改角色或移除这些条目，且无邀请链接或无待审批申请时的提前 `return` 会截断后续区块。
- **实现**：
  - `services/relay-magpie-artifacts-shell-api.ts`：新增 `acl` 与 `acl-update` 两个 `shell` 专属动作；`acl-update` 支持 `remove: true` 移除条目，或按邮箱/访客标识复用 `setShareAccess` 的 `inviteEmail`/`inviteVisitor` 与 `inviteRole` 更新角色，返回脱敏后的 ACL 列表（`subject`/`label`/`role`/`created`）。
  - `services/relay-magpie-artifacts-shell.ts`：修复邀请链接与待审批区提前 `return` 导致后续区块不渲染的问题；`renderStoragePerm` 新增 `People with access` 区，逐条展示名称/标识、角色下拉与 `Remove` 确认按钮，修改或移除后即时重绘；`openStorageDialog` 并行拉取 `invite`、`links`、`requests`、`acl` 四份状态。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言访问名单文案与动作；服务端用例验证 `page` 角色 403、批准申请后的 ACL 条目、角色改为 `edit`、移除后清空、按邮箱新增/移除 ACL 条目、缺少角色返回 400。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `setShareAccess` 的 ACL 更新/移除逻辑与 `.trow` 控件样式，未新增 ACL 存储或第二套权限接口。
- **边界说明**：对话框仍不提供按邮箱直接发送邀请邮件或逐条访问申请历史；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 502 批（2026-12-24）：评论区补齐拖框区域评论

- **缺口与目标**：上游 Artifacts 评论增强要求评论模式下指针拖动至少 12 像素可框选区域并生成 `{path,x,y,w,h}` 归一化锚点，且由锚点校验链路接受；我方此前只支持点击生成单点 `{path,x,y}`，服务端锚点模型也会丢弃 `w/h`。
- **实现**：
  - `services/relay-magpie-artifacts-comments.ts`：`ShellAnchor` 增加可选归一化 `w`/`h`；`checkCommentAnchor` 要求区域锚点 `w`/`h` 成对出现、`w/h` 必须为不小于 0 的有限数字并截顶到 1，点锚行为保持不变；移动线程时若未提供新宽高会保留原有区域尺寸。
  - `services/relay-magpie-artifacts-runtime.ts`：新增 `anchorAreaFor(el,x1,y1,x2,y2)` 并暴露到页面评论 API；评论模式下监听 `pointerdown/pointermove/pointerup/pointercancel`，位移达到 12 像素才进入框选、显示选区预览并回传 `{path,x,y,w,h}`，小于阈值仍按原点击单点拾取；拖动结束后抑制随后的 `click` 误触；`pins` 消息与 `placePins` 透传宽高，`checkAnchorObj` 校验区域宽高，`sendToClaude` 保留 `w/h`。
  - `services/relay-magpie-artifacts-shell.ts`：`pushPins` 透传 `w/h`；`drawPins` 为区域锚点绘制半透明选区框（`.pinarea`）并把编号按钮放在选区中心，拖动选区时保持原有宽高并把新位置写回 `anchor` 动作。
  - `tests/relay-magpie-artifacts-comments.test.ts`、`tests/relay-magpie-artifacts-shell-tools.test.ts`：覆盖区域锚点创建与移动保留宽高、缺高或负宽校验拒绝、运行时 `anchorAreaFor` 排序归一化、小于 12 像素拖动不触发框选、24×50 像素拖动生成 `{x:0.1,y:0.1,w:0.5,h:0.5}`、拖动后点击不重复拾取、`placed` 透传区域宽高及外壳静态断言。
- **验证读数**：`relay-magpie-artifacts-comments.test.ts` **9/9**、`relay-magpie-artifacts-theme.test.ts` **3/3**、`relay-magpie-artifacts-shell-tools.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `cssPathOf`、`clamp01`、`anchorFor`、`labelOf`、`findEl`、`placePins` 和 `drawPins` 的编号/悬停/拖动框架，未新增第二套锚点存储或选区协议。
- **边界说明**：语音听写按钮、Work › Artifacts 管理页与 `magpie artifacts` 子命令仍未实现；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 503 批（2026-12-24）：评论输入框补齐浏览器语音听写按钮

- **缺口与目标**：上游 Viewer Shell 在浏览器提供 `SpeechRecognition` 时，于评论输入框显示语音听写按钮；我方此前只有页面级服务端录音听写通道，评论输入框没有本地浏览器语音听写入口。
- **实现**：
  - `services/relay-magpie-artifacts-shell.ts`：评论输入框按钮行新增 `composerVoice` 按钮（默认隐藏，仅在存在 `window.SpeechRecognition` 或 `window.webkitSpeechRecognition` 时显示）；打开输入框时初始化按当前页面语言启动连续识别，临时结果追加在原文之后、最终结果按中英文空格规则合并；错误 `not-allowed`/`service-not-allowed`/`audio-capture`/`language-not-supported` 立即停止并提示，自然结束后自动续听，停止、关闭、取消、提交或重新打开输入框都会停止识别并复位按钮。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言按钮标识、无障碍名称、`SpeechRecognition` 与语音控制函数存在，并提取 `voiceJoin` 验证英文补空格、中文不补空格。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` **3/3**、`relay-magpie-artifacts-theme.test.ts` **3/3** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `.row` 按钮行、`closeComposer`/`openComposer` 生命周期、`setStatus` 状态栏和评论输入框 DOM，不新增服务端听写接口或第二套状态存储。
- **边界说明**：Work › Artifacts 管理页与 `magpie artifacts` 子命令仍未实现；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 504 批（2026-12-24）：`artifacts` CLI 子命令与管理员接口

- **缺口与目标**：上游 Artifacts 文档要求提供 `magpie artifacts pin|unpin|rename|folder|archive|unarchive|duplicate|clear` 命令行管理能力与对应元信息、复制、清空接口；我方第 488 批已有制品管理服务和本地网关 Key 路由，但缺少管理员鉴权入口与 CLI 子命令，命令行无法完成置顶、归档、重命名、移动文件夹、复制和清空存储。
- **实现**：
  - `services/relay-magpie-artifacts-manage.ts`：列表筛选新增 `shared` 布尔条件；新增 `artifactManageErrorStatus` 统一错误状态映射（未找到 404、冲突/未分享 409、其余 400）。
  - `routes/magpie-artifacts-manage.ts`：本地路由增加 `shared` 可选查询过滤，并复用统一错误状态映射。
  - `routes/admin/relay-artifacts.ts`：新增管理员 JWT 路由，注册 `GET /api/admin/relay/artifacts`、`POST /api/admin/relay/artifacts/meta`、`POST /api/admin/relay/artifacts/duplicate`、`POST /api/admin/relay/artifacts/clear`，统一 `Cache-Control: no-store`、`nosniff` 并复用既有管理服务函数。
  - `routes/index.ts`：挂载管理员 Artifacts 路由到 `/api/admin`。
  - `scripts/relay-gateway-cli.mjs`：新增 `artifacts` 命令族：`artifacts [list]`（支持 `--json`，人类输出显示置顶/归档/分享版本/文件夹/最新版本/占用大小）、`pin`/`unpin`/`archive`/`unarchive`、`rename`、`folder`（缺省回到根目录）、`duplicate`、`clear <id> db|assets`，并补充用法说明。
  - 测试：新增 `tests/relay-magpie-artifacts-admin-route.test.ts` 覆盖列表、过滤、重命名、置顶归档、复制、清空数据文档、缺 id 400、非法清空类型 400、不存在 404 与不缓存响应头；`scripts/tests/relay-gateway-cli.test.mjs` 新增 `artifacts` 全子命令调用断言。
- **验证读数**：`relay-magpie-artifacts-manage.test.ts` **3/3**、`relay-magpie-artifacts-admin-route.test.ts` **1/1**、`scripts/tests/relay-gateway-cli.test.mjs` **6/6** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `relay-magpie-artifacts-manage.ts` 的列表、元信息更新、复制、清空实现与 `requireAdmin`、`success/error` 响应辅助，未新增第二套制品存储或管理逻辑；CLI 复用既有 `callApi` 管理员令牌调用链。
- **边界说明**：Work › Artifacts 管理页仍未实现；上游未命名的本地命令行在本仓对应 `scripts/relay-gateway-cli.mjs artifacts`，管理员接口走 `/api/admin/relay/artifacts`（不复刻上游 `/api/artifacts` 裸路径）；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 505 批（2026-12-24）：Work › Artifacts 管理面板（筛选、文件夹、行操作与可重开引导）

- **缺口与目标**：上游 Work › Artifacts GUI 要求提供筛选 chips（All / Pinned / Shared / Archived 加动态文件夹 pills）、置顶优先排序、行管理对话框（Rename / Move to folder / Storage & data）以及可重新打开的 onboarding Guide；我方第 504 批已有管理员接口与 CLI，但运营洞察页的 Magpie 管理面板群中还没有制品管理入口。
- **实现**：
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-model.ts`（新增）：纯函数模型与类型，提供置顶优先、更新时间倒序的稳定排序，`all/pinned/shared/archived` 与文件夹组合筛选、动态文件夹名提取、字节占用与时间格式化。
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-helpers.ts`（新增）：复用 `fetchApi` 与 `apiFailureToError` 的统一请求封装，并转出纯函数模型，禁止另起请求层。
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-panel.tsx`（新增）：管理面板包含筛选 chips、动态文件夹 pills（再次点击取消）、置顶/归档/重命名/移动到文件夹/存储与数据/复制行操作；存储对话框实时展示数据库文档、上传资产、版本页面与总占用，并可分别清空；新手引导默认展开、可收起并记录在当前浏览器，之后可从右上角「使用指南」重新打开；所有写操作复用管理员接口并刷新列表。
  - `apps/web/app/(main)/admin/relay/insights/page.tsx`：既有运营洞察页挂载 `<ArtifactsAdminPanel />`，复用已有管理面板入口，不新增路由或第二套页面壳。
  - `apps/api/tests/relay-magpie-artifacts-admin-gui.test.ts`（新增 4 条）：运行时验证排序/筛选/文件夹提取/占用与时间格式化，并静态断言筛选 chips、动态文件夹、引导开关、三类对话框、四个管理员端点与页面挂载。
- **验证读数**：`relay-magpie-artifacts-admin-gui.test.ts` **4/4**、`relay-magpie-artifacts-admin-route.test.ts` **1/1**、`relay-magpie-artifacts-manage.test.ts` **3/3**，合计 **8/8** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有运营洞察页的面板槽位与 Agent Library 面板同款 `Card`/`Button`/`useConfirm`/`toast` 交互；后端复用 `/api/admin/relay/artifacts` 系列接口与 `relay-magpie-artifacts-manage.ts`，无新增存储、无第二套制品接口。本面板为管理员运维后台，平台独占：Web 管理端。
- **边界说明**：未做真实浏览器/真机截图验收（当前批次沿用本机禁止另起 Chromium/Playwright 内核的约束），生产独立服务器尚未部署本批。

### 第 506 批（2026-12-24）：`artifacts` CLI 补齐分享站点、内置类型模板、新建与导入

- **缺口与目标**：上游 Artifacts 文档要求 `magpie artifacts share-site` 查看/设置自定义分享基础地址（`POST /api/artifacts/share-site`），以及 `types`/`new` 使用内置类型模板创建制品、`import` 导入分享链接（`POST /api/artifacts/import`）；我方第 504 批已有管理员制品接口与 CLI 主体，但尚未暴露分享站点、类型模板和导入能力，管理员接口也只能列表/改元信息/复制/清空。
- **实现**：
  - `routes/admin/relay-artifacts.ts`：新增 `GET /api/admin/relay/artifacts/share-site`（返回当前生效地址、保存值与环境变量覆盖标记）、`POST /api/admin/relay/artifacts/share-site`（复用 `SetShareSite`，空串清除保存值）、`GET /api/admin/relay/artifacts/types`（支持 `?type=` 过滤并复用 `formatTypesGuide`）、`POST /api/admin/relay/artifacts/new`（复用 `createFromType` 生成模板制品）、`POST /api/admin/relay/artifacts/import`（复用 `importSharedArtifact` 下载分享包并写入本地，自动识别链接里的 `#invite=` 令牌）；全部沿用 `no-store` 响应头与统一错误映射。
  - `scripts/relay-gateway-cli.mjs`：新增 `artifacts share-site [地址] [--clear]`（无参数查看、带地址保存、`--clear` 清除）、`artifacts types [类型]`（默认打印指南全文，`--json` 输出结构化结果）、`artifacts new <类型> [标题...]`、`artifacts import <分享链接>`，并补充用法说明。
  - 测试：`apps/api/tests/relay-magpie-artifacts-admin-route.test.ts` 新增分享站点读写/清除/非法 http 地址 400、类型清单与单类型过滤/未知类型 400、模板新建与未知类型 400、模拟分享包导入成功与缺链接 400；`scripts/tests/relay-gateway-cli.test.mjs` 新增四组 CLI 调用断言与缺参用法错误断言。
- **验证读数**：`relay-magpie-artifacts-admin-route.test.ts` **2/2**、`scripts/tests/relay-gateway-cli.test.mjs` **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `relay-magpie-artifacts-share.ts` 的 `SetShareSite`/`ConfiguredShareSite`/`EffectiveShareSite`/`importSharedArtifact`、`relay-magpie-artifacts-types.ts` 的 `createFromType`/`formatTypesGuide`/`artifactTypes`/`artifactTypeByID` 与 `artifactPageUrl`，未新增第二套分享站点存储、模板渲染或导入解析；CLI 复用既有 `callApi` 与 `artifacts` 命令分发。
- **边界说明**：Web 管理面板暂未加入分享站点/类型模板/导入控件；导入流程当前只做链接与邀请令牌传递，不额外提供按邮箱发邀请邮件；未做真实浏览器/真机截图验收，生产独立服务器尚未部署本批。

### 第 507 批（2026-12-24）：管理面板补齐分享站点、内置模板新建与分享导入入口

- **缺口与目标**：第 506 批把分享站点、内置类型模板新建与分享导入接到了管理员接口和 `artifacts` CLI，但 Work › Artifacts 管理面板仍只有筛选、行操作与清空；管理员在浏览器里无法设置分享基础地址、按模板创建制品或导入别人的分享链接。
- **实现**：
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-actions.tsx`（新增）：新增三个复用既有 `Button`/`Input`/`Label`/`toast` 与 `artifactsAdminRequest` 的对话框：`ArtifactsShareSiteDialog` 读取当前生效地址与保存值、提示 `MAGPIE_SHARE_SITE` 覆盖、支持保存与清除；`ArtifactsNewDialog` 读取 `/types` 清单，选择内置类型并填写可选标题/描述后调用 `/new`；`ArtifactsImportDialog` 填写分享链接与可选邀请令牌后调用 `/import`。每个对话框支持 Escape 与遮罩关闭，成功后刷新对应查询。
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-panel.tsx`：右上角新增「分享站点」「新建」「导入分享」三个入口并挂载对应对话框；副标题同步说明新能力。
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-model.ts`：新增 `ARTIFACTS_SHARE_SITE_QUERY_KEY` 与 `ARTIFACTS_TYPES_QUERY_KEY`，作为面板查询键单一来源。
  - `apps/api/tests/relay-magpie-artifacts-admin-gui.test.ts`：新增静态接线断言，覆盖三个入口、三个对话框、五个管理员端点、共享查询键与禁止 RN 导入。
- **验证读数**：`relay-magpie-artifacts-admin-gui.test.ts` **5/5**、`relay-magpie-artifacts-admin-route.test.ts` **2/2**，合计 **7/7** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `artifactsAdminRequest`、`Card`/`Button`/`Input`/`Label`、对话框遮罩与错误提示模式，以及 `/api/admin/relay/artifacts/share-site|types|new|import` 管理员接口；未新增请求封装、第二套接口或制品存储。本面板为管理员运维后台，平台独占：Web 管理端。
- **边界说明**：当前隔离快照不含完整 `apps/web` 依赖图，未运行整站 Web 类型检查；未做真实浏览器截图验收（本机禁止另起 Chromium/Playwright 内核），生产独立服务器尚未部署本批。

### 第 508 批（2026-12-24）：分享访问管理接口与 CLI（ACL、邀请链接、待审批）

- **缺口与目标**：上游 `POST /api/artifacts/share-access` 与 `magpie artifacts share-access` 可按制品查看与调整访问模式、默认角色、评论开关、ACL 名单、邀请链接和访客申请审批；本仓分享服务已有 `getShareAccess`/`setShareAccess`/`createShareInviteLink`/`revokeShareInviteLink`，但管理员接口和 CLI 尚未暴露。
- **实现**：
  - `apps/api/src/routes/admin/relay-artifacts.ts`：新增 `GET /api/admin/relay/artifacts/share-access?id=` 与 `POST /api/admin/relay/artifacts/share-access`；POST 按 `action` 分发查询、创建邀请链接、撤销邀请链接和默认更新，支持 camelCase 与 snake_case 字段，非法 `comments` 与未知 `action` 返回 400，错误状态复用 `artifactManageErrorStatus` 映射（未分享 409、不存在 404）。
  - `scripts/relay-gateway-cli.mjs`：新增 `artifacts share-access <id> [access|default-role|comments|invite-email|invite-visitor|deny|remove|approve|deny-request|invite-link|revoke-link ...]`，支持 `--json`、`--max-uses`、`--ttl-hours`，新增 `printShareAccess` 输出访问模式、ACL 名单、邀请链接与待审批申请。
  - 测试：管理员路由测试新增分享访问端到端用例（未分享 409、ACL 更新、查询、邀请链接创建与撤销、重复撤销、缺链接/未知 action/非法 comments/缺 id 均 400）；CLI 测试新增查询、JSON 输出、邀请邮箱、评论开关、审批、创建与撤销邀请链接、缺参与未知子命令断言。
- **验证读数**：`relay-magpie-artifacts-admin-route.test.ts` **3/3**、`scripts/tests/relay-gateway-cli.test.mjs` **8/8** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `relay-magpie-artifacts-share.ts` 的 `getShareAccess`/`setShareAccess`/`createShareInviteLink`/`revokeShareInviteLink` 与 `artifactManageErrorStatus`，未新增第二套 ACL、邀请链接或审批逻辑；CLI 复用既有 `callApi` 与参数解析。本能力为管理员运维接口与 CLI，平台独占：管理端/命令行。
- **边界说明**：管理员界面暂未嵌入分享访问编辑器；分享页访客侧余下的二维码/`oembed`/菜单交互与登录态查看器仍未落地；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 509 批（2026-12-24）：分享页 oEmbed 发现接口与外部嵌入边界

- **缺口与目标**：上游支持 `GET /api/oembed?url=...` 与分享页 `?embed=1` 外部嵌入；本仓分享页已有 Open Graph 元信息与 `og.svg`，但缺少 oEmbed 发现接口、嵌入边界控制，分享 API 也未进入公开路径/CSRF 白名单。
- **实现**：
  - `apps/api/src/routes/magpie-artifacts-share.ts`：新增 `GET /api/oembed`，解析分享 URL 中的分享 ID，仅对公开分享（`access: anyone`）读取标题与描述并返回 oEmbed 1.0 `rich` 卡片（内嵌 `?embed=1` iframe、`og.svg` 缩略图、CORS `*`、5 分钟缓存）；受邀分享与不存在/非法链接统一返回 404，不泄露标题与描述；分享页 CSP 按访问模式追加 `frame-ancestors *`（公开）或 `frame-ancestors 'none'`（受邀），访问申请页保持禁止内嵌。
  - `apps/api/src/plugins/public-paths.ts`、`apps/api/src/plugins/csrf.ts`：把 `/api/shares` 与 `/api/oembed` 纳入公开面/免租户/分享写端点免 CSRF 名单，使访客、店主与外部站点在兜底鉴权开启时可正常访问分享面。
  - `apps/api/tests/relay-magpie-artifacts-oembed.test.ts`（新增）：覆盖缺参 400、未知分享 404、公开分享 oEmbed 字段与 iframe/缩略图、公开页 `frame-ancestors *`、转受邀后 oEmbed 404、受邀页与申请页 `frame-ancestors 'none'`。
- **验证读数**：`relay-magpie-artifacts-oembed.test.ts` **1/1**、`relay-magpie-artifacts-share.test.ts` **11/11** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `resolveSharedArtifact`、`readArtifactMeta`、`injectArtifactOg` 与分享页 CSP 生成位置，未新增第二套分享解析或元信息读取；公开路径沿用 `plugins/public-paths.ts` 单一真相源。
- **边界说明**：分享页访客侧菜单（主题/视口/源码/Remix/二维码/店主访问管理）仍未注入；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 510 批（2026-12-24）：分享页访客外壳（`⋯` 菜单、纯 SVG 二维码、Remix、源码查看、主题与视口）

- **缺口与目标**：上游分享页有紧凑 `⋯` 菜单（主题/视口/源码/Remix/二维码/下载/打印），本仓分享页只注入运行时与评论区，访客拿不到这些操作。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-share-shell.ts`：服务端用既有 `qrcode` 依赖生成纯 SVG 二维码；注入单文件内联外壳，包含右上角 `⋯` 菜单、Remix 弹层（`magpie://artifacts/import?url=` 深链、`magpie artifacts import <链接>` 命令、复制按钮与 bundle 下载）、二维码弹层、源码弹层（按最新版本文件清单逐个通过 `?raw=1` 读取并复制）、打印、复制链接、主题 Auto/Light/Dark（写 `data-theme`/`color-scheme` 并触发 `magpie-theme` 事件）、视口宽度 Full/1280/700/400；受邀分享把邀请令牌带入 bundle 下载地址与源码配置，二维码编码带邀请令牌的地址。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：分享页注入外壳（`?embed=1` 时不注入，保持外站嵌入干净）；支持 `?raw=1` 返回原始文本（HTML 以 `text/plain` 输出、不注入脚本），并修正显式 `/s/<id>/index.html` 被当成非法路径的问题（与 `/s/<id>/` 同样打开页面本身）。
  - 新增 `apps/api/tests/relay-magpie-artifacts-share-shell.test.ts`：覆盖菜单/弹层/二维码 SVG/深链/CLI/文件清单/主题与视口按钮、`embed=1` 不注入、`raw=1` 返回原文与辅助文件、受邀邀请令牌进入配置。
- **验证读数**：分享相关回归 `relay-magpie-artifacts-share.test.ts` 11 + `oembed.test.ts` 1 + `share-shell.test.ts` 1 = **13/13** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：二维码复用 API 已声明的 `qrcode` 库（未新增依赖、未另写编码器）；Remix 复用分享 bundle 与既有 `magpie artifacts import`；源码查看复用分享文件路由，新增 `raw=1` 作为单一原始文件出口。本能力面向分享页访客，Web 分享页与移动端浏览器同页生效。
- **边界说明**：分享页访客外壳暂无店主访问管理面板与 `X-Owner-Key` 入口；主题通过 `data-theme` 与事件通知页面，不强制覆盖未适配页面的媒体查询；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 511 批（2026-12-24）：店主 `X-Owner-Key` 认证与分享页访问管理面板

- **缺口与目标**：上游分享页店主可用 `X-Owner-Key` 访问受限分享与管理访问权限，面板含访问模式/角色、ACL、待审批申请与邀请链接；本仓店主管理接口只认 OwnerLink 兑换后的 Cookie，分享页外壳也没有访问管理面板。
- **实现**：
  - `apps/api/src/routes/magpie-artifacts-share.ts`：新增 `ownerKeyHeader` 解析 `X-Owner-Key`（格式校验后交给既有 `shareVisitorIsOwner` 常量时间语义判断），`inviteGate`、`requireOwnerShare`、分享页与 `_blob` 资产路由均支持店主长期密钥请求头；分享页外壳配置回显 `owner: true`。无效或普通访客密钥仍 401/403，不能绕过既有 ACL。
  - `apps/api/src/services/relay-magpie-artifacts-share-shell.ts`：新增「访问管理」菜单项与弹层——查看/保存访问模式、默认角色、评论开关；待审批申请通过/拒绝；ACL 名单移除；创建邀请链接（角色/次数/有效期）与撤销；遇到 401 时弹出店主密钥输入框，用 `X-Owner-Key` 请求头重试，密钥只保留在内存变量不写 localStorage。
  - 新增 `apps/api/tests/relay-magpie-artifacts-share-owner-key.test.ts`：覆盖店主密钥打开受邀页面并显示管理面板、无密钥/错密钥 401、仅凭请求头读取与修改访问设置、ACL、创建与撤销邀请链接；分享页外壳测试新增内联脚本 `new Function` 语法编译断言。
- **验证读数**：`relay-magpie-artifacts-share-owner-key.test.ts` 1 + `share-shell.test.ts` 1 + `share.test.ts` 11 = **13/13** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 51 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `getShareAccess`/`setShareAccess`/`createShareInviteLink`/`revokeShareInviteLink` 与店主路由 `GET/PATCH /api/shares/:id/access`、`POST/DELETE /api/shares/:id/invite-links`，未另建访问管理接口；`X-Owner-Key` 复用既有 `ownerVisitors` 店主密钥判定。本能力面向分享页店主，浏览器端与桌面分享页同页生效。
- **边界说明**：访问管理弹层未做访问申请实时推送（依赖打开弹层时拉取与操作后刷新）；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 512 批（2026-12-24）：服务端 `.jsx`/`.tsx`/`.ts` 请求期转译

- **缺口与目标**：上游 Phase 8 要求制品支持 `.jsx`/`.tsx`/`.ts` 文件，在请求时转译为浏览器可执行脚本（SHA-256 缓存、并发上限、2 MiB 上限、`?raw=1` 取原文、二进制 `.ts` 视频分段原样服务）；本仓此前只按静态文件原样输出，浏览器无法直接执行 TSX。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-jsx.ts`：复用 API 既有 `esbuild` 依赖做 `jsx`/`tsx`/`ts` 转译，采用经典 JSX 运行时（`React.createElement` / `React.Fragment`），输出 ESM 保留相对导入；源码上限 2 MiB（`too_large` → 413），语法错误返回 `bad_request`（400），SHA-256 源码+loader 缓存上限 32 MiB（LRU），最多两路并发编译、排队超过 15 秒返回 `busy`（429）；含 NUL 字节的 `.ts` 判定为二进制视频分段直接原样输出。
  - `apps/api/src/routes/magpie-artifacts-page.ts` 与 `apps/api/src/routes/magpie-artifacts-share.ts`：非 `?raw=1` 请求的可编译脚本走同一转译服务并返回 `text/javascript; charset=utf-8`；分享路由补齐 `too_large`/`bad_request`/`busy` 状态映射；`relay-magpie-artifacts.ts` 补充 `.jsx`/`.tsx`（`text/plain`）与 `.ts`（`video/mp2t`）MIME，`?raw=1` 与二进制 `.ts` 不受转译影响。
  - 新增 `apps/api/tests/relay-magpie-artifacts-jsx.test.ts`：覆盖本地与分享路由 `.tsx`/`.ts`/`.jsx` 编译、`?raw=1` 原文、语法错误 400、二进制 `.ts` 原样输出、源码哈希缓存命中、2 MiB 上限与非法扩展名拒绝。
- **验证读数**：JSX 测试 2 + `files.test.ts` 3 + `share.test.ts` 11 + `share-shell.test.ts` 1 + `share-owner-key.test.ts` 1 + `oembed.test.ts` 1 = **19/19** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 52 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 API 已声明的 `esbuild`（未新增依赖），复用本地文件路由与分享文件路由的同一文件读取链路；转译能力沉淀为单一服务同时服务本地 `/a/...` 与分享 `/s/...`，未另写第二套编译实现。本能力面向所有打开 JavaScript 制品的浏览器。
- **边界说明**：本批只做服务端支持文件的请求期转译，尚未自动生成独立 React `.jsx/.tsx` 制品外壳，也未内置离线 React/ReactDOM/Lucide 库与页面内 `<script type="text/tsx">` 运行器；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 513 批（2026-12-24）：离线 React/ReactDOM/Lucide/Tailwind/Sucrase 库与独立 React 文件自动包装

- **缺口与目标**：上游 Phase 8 要求独立 `.jsx`/`.tsx` 文件经 `file_path` 发布时自动包装为离线 React + Tailwind + Lucide 单文件 HTML，并把 React/ReactDOM/Sucrase/Twind/Lucide 等离线库随网关托管；本仓离线库原先只有 Chart.js/Grid.js/Mermaid/Marked/字体，独立 React 文件会被当 HTML 原文直接落盘。
- **实现**：
  - 离线库目录新增 `react.js.gz`（React 19.2.8）、`react-dom.js.gz`（ReactDOM 19.2.8，含 createRoot/createPortal/flushSync）、`lucide.js.gz`（lucide-react 1.37.0，全局 `LucideReact`）、`tailwind.js.gz`（@tailwindcss/browser 4.3.5，离线类名编译）、`sucrase.js.gz`（Sucrase 3.35.0，全局 `Sucrase.transform`）；`relay-magpie-artifacts-libs.ts` 登记清单与全局名，第三方许可清单追加说明。
  - `relay-magpie-artifacts-jsx.ts` 新增 `compileStandaloneReact` / `wrapStandaloneReactArtifact`：用 esbuild 将独立 `.jsx`/`.tsx` 打包为单文件 IIFE，只允许导入 React/ReactDOM/Lucide 离线全局（相对导入等明确报 `bad_request`），复用统一编译并发队列与 SHA-256 缓存；输出 HTML 引用 `/a/_libs/` 离线脚本并把组件源码中的 `</script>` 转义，自动查找默认导出/`App`/首个组件导出并挂载到 `#root`。
  - `relay-magpie-artifacts.ts` 的 `resolvePublishContent` 在 `file_path` 指向 `.jsx/.tsx` 时自动包装，2 MiB 源码上限与页面上限校验复用现有错误码；分享路由 `magpie-artifacts-share.ts` 把 `/a/_libs/` 重写为 `/s/<shareId>/_libs/` 并提供分享侧离线库只读路由（只读捆绑资产，不暴露本地覆盖文件）。
  - 测试：`relay-magpie-artifacts-jsx.test.ts` 新增独立组件包装、内联脚本在 VM 里挂载默认导出、脚本转义、分享页离线库重写与只读访问、非法相对导入拒绝；`relay-magpie-artifacts-libs.test.ts` 扩展新库清单与许可断言。
- **验证读数**：`jsx.test.ts` 3 + `libs.test.ts` 4 + `files.test.ts` 3 + `share.test.ts` 11 + `share-shell.test.ts` 1 + `share-owner-key.test.ts` 1 + `oembed.test.ts` 1 = **24/24** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：React/ReactDOM/Lucide 复用现有工作区 `apps/web` 依赖打包为离线 IIFE（未新增运行时依赖）；Tailwind 浏览器版与 Sucrase 来自公开 npm 包的免费 MIT 构建（未付费、未新增仓库依赖）；转译并发/缓存、本地与分享文件路由、离线库清单与 `/a/_libs` 托管均复用既有实现。本能力面向桌面/浏览器与分享页访客，Web 与移动端浏览器同样生效。
- **边界说明**：Tailwind 为 v4 浏览器运行时（上游为 Twind 1.0.8 的 Tailwind v3 兼容层），少数 v3 专属配置语法可能不同；尚未补页面内 `<script type="text/tsx">` 运行器与 D3/Three/KaTeX 离线库；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 514 批（2026-12-25）：页面内 `<script type="text/tsx">` 运行器

- **缺口与目标**：上游 runtime.js 支持页面内 `<script type="text/tsx">`，用离线 Sucrase 转译 TSX 并提供 React/Lucide 代理；本仓页面只能通过独立 `.tsx` 外壳或 HTML 引用 `.tsx` 模块运行，内联 TSX 不会被浏览器执行。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：`injectArtifactRuntime` 检测页面存在 `type="text/tsx"` 脚本时，自动补齐尚未引用的离线 `tailwind.js`/`react.js`/`react-dom.js`/`lucide.js`/`sucrase.js` 脚本，并注入 `ARTIFACT_TSX_RUNNER_JS`；新增运行器用离线 Sucrase 把内联或 `src` 外链 TSX 转成 CommonJS，在自定义 `require` 中把 `react`/`react-dom`/`react-dom/client`/`lucide-react`/`react/jsx-runtime` 映射到离线全局，自动把默认导出、`App` 或首个导出挂载到 `#root`（支持 `data-root`、`data-no-mount`），出错时在控制台、页面相邻 `<pre data-magpie-tsx-error>` 与 `window.__MAGPIE_TSX_ERRORS` 给出诊断，并暴露 `window.__magpieRunInlineTsx`。
  - `magpie-artifacts-share.ts`：分享页在注入运行时与访客外壳后统一把 `/a/_libs/` 重写为 `/s/<shareId>/_libs/`，确保内联 TSX 运行器在分享页也走分享侧只读离线库。
  - 新增 `apps/api/tests/relay-magpie-artifacts-tsx-runner.test.ts`：覆盖检测注入与避免重复引用、纯 HTML 不注入、分享页离线库地址重写；在 VM 中加载真实离线 Sucrase 验证内联 TSX 转译并挂载默认导出，以及语法错误产生可见诊断。
- **验证读数**：`tsx-runner.test.ts` 2 + `runtime.test.ts` 9 + `share.test.ts` 11 + `jsx.test.ts` 3 = **25/25** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用第 513 批离线 React/Sucrase/Lucide/Tailwind 库与 `/s/<id>/_libs/` 只读路由，复用既有 `injectArtifactRuntime` 注入链路；未另建第二套页面运行时或第二份转译器。本能力面向本地制品页与分享页访客，Web/移动端浏览器通用。
- **边界说明**：内联 TSX 不支持相对路径模块导入（仅支持 React/ReactDOM/Lucide 全局映射与内联代码），外链 `src` 需同源可访问；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 515 批（2026-12-25）：离线 D3 / Three.js / KaTeX 库与类型推荐清单

- **缺口与目标**：上游离线库清单还包括 D3 7.9.0、Three.js r170 与 KaTeX 0.16.21（含样式与字体），对应类型生态的 data/3d/docs/slides 等推荐离线库；本仓此前只有 Chart.js/Grid.js/Mermaid/Marked/字体及第 513 批 React 生态。
- **实现**：
  - 离线库目录新增 `d3.js.gz`（D3 7.9.0 UMD，全局 `d3`）、`three.js.gz`（Three.js r170 打包 IIFE，全局 `THREE`）、`katex.js.gz`（KaTeX 0.16.21，全局 `katex`）、`katex.css.gz`（CSS 内字体地址改为平铺 `katex-*.woff2`）以及 20 个 `katex-*.woff2` 字体；`relay-magpie-artifacts-libs.ts` 登记元数据（KaTeX 字体沿用 0.16.21 版本与描述）、许可清单追加第三方说明。
  - `relay-magpie-artifacts-types.ts` 更新 7 类推荐离线库：docs/slides 增加 KaTeX、design 增加离线 React/Tailwind/Lucide、data 增加 D3、3d 增加 Three.js，并在设计约定中写明对应库地址。
  - `relay-magpie-artifacts-libs.test.ts` 校验新库与 KaTeX 字体清单/大小/标记/版本，`relay-magpie-artifacts-types.test.ts` 校验类型指南中的新推荐库。
- **验证读数**：`libs.test.ts` 4 + `types.test.ts` 4 = **8/8** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过；离线 VM 实测 `d3.select`/`d3.version`、`THREE.Scene/WebGLRenderer/PerspectiveCamera`、`katex.renderToString` 均可用。
- **复用说明**：复用现有离线库目录、清单、`/a/_libs/` 与分享侧 `/s/<id>/_libs/` 托管链路，未另写加载器；离线库来自公开 npm 免费 MIT/ISC 构建（零付费、未新增仓库依赖）。本能力面向本地制品页与分享页访客，Web/移动端浏览器通用。
- **边界说明**：KaTeX 离线字体只带 woff2（CSS 已移除 woff/ttf 回落，现代浏览器支持 woff2）；未把预置模板本身改为必须依赖这些库（仅在类型建议中推荐）；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 516 批（2026-12-25）：离线 Recharts / Papaparse / Lodash 与 ESM import map 垫片

- **缺口与目标**：上游 Phase 18–22 清单还列有离线 `recharts.js`、`papaparse.js`、`lodash.js`、`/a/_libs/importmap.json` 与虚拟 `/a/_libs/esm-*.mjs` 垫片；本仓此前只有图表/表格/D3 等库，缺少这三套常用库与把全局脚本接成 ESM `import` 的入口。
- **实现**：
  - 新增离线库 `recharts.js`（Recharts 3.11.3 上游 UMD + 前置 react-is 19.3.1 IIFE，React/ReactDOM 复用页面已加载全局）、`papaparse.js`（Papaparse 5.5.3 UMD，全局 `Papa`）、`lodash.js`（Lodash 4.18.1 UMD，全局 `_`），离线库元数据与第三方许可同步登记。
  - `relay-magpie-artifacts-libs.ts` 新增虚拟 `importmap.json`（按请求前缀输出 `imports`，分享页 `/s/<id>/_libs/` 也指向同源离线库）与虚拟 `esm-*.mjs` 垫片（React/ReactDOM、jsx-runtime、Recharts、Papaparse、Lodash/Lodash-ES、D3、Three、KaTeX、Lucide、Chart.js、Grid.js、Mermaid、Marked）；垫片只是把已有浏览器全局重新导出为 ESM，不另造第二份库代码。
  - `relay-magpie-artifacts-types.ts` 的 `data` 类型补充 Recharts/Papaparse/Lodash，`sheets` 补充 Papaparse，并更新设计约定。
  - `relay-magpie-artifacts-libs.test.ts` 覆盖新库大小/标记/版本、`importmap.json` 前缀映射、分享前缀、ESM 垫片与 HTTP 路由；`relay-magpie-artifacts-types.test.ts` 覆盖新推荐库。
- **验证读数**：`libs.test.ts` 4 + `types.test.ts` 4 = **8/8** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有离线库目录、`artifactLibManifest`/`readArtifactLib`、`/a/_libs/` 与分享侧 `/s/<id>/_libs/` 托管链路及全局 React/ReactDOM，未新增仓库依赖或另写加载器；库均来自免费 npm 包（MIT，零付费）。
- **边界说明**：`importmap.json` 是普通库文件接口，页面仍需按需 `fetch` 后注入 `<script type="importmap">`（浏览器不支持外部 importmap 的 `src` 属性）；ESM 垫片只提供常用具名导出，未列出的成员可在页面继续用全局对象访问；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 517 批（2026-12-25）：桌面 PTY 原生伪终端（ConPTY / winpty / Unix PTY）与窗口尺寸调整

- **缺口与目标**：上游 `desktop` 的 `pty` 模块是原生伪终端（Windows ConPTY、Unix `/dev/ptmx`），本仓此前 `pty.spawn` 只是管道模拟并返回 `nativePty:false`，`pty.resize` 为空操作，交互式终端（vim/top/彩色输出/窗口自适应）不完整。
- **实现**：
  - `relay-magpie-artifacts-desktop.ts` 复用现有依赖 `node-pty`（未新增依赖、未另写原生模块）：`pty.spawn` 先尝试原生伪终端，Windows 默认 ConPTY，启动失败时自动改用 winpty，原生不可用才回落原有管道模拟；输出事件 `data`、退出事件 `exit`（含 `nativePty:true`）、`write`、`kill` 均接到原生会话。
  - `pty.resize` 真实调用 `resize(cols, rows)` 并校验行列在 1–500 之间；进程删除/权限回收时一并杀掉原生 PTY 并释放监听器。
  - 补充桌面命令路径稳健性：`childProcess.exec` 与默认 shell 优先使用 `ComSpec` 或系统绝对路径 `cmd.exe`，避免服务环境 `PATH` 不含 System32 时找不到命令。
  - `relay-magpie-artifacts-desktop.test.ts` 由断言管道回落改为断言 `nativePty:true`，并新增 `pty.write` 输入回显、`pty.resize` 与退出事件用例。
- **验证读数**：`relay-magpie-artifacts-desktop.test.ts` **5/5** 通过（本机 ConPTY 启动失败后自动降级 winpty 原生伪终端，验证输入输出与 120×40 resize 成功）；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `desktop.pty` 的页面运行时 RPC、`node-pty@1.1.0` 依赖与 `desktop_install`/权限分级链路，只替换底层会话创建与 resize 实现。
- **边界说明**：Unix PTY 走 `node-pty` 的标准 `/dev/ptmx` 路径，本机为 Windows 未实测 Unix；Windows 若 ConPTY 可用会优先用 ConPTY；未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 518 批（2026-12-25）：页面运行时离线数据库写队列（IndexedDB 持久化、pendingCount / flush 与上线自动重放）

- **缺口与目标**：上游 Phase 7 要求页面运行时在断网时把数据库写入放进 IndexedDB 持久队列，提供 `db.pendingCount()` 与 `db.flush()`，并在 `online` 事件后自动重放；本仓此前 `db` 只有 `FieldValue`/`writeBatch`/`runTransaction`，断网写入直接抛 `DbError unavailable`。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts` 新增运行时常驻离线写队列：`doc.set/update/delete` 与 `writeBatch().commit()` 走 `dbWrite`，只有错误码为 `unavailable`（服务不可达）时才入队并返回成功，权限/参数等其它错误照常抛给页面；入队前先深拷贝文档数据，避免页面后续修改污染队列。
  - 队列记录按制品 `api` 隔离并带时间戳排序，持久化到 IndexedDB 数据库 `magpie-artifact-db-queue` 的对象仓库 `pending`；无 IndexedDB 的环境（如测试 VM）自动使用内存队列。重放严格按入队顺序执行，成功后逐条删除持久记录并通知对应路径的监听者；失败则保留剩余条目。
  - `db` 新增不可枚举的 `pendingCount()`（返回待发送条数）与 `flush()`（按序重放，返回本次成功条数）；页面启动加载到遗留队列且浏览器在线时自动尝试重放，`online` 事件触发自动重放（若上一次重放仍在失败过程中，会等其结束再重试）。
  - `relay-magpie-artifacts-runtime.test.ts` 扩展数据库模拟支持断网开关与 `online` 事件，新增两条用例：断网多次写入/批量提交后 `pendingCount` 正确、`flush` 失败保留队列、上线后自动重放并按序写入；以及用模拟 IndexedDB 验证队列跨页面重载仍在、重载后重放成功且不重复发送。
- **验证读数**：`relay-magpie-artifacts-runtime.test.ts` **11/11** 通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用现有 `db` 运行时接口、`callDb`/`post` 错误码、`heardPaths` 监听通知与 `writeBatch`/文档写入链路，在原地扩展队列能力；未新增依赖或另起第二套数据库访问层。
- **边界说明**：离线队列覆盖文档 `set/update/delete` 与 `writeBatch().commit()`，不覆盖需要先读取一致版本的 `runTransaction`；断网期间仍不提供读缓存，页面读取继续返回不可用错误；IndexedDB 持久化用模拟对象验证，未在真实浏览器做断网切换截图验收，生产独立服务器尚未部署本批。

### 第 519 批（2026-12-25）：制品管理面板展示与编辑 icon（平台独占：Web 管理端）

- **缺口与目标**：上游 Work › Artifacts 列表返回并展示制品 `icon`（emoji 或短关键词），本仓管理接口与 MCP 早已支持写入/读取 `icon`，但 Web 管理面板列表没有呈现，重命名对话框也无法维护它，用户设了图标却看不到。
- **实现**：
  - `apps/web/app/(main)/admin/relay/insights/components/artifacts-admin-model.ts` 新增 `artifactIconLabel(icon)` 纯函数：修剪空白、按 Unicode 字符截到 32 个（避免把 emoji 切成半个），空值返回空串。
  - `artifacts-admin-panel.tsx` 每行标题前展示中性色图标徽标（`data-testid=artifact-icon-<id>`，无图标不占位）；重命名对话框新增「图标」输入（`maxLength=32`，提示「表情符号或短关键词，留空清除」），保存时随标题一起提交 `icon`，继续复用既有 `/api/admin/relay/artifacts/meta` 与 `relay-magpie-artifacts-manage.ts`。
  - 新增 `apps/web/src/app-tests/artifacts-admin-icon.test.ts` 覆盖空值、修剪、长度截断与 emoji 完整保留。
- **验证读数**：`artifacts-admin-icon.test.ts` **2/2** 通过；Prettier 通过；新前端文件已注入水印；快照不含完整 `apps/web` 依赖图，未运行整站 Web 类型检查。
- **复用说明**：复用现有管理面板、`AdminArtifact.icon` 类型、`/api/admin/relay/artifacts/meta` 管理接口与 `relay-magpie-artifacts-manage.ts` 的 icon 校验/存储，未新增后端字段、接口或第二套状态。
- **边界说明**：平台独占：Web 管理端（管理员运维面板，RN/小程序无对应管理屏）；本轮未做真实浏览器截图验收，生产独立服务器尚未部署本批。

### 第 520 批（2026-12-25）：通话管线自动听写语音输入（外壳麦克风采集 + 能量端点检测 + `call` 能力复用听写端点）

- **缺口与目标**：上游 Viewer Shell 的全语音通话里，页面不用自己录音，外壳直接采集麦克风、做语音活动检测并在停顿后自动把话发给模型；本仓此前通话是手动输入管线，外壳虽有 `mute`/`holdTurn`/`endTurn` RPC 与听写端点，但二者互不相通，声明 `call` 的页面无法复用听写做免手打字。
- **实现**：
  - `relay-magpie-artifacts-dictation-api.ts` 放宽能力校验：版本声明 `dictation` 或 `call` 任一即可使用 `/_api/dictation`，错误文案同步调整；原有 loopback、外壳令牌、版本号、Content-Type 与语言校验保持不变。
  - `relay-magpie-artifacts-shell.ts` 新增通话自动听写链路：进入 `listening` 且未静音/未挂起时申请一次麦克风，循环用 `MediaRecorder` 分片录音，同时用 `AnalyserNode` 计算能量做简单端点检测（RMS 阈值 0.025、静音 900ms、单段最长 6 秒、无人声 8 秒重开）；只把人声片段发往 `/{api}/_api/dictation`，识别结果按顺序触发 `sendCallTurn` 走既有 HTTP `turn` 管线并播放回复语音，不并发抢话。
  - 抽取 `sendCallTurn(text, note)` 统一处理 `type`/`note` 与自动听写：取走挂起画面帧、切到 `thinking`、失败恢复 `listening`、普通话轮套用既有 `deliverCallReply`；`holdTurn`/`endTurn` 真正暂停与恢复采集，`mute`/静音按钮/挂断释放麦克风与录音器，`setLanguage` 同步更新后续听写语言；麦克风被拒或断开时标记 `micFailed` 并向前页发 `call-ev` 错误，不弹出阻塞对话框。
- **验证读数**：`relay-magpie-artifacts-dictation.test.ts`、`relay-magpie-artifacts-call.test.ts`、`relay-magpie-artifacts-dictation-runtime.test.ts`、`relay-magpie-artifacts-shell-tools.test.ts` 四文件 **11/11** 通过（新增 call-only 版本可调用听写端点用例）；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过；外壳脚本经 `new Function` 解析通过。
- **复用说明**：复用既有 `dictPickType`/`dictFetchPiece` 听写请求构造、`MediaRecorder` 录音、`handleCallRPC` 的 `mute`/`holdTurn`/`endTurn`/`setLanguage`、`deliverCallReply` 与 `emitCallEv`，只新增外壳内部 `callMic*` 状态机与统一 `sendCallTurn`，未新增后端接口或第二套听写端点。
- **边界说明**：这是 HTTP 管线语音输入，不是全双工实时 WebSocket（`/a/{ref}/_api/call/ws` 仍未实现）；端点检测是本地能量阈值而非服务端 VAD，嘈杂环境下可能误触发或切段；未在真实浏览器/真机做麦克风授权与语音链路截图验收，生产独立服务器尚未部署本批。

### 第 521 批（2026-12-25）：分享页跨分享只读查询（`reads` 能力 + 公开分享别名 + 只读事件流）

- **缺口与目标**：上游 Live sharing 允许分享页声明 `reads.sources`，对公开的其它分享做只读 `get`/`query` 并订阅变化；本仓此前 `reads` 只在原制品运行时可用，分享页配置里不转发该能力，`/api/shares/<id>/rt/_api/reads` 也会落入未知调用。
- **实现**：
  - `sharedPageRuntimeConfig` 新增只转发指向「公开分享（`access: 'anyone'`）」的 `reads.sources`：私有制品 id、受邀分享与非法地址别名直接过滤，不下发给页面。
  - `handleShareReadsPost`：先校验访客运行令牌与源分享访问权限，再解析别名指向的目标分享；目标必须仍是公开分享且其分享版本声明 `db`。`get`/`query` 复用 `artifactData` 读取目标分享自己的副本数据（`shareDataStoreScope`），按目标分享的 `db` 规则只读过滤；写入类操作一律 400 拒绝。
  - 读取身份固定为「拿到链接的匿名访客」（`shareDbViewer(target, '', '')`，id 为 `v-`），不复用当前访客 id，避免同一访客在别的分享 `data/users/<id>` 下的私有数据被交叉读出。
  - `serveShareReadsEvents` 挂到 `GET /api/shares/:shareId/rt/_api/reads/events`：订阅目标分享数据事件 + 2 秒版本轮询兜底，目标被删、取消公开或源分享取消访问时推送错误并结束。
  - 测试新增 `relay-magpie-artifacts-share-reads.test.ts`：公开别名转发、私有/受邀/非法别名过滤、只读 `get`/`query`、规则隐藏私有数据与访客自留数据、写入拒绝、错误令牌 403、目标改成受邀后 403。
- **验证读数**：新增测试 1/1 通过；`relay-magpie-artifacts-share-live.test.ts`（13/13）与 `relay-magpie-artifacts-reads.test.ts`（2/2）通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 `artifactReadsTargets` 解析声明、`artifactData` + `shareDataStoreScope` + `shareDbViewer` 做规则过滤与副本隔离、`subscribeArtifactEvents`/`readArtifactDataRev` 做事件流、`loadLiveShare`/`assertLiveShareAccess` 做访问控制；未新增存储或第二套数据通道，`SHARE_CAPABILITIES`（`ImportShared`）保持不变。
- **边界说明**：只支持公开（`anyone`）分享做目标，不支持受邀分享或私有制品；读取身份固定匿名 `v-`，不读取任何具体访客自己的 `data/users/*` 私有数据；尚未在真实浏览器里跑分享页的跨分享 `reads` 端到端与事件流截图验收，生产独立服务器尚未部署本批。

### 第 522 批（2026-12-25）：分享页 `sample: {shared: true}` 显式开放采样声明

- **缺口与目标**：上游分享页采样需要制品在能力里显式写 `sample: {shared: true}` 才向分享页转发；本仓此前只要声明了 `sample`，店主与可写角色就能看到，但只读访客无论是否显式 opt-in 都看不到，且未校验 `shared` 字段类型。
- **实现**：
  - `validateCapabilities` 增加 `sample.shared` 必须为布尔值的校验。
  - `sharedPageRuntimeConfig`：`sample.shared === true` 时把 `sample` 能力下发给所有访客（页面可据此展示 AI 入口）；未写 `shared: true` 时沿用旧口径只给店主与可写角色。接口侧 `handleShareSamplePost` 仍保持 interact 及以上角色门禁与 20 次/小时限流，不因配置下发而放宽。
  - `relay-magpie-artifacts-share-sample.test.ts` 新增用例：普通 `sample` 对只读访客不下发；`sample: {shared:true}` 下发给只读访客但直接调用仍 403，切成 interact 后可正常调用。
- **验证读数**：`relay-magpie-artifacts-share-sample.test.ts`（3/3）与 `relay-magpie-artifacts-share-reads.test.ts`（1/1）通过；隔离 TypeScript `[api] TOTAL_DIAGS 53 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `sharedPageRuntimeConfig` 能力下发逻辑、`handleShareSamplePost` 角色门禁与限流、`sample` 能力校验入口；未新增接口或第二套采样实现。
- **边界说明**：`shared:true` 只影响页面配置是否看到 `sample` 能力，不会给只读访客调用权限；未做真实浏览器分享页采样交互截图验收，生产独立服务器尚未部署本批。

### 第 523 批（2026-12-25）：分享包离线捆绑 `/a/_libs/*` 资源与路径深度相对改写

- **缺口与目标**：上游分享包会把页面实际引用的 `/a/_libs/*` 离线库（含 `fonts.css` → `*.woff2` 这类传递引用）一并打进 `_libs/*`，并按文件所在目录深度改写成相对路径；本仓此前 `readShareBundle` 只打包页面文件与资产，导入后的页面仍依赖宿主的全局 `/a/_libs/`。
- **实现**：
  - `relay-magpie-artifacts-share.ts` 新增 `shareLibRefs`/`shareTextContent`/`rewriteShareLibRefs`：从页面文本文件扫描 `/a/_libs/<name>` 引用，队列式传递扫描 CSS/JS 库内容（最多 64 个库），经 `readArtifactLib(name, ARTIFACT_LIBS_PATH, false, env)` 读取自带库内容（`mine=false`，不泄露本机覆盖文件）。
  - 打包时把库作为 `_libs/<name>` 文件加入 bundle；原页面文件与 `_libs/*` 文件内的 `/a/_libs/x` 引用按包内目录深度改写为相对路径（根目录 `_libs/x`、子目录 `../_libs/x`），导入后直接从制品自己的 `_libs/` 加载，不依赖宿主全局库。
  - 缺失的库引用跳过不影响打包；打包总量仍受 32MB 分享上限约束。
  - 新增 `relay-magpie-artifacts-share-offline-libs.test.ts`：验证根页面、子页面、子样式相对改写、`fonts.css` 传递带入 3 个 woff2、缺失库跳过，以及 `importSharedArtifact` 后导入制品文件清单包含 `_libs/*`。
- **验证读数**：新增测试 1/1 通过；`relay-magpie-artifacts-share.test.ts` 11/11 通过（既有分享/打包/导入/限流不回归）；隔离 TypeScript `[api] TOTAL_DIAGS 54 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 `readArtifactLib`、`cleanArtifactLibName`、`importSharedArtifact` 与既有 share bundle/import 流程；未新建库存储、未新增第二套分享接口。
- **边界说明**：只扫描字面 `/a/_libs/<name>` 文本引用，运行时动态拼接的库名无法在打包期自动带入；未在真实浏览器对导入后的离线库页面做渲染截图验收，生产独立服务器尚未部署本批。

### 第 524 批（2026-12-25）：分享包预编译 `.jsx`/`.tsx`/`.ts` 辅助脚本

- **缺口与目标**：上游分享包在上传前把页面引用的 `.jsx/.tsx/.ts` 辅助脚本预编译成普通 JavaScript；本仓分享包此前只原样打包源码，导入后的下游服务需要自己再编译，离线包并非真正自包含。
- **实现**：
  - `relay-magpie-artifacts-share.ts` 接入既有 `compileArtifactScript`/`isCompilableArtifactScript`/`isTextScriptBuffer`/`ARTIFACT_SCRIPT_MAX_SOURCE`，`readShareBundle` 打包每个受支持脚本时按页面路由同一套 Sucrase 配置（`jsx: transform`、`React.createElement`、`es2020`）预编译，再对编译产物做 `/a/_libs/` 相对路径改写；超 2 MiB 或编译失败时保留原文件不阻断打包。
  - `shareTextContent` 文本扩展名补上 `jsx`/`ts`/`tsx`，让这些文件也参与离线库引用扫描与相对改写。
  - 新增用例：`app.tsx` 经打包后不再含 TypeScript 类型标注与 JSX 标签，产出 `React.createElement("div"` 与 `id: "counter"`。
- **验证读数**：`relay-magpie-artifacts-share-offline-libs.test.ts` 2/2 通过；`relay-magpie-artifacts-share.test.ts` 11/11 通过；隔离 TypeScript `[api] TOTAL_DIAGS 54 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用 `compileArtifactScript`（与 `/a/<ref>/`、`/s/<id>/` 页面路由同一编译实现）和分享包既有文件收集/改写流程；未新增第二套 JSX 编译器或接口。
- **边界说明**：仅预编译受支持的 `.jsx/.tsx/.ts`，包内仍保留原扩展名路径（HTML 引用无需改写）；编译失败文件保留原样，和在线分享页一样在访问时再报错；未做真实浏览器渲染截图验收，生产独立服务器尚未部署本批。

### 第 525 批（2026-12-25）：endpoints 按 OpenAPI `requestBody` schema 校验 JSON 请求体

- **缺口与目标**：上游 endpoints 会在执行处理器前按 OpenAPI `requestBody` 的 JSON schema 校验请求体；本仓此前只校验 method/path 是否声明，任何 JSON 请求体都会直接交给端点脚本，缺少字段、类型不对或多了未知字段都要脚本自己兜底。上游共享 `rt/endpoints` 也复用同一套校验。
- **实现**：
  - `relay-magpie-artifacts-endpoints-config.ts`：`EndpointsConfig` 保留 `components` 并在发布校验中要求其为对象；`matchEndpointPath` 额外返回命中的操作对象；新增通用 `validateEndpointRequestBody`，支持 `$ref` 指向 `#/components/...`、`required`、`type`、`nullable`、`enum`/`const`、`allOf`/`anyOf`/`oneOf`/`not`、字符串长度/正则、数值上下界/`multipleOf`、数组 `items`/`prefixItems`/长度/`uniqueItems`、对象 `properties`/`required`/`additionalProperties`/属性数量，覆盖 `application/json` 与 `application/*+json`，`requestBody.required: true` 时缺请求体直接拒绝。
  - `relay-magpie-artifacts-endpoints.ts`：`invokeArtifactEndpoint` 在命中路由后、读取并执行处理器脚本前调用校验，失败抛 `ArtifactRuntimeError('invalid_request', 字段级错误, 400)`；本地 `/a/<id>/_api/endpoints`、MCP `artifact_endpoints` 的 `call_endpoint` 与分享页 `rt/endpoints` 都走这条入口，无需各写一套。
  - `relay-magpie-artifacts-endpoints.test.ts` 新增用例：`$ref` 引用的新增用户 schema 校验必填字段、未知字段、整数下限、`oneOf` 联系方式和数组唯一性，可选请求体的 `allOf` schema 正常放行缺失请求体，非法请求返回 400 `invalid_request` 且错误信息指明字段路径。
- **验证读数**：`relay-magpie-artifacts-endpoints.test.ts` 6/6 通过；隔离 TypeScript `[api] TOTAL_DIAGS 55 MY_DIAGS 0`；Prettier 通过。
- **复用说明**：复用既有 `matchEndpointPath`/端点声明校验、`invokeArtifactEndpoint` 单一执行入口和本地/分享/MCP 三条调用链；未新增接口或第二套端点执行器。
- **边界说明**：只校验 `application/json` 与 `application/*+json` 的 `requestBody` schema，表单/二进制请求体不按 JSON schema 校验；外部 `$ref`、`format` 语义校验（如邮箱格式）与循环 `$ref` 不做拒绝；未做真实浏览器页面调用验收，生产独立服务器尚未部署本批。

### 第 526 批（2026-12-25）：通话 WebSocket 管线 `/a/{ref}/_api/call/ws` 与页面外壳接入

- **缺口与目标**：上游通话页面的语音走一条 WebSocket 管线（麦克风 PCM 字节流上行、语音活动切句、识别后进入制品模型回合、回复文本与音频回推、可打断/持麦/收麦/类型输入）；本仓此前只有 HTTP 回合接口，页面外壳靠 MediaRecorder 加轮询式 HTTP 听写，缺少长连接实时管线。
- **实现**：
  - 新增 `relay-magpie-artifacts-call-ws.ts`：导出 `attachArtifactCallSocket`/`resetArtifactCallSockets`/`CallWsSocket`/`CallWsRequest`。复用 `verifyArtifactShellToken`、`readArtifactMeta`、`startCall/attachCall/turnCall/endCall/configCall/holdTurnCall/endTurnCall/toolResultCall` 与 `transcribeWithGemini`。一条通话只允许一条语音 socket（重复 `start`/`attach` 得 `busy` + 4409）；坏令牌 `error` + 4403，无产物 4404；产物被删 close 4001，满 1 小时 close 4001。令牌从 query `t` 或 `x-magpie-token` 头取，版本需声明 `call` 能力；调用方必须来自回环地址（与 HTTP 通话入口一致）。
  - 协议：`start`/`attach` 建连回 `started`/`attached`（`canShare`/`mode:'pipeline'`/`micRate:24000`），`ping`/`pong`，`share`/`frame`（缓存 `pendingFrame` 回 `frame-ack`，上限 8 MiB），`config`/`config-ok`，`holdTurn`/`endTurn`/`interrupt`/`cancel`/`bargeIn`/`commit`/`type`/`text`/`note`/`toolResult`/`end`；未知 type 回 `invalid_argument`。二进制帧按 24 kHz 单声道 PCM16LE 处理，20ms 帧能量 VAD（预录 6 帧、静音 600ms、单段最长 6s、缓存上限 1 MiB），`commit` 立即切句；切句前校验听写能力，包 44 字节 RIFF/WAVE 头后送 `transcribeWithGemini`（默认 `RELAY_MAGPIE_DICTATION_MODEL` 或 `gemini-transcribe-1`），再把识别文本交给 `turnCall`，事件顺序为 `state thinking` → `user` → `tool` → `replyText`/`reply` → `audio` → `state`（有工具调用为 thinking、有音频为 speaking，否则 listening）。回合队列串行化，避免并发语音段互相踩话。
  - 鉴权期间早到的 socket 消息先入队，初始化完成后冲刷，避免丢首句；socket 断开只解除绑定不结束通话，可重新 `attach` 或继续 HTTP 打字；服务关闭/页面插件关闭时清理。
  - `relay-magpie-artifacts-call.ts` 新增 `artifactCallInfo(artifactId, callId)` 查询通话语言/语音/语速/是否可分享（校验 callId 归属该产物）。
  - `routes/magpie-artifacts-page.ts` 在 `_api/live` 旁注册 `/a/:ref/_api/call/ws`；页面外壳 `relay-magpie-artifacts-shell.ts` 接入 WebSocket 采集与事件处理（401 音频采集、重采样到 24k PCM16、发送二进制帧与 JSON 控制消息），连接失败/超时/异常断开自动回退原有 MediaRecorder + HTTP 听写链路，并保留 `call-ev switch` 提示。
- **验证读数**：新增 `relay-magpie-artifacts-call-ws.test.ts` 1/1 通过（鉴权拒绝、双连接 busy、share/frame-ack、PCM 语音加 commit 与静音尾帧自动切句、识别音频头/采样率/语言、模型回复回推、打断/持麦/收麦/配置/打字/工具结果/结束、结束后 attach 得 ended）；`relay-magpie-artifacts-call.test.ts` 3/3 通过；`relay-magpie-own-mcp.test.ts` 5/5 通过；隔离 TypeScript `[api] TOTAL_DIAGS 65 MY_DIAGS 0`。
- **复用说明**：复用既有通话服务与 HTTP 通话控制器、页面外壳外壳令牌、Gemini 免费听写和模型转发链路；未新增第二套通话状态机、听写服务或 WebSocket 框架。
- **边界说明**：`mode:'pipeline'` 为本地零付费管线（能量 VAD + 听写模型 + 文本模型 + 已有语音合成），不是上游 Realtime 语音模型；未做真实浏览器/真机通话页面截图验收，生产独立服务器尚未部署本批。

### 第 527 批（2026-12-25）：MCP 工具 `artifact_repl` 与只读 DOM 沙箱会话池

- **缺口与目标**：上游提供一个非始终加载的 `artifact_repl` MCP 工具，让智能体在已发布制品页面里执行表达式、查询元素、点击、输入、查看状态和关闭会话，背后有最多 4 个会话、5 分钟闲置关闭、版本升级/`reset:true` 失效的浏览器池。本仓 API 进程装有 `browser-ban.ts` 硬闸（禁止自起 Chromium/Playwright/Puppeteer），不能走浏览器进程路线，需要在不新增付费和新浏览器进程的前提下补齐同一个工具面。
- **实现**：
  - 新增 `relay-magpie-artifacts-repl.ts`：用项目已有的直接依赖 `cheerio` 解析 HTML/DOM，加 `node:vm` 隔离上下文执行页面脚本，实现 `eval`/`query`/`click`/`type`/`state`/`close` 六个操作。页面脚本支持内联与外链（仅制品本地文件）、事件监听与内联 `on*` 处理器、`DOMContentLoaded`/`load`、表单值/勾选/单选组、`classList`/`dataset`/`style`、`querySelector(All)`/`getElementById`/`closest`/`matches`、节点增删改与 `innerHTML`/`outerHTML` 解析、`localStorage`/`sessionStorage`、`console` 捕获、`setTimeout`/`setInterval`/`requestAnimationFrame`（关闭时清理）、`fetch` 仅允许同源制品本地只读文件（写方法/外部域名/`_api` 一律拒绝）、Canvas 2D/ResizeObserver/IntersectionObserver 最小桩、`window.claude.use` 的 `db`（只读走 `artifactData get/list`）、`user`/`self`/`permissions`/`trace` 最小只读适配。ES module 的 import/export 不执行并记入 `errors`，不伪装支持。
  - 有界会话池：`sessions` 全局最多 4 个（启动占位也计入，先占位防并发超限），按最久未用淘汰；5 分钟闲置自动关闭（定时器 `unref`）；`version` 变化或 `reset:true` 立即关闭该产物旧会话；每个操作刷新活跃时间；`closeAllArtifactReplSessions` 已接入页面路由插件 `onClose`；执行上下文禁用字符串代码生成（`codeGeneration.strings:false`），脚本与求值带超时（默认 3 秒、上限 10 秒、Promise 结算同限）。
  - `relay-magpie-artifacts-mcp.ts`：`ARTIFACTS_MCP_TOOLS` 注册 `artifact_repl`（参数 `id`/`op`/`expression`/`selector`/`text`/`version`/`session`/`reset`/`limit`/`timeout_ms` 等），`callArtifactsMcpTool` 分派到 `runArtifactReplTool`，工具指南补充一条说明；`relay-magpie-own-mcp.test.ts` 的工具清单断言同步更新。
  - 新增 `relay-magpie-artifacts-repl.test.ts` 5 个用例：脚本求值/异步 Promise/查询/点击/输入/状态/关闭、本地外链脚本与模块脚本错误记录、4 会话上限淘汰与版本/重置失效、只读 db 读取成功且写请求 403 与外部域名被拒、MCP 工具清单及调用分派。
- **验证读数**：`relay-magpie-artifacts-repl.test.ts` 5/5 通过；`relay-magpie-own-mcp.test.ts` 5/5 通过；隔离 TypeScript `[api] TOTAL_DIAGS 65 MY_DIAGS 0`。
- **复用说明**：复用制品读取 `readArtifact`/`readArtifactMeta`、只读数据查询 `artifactData`、MCP 工具注册/分派与归一化链路、既有 `cheerio` 依赖；未新增 npm 依赖、未新增浏览器进程、未新增第二套 MCP 路由或数据存储。
- **边界说明**：这是无浏览器内核的轻量 DOM 沙箱，没有真实 CSS 布局、像素渲染、WebGL、真实网络、真实裁剪/点击坐标；模块 import/export 页面只记录错误；`vm` 上下文不是针对恶意artifact代码的强安全边界（该工具仅对持有完整网关密钥的回环 MCP 调用方开放，与发布制品同一信任级别）；未做真实浏览器页面操作截图验收，生产独立服务器尚未部署本批。

### 第 528 批（2026-12-25）：公开分享页与分享页实时 WebSocket 接入生产边缘

- **缺口与目标**：生产边缘 `deploy/win/ihui-local-edge.mjs` 此前只把 `/api/*` 与 `/ws*` 直送 API，`/s/<shareId>` 页面和分享页实时 WebSocket `/api/shares/<id>/rt/_api/live` 都会落到 Next，导致公开分享链接返回 Next 404；同时生产分享站点配置为 `http://127.0.0.1:8842`，生成的分享链接无法公网访问。目标是只把公开分享页与分享实时升级接入 API，继续不公开无访问门禁的 `/a/`。
- **实现**：
  - `deploy/win/ihui-local-edge.mjs` 新增 `artifactShareApiPortFor(url)`：`/s`、`/s/*`、`/api/shares/<任意 id>/rt/_api/live` 返回 `API_PORT`（忽略查询串），其余返回 `null`；`upstreamPortFor(url)` 在 `/ws*` 判定之后调用它，让 HTTP 与 WebSocket 升级都直连已切换的活跃 API 端口。
  - HTTP 主处理在 `isDirectApiRequest(req)` 之后、登录缓存/匿名 404 缓存之前新增分享路由直送分支，避免匿名 404 缓存拦截首次访问；`/a/` 仍只允许本机回环访问。
  - 新增 `scripts/tests/edge-artifact-share-routes.test.mjs` 两条测试：提取实际 `artifactShareApiPortFor` 验证 `/s/...`、`/api/shares/.../rt/_api/live` 命中 API 端口、`/a/...` 返回 `null`，并断言 `upstreamPortFor` 与 HTTP 主分支已接线且早于匿名 404 缓存。
- **验证读数**：`node --check` 通过；新增测试 2/2 通过；Prettier 通过；隔离快照提交并以双远端合并提交 `d9806625fc362852db85114987f58c456917200f` 推送 origin 与 gitee（现已包含在生产 HEAD `363de7f17a23fef54f610b5a189a1474112e8aef`）。
- **复用说明**：复用边缘既有 `proxyToUpstream`/`upstreamPortFor` 路由与蓝绿活跃端口，未新增第二套反代、未新增公开 `/a/` 入口。
- **边界说明**：`/a/` 仍不公开；分享页的访问控制由 API 的分享令牌与访客令牌继续把关。
- **生产验收（2026-12-25 04:45）**：生产部署窗口 04:41:56 收口 `WINDOW 收口 success settle=15m head=0f89d60fdb`，生产边缘进程于 04:41:58/04:42:02 重启加载新脚本；生产分享站点已设为 `https://www.aizhs.top`。临时发布测试制品「公开分享验收页」并创建测试分享链接后：公网 `https://www.aizhs.top/s/KNoMI2ImygBrlDBtVu30Pw/`（apex 308 跳 www 后）返回 200、278779 字节、标题「公开分享验收页」、包含「公开页面已加载」且不再包含「页面未找到/404」；真实豆包内置浏览器打开该链接，AX 与截图显示标题、说明、计数区正确渲染，点击「增加计数」后计数变 `1`、提示「已点击 1 次」；公网 WebSocket 升级 `wss://www.aizhs.top/api/shares/KNoMI2ImygBrlDBtVu30Pw/rt/_api/live` 收到 API 协议响应 `{"t":"error","code":"not_granted","message":"invalid visitor token"}` 并以 4403 关闭，证明升级已到达 API 而非 Next；同制品 `/a/<id>/` 公网返回 404，确认未公开私有制品入口。验收后测试分享已撤销（200）且测试制品已删除（200），旧链接现返回 404；生产分享站点配置保留为 `https://www.aizhs.top`。

### 生产验收补记（2026-12-25，第 526–528 批）

- **第 526/527 批生产验收**：生产活跃 API 上复跑 `prod-accept-526.mts`：MCP `tools/list` 返回 13 个工具且包含 `artifact_repl`；`artifact_repl` 的 `state`/`type`/`click`/`eval`/`close` 操作得到「你好，李总！」与计数 `1`；制品页面 HTTP 200；通话 WebSocket 返回 `ws_ok=true`、`mode="pipeline"`、callId `call_50813666fde7c272e670c3b4`；真实豆包内置浏览器打开生产验收台 v2 页面并点击「发起语音通话」后底部出现 `Voice call / Mute / Hang up` 通话条（两张截图已交付）。
- **边界与遗留说明**：第 527 批的 `artifact_repl` 仍是轻量 DOM 沙箱（非真实浏览器内核），无 CSS 布局/像素渲染/WebGL；以上生产验收均在独立生产服务器上完成，未把公网域名指向开发机。

### 第 529 批（2026-12-25）：motion 起始模板（第 8 个内置类型）

- **缺口与目标**：上游内置 8 种制品类型（docs / slides / motion / design / sheets / data / whiteboard / 3d），我们此前只有 7 种，缺 `motion`（Motion Studio，动画演示页）的起始模板与类型注册。目标是补齐 motion 类型、模板文件、MCP 工具描述与测试。
- **实现**：
  - `relay-magpie-artifacts-types.ts`：在 slides 与 design 之间注册 motion（id `motion`，name `Motion Studio`，icon `film`，capabilities `{db:{},comments:{},downloads:{}}`，offlineLibs `['/a/_libs/fonts.css']`，templateFile `templates/motion.html`，designNotes 按上游原文）；类型清单与获取说明注释由 7 种改为 8 种。
  - 新增 `relay-magpie-artifacts-types/templates/motion.html`（取自上游 `internal/artifact/templates/motion.html`，15206 字节，含 `{{TITLE}}` 与 fonts.css 离线样式引用）。
  - `relay-magpie-artifacts-mcp.ts`：两处类型清单补 motion（publish_artifact 的 Starter template 列表与未知类型提示串）。
  - `relay-magpie-artifacts-types.test.ts`：8 个断言、顺序、错误串同步更新，并新增 motion 断言与 `createFromType('motion')` 断言；顺手修正既有 `relay-magpie-artifacts-mcp.test.ts` 的工具清单断言（补第 527 批新增的 `artifact_repl`，12→13），该断言在 HEAD 上此前为失败状态。
- **验证读数**：`relay-magpie-artifacts-types.test.ts` 4/4 通过；`relay-magpie-artifacts-mcp.test.ts` 10/10 通过；Prettier 通过；改动文件内 TypeScript 诊断 0 条。
- **复用说明**：复用既有 `BUILTIN_TYPES` 注册表、模板渲染与类型指南链路，未新增第二套模板系统；模板沿用上游 MIT 许可（仓库已有 `LICENSE.txt` 保留声明）。
- **边界说明**：本批只补 motion 的起始模板与类型注册，不新增服务端动画渲染管线。

### 第 530 批（2026-12-25）：通话 30 分钟时限 + onClosing 预警 + time_limit

- **缺口与目标**：上游 `callMaxDuration=30min`、`callClosingLead=60s`，开始通话时返回 `maxDurationMs`/`closingLeadMs`，临近结束时向页面发一次预警（runtime 映射为 `onClosing`），到时发 `error time_limit` 并以 4001 关闭会话。我们此前只有 1 小时硬上限且直接断开，没有预警与协议错误。目标是补齐时限状态机、WebSocket 计时器与外壳事件转发。
- **实现**：
  - `relay-magpie-artifacts-call.ts`：导出 `CALL_MAX_DURATION_MS`（30 分钟）、`CALL_CLOSING_LEAD_MS`（60 秒）、`CallClosingState` 与 `callClosingState(createdAt, nowMs, closingSent)`（已到期→`expired` 且不预警；剩余 >0 且 ≤ 预警提前量且未发过→`warn`；其余返回剩余时间）；`artifactCallInfo` 返回增加 `createdAt`；`startCall` 返回增加 `maxDurationMs` 与 `closingLeadMs`。
  - `relay-magpie-artifacts-call-ws.ts`：去掉原有 `CALL_WS_MAX_MS` 与 “hour limit” 直接关闭逻辑，改用上述常量与状态机；新增 `callDeadlineTickMs()`（读环境变量 `MAGPIE_CALL_DEADLINE_TICK_MS`，≥5 毫秒生效，默认与封顶 60 秒）；新增 `closingSent` 与递归 `setTimeout` 的 `armCallDeadline()`：到期发 `{type:'error',code:'time_limit',message:'call reached its time limit'}` 并结束通话、清理资源、`socket.close(4001,'call time limit')`；预警只发一次 `{type:'closing',reason:'time_limit',remainingMs}`；其余按剩余时间重排；`ensureCallSocket` 挂载计时器。
  - `relay-magpie-artifacts-shell.ts`：`callWsHandle` 新增 `closing` 分支，转发为 `{type:'closing',reason,remainingMs}`（runtime 已有 closing→onClosing 映射）。
  - `tests/relay-magpie-artifacts-call.test.ts`：断言开始通话返回 `maxDurationMs`/`closingLeadMs`，新增 `callClosingState` 时限状态机用例；`tests/relay-magpie-artifacts-call-ws.test.ts`：新增 WebSocket 端到端用例（把计时 tick 设为 20 毫秒并拨快 `Date.now`：29 分 30 秒时只收到一次 `closing`；30 分 1 秒时收到 `time_limit` 并以 4001 关闭，再次连接得到 ended）。
- **验证读数**：`relay-magpie-artifacts-call.test.ts` 与 `relay-magpie-artifacts-call-ws.test.ts` 共 6/6 通过；Prettier 通过；改动文件内 TypeScript 诊断 0 条。
- **复用说明**：复用既有通话状态机、WebSocket 连接管理、外壳事件桥与页面运行时已有的 `onClosing` 映射，未新增第二套计时器或另一条 WebSocket 通道。
- **边界说明**：本批只落服务端时限与预警协议，真实浏览器语音通话条的限时体验尚未做生产验收。

### 第 531 批（2026-12-25）：端点计划上次运行文件 endpoint_schedules_last.json

- **缺口与目标**：上游把调度上次运行时间单独存为 `endpoint_schedules_last.json`，与最多 50 条运行日志分离；要求 last/日志读不出或 last 损坏时进入等待而不是每个扫描周期重跑、制品删除后不重建目录、分享导入丢弃 schedules。目标是补齐这套语义与测试。
- **实现**：
  - `relay-magpie-artifacts-endpoints.ts`：新增 `ENDPOINT_SCHEDULE_LAST_FILE`、`EndpointScheduleLastUnreadable`、`scheduleLastChain`；`readEndpointScheduleLogsStrict`（日志不存在→空，其它读取错误抛出，坏 JSON→空）；`writeEndpointScheduleFile`（先确认 `meta.json` 存在再写临时文件并改名，失败清理临时文件）；`appendEndpointScheduleLog` 改用该写入器并吞掉写失败；`readEndpointScheduleLast`（无 last 文件时回落取日志里的最大 `ranAt`；文件存在但读不出/坏 JSON/值非法→抛不可读）；`markEndpointScheduleRun`（串行链写 last，不可读时从空开始，支持按已声明计划名过滤）；`runEndpointSchedule` 开跑前先写 last（可传入 `nowMs` 供调度复用）；`runDueEndpointSchedules` 跳过已归档制品、按 last 判断间隔，last 不可读时把所有已声明计划重置为当前时间并本轮等待，其它读错或写失败则跳过/停止该制品的计划，单个失败不影响其它制品；上次记录在未来（时钟回拨）时不压住计划。
  - `tests/relay-magpie-artifacts-endpoints.test.ts`：新增三条用例（每日+每分钟计划写满 50 条日志把日计划挤出日志后仍按 last 等待，时钟回拨不压制；last 为目录/坏 JSON 时等待并在下个间隔恢复；日志读不出跳过；已删除制品不重建目录且写记录失败）。
  - 分享包：`SHARE_CAPABILITIES` 白名单只含 db/user/room/comments/assets，`capabilities.endpoints`（含 schedules）不进分享包，导入分享丢弃 schedules 的语义天然满足。
- **验证读数**：`relay-magpie-artifacts-endpoints.test.ts` 9/9 通过；Prettier 通过；改动文件内 TypeScript 诊断 0 条。
- **复用说明**：复用既有端点计划扫描、端点调用、日志读写与分享能力白名单链路，未新增第二套调度器或新的存储目录。
- **边界说明**：本批只落地本地文件语义与单元测试，未在生产调度周期上做长时观察验收。

### 第 532 批（2026-12-25）：ui.comment.set({avoid}) → popupAt 与外壳悬浮提示避让

- **缺口与目标**：上游 `ui.comment.set({avoid})` 会把评论弹层要避开的页面元素矩形上报给外壳（`popupAt`），由外壳在放置评论/提示时避开该区域。我们此前 `ui.comment.set` 只更新评论字段，没有 `avoid`/`popupAt` 协议，外壳也没有避让逻辑。目标是补齐运行时矩形换算与外壳避让。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：`makeUIControl` 的 `set` 中新增 `comment` 类型的 `avoid` 处理：`avoid === null` 时置 `popupAt = null`；传入 `Element` 时取 `getBoundingClientRect()`，将 `x/y/width/height` 取整并夹到不小于 0 存入 `msg.popupAt`；其他控件类型不会带 `popupAt`。
  - `relay-magpie-artifacts-shell.ts`：新增 `uiAvoidRect`；`handleUIAction` 的 comment 分支优先处理 `d.popupAt`（对象时用 `frame.getBoundingClientRect()` 把页面坐标平移为窗口坐标 `{left,top,right,bottom}`，否则清空）；新增 `applyUIAvoid(left, top, hw, hh, vw, vh)` 做 8px 间距的冲突检测，优先放在避让区下方、上方、右侧、左侧；`showPinHover` 在视口边界夹取后调用 `applyUIAvoid` 调整位置；`frame` 每次 `load` 重置 `uiAvoidRect`。
  - `tests/relay-magpie-artifacts-uicontrol.test.ts`：运行时测试夹具补 `getBoundingClientRect()` 与 `Element`；新增断言覆盖合法矩形取整（10.4/20.6/100.2/30.5 → 10/21/100/31）、负值/负宽归零（含最小高度 8）、`avoid:null` → `popupAt:null`、非 comment 控件不产生 `popupAt`，以及外壳脚本包含 `uiAvoidRect`/`applyUIAvoid` 接线。
- **验证读数**：`relay-magpie-artifacts-uicontrol.test.ts` 3/3 通过；`relay-magpie-artifacts-runtime.test.ts` 12/12 通过；`relay-magpie-artifacts-share-live.test.ts` 14/14 通过；Prettier 通过。
- **复用说明**：复用既有 `makeUIControl` 的 `set` 消息链路、`handleUIAction` 评论动作分支、`showPinHover` 悬浮提示定位与 `frame` 加载生命周期，未新增第二套评论浮层定位器。
- **边界说明**：外壳评论面板本身是右侧停靠栏而非浮在页面上的弹层，`popupAt` 在本仓实际作用于页脚悬浮 pin 提示条的避让；尚未做真实浏览器页面内 `avoid` 交互截图验收，也未部署生产。

### 第 533 批（2026-12-25）：分享页 `user.search(q,{familiar})` 与服务端 `/api/shares/<id>/rt/search`

- **缺口与目标**：上游分享页运行时 `user.search(query,{familiar})` 会调用 `POST {api}/search` 按姓名搜索可见用户，并严格限制可见范围：只含店主、调用者本人；仅当调用者是店主或已获授权者时才列出 ACL 内已获授权的人；绝不返回只申请未批准的人，也不返回仅按邮箱邀请的地址；同时受 `caps.user` 的 `profile` 作用域、共享页开关与 100 码点查询上限约束。我们此前 `user.search` 是恒返回空数组的占位桩，分享配置也没有 `caps.user`，服务端没有该路由。目标是补齐协议与权限边界。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：新增 `userPalette`/`userColorOf`/`userAvatar` 与 `sharedSearchUser`；`user.search(query, opts)` 先校验 `C.caps.user` 含 `profile` 作用域、`Array.from(query).length <= 100`、`C.shared` 为真，再向 `C.api + "/search"` 发送 `{t,query,familiar}`，解析 `users` 并映射为冻结的 profile（含 id/name/avatarUrl/color/email/isMe/guest/roles）；请求失败或响应非 2xx 返回空数组。
  - `relay-magpie-artifacts-share-live.ts`：`sharedPageRuntimeConfig` 的 `caps` 始终带 `user: { scopes: ['profile'] }`（其余能力仍按制品声明与角色裁剪）；新增导出 `searchShareUsers(share, visitorId, query)` 与 `handleShareSearchPost`：先校验访客运行令牌、分享存在与访问权（`assertLiveShareAccess`），再返回 `{users:[{id,name,guest}]}`。结果先放店主（id `owner`，名 `Owner`），再放调用者（id 沿用 `shareRuntimeViewerId`，名取访问申请名或 ACL 标签），仅当调用者为店主或 `shareAclRole` 非空时追加 ACL 中合法访客项（id 仍用 `v-<visitor>`），跳过邮箱形式 subject/label，跳过仅申请未批准者；查询按 id/姓名做小写包含匹配，空查询返回全部可见项；超 100 码点返回空。
  - `apps/api/src/routes/magpie-artifacts-share.ts`：注册 `POST /api/shares/:shareId/rt/search`（8KB 请求体上限）。
  - 测试：`tests/relay-magpie-artifacts-runtime.test.ts` 新增 `user.search` 用例（发往 `/search`、familiar 透传、非字符串按空串、101 码点不发请求、非共享/缺 profile 作用域/服务 503 返回空数组）；`tests/relay-magpie-artifacts-share-live.test.ts` 新增端到端用例（邀请制分享下店主看到 owner+已授权访客、被授权访客按 `BOB` 只查到本人并拿到可见名单、未批准申请人与邮箱邀请地址不出现、配置含 `caps.user`、超长查询返回空、坏令牌 403），并更新“未声明 db 的分享 caps 为空”的旧断言为仅含 `user.profile`。
- **验证读数**：`relay-magpie-artifacts-runtime.test.ts` 12/12 通过；`relay-magpie-artifacts-uicontrol.test.ts` 3/3 通过；`relay-magpie-artifacts-share-live.test.ts` 14/14 通过；`relay-magpie-artifacts-share.test.ts` 11/11 通过；`relay-magpie-artifacts-share-shell.test.ts` 1/1 通过；Prettier 通过。
- **复用说明**：复用既有分享运行令牌校验、`assertLiveShareAccess`/`shareAclRole`/`shareRuntimeViewerId`、分享访问申请与 ACL 数据结构、运行时 `fetch` 与冻结 profile 形态，未新增第二套分享用户存储或第二套权限判断。
- **边界说明**：自托管没有上游的全局用户目录，`familiar` 仅按协议接收不改变结果集；店主显示名固定 `Owner`、店主 agent 未作为独立用户；直接邀请的访客若无姓名则返回空姓名；被授权访客的 `guest` 按是否已验证邮箱判定；截至本批只完成本地单元/接口测试，尚未部署生产做真实浏览器验收。

### 第 534 批（2026-12-25）：`embed.picture()` 懒加载预览与完整 `embed.render()` 句柄

- **缺口与目标**：上游 `embed` 能力除基础 `render` 外，还提供 `embed.picture(el, linkOrId)`：在宿主元素 shadow root 内放一个 `sandbox="allow-scripts"`、`inert`、`pointer-events:none` 的预览 iframe，用 `IntersectionObserver`（`rootMargin:200px`）按可见性挂载/摘除并最多保留 12 个屏外 iframe；同时 `embed.render` 句柄完整支持 `hello → init` 握手、父子 `input`/`takes` 传递、`onMessage` 先到消息缓冲（最多 64 条）、`onKey`、`zooms/zoom/pan/drag` 手势桥接、`chip` 角标、`__frame_embed_status` 状态同步、同 `ref@version` 复用 iframe、以及最多 16 个活跃 iframe 的池化停放（超限置 `fallback/over_cap`）。我们此前 `embedRender` 只有基础挂载、`takes/chip/zooms` 是空桩、没有 `picture`、也没有子页面接收 `init/input/takes` 与上报按键/滚轮。目标是按上游行为补齐整套 embed 协议。
- **实现**：
  - `relay-magpie-artifacts-runtime.ts`：重写 embed 区块。新增 `embedRefRe` 支持 26/16 位 id 并剥离 `#`/`?`；新增 `embedChildInput`/`embedChildTakes` 父窗口消息监听（`__frame_embed_init`、`__frame_embed_input`、`__frame_embed_takes`）以及子页面向父窗口发送 `__frame_embed_hello` 与 `keydown`（Escape/Ctrl/Cmd → `__frame_embed_key`）、`wheel`（`takes.scrolls` 或 Ctrl → `__frame_embed_pan`/`__frame_embed_zoom`）；新增 `EMBED_MAX_LIVE=16` 的 `embedLivePool` 与 `embedPoolAdd`/`embedPoolRemove`，超限时调用最早句柄的 `park()` 摘掉 iframe 并置 `fallback/over_cap`；新增 `embedEnsurePicIO`（`IntersectionObserver` 200px、屏外最多 12 个）与 `embedPicture`（参数与循环嵌入校验、独立 shadow root、固定预览样式、`sandbox="allow-scripts"`+`inert`+`no-referrer`、`name` 带 `__magpie_embed_picture`、`#picture_<id>` 地址、`remove()` 清理）；`embedRender` 补齐 `extractTarget`/`extractInput`、`sendTakes`/`sendInput`、`onWinMsg`（hello/init、emit 缓冲 64、child.height、key、zoom/pan 合成 `WheelEvent` 与回调、drag、status 四态及 blocked 高度归零）、`renderChip`（安全 href 校验、绝对定位胶囊、host static 时置 relative）、同 `refKey` live 复用只发 `__frame_embed_input`、iframe `name` 透传 `__magpie_embed_input`、`update`/`remove` 与 `onStatus` 错误异步上报；`embed` 对象暴露 `picture` 并保留原 `list/input/onInput/fit/emit`。
  - `tests/relay-magpie-artifacts-embed.test.ts`：测试夹具扩展为带 shadow root、append/replace/remove、事件、`WheelEvent` 与 `IntersectionObserver` 的模拟 DOM；既有用例补 `__frame_embed_hello` 首条消息断言；新增 4 条用例覆盖完整 render 句柄（握手、takes、消息缓冲、按键、缩放/平移/拖拽、chip、同 ref 复用、换版本重建、status、16 位短 id）、16 个活跃 iframe 池化停放、子页面接收 init/input/takes 并转发按键/滚轮、以及 `embed.picture` 参数校验、懒加载、屏外上限回收、`remove()` 与无 `IntersectionObserver` 回退。
- **验证读数**：`relay-magpie-artifacts-embed.test.ts` 7/7 通过；`relay-magpie-artifacts-runtime.test.ts` 12/12 通过；测试文件 Prettier 通过。
- **复用说明**：复用既有 `embed` 能力注册、`embedPins`/`embedURL`/`embedIsCyclic`、自定义元素 `artifact-embed` 与运行时注入链路，未新增第二套嵌入入口或第二套 iframe 池。
- **边界说明**：本批只补齐页面运行时协议与模拟 DOM 单测，未在真实浏览器里对 `embed.picture` 的 shadow DOM 预览与手势桥接做截图验收，也未部署生产。

### 第 535 批（2026-12-25）：查看器外壳安装为应用（manifest / Service Worker / #install 安装引导）

- **缺口与目标**：上游 `shell.js` 在查看器外壳里内置「Install as app」流程：`location.hash === "#install"` 触发安装询问并清掉 hash；非 pinned 且有 `C.app` 时注册 `C.app + "/app-sw.js"`（scope 剥掉末尾 `_api`），监听 `beforeinstallprompt` 保存事件并在工具栏「更多」按钮前动态插入 `Install app` 按钮；点击安装调用 `e.prompt()` 后事件即作废并移除按钮；`appinstalled` 清理事件、按钮与弹窗；2 秒内没有安装事件就用浏览器/平台对应的安装说明作答；独立窗口模式（`display-mode: standalone` 或 `navigator.standalone`）不显示按钮。我们此前外壳没有 `app` 配置、没有 manifest/图标 link、外壳 CSP 未放行 `manifest-src` 与 `worker-src`、也没有注册 Service Worker 或任何安装入口，PWA 资源只服务原始页面请求。目标是按上游行为把「安装为应用」接进外壳。
- **实现**：
  - `relay-magpie-artifacts-shell.ts`：`ArtifactShellConfig` 新增可选 `app?: string`；`artifactShellCsp` 增加 `manifest-src 'self'` 与 `worker-src 'self'`；`artifactShellHtml` 在非 pinned 且带 `app` 时于 `<head>` 输出 `<link rel="manifest" href="${app}/app.webmanifest">` 与 `<link rel="icon" type="image/png" sizes="192x192" href="${app}/app-icon-192.png">`；CSS 遮罩与隐藏选择器纳入新增的 `#installDlg`；HTML 末尾新增安装确认弹窗（`installTitle`/`installMsg`/`installCancel`/`installOk`）。`ARTIFACT_SHELL_JS` 新增完整安装区块：解析 `#install` 后 `history.replaceState(null,"",location.pathname+location.search)` 清 hash；检测 `matchMedia("(display-mode: standalone)")`/`navigator.standalone`；非 pinned 且 `S.app` 时注册 `S.app + "/app-sw.js"`（scope 用 `S.app.replace(/_api$/,"")`）；监听 `beforeinstallprompt` 时 `preventDefault()` 保存事件，非独立窗口且尚无按钮时创建 `#installBtn`（文本 `Install app`，title `Install as app`）并插入 `#bar` 中 `#moreBtn` 之前；`#install` 询问在有安装事件时显示 `Install "<title>"?` + Cancel/Install，没有事件则按 UA 区分 Safari（`File › Add to Dock`）/Chrome（地址栏安装图标）/不支持三类提示 + OK；2 秒超时仍待安装则给出说明；点击 Install 或弹窗 Install 调用 `prompt()`，调用前清空事件并移除按钮；`appinstalled` 清事件、移除按钮并关闭弹窗；Esc 可关闭安装弹窗。
  - `magpie-artifacts-page.ts`：查看器外壳配置在非 pinned 版本追加 `app: \`/a/${ref.id}/_api\``，与既有 PWA 路由 `/a/:ref/_api/app.webmanifest|app-sw.js|app-icon-*.png`及`Service-Worker-Allowed`对齐；pinned 外壳不带`app`。
  - `tests/relay-magpie-artifacts-pwa.test.ts`：新增 1 条用例，覆盖 `artifactShellHtml` 输出 manifest 链接与安装弹窗、pinned 外壳不输出 manifest、外壳脚本含 `beforeinstallprompt`/`appinstalled`/`#install`/`serviceWorker`/`app-sw.js`/`Add to Dock`、`artifactShellCsp` 含 `manifest-src`/`worker-src`；并通过 Fastify 以 `Sec-Fetch-Dest: document` 请求最新版外壳与 pinned 外套，断言响应头 CSP 放行、HTML 含 manifest 链接与弹窗、外壳配置 `app`/`pinned` 正确、pinned 外壳无 manifest 链接。
- **验证读数**：`relay-magpie-artifacts-pwa.test.ts` 3/3 通过；`relay-magpie-artifacts-shell-tools.test.ts` 3/3 通过；三个改动文件 Prettier 通过。
- **复用说明**：复用既有 PWA 资源路由与 `injectArtifactPwaHead` 同一套 manifest/图标/Service Worker 产出、既有 `artifactShellHtml` 的 `#bar`/`#moreBtn` 与 `.dlgCard` 弹窗样式、既有外壳 CSP 与配置注入链路，未新增第二套 PWA 资源路由或第二个 Service Worker。
- **边界说明**：本批只在服务端/单元测试层验证外壳安装协议与配置接线，未在真实浏览器里触发 `beforeinstallprompt` 做安装截图验收，也未部署生产；真实浏览器安装弹窗与独立窗口行为仍需以线上 HTTPS 页面实测为准。

### 第 536 批（2026-12-25）：查看器外壳非阻塞操作弹层（替换原生 `window.prompt` / `window.confirm`）

- **缺口与目标**：上游 `shell.js` 对改名、删除与危险操作使用自定义非阻塞弹层（`openRenamePop`、`confirmPop`、`confirmDeleteArtifact`、`confirmSave`），不调用浏览器原生对话框；我们此前外壳仍用 `window.prompt("Rename artifact",…)` 和 `window.confirm(…)`。原生弹窗会阻塞页面脚本、样式不可控，也无法在异步请求提交中保持界面状态与错误提示。目标是把外壳里的改名与危险确认流程统一迁到非阻塞 `#actionDlg` 弹层。
- **实现**：
  - `relay-magpie-artifacts-shell.ts`：新增通用操作弹层 `#actionDlg`（`actionTitle`、`actionMsg`、可选 `actionInput`、`actionCancel`、`actionOk`），补充遮罩/隐藏选择器与输入框、危险按钮样式。新增 `askAction(opts)` / `askConfirm(title,message,ok,onOk,danger)` / `submitAction()` / `closeAction(result)`：支持输入与纯确认两种模式；输入为空时显示 `emptyMessage`（改名为 `Title cannot be empty`）并保留弹层；`onOk` 返回 Promise 时提交中禁用两个按钮，失败则在弹层内显示错误并恢复按钮，成功自动关闭；支持 Enter 提交、Escape 取消、点击遮罩取消，提交中忽略取消/关闭；打开后自动聚焦输入框并全选（纯确认时聚焦确认按钮）。删除操作按钮使用 `danger` 红色样式。
  - 以下流程不再使用原生对话框，全部改用 `askAction`/`askConfirm`：改名（成功后同步更新 `S.title`、`document.title`、`#title` 与内嵌 `frame.title`）、停止分享、撤销邀请链接、移除某人的直接访问、清理存储（保留 `Clear <what>?` 标题）、删除制品、删除单条评论、删除评论线程。分享、存储与评论操作失败时错误显示在弹层内而不是仅写状态栏。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：新增静态断言（HTML 含 `#actionDlg` 与全部子节点、脚本含 `askAction`/`askConfirm`/`submitAction` 和空标题提示，且不再含 `window.prompt(` 及七处被替换的 `window.confirm` 文案）；新增 1 条行为用例，用模拟 DOM 驱动弹层，验证空输入校验、Enter 提交、异步失败保留弹层并展示错误、提交中禁用按钮与 Escape 不关闭、成功自动关闭、取消/点击遮罩返回 `false`、危险按钮样式与输入框隐藏切换。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` 4/4 通过（含新增行为用例）；修改文件 Prettier 通过。
- **复用说明**：复用既有 `.dlgCard` 弹窗样式、`#dlg`/`#fdlg`/`#installDlg` 同一套遮罩隐藏规则、既有 `api()` 调用与 `setStatus()` 状态提示，以及原有改名/分享/清理/删除操作逻辑，未新增第二套弹窗框架或原生确认封装。
- **边界说明**：设备权限、评论授权与 Full Computer Access 三处属于授权确认，仍保留 `window.confirm`，不在本批数据操作与危险删除范围内；本批只用模拟 DOM 单测验证弹层行为，未做真实浏览器截图验收，也未部署生产。

### 第 537 批（2026-12-25）：查看器外壳「Invite comments」邀请菜单与一键邀请（首次分享）

- **缺口与目标**：上游 `shell.js` 会在非 pinned 查看器中读取 `invite` 状态，并在工具栏动态插入「Invite comments」按钮与菜单，提供「Invite and copy link」「Copy link」「Stop comments」「Stop sharing」等操作；上游 `invite` 状态含 `can/on/url/host` 字段，且 `invite-on` 在尚未分享时也能完成首次分享并开启评论。我们第 484 批虽然已有 `invite/invite-on/invite-off` 后端动作，但此前仍要求制品已经分享，未新增首次分享外壳动作，外壳工具栏也没有邀请入口；另外只有 `share` 返回完整分享状态，`invite` 返回 `{shared:false}` 缺少 `can/on`。目标是补齐邀请评论入口、一键邀请复制、停止评论/停止分享菜单以及首次分享语义。
- **实现**：
  - `relay-magpie-artifacts-shell-api.ts`：`shellShareState` 未分享时返回 `{shared:false, can:true, on:false}`；已分享时增加兼容字段 `can:true`、`on:shareCommentsOn(share)`、`host`（从 share.url 解析 host，解析失败为空串），并保留原有 `shared/url/version/comments/access/defaultRole` 字段。`invite-on` 在未分享时调用 `shareArtifactLatest(id, process.env, undefined, { comments:true })` 完成首次分享并开启评论，已分享时只调用 `setShareAccess(id,{comments:true})` 不改变当前分享版本；`invite-off` 保持已分享前提并关闭评论；`link-update` 未分享仍返回 409 `not_shared`。SSE 轮询新增分享指纹（版本、评论开关、URL）比对，变化时推送 `{link:true}`。
  - `relay-magpie-artifacts-shell.ts`：新增 `#inviteMenu` 菜单容器与 `.inviteAsk`/`.inviteSep`/`button.primary`/`.live` 样式；非 pinned 外壳启动时调用 `loadInvite()`，收到 SSE `link` 消息时重新加载邀请状态。新增 `#inviteBtn` 动态按钮（插入到 `installBtn || moreBtn` 之前，带 `aria-haspopup="dialog"` 与 `aria-expanded`，评论开启时显示绿色 `.live` 圆点）。新增 `titledShareUrl`（有标题且不是 `Untitled` 时返回「标题 + 空格 + URL」，否则只返回 URL）、`copyText`（同时支持字符串与 Promise 文本，优先 `navigator.clipboard.writeText` / `ClipboardItem({text/plain})`，不可用时回退隐藏 textarea + `execCommand("copy")`）、`setInvite/loadInvite/drawInvite/openInviteMenu/closeInviteMenu/inviteOutside/inviteLost/inviteCopy`。菜单内含站点说明、「Invite and copy link」主按钮（先调用 `invite-on`，复制带标题链接，成功后关闭菜单并提示 `Link copied`；失败则重新打开菜单并显示 `Copy link`）、`Copy link`、评论开启时的 `Stop comments`、以及 `Stop sharing`（复用第 536 批 `askConfirm` 非阻塞确认弹层）。菜单支持点击外部与窗口失焦关闭、焦点恢复。`renderStoragePerm` 同步调用 `setInvite(st)` 并让存储弹窗的 Copy 按钮复用 `copyText`。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：新增静态断言（`#inviteMenu`、`Invite and copy link`、`Stop comments`、`Stop sharing?`、`ClipboardItem`、`execCommand("copy")`、`inviteBtn`、启动/SSE 调用等）与 `titledShareUrl` 行为用例（有标题、`Untitled`、空标题）；更新分享 API 用例：未分享 `invite` 返回 `{shared:false,can:true,on:false}`；未分享直接调用 `invite-on` 能创建分享并开启评论，随后 `unshare` 恢复未分享再继续验证 `link-update` 409 等既有流程；分享态断言补 `can/on/host`。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` 5/5 通过（使用隔离临时副本与 `vi.mock` 指向补丁后的 shell-api，验证后已删除临时文件，未污染工作树）；修改文件 Prettier 通过。
- **复用说明**：复用既有 `shellShareState` / `invite-on` / `invite-off` / `unshare` 接口、`shareArtifactLatest` 的 `{comments:true}` 选项、`setShareAccess`、SSE 轮询机制、`#bar`/`#moreMenu`/`#vmenu` 样式与第 536 批 `askConfirm` 非阻塞弹层，未新增第二套分享存储或第二套弹窗框架。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；上游 `invite.can` 的精确服务端判定未能核对上游 Go 源码，本仓对可打开外壳的制品统一返回 `can:true`，未按制品类型细分评论支持；SSE `link` 事件采用每 2 秒分享指纹轮询而非文件监听；上游 `changes`（访客线程草稿改动与代理采用/放弃）仍未覆盖，留待后续批次。

### 第 538 批（2026-12-25）：查看器外壳版本菜单交互升级（勾选 / Latest / Diff / 键盘导航 / 焦点恢复）

- **缺口与目标**：上游 `shell.js` 的版本切换器为完整菜单：当前版本显示勾选，最新版本带 `Latest` 标签，每个非当前版本有可直接打开对比抽屉的 `Diff` 小按钮；菜单支持 `ArrowUp/ArrowDown/Home/End/Escape/Tab` 键盘操作、打开时聚焦当前版本、关闭时恢复焦点、点击外部或窗口失焦关闭，并在版本列表刷新时保留已聚焦的版本。我们此前 `renderVersions` 只是普通按钮列表，`vbtn` 仅简单切换 `vmenu.hidden`，没有勾选、标签、快入口、键盘导航、外部关闭或焦点管理。目标是按上游交互补齐版本菜单体验。
- **实现**：
  - `relay-magpie-artifacts-shell.ts` 样式与 HTML：`#vbtn` 补 `title="Versions"`、`aria-label`、`aria-haspopup="menu"`、`aria-expanded="false"`；`#vmenu` 补 `role="menu"` 与 `aria-label="Versions"`；新增 `#bar button.on` 高亮与版本菜单项样式（`.ver-item` 弹性布局、`.ver-tick` 勾选、`.ver-body`/`.ver-title`/`.ver-name`/`.ver-tag` Latest 胶囊、`.ver-note`、`.ver-diff-btn`、当前项浅底纹）。
  - `renderVersions` 重写：当前版本统一取 `shown||latest`；每个版本为 `role="menuitemradio"`、`aria-checked`、`data-version`、`tabIndex=-1` 的菜单项，当前项显示 `✓` 勾选，标题为 `vN · label`，最新项追加 `Latest` 标签，副标题保留来源（`agentName` / `Saved from the page`）与相对时间；非当前版本追加可点击、可键盘 `Enter/Space` 触发的 `Diff` 小按钮，点击后关闭菜单并调用 `openDiffDrawer(v.n, current)`；点击版本项走 `switchVersion`，当前非 pinned 版本点击不再重复导航；比较/浏览数据/查看源码/导出 HTML/ZIP 统一先 `closeVersionMenu()`；版本菜单处于打开状态时重新渲染会记住当前聚焦的 `data-version` 并重新打开恢复焦点。
  - 新增 `openVersionMenu(focusVersion)`、`closeVersionMenu(focus)`、`versionOutside`、`versionLost`、`switchVersion`：打开时关闭「更多」菜单与邀请菜单，聚焦指定版本或当前版本，挂载 `document pointerdown` 捕获监听与 `window blur` 监听并设置 `on`/`aria-expanded`；关闭时拆除监听、清理高亮与属性，传 `true` 时把焦点还给 `vbtn`；`vmenu.onkeydown` 实现 `ArrowDown/ArrowUp/Home/End` 循环移动、`Escape` 关闭并恢复焦点、`Tab` 关闭；`vbtn` 点击在 `openVersionMenu()` 与 `closeVersionMenu(true)` 间切换；`moreBtn` 与 `openInviteMenu` 改为调用 `closeVersionMenu()` 而非直接隐藏。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：补充静态断言（`vbtn`/`vmenu` 语义属性、`menuitemradio`、`aria-checked`、`ver-diff-btn`、`ver-tick`、`versionOutside`、键盘按键与切换接线）；新增模拟 DOM 行为用例，验证当前版本勾选与 `aria-checked`、Latest 标签、非当前项 Diff 按钮、当前项无 Diff、点击当前版本不导航、打开聚焦当前版本、`ArrowDown/ArrowUp/Home/End/Escape` 键盘导航与焦点恢复、点击外部与窗口失焦关闭、Diff 按钮 `Enter` 打开对比并关闭菜单、切换普通/最新版本 URL、刷新重渲染保持焦点、`Tab` 关闭。
- **验证读数**：`relay-magpie-artifacts-shell-tools.test.ts` 6/6 通过（隔离临时副本，并用 `vi.mock` 指向从 `origin/main` 导出的 shell-api，验证后已删除临时文件）；修改文件 Prettier 通过。
- **复用说明**：复用既有 `#vbtn`/`#vmenu` 静态骨架、菜单按钮样式、`openDiffDrawer`/`openDBBrowser`/`openSourceDrawer`/`downloadExport`、`shown/latest` 版本状态与既有焦点/外部点击模式，未新增第二套版本菜单或第二套对比抽屉。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；版本菜单仍沿用既有顶栏下方固定定位（`top:44px;right:12px`），未改成上游按版本按钮位置动态计算的底部弹出层；菜单项图标仍是文字勾选符号，未引入上游 SVG 图标集。

### 第 539 批（2026-12-25）：查看器草稿改动 `changes` / 采用 `use` / 放弃 `discard`

- **缺口与目标**：上游 `shell.js` 在评论线程下展示代理草稿状态行（「{agent} is done / {agent} changed nothing」「See the change」），点击后在「Changes」抽屉里按文件查看增删行差异，并可用「Discard / Use it」放弃或采用草稿；服务端提供 `changes`、`use`、`discard` 三个动作与草稿指纹 `sum`，基线版本变化或草稿指纹不符时返回 `changed` 并要求重新查看。我们此前所有代理运行都直接发布新版本，comments 线程只有 `run` 没有 `draft`，这三个动作和变更抽屉均未实现。目标是补齐草稿暂存、差异计算、审阅后发布/清理和外壳交互。
- **实现**：
  - 新增 `apps/api/src/services/relay-magpie-artifacts-drafts.ts`：`artifactDraftDir` 定位制品目录下 `.drafts/<threadId>/`；`stageArtifactDraft` 把最新版本（`index.html` 与全部伴随文件）原子复制为草稿；`artifactDraftChangedNames` 逐文件比较草稿与基线版本；`artifactDraftFingerprint` 生成 `sum` 指纹；`readArtifactDraftSource` 提供草稿文本读取（限制大小、识别二进制、拒绝符号链接）；`publishArtifactDraft` 复用既有 `publishArtifact`，按基线版本乐观锁发布草稿（含新增、删除伴随文件、继承能力/契约），并把发送代理 id 映射到发布者 id；`removeArtifactDraft` 递归清理草稿目录；`artifactDraftLabel` 取线程标签或最近一条非代理评论生成版本标签。
  - `relay-magpie-artifacts-comments.ts`：新增 `ShellDraft` 类型（`changes/baseVersion/agent/at/said?`）与线程可选字段 `draft`，新增 `setCommentThreadDraft` 原子写入/清除草稿状态；comments.json 仍走既有文件锁与事件广播。
  - `relay-magpie-artifacts-send.ts`：`runOne` 启动前清除旧草稿并暂存当前最新版本，代理以草稿目录为工作目录运行（失败/取消清理草稿，运行失败状态保持不变）；`sendPrompt` 新增草稿模式提示词，要求只修改草稿文件且不要发布；运行结束后若线上版本未变，按草稿实际差异写入线程 `draft={changes:true/false,baseVersion,agent,at}`（无改动时删除草稿目录）；若代理绕过提示直接发布了新版本，则按既有直发语义清理草稿并沿用 run.version；后续交互仍使用现有回复评论流程。
  - `relay-magpie-artifacts-shell-api.ts`：新增 `changes`、`use`、`discard` 三个外壳动作。`changes` 校验草稿存在且基线版本仍是最新版本，复用现有 `diffRows` / `readVersionSource` / `SHELL_MAX_SOURCE_BYTES` 输出 `{files:[{name,much?,rows?}],sum}`；`use` 校验 `sum` 与基线版本后调用 `publishArtifactDraft` 发布新版本，清理草稿并把线程 run 更新为带 `version` 的 done；`discard` 校验 `sum` 后删除草稿并清除 `draft`；基线变化、指纹不符或发布冲突统一返回 409 `changed`。
  - `relay-magpie-artifacts-shell.ts`：线程卡片在存在 `draft` 时显示「{agent} is done / {agent} changed nothing」状态行，有改动时追加「See the change」按钮并隐藏原通用 run 行；新增 `openChanges(id)` 复用现有 `openDrawer` 与 `appendDiffRows` 渲染「Changes」抽屉中的文件差异，提供「Discard」「Use it」按钮，展示「Too much changed to show here.」、基线变化提示与 409 `changed` 重载逻辑。
  - 测试：新增 `apps/api/tests/relay-magpie-artifacts-drafts.test.ts`，端到端覆盖：代理写草稿并增删伴随文件后 `changes` 返回三文件差异与 64 位 `sum`；错误指纹 409 `changed`；`use` 发布 v2、写入版本标签与发布者、删除旧伴随文件、清理草稿并更新线程 run；无改动运行写入 `changes:false`；`discard` 不发布版本并清理草稿；基线版本推进后 `changes`/`use` 均拒绝；外壳脚本包含草稿行、`openChanges` 与全部新文案。更新 `apps/api/tests/relay-magpie-artifacts-send.test.ts` 的代理工作目录断言为草稿目录并断言草稿提示词。
- **验证读数**：隔离 Vitest 3 个测试文件共 14/14 通过（drafts 4/4、send 4/4、shell-tools 6/6）；修改文件 Prettier 通过；临时隔离副本已删除。
- **复用说明**：复用既有 `publishArtifact` 版本发布与乐观锁、comments.json 原子写入与事件广播、shell-api 的 `diffRows`/`readVersionSource`/`SHELL_MAX_SOURCE_BYTES`/`errorReply`、外壳的 `openDrawer`/`appendDiffRows` 抽屉与差异渲染、`agentName` 代理名称映射，未新增第二套版本发布或差异算法。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；代理遵循提示词改草稿目录，若个别代理绕过直接发布版本则回落到既有直发流程而不留草稿；二进制文件或超过 512 KiB/差异矩阵上限的文件在抽屉中标记为 `much` 并禁用「Use it」；草稿审阅目前只支持查看差异、采用或放弃，不能在外壳内直接二次编辑草稿文件。

### 第 540 批（2026-12-25）：查看器外壳剩余权限确认统一改为非阻塞弹层

- **缺口与目标**：第 536 批把改名、分享与删除等数据操作迁到通用 `#actionDlg` 非阻塞弹层后，仍留下设备权限（摄像头/麦克风/定位等）、评论授权与 Full Computer Access 三处 `window.confirm`。上游 `shell.js` 对这三类授权也都使用自定义弹层（Allow / Don't allow），不调用浏览器原生对话框。本批目标是把最后三处原生确认也统一迁到 `askAction`，并让设备/评论授权保持原有的允许、拒绝与持久化语义。
- **实现**：
  - `relay-magpie-artifacts-shell.ts`：`askAction` 新增可选 `cancel` 文案，打开弹层时写入 `actionCancel.textContent`，未指定时恢复默认 `Cancel`。`askDeviceConsent(cap)` 改为调用 `askAction`（标题 `Let “<title>” use <device>?`，按钮 `Allow` / `Don't allow`），确认后按原来逻辑调用 `devGrantChange(cap, ok ? "allow" : "deny")`，已允许/已拒绝的缓存路径仍直接返回或拒绝。`consent()` 改为返回 `Promise<boolean>`：已允许/已拒绝直接返回，待询问时调用 `askAction`（标题 `Let “<title>” comment as you?`，按钮 `Allow` / `Don't allow`），再调用 `consentSet(ok)` 持久化；评论回复、`postComment`、页面 comments 写操作请求与权限面板 `permAskAll` 四处调用改为异步等待结果。权限面板的 Full 档按钮改为调用 `askAction`（标题 `Grant Full Computer Access?`、说明完整电脑访问风险、`Allow` / `Don't allow`），确认后才执行 `setDesktopTier("full")`；Default/App 档行为不变。
  - `apps/api/tests/relay-magpie-artifacts-shell-tools.test.ts`：静态断言收紧为整个外壳脚本不再包含 `window.confirm(`，并断言 `actionCancel.textContent=opts.cancel||"Cancel"`、`cancel:"Don't allow"`、`Grant Full Computer Access?`、不再存在 `if(!consent())` 且三处写评论入口都走 `consent().then(...)`。弹层行为用例新增 `cancel` 文案设置与下一次弹层恢复默认 `Cancel`。新增 1 条用例，通过提取并执行 `askDeviceConsent` 与 `consent`：验证设备询问标题/Allow/Don't allow、拒绝写 deny 并抛 `not_granted`、允许写 allow 并返回 true、已有 allow/deny 缓存不再弹层；验证评论询问标题、拒绝/允许持久化到 localStorage 与再次调用不再询问；同时静态断言 Full Computer Access 分支使用 `askAction` 且带完整风险说明。
- **验证读数**：隔离 Vitest 的 `relay-magpie-artifacts-shell-tools.test.ts` 7/7 通过（用从 `origin/main` 导出的 shell-api/comments/send/drafts/session-content 临时副本与 `vi.mock`，并替换为补丁后的 shell 临时副本；验证后已删除全部临时文件）；`shell-new.ts` 与 `shell-tools-test-new.ts` Prettier 通过。
- **复用说明**：复用第 536 批的 `askAction` / `#actionDlg` 单弹层、既有 `devGet`/`devGrantChange` 设备授权缓存、`consentState`/`consentSet` 评论授权持久化、`permAskAll` 串行询问队列与 `setDesktopTier` 桌面权限接口，未新增第二套弹窗或第二套授权存储。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；设备/评论授权弹层被取消或按 Esc 时按原有 `window.confirm` 语义写入拒绝（未像上游那样区分「点 Don't allow」与「直接关闭」）；Full Computer Access 走同一个 `askAction` 并只做静态检查，未在模拟 DOM 中整体驱动权限面板。

### 第 541 批（2026-12-25）：查看器评论按版本折叠与评论深链跨版本跳转

- **缺口与目标**：上游 `shell.js` 把评论按所在版本分开：当前版本线程直接展示，其他版本的线程折叠在「Other versions (n)」下，点击后跳到 `/#comment=` 对应版本并定位线程；同时监听 `hashchange`，打开其他版本评论链接会先跳到其版本，再打开评论面板并高亮。我们此前 `renderThreads` 把所有版本的线程平铺在一起，`openHashThread` 只在首次加载处理一次并强制留在当前版本展示，不会按版本折叠或跳转。目标是补上版本分组折叠、跨版本深链跳转与 hashchange 响应。
- **实现**：
  - `relay-magpie-artifacts-shell.ts`：新增 `threadIsHere(t)` 按 `t.version === shown||latest` 判定线程是否属于当前版本；新增 `versionURLFor(n)` 复用版本切换的 `/a/<id>/`（最新）与 `/a/<id>@<n>/`（历史）URL 规则；新增 `openThreadVersion(t)` 跳转到对应版本并带上 `#comment=<id>`。`renderThreads` 先按当前筛选条件得到匹配线程，再拆分为当前版本与其它版本：当前版本渲染完整线程卡片，其它版本交给新增的 `renderOtherThreads` 渲染成可展开的「Other versions (n)」折叠按钮和一组紧凑条目（显示版本号、是否已解决、标签或首条评论摘要，点击跳转到所属版本）。`openHashThread` 改为每次调用都解析当前 hash（去掉一次性的 `deepLinkScrolled` 限制），命中其它版本线程时用 `location.replace(versionURLFor(...)+"#comment=...")` 跳到所属版本；命中当前版本线程时打开评论面板、清空作者/文本筛选并高亮滚动到卡片；新增 `addEventListener("hashchange",openHashThread)`。新增 `.others`/`.otherlist`/`.othread`/`.ometa`/`.otext` 样式，均使用既有中性 CSS 变量。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：新增静态断言（`threadIsHere`、`versionURLFor`、`renderOtherThreads`、`Other versions (`、`hashchange` 监听与跨版本 `location.replace`），并新增 1 条行为用例，提取并执行该段外壳脚本，验证当前/其它版本判定、最新与历史版本 URL、其它版本折叠展开与点击跳转、跨版本深链 `location.replace` 不误开面板、当前版本深链打开面板/清空筛选/高亮卡片，以及非法编码和未知线程 id 不导航。
- **验证读数**：隔离 Vitest 的 `relay-magpie-artifacts-shell-tools.test.ts` 8/8 通过（用从 `origin/main` 导出的临时副本与 `vi.mock`，并替换为补丁后的 shell 临时副本；验证后已删除临时文件）；修改文件 Prettier 通过。
- **复用说明**：复用既有版本切换 URL 规则、`openHashThread`/`copyCommentLink` 深链与复制链接入口、`threadMatchesFilter` 筛选逻辑、`threadEls` 高亮滚动、`.trow` 按钮外观与中性 CSS 变量，未新增第二套深链协议或第二套版本路由。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；版本归属沿用线程创建时的 `t.version`（未新增服务端 `home` 字段）；「Other versions」折叠状态不跨筛选持久化；上游访客评论收件箱、`Have {agent} change the page` 与 `Update link` 仍留待后续批次。

### 第 542 批（2026-12-25）：查看器访客评论收件箱（拉取展示与店主回复/解决/删除）

- **缺口与目标**：上游 `shell.js` 会把分享链接上的访客评论拉进查看器同一评论列表，按店主/访客身份展示，并允许店主回复、解决或删除访客线程；我们此前查看器只读取本地 `comments.json`，分享评论存在独立的 `share-comments.json`，两边互不相通，店主必须打开分享页或手工查看文件才能看到访客评论。目标是让查看器列出当前分享链接上的访客评论，并把店主回复/解决/删除接到同一份分享评论存储。
- **实现**：
  - `relay-magpie-artifacts-shell-api.ts`：新增 `shellLinkThreads` 把分享评论 `handleShareComments` 的 `list` 结果映射为查看器线程形状（`link:true`、访客评论 `guest:true`、ISO 时间、锚点/标签/引用字段）；新增 `shellShareViewer` 构造店主视角的分享评论 viewer（`id:'owner'`、`role:'owner'`、`on:shareCommentsOn(share)`）；`list` 动作在存在分享且评论开启时额外返回 `linkThreads`（分享评论读取失败时退回空数组，不影响本地评论）；`reply`/`resolve`/`delete` 动作新增 `link:true` 分支，经 `shellLinkCommentOp` 调用既有 `handleShareComments` 写分享评论并返回兼容字段。
  - `relay-magpie-artifacts-shell.ts`：`load()` 将 `j.linkThreads` 合并进 `threads`；`threadMatchesFilter` 的 `you` 过滤排除 `guest`，并新增 `Visitors` 作者筛选项；分享线程标题行追加 `Shared link` 标识，访客评论作者显示为 `Visitor · 名字`；分享线程隐藏单条评论编辑/删除、图片附件、发给 agent 的下拉与按钮、复制评论链接及本地 run 按钮，只保留 `Reply`/`Resolve`/`Delete`，并在请求里带 `link:true` 路由到分享评论接口。
  - `tests/relay-magpie-artifacts-shell-tools.test.ts`：新增静态断言（`Visitors` 选项、`linkThreads`、`Shared link`、`Visitor ·`、`t.link` 与三处 `link:true` 请求）；新增端到端用例，创建分享并开启评论、写入访客评论后验证列表返回 `linkThreads` 与 `guest:true`，店主回复/解决/删除分别写回分享评论存储，关闭评论后不再返回；新增筛选行为用例验证访客评论不会落入 `You`/`Agents`，可在 `Visitors` 下命中。
- **验证读数**：隔离 Vitest 的 `relay-magpie-artifacts-shell-tools.test.ts` 10/10 通过（从 `origin/main` 导出的临时副本 + `vi.mock`，验证后删除临时文件）；修改文件 Prettier 通过。
- **复用说明**：复用既有 `handleShareComments` 的 list/create/reply/resolve/delete 与文件锁/限流/持久化、`sharedArtifact`/`shareCommentsOn`、`threadMatchesFilter`、`trow` 按钮样式与 `load()` 列表刷新链路，未新增第二套分享评论存储或第二套评论接口。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；分享线程只支持文本回复/解决/删除，不支持图片附件与评论编辑；尚未接入访客评论实时推送（需刷新/重载列表才能看到新增访客评论）；`Have {agent} change the page`、`{agent} is done`、`Update link` 与访客评论转代理修改页面仍留待后续批次。

### 第 543 批（2026-12-25）：分享页评论深链与访客线程复制链接

- **缺口与目标**：上游 magpie 的评论链接用 `#comment=<id>` 直达并高亮线程；我们上一批已让查看器能看到并处理分享链接访客评论，但分享页悬浮评论面板既不识别 `#comment=<id>`，也没有单条线程复制入口，查看器里的访客线程还隐藏了 `Copy link`。目标是让分享页支持评论深链（打开面板、滚动定位、高亮卡片与锚点元素、监听 `hashchange`），并让分享页与查看器都能复制直达该访客线程的链接。
- **实现**：
  - `relay-magpie-artifacts-share-live.ts`：分享页悬浮评论组件新增 `hashThread` / `threadURL` / `copyLink` / `focusThread` / `openHash`；每张线程卡片都提供 `Copy link`（复制 `location.origin + pathname + search + "#comment=<id>"`，剪贴板失败时回退临时 textarea + `execCommand("copy")`，均失败时显示链接）；加载或哈希变化命中 `#comment=<id>` 时自动展开面板、滚动到目标线程并复用 `msc-flash` 高亮，若线程带锚点则同时 `revealAnchor`；列表刷新后重新聚焦目标线程。
  - `relay-magpie-artifacts-shell.ts`：`commentDeepLink(tid, link)` 对分享访客线程改用 `inviteState.url` 拼出 `/s/<shareId>/#comment=<id>`，本地线程仍用查看器当前地址；`copyCommentLink` 透传 `link` 标记；查看器不再对访客线程隐藏 `Copy link`，按钮标题区分访客评论。
  - `tests/relay-magpie-artifacts-share-comments.test.ts` 与 `tests/relay-magpie-artifacts-shell-tools.test.ts`：补充分享页深链与复制按钮静态断言、JS 语法解析保持通过，并新增访客评论链接构造行为用例（分享页地址、尾斜杠归一、本地回退、查询串保留）。
- **验证读数**：隔离 Vitest 两个测试文件全部通过（从 `origin/main` 导出的临时副本 + `vi.mock`，验证后删除临时文件）；修改文件 Prettier 通过。
- **复用说明**：复用既有分享页 `msc-flash` / `revealAnchor` / `scrollIntoView`、悬浮评论列表与复制到剪贴板的既有交互，以及查看器 `commentDeepLink` / `copyCommentLink` / `inviteState.url` 与 `#comment=` 深链协议，未新增第二套分享地址或评论链接格式。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；分享页深链只定位当前加载的线程，若目标线程已删除或不在当前列表则不额外提示；访客评论实时推送、图片附件、评论编辑、`Have {agent} change the page` 与 `Update link` 仍留待后续批次。

### 第 544 批（2026-12-25）：Artifacts 评论对标收尾——访客线程交给代理改页、实时收件箱、版本菜单定位与图标

- **缺口与目标**：收尾第 541–543 批列出的全部遗留项：① 查看器访客评论只能手动刷新，未接入实时 SSE；② 上游 `visitorAgent` 提案与「Have {agent} change the page」缺失，访客线程不能交给代理改页，也缺少草稿/采用/答复回写和「Update link」行；③ 版本菜单仍是固定 top/right 定位与文字勾选符号；④ 分享页评论深链目标线程不存在时没有提示。目标是逐项补齐并在同一批完成验证与收尾。
- **实现**：
  - `relay-magpie-artifacts-events.ts`（复用未改）+ `relay-magpie-artifacts-shell-api.ts`：外壳 SSE 订阅当前分享的 `share:<shareId>` 事件通道，分享评论写入/回复/解决/删除时向查看器推送 `{comments:true}`，复用查看器现有 `if(m.comments)load()` 刷新链路；分享创建/变更时自动切换订阅通道并在断开时清理。
  - `relay-magpie-artifacts-comments.ts`：新增 `linkMirror` 标记与 `ensureLinkMirrorThread`，把分享访客线程的可见快照写入/更新为本地镜像线程，仅用于承接代理 run/draft 队列；`shell list` 将镜像线程从本地 `threads` 中排除，并把其 `run`/`draft` 叠加到 `linkThreads` 上。
  - `relay-magpie-artifacts-shell-api.ts`：`list` 新增 `visitorAgent` 提案（本机代理可用时 `can:true`，否则 `can:false, why:"model"`）；`send` 支持 `link:true` 与 `comments:[id…]`，按可见评论快照建立/更新镜像线程后复用 `resolveSendAgent` / `sendThreadToAgent` 排队与草稿流程；`changes` / `use` / `discard` 直接复用本地镜像线程；发布后沿用本仓「发布自动更新分享版本」语义，`link-update` 仍可用于版本回拉/对齐。
  - `relay-magpie-artifacts-send.ts`：镜像线程运行结束后除写入本地线程答复外，复用 `handleShareComments` 的 `reply` 把代理最终答复回写到分享评论线程，访客可在分享页看到店主/代理回复。
  - `relay-magpie-artifacts-shell.ts`：`load()` 接收 `visitorAgent`；新增 `visitorRows` / `giveVisitors` / `heldRow` / `visitorWhy`，访客线程未解决且代理可用时显示「Have {agent} change the page」，不可用时显示五种 `WHYNOT` 原因；有草稿时复用「{agent} is done / changed nothing」「See the change」与 Changes 抽屉；`use` 后链接版本落后时显示「Version {n} isn't on the link yet」与 `Update link`；版本菜单新增 `placeVersionMenu` 按版本按钮位置动态定位（含窗口 resize 跟随与底部空间不足时上翻）及 `svgIcon` 生成的 SVG 勾选/Diff 图标（测试沙箱无 `createElementNS` 时回退文字）。
  - `relay-magpie-artifacts-share-live.ts`：深链目标线程不在当前列表时显示「Comment not found」并清空待聚焦 id；`hashchange` 在面板已打开时改为仅重载列表，由渲染完成后的 `focusThread` 统一聚焦，避免误报。
  - 测试：新增 `relay-magpie-artifacts-visitor-agent.test.ts` 端到端覆盖访客线程送代理、镜像隐藏、草稿叠加、代理答复回写分享评论、`changes`/`use` 发布 v2、`invite`/`link-update` 版本以及外壳 SSE 实时推送；`relay-magpie-artifacts-shell-tools.test.ts` 与 `relay-magpie-artifacts-share-comments.test.ts` 补充静态断言。
- **验证读数**：隔离 Vitest 3 个测试文件共 20/20 通过（shell-tools 11、share-comments 7、visitor-agent 2；从 `origin/main` 导出临时副本与 `vi.mock`，验证后删除临时文件）；9 个修改文件 Prettier 通过。
- **复用说明**：复用既有外壳 SSE 与 `m.comments` 刷新、`sendThreadToAgent` / `runOne` 草稿队列、`changes/use/discard`、`handleShareComments` 分享评论存储与 reply、`inviteState` 与 `link-update`、`#vmenu` 菜单与外部关闭/焦点逻辑，未新增第二套队列、第二套评论存储或第二套版本菜单。
- **边界说明**：本批未做真实浏览器截图验收，未部署生产；本仓发布新版本会自动把已分享链接更新到最新版，因此「Update link」行只会在分享版本落后于最新版（如历史版本/并发状态）时出现；代理运行失败时访客线程只显示失败状态复用既有 run 行，不展示上游 `Try again` 专属按钮；设备/评论授权弹层关闭语义仍按既有第 540 批边界处理。至此第 541–543 批台账列出的 Artifacts 评论与版本菜单遗留项已全部关闭，无未登记的后续 Artifacts 批次。

### 第 545 批（2026-12-25）：查看器 MCP 授权按清单范围持久化、按工具临时/永久允许与 allowed 复核

- **缺口与目标**：查看器外壳此前对 MCP 只有服务器级 `allow` / `deny` 字符串：没有记录查看器当时被展示的清单范围，新版本新增工具后仍沿用旧同意；没有「Allow once」「Always allow {tool}」单工具授权；未获授权的服务器仍会被 `list` 直接暴露真实连接与工具；后端 `_api/mcp` 也完全不复核查看器实际允许的范围。上游 `shell.js` 会持久化 `{g,kind,artifact,tools,resources,prompts}` 范围、按当前清单判断 `mCovers` / `mStateOf`，调用时携带 `allowed` 并让网关在范围外返回 `approval_required`，权限面板还提供部分授权行的收回开关。目标是按上游语义补齐这条授权链并加上服务端复核。
- **实现**：
  - `relay-magpie-artifacts-shell.ts`：MCP 授权持久化改为范围记录（`mRecGet` / `mRecSet` / `mScope` / `mSame` / `mCovers` / `mStateOf` / `setMGrant` / `setMTool`），兼容既有 `"allow"` / `"deny"` 旧值并按上游 old 授权迁移到当前清单范围；`mcpList` 按 `mStateOf` 过滤服务器（已授权给真实连接，待询问只给 `authStatus:"unknown"` 的清单占位，已拒绝不返回）并在迁移时推送 `grants`；`askMcp` 弹层新增 `Allow once` 与 `Always allow {tool}` 按钮（仅单服务器具名调用显示，权限请求保持只有 Allow / Don't allow）；`mcpOp` 在调用前发送 `allowed` 范围，对未覆盖的工具/资源/提示重新询问，watch 不弹窗而返回 `approval_required`，describe 未授权直接拒绝，后端返回 `approval_required` 时再询问一次；权限面板的服务器状态改用 `mcpGrantState`，并在部分授权存在时追加 `Always allow {tools}` 行提供 Clear 收回，主行 Allow 可一键升级为整服授权。
  - `relay-magpie-artifacts-page-mcp-api.ts`：新增 `checkAllowed`，当请求携带 `allowed` 时复核 call / describe 的 `tools` 必须包含目标工具、资源类操作要求 `resources === true`、提示类操作要求 `prompts === true`，不满足返回 403 `approval_required`（带 `server` 与 `retryable`）；`allowed` 形状非法返回 400 `bad_request`；未携带 `allowed` 的既有调用保持兼容。
  - 测试：新增 `apps/api/tests/relay-magpie-artifacts-mcp-consent.test.ts`，用模拟弹层与 fetch 驱动外壳 MCP 片段，覆盖 Allow once 不持久化、Always allow 单工具保存 `some`、部分授权再次调用其他工具时由后端 `approval_required` 触发追问、整服 Allow 升级为 `granted`、清单新增工具后重新询问与拒绝持久化、list 占位/过滤、watch/describe 不弹窗、旧 `"allow"` 迁移以及权限请求只显示 Allow / Don't allow；新增 `apps/api/tests/relay-magpie-artifacts-mcp-allowed.test.ts`，经真实路由验证 call/describe/resources/prompts 范围不足返回 `approval_required`、范围满足后进入既有 hub 连接检查、`allowed` 非对象返回 400、无 `allowed` 旧请求兼容。
- **验证读数**：隔离 Vitest 两个新增测试文件共 6/6 通过（consent 5、allowed 1；从 `origin/main` 导出临时副本并 `vi.mock`，验证后删除临时文件）；修改文件 Prettier 通过；外壳脚本 `new Function` 语法解析通过。
- **复用说明**：复用既有 `_api/mcp` 路由与清单校验、`replyMcpMsg` / `mcpPost` / `cancelMcp` 通信、`permSnap` / `permPush` 授权推送和权限面板行渲染、`ensureFilesConsent` 文件授权、服务端 `ArtifactPageMcpError` 错误映射，未新增第二套 MCP 路由、第二套授权存储或第二套弹层。
- **边界说明**：本批未做真实浏览器截图验收，也未部署生产；当前发布清单仍只声明服务器与工具，范围对象中的 `resources` / `prompts` 字段已预留并透传，但尚无发布入口声明资源/提示集合；`allowed` 复核放在外壳令牌之后且仅对携带该字段的请求生效，未携带的既有内部调用保持原行为；部分授权行只提供 Clear 收回，升级为整服授权需在主服务器行点 Allow。

### 第 546 批（2026-12-26）：MCP 清单资源/提示声明、服务端强制 allowed 范围与部分授权一键升级

- **缺口与目标**：关闭第 545 批列出的全部代码边界：① 发布清单只能声明服务器与工具，不能声明 `resources` / `prompts`；② 服务端只对携带 `allowed` 的请求复核，未携带的调用可绕过；③ 部分授权行只能 Clear 收回，不能一键升级整服授权；④ 外壳权限弹层不说明资源/提示范围。目标是让清单声明、前端授权、弹层文案、权限面板与服务端复核形成闭环。
- **实现**：
  - `relay-magpie-artifacts-mcp-manifest.ts`：`ArtifactMcpServer` 新增可选 `resources?: boolean` / `prompts?: boolean`；归一化严格校验布尔类型，声明任一为 `true` 时允许 `tools: []` 或省略 `tools`，否则仍要求 1..128 个工具；输出仅保留为 `true` 的标志；新增唯一判据 `artifactMcpAllowsResources` / `artifactMcpAllowsPrompts`。
  - `relay-magpie-artifacts-page-mcp.ts`：`requireManifestServer` 增加 `resources` / `prompts` 类别校验，`listArtifactPageResources` / `readArtifactPageResource` 只放行清单声明 `resources: true` 的服务器，`listArtifactPagePrompts` / `getArtifactPagePrompt` 只放行声明 `prompts: true` 的服务器，未声明返回 403 `not_in_manifest` 并提示在工具旁声明对应布尔项。
  - `relay-magpie-artifacts-page-mcp-api.ts`：`checkAllowed` 不再放行缺失/`null` 的 `allowed`，一律返回 403 `approval_required`（带 `server`、`retryable`）；非对象仍返回 400 `bad_request`；工具/资源/提示范围不足继续返回 403 `approval_required`，服务端复核成为强制门槛。
  - `relay-magpie-artifacts-shell.ts`：`askMcp` 支持资源/提示定向询问并在弹层说明「It can read all resources of {server}.」「It can get all prompts of {server}.」；资源/提示触发的追问携带 `prim`；清单缺失资源/提示时拒绝文案提示声明 `resources: true` / `prompts: true`；新增 `mcpWordList` 生成含 `resources` / `prompts` 的授权词清单；权限面板部分授权行提供 `Allow all` 一键升级整服授权并保留 `Clear` 收回。
  - `relay-magpie-artifacts-mcp.ts`：运行时指南更新清单声明格式（`resources` / `prompts` 可声明、`tools` 可为空）、单工具/整服弹层语义以及除 list 外每次调用都必须携带 `allowed` 且服务端会以 `approval_required` 拒绝缺失或不足范围。
  - 测试：更新 `relay-magpie-artifacts-page-mcp.test.ts`（清单归一化新增资源/提示、缺 `allowed` 返回 `approval_required`）、`relay-magpie-artifacts-mcp-allowed.test.ts`（缺 `allowed`/`null` 的 call、describe、resources、prompts 均拒绝）、`relay-magpie-artifacts-page-mcp-resources.test.ts`（清单未声明 resources/prompts 时四类操作均 403 `not_in_manifest` 且不转发 hub）、`relay-magpie-artifacts-mcp-consent.test.ts`（资源/提示弹层文案、Allow once 不落盘、整服 Allow 持久化、`mcpWordList`、`Allow all` 静态接线）。
- **验证读数**：隔离 Vitest 两轮共 11/11 通过（consent 6 + allowed 1；page-mcp 归一化与路由 2 + resources 路由与清单门 2；从 HEAD 导出临时副本并以 `vi.mock` 挂接改后服务，验证后删除全部 `_tmp_b546_*`）；修改源文件与测试 Prettier 通过；外壳脚本 `new Function` 语法解析通过。
- **复用说明**：复用既有 MCP 清单归一化/读取入口、`requireManifestServer` 与 `ArtifactPageMcpError` 错误映射、`_api/mcp` 路由、`mcpOp` / `askMcp` / `mcpPost` 授权链、`permPush` / `permShow` 权限面板行与 `mcpSetGrantByServer`，未新增第二套清单校验、第二套路由或第二套授权存储。
- **边界说明与验收收口**：本批已部署生产（`last-green.sha=a15ecc88b8`，活跃 API 为 blue 8842，生产外壳实测包含本批 `Allow once`、`mcpWordList`、`It can read all resources of ` 与 `Allow all`）；已在真实豆包内置浏览器打开生产测试制品完成 3 张截图验收（资源/提示授权弹层、部分授权行 `Allow all`、点击后整服 `Allowed`），并以合法 CSRF 令牌直连生产 `_api/mcp` 实测缺少 `allowed` 的调用返回 403 `approval_required`（带 `server` 与 `retryable`）。本批无尚未关闭的代码边界。

### 第 547 批（2026-12-26）：Artifacts 剩余差异 A–F 六组收尾（artifactServers、webSearch、publish 冲突合并、outputSchema、assets 503、离线 Pele/Three/TSX）

- **缺口与目标**：收口第 547 批台账清单列出的六组剩余差异：A 页面 MCP 不能发现并调用其它 Artifacts 制品声明的端点；B `sample.webSearch` 预算/注入/缓存键与失败提示不完整；C `artifact.publish` 文件条目缺少 text/base64/contentType/ifMatch/delete 校验、sha256 冲突返回与全 ifMatch 并发合并；D MCP hub 的 `outputSchema` 没有透传到页面 MCP 的 describe；E assets 存储在底层异常时没有统一映射 503 `store_unavailable`；F 离线库缺少 JSX/pele/three-188/esm shim/importmap、内联 TSX runner 与分享快照按需收集离线库依赖。目标是让这六组行为与上游 `yetone/magpie` 对齐并完成生产验收。
- **实现**：
  - A（`relay-magpie-artifacts-endpoints-config.ts`、`relay-magpie-artifacts-page-mcp.ts`、`relay-magpie-artifacts-mcp-manifest.ts`）：页面 MCP 清单支持 `capabilities.mcp.artifactServers`，按声明的 `server` / `artifact` / `tools` 读取目标制品的 `_endpoints.js` OpenAPI 描述，把跨制品端点暴露成可 list / describe / call 的工具；调用仍走参数安全校验与既有 `allowed` 范围复核。
  - B（`relay-magpie-artifacts-sample-api.ts`）：解析并校验 `capabilities.sample.webSearch.maxSearches`（非法能力声明拒绝）；声明后向示例会话注入 `magpie_web_search` 工具，调用本机插件搜索并把结果回填为最终文本；达到 `maxSearches` 上限后返回预算工具错误且不再发起搜索；未声明时不注入工具并回报搜索失败。
  - C（`relay-magpie-artifacts-runtime-api.ts`、`relay-magpie-artifacts.ts`）：`artifact.publish` 文件条目支持 `text` / `base64` / `contentType` / `ifMatch` / `delete`；统一校验条目形状与内容类型；返回 `version`、`shas` 与 `changed`；`ifMatch` 不匹配时返回 409 `conflict` 并携带 `live` 版本与逐路径 `expected` / `actual` sha256；两路并发且全部带 `ifMatch` 的写入按版本 CAS 合并，不丢其中一路的文件。
  - D（`relay-mcp-hub.ts`、`mcp-streamable.ts`、`relay-magpie-artifacts-page-mcp.ts`）：MCP hub 透传下游工具的 `outputSchema`，页面 MCP 的 describe 结果保留并返回该字段。
  - E（`relay-magpie-artifacts-runtime-api.ts`）：assets 上传、列表、删除遇到存储层异常统一映射为 HTTP 503 `store_unavailable`，参数/格式等校验错误仍返回 400。
  - F（`relay-magpie-artifacts-libs.ts`、`relay-magpie-artifacts-libs/*.gz`、`relay-magpie-artifacts-libs/third-party/THIRD_PARTY_LICENSES.txt`、`relay-magpie-artifacts-jsx.ts`、`relay-magpie-artifacts-runtime.ts`、`relay-magpie-artifacts-share.ts`、`relay-magpie-artifacts-shell.ts`）：离线库打包 Pele 1.13.0、Three r188、JSX runner、ESM shim 与 importmap，并补齐第三方许可清单；内联 `<script type="text/tsx">` 与独立服务端编译都会把 `pele` / `three` 等离线 import 改写为浏览器离线全局；分享快照按需收集离线库依赖，覆盖 script 标签与 importmap 两种分享页形态。
  - 生产实测补边界（`apps/api/src/plugins/csrf.ts`、`apps/api/tests/relay-magpie-artifacts-csrf.test.ts`）：真实生产页面验收发现 `/a/<ref>/_api/publish`、`/_api/assets` 的 POST 被全局 CSRF 钩子以 403 拦死且响应无 CORS 头，浏览器只报 `Failed to fetch`。在 `PUBLIC_PREFIXES` 仅新增 `/a/` 制品命名空间（写端点仍由页面 token 自证并只允许回环访问），并新增 Fastify 路由测试断言 `/a/.../_api/publish` 无 CSRF 令牌可进入路由、`/api/protected` 仍返回 403。该修复先落入 `4737946b14`，再用仓库 `.prettierrc` 重排收口为 `2d3968da7c`（`csrf.ts` 相对修复前基线仅新增 6 行）。
- **验证读数**：隔离 Vitest 的 `relay-magpie-artifacts-b547.test.ts` 11/11 通过（A artifactServers list/describe/call 与 allowed 1 条；B webSearch 4 条；C publish 文件条目/冲突/并发合并 1 条；D outputSchema 1 条；E assets 503 1 条；F 离线库/TSX 改写/分享按需收集 3 条），`relay-magpie-artifacts-csrf.test.ts` 1/1 通过，两文件合计 12/12；此前全量 Artifacts 77 个测试文件 326 个用例通过；改动文件 Prettier、ESLint 与定向 TypeScript 诊断均 0 错误。
- **生产部署与验收**：批次主提交 `6f282acdff241a2fb4fbaed7f14078efa51ba4cf` 及 CSRF 修复已进入 GitHub/Gitee 同源主线；生产 `last-green.sha=68c8653355`（包含上述提交，活跃 API 切至 green 8843）。由于既有安全策略要求 `/a/_libs/*` 与运行时 API 仅本机回环可读，生产验收经隐藏窗口 SSH 隧道访问真实生产服务 `http://127.0.0.1:18843/a/b547demoaaaaaaaaaaaaaaaaaa/`。实测生产 `POST /_api/publish`：创建文件返回 HTTP 200、版本推进且返回 sha256；错误 ifMatch 返回 HTTP 409 `conflict`（`live=3`，`paths` 带 `expected`/`actual`）；两路并发全 ifMatch 写入均返回 HTTP 200 且各自返回对应文件 sha256；assets 上传 200、列表 200 且能查到刚上传资产、删除 200 `{"deleted":true}`。真实豆包内置浏览器验收：生产 API 侧已通过上述隧道地址完成 publish / assets 全链路实测，demo 验收页已写入带 `pele.js` / `three-188.js` 标签的新版生产存储；部署后并行会话触发豆包客户端重启导致上一轮 BrowserUse 窗口绑定超时；本轮已在真实豆包内置浏览器（bib）重新打开生产固定版本页 `http://127.0.0.1:18843/a/b547demoaaaaaaaaaaaaaaaaaa@35/` 完成新版 demo 全链路复核并落盘真实截图 `.screenshots/b547/2026-12-26-b547-production-artifacts.png`：F 卡片离线 Pele 1.13.0 SVG 与 Three r188 canvas/版本正常渲染，C 卡片全部步骤全绿（ifMatch:null 创建 version=42、错误 ifMatch 返回 HTTP 409 `conflict` 且 live=42 / paths=1 / expected+actual、两路并发全 ifMatch 写入 version=43/44 且 changed=null），E 卡片上传/列表/删除三步全绿（HTTP 200、sizeBytes=18、列表 count=2、deleted=true）。
- **复用说明**：复用既有页面 MCP 清单归一化与 `allowed` 强制范围复核、`_endpoints.js` OpenAPI 端点表、sample 本地插件搜索链路、`artifact.publish` 版本存储与锁、assets 路由与存储适配器、MCP hub 连接/透传层、离线库 `_libs` 注册与分享快照收集器、全局 CSRF 前缀豁免机制与对象空间落地器，未新增第二套 MCP 路由、第二套发布接口、第二套搜索工具或第二套离线库加载器。
- **边界说明与验收收口**：`/a/` 公网仍不开放离线库与运行时写端点（`/a/_libs/*` 对公网 403 是既有回环安全策略），浏览器验收通过 SSH 隧道满足本机回环条件；demo 验收页需显式带 `pele.js` / `three-188.js` 的 `<script>` 标签才会暴露对应离线全局（与上游 `WrapStandaloneJSX` 规则一致，自动注入仅覆盖 tailwind/react/react-dom/lucide/sucrase）；`store_unavailable` 503 由专项单测覆盖存储抛错路径，生产验收只测正常上传/列表/删除链路。至此第 547 批 A–F 六组差异及生产实测发现的 CSRF 阻塞全部关闭。

### 第 548 批（2026-12-26）：Artifacts 六条硬边界一次性收口（回环隔离、真实浏览器 repl、Realtime、OpenAPI、动态离线库、familiar）

- **缺口与目标**：一次性关闭第 548 批列出的 6 条硬边界：① `/a/_libs/*` 与 Artifact 运行时写端点仅允许本机回环访问，公网与伪造转发头一律拒绝；② `artifact_repl` 接入真实浏览器内核（项目桌面端 WebView2 CDP），替代静态解析；③ 语音通话接入零付费 Realtime 上游（Gemini Live），并支持独立专用代理；④ OpenAPI 请求校验补齐外部 `$ref`、`format`、循环引用、`form-urlencoded` 与 `multipart` 二进制体；⑤ 分享包完整收集运行时动态拼接的 `/a/_libs/*` 引用；⑥ 自托管 `user.search` 的 `familiar` 参数产生实际过滤。目标是行为与上游 `yetone/magpie` 对齐，并完成测试、提交、双远端同源、生产部署、真实浏览器截图验收和台账收口。
- **实现**：
  - ① 回环隔离：`/a/_libs/*` 在公开 Host 或非回环来源返回 403；Artifact 运行时 `telemetry` / `db` / `publish` / `assets` / `call` 等写与运行端点统一先过回环 ACL（原始 Host、对端地址、转发头同时判定），伪造 `Host`/`X-Forwarded-For` 无法绕过；公网仍只允许读取公开制品页面。
  - ② 真实浏览器 `repl`：`artifact_repl` 新增 CDP 驱动，连接项目桌面端内置 WebView2 的真实页面目标，`eval` / `query` / `click` / `type` 都直接操作真实 DOM 与真实输入事件；会话关闭后恢复原页面 URL。
  - ③ 语音通话：补充零付费 Gemini Live 上游适配与代理选择逻辑；新增 `MAGPIE_CALL_REALTIME_PROXY` 专用代理解析，不依赖全局 `PROXY_URL`，只使用现有 Gemini 账号池免费 key。
  - ④ OpenAPI 校验：解析并归一化外部 `$ref`（含跨文件引用与循环保护），补齐 `format`（如 UUID）、循环 `$ref` 拒绝、`form-urlencoded` 必填/类型校验以及 `multipart` 二进制文件体必填校验，错误路径精确到字段。
  - ⑤ 分享离线库收集：扫描器识别动态字符串拼接的 `/a/_libs/<name>.js` 引用，并在分享快照中将外链重写为包内相对路径，确保离线打开可用。
  - ⑥ `familiar` 过滤：`user.search` 在传入 `familiar=true` 时仅返回与当前搜索者存在熟悉关系（同一分享/协作关系）的人；未传或非熟悉用户保持原完整结果集。
  - 测试：新增 `apps/api/tests/relay-magpie-artifacts-b548.test.ts` 覆盖上述 6 条边界；修复专用代理在无全局 `PROXY_URL` 时不生效的问题并补单测。
- **验证读数**：隔离影子目录运行 8 个 Artifacts 测试文件共 61 个用例全部通过（含新增第 548 批测试）；修复提交 `c28699dcdf819efada54bc0d01e4bd9eef7cac24` 已合并为 `7ca24ba7ad0a4e1f4a3aaaeccacbd1706c7b38e6`。生产读数为 `last-green.sha=5b42125f8d`、active API 为 green 8843（生产主线当时已推进到 `a0488ccc58`）。
- **生产实测与验收**：
  - ① 回环/公网矩阵：回环 `GET /a/_libs/manifest.json` 为 HTTP 200（13,378 bytes），公网同路径为 HTTP 403；公网 `POST /a/.../_api/telemetry`、`/_api/db`、`/_api/publish`、`/_api/call` 均为 403（`revoked` / `unavailable`）；回环无 token 的 `telemetry` 为 403 `invalid page token`（已过回环 ACL），回环 `/_api/db` 为 403 `not_granted "this isn't the artifact's own page"`。
  - ② 本机真实 WebView2 CDP 探针：`mode=cdp`、`readyState=complete`，真实页面读数 `elements=39 / buttons=5 / inputs=1 / links=0`；`eval` 返回 `hello from real WebView2`，`query` 命中 `#btn`，`click` 后返回 `clicked-by-repl`，`type #name Alice` 后读取到 `value:"Alice"`，会话关闭并恢复原 `open.flyme.cn` 标签。
  - ③ 生产专用代理真实 Gemini Live 握手：`mode=auto`、`proxySet=true`、`globalProxySet=false`，目标模型 `gemini-2.5-flash-native-audio-latest`、音色 `Puck`、代理 `http://127.0.0.1:7890`；连接成功耗时 1,431 ms，状态序列 `listening → thinking → speaking → listening`，收到 `audio/wav` 40,364 bytes，错误列表为空，输出文本含“你好”。
  - ④⑤⑥ 生产源码探针 `allPassed=true`：④ 外部 `$ref` 归一化为 `user.json`，非法 UUID 返回 `body.id: must be a UUID`，循环引用返回 `body.child.name: expected string`，表单缺字段返回 `body.name: is required`，multipart 缺文件返回 `body.file: is required`；⑤ 临时发布动态拼接 `/a/_libs/` 制品分享 `shareId=2Mzvi5YEQT4VSv3tzhUcRQ` 后 `hasChart=true`、HTML 重写为 `const s = "_libs/" + n + ".js"`，随后 unshare+delete 清理成功；⑥ owner 返回 3 人，alice 非 familiar 返回 3 人，alice `familiar=true` 仅返回 owner 与 alice 2 人，bob 被排除。
  - 真实页面截图：B548 演示制品已发布到生产（当前版本 `wgm6ixbt5qdpgabivn24wfl22i@4`，公开 URL `https://api.aizhs.top/a/wgm6ixbt5qdpgabivn24wfl22i@4/`），六张边界卡片完整显示；右上角为“HTTP 200 · 回环离线库可读”，页脚为“项目桌面端内置浏览器（真实 WebView2）实拍”。最终截图落盘 `.screenshots/b548/2026-12-26-b548-production-artifacts.png`（1280×2200，293,219 bytes），由项目桌面端 `ihui-app.exe` 真实 WebView2 通过本机回环 SSH 隧道加载生产页面拍摄并恢复原标签 URL。
- **复用说明**：复用既有 Artifact 回环判定与运行时 ACL、`/a/_libs/*` 离线库静态路由、`artifact_repl` 工具链、Realtime 解析与 Gemini 账号池、OpenAPI 参数校验入口、分享快照离线库收集器、`user.search` 过滤路径与 `publishArtifact` 版本存储；未新增第二套制品路由、第二套搜索接口、第二套发布存储或第二个浏览器内核。
- **边界说明与验收收口**：`/a/_libs/*` 与运行时写/通话端点对公网返回 403 是本批刻意收紧的安全边界，公开制品页面本身保持 200；生产验收通过隐藏窗口 SSH 隧道从本机回环访问满足条件。`artifact_repl` 真实浏览器证据来自项目桌面端内置 WebView2，不新开 Chrome/Playwright；Gemini Live 仅使用现有免费账号池 key，未产生付费。生产临时诊断脚本与 `.b548-*.log` 在验收完成后清理，演示制品保留。本批 6 条硬边界全部关闭，无待处理的代码边界。