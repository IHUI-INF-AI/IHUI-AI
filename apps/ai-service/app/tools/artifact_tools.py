# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# WATERMARK-PLACEHOLDER(本行由 scripts/watermark.mjs inject 替换为横幅)

"""G3 Beyond-Coding 泛化:create_artifact 交付物工具(2026-10-30 立)。

让 agent 在对话中产出 html_report | slides | sheet | doc | video_ref 五类
交付物。落法(不建新表,挂既有机制):

- **payload 落盘**:仓库根 `tmp/artifacts/<artifact_id>/v<version>.<ext>` ——
  即 `app/routers/artifacts.py` 既有白名单目录,`.owner` sidecar 归属契约与
  generate_chart 逐字同构(宿主注入的 __user_id,LLM 不可控);
- **结构化 JSON 附件**:Artifact 元数据记录经既有 `artifacts_store`
  (Redis hash `mcp:artifacts:<conversation_id>`,内存降级)登记为会话附件,
  summarize_artifacts 等既有聚合面自动可见;更新时复用同一 attachment_id;
- **目录级索引**:`artifact.json`(最新版元数据)+ `owner.json`(user_id +
  session_id),供 apps/api 导出端点按 artifact_id 直查与归属校验。

版本语义:更新 = version+1,**旧版 payload 文件保留**(文件名带版本号)。
类型/校验词表与 packages/shared/src/artifact/types.ts 同源,改动必须两侧同步。
"""

from __future__ import annotations

import ast
import asyncio
import hashlib
import json
import logging
import os
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from ..core.static_html_fonts import ensure_font_style_tag

logger = logging.getLogger(__name__)

# 项目根 = 仓库根（由 __file__ 推导，禁止写死盘符）
_PROJECT_ROOT = Path(__file__).resolve().parents[4]

# 产物根目录:默认仓库根 tmp/artifacts(与 routers/artifacts.py 白名单同址);
# env IHUI_ARTIFACTS_DIR 仅供测试/部署重定向(与 STORAGE_DIR 同一惯例)。
def _artifacts_dir() -> Path:
    return Path(os.environ.get("IHUI_ARTIFACTS_DIR") or (_PROJECT_ROOT / "tmp" / "artifacts"))

# 交付物五型(与 shared DELIVERABLE_ARTIFACT_KINDS 逐字一致)
_ALLOWED_KINDS: frozenset[str] = frozenset({"html_report", "slides", "sheet", "doc", "video_ref"})
_ALLOWED_STATUSES: frozenset[str] = frozenset({"draft", "final"})

# kind → 落盘扩展名 / MIME(与 shared ARTIFACT_EXT_BY_KIND / ARTIFACT_MIME_BY_KIND 同步)
_EXT_BY_KIND: dict[str, str] = {
    "html_report": "html",
    "slides": "json",
    "sheet": "json",
    "doc": "md",
    "video_ref": "json",
}
_MIME_BY_KIND: dict[str, str] = {
    "html_report": "text/html; charset=utf-8",
    "slides": "application/json",
    "sheet": "application/json",
    "doc": "text/markdown; charset=utf-8",
    "video_ref": "application/json",
}

_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)

# 2026-12-20 总管任务交付实测确定性护栏:用户明确要写邮件主题时，交付物必须有一行
# 独立主题（兼容 Markdown 标题/加粗/列表前缀），不能只靠模型自由发挥漏写。
_EMAIL_SUBJECT_LINE_RE = re.compile(
    r"(?m)^\s*(?:[-*+>#]+\s*)*\*{0,2}(?:邮件)?主题\*{0,2}\s*[:：]"
)


async def _latest_user_message(session_id: str, user_id: str) -> str:
    """取当前会话最后一条用户原话；读取失败返回空串（不阻断产物落盘）。"""
    if not session_id or not user_id:
        return ""
    try:
        from ..services.memory import memory_store

        scope = memory_store.scope_user_id(session_id, user_id)
        rows = await memory_store.get(session_id, limit=12, user_id=scope)
        for row in reversed(rows):
            if str(row.get("role") or "") == "user":
                text = str(row.get("content") or "").strip()
                if text:
                    return text
    except Exception:  # noqa: BLE001 - 校验旁路故障不得阻断主流程
        logger.debug("读取用户原话失败(跳过交付物检查)", exc_info=True)
    return ""


