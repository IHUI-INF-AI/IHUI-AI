<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
## 口径

- 台账共 109 条；待放量 66 条；灰度中（默认关但当前已开）3 条。
- 影响面与风险档是**按 env/key/owner_module 关键词给的建议**，不是判据，需 owner 复核。
- 顺序：低风险 → 中风险 → 高风险；同档按影响面成组，一次只放一组，便于归因。

## 待放量

| 顺序 | 风险 | 影响面 | key | env | 默认关的原因 |
| --- | --- | --- | --- | --- | --- |
| 1 | 低 | 工具执行与沙箱 | `mcp_model_tools` | `MCP_MODEL_TOOLS_ENABLED` | 模型工具桥默认关,显式开启后生效 |
| 2 | 低 | 工具执行与沙箱 | `mcp_office_tools` | `MCP_OFFICE_TOOLS_ENABLED` | Office 文档转换/渲染/重算工具默认关(依赖宿主机 LibreOffice,写盘与子进程受资源配额约束),显式开启后生效 |
| 3 | 低 | 工具执行与沙箱 | `mcp_world_state_tools` | `MCP_WORLD_STATE_TOOLS_ENABLED` | 世界状态工具默认关,显式开启后生效 |
| 4 | 低 | 推理大脑 | `llm_provider_config` | `LLM_PROVIDER_CONFIG_ENABLED` | provider 动态配置默认关,显式开启后生效 |
| 5 | 低 | 推理大脑 | `sse_contract_validate` | `SSE_CONTRACT_VALIDATE_ENABLED` | SSE 契约校验默认关(生产性能考量),显式开启后生效 |
| 6 | 低 | 通用 | `ab_test` | `AB_TEST_ENABLED` | A/B 测试 shadow call 消耗 LLM tokens,默认关 |
| 7 | 低 | 通用 | `agent_exec_policy_amendments` | `AGENT_EXEC_POLICY_AMENDMENTS_ENABLED` | 执行策略修正案默认关,显式开启后生效 |
| 8 | 低 | 通用 | `agent_guardian_review_reminder` | `AGENT_GUARDIAN_REVIEW_REMINDER` | guardian 复审提醒默认关,显式开启后生效 |
| 9 | 低 | 通用 | `agent_instructional_fragments` | `AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED` | 指导性片段注入默认关,显式开启后生效 |
| 10 | 低 | 通用 | `agent_reasoning_effort_pin` | `AGENT_REASONING_EFFORT_PIN_ENABLED` | reasoning effort 按模型钉扎默认关,显式开启后生效 |
| 11 | 低 | 通用 | `agent_rerank_llm` | `AGENT_RERANK_LLM_ENABLED` | LLM 二段重排默认关:开了才对 top-K 候选二次打分,关时返回体标 DEPTH_RRF |
| 12 | 低 | 通用 | `agent_self_healing` | `AGENT_SELF_HEALING_ENABLED` | 工具失败自愈重试默认关(消耗 LLM tokens),显式开启后生效 |
| 13 | 低 | 通用 | `agent_session_prefix` | `AGENT_SESSION_PREFIX_ENABLED` | 会话前缀复用默认关,显式开启后生效 |
| 14 | 低 | 通用 | `agent_startup_prewarm` | `AGENT_STARTUP_PREWARM_ENABLED` | 启动预热默认关,显式开启后生效 |
| 15 | 低 | 通用 | `agent_stream_events` | `AGENT_STREAM_EVENTS_ENABLED` | 流式事件增强默认关,显式开启后生效 |
| 16 | 低 | 通用 | `agent_team_relay` | `AGENT_TEAM_RELAY_ENABLED` | 默认关 = 与现状逐零差异;放量射程已核:开关开时仍需显式 team_context 或黑板 team.relay.summary 才注入,无团队上下文的普通 run 不受影响。放量必须改 agent_loop_v2._team_relay_enabled_from_env 的字面默认(单改台账即与代码脱节),本轮未改该文件,故 default 如实登记 false |
| 17 | 低 | 通用 | `agent_world_state_sections` | `AGENT_WORLD_STATE_SECTIONS_ENABLED` | 世界状态分节注入默认关,显式开启后生效 |
| 18 | 低 | 通用 | `agents_md_state` | `IHUI_AGENTS_MD_STATE_ENABLED` | AGENTS.md 状态回写默认关,显式开启后生效 |
| 19 | 低 | 通用 | `checkin_minimax_server_refresh` | `CHECKIN_MINIMAX_SERVER_REFRESH` | 签到侧不自轮换 MiniMax refreshToken(缺省关):轮换型 rt 统一由号池 refreshOne 续票,签到侧再轮换会与池并发致旧 rt 重放 invalid_grant |
| 20 | 低 | 通用 | `dream` | `DREAM_ENABLED` | 梦境固化消耗 LLM tokens,默认关 |
| 21 | 低 | 通用 | `edge_first_local` | `EDGE_FIRST_LOCAL` | 边缘优先路由默认关:云部署开启只会把请求打到未部署的本地端点;自托管/边缘实例须显式开启 |
| 22 | 低 | 通用 | `engine_feature_flags` | `ENGINE_FEATURE_FLAGS_ENABLED` | feature flags 注入默认关,显式开启后生效 |
| 23 | 低 | 通用 | `engine_file_watcher` | `ENGINE_FILE_WATCHER_ENABLED` | file_watcher 事件门控默认关(对齐统一规范),显式开启后生效 |
| 24 | 低 | 通用 | `engine_git_metadata` | `ENGINE_GIT_METADATA_ENABLED` | git 工作区元数据注入默认关,显式开启后生效 |
| 25 | 低 | 通用 | `engine_installation_id` | `ENGINE_INSTALLATION_ID_ENABLED` | 安装标识注入默认关,显式开启后生效 |
| 26 | 低 | 通用 | `engine_message_history` | `ENGINE_MESSAGE_HISTORY_ENABLED` | 消息历史注入默认关,显式开启后生效 |
| 27 | 低 | 通用 | `engine_rollout_archive` | `ENGINE_ROLLOUT_ARCHIVE_ENABLED` | rollout 归档默认关,显式开启后生效 |
| 28 | 低 | 通用 | `engine_rollout_truncation` | `ENGINE_ROLLOUT_TRUNCATION_ENABLED` | rollout 截断默认关,显式开启后生效 |
| 29 | 低 | 通用 | `engine_thread_originator` | `ENGINE_THREAD_ORIGINATOR_ENABLED` | 线程来源标注默认关,显式开启后生效 |
| 30 | 低 | 通用 | `engine_turn_metadata` | `ENGINE_TURN_METADATA_ENABLED` | 回合元数据注入默认关,显式开启后生效 |
| 31 | 低 | 通用 | `llm_concurrent_reasoning_summaries` | `LLM_CONCURRENT_REASONING_SUMMARIES` | 并发 reasoning 摘要默认关,显式开启后生效 |
| 32 | 低 | 通用 | `llm_responses_assembly` | `LLM_RESPONSES_ASSEMBLY_ENABLED` | Responses 请求装配默认关,显式开启后生效 |
| 33 | 低 | 通用 | `llm_responses_headers` | `LLM_RESPONSES_HEADERS_ENABLED` | Responses 头装配默认关,显式开启后生效 |
| 34 | 低 | 通用 | `mcp_allow_private_endpoints` | `MCP_ALLOW_PRIVATE_ENDPOINTS` | 外部 MCP 私网落点默认 fail-closed:关闭时私网/RFC1918/回环/云元数据地址一律拒绝(仅 admin 可注册外部 MCP);开启即放行私网端点,须显式评估 SSRF 面 |
| 35 | 低 | 通用 | `mcp_elicitation_pause` | `MCP_ELICITATION_PAUSE_ENABLED` | elicitation 计数暂停门控默认关(对齐统一规范) |
| 36 | 低 | 通用 | `mcp_openai_file_rewrite` | `MCP_OPENAI_FILE_REWRITE_ENABLED` | OpenAI 文件改写工具默认关,显式开启后生效 |
| 37 | 低 | 通用 | `meta_learner` | `META_LEARNER_ENABLED` | 元学习调度消耗 LLM tokens,默认关 |
| 38 | 低 | 通用 | `mtls_enabled` | `MTLS_ENABLED` | mTLS 双向证书默认关(降级模式,httpx 无证书直连);开启须三张证书路径齐备且文件存在,否则 validate_mtls_config 启动即 fail-fast |
| 39 | 低 | 通用 | `news_cron` | `NEWS_CRON_ENABLED` | 资讯每日自动刷新消耗 LLM tokens,默认关 |
| 40 | 低 | 通用 | `patch_diff` | `PATCH_DIFF_ENABLED` | 补丁 diff 引擎默认关,显式开启后生效 |
| 41 | 低 | 通用 | `rag_parent_child_enabled` | `RAG_PARENT_CHILD_ENABLED` | 仅 "1"/"true"(忽略大小写、容忍空白)开启;关时 add_document 与检索逐字节等于旧实现,存量条目无 rag_* 键行为不变;放量前须用金标集(bench/fixtures_golden)在真实向量库跑 on/off 对照 |
| 42 | 低 | 通用 | `self_eval` | `SELF_EVAL_ENABLED` | Skill 自评估消耗 LLM tokens,默认关 |
| 43 | 低 | 通用 | `self_media_cron` | `SELF_MEDIA_CRON_ENABLED` | 自媒体定时发布默认关,显式开启后生效 |
| 44 | 低 | 通用 | `skill_evolution` | `SKILL_EVOLUTION_ENABLED` | Skill 自进化迭代消耗 LLM tokens,默认关 |
| 45 | 低 | 通用 | `workbuddy_tasks_behavior_driver_enabled` | `WORKBUDDY_TASKS_BEHAVIOR_DRIVER_ENABLED` | 行为规划驱动器默认关:关闭即 reporter=None,行为任务只登记不动作;开启后 growth 族走默认行为计分回调——只有代发事件后重读列表确认 progress/status 确已前进才算自动完成(2026-11-05 真机:合成事件 200 code:0 但 progress 零变化),否则如实登记为待用户在客户端实操 |
| 46 | 低 | 通用 | `workbuddy_tasks_enabled` | `WORKBUDDY_TASKS_ENABLED` | 任务巡检节拍总开关默认关:开启即按 sweep_minutes 对第三方平台发真实读请求(dry-run),且是 live_run 真写的前置闸;真机证据链见 config.py 字段注与 docs/WORKBUDDY_TASKS.md |
| 47 | 低 | 通用 | `workbuddy_tasks_live_run` | `WORKBUDDY_TASKS_LIVE_RUN` | 写侧是否真跑:false=_workbuddy_task_sweep 以 dry_run=True 只算不发;true 才真实 POST 领任务/领奖/上报/兑换/抽奖(外部写,有副作用),须与 enabled 双双显式开启 |
| 48 | 中 | 上下文与长任务 | `agent_additional_context` | `AGENT_ADDITIONAL_CONTEXT_ENABLED` | 附加上下文注入默认关,显式开启后生效 |
| 49 | 中 | 上下文与长任务 | `agent_compaction` | `AGENT_COMPACTION_ENABLED` | 灰度放量体系设计语义:legacy 路径,AGENT_COMPACTION_MODE 未放量时保持关闭 |
| 50 | 中 | 上下文与长任务 | `agent_compaction_llm` | `AGENT_COMPACTION_LLM_ENABLED` | 灰度放量体系设计语义:LLM 压缩仅在 MODE=full 时生效 |
| 51 | 中 | 上下文与长任务 | `agent_compaction_retention_budget` | `AGENT_COMPACTION_RETENTION_BUDGET_ENABLED` | 保留区逐组预算精修,随压缩灰度体系一并放量 |
| 52 | 中 | 上下文与长任务 | `agent_compaction_retention_image_budget` | `AGENT_COMPACTION_RETENTION_IMAGE_BUDGET` | 保留区图像预算精修,随压缩灰度体系一并放量 |
| 53 | 中 | 上下文与长任务 | `agent_context_anchor_check` | `AGENT_CONTEXT_ANCHOR_CHECK_ENABLED` | P0-7 上下文锚点自检默认关,先灰度观察零调用零开销,验证后再放量 |
| 54 | 中 | 上下文与长任务 | `agent_context_fragments` | `AGENT_CONTEXT_FRAGMENTS_ENABLED` | 上下文片段注入默认关,显式开启后生效 |
| 55 | 中 | 上下文与长任务 | `agent_perception_context` | `AGENT_PERCEPTION_CONTEXT_ENABLED` | 默认关:先观察多源装配对上下文的增益;开启后只追加一条感知块,不改工具原始结果 |
| 56 | 中 | 上下文与长任务 | `engine_editor_state` | `ENGINE_EDITOR_STATE_ENABLED` | 编辑器状态(活动文件/光标行/选区)参与 codebase 检索优先级默认关(对齐统一规范);关闭时 _search_codebase 完全忽略该入参,检索结果与新增前逐字节等价 |
| 57 | 中 | 上下文与长任务 | `engine_voice_realtime_context` | `ENGINE_VOICE_REALTIME_CONTEXT` | 语音回合实时上下文注入默认关,显式开启后生效 |
| 58 | 中 | 上下文与长任务 | `remote_compact_v2` | `REMOTE_COMPACT_V2_ENABLED` | 远端压缩 v2 默认关,显式开启后生效 |
| 59 | 中 | 上下文与长任务 | `retained_context` | `IHUI_RETAINED_CONTEXT_ENABLED` | 保留上下文默认关,显式开启后生效 |
| 60 | 中 | 上下文与长任务 | `turn_token_usage` | `IHUI_TURN_TOKEN_USAGE_ENABLED` | 回合 token 用量事件默认关,显式开启后生效 |
| 61 | 高 | 工具执行与沙箱 | `agent_network_rule_amendments` | `AGENT_NETWORK_RULE_AMENDMENTS_ENABLED` | 网络规则修正案默认关,显式开启后生效 |
| 62 | 高 | 工具执行与沙箱 | `exec_capture_policy` | `EXEC_CAPTURE_POLICY_ENABLED` | 捕获策略默认关,显式开启后生效 |
| 63 | 高 | 工具执行与沙箱 | `exec_shell_detect` | `EXEC_SHELL_DETECT_ENABLED` | shell 探测默认关,显式开启后生效 |
| 64 | 高 | 通用 | `ai_dev_no_auth` | `AI_DEV_NO_AUTH` | 安全护栏默认关:免鉴权只在本地开发显式开启,且须 JWT_SECRET 为空才生效;生产关闭是正确的安全姿态 |
| 65 | 高 | 通用 | `mcp_permission_profiles` | `MCP_PERMISSION_PROFILES_ENABLED` | 权限档案注入默认关,显式开启后生效 |
| 66 | 高 | 通用 | `mcp_permissions_instructions` | `MCP_PERMISSIONS_INSTRUCTIONS_ENABLED` | 权限说明注入默认关,显式开启后生效 |

