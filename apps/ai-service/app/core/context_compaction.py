# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""上下文压缩模块(Python 端兜底实现)。

跨端规则(与 TypeScript 共享包 @ihui/context-compaction 对齐):
- 默认触发阈值:88%(0.88)
- 默认目标:60%(0.6)
- 默认尾部保留:6 条 non-system 消息
- 压缩策略:保留全部 system(固定前导,可为多条)+ 尾部至少 N 条(按 tool_calls 配对组对齐),
  中段用结构化摘要替代
- 摘要格式:[上下文摘要 — 之前 N 条消息已压缩] 标记行 + 分层金字塔摘要
  (近层 = 最后 ceil(N*0.3) 条至少 1 条:user/assistant 与 tool result 保留前 200 字符;
   远层 = 其余消息:user/assistant 浓缩到前 120 字符,tool result 前 120 字符)
- 摘要防嵌套:历史摘要消息(SUMMARY_MARKER 开头)再压缩时正文原样并入、条数累加,不再套规则摘要
- tool_calls 配对保护:kr 切分按配对组对齐,assistant(tool_calls) 与其 tool 结果不拆散(防孤 tool 消息 400)
- 防循环两级降级:压缩后仍超阈值时,先截断最后一条消息内容降级(trigger=truncated);
  截断到最小长度仍超阈值(典型:system 本身巨大)才返回原消息(trigger=incompressible)

设计目的:
- API 层(apps/api)在调用 ai-service 前已调用 TS 共享包压缩
- ai-service 本层是兜底:防御性压缩,避免 API 漏传 contextLimit 时仍能保护上下文

【BPE 词表:本模块与 TS 侧目前 NOT 一致(实测 2026-10-07)—— 原"等价"说法已撤】
- 本模块原文写着「跨端一致性:Python 实现与 TS 共享包逻辑等价」,而 TS 侧
  packages/context-compaction/src/token-estimate.ts 的头注同时写着「Python 等价实现见本文件」
  —— **两侧互指对方为等价,却建立在两张不同的 BPE 词表上**:
    · 本模块 :92 是 `tiktoken.get_encoding("cl100k_base")` ⇒ **cl100k_base**;
    · TS 侧那条 import 未指定编码,而 gpt-tokenizer ^3.4.0 主入口**实际再导出
      `./encoding/o200k_base.js`**(证据:node_modules/gpt-tokenizer/esm/main.js 第 2 行)
      ⇒ **o200k_base**。
- 分歧样本(纯 ASCII、无 CJK、无 emoji):"Addition is defined by the successor function."
  TS 侧 8 token / 本侧 9 token。差在 `Add+ition` 这一个合并:o200k 切 ['Addition',…],
  cl100k 切 ['Add','ition',…]。中文放大得更狠(实测"上下文压缩模块的跨端一致性判据。"= 13 vs 22)。
- 后果不是"小数点误差":压缩按估算占比触发(0.88),两端对同一段对话算出不同 token 数
  ⇒ 同一段上下文可能**在 TS 侧已触发压缩、在本侧尚未触发**(或反之)。
- ⚠️ 既有 packages/context-compaction/tests/fixtures/parity.json 的 24 条消息在两张表下
  **逐条同值**,那是**巧合**(整批落在等值子集上、踩不到分歧词),**不是**"两端一致"的证据。
- 机器判据:scripts/check-bpe-encoding-parity.mjs(C1 读两端真实声明 + C2 实跑两端生产估算器
  逐值比对 + C3 反向锁防空转),该门当前**判红**。
- **2026-10-17 机主授权代行拍板:两端统一 cl100k_base** —— TS 侧已显式指定该表,本模块原样;
  机器判据 scripts/check-bpe-encoding-parity.mjs 在统一后应判绿(2026-10-20 现读)。

【本模块两条降级路径 —— 2026-10-20 已改为可见(warning + runtime_encoding_name)】
- 加载失败 fallback 到 **p50k_base**(第三张表):仍保留兜底,但会 warning,
  且 `runtime_encoding_name()` 会返回 `p50k_base(fallback)` ⇒ 故障期不再静默分叉;
- encode 失败 fallback 到 `len(text)//4`:同样改为 warning 可见(不再是 debug)。
- 读数里带实际所用表:正常路径 `runtime_encoding_name()` = `cl100k_base`。

【2026-10-31 增量:上下文压力五判据 + micro 档】
- assess_context_pressure():只读五字段(percent_left + warning/error/auto_compact/blocking),
  阈值阶梯只住本模块;compress_messages_if_needed 出口以**纯增量字段**附带,
  既有六字段与压缩结果逐值不变。
- micro_compact_messages():回收最近 N 轮之外的旧 tool 结果正文(占位替换、不删消息),
  info 带 tools_kept / tools_removed,由调用方原样交给 compaction_metrics 既有事件维度。