_RELATIVE_DATE_RE = re.compile(
    r"下周[一二三四五六日天]|本周[一二三四五六日天]|这周[一二三四五六日天]|大后天|后天|明天|今天"
)
_QUOTED_TITLE_RE = re.compile(r"标题(?:叫|为|是|写成)?\s*[「“\"]([^」”\"]{1,60})[」”\"]")
_PLACEHOLDER_RE = re.compile(r"\$(?:\d+|\{|\()")
_REQUIRED_TERMS_SENTENCE_RE = re.compile(
    r"(?:正文|内容|文中)[^。\n]{0,20}?(?:必须|需要|要)(?:出现|包含|包括|含)[^。\n]*"
)
_QUOTED_TERM_RE = re.compile(r"[「“\"]([^」”\"]{1,40})[」”\"]")
_COLUMNS_SPEC_RE = re.compile(r"列名(?:用|为|是)?\s*[「“\"]([^」”\"]{1,80})[」”\"]")
_ATTENDEES_SPEC_RE = re.compile(r"(?:参会人|参与人|与会人|参会人员|与会人员)\s*[:：]\s*([^。；\n]+)")
_LIST_SPEC_RE = re.compile(
    r"(?:维度|核心内容|必要内容)(?:包括|包含|涵盖|有|为|[:：])\s*([^。；\n]+)"
)
_DATA_ITEMS_RE = re.compile(r"(?:数据|明细|原始数据)\s*[:：]\s*([^。\n]+)")
_DATA_AMOUNT_ITEM_RE = re.compile(
    r"(?:^|[，,、；;：:\s])([\u4e00-\u9fffA-Za-z][\u4e00-\u9fffA-Za-z0-9/·-]{1,11})"
    r"(?=\s*[¥￥]?\d)"
)
_SLIDES_MIN_PAGES_RE = re.compile(r"至少\s*(\d+)\s*页")
_SLIDES_SECTIONS_RE = re.compile(r"至少\s*\d+\s*页\s*[：:（(]\s*([^）)\n。]+)")
_SECTIONS_SPEC_RE = re.compile(
    r"(?:正文|内容|报告|文档|演示稿)[^。\n]{0,8}?(?:包含|包括|分为)\s*"
    r"([^。\n]+?)\s*(?:四|三|两|五|\d+|几)\s*部分\s*(?=[。\n，,；;]|$)"
)


def _delivery_search_text(content: str) -> str:
    """交付物可检索文本：JSON 正文额外展开转义前的明文，避免 \\uXXXX 转义导致误判缺失。"""
    text = str(content or "")
    try:
        loaded = json.loads(text)
    except (TypeError, ValueError):
        return text
    if isinstance(loaded, (dict, list)):
        try:
            return text + "\n" + json.dumps(loaded, ensure_ascii=False)
        except (TypeError, ValueError):
            return text
    return text


def _delivery_sections_missing(content: str, user_message: str) -> list[str]:
    """用户明确给出章节/页要点列表（如「包含行业现状、发展趋势…四部分」）时检查是否覆盖。"""
    prompt = str(user_message or "")
    search_text = _delivery_search_text(content)
    sections: list[str] = []
    for pattern in (_SLIDES_SECTIONS_RE, _SECTIONS_SPEC_RE):
        for match in pattern.finditer(prompt):
            raw = match.group(1).strip()
            # 「正文必须包含「A」「B」「C」三个词」属于必现关键词，不是章节列表；
            # 必须交给 _delivery_required_terms_missing 逐词校验，避免把引号串当成单个章节。
            if "「" in raw or "」" in raw or "“" in raw or "”" in raw or '"' in raw:
                continue
            raw = re.sub(r"\s*(?:等|四部分|三部分|两部分|五部分|\d+部分)\s*$", "", raw)
            raw = re.sub(r"\s*(?:四|三|两|五|\d+)?部分.*$", "", raw)
            raw = re.split(r"[，,]\s*至少\s*\d+\s*(?:字|页|条|行|个)", raw, maxsplit=1)[0]
            for item in re.split(r"[、，,；;]|以及|与|和|及", raw):
                term = item.strip(" 「」“”\"'：:；;、，,。")
                term = re.sub(r"^第\s*\d+\s*页\s*", "", term).strip()
                if term in {"标题页", "封面", "封面页", "目录", "目录页", "结束页", "结尾", "结尾页"}:
                    continue
                if term and len(term) <= 24 and term not in sections:
                    sections.append(term)
    return [term for term in sections if term not in search_text]


