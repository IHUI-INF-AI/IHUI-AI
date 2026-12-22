# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​​​​‌‍‍​​‌‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""识别网关/账号池把失败原因写成普通正文(`[error] ...`)的两处消费者。

单一真相源：`model_health` 的长上下文探针与 `llm_gateway` 的 complete/astream、
`conversation` 的可用性判断都以本文件为准，禁止各自再写一份前缀判断。
"""

from __future__ import annotations

_RELAY_ERROR_PREFIXES = ("[error]", "[错误]")


def is_relay_error_body(text: str | None) -> bool:
    """判断一段“回复”其实是网关塞进来的错误正文，而不是模型真回复。"""
    head = (text or "").strip()[:24].lower()
    return head.startswith(_RELAY_ERROR_PREFIXES)


def relay_error_message(text: str | None) -> str:
    """剥掉 `[error]`/`[错误]` 前缀，得到给用户/日志看的错误正文。"""
    raw = (text or "").strip()
    lowered = raw.lower()
    for prefix in _RELAY_ERROR_PREFIXES:
        if lowered.startswith(prefix):
            raw = raw[len(prefix) :].strip()
            break
    return raw or "上游渠道暂时不可用"


def could_be_relay_error_prefix(text: str | None) -> bool:
    """流式首块可能是 `[error]` 的半个前缀时先扣住，等下一块再判。"""
    head = (text or "").lstrip().lower()
    if not head:
        return True
    return any(prefix.startswith(head) for prefix in _RELAY_ERROR_PREFIXES)
