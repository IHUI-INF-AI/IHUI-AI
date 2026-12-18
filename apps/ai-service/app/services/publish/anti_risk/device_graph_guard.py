# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""设备关联图谱防护 — 检测跨账号共享设备/IP/指纹/UA 的关联风险。

诚实边界:"零风险"技术上不可达,本模块目标是工业级低风险。平台通过设备指纹、
IP 地址、UA 字符串、Canvas 哈希等维度关联多个账号,一旦判定"同一设备操作多账号"
即触发集体封号。本模块维护账号-设备-IP-指纹四维图谱,在批量发布前检测关联。

4 种关联检测:
1. 同指纹哈希 — 多账号共享浏览器指纹(高危)
2. 同代理 IP  — 多账号共享出口 IP(高危)
3. 同 UA 哈希 — 多账号共享 User-Agent(中危)
4. 同 Canvas 哈希 — 多账号 Canvas 指纹相同(高危)

设计:
- 单例模式(get_device_graph_guard)
- asyncio.Lock 保证并发安全(适配器 async 调用)
- 数据持久化到 .ihui-agent/tmp/device_graph.json(AGENTS.md §15 项目内路径)
- 同账号重复绑定只更新时间戳,不新增记录
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import os
import re
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from app.core.logging import get_logger
from app.services.ttl_json_store import json_archive_blocks_replace

from ..._load_lifecycle import (
    DECISION_BACKOFF as _DECISION_BACKOFF,
)
from ..._load_lifecycle import (
    DECISION_GAVE_UP as _DECISION_GAVE_UP,
)
from ..._load_lifecycle import (
    decide_attempt as _decide_attempt,
)
from ..._load_lifecycle import (
    monotonic as _lifecycle_monotonic,
)
from ..._load_lifecycle import (
    state_after_failure as _state_after_failure,
)
from ..._load_lifecycle import (
    state_after_success as _state_after_success,
)
from .state_paths import resolve_state_path

logger = get_logger(__name__)


# 持久化路径(AGENTS.md §15:临时文件放 .ihui-agent/tmp/;相对档一律锚定**仓库根**、与进程 cwd 无关)
_GRAPH_FILE = resolve_state_path(
    os.environ.get("ANTI_RISK_DEVICE_GRAPH_FILE"),
    ".ihui-agent/tmp/device_graph.json",
)


# ---------------------------------------------------------------------------
# 指纹摘要迁移(存量零损失)
# ---------------------------------------------------------------------------
# 历史缺陷:cross_account_guard._fingerprint_hash 名为"哈希"却返回明文拼接串
# ("ua|WxH|locale|timezone|lat,lng|color_scheme|platform|sec_ch_ua"),于是设备
# 图谱里落盘的 fingerprint_hash 是明文。现已改为真正的 SHA-256 摘要,存量必须
# 就地转成 sha256(旧明文字符串) —— 与新代码对同一浏览器指纹算出的摘要**逐字
# 相等**,跨重启/跨新旧绑定的比较语义(detect_linkage 的等值判定)完全保留。
#
# 判据稳定性的依据:摘要恒为 64 位十六进制小写;而明文由 8 段以 "|" 连接,
# 必然含 7 个竖线,结构上不可能被误认成摘要。空串是"未记录指纹"的哨兵
# (detect_linkage 以真值判断跳过),必须原样保留 —— 把 "" 也哈希成固定摘要
# 会让两个"无指纹"账号被误判为同一设备。
#
# 这里的 sha256 构造必须与 cross_account_guard._fingerprint_hash 逐字一致。
# 不 import 它是因为那会形成模块环(它已在本模块之上),该不变量由
# tests/test_anti_risk_fingerprint_digest.py 的端到端迁移用例钉死。
_DIGEST_RE = re.compile(r"\A[0-9a-f]{64}\Z")


# 票1「退化指纹的等值处置」拍板 A 档(机主 2026-10-06:保留现状+消费侧基数保护,
# 不删列、不改摘要算法 —— 跨账号同设备检测能力必须保留)。落码侧:
# fingerprint_hash 各维取自 fingerprint_isolation 的有界字典(实测 400 账号仅 24 枚
# 互异摘要、最大同值组 21),"两账号同哈希"多半是**取值空间退化**,不是同一台设备。
# 真实共享设备是个位数、退化形态是数千 ⇒ 阈值取 10:同哈希组(含被检测账号)超过 10
# ⇒ 这枚哈希失去区分度,指纹维度退出本次关联判定(基数保护,防指纹碰撞放大误报);
# IP/UA/Canvas 维度照旧判。同口径先例:备份链 1f7800e37 黑名单出口
# judgeFingerprintAffiliation(阈值 10,理由同源)。
_FINGERPRINT_CARDINALITY_THRESHOLD = 10


