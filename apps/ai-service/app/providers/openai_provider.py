# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""OpenAI 原生适配器。

核心差异(相对 LiteLLM 通用层):
- function calling 用 JSON schema 格式(tools / tool_choice)
- stream options(stream_options.include_usage 在最后一帧返回 usage)
- vision 图片输入(image_url content type)
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from typing import Any, cast

import httpx

from ..core.llm_gateway import get_http_client
from .base_provider import BaseProvider, ProviderError, first_choice_or_raise

logger = logging.getLogger(__name__)


class OpenAIProvider(BaseProvider):
    """OpenAI 原生 API 适配器(也兼容 OpenAI 兼容 endpoint)。"""

    def __init__(self, api_key: str, api_base: str | None = None, timeout: float = 60.0):
        super().__init__(api_key, api_base, timeout)
        self.base_url = (api_base or "https://api.openai.com").rstrip("/")

    def _api_path(self, path: str) -> str:
        """拼 API 路径:base_url 已带 /v1 时不再重复加一层。

        2026-11-18 立:agnes / xai 等厂商的 base_url 是 ``https://host/v1``,原先
        硬拼 ``/v1/chat/completions`` 会得到 ``/v1/v1/chat/completions`` ⇒ 上游 404
        (带 tools 的流式调用因此全线失败,纯文本走 litellm 却不受影响,长期被掩盖)。
        """
        suffix = path if path.startswith("/") else f"/{path}"
        if self.base_url.endswith("/v1") and suffix.startswith("/v1/"):
            return f"{self.base_url}{suffix[3:]}"
        return f"{self.base_url}{suffix}"

    def _headers(self) -> dict[str, str]:
        # IHUI 本地 API 的双因子凭据形态：`ihui_xxx.sk_yyy`。
        # Authorization 只放 key（满足 CSRF 的 ihui_ 验真豁免），secret 单独走
        # X-Api-Secret，避免把 `key.secret` 整串当 Bearer 导致 CSRF 403。
        key = str(self.api_key or "")
        headers = {"Content-Type": "application/json"}
        if key.startswith("ihui_") and "." in key:
            api_key, secret = key.split(".", 1)
            headers["Authorization"] = f"Bearer {api_key}"
            headers["X-Api-Secret"] = secret
        else:
            headers["Authorization"] = f"Bearer {key}"
        return headers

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
            "messages": messages,
        }
        # function calling:OpenAI 用 JSON schema 格式,直接透传 tools/tool_choice
        if tools:
            payload["tools"] = tools
            if "tool_choice" in kwargs:
                payload["tool_choice"] = kwargs.pop("tool_choice")
        # stream options:流式时在最后一帧返回 usage
        if stream:
            payload["stream"] = True
            payload["stream_options"] = {"include_usage": True}
        payload.update(kwargs)
        return payload

    async def complete(
        self,
        messages: list[dict[str, Any]],
        model: str,
        *,
        tools: list[dict[str, Any]] | None = None,
        **kwargs: Any,
    ) -> dict[str, Any]:
        # B3-07:元数据先摘出,不进上游 payload/headers;随 _request 落 span/日志。
        request_meta = self._pop_request_meta(kwargs)
        payload = self._build_payload(messages, model, tools=tools, stream=False, **kwargs)
        data = await self._request(
            "POST",
            self._api_path("/v1/chat/completions"),
            headers=self._headers(),
            json=payload,
            request_meta=request_meta,
        )
        # AIS-065:choices 空/缺键时抛 ProviderError 进 fallback,不再 IndexError/静默空回复
        choice = first_choice_or_raise(data, "OpenAI")
        msg = choice.get("message", {})
        # P1-7: 非流式 usage 缺失日志化(不静默丢 token)
        usage = data.get("usage")
        if not usage:
            logger.warning("OpenAI 非流式响应无 usage 字段, model=%s", model)
        result: dict[str, Any] = {
            "content": msg.get("content", ""),
            "model": data.get("model", model),
            "usage": usage or {},
            "stub": False,
        }
        # function calling 响应:tool_calls 数组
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
        # B3-07:元数据先摘出,不进上游 payload;流式不经 _request,在此直接落痕。
        request_meta = self._pop_request_meta(kwargs)
        if request_meta is not None:
            self._annotate_request(request_meta)
        payload = self._build_payload(messages, model, tools=tools, stream=True, **kwargs)
        # P1-7: 流式 done 事件兜底标志
        _done_yielded = False
        _errored = False
        # G-425(2026-10-07 立):最后一个非空 finish_reason(OpenAI length/stop/…)
        _finish_reason: str | None = None
        try:
            client = get_http_client()
            async with client.stream(
                "POST", self._api_path("/v1/chat/completions"), headers=self._headers(), json=payload,
                timeout=self.timeout,
            ) as resp:
                if resp.status_code >= 400:
                    body = await resp.aread()
                    raise ProviderError(
                        f"OpenAI 流式调用失败: {resp.status_code} {body[:300]!r}",
                        resp.status_code,
                    )
                async for line in resp.aiter_lines():
                    if not line.startswith("data: "):
                        continue
                    chunk_str = line[6:]
                    if chunk_str.strip() == "[DONE]":
                        break
                    try:
                        chunk = json.loads(chunk_str)
                    except json.JSONDecodeError as e:
                        # P1-7: 坏 chunk 日志化(不静默跳过)
                        logger.warning(
                            "OpenAI 流式 chunk JSON 解析失败, 跳过: %s (raw=%r)",
                            e, chunk_str[:200],
                        )
                        continue
                    # AIS-068:上游以 HTTP 200 流式返回 error 帧(OpenAI 兼容代理行为),
                    # 不识别会静默耗尽成空 done、网关按成功记账。
                    if chunk.get("error"):
                        _errored = True
                        yield {"type": "error", "message": str(chunk["error"])[:500]}
                        return
                    # 2026-08-29 修复:流式 usage/结束帧 choices 可能为空数组,
                    # 原 chunk.get("choices", [{}])[0] 会 IndexError(第一轮流式化后暴露)。
                    choices = chunk.get("choices") or []
                    if choices:
                        choice = choices[0]
                        # G-425(2026-10-07 立,默认档"只提示"):记最后一个非空 finish_reason
                        # (usage 收尾帧 choices 为空,finish_reason 在最后一个内容帧上),
                        # 随 done 帧透传给端上判截断(length);缺席 = 上游没给,不造值。
                        _fr = choice.get("finish_reason")
                        if _fr:
                            _finish_reason = _fr
                        delta = choice.get("delta", {})
                        if delta.get("content"):
                            yield {"type": "chunk", "content": delta["content"]}
                        if delta.get("tool_calls"):
                            yield {"type": "tool_call", "tool_calls": delta["tool_calls"]}
                    if chunk.get("usage"):
                        # 类型修复(守门 35,2026-10-08):上游给了 usage 的那一条 done 帧。
                        # 与下面"没给 usage 的兜底 done 帧"原本是**同一个变量名各声明一次**
                        # (`_done_evt: dict[str, Any]` × 2)⇒ mypy 判 no-redef;两处语义本就
                        # 不同(一条带真 usage、一条是空 usage 兜底),所以拆成两个名字而不
                        # 是让第二处复用第一处的声明。yield 的内容与顺序一字未改。
                        _usage_done_evt: dict[str, Any] = {
                            "type": "done",
                            "model": chunk.get("model", model),
                            "usage": chunk["usage"],
                            "stub": False,
                        }
                        if _finish_reason:
                            _usage_done_evt["finishReason"] = _finish_reason
                        yield _usage_done_evt
                        _done_yielded = True
        except httpx.HTTPError as e:
            _errored = True
            yield {"type": "error", "message": f"OpenAI 流式网络异常: {e}"}
        except ProviderError as e:
            _errored = True
            yield {"type": "error", "message": str(e)}

        # P1-7: 流式结束但未收到 usage chunk → 兜底发送空 usage done 事件
        if not _done_yielded and not _errored:
            logger.warning(
                "OpenAI 流式结束但未收到 usage chunk, 发送空 usage done, model=%s",
                model,
            )
            _fallback_done_evt: dict[str, Any] = {
                "type": "done",
                "model": model,
                "usage": {},
                "stub": False,
            }
            if _finish_reason:
                _fallback_done_evt["finishReason"] = _finish_reason
            yield _fallback_done_evt

    async def list_models(self) -> list[dict[str, Any]]:
        data = await self._request("GET", self._api_path("/v1/models"), headers=self._headers())
        return cast(list[dict[str, Any]], data.get("data", []))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
