# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""异常 → 可判断的错误详情（2026-12-06 立，单一真相源）。

为什么需要它：`httpx` 的连接类异常（`ConnectTimeout` / `ConnectError` / `ReadTimeout`）
`str(e)` 是空串，旧写法 `f"搜索失败: {e}"` / `f"图片检索失败: {str(e)}"` 于是产出
"搜索失败: "这种什么都看不出的消息 —— 模型拿着它无法决策（该重试、该换路还是该放弃），
用户拿着它也无法判断是断网、超时还是被墙。

真实触发（2026-12-06）：本机直连 DuckDuckGo 实测 `ConnectTimeout`，
`task-media-image-search` 的五次调用全返回空错误串，`search_web` / `image_search`
两枚工具同时哑火。

判据：任何 `ok=False` 的返回里，`error` 不许为空串；连接类异常要额外标注这是出网问题
而不是数据问题。`errorCode` 供调用方分支用，`message` 供人读。
"""

from __future__ import annotations

# httpx 连接层异常名（无消息或消息无意义的那一族）。
_UNREACHABLE_EXC_NAMES = frozenset(
    {
        "ConnectTimeout",
        "ConnectError",
        "ReadTimeout",
        "ReadError",
        "WriteTimeout",
        "WriteError",
        "PoolTimeout",
        "RemoteProtocolError",
        "ProxyError",
    }
)


def describe_exc(exc: BaseException, *, offshore: bool = False) -> tuple[str, str, str]:
    """把异常折成 `(detail, error_code_suffix, hint)`。

    detail 永不为空：优先 `str(exc)`，空则取类型名（`ConnectTimeout` 的 str 是空串）。
    error_code_suffix 是 `<TOOL>_` 之后那一段：`UNREACHABLE` / `FAILED`。
    hint 是可操作提示；`offshore=True` 由调用方声明"这个后端点本来就在境外"，
    因为连接类异常的 detail 只有一个类型名，靠字符串猜域名猜不出来。
    """
    detail = str(exc) or type(exc).__name__
    unreachable = type(exc).__name__ in _UNREACHABLE_EXC_NAMES or "getaddrinfo" in detail
    if not unreachable:
        return detail, "FAILED", ""
    hint = (
        "（连接境外站点失败：本机当前无可用出网代理，该后端点在这台机器上不可达）"
        if offshore
        else "（网络不可达：目标站点连接失败）"
    )
    return detail, "UNREACHABLE", hint
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