## 灰度中

- `cookie_refresh`（COOKIE_REFRESH_ENABLED）：当前 true，owner app.services.publish.cookie_refresh_daemon
- `checkin_cron_enabled`（CHECKIN_CRON_ENABLED）：当前 true，owner app.services.checkin_scheduler
- `token_compaction`（TOKEN_COMPACTION_ENABLED）：当前 true，owner app.core.llm_gateway

## 第一批放量（已执行 2026-12-05）

按"先观测、后行为"的顺序，第一批只放量**只记录/只追加、不改成功语义**的四项，代码默认值已改为开：

- `agent_auto_compact_window`：只登记 usage/prefill 观测，不改压缩判定。
- `agent_executed_tool_calls`：已执行工具调用经 request metadata 回灌。
- `agent_tool_call_trace`：工具调用里程碑事件，纯记录。
- `agent_tool_verifier`：工具结果事后校验，只追加 `_verify` 结论。

回滚方式：对应环境变量显式设 `false`（`AGENT_AUTO_COMPACT_WINDOW_ENABLED` / `AGENT_EXECUTED_TOOL_CALLS_ENABLED` / `AGENT_TOOL_CALL_TRACE_ENABLED` / `AGENT_TOOL_VERIFIER_ENABLED`），无需改代码。

观察指标（下一批前至少观察一个完整工作周期）：

