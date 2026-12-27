# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Ollama 本地 LLM 适配器。

使用 Ollama 原生 /api/chat 端点(非 OpenAI 兼容 /v1/chat/completions),
因为原生格式支持 tools function calling(Ollama 0.3.0+)。

- api_base 默认 http://localhost:11434
- 不需要 api_key(Ollama 本地服务无鉴权)
- complete() → POST /api/chat(stream=false)
- astream() → POST /api/chat(stream=true,逐行 NDJSON)
- list_models() → GET /api/tags

Ollama 原生响应格式:
  {"message": {"content": "...", "tool_calls": [...]}, "model": "...",
   "eval_count": 123, "prompt_eval_count": 456, "done": true}

usage 转换:
  prompt_tokens = prompt_eval_count
  completion_tokens = eval_count
  total_tokens = eval_count + prompt_eval_count
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from typing import Any

import httpx

from ..core.llm_gateway import get_http_client
from .base_provider import BaseProvider, ProviderError

logger = logging.getLogger(__name__)


class OllamaProvider(BaseProvider):
    """Ollama 原生 API 适配器(本地部署,无需鉴权)。"""

    def __init__(
        self,
        api_key: str | None = None,
        api_base: str | None = None,
        timeout: float = 60.0,
):
        super().__init__(api_key or "", api_base, timeout)
        self.base_url = (api_base or "http://localhost:11434").rstrip("/")

    def _headers(self) -> dict[str, str]:
        # Ollama 本地服务无需 Authorization,仅设 Content-Type
        return {"Content-Type": "application/json"}

    @staticmethod
    def _data_url_base64(url: str) -> str | None:
        """OpenAI image_url 的 data URL → Ollama images 需要的纯 base64;外链不代抓。"""
        text = (url or "").strip()
        if not text.startswith("data:"):
            return None
        header, sep, payload = text.partition(",")
        if not sep or ";base64" not in header.lower():
            return None
        payload = payload.strip()
        return payload or None

    @classmethod
    def _split_message_content(cls, content: Any) -> tuple[str, list[str]]:
        """OpenAI 多模态 content 分片 → Ollama 的文本 + images(base64 数组)。

        Ollama 原生 /api/chat 不认 content 数组,也不认 image_url 分片;图片必须
        拆到 message.images 的纯 base64 列表,否则本地视觉模型会直接 400 或看不到图。
        本轮桌面截图经 tool_image_delivery 送达的正是 data URL,这里只拆 data URL;
        远程 URL 不代抓(避免把 provider 变成 SSRF 入口),保持原文本语义。
        """
        if isinstance(content, list):
            texts: list[str] = []
            images: list[str] = []
            for part in content:
                if isinstance(part, str):
                    if part:
                        texts.append(part)
                    continue
                if not isinstance(part, dict):
                    continue
                part_type = str(part.get("type") or "")
                if part_type in ("text", "input_text"):
                    text = part.get("text")
                    if isinstance(text, str) and text:
                        texts.append(text)
                elif part_type in ("image_url", "input_image"):
                    value = part.get("image_url")
                    if isinstance(value, dict):
                        value = value.get("url")
                    if isinstance(value, str):
                        b64 = cls._data_url_base64(value)
                        if b64:
                            images.append(b64)
            return "\n".join(texts), images
        if content is None:
            return "", []
        return str(content), []

    @classmethod
    def _to_ollama_messages(cls, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """OpenAI 形状的消息 → Ollama 原生形状(2026-12-03 修,2026-12-24 补视觉)。

        Ollama 的 /api/chat 与 OpenAI 有三处硬差异,原样转发会直接 400:
        1. assistant.tool_calls[].function.arguments **必须是对象**,不能是 JSON 字符串
           (发字符串时 Ollama 报 "Value looks like object, but can't find closing '}'")；
        2. tool 消息只认 role + content,不接受 tool_call_id / name;
           tool_calls 项也不接受 id / type。
        3. 多模态消息的 content 数组必须压成文本,图片 data URL 拆成纯 base64 放进 images,
           否则本地 Qwen3-VL 等视觉模型看不到截图或直接拒绝请求。
        """
        out: list[dict[str, Any]] = []
        for raw in messages:
            if not isinstance(raw, dict):
                continue
            role = raw.get("role")
            text_content, images = cls._split_message_content(raw.get("content"))
            if role == "tool":
                # Ollama 只认 content:多带的 tool_call_id/name 会让校验器困惑
                out.append({"role": "tool", "content": text_content})
                continue
            raw_images = raw.get("images")
            if isinstance(raw_images, list):
                for image in raw_images:
                    if isinstance(image, str) and image.strip() and image.strip() not in images:
                        images.append(image.strip())
            msg: dict[str, Any] = {"role": role, "content": text_content}
            if images:
                msg["images"] = images
            calls = raw.get("tool_calls")
            if isinstance(calls, list) and calls:
                converted: list[dict[str, Any]] = []
                for call in calls:
                    if not isinstance(call, dict):
                        continue
                    fn = call.get("function") or {}
                    args = fn.get("arguments")
                    if isinstance(args, str):
                        try:
                            args = json.loads(args) if args.strip() else {}
                        except (json.JSONDecodeError, ValueError):
                            args = {"_raw": args}
                    converted.append(
                        {
                            "function": {
                                "name": fn.get("name"),
                                "arguments": args if isinstance(args, dict) else {},
                            }
                        }
                    )
                if converted:
                    msg["tool_calls"] = converted
            out.append(msg)
        return out

    def _build_payload(
        self,
        messages: list[dict[str, Any]],
        model: str,
        *,
        tools: list[dict[str, Any]] | None,
        stream: bool,
        **kwargs: Any,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "model": self._strip_prefix(model),
            "messages": self._to_ollama_messages(messages),
            "stream": stream,
        }
        # Ollama 0.3.0+ 原生 tools function calling
        if tools:
            payload["tools"] = tools
        # 2026-12-04:上下文窗口与 qwen_local 对齐到 32768。
        # 此前不传 options.num_ctx 时走模型默认 8192,长会话直接报
        # "request (8647 tokens) exceeds the available context size (8192 tokens)"。
        # 调用方显式传 options 时只补缺的键,不覆盖自定义值。
        options = dict(kwargs.pop("options", None) or {})
        options.setdefault("num_ctx", 32768)
        payload.update(kwargs)
        payload["options"] = options
        return payload

    @staticmethod
    def _stream_error_frame(
        chunk: dict[str, Any], default_model: str
    ) -> dict[str, Any] | None:
        """Ollama 流内错误帧({"error": "..."})→ error 事件;非错误帧返回 None。

        上游 OOM / 模型加载失败时 /api/chat 会在流里吐一行 error 对象,
        必须按终态错误收口,不能当普通 chunk 跳过后再兜底 done(会被判成功)。
        """
        err = chunk.get("error")
        if not err:
            return None
        text = err if isinstance(err, str) else json.dumps(err, ensure_ascii=False)
        return {
            "type": "error",
            "message": f"Ollama 流式响应错误: {text}",
            "model": chunk.get("model") or default_model,
        }

    @staticmethod
    def _extract_usage(data: dict[str, Any]) -> dict[str, Any]:
        """Ollama eval_count / prompt_eval_count → 标准 usage 格式。"""
        eval_count = data.get("eval_count", 0)
        prompt_eval_count = data.get("prompt_eval_count", 0)
        return {
            "prompt_tokens": prompt_eval_count,
            "completion_tokens": eval_count,
            "total_tokens": eval_count + prompt_eval_count,
        }

    async def complete(
        self,
        messages: list[dict[str, Any]],
        model: str,
        *,
        tools: list[dict[str, Any]] | None = None,
        **kwargs: Any,
    ) -> dict[str, Any]:
        payload = self._build_payload(messages, model, tools=tools, stream=False, **kwargs)
        data = await self._request(
            "POST", f"{self.base_url}/api/chat", headers=self._headers(), json=payload
        )
        msg = data.get("message", {})
        usage = self._extract_usage(data)
        if not usage.get("total_tokens"):
            logger.warning("Ollama 非流式响应无 usage 字段, model=%s", model)
        result: dict[str, Any] = {
            "content": msg.get("content", ""),
            "model": data.get("model", model),
            "usage": usage,
            "stub": False,
        }
        if msg.get("tool_calls"):
            result["tool_calls"] = msg["tool_calls"]
        return result

    async def astream(
        self,
        messages: list[dict[str, Any]],
        model: str,
        *,
        tools: list[dict[str, Any]] | None = None,
        **kwargs: Any,
    ) -> AsyncIterator[dict[str, Any]]:
        payload = self._build_payload(messages, model, tools=tools, stream=True, **kwargs)
        _done_yielded = False
        _errored = False
        _final_model = model
        _final_usage: dict[str, Any] = {}
        try:
            client = get_http_client()
            async with client.stream(
                "POST", f"{self.base_url}/api/chat",
                headers=self._headers(), json=payload, timeout=self.timeout,
            ) as resp:
                if resp.status_code >= 400:
                    body = await resp.aread()
                    raise ProviderError(
                        f"Ollama 流式调用失败: {resp.status_code} {body[:300]!r}",
                        resp.status_code,
                    )
                # Ollama 流式:逐行 NDJSON(每行一个 JSON 对象,非 SSE)
                async for line in resp.aiter_lines():
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        chunk = json.loads(line)
                    except json.JSONDecodeError as e:
                        logger.warning(
                            "Ollama 流式 chunk JSON 解析失败, 跳过: %s (raw=%r)",
                            e, line[:200],
                        )
                        continue
                    msg = chunk.get("message", {})
                    # 先判错误帧:上游 OOM / 模型加载失败会输出 {"error": "..."},
                    # 必须立即收口为 error,不得跳过后续补空 usage done。
                    error_frame = self._stream_error_frame(chunk, _final_model)
                    if error_frame is not None:
                        logger.error(
                            "Ollama 流式返回 error 帧, 终止流: %s", error_frame["message"],
                        )
                        yield error_frame
                        return
                    if msg.get("content"):
                        yield {"type": "chunk", "content": msg["content"]}
                    if msg.get("tool_calls"):
                        yield {"type": "tool_call", "tool_calls": msg["tool_calls"]}
                    # done=true 表示最后一帧,含完整 usage
                    if chunk.get("done"):
                        if chunk.get("model"):
                            _final_model = chunk["model"]
                        _final_usage = self._extract_usage(chunk)
                        yield {
                            "type": "done",
                            "model": _final_model,
                            "usage": _final_usage,
                            "stub": False,
                        }
                        _done_yielded = True
        except httpx.HTTPError as e:
            _errored = True
            yield {"type": "error", "message": f"Ollama 流式网络异常: {e}"}
        except ProviderError as e:
            _errored = True
            yield {"type": "error", "message": str(e)}

        # 流式结束但未收到 done 帧 → 兜底发送空 usage done 事件
        if not _done_yielded and not _errored:
            logger.warning(
                "Ollama 流式结束但未收到 done 帧, 发送空 usage done, model=%s",
                model,
            )
            yield {"type": "done", "model": model, "usage": {}, "stub": False}

    async def list_models(self) -> list[dict[str, Any]]:
        data = await self._request("GET", f"{self.base_url}/api/tags", headers=self._headers())
        models = data.get("models", [])
        return [
            {
                "id": m.get("name", ""),
                "name": m.get("name", ""),
                "size": m.get("size", 0),
                "details": m.get("details", {}),
            }
            for m in models
        ]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
