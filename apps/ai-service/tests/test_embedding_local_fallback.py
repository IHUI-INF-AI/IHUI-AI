# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""记忆长期层的 embedding 回落接线（2026-11-30）。

背景：master_memory 的 user 作用域记忆检索在本地环境报
`litellm.InternalServerError ... Missing credentials`，整条工具返回
MEMORY_UNAVAILABLE。这里钉住两个边界：

- 默认 `embed()` 保持原语义：远端失败必须抛出，不静默降级；
- 显式 `allow_local_fallback=True` 的调用点（memory_service 写/查）在远端失败时
  返回 1536 维 local-hash，保证离线记忆可写可查，且不冒充在线向量质量。
"""

from __future__ import annotations

import asyncio
import math
from types import SimpleNamespace

import litellm
import pytest

from app.core.llm_gateway import llm_gateway


def _install_fake_remote(monkeypatch: pytest.MonkeyPatch, *, fail: bool) -> None:
    monkeypatch.setattr(llm_gateway, "_is_stub_mode", lambda: False)

    # 远端成功返回一个 3 维小向量，仅用于验证原样透传；维度检查只在
    # allow_local_fallback=True 时把非 1536 维视为不可用。
    async def fake_aembedding(model: str, input: str):  # noqa: A002 - 仿真 litellm 参数名
        if fail:
            raise RuntimeError("Missing credentials")
        return SimpleNamespace(data=[{"embedding": [0.1, 0.2, 0.3]}])

    monkeypatch.setattr(litellm, "aembedding", fake_aembedding)


def test_embed_default_still_raises_on_remote_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    _install_fake_remote(monkeypatch, fail=True)
    with pytest.raises(RuntimeError, match="Missing credentials"):
        asyncio.run(llm_gateway.embed("记忆"))


def test_embed_allows_local_fallback_only_when_opted_in(monkeypatch: pytest.MonkeyPatch) -> None:
    _install_fake_remote(monkeypatch, fail=True)
    vector = asyncio.run(llm_gateway.embed("记忆", allow_local_fallback=True))
    assert len(vector) == llm_gateway.LOCAL_EMBEDDING_DIM == 1536
    assert math.sqrt(sum(x * x for x in vector)) == pytest.approx(1.0, abs=1e-9)
    assert vector == llm_gateway.embed_local_fallback("记忆")


def test_embed_success_vector_is_passed_through(monkeypatch: pytest.MonkeyPatch) -> None:
    _install_fake_remote(monkeypatch, fail=False)
    vector = asyncio.run(llm_gateway.embed("记忆"))
    assert vector == [0.1, 0.2, 0.3]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
