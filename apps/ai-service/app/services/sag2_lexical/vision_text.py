# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="attr-defined, no-any-return"

"""看图转写（视觉模型读图），给 OCR 补一条高精度路径。

为什么需要第二条路
------------------
本地 OCR（``rapidocr`` / PP-OCRv4 移动版）在界面截图上卡在核心字符错误率
7.4%，四条常规提精度手段（放大输入、逐行重识别、降置信阈值、换 v5 模型）
实测全部无收益或更差，读数记在 ``benchmarks/perception/README.md``。
同一批图上视觉模型能到 3.5% 左右，多栏画面更是从 36.9% 降到 2% 以内——
不是识别得更细，而是它天然按人的阅读顺序说话。

边界（写清，免得当成万能）
--------------------------
* 这是**网络 + 配额**依赖：模型不可用、配额耗尽、超时一律**具名报错**，
  绝不返回空串伪装成功；调用方据此回落本地 OCR；
* 图片先缩到长边 ``DEFAULT_MAX_SIDE`` 再上传：既省 token 也压延迟，
  实测对界面截图的文字没有损失（1600 已远高于小字所需）；
* 只做**转写**，不做理解、不回答图片内容的问题——那属于 ``vision_analyze``。

配额与成本
----------
默认链全部走已有免费额度（Agnes 免费档 + OpenRouter 免费视觉模型），
不新开任何付费项。链内任一模型 402/403/429 都只是"这一档不可用"，
自动试下一档，最后回落 OCR。
"""

from __future__ import annotations

import base64
import io
import json
import logging
import os
import urllib.error
import urllib.request
from collections.abc import Callable
from typing import Any

logger = logging.getLogger(__name__)

#: 缩图长边上限：界面截图的小字在这个尺寸下已足够辨认。
DEFAULT_MAX_SIDE = 1600

#: 转写结果低于这么多字符就当作"没读到"（与 ``ocr_text.MIN_OCR_CHARS`` 同口径）。
MIN_VISION_CHARS = 12

#: 转写提示词。三件事必须说死：只输出文字、按人的阅读顺序、不补不猜。
#: 少一条都会让模型开始"解释图片"，把注释写进正文里污染索引。
TRANSCRIBE_PROMPT = (
    "把这张图片里的所有可见文字转写成纯文本，按人阅读的顺序输出，一行一段。\n"
    "规则：\n"
    "1. 只输出转写到的文字，不要任何解释、标题、前言、后记或代码块标记。\n"
    "2. 保留原有的标点、大小写与数字，不要补全没写出来的字。\n"
    "3. 图标、图形、纯装饰线条不要描述、不要猜测。\n"
    "4. 图表或多栏排版按“同一栏/同一行连在一起”的顺序输出。"
)

#: 模型链：``(厂商, 模型 id, 单次超时秒)``。顺序即优先级——先快后慢。
#: 全部走既有免费额度，不引入付费项（§0.1 零付费红线）。
DEFAULT_CHAIN: tuple[tuple[str, str, int], ...] = (
    ("agnes", "agnes-3.0-flash", 45),
    ("agnes", "agnes-2.5-flash", 45),
    # 2026-12-03 实测：号池里的 Google 键有一条免费额度可用，两档读数与商用档同级
    # （12 题合成图表 12/12、13 题真实截图 13/13），放在免费档之前当"接力棒"。
    ("gemini", "gemini-3.5-flash-lite", 90),
    ("openrouter", "nvidia/nemotron-3.5-super-vl:free", 120),
)

#: 各厂商的 OpenAI 兼容端点。
_BASES: dict[str, str] = {
    "agnes": "https://apihub.agnes-ai.com/v1",
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "openrouter": "https://openrouter.ai/api/v1",
}

_KEY_ENVS: dict[str, tuple[str, ...]] = {
    "agnes": ("AGNES_API_KEY",),
    "gemini": ("GEMINI_API_KEY",),
    "openrouter": ("OPENROUTER_API_KEY",),
}

_BASE_ENVS: dict[str, tuple[str, ...]] = {
    "agnes": ("AGNES_API_BASE",),
    "gemini": ("GEMINI_API_BASE",),
    "openrouter": ("OPENROUTER_API_BASE",),
}


