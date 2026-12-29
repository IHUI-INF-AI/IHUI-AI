# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具结果图片交付(2026-11-14 立,遵循统一工程规范)。

`read_image` 的返回值只带小体积元数据(content_id/尺寸/字节数),图片本体经进程内
有界暂存交给 agent 循环:循环在本轮全部 tool 消息之后追加一条 role=user 的
多模态消息(OpenAI vision content 数组),并**读取即弹出**。这样做的两个硬原因:

1. `call_tool` 出口有 token 截断护栏,把 base64 放进工具正文会被截断成无效数据;
2. SSE `tool-result` 事件把结果原样下发前端,10MB 的 data URL 会撑爆单帧。

暂存有界(8 条)+ TTL(10 分钟)+ 弹出式消费,不构成跨会话通道;条目只含本次
read_image 已验证过的字节,循环取不到时就不注入(降级为纯文字元数据)。

与 外部实现 的差异如实记录:外部实现 把图片写入持久附件库并让 content block 引用 attachmentId;
IHUI 没有同一套附件库,这里用进程内有界暂存,续跑重放只回放文字元数据。
"""

from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Any

from app.core.bounded_ttl_store import BoundedTtlDict

#: 单张图片字节上限(与 vision_analyze 的本地文件上限同档)
MAX_IMAGE_BYTES = 10 * 1024 * 1024
#: 单边像素上限与解码像素总量上限(遵循统一工程规范)
MAX_IMAGE_DIMENSION = 12_000
MAX_IMAGE_PIXELS = 50_000_000
#: 暂存条数上限:一次工具轮最多交付几张图,超出按最旧逐出
IMAGE_STASH_KEYS = 8
#: 暂存寿命:循环在同一轮内取走;跨轮残留 10 分钟后自动过期
IMAGE_STASH_TTL_S = 600.0
#: 上下文中最多保留多少张内联图片(2026-11-23,对齐 DSH compaction-image-offload)。
#: 超出的最旧图片替换为带原路径的文本占位:视觉 token 不再计费,模型仍可按路径
#: 重新 read_image。4 张足以覆盖"最近几步都看图"的常见节奏,又不至于把窗口吃光。
IMAGE_INLINE_BUDGET = 4
#: 卸载占位以该前缀起首(测试与审计按它识别,不得改写)。
OFFLOADED_IMAGE_MARKER = "[image offloaded from context"

#: 聊天卡片缩略图的最长边与 JPEG 质量(g12:只服务前端可见性,追求体积小)
PREVIEW_MAX_EDGE = 320
PREVIEW_JPEG_QUALITY = 70

IMAGE_EXTENSIONS: dict[str, str] = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}

_PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
_JPEG_SIGNATURE = b"\xff\xd8\xff"

_PENDING: BoundedTtlDict = BoundedTtlDict(
    max_keys=IMAGE_STASH_KEYS,
    ttl_seconds=IMAGE_STASH_TTL_S,
    slide_on_read=False,
)


def sniff_image_media_type(data: bytes) -> str | None:
    """按文件头识别支持的图片格式(无扩展名文件同样可判)。"""
    if data.startswith(_PNG_SIGNATURE):
        return "image/png"
    if data.startswith(_JPEG_SIGNATURE):
        return "image/jpeg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def media_type_for_path(path: Path) -> str | None:
    """路径扩展名声明的图片格式;非图片扩展名返回 None。"""
    return IMAGE_EXTENSIONS.get(path.suffix.lower())


def prepare_image_file(path: Path) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """读取并校验图片文件,返回 (交付载荷, 错误)。

    校验与 外部实现 同序:扩展名声明 → 文件头签名 → 解码/降采样。扩展名与签名不一致
    直接拒绝(改错扩展名的文件交出去会让模型按错误格式理解内容)。无扩展名的
    文件按文件头识别(与 外部实现 一致)。
    """
    if path.suffix and media_type_for_path(path) is None:
        return None, {
            "errorCode": "IMAGE_UNSUPPORTED_FORMAT",
            "error": (
                f"{path.suffix.lower()} 扩展名不声明支持的图片格式;"
                "read_image 只接受 png/jpg/jpeg/webp/gif"
            ),
        }
    try:
        raw = path.read_bytes()
    except OSError as e:
        return None, {
            "errorCode": "FILE_NOT_FOUND",
            "error": f"读取图片失败: {e}",
        }
    if len(raw) > MAX_IMAGE_BYTES:
        return None, {
            "errorCode": "IMAGE_TOO_LARGE",
            "error": (f"图片过大({len(raw)} bytes > {MAX_IMAGE_BYTES});请先降采样再读取"),
        }
    media_type = sniff_image_media_type(raw)
    if media_type is None:
        return None, {
            "errorCode": "IMAGE_UNSUPPORTED_FORMAT",
            "error": "文件内容不是 PNG/JPEG/WebP/GIF;read_image 只接受这四种格式",
        }
    declared = media_type_for_path(path)
    if declared is not None and declared != media_type:
        return None, {
            "errorCode": "IMAGE_TYPE_MISMATCH",
            "error": (
                f"扩展名声明 {declared},但文件头实际是 {media_type};文件可能损坏或改错了扩展名"
            ),
        }

    return _encode_image(raw, media_type, path_label=str(path), name=path.name)


def prepare_image_bytes(
    raw: bytes,
    *,
    path_label: str = "",
    name: str = "",
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """校验内存中的图片字节(screenshot 等内联 base64 用),返回 (交付载荷, 错误)。"""
    media_type = sniff_image_media_type(raw)
    if media_type is None:
        return None, {
            "errorCode": "IMAGE_UNSUPPORTED_FORMAT",
            "error": "图片字节不是 PNG/JPEG/WebP/GIF",
        }
    return _encode_image(raw, media_type, path_label=path_label, name=name)


def _encode_image(
    raw: bytes, media_type: str, *, path_label: str, name: str
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """尺寸/像素闸 → image_preparation 降采样 → 交付载荷(file 与 inline 共用)。"""
    if len(raw) > MAX_IMAGE_BYTES:
        return None, {
            "errorCode": "IMAGE_TOO_LARGE",
            "error": (f"图片过大({len(raw)} bytes > {MAX_IMAGE_BYTES});请先降采样再读取"),
        }
    # 只读文件头拿尺寸(Pillow 惰性打开,不解码像素),先挡住解压炸弹与超大图;
    # 真正的降采样仍交给 image_preparation 单一实现,不在这里复算。
    try:
        import io

        from PIL import Image

        with Image.open(io.BytesIO(raw)) as probe:
            source_width, source_height = probe.size
            # EXIF Orientation:手机照片常见 6/8 —— 不转正会让模型看到躺倒的图,
            # 坐标换算也随之错位。带方向标签时先转正成 PNG 再交给降采样。
            try:
                orientation = int(probe.getexif().get(0x0112, 0) or 0)
            except Exception:  # noqa: BLE001 - EXIF 损坏按无方向处理
                orientation = 0
            if orientation not in (0, 1):
                from PIL import ImageOps

                fixed = ImageOps.exif_transpose(probe)
                buffer = io.BytesIO()
                fixed.save(buffer, format="PNG")
                raw = buffer.getvalue()
                media_type = "image/png"
    except Exception as e:  # noqa: BLE001 - 打不开就是坏图
        return None, {
            "errorCode": "IMAGE_INVALID",
            "error": f"图片解码失败: {e}",
        }
    if source_width <= 0 or source_height <= 0:
        return None, {
            "errorCode": "IMAGE_INVALID",
            "error": f"图片尺寸非法: {source_width}x{source_height}",
        }
    if (
        max(source_width, source_height) > MAX_IMAGE_DIMENSION
        or source_width * source_height > MAX_IMAGE_PIXELS
    ):
        return None, {
            "errorCode": "IMAGE_TOO_LARGE",
            "error": (
                f"图片尺寸过大({source_width}x{source_height});"
                f"上限单边 {MAX_IMAGE_DIMENSION}px / 总量 {MAX_IMAGE_PIXELS}px,"
                "请先降采样再读取"
            ),
        }

    from app.core.image_preparation import (
        data_url_from_bytes,
        detail_limits,
        load_data_url_for_prompt,
    )

    try:
        _, limits = detail_limits("high")
        encoded = load_data_url_for_prompt(data_url_from_bytes(media_type, raw), limits)
    except Exception as e:  # noqa: BLE001 - 解码失败必须显式拒绝,不能交坏图
        return None, {
            "errorCode": "IMAGE_INVALID",
            "error": f"图片解码失败: {e}",
        }
    return {
        "data_url": encoded.into_data_url(),
        "media_type": encoded.mime,
        "bytes": len(encoded.bytes),
        "width": encoded.width,
        "height": encoded.height,
        "source_width": encoded.source_width,
        "source_height": encoded.source_height,
        "preview": _preview_data_url(encoded.bytes),
        "path": path_label,
        "name": name,
    }, None


def _preview_data_url(raw: bytes) -> str:
    """生成聊天卡片用的缩略图 data URL(最长边 ≤PREVIEW_MAX_EDGE 的 JPEG)。

    只经 SSE 事件顶层下发给前端(不进模型 tool 正文/vision 消息),因此可以放心
    压到 320px/q70(通常 10-25KB)。透明图铺白底(RGB JPEG 无 alpha 通道)。
    预览是旁路能力:任何失败都静默返回 ""(不能因缩略图把 read_image 变成失败)。
    """
    try:
        import base64
        import io

        from PIL import Image

        with Image.open(io.BytesIO(raw)) as img:
            rgba = img.convert("RGBA")
        rgba.thumbnail((PREVIEW_MAX_EDGE, PREVIEW_MAX_EDGE))
        canvas = Image.new("RGB", rgba.size, (255, 255, 255))
        canvas.paste(rgba, mask=rgba.getchannel("A"))
        buffer = io.BytesIO()
        canvas.save(buffer, format="JPEG", quality=PREVIEW_JPEG_QUALITY, optimize=True)
        return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")
    except Exception:  # noqa: BLE001 - 预览失败不影响交付主链
        return ""


def stash_image(prepared: dict[str, Any]) -> str:
    """把已校验的图片放进有界暂存,返回交付凭据 content_id。"""
    content_id = f"img_{uuid.uuid4().hex[:12]}"
    _PENDING.set(content_id, dict(prepared))
    return content_id


def take_images(content_ids: list[str]) -> list[dict[str, Any]]:
    """按 content_id 取出并弹出图片条目;取不到的条目跳过(降级文字元数据)。"""
    images, _ = take_images_with_report(content_ids)
    return images


def take_images_with_report(
    content_ids: list[str],
) -> tuple[list[dict[str, Any]], list[str]]:
    """弹出图片并如实回报缺失条目(超出暂存上限/已过期),供循环提示模型。"""
    images: list[dict[str, Any]] = []
    missing: list[str] = []
    for content_id in content_ids:
        item = _PENDING.pop(content_id, None)
        if isinstance(item, dict):
            images.append(item)
        else:
            missing.append(content_id)
    return images, missing


def collect_image_ids(results: list[Any]) -> list[str]:
    """收集一组工具结果的图片交付凭据:兼容单图 image 与多屏 images 列表,按序去重。"""
    ids: list[str] = []
    seen: set[str] = set()

    def _add(image: Any) -> None:
        if not isinstance(image, dict):
            return
        content_id = image.get("content_id")
        if isinstance(content_id, str) and content_id and content_id not in seen:
            seen.add(content_id)
            ids.append(content_id)

    for result in results:
        if not isinstance(result, dict):
            continue
        images = result.get("images")
        if isinstance(images, list):
            for image in images:
                _add(image)
        _add(result.get("image"))
    return ids


def peek_image_preview(result: Any) -> str:
    """看一眼该工具结果对应图片的缩略图(不消费、不续期);取不到返回 ""。

    与 `take_images` 的分工:`take_images` 是模型 vision 注入的唯一消费方(读取即
    弹出);本函数只服务前端卡片预览,必须在 pop 之前调用,否则条目已被取走。
    """
    for content_id in collect_image_ids([result]):
        item = _PENDING.peek(content_id)
        if isinstance(item, dict):
            preview = item.get("preview")
            if isinstance(preview, str) and preview:
                return preview
    return ""


def format_image_envelope(item: dict[str, Any]) -> str:
    """模型可读的图片信封(与 外部实现 formatImageReadOutput 同形)。"""
    scaled = ""
    width = int(item.get("width") or 0)
    height = int(item.get("height") or 0)
    source_width = int(item.get("source_width") or 0)
    source_height = int(item.get("source_height") or 0)
    if width and height and (source_width, source_height) != (width, height):
        x = source_width / width
        y = source_height / height
        advice = (
            f"multiply coordinates by {x:.2f}"
            if abs(x - y) < 0.005
            else f"multiply x coordinates by {x:.2f} and y coordinates by {y:.2f}"
        )
        scaled = (
            f" (downscaled from {source_width}x{source_height} px;"
            f" {advice} to locate features in the original file)"
        )
    return (
        f"<path>{item.get('path', '')}</path>\n"
        "<type>image</type>\n"
        "<content>\n"
        f"{item.get('media_type', '')} image, {width}x{height} px,"
        f" {int(item.get('bytes') or 0)} bytes{scaled}\n"
        "</content>"
    )


def build_image_followup_message(
    images: list[dict[str, Any]], *, missing: int = 0
) -> dict[str, Any] | None:
    """把图片组装成一条 role=user 的多模态消息;无图返回 None。

    位置必须在**本轮全部 tool 消息之后**(OpenAI 协议:tool 结果紧跟 assistant
    的 tool_calls;user 消息可以出现在 tool 结果之后)。
    `missing>0` 时追加一条如实回执:暂存有界(IMAGE_STASH_KEYS),超额/过期的
    图片不会静默消失,免得模型以为"没看到就是图里没有"。
    """
    if not images and missing <= 0:
        return None
    parts: list[dict[str, Any]] = []
    for item in images:
        parts.append({"type": "text", "text": format_image_envelope(item)})
        parts.append({"type": "image_url", "image_url": {"url": str(item.get("data_url", ""))}})
    if missing > 0:
        parts.append(
            {
                "type": "text",
                "text": (
                    f"另有 {missing} 张图片未送达(单轮交付上限 {IMAGE_STASH_KEYS} 张或暂存已过期);"
                    "如仍需要,请重新调用 read_image"
                ),
            }
        )
    if not parts:
        return None
    return {"role": "user", "content": parts}


_IMAGE_PATH_RE = re.compile(r"<path>(.*?)</path>", re.DOTALL)


def _offloaded_text(path: str | None) -> str:
    if path:
        return (
            f"{OFFLOADED_IMAGE_MARKER} to stay within the inline image budget; "
            f"re-read from <path>{path}</path> with read_image when needed]"
        )
    return (
        f"{OFFLOADED_IMAGE_MARKER} to stay within the inline image budget; "
        "the original path is unavailable, ask the user to re-send it if needed]"
    )


def offload_images_over_budget(
    messages: list[dict[str, Any]],
    *,
    max_inline: int = IMAGE_INLINE_BUDGET,
) -> int:
    """把历史中最旧的内联图片换成带原路径的文本占位,返回卸载张数。

    对齐 DSH ``dsh-compaction-image-offload`` 的持久选择语义:只处理 ``role=user``
    的多模态消息(assistant 节点的图片不在此列),保留最新 ``max_inline`` 张,
    更旧的 ``image_url`` 原位替换为文本。占位文本带 ``<path>``(来自同一条消息里
    紧邻的 ``format_image_envelope``),模型仍可用 ``read_image`` 重读原图。

    幂等:替换后的 part 已不是 ``image_url``,再次调用不会重复计数。
    畸形内容(非 list / 非 dict / 无 url)跳过,不抛错;预算为负按 0 处理。
    """
    keep = max(0, int(max_inline))
    positions: list[tuple[int, int, str | None]] = []
    for message_index, message in enumerate(messages):
        if not isinstance(message, dict) or message.get("role") != "user":
            continue
        content = message.get("content")
        if not isinstance(content, list):
            continue
        last_path: str | None = None
        for part_index, part in enumerate(content):
            if not isinstance(part, dict):
                continue
            part_type = part.get("type")
            if part_type == "text":
                text = part.get("text")
                if isinstance(text, str):
                    match = _IMAGE_PATH_RE.search(text)
                    if match:
                        last_path = match.group(1).strip() or None
                continue
            if part_type != "image_url":
                continue
            url_obj = part.get("image_url")
            url = url_obj.get("url") if isinstance(url_obj, dict) else url_obj
            if not isinstance(url, str) or not url:
                continue
            positions.append((message_index, part_index, last_path))
            last_path = None

    overflow = len(positions) - keep
    if overflow <= 0:
        return 0
    for message_index, part_index, path in positions[:overflow]:
        content = messages[message_index].get("content")
        if isinstance(content, list):
            content[part_index] = {"type": "text", "text": _offloaded_text(path)}
    return overflow


def reset_image_stash() -> None:
    """测试用:清空暂存。"""
    _PENDING.clear()


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
