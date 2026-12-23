# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""Ollama / qwen-local 视觉消息转换测试(2026-12-24)。

覆盖:OpenAI 多模态 content 数组 → Ollama 纯文本 + images(base64) 列表,
远程 URL 不代抓、已有 images 保留、tool_calls 转换不回归、Qwen3-VL 走 qwen-local 保留 images。
"""

from __future__ import annotations

import json
from pathlib import Path

from app.providers.ollama_provider import OllamaProvider
from app.providers.qwen_local_provider import QwenLocalProvider


def test_multimodal_content_splits_text_and_data_url_images() -> None:
    messages = [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "这是当前桌面截图"},
                {"type": "image_url", "image_url": {"url": "data:image/png;base64,AAAA"}},
                {"type": "input_text", "text": "请找到保存按钮"},
                {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,BBBB"}},
            ],
        }
    ]
    out = OllamaProvider._to_ollama_messages(messages)
    assert out == [
        {
            "role": "user",
            "content": "这是当前桌面截图\n请找到保存按钮",
            "images": ["AAAA", "BBBB"],
        }
    ]


def test_multimodal_skips_remote_url_and_preserves_existing_images() -> None:
    messages = [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "看这张图"},
                {"type": "image_url", "image_url": {"url": "https://example.com/a.png"}},
                {"type": "image_url", "image_url": "data:image/png;base64,CCCC"},
            ],
            "images": ["DDDD"],
        },
        {"role": "user", "content": "纯文本"},
    ]
    out = OllamaProvider._to_ollama_messages(messages)
    assert out[0] == {"role": "user", "content": "看这张图", "images": ["CCCC", "DDDD"]}
    assert out[1] == {"role": "user", "content": "纯文本"}
    assert "images" not in out[1]


def test_tool_messages_still_strip_extra_fields_and_nested_tool_calls() -> None:
    messages = [
        {"role": "tool", "tool_call_id": "call_1", "name": "desktop_observe", "content": "ok"},
        {
            "role": "assistant",
            "content": None,
            "tool_calls": [
                {
                    "id": "call_1",
                    "type": "function",
                    "function": {"name": "desktop_observe", "arguments": '{"includeWindows":true}'},
                }
            ],
        },
    ]
    out = OllamaProvider._to_ollama_messages(messages)
    assert out[0] == {"role": "tool", "content": "ok"}
    assert out[1]["content"] == ""
    assert out[1]["tool_calls"] == [
        {"function": {"name": "desktop_observe", "arguments": {"includeWindows": True}}}
    ]


def test_qwen_local_builds_vision_payload_for_qwen3_vl() -> None:
    provider = QwenLocalProvider(api_base="http://localhost:11434")
    payload = provider._build_payload(
        [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "屏幕上是什么"},
                    {"type": "image_url", "image_url": {"url": "data:image/png;base64,EEEE"}},
                ],
            }
        ],
        "qwen-local/qwen3-vl:2b",
        tools=None,
        stream=False,
    )
    assert payload["model"] == "qwen3-vl:2b"
    assert payload["messages"] == [
        {"role": "user", "content": "屏幕上是什么", "images": ["EEEE"]}
    ]
    assert payload["options"]["stop"] == ["<|im_end|>", "<|endoftext|>"]
    assert payload["options"]["num_ctx"] == 32768
    assert "qwen3-vl:2b" in QwenLocalProvider.SUPPORTED_MODELS


def test_default_catalog_lists_local_vision_model_as_free() -> None:
    catalog_path = Path(__file__).resolve().parents[1] / "app" / "data" / "default_models.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    models = catalog.get("models") if isinstance(catalog, dict) else catalog
    entry = next((item for item in models if item.get("id") == "qwen-local/qwen3-vl:2b"), None)
    assert entry is not None
    assert entry["provider"] == "qwen_local"
    assert entry["input_price"] == 0
    assert entry["caps"]["supports_vision"] is True
    assert entry["caps"]["supports_tools"] is True
    assert entry["context_length"] == 32768