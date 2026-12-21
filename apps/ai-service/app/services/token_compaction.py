# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Token 压缩模块:RTK(Reduce Token Key)+ Caveman 两种算法。

RTK(Reduce Token Key):
    将重复出现的长 token 序列替换为短 key($1 $2 ...),建立 key→原文映射表。
    适用场景:工具调用重复 schema / 长 system prompt 重复段落。

Caveman:
    将完整句子压缩为"关键词骨架"(主语+谓语+宾语),去除停用词/修饰词。
    适用场景:对话历史压缩(用户长消息 → 关键词)。

组合策略 RTK_CAVEMAN:
    先 RTK 压缩重复,再 Caveman 压缩历史,工具调用场景压缩率 ≥90%。

对齐 OmniRoute(RTK+Caveman 89% 压缩率),本实现目标超越 OmniRoute。

类型约束(AGENTS.md §3):禁用 Any,用 object + isinstance 类型守卫。
"""

from __future__ import annotations

import logging
import os
import re
import time
from array import array
from dataclasses import dataclass, field
from enum import Enum
from typing import TypeAlias

import tiktoken

from ..core.context_compaction import estimate_tokens

logger = logging.getLogger(__name__)

# 类型别名:OpenAI 消息格式(role/content/tool_calls 等),value 类型异构用 object
# UP040:运行环境 Python 3.11 不支持 PEP 695 `type` 关键字(需 3.12+)
Message: TypeAlias = dict[str, object]  # noqa: UP040

# RTK 配置
MIN_RTK_TOKENS: int = 10          # 重复序列最少 token 数(对齐 OmniRoute)
MIN_RTK_CHARS: int = 30           # 重复序列最少字符数(预过滤,token 验证为准)
MAX_RTK_KEYS: int = 50            # 最多 key 数量(避免映射表过大)
RTK_KEY_PREFIX: str = "$"         # key 前缀
# 消息边界分隔符:含 \x00,正常 LLM 文本不会包含,确保拆分无歧义
MSG_SEPARATOR: str = "\x00<RTK_BOUND>\x00"

# Caveman 配置
DEFAULT_KEEP_RECENT: int = 6      # 默认保留最近 N 条不压缩

# 内置最小停用词表(英文 + 中文),data/stopwords.json 不存在时使用
_DEFAULT_STOPWORDS: frozenset[str] = frozenset({
    # 英文冠词/代词/介词/连词/助动词/副词
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "could",
    "should", "may", "might", "must", "can", "shall", "to", "of", "in",
    "on", "at", "by", "for", "with", "about", "as", "into", "through",
    "during", "before", "after", "above", "below", "from", "up", "down",
    "out", "off", "over", "under", "again", "further", "then", "once",
    "here", "there", "when", "where", "why", "how", "all", "both", "each",
    "few", "more", "most", "other", "some", "such", "no", "nor", "not",
    "only", "own", "same", "so", "than", "too", "very", "just", "now",
    "i", "me", "my", "we", "our", "you", "your", "he", "him", "his",
    "she", "her", "it", "its", "they", "them", "their", "what", "which",
    "who", "whom", "this", "that", "these", "those", "am",
    # 中文高频虚词/助词/代词(单字为主,过滤粒度细)
    "的", "了", "在", "是", "我", "有", "和", "就", "不", "人", "都",
    "上", "也", "很", "到", "说", "要", "去", "你", "会", "着", "没",
    "看", "好", "这", "那", "里", "为", "把", "被", "让", "从", "向",
    "往", "以", "于", "对", "跟", "给", "但", "而", "如", "因", "所",
    "或", "还", "吧", "呢", "吗", "啊", "哦", "嗯", "哈", "嘛",
})

# 模块级 encoder 缓存(与 context_compaction.py 一致,cl100k_base)
_encoder: tiktoken.Encoding | None = None
# R62:与 context_compaction 同款失败冷却,避免下游反复同步下载 tiktoken 阻塞事件循环
_encoder_retry_after: float = 0.0
_ENCODER_RETRY_COOLDOWN_SECONDS = max(
    30.0, float(os.environ.get("IHUI_TIKTOKEN_RETRY_COOLDOWN_SECONDS", "300"))
)

# 批58(接线):远端压缩 v2 保留历史截断开关 —— 默认 off(行为与接线前逐字节等价)。
# 开启:REMOTE_COMPACT_V2_ENABLED=1;预算:REMOTE_COMPACT_MAX_TOKENS=<int>(默认 64000,
# 与 app/core/remote_compact.py 的 RETAINED_MESSAGE_TOKEN_BUDGET(codex 值)一致)。
def _remote_compact_v2_enabled() -> bool:
    return os.environ.get("REMOTE_COMPACT_V2_ENABLED", "false").strip().lower() in (
        "on",
        "1",
        "true",
        "yes",
    )


def _remote_compact_max_tokens(model: str | None = None) -> int:
    """远端压缩 v2 的保留历史预算(2026-12-05 第十五批:按模型自适应)。

    优先级:env ``REMOTE_COMPACT_MAX_TOKENS``(>0)> 按模型上下文的一半,上限 64000。

    为什么不再固定 64000:那是 codex 在 128k 上下文上的经验值。对 64k 上下文的模型
    (deepseek 等),固定 64000 等于"全保留",压缩前的截断形同虚设 —— 台账里
    "64000 硬编码"指的就是这个不自洽,不是"没有 env 可配"。env 仍可显式覆盖,
    运维能力不变。
    """
    raw = os.environ.get("REMOTE_COMPACT_MAX_TOKENS", "").strip()
    if raw:
        try:
            value = int(raw)
        except ValueError:
            value = 0
        if value > 0:
            return value
    from app.core.model_context_window import resolve_compaction_context_limit

    return min(64_000, max(1, resolve_compaction_context_limit(model) // 2))


def _log_remote_compact_warning(msg: str, exc: BaseException) -> None:
    """降级告警(本模块无 logger,走 warnings 通道,不新增依赖)。"""
    import warnings

    warnings.warn(f"{msg}: {exc}", RuntimeWarning, stacklevel=2)


def _get_encoder() -> tiktoken.Encoding:
    """获取 tiktoken encoder(cl100k_base,与 context_compaction.py 一致)。"""
    global _encoder, _encoder_retry_after
    if _encoder is not None:
        return _encoder
    if time.monotonic() < _encoder_retry_after:
        raise RuntimeError("tiktoken encoder unavailable (retry cooldown)")
    try:
        _encoder = tiktoken.get_encoding("cl100k_base")
        return _encoder
    except Exception as e:
        logger.warning("Failed to load tiktoken cl100k_base: %s, fallback to p50k", e)
    try:
        _encoder = tiktoken.get_encoding("p50k_base")
        return _encoder
    except Exception as e2:
        _encoder_retry_after = time.monotonic() + _ENCODER_RETRY_COOLDOWN_SECONDS
        logger.warning(
            "Failed to load tiktoken p50k_base fallback: %s; fallback len//4 for %ss",
            e2,
            int(_ENCODER_RETRY_COOLDOWN_SECONDS),
        )
        raise RuntimeError("tiktoken encoder unavailable") from e2


class CompactionStrategy(str, Enum):  # noqa: UP042 — 与项目其他 5 个 services 文件保持一致(combo_router 等)
    """压缩策略枚举(str 子类,支持 JSON 序列化 + 值比较)。"""

    RTK = "rtk"
    CAVEMAN = "caveman"
    RTK_CAVEMAN = "rtk_caveman"


@dataclass
class CompactionResult:
    """压缩结果。

    Attributes:
        original_tokens: 原始消息的 token 数(含 4 token/条 overhead)
        compressed_tokens: 压缩后消息的 token 数
        compression_ratio: 压缩率 = (original - compressed) / original,值越大压缩越好
        strategy: 使用的压缩策略
        rtk_map: RTK key → 原文映射表(Caveman 不可逆,解压只还原 RTK 部分)
        compressed_messages: 压缩后的消息列表
    """

    original_tokens: int
    compressed_tokens: int
    compression_ratio: float
    strategy: CompactionStrategy
    rtk_map: dict[str, str] = field(default_factory=dict)
    compressed_messages: list[Message] = field(default_factory=list)


# 扩展预算:最多对多少个"去重后的重复窗口"做最长重复串扩展。
# 2026-12-16 实测:旧实现逐字符向两端扩展,长对话里同一段 JSON schema 反复出现时
# 退化成 O(n^2) —— 8814 评测实例一次 compact_messages 阻塞事件循环 5 分钟以上,
# 连带所有并发请求超时。超预算只减少候选数(压缩率略降),不影响正确性。
MAX_RTK_EXTEND_WINDOWS: int = 8000
_RTK_MAX_POSITIONS_PER_WINDOW: int = 6  # 最多需要 pos[0..5](前 5 对相邻位置)
_RTK_ROLL_BASE: int = 1000003
_RTK_ROLL_MASK: int = (1 << 64) - 1


def _find_repeated_substrings(
    text: str,
    min_len: int = MIN_RTK_CHARS,
    max_results: int = MAX_RTK_KEYS * 2,
) -> list[str]:
    """找文本中所有长度 ≥ min_len 的重复子串(至少出现 2 次)。

    算法:滑动窗口收集重复位置,再用 64 位滚动哈希 + 二分求 LCP,
    在 O(log n) 内把每对相邻重复位置向两端扩展为最长重复子串。
    返回按长度降序排列的重复子串列表(去重)。

    性能:窗口扫描 O(n·min_len)(切片在 C 层);扩展 O(k·pairs·log n),
    k 受 MAX_RTK_EXTEND_WINDOWS 硬预算约束 ⇒ 最坏耗时有界。
    """
    n = len(text)
    if n < min_len * 2:
        return []

    # 滑动窗口,记录每个窗口内容的前若干个出现位置
    positions: dict[str, list[int]] = {}
    max_pos = _RTK_MAX_POSITIONS_PER_WINDOW
    for i in range(n - min_len + 1):
        sub = text[i:i + min_len]
        # 跨消息边界(\x00)的窗口最终都会被过滤,这里直接跳过,避免无意义扩展
        if "\x00" in sub:
            continue
        lst = positions.get(sub)
        if lst is None:
            positions[sub] = [i]
        elif len(lst) < max_pos:
            lst.append(i)

    repeated_windows = [pl for pl in positions.values() if len(pl) >= 2]
    if not repeated_windows:
        return []

    # 消息边界表:next_sep[i] = i 起最近一个 \x00 的下标(无则 n);
    # prev_sep[i] = i 之前(含 i)最近一个 \x00 的下标(无则 -1)。
    next_sep = array("i", [n]) * (n + 1)
    nxt = n
    for i in range(n - 1, -1, -1):
        if text[i] == "\x00":
            nxt = i
        next_sep[i] = nxt
    prev_sep = array("i", [-1]) * n
    prv = -1
    for i in range(n):
        if text[i] == "\x00":
            prv = i
        prev_sep[i] = prv

    # 滚动哈希(2^64 取模):正序一份 + 逆序一份,用于前向 / 后向 LCP 二分。
    hf = array("Q", [0]) * (n + 1)
    hr = array("Q", [0]) * (n + 1)
    pw = array("Q", [0]) * (n + 1)
    pw[0] = 1
    hfv = 0
    hrv = 0
    base = _RTK_ROLL_BASE
    mask = _RTK_ROLL_MASK
    rev = text[::-1]
    for i in range(n):
        hfv = (hfv * base + ord(text[i])) & mask
        hrv = (hrv * base + ord(rev[i])) & mask
        hf[i + 1] = hfv
        hr[i + 1] = hrv
        pw[i + 1] = (pw[i] * base) & mask

    def _lcp_f(p1: int, p2: int, limit: int) -> int:
        lo, hi = 0, limit
        while lo < hi:
            mid = (lo + hi + 1) >> 1
            if ((hf[p1 + mid] - hf[p1] * pw[mid]) & mask) == (
                (hf[p2 + mid] - hf[p2] * pw[mid]) & mask
            ):
                lo = mid
            else:
                hi = mid - 1
        return lo

    def _lcp_r(p1: int, p2: int, limit: int) -> int:
        lo, hi = 0, limit
        while lo < hi:
            mid = (lo + hi + 1) >> 1
            if ((hr[p1 + mid] - hr[p1] * pw[mid]) & mask) == (
                (hr[p2 + mid] - hr[p2] * pw[mid]) & mask
            ):
                lo = mid
            else:
                hi = mid - 1
        return lo

    # 找出现 ≥2 次的窗口,扩展为最长重复子串
    # 扩展时在 \x00(MSG_SEPARATOR 边界)处停止,避免跨越消息边界
    # 对每个窗口添加两个版本:
    #   1. 向前+向后扩展(最长特定子串,如 " 0: {schema}")
    #   2. 只向后扩展(通用子串,如 "{schema}"),捕获高收益通用重复
    candidates: list[str] = []
    for extended_windows, pos_list in enumerate(repeated_windows):
        if extended_windows >= MAX_RTK_EXTEND_WINDOWS:
            break
        # 限制相邻对数(取前 5 对足够覆盖典型场景)
        max_pairs = min(len(pos_list) - 1, 5)
        best = ""
        for j in range(max_pairs):
            p1, p2 = pos_list[j], pos_list[j + 1]
            # 向前扩展:逆序 LCP,遇消息边界 / 文本头停
            back_limit = min(p1 - prev_sep[p1] - 1, p2 - prev_sep[p2] - 1)
            start = p1 - _lcp_r(n - p1, n - p2, back_limit)
            # 向后扩展:正序 LCP,遇消息边界 / 文本尾停
            s1 = p1 + min_len
            s2 = p2 + min_len
            fwd_limit = min(n - s1, n - s2, next_sep[s1] - s1, next_sep[s2] - s2)
            end = s1 + _lcp_f(s1, s2, fwd_limit)
            extended = text[start:end]
            if len(extended) > len(best):
                best = extended
        if len(best) >= min_len:
            candidates.append(best)
        # 只向后扩展版本(从窗口起始不向前),捕获通用子串(如纯 schema)
        p1, p2 = pos_list[0], pos_list[1]
        s1 = p1 + min_len
        s2 = p2 + min_len
        fwd_limit = min(n - s1, n - s2, next_sep[s1] - s1, next_sep[s2] - s2)
        backward_only = text[p1:s1 + _lcp_f(s1, s2, fwd_limit)]
        if len(backward_only) >= min_len and backward_only != best:
            candidates.append(backward_only)

    # 去重 + 按长度降序
    seen: set[str] = set()
    unique: list[str] = []
    for c in candidates:
        if c not in seen:
            seen.add(c)
            unique.append(c)
    unique.sort(key=len, reverse=True)
    return unique[:max_results]


def _extract_content_text(content: object) -> str:
    """从消息 content 字段提取纯文本(str 或 list[dict] 格式)。

    OpenAI vision 格式 content 为 list[{type, text/image_url}],
    提取所有 text 字段拼接;非 str/list 转 str();None/空返回 ""。
    """
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for part in content:
            if isinstance(part, dict):
                text = part.get("text")
                if isinstance(text, str):
                    parts.append(text)
            elif isinstance(part, str):
                parts.append(part)
        return " ".join(parts)
    if content is None:
        return ""
    return str(content)


def _rtk_compress_messages(
    messages: list[Message],
    min_tokens: int = MIN_RTK_TOKENS,
    max_keys: int = MAX_RTK_KEYS,
) -> tuple[list[Message], dict[str, str]]:
    """RTK 压缩:检测重复 token 序列,用 $N 占位符替换。

    流程:
    1. 各消息文本用 MSG_SEPARATOR 拼接为全局文本(保留消息边界)
    2. 找重复子串(长度 ≥ MIN_RTK_CHARS,token 数 ≥ min_tokens)
    3. 贪心替换:从最长开始,replace 全部出现为 $N
    4. 拆分回各条消息,保留原 role 和其他字段

    Returns:
        (compressed_messages, rtk_map) — rtk_map: {$N: 原文}
    """
    if not messages:
        return [], {}

    # 1. 拼接(分隔符含 \x00,正常文本不含)
    texts = [_extract_content_text(msg.get("content", "")) for msg in messages]
    full_text = MSG_SEPARATOR.join(texts)

    # 2. 找重复子串
    repeats = _find_repeated_substrings(full_text, min_len=MIN_RTK_CHARS)

    # 3. 按收益(出现次数 × 长度)降序排序,而非纯长度
    #    纯长度排序会优先替换 " N: {schema}"(长但只出现 2 次),
    #    而非 "{schema}"(短但出现 30 次),导致压缩率低。
    #    收益 = (count - 1) * len(repeat) 反映替换后节省的字符数。
    #
    #    过滤规则:
    #    a) 含 \x00 的 repeat 跳过:MSG_SEPARATOR 以 \x00 为边界,
    #       repeat 若含 \x00(即使不含完整 MSG_SEPARATOR)替换后会破坏消息边界。
    #    b) 只保留跨消息重复(msg_count >= 2):RTK 设计目标是跨消息去重,
    #       单条消息内的重复由 BPE 自身处理,不应触发 RTK。
    scored: list[tuple[int, str]] = []
    for repeat in repeats:
        if "\x00" in repeat:
            continue
        if estimate_tokens(repeat) < min_tokens:
            continue
        count = full_text.count(repeat)
        if count < 2:
            continue
        # 检查 repeat 出现在几条不同消息中(跨消息去重)
        msg_count = sum(1 for t in texts if repeat in t)
        if msg_count < 2:
            continue
        benefit = (count - 1) * len(repeat)
        scored.append((benefit, repeat))
    scored.sort(key=lambda x: x[0], reverse=True)

    # 4. 贪心替换:从收益最高开始,前序替换可能使后续候选 count < 2 则跳过
    rtk_map: dict[str, str] = {}
    key_idx = 1
    compressed_full = full_text
    for _, repeat in scored:
        # 检查在当前压缩文本中是否仍出现 ≥2 次(前序替换可能已改变)
        count = compressed_full.count(repeat)
        if count < 2:
            continue
        key = f"{RTK_KEY_PREFIX}{key_idx}"
        rtk_map[key] = repeat
        compressed_full = compressed_full.replace(repeat, key)
        key_idx += 1
        if len(rtk_map) >= max_keys:
            break

    # 5. 拆分回各条消息(分隔符未被替换,拆分安全)
    compressed_texts = compressed_full.split(MSG_SEPARATOR)

    # 6. 重建消息(浅拷贝 + 替换 content,保留 role 等字段)
    compressed_messages: list[Message] = []
    for orig_msg, comp_text in zip(messages, compressed_texts, strict=True):
        new_msg: Message = dict(orig_msg)
        new_msg["content"] = comp_text
        compressed_messages.append(new_msg)

    return compressed_messages, rtk_map


def _extract_keywords(text: str, stopwords: frozenset[str]) -> list[str]:
    r"""提取关键词:英文单词 + 中文连续字符段 + 数字,去停用词。

    - 英文:[A-Za-z][A-Za-z0-9_-]{1,}(≥2 字符),小写化查停用词
    - 中文:[\u4e00-\u9fff]+ 连续段,按单字过滤停用词后拼接
    - 数字:\d+ 整数(保留数值信息)
    """
    keywords: list[str] = []
    # 英文单词(≥2 字符,含连字符/下划线/数字后缀)
    for word in re.findall(r"[A-Za-z][A-Za-z0-9_-]{1,}", text):
        w = word.lower()
        if w not in stopwords:
            keywords.append(word)
    # 中文连续字符段(按单字过滤停用词)
    for seg in re.findall(r"[\u4e00-\u9fff]+", text):
        chars = [c for c in seg if c not in stopwords]
        if chars:
            keywords.append("".join(chars))
    # 数字(保留数值,对齐 Caveman 保留宾语中的量化信息)
    for num in re.findall(r"\d+", text):
        keywords.append(num)
    return keywords


def _caveman_compress_text(text: str, stopwords: frozenset[str]) -> str:
    """Caveman 压缩:将完整句子压缩为关键词骨架。

    分句(中英文标点 + 换行 + 分号)→ 每句提取关键词 → 句子内用空格连接关键词 →
    句子之间用 " | " 连接(区分句子边界,且 | 数量少,token 开销低于句子内用 |)。
    空句/无关键词的句子被跳过。

    注:句子内用空格而非 |,因 tiktoken BPE 编码中空格前缀会合并到下一个词
    (system processes = 2 tokens),而 | 是独立 token(system|processes = 3 tokens),
    句子内用 | 会导致压缩后 token 数反增。

    2026-07-30 优化:保护 RTK 占位符($N)不被数字提取破坏。
    rtk_caveman 组合策略中,RTK 将重复 schema 替换为 $1/$2 占位符,但 _extract_keywords
    的 \\d+ 会把 $1 中的 1 当关键词保留,削弱压缩效果。用 Unicode 控制字符
    (\\x01 + \\x10+i + \\x02)临时替换 $N,Caveman 压缩后再还原,提升压缩率 5-8 个百分点。
    """
    if not text:
        return ""
    # 保护 RTK 占位符 $N(也保护用户文本中的 $N 如 "$1" 美元,语义等价保留)
    placeholders: list[str] = []

    def _stash(m: re.Match[str]) -> str:
        idx = len(placeholders)
        placeholders.append(m.group(0))
        # 用 SOH(0x01)+ 索引字符(0x10+i,避开 ASCII 数字/字母)+ STX(0x02)包裹
        # 这些控制字符不会被 _extract_keywords 的任何正则匹配([A-Za-z]/[\u4e00-\u9fff]/\d+)
        return f"\x01{chr(0x10 + idx)}\x02"

    protected = re.sub(r"\$\d+", _stash, text)

    # 分句:按 . ! ? 。 ! ? \n ; ； 分割
    sentences = re.split(r"[.!?。!?\n;；]+", protected)
    skeletons: list[str] = []
    for sent in sentences:
        sent = sent.strip()
        if not sent:
            continue
        keywords = _extract_keywords(sent, stopwords)
        if keywords:
            skeletons.append(" ".join(keywords))
    compressed = " | ".join(skeletons)

    # 还原 RTK 占位符
    for i, ph in enumerate(placeholders):
        compressed = compressed.replace(f"\x01{chr(0x10 + i)}\x02", ph)
    return compressed


def _caveman_compress_messages(
    messages: list[Message],
    stopwords: frozenset[str],
    keep_recent: int = DEFAULT_KEEP_RECENT,
) -> list[Message]:
    """Caveman 压缩:保留最后 keep_recent 条不压缩,其余压缩为关键词骨架。

    keep_recent=0 表示压缩全部消息。Caveman 不可逆(信息有损)。
    压缩后为空的消息回退为原文(避免空 content)。
    """
    if not messages:
        return []
    n = len(messages)
    keep = min(keep_recent, n)
    head = messages[:n - keep]
    tail = messages[n - keep:]

    compressed_head: list[Message] = []
    for msg in head:
        new_msg: Message = dict(msg)
        text = _extract_content_text(msg.get("content", ""))
        compressed = _caveman_compress_text(text, stopwords)
        # 压缩为空(无关键词)或压缩后 token 数增加(短文本分隔符开销)时回退原文
        if not compressed or estimate_tokens(compressed) > estimate_tokens(text):
            new_msg["content"] = text
        else:
            new_msg["content"] = compressed
        compressed_head.append(new_msg)

    return compressed_head + tail


def _estimate_messages_tokens(messages: list[Message]) -> int:
    """估算消息列表 token 数(含每条 4 token overhead,与 context_compaction.py 一致)。"""
    total = 0
    for msg in messages:
        text = _extract_content_text(msg.get("content", ""))
        total += estimate_tokens(text) + 4
    return total


class TokenCompactor:
    """Token 压缩器:RTK + Caveman 两种算法,支持组合策略。

    用法:
        result = token_compactor.compact_messages(
            messages, strategy=CompactionStrategy.RTK_CAVEMAN
        )
        # 压缩率 = result.compression_ratio
        # 压缩后消息 = result.compressed_messages
        # 解压(仅还原 RTK): TokenCompactor.decompress(result)
    """

    def __init__(self, stopwords: frozenset[str] | None = None) -> None:
        self._stopwords = stopwords if stopwords is not None else _DEFAULT_STOPWORDS
        # 预热 encoder(避免首次调用延迟)
        _get_encoder()

    def compact_messages(
        self,
        messages: list[Message],
        strategy: CompactionStrategy = CompactionStrategy.RTK_CAVEMAN,
        keep_recent: int = DEFAULT_KEEP_RECENT,
        model: str | None = None,
    ) -> CompactionResult:
        """压缩消息列表。

        Args:
            messages: OpenAI 格式消息列表([{role, content, ...}])
            strategy: 压缩策略(RTK / CAVEMAN / RTK_CAVEMAN)
            keep_recent: Caveman 策略保留最近 N 条不压缩(RTK 不使用此参数)
            model: 目标模型名(仅用于按上下文窗口推导远端压缩 v2 的保留预算;
                None 时按默认 128k 上下文解析,与旧行为一致)

        Returns:
            CompactionResult:含压缩后消息、压缩率、rtk_map
        """
        if not messages:
            return CompactionResult(
                original_tokens=0,
                compressed_tokens=0,
                compression_ratio=0.0,
                strategy=strategy,
                rtk_map={},
                compressed_messages=[],
            )

        original_tokens = _estimate_messages_tokens(messages)

        # 批58(接线):远端压缩 v2 的保留历史截断(遵循统一工程规范)。
        # 默认 off;on 时先按保留预算截断历史,再走既有压缩策略。失败静默降级,
        # 保证 off 时压缩结果与接线前逐字节等价。
        if _remote_compact_v2_enabled():
            try:
                from app.core.remote_compact import (
                    Envelope,
                    truncate_retained_messages_for_remote_compaction,
                )

                envelopes = [Envelope(item=m, metadata=None) for m in messages]
                kept = truncate_retained_messages_for_remote_compaction(
                    envelopes, _remote_compact_max_tokens(model)
                )
                messages = [env.item for env in kept]
            except Exception as e:  # noqa: BLE001 - 截断失败降级为不截断
                _log_remote_compact_warning("remote_compact 截断失败(降级不截断)", e)

        # 按策略分发
        rtk_map: dict[str, str] = {}
        if strategy == CompactionStrategy.RTK:
            compressed, rtk_map = _rtk_compress_messages(messages)
        elif strategy == CompactionStrategy.CAVEMAN:
            compressed = _caveman_compress_messages(messages, self._stopwords, keep_recent)
        elif strategy == CompactionStrategy.RTK_CAVEMAN:
            # 三阶段压缩(RTK → Caveman → 二次 RTK):
            # 1. RTK 压缩跨消息完全重复的子串(schema + 重复文本段 → $N 占位符)
            rtk_compressed, rtk_map = _rtk_compress_messages(messages)
            # 2. Caveman 压缩为关键词骨架(保留最近 N 条不压缩)
            #    _caveman_compress_text 内部保护 $N 占位符不被数字提取破坏
            caveman_compressed = _caveman_compress_messages(rtk_compressed, self._stopwords, keep_recent)
            # 3. 二次 RTK(2026-07-30 优化):Caveman 骨架中跨消息重复的关键词序列
            #    (如 schema 字段名 type/function/name/parameters 在每条消息都出现)再次去重
            #    预计提升压缩率 3-5 个百分点,达到 90%+ 目标
            compressed, rtk_map_2 = _rtk_compress_messages(caveman_compressed)
            rtk_map.update(rtk_map_2)
        else:
            # 不会到达(Enum 已穷尽,防御性兜底)
            compressed = [dict(m) for m in messages]

        compressed_tokens = _estimate_messages_tokens(compressed)
        ratio = (
            (original_tokens - compressed_tokens) / original_tokens
            if original_tokens > 0
            else 0.0
        )

        return CompactionResult(
            original_tokens=original_tokens,
            compressed_tokens=compressed_tokens,
            compression_ratio=ratio,
            strategy=strategy,
            rtk_map=rtk_map,
            compressed_messages=compressed,
        )

    def compact_text(self, text: str, strategy: CompactionStrategy) -> CompactionResult:
        """压缩单个文本(封装为单条 user 消息处理,keep_recent=0 全量压缩)。

        空文本返回零值结果(避免单条空消息的 4 token overhead 误报)。
        """
        if not text:
            return CompactionResult(
                original_tokens=0,
                compressed_tokens=0,
                compression_ratio=0.0,
                strategy=strategy,
                rtk_map={},
                compressed_messages=[],
            )
        messages: list[Message] = [{"role": "user", "content": text}]
        return self.compact_messages(messages, strategy=strategy, keep_recent=0)

    @staticmethod
    def decompress(result: CompactionResult) -> list[Message]:
        """解压:还原 RTK 占位符(Caveman 不可逆,不还原)。

        Args:
            result: compact_messages 返回的 CompactionResult

        Returns:
            还原后的消息列表($N 占位符被替换回原文,深拷贝避免污染原 result)
        """
        rtk_map = result.rtk_map
        if not rtk_map:
            return [dict(m) for m in result.compressed_messages]

        restored: list[Message] = []
        for msg in result.compressed_messages:
            new_msg: Message = dict(msg)
            content = new_msg.get("content", "")
            if isinstance(content, str):
                for key, orig in rtk_map.items():
                    content = content.replace(key, orig)
                new_msg["content"] = content
            restored.append(new_msg)
        return restored


# 模块级单例(对齐 context_compaction.py 的模块级函数风格)
token_compactor = TokenCompactor()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