def _delivery_slides_count_error(content: str, user_message: str) -> str:
    """用户明确说「至少 N 页」时检查 slides 实际页数。"""
    match = _SLIDES_MIN_PAGES_RE.search(str(user_message or ""))
    if not match:
        return ""
    try:
        loaded = json.loads(content)
    except (json.JSONDecodeError, ValueError):
        return ""
    slides = loaded.get("slides") if isinstance(loaded, dict) else None
    if not isinstance(slides, list):
        return ""
    want = int(match.group(1))
    if len(slides) < want:
        return f"演示稿至少需要 {want} 页，当前只有 {len(slides)} 页，请补齐后重新调用 create_artifact"
    return ""


def _delivery_required_terms_missing(content: str, user_message: str) -> list[str]:
    """用户原话里明确要求「正文必须出现「X」「Y」」或指定列名时，检查交付物是否落实。"""
    prompt = str(user_message or "")
    search_text = _delivery_search_text(content)
    missing: list[str] = []
    for sentence in _REQUIRED_TERMS_SENTENCE_RE.findall(prompt):
        for term in _QUOTED_TERM_RE.findall(sentence):
            term = term.strip()
            if term and term not in search_text and term not in missing:
                missing.append(term)
    columns_match = _COLUMNS_SPEC_RE.search(prompt)
    if columns_match:
        for raw in re.split(r"[、,，/]", columns_match.group(1)):
            term = raw.strip()
            if term and term not in search_text and term not in missing:
                missing.append(term)
    attendees_match = _ATTENDEES_SPEC_RE.search(prompt)
    if attendees_match:
        for raw in re.split(r"[、,，/]", attendees_match.group(1)):
            term = raw.strip(" 　「」“”\"'")
            if 2 <= len(term) <= 20 and term not in search_text and term not in missing:
                missing.append(term)
    # 用户点名「维度包括 A、B、C」或「数据：交通费 1200 元，餐饮费 860 元」时，
    # 降级模型容易在改写时漏项；按原话抽取短词做确定性必现校验，缺项即打回重写。
    for match in _LIST_SPEC_RE.finditer(prompt):
        for raw in re.split(r"[、，,；;]|以及|和|及|与", match.group(1)):
            term = raw.strip(" 　「」“”\"'：:。")
            if 2 <= len(term) <= 16 and term not in search_text and term not in missing:
                missing.append(term)
    for match in _DATA_ITEMS_RE.finditer(prompt):
        for term in _DATA_AMOUNT_ITEM_RE.findall(match.group(1)):
            term = term.strip()
            if (
                term
                and term not in {"合计", "总计", "小计", "金额", "数量", "备注", "类别"}
                and term not in search_text
                and term not in missing
            ):
                missing.append(term)
    return missing


def _delivery_identity_error(title: str, content: str, user_message: str) -> str:
    """交付物身份护栏：拦截未替换占位符与明显串题的标题。

    2026-12-28 全量基线实测：降级弱模型会产出「$1 交付说明」「2026 年度总结」
    （用户要的却是「新品发布会」）等完全串题的交付物。这里按用户原话里明确写出的
    「标题「…」」做确定性核对，并在标题/正文残留未替换占位符时拒绝落盘，让模型
    在同一轮看到明确纠错后重试，而不是把错误产物挂到用户会话上。
    """
    prompt = str(user_message or "")
    if _PLACEHOLDER_RE.search(title) or ("$1" in content and "$1" not in prompt):
        return "交付物标题或正文仍含未替换占位符 $1，请严格依据用户原话重新生成完整交付物后再调用 create_artifact"
    expected = _QUOTED_TITLE_RE.search(prompt)
    if expected:
        want = expected.group(1).strip()
        if want and want not in title:
            return (
                f"交付物标题与用户指定不符：标题必须包含「{want}」，"
                "当前标题串题，请重新调用 create_artifact 生成正确主题的完整交付物"
            )
    return ""


