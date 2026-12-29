# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""评测/调试轻量实例开关:禁止第二个进程启动后台守护。

生产实例独占定时任务、保活、模型探活与浏览器会话恢复;同机再起一个完整实例
(通过从 agent 跑 function-call 黄金评测时常见)会把这些后台任务各跑一份,既和
生产抢资源,又会消耗共享账号池额度/并发,把评测读数污染成供给失败。

仅在显式设置 ``IHUI_DISABLE_BACKGROUND_SERVICES=1`` 时生效,生产默认不启用。
请求主链路(路由、工具装配、agent loop、号池健康探测)完全不受影响。
"""

from __future__ import annotations

import importlib
import inspect
import logging
import os
from typing import Any

logger = logging.getLogger(__name__)

ENV_NAME = "IHUI_DISABLE_BACKGROUND_SERVICES"
_TRUTHY = {"1", "true", "yes", "on"}


def minimal_boot_enabled() -> bool:
    """是否显式请求轻量启动(不启动后台守护)。"""
    return os.environ.get(ENV_NAME, "").strip().lower() in _TRUTHY


def _noop_sync(*_args: Any, **_kwargs: Any) -> Any:
    return None


async def _noop_async(*_args: Any, **_kwargs: Any) -> Any:
    return None


# (模块路径, 对象名 None=模块级函数, 函数/方法名)
_BACKGROUND_ENTRYPOINTS: tuple[tuple[str, str | None, str], ...] = (
    ("app.services.sag2_lexical", "sag2_lexical_service", "start_restore_background"),
    ("app.services.self_media_scheduler", "self_media_scheduler", "start"),
    ("app.services.self_media_scheduler", "self_media_scheduler", "stop"),
    ("app.services.media_maintenance", "media_maintenance", "start"),
    ("app.services.media_maintenance", "media_maintenance", "stop"),
    ("app.services.news_scheduler", "news_scheduler", "start"),
    ("app.services.news_scheduler", "news_scheduler", "stop"),
    ("app.services.checkin_scheduler", "checkin_scheduler", "start"),
    ("app.services.checkin_scheduler", "checkin_scheduler", "stop"),
    ("app.services.db_sync_scheduler", "db_sync_scheduler", "start"),
    ("app.services.db_sync_scheduler", "db_sync_scheduler", "stop"),
    ("app.services.publish.session_keeper", None, "start"),
    ("app.services.publish.session_keeper", None, "stop"),
    ("app.services.publish.cookie_refresh_daemon", "cookie_daemon", "ensure_started"),
    ("app.services.keepalive", "keepalive_center", "ensure_started"),
    ("app.services.keepalive", "keepalive_center", "stop"),
    ("app.services.expiry_janitor", None, "ensure_started"),
    ("app.services.expiry_janitor", None, "stop"),
    ("app.services.procedural_redact_daemon", None, "ensure_started"),
    ("app.services.procedural_redact_daemon", None, "stop"),
    ("app.services.model_availability", "model_availability", "initialize"),
    ("app.services.model_availability", "model_availability", "shutdown"),
    ("app.services.model_sync", "model_sync_service", "initialize"),
    ("app.services.model_sync", "model_sync_service", "shutdown"),
    ("app.services.im_bridge", "im_bridge_service", "initialize"),
    ("app.services.im_bridge", "im_bridge_service", "shutdown"),
    ("app.services.agent_registry_events", None, "start_registry_invalidation_listener"),
    ("app.services.dream_scheduler", "dream_scheduler", "start"),
    ("app.services.dream_scheduler", "dream_scheduler", "stop"),
    ("app.services.skill_evolution_scheduler", "skill_evolution_scheduler", "start"),
    ("app.services.skill_evolution_scheduler", "skill_evolution_scheduler", "stop"),
    ("app.services.meta_learner_scheduler", "meta_learner_scheduler", "start"),
    ("app.services.meta_learner_scheduler", "meta_learner_scheduler", "stop"),
    ("app.services.ab_test_scheduler", "ab_test_scheduler", "start"),
    ("app.services.ab_test_scheduler", "ab_test_scheduler", "stop"),
    ("app.services.publish.scheduler", "publish_scheduler", "start"),
    ("app.services.publish.scheduler", "publish_scheduler", "stop"),
    ("app.services.scheduler_service", "task_scheduler", "start"),
    ("app.services.scheduler_service", "task_scheduler", "shutdown"),
    ("app.services.model_health", "model_health", "initialize"),
    ("app.services.model_health", "model_health", "shutdown"),
    ("app.services.video_generation", None, "start_video_worker"),
    ("app.services.media_tasks", None, "start_media_task_poller"),
    ("app.services.browser_hub", "hub", "start"),
    ("app.services.browser_hub", "hub", "stop"),
    # 请求完成后的副作用(记忆提炼/技能自进化/元学习自评)会在回复已返回后继续
    # 发 LLM 请求:既占用共享账号池并发槽位(导致评测随机报"并发已达上限"),又会把
    # 评测任务沉淀成 app/skills/auto/*.md 污染仓库。轻量评测实例必须一并静默。
    ("app.services.agent_loop_v2", "AgentLoopV2", "_persist_memory_insights"),
    ("app.services.agent_loop_v2", "AgentLoopV2", "_fire_post_success_closures"),
    ("app.services.meta_learner", "meta_learner", "evaluate_and_record"),
)


def disable_background_services() -> list[str]:
    """把已登记的后台守护入口换成无操作;返回实际替换成功的条目名。

    导入失败的模块只记 warning 并跳过,不让轻量实例因为某个可选组件没装而
    起不来;但已成功替换的条目会返回给调用方,便于在日志/测试里核对覆盖面。
    """
    replaced: list[str] = []
    for module_path, object_name, attr_name in _BACKGROUND_ENTRYPOINTS:
        try:
            module = importlib.import_module(module_path)
        except Exception as exc:  # noqa: BLE001 - 可选组件缺失不阻塞轻量启动
            logger.warning("[minimal-boot] 跳过 %s.%s(模块导入失败): %s", module_path, attr_name, exc)
            continue
        target_obj: Any
        if object_name is None:
            target_obj = module
        else:
            if not hasattr(module, object_name):
                logger.warning("[minimal-boot] 跳过 %s.%s(对象不存在)", module_path, object_name)
                continue
            instance = getattr(module, object_name)
            target_obj = instance if inspect.isclass(instance) else type(instance)
        original = getattr(target_obj, attr_name, None)
        if original is None:
            logger.warning("[minimal-boot] 跳过 %s.%s.%s(入口不存在)", module_path, object_name or "", attr_name)
            continue
        replacement = _noop_async if inspect.iscoroutinefunction(original) else _noop_sync
        try:
            setattr(target_obj, attr_name, replacement)
        except Exception as exc:  # noqa: BLE001 - 单独替换失败不拖垮整批
            logger.warning("[minimal-boot] 替换 %s.%s 失败: %s", module_path, attr_name, exc)
            continue
        label = f"{module_path}.{object_name or ''}.{attr_name}".replace("..", ".")
        replaced.append(label)
    logger.warning(
        "[minimal-boot] 轻量启动:已禁用 %d 个后台守护入口(生产不启用该开关)", len(replaced)
    )
    return replaced


def disable_background_services_if_requested() -> list[str]:
    """环境变量显式要求时执行禁用;默认返回空列表(生产零副作用)。"""
    if not minimal_boot_enabled():
        return []
    return disable_background_services()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