def _from_llm_providers(provider: str) -> tuple[str, str]:
    """从 ``LLM_PROVIDERS`` 取 ``(base, key)``：先认 Settings，再认原始 JSON。

    为什么要多这一层：``.env`` 同步到 ``os.environ`` 用的是「已有则不覆盖」，
    机器级同名变量一旦是**过期密钥**，服务就会一直拿它去撞 401（实测存在：
    机器级 ``AGNES_API_KEY`` 与 ``.env`` 指纹不同、长度相同，接口回 401）。
    项目既有惯例（``agnes_video_provider``）是优先读 ``LLM_PROVIDERS``，
    本模块跟随同一口径；Settings 取不到再退回原始 JSON。
    """
    try:
        from ...core.config import settings  # noqa: PLC0415 - 可选依赖，测试可绕开

        config = settings.get_provider_config(provider)
        key = str(getattr(config, "api_key", "") or "").strip()
        base = str(getattr(config, "api_base", "") or "").strip()
        if key:
            return base, key
    except Exception:  # noqa: BLE001 - 配置层不可用就退回原始 JSON
        pass
    raw = (os.environ.get("LLM_PROVIDERS") or "").strip()
    if not raw:
        return "", ""
    try:
        payload = json.loads(raw)
    except (ValueError, TypeError):
        return "", ""
    entry = payload.get(provider) if isinstance(payload, dict) else None
    if not isinstance(entry, dict):
        return "", ""
    key = str(entry.get("api_key") or "").strip()
    base = str(entry.get("api_base") or "").strip()
    return base, key


def _credential(provider: str) -> tuple[str, str]:
    """取 ``(base, key)``；缺哪一项就返回空串，由调用方报具名缺件。"""
    base, key = _from_llm_providers(provider)
    if not key:
        for name in _KEY_ENVS.get(provider, ()):
            key = (os.environ.get(name) or "").strip()
            if key:
                break
    if not base:
        for name in _BASE_ENVS.get(provider, ()):
            base = (os.environ.get(name) or "").strip()
            if base:
                break
    if not base:
        base = _BASES.get(provider, "")
    return base.rstrip("/"), key


def available_models(chain: tuple[tuple[str, str, int], ...] | None = None) -> tuple[str, ...]:
    """已配好凭据的模型 id 列表（只报能用的，不谎报）。"""
    names: list[str] = []
    for provider, model, _timeout in chain or DEFAULT_CHAIN:
        base, key = _credential(provider)
        if base and key:
            names.append(model)
    return tuple(names)


def _http_post_json(
    url: str,
    payload: dict[str, Any],
    key: str,
    timeout: int,
) -> dict[str, Any]:
    """POST JSON。独立成函数是为了让单测能整段替换，不碰真网络。"""
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def to_data_url(data: bytes, *, max_side: int = DEFAULT_MAX_SIDE) -> tuple[str, str]:
    """把图片字节缩到长边 ``max_side`` 并编码成 data URL。

    返回 ``(data_url, 说明)``；说明形如 ``1600x900←1170x658``，用于证明动过尺寸。
    解码失败抛 ``ValueError``（调用方转成具名原因）。
    """
    from PIL import Image  # noqa: PLC0415 - 仅在视觉路径需要

    try:
        image = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception as exc:  # noqa: BLE001 - 任何解码失败都归一
        raise ValueError(f"decode-failed:{type(exc).__name__}") from exc
    width, height = image.size
    scale = min(1.0, max_side / max(width, height)) if max(width, height) else 1.0
    if scale < 1.0:
        image = image.resize((max(1, int(width * scale)), max(1, int(height * scale))), Image.LANCZOS)
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=92)
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    note = f"{image.width}x{image.height}"
    if (image.width, image.height) != (width, height):
        note = f"{note}<-{width}x{height}"
    return f"data:image/jpeg;base64,{encoded}", note


def strip_code_fence(text: str) -> str:
    """去掉模型自带的 ``` 围栏——它不属于图片里的文字。"""
    body = (text or "").strip()
    if not body.startswith("```"):
        return body
    lines = body.splitlines()
    if lines and lines[0].startswith("```"):
        lines = lines[1:]
    if lines and lines[-1].strip().startswith("```"):
        lines = lines[:-1]
    return "\n".join(lines).strip()


#: 看图问答的提示词。三件事说死：只给答案、答案要短、图上没有就说没有。
#: 不这样写，模型会先复述一遍问题再"分析"，答案没法直接用，也把成本和延迟抬上去。
ANSWER_PROMPT = (
    "看这张图，只回答下面这一个问题。\n"
    "规则：\n"
    "1. 只输出答案本身：一个词、一个数字或一句话，不要解释、不要复述问题。\n"
    "2. 图上找不到答案就回答「图中未显示」，不要猜、不要编。\n"
    "问题：{question}"
)


