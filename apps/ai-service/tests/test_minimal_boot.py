# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""评测/调试轻量实例开关的回归锁。"""

import asyncio
import inspect

from app.core import minimal_boot


def test_minimal_boot_enabled_parses_env(monkeypatch):
    monkeypatch.delenv(minimal_boot.ENV_NAME, raising=False)
    assert minimal_boot.minimal_boot_enabled() is False
    for value in ("1", "true", "TRUE", "yes", "on"):
        monkeypatch.setenv(minimal_boot.ENV_NAME, value)
        assert minimal_boot.minimal_boot_enabled() is True
    for value in ("0", "false", "", "off"):
        monkeypatch.setenv(minimal_boot.ENV_NAME, value)
        assert minimal_boot.minimal_boot_enabled() is False


def test_disable_background_services_patches_heavy_probes(monkeypatch):
    """第二实例若还启动模型探活/浏览器恢复,会抢共享号池额度污染评测。"""
    monkeypatch.setenv(minimal_boot.ENV_NAME, "1")
    from app.services.browser_hub import hub
    from app.services.model_availability import model_availability
    from app.services.model_health import model_health
    from app.services.publish import session_keeper

    saved = []
    for obj, attrs in (
        (type(model_availability), ("initialize", "shutdown")),
        (type(model_health), ("initialize", "shutdown")),
        (type(hub), ("start", "stop")),
        (session_keeper, ("start", "stop")),
    ):
        for attr in attrs:
            saved.append((obj, attr, getattr(obj, attr)))

    try:
        replaced = minimal_boot.disable_background_services()
        assert len(replaced) >= 40
        assert asyncio.run(model_availability.initialize()) is None
        assert asyncio.run(model_health.initialize()) is None
        assert asyncio.run(hub.start()) is None
        assert asyncio.run(session_keeper.start()) is None
        for obj, attr, original in saved:
            assert getattr(obj, attr) is not original
    finally:
        for obj, attr, original in saved:
            setattr(obj, attr, original)


def test_disable_background_services_patches_post_success_closures(monkeypatch):
    """评测实例回复已返回后也不得再跑记忆提炼/技能进化/元学习自评。"""
    monkeypatch.setenv(minimal_boot.ENV_NAME, "1")
    from app.services.agent_loop_v2 import AgentLoopV2
    from app.services.meta_learner import meta_learner

    saved = (
        (AgentLoopV2, "_persist_memory_insights", AgentLoopV2._persist_memory_insights),
        (AgentLoopV2, "_fire_post_success_closures", AgentLoopV2._fire_post_success_closures),
        (meta_learner, "evaluate_and_record", meta_learner.evaluate_and_record),
    )
    try:
        minimal_boot.disable_background_services()
        assert asyncio.run(AgentLoopV2.__new__(AgentLoopV2)._persist_memory_insights([])) is None
        assert AgentLoopV2.__new__(AgentLoopV2)._fire_post_success_closures([]) is None
        assert asyncio.run(meta_learner.evaluate_and_record({})) is None
    finally:
        for obj, attr, original in saved:
            setattr(obj, attr, original)


def test_production_default_has_zero_side_effects(monkeypatch):
    monkeypatch.delenv(minimal_boot.ENV_NAME, raising=False)
    from app.services.model_availability import model_availability

    original = type(model_availability).initialize
    assert minimal_boot.disable_background_services_if_requested() == []
    assert type(model_availability).initialize is original
    assert inspect.iscoroutinefunction(type(model_availability).initialize)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