- `_verify` 命中率：工具结果里 `_verify.ok=false` 的占比与工具族分布。
- 工具链路事件量：trace 里程碑条数是否与工具调用数配平。
- 上下文体积：executed_tool_calls 回灌后的请求体增量。
- 压缩事件：auto_compact_window 记账是否出现异常跳变。

## 第二批放量（已执行 2026-12-05）

- `agent_perception_context`：感知总线消费，默认开。同一轮 ≥2 项感知（语音/截图/OCR）时按时间与预算装配一条上下文；单条不重排；失败降级不阻塞。回滚：`AGENT_PERCEPTION_CONTEXT_ENABLED=false`。

## 第三批放量（已执行 2026-12-05，第一组）

- `sse_contract_validate`：默认开。只按 `SSE_EVENT_CONTRACTS` 校验事件名与必填字段，漂移只告警，不改写帧、不阻断流；校验自身异常即降级。回滚：`SSE_CONTRACT_VALIDATE_ENABLED=false`。
- `mcp_world_state_tools`：默认开。把延迟工具命名空间描述并入工具清单，纯上下文渲染、不新增可执行工具。回滚：`MCP_WORLD_STATE_TOOLS_ENABLED=false`。

同笔修复：`154bc6c2d` 提交里 `capability_matrix.py` 与 `agent_loop_v2.py` 残留的未解决冲突标记（后者在 Python 里是语法错误，ai-service 无法启动），已按两侧语义取并集清除，`py_compile` 四文件复验通过。