def _repair_delivery_content(
    kind: str, content: str, title: str, user_message: str
) -> tuple[str, list[str], list[str]]:
    """补齐可确定性核验的交付格式/时间项；返回(修后正文, 已自动修复项, 仍缺失项)。"""
    repairs: list[str] = []
    missing: list[str] = []
    if kind != "doc" or not user_message:
        return content, repairs, missing
    lower = user_message.lower()
    wants_email = "邮件" in user_message or "邮箱" in user_message or "email" in lower or "e-mail" in lower
    if wants_email and "主题" in user_message and not _EMAIL_SUBJECT_LINE_RE.search(content):
        subject = title.strip() or "回复邮件"
        content = f"主题：{subject}\n\n{content.lstrip()}"
        repairs.append("邮件主题")
    # 用户明确说出的相对时间（如下周三）必须原样出现在交付物里；模型误写成相邻周次时确定性纠正，
    # 完全没写则拒绝落盘并要求补齐（防止把承诺日期写错或写丢）。
    for token in dict.fromkeys(_RELATIVE_DATE_RE.findall(user_message)):
        if token in content:
            continue
        if token.startswith("下周"):
            wrong = "本周" + token[2:]
        elif token.startswith("本周"):
            wrong = "下周" + token[2:]
        elif token.startswith("这周"):
            wrong = "下周" + token[2:]
        else:
            wrong = ""
        if wrong and wrong in content:
            content = content.replace(wrong, token)
            repairs.append(token)
        else:
            missing.append(token)
    return content, repairs, missing


def _now_iso() -> str:
    """UTC ISO 时间戳(带 Z 后缀,与 shared z.iso.datetime() 校验兼容)。"""
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def _fail(tool: str, code: str, message: str) -> dict[str, Any]:
    return {"tool": tool, "ok": False, "errorCode": code, "message": message}


_SLIDES_SHAPE_HINT = (
    '形如 {"slides":[{"title":"页标题","bullets":["要点1","要点2"],"notes":"备注"}]} '
    "的合法 JSON 字符串（双引号、不能缺逗号）"
)


def _validate_deck(obj: Any) -> str | None:
    """slides deck 结构校验(镜像 shared slidesDeckSchema);返回错误信息或 None。"""
    if not isinstance(obj, dict) or not isinstance(obj.get("slides"), list) or not obj["slides"]:
        return f"slides payload 必须是 {_SLIDES_SHAPE_HINT} 且至少一页"
    for i, slide in enumerate(obj["slides"]):
        if not isinstance(slide, dict):
            return f"slides[{i}] 必须是对象"
        if not isinstance(slide.get("title"), str):
            return f"slides[{i}].title 必须是字符串"
        bullets = slide.get("bullets")
        if not isinstance(bullets, list) or not all(isinstance(b, str) for b in bullets):
            return f"slides[{i}].bullets 必须是字符串数组"
        if "notes" in slide and not isinstance(slide["notes"], str):
            return f"slides[{i}].notes 必须是字符串"
    return None


def _normalize_sheet_payload(obj: Any) -> Any:
    """把模型常见的表格别名收成契约形状 {columns: string[], rows: cell[][]}。

    实测 deepseek-v4-pro 把列名写成 `headers` 且 rows 完全正确，按原校验会连续报
    「sheet.columns 必须是非空字符串数组」直到迭代耗尽。这里只做无损同义转换：
    headers→columns、字段对象列名取 name/title/label/key、对象行按列顺序转数组；
    转换不了的值原样交回校验器报错，不编造内容。
    """
    if not isinstance(obj, dict):
        return obj
    columns = obj.get("columns")
    if not columns:
        headers = obj.get("headers")
        if isinstance(headers, list) and headers:
            columns = headers
    if isinstance(columns, list) and columns and all(isinstance(c, dict) for c in columns):
        names: list[str] = []
        for col in columns:
            picked = next(
                (col.get(key) for key in ("name", "title", "label", "key") if isinstance(col.get(key), str)),
                None,
            )
            if picked is None:
                names = []
                break
            names.append(picked)
        if names:
            columns = names
    rows = obj.get("rows")
    if (
        isinstance(rows, list)
        and rows
        and all(isinstance(row, dict) for row in rows)
        and isinstance(columns, list)
        and all(isinstance(col, str) for col in columns)
    ):
        def _row_cells(row: dict[str, Any]) -> list[Any]:
            if all(col in row for col in columns):
                return [row.get(col) for col in columns]
            # 模型用英文键/自定义键写对象行时，按声明顺序取单元格（列数一致才收，
            # 不一致则交回校验器报错，避免静默产出全 null 表格）。
            values = list(row.values())
            if len(values) == len(columns):
                return values
            return [row.get(col) for col in columns]

        rows = [_row_cells(row) for row in rows]
    normalized = dict(obj)
    normalized.pop("headers", None)
    if columns is not None:
        normalized["columns"] = columns
    if rows is not None:
        normalized["rows"] = rows
    return normalized


_SHEET_SHAPE_HINT = '形如 {"columns":["列名1","列名2"],"rows":[["单元格1","单元格2"]]}'


