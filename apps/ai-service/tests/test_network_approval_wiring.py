# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""网络审批门的接线与主体键命中（2026-12-06）。

立因:全仓**零处**调用 `network_approval.set_requester`,默认门 requester 恒 None
⇒ 四枚依赖它的工具(fetch_readable / map_site / crawl_site / extract_web)在进程内
永远 fail-closed,用户点不到任何按钮。

本文件钉住三件事:
1. 主体绑定键能被 `evaluate_network_access_detailed(owner=...)` 命中(此前只查裸键,
   用户在弹窗点了"本次对话允许"仍被拒 —— "批准了还是被拒");
2. 裸键(批 52 无主体放行)不被破坏;
3. 全部目标被静态策略判死(本地/私网)时 `select_grantable_target` 返回 None,
   loop 侧据此不弹窗(弹一个永远放行不了的按钮是骗人)。
"""

from __future__ import annotations

import pytest


@pytest.fixture()
def isolated_db(tmp_path, monkeypatch):
    from app.services import approval_persistence as ap
    from app.services import network_approval as na

    monkeypatch.setattr(ap, "_DB_PATH", str(tmp_path / "grants.db"), raising=False)
    ap._reset_for_tests() if hasattr(ap, "_reset_for_tests") else None
    yield na
    ap._reset_for_tests() if hasattr(ap, "_reset_for_tests") else None


def test_owner_bound_grant_is_honored(isolated_db) -> None:
    na = isolated_db
    url = "https://example.com/page"
    fact = na.describe_network_target(url, owner="user-1")
    assert fact is not None and fact.owner_bound_key is not None
    assert na.grant_network_target(fact, "session") is True
    verdict, denial = na.evaluate_network_access_detailed(url, owner="user-1")
    assert verdict == "persist_allow", (
        f"主体键应命中;实际 {verdict} / {denial}"
    )


def test_other_owner_not_covered(isolated_db) -> None:
    """A 的授权不得替 B 免弹窗(认证不等于授权)。"""
    na = isolated_db
    url = "https://example.com/secret"
    fact = na.describe_network_target(url, owner="user-1")
    assert fact is not None and na.grant_network_target(fact, "session")
    verdict, _ = na.evaluate_network_access_detailed(url, owner="user-2")
    assert verdict == "deny", f"他人授权不应覆盖;实际 {verdict}"


def test_bare_key_still_works(isolated_db) -> None:
    """批 52 的无主体 session 放行不得被主体键逻辑挤掉。"""
    na = isolated_db
    from app.services import approval_persistence as ap

    url = "https://example.org/x"
    key = na.normalize_net_key(url)
    ap.grant(ap.SCOPE_SESSION, key, na.KIND_NET, ttl_seconds=600)
    verdict, _ = na.evaluate_network_access_detailed(url, owner="user-9")
    assert verdict == "persist_allow"


def test_local_target_not_grantable(isolated_db) -> None:
    na = isolated_db
    facts = na.pending_network_targets({"url": "http://127.0.0.1:8080/admin"})
    assert facts and facts[0].reason is not None
    assert na.select_grantable_target(facts) is None


def test_args_target_read_from_declared_keys(isolated_db) -> None:
    """目标只从 TARGET_ARG_KEYS 现读,不猜其他键。"""
    na = isolated_db
    facts = na.pending_network_targets({"url": "https://a.example/x", "href": "https://b.example/y"})
    assert [f.host for f in facts] == ["a.example"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