## 第三批放量（已执行 2026-12-05，第二组）

- `mcp_model_tools`：默认开，三处同改（`mcp_server` / `background_tasks` / `task_executors`）消除默认值漂移。开启后后台 sleep 时长经 `validate_sleep_duration` 校验（上限 12 小时，越界立即返回 error、不进休眠），完成通知的 Message.metadata 追加 `async_notification` 投影（附加键，旧消费方不识别无副作用）。回滚：`MCP_MODEL_TOOLS_ENABLED=false`。

## 第三批放量（已执行 2026-12-05，第三组）

- `llm_provider_config`：默认开。api_base 经 `ProviderConfig` 归一（只去掉末尾斜杠，避免拼出 `//v1`），校验失败降级返回原值、绝不改坏地址。回滚：`LLM_PROVIDER_CONFIG_ENABLED=false`。

## 不放量结论（2026-12-05 实测）

- `mcp_office_tools`：**维持默认关**。依赖宿主机 LibreOffice，本机实测 `C:\Program Files\LibreOffice\program\soffice.exe` 不存在、PATH 无 `soffice`，开启即"模型可见、调用必败"。等办公环境就绪（装 LibreOffice 或改只读降级）后再评估。

第三批放量至此收口：台账内第三批候选 5 项，4 项已开（`sse_contract_validate` / `mcp_world_state_tools` / `mcp_model_tools` / `llm_provider_config`），1 项因环境依赖维持关并写明理由。

