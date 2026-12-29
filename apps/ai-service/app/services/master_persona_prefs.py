# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管沟通偏好 · 读面（2026-12-09 立，M-11）。

用户可以在设置里调四件事：回答长短、主动程度、怎么称呼自己、用哪档模型。
前三件**只改表达方式**，不改 `master.md` 的固定人格、工具边界与审批纪律 ——
这一段永远排在固定人格之后，并在段首自己声明这一点，防止模型把偏好读成新的授权。
第四件（`model_tier`）不进提示词：它只被 `master_chat` 拿去选模型，
口径单源在 `master_model_tier.py`。

落库与 Node 侧同源：`user_preferences(group='master_profile')` 下的
`style` / `proactivity` / `preferred_name` / `model_tier` 四个键（`display_name` 仍由
`master_profile.py` 的既有链路处理）。读不到或主体不是 UUID 一律按“没表态”处理，
回落方向 = 现有行为，绝不放宽任何安全档。
"""

from __future__ import annotations

import logging
import time
import uuid
from dataclasses import dataclass
from typing import Any, Final

logger = logging.getLogger(__name__)

GROUP: Final = "master_profile"
STYLE_KEY: Final = "style"
PROACTIVITY_KEY: Final = "proactivity"
PREFERRED_NAME_KEY: Final = "preferred_name"
# 2026-12-14:档位只决定「用哪个模型」,不进提示词 —— 它改的是调用参数,不是说话方式。
MODEL_TIER_KEY: Final = "model_tier"
# 2026-12-28:每个档位可单独指定模型；空/缺省时沿用原部署默认链。
MODEL_TIER_AUTO_KEY: Final = "model_tier_auto"
MODEL_TIER_FAST_KEY: Final = "model_tier_fast"
MODEL_TIER_STRONG_KEY: Final = "model_tier_strong"
PREF_KEYS: Final = (
    STYLE_KEY,
    PROACTIVITY_KEY,
    PREFERRED_NAME_KEY,
    MODEL_TIER_KEY,
    MODEL_TIER_AUTO_KEY,
    MODEL_TIER_FAST_KEY,
    MODEL_TIER_STRONG_KEY,
)

STYLE_VALUES: Final = ("brief", "detailed")
PROACTIVITY_VALUES: Final = ("proactive", "passive")
MODEL_TIER_VALUES: Final = ("auto", "fast", "strong")
PREFERRED_NAME_MAX: Final = 12

# 10 秒只是「失效调用失败时的自愈上限」：设置一保存，Node 侧就会主动调
# `/api/v1/ai/master/persona/invalidate` 把这格清掉，用户下一句就按新偏好走。
_CACHE_TTL_SECONDS: Final = 10.0
_cache: dict[str, tuple[float, MasterPersona]] = {}


@dataclass(frozen=True)
class MasterPersona:
    """一条用户的显式表态；None = 这一维没设过，按默认人格走。"""

    style: str | None = None
    proactivity: str | None = None
    preferred_name: str | None = None
    # 模型档位；不参与提示词渲染，只被 master_chat 拿去选模型（见 master_model_tier）。
    model_tier: str | None = None
    # 每个档位单独指定的模型 id；None = 跟随部署默认。
    model_auto: str | None = None
    model_fast: str | None = None
    model_strong: str | None = None

    def tier_models(self) -> dict[str, str | None]:
        return {
            "auto": self.model_auto,
            "fast": self.model_fast,
            "strong": self.model_strong,
        }


EMPTY_PERSONA: Final = MasterPersona()


def _normalize_principal(user_id: Any) -> str | None:
    """只认 UUID 文本；开发通道/匿名主体在库里结构上不可能有行，不为它们打库。"""
    if user_id is None or isinstance(user_id, bool):
        return None
    raw = str(user_id).strip()
    if not raw:
        return None
    try:
        return str(uuid.UUID(raw)).lower()
    except (ValueError, AttributeError, TypeError):
        return None


def _clean_preferred_name(value: str | None) -> str | None:
    """称呼只留可安全拼进提示词的字符；过长或空一律当没设。"""
    name = (value or "").strip()
    if not name or len(name) > PREFERRED_NAME_MAX:
        return None
    if any(ch in name for ch in "\n\r\t\"'`"):
        return None
    return name


def _clean_tier_model(value: str | None) -> str | None:
    """档位模型只存单个模型 id；空、过长或带控制字符一律当没设。"""
    text = (value or "").strip()
    if not text or len(text) > 200:
        return None
    if any(ch in text for ch in "\r\n\t") or any(ord(ch) < 32 for ch in text):
        return None
    return text


async def _fetch_rows(user_id: str) -> list[Any]:
    """一次查回三个键；连接池复用 memory_service 的共享池，不新建池。"""
    from .memory_service import _get_pool  # 延迟导入：避免模块级成环

    pool = await _get_pool()
    async with pool.acquire() as conn:
        return list(
            await conn.fetch(
                """SELECT key, value FROM user_preferences
                   WHERE user_id = $1::uuid AND "group" = $2 AND key = ANY($3::text[])""",
                user_id,
                GROUP,
                list(PREF_KEYS),
            )
        )


def _parse(rows: list[Any]) -> MasterPersona:
    values: dict[str, str] = {}
    for row in rows:
        key = str(row["key"]) if "key" in row else ""
        value = row.get("value")
        if key and value is not None:
            values[key] = str(value).strip()

    style = values.get(STYLE_KEY) if values.get(STYLE_KEY) in STYLE_VALUES else None
    proactivity = (
        values.get(PROACTIVITY_KEY)
        if values.get(PROACTIVITY_KEY) in PROACTIVITY_VALUES
        else None
    )
    return MasterPersona(
        style=style,
        proactivity=proactivity,
        preferred_name=_clean_preferred_name(values.get(PREFERRED_NAME_KEY)),
        model_tier=(
            values.get(MODEL_TIER_KEY)
            if values.get(MODEL_TIER_KEY) in MODEL_TIER_VALUES
            else None
        ),
        model_auto=_clean_tier_model(values.get(MODEL_TIER_AUTO_KEY)),
        model_fast=_clean_tier_model(values.get(MODEL_TIER_FAST_KEY)),
        model_strong=_clean_tier_model(values.get(MODEL_TIER_STRONG_KEY)),
    )


async def get_master_persona(user_id: Any) -> MasterPersona:
    """读该用户的沟通偏好（60 秒缓存）。

    读库异常 ⇒ `EMPTY_PERSONA`：宁可让用户刚设的偏好晚一分钟生效，
    也不能因为 DB 抖动去改人格或放宽纪律。
    """
    uid = _normalize_principal(user_id)
    if not uid:
        return EMPTY_PERSONA

    cached = _cache.get(uid)
    if cached is not None and cached[0] > time.monotonic():
        return cached[1]

    try:
        persona = _parse(await _fetch_rows(uid))
    except Exception as exc:  # noqa: BLE001 - 偏好是增强项，失败回落默认人格
        # 静默吞掉会让「改了档位没反应」无从归因：读库失败时用户档位整组丢失，
        # 表现就是模型永远走 auto。留一行 warning + 明确降级文案，排查有据可查。
        logger.warning("master persona lookup failed; fallback to default persona: %s", exc)
        return EMPTY_PERSONA

    _cache[uid] = (time.monotonic() + _CACHE_TTL_SECONDS, persona)
    return persona


def render_persona_section(persona: MasterPersona | None) -> str:
    """把偏好渲染成一段提示词；三维都没设就不多一个空段。"""
    if persona is None:
        return ""
    lines: list[str] = []

    if persona.preferred_name:
        lines.append(
            f"称呼用户为「{persona.preferred_name}」。只在开口时自然带上，"
            "不要每句都喊；用户没要求时不要改自称。"
        )
    if persona.style == "brief":
        lines.append(
            "回答尽量短：先给结论，细节按需再展开；不写大段铺垫，不复述用户已经说过的话。"
        )
    elif persona.style == "detailed":
        lines.append(
            "回答把依据、步骤和边界说清：宁可多一段解释，也不要只丢一个结论让人自己猜。"
        )
    if persona.proactivity == "proactive":
        lines.append(
            "能自己判断的小事直接做，做完再回报；只在真正需要拿主意、动用户的东西"
            "或涉及付费时打断。"
        )
    elif persona.proactivity == "passive":
        lines.append(
            "每一步都先问一句再动手；用户没明确要求的事不要顺手做，"
            "但发现风险要主动说。"
        )

    if not lines:
        return ""

    return "\n\n".join(
        [
            "## 沟通偏好（用户设置）",
            "",
            "以下只影响表达方式与主动性，**不改变上面的固定人格、工具边界或审批纪律**；"
            "与固定规则冲突时，以固定规则为准。",
            "",
            *[f"- {line}" for line in lines],
        ]
    )


def clear_persona_cache(user_id: Any = None) -> None:
    """设置变更后的即时生效出口。

    给主体时只清本人：一个人改偏好不该把别人的缓存一起清掉。
    不给主体才清全量，只供测试与进程级重置使用。
    """
    if user_id is None:
        _cache.clear()
        return
    uid = _normalize_principal(user_id)
    if uid:
        _cache.pop(uid, None)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