def _validate_sheet(obj: Any) -> str | None:
    """sheet 结构校验(镜像 shared sheetPayloadSchema);返回错误信息或 None。"""
    if not isinstance(obj, dict):
        return f"sheet payload 必须是 {_SHEET_SHAPE_HINT}"
    columns = obj.get("columns")
    if not isinstance(columns, list) or not columns or not all(isinstance(c, str) and c.strip() for c in columns):
        return f"sheet.columns 必须是非空字符串数组，{_SHEET_SHAPE_HINT}"
    rows = obj.get("rows")
    if not isinstance(rows, list):
        return f"sheet.rows 必须是二维数组，{_SHEET_SHAPE_HINT}"
    for i, row in enumerate(rows):
        if not isinstance(row, list):
            return f"rows[{i}] 必须是数组，{_SHEET_SHAPE_HINT}"
        if len(row) != len(columns):
            return (
                f"rows[{i}] 有 {len(row)} 列，必须与 columns 的 {len(columns)} 列一致；"
                "请补齐或删除多余单元格后重新调用 create_artifact"
            )
        for cell in row:
            # bool 是 int 子类,与 shared sheetCellSchema 同口径显式拒收
            if isinstance(cell, bool) or not isinstance(cell, (str, int, float)) and cell is not None:
                return f"rows[{i}] 含非法单元格(仅允许 string/number/null)，{_SHEET_SHAPE_HINT}"
    return None


def _validate_video_ref(obj: Any) -> str | None:
    if not isinstance(obj, dict) or not isinstance(obj.get("url"), str) or not obj["url"]:
        return "video_ref payload 必须是 {url: string, provider?: string}"
    if "provider" in obj and not isinstance(obj["provider"], str):
        return "video_ref.provider 必须是字符串"
    return None


_JSON_FENCE_RE = re.compile(r"^```(?:json)?\s*(.*?)\s*```$", re.DOTALL | re.IGNORECASE)


def _load_structured_text(content: Any) -> Any:
    """解析 sheet/slides/video_ref 的 JSON 文本。

    真实评测中弱模型常出现几类可无损容忍的格式噪声：代码块围栏、JSON 前后带
    一句说明、尾逗号、相邻对象之间漏逗号、Python 风格单引号字面量。这里逐类
    保守修复后再交给结构校验；修复不了仍原样抛出 JSONDecodeError，不编造内容。
    """
    if isinstance(content, (dict, list)):
        return content
    stripped = str(content or "").strip().lstrip("\ufeff")
    fenced = _JSON_FENCE_RE.match(stripped)
    if fenced:
        stripped = fenced.group(1).strip()
    candidates = [stripped]
    starts = [i for i in (stripped.find("{"), stripped.find("[")) if i > 0]
    if starts and not stripped.startswith(("{", "[")):
        candidates.append(stripped[min(starts):])

    last_exc: json.JSONDecodeError | None = None
    for cand in candidates:
        if not cand:
            continue
        attempts = [cand]
        repaired = re.sub(r",\s*([}\]])", r"\1", cand)
        repaired = re.sub(r"}\s*\{", "},{", repaired)
        repaired = re.sub(r"\]\s*\{", "],{", repaired)
        if repaired != cand:
            attempts.append(repaired)
        for attempt in attempts:
            try:
                return json.loads(attempt)
            except json.JSONDecodeError as exc:
                if exc.msg == "Extra data":
                    try:
                        obj, _ = json.JSONDecoder().raw_decode(attempt)
                        return obj
                    except json.JSONDecodeError:
                        pass
                last_exc = exc
        for attempt in attempts:
            try:
                obj = ast.literal_eval(attempt)
            except (ValueError, SyntaxError, MemoryError, RecursionError):
                continue
            if isinstance(obj, (dict, list)):
                return obj
    if last_exc is not None:
        raise last_exc
    return json.loads(stripped)


def _normalize_deck_payload(obj: Any) -> Any:
    """把模型常见的 slides 顶层裸数组/单条要点字符串收成契约形状。"""
    if isinstance(obj, list):
        return {"slides": obj}
    if isinstance(obj, dict) and isinstance(obj.get("slides"), list):
        slides: list[Any] = []
        for slide in obj["slides"]:
            if isinstance(slide, dict):
                item = dict(slide)
                bullets = item.get("bullets")
                if isinstance(bullets, str) and bullets.strip():
                    item["bullets"] = [bullets.strip()]
                slides.append(item)
            else:
                slides.append(slide)
        return {"slides": slides}
    return obj