## 第三批放量（已执行 2026-12-05，第四组 / 第五组）

第四组（纯观测 / 纯元数据，零行为风险，显式 false 回滚）：

- `turn_token_usage`：按模型分组发 `turn_token_usage` 指标事件，不改主流程。
- `agent_stream_events`：ResponseItem 归一化为回合项，仅存内部观测 `_last_stream_turn_item`，不改对外流事件。
- `engine_git_metadata`：telemetry 附 git 元数据（remote_urls 脱敏）。
- `engine_thread_originator`：线程创建/恢复处 originator 解析归一。
- `engine_installation_id`：只读既有 installation_id 附 telemetry，绝不创建文件。

第五组（engine 纯附加 / 惰性）：

- `engine_turn_metadata`：turn telemetry 附 `client_metadata` 投影事件。
- `engine_message_history`：**必须同时配 `IHUI_MESSAGE_HISTORY_PATH` 才落盘**，路径为空零副作用。
- `engine_file_watcher`：只持有 `FileWatcherRouter` 纯路由层，需调用方显式 `subscribe` 才分发，不启动轮询。
- `engine_feature_flags`：`capabilities.featureFlags` 附加键。

## 剩余 52 项分档结论（2026-12-05，逐条判定）

排掉已放量的，台账里还剩 52 个默认关条目。按"能不能安全开"分四档，不再逐个盲试：

**A 档 · 安全护栏（8 项，设计上就该默认关，开 = 削弱防线，不放量）**

`ai_dev_no_auth`（免鉴权）、`mcp_allow_private_endpoints`（SSRF 面）、`exec_shell_detect`、`exec_capture_policy`、`agent_network_rule_amendments`、`agent_exec_policy_amendments`（会写 rules 文件扩大放行面）、`mcp_permission_profiles`、`mcp_permissions_instructions`。

**B 档 · 消耗 token / 外部成本（11 项，零付费红线，不主动放量）**

`ab_test`（shadow call）、`agent_rerank_llm`、`agent_self_healing`、`agent_startup_prewarm`（会增加一次预热请求）、`dream`、`meta_learner`、`news_cron`、`self_eval`、`skill_evolution`、`self_media_cron`、`agent_compaction_llm`。

**C 档 · 依赖外部环境 / 凭证（8 项，环境未就绪）**

`mcp_office_tools`（本机无 LibreOffice）、`edge_first_local`（云端无边缘端点）、`workbuddy_tasks_enabled` / `workbuddy_tasks_live_run` / `workbuddy_tasks_behavior_driver_enabled`（第三方平台真实读写）、`checkin_minimax_server_refresh`（号池轮换并发会 invalid_grant）、`engine_rollout_archive`（导出目录 gzip 写盘）、`engine_rollout_truncation`（改变导出内容）。

**D 档 · 上下文/行为增强（25 项，改模型可见上下文，需 A/B 证据，暂不放量）**

