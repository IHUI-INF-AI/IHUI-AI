# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""config.py 单元测试:Pydantic Settings 环境变量加载 + 默认值 + 类型校验。

测试覆盖:
- 默认值(app_name / port / host / log_level / debug / chat_history_window 等)
- 环境变量覆盖(单字段 / 多字段)
- 类型校验(port int / debug bool)
- 大小写不敏感匹配(UPPERCASE env var → 小写字段)
- extra=ignore(未知 env var 不报错)
- 多实例独立性(新 Settings() 反映当前 env)
- 全局 settings 单例存在
- model_config 含 env_file + extra=ignore
- LLM provider key 默认空字符串
- jwt_public_paths 默认值
- 不破坏 conftest 的 autouse 隔离
"""

from __future__ import annotations

from pydantic_settings import BaseSettings

from app.core.config import Settings, settings

# =============================================================================
# 默认值
# =============================================================================


def test_settings_is_basasesettings_instance():
    """Settings 应继承 pydantic_settings.BaseSettings。"""
    assert isinstance(settings, BaseSettings)
    assert isinstance(settings, Settings)


def test_default_app_name():
    """app_name 默认为 'IHUI AI Service'。"""
    assert Settings().app_name == "IHUI AI Service"


def test_default_port():
    """port 默认为 8803。"""
    assert Settings().port == 8803


def test_default_host(monkeypatch):
    """host 默认为 '0.0.0.0'(隔离 .env/conftest 导入链同步的 HOST env)。"""
    monkeypatch.delenv("HOST", raising=False)
    assert Settings(_env_file=None).host == "0.0.0.0"


def test_default_log_level():
    """log_level 默认为 'info'。"""
    assert Settings().log_level == "info"


def test_default_debug():
    """debug 默认为 False。"""
    assert Settings().debug is False


def test_default_node_env(monkeypatch):
    """node_env 默认为 'production'(2026-11-01 安全强化)。

    原先默认 'development' ⇒ 漏配 NODE_ENV 的部署自动落进"开放 /docs、跳过鉴权"的
    分支。缺省必须是更严的那一档;本地开发要显式写 AI_DEV_NO_AUTH=1。
    隔离 .env 与 NODE_ENV 环境变量后断言(config 的既有写法)。
    """
    monkeypatch.delenv("NODE_ENV", raising=False)
    assert Settings(_env_file=None).node_env == "production"


def test_default_dev_no_auth_is_off(monkeypatch):
    """显式开发放行开关默认关闭(缺 secret 时 fail-closed 的唯一前提)。"""
    monkeypatch.delenv("AI_DEV_NO_AUTH", raising=False)
    assert Settings(_env_file=None).ai_dev_no_auth is False


def test_default_cors_origin(monkeypatch):
    """cors_origin 默认空(fail-closed:任何环境禁止 "*",部署须显式配置;对齐 config.py 现默认)。"""
    monkeypatch.delenv("CORS_ORIGIN", raising=False)
    assert Settings(_env_file=None).cors_origin == ""


def test_default_database_url(monkeypatch):
    """database_url 默认空字符串(fail-closed,防明文弱密码),部署必须显式配置。"""
    monkeypatch.delenv("DATABASE_URL", raising=False)
    s = Settings(_env_file=None)
    # P2-9 修复(2026-08-06):原默认含明文弱密码 postgres:postgres,已改为空串 fail-closed
    assert s.database_url == ""


def test_default_redis_url(monkeypatch):
    """redis_url 默认空字符串(fail-closed),部署必须显式配置。"""
    monkeypatch.delenv("REDIS_URL", raising=False)
    s = Settings(_env_file=None)
    # P2-9 修复(2026-08-06):原默认连本地 redis,已改为空串 fail-closed
    assert s.redis_url == ""


def test_default_litellm_model(monkeypatch):
    """litellm_model 默认为 gemini/gemini-3.8-flash(D208 2026-10-01 从 step-router-v1 更换;
    D150 探针实证原默认链对普通用户断裂,新默认为当轮实测健康档;隔离 env)。"""
    monkeypatch.delenv("LITELLM_MODEL", raising=False)
    monkeypatch.delenv("LITELLM_FALLBACK_MODEL", raising=False)
    s = Settings(_env_file=None)
    assert s.litellm_model == "gemini/gemini-3.8-flash"
    # 默认链同族兜底(D208):同为 D150 轨 B 实测健康档
    assert s.litellm_fallback_model == "@cf/zai-org/glm-4.7-flash"


def test_default_chat_history_window():
    """chat_history_window 默认为 6(滑窗 N 轮)。"""
    assert Settings().chat_history_window == 6


def test_default_max_agent_iterations():
    """max_agent_iterations 默认为 8(2026-07-24 从硬编码 3 升级,覆盖多步浏览器/电脑操作)。"""
    assert Settings().max_agent_iterations == 8


def test_default_api_service_url(monkeypatch):
    """api_service_url 默认指向后端 8802。"""
    # 2026-09-11 修复:本机生产 .env 设 API_SERVICE_URL=http://127.0.0.1:8802(部署需要,
    # 避免 localhost 解析到 ::1),直接用 Settings() 会读 .env 使断言与部署环境耦合;
    # 与同文件其它用例一致用 _env_file=None,只断言仓库默认值。
    #
    # 2026-09-13 补强(仅补 _env_file=None 仍不够):litellm/__init__.py:27 在**导入时**
    # 调 load_dotenv() 把整个本地 .env 灌进 os.environ,而环境变量优先级高于 _env_file,
    # 于是全量套件跑到本用例时实得 'http://127.0.0.1:8802'(单独跑则通过)——CI 无 .env
    # 故不受影响,属本机专属假失败。与 test_default_jwt_public_paths 同法显式清掉该
    # 环境变量,断言只针对仓库默认值,与运行顺序/本机 .env 解耦。
    monkeypatch.delenv("API_SERVICE_URL", raising=False)
    assert Settings(_env_file=None).api_service_url == "http://localhost:8802"


def test_default_jwt_issuer():
    """jwt_issuer 默认为 'ihui-ai'。"""
    assert Settings().jwt_issuer == "ihui-ai"


def test_default_jwt_public_paths(monkeypatch):
    """jwt_public_paths 默认含 /api/health /metrics 等。

    2026-09-10 修复:改用 _env_file=None 隔离本地 .env(兄弟测试同模式)。
    此前 Settings() 会加载本地 .env 的 JWT_PUBLIC_PATHS 运行时覆盖值,
    本地 .env 陈旧时该测试必挂(与代码默认值无关)。
    """
    monkeypatch.delenv("JWT_PUBLIC_PATHS", raising=False)
    paths = Settings(_env_file=None).jwt_public_paths
    assert "/api/health" in paths
    assert "/metrics" in paths
    assert "/health" in paths
    # 2026-09-09:统一媒体回调(TokenGo webhook 无 JWT,靠 HMAC 验签),必须放行


# =============================================================================
# LLM provider key 默认空字符串
# =============================================================================


def test_default_openai_provider_config_empty(monkeypatch):
    """openai provider 配置默认空(阶段 3 主体:LLM_PROVIDERS 未配置时 api_key 为空字符串;隔离 env)。"""
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    assert Settings(_env_file=None).get_provider_config("openai").api_key == ""


def test_default_anthropic_provider_config_empty(monkeypatch):
    """anthropic provider 配置默认空(阶段 3 主体:LLM_PROVIDERS 未配置时 api_key 为空字符串)。

    2026-10-23 结清 L29017:补 _env_file=None 隔离本地 .env(同文件兄弟用例
    L158/L174 既有模式)——此前 Settings() 直读本地 .env,回填 anthropic 真 key 后
    该用例测的是本机配置而非代码默认值。
    """
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    assert Settings(_env_file=None).get_provider_config("anthropic").api_key == ""


def test_default_all_provider_keys_empty(monkeypatch):
    """所有 provider key 默认应为空(全空 → stub 模式)。

    阶段 3 主体(2026-07-26):扁平字段已删除,统一走 get_provider_config。
    LLM_PROVIDERS 未配置时,7 个核心 provider 的 api_key 应为空字符串、api_base 应为 None。
    """
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    s = Settings(_env_file=None)
    for name in ("openai", "anthropic", "groq", "gemini", "openrouter", "agnes", "stepfun"):
        cfg = s.get_provider_config(name)
        assert cfg.api_key == "", f"{name} api_key 默认应为空字符串"
        assert cfg.api_base is None, f"{name} api_base 默认应为 None"


def test_default_agnes_api_base(monkeypatch):
    """agnes provider api_base 默认 None(阶段 3 主体:LLM_PROVIDERS 未配置时)。"""
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    assert Settings(_env_file=None).get_provider_config("agnes").api_base is None


def test_default_stepfun_api_base(monkeypatch):
    """stepfun provider api_base 默认 None(阶段 3 主体:LLM_PROVIDERS 未配置时)。"""
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    assert Settings(_env_file=None).get_provider_config("stepfun").api_base is None


# =============================================================================
# 环境变量覆盖
# =============================================================================


def test_env_override_app_name(monkeypatch):
    """APP_NAME 环境变量应覆盖 app_name 字段。"""
    monkeypatch.setenv("APP_NAME", "My Custom Service")
    s = Settings()
    assert s.app_name == "My Custom Service"


def test_env_override_port(monkeypatch):
    """PORT 环境变量应覆盖 port 字段(int 类型)。"""
    monkeypatch.setenv("PORT", "9999")
    s = Settings()
    assert s.port == 9999
    assert isinstance(s.port, int)


def test_env_override_debug_true(monkeypatch):
    """DEBUG=true 应解析为 True。"""
    monkeypatch.setenv("DEBUG", "true")
    assert Settings().debug is True


def test_env_override_debug_false(monkeypatch):
    """DEBUG=false 应解析为 False。"""
    monkeypatch.setenv("DEBUG", "false")
    assert Settings().debug is False


def test_env_override_debug_1(monkeypatch):
    """DEBUG=1 应解析为 True(pydantic bool 解析)。"""
    monkeypatch.setenv("DEBUG", "1")
    assert Settings().debug is True


def test_env_override_debug_0(monkeypatch):
    """DEBUG=0 应解析为 False。"""
    monkeypatch.setenv("DEBUG", "0")
    assert Settings().debug is False


def test_env_override_multiple_fields(monkeypatch):
    """多个 env var 同时设置应同时生效。"""
    monkeypatch.setenv("APP_NAME", "X")
    monkeypatch.setenv("PORT", "1234")
    monkeypatch.setenv("DEBUG", "true")
    monkeypatch.setenv("LOG_LEVEL", "debug")
    s = Settings()
    assert s.app_name == "X"
    assert s.port == 1234
    assert s.debug is True
    assert s.log_level == "debug"


def test_env_override_openai_provider_via_llm_providers(monkeypatch):
    """LLM_PROVIDERS JSON 应覆盖 openai provider 配置(阶段 3 主体:扁平字段已删除,统一走 llm_providers)。"""
    monkeypatch.setenv("LLM_PROVIDERS", '{"openai":{"api_key":"sk-test-12345"}}')
    s = Settings()
    assert s.get_provider_config("openai").api_key == "sk-test-12345"


def test_env_override_litellm_model(monkeypatch):
    """LITELLM_MODEL 环境变量应覆盖 litellm_model 字段。"""
    monkeypatch.setenv("LITELLM_MODEL", "anthropic/claude-3-opus")
    s = Settings()
    assert s.litellm_model == "anthropic/claude-3-opus"


def test_env_override_chat_history_window(monkeypatch):
    """CHAT_HISTORY_WINDOW 环境变量应覆盖 chat_history_window(int)。"""
    monkeypatch.setenv("CHAT_HISTORY_WINDOW", "12")
    s = Settings()
    assert s.chat_history_window == 12


# =============================================================================
# 大小写不敏感(env var 大写 → 字段小写)
# =============================================================================


def test_case_insensitive_env_matching(monkeypatch):
    """pydantic Settings 默认大小写不敏感:大写 env var 应匹配小写字段。"""
    monkeypatch.setenv("REDIS_URL", "redis://custom:6379")
    s = Settings()
    assert s.redis_url == "redis://custom:6379"


def test_case_insensitive_database_url(monkeypatch):
    """DATABASE_URL 大写 env var 应匹配 database_url 小写字段。"""
    monkeypatch.setenv("DATABASE_URL", "postgres://user:pass@host:5432/db")
    s = Settings()
    assert s.database_url == "postgres://user:pass@host:5432/db"


# =============================================================================
# extra=ignore(未知 env var 不报错)
# =============================================================================


def test_unknown_env_var_ignored(monkeypatch):
    """model_config extra=ignore:未知 env var 不应导致实例化失败。"""
    monkeypatch.setenv("UNKNOWN_FIELD_XYZ", "whatever")
    monkeypatch.setenv("ANOTHER_UNKNOWN", "value")
    s = Settings()  # 不应抛错
    assert s.app_name == "IHUI AI Service"


# =============================================================================
# model_config
# =============================================================================


from app.core.config import ENV_FILE


def test_model_config_has_env_file():
    """model_config 的 env_file 必须指向按文件位置定位的绝对路径。"""
    cfg = Settings.model_config
    assert cfg.get("env_file") == str(ENV_FILE)


def test_model_config_extra_ignore():
    """model_config 应含 extra='ignore'。"""
    cfg = Settings.model_config
    assert cfg.get("extra") == "ignore"


# =============================================================================
# 多实例独立性
# =============================================================================


def test_new_instance_reflects_current_env(monkeypatch):
    """新建 Settings() 实例应反映当前 env(不影响全局 settings 单例)。"""
    monkeypatch.setenv("PORT", "7777")
    new_s = Settings()
    assert new_s.port == 7777


def test_global_settings_singleton_exists():
    """全局 settings 应为 Settings 实例。"""
    assert settings is not None
    assert isinstance(settings, Settings)


def test_global_settings_field_types():
    """全局 settings 字段类型应正确(str/int/bool)。"""
    assert isinstance(settings.app_name, str)
    assert isinstance(settings.port, int)
    assert isinstance(settings.debug, bool)
    assert isinstance(settings.chat_history_window, int)


# =============================================================================
# JWT / 凭据相关默认值
# =============================================================================


def test_default_jwt_secret_empty(monkeypatch):
    """jwt_secret 默认空(开发态,隔离 .env)。"""
    monkeypatch.delenv("JWT_SECRET", raising=False)
    assert Settings(_env_file=None).jwt_secret == ""


def test_default_ai_callback_secret_empty(monkeypatch):
    """ai_callback_secret 默认空(隔离 .env)。"""
    monkeypatch.delenv("AI_CALLBACK_SECRET", raising=False)
    assert Settings(_env_file=None).ai_callback_secret == ""


def test_default_credentials_encryption_key_empty(monkeypatch):
    """credentials_encryption_key 默认空(隔离 .env)。"""
    monkeypatch.delenv("CREDENTIALS_ENCRYPTION_KEY", raising=False)
    assert Settings(_env_file=None).credentials_encryption_key == ""


def test_default_agent_control_internal_secret_empty(monkeypatch):
    """agent_control_internal_secret 默认空(隔离 .env)。"""
    monkeypatch.delenv("AGENT_CONTROL_INTERNAL_SECRET", raising=False)
    assert Settings(_env_file=None).agent_control_internal_secret == ""


# =============================================================================
# conftest 隔离兼容性(autouse 不被破坏)
# =============================================================================


def test_conftest_isolation_keeps_settings_keys_empty(monkeypatch):
    """conftest._isolate_llm_env 应已清空 os.environ vendor key,确保 LLM_PROVIDERS 未配置时返回空。

    阶段 3 主体(2026-07-26):扁平字段已删除,改为验证 get_provider_config 返回空 ProviderConfig。
    注意:全局 settings 在 import 时从 .env 加载 llm_providers,需 monkeypatch 清空以模拟"未配置"。
    """
    # conftest autouse 已清空 os.environ vendor keys
    # 全局 settings.llm_providers 在 import 时已从 .env 加载,需 monkeypatch 清空以模拟"未配置"
    monkeypatch.setattr(settings, "llm_providers", "")
    for name in ("openai", "anthropic", "groq", "gemini", "openrouter", "agnes", "stepfun"):
        cfg = settings.get_provider_config(name)
        assert cfg.api_key == "", f"{name} api_key 应为空"
        assert cfg.api_base is None, f"{name} api_base 应为 None"


def test_conftest_isolation_does_not_affect_new_instance(monkeypatch):
    """新建 Settings() 实例默认 provider 配置为空(conftest 不破坏新实例化路径)。

    阶段 3 主体(2026-07-26):扁平字段已删除,统一走 get_provider_config。
    LLM_PROVIDERS 未配置时,新 Settings() 实例的 provider 配置应为空。
    """
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    s = Settings(_env_file=None)
    assert s.get_provider_config("openai").api_key == ""
    assert s.get_provider_config("stepfun").api_key == ""


def test_sync_env_agent_executor_to_os(monkeypatch, tmp_path):
    """L5-10(2026-08-12):AGENT_EXECUTOR 配置开关同步到 os.environ。

    _is_loop_v2_enabled 直接读 os.environ,pydantic 不会自动同步 .env 未定义字段,
    需 _sync_env_file_to_os 显式同步(与 API_KEY 类同模式)。
    """
    import os

    from app.core import config as config_mod

    env_file = tmp_path / ".env"
    env_file.write_text("AGENT_EXECUTOR=loop_v2\n", encoding="utf-8")

    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("AGENT_EXECUTOR", raising=False)
    config_mod._sync_env_file_to_os()

    assert os.environ.get("AGENT_EXECUTOR") == "loop_v2"


def test_sync_env_force_first_tool_and_workspace_roots(monkeypatch, tmp_path):
    """2026-11-30:首轮强制工具与工作区白名单必须从 .env 同步到 os.environ。

    这两个键在 agent_loop_v2 与 mcp_server 里都以 os.environ 直读;不同步会
    静默失效,表现为首轮只回“好的”不调工具、路径工具被 cwd 白名单拦掉。
    """
    import os

    from app.core import config as config_mod

    env_file = tmp_path / ".env"
    env_file.write_text(
        "AGENT_FORCE_FIRST_TOOL_CHOICE=required\n"
        "MCP_WORKSPACE_ROOTS=C:\\IHUI-AI\n",
        encoding="utf-8",
    )

    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("AGENT_FORCE_FIRST_TOOL_CHOICE", raising=False)
    monkeypatch.delenv("MCP_WORKSPACE_ROOTS", raising=False)
    config_mod._sync_env_file_to_os()

    assert os.environ.get("AGENT_FORCE_FIRST_TOOL_CHOICE") == "required"
    assert os.environ.get("MCP_WORKSPACE_ROOTS") == r"C:\IHUI-AI"


def test_sync_env_llm_budget_limits_to_os(monkeypatch, tmp_path):
    """2026-12-16:评测期 token 预算上限必须从 .env 同步到 os.environ。

    llm_budget_governor.BudgetConfig 以 os.environ 直读 LLM_BUDGET_* 三键(在模块
    import 期即固化),不在 _sync_env_file_to_os 白名单里时 .env 写了也不生效 ⇒
    产品分 via-agent 批量第二条就撞上"每小时 20 万 token"默认硬停(实测 105.6%)。
    这里显式改 ENV_FILE 到临时文件,不依赖本机真 .env 里恰好有没有这两行。
    """
    import os

    from app.core import config as config_mod

    env_file = tmp_path / ".env"
    env_file.write_text(
        "LLM_BUDGET_DAILY_TOKEN_LIMIT=20000000\n"
        "LLM_BUDGET_HOURLY_TOKEN_LIMIT=5000000\n",
        encoding="utf-8",
    )

    monkeypatch.setattr(config_mod, "ENV_FILE", env_file)
    monkeypatch.delenv("LLM_BUDGET_DAILY_TOKEN_LIMIT", raising=False)
    monkeypatch.delenv("LLM_BUDGET_HOURLY_TOKEN_LIMIT", raising=False)
    config_mod._sync_env_file_to_os()

    assert os.environ.get("LLM_BUDGET_DAILY_TOKEN_LIMIT") == "20000000"
    assert os.environ.get("LLM_BUDGET_HOURLY_TOKEN_LIMIT") == "5000000"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


def test_env_file_按文件位置定位而不是按当前目录() -> None:
    """回归：写相对路径 ``.env`` 时，从仓库根启动的脚本读不到凭据，
    只剩机器级同名变量（已实测存在过期副本），表现为模型全部 401。"""
    from app.core.config import ENV_FILE

    assert ENV_FILE.is_absolute()
    assert ENV_FILE.name == ".env"
    assert ENV_FILE.parent.name == "ai-service"