def _migrate_fingerprint_hash(value: str) -> str:
    """把落盘的 fingerprint_hash 归一为摘要形态(幂等、不抛)。

    - 已是 64 位十六进制小写摘要 ⇒ 原样返回。
    - 空串(未记录指纹的哨兵)⇒ 原样返回,不得哈希。
    - 其余(旧明文拼接串)⇒ 返回其 SHA-256 摘要。
    """
    if not value or _DIGEST_RE.match(value):
        return value
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _migrate_canvas_hash(value: str) -> str:
    """把存量 `seed:<每账号随机数>` 形态的 canvas_hash 归一回空串哨兵。

    那一族值既不是画布指纹、也不跨账号可比(每账号一个随机种子),留在列里
    只会让读侧把它当"已记录的画布指纹"用。新代码已经写空串,存量在这里同批清掉;
    空串不参与比较(见 `_compare` 侧的真值判断),因此归一**不会**制造新的误关联。
    """
    if isinstance(value, str) and value.startswith("seed:"):
        return ""
    return value


def _migrate_raw(node: object) -> int:
    """在**原始 JSON 结构**上就地归一指纹相关字段,返回改动次数。

    为什么必须在 raw 上做、而不是构造完 `AccountBinding` 再 `_persist()`:
    后者等于"为改一个字段而用模型整文件重写",会把模型不认识的东西全部抹掉 ——
    实测构造过一次:同一 account_id 的两条列表项塌成一条(另一条永久消失)、
    行内未知字段与顶层 `written_by`/`schema_version` 一并被抹。**纯读路径不得有损。**
    """
    changed = 0
    if isinstance(node, dict):
        for key in list(node.keys()):
            value = node[key]
            if key == "fingerprint_hash" and isinstance(value, str):
                digest = _migrate_fingerprint_hash(value)
                if digest != value:
                    node[key] = digest
                    changed += 1
            elif key == "canvas_hash" and isinstance(value, str):
                normalized = _migrate_canvas_hash(value)
                if normalized != value:
                    node[key] = normalized
                    changed += 1
            else:
                changed += _migrate_raw(value)
    elif isinstance(node, list):
        for item in node:
            changed += _migrate_raw(item)
    return changed


