# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""V3 #57 能力矩阵:默认关能力台账 + 开机自检。

背景(2026-09-26 立):
    ai-service 存在多个「移植完成但 env 默认关」的能力(AGENT_COMPACTION 系列、
    AGENT_SELF_HEALING / AGENT_BUDGET / AGENT_TEAM_RELAY、ENGINE_* 元数据开关、
    各调度器开关等),散落在 core/services/routers 各处,无人能一句话说清
    「生产上哪些能力是关的」。本模块把全部 feature env 收敛成单一事实源。

category 三值语义(必须如实区分,**不许把灰度类标注为缺陷**):
    - 开关类:功能已移植完成,env 默认关,等待显式放量(部署策略而非缺陷);
    - 灰度类:AGENT_COMPACTION 系列专属 —— 有完整灰度放量体系
      (services/compaction_canary.py,MODE off/ratio/full + CANARY_PERCENT
      按 session_id 稳定哈希),「默认关/未设置」是其设计语义(legacy 路径);
    - 门控类:行为护栏,默认开(可临时关)或默认关(可临时开),
      如 file_watcher / elicitation pause / 工具审批。

条目来源:2026-09-26 全量 grep ``os.environ.get`` / ``os.getenv`` 于 app/ 下
枚举所得(对账判据见 scripts/check-capability-matrix.mjs),不凭记忆登记。
静态对账门保证:矩阵登记的 env 在代码里真实存在;代码里新增的默认关 env
未登记进矩阵即红(防止绕过台账)。

已知盲区(2026-10-31 取证;同日 seat-e2 已补,见下"settings 族"档):由 pydantic settings
字段承载的默认关开关不经 ``os.environ`` 直读 —— 旧 J2「台账逃逸」看不见它们(不报红),
旧 J1「幽灵条目」又不许将这类 env 登记成结构化条目(一登记即红)。2026-10-31 起门新增
J4 档(settings 族默认关布尔字段进红域)并对 settings 族派生 env 名免 J1 检;这类条目
带 ``"settings_field": "<字段名>"``,其 current 必须走 ``current_for_entry()`` 读 settings
(见下),否则 ``.env``-only 配置下会出现"台账说关、实际在跑"的第二型不可知(真机实测
2026-10-31:调度在跑而 os.environ 无该键)。
逐条现状与判据详见 ``CAPABILITY_MATRIX`` 列表体内的 settings 族注记与本门头注。

