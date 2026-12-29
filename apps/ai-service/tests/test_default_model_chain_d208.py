# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""D208 默认模型链回归:默认链解析出健康模型 + 退役档不再出现在新账号可见目录。

背景(docs/benchmark-evidence/2026-10/d150-runtime-reconciliation.md §六①②):
- 原默认链 litellm_model=stepfun/step-router-v1 经 auto-route 落到 llm7/gpt-oss:20b
  → 上游 InternalServerError,新注册用户首条消息直接报错;
- 目录 gemini/gemini-2.5-flash 对新账号 Google 404(no longer available to new users)。
"""

from __future__ import annotations

import json
from pathlib import Path

from app.core.config import Settings
from app.core.llm_gateway import _AUTO_ROUTE_EXCLUDED, _default_model_chain

# 新账号可见目录数据源(routers/llm.py _load_default_models 读的就是这份文件)
_CATALOG = (
    Path(__file__).resolve().parents[1] / "app" / "data" / "default_models.json"
)


def test_default_chain_primary_and_fallback(monkeypatch):
    """默认链 = 首选号池实测腿 raccoon lite + 同族兜底 raccoon qwen4-max。

    2026-12-11:期望值原为 gemini-3.8-flash + @cf/glm-4.7-flash(2026-10-01 D150 的快照),
    而 2026-12-07 的换链已把 config.py 两处默认值改成号池实测 200 腿(见 config.py 第 85/90 行注释)。
    代码改了、断言没跟 ⇒ 这条测试自 12-07 起恒红。本行钉的是「**代码默认值**」本身,
    部署配置(.env 的 LITELLM_MODEL)不背锅 —— 默认值再漂移仍由这一行捕获。
    """
    monkeypatch.delenv("LITELLM_MODEL", raising=False)
    monkeypatch.delenv("LITELLM_FALLBACK_MODEL", raising=False)
    fresh = Settings(_env_file=None)
    assert fresh.litellm_model == "ihui_relay/raccoon/sn-sensenova-6-8-flash-lite"
    # 链读模块级单例 settings(导入期已被本机 .env 的 LITELLM_MODEL 覆盖),
    # 钉回代码默认再断链组成:默认值漂移由上一行捕获,本机部署配置不背锅。
    monkeypatch.setattr("app.core.config.settings.litellm_model", fresh.litellm_model)
    monkeypatch.setattr(
        "app.core.config.settings.litellm_fallback_model", fresh.litellm_fallback_model
    )
    assert _default_model_chain() == [
        "ihui_relay/raccoon/sn-sensenova-6-8-flash-lite",
        "ihui_relay/raccoon/sn-qwen4-max",
    ]


def test_default_chain_dedup_and_degenerate(monkeypatch):
    """链去重保序;两键均空时回退末位兜底链,不做单点空串。

    2026-10-26 stepfun 永久退役:兜底链**不得**再是 stepfun 档。
    这里刻意不断言整条链的内容(上游一改就陈旧),只断「非空 + 不含退役档」;
    退役判定走 core.default_model 的单一真相源,不另写前缀表。
    """
    from app.core.default_model import is_retired_model

    monkeypatch.setattr("app.core.config.settings.litellm_model", "@cf/x")
    monkeypatch.setattr("app.core.config.settings.litellm_fallback_model", "@cf/x")
    assert _default_model_chain() == ["@cf/x"]
    monkeypatch.setattr("app.core.config.settings.litellm_model", "")
    monkeypatch.setattr("app.core.config.settings.litellm_fallback_model", "")
    chain = _default_model_chain()
    assert chain, "兜底链不得为空"
    assert not any(is_retired_model(m) for m in chain), f"兜底链含已退役档:{chain}"


def test_llm7_excluded_from_auto_route():
    """D150 实证 llm7/gpt-oss:20b 上游 InternalServerError,必须被 auto 候选集排除。"""
    assert "llm7/gpt-oss:20b" in _AUTO_ROUTE_EXCLUDED


def test_retired_models_absent_or_marked_in_catalog():
    """退役档处理:gemini-2.5-flash 不再出现在新账号可见目录;健康替代档在位。"""
    data = json.loads(_CATALOG.read_text(encoding="utf-8"))
    ids = [m.get("id") for m in data.get("models", [])]
    # D150 实证 Google 404(no longer available to new users)→ 已替换,不得回流
    assert "gemini/gemini-2.5-flash" not in ids
    assert "gemini/gemini-3.8-flash" in ids
    # llm7 上游 500(D150 实证):默认链不可用,条目须带 ⚠️ 标记且被 auto 排除
    llm7 = next(m for m in data["models"] if m.get("id") == "llm7/gpt-oss:20b")
    assert "⚠️" in llm7["name"]
    assert "llm7/gpt-oss:20b" in _AUTO_ROUTE_EXCLUDED
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