`agent_additional_context`、`agent_context_fragments`、`agent_instructional_fragments`、`agent_session_prefix`、`agent_world_state_sections`、`agent_team_relay`、`agent_guardian_review_reminder`、`agent_reasoning_effort_pin`、`agent_context_anchor_check`（会回读文件片段注入上下文）、`agents_md_state`、`llm_concurrent_reasoning_summaries`、`llm_responses_assembly`、`mcp_elicitation_pause`、`mcp_openai_file_rewrite`、`patch_diff`、`rag_parent_child_enabled`、`retained_context`、`remote_compact_v2`、`engine_editor_state`、`engine_voice_realtime_context`、`agent_compaction`、`agent_compaction_retention_budget`、`agent_compaction_retention_image_budget`。

开这档的前置条件：先在 bench 里加对应的任务族断言（上下文增益可量化），再按"改一组、跑一次 golden + 一次真跑"的节奏放。

## 第六批放量（2026-12-05，从 D 档捞出一项）

`llm_responses_headers` 原归 D 档（怕改请求头），逐行读实现后改判：这条路径**同时挂着原图档能力闸** `_apply_original_image_detail_policy`，默认关等于闸永久不生效——厂商不支持 `original` 图像 detail 档也照原样把原图发出去，上游要么 400、要么自行降采样，而账面写着有闸。这是静默失真，不是"增益待证"的行为增强。

- beta 特性头 / turn-state 头只在 `LLM_CODEX_BETA_FEATURES` / `LLM_CODEX_TURN_STATE` 非空时产出；空环境头集合与接线前逐字节一致（断言 `zero_diff=True`）
- 任何异常均降级跳过，不改既有头、不阻塞请求
- 台账 default 改 true；测试拆「默认 on 零差异」与「显式 false 回滚」两例

台账门禁读数：默认关 66 → 65 → 59 → 55 → **54**（本批）。剩余 D 档 24 项。

## 五条路线的"装车"实证（2026-12-05 现读）

| 路线 | 载体 | 实证 |
| --- | --- | --- |
| 模型质量评测 | `bench/model_matrix.py` + `run_model_matrix.py` | 真跑 `agnes/agnes-3.0-flash --limit 1`：1/1 PASS、4 轮、355 token、137.2 秒；dry-run 链路正常 |
| 能力放量 | `bench/capability_rollout.py` + 台账 | 前后六批共放量 19 项（4+1+4+5+4+1）；`--json` 现读 pending 由 61 降到 51，台账门禁现读默认关 54 个 |
| 执行后校验 | `tool_result_verifier.py` | 六家族（write/edit/run/search/mutate/unknown）+ mcp 前缀与驼峰归一；旧 22 例 + 新 12 例全绿 |
| 感知统一装配 | `perception_context.py` | stt（`voice_stt.py:455`）与 vision（`vision_helper.py:224`）已接线，工具回包桥在 `agent_loop_v2` 三处注入；OCR 无产品执行通道（`model_catalog_policy.py:105` 明载），`from_ocr_result` 为预留 |
| 评测常态化 | `bench/README.md` | 两档定义 + 实测基线：`tasks_v1` 47/47、`tasks_convo_golden` 30/30（golden 全量） |

一个必须记住的教训：`bench/model_matrix.py`、`bench/capability_rollout.py`、`bench/run_model_matrix.py` 三个文件此前**只在工作区、HEAD 里查不到**——即"说的已提交、链上并没有"。`git cat-file -e HEAD:<path>` 逐个核过之后才补进链。往后凡是报"已落地"，一律附 `git cat-file -e` 或 `ls-remote` 的现读结果，不接受口头结论。

## 第七/八批放量（2026-12-05，两项双门控惰性）

这两项都归 D 档（怕"改行为"），逐行读实现后改判：它们都有第二道门，第二道不通就零行为，属于"接线已就绪、等入参"的形态，和第三批那几项同性质。

- `agent_reasoning_effort_pin`：第二道门是 `AGENT_REASONING_EFFORT_PIN_MODELS` 模型白名单，默认空 ⇒ `_build_reasoning_effort_pin_from_env()` 永远返回 `None`，采样参数与现状逐零差异。要真钉扎必须显式配白名单。
- `engine_editor_state`：第二道门是调用方传带 `active_file` 的 `editor_state`。现读事实是**全仓客户端 0 处传 `editorState`**（web/RN 都搜过），所以默认开等于零行为；等桌面端/IDE 接上入参，"活动文件 > 同目录 > 其他"的检索排序自动生效。

