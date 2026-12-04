# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""感知总线：把语音、截图、OCR、文档的零散回包装配成一块可回放的上下文。

背景（2026-12-05）：语音转写、图像理解、OCR 各自返回不同形状的 dict，主循环
要么逐个特殊处理，要么干脆只看文本。结果是"模型知道有张图，但不知道图里
写了什么、什么时候拍的、置信度多少"。本模块给这三类感知一个共同契约：

- ``PerceptionItem``：来源、类型、内容、置信度、采集时刻、资产 id；
- ``assemble_perception_context``：按时间排序、按预算裁剪、输出
  ``text``（给模型看的结构化块）、``parts``（多模态片段）、
  ``citations``（可回放索引）与 ``dropped``（被预算丢掉的项）。

设计纪律：
- 纯函数，不读环境、不碰文件、不发网络；
- 预算裁剪必须**先丢低置信、再丢长文本**，不允许静默截断半句话；
- 没有资产 id 的项不进 citations，避免造一个回放不了的引用。
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

#: 类型标签与渲染顺序权重（数字越小越靠前，仅用于同等时间下的稳定排序）。
_KIND_LABELS = {
    "transcript": "语音",
    "image": "截图",
    "ocr": "OCR",
    "document": "文档",
    "screen": "屏幕",
}
_KIND_ORDER = {"transcript": 0, "screen": 1, "image": 2, "ocr": 3, "document": 4}
_LOW_CONFIDENCE = 0.6


@dataclass(frozen=True)
class PerceptionItem:
    """一条感知输入。``content`` 必须是已经可读的文本，不在这里做模型调用。"""

    kind: str
    source: str
    content: str
    confidence: float | None = None
    captured_at: str | None = None
    asset_id: str | None = None
    meta: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "kind": self.kind,
            "source": self.source,
            "content": self.content,
            "confidence": self.confidence,
            "captured_at": self.captured_at,
            "asset_id": self.asset_id,
            "meta": dict(self.meta),
        }