@dataclass
class AccountBinding:
    """账号绑定记录(账号→设备指纹/IP/UA 的映射)。"""

    account_id: str
    fingerprint_hash: str
    proxy_ip: str
    ua_hash: str
    canvas_hash: str
    bound_at: float  # 首次绑定时间戳
    updated_at: float  # 最近更新时间戳

    def to_dict(self) -> dict[str, Any]:
        return {
            "account_id": self.account_id,
            "fingerprint_hash": self.fingerprint_hash,
            "proxy_ip": self.proxy_ip,
            "ua_hash": self.ua_hash,
            "canvas_hash": self.canvas_hash,
            "bound_at": self.bound_at,
            "updated_at": self.updated_at,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> AccountBinding:
        return cls(
            account_id=str(data["account_id"]),
            fingerprint_hash=str(data["fingerprint_hash"]),
            proxy_ip=str(data["proxy_ip"]),
            ua_hash=str(data["ua_hash"]),
            canvas_hash=str(data.get("canvas_hash", "")),
            bound_at=float(data["bound_at"]),
            updated_at=float(data["updated_at"]),
        )


@dataclass
class LinkageReport:
    """账号关联检测报告。

    Attributes:
        account_id: 被检测的账号 ID
        is_linked: 是否与其他账号存在关联(True=高危)
        linked_accounts: 关联账号列表(含关联维度)
        risk_score: 风险评分 0-100(100=最高风险)
        linkage_types: 命中的关联类型列表
    """

    account_id: str
    is_linked: bool
    linked_accounts: list[dict[str, str]] = field(default_factory=list)
    risk_score: int = 0
    linkage_types: list[str] = field(default_factory=list)
    # 因"同属一个用户"而被跳过的候选数。**必须出现在报告里**，不得静默 ——
    # 静默跳过与"根本没检查"在账面上长得一模一样，而本仓最高频的失效型就是这个。
    same_owner_skipped: int = 0
    # 票1 A 档基数保护的报告面(与 same_owner_skipped 同一条"不得静默"纪律):
    # fingerprint_discriminating=False ⇒ 指纹维度因退化(同哈希组超阈)被基数保护**收起**,
    # fingerprint_withheld_count 点名"因退化被收起的同哈希账号数" —— 收起必须留痕,
    # 否则"这一维被保护"与"这一维根本没判"在账面上同形。
    fingerprint_discriminating: bool = True
    fingerprint_withheld_count: int = 0

    def to_dict(self) -> dict[str, Any]:
        return {
            "account_id": self.account_id,
            "is_linked": self.is_linked,
            "linked_accounts": list(self.linked_accounts),
            "risk_score": self.risk_score,
            "linkage_types": list(self.linkage_types),
            "same_owner_skipped": self.same_owner_skipped,
            "fingerprint_discriminating": self.fingerprint_discriminating,
            "fingerprint_withheld_count": self.fingerprint_withheld_count,
        }


class DeviceGraphGuard:
    """设备关联图谱守护器(单例)。

    维护账号-设备-IP-指纹四维图谱,检测跨账号关联。
    线程安全(asyncio.Lock),数据持久化到 JSON 文件。
    """

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._bindings: dict[str, AccountBinding] = {}
        self._loaded = False
        # G-758(2026-10-03):加载生命周期标量(判定住在 _load_lifecycle,唯一一份)。
        # _loaded=False ∧ _load_failures>0 ⇒ "读不到"(待重试/已放弃自动重试),绝不等于空。
        self._load_failures: int = 0
        self._load_next_attempt_s: float = 0.0
        self._load_give_up_logged: bool = False

    async def _ensure_loaded(self) -> None:
        """惰性加载持久化数据(首次调用时加载)。

        读盘后、使用前立即做指纹摘要迁移(见 _migrate_fingerprint_hash):
        只有真发生转换才回写一次落盘,二次加载零改动、零写入(幂等)。
        迁移失败一律只 warn,不得影响发布主流程。
        """
        if self._loaded:
            return
        async with self._lock:
            if self._loaded:
                return
            now = _lifecycle_monotonic()
            decision = _decide_attempt(
                loaded=self._loaded,
                failures=self._load_failures,
                next_attempt_s=self._load_next_attempt_s,
                now=now,
            )
            if decision == _DECISION_GAVE_UP:
                if not self._load_give_up_logged:
                    self._load_give_up_logged = True
                    logger.warning(
                        "[device_graph] _ensure_loaded 连续 %d 次读取失败,停止自动重试(状态=读不到,非空表)",
                        self._load_failures,
                    )
                return
            if decision == _DECISION_BACKOFF:
                return  # 退避窗口内:本次调用不打 IO
            try:
                if _GRAPH_FILE.exists():
                    raw = json.loads(
                        await asyncio.to_thread(_GRAPH_FILE.read_text, encoding="utf-8")
                    )
                    # 迁移在**原始结构**上做、只回写改动的字段值:见 `_migrate_raw` 的理由。
                    migrated = _migrate_raw(raw if isinstance(raw, dict) else {})
                    if migrated:
                        try:
                            await asyncio.to_thread(
                                _GRAPH_FILE.write_text,
                                json.dumps(raw, ensure_ascii=False, indent=2),
                                encoding="utf-8",
                            )
                            logger.info(
                                "[device_graph] 指纹字段归一: %d 处存量已转为摘要/空串哨兵并回写"
                                "(只改这些字段,未重建文件)",
                                migrated,
                            )
                        except OSError as e:
                            # 回写失败不影响本次使用(内存里已是归一后的值),但必须响
                            logger.warning("[device_graph] 迁移回写失败,仅本次会话内生效: %s", e)
                    for item in raw.get("bindings", []) if isinstance(raw, dict) else []:
                        binding = AccountBinding.from_dict(item)
                        self._bindings[binding.account_id] = binding
                    logger.debug(
                        "[device_graph] 已加载 %d 条绑定记录", len(self._bindings),
                    )
                self._loaded, self._load_failures, self._load_next_attempt_s = _state_after_success()
            except (json.JSONDecodeError, OSError, KeyError, TypeError, ValueError) as e:
                self._load_failures, self._load_next_attempt_s = _state_after_failure(
                    self._load_failures, now
                )
                logger.warning("[device_graph] 加载持久化数据失败(本次降级为空,退避后自动重试;连续失败到上限停自动重试): %s", e)

    async def _persist(self) -> None:
        """持久化绑定数据到 JSON 文件。"""
        if json_archive_blocks_replace(_GRAPH_FILE, expect="object"):
            logger.warning("[device_graph] 绑定文件损坏,不能把它覆盖成新绑定")
            return
        try:
            _GRAPH_FILE.parent.mkdir(parents=True, exist_ok=True)
            data = {
                "bindings": [b.to_dict() for b in self._bindings.values()],
                "updated_at": time.time(),
            }
            await asyncio.to_thread(
                _GRAPH_FILE.write_text,
                json.dumps(data, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except OSError as e:
            logger.warning("[device_graph] 持久化失败: %s", e)

    async def prune_orphan_bindings(self, known_account_ids: set[int]) -> int:
        """删除已不在账号池里的幽灵绑定;返回删除条数。

        账号删除/重建后旧键仍留在图谱里,会被 detect_linkage 当成「另一个账号与本账号
        同设备」而误判高危。调用方只传*确认仍在册*的账号 id;查不到归属的账号不得传进来,
        否则会和「归属表读取失败」混成一件事。
        """
        await self._ensure_loaded()
        known = {str(int(account_id)) for account_id in known_account_ids}
        async with self._lock:
            orphan_ids = [key for key in self._bindings if key not in known]
            for key in orphan_ids:
                self._bindings.pop(key, None)
            if orphan_ids:
                await self._persist()
        return len(orphan_ids)

    async def record_binding(
        self,
        account_id: str,
        fingerprint_hash: str,
        proxy_ip: str,
        ua_hash: str,
        canvas_hash: str = "",
    ) -> None:
        """记录账号绑定关系(同账号重复调用只更新时间戳)。

        Args:
            account_id: 账号唯一标识
            fingerprint_hash: 浏览器指纹哈希
            proxy_ip: 代理出口 IP
            ua_hash: User-Agent 哈希
            canvas_hash: Canvas 指纹摘要;空串表示**该维度未采集**(detect_linkage 显式跳过)。
                不得用 `fingerprint_seed` 之类的按账号派生值占位 —— 跨账号必不等,
                会让这一列成为"有值却永不命中"的反向信号。
        """
        await self._ensure_loaded()
        now = time.time()
        async with self._lock:
            existing = self._bindings.get(account_id)
            if existing:
                existing.fingerprint_hash = fingerprint_hash
                existing.proxy_ip = proxy_ip
                existing.ua_hash = ua_hash
                existing.canvas_hash = canvas_hash
                existing.updated_at = now
            else:
                self._bindings[account_id] = AccountBinding(
                    account_id=account_id,
                    fingerprint_hash=fingerprint_hash,
                    proxy_ip=proxy_ip,
                    ua_hash=ua_hash,
                    canvas_hash=canvas_hash,
                    bound_at=now,
                    updated_at=now,
                )
            await self._persist()
        logger.debug(
            "[device_graph] 记录绑定 account=%s fp=%s ip=%s",
            account_id, fingerprint_hash[:12], proxy_ip,
        )

    async def detect_linkage(
        self,
        account_id: str,
        owner_of: Callable[[str], str | None] | None = None,
    ) -> LinkageReport:
        """检测账号是否与其他账号共享设备/IP/指纹/UA。

        Args:
            account_id: 被检测的账号 ID
            owner_of: 可选的**归属解析器**（account_id → user_id，解析不到返回 None）。
                给了它，"同一个用户名下的多个平台账号"就不再算跨账号关联 —— 一个人运营
                十几个平台是**本产品的前提**，那些账号天然同一台机器、同一个 UA；不作用域化，
                每次发布都会自己给自己判一次"跨会话关联"并自动冷却 1h（实测：16 个账号里
                UA 维度命中 3 组，掘金那次发布就是这样被自己拦下的）。
                **归属解析不到的候选一律照旧计入**（保守）：把"查不到主人"当成"同一个人"
                等于给关联检测开后门。不给该参数时行为与改动前逐字一致。

                指纹维度带**基数保护**（票1 A 档，2026-10-06 机主拍板）：被检测账号的
                fingerprint_hash 同值组超过 `_FINGERPRINT_CARDINALITY_THRESHOLD` 时判为
                退化指纹，该维度收起不判（等值多半是取值空间退化，不是同一设备）；
                收起事实与被收起账号数写进 `fingerprint_discriminating` /
                `fingerprint_withheld_count`，不得静默。

        Returns:
            LinkageReport(含关联账号列表 + 风险评分)
        """
        await self._ensure_loaded()
        async with self._lock:
            target = self._bindings.get(account_id)
            if target is None:
                return LinkageReport(account_id=account_id, is_linked=False)

            linked: list[dict[str, str]] = []
            linkage_types: list[str] = []
            risk = 0
            same_owner_skipped = 0
            fingerprint_withheld_count = 0
            self_owner = owner_of(account_id) if owner_of is not None else None

            # 票1 A 档:指纹维度基数保护 —— 先量"这枚哈希在图谱里有多少账号同值"。
            # 超阈 ⇒ 判为退化指纹(取值空间小,等值不构成"同一设备"的证据),
            # 指纹维度收起不判;IP/UA/Canvas 维度照旧。收起必须点数留痕(见 LinkageReport)。
            target_fp_hash = target.fingerprint_hash
            fingerprint_discriminating = True
            if target_fp_hash:
                fp_group_size = sum(
                    1 for b in self._bindings.values() if b.fingerprint_hash == target_fp_hash
                )
                if fp_group_size > _FINGERPRINT_CARDINALITY_THRESHOLD:
                    fingerprint_discriminating = False
                    logger.warning(
                        "[device_graph] 账号 %s 的指纹哈希同值组 %d 个(>阈值 %d):判为退化指纹,"
                        "指纹维度退出本次关联判定(基数保护,防指纹碰撞放大误报);其余维度照旧",
                        account_id, fp_group_size, _FINGERPRINT_CARDINALITY_THRESHOLD,
                    )

            for other_id, other in self._bindings.items():
                if other_id == account_id:
                    continue
                if owner_of is not None and self_owner is not None:
                    other_owner = owner_of(other_id)
                    if other_owner is not None and other_owner == self_owner:
                        same_owner_skipped += 1
                        continue

                reasons: list[str] = []

                # 检测 1:同指纹哈希(高危,+40)—— 退化指纹经基数保护收起(票1 A 档)
                if (target_fp_hash
                        and target_fp_hash == other.fingerprint_hash):
                    if not fingerprint_discriminating:
                        # 收起但必须点数留痕:静默收起与"没这一维"在账面上同形。
                        fingerprint_withheld_count += 1
                    else:
                        reasons.append("fingerprint_hash")
                        if "fingerprint" not in linkage_types:
                            linkage_types.append("fingerprint")

                # 检测 2:同代理 IP(高危,+35)
                if (target.proxy_ip
                        and target.proxy_ip == other.proxy_ip
                        and target.proxy_ip != "direct"):
                    reasons.append("proxy_ip")
                    if "ip" not in linkage_types:
                        linkage_types.append("ip")

                # 检测 3:同 UA 哈希(中危,+20)
                if (target.ua_hash
                        and target.ua_hash == other.ua_hash):
                    reasons.append("ua_hash")
                    if "ua" not in linkage_types:
                        linkage_types.append("ua")

                # 检测 4:同 Canvas 哈希(高危,+30)
                if (target.canvas_hash
                        and target.canvas_hash == other.canvas_hash):
                    reasons.append("canvas_hash")
                    if "canvas" not in linkage_types:
                        linkage_types.append("canvas")

                if reasons:
                    linked.append({
                        "account_id": other_id,
                        "reasons": ",".join(reasons),
                    })
                    # 累加风险(每个关联账号)
                    if "fingerprint_hash" in reasons:
                        risk += 40
                    if "proxy_ip" in reasons:
                        risk += 35
                    if "ua_hash" in reasons:
                        risk += 20
                    if "canvas_hash" in reasons:
                        risk += 30

            risk = min(100, risk)
            is_linked = len(linked) > 0

            return LinkageReport(
                account_id=account_id,
                is_linked=is_linked,
                linked_accounts=linked,
                risk_score=risk,
                linkage_types=linkage_types,
                same_owner_skipped=same_owner_skipped,
                fingerprint_discriminating=fingerprint_discriminating,
                fingerprint_withheld_count=fingerprint_withheld_count,
            )

    async def clear_binding(self, account_id: str) -> None:
        """清除账号绑定记录(账号删除/重置时调用)。"""
        await self._ensure_loaded()
        async with self._lock:
            self._bindings.pop(account_id, None)
            await self._persist()

    async def get_all_bindings(self) -> list[AccountBinding]:
        """获取所有绑定记录(用于审计/调试)。"""
        await self._ensure_loaded()
        async with self._lock:
            return list(self._bindings.values())


# ---------------------------------------------------------------------------
# 全局单例
# ---------------------------------------------------------------------------

_global_guard: DeviceGraphGuard | None = None


def get_device_graph_guard() -> DeviceGraphGuard:
    """获取全局 DeviceGraphGuard 单例。"""
    global _global_guard
    if _global_guard is None:
        _global_guard = DeviceGraphGuard()
    return _global_guard


__all__ = [
    "AccountBinding",
    "LinkageReport",
    "DeviceGraphGuard",
    "get_device_graph_guard",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