def _vision_chat(
    data: bytes,
    *,
    prompt: str,
    chain: tuple[tuple[str, str, int], ...] | None = None,
    max_side: int = DEFAULT_MAX_SIDE,
    post: Callable[..., dict[str, Any]] | None = None,
    max_tokens: int = 3000,
    min_chars: int = MIN_VISION_CHARS,
) -> tuple[str | None, str, str]:
    """视觉模型单轮问答的共同实现：缩图 → 逐档试模型 → 返回 ``(文本, 引擎, 原因)``。

    抽出来只为一件事：转写与问答的**降级口径必须一模一样**（缺件/配额/超时/空结果
    都只算"这档不可用"，继续试下一档否则两份实现必然漂移成两种行为）。
    """
    post = post or _http_post_json
    try:
        data_url, _note = to_data_url(data, max_side=max_side)
    except ValueError as exc:
        return None, "none", str(exc)

    reasons: list[str] = []
    for provider, model, timeout in chain or DEFAULT_CHAIN:
        base, key = _credential(provider)
        if not base:
            reasons.append(f"{model}:missing-base")
            continue
        if not key:
            reasons.append(f"{model}:missing-key")
            continue
        try:
            body = post(
                f"{base}/chat/completions",
                {
                    "model": model,
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                {"type": "text", "text": prompt},
                                {"type": "image_url", "image_url": {"url": data_url}},
                            ],
                        }
                    ],
                    "temperature": 0,
                    "max_tokens": max_tokens,
                },
                key,
                timeout,
            )
        except urllib.error.HTTPError as exc:
            # 402/403 是配额、429 是限流、404 是模型下线——三者都只是"这档不可用"。
            reasons.append(f"{model}:http-{exc.code}")
            continue
        except Exception as exc:  # noqa: BLE001 - 超时/网络/解析失败同归
            reasons.append(f"{model}:{type(exc).__name__}")
            continue
        choices = body.get("choices") or []
        message = (choices[0] if choices else {}).get("message") or {}
        text = strip_code_fence(str(message.get("content") or ""))
        if len(text.replace("\n", "").strip()) < min_chars:
            reasons.append(f"{model}:empty")
            continue
        return text, f"vision:{model}", ""
    return None, "none", ";".join(reasons) or "no-vision-model"


def transcribe_bytes(
    data: bytes,
    *,
    chain: tuple[tuple[str, str, int], ...] | None = None,
    max_side: int = DEFAULT_MAX_SIDE,
    post: Callable[..., dict[str, Any]] | None = None,
) -> tuple[str | None, str, str]:
    """图片字节 → ``(文字, 引擎名, 原因)``，与 OCR 同一套返回形状。

    ``engine`` 形如 ``vision:agnes-3.0-flash``；全部失败时 ``engine="none"``，
    ``reason`` 逐档列出为什么不行（缺件 / 配额 / 超时 / 空结果）。
    """
    return _vision_chat(data, prompt=TRANSCRIBE_PROMPT, chain=chain, max_side=max_side, post=post)


def transcribe_image(
    path: str,
    *,
    chain: tuple[tuple[str, str, int], ...] | None = None,
    max_side: int = DEFAULT_MAX_SIDE,
    max_bytes: int = 32 * 1024 * 1024,
    post: Callable[..., dict[str, Any]] | None = None,
) -> tuple[str | None, str, str]:
    """图片文件 → ``(文字, 引擎名, 原因)``。读文件失败也给具名原因。"""
    try:
        size = os.path.getsize(path)
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}"
    if size > max_bytes:
        return None, "none", "too-large-for-vision"
    try:
        with open(path, "rb") as handle:
            data = handle.read()
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}"
    return transcribe_bytes(data, chain=chain, max_side=max_side, post=post)


def answer_bytes(
    data: bytes,
    question: str,
    *,
    chain: tuple[tuple[str, str, int], ...] | None = None,
    max_side: int = DEFAULT_MAX_SIDE,
    post: Callable[..., dict[str, Any]] | None = None,
) -> tuple[str | None, str, str]:
    """图片字节 + 一个问题 → ``(答案, 引擎名, 原因)``。

    与转写分家的理由：**"把字读出来"和"看懂这张图"是两件事**。图表里的
    "哪一项最高"不在文字里——OCR 把每个坐标轴标签都读对，也回答不了这个问题。
    """
    prompt = ANSWER_PROMPT.format(question=question.strip())
    return _vision_chat(
        data, prompt=prompt, chain=chain, max_side=max_side, post=post, max_tokens=600, min_chars=1
    )


def answer_image(
    path: str,
    question: str,
    *,
    chain: tuple[tuple[str, str, int], ...] | None = None,
    max_side: int = DEFAULT_MAX_SIDE,
    max_bytes: int = 32 * 1024 * 1024,
    post: Callable[..., dict[str, Any]] | None = None,
) -> tuple[str | None, str, str]:
    """图片文件 + 一个问题 → ``(答案, 引擎名, 原因)``。读文件失败也给具名原因。"""
    try:
        size = os.path.getsize(path)
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}"
    if size > max_bytes:
        return None, "none", "too-large-for-vision"
    try:
        with open(path, "rb") as handle:
            data = handle.read()
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}"
    return answer_bytes(data, question, chain=chain, max_side=max_side, post=post)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
