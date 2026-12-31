# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AI 服务配置。

字段名统一使用小写,与 app/services/ 和 app/routers/ 中既有代码保持一致。
Pydantic Settings 默认大小写不敏感匹配环境变量,因此小写字段仍可正确加载
.env 中的大写环境变量(如 REDIS_URL → settings.redis_url)。
"""

import json
import logging
import os
import re
import time
from collections.abc import Mapping
from pathlib import Path
from typing import TYPE_CHECKING
from urllib.parse import urlparse

from pydantic import model_validator
from pydantic_settings import BaseSettings

logger = logging.getLogger(__name__)

#: 运行时共享 JWT 密钥校准状态（只记录状态/来源名，不记录密钥本体；供健康诊断读取）。
_RUNTIME_JWT_SYNC_STATE: dict[str, object] = {
    "status": "pending",
    "source": "",
    "at": 0,
}


def get_runtime_jwt_sync_state() -> dict[str, object]:
    """返回启动期共享 JWT 密钥校准状态快照（公开诊断只暴露 status/at）。"""
    return dict(_RUNTIME_JWT_SYNC_STATE)

if TYPE_CHECKING:
    # 延迟 import 避免循环依赖(config.py → provider_config.py),仅用于类型注解
    from app.core.provider_config import ProviderConfig


#: 权威凭据文件，按本文件位置定位而不是按当前工作目录。
#: 原实现写相对路径 `.env`：服务以 `apps/ai-service` 为工作目录时正常，
#: 但脚本从仓库根启动就读不到，只剩机器级同名环境变量（已实测存在过期副本），
#: 表现为“模型全部 401”却看不出是配置问题。
SERVICE_DIR = Path(__file__).resolve().parents[2]
#: 允许隔离测试用临时 .env 验证配置同步；生产未设置时仍读固定权威路径，行为不变。
ENV_FILE = Path(os.environ.get("IHUI_AI_SERVICE_ENV_FILE") or (SERVICE_DIR / ".env")).expanduser()

#: 与主 API 共享的 JWT 配置权威文件（唯一真相源）。
#: 2026-12-21 根治生产 /api/llm/complete 恒 401：NSSM 服务环境里残留的旧
#: JWT_SECRET/JWT_ISSUER 会压过 pydantic 对 apps/ai-service/.env 的读取，导致本服务
#: 拒绝主 API 现签发的全部令牌（健康问答等链路静默退回本地知识兜底）。
#: 主 API 生产启动器 deploy/local-prod/run-api-prod.ps1 先读 apps/api/.env，再用
#: apps/api/.env.production.local 覆盖同名键；这里必须按同一顺序读取两份文件，
#: 否则生产覆盖文件里的 JWT_SECRET 不会同步过来，仍然对不上主 API。
#: 文件/键缺失时保持原配置不变，不改变 fail-closed 语义，也不打印密钥本体。
API_ENV_FILE = SERVICE_DIR.parent / "api" / ".env"
API_PROD_ENV_FILE = API_ENV_FILE.with_name(".env.production.local")


class Settings(BaseSettings):
    """AI 服务配置,从环境变量加载。"""

    # 应用标识
    app_name: str = "IHUI AI Service"
    # 运行环境。2026-11-01 安全强化(高危):默认值由 "development" 改为 "production" ——
    # 缺省必须是最严的那一档。原先的 "development" 让**漏配 NODE_ENV** 的部署自动落进
    # "开放 /docs、跳过鉴权"的分支(见 core/jwt_auth.py 与 main.py 的文档开关),
    # 一次 .env 漏配就把归属隔离整条拿掉。
    node_env: str = "production"
    # 显式开发放行开关(2026-11-01):"不做鉴权"只能由这个开关**显式**打开,
    # 不再由"jwt_secret 为空"推导。默认 False ⇒ 缺 secret 时 fail-closed(中间件回 500)。
    # 语义:仅当 ``AI_DEV_NO_AUTH=1`` 且 ``JWT_SECRET`` 为空时才放行(见 jwt_auth.dev_auth_bypass_enabled);
    # 配置了真实 secret 时照样验签 —— "开关开着"不等于"关掉验签"。
    ai_dev_no_auth: bool = False
    debug: bool = False
    port: int = 8803
    host: str = "0.0.0.0"
    log_level: str = "info"
    # CORS 允许源(逗号分隔)。默认空字符串:生产环境启动时校验非空(强制配置),
    # 任何环境禁止 "*" 通配符。本地开发请在 .env 中配置 CORS_ORIGIN=http://localhost:8801
    cors_origin: str = ""

    # 数据存储
    # P2-9 修复(2026-08-06):原默认值含明文弱密码 postgres:postgres,部署未覆盖 DATABASE_URL
    # 时是严重隐患。改为空字符串,使用处(数据库/Redis 连接)在空值时明确报错而非连本地。
    database_url: str = ""
    redis_url: str = ""
    # 短期会话记忆上限(Redis list 裁剪条数与过期秒数):防止 memory:{user}:{session} 无限增长。
    # 默认保留最近 500 条、30 天无新消息自动过期;可由环境变量覆盖。
    memory_session_max_messages: int = 500
    memory_session_ttl_seconds: int = 30 * 24 * 3600

    # 定时任务调度(schedule_task 工具,遵循统一工程规范)
    # schedule_enabled=False 时 ai-service 启动不挂载 BackgroundScheduler
    # schedule_redis_url 为空则复用 redis_url
    schedule_enabled: bool = True
    schedule_redis_url: str = ""

    # LLM 配置(阶段 3 主体:已完全字典化,旧 24+7 扁平字段 + _PROVIDER_KEY_ALIASES 已删除)
    # 唯一配置源:LLM_PROVIDERS JSON 字符串
    # 格式:{"<provider_name>": {"api_key": "...", "api_base": "..."}, ...}
    # 新增 provider 只需改 .env 的 LLM_PROVIDERS,零代码改动(config.py 自动识别)
    llm_providers: str = ""

    # 资讯板块每日自动刷新(2026-08-12 立,每天 8:00 UTC+8 自动生成+发布新闻)
    news_cron_enabled: bool = False

    # multi-agent wait_agent 最长阻塞上限(毫秒,2026-11-16 接线 multi_agent_config_gate)。
    # 控制 wait_job/wait_agent 工具的最长阻塞时长(超过即压到该值,避免父级长时间卡死)。
    # 默认 60000ms=60s,与 DEFAULT_CONFIG.max 对齐;env MULTI_AGENT_WAIT_MAX_TIMEOUT_MS 可调。
    # 注意:这是 max 边界(压长不抬短);极短探测请求仍保留原值,不受 min 抬升。
    multi_agent_wait_max_timeout_ms: int = 60000

    # 默认主力模型:生产实测 200 腿(.env LITELLM_MODEL 覆盖本默认值)。
    # 2026-12-11 对齐出厂脚本:旧 `ihui_relay/raccoon/*` 已封禁,新机器不得再落到死腿。
    litellm_model: str = "workbuddy/deepseek-v4-flash"
    # 外部 Anthropic 兼容客户端透传的 model 名(如 claude-sonnet-4-5)不是本池可解析
    # 的 id 时,Anthropic 兼容端点回落到该模型;为空 = 不回落(保持原 model)。
    anthropic_compat_default_model: str = ""
    # 默认链同族兜底:首选不可用时(auto-route 降级/候选池为空)退到该实测腿。
    litellm_fallback_model: str = "workbuddy/deepseek-v4.1-flash"
    # 语音直连链路(2026-12-28):实时语音首响不能等全局默认模型超时后再逐级兜底。
    # 2027-01-01 修复:默认主力腿固定为实测可用的 trae deepseek 语音档,不再落到
    # litellm_model(WorkBuddy 号池全冷却时主候选直接 502,所有备选又同厂全家桶);
    # 配置后主模型即它,后面的候选按顺序快速切换,每个候选只等 first 秒首字,
    # 总等待不超过 deadline 秒。
    voice_direct_model: str = "trae/deepseek-v4.1-flash-1214"
    voice_direct_fallback_models: str = ""
    # 2027-01-01 实测:号池当前可用候选首字 6.5~10.3 秒(模型先出思考再出正文)。
    # 旧 4.8 秒会在正文马上返回时把主候选掐掉,12 秒总预算也撑不到 doubao 备选,
    # 结果明明有可用模型仍统一落到兜底道歉句。放到 15/25 并保持 1.2 秒对冲。
    voice_direct_first_timeout_seconds: float = 15.0
    voice_direct_idle_timeout_seconds: float = 2.5
    voice_direct_deadline_seconds: float = 25.0
    voice_engine_fallback_timeout_seconds: float = 8.0
    # 总管默认档专用腿（2026-12-21 补齐声明）：此前 .env 虽写了 MASTER_CHAT_MODEL，
    # 但 Settings 未声明该字段会被忽略，master_chat 又只读 os.getenv ⇒ 部署档改不动。
    # 环境变量 MASTER_CHAT_MODEL；为空时由 master_model_tier 回落默认模型。
    master_chat_model: str = ""
    # 总管「快档」专用腿(2026-12-15):为空时回退 litellm_fallback_model。
    # 单独开的理由:全局 fallback 还承担所有智能体主链故障时的兜底,换它影响面大;
    # 总管快档只想固定走账号池里工具调用稳、短上下文更快的腿,两者不该强绑在一个键上。
    # 环境变量 MASTER_FAST_MODEL;配了退役前缀仍会被档位解析跳过。
    master_fast_model: str = ""
    # Agent tool loop 最大轮数(被 llm.py /llm/complete/stream 读取,2026-07-24 修复硬编码 3 的 bug)
    # 8 轮可覆盖"截图→识别→点击→再截图→输入→提交"等多步操作,同时留 2 轮余量防失控
    max_agent_iterations: int = 8
    # D120(2026-10-24):轮次预算弹性续跑 —— 单期预算触及上限时允许续期的次数
    # (0 = 关闭,默认 2 次)。env AGENT_BUDGET_RENEWALS(别名 MAX_AGENT_BUDGET_RENEWALS)可调;
    # 刻意不改 max_agent_iterations 的原语义(它仍是"每期"预算,不是总预算)。
    agent_budget_renewals: int = 2
    # D120:每次续期追加的轮数(默认 +2)。env AGENT_BUDGET_RENEWAL_TURNS 可调;
    # 续期是显式、有限、可观测的预算追加,总成本/超时/取消信号仍由既有闸门生效。
    agent_budget_renewal_turns: int = 2

    # 79 号票遗留格(2026-10-25):config profiles 读取面的配置源。遵循统一工程规范
    # 的 [profiles.NAME] 顶层键子集(approval_policy / sandbox_mode / model);本服务以
    # Settings 承载原文,**不另造第二份设置仓库/DB 表**。JSON 或 TOML 文本均可:
    #   {"profile": "review", "profiles": {"review": {"sandbox_mode": "read-only"}}}
    #   [profiles.review]
    #   sandbox_mode = "read-only"
    # 留空 = 没有档案 = 双轴不介入(与接线前逐字节同)。坏文本/未知档位/非法轴值由
    # core/config_profiles.py 记 warning 并整段跳过(fail-closed,绝不补默认档)。
    # 选档:config_profile 非空时优先于文档顶层 profile 键。env CONFIG_PROFILES / CONFIG_PROFILE。
    config_profiles: str = ""
    config_profile: str = ""
    # Sliding window:系统消息始终保留 + 最近 N 轮 user/assistant + 当前输入
    # 默认 6 轮,总消息数 ≤ 13(1 system + 12 turn + 1 current,实际 N*2+1)
    chat_history_window: int = 6

    # 后端 API
    api_service_url: str = "http://localhost:8802"
    # AI 回调共享密钥(可选,与后端 AI_CALLBACK_SECRET 一致;为空则不发送 X-Internal-Secret 头)
    ai_callback_secret: str = ""
    # X-Internal-Secret 族鉴权档位(2026-11-06):ticket 默认只认短期票;dual/legacy 仅显式兼容
    internal_secret_auth_mode: str = "ticket"

    # 凭据加密密钥(与 apps/api 的 CREDENTIALS_ENCRYPTION_KEY 共享,
    # 用于解密 ai_model_config.api_key_enc)
    credentials_encryption_key: str = ""
    # 多企业 SaaS:现有进程环境里的平台应用凭据归属哪个租户;
    # 留空 = 只有无租户上下文（user:<id> 个人作用域）的单租户请求才回退环境凭据。
    platform_default_tenant_id: str = ""

    # JWT 验证(与 apps/api 共享 JWT_SECRET,用于 SSO 跨服务认证)
    jwt_secret: str = ""
    jwt_issuer: str = "ihui-ai"
    # 不验签的白名单路径(前缀匹配,path.startswith(p))
    # P0-4 修复(2026-08-05):移除 /api/browser/ — Browser Hub CDP 端点(Sessions/cookies/navigate
    # 匿名可 SSRF + 窃取 Cookie),现全部要求 JWT。
    # /api/publish/scan-login/platforms - 平台列表(公开信息,前端弹窗加载时用户可能未登录)
    # 注意:scan-login 的 /start /detect-from-cdp /{task_id}/* 不在白名单,仍需认证
    # 2026-08-12 新增:/api/admin/news/* - magazine 板块 status 文案 + 手动触发刷新
    # (前端 page-7 展示"今日精选 X 条 / 最后更新 Y 分钟前"需要拉 status,该端点对
    # 所有人公开以避免影响首页加载,后续 P1 加 admin 鉴权时再下架)
    # 2026-08-31 新增:/api/voice/stt - 语音转文字本地推理(浏览器录音上传,无敏感数据,
    # 仅接收音频返回文本;前端 voiceSttFromBlob 同时携带 Bearer token 双保险)。
    # 注意:本地 CPU 推理对未认证用户开放存在 DoS 风险,单机/内网部署可接受。
    # 2026-09-01 新增:/api/mcp(官方 MCP 协议兼容层)— 匿名握手/工具调用,
    # 高危工具由 mcp_server 权限矩阵兜底拒绝(user_role=0),安全默认;仅裸端点豁免,
    # /api/mcp/* 子路径鉴权状态不受影响。
    # 2026-11-08 收权(AIS-092):/api/voice/tts 曾可切换付费声纹引擎，
    # 用平台 key 合成并直通声纹库，已移出白名单改为 JWT 保护；
    # 仅 /api/voice/stt 保持公开(本机 .env 的 JWT_PUBLIC_PATHS 亦须同步移除)。
    # 2026-09-20 O1 收权:上面 /api/mcp 匿名豁免**已移除** — 匿名 tools/call 是后门,
    # 官方 MCP 端点改由 routers/mcp_official.py 的 capability_gate.resolve_principal
    # 强制凭据(JWT / 内网 X-IHUI-Principal),并在 JWTAuthMiddleware 层同步要求认证。
    # 注意:运行时权威值在 ai-service/.env 的 JWT_PUBLIC_PATHS;若 .env 仍含 /api/mcp,
    # 中间件会跳过,但路由层凭据门禁仍会 401(双保险),部署时应同步从 .env 移除。
    # 2026-09-01 新增:/api/artifacts/f/ — Artifact 图表产物静态文件服务。iframe 无法
    # 携带 Authorization header,文件访问端点用 URL 内嵌短期签名 token(30 分钟)鉴权,
    # 故该前缀放行 JWT;token 签发端点 /api/artifacts/token 不在白名单,仍走 JWT 保护。
    jwt_public_paths: str = (
        # 内网端点(/internal/*)一律由路由层 X-Internal-Secret 自证;
        # 配置 JWT_SECRET 后中间件会强制 Bearer,不放行会把号池↔签到同步整条打断。
        "/internal/,"
        "/api/health,/api/legacy/,/health,/metrics,"
        "/api/publish/scan-login/platforms,"
        # 2026-09-09 P1 收权:refresh-daily/publish-recent 为匿名可触发 LLM 消耗
        # + 批量发布的 POST,移出白名单改为 JWT 保护(内部触发走 news_scheduler,
        # 全仓无匿名 HTTP 调用方)。/api/admin/news/status 为只读 GET 保留匿名。
        "/api/admin/news/status,"
        # AIS-092:/api/voice/tts 涉及计费与外部调用,移出匿名白名单;
        # 免费 edge 路径仍有路由层 JWT 依赖(不配置 JWT 时的本地 dev 例外)。
        "/api/voice/stt,"
        "/api/artifacts/f/,"
        # O11(2026-09-20)A2A 发现文档:标准规定 /.well-known/agent.json 必须可匿名抓取,
        # 否则严格 A2A 客户端在拿到凭据前无法发现本 agent 能力。卡片内容不含内网主机/密钥。
        "/.well-known/agent.json,/.well-known/agent-card.json"
    )
    # O1(2026-09-20)MCP 能力门禁配置:
    # IHUI_PRINCIPAL_SECRET — apps/api → ai-service 内网可信头 X-IHUI-Principal 的
    # HMAC-SHA256 共享密钥;为空回退 AI_CALLBACK_SECRET(两者均空则拒绝内网头)。
    ihui_principal_secret: str = ""
    # CAPABILITY_MANIFEST_PATH — 能力清单 capabilities.json 路径覆盖
    # (默认 packages/types/generated/capabilities.json,由 export-capabilities 脚本产出);
    # 文件缺失时按 fail-safe 语义处理(外部凭据 tools/call 一律拒绝)。
    capability_manifest_path: str = ""
    # MCP_EXPORT_ALLOWED_HOSTS — mcp_export 对外 transport 的 Host 白名单(逗号分隔),
    # 在回环(localhost/127.0.0.1/::1)之外显式放行的域名/IP;为空 = 仅回环。
    # MCP export(SSE/streamable)对外 Host 白名单(逗号/空格分隔,大小写不敏感)。
    # 回环始终放行;此处登记生产访问域,避免每次部署手配 env。
    # 语义:仅精确匹配主机名(端口会被 request_host_of 剥掉),不匹配子域通配。
    mcp_export_allowed_hosts: str = "aizhs.top www.aizhs.top mcp.aizhs.top"
    # agent_control 内部调用密钥(ai-service → api /execute,2026-07-22)
    agent_control_internal_secret: str = ""

    # P0-5 Hook 高危动作白名单(2026-08-05):逗号分隔,如 "log,notify,webhook,script"。
    # script(任意 shell 命令 RCE)/webhook(任意外发请求 SSRF)默认禁用,
    # 必须显式加入白名单才允许创建;留空 = 仅允许 log/notify 低危动作。
    hook_allowed_actions: str = ""

    # CSDN 自动发布凭证(content_engine skill 使用,按公开接口自 editor.csdn.net 内部 API)
    # 空字符串=未配置,签名会失败并提示用户配置;非生产必填项,按需启用
    csdn_app_key: str = ""
    csdn_app_secret: str = ""

    # mTLS 双向证书认证(2026-07-24 立,打通 api ↔ ai-service 链路)
    # MTLS_ENABLED=true 时,ai-service 调用 api 必须携带客户端证书 + 校验服务端证书
    # MTLS_ENABLED=false(默认)→ 降级模式,httpx 正常无证书请求(开发环境)
    # 证书路径默认指向 apps/api/certs/mtls/(与服务端 mtls.ts 共享同一套证书)
    mtls_enabled: bool = False
    mtls_client_cert_path: str = "apps/api/certs/mtls/client.crt"
    mtls_client_key_path: str = "apps/api/certs/mtls/client.key"
    mtls_ca_cert_path: str = "apps/api/certs/mtls/ca.crt"

    # 本地 LLM 服务(LiteLLM 原生,2026-07-27 统一 secret 管理)
    # _resolve_provider 中 ollama/lmstudio/llamacpp/azure/bedrock 前缀走这些字段
    # 默认值与 LiteLLM 库内部约定一致(用户在 .env 覆盖即激活)
    ollama_api_key: str = ""
    ollama_api_base: str = "http://localhost:11434"
    lmstudio_api_key: str = ""
    lmstudio_api_base: str = "http://localhost:1234"
    llamacpp_api_base: str = "http://localhost:8080"
    # 票85② 边缘优先路由(默认关):开启后 auto 候选把「探针实证可用」的本地模型排在
    # 最前(次序:本地 tier 升序 → 默认链 → free → cheap → premium)。
    # 云部署开它只会把请求往没配的本地端点上撞;自托管/边缘实例显式开启。
    edge_first_local: bool = False
    # 本地 provider 禁用清单(2026-10-19 立,逗号分隔):列在此的本地 provider 跳过
    # 健康探测(不再产生 ConnectTimeout 日志与无效等待)。默认禁四个——本机从未
    # 部署过它们(IHUI-OLLAMA 等服务的既成事实),探测纯属噪音(实测 1205 次/天)。
    # 要启用某个本地 provider:从这里删掉它,或在 .env 设
    # LOCAL_PROVIDERS_DISABLED="" 全启用。禁用是显式配置,启用也是显式配置。
    local_providers_disabled: str = "ollama,lmstudio,llamacpp,vllm,xinference"
    azure_api_key: str = ""
    azure_api_base: str = ""
    aws_access_key_id: str = ""

    # MCP / Publish 工具配置(2026-07-27 统一 secret 管理)
    # MCP_WORKSPACE_ROOTS:工作区根目录白名单(分隔符 os.pathsep),空=用当前工作目录
    mcp_workspace_roots: str = ""
    # provider 并发槽上限(2026-10-19 立,JSON):{"stepfun":4,"agnes":4} 形态,
    # 未列的 provider 用默认 8。背景:stepfun 免费档上游并发上限 5,本系统并发
    # 打到 6 自伤(全天 53 次 concurrency reached ⇒ combo 全灭 ⇒ 用户 502)。
    # 见 core/provider_slots.py。空=只用内置默认。
    provider_slot_limits: str = ""
    # provider 每分钟请求数上限(2026-12-02 立,JSON):{"gemini":15,"openrouter":20} 形态。
    # 并发槽只防"同时打太多",挡不住"短请求把 RPM 打穿":Gemini 免费层 15 RPM,
    # 实测 8 路同时发 5s 短请求就出 429。此处按 provider 均匀铺开启动时刻,
    # 让 20 路 Agent 排队而不是被上游限流打回。空=不做 RPM 节流。
    provider_rpm_limits: str = ""
    # 系统内部身份(8802 网关鉴权后注入的 "system-worker")对应的 owner UUID
    # (2026-10-19 立):此前该字符串被直接当 UUID 传给 memory_graph 的
    # $2::uuid[] ⇒ invalid UUID ⇒ 系统记忆子图全废(降级为空)。
    # 默认全零 UUID;要迁数据就改这个值 + 迁移既有 system-worker 记忆行。
    system_owner_uuid: str = "00000000-0000-0000-0000-000000000000"
    # MCP Client 配置(2026-08-11 立,连接外部 MCP Server)
    # JSON 格式的多 MCP Server 配置数组:
    # [{"name":"...", "transport":"stdio|sse", "command":"...", "args":[...], "url":"...",
    #   "timeout":30, "reconnect":true, "max_reconnect_attempts":3, "env":{...}}]
    mcp_client_configs: str = ""
    # AIS-053:外部 MCP 落点是否允许私网/回环地址。默认 False(fail-closed)——
    # 私网段、回环、链路本地、云元数据地址(含 169.254.169.254 / 100.100.100.200 /
    # fd00:ec2::254,IPv4 与 IPv6 同尺)一律拒绝。本地开发要连 127.0.0.1:8803
    # 这类第一方服务时显式置 true;**绝不以"未配置"当"放行"**。
    mcp_allow_private_endpoints: bool = False
    # stdio MCP Server 工具接入(2026-09-01 立,P1-4):官方 MCP Python SDK(stdio 子进程
    # 传输)启动本机 MCP server,并把它 list_tools 暴露的工具注册进内部工具表 —
    # 即"本机 stdio MCP server 作为内部工具"接入。与 mcp_client_configs(出站客户端,
    # 自研 stdio/SSE)双轨并存。
    # JSON 数组格式:[{"name":"...", "command":"...", "args":[...],
    #                "env":{...}, "description":"..."}]
    # 默认空(不强制依赖 npx)。配置示例(代码注释,默认不启用):
    #   [{"name":"filesystem", "command":"npx",
    #     "args":["-y", "@modelcontextprotocol/server-filesystem", "/tmp"],
    #     "description":"官方 filesystem server,读写本机文件"}]
    mcp_stdio_servers: str = ""
    # PUBLISH_UPLOAD_DIR:发布上传根目录,空=默认 .uploads/publish(已在 .gitignore)
    publish_upload_dir: str = ""
    # PUBLISH_UPLOAD_MAX_BYTES:发布单文件上限,默认 4GiB;0 或负数由调用方夹到 1
    publish_upload_max_bytes: int = 4 * 1024 * 1024 * 1024
    # GITHUB_TOKEN:MCP review_pr 工具调 GitHub API,空=匿名调用受 rate limit(60/h)
    github_token: str = ""

    # LLM 出站代理(2026-07-30 立,商业化上线运营刚需)
    # 国内服务器访问 OpenAI/Anthropic/OpenRouter 等境外 provider 时必须走代理
    # 配置后自动写入 os.environ[HTTP_PROXY/HTTPS_PROXY],litellm/httpx 自动读取
    # 格式:http://user:pass@host:port 或 http://host:port  空字符串=不使用代理
    llm_proxy_url: str = ""
    # 模型同步出站代理(2026-10-26 立):SYNC_PROXY_URL 落地位。model_sync 拉取
    # 上游 /v1/models 时经此代理出网——本机对 US/EU provider(Google/Mistral/
    # HuggingFace/Azure-GitHub/Cloudflare)无直连出口(直连超时/本地 DNS 失败),
    # 仅 Clash 7897 可通。空=直连。仅供 MODEL_SYNC 客户端显式使用,
    # 不影响对话出网(llm_proxy_url)与内部调用。
    sync_proxy_url: str = ""
    # 按 provider 指定同步出网代理(2026-10-26 增补):可选。环境变量 SYNC_PROXY_URL_<PROVIDER>(PROVIDER=provider_code 大写,如 SYNC_PROXY_URL_HUGGINGFACE / SYNC_PROXY_URL_GITHUB_MODELS)。model_sync 拉该 provider 上游时优先用专用代理,缺省回退 sync_proxy_url。空 dict=全部走全局/直连。
    sync_proxy_url_by_provider: dict[str, str] = {}

    # P3-3 OpenRouter 403 代理 + failover(2026-07-30 立)
    # OpenRouter 对国内 IP / 非浏览器 UA 常返回 403 Forbidden(WAF 拦截),
    # 配置专用代理 URL 后,llm_gateway 在 openrouter/ 前缀调用期间临时设置
    # HTTPS_PROXY env var(LiteLLM 底层 httpx 自动读取),调用结束恢复原值。
    # 空字符串=不使用 OpenRouter 专用代理(走全局 llm_proxy_url 或直连)
    openrouter_proxy_url: str = ""
    # OpenRouter 403 时自动 failover 到 agnes/ 中转(同模型换 provider)
    # True(默认):openrouter/<model> 返回 403 时,自动重试 agnes/<model>
    # False:不 failover,直接返回 403 错误(用户自行处理)
    openrouter_failover_to_agnes: bool = True

    # Token 压缩(2026-07-30 立,P2-A TokenCompactor 配套配置)
    # 启用后 llm_gateway.complete/astream 在 trim_messages 后、litellm.acompletion 前
    # 自动调用 RTK+Caveman 双算法压缩(策略=rtk_caveman,keep_recent=6)。
    # 启用条件(全部满足才压缩):① token_compaction_enabled=True ② 非 stub 模式
    # ③ 不含 tools 参数(保护 function calling) ④ 总 token 数 > token_compaction_min_tokens
    # 压缩失败降级用原 messages(不阻塞主流程),压缩率记录到 LLM_TOKEN_COMPACTION_RATIO metric
    # 2026-12-05 放量第二十五批:默认改 True(纯本地确定性算法,四条件齐备才跑,
    # 失败/短消息/带 tools 全降级原文);显式 TOKEN_COMPACTION_ENABLED=false 即回滚。
    # 2026-12-06 恢复:06a863a74 提交整文件覆盖时把本行退回 False,与本台账 default=true 打架。
    token_compaction_enabled: bool = True

    # 2026-09-01 新增:对话完成后自动抽取实体建知识图谱(GraphRAG 闭环)。
    # 默认开启(P1-3 长期记忆自进化):stub 模式(无 LLM key)走关键词 NER 零成本,
    # 真实 LLM 模式已有"批量异步 + 最近 8 条 + 8000 截断"成本保护。开启后
    # agent_loop 任务完成时对最近 8 条消息 fire-and-forget 调 knowledge_graph.extract,
    # 图谱有数据后 knowledge_lookup 的 graph 源才能返回命中。
    # 用户可在 web 记忆页关闭"自动记忆"(user_preferences privacy.autoMemory=false),
    # 关闭后 episodic→semantic 提炼(consolidate)跳过;管理员仍可经 .env 的
    # AUTO_GRAPH_EXTRACT_ENABLED=false 全局关停。
    auto_graph_extract_enabled: bool = True
    # V3 #76(2026-09-28 立):会话结束自动蒸馏 Knowledge Card 的总开关。
    # 与 auto_graph_extract_enabled 分开,因为两者成本不同:图谱走 stub 时零成本,
    # 卡片蒸馏**必须**调一次真 LLM(要提炼"值得沉淀"的经验),所以它是独立的
    # token 预算决策,管理员可经 .env 的 AUTO_KNOWLEDGE_CARD_EXTRACT_ENABLED=false
    # 单独关停,而不必连带关掉图谱抽取。
    auto_knowledge_card_extract_enabled: bool = True
    # Knowledge Card 的 repoName 在库侧是 notNull(经验必须绑到某个仓库)。
    # 运行未显式声明仓库时,允许这一个部署级默认;仍为空则**跳过蒸馏并打日志**,
    # 绝不去猜(猜错等于把 A 仓的踩坑记录挂到 B 仓的知识库里,比不沉淀更坏)。
    knowledge_card_default_repo: str = ""
    token_compaction_min_tokens: int = 2000

    # Combo 多级 fallback 链(2026-07-30 立,2026-07-30 修复 .env 加载断裂 Bug)
    # JSON 字符串,格式:{"<combo_name>": {"strategy": "priority|cheapest|fusion",
    #   "chain": ["model1", "model2", ...], "judge": "model"(fusion 可选),
    #   "judge_mode": "merge|vote"(fusion 可选), "max_concurrency": int(fusion 可选)}, ...}
    # 修复历史:原设计 combo_router.py 直接走 os.environ 读取,但 pydantic-settings
    # 只加载到 Settings 对象不同步到 os.environ,导致 .env 的 COMBO_CHAINS 永远读不到。
    # 现在通过 settings.combo_chains 字段加载,main.py 同步到 os.environ 让 combo_router 读到。
    combo_chains: str = ""

    # 模型自动同步(2026-07-31 立,ModelSyncService 配套,F2.3/F2.4)
    # 同步间隔(秒),默认 6 小时(21600);admin 可通过 .env 的 MODEL_SYNC_INTERVAL_S 调整
    model_sync_interval_s: int = 21600
    # 并发拉取数(同时拉取的 provider 数量),默认 5
    model_sync_concurrency: int = 5

    # WorkBuddy 任务赚积分自动化族(O68,2026-10-29 立)——四族 growth/travel/activity/blackcat。
    # 证据级别(2026-10-28 真机读侧实弹后更新):六个读端点在 WB_BASE 与 WB_WEB_BASE
    # 两域 GET 均 HTTP 200 + code:0 ⇒ **读侧已真机验证**(旧实现按 POST 打 ⇒ 404,已修);
    # 写侧端点与 body 形态已全部实证(2026-10-31 真机报文级:growth accept/claim、
    # travel depart/claim、activity /v2/report、redeem、lottery);仍保留
    # enabled(节拍) + live_run(写侧) 双门控,默认双双关闭 —— 写侧有副作用,须显式开启。
    # 判据实现唯一源 = app/services/workbuddy_tasks.py。
    workbuddy_tasks_enabled: bool = False  # 调度节拍总开关(默认 off)
    workbuddy_tasks_live_run: bool = False  # 调度轮是否真写(领任务/出发/领取);false=只 dry-run
    workbuddy_tasks_sweep_minutes: int = 180  # 任务巡检间隔(分钟)
    workbuddy_tasks_actionable_statuses: str = "available"  # 任务行 status ∈ 此集 ⇒ 待 accept(真机实测值 available)
    workbuddy_tasks_claimable_statuses: str = "completed"  # 任务行 status ∈ 此集 ⇒ 可 claim(真机实测任务完成后态;上报计分后由 growth 重列判定)
    # 2026-10-31 据竞品 workbuddy2api-panel README(已独立分析并真机验证)补证:
    # - accept body 字段名 = task_codes(README: POST /activity/growth/tasks/accept 体 {"task_codes":[...]})
    # - claim 路径 = /activity/growth/tasks/{code}/claim,且**只在 Web 域 www.workbuddy.cn +
    #   x-client-platform: web 成功**(README 明示 "非 CLI 域——这是领奖能成功的关键")
    # - 活动计分 = POST /v2/report 行为上报,不同任务认不同客户端指纹(CLI www.codebuddy.cn /
    #   desktop copilot.tencent.com / web www.workbuddy.cn);claim 用 web 指纹
    # - travel 出发态 = idle(README: state=idle 且今日未派出)
    # - 黑猫窗口模型 = glm-5.2(README: 窗口内补足 glm-5.2 短对话)
    # 证据充分 ⇒ 填入默认值,使 WORKBUDDY_TASKS_ENABLED + LIVE_RUN 打开即生效;
    # 仍保留 live_run 默认 false 双门控(写侧有副作用,须显式开启)。
    workbuddy_tasks_accept_field: str = "task_codes"  # accept body 字段名(README 实证 task_codes)
    # 行为规划驱动器总开关(2026-11-05 立):开启后 growth 族用默认行为计分回调
    # (workbuddy_behaviors.build_default_activity_reporter)——「代发事件后重读列表确认
    # progress/status 确已前进」才算自动完成;否则如实登记为「待用户在客户端实操」。
    # (2026-11-05 真机:合成事件 200 code:0 但成长任务 progress 零变化 ⇒ 受理回执不是计分凭据。)
    # 关闭 ⇒ 保持旧语义(reporter=None,行为任务不动作)。
    workbuddy_tasks_behavior_driver_enabled: bool = True
    workbuddy_tasks_claim_path: str = "/activity/growth/tasks/{code}/claim"  # 领奖路径模板({code} 占位);强制 Web 域 + x-client-platform: web
    workbuddy_tasks_activity_path: str = "/v2/report"  # 活动行为上报计分端点(README 实证)
    workbuddy_tasks_activity_hosts: str = (
        '{"default":"https://www.codebuddy.cn",'
        '"chat_request_send":"https://www.codebuddy.cn",'
        '"chat_message_send":"https://www.codebuddy.cn",'
        '"chat_3_times":"https://www.codebuddy.cn",'
        '"template_used":"https://www.codebuddy.cn",'
        '"agent_task_created_with_template":"https://www.codebuddy.cn",'
        '"playbook_prompt_send":"https://www.codebuddy.cn",'
        '"expert_actual_use":"https://copilot.tencent.com",'
        '"buddyapp_show":"https://www.workbuddy.cn",'
        '"buddyapp_enter_click":"https://www.workbuddy.cn",'
        '"buddyapp_discover_click":"https://www.workbuddy.cn",'
        '"school_open_day_2026":"https://www.workbuddy.cn"}'
    )  # 事件码→主机指纹绑定(README:不同任务认不同客户端指纹)
    workbuddy_tasks_travel_depart_states: str = "idle"  # travel.state ∈ 此集才出发(真机实测 idle)
    workbuddy_tasks_blackcat_window: str = "23:00-08:00"  # 黑猫窗口(Asia/Shanghai,跨零点)
    workbuddy_tasks_blackcat_model: str = "glm-5.2"  # 黑猫窗口内需跑闲聊的具体模型(README 实证)
    workbuddy_tasks_blackcat_count: int = 3  # 每夜补全次数 N
    # 按积分紧迫度轮换(可选,默认 off):任务中心巡检轮在跑四族前,先按账号积分余额重排顺序。
    # - lowest_balance:余额越低越先跑(优先给"快枯竭"的号补分,防积分别过期作废);
    # - highest_balance:余额越高越先跑(优先消耗高产号额度);
    # - none(默认):沿用既有账号顺序,完全不改行为。
    # 取不到余额(None)的号排最后(§0.3 不冒充 0);该维度仅在显式开启时生效。
    workbuddy_tasks_urgency_order: str = "none"
    # 族五/六 redeem(连签兑换)/ lottery(抽奖) —— 读写双侧 2026-10-31 真机报文级实证,
    # 默认值即实证形态 ⇒ 开箱可用(不再有"留空拒绝写"的配置闸)。
    workbuddy_tasks_redeem_path: str = "/activity/growth/redeem"  # 兑换端点
    # 档位键名(真机实证 body = {"tier":"7d","client_token":"<uuid4>"};client_token 恒定带)
    workbuddy_tasks_redeem_field: str = "tier"
    # 空 = 自动模式:兑所有 tier_<tier>_status ∉ {locked,claimed} 的档(对齐竞品连登管家);
    # 非空 = 只兑清单内且档位表真实存在的档(逗号分隔,如 "7d,14d")
    workbuddy_tasks_redeem_tiers: str = ""
    workbuddy_tasks_lottery_draw_path: str = "/activity/growth/lottery/draw"  # 抽奖端点
    # 幂等键字段名(真机实证 body = {"client_token":"<uuid4>"};驼峰 clientToken 会 400)
    workbuddy_tasks_lottery_draw_field: str = "client_token"
    # 单轮抽奖上限(实际次数 = min(chances, 此值);0 = 不抽;对齐竞品「有次数自动抽完」)
    workbuddy_tasks_lottery_draw_count: int = 5

    # 豆包任务赚积分(O 立,2026-11-16)——签到之外的「任务族」自动化。
    # 契约来源:www.doubao.com 线上 bundle(2198.4e43149d / 709.b4632b25 /
    # agent-explore_page.b285c6b3),全部端点与参数逐字实证,见 checkin_doubao.py 顶部。
    # - detail 必须用客户端指纹(aid=582478+device_id+client_platform=pc_client),
    #   只有该形态才下发领奖必需的 task_id;web 指纹没有 ⇒ 领奖缺参。
    # - select_work_fields 完成走 /alice/ug/event/report(client_action) 实证有效;
    # - 领奖 /alice/ug/campaign/item/reward/claim/ 参数三分支已按线上决策函数复刻。
    # 默认开启(用户明确要求号池豆包账号全自动领积分);写侧仍有 live_run 可一键降级 dry-run。
    doubao_tasks_enabled: bool = True  # 任务巡检调度总开关
    doubao_tasks_live_run: bool = True  # 调度轮是否真写(上报/领奖);false=只读预检
    doubao_tasks_cron_hours: str = "0,8"  # 每日巡检小时(Asia/Shanghai,逗号分隔;签到窗口之后)
    doubao_tasks_cron_minute: int = 35  # 巡检分钟(00:35 / 08:35)
    doubao_tasks_work_fields: str = "office"  # select_work_fields 上报的工作领域 id(逗号分隔)
    # 生成类任务(GenWord/GenExcel/GenPPT/ScheduleSkill)开关。2026-11-17 实弹实证:
    # 服务端跑推荐 prompt 后,拿 SSE_ACK 的 question_id(用户提问消息 id)调
    # /alice/ug/event/report(scene=campaign_type,message_id=该 id)即可把任务计完成,
    # 再按 task_id 正常领奖;不再需要桌面客户端深链。默认开启,全部任务类型自动完成。
    doubao_tasks_auto_generate: bool = True
    doubao_tasks_generation_timeout_s: float = 240.0  # 单次生成 prompt 超时(秒,SSE 全量回读)
    model_config = {"env_file": str(ENV_FILE), "extra": "ignore"}

    def validate_secrets(self) -> None:
        """启动时校验签名密钥(fail-fast,2026-11-01 安全强化)。

        `JWT_SECRET` 是产物访问 token(`app/routers/artifacts.py` 的 HS256 签名)与内部票的
        共同取密钥处。此前生产档没有任何启动校验器看它一眼 —— `validate_cors_origin` /
        `validate_mtls_config` 都不管 —— 于是漏配时是**静默**落回代码里那个公开字面量
        (`ihui-artifacts-dev-key`,在公开仓里可读),而不是报错。`/api/artifacts/f/` 又在
        `JWT_PUBLIC_PATHS` 名单里(匿名可达,唯一门槛就是那枚签名 token),所以静默回落等于
        "任何人可凭公开常量伪造 token 读取白名单目录内任意文件"。

        非生产档允许空(本地开发),但取密钥那一侧会当场拒绝签/验(见 `_signing_key`),
        不留"空值 + 公开常量"这条可走的路。
        """
        if self.node_env == "production" and not (self.jwt_secret or "").strip():
            raise ValueError(
                "生产环境 JWT_SECRET 必填且不得为空(产物签名 token 与内部票都取这一份;"
                "空值会让签名密钥退化,而退化面是匿名可达的文件读端点)"
            )

    def validate_cors_origin(self) -> None:
        """启动时校验 CORS_ORIGIN:任何环境禁止 "*" 通配符,生产环境禁止空值。"""
        origins = [o.strip() for o in self.cors_origin.split(",") if o.strip()]
        if any(o == "*" for o in origins):
            raise ValueError(
                'CORS_ORIGIN 不允许使用 "*" 通配符,必须显式列出允许的源(逗号分隔)'
            )
        if self.node_env == "production" and not origins:
            raise ValueError(
                "生产环境 CORS_ORIGIN 必填(禁止空值),请配置允许的前端源(逗号分隔)"
            )

    def validate_mtls_config(self) -> None:
        """启动时校验 mTLS 配置(fail-fast)。

        MTLS_ENABLED=true 时必须同时满足:
        1. 3 个证书路径(client_cert / client_key / ca_cert)均非空
        2. 3 个证书文件均存在(防 typo / 部署遗漏)

        MTLS_ENABLED=false 时跳过校验(开发环境降级模式)。
        """
        if not self.mtls_enabled:
            return
        missing_paths: list[str] = []
        for label, p in (
            ("MTLS_CLIENT_CERT_PATH", self.mtls_client_cert_path),
            ("MTLS_CLIENT_KEY_PATH", self.mtls_client_key_path),
            ("MTLS_CA_CERT_PATH", self.mtls_ca_cert_path),
        ):
            if not p:
                missing_paths.append(f"{label}(空值)")
            elif not Path(p).is_file():
                missing_paths.append(f"{label}(文件不存在: {p})")
        if missing_paths:
            raise ValueError(
                "MTLS_ENABLED=true 但 mTLS 证书配置异常,启动失败:\n  - "
                + "\n  - ".join(missing_paths)
                + "\n请配置正确的证书路径,或设置 MTLS_ENABLED=false 进入降级模式(仅开发环境)"
            )

    @model_validator(mode="after")
    def _parse_sync_proxy_by_provider(self) -> "Settings":
        """2026-10-26 增补:从 os.environ 读取 SYNC_PROXY_URL_<PROVIDER> 系列变量,
        小写化 PROVIDER 段得到 provider_code,写入 sync_proxy_url_by_provider。

        裸键 SYNC_PROXY_URL(无末尾下划线后的 PROVIDER 段)不属于此模式,跳过;
        仅对非空值写入。缺省行为不变(空 dict=全部走全局/直连)。
        """
        mapping: dict[str, str] = {}
        prefix = "SYNC_PROXY_URL_"
        for key, value in os.environ.items():
            if not key.startswith(prefix):
                continue
            provider_code = key[len(prefix):].lower()
            if not provider_code:
                # 裸键 SYNC_PROXY_URL(末尾下划线后无 PROVIDER 段)→ 跳过
                continue
            if value:
                mapping[provider_code] = value
        # 不覆盖已在字段声明中显式传入的 dict(本特性仅由环境变量驱动,
        # 这里以环境变量解析结果为准填充)。
        self.sync_proxy_url_by_provider = mapping
        return self

    def get_provider_config(self, name: str) -> "ProviderConfig":
        """读取 provider 配置(阶段 3 主体:只走 JSON 路径,扁平字段已删除)。

        name 示例: 'openai' / 'anthropic' / 'stepfun' / 'agnes' / 'groq' / ...
        返回: ProviderConfig(强类型)

        配置来源:settings.llm_providers JSON 字符串
        JSON 格式: {"<provider_name>": {"api_key": "...", "api_base": "..."}, ...}

        JSON 解析失败时返回空 ProviderConfig(不抛异常,避免启动崩溃)。
        未知 provider 返回空 ProviderConfig(不抛 KeyError,便于调用方 fallback)。
        """
        # 延迟 import 避免循环依赖(config.py → provider_config.py)
        from pydantic import ValidationError

        from app.core.provider_config import ProviderConfig

        if not self.llm_providers:
            return ProviderConfig()  # 空 ProviderConfig(api_key='', api_base=None)

        try:
            providers = json.loads(self.llm_providers)
            if isinstance(providers, dict) and isinstance(providers.get(name), dict):
                return ProviderConfig(**providers[name])
        except (json.JSONDecodeError, TypeError, ValueError, ValidationError):
            pass  # 解析失败返回空配置

        return ProviderConfig()  # 未知 provider 或解析失败


settings = Settings()


def sync_jwt_from_api_env(
    target: "Settings",
    api_env_file: Path | None = None,
    api_prod_env_file: Path | None = None,
) -> bool:
    """把目标配置的 JWT_SECRET/JWT_ISSUER 对齐到主 API 的两份 .env（唯一真相源）。

    读取顺序与生产启动器一致：先 ``apps/api/.env``，再用
    ``apps/api/.env.production.local`` 覆盖同名键（后者不存在时保持前一份的值）。
    返回是否命中 JWT_SECRET 并完成对齐；两份文件都缺失或均未配置 JWT_SECRET 时
    返回 False，保持原值。issuer 对齐固定值 ihui-ai —— apps/api 签发端写死该 issuer，
    残留的旧进程变量不能放行。
    """
    try:
        from dotenv import dotenv_values
    except ImportError:
        return False
    paths = (
        api_env_file if api_env_file is not None else API_ENV_FILE,
        api_prod_env_file if api_prod_env_file is not None else API_PROD_ENV_FILE,
    )
    merged: dict[str, str | None] = {}
    for path in paths:
        try:
            values = dotenv_values(str(path))
        except (OSError, ValueError):
            continue
        for key, value in (values or {}).items():
            if value is not None:
                merged[str(key)] = value
    secret = str(merged.get("JWT_SECRET") or "").strip()
    if not secret:
        return False
    target.jwt_secret = secret
    target.jwt_issuer = "ihui-ai"
    return True


def _sync_runtime_jwt_from_api_env() -> None:
    """进程启动时执行一次：同步 settings 与 os.environ 给直读环境变量的模块。"""
    if sync_jwt_from_api_env(settings):
        os.environ["JWT_SECRET"] = settings.jwt_secret
        os.environ["JWT_ISSUER"] = settings.jwt_issuer


_sync_runtime_jwt_from_api_env()


#: 主 API 生产蓝绿/单实例服务候选（Windows NSSM 托管，环境块在服务 Parameters 键下）。
#: 主 API 的 Node 进程由 run-api*.ps1 启动，NSSM 环境块里的同名键会压过 dotenv 读取的
#: apps/api/.env（dotenv 不覆盖已存在的进程环境变量），所以它才是运行时实际签发密钥。
_API_SERVICE_NAMES: tuple[str, ...] = ("IHUI-API-BLUE", "IHUI-API-GREEN", "IHUI-API")

#: 网盘密钥备份里的主 API .env（生产部署脚本同源引用该目录分发密钥）。
_SYNC_API_ENV_FILE = Path(r"D:\BaiduSyncdisk\密钥\IHUI-AI项目密钥\apps\api\.env")


def _read_env_values(path: Path) -> dict[str, str]:
    """读取单个 .env 文件的键值（缺文件返回空字典，非法行忽略）。"""
    try:
        from dotenv import dotenv_values

        values = dotenv_values(str(path))
    except (ImportError, OSError, ValueError):
        return {}
    return {str(k): str(v) for k, v in (values or {}).items() if v is not None}


def _parse_windows_service_env(raw: object) -> dict[str, str]:
    """解析 NSSM AppEnvironmentExtra，兼容正常多行块与单行空白拼接的畸形块。"""
    chunks = raw if isinstance(raw, (list, tuple)) else (raw,)
    result: dict[str, str] = {}
    # NSSM 的 AppEnvironmentExtra 正常是一条 REG_MULTI_SZ；但历史上出现过整块被写成
    # 单个字符串、多条 KEY=VALUE 用空白拼在同一行的畸形块（见 check-service-binary-paths）。
    # 按赋值项扫描而不是按整行切分，既能读正常多行块，也能从单行畸形块里取出精确值。
    for chunk in chunks:
        for match in re.finditer(
            r"(?:^|\s)([A-Za-z_][A-Za-z0-9_]*)=([^\s]*)",
            str(chunk or ""),
        ):
            key, value = match.group(1), match.group(2)
            if key:
                result[key] = value
    return result


def _read_windows_service_env(service_name: str) -> dict[str, str]:
    """读取 Windows 服务 NSSM 的 AppEnvironmentExtra 环境块（非 Windows/无权返回空）。"""
    try:
        import winreg
    except ImportError:
        return {}
    key_path = rf"SYSTEM\CurrentControlSet\Services\{service_name}\Parameters"
    try:
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, key_path) as key:
            raw, _typ = winreg.QueryValueEx(key, "AppEnvironmentExtra")
    except OSError:
        return {}
    return _parse_windows_service_env(raw)


def _jwt_env_file_candidates() -> list[tuple[str, Path]]:
    """列出主 API / Web 可能存放共享密钥的 .env 路径（按优先级、去重）。

    生产存在构建源树与部署运行树两份目录（D:\\IHUI-AI 与 D:\\DevEnv\\ihui-prod），
    运行中的主 API 与 ai-service 可能来自不同树；仅按 ai-service 自身相对路径找
    apps/api/.env 会漏掉另一棵树里的实际签发密钥。这里把环境变量显式根、当前
    源码树相对路径、生产常见根都纳入候选，由 /api/auth/me 实时实证裁决。
    """
    raw_roots: list[object] = [
        SERVICE_DIR,
        os.environ.get("IHUI_ROOT"),
        os.environ.get("IHUI_PROD_ROOT"),
        Path("D:/IHUI-AI"),
        Path("D:/DevEnv/ihui-prod"),
    ]
    roots: list[Path] = []
    seen_roots: set[str] = set()
    for raw in raw_roots:
        if not raw:
            continue
        text = str(raw).strip()
        if not text or text in seen_roots:
            continue
        seen_roots.add(text)
        roots.append(Path(text))
    candidates: list[tuple[str, Path]] = []
    seen_files: set[str] = set()
    for root in roots:
        for rel, tag in (
            (Path("apps/api/.env"), "api-env"),
            (Path("apps/api/.env.production.local"), "api-prod-env"),
            (Path("apps/ai-service/.env"), "ai-env"),
            (Path("apps/web/.env.local"), "web-env"),
        ):
            path = root / rel
            key = str(path)
            if key in seen_files:
                continue
            seen_files.add(key)
            candidates.append((f"{tag}:{root.name}", path))
    candidates.append(("sync-api-env", _SYNC_API_ENV_FILE))
    return candidates


def collect_jwt_secret_candidates() -> list[tuple[str, str]]:
    """收集共享 JWT_SECRET 的全部可能来源（按优先级去重，不输出密钥值）。

    运行时实际签发源可能与磁盘 .env 不一致：NSSM 环境块会压过 dotenv；生产蓝绿、
    旧单实例启动器、网盘密钥副本、构建源/运行树两份目录也可能各留一份。这里全部
    列为候选，再由主 API 的 /api/auth/me 实时校验锁定唯一当前有效密钥。
    """
    candidates: list[tuple[str, str]] = []

    def _add(source: str, value: object) -> None:
        secret = str(value or "").strip()
        if not secret:
            return
        if any(secret == existing for _source, existing in candidates):
            return
        candidates.append((source, secret))

    for service_name in _API_SERVICE_NAMES:
        _add(f"nssm:{service_name}", _read_windows_service_env(service_name).get("JWT_SECRET"))
    for label, path in _jwt_env_file_candidates():
        _add(label, _read_env_values(path).get("JWT_SECRET"))
    _add("current-settings", settings.jwt_secret)
    _add("process-env", os.environ.get("JWT_SECRET"))
    return candidates


def _apply_runtime_jwt_secret(secret: str) -> None:
    settings.jwt_secret = secret
    settings.jwt_issuer = "ihui-ai"
    os.environ["JWT_SECRET"] = secret
    os.environ["JWT_ISSUER"] = "ihui-ai"


def resolve_jwt_secret_against_api(
    api_base_url: str | None = None,
    timeout: float = 1.5,
) -> str | None:
    """用系统探针令牌向主 API /api/auth/me 实证哪个候选密钥是当前运行时密钥。

    探针主体 system-worker 不是 UUID：验签通过后主 API 的返回必然不同于无效令牌的
    “登录已过期”；因此比较候选响应与无效基线响应即可判定签名是否被主 API 接受，
    无需硬编码文案。找到后覆盖 settings 与 os.environ（验签与签内部票同源）。
    主 API 不可达或没有候选命中时保持原配置不变（fail-closed，不猜、不打印密钥）。
    """
    base_candidates: list[str] = []
    for raw_base in (
        api_base_url or settings.api_service_url,
        "http://127.0.0.1:8802",
        "http://localhost:8802",
    ):
        base = str(raw_base or "").strip().rstrip("/")
        if base and base not in base_candidates:
            base_candidates.append(base)
    candidates = collect_jwt_secret_candidates()
    if not base_candidates or not candidates:
        _RUNTIME_JWT_SYNC_STATE.update(status="skipped", source="", at=int(time.time()))
        return None
    try:
        import httpx
        import jwt
    except ImportError:
        _RUNTIME_JWT_SYNC_STATE.update(status="skipped", source="", at=int(time.time()))
        return None
    now = int(time.time())
    payload = {
        "userId": "system-worker",
        "roleId": 0,
        "type": "access",
        "iss": "ihui-ai",
        "aud": "ihui-ai-users",
        "sub": "system-worker",
        "iat": now,
        "exp": now + 60,
    }

    def _fetch(
        client: "httpx.Client", base: str, secret: str
    ) -> "httpx.Response | None":
        try:
            token = jwt.encode(payload, secret, algorithm="HS256")
            return client.get(
                f"{base}/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )
        except Exception:  # noqa: BLE001 - 候选探测失败继续下一个，不影响主流程
            return None

    try:
        with httpx.Client(timeout=timeout, trust_env=False, follow_redirects=False) as client:
            for base in base_candidates:
                baseline_resp = _fetch(
                    client, base, "invalid-probe-secret-not-a-real-key-00000000"
                )
                if baseline_resp is None:
                    continue
                baseline = (baseline_resp.status_code, baseline_resp.text[:300])
                for source, secret in candidates:
                    resp = _fetch(client, base, secret)
                    if resp is None:
                        continue
                    if resp.status_code == 200 or (
                        resp.status_code == 401
                        and (resp.status_code, resp.text[:300]) != baseline
                    ):
                        _apply_runtime_jwt_secret(secret)
                        _RUNTIME_JWT_SYNC_STATE.update(
                            status="matched", source=source, at=int(time.time())
                        )
                        logger.warning(
                            "[jwt-sync] 已按主 API 实时校验锁定共享 JWT 密钥（候选=%s，入口=%s）",
                            source,
                            base,
                        )
                        return source
            _RUNTIME_JWT_SYNC_STATE.update(status="unmatched", source="", at=int(time.time()))
            logger.warning(
                "[jwt-sync] 主 API 未接受 %d 个候选密钥，保留现有 JWT 配置",
                len(candidates),
            )
            return None
    except Exception as e:  # noqa: BLE001 - 配置解析失败不阻塞启动
        _RUNTIME_JWT_SYNC_STATE.update(status="error", source="", at=int(time.time()))
        logger.warning("[jwt-sync] 主 API 实时校验异常（保留现有配置）: %s", type(e).__name__)
        return None


def _sync_env_file_to_os() -> None:
    """P1 修复(2026-08-06): pydantic-settings 只把 .env 值加载进 Settings 对象,
    不会同步到 os.environ。而 llm_gateway._is_stub_mode()/LiteLLM 内部直接读
    os.getenv(如 OPENAI_API_KEY / HUNYUAN_API_KEY 等),导致 .env 已配置 key 却
    误判为 stub 模式。此处把 .env 中 LLM provider 相关变量同步到 os.environ
    (setdefault 不覆盖已存在的系统环境变量,与 main.py 既有策略一致)。"""
    try:
        from dotenv import dotenv_values
    except ImportError:
        return
    try:
        values = dotenv_values(str(ENV_FILE))
    except OSError:
        return
    for key, value in (values or {}).items():
        if not key or not value:
            continue
        if key.endswith(
            ("_API_KEY", "_API_BASE", "_API_TOKEN", "_ACCESS_KEY_ID", "_AUTH_TOKEN",
             # 2026-09-08 视频生成凭据同步:video_generation 读 os.environ 的
             # TENCENT_SECRET_ID/SECRET_KEY、KLING_ACCESS_KEY/SECRET_KEY
             "_SECRET_ID", "_SECRET_KEY", "_ACCESS_KEY")
        ) or key in (
            "AGENT_EXECUTOR",
            # 2026-11-30 首轮强制工具调用:agent_loop_v2 以 os.environ.get 直读,
            # 不在白名单则 .env 配置静默失效,首轮又退回 auto,免费模型会只回
            # “好的”而不产生工具调用。与 AGENT_EXECUTOR 同型,必须显式同步。
            "AGENT_FORCE_FIRST_TOOL_CHOICE",
            # 工具工作区白名单:mcp_server._workspace_roots 以 os.environ 直读;
            # .env 里配了根目录但不在白名单会静默回落 cwd,路径类工具随即被
            # 白名单拦掉。与 AGENT_FORCE_FIRST_TOOL_CHOICE 同型,一并同步。
            "MCP_WORKSPACE_ROOTS",
            # 语音转写五键(2026-12-03):`routers/voice_stt.py` 在**模块导入时**用
            # os.environ.get 读它们。不在这份白名单里时，.env 写好的本地模型目录
            # 永远不会生效 —— 服务只会去联网下载或直接 `asr-unavailable`，而日志
            # 里看不出是"配置没进来"，是本文件反复记录的同一型静默失效。
            "WHISPER_MODEL_DIR",
            "WHISPER_MODEL_SIZE",
            "WHISPER_DEVICE",
            "WHISPER_COMPUTE_TYPE",
            "WHISPER_INITIAL_PROMPT",
            # SenseVoice 本地转写五键(2026-12-18):voice_stt 同样在模块导入期直读
            # os.environ;不进白名单则 .env 里配好的模型目录静默失效,又回落慢的 whisper。
            "SENSEVOICE_ENABLED",
            "SENSEVOICE_MODEL_DIR",
            "SENSEVOICE_MODEL_FILE",
            "SENSEVOICE_TOKENS_FILE",
            "SENSEVOICE_NUM_THREADS",
            # 本地 TTS 模型路径/参数(2026-12-28):tts_piper 用 os.environ 直读。
            # 不在白名单则 .env 里的 PIPER_MODEL_PATH 永远进不来，生产一直回落到
            # 慢的 edge-tts，逐句合成间隔数秒，用户听到的就是 AI 说话断续卡顿。
            "PIPER_MODEL_PATH",
            "PIPER_LENGTH_SCALE",
            "PIPER_SYNTH_TIMEOUT",
            "PIPER_SYNTH_LOCK_TIMEOUT",
            # 实时语音流式链路参数(2026-12-29):voice_stream.py 在模块导入/运行期用
            # os.environ.get 直读这些键；不进白名单则 .env 里调小对冲延迟、edge 超时
            # 或熔断时长全部静默不生效（实测 .env 写了 2.0 实际仍读代码默认值）。
            "VOICE_DIRECT_HEDGE_DELAY_SECONDS",
            "VOICE_EDGE_TTS_TIMEOUT",
            "VOICE_TTS_HEDGE_DELAY_SECONDS",
            "VOICE_TTS_PIPER_COOLDOWN_SECONDS",
            "VOICE_PRIMARY_COOLDOWN_SECONDS",
            "VOICE_LOCAL_FALLBACK_BASE",
            "VOICE_LOCAL_FALLBACK_MODEL",
            # 2026-09-12 2-3 自愈产品化:自愈三键由 routers/self_healing.py、
            # services/agent_loop_v2.py、services/self_healing_llm.py 以
            # os.environ.get 直读,不在白名单则 .env 配置静默失效(门控恒 off)。
            "AGENT_SELF_HEALING_ENABLED",
            "AGENT_SELF_HEAL_MAX_PER_RUN",
            "AGENT_SELF_HEALING_MODEL",
            # D6①(2026-09-26)编排栈收敛开关三键:app/core/executor_switch.py 以
            # os.environ 直读(默认档 = legacy 现状行为,缺省/未识别值都回 legacy)。
            # 不进本白名单则 .env 配置静默失效(与本文件反复记录的同一类静默失效)。
            "ORCHESTRATION_CONVERGENCE_EXECUTOR",
            "ORCHESTRATION_CONVERGENCE_SESSIONS",
            "ORCHESTRATION_CONVERGENCE_TENANTS",
            # FIM 补全专用档位(2026-09-14):routers/fim.py 以 os.environ.get 直读,
            # 不在白名单则 .env 配置静默失效 → 选型恒回退 auto
            "FIM_PREFERRED_MODEL",
            # 签到助手每日调度开关(2026-10-08):checkin_scheduler 以 os.environ.get
            # 直读 CHECKIN_CRON_ENABLED(lifespan 启动期)。不进白名单 → .env 里写了
            # true 也读不到 → 调度恒 off(与 DB_SYNC_*/COOKIE_REFRESH_* 同一型静默失效)。
            "CHECKIN_CRON_ENABLED",
            # 内部服务令牌 + AI 全量操控桥接六键(2026-09-20):api_tools_bridge /
            # ui_action_bridge / mcp_server._edu_internal_headers 均以 os.environ.get
            # 直读。AI_CALLBACK_SECRET 不在白名单时 .env 配置静默失效 → 出站请求
            # 不带 x-internal-service-token,被 apps/api 以 401 "请先登录" 拒掉
            # (真机实测复现),edu_* 与 api_* 桥接同样断链。
            "AI_CALLBACK_SECRET",
            # WorkBuddy 账号池桥:中转站要求 Bearer 之外再带 X-Api-Secret,
            # provider_caps 以 os.environ 直读;不进白名单则 .env 配置静默失效。
            "WORKBUDDY_RELAY_API_SECRET",
            "API_TOOLS_MODE",
            "API_TOOLS_MAX",
            "API_TOOLS_EXCLUDE",
            "API_INTERNAL_BASE_URL",
            # 2026-11-30:hr_tools / mcp_server edu_* 以 os.environ 直读 API_SERVICE_URL。
            # 不同步时 .env 的 8812 读不到，工具退回默认 8802，合法内部票被送到
            # 另一个 API 进程后表现为 HTTP_401（教务学员名册实测复现）。
            "API_SERVICE_URL",
            "UI_ACTION_TOOLS",
            "UI_ACTION_TIMEOUT",
            # 服务端自主注入操控工具(2026-09-21):control_autonomy 用 os.environ.get 直读,
            # 不进白名单则 .env 里设了也不生效(与上面那几个键同一类静默失效)。
            "CONTROL_AUTONOMY",
            # 出站代理(2026-09-04):httpx(openai/litellm 底层)读 os.environ 的
            # 代理变量,.env 值必须同步进环境才会生效。NO_PROXY 保证国内 Provider
            # 与本机服务直连。
            "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY",
            "http_proxy", "https_proxy", "no_proxy",
        ) or key.startswith(
            (
                # 生产⇄开发 全表同步调度器(2026-09-22):db_sync_scheduler 以 os.environ.get
                # 直读 11 个 DB_SYNC_* 开关。不进白名单 → .env 里写了 DB_SYNC_ENABLED=true
                # 也读不到 → enabled 恒 False → start() 静默返回,程序内自动化永不运行,
                # 而日志只留一行"未启用",排查时极易误判成"开关没配"。
                # 属本文件反复记录过的同一类"静默失效"(第 5 次)。
                # 本机实测:导入本模块后 os.environ["DB_SYNC_ENABLED"] is None、
                # db_sync_scheduler.enabled is False,而 .env 里该键确为 true。
                # 用前缀而非逐个列键:后续新增 DB_SYNC_* 开关自动覆盖。
                "DB_SYNC_",
                # Cookie 自动保活守护(2026-09-29):cookie_refresh_daemon 以 os.environ.get
                # 直读 COOKIE_REFRESH_ENABLED / COOKIE_REFRESH_INTERVAL_HOURS(模块 import 期)。
                # 不进白名单 → .env 里写了 ENABLED=true 也读不到 → 守护恒 off,
                # 与 DB_SYNC_* 同一型"静默失效"(本文件第 6 例)。用前缀:后续
                # 新增 COOKIE_REFRESH_* 开关自动覆盖。
                # ⚠️ 这里必须是显式元组:括号内是 startswith 的参数表,裸双字符串会把
                # 第二个前缀当 start 下标(TypeError: slice indices must be integers)。
                "COOKIE_REFRESH_",
                # 账号保活中心(2026-10-26):services/keepalive/center.py 以 os.environ
                # 直读 KEEPALIVE_* 十键(总开关/间隔/重试/告警/流水保留期)。不进白名单
                # → .env 里写了 KEEPALIVE_ENABLED=true 也读不到 → 中心恒判"未启用",
                # 而且它的自检会把原因写成"未设置 KEEPALIVE_ENABLED"——**看起来像没配,
                # 实际是配了读不到**,比静默 off 更难查。
                # 这一型本文件已记录 6 次(DB_SYNC_ / COOKIE_REFRESH_ / CHECKIN 各自一次),
                # 本条是第 7 例。用前缀而非逐个列键:后续新增 KEEPALIVE_* 自动覆盖。
                "KEEPALIVE_",
                # 评测期 token 预算上限(2026-12-16):llm_budget_governor.BudgetConfig 的
                # default_factory 以 os.environ 直读 LLM_BUDGET_*(日/小时 token 上限、
                # 日成本上限),不在白名单则 .env 里写了也不生效 ⇒ 产品分 via-agent 批量
                # 第 2 条就撞上"每小时 20 万 token"的默认硬停(实测 200,000/105.6%),
                # 余下用例在 0.8 秒内被拒、读数被记成能力失败。同型"静默失效"第 8 例,
                # 用前缀覆盖后续新增的 LLM_BUDGET_* 键。
                "LLM_BUDGET_",
            )
        ):
            os.environ.setdefault(key, value)


_sync_env_file_to_os()


# ── 出口事实解析(G-998137,b76-09b 票2,2026-09-30)────────────────────────────
# 为什么本文件需要自己的出口解析器:守门 116 钉住的"决策与事实同源"只覆盖 api 进程内
# 那一趟 fetch(apps/api/src/utils/proxy-dispatcher.ts 的 collectEgressFacts 是 TS 侧
# 唯一判据);跨进程一侧(本服务的 httpx/LiteLLM/provider 出网)读的是各自 env ——
# 两侧可同时"绿"而对同一 URL 得出不同的代理/CA 结论:实现同源救不了输入分叉
# (上游修掉前正是这个形态)。因此把本侧出口判据收成**这一个可调用出口**:本进程内
# 任何要回答"这趟走不走代理 / CA 从哪来 / NO_PROXY 命没命中"的代码一律调它,
# 不得再各写一遍。双面等值由 tests/test_egress_facts_parity.py 钉住(与 TS 侧逐字段全等)。
#
# 判据逐条镜像 apps/api/src/utils/proxy-dispatcher.ts 的 collectEgressFacts。
# 注意:内置白名单的唯一上游表在那边 —— 那边改表,这边必须同步,等值测试会红;
# 这是刻意设计(强制两侧对账),不是重复实现的许可。
#
# 凭据卫生(守门 67 / AGENTS §5e 口径):返回值只含变量**名字**与状态枚举,
# 永不外带任何取值 —— 没有 CA 文件内容,没有带凭据的代理 URL userinfo。
#
# env 形参是给测试与"下发给子进程前先按同一判据预演"用的:生产直接调
# resolve_egress_facts(url) 即按本进程 os.environ 判。
# 闭集常量:与 packages/types/src/egress-facts.ts 同序同名(对账面的一部分,不许自造)
_EGRESS_ENV_PROXY_VAR_NAMES = (
    "HTTP_PROXY",
    "http_proxy",
    "HTTPS_PROXY",
    "https_proxy",
    "ALL_PROXY",
    "all_proxy",
)
_EGRESS_NO_PROXY_VAR_NAMES = ("NO_PROXY", "no_proxy")
# 与 TS 侧 EGRESS_CA_STATES 同闭集:'undetermined' 档本判据不产出(判不出时宁可少一档)
_EGRESS_CA_STATES = ("node-extra-ca-certs", "node-tls-ca-certs", "none", "undetermined")
# 内网/本机判据(与 TS 侧 isInternalHostname 逐条等值)
_EGRESS_INTERNAL_HOSTNAME_RE = re.compile(r"^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)")
# 内置白名单:**唯一上游表**在 apps/api/src/utils/proxy-dispatcher.ts 的 DEFAULT_PROXY_DOMAINS,
# 此处是镜像 —— 那边改表必须同步过来,双面等值测试会在不一致时变红(刻意设计)。
_EGRESS_DEFAULT_PROXY_DOMAINS = (
    "api.openai.com",
    "generativelanguage.googleapis.com",
    "api.groq.com",
    "api.anthropic.com",
    "api.x.ai",
    "api.mistral.ai",
    "api.cohere.com",
    "api.together.xyz",
    "api.fireworks.ai",
    "api.perplexity.ai",
    "integrate.api.nvidia.com",
    "openrouter.ai",
    # Google OAuth 2.0(code 换 token / tokeninfo)—— 与 TS 侧同名同序镜像;理由见
    # apps/api/src/utils/proxy-dispatcher.ts 的 DEFAULT_PROXY_DOMAINS 该行注释。
    "oauth2.googleapis.com",
)


def resolve_egress_facts(url: str, env: "Mapping[str, str] | None" = None) -> dict[str, object]:
    """按本侧判据解析一趟出站请求的**出口事实**(与 TS 侧 EgressFacts 逐字段同形)。"""
    values = os.environ if env is None else env

    # hostname:解析不出为空串(与 TS 侧 new URL 失败同档),不得被读成"没走代理"
    try:
        hostname = (urlparse(url).hostname or "").lower()
    except ValueError:
        hostname = ""
    parseable = hostname != ""

    # 代理配置:只看有没有配、配得对不对,值永不外带
    raw_proxy = (values.get("PROXY_URL") or "").strip()
    configured = raw_proxy.startswith("http://") or raw_proxy.startswith("https://")

    # 内网/本机地址永不走代理(与 TS 侧 isInternalHostname 逐条等值)
    internal = parseable and (
        hostname in ("localhost", "127.0.0.1", "::1")
        or hostname.endswith(".local")
        or _EGRESS_INTERNAL_HOSTNAME_RE.match(hostname) is not None
    )

    # 域名白名单:PROXY_DOMAINS 覆盖内置表(表出处本身是事实之一)
    raw_domains = (values.get("PROXY_DOMAINS") or "").strip()
    if raw_domains:
        domains = [s.strip().lower() for s in raw_domains.split(",") if s.strip()]
        table_origin = "env-override"
    else:
        domains = list(_EGRESS_DEFAULT_PROXY_DOMAINS)
        table_origin = "builtin-default"
    allowlisted = parseable and any(
        hostname == d or hostname.endswith("." + d) for d in domains
    )

    # NO_PROXY 命中判定:只作为**事实**回来,不改变代理决策(改路由是另一张票)。
    # 第一个"已设置"的变量名即定案(大小写两档在部分客户端语义不同,名字本身是事实)。
    no_proxy_matched = False
    no_proxy_var: str | None = None
    if parseable:
        for name in _EGRESS_NO_PROXY_VAR_NAMES:
            raw_no_proxy = values.get(name)
            if raw_no_proxy is None or not raw_no_proxy.strip():
                continue
            no_proxy_var = name
            entries = [s.strip().lower() for s in raw_no_proxy.split(",") if s.strip()]
            if "*" in entries or any(
                hostname == e or hostname.endswith("." + e.lstrip(".")) for e in entries
            ):
                no_proxy_matched = True
            break

    proxied = bool(configured and parseable and not internal and allowlisted)
    if proxied:
        policy_declined: str | None = None
    elif not parseable:
        policy_declined = "url-unparseable"
    elif not configured:
        policy_declined = "proxy-unconfigured"
    elif internal:
        policy_declined = "internal-host"
    else:
        policy_declined = "domain-not-in-table"

    # 自定义 CA 状态(单独一档;排查"TLS 握手在代理后失败"时必答)
    if (values.get("NODE_EXTRA_CA_CERTS") or "").strip():
        custom_ca = "node-extra-ca-certs"
    elif (values.get("NODE_TLS_CA_CERTS") or "").strip():
        custom_ca = "node-tls-ca-certs"
    else:
        custom_ca = "none"

    return {
        "targetHostname": hostname if parseable else None,
        "urlParseable": parseable,
        "proxied": proxied,
        "proxySource": "app-env-var" if configured else "none",
        "proxyConfigVar": "PROXY_URL" if configured else None,
        "proxyDomainTable": table_origin if parseable else "not-evaluated",
        "proxyAppliedVia": "proxy-agent" if proxied else "no-explicit-dispatcher",
        # 环境里存在的通用代理变量**名字**(逐个名字,值一律不外带)
        "envProxyVars": [
            n for n in _EGRESS_ENV_PROXY_VAR_NAMES if (values.get(n) or "").strip()
        ],
        "noProxyMatched": no_proxy_matched,
        "noProxyVar": no_proxy_var,
        "customCa": custom_ca,
        "policyDeclined": policy_declined,
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