"""

from __future__ import annotations

import hashlib
import json
import logging
import math
import os
import re
import time
from typing import Any

import tiktoken

from .tunables import (
    DEFAULT_KEEP_RECENT,
    DEFAULT_MIN_MESSAGES,
    DEFAULT_TARGET_RATIO,
    DEFAULT_TRIGGER_RATIO,
    RECLAIM_KEEP_RECENT_ROUNDS,
    RECLAIM_MIN_RESULT_TOKENS,
    RECLAIM_MIN_SAVED_TOKENS,
)

logger = logging.getLogger(__name__)

# 显式再导出跨端统一默认值(唯一真源在 app.core.tunables,供其他模块从本模块引用)
__all__ = [
    "DEFAULT_KEEP_RECENT",
    "DEFAULT_MIN_MESSAGES",
    "DEFAULT_TARGET_RATIO",
    "DEFAULT_TRIGGER_RATIO",
]

# 跨端统一阈值/保留策略:唯一真源在 app.core.tunables(TS 镜像 packages/shared/src/constants.ts)

# 截断降级(truncate-fallback)常量:常规压缩无效时对最后一条消息做内容截断
MIN_TRUNCATE_CHARS = 100  # 截断保留的最小字符数(下限)
TRUNCATE_MARKER = "…[已截断]"  # 截断标记(追加在被截断内容末尾)
MAX_TRUNCATE_ATTEMPTS = 8  # 截断迭代最大次数

# 摘要标记(与 TS 共享包 SUMMARY_MARKER 一致):历史摘要消息以此开头,
# 再压缩时正文原样并入、条数累加(防嵌套),不再套规则摘要
SUMMARY_MARKER = "[上下文摘要"

# 分层金字塔摘要常量:按时间距离分层 —— 越近的保留越多细节,越远的越浓缩,
# 同样 token 预算下信息保留度显著更高(与 TS 共享包 @ihui/context-compaction 逐语义一致)
# 近层占比:非历史摘要消息中最后 ceil(N * ratio) 条(至少 1 条)为近层
SUMMARY_TIER_RECENT_RATIO = 0.3
# 近层消息保留的字符数(user/assistant 直截 + tool result)
SUMMARY_RECENT_CHARS = 200
# 远层消息保留的字符数(user/assistant 浓缩截断 + tool result 截断)
SUMMARY_REMOTE_CHARS = 120
# tool result 摘要保留字符数兼容别名:旧"统一 160"已收编到分层常量(远层 120)
TOOL_RESULT_SUMMARY_CHARS = SUMMARY_REMOTE_CHARS

# ==================== Token 估算开销常量(2026-09-02 跨端对齐) ====================
# 与 TS 共享包 @ihui/context-compaction 逐值一致
MESSAGE_OVERHEAD_TOKENS = 4  # 单条消息固定开销(role/name 分隔)
TOOL_CALL_OVERHEAD_TOKENS = 4  # 单条 tool_call 固定 JSON 协议开销
IMAGE_TOKEN_PLACEHOLDER = 1200  # 多模态图片占位估算(每张图)

# data:image/...;base64,XXX 多模态图片占位正则
_DATA_IMAGE_RE = re.compile(r"data:image/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+")

# 模块级 encoder 缓存(CI 502 修复:lazy 加载避免 import 时报错)
_encoder: tiktoken.Encoding | None = None
# 实际使用的表名(正常 cl100k_base;降级 p50k_base(fallback))—— 让故障期可见
_encoder_name: str | None = None
# 2026-12-21(R62):加载失败后的冷却截止时间(monotonic)。
# 此前 _encoder 失败后仍为 None,下一次 token 估算会再次同步调 tiktoken 下载;
# 下载走网络且无超时,会在事件循环线程里卡住整个 ai-service(实测全部 HTTP 挂死)。
# 现在失败后进入冷却,期间直接抛错给调用方走 len//4 降级,不再反复阻塞事件循环。
_encoder_retry_after: float = 0.0
_ENCODER_RETRY_COOLDOWN_SECONDS = max(
    30.0, float(os.environ.get("IHUI_TIKTOKEN_RETRY_COOLDOWN_SECONDS", "300"))
)


def _get_encoder() -> tiktoken.Encoding:
    """获取 tiktoken encoder(**cl100k_base**)。

    ⚠️ 本函数**不**与 TS 端一致(实测 2026-10-07):TS 侧
    packages/context-compaction/src/token-estimate.ts 的 `import { encode } from 'gpt-tokenizer'`
    未指定编码,而该包主入口实际再导出 `./encoding/o200k_base.js` ⇒ TS 侧是 **o200k_base**。
    本行原文写着「cl100k_base,与 TS 端 gpt-tokenizer 一致」—— 那句"一致"是**错的**,已改正。
    分歧样本(纯 ASCII):"Addition is defined by the successor function."
    TS 侧 8 token / 本侧 9 token(差在 Add+ition 的合并)。

    该docstring 原写"一致"时的代价:压缩按估算占比触发(0.88),两端读数不同 ⇒ 同一段上下文
    可能一边已触发压缩、另一边尚未触发,而 typecheck / lint / 全部既有守门都不红。

    **2026-10-17 拍板:统一 cl100k_base** —— TS 侧已显式指定该表,本模块原样。
    机器判据 scripts/check-bpe-encoding-parity.mjs 在统一后应绿。

    另注:下面的 except 分支会 warning 并切到 **p50k_base**(第三张表);
    `runtime_encoding_name()` 会如实返回 `p50k_base(fallback)`,不再静默。
    """
    global _encoder, _encoder_name, _encoder_retry_after
    if _encoder is not None:
        return _encoder
    if time.monotonic() < _encoder_retry_after:
        raise RuntimeError("tiktoken encoder unavailable (retry cooldown)")
    try:
        _encoder = tiktoken.get_encoding("cl100k_base")
        _encoder_name = "cl100k_base"
        return _encoder
    except Exception as e:
        logger.warning("Failed to load tiktoken cl100k_base: %s, fallback to p50k", e)
    try:
        _encoder = tiktoken.get_encoding("p50k_base")
        _encoder_name = "p50k_base(fallback)"
        return _encoder
    except Exception as e2:
        _encoder_retry_after = time.monotonic() + _ENCODER_RETRY_COOLDOWN_SECONDS
        logger.warning(
            "Failed to load tiktoken p50k_base fallback: %s; fallback len//4 for %ss",
            e2,
            int(_ENCODER_RETRY_COOLDOWN_SECONDS),
        )
        raise RuntimeError("tiktoken encoder unavailable") from e2


def runtime_encoding_name() -> str:
    """返回当前实际使用的 BPE 表名(正常 cl100k_base;降级 p50k_base(fallback))。

    故障期读数必须带实际所用表 —— 只记一句 warning 而不给可读出口,等于"看不见"。
    """
    _get_encoder()
    return _encoder_name or "unknown"


def _estimate_text_with_image_placeholders(text: str) -> int:
    """估算字符串 token,命中 data:image base64 时按 IMAGE_TOKEN_PLACEHOLDER 占位短路。

    跨端对齐:与 TS 共享包 estimateTextWithImagePlaceholders 行为一致,
    避免对超大 base64 段做完整 BPE(慢且虚高)。
    """
    if not text:
        return 0
    matches = list(_DATA_IMAGE_RE.finditer(text))
    if not matches:
        try:
            return len(_get_encoder().encode(text))
        except Exception as e:
            logger.warning(
                "[context_compaction] tiktoken encode 失败,fallback len//4(table=%s): %s",
                _encoder_name or "unknown",
                e,
            )
            return max(1, len(text) // 4)
    total = 0
    cursor = 0
    try:
        enc = _get_encoder()
    except Exception as e:
        logger.warning("[context_compaction] tiktoken encoder 不可用,fallback len//4: %s", e)
        enc = None
    for m in matches:
        if m.start() > cursor:
            seg = text[cursor : m.start()]
            if enc is not None:
                total += len(enc.encode(seg))
            else:
                total += max(1, len(seg) // 4)
        total += IMAGE_TOKEN_PLACEHOLDER
        cursor = m.end()
    if cursor < len(text):
        seg = text[cursor:]
        if enc is not None:
            total += len(enc.encode(seg))
        else:
            total += max(1, len(seg) // 4)
    return total


def _estimate_tool_call_tokens(tc: Any) -> int:
    """估算单条 tool_call 的 token 数(id+type+name+arguments + 固定开销)。

    跨端对齐:与 TS 共享包 estimateToolCallTokens 行为一致。
    """
    if not isinstance(tc, dict):
        return 0
    tc_id = tc.get("id")
    if not isinstance(tc_id, str):
        return 0
    fn = tc.get("function") or {}
    inner = tc_id + (tc.get("type") or "") + (fn.get("name") or "") + (fn.get("arguments") or "")
    return _estimate_text_with_image_placeholders(inner) + TOOL_CALL_OVERHEAD_TOKENS


def estimate_tokens(text: str) -> int:
    """估算字符串的 token 数(BPE 真实分词),与 TS 端 gpt-tokenizer 一致(cl100k_base)。

    含 data:image base64 占位短路(与 TS 共享包 estimateTokens 一致)。
    """
    return _estimate_text_with_image_placeholders(text)


def _is_image_part(part: dict[str, Any]) -> bool:
    """判断 vision part 是否为图片载荷(AIS-016)。

    跨端三家形状都认:
    - OpenAI:`{"type":"image_url","image_url":{"url":...}}`
    - Anthropic:`{"type":"image","source":{...}}`
    - Responses:`{"type":"input_image","image_url":"..."}`

    只判 type(不去解析 url),避免对巨串做任何取值。
    """
    ptype = str(part.get("type") or "").strip().lower()
    return ptype in ("image_url", "image", "input_image")


def estimate_messages_tokens(messages: list[dict[str, Any]]) -> int:
    """估算消息列表的 token 数(2026-09-02 跨端对齐)。

    增量规则(与 TS 共享包一致):
    - 每条消息 +MESSAGE_OVERHEAD_TOKENS
    - assistant tool_calls[].function.arguments 等同字符串参与 BPE,+TOOL_CALL_OVERHEAD_TOKENS/条
    - tool 消息若有 tool_call_id,+TOOL_CALL_OVERHEAD_TOKENS
    - content 中的 data:image base64 段按 IMAGE_TOKEN_PLACEHOLDER 占位
    - OpenAI vision list-of-parts 格式逐 part 估 +MESSAGE_OVERHEAD_TOKENS
    - image_url / image / input_image part(AIS-016):无 text/content 键时按
      IMAGE_TOKEN_PLACEHOLDER 占位计入 —— 旧实现两者皆空 ⇒ 单图只计 1 个
      overhead,压缩阈值系统性低估,压缩不触发或压完仍超窗
    """
    total = 0
    for msg in messages:
        content = msg.get("content", "")
        if isinstance(content, str):
            # str 内容(含缺失时默认 ''):+1 条消息 overhead + 内容 token
            total += MESSAGE_OVERHEAD_TOKENS + estimate_tokens(content)
        elif isinstance(content, list):
            # OpenAI vision 格式:list of {type, text/image_url},逐 part 估
            # overhead 按 part 计(不再额外加消息级 overhead,避免与 TS 不一致)
            for part in content:
                if isinstance(part, dict):
                    text = part.get("text") or str(part.get("content", ""))
                    total += estimate_tokens(text) + MESSAGE_OVERHEAD_TOKENS
                    # AIS-016:图片 part 的载荷在 image_url/image/input_image 键里,
                    # 上面取 text/content 全空 ⇒ 图片被当 0 token。这里按共享包
                    # IMAGE_TOKEN_PLACEHOLDER 补占位(与 data URI 短路同一常量)。
                    if not text and _is_image_part(part):
                        total += IMAGE_TOKEN_PLACEHOLDER
        # content 非 str 非 list(如数字)→ 跳过,不贡献任何 token/overhead
        # tool_calls 参数(token 增量,与 TS 一致)
        tool_calls = msg.get("tool_calls")
        if isinstance(tool_calls, list):
            for tc in tool_calls:
                total += _estimate_tool_call_tokens(tc)
        # tool 消息的 tool_call_id(与 TS 一致)
        if (
            msg.get("role") == "tool"
            and isinstance(msg.get("tool_call_id"), str)
            and msg.get("tool_call_id")
        ):
            total += TOOL_CALL_OVERHEAD_TOKENS
    return total


def _summarize_message(
    msg: dict[str, Any],
    max_chars: int = SUMMARY_RECENT_CHARS,
    *,
    tool_chars: int | None = None,
    ellipsis: str = "...",
) -> str:
    """单条消息摘要:角色 + 内容前 N 字符。

    role='tool' 的结果消息保留前 tool_chars(默认 TOOL_RESULT_SUMMARY_CHARS = 120)字符 + '…'
    (空内容才用纯占位),不用固定占位模板,避免丢失工具结果关键信息(与 TS 共享包对齐)。
    user/assistant 保留前 max_chars(默认 SUMMARY_RECENT_CHARS = 200)字符:
    - 分层近层:传 ellipsis='…' 与 TS 近层直截格式逐字一致
    - 分层远层:传 max_chars=SUMMARY_REMOTE_CHARS(120) 浓缩

    换行规范化:content 内换行折叠为单空格,保证"每消息一行"不变量
    (与 TS 共享包语义一致;多行内容若不折叠会破坏摘要行结构,
    并干扰 _parse_existing_summary 的按行防嵌套解析)。
    """
    role = msg.get("role", "unknown")
    content = msg.get("content", "")
    if not isinstance(content, str):
        content = str(content)
    content = " ".join(content.splitlines())
    if role == "tool":
        if not content:
            return "[tool] (空)"
        keep = TOOL_RESULT_SUMMARY_CHARS if tool_chars is None else tool_chars
        if len(content) > keep:
            content = content[:keep] + "…"
        return f"[{role}] {content}"
    if len(content) > max_chars:
        content = content[:max_chars] + ellipsis
    return f"[{role}] {content}"


# 历史摘要标记行中的覆盖条数(与 TS 共享包格式一致)
_SUMMARY_COUNT_RE = re.compile(r"之前 (\d+) 条消息已压缩")


def _parse_existing_summary(content: str) -> tuple[int, str]:
    """解析历史摘要消息:返回 (旧覆盖条数, 标记行之后的正文)。

    条数解析失败按 1(防嵌套仍生效,计数保守);正文原样返回(仅去首尾空白)。
    """
    match = _SUMMARY_COUNT_RE.search(content)
    covered = int(match.group(1)) if match else 1
    newline_idx = content.find("\n")
    body = content[newline_idx + 1 :] if newline_idx != -1 else ""
    return covered, body.strip()


def _build_structured_summary(
    messages: list[dict[str, Any]],
    custom_summary: str = "",
) -> str:
    """结构化摘要:分层金字塔摘要(近层保留细节 / 远层浓缩)+ 累积摘要(防嵌套)。

    分层(与 TS 共享包 buildSummaryMessage 逐语义一致):
    - 非历史摘要消息按位置分层:最后 ceil(N * SUMMARY_TIER_RECENT_RATIO) 条(至少 1 条)为近层
    - 近层:user/assistant 与 tool result 都保留前 SUMMARY_RECENT_CHARS(200) 字符直截('…' 后缀)
    - 远层:user/assistant 浓缩到前 SUMMARY_REMOTE_CHARS(120) 字符,tool result 前 120 字符
    - 层级只影响保留量,摘要行输出格式无层级标记
    - custom_summary 非空时(LLM 语义摘要)优先级最高:整段替代规则摘要正文,不做分层

    防嵌套(与 TS 共享包 SUMMARY_MARKER 语义一致):
    - 输入中含历史摘要消息(content 以 SUMMARY_MARKER 开头)时不对其套规则摘要,
      其标记行之后的正文原样并入新摘要
    - 新标记行条数 = 非摘要消息条数 + 旧摘要覆盖条数之和
    """
    # 预统计非历史摘要消息条数,确定近层边界(最后 ceil(N * ratio) 条,至少 1 条)
    non_summary_total = 0
    for msg in messages:
        if msg.get("role") == "system":
            continue
        content = msg.get("content", "")
        if isinstance(content, str) and content.startswith(SUMMARY_MARKER):
            continue
        non_summary_total += 1
    recent_count = max(1, math.ceil(non_summary_total * SUMMARY_TIER_RECENT_RATIO))
    recent_from = non_summary_total - recent_count

    summary_lines: list[str] = []
    old_bodies: list[str] = []
    old_covered = 0
    non_summary_count = 0
    for msg in messages:
        if msg.get("role") == "system":
            continue
        content = msg.get("content", "")
        if isinstance(content, str) and content.startswith(SUMMARY_MARKER):
            covered, body = _parse_existing_summary(content)
            old_covered += covered
            if body:
                old_bodies.append(body)
            continue
        is_recent = non_summary_count >= recent_from
        non_summary_count += 1
        if msg.get("role") == "tool":
            summary = (
                _summarize_message(msg, tool_chars=SUMMARY_RECENT_CHARS)
                if is_recent
                else _summarize_message(msg)
            )
        elif is_recent:
            summary = _summarize_message(msg, ellipsis="…")
        else:
            summary = _summarize_message(msg, max_chars=SUMMARY_REMOTE_CHARS)
        if summary:
            summary_lines.append(f"- {summary}")
    total_covered = non_summary_count + old_covered
    lines = [f"{SUMMARY_MARKER} — 之前 {total_covered} 条消息已压缩]"]
    if custom_summary:
        # LLM 语义摘要优先级最高:整段替代(不做分层),标记行计数仍按防嵌套规则累计
        lines.append(custom_summary)
        return "\n".join(lines)
    # 旧摘要正文原样并入(时序在前,不套规则摘要),新摘要行在后
    lines.extend(old_bodies)
    lines.extend(summary_lines)
    return "\n".join(lines)


def _extract_tool_call_ids(tool_calls: object) -> list[str]:
    """从 assistant 消息的 tool_calls 字段提取 tool_call id 列表(isinstance 严格守卫)。

    OpenAI 格式:[{id: str, type: 'function', function: {...}}, ...]
    非 list / 元素非 dict / 缺 id / id 不是非空 str 一律跳过(防御性,不做任何假设)。
    """
    if not isinstance(tool_calls, list):
        return []
    ids: list[str] = []
    for tc in tool_calls:
        if isinstance(tc, dict):
            tc_id = tc.get("id")
            if isinstance(tc_id, str) and tc_id:
                ids.append(tc_id)
    return ids


def _split_pair_groups(
    non_system: list[dict[str, object]],
) -> list[list[dict[str, object]]]:
    """把 non-system 消息切成"配对组":assistant(tool_calls) 与其 tool 结果不可拆散。

    规则(与 TS 共享包语义一致):
    - role='assistant' 且 tool_calls 非空 → 开新组
    - 后续 role='tool' 且 tool_call_id ∈ 该 assistant 的 tool_calls[].id → 入组
      (pending id 集合空了 → 组结束;遇到其他 role → 组结束)
    - 其他消息各自成组;异常序列(tool 无归属)自成组
    - 配对组开放期间遇到的无归属 tool 组延后落组(排在配对组之后),
      保证配对组不被散组打断,摊平后消息顺序与原序一致
    """
    groups: list[list[dict[str, object]]] = []
    deferred: list[list[dict[str, object]]] = []  # 配对组开放期间的无归属 tool 组
    current: list[dict[str, object]] | None = None
    pending: set[str] = set()

    for msg in non_system:
        role = msg.get("role")
        if role == "assistant":
            if current is not None:
                # 新 assistant 结束未闭合的上一组(pending 未空也结束,保留已收集部分)
                groups.append(current)
                groups.extend(deferred)
                deferred.clear()
                current = None
                pending = set()
            call_ids = _extract_tool_call_ids(msg.get("tool_calls"))
            if call_ids:
                current = [msg]
                pending = set(call_ids)
            else:
                groups.append([msg])
            continue

        if role == "tool" and current is not None:
            tc_id = msg.get("tool_call_id")
            if isinstance(tc_id, str) and tc_id in pending:
                current.append(msg)
                pending.discard(tc_id)
                if not pending:
                    groups.append(current)
                    groups.extend(deferred)
                    deferred.clear()
                    current = None
            else:
                # tool 无归属(id 不匹配/缺失)→ 异常序列自成组,当前组保持开放
                deferred.append([msg])
            continue

        # user / 其他 role → 结束开放组,自身成组
        if current is not None:
            groups.append(current)
            groups.extend(deferred)
            deferred.clear()
            current = None
            pending = set()
        groups.append([msg])

    if current is not None:
        groups.append(current)
    groups.extend(deferred)
    return groups


# ==================== 保留锚点(压缩原文保留策略,2026-11-06 立) ====================
# 对齐 rea:compaction 的 preserved_segment 不应当只是"边界描述",还要有**真的不被
# 摘要化的原文**。此前本模块只保留 system + 尾部 keep_recent,head 一律摘要化 ——
# 原始任务陈述、用户硬约束、显式 pin 的消息在第一次压缩后就被摘要吞掉,长会话因此
# 出现目标漂移。本段补一层确定性保留策略(不引 LLM、未命中的消息零差异):
#   - task_anchor:head 的第一个 user 组(会话最早的任务陈述,是"这条会话在干什么"
#     的唯一直接证据);组内 token 超过 ANCHOR_MAX_TASK_TOKENS 时不保留(超长粘贴
#     交给摘要,避免锚点把压缩收益吃掉);
#   - pinned:组内任一消息带 pinned=true(或 metadata.pinned=true)的**整组**;
#     按组保留是为了不拆散 assistant(tool_calls) 与 tool 结果的配对(拆开会 400)。
# 保留锚点原文放在 system 之后、摘要之前(时序正确:它们都早于被摘要区间),并且从
# 摘要输入里剔除 —— 既不重复计 token,也不会被摘要二次吞掉。
ANCHOR_REASON_TASK = "task_anchor"
ANCHOR_REASON_PINNED = "pinned"
ANCHOR_MAX_TASK_TOKENS = 2000
# 任务锚还必须 ≤ 窗口的 10%:在 1000 token 级的极小窗口里,一条 600 token 的
# 任务陈述原样保留会让压缩永远达不到目标(退化成截断降级),这类窗口宁可不锚。
ANCHOR_MAX_CONTEXT_RATIO = 0.10


def _task_anchor_budget(context_limit: int) -> int:
    """任务锚 token 上限:绝对上限与窗口比例上限取小。"""
    absolute = ANCHOR_MAX_TASK_TOKENS
    if context_limit <= 0:
        return absolute
    return min(absolute, max(1, int(context_limit * ANCHOR_MAX_CONTEXT_RATIO)))


def _message_is_pinned(msg: dict[str, Any]) -> bool:
    """pinned 判定:顶层 pinned 优先,其次 metadata.pinned(两种书写都算)。"""
    if msg.get("pinned") is True:
        return True
    meta = msg.get("metadata")
    return isinstance(meta, dict) and meta.get("pinned") is True


def _group_is_previous_summary(group: list[dict[str, Any]]) -> bool:
    """组内首条已是历史摘要 → 不能再当锚点原文保留(否则摘要套摘要)。"""
    if not group:
        return False
    content = group[0].get("content")
    return isinstance(content, str) and content.startswith(SUMMARY_MARKER)


def _split_anchor_groups(
    head_groups: list[list[dict[str, Any]]],
    *,
    context_limit: int = 0,
) -> tuple[
    list[tuple[list[dict[str, Any]], str, int]],
    list[list[dict[str, Any]]],
]:
    """把待压缩组分成 (保留锚点组, 摘要组)。

    锚点按原始顺序返回 [(group, reason, head 内消息偏移)];task_anchor 只认 head 的
    第一个 user 组,且组 token 必须落在 _task_anchor_budget(context_limit) 内。
    偏移用于 boundary 回填**压缩前**下标(与 PreservedSegmentAnchor.index 的语义一致)。
    """
    task_budget = _task_anchor_budget(context_limit)
    anchors: list[tuple[list[dict[str, Any]], str, int]] = []
    rest: list[list[dict[str, Any]]] = []
    offset = 0
    for idx, group in enumerate(head_groups):
        start = offset
        offset += len(group)
        if not group or _group_is_previous_summary(group):
            rest.append(group)
            continue
        if any(_message_is_pinned(m) for m in group):
            anchors.append((group, ANCHOR_REASON_PINNED, start))
            continue
        if (
            idx == 0
            and group[0].get("role") == "user"
            and estimate_messages_tokens(group) <= task_budget
        ):
            anchors.append((group, ANCHOR_REASON_TASK, start))
            continue
        rest.append(group)
    return anchors, rest


# ==================== 上下文压力五判据(只读,2026-10-31 立) ====================
# 对齐外部 agent 运行时的 token budget 判据:percent_left + 四道阈值线。本段是
# **唯一阈值阶梯**,不参与压缩决策(压缩触发仍走 compress_messages_if_needed 的
# trigger_ratio),只把「当前上下文处于哪一档」如实报给调用方 / UI / 指标。
# 阈值语义(percent_left = 窗口剩余百分比,0..100,超窗钳到 0):
#   warning      : percent_left < 40  (已用 > 60%)
#   error        : percent_left < 20  (已用 > 80%)
#   auto_compact : 已用占比 > trigger_ratio(默认 0.88 ⇒ 剩余 < 12%)
#   blocking     : 剩余 = 0(含超窗)
# 判据用整数交叉相乘比较阈值(避免二进制浮点把"恰好踩线"翻转),
# percent_left 只做展示舍入。
CONTEXT_WARNING_PERCENT_LEFT = 40.0
CONTEXT_ERROR_PERCENT_LEFT = 20.0
CONTEXT_BLOCKING_PERCENT_LEFT = 0.0


def assess_context_pressure(
    used_tokens: int,
    context_limit: int,
    *,
    trigger_ratio: float = DEFAULT_TRIGGER_RATIO,
) -> dict[str, Any]:
    """只读判据:当前上下文压力五字段(不改压缩决策、不抛异常)。

    Args:
        used_tokens: 当前上下文已占 token(负数按 0 处理)。
        context_limit: 模型窗口 token;<= 0 表示**拿不到窗口信息** ⇒
            percent_left=None(未判定),四个布尔一律 False —— 不拿 0 冒充
            「窗口耗尽」,也不冒充「安全」。
        trigger_ratio: auto-compact 触发占比(与 compress_messages_if_needed 同源,
            默认 DEFAULT_TRIGGER_RATIO=0.88)。

    Returns:
        {percent_left, is_above_warning, is_above_error,
         is_above_auto_compact, is_at_blocking}
        percent_left 为 0..100 的剩余百分比(超窗钳到 0);其余为 bool。
    """
    if context_limit <= 0:
        # 未判定:拿不到窗口大小就不猜。
        return {
            "percent_left": None,
            "is_above_warning": False,
            "is_above_error": False,
            "is_above_auto_compact": False,
            "is_at_blocking": False,
        }
    used = max(0, int(used_tokens))
    limit = int(context_limit)
    raw_percent_left = (1.0 - used / limit) * 100.0
    percent_left = round(max(0.0, min(100.0, raw_percent_left)), 2)
    # 阈值比较走整数交叉相乘(used*100 vs limit*阈值),避免 0.6/0.8 这类二进制
    # 不可精确表示的值把"恰好踩线"翻转成越线(warning/error 阈值都是整百分比)。
    warning_used_ceiling = limit * int(100 - CONTEXT_WARNING_PERCENT_LEFT)
    error_used_ceiling = limit * int(100 - CONTEXT_ERROR_PERCENT_LEFT)
    return {
        "percent_left": percent_left,
        "is_above_warning": used * 100 > warning_used_ceiling,
        "is_above_error": used * 100 > error_used_ceiling,
        "is_above_auto_compact": used / limit > trigger_ratio,
        "is_at_blocking": used * 100 >= limit * int(100 - CONTEXT_BLOCKING_PERCENT_LEFT),
    }


# ==================== 压缩边界(compaction 帧 boundary,批次 3:上下文账本) ====================
# 目标:压缩不只报"省了多少 token",还要让前端/回放端能画出"哪一刀切在哪、切掉了
# 哪几条、摘要落在哪"。契约见 packages/shared/src/sse/contract.ts 的 compaction.boundary。
# 下标口径(与父任务定义一致,不在这里自创第二套):
#   - removedRange 是**压缩前**原列表下标(0 起,含首条 system 占位);
#   - preservedSegment.anchor 是**压缩后**列表里摘要消息的下标;
#   - preservedSegment.head 是压缩后列表里 anchor 之后第一条保留消息(下标同压缩后列表);
#   - preservedSegment.tail 是 removedRange.endIndex 那条原文(下标为压缩前)。
# 摘要消息只有压缩后才存在,因此 anchor 只能按压缩后下标报;它同时由 anchor 键本身
# 说明语义,不存在"用哪个基准"的歧义。
_BOUNDARY_EXCERPT_MAX = 200
_BOUNDARY_DIGEST_HEX_LEN = 16


def _boundary_content_text(content: Any) -> str:
    """把消息 content 归一成可截断/可摘要的字符串(空/非 str 内容不抛错)。"""
    if isinstance(content, str):
        return content
    if content is None:
        return ""
    try:
        return json.dumps(content, ensure_ascii=False)
    except Exception:
        return str(content)


def _boundary_segment(msg: dict[str, Any] | None, index: int) -> dict[str, Any] | None:
    """构造一个 boundary 锚点段 {index, role, messageId, excerpt, digest};无消息返回 None。"""
    if not isinstance(msg, dict):
        return None
    text = _boundary_content_text(msg.get("content"))
    raw_id = msg.get("id")
    return {
        "index": int(index),
        "role": str(msg.get("role") or ""),
        "messageId": raw_id if isinstance(raw_id, str) and raw_id else None,
        "excerpt": text[:_BOUNDARY_EXCERPT_MAX],
        # 摘要用全文摘要(不是截断后的 excerpt),前端拿它做"同一条消息"的去重键。
        "digest": hashlib.sha256(text.encode("utf-8")).hexdigest()[:_BOUNDARY_DIGEST_HEX_LEN],
    }


def _build_compaction_boundary(
    *,
    trigger: str,
    system_count: int,
    removed_messages: list[dict[str, Any]],
    anchor_message: dict[str, Any],
    compressed_tail: list[dict[str, Any]],
    original_tokens: int,
    compressed_tokens: int,
    duration_ms: int,
    preserved_groups: list[tuple[list[dict[str, Any]], str, int]] | None = None,
    removed_span: int | None = None,
) -> dict[str, Any]:
    """构造 compaction.boundary(只在真正压缩成功时产出)。

    Args:
        trigger: ratio / truncated
        system_count: 压缩前保留下来的 system 消息条数(全部作为固定前导,0..N)
        removed_messages: 被摘要替换掉的 head 原文(压缩前顺序)
        anchor_message: 压缩后列表里的摘要消息
        compressed_tail: 压缩后 anchor 之后保留的消息(用于取 head)
        original_tokens / compressed_tokens: 压缩前后 token 估算
        duration_ms: 本次压缩耗时(调用方用 perf_counter 计时)
        preserved_groups: 未被摘要化的锚点组 [(group, reason, head 内消息偏移)],按原文顺序;
            它们会让摘要消息在压缩后列表里后移(下标 = system_count + 锚点消息数)
        removed_span: 压缩前 head 区间的消息条数(含锚点;缺省 = 被摘要条数)
    """
    start_index = int(system_count)
    span = len(removed_messages) if removed_span is None else int(removed_span)
    end_index = start_index + span - 1
    anchor_messages = [msg for group, _reason, _offset in (preserved_groups or []) for msg in group]
    anchor_index = int(system_count) + len(anchor_messages)
    boundary: dict[str, Any] = {
        "trigger": trigger,
        "tokensBefore": int(original_tokens),
        "tokensAfter": int(compressed_tokens),
        "messagesSummarized": len(removed_messages),
        "durationMs": int(duration_ms),
        "preservedSegment": {
            "head": _boundary_segment(
                compressed_tail[0] if compressed_tail else None, anchor_index + 1
            ),
            "anchor": _boundary_segment(anchor_message, anchor_index),
            "tail": _boundary_segment(
                removed_messages[-1] if removed_messages else None, end_index
            ),
        },
        "removedRange": {
            "startIndex": start_index,
            "endIndex": end_index,
        },
    }
    if preserved_groups:
        anchor_entries: list[dict[str, Any]] = []
        for group, reason, offset in preserved_groups:
            for j, msg in enumerate(group):
                # 压缩前下标(与 PreservedSegmentAnchor.index 的既有语义一致)
                segment = _boundary_segment(msg, int(system_count) + offset + j)
                if segment is None:
                    continue
                anchor_entries.append({**segment, "reason": reason})
        boundary["preservedSegment"]["anchors"] = anchor_entries
        boundary["anchorsCount"] = len(anchor_entries)
    return boundary


def _truncate_fallback(
    system_msgs: list[dict[str, Any]],
    non_system: list[dict[str, Any]],
    context_limit: int,
    original_tokens: int,
    trigger_threshold: int,
    target_threshold: int,
) -> tuple[list[dict[str, Any]], dict[str, Any]] | None:
    """第一级降级:kr=1(按配对组)+ 组内最后一条可截断消息内容截断(system 消息永不截断)。

    常规摘要压缩无法达标时(典型:超长单条消息如粘贴大文件,摘要化收益不足),
    重建 kr=1 方案(system + 摘要 + 最后一组消息),对组内最后一条 content 为 str 的
    user/assistant 消息做内容截断(组内 tool result 不截断,保持 tool_calls 配对完整),
    按 BPE 密度估算裁剪字符量,迭代收敛到目标阈值以下。
    最后一组只有一条消息时与旧行为一致。

    Returns:
        截断后 tokens < 触发阈值 → (截断后的消息列表, info dict, trigger='truncated')
        组内无可安全截断的 str content 消息,或截断到最小长度仍 >= 触发阈值
        (典型:system 本身巨大)→ None(走 incompressible)
    """
    if not non_system:
        return None

    groups = _split_pair_groups(non_system)
    last_group = groups[-1]

    # 截断目标:组内最后一条 content 为非空 str 的 user/assistant 消息(tool result 不截断)
    target_idx: int | None = None
    target_content = ""
    for idx in range(len(last_group) - 1, -1, -1):
        msg = last_group[idx]
        if msg.get("role") not in ("user", "assistant"):
            continue
        content = msg.get("content", "")
        if isinstance(content, str) and content:
            target_idx = idx
            target_content = content
            break
    if target_idx is None:
        return None

    # kr=1 方案:system + 摘要(最后一组之前的全部 non-system) + 最后一组(完整保留)
    to_compress_msgs = [m for group in groups[:-1] for m in group]
    fallback_summary: dict[str, Any] = {
        "role": "user",
        "content": _build_structured_summary(to_compress_msgs),
    }
    kept_group = list(last_group)
    truncated_target: dict[str, Any] = dict(last_group[target_idx])  # 拷贝,不改动原消息
    kept_group[target_idx] = truncated_target
    candidate = [*system_msgs, fallback_summary, *kept_group]

    keep_content = target_content
    tokens = 0
    for _attempt in range(MAX_TRUNCATE_ATTEMPTS):
        truncated_target["content"] = keep_content
        tokens = estimate_messages_tokens(candidate)
        if tokens <= target_threshold:
            break  # 截断成功
        if len(keep_content) <= MIN_TRUNCATE_CHARS:
            break  # 截到下限仍不达标
        excess_tokens = tokens - target_threshold
        # 每 char 的 token 数(BPE 密度),据此估算需裁剪的字符数,1.2 倍安全余量
        density = estimate_tokens(keep_content) / max(1, len(keep_content))
        cut_chars = math.ceil((excess_tokens / max(density, 0.01)) * 1.2)
        keep_content = (
            keep_content[: max(MIN_TRUNCATE_CHARS, len(keep_content) - cut_chars)] + TRUNCATE_MARKER
        )

    if tokens >= trigger_threshold:
        # 截断到最小长度仍超触发阈值 → 第二级 incompressible
        return None

    logger.warning(
        "[Compaction] truncate-fallback: %d → %d tokens (trigger_threshold=%d), "
        "last group target message %d → %d chars",
        original_tokens,
        tokens,
        trigger_threshold,
        len(target_content),
        len(truncated_target["content"]),
    )
    return candidate, {
        "compressed": True,
        "original_tokens": original_tokens,
        "compressed_tokens": tokens,
        "removed_count": len(non_system) - len(last_group),
        "usage_ratio": original_tokens / context_limit,
        "trigger": "truncated",
    }


def compress_messages_if_needed(
    messages: list[dict[str, Any]],
    context_limit: int,
    trigger_ratio: float = DEFAULT_TRIGGER_RATIO,
    target_ratio: float = DEFAULT_TARGET_RATIO,
    keep_recent: int = DEFAULT_KEEP_RECENT,
    custom_summary: str = "",
    accept_below_tokens: int | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """百分比阈值自动压缩(与 TS 共享包 compressContextIfNeeded 等价)。

    Args:
        messages: OpenAI 格式消息列表
        context_limit: 模型上下文窗口大小(tokens)
        trigger_ratio: 触发压缩的占用率(默认 0.88)
        target_ratio: 压缩后的目标占用率(默认 0.6)
        keep_recent: 尾部保留的 non-system 消息数(默认 6;按配对组对齐,可能整组多保留)
        custom_summary: 外部预生成的语义摘要(可选,对齐 TS customSummary):
            非空时摘要正文整段用该文本(不做分层),标记行仍自动生成
        accept_below_tokens: 防循环判据的例外上限(2026-12-06,应急腿专用)。
            常规路径"压后仍 >= 触发阈值"就判无效,是为了避免每轮压缩、摘要套摘要;
            但上游已明示装不下时,判据应是"装得下"而不是"压到六成"——只要压后
            低于这个绝对值就接受(仍优先走截断降级,不会被无谓截断最后一条消息)。
            None = 旧行为(严格按 trigger_ratio 判)。

    Returns:
        (compressed_messages, info)
        - compressed_messages: 压缩后的消息列表(或原列表,若未触发)
        - info: dict {compressed: bool, original_tokens, compressed_tokens, removed_count, usage_ratio, trigger}
    """
    if context_limit <= 0:
        return messages, {
            "compressed": False,
            "original_tokens": 0,
            "compressed_tokens": 0,
            "removed_count": 0,
            "usage_ratio": 0,
            "trigger": "none",
            **assess_context_pressure(0, context_limit, trigger_ratio=trigger_ratio),
        }

    # 批次 3:压缩耗时用 perf_counter 从进入函数算起(包含摘要生成与防循环降级),
    # 口径是"这一次压缩决策花了多久",不是单条消息的编码耗时。
    _started_at = time.perf_counter()

    original_tokens = estimate_messages_tokens(messages)
    trigger_threshold = int(context_limit * trigger_ratio)
    # 防循环判据的实际门线:默认等于触发阈值;应急腿给的例外上限更高时以它为准
    # (上限只许放宽到"模型真装得下",不放宽到"随便压一点就算成功")。
    guard_threshold = trigger_threshold
    if accept_below_tokens is not None:
        guard_threshold = max(trigger_threshold, int(accept_below_tokens))

    if original_tokens <= trigger_threshold:
        return messages, {
            "compressed": False,
            "original_tokens": original_tokens,
            "compressed_tokens": original_tokens,
            "removed_count": 0,
            "usage_ratio": original_tokens / context_limit,
            "trigger": "none",
            **assess_context_pressure(original_tokens, context_limit, trigger_ratio=trigger_ratio),
        }

    # 消息数过少不压缩(minMessages = 2,与 TS 共享包一致)
    if len(messages) < DEFAULT_MIN_MESSAGES:
        return messages, {
            "compressed": False,
            "original_tokens": original_tokens,
            "compressed_tokens": original_tokens,
            "removed_count": 0,
            "usage_ratio": original_tokens / context_limit,
            "trigger": "none",
            **assess_context_pressure(original_tokens, context_limit, trigger_ratio=trigger_ratio),
        }

    # 分割:全部 system(固定前导)+ head(压缩) + tail(保留 keepRecent 条)。
    # AIS-015:入口不止一条 system(客户端多段 system;多模态 system.content 为 list 时
    # llm.py 在 index 1 插入记忆图谱/知识卡片),只认 messages[0] 会让后面几条落进
    # 待摘要区并被摘要循环跳过而静默丢失 —— 这里把所有 system 都不进入摘要输入。
    system_msgs = [msg for msg in messages if msg.get("role") == "system"]
    non_system = [msg for msg in messages if msg.get("role") != "system"]

    if len(non_system) <= keep_recent:
        return messages, {
            "compressed": False,
            "original_tokens": original_tokens,
            "compressed_tokens": original_tokens,
            "removed_count": 0,
            "usage_ratio": original_tokens / context_limit,
            "trigger": "none",
            **assess_context_pressure(original_tokens, context_limit, trigger_ratio=trigger_ratio),
        }

    # 配对组保护:kr 切分点对齐组边界(不拆散 assistant(tool_calls) 与其 tool 结果)
    # 从组列表尾部往前累计消息条数直到 >= keep_recent,toKeep 尾部完整组、toCompress 头部完整组
    groups = _split_pair_groups(non_system)
    tail_groups: list[list[dict[str, object]]] = []
    tail_count = 0
    for group in reversed(groups):
        tail_groups.insert(0, group)
        tail_count += len(group)
        if tail_count >= keep_recent:
            break
    head_groups = groups[: len(groups) - len(tail_groups)]

    if not head_groups:
        # 全部组落入尾部(如单个巨大配对组覆盖整个 kr 窗口)→ 按组无法切分,不压缩
        return messages, {
            "compressed": False,
            "original_tokens": original_tokens,
            "compressed_tokens": original_tokens,
            "removed_count": 0,
            "usage_ratio": original_tokens / context_limit,
            "trigger": "none",
            **assess_context_pressure(original_tokens, context_limit, trigger_ratio=trigger_ratio),
        }

    tail = [msg for group in tail_groups for msg in group]
    # 保留锚点:任务陈述 / pinned 组原样留在 system 之后,并从摘要输入中剔除
    preserved_groups, head_groups = _split_anchor_groups(head_groups, context_limit=context_limit)
    head_span_count = sum(len(group) for group in head_groups) + sum(
        len(group) for group, _reason, _offset in preserved_groups
    )
    head = [msg for group in head_groups for msg in group]
    anchor_msgs = [msg for group, _reason, _offset in preserved_groups for msg in group]

    # 生成结构化摘要(custom_summary 非空时整段替代,不做分层)。
    # head 为空(待压缩区全被锚点保留)时仍走到下面的防循环判据:
    #   候选 = system + 锚点 + 尾部,必然 >= 原 token >= 触发阈值 → 走截断降级/不可压缩,
    #   与"锚点没有腾出空间"的事实一致;不会伪装成一次成功压缩。
    summary_text = _build_structured_summary(head, custom_summary=custom_summary)
    summary_msg: dict[str, Any] = {
        "role": "user",
        "content": summary_text,
    }

    # 合并:system + 保留锚点原文 + summary + tail
    compressed = system_msgs + anchor_msgs + [summary_msg] + tail
    compressed_tokens = estimate_messages_tokens(compressed)
    removed_count = len(head)

    # 防循环保护(与 TS 共享包对齐):压缩后仍超触发阈值 → 常规压缩无效,
    # 不再返回常规压缩结果,避免"每轮都压缩、摘要套摘要"的历史质量退化。
    # 两级降级:先截断最后一条消息内容(truncated),仍不行才判 incompressible
    if compressed_tokens >= guard_threshold:
        # 第一级:截断降级(超长单条消息摘要化收益不足时,截到最后一条消息上)
        fallback = _truncate_fallback(
            system_msgs=system_msgs,
            non_system=non_system,
            context_limit=context_limit,
            original_tokens=original_tokens,
            trigger_threshold=guard_threshold,
            target_threshold=int(context_limit * target_ratio),
        )
        if fallback is not None:
            fallback_messages, fallback_info = fallback
            # 截断降级返回的是改过的消息 ⇒ 判据按压缩后 tokens 报(出口状态,不是入口)
            fallback_info.update(
                assess_context_pressure(
                    int(fallback_info.get("compressed_tokens") or 0),
                    context_limit,
                    trigger_ratio=trigger_ratio,
                )
            )
            # 批次 3:截断降级同样要给边界 —— 它也是"一次真实压缩",只是摘要+截断
            # 而不是纯摘要。被摘要的消息 = 最后一组之前的所有 non-system 消息。
            _fb_tail = fallback_messages[len(system_msgs) + 1 :]
            _fb_removed = non_system[: max(0, len(non_system) - len(_fb_tail))]
            fallback_info["boundary"] = _build_compaction_boundary(
                trigger="truncated",
                system_count=len(system_msgs),
                removed_messages=_fb_removed,
                anchor_message=fallback_messages[len(system_msgs)],
                compressed_tail=_fb_tail,
                original_tokens=original_tokens,
                compressed_tokens=int(fallback_info.get("compressed_tokens") or 0),
                duration_ms=int((time.perf_counter() - _started_at) * 1000),
            )
            return fallback_messages, fallback_info

        # 第二级 incompressible:截断到最小长度仍超门线
        # (典型场景:system prompt 本身巨大且 system 消息永不截断)
        logger.warning(
            "Context incompressible: compressed %d tokens still >= guard threshold %d "
            "(system/material 占用过大), skip re-summarization loop",
            compressed_tokens,
            guard_threshold,
        )
        return messages, {
            "compressed": False,
            "original_tokens": original_tokens,
            "compressed_tokens": compressed_tokens,
            "removed_count": 0,
            "usage_ratio": original_tokens / context_limit,
            "trigger": "incompressible",
            **assess_context_pressure(original_tokens, context_limit, trigger_ratio=trigger_ratio),
        }

    logger.info(
        "Context compressed: %d → %d tokens (removed %d messages, ratio %.2f → %.2f)",
        original_tokens,
        compressed_tokens,
        removed_count,
        original_tokens / context_limit,
        compressed_tokens / context_limit,
    )

    return compressed, {
        "compressed": True,
        "original_tokens": original_tokens,
        "compressed_tokens": compressed_tokens,
        "removed_count": removed_count,
        # 未被摘要化、原样保留的任务锚/pinned 消息条数(removed_count 只统计真被摘要的)
        "anchored_count": len(anchor_msgs),
        "usage_ratio": original_tokens / context_limit,
        "trigger": "ratio",
        # 批次 3:边界信息(压缩前后范围 + 摘要锚点 + 首条保留 + 最后一条被压缩原文)
        # 2026-11-06:preservedSegment.anchors 记录被原样保留的锚点(含 reason)
        "boundary": _build_compaction_boundary(
            trigger="ratio",
            system_count=len(system_msgs),
            removed_messages=head,
            anchor_message=summary_msg,
            compressed_tail=tail,
            original_tokens=original_tokens,
            compressed_tokens=compressed_tokens,
            duration_ms=int((time.perf_counter() - _started_at) * 1000),
            preserved_groups=preserved_groups,
            removed_span=head_span_count,
        ),
        **assess_context_pressure(compressed_tokens, context_limit, trigger_ratio=trigger_ratio),
    }


# ==================== micro-compaction(旧工具结果回收) ====================
# 对齐外部 agent 运行时的 micro 档压缩:不删消息、不动 tool_calls 配对结构,只把
# 「最近 N 轮之外且足够长」的 tool 结果正文替换成占位符。阈值复用 tunables 的
# RECLAIM_* 常量(跨端唯一真源),不再另立第二套数字。
# 与 compress_messages_if_needed 的分工:micro 是廉价前置档(零摘要、零 LLM),
# 本批总收益不足 min_saved_tokens 时整批不落(不白破前缀缓存)。
MICRO_COMPACT_PLACEHOLDER = "[old tool result reclaimed]"
# ==================== micro-compaction 引用感知淘汰(P2-8,2026-12-17) ====================
# 旧实现只按「年龄(最近 N 轮之外)」淘汰,被后续 assistant 反复引用的结果也会被抹掉。
# 现按「引用频次 + 年龄」评分淘汰:低引用、最老的结果先回收;引用频次达到阈值的
# 结果整条保留(热结果),占位符内保留 tool 名/原字符数/短摘要便于模型知道去哪回捞,
# 原文由执行器写入 context_recall(向量库),可用 context_recall 工具按语义回捞。
MICRO_COMPACT_REF_PROTECT_THRESHOLD = 2  # 后续 assistant 消息引用 ≥2 轮 ⇒ 保留不回收
MICRO_COMPACT_PLACEHOLDER_EXCERPT_CHARS = 160  # 占位符内摘要片段上限(字符)
_REF_TOKEN_RE = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.\-/]{3,}")
_REF_STOP_TOKENS = frozenset(
    {
        "true", "false", "null", "none", "http", "https", "file", "data", "text",
        "json", "error", "result", "content", "value", "type", "name", "read",
        "write", "open", "close", "list", "step", "info", "warn", "debug",
    }
)


def _assistant_ref_text(msg: dict[str, Any]) -> str:
    """assistant 消息可供引用匹配的文本:正文 + tool_calls 的函数名与参数。"""
    parts: list[str] = []
    content = msg.get("content")
    if isinstance(content, str):
        parts.append(content)
    elif isinstance(content, list):
        for part in content:
            if isinstance(part, dict) and isinstance(part.get("text"), str):
                parts.append(part["text"])
    for call in msg.get("tool_calls") or []:
        if not isinstance(call, dict):
            continue
        fn = call.get("function") or {}
        if fn.get("name"):
            parts.append(str(fn["name"]))
        args = fn.get("arguments")
        if isinstance(args, str):
            parts.append(args)
        elif args:
            parts.append(str(args))
    return "\n".join(parts)


def _distinctive_tokens(content: str, limit: int = 24) -> list[str]:
    """从工具结果取少量特征 token(去重、封顶),用于判断后续是否引用了该结果。"""
    tokens: list[str] = []
    seen: set[str] = set()
    for tok in _REF_TOKEN_RE.findall(content[:8000]):
        low = tok.lower()
        if low in _REF_STOP_TOKENS or low in seen:
            continue
        seen.add(low)
        tokens.append(tok)
        if len(tokens) >= limit:
            break
    return tokens


def _count_result_references(
    messages: list[dict[str, Any]],
    idx: int,
    tool_name: str,
    content: str,
) -> int:
    """统计该 tool 结果被后续多少条 assistant 消息引用(命中结果特征 token)。

    不按工具名本身计数:同名工具(read_file 等)会出现多次,裸工具名不能证明
    模型在引用**这一条**结果,否则所有旧结果都会被误判成热结果而永不回收。
    """
    tokens = _distinctive_tokens(content)
    refs = 0
    for j in range(idx + 1, len(messages)):
        msg = messages[j]
        if msg.get("role") != "assistant":
            continue
        text = _assistant_ref_text(msg)
        if not text:
            continue
        if tokens and any(tok in text for tok in tokens):
            refs += 1
    return refs


def _micro_placeholder(tool_name: str, content: str) -> str:
    """被回收工具结果的占位符:未命名保持历史常量原文,有 name 时附摘要片段。"""
    if not tool_name:
        return MICRO_COMPACT_PLACEHOLDER
    snippet = " ".join(content.split())[:MICRO_COMPACT_PLACEHOLDER_EXCERPT_CHARS]
    return (
        f"{MICRO_COMPACT_PLACEHOLDER} tool={tool_name} chars={len(content)} "
        f"excerpt={snippet}"
    )


def micro_compact_messages(
    messages: list[dict[str, Any]],
    *,
    keep_recent_rounds: int = RECLAIM_KEEP_RECENT_ROUNDS,
    min_result_tokens: int = RECLAIM_MIN_RESULT_TOKENS,
    min_saved_tokens: int = RECLAIM_MIN_SAVED_TOKENS,
    context_limit: int = 0,
    trigger_ratio: float = DEFAULT_TRIGGER_RATIO,
    prune_large: bool = False,
    protect_referenced: bool = True,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """micro-compaction:按「引用频次 + 年龄」回收旧 tool 结果正文(不修改传入对象)。

    Args:
        messages: OpenAI 格式消息列表。
        keep_recent_rounds: 最近 N 个 assistant 轮内的 tool 结果不回收。
        min_result_tokens: 单条 tool 结果低于该 token 数不值得回收。
        min_saved_tokens: 本批总节省低于该值 ⇒ 整批不落(返回原列表)。
        context_limit: 可选窗口大小;> 0 时 info 附五判据(按压缩后 tokens 报),
            <= 0 时 percent_left=None(未判定)。
        trigger_ratio: 五判据的 auto-compact 阈值(与 compress 同源)。
        prune_large: 为 True 时先对超阈值工具结果做头/尾裁剪(对齐 DSH
            `dsh-compaction-tool-result-pruner`),再做旧结果回收;默认 False
            只保留原有 micro 语义,生产执行器在压力触发时显式开启。
        protect_referenced: 为 True(默认)时,被后续 assistant 引用 ≥
            MICRO_COMPACT_REF_PROTECT_THRESHOLD 轮的旧结果保留不回收(热结果);
            候选池内部按 (引用频次升序, 年龄降序) 排序,低引用最老的先淘汰。

    Returns:
        (messages, info)
        - messages: 回收后的新列表,或原列表(未达收益门槛)
        - info: {compressed, original_tokens, compressed_tokens, removed_count,
                 tools_kept, tools_removed, tools_pruned, trigger, llm_summary,
                 protected_referenced, evicted_tool_refs, evicted_for_recall, percent_left…}
        tools_kept / tools_removed 是**工具结果条数**,与 compaction_metrics 既有
        事件维度同名对齐;removed_count 仍表示删除的消息条数(本档恒 0)。
        tools_pruned 是头尾裁剪条数,单独报,不并进 tools_removed(两种动作不混算)。
        evicted_for_recall 仅在真正回收时非空:被回收工具结果的原始 OpenAI 消息,
        供执行器写入 context_recall 向量库做语义回捞。
    """
    original_tokens = estimate_messages_tokens(messages)
    base_messages = messages
    pruned_count = 0
    prune_saved_chars = 0
    if prune_large:
        base_messages, prune_info = prune_oversized_tool_results(messages)
        pruned_count = int(prune_info.get("pruned_count") or 0)
        prune_saved_chars = int(prune_info.get("saved_chars") or 0)
    tool_total = 0
    # 候选元组:(idx, 引用频次, 年龄轮数)
    scored: list[tuple[int, int, int]] = []
    protected_referenced = 0
    rounds_seen = 0
    # 从尾部往前走:每遇到一条 assistant 记一轮;最近 keep_recent_rounds 轮内的 tool 保留。
    for idx in range(len(base_messages) - 1, -1, -1):
        role = base_messages[idx].get("role")
        if role == "assistant":
            rounds_seen += 1
            continue
        if role != "tool":
            continue
        tool_total += 1
        if rounds_seen < keep_recent_rounds:
            continue
        content = base_messages[idx].get("content", "")
        if not isinstance(content, str) or not content:
            continue
        if estimate_tokens(content) < min_result_tokens:
            continue
        tool_name = str(base_messages[idx].get("name") or "")
        refs = _count_result_references(base_messages, idx, tool_name, content)
        if protect_referenced and refs >= MICRO_COMPACT_REF_PROTECT_THRESHOLD:
            # 热结果:被后续多轮反复引用,回收会丢当前推理直接依赖的证据。
            protected_referenced += 1
            continue
        scored.append((idx, refs, rounds_seen))
    # 低引用优先,同龄里引用少的先;引用相同则更老的(年龄轮数大)先淘汰。
    scored.sort(key=lambda item: (item[1], -item[2], item[0]))
    reclaimable: list[int] = [item[0] for item in scored]

    tools_removed = 0
    compacted = base_messages
    compressed_tokens = original_tokens
    evicted_for_recall: list[dict[str, Any]] = []
    if reclaimable:
        candidate: list[dict[str, Any]] = list(base_messages)
        for idx in reclaimable:
            replacement = dict(base_messages[idx])
            original_content = str(base_messages[idx].get("content", ""))
            tool_name = str(base_messages[idx].get("name") or "")
            replacement["content"] = _micro_placeholder(tool_name, original_content)
            candidate[idx] = replacement
        candidate_tokens = estimate_messages_tokens(candidate)
        if original_tokens - candidate_tokens >= min_saved_tokens:
            compacted = candidate
            compressed_tokens = candidate_tokens
            tools_removed = len(reclaimable)
            for idx in reclaimable:
                original_msg = base_messages[idx]
                tool_name = str(original_msg.get("name") or "")
                recall_msg: dict[str, Any] = {
                    "role": "tool",
                    "tool_call_id": str(original_msg.get("tool_call_id") or ""),
                    "content": str(original_msg.get("content", "")),
                }
                if tool_name:
                    recall_msg["name"] = tool_name
                evicted_for_recall.append(recall_msg)
    if pruned_count > 0 and tools_removed == 0:
        # 只裁剪未回收:仍需按裁剪后的实际 token 数报,不能沿用裁剪前读数。
        compacted = base_messages
        compressed_tokens = estimate_messages_tokens(base_messages)

    info: dict[str, Any] = {
        "compressed": tools_removed > 0 or pruned_count > 0,
        "original_tokens": original_tokens,
        "compressed_tokens": compressed_tokens,
        "removed_count": 0,
        "tools_kept": tool_total - tools_removed,
        "tools_removed": tools_removed,
        "tools_pruned": pruned_count,
        "prune_saved_chars": prune_saved_chars,
        "protected_referenced": protected_referenced,
        "evicted_for_recall": evicted_for_recall,
        "trigger": ("micro" if tools_removed > 0 else ("prune" if pruned_count > 0 else "none")),
        "llm_summary": False,
    }
    info.update(
        assess_context_pressure(compressed_tokens, context_limit, trigger_ratio=trigger_ratio)
    )
    return compacted, info


# ==================== 超大工具结果头尾裁剪(2026-11-23,对齐 DSH pruner) ====================
# 与 micro 档的分工:micro 会把「旧」结果整段换成占位符;本档只对**超过阈值**的
# 工具结果保留头 + 尾,中间打标记。它保信息、省 token,且不会把最近一轮的大输出
# 整段抹掉 —— 最近结果往往是当前任务的直接证据。DSH 默认 8192/4096/1024,按
# Unicode 码点计;头+标记+尾必须 ≤ 阈值,保证一次收敛且不增长。
TOOL_RESULT_PRUNE_THRESHOLD_CHARS = 8192
TOOL_RESULT_PRUNE_HEAD_CHARS = 4096
TOOL_RESULT_PRUNE_TAIL_CHARS = 1024
TOOL_RESULT_PRUNE_MARKER = "\n\n[... tool result middle pruned ...]\n\n"


def _prune_tool_content(
    content: Any,
    *,
    threshold_chars: int,
    head_chars: int,
    tail_chars: int,
) -> tuple[Any, bool, int]:
    """把一条 tool content 折成头+标记+尾;返回 (新内容, 是否裁剪, 裁剪前字符数)。

    字符串与多模态 parts 两种形状都支持:多模态只合并 text 段后裁剪,图片/结构化
    part 原位保留(与 DSH「富内容保持原有顺序」对齐)。不修改传入对象。
    """
    if isinstance(content, str):
        if len(content) <= threshold_chars:
            return content, False, 0
        return (
            content[:head_chars]
            + TOOL_RESULT_PRUNE_MARKER
            + (content[-tail_chars:] if tail_chars > 0 else ""),
            True,
            len(content),
        )
    if not isinstance(content, list):
        return content, False, 0

    text_parts = [
        part
        for part in content
        if isinstance(part, dict)
        and part.get("type") == "text"
        and isinstance(part.get("text"), str)
    ]
    if not text_parts:
        return content, False, 0
    total_chars = sum(len(str(part["text"])) for part in text_parts)
    if total_chars <= threshold_chars:
        return content, False, 0

    combined = "".join(str(part["text"]) for part in text_parts)
    pruned_text = (
        combined[:head_chars]
        + TOOL_RESULT_PRUNE_MARKER
        + (combined[-tail_chars:] if tail_chars > 0 else "")
    )
    # 第一个 text part 的位置放裁剪后的文本,其余 text part 丢掉;非文本 part
    # 按原相对顺序保留。content 里没有 text part 时上面已经早退。
    output: list[Any] = []
    inserted = False
    for part in content:
        if (
            isinstance(part, dict)
            and part.get("type") == "text"
            and isinstance(part.get("text"), str)
        ):
            if not inserted:
                replacement = dict(part)
                replacement["text"] = pruned_text
                output.append(replacement)
                inserted = True
            continue
        output.append(part)
    return output, True, total_chars


def prune_oversized_tool_results(
    messages: list[dict[str, Any]],
    *,
    threshold_chars: int = TOOL_RESULT_PRUNE_THRESHOLD_CHARS,
    head_chars: int = TOOL_RESULT_PRUNE_HEAD_CHARS,
    tail_chars: int = TOOL_RESULT_PRUNE_TAIL_CHARS,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """把历史里超阈值的工具结果裁成「头 + middle pruned + 尾」。

    - 只改 `role == "tool"` 的 content;tool_call_id、名称、错误等元数据原样保留。
    - 未超阈值的消息不碰;没有任何裁剪时返回**原列表对象**(调用方可据此零成本跳过)。
    - 按 Unicode 码点切片,不会把 emoji 拆成两半;头+标记+尾严格 ≤ 阈值。
    - 富内容 part(图片等)不计数、不裁剪,保持原有相对顺序。
    """
    if (
        threshold_chars < 1
        or head_chars < 0
        or tail_chars < 0
        or head_chars + len(TOOL_RESULT_PRUNE_MARKER) + tail_chars > threshold_chars
    ):
        raise ValueError(
            "tool result prune budget invalid: head + marker + tail must be <= threshold"
        )
    pruned_count = 0
    original_chars = 0
    pruned_chars = 0
    result: list[dict[str, Any]] = messages
    for idx, message in enumerate(messages):
        if message.get("role") != "tool":
            continue
        new_content, changed, before_chars = _prune_tool_content(
            message.get("content"),
            threshold_chars=threshold_chars,
            head_chars=head_chars,
            tail_chars=tail_chars,
        )
        if not changed:
            continue
        if pruned_count == 0:
            result = list(messages)
        replacement = dict(message)
        replacement["content"] = new_content
        result[idx] = replacement
        pruned_count += 1
        original_chars += before_chars
        pruned_chars += len(
            "".join(
                str(part.get("text", ""))
                for part in new_content
                if isinstance(part, dict) and part.get("type") == "text"
            )
            if isinstance(new_content, list)
            else str(new_content)
        )
    return result, {
        "pruned_count": pruned_count,
        "original_chars": original_chars,
        "pruned_chars": pruned_chars,
        "saved_chars": max(0, original_chars - pruned_chars),
        "threshold_chars": threshold_chars,
        "head_chars": head_chars,
        "tail_chars": tail_chars,
    }



# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