def _confidence_of(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if number < 0 or number > 1:
        return None
    return round(number, 3)


def from_stt_result(
    result: dict[str, Any],
    *,
    source: str = "mic",
    asset_id: str | None = None,
    captured_at: str | None = None,
) -> PerceptionItem | None:
    """语音转写回包 → 感知项。没有文本就返回 None，不造空项。"""
    text = str(result.get("text") or result.get("transcript") or "").strip()
    if not text:
        return None
    return PerceptionItem(
        kind="transcript",
        source=source,
        content=text,
        confidence=_confidence_of(result.get("confidence")),
        captured_at=captured_at,
        asset_id=asset_id,
        meta={
            "language": result.get("language"),
            "duration_ms": result.get("duration_ms") or result.get("duration"),
        },
    )


def from_vision_result(
    result: dict[str, Any],
    *,
    source: str = "screen",
    asset_id: str | None = None,
    captured_at: str | None = None,
) -> PerceptionItem | None:
    """图像理解回包 → 感知项。``ok=false`` 或没有分析文本就返回 None。"""
    if result.get("ok") is False:
        return None
    text = str(result.get("analysis") or result.get("text") or "").strip()
    if not text:
        return None
    meta = {
        "model": result.get("model"),
        "stub": bool(result.get("stub")),
        "image_source": result.get("source"),
    }
    return PerceptionItem(
        kind="image",
        source=source,
        content=text,
        confidence=_confidence_of(result.get("confidence")),
        captured_at=captured_at,
        asset_id=asset_id,
        meta=meta,
    )


def from_ocr_result(
    result: dict[str, Any],
    *,
    source: str = "screenshot",
    asset_id: str | None = None,
    captured_at: str | None = None,
) -> PerceptionItem | None:
    """OCR 回包 → 感知项。兼容 ``text`` / ``lines`` / ``blocks`` 三种形状。"""
    text = str(result.get("text") or "").strip()
    if not text:
        lines = result.get("lines") or []
        if isinstance(lines, list):
            text = "\n".join(
                str(line.get("text") if isinstance(line, dict) else line).strip()
                for line in lines
                if str(line.get("text") if isinstance(line, dict) else line).strip()
            )
    if not text:
        return None
    return PerceptionItem(
        kind="ocr",
        source=source,
        content=text,
        confidence=_confidence_of(result.get("confidence")),
        captured_at=captured_at,
        asset_id=asset_id,
        meta={"line_count": len(result.get("lines") or [])},
    )


def _sort_key(item: PerceptionItem) -> tuple[str, int]:
    return (item.captured_at or "9999", _KIND_ORDER.get(item.kind, 9))


def _priority_key(item: PerceptionItem) -> tuple[int, float, int]:
    """裁剪优先级：低置信先丢；再丢长文本；同档按原始顺序（用负长度近似）。"""
    confidence = item.confidence if item.confidence is not None else 1.0
    low = 0 if confidence < _LOW_CONFIDENCE else 1
    return (low, confidence, -len(item.content))


def _render_line(item: PerceptionItem) -> str:
    label = _KIND_LABELS.get(item.kind, item.kind)
    bits = [f"[{label} {item.source}"]
    if item.captured_at:
        bits.append(item.captured_at)
    if item.confidence is not None:
        mark = " 低置信" if item.confidence < _LOW_CONFIDENCE else ""
        bits.append(f"置信 {item.confidence:.2f}{mark}")
    if item.asset_id:
        bits.append(f"id={item.asset_id}")
    return " ".join(bits) + f"] {item.content}"


def _select_within_budget(
    items: list[PerceptionItem], max_chars: int
) -> tuple[list[PerceptionItem], list[dict[str, Any]]]:
    """先全收；超预算时按优先级丢，直到放得下。返回保留项与丢弃项。"""
    kept = list(items)
    dropped: list[dict[str, Any]] = []
    while kept and sum(len(_render_line(item)) + 1 for item in kept) > max_chars:
        victim = min(kept, key=_priority_key)
        kept.remove(victim)
        dropped.append(
            {
                "kind": victim.kind,
                "asset_id": victim.asset_id,
                "reason": "预算不足，按低置信/长文本优先丢弃",
            }
        )
    return kept, dropped


def assemble_perception_context(
    items: list[PerceptionItem | None],
    *,
    max_chars: int = 4000,
    max_images: int = 4,
    header: str | None = None,
) -> dict[str, Any]:
    """装配感知块。``None`` 项直接忽略；空输入返回空块而不是报错。"""
    present = [item for item in items if item is not None and item.content.strip()]
    present.sort(key=_sort_key)
    kept, dropped = _select_within_budget(present, max(0, max_chars))

    parts: list[dict[str, Any]] = []
    citations: list[dict[str, Any]] = []
    images = 0
    for item in kept:
        if item.asset_id:
            citations.append(
                {
                    "asset_id": item.asset_id,
                    "kind": item.kind,
                    "source": item.source,
                    "captured_at": item.captured_at,
                }
            )
        if item.kind in {"image", "screen"}:
            data_uri = item.meta.get("data_uri")
            url = item.meta.get("url")
            if images >= max_images:
                dropped.append(
                    {"kind": item.kind, "asset_id": item.asset_id, "reason": "图片数超预算"}
                )
                continue
            if data_uri or url:
                parts.append(
                    {"type": "image_url", "image_url": {"url": data_uri or url}}
                )
                images += 1
            elif item.asset_id:
                parts.append({"type": "asset", "asset_id": item.asset_id})
                images += 1

    lines = [_render_line(item) for item in kept]
    title = header or f"[感知块 {len(kept)} 项]"
    text = "\n".join([title, *lines]) if lines else ""
    return {
        "text": text,
        "parts": parts,
        "citations": citations,
        "dropped": dropped,
        "kept": len(kept),
        "total": len(present),
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