_HTML_DOCUMENT_MARKERS = ("<html", "<!doctype", "<body")


def _validate_html_report(content: str) -> str | None:
    """html_report 必须是 HTML 文档，不能把 Markdown 原样当 HTML 交付。

    与评测/导出侧同口径：至少含 ``<html``、``<!doctype``、``<body`` 之一。
    模型偶尔把 ``kind=html_report`` 写成 Markdown 正文，落盘前明确拒绝并提示
    重写，避免预览页显示成一整块纯文本。
    """
    low = (content or "").lower()
    if any(marker in low for marker in _HTML_DOCUMENT_MARKERS):
        return None
    return (
        "html_report 的 content 必须是完整 HTML 文档（包含 <!DOCTYPE html>、<html> 或 <body> 标签），"
        "不能只传 Markdown 文本；请把正文包成 HTML 文档后重新调用 create_artifact"
    )


def _normalize_payload(kind: str, content: str) -> tuple[str | None, Any]:
    """按 kind 校验并归一化 payload。

    返回 (错误信息, 落盘文本);错误时落盘文本为 None。
    dict 型 payload(slides/sheet/video_ref)重新序列化,保证字节稳定。
    """
    if kind == "html_report":
        err = _validate_html_report(content)
        return (err, None) if err else (None, ensure_font_style_tag(content))
    if kind == "doc":
        return None, content
    try:
        obj = _load_structured_text(content)
    except json.JSONDecodeError as exc:
        if kind == "sheet":
            hint = f"；必须按 {_SHEET_SHAPE_HINT} 的 JSON 字符串传 content"
        elif kind == "slides":
            hint = f"；必须按 {_SLIDES_SHAPE_HINT} 传 content"
        else:
            hint = ""
        return f"{kind} 的 content 必须是合法 JSON: {exc}{hint}", None
    validator = {"slides": _validate_deck, "sheet": _validate_sheet, "video_ref": _validate_video_ref}[kind]
    if kind == "sheet":
        obj = _normalize_sheet_payload(obj)
    elif kind == "slides":
        obj = _normalize_deck_payload(obj)
    err = validator(obj)
    if err:
        return err, None
    if kind == "sheet":
        obj = {"columns": obj["columns"], "rows": obj["rows"]}
    return None, json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def _payload_ref(path: Path) -> str:
    """payload 相对路径(posix,相对项目根);目录被重定向到根外时回落绝对路径。"""
    try:
        return str(path.relative_to(_PROJECT_ROOT.resolve())).replace("\\", "/")
    except ValueError:
        return str(path).replace("\\", "/")


async def _register_attachment(session_id: str, record: dict[str, Any], prev_attachment_id: str | None) -> str | None:
    """把 Artifact 元数据登记/更新为会话结构化 JSON 附件(既有 artifacts_store)。

    失败不阻断主流程(落盘记录仍是权威),返回本次 attachment_id(可为 None)。
    """
    from ..services.artifacts_store import artifacts_store

    payload = {
        "type": "file",
        "title": record["title"],
        "content": "",
        "metadata": {"deliverable": "artifact", "artifact": record},
    }
    try:
        if prev_attachment_id:
            res = await artifacts_store.update(session_id, prev_attachment_id, {"title": payload["title"], "metadata": payload["metadata"]})
            if res.get("ok"):
                return prev_attachment_id
            logger.warning("create_artifact 附件更新失败(改用新增): %s", res.get("errorCode"))
        res = await artifacts_store.add(session_id, payload)
        if res.get("ok"):
            return str(res.get("artifact_id"))
        logger.warning("create_artifact 附件登记失败: %s", res.get("errorCode"))
    except Exception:  # noqa: BLE001 - 附件面是旁路,绝不把主流程带崩
        logger.exception("create_artifact 附件登记未预期异常")
    return None


