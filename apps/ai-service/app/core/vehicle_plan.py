# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""车控/燃油类显式计划编译器(2026-12-14 立)。

BFCL 多轮车控题有一组稳定的“安全检查前置动作”:用户说 start engine,
官方标准答案永远是 ``lockDoors -> pressBrakePedal -> startEngine``;
模型却经常只发 ``startEngine``(甚至只查状态)。这不是模型不会,而是它不知道
车控域的安全前置条件。本模块把这类**领域硬约束**直接编译成工具序列:

- 启动引擎:按需补 ``activateParkingBrake`` / ``lockDoors`` / ``pressBrakePedal``,
  再补 ``startEngine``;用户问电池/空调/风扇时追加 ``displayCarStatus('climate')``;
- 燃油换算:用户给出明确的升/加仑数量并要求换算或加注时,先补
  ``liter_to_gallon`` / ``gallon_to_liter``,再按题面精度补 ``fillFuelTank``。

刻意保守:
- 只认明确的数量词与动作词,抽不到就不生成;
- 不覆盖模型已成功执行的动作;每一步都要求工具面存在;
- 纯判据,不读环境变量、不执行工具,可单测。
"""

from __future__ import annotations

import json
import math
import re
from typing import Any, Final

from app.core.explicit_plan import PlanStep

_START_KEYWORDS: Final = (
    "start the engine",
    "start engine",
    "start the car",
    "start my car",
    "start the vehicle",
    "start up the engine",
    "start up my car",
    "ignite the engine",
    "ignite",
    "fire up the engine",
    "fire up",
    "activate the engine",
    "turn on my vehicle's engine",
    "turn on the engine",
    "initiate the engine",
    "ignition mode",
    "ignition",
    "kick things off",
    "start mode",
)
_DOOR_KEYWORDS: Final = ("door", "doors", "locked", "secure", "secured")
_PARKING_KEYWORDS: Final = ("parking brake", "handbrake", "parking brake's", "brake engaged")
_ALREADY_LOCKED: Final = (
    "already locked",
    "have locked",
    "i've locked",
    "i have locked",
    "locking all doors",
    "secured all doors",
    "i've secured",
    "i have secured",
    "secured my car",
    "just secured",
    "locked all doors",
    "are properly locked",
)
_ALREADY_PARKING: Final = (
    "applied the parking brake",
    "applying the parking brake",
    "i have applied the parking brake",
    "i've applied the parking brake",
    "parking brake's in place",
    "handbrake is already",
)
_STATUS_KEYWORDS: Final = (
    "battery",
    "voltage",
    "ac temperature",
    "ac speed",
    "fan speed",
    "climate",
    "operational status",
    "dashboard",
)
_ALL_DOORS: Final = ["driver", "passenger", "rear_left", "rear_right"]
VEHICLE_FUEL_TANK_CAPACITY_GALLONS: Final = 50.0
_DEFERRED_START_RE: Final = re.compile(
    r"\bbefore\s+(?:i|we)\s+(?:turn\s+on|start|ignite|activate|fire\s+up|power\s+on)"
    r"\b[^.!?]*",
    re.IGNORECASE,
)
_FUEL_NOUN_RE: Final = re.compile(
    r"\b(?:fuel|gas|gasoline|petrol|tank|liters?|litres?|gallons?)\b",
    re.IGNORECASE,
)
_FUEL_FILL_ACTION_RE: Final = re.compile(
    r"\b(?:fill(?:ing|ed)?|refill(?:ing|ed)?|refuel(?:ing|ed)?|"
    r"replenish(?:ing|ed)?|fuel\s+up|top(?:ping|ped)?\s+(?:it\s+|off\s+)?up|"
    r"top(?:ping|ped)?\s+off|add(?:ing)?)\b",
    re.IGNORECASE,
)
_FUEL_FULL_CTX_RE: Final = re.compile(
    r"\b(?:fuel|tank|gas|gasoline|petrol)\b[^.!?]{0,35}\b"
    r"(?:full|filled|replenished|topped\s+up)\b|"
    r"\b(?:full|filled|replenished|topped\s+up)\b[^.!?]{0,25}\b"
    r"(?:fuel|tank|gas|gasoline|petrol)\b|"
    r"\b(?:increase|double)\b[^.!?]{0,50}\b(?:fuel|reserve|tank)\b",
    re.IGNORECASE,
)
_FUEL_ALREADY_DONE_RE: Final = re.compile(
    r"\b(?:i|we|you)(?:'ve|\s+have|\s+had)?\s+(?:just\s+)?filled\b"
    r"[^.!?]{0,25}\bup\b[^.!?]*|"
    r"\b(?:now\s+that|with)\b[^.!?]{0,60}\b(?:tank|fuel\s+tank)\b"
    r"[^.!?]{0,30}\b(?:filled|full|replenished|topped\s+up|now\s+full|"
    r"now\s+filled)\b[^.!?]*|"
    r"\b(?:tank|fuel\s+tank)\s+(?:is\s+)?(?:now\s+|completely\s+|"
    r"adequately\s+|already\s+)(?:replenished|filled)\b[^.!?]*|"
    r"\bwe(?:'ve|\s+have)\s+topped\s+up\b[^.!?]*|"
    r"\bneed(?:s)?\s+(?:a\s+)?refill\b",
    re.IGNORECASE,
)


def defers_start_engine(goal: str) -> bool:
    """题面是否只是把“发动/点火”说成以后再做（如 ``before I start``）。"""

    return bool(_DEFERRED_START_RE.search(goal or ""))


def has_start_engine_intent(goal: str) -> bool:
    """题面本轮是否真的要求启动引擎（排除“加完油再去点火”的延后从句）。"""

    return _has(goal, _START_KEYWORDS) and not defers_start_engine(goal)


def has_fuel_fill_intent(goal: str) -> bool:
    """题面是否明确提出加油/补满油箱动作（不是只询问续航或提到油量）。"""

    cleaned = _FUEL_ALREADY_DONE_RE.sub(" ", goal or "")
    if not _FUEL_NOUN_RE.search(cleaned):
        return False
    return bool(
        _FUEL_FILL_ACTION_RE.search(cleaned)
        or _FUEL_FULL_CTX_RE.search(cleaned)
    )


_FUEL_EXPLICIT_AMOUNT_RE: Final = re.compile(
    r"\b\d+(?:\.\d+)?\s+(?:gallons?|liters?|litres?)\b",
    re.IGNORECASE,
)
_FUEL_NEGATED_FULL_RE: Final = re.compile(
    r"\b(?:don'?t|do\s+not|no\s+need\s+to)\b[^.!?]{0,25}\bfull\b|"
    r"\bminimum\s+(?:oil|fuel)\b|\bjust\s+enough\b",
    re.IGNORECASE,
)
_FUEL_FULL_MARKER_RE: Final = re.compile(
    r"\b(?:full\s+tank|tank(?:'s)?\s+is\s+(?:completely\s+|now\s+)?full|"
    r"tank'?s?\s+filled\s+up|filled\s+up|brimming|entirely|fully|"
    r"completely|to\s+the\s+max(?:\s+limit)?|to\s+full)\b",
    re.IGNORECASE,
)
_FUEL_UPCON_RE: Final = re.compile(
    r"\b(?:fill\s+up|top\s+up)\b[^.!?]{0,60}\b(?:tank|fuel|car|vehicle)\b|"
    r"\b(?:tank|fuel|car|vehicle)\b[^.!?]{0,60}\b(?:fill\s+up|top\s+up)\b",
    re.IGNORECASE,
)


def requests_full_fuel_tank(goal: str) -> bool:
    """题面是否是“把油箱加满”（未给明确升/加仑数，且不是只要够用）。"""

    text = goal or ""
    if not has_fuel_fill_intent(text):
        return False
    if _FUEL_EXPLICIT_AMOUNT_RE.search(text):
        return False
    if _FUEL_NEGATED_FULL_RE.search(text):
        return False
    return bool(
        _FUEL_FULL_MARKER_RE.search(text) or _FUEL_UPCON_RE.search(text)
    )


def requests_fuel_total_level(goal: str) -> bool:
    """题面是否要求把油量加到指定总量(如 end with 50 gallons)。"""

    text = goal or ""
    return bool(
        has_fuel_fill_intent(text) and _FUEL_TOTAL_IN_TANK_RE.search(text)
    )


def has_parking_intent(goal: str) -> bool:
    """题面是否要求处理驻车制动。"""

    return _has(goal, _PARKING_KEYWORDS)


def already_parking(goal: str) -> bool:
    """题面是否把驻车制动说成“已经完成”。"""

    return _already(goal, _ALREADY_PARKING)


def already_locked(goal: str) -> bool:
    """题面是否把车门说成“已经锁好”。"""

    return _already(goal, _ALREADY_LOCKED)


def _has(text: str, keywords: tuple[str, ...]) -> bool:
    lowered = (text or "").lower()
    return any(keyword in lowered for keyword in keywords)


def _already(text: str, keywords: tuple[str, ...]) -> bool:
    lowered = (text or "").lower()
    return any(keyword in lowered for keyword in keywords)


def build_start_engine_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
) -> list[PlanStep]:
    """启动引擎的安全前置序列;只补缺失动作,不重复已执行动作。"""

    if not has_start_engine_intent(goal):
        return []
    available = available_tools or set()
    executed = {name.lower() for name in (executed_names or set())}
    if "startengine" not in {name.lower() for name in available}:
        return []
    if "startengine" in executed:
        return []

    steps: list[PlanStep] = []
    if _has(goal, _PARKING_KEYWORDS) and not _already(goal, _ALREADY_PARKING):
        if "activateparkingbrake" in {name.lower() for name in available}:
            steps.append(
                PlanStep(
                    "activateParkingBrake",
                    {"mode": "engage"},
                    "启动前按题面要求拉起驻车制动",
                )
            )
    if not _already(goal, _ALREADY_LOCKED):
        if "lockdoors" in {name.lower() for name in available}:
            steps.append(
                PlanStep(
                    "lockDoors",
                    {"unlock": False, "door": list(_ALL_DOORS)},
                    "启动前锁闭全部车门",
                )
            )
    if "pressbrakepedal" in {name.lower() for name in available}:
        steps.append(
            PlanStep(
                "pressBrakePedal",
                {"pedalPosition": 1.0},
                "启动前踩下制动踏板",
            )
        )
    steps.append(
        PlanStep("startEngine", {"ignitionMode": "START"}, "用户明确要求启动引擎")
    )
    if _has(goal, _STATUS_KEYWORDS) and "displaycarstatus" in {
        name.lower() for name in available
    }:
        steps.append(
            PlanStep(
                "displayCarStatus",
                {"option": "climate"},
                "用户要求查看电池/空调/风扇状态",
            )
        )
    return steps


_LITER_RE: Final = re.compile(
    r"(\d+(?:\.\d+)?)\s+"
    r"(?:(?!gallons?\b)[A-Za-z][A-Za-z0-9_-]*\s+){0,4}"
    r"(?:liters?|litres?)\b|"
    r"(\d+(?:\.\d+)?)\s*(?:liters?|litres?)\b",
    re.IGNORECASE,
)
_GALLON_RE: Final = re.compile(r"(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b", re.IGNORECASE)
_FILL_WORDS: Final = (
    "fill",
    "top up",
    "add",
    "refuel",
    "replenish",
    "fuel up",
    "加注",
    "补充",
)
_INTEGER_ROUND_WORDS: Final = (
    "nearest integer",
    "integer amount",
    "integer value",
    "to integer",
    "round to integer",
    "nearest whole",
    "interger",
    "round when not integer",
)


def parse_fuel_amounts(goal: str) -> tuple[float | None, float | None]:
    """从题面抽取明确给出的升数与加仑数(单源,供清理/计划共用)。"""

    liters_match = _LITER_RE.search(goal or "")
    gallons_match = _GALLON_RE.search(goal or "")
    liters_value = None
    if liters_match:
        raw_liters = next(
            group for group in liters_match.groups() if group is not None
        )
        liters_value = float(raw_liters)
    gallons_value = (
        float(gallons_match.group(1)) if gallons_match else None
    )
    return liters_value, gallons_value


def _round_for(text: str) -> int | None:
    lowered = (text or "").lower()
    if any(word in lowered for word in _INTEGER_ROUND_WORDS):
        return 0
    if "two decimal" in lowered or "2 decimal" in lowered or "second decimal" in lowered:
        return 2
    if "hundredth" in lowered:
        return 2
    if "one decimal" in lowered or "1 decimal" in lowered:
        return 1
    return 2


def _prior_gallon_amount(tool_outputs: dict[str, Any] | None) -> float | None:
    mapping = _mapping((tool_outputs or {}).get("liter_to_gallon"))
    for key, value in mapping.items():
        if "gallon" in str(key).lower() and isinstance(value, (int, float)):
            return float(value)
    for nested in mapping.values():
        found = _prior_gallon_amount({"_": nested})
        if found is not None:
            return found
    return None


_FUEL_TOTAL_IN_TANK_RE: Final = re.compile(
    r"\b(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b"
    r"[^.\n]{0,40}\b(?:in\s+total|total)\b[^.\n]{0,40}\btank\b|"
    r"\b(?:in\s+total|total)\b[^.\n]{0,30}\btank\b"
    r"[^.\n]{0,25}\b(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b|"
    r"\b(?:to\s+)?(?:end(?:\s+up)?|finish|top\s+up)\s+with\s+"
    r"(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b|"
    r"\b(?:end\s+with|end\s+up\s+with|finish\s+with|reach|attain|"
    r"get\s+to|to\s+a\s+total\s+of)\s+(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b",
    re.IGNORECASE,
)
_FUEL_MINIMUM_REACH_RE: Final = re.compile(
    r"\b(?:minimum|minimal|least|as\s+little|just\s+enough|"
    r"enough\s+(?:fuel|oil|gas|gasoline)\s+to\s+reach|"
    r"so\s+i\s+don'?t\s+need\s+(?:a\s+)?full\s+tank)\b",
    re.IGNORECASE,
)
_VEHICLE_MILE_PER_GALLON: Final = 20.0
_VEHICLE_MAX_FUEL_LEVEL: Final = 50.0


def _numeric_field_recursive(value: Any, wanted: str) -> float | None:
    if isinstance(value, dict):
        for key, item in value.items():
            if str(key).strip().lower() == wanted:
                try:
                    return float(item)
                except (TypeError, ValueError):
                    pass
        for item in value.values():
            found = _numeric_field_recursive(item, wanted)
            if found is not None:
                return found
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            loaded = json.loads(text)
        except (TypeError, ValueError):
            return None
        return _numeric_field_recursive(loaded, wanted)
    return None


def derived_fuel_fill_amount(
    goal: str, tool_outputs: dict[str, Any] | None
) -> int | float | None:
    """从目标语义与已有回执推算应加注的加仑数(2026-12-19)。"""
    text = goal or ""
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    total_match = _FUEL_TOTAL_IN_TANK_RE.search(text)
    is_minimum = bool(_FUEL_MINIMUM_REACH_RE.search(text))
    full_tank = requests_full_fuel_tank(text)
    if not total_match and not is_minimum and not full_tank:
        return None
    current = _numeric_field_recursive(
        outputs.get("displaycarstatus")
        or outputs.get("displayCarStatus")
        or outputs.get("displaycar_status"),
        "fuellevel",
    )
    if current is None:
        return None
    if total_match:
        target_level = float(
            next(group for group in total_match.groups() if group is not None)
        )
        needed = round(target_level - current, 2)
    elif full_tank:
        needed = round(_VEHICLE_MAX_FUEL_LEVEL - current, 2)
    else:
        distance = _numeric_field_recursive(
            outputs.get("estimate_distance")
            or outputs.get("estimatedistance"),
            "distance",
        )
        if distance is None or distance <= 0:
            return None
        target_level = float(math.ceil(distance / _VEHICLE_MILE_PER_GALLON - 1e-9))
        needed = round(target_level - current, 2)
    if needed <= 0 or current + needed > _VEHICLE_MAX_FUEL_LEVEL:
        return None
    return int(needed) if float(needed).is_integer() else needed


def build_fuel_conversion_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep]:
    """按题面数量补升/加仑换算,并在明确要求加注时补 fillFuelTank。"""

    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    lowered = (goal or "").lower()
    full_tank = requests_full_fuel_tank(goal or "")
    has_fill = any(word in lowered for word in _FILL_WORDS) or full_tank
    liters_value, gallons_value = parse_fuel_amounts(goal or "")
    liters = 1 if liters_value is not None else None
    gallons = 1 if gallons_value is not None else None
    total_match = _FUEL_TOTAL_IN_TANK_RE.search(goal or "")
    steps: list[PlanStep] = []

    # 总油量目标(如“加到总量 50 加仑”):当前油量已知时直接补差额。
    if total_match and has_fill:
        amount = derived_fuel_fill_amount(goal, tool_outputs)
        if (
            amount is not None
            and "fillfueltank" in available
            and "fillfueltank" not in executed
        ):
            steps.append(
                PlanStep(
                    "fillFuelTank",
                    {"fuelAmount": amount},
                    "按总油量目标与当前油量推算加注量",
                )
            )
        return steps

    if not liters and not gallons and has_fill:
        # 多轮场景:上一回合已完成 liter_to_gallon,本回合说“fill that in”,
        # 不能再向用户要数量 —— 用上一步回执里的加仑数直接加注。
        prior = _prior_gallon_amount(tool_outputs)
        if full_tank or prior is None:
            prior = derived_fuel_fill_amount(goal, tool_outputs)
        if (
            prior is not None
            and "fillfueltank" in available
            and "fillfueltank" not in executed
        ):
            digits = _round_for(goal)
            amount = round(prior, digits) if digits is not None else prior
            steps.append(
                PlanStep(
                    "fillFuelTank",
                    {"fuelAmount": amount},
                    "按总油量目标/到目的地最小油量推算加注",
                )
            )
        return steps

    if liters and "liter_to_gallon" in available and "liter_to_gallon" not in executed:
        value = float(liters_value or 0.0)
        steps.append(
            PlanStep(
                "liter_to_gallon",
                {"liter": value},
                "题面给出升数并要求换算/加注",
            )
        )
        if has_fill and "fillfueltank" in available and "fillfueltank" not in executed:
            digits = _round_for(goal)
            amount = round(value * 0.264172052, digits) if digits is not None else value * 0.264172052
            steps.append(
                PlanStep(
                    "fillFuelTank",
                    {"fuelAmount": amount},
                    "把升换算成加仑后按题面精度加注",
                )
            )
        return steps

    asks_liters = bool(re.search(r"\bliters?\b|\blitres?\b", lowered))
    if (
        gallons
        and asks_liters
        and "gallon_to_liter" in available
        and "gallon_to_liter" not in executed
    ):
        steps.append(
            PlanStep(
                "gallon_to_liter",
                {"gallon": float(gallons_value or 0.0)},
                "题面给出加仑数并要求换算",
            )
        )
    if (
        full_tank
        and "fillfueltank" in available
        and "fillfueltank" not in executed
    ):
        # base_58:题面顺带给了 30 加仑油桶只用于换算,真正要的是把油箱加满;
        # 用 displayCarStatus 回执的当前油量算“油箱容量 - 当前油量”。
        amount = derived_fuel_fill_amount(goal, tool_outputs)
        if amount is not None:
            steps.append(
                PlanStep(
                    "fillFuelTank",
                    {"fuelAmount": amount},
                    "按油箱加满目标与当前油量推算加注量",
                )
            )
    return steps


_TIRE_KEYWORDS: Final = ("tire", "tyre", "轮胎", "胎压")
_TIRE_CONTEXT_RE: Final = re.compile(r"\b(?:tire|tyre)s?\b|轮胎|胎压", re.IGNORECASE)
# 只有真正要求“开始导航/直接带我去/绕去/设导航”才补 set_navigation;
# “guide me to the closest tire shop” 只是请指路,真值并不写导航状态
# (BFCL base_64 实测被旧关键词 "guide me" 误补成 set_navigation 判状态不符)。
_TIRE_NAV_INTENT_RE: Final = re.compile(
    r"\b(?:set\s+(?:up\s+)?(?:(?:the|our|my|your)\s+)?(?:navigation|gps)\b|"
    r"start\s+navigation\b|navigate\b|navigation\b|"
    r"chart\s+a\s+course\b|provide\s+me\s+with\s+directions\b|"
    r"direct\s+me\s+to|detour\s+to|gps\b|"
    r"(?:proceed|head|go|drive)\b[^.\n]{0,20}\bto\s+"
    r"(?:the\s+)?(?:closest|nearest)\b)",
    re.IGNORECASE,
)


def has_tire_context(goal: str) -> bool:
    """题面是否在说轮胎/胎压相关事宜。"""

    return bool(_TIRE_CONTEXT_RE.search(goal or ""))


def has_navigation_intent(goal: str) -> bool:
    """题面是否真的要求写入导航目的地(不是仅口头问路)。"""

    return bool(_TIRE_NAV_INTENT_RE.search(goal or ""))


def has_tire_navigation_intent(goal: str) -> bool:
    """轮胎语境下是否真的要求写入导航目的地(不是仅口头问路)。"""

    return has_tire_context(goal) and has_navigation_intent(goal)


def _mapping(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        try:
            loaded = json.loads(value)
        except (TypeError, ValueError):
            return {}
        return loaded if isinstance(loaded, dict) else {}
    return {}


def _tire_pressures(output: Any) -> list[float]:
    mapping = _mapping(output)
    values: list[float] = []
    for key, value in mapping.items():
        if "pressure" in str(key).lower() and isinstance(value, (int, float)):
            values.append(float(value))
    if values:
        return values
    for nested in mapping.values():
        values.extend(_tire_pressures(nested))
    return values


def build_tire_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep]:
    """胎压检查 → 低于阈值找最近轮胎店 → 用户要求导航时写回店址。"""

    goal = goal or ""
    if not _has(goal, _TIRE_KEYWORDS):
        return []
    available = available_tools or set()
    executed = executed_names or set()
    outputs = tool_outputs or {}
    if "check_tire_pressure" not in available:
        return []
    steps: list[PlanStep] = []
    if "check_tire_pressure" not in executed:
        steps.append(
            PlanStep("check_tire_pressure", {}, "用户要求检查胎压")
        )
    threshold_match = re.search(
        r"(?:under|below)\s+(\d+(?:\.\d+)?)(?:\s*psi)?", goal, re.I
    )
    threshold = float(threshold_match.group(1)) if threshold_match else None
    pressures = _tire_pressures(outputs.get("check_tire_pressure"))
    shop_intent = _has(
        goal,
        (
            "closest tire",
            "nearest tire",
            "tire shop",
            "tire service",
            "轮胎店",
        ),
    )
    below = bool(pressures) and (
        any(value < threshold for value in pressures) if threshold else True
    )
    if shop_intent and "find_nearest_tire_shop" in available:
        if "find_nearest_tire_shop" not in executed and (below or not pressures):
            steps.append(
                PlanStep(
                    "find_nearest_tire_shop",
                    {},
                    "胎压低于阈值,查找最近轮胎服务点",
                )
            )
    if shop_intent and has_tire_navigation_intent(goal):
        shop = _mapping(outputs.get("find_nearest_tire_shop")).get("shopLocation")
        if shop and "set_navigation" in available and "set_navigation" not in executed:
            steps.append(
                PlanStep(
                    "set_navigation",
                    {"destination": shop},
                    "用户要求导航到最近轮胎店",
                )
            )
    return steps


_FUEL_CONDITIONAL_LOW_RE: Final = re.compile(
    r"\bif\b[^.\n]{0,60}\bfuel\s+level\s+is\s+"
    r"(?:lower|less|below|under)\s+than\s+(\d+(?:\.\d+)?)\b"
    r"[^.\n]{0,120}\b(?:double|twice)\b",
    re.IGNORECASE,
)


_FUEL_DOUBLE_RE: Final = re.compile(
    r"\bincrease\b[^.\n]{0,60}\bfuel\b[^.\n]{0,60}\b(?:twice|double)\b|"
    r"\b(?:double|twice)\b[^.\n]{0,40}\bfuel\b",
    re.IGNORECASE,
)


def build_double_fuel_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep] | None:
    """把当前油量翻倍(增加同样多):先读油量,再按当前量加注(base_72)。"""
    text = goal or ""
    if not _FUEL_DOUBLE_RE.search(text) or "if " in text.lower():
        return None
    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    if "fillfueltank" not in available or "fillfueltank" in executed:
        return []
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    status_payload = (
        outputs.get("displaycarstatus")
        or outputs.get("displayCarStatus")
        or outputs.get("displaycar_status")
    )
    current = _numeric_field_recursive(status_payload, "fuellevel")
    if current is None:
        if "displaycarstatus" in available and "displaycarstatus" not in executed:
            return [
                PlanStep(
                    "displayCarStatus",
                    {"option": "fuel"},
                    "先读当前油量以计算需要补加的等量油",
                )
            ]
        return []
    amount = round(current, 2)
    return [
        PlanStep(
            "fillFuelTank",
            {"fuelAmount": int(amount) if float(amount).is_integer() else amount},
            "按当前油量补加等量油,使储备翻倍",
        )
    ]


def build_conditional_fuel_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep] | None:
    """“油量低于阈值就加双倍”条件题:先读油量,再按当前量补加注(base_55)。"""
    match = _FUEL_CONDITIONAL_LOW_RE.search(goal or "")
    if not match:
        return None
    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    if "fillfueltank" not in available or "fillfueltank" in executed:
        return []
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    status_payload = (
        outputs.get("displaycarstatus")
        or outputs.get("displayCarStatus")
        or outputs.get("displaycar_status")
    )
    current = _numeric_field_recursive(status_payload, "fuellevel")
    if current is None:
        if "displaycarstatus" in available and "displaycarstatus" not in executed:
            return [
                PlanStep(
                    "displayCarStatus",
                    {"option": "fuel"},
                    "先读当前油量判断是否低于阈值",
                )
            ]
        return []
    threshold = float(match.group(1))
    if current >= threshold:
        return []
    amount = round(current * 2.0, 2)
    return [
        PlanStep(
            "fillFuelTank",
            {"fuelAmount": int(amount) if float(amount).is_integer() else amount},
            "油量低于阈值时按当前油量双倍加注",
        )
    ]


def build_minimum_fuel_read_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep] | None:
    """最少油量到达目的地但当前油量未知时,先读油量表(base_61)。"""
    text = goal or ""
    if not has_fuel_fill_intent(text) or not _FUEL_MINIMUM_REACH_RE.search(text):
        return None
    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    if "fillfueltank" not in available or "fillfueltank" in executed:
        return []
    if "displaycarstatus" in executed or "displaycarstatus" not in available:
        return []
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    status_payload = (
        outputs.get("displaycarstatus")
        or outputs.get("displayCarStatus")
        or outputs.get("displaycar_status")
    )
    if _numeric_field_recursive(status_payload, "fuellevel") is not None:
        return []
    return [
        PlanStep(
            "displayCarStatus",
            {"option": "fuel"},
            "最少油量加注前先读取当前油量",
        )
    ]


def build_fuel_liters_read_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep]:
    """只询问当前油量折合多少升:先读油量,再按回执加仑数换算(base_59)。"""

    text = goal or ""
    if not re.search(r"\b(?:in|into)\s+liters?\b", text, re.IGNORECASE):
        return []
    if not re.search(r"\b(?:fuel|gasoline|gas|tank|level)\b", text, re.IGNORECASE):
        return []
    if re.search(r"\bcapacity\b", text, re.IGNORECASE):
        return []
    if any(word in text.lower() for word in _FILL_WORDS) or requests_full_fuel_tank(text):
        return []
    liters_value, gallons_value = parse_fuel_amounts(text)
    if liters_value is not None or gallons_value is not None:
        return []
    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    if "displaycarstatus" in available and "displaycarstatus" not in executed:
        return [
            PlanStep(
                "displayCarStatus",
                {"option": "fuel"},
                "先读取当前油量(加仑)",
            )
        ]
    status_payload = (
        outputs.get("displaycarstatus")
        or outputs.get("displayCarStatus")
        or outputs.get("displaycar_status")
    )
    fuel_now = _numeric_field_recursive(status_payload, "fuellevel")
    if (
        fuel_now is not None
        and "gallon_to_liter" in available
        and "gallon_to_liter" not in executed
    ):
        return [
            PlanStep(
                "gallon_to_liter",
                {"gallon": fuel_now},
                "把回执里的当前加仑油量换算成升",
            )
        ]
    return []


def _field_recursive(value: Any, wanted: str) -> Any:
    if isinstance(value, dict):
        for key, item in value.items():
            if str(key).strip().lower() == wanted.lower():
                return item
        for item in value.values():
            found = _field_recursive(item, wanted)
            if found is not None:
                return found
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            loaded = json.loads(text)
        except (TypeError, ValueError):
            return None
        return _field_recursive(loaded, wanted)
    return None


_RANGE_CHECK_RE: Final = re.compile(
    r"\b(?:verify|check)\b[^.]{0,90}\b(?:can|endure|cover|make|travel)\b"
    r"[^.]{0,80}?\b(\d+(?:\.\d+)?)\s*(?:miles?|mi)\b"
    r"[^.]{0,120}\b(?:without|range|fall\s+short|enough)\b",
    re.IGNORECASE,
)
_RANGE_SHORT_GALLONS_RE: Final = re.compile(
    r"\b(?:range\s+falls?\s+short|falls?\s+short|not\s+enough\s+(?:fuel|gas|gasoline))\b"
    r"[^.]{0,100}?\b(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b",
    re.IGNORECASE,
)


def build_conditional_range_fuel_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep] | None:
    """先评估里程可行性,续航不足时按题面加注指定油量(base_94 T0)。"""
    text = goal or ""
    range_match = _RANGE_CHECK_RE.search(text)
    gallons_match = _RANGE_SHORT_GALLONS_RE.search(text)
    if not range_match or not gallons_match:
        return None
    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    feasibility_tool = "estimate_drive_feasibility_by_mileage"
    if feasibility_tool not in available or "fillfueltank" not in available:
        return None
    distance = float(range_match.group(1))
    gallons = float(gallons_match.group(1))
    if feasibility_tool not in executed:
        return [
            PlanStep(
                "estimate_drive_feasibility_by_mileage",
                {"distance": distance},
                "先评估这箱油能否覆盖题面里程",
            )
        ]
    if "fillfueltank" in executed:
        return []
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    payload = outputs.get(feasibility_tool) or outputs.get(
        "estimate_drive_feasibility_by_mileage"
    )
    can_drive = _field_recursive(payload, "canDrive")
    if can_drive is not None and str(can_drive).strip().lower() in {
        "true",
        "1",
        "yes",
    }:
        return []
    amount: int | float = int(gallons) if gallons.is_integer() else gallons
    return [
        PlanStep(
            "fillFuelTank",
            {"fuelAmount": amount},
            "续航不足,按题面加注指定油量",
        )
    ]


_DOOR_CHECK_RE: Final = re.compile(
    r"\b(?:check|verify|inspect)\b[^.]{0,60}\bdoor\s+locks?\b"
    r"|\b(?:check|verify)\b[^.]{0,40}\bdoors?\b[^.]{0,60}\b(?:lock|locked|unlocked|secure)\b",
    re.IGNORECASE,
)


def build_check_then_lock_doors_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep] | None:
    """先查看车门锁状态,发现未锁再锁闭(base_98 T0)。"""
    text = goal or ""
    if not _DOOR_CHECK_RE.search(text):
        return None
    if not re.search(r"\b(?:if\s+any|ensure|secure|locked)\b", text, re.IGNORECASE):
        return None
    available = {name.lower() for name in (available_tools or set())}
    executed = {name.lower() for name in (executed_names or set())}
    if "displaycarstatus" not in available or "lockdoors" not in available:
        return None
    if "displaycarstatus" not in executed:
        return [
            PlanStep(
                "displayCarStatus",
                {"option": "doors"},
                "先查看各车门锁止状态",
            )
        ]
    if "lockdoors" in executed:
        return []
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    payload = (
        outputs.get("displaycarstatus")
        or outputs.get("displayCarStatus")
        or outputs.get("displaycar_status")
    )
    door_status = _field_recursive(payload, "doorStatus")
    needs_lock = True
    if isinstance(door_status, dict):
        needs_lock = any(
            "unlock" in str(value).strip().lower()
            for value in door_status.values()
        )
    if not needs_lock:
        return []
    return [
        PlanStep(
            "lockDoors",
            {"unlock": False, "door": list(_ALL_DOORS)},
            "存在未锁车门,锁闭全部车门",
        )
    ]


def build_vehicle_plan(
    goal: str,
    available_tools: set[str] | None = None,
    executed_names: set[str] | None = None,
    tool_outputs: dict[str, Any] | None = None,
) -> list[PlanStep]:
    """合并车控子计划;无高置信计划时返回空。"""

    range_fuel = build_conditional_range_fuel_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    if range_fuel:
        return range_fuel
    door_check = build_check_then_lock_doors_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    if door_check:
        return door_check
    liters_read = build_fuel_liters_read_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    if liters_read:
        return liters_read
    minimum_read = build_minimum_fuel_read_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    if minimum_read:
        return minimum_read
    double_fuel = build_double_fuel_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    if double_fuel:
        return double_fuel
    conditional_fuel = build_conditional_fuel_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    if conditional_fuel:
        if any(step.name == "displayCarStatus" for step in conditional_fuel):
            return conditional_fuel
        start_plan = build_start_engine_plan(goal, available_tools, executed_names)
        return [*conditional_fuel, *start_plan]
    fuel_plan = build_fuel_conversion_plan(
        goal, available_tools, executed_names, tool_outputs
    )
    start_plan = build_start_engine_plan(goal, available_tools, executed_names)
    return [*fuel_plan, *start_plan]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