测试：reasoning pin 11 例、editor state 50 例（把"默认关"断言改成"默认开 + 显式 false 回滚"两组）；九个相关测试文件一次跑 **172 passed in 39.22s**。

台账门禁读数链：66 → 65 → 59 → 55 → 54 → **52**。

pytest 在本机恢复了：`-q -n 0 -p no:cacheprovider --timeout=90` 单文件 1.5 秒、九文件 39 秒。之前"卡死两分钟"是可复现的暂时现象（并发会话抢占 CPU），不是代码问题——**不要把它当成绕过测试的理由**。

## 第九/十批放量（2026-12-05，两项默认开 + 一个真 bug）

### 第九批 `patch_diff`：用体积实测算净收益

`apply_patch` 回执要不要附带 unified diff，是个纯粹的 token 经济学问题。本机实测（`probe-patchdiff.py`，60 行文件改 3 行）：

| 档位 | 回执体积 | 是否带 diff |
| --- | --- | --- |
| 关闭（旧默认） | 199 字符 | 否 |
| 开启 | 371 字符 | 是（3 行改动含上下文） |

模型为确认「我刚才到底改了哪几行」去 `read_file` 同一个文件要 1308 字符。也就是说：**只要回读概率高于约 13%，开这一档就是净省**，实测一次净省 1136 字符。默认值改 true，显式 `PATCH_DIFF_ENABLED=false` 回滚。

顺手修了上一批遗留：第三批把 `sse_contract_validate` 放量成默认 on 时，`test_sse_contract_off_no_warning` 没跟着加显式 false，一直在告警（不是 patch_diff 引起的，是它本来就红）。改准后 misc wiring 13 例全绿。

### 第十批 `agent_context_anchor_check`：装车验证查出一个真 bug

这一项按原注释是「先灰度观察零调用零开销，验证后再放量」。验证时写了四组断言直跑实现（`verify-wired-anchor.py`），第三组当场暴露问题：

历史里明明写着 `D:\DevCaches\Temp\...\demo.py`，自检却判 `missing` 并追加了一条 353 字符的重读消息。根因在 `_history_text_excluding_current_tool_calls`：

```python
start = 0
if messages and 末条是 assistant+tool_calls:
    start = len(messages) - 1
for msg in messages[:start]:   # ← start 为 0 时这里是空切片！
```

不排除末条时 `start=0` 让 `messages[:0]` 恒为空串，`history_text` 永远是 `""` ⇒ **任何带路径参数的工具调用都被判 missing** ⇒ 每轮重复重读、上下文无限膨胀。初值改成 `len(messages)`。

四组断言修复后全过：默认关零开销；历史已有该文件 ⇒ `missing=[]` 不重读不追加；历史缺失 ⇒ 回源重读补一条 user 消息（30 行文件 353 字符，上限 2000）；无路径参数 ⇒ `checked=0` 零行为。

新增两条用例钉住：`test_default_on_after_rollout`（不设 env 默认开）、`test_anchor_present_when_last_message_not_assistant`（末条是 user 时也必须认出历史里的锚点，正是本次 bug 的复现场景）。16 例全绿。

这件事反过来证明「装车验证」这一步不能省：单测覆盖了函数本身、覆盖了「末条是 assistant」的主路径，唯独没覆盖「末条不是 assistant」的回建形态，而 bug 恰恰只在那条路径上现形。

### 读数

台账默认关：52 → 51（第九批）→ **50**（第十批）。`capability_rollout` pending：49 → 48 → **47**。

### 放量前必须回答的三个问题（本轮形成纪律）

- 开这一档，**最坏情况**是什么？（第十批原本会是「每轮重复重读、上下文膨胀」——因为查出来了才没发生）
- 关掉它，**是不是真的零差异**？（`_history_text_...` 那个 bug 在关的时候完全不可见，所以「关=零差异」和「开=不出事」是两件独立要验的事）
- 收益**能不能量**？（patch_diff 量到 +172 vs 1308；anchor_check 量到省一次 read_file 往返）

## 第十一批（2026-12-05，团队接力放量 + 三项假开关现形 + 修腐测试）

### `agent_team_relay` 默认开

装车实测四组断言（`verify-wired-teamrelay.py` 直跑 `_inject_team_relay_context`）：

- 无任何接力上下文 ⇒ system 零改动，`_team_relay_info` 只记 `{enabled: true, injected: false}`
- 传 `summary_context` ⇒ 注入成功，system 从 4 字符变 94 字符且含摘要原文
- 显式 false ⇒ `_team_relay_info` 保持 None、system 逐字节不变
- 黑板 `team.relay.summary` ⇒ 同样注入成功