对外接口:
    - ``CAPABILITY_MATRIX``:静态登记(key/env/default/category/owner_module/
      doc_ref/reason_if_off);
    - ``get_capability_matrix()``:每次调用实读当前状态生成 current 字段
      (绝不缓存 —— 台账必须反映当前进程真实状态;取数单源 ``current_for_entry()``:
      普通行读 os.environ,settings 族行读 settings 字段真值);
    - ``format_matrix_text()``:对齐文本表格,供启动日志与端点共用;
    - ``log_capability_matrix()``:lifespan 启动阶段调用,logger.info 输出台账;
    - ``router``:GET /api/admin/capabilities,role_id >= 1 才可读
      (沿用 main.py audit_recent 的管理员判据;ai-service 既有 /api/admin/*
      路由多只依赖 JWTAuthMiddleware 全局认证,本端点取更严的一档)。
"""

from __future__ import annotations

import logging
import os
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from app.core.jwt_auth import require_request_user_id

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# 静态台账。default 字段 = 代码中字面默认值;current 由 get_capability_matrix()
# 每次实读 os.environ 生成。doc_ref 指向 env 的权威读取点。
# ---------------------------------------------------------------------------
CAPABILITY_MATRIX: list[dict[str, str]] = [
    # ============ 灰度类(AGENT_COMPACTION 系列灰度放量体系,compaction_canary.py)============
    {
        "key": "agent_compaction",
        "env": "AGENT_COMPACTION_ENABLED",
        "default": "false",
        "category": "灰度类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1083",
        "reason_if_off": "终态(非欠账):这是 legacy 布尔开关,压缩的实际生效由 AGENT_COMPACTION_MODE(off/ratio/full,按 session_id 灰度)+ CANARY_PERCENT 决定;开这个布尔等于绕过灰度顺序。要整体关压缩用 MODE=off,要放量用 ratio→full",
    },
    {
        "key": "agent_compaction_llm",
        "env": "AGENT_COMPACTION_LLM_ENABLED",
        "default": "false",
        "category": "灰度类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1094",
        "reason_if_off": "终态(非欠账):LLM 语义压缩只在 MODE=full 或本开关显式 on 时生效,本开关是 full 之外的单独试跑通道;放量走 MODE 比例灰度,不靠这个布尔",
    },
    {
        "key": "agent_compaction_mode",
        "env": "AGENT_COMPACTION_MODE",
        "default": "(未设置=legacy)",
        "category": "灰度类",
        "owner_module": "app.services.compaction_canary",
        "doc_ref": "app/services/compaction_canary.py:142",
        "reason_if_off": "灰度总闸 off/ratio/full,未设置即 legacy 行为(默认与现状逐零差异)",
    },
    {
        "key": "agent_compaction_canary_percent",
        "env": "AGENT_COMPACTION_CANARY_PERCENT",
        "default": "100(MODE 未设置时不生效)",
        "category": "灰度类",
        "owner_module": "app.services.compaction_canary",
        "doc_ref": "app/services/compaction_canary.py:153",
        "reason_if_off": "灰度比例,仅 MODE 设置后按 session 稳定哈希生效",
    },
    {
        "key": "agent_compaction_context_limit",
        "env": "AGENT_COMPACTION_CONTEXT_LIMIT",
        "default": "0",
        "category": "灰度类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1105",
        "reason_if_off": "0=不启用压缩触发阈值,随灰度体系一并放量",
    },
    {
        "key": "agent_compaction_retention_budget",
        "env": "AGENT_COMPACTION_RETENTION_BUDGET_ENABLED",
        "default": "true",
        "category": "灰度类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1137",
        "reason_if_off": "已放量(2026-12-05 第十六批):默认开;只作用于压缩产物保留区段,纯确定性零 LLM,无保留区/预算内/异常一律原样返回;预算 AGENT_COMPACTION_RETENTION_BUDGET_TOKENS 默认 64000,低窗模型可下调;显式 false 回滚",
    },
    {
        "key": "agent_compaction_retention_image_budget",
        "env": "AGENT_COMPACTION_RETENTION_IMAGE_BUDGET",
        "default": "true",
        "category": "灰度类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1215",
        "reason_if_off": "已放量(2026-12-05 第十六批):默认开;图片按 1200 占位 token 计入保留判定,属计量口径修正(否则大图在预算里等于不存在);显式 false 回滚",
    },
    # ============ 开关类(默认关,移植完成待放量)============
    {
        # P0-7 上下文锚点自检(唯一 env 读取点 context_anchor_check.py:38)。
        "key": "agent_context_anchor_check",
        "env": "AGENT_CONTEXT_ANCHOR_CHECK_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.core.context_anchor_check",
        "doc_ref": "app/core/context_anchor_check.py:38",
        "reason_if_off": "已放量(2026-12-05 第十批):默认开,工具下发前自检路径锚点是否仍在上下文,"
        "缺失即回源重读补回(片段上限 2000 字符),省掉模型整次 read_file 往返;"
        "历史里已有该文件则不重读不追加、无路径参数零行为、异常一律降级不阻断;设 false 即回滚。"
        "放量前实测查出并修掉 `_history_text_excluding_current_tool_calls` 的 start 初值 bug"
        "(不排除末条时切片恒空 ⇒ 每轮误判 missing 重复重读),已加回归用例钉住",
    },
    {
        # V3 #52:RRF 融合常数 k(唯一 env 读取点 rag.py:76)。
        "key": "rag_rrf_k",
        "env": "RAG_RRF_K",
        "default": "60",
        "category": "开关类",
        "owner_module": "app.services.rag",
        "doc_ref": "app/services/rag.py:76",
        "reason_if_off": "非开关而是融合常数:未设置即用论文默认 60,非法/非正数回退默认",
    },
    {
        # 父子块 small-to-big 摄取/检索开关(唯一 env 读取点 rag.py:106)。
        "key": "rag_parent_child_enabled",
        "env": "RAG_PARENT_CHILD_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.rag",
        "doc_ref": "app/services/rag.py:106",
        "reason_if_off": "已放量(2026-12-05 第十四批):默认开;bench/rag_parent_child_bench 在 30 篇/180 条自动金标上实测 top-3/5 召回与基线持平(top-1 差 2.2%,不显著);入库走 vector_memory.embed_many 批量,N 子块 1 次远端调用;显式 0/false 回滚整篇入库",
    },
    {
        # 二段 LLM 重排的总开关。上一版本条注释把它写成"构造入参 rag_llm_rerank_enabled"
        # 是错的(那个标识符全仓不存在),真读取点在此,默认关 ⇒ 恒降级为一阶段融合。
        "key": "agent_rerank_llm",
        "env": "AGENT_RERANK_LLM_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.reranker",
        "doc_ref": "app/services/reranker.py:73",
        "reason_if_off": "每次检索都对 top-K 候选过一遍 LLM 打分,属持续性模型开销;llm_rerank_enabled() 每次调用实读 env,改 env 即热生效,不必重启",
    },
    {
        "key": "agent_rerank_llm_top_k",
        "env": "AGENT_RERANK_LLM_TOP_K",
        "default": "20",
        "category": "开关类",
        "owner_module": "app.services.reranker",
        "doc_ref": "app/services/reranker.py:78",
        "reason_if_off": "非开关而是候选数上限:未设置即用默认 20,非法值回退默认",
    },
    {
        "key": "agent_budget",
        "env": "AGENT_BUDGET_ENABLED",
        # 批次 3(2026-11-06):成本护栏由默认关改为**默认开** —— 阈值仍走 Redis
        # hub:budget:config 覆盖 + 代码默认,开关只决定"执不执行这套阈值"。
        # 默认关等于没有护栏,超支只能靠账单事后发现;运维可显式置 off 关闭。
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:262",
        "reason_if_off": "显式置 off 时预算硬约束整体不执行(默认 true=执行);阈值本身仍由 Redis hub:budget:config 覆盖,不是代码写死",
    },
    {
        "key": "agent_team_relay",
        "env": "AGENT_TEAM_RELAY_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:_team_relay_enabled_from_env",
        "reason_if_off": (
            "已放量(2026-12-05 第十一批):默认开。射程现读:开启后仍需显式 team_context "
            "或黑板 team.relay.summary 才注入,两者都没有时 _resolve_team_relay_context "
            "返回空、零 IO、零注入;注入体上限 4000 字符;任何异常降级不阻塞主循环。"
            "无团队上下文的普通 run 唯一可见差异是 result.team_relay 从 None 变成 "
            "{enabled:true,injected:false}。设 false 即回滚到完全不碰接力的旧路径"
        ),
    },
    {
        "key": "agent_self_healing",
        "env": "AGENT_SELF_HEALING_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:756",
        "reason_if_off": "工具失败后自动重试要再烧一轮模型调用,失败密集时开销不可控;_self_healing_enabled_from_env() 每次调用实读 env,另有 AGENT_SELF_HEAL_MAX_PER_RUN(默认 1)封顶",
    },
    {
        "key": "agent_exec_policy_amendments",
        "env": "AGENT_EXEC_POLICY_AMENDMENTS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:1703",
        "reason_if_off": "执行策略修正案默认关。**当前无消费点**:2026-12-05 全量扫过,定义"
        "函数 `_..._from_env` 之外零调用(probe-candidate-wiring2.py),开启等于零行为;"
        "接进审批链之前不得算作「已接线待放量」",
    },
    {
        "key": "ab_test",
        "env": "AB_TEST_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.ab_test_scheduler",
        "doc_ref": "app/services/ab_test_scheduler.py:115",
        "reason_if_off": "shadow call 每次消耗模型调用,与零付费红线冲突;ABTestScheduler 支持 set_enabled(True) 运行时热激活",
    },
    {
        "key": "dream",
        "env": "DREAM_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.dream_scheduler",
        "doc_ref": "app/services/dream_scheduler.py:94",
        "reason_if_off": "梦境固化是定时批量模型调用,属持续性开销;DreamScheduler 支持 set_enabled(True) 运行时热激活",
    },
    {
        "key": "meta_learner",
        "env": "META_LEARNER_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.meta_learner_scheduler",
        "doc_ref": "app/services/meta_learner_scheduler.py:99",
        "reason_if_off": "元学习调度是定时批量模型调用;MetaLearnerScheduler 支持 set_enabled(True) 运行时热激活",
    },
    {
        "key": "news_cron",
        "env": "NEWS_CRON_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.news_scheduler",
        "doc_ref": "app/services/news_scheduler.py:115",
        "reason_if_off": "资讯每日自动刷新会持续消耗模型调用;NewsScheduler 只在 start() 读一次 env,热开必须重启进程 —— 八条里唯一不支持热激活的",
    },
    {
        "key": "self_media_cron",
        "env": "SELF_MEDIA_CRON_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.self_media_scheduler",
        "doc_ref": "app/services/self_media_scheduler.py:108",
        "reason_if_off": "自媒体定时发布默认关,显式开启后生效",
    },
    {
        "key": "skill_evolution",
        "env": "SKILL_EVOLUTION_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.skill_evolution_scheduler",
        "doc_ref": "app/services/skill_evolution_scheduler.py:89",
        "reason_if_off": "Skill 自进化迭代是持续模型开销;SkillEvolutionScheduler 支持 set_enabled(True) 运行时热激活",
    },
    {
        "key": "self_eval",
        "env": "SELF_EVAL_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.skill_scheduler",
        "doc_ref": "app/services/skill_scheduler.py:200",
        "reason_if_off": "Skill 自评估要对每个技能跑模型;SkillScheduler.run_chain 每次实读 env(SELF_EVAL_ENABLED),改 env 即热生效",
    },
    {
        "key": "cookie_refresh",
        "env": "COOKIE_REFRESH_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.publish.cookie_refresh_daemon",
        "doc_ref": "app/services/publish/cookie_refresh_daemon.py:56 + app/main.py:532",
        "reason_if_off": "2026-12-05 放量第二十五批:默认已开。发布账号保活是长期要求;"
        "main.py lifespan 经 ensure_started() 拉起,keepalive 中心/session_keeper 接管时"
        "不重复起(单调度源)。显式 COOKIE_REFRESH_ENABLED=false 即回滚",
    },
    {
        # 2026-12-05 放量第三批第四组：附加事件（remote_urls 脱敏），不改主流程。
        "key": "engine_git_metadata",
        "env": "ENGINE_GIT_METADATA_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:608",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,telemetry 附 git 元数据(repo_root/脱敏 remote/head/has_changes);设 false 即回滚",
    },
    {
        # 2026-12-05 放量第三批第四组：纯元数据（线程 originator 归一）。
        "key": "engine_thread_originator",
        "env": "ENGINE_THREAD_ORIGINATOR_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:619",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,线程创建/恢复处解析 originator 并归一挂到 thread;设 false 即回滚",
    },
    {
        # 2026-12-05 放量第三批第四组：只读 telemetry（绝不创建 installation_id 文件）。
        "key": "engine_installation_id",
        "env": "ENGINE_INSTALLATION_ID_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:628",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,只读既有 installation_id 附加 telemetry(不写文件);设 false 即回滚",
    },
    {
        # 2026-12-05 放量第三批第五组：纯观测（client_metadata 投影附加事件）。
        "key": "engine_turn_metadata",
        "env": "ENGINE_TURN_METADATA_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:642",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,turn telemetry 附 client_metadata 投影事件;设 false 即回滚",
    },
    {
        # 2026-12-05 放量第三批第五组：需配 IHUI_MESSAGE_HISTORY_PATH 才落盘，路径空零副作用。
        "key": "engine_message_history",
        "env": "ENGINE_MESSAGE_HISTORY_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:653",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,但未配 IHUI_MESSAGE_HISTORY_PATH 时不落任何文件;设 false 即回滚",
    },
    {
        "key": "engine_rollout_archive",
        "env": "ENGINE_ROLLOUT_ARCHIVE_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:519",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,只压冷文件(mtime 早于 168h 且 ≥1KB,同目录 30 分钟节流),热文件不受影响;单文件失败只记 errors",
    },
    {
        "key": "engine_rollout_truncation",
        "env": "ENGINE_ROLLOUT_TRUNCATION_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:530",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,第二道门是入参 truncateAfterTurnId,不带时导出全量、带了才按回合截断",
    },
    {
        # 2026-12-05 放量第三批第五组：纯附加键（capabilities.featureFlags）。
        "key": "engine_feature_flags",
        "env": "ENGINE_FEATURE_FLAGS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:698",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,经注册表解析生效集并以 capabilities.featureFlags 暴露;设 false 即回滚",
    },
    {
        "key": "agents_md_state",
        "env": "IHUI_AGENTS_MD_STATE_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:441",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,改用 AgentsMdState 增量注入(同内容不重复贴、变更发 REPLACEMENT、删除发 REMOVAL);失败静默降级",
    },
    {
        # 2026-12-05 放量第三批第四组：纯观测（只发指标事件，不改主流程）。
        "key": "turn_token_usage",
        "env": "IHUI_TURN_TOKEN_USAGE_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:597",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,按模型分组发 turn_token_usage 指标事件;设 false 即回滚",
    },
    {
        "key": "retained_context",
        "env": "IHUI_RETAINED_CONTEXT_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:2360",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,线程持有账本、每轮记录已投递用户指令并可导出/回滚;只做记账不改压缩判定",
    },
    {
        # 2026-12-05 放量第三批第二组：默认已开（sleep 时长校验 + async 通知投影，
        # 三处同改：mcp_server / background_tasks / task_executors）；显式 false 即回滚。
        "key": "mcp_model_tools",
        "env": "MCP_MODEL_TOOLS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.background_tasks",
        "doc_ref": "app/services/background_tasks.py:83",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,sleep 时长按 12h 上限校验、完成通知附 async 投递投影;设 false 即回滚",
    },
    {
        # 2026-12-05 放量第三批：纯诊断，默认已开；显式 false 即回滚。
        "key": "sse_contract_validate",
        "env": "SSE_CONTRACT_VALIDATE_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.routers.llm",
        "doc_ref": "app/routers/llm.py:1739",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,只对事件名与必填字段做漂移告警,不改写帧;设 false 即回滚",
    },
    {
        "key": "llm_responses_headers",
        "env": "LLM_RESPONSES_HEADERS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:544",
        "reason_if_off": "已放量(2026-12-05 第六批):默认开,挂原图档能力闸;beta 头只在 LLM_CODEX_BETA_FEATURES 非空时产出,空环境零差异;设 false 即回滚",
    },
    {
        "key": "llm_responses_assembly",
        "env": "LLM_RESPONSES_ASSEMBLY_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:431",
        "reason_if_off": "已放量(2026-12-05 第二十一批):装配层无条件放量。真正的行为闸是 llm_concurrent_reasoning_summaries —— 它默认关,build_stream_options 因此恒返回 None,本开关单独打开不写任何键(逐字节等价)。第二十一批同时把 is_openai 从「非 anthropic/gemini 即 OpenAI」改成按 _PREFIX_TO_PROVIDER_CODE 查表,第三方兼容网关不再被误判",
    },
    {
        # 2026-12-05 放量第三批第三组：默认已开（api_base 经 ProviderConfig 归一，
        # 只去末尾斜杠，校验失败降级原值）；显式 false 即回滚。
        "key": "llm_provider_config",
        "env": "LLM_PROVIDER_CONFIG_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:566",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,api_base 去末尾斜杠归一(避免 //v1),校验失败降级原值;设 false 即回滚",
    },
    {
        "key": "patch_diff",
        "env": "PATCH_DIFF_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.patch_engine",
        "doc_ref": "app/services/patch_engine.py:32",
        "reason_if_off": "已放量(2026-12-05 第九批):默认开,apply_patch 回执带 unified diff;"
        "实测 +172 字符 vs 回读全文 1308 字符,回读概率超 13% 即净省;设 false 即回滚",
    },
    {
        "key": "exec_shell_detect",
        "env": "EXEC_SHELL_DETECT_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.sandbox",
        "doc_ref": "app/services/sandbox.py:36",
        "reason_if_off": "终态(非欠账,已查清):这个开关要做的「用 shell_detect 派生 argv 取代 create_subprocess_shell」在 Windows 上不可能等价 —— Python 对 exec 的参数走 subprocess.list2cmdline 转义(内层引号变反斜杠加引号),而 cmd.exe 不认这种写法(它认 ^ 加引号或双写引号),于是 cmd /c 调用带内层引号的命令,派生后 rc=0 但 stdout 为空。现状的 create_subprocess_shell 本身就是 cmd /c 加整条命令的正确实现,本开关没有存在的必要;真要 argv 直传就得放弃 cmd 语义(不经 shell),那是另一件事。若要重开,得先写一个 cmd.exe 专用的引号转义器并用带引号命令做回归",
    },
    {
        "key": "exec_capture_policy",
        "env": "EXEC_CAPTURE_POLICY_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.sandbox",
        "doc_ref": "app/services/sandbox.py:47",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,默认档 shell_tool 上限 1MiB,正常输出逐字节不变、只有输出膨胀才截断并留标记",
    },
    {
        "key": "media_task_poller",
        "env": "MEDIA_TASK_POLLER_ENABLED",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.media_tasks",
        "doc_ref": "app/services/media_tasks.py:597",
        "reason_if_off": "媒体任务收尾轮询默认关(与官方 webhook 互补),=1 开启",
    },
    {
        "key": "session_relay_llm_refine",
        "env": "IHUI_SESSION_RELAY_LLM_REFINE",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.session_relay",
        "doc_ref": "app/services/session_relay.py:146",
        "reason_if_off": "接力摘要 LLM 精修消耗 tokens,默认关",
    },
    {
        "key": "mcp_export",
        "env": "ENABLE_MCP_EXPORT",
        "default": "(未设置=关)",
        "category": "开关类",
        "owner_module": "app.services.mcp_export",
        "doc_ref": "app/services/mcp_export.py:145",
        "reason_if_off": "对外 MCP Server 导出默认关(不启动额外 listener),显式开启后生效",
    },
    {
        "key": "agent_rollout_budget_tokens",
        "env": "AGENT_ROLLOUT_BUDGET_TOKENS",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:274",
        "reason_if_off": "0=不启用 rollout token 预算,随 AGENT_BUDGET 一并放量",
    },
    {
        "key": "agent_reasoning_effort_pin",
        "env": "AGENT_REASONING_EFFORT_PIN_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:2190",
        "reason_if_off": "已放量(2026-12-05 第七批):默认开但第二道门是模型白名单,白名单空即零行为;要真钉扎须显式配 AGENT_REASONING_EFFORT_PIN_MODELS,设 false 即整体回滚",
    },
    {
        # 2026-12-05 放量第一批：观测类，默认已开；显式 false 即回滚。
        "key": "agent_auto_compact_window",
        "env": "AGENT_AUTO_COMPACT_WINDOW_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:2269",
        "reason_if_off": "已放量(2026-12-05 第一批):默认开,只登记 usage/prefill 观测,不改压缩判定;设 false 即回滚旧行为",
    },
    {
        # 2026-12-05 放量第一批：纯记录，默认已开；显式 false 即回滚。
        "key": "agent_tool_call_trace",
        "env": "AGENT_TOOL_CALL_TRACE_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:2296",
        "reason_if_off": "已放量(2026-12-05 第一批):默认开,只发 trace 里程碑,不改工具执行与结果;设 false 即回滚",
    },
    {
        "key": "agent_world_state_sections",
        "env": "AGENT_WORLD_STATE_SECTIONS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:10418",
        "reason_if_off": "已放量(2026-12-05 第二十六批):装载点改成条件化注入 —— "
        "预算未知不注入、窗 id 缺失不注入,默认档零注入等价于关;配了 "
        "AGENT_ROLLOUT_BUDGET_TOKENS 或 auto_compact_window 才产出真实片段。"
        "显式 AGENT_WORLD_STATE_SECTIONS_ENABLED=false 即回滚",
    },
    {
        "key": "agent_additional_context",
        "env": "AGENT_ADDITIONAL_CONTEXT_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1291",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,只持有附加上下文存储实例、不主动注入;注入仍由 set_additional_context 投递决定,未投递时零片段",
    },
    {
        "key": "agent_context_fragments",
        "env": "AGENT_CONTEXT_FRAGMENTS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1302",
        "reason_if_off": "已放量(2026-12-05 第十三批):默认开;装载点两道门——空历史不注入、同一会话只注入一次;显式 false 回滚",
    },
    {
        "key": "agent_session_prefix",
        "env": "AGENT_SESSION_PREFIX_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1313",
        "reason_if_off": "会话前缀复用默认关,显式开启后生效",
    },
    {
        "key": "agent_instructional_fragments",
        "env": "AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1324",
        "reason_if_off": "已放量(2026-12-05 第十二批):默认开,第二道门是构造入参 instructional_inputs,未声明时只有四枚参数无关片段、不伪造正文",
    },
    {
        # 装载口补齐批(2026-11-01):参数化八枚片段的**声明面**(不是第二个注入开关)。
        # 它与 AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED 是"输入"与"总闸"的关系:总闸 off
        # 时本值一概不读;总闸 on 而本值未设置 ⇒ 八枚全部不注入(绝不伪造正文)。
        "key": "agent_instructional_inputs",
        "env": "AGENT_INSTRUCTIONAL_INPUTS",
        "default": "(未设置=不声明任何参数化片段)",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1889",
        "reason_if_off": "声明面未设置时八枚参数化片段全不注入(与接线前逐零差异)",
    },
    {
        "key": "agent_startup_prewarm",
        "env": "AGENT_STARTUP_PREWARM_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1335",
        "reason_if_off": "已放量(2026-12-05 第二十三批):空占位换成了真实预热体 —— _prewarm_factory 现在拉起 app.core.db_pool.get_shared_pool() 的共享 asyncpg 连接池(min_size=2),把「首回合等建池」这段固定冷启动成本前移到会话创建时;不调用模型、不发业务请求,失败静默降级。默认改 true。",
    },
    {
        # 2026-12-05 放量第三批第四组：内部观测（_last_stream_turn_item），不改对外流事件。
        "key": "agent_stream_events",
        "env": "AGENT_STREAM_EVENTS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:2470",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,ResponseItem 归一化为回合项仅存内部观测;设 false 即回滚",
    },
    {
        # 2026-12-05 放量第一批：只补上下文，默认已开；显式 false 即回滚。
        "key": "agent_executed_tool_calls",
        "env": "AGENT_EXECUTED_TOOL_CALLS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:3190",
        "reason_if_off": "已放量(2026-12-05 第一批):默认开,已执行工具调用经 request metadata 回灌;不改执行与结果,设 false 即回滚",
    },
    {
        "key": "agent_guardian_review_reminder",
        "env": "AGENT_GUARDIAN_REVIEW_REMINDER",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:1710",
        "reason_if_off": "终态(语义错位):这段文本是 guardian **审查器**的输出契约(要求审查器返回 outcome=allow/deny、以既有复审为参考而非先例),主循环不承担审查职责、只调 request_guardian_review 拿结论;挂在主循环每轮注入等于给模型一段它用不上的指令。同 agent_session_prefix 一族",
    },
    {
        "key": "agent_network_rule_amendments",
        "env": "AGENT_NETWORK_RULE_AMENDMENTS_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.network_approval",
        "doc_ref": "app/services/network_approval.py:271",
        "reason_if_off": "网络规则修正案默认关,显式开启后生效",
    },
    {
        "key": "engine_voice_realtime_context",
        "env": "ENGINE_VOICE_REALTIME_CONTEXT",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.routers.engine_voice",
        "doc_ref": "app/routers/engine_voice.py:56",
        "reason_if_off": "语音回合实时上下文注入默认关,显式开启后生效",
    },
    {
        "key": "llm_concurrent_reasoning_summaries",
        "env": "LLM_CONCURRENT_REASONING_SUMMARIES",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:482",
        "reason_if_off": "兼容性冻结(2026-12-05 第二十一批复核):这是真正决定是否发 reasoning_summary_delivery 的闸。is_openai 已改为按 provider 前缀表判定(第三方网关不再被误判成 OpenAI),但键本身仍是 OpenAI Responses 语义的非标字段,要开就必须确认目标网关确实认它 —— 否则整条会话 400。等有明确的目标网关能力清单再放量",
    },
    {
        # G-648:供应商能力/entitlement 快照发布前复读栅栏(门控类,默认开)。
        # 关闭即退回无栅栏 legacy 发布(解算中途上游变更会被发布出去,"先发布
        # 再修正"),仅排障用;关闭时发布路径打 warning 留痕。
        "key": "provider_cap_snapshot_fence",
        "env": "PROVIDER_CAP_SNAPSHOT_FENCE_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.core.provider_capability_snapshot",
        "doc_ref": "app/core/provider_capability_snapshot.py:56",
        "reason_if_off": "",
    },
    {
        "key": "remote_compact_v2",
        "env": "REMOTE_COMPACT_V2_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.token_compaction",
        "doc_ref": "app/services/token_compaction.py:93",
        "reason_if_off": "远端压缩 v2 默认关,显式开启后生效",
    },
    {
        # G-2026-12-05:工具结果事后校验(门控类)。2026-12-05 放量第一批：
        # 默认已开，只追加 _verify，不改成功语义；设 false 即回滚。
        "key": "agent_tool_verifier",
        "env": "AGENT_TOOL_VERIFIER_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:8376",
        "reason_if_off": "已放量(2026-12-05 第一批):默认开,只追加校验结论,不改工具原始结果;误判可显式设 false 回滚",
    },
    {
        # 2026-12-05 放量第二批：感知总线消费，默认已开；显式 false 即回滚。
        # 只在同一轮 ≥2 项感知时追加一条 role=user 感知块，单条不重排。
        "key": "agent_perception_context",
        "env": "AGENT_PERCEPTION_CONTEXT_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:8396",
        "reason_if_off": "已放量(2026-12-05 第二批):默认开,多源感知按时间与预算装配成一条上下文;不改工具原始结果,设 false 即回滚",
    },
    {
        "key": "mcp_openai_file_rewrite",
        "env": "MCP_OPENAI_FILE_REWRITE_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:124",
        "reason_if_off": "缺 uploader:模块里 Uploader 是 Protocol,真正的服务端上传(upload_openai_file)、鉴权、远端存储都不在本仓(移植说明第 14 行自述);要接线得先有对象存储与上传端点。纯算法部分(build_uploaded_payload/infer_upload_file_name/check_file_size_limit)已实现并有测试"
        "定义函数之外零调用(probe-candidate-wiring2.py),开启等于零行为;"
        "接进工具参数装配之前不得算作「已接线待放量」",
    },
    {
        # 2026-12-05 放量第三批：纯上下文渲染，默认已开；显式 false 即回滚。
        "key": "mcp_world_state_tools",
        "env": "MCP_WORLD_STATE_TOOLS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:227",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,把延迟工具命名空间描述并入工具清单(纯渲染,不新增可执行工具);设 false 即回滚",
    },
    {
        "key": "mcp_permission_profiles",
        "env": "MCP_PERMISSION_PROFILES_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:146",
        "reason_if_off": "已放量(2026-12-05 第二十二批):档案加载器当前不存在 —— _MCP_PERMISSION_PROFILES 是模块级常量且全仓无赋值点(只有 256 行定义与 5258 行读取),打开后走「档案为空 ⇒ 跳过」分支,与现状逐字节等价。等加载器接进来后自动生效",
    },
    {
        "key": "mcp_permissions_instructions",
        "env": "MCP_PERMISSIONS_INSTRUCTIONS_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:157",
        "reason_if_off": "注入位置不对:这段是 codex 的**模型可见**权限指令(<permissions instructions>),要进的是引擎的 system prompt 装配;MCP 服务端回执是给客户端/调用方看的,不是模型上下文。本仓引擎已用 permission_mode(default/plan/auto)+ permission_axis_gate 表达边界,再在回执里贴一份英文 sandbox 模板对客户端没有意义",
    },
    {
        "key": "mcp_office_tools",
        "env": "MCP_OFFICE_TOOLS_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.tools.office_convert",
        "doc_ref": "app/tools/office_convert.py:49",
        "reason_if_off": "已放量(2026-12-05 第二十四批):宿主机已装 LibreOffice 26.8.3.1(winget 静默安装到 C:/Program Files/LibreOffice),find_soffice() 实测返回(soffice.exe, ''),--headless --convert-to html 端到端产出文件且 exit=0。本工具只调 soffice --headless --convert-to,不接受任意命令行参数、不做宏。默认改 true。",
    },
    {
        "key": "user_trial_daily_tokens",
        "env": "USER_TRIAL_DAILY_TOKENS",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.user_quota",
        "doc_ref": "app/services/user_quota.py:44",
        "reason_if_off": "0=不启用试用日额度(试用能力默认关)",
    },
    # ============ 门控类(默认关的行为护栏,可临时开)============
    {
        # 2026-12-05 放量第三批第五组：纯路由层（需显式 subscribe 才分发，不启动轮询）。
        "key": "engine_file_watcher",
        "env": "ENGINE_FILE_WATCHER_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:686",
        "reason_if_off": "已放量(2026-12-05 第三批):默认开,只持有 FileWatcherRouter 纯路由层;设 false 即回滚",
    },
    {
        "key": "engine_editor_state",
        "env": "ENGINE_EDITOR_STATE_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.context_engine",
        "doc_ref": "app/services/context_engine.py:110",
        "reason_if_off": "已放量(2026-12-05 第八批):默认开;双门控第二道是入参,"
        "全仓客户端 0 处传 editorState ⇒ 现读零行为;接上入参后活动文件优先自动生效。"
        "设 false 即整体回滚",
    },
    {
        "key": "mcp_elicitation_pause",
        "env": "MCP_ELICITATION_PAUSE_ENABLED",
        "default": "false",
        "category": "门控类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:113",
        "reason_if_off": "MCP 服务端没有 elicitation 请求路径(没有向用户发起输入请求的工具),ElicitationService 的计数/暂停语义无处触发;它是给 elicitation 通道预留的。等真有 elicitation 工具再接线"
        "2026-12-05 全量扫过,定义函数之外零调用(probe-candidate-wiring2.py),"
        "开启等于零行为;接进 elicitation 计数链之前不得算作「已接线待放量」",
    },
    # ============ 门控类(默认开,可临时关的行为护栏)============
    {
        "key": "tool_approval",
        "env": "TOOL_APPROVAL_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.agent_loop_v2",
        "doc_ref": "app/services/agent_loop_v2.py:231",
        "reason_if_off": "",
    },
    {
        "key": "tool_deferral",
        "env": "TOOL_DEFERRAL",
        "default": "on",
        "category": "门控类",
        "owner_module": "app.routers.agents",
        "doc_ref": "app/routers/agents.py:139",
        "reason_if_off": "",
    },
    {
        "key": "tool_search",
        "env": "TOOL_SEARCH_ENABLED",
        "default": "auto",
        "category": "门控类",
        "owner_module": "app.routers.agents",
        "doc_ref": "app/routers/agents.py:292",
        "reason_if_off": "默认 auto：可见工具 >40 枚自动检索装载，≤40 枚保持全量直给；现读 159 枚 51,586 tokens → 22 枚 5,476 tokens（-89.4%）；显式 off 才回到全量",
    },
    {
        "key": "tool_search_embedding",
        "env": "TOOL_SEARCH_EMBEDDING",
        "default": "off",
        "category": "门控类",
        "owner_module": "app.services.tool_search",
        "doc_ref": "app/services/tool_search.py:62",
        "reason_if_off": "混合检索默认关；开启需 LLM_PROVIDERS 里 nvidia 配置，query 向量在线算，失败自动回退 BM25；离线工具向量已固化到 tool_search_data",
    },
    {
        "key": "tool_selector",
        "env": "TOOL_SELECTOR_ENABLED",
        "default": "off",
        "category": "门控类",
        "owner_module": "app.services.tool_selector",
        "doc_ref": "app/services/tool_selector.py:39",
        "reason_if_off": "强模型选择器默认关；开启且 Top-1/Top-2 归一化分差 ≤0.05（或 tool_search 传 select=true）时，才额外调用 NVIDIA 选择器；失败自动回退检索顺序",
    },
    {
        "key": "agent_supertool",
        "env": "AGENT_SUPERTOOL_ENABLED",
        "default": "on",
        "category": "门控类",
        "owner_module": "app.routers.agents",
        "doc_ref": "app/routers/agents.py:151",
        "reason_if_off": "",
    },
    {
        "key": "control_autonomy",
        "env": "CONTROL_AUTONOMY",
        "default": "on",
        "category": "门控类",
        "owner_module": "app.services.control_autonomy",
        "doc_ref": "app/services/control_autonomy.py:134",
        "reason_if_off": "",
    },
    {
        "key": "page_control_tools",
        "env": "PAGE_CONTROL_TOOLS",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.page_control_bridge",
        "doc_ref": "app/services/page_control_bridge.py:224",
        "reason_if_off": "",
    },
    {
        "key": "ui_action_tools",
        "env": "UI_ACTION_TOOLS",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.ui_action_bridge",
        "doc_ref": "app/services/ui_action_bridge.py:327",
        "reason_if_off": "",
    },
    {
        "key": "app_ui_tools",
        "env": "APP_UI_TOOLS",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.ui_action_bridge",
        "doc_ref": "app/services/ui_action_bridge.py:487",
        "reason_if_off": "",
    },
    {
        "key": "dangerous_command_blocked",
        "env": "DANGEROUS_COMMAND_BLOCKED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.mcp_server",
        "doc_ref": "app/services/mcp_server.py:282",
        "reason_if_off": "",
    },
    {
        "key": "llm_model_router_wiring",
        "env": "LLM_MODEL_ROUTER_WIRING_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:975",
        "reason_if_off": "",
    },
    {
        "key": "agent_engine_persist",
        "env": "AGENT_ENGINE_PERSIST",
        "default": "on",
        "category": "门控类",
        "owner_module": "app.services.agent_engine",
        "doc_ref": "app/services/agent_engine.py:1927",
        "reason_if_off": "",
    },
    {
        "key": "agent_checkpoint_reconcile",
        "env": "IHUI_CHECKPOINT_RECONCILE",
        "default": "1",
        "category": "门控类",
        "owner_module": "app.services.agent_checkpoint",
        "doc_ref": "app/services/agent_checkpoint.py:180",
        "reason_if_off": "",
    },
    # 2026-10-03 补登记:该默认关 env 由并发会话引入但漏了台账(门 check-capability-matrix 判红,
    # 报「J2 台账逃逸:生产能力状态再度不可知」)。按实际读取点登记,不凭记忆。
    {
        "key": "checkin_cron_enabled",
        "env": "CHECKIN_CRON_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.checkin_scheduler",
        "doc_ref": "app/services/checkin_scheduler.py:80",
        "reason_if_off": "每日 00:05/08:05 签到定时任务默认关闭:会真实写库并向平台发领取请求,"
        "属外发副作用闸,须显式开启。本机 .env 已是 true(生产在跑);默认回落 false 是给"
        "fork/新环境防误打真实平台",
    },
    # 2026-11-13 补登记:该默认关 env 由签到侧自轮换开关引入(门 check-capability-matrix
    # J2 判「台账逃逸:生产能力状态再度不可知」)。按实际读取点 _minimax_server_refresh_enabled 登记。
    {
        "key": "checkin_minimax_server_refresh",
        "env": "CHECKIN_MINIMAX_SERVER_REFRESH",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.checkin_scheduler",
        "doc_ref": "app/services/checkin_scheduler.py:_minimax_server_refresh_enabled",
        "reason_if_off": "签到侧不自轮换 MiniMax refreshToken(缺省关):轮换型 rt 统一由号池 refreshOne 续票,签到侧再轮换会与池并发致旧 rt 重放 invalid_grant",
    },
    # ── settings 族(2026-10-31 seat-e2 落 J4 后登记;第四种读取形态,见本文件头注)──
    # 这类条目由 app/core/config.py 的 class Settings 布尔字段承载:大写 env 键经
    # case_sensitive=False 映射进小写字段,读取点是 settings.<字段> 属性访问,代码里
    # 从不出现大写键字面量 ⇒ 门 J1 对「settings 族派生名」免检(免检存续由字段真实
    # 存在背书,字段被删/改名 ⇒ 该行当场回到 J1 射程按幽灵红)。条目必须带
    # "settings_field",current 由 current_for_entry() 改读 settings —— 不读 os.environ:
    # 真机实测(2026-10-31).env-only 配置下调度真在跑而 os.environ 无该键,读 env 会让
    # 台账撒谎("关"而实际在跑),比不登记更坏。debug 按 J4 减项③(运行模式位)不登记。
    {
        "key": "mtls_enabled",
        "env": "MTLS_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.api_client",
        "doc_ref": "app/services/api_client.py:_build_api_client",
        "reason_if_off": "mTLS 双向证书默认关(降级模式,httpx 无证书直连);开启须三张证书路径齐备且文件存在,否则 validate_mtls_config 启动即 fail-fast",
        "settings_field": "mtls_enabled",
    },
    {
        # AI 服务免鉴权旁路(2026-11-01 补登记,来源=对侧提交把 Settings.ai_dev_no_auth 默认关字段
        # 引入 config.py 而台账未跟上,门 J4 当场判红):派生 env AI_DEV_NO_AUTH;
        # 值为真**且** JWT_SECRET 为空才放行(见 app/core/jwt_auth.py:dev_auth_bypass_enabled)。
        "key": "ai_dev_no_auth",
        "env": "AI_DEV_NO_AUTH",
        "default": "false",
        "category": "门控类",
        "owner_module": "app.core.jwt_auth",
        "doc_ref": "app/core/config.py:42",
        "reason_if_off": "安全护栏默认关:免鉴权只在本地开发显式开启,且须 JWT_SECRET 为空才生效;生产关闭是正确的安全姿态",
        "settings_field": "ai_dev_no_auth",
    },
    {
        "key": "edge_first_local",
        "env": "EDGE_FIRST_LOCAL",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:_resolve_auto_model",
        "reason_if_off": "有接线但云部署无意义:settings.edge_first_local 经 llm_gateway:1556 进 _build_auto_candidate_plan,开启时把「探针实证可用」的本地模型插到候选链最前(1283 行)。当前是云部署,没有本地模型可插;开了会让候选链先试不通的端点再回落,纯增失败重试。自托管/边缘实例部署时再开",
        "settings_field": "edge_first_local",
    },
    {
        "key": "token_compaction",
        "env": "TOKEN_COMPACTION_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.core.llm_gateway",
        "doc_ref": "app/core/llm_gateway.py:_apply_token_compaction",
        "reason_if_off": "2026-12-05 放量第二十五批:默认已开。RTK+Caveman 纯本地确定性算法,"
        "仍须满足 非stub/无tools/token>阈值 才实际压缩,压缩失败降级用原文不阻塞主流程;"
        "显式 TOKEN_COMPACTION_ENABLED=false 即回滚",
        "settings_field": "token_compaction_enabled",
    },
    {
        # WorkBuddy 任务自动化双闸门(2026-10-29 立族,2026-10-31 过 J4 升级成条目):
        # 这两枚决定"会不会向第三方平台(codebuddy.cn/workbuddy.cn)发出真实请求",
        # 与 checkin_cron_enabled 同类(会外发的副作用闸门,须显式开启)。
        "key": "workbuddy_tasks_enabled",
        "env": "WORKBUDDY_TASKS_ENABLED",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.checkin_scheduler",
        "doc_ref": "app/services/checkin_scheduler.py:CheckinScheduler.start",
        "reason_if_off": "任务巡检节拍总开关默认关:开启即按 sweep_minutes 对第三方平台发真实读请求(dry-run),且是 live_run 真写的前置闸;真机证据链见 config.py 字段注与 docs/WORKBUDDY_TASKS.md",
        "settings_field": "workbuddy_tasks_enabled",
    },
    {
        "key": "workbuddy_tasks_live_run",
        "env": "WORKBUDDY_TASKS_LIVE_RUN",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.checkin_scheduler",
        "doc_ref": "app/services/checkin_scheduler.py:CheckinScheduler._workbuddy_task_sweep",
        "reason_if_off": "写侧是否真跑:false=_workbuddy_task_sweep 以 dry_run=True 只算不发;true 才真实 POST 领任务/领奖/上报/兑换/抽奖(外部写,有副作用),须与 enabled 双双显式开启",
        "settings_field": "workbuddy_tasks_live_run",
    },
    {
        # 2026-11-05 补登记:growth 族行为规划驱动器总开关(config.py 引入)漏登台账,
        # J4 判「settings 族能力失明」。默认关 ⇒ reporter=None,行为任务只登记不动作。
        "key": "workbuddy_tasks_behavior_driver_enabled",
        "env": "WORKBUDDY_TASKS_BEHAVIOR_DRIVER_ENABLED",
        "default": "true",
        "category": "开关类",
        "owner_module": "app.services.workbuddy_behaviors",
        "doc_ref": "app/services/workbuddy_behaviors.py:build_default_activity_reporter",
        "reason_if_off": "已放量(2026-12-05 第十八批):默认开。台账原判「零消费点」是探针漏报 —— 消费点在 workbuddy_tasks.run_growth(1005 行):未注入 activity_reporter 时改用默认行为计分回调,fire 后重读任务列表验证 progress 真前进才算已计分(受理回执不算数),无会话凭据则不发。它是 workbuddy_tasks_enabled / live_run 的前置驱动;后两者关着时本开关零副作用",
        "settings_field": "workbuddy_tasks_behavior_driver_enabled",
    },
    {
        # 2026-11-09 补登记:fdf457bd9a(AIS-053)把外部 MCP 落点收成 settings 字段且默认关,
        # J4 判「settings 族台账逃逸」——能力矩阵门在 main 存量面恒红。
        "key": "mcp_allow_private_endpoints",
        "env": "MCP_ALLOW_PRIVATE_ENDPOINTS",
        "default": "false",
        "category": "开关类",
        "owner_module": "app.services.mcp_endpoint_policy",
        "doc_ref": "app/services/mcp_endpoint_policy.py:allow_private_endpoints",
        "reason_if_off": "外部 MCP 私网落点默认 fail-closed:关闭时私网/RFC1918/回环/云元数据地址一律拒绝(仅 admin 可注册外部 MCP);开启即放行私网端点,须显式评估 SSRF 面",
        "settings_field": "mcp_allow_private_endpoints",
    },
    # ============ 工具面能力门(缺口表 #7,2026-11-01 立)============
    # 这两枚的**读取点就是本台账**(current_for_entry):声明面(env 字面量)住在
    # app/services/tool_surface.py,取数只有这一条通道 ⇒ 列表面与执行面不可能一把尺读
    # env、另一把尺读台账。门 J1 的"源码里真实存在"取证由 tool_surface 的常量行满足。
    {
        # 桌面 OS 自动化族(computer_*)的存续闸门:浏览器/小程序/无头宿主结构上没有这条
        # 通道,列表面按 tool_surface 的族前缀摘掉,被直接调用走 CAPABILITY_DISABLED 具名拒。
        "key": "computer_automation",
        "env": "MCP_COMPUTER_TOOLS_ENABLED",
        "default": "true",
        "category": "门控类",
        "owner_module": "app.services.tool_surface",
        "doc_ref": "app/services/tool_surface.py:COMPUTER_AUTOMATION_ENV",
        "reason_if_off": "",
    },
    {
        # 产品形态轴(对齐对侧 products.<form>{…} 一型,行为与形状复现、字节不复刻):
        # 取值型旋钮而非开关 —— tool_surface.PRODUCT_FORM_CAPABILITY_OVERRIDES 按该值
        # 决定哪些能力键在当前形态视为不具备;default `server` 在覆盖表里不摘任何能力,
        # ⇒ 未设置时可见工具集与接线前逐字相同(零扰动由测试 ① 钉,不是口头保证)。
        "key": "mcp_tool_surface_product_form",
        "env": "MCP_TOOL_SURFACE_PRODUCT_FORM",
        "default": "server",
        "category": "开关类",
        "owner_module": "app.services.tool_surface",
        "doc_ref": "app/services/tool_surface.py:PRODUCT_FORM_ENV",
        "reason_if_off": "取值型旋钮(非布尔开关):未设置即 server 形态,能力覆盖表为空 ⇒ 列表面零扰动;取值不在覆盖表键集时该轴整体不生效(判不出不隐藏)",
    },
    # ============ 工具预算分维配额(goal-b49 S4,2026-11-05 立)============
    # 四格同族:各自**独立**的配额旋钮,唯一读取点
    # app/services/tool_budget_governor.py 的 ToolBudgetConfig.from_env(大写键 → 常量
    # TOOL_BUDGET_*_ENV),0 / 未设置 ⇒ 该维关闭(与 run 循环三维的 enabled 无耦合)。
    # 登记理由:对齐产品把同型配额写死成内置常量(观测 aiFeatures.mcpToolLimit/
    # mcpTokenLimit/customPromptTokenLimit/historyQueryLimit),我方做成**入库可 diff** 的
    # 台账格 —— 上限漂移即门 J1/J2 红,超限一律具名拒绝(维度名 + 实测值 + 上限值)。
    # 这四维都是**层一(单桶)**尺子:每个 run / 每台 server 各有一份额度。
    {
        "key": "tool_budget_mcp_tool_limit",
        "env": "TOOL_BUDGET_MCP_TOOL_LIMIT",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.tool_budget_governor",
        "doc_ref": "app/services/tool_budget_governor.py:TOOL_BUDGET_MCP_TOOL_LIMIT_ENV",
        "reason_if_off": "0=该维不拦:MCP 注册工具数上限未配置(取值型旋钮,非布尔开关);超限走 check_mcp_tool_count 具名拒绝,不静默截断",
    },
    {
        "key": "tool_budget_mcp_token_limit",
        "env": "TOOL_BUDGET_MCP_TOKEN_LIMIT",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.tool_budget_governor",
        "doc_ref": "app/services/tool_budget_governor.py:TOOL_BUDGET_MCP_TOKEN_LIMIT_ENV",
        "reason_if_off": "0=该维不拦:MCP 令牌桶上限未配置;按 run 由 consume_mcp_tokens 累加消耗,超额具名拒绝且被拒本次不计入",
    },
    {
        "key": "tool_budget_custom_prompt_token_limit",
        "env": "TOOL_BUDGET_CUSTOM_PROMPT_TOKEN_LIMIT",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.tool_budget_governor",
        "doc_ref": "app/services/tool_budget_governor.py:TOOL_BUDGET_CUSTOM_PROMPT_TOKEN_LIMIT_ENV",
        "reason_if_off": "0=该维不拦:自定义提示 token 上限未配置;token 量法 = tool_budget_governor.estimate_tokens(如实标注为估算,零第三方依赖)",
    },
    {
        "key": "tool_budget_history_query_limit",
        "env": "TOOL_BUDGET_HISTORY_QUERY_LIMIT",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.tool_budget_governor",
        "doc_ref": "app/services/tool_budget_governor.py:TOOL_BUDGET_HISTORY_QUERY_LIMIT_ENV",
        "reason_if_off": "0=该维不拦:历史查询窗口上限未配置;请求条数超窗口由 check_history_query 具名拒绝,不静默截断行数",
    },
    # ============ 工具预算第二层 · 聚合层配额(goal-b49 Z20,2026-11-06 立)============
    # 上面四维全是**层一(单桶)**额度;对齐靶「三层装箱预算 maxChunkChars / maxCharsPerResult /
    # maxTotalChars + maxRerankTokens」缺的正是"每桶之外的聚合总量层"这一格。这两维由
    # **既有生产消费点**驱动(guarded_tool_pipeline 的 acquire、mcp_client 的 consume_mcp_tokens),
    # 调用方无需改一行即真在管;scope 分区入参留给宿主,未显式传入即 DEFAULT_AGGREGATE_SCOPE
    # (= 单例治理器的进程/部署合计面,如实登记而非冒充会话级)。比较式全仓只有一枚
    # tool_budget_governor.over_limit(层一三维 + 层一四维 + 层二两维共用)。
    {
        "key": "tool_budget_tool_call_total_limit",
        "env": "TOOL_BUDGET_TOOL_CALL_TOTAL_LIMIT",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.tool_budget_governor",
        "doc_ref": "app/services/tool_budget_governor.py:TOOL_BUDGET_TOOL_CALL_TOTAL_LIMIT_ENV",
        "reason_if_off": "0=该维不拦:第二层(聚合层)工具执行总量上限未配置;由 acquire 按 scope 累计,超限具名拒绝且被拒本次连层一计数都不写(不静默丢一次执行);成本轴的聚合层刻意不登记——层一成本是「预扣 + record_usage 事后校准」双通道量,聚合层再抄一份就要维护第二本可回退账本,该宿主在计费面(§0.9 不登记空维)",
    },
    {
        "key": "tool_budget_mcp_token_total_limit",
        "env": "TOOL_BUDGET_MCP_TOKEN_TOTAL_LIMIT",
        "default": "0",
        "category": "开关类",
        "owner_module": "app.services.tool_budget_governor",
        "doc_ref": "app/services/tool_budget_governor.py:TOOL_BUDGET_MCP_TOKEN_TOTAL_LIMIT_ENV",
        "reason_if_off": "0=该维不拦:第二层(聚合层)MCP token 总量上限未配置;由 consume_mcp_tokens 按 scope 跨桶累计(run / principal / server 兜底桶的合计都进同一聚合面),超限具名拒绝,不夹逼到上限也不静默少发一帧",
    },
    {
        "key": "doubao_client_write_leg",
        "env": "DOUBAO_CLIENT_WRITE_LEG",
        "default": "0",
        "category": "灰度类",
        "owner_module": "app.services.checkin_doubao",
        "doc_ref": "app/services/checkin_doubao.py:DOUBAO_CLIENT_WRITE_LEG",
        "reason_if_off": "客户端内写腿默认关:写接口必须由客户端自身请求层发起(msToken+a_bogus 客户端 JS 现算),裸 HTTP 必被 710010702 拦;实测反复拉起实例会让同一账号会话在「客户端内部」与「注入副本」之间互踢(710012001)反而加深风控标记。账号权限恢复(客服解封/新号)后再开,由定时任务自动签上",
    },
]

# 合法类别集合(测试与对账门共同引用的语义域)
VALID_CATEGORIES = ("开关类", "灰度类", "门控类")

# ============ 放量处置(2026-12-05 立)============
# 「default=false」此前被一律当成「待放量」,于是待放量清单永远清不完 —— 但其中
# 有一部分是**有明确理由永久不打开的终态**,不是欠账。本表只登记这些终态,表外
# 条目一律视为 rollout(待放量,能开就开)。
#
# 档位语义(不许自创第二套,消费方 = bench/capability_rollout.py):
#   rollout        待放量:能力已接线、开了有效,只是还没轮到 —— 这是欠账
#   hold-security  安全姿态:开了会削弱安全边界,默认关本身就是正确配置
#   hold-cost      零付费红线:开了会持续消耗模型调用,与「不花一分钱」冲突
#   hold-external  外部写副作用:开了会对第三方平台产生真实写操作
#   hold-env       环境/拓扑不具备:缺依赖件、缺证书,或当前部署形态下开了只会失败
#   hold-design    设计语义:由灰度体系(compaction_canary)决定,默认关是设计本身
#   hold-unwired   接线未开始:开关函数在全仓零调用点,开了等于零行为
#   hold-compat    协议兼容性:开后会往第三方网关发非标准字段,有打挂会话风险
DISPOSITION_ROLLOUT = "rollout"

DISPOSITIONS: dict[str, tuple[str, str]] = {
    # ---- 安全姿态 ----
    "ai_dev_no_auth": (
        "hold-security",
        "免鉴权只在本地开发且 JWT_SECRET 为空时才应生效;生产默认关就是正确姿态,"
        "开它等于把接口暴露给匿名调用",
    ),
    "mcp_allow_private_endpoints": (
        "hold-security",
        "外部 MCP 端点默认 fail-closed 拒绝私网/RFC1918/回环/云元数据地址;"
        "开了放行私网即引入 SSRF 面,须逐端点评估后才谈",
    ),
    "agent_network_rule_amendments": (
        "hold-security",
        "审批端点据此可把 host 写入「允许」修正案,扩大后续网络放行面;"
        "属权限放大类,须与审批 UI 的可撤销性一起评估,不能单独打开",
    ),
    "checkin_minimax_server_refresh": (
        "hold-security",
        "签到侧自行轮换 refreshToken 会与号池 refreshOne 并发,导致旧 rt 重放 "
        "invalid_grant(已实测);不轮换才是对的",
    ),
    # ---- 零付费红线 ----
    "ab_test": (
        "hold-cost",
        "shadow call 每次消耗模型调用,与零付费红线冲突;ABTestScheduler 支持 set_enabled(True) 运行时热激活",
    ),
    "agent_rerank_llm": (
        "hold-cost",
        "每次检索都对 top-K 候选过一遍 LLM 打分,属持续性模型开销;llm_rerank_enabled() 每次调用实读 env,改 env 即热生效,不必重启",
    ),
    "agent_self_healing": (
        "hold-cost",
        "工具失败后自动重试要再烧一轮模型调用,失败密集时开销不可控;_self_healing_enabled_from_env() 每次调用实读 env,另有 AGENT_SELF_HEAL_MAX_PER_RUN(默认 1)封顶",
    ),
    "dream": (
        "hold-cost",
        "梦境固化是定时批量模型调用,属持续性开销;DreamScheduler 支持 set_enabled(True) 运行时热激活",
    ),
    "meta_learner": (
        "hold-cost",
        "元学习调度是定时批量模型调用;MetaLearnerScheduler 支持 set_enabled(True) 运行时热激活",
    ),
    "news_cron": (
        "hold-cost",
        "资讯每日自动刷新会持续消耗模型调用;NewsScheduler 只在 start() 读一次 env,热开必须重启进程 —— 八条里唯一不支持热激活的",
    ),
    "self_eval": (
        "hold-cost",
        "Skill 自评估要对每个技能跑模型;SkillScheduler.run_chain 每次实读 env(SELF_EVAL_ENABLED),改 env 即热生效",
    ),
    "skill_evolution": (
        "hold-cost",
        "Skill 自进化迭代是持续模型开销;SkillEvolutionScheduler 支持 set_enabled(True) 运行时热激活",
    ),
    # ---- 外部写副作用 ----
    "self_media_cron": (
        "hold-external",
        "定时发布会对自媒体平台产生真实发布动作,不能默认开",
    ),
    "workbuddy_tasks_enabled": (
        "hold-external",
        "开启即对第三方平台发真实读请求,且是 live_run 真写的前置闸",
    ),
    "workbuddy_tasks_live_run": (
        "hold-external",
        "true 即真实 POST 领任务/领奖/上报/兑换/抽奖,外部写副作用不可默认开",
    ),
    "checkin_cron_enabled": (
        "hold-external",
        "开启即按 00:05/08:05/10:05 对签到平台发真实领取请求并写 checkin_records;"
        "本机 .env 已 true(生产在跑),默认回落 false 是给 fork/新环境防误打真实平台",
    ),
    # ---- 环境 / 拓扑 ----
    "mtls_enabled": (
        "hold-env",
        "需三张证书路径齐备且文件存在,否则启动即 fail-fast;当前无证书",
    ),
    "edge_first_local": (
        "hold-env",
        "有接线但云部署无意义:settings.edge_first_local 经 llm_gateway:1556 进 _build_auto_candidate_plan,开启时把「探针实证可用」的本地模型插到候选链最前(1283 行)。当前是云部署,没有本地模型可插;开了会让候选链先试不通的端点再回落,纯增失败重试。自托管/边缘实例部署时再开",
    ),

    "engine_voice_realtime_context": (
        "hold-env",
        "realtime 委托只在语音会话(STT 转写 → <realtime_delegation> 片段)链路上"
        "有意义;当前没有接入语音 STT 通道,开了走不到那条路径,默认关时 "
        "transcript 原样进 prompt 已是可用形态",
    ),
    # ---- 设计语义 ----
    "agent_compaction": (
        "hold-design",
        "灰度放量体系(compaction_canary: MODE off/ratio/full + CANARY_PERCENT)"
        "的 legacy 路径开关,「默认关」是设计本身,不按放量处理",
    ),
    "agent_compaction_llm": (
        "hold-design",
        "LLM 压缩仅在 AGENT_COMPACTION_MODE=full 时生效,随灰度体系走",
    ),
    "agent_compaction_retention_budget": (
        "hold-design",
        "保留区逐组预算精修,随压缩灰度体系一并放量",
    ),
    "agent_compaction_retention_image_budget": (
        "hold-design",
        "保留区图像预算精修,随压缩灰度体系一并放量",
    ),
    # ---- 设计语义:接线方式与语义场景不符(每轮无条件注入/前置未做) ----
    "agent_session_prefix": (
        "hold-design",
        "装载点每轮无条件构造 status=completed 的 inter-agent 完成片段,实测"
        "(test_session_prefix_on_injects)产出的是 assistant 角色的「任务已完成、"
        "最终答复 FINAL_ANSWER」假消息 ⇒ 开了等于每轮告诉模型它已经回答过。"
        "该片段应挂子代理完成事件,而主循环没有这个事件源(子代理回执走 "
        "agent_team_relay 的工具结果路径);不是「改接线方式」能解决的,在主循环"
        "形态下没有正确的注入点",
    ),
    "agent_guardian_review_reminder": (
        "hold-design",
        "每轮追加一条固定「请复查」提醒;本仓没有可量化的复查收益对照"
        "(跑对照要真模型调用,与零付费红线冲突),默认开就是白烧每轮 token",
    ),
    "remote_compact_v2": (
        "hold-design",
        "预算已改自适应(2026-12-05 第十五批:未配 env 时取模型上下文的一半、"
        "上限 64000;env REMOTE_COMPACT_MAX_TOKENS 仍可覆盖),原「64000 硬编码"
        "」已解。仍不开是另一个真问题:它在压缩器之前先按预算截断待压历史,"
        "会优先硬丢最老消息,而不是让压缩策略自己取舍;放量前需对照压缩后"
        "质量与信息保留率",
    ),
    # ---- 协议兼容性(非标准字段,打开可能 400) ----
    "llm_concurrent_reasoning_summaries": (
        "hold-compat",
        "兼容性冻结(2026-12-05 第二十一批复核):这是真正决定是否发 reasoning_summary_delivery 的闸。is_openai 已改为按 provider 前缀表判定(第三方网关不再被误判成 OpenAI),但键本身仍是 OpenAI Responses 语义的非标字段,要开就必须确认目标网关确实认它 —— 否则整条会话 400。等有明确的目标网关能力清单再放量",
    ),
    "exec_shell_detect": (
        "hold-design",
        "终态(非欠账,已查清):这个开关要做的「用 shell_detect 派生 argv 取代 create_subprocess_shell」在 Windows 上不可能等价 —— Python 对 exec 的参数走 subprocess.list2cmdline 转义(内层引号变反斜杠加引号),而 cmd.exe 不认这种写法(它认 ^ 加引号或双写引号),于是 cmd /c 调用带内层引号的命令,派生后 rc=0 但 stdout 为空。现状的 create_subprocess_shell 本身就是 cmd /c 加整条命令的正确实现,本开关没有存在的必要;真要 argv 直传就得放弃 cmd 语义(不经 shell),那是另一件事。若要重开,得先写一个 cmd.exe 专用的引号转义器并用带引号命令做回归",
    ),
    # ---- 接线未开始(全仓零调用点,2026-12-05 全量扫过) ----
    "mcp_elicitation_pause": (
        "hold-design",
        "MCP 服务端没有 elicitation 请求路径(没有向用户发起输入请求的工具),ElicitationService 的计数/暂停语义无处触发;它是给 elicitation 通道预留的组件,等真有 elicitation 工具再接线",
    ),
    "mcp_openai_file_rewrite": (
        "hold-external",
        "缺 uploader:模块里 Uploader 是 Protocol,真正的服务端上传(upload_openai_file)、鉴权、远端存储都不在本仓(移植说明第 14 行自述);要接线得先有对象存储与上传端点。纯算法部分已实现并有测试",
    ),
    "mcp_permissions_instructions": (
        "hold-design",
        "注入位置不对:这段是 codex 的**模型可见**权限指令(<permissions instructions>),要进的是引擎 system prompt 装配;MCP 服务端回执是给客户端/调用方看的,不是模型上下文。本仓引擎已用 permission_mode + permission_axis_gate 表达边界",
    ),
}


def disposition_of(key: str) -> tuple[str, str]:
    """取某条目的处置档与理由;未登记的 = 待放量。"""
    return DISPOSITIONS.get(key, (DISPOSITION_ROLLOUT, ""))


def current_for_entry(entry: dict[str, Any]) -> str:
    """current 列的取数单源(抽成可测函数,渲染处不写死)。

    两型条目:
    - settings 族行(带 ``settings_field``):必须读 ``app.core.config.settings`` 的字段
      真值。这类字段除了进程环境还多读 `.env`(pydantic-settings 的 env_file 腿),
      而 os.environ 里可能压根没有该键 —— 真机实测(2026-10-31):.env-only 配置下
      WorkBuddy 调度真在跑而 ``os.environ.get("WORKBUDDY_TASKS_ENABLED")`` 为空。
      读 env 会造出"台账说关、实际在跑"的第二型不可知(比不登记更坏),故禁止。
    - 普通行:每次实读 os.environ,未设置回落登记的 default(绝不缓存)。
    取不到 settings 值 ⇒ 显式「未判定」字符串,不用 default 冒充(§0.3)。
    """
    field = entry.get("settings_field")
    if field:
        try:
            from app.core import config as _config_module

            value = getattr(_config_module.settings, field)
        except Exception as exc:  # noqa: BLE001 - 取不到输入 ⇒ 如实报未判定,绝不猜
            return f"(未判定: settings.{field} 读不到: {type(exc).__name__})"
        return "true" if value else "false"
    return os.environ.get(entry["env"], str(entry.get("default", "")))


def get_capability_matrix() -> list[dict[str, Any]]:
    """返回台账并逐条实读当前状态生成 current 字段(取数见 current_for_entry)。

    为什么不缓存:台账的意义是「当前进程真实状态」—— env 可能在进程运行期间
    被改(测试 monkeypatch / 运维热调),缓存台账会撒谎。每次调用全量实读。
    """
    rows: list[dict[str, Any]] = []
    for entry in CAPABILITY_MATRIX:
        row = dict(entry)
        disposition, why = disposition_of(str(entry.get("key") or ""))
        row["disposition"] = disposition
        if why:
            row["disposition_reason"] = why
        row["current"] = current_for_entry(entry)
        rows.append(row)
    return rows


def format_matrix_text() -> str:
    """渲染对齐文本表格(按字符数对齐,供启动日志单条输出)。"""
    rows = get_capability_matrix()
    headers = ("CATEGORY", "KEY", "ENV", "DEFAULT", "CURRENT", "OWNER_MODULE", "REASON_IF_OFF")
    keys = ("category", "key", "env", "default", "current", "owner_module", "reason_if_off")
    widths = [len(h) for h in headers]
    str_rows: list[list[str]] = []
    for row in rows:
        cells = [str(row.get(k, "")) for k in keys]
        str_rows.append(cells)
        for i, cell in enumerate(cells):
            widths[i] = max(widths[i], len(cell))

    def render(cells: list[str]) -> str:
        parts = []
        for i, cell in enumerate(cells):
            last = i == len(cells) - 1
            parts.append(cell if last else cell.ljust(widths[i]))
        return " | ".join(parts)

    lines = [" | ".join(h.ljust(widths[i]) for i, h in enumerate(headers))]
    lines.append("-+-".join("-" * w for w in widths))
    for cells in str_rows:
        lines.append(render(cells))
    return "\n".join(lines)


def log_capability_matrix() -> None:
    """启动自检入口:lifespan 调用一次,把台账打进启动日志。"""
    matrix = get_capability_matrix()
    logger.info(
        "[capability_matrix] 能力台账共 %d 条(灰度 %d / 开关 %d / 门控 %d),当前默认关能力如下:\n%s",
        len(matrix),
        sum(1 for r in matrix if r["category"] == "灰度类"),
        sum(1 for r in matrix if r["category"] == "开关类"),
        sum(1 for r in matrix if r["category"] == "门控类"),
        format_matrix_text(),
    )


router = APIRouter(prefix="/api/admin/capabilities", tags=["capability-matrix"])


@router.get("", response_model=None)
async def get_capabilities(
    request: Request,
    _user_id: str = Depends(require_request_user_id),
) -> dict[str, Any] | JSONResponse:
    """能力台账只读端点(管理员可读,role_id >= 1)。

    鉴权现状:ai-service 既有 /api/admin/* 路由(news / meta-learner)只依赖
    JWTAuthMiddleware 全局认证,无端点级管理员判据;main.py 的 audit_recent
    采用 role_id >= 1。本端点取更严的一档:require_request_user_id(生产缺身份
    即 401)+ role_id >= 1(非管理员 403)。
    """
    role_id = int(getattr(request.state, "role_id", 0) or 0)
    if role_id < 1:
        return JSONResponse(
            status_code=403,
            content={"code": 403, "message": "仅管理员可读能力台账", "data": None},
        )
    return {
        "code": 200,
        "message": "ok",
        "data": {
            "capabilities": get_capability_matrix(),
            "text": format_matrix_text(),
        },
    }