async def create_artifact(arguments: dict[str, Any]) -> dict[str, Any]:
    """创建/更新交付物 Artifact(工具调用入口;异常自兜底,不抛给 MCP 层)。

    输入(LLM 可控):
        kind:        html_report | slides | sheet | doc | video_ref
        title:       产物标题(非空)
        content:     payload 正文(html_report=自包含 HTML;doc=Markdown;
                     slides/sheet/video_ref=对应 JSON 字符串)
        message_id:  源转录锚点消息 id(必填)
        anchor_index: 锚点序号(可选,非负整数)
        status:      draft(默认)| final
        artifact_id: 更新既有产物时传入(其 version+1,旧版 payload 保留)

    输入(宿主注入,LLM 不可控):__user_id / __session_id(call_tool 覆盖写入)。

    返回:成功 {"tool","ok":True,"artifact":{...},"message"};失败带 errorCode。
    """
    tool_name = "create_artifact"
    try:
        if not isinstance(arguments, dict):
            return _fail(tool_name, "INVALID_ARGS", "arguments 必须为 dict")

        kind = arguments.get("kind")
        if not isinstance(kind, str) or kind not in _ALLOWED_KINDS:
            return _fail(tool_name, "INVALID_KIND", f"kind 非法,仅支持: {sorted(_ALLOWED_KINDS)}")
        title = arguments.get("title")
        if not isinstance(title, str) or not title.strip():
            return _fail(tool_name, "MISSING_TITLE", "title 必填且不能为空")
        title = title.strip()
        content = arguments.get("content")
        # 2026-12-08:slides/sheet 的正文在描述里本就是 JSON —— 模型直传数组/对象
        # 比传 JSON 字符串自然得多,这里当场序列化,避免"描述说什么·声明挡什么"。
        if isinstance(content, (list, dict)):
            content = json.dumps(content, ensure_ascii=False)
        if not isinstance(content, str) or not content.strip():
            return _fail(tool_name, "MISSING_CONTENT", "content 必填且不能为空")
        message_id = arguments.get("message_id")
        if not isinstance(message_id, str) or not message_id.strip():
            return _fail(tool_name, "MISSING_ANCHOR", "message_id 必填(源转录锚点)")
        anchor_index = arguments.get("anchor_index")
        if anchor_index is not None and (not isinstance(anchor_index, int) or isinstance(anchor_index, bool) or anchor_index < 0):
            return _fail(tool_name, "INVALID_ANCHOR_INDEX", "anchor_index 必须是非负整数")
        session_id = str(arguments.get("__session_id") or "").strip()
        if not session_id:
            return _fail(tool_name, "MISSING_SESSION", "缺少宿主注入的 __session_id(产物必须挂在会话上)")
        user_id = str(arguments.get("__user_id") or "").strip()

        user_message = await _latest_user_message(session_id, user_id)
        content, auto_repairs, missing_terms = _repair_delivery_content(kind, content, title, user_message)
        if missing_terms:
            return _fail(
                tool_name,
                "DELIVERY_CHECKLIST_MISSING",
                f"交付物缺少用户明确给出的内容：{'、'.join(missing_terms)}。请原样保留用户给出的时间、人名和事项后重新调用 create_artifact",
            )
        identity_error = _delivery_identity_error(title, content, user_message)
        if identity_error:
            return _fail(
                tool_name,
                "DELIVERY_IDENTITY_MISMATCH",
                identity_error,
            )
        missing_required = _delivery_required_terms_missing(content, user_message)
        if missing_required:
            return _fail(
                tool_name,
                "DELIVERY_CHECKLIST_MISSING",
                "交付物正文缺少用户明确要求必须出现的内容或列名："
                f"{'、'.join(missing_required)}。请补齐后重新调用 create_artifact",
            )
        slides_count_error = _delivery_slides_count_error(content, user_message)
        if slides_count_error:
            return _fail(tool_name, "DELIVERY_STRUCTURE_INVALID", slides_count_error)
        missing_sections = _delivery_sections_missing(content, user_message)
        if missing_sections:
            return _fail(
                tool_name,
                "DELIVERY_CHECKLIST_MISSING",
                "交付物缺少用户明确要求的章节或页面要点："
                f"{'、'.join(missing_sections)}。请补齐后重新调用 create_artifact",
            )

        artifact_id = arguments.get("artifact_id")
        if isinstance(artifact_id, str):
            artifact_id = artifact_id.strip()
        # 2026-12-28 真实评测：模型新建交付物时把标题 slug 填进 artifact_id
        # （如 competitor-brief），旧实现直接拒绝导致整次交付失败。新建场景下
        # 非 UUID / 空串一律视为「未指定」，由服务端自动分配 UUID；合法 UUID
        # 的更新路径（存在性/归属/kind 校验）逐字保持不变。
        if artifact_id is not None and (
            not isinstance(artifact_id, str) or not _UUID_RE.match(artifact_id)
        ):
            logger.info(
                "create_artifact 忽略非法 artifact_id=%r（按新建自动分配 UUID）",
                artifact_id,
            )
            artifact_id = None
        prev_record: dict[str, Any] | None = None
        if artifact_id is not None:
            prev_file = _artifacts_dir() / artifact_id / "artifact.json"
            if not prev_file.is_file():
                return _fail(tool_name, "NOT_FOUND", f"待更新的产物不存在: {artifact_id}")
            try:
                prev_record = json.loads(
                    await asyncio.to_thread(prev_file.read_text, encoding="utf-8")
                )
            except (OSError, ValueError) as exc:
                return _fail(tool_name, "CORRUPTED_RECORD", f"既有产物记录不可读: {exc}")
            if not isinstance(prev_record, dict) or prev_record.get("session_id") != session_id:
                # 跨会话更新一律拒绝(锚定产物不随会话迁移)
                return _fail(tool_name, "NOT_FOUND", "产物不属于当前会话")
            if prev_record.get("kind") != kind:
                return _fail(tool_name, "KIND_MISMATCH", "更新不允许变更 kind")
        else:
            artifact_id = str(uuid.uuid4())

        # 更新既有产物时，调用方没显式给 status 就沿用旧状态；
        # 避免 v1=final 更新成 v2 后被默认 draft 降级。
        status_value = arguments.get("status")
        if status_value is None:
            status = str(prev_record.get("status") or "draft") if prev_record else "draft"
            if status not in _ALLOWED_STATUSES:
                status = "draft"
        else:
            status = status_value
            if status not in _ALLOWED_STATUSES:
                return _fail(tool_name, "INVALID_STATUS", f"status 仅支持: {sorted(_ALLOWED_STATUSES)}")

        err, payload_text = _normalize_payload(kind, content)
        if err:
            return _fail(tool_name, "INVALID_PAYLOAD", err)
        assert payload_text is not None

        version = int(prev_record.get("version", 0)) + 1 if prev_record else 1
        ext = _EXT_BY_KIND[kind]
        art_dir = _artifacts_dir() / artifact_id
        art_dir.mkdir(parents=True, exist_ok=True)
        payload_path = art_dir / f"v{version}.{ext}"
        data = payload_text.encode("utf-8")
        await asyncio.to_thread(payload_path.write_bytes, data)

        # 归属 sidecar:与 generate_chart 同一契约(<payload>.owner),
        # routers/artifacts.py 的 token 签发校验直接适用 html_report 预览。
        sidecar = Path(str(payload_path) + ".owner")
        await asyncio.to_thread(
            sidecar.write_text,
            json.dumps({"user_id": user_id}, ensure_ascii=False),
            encoding="utf-8",
        )
        owner_file = art_dir / "owner.json"
        await asyncio.to_thread(
            owner_file.write_text,
            json.dumps({"user_id": user_id, "session_id": session_id}, ensure_ascii=False),
            encoding="utf-8",
        )

        now = _now_iso()
        record: dict[str, Any] = {
            "id": artifact_id,
            "kind": kind,
            "title": title,
            "version": version,
            "session_id": session_id,
            "turn_anchor": {"message_id": message_id.strip(), **({"index": anchor_index} if anchor_index is not None else {})},
            "payload_ref": _payload_ref(payload_path),
            "mime": _MIME_BY_KIND[kind],
            "size_bytes": len(data),
            "checksum": hashlib.sha256(data).hexdigest(),
            "created_at": prev_record.get("created_at", now) if prev_record else now,
            "updated_at": now,
            "status": status,
        }

        attachment_id = await _register_attachment(
            session_id,
            record,
            prev_record.get("attachment_id") if prev_record else None,
        )
        if attachment_id:
            record["attachment_id"] = attachment_id

        (art_dir / "artifact.json").write_text(
            json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8"
        )

        logger.info("Artifact 已%s: %s v%d", "更新" if prev_record else "创建", artifact_id, version)
        result: dict[str, Any] = {
            "tool": tool_name,
            "ok": True,
            "artifact": record,
            "message": f"产物已{'更新' if prev_record else '创建'}(v{version})",
        }
        if auto_repairs:
            result["autoRepairs"] = auto_repairs
            result["message"] += f"，已自动补写{'、'.join(auto_repairs)}"
        return result
    except Exception as exc:  # 兜底:绝不向上层抛异常(与 generate_chart 同一纪律)
        logger.exception("create_artifact 未预期异常")
        return _fail(tool_name, "INTERNAL_ERROR", f"产物创建失败: {exc}")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