射程现读：无 `team_context` 且黑板无该 key 时 `_resolve_team_relay_context` 直接返回空、零 IO 零注入；注入体上限 4000 字符；任何异常降级不阻塞主循环。普通 run 唯一可见差异是 `result.team_relay` 从 None 变成带 `injected: false` 的字典。

### 三项「假开关」现形——台账判据升级

本轮给台账补了一条新判据：**不只看「env 有没有被读取」，还要看「读到的值有没有被用于分支」**。做法是从 env 出现的那一行向上找所属函数，再全仓搜该函数被谁调用（`probe-candidate-wiring2.py`）。

结果三项被判 GHOST：定义了 `_xxx_from_env()` 函数，但函数零调用：

- `mcp_elicitation_pause`（`mcp_server.py:198`）
- `mcp_openai_file_rewrite`（`mcp_server.py:209`）
- `agent_exec_policy_amendments`

**开启这三项等于零行为**。它们不是「接线已就绪、等放量」，而是「接线还没开始」。台账 reason 已逐条写明这一点，防止后续按「待放量」误分派、也防止再拿「已登记」当「已接线」。

（第一次跑这个判据时我的脚本判错了 15 项——因为只匹配了「env 出现在 def 行」这一种形态，而这些 env 都在函数体内。从 env 行向上回溯所属函数后才对。工具自己也会骗人，判据必须先用已知案例校准。）

### 修腐测试：`test_agent_loop_team_relay.py` 从 10 红到 10 绿

跑该文件时 10 例全红，且显式 `AGENT_TEAM_RELAY_ENABLED=false` 照样全红 ⇒ 与本轮放量无关，是早就烂了：

- 11 处 mock LLM 签名是 `(messages, tools)`，主循环后来多传了 `tool_choice` ⇒ 每轮 `TypeError` + 3 次退避重试（1.1s / 2.3s / 4.8s），单例耗时 20~30 秒，整文件 3 分钟。批量补 `**kwargs` 后 9 例即绿。
- 剩 1 例 `test_relay_disabled_default_no_side_effect` 还压着两个假设：一是「默认关闭」（现在是默认开，要显式 set false），二是「最小对话只调 1 次 LLM」。后者实测现在会调 2 次，且把 verifier / perception / team_relay 全显式关掉仍是 2 次 ⇒ 属其他能力的既有行为，不是接力该守的语义。断言改为逐条检查 system 不被接力污染（`len(sys_seen) >= 1` + 每条都不含「团队接力摘要」且以原 system 开头）。

修完 10 例全绿（3 分 05 秒，慢在 Redis 连接超时降级，不是用例逻辑）。

### 读数

台账默认关：50 → **49**。`capability_rollout` pending：47 → **46**。

### 并发合并

本地与 origin 分叉（本地 7 个提交、远端 2 个）。双侧改动交集只有 1 个文件 `apps/extension/tests/page-context-bar.test.tsx`：远端 `068f13919` 修类型（`Mock` 泛型 → `ReturnType<typeof vi.fn>`），本地 `206343df5` 是它之上的语义重构。diff 核实本地版已包含远端类型修法 ⇒ 取本地版；其余 4 项远端独有原样保留。合并提交 `34dc7955c`，推送后三方同源。

  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 能力放量计划

## 并发提交对齐的两个坑（2026-12-05 实测）

- `git fetch --no-verify` **不是合法参数**，`git fetch` 没有 `--no-verify`。加了这个参数 fetch 直接报 usage 错误、`FETCH_HEAD` 保持旧值，于是"对齐远端"其实对齐到了过期提交，合并 base 全错。正确写法就是 `git fetch --no-tags origin main`，并且要看它输出的 `62e73df6c..ab1634846  main -> origin/main` 才算拿到新值。
- 并发会话会 force-push 回退远端（本次 origin 一度从 `ab1634846` 变 `0e5100c2f` 又变回来）。判"我是不是落后"只能以**当次 `ls-remote`** 为准，`git log`、`FETCH_HEAD`、缓存 ref 都可能过期。

本次合并的处置：本地与远端交集只有 1 个文件 `apps/cli/src/tools/ai-endpoints.generated.ts`（生成物，双方都重新生成过）。做法是以远端树为底，把本地 `62e73df6c..HEAD` 的改动整体覆盖上去（交集仅此一个生成物，覆盖后重跑生成器即一致），再建双亲合并提交。合并提交 `e71892022`，终态 `7900cbeb9`。