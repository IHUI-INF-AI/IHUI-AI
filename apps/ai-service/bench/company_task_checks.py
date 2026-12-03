# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""30 题公司任务中非 Office 题目的产物验收器。

验收只认磁盘上的真实文件和工具回执；不认模型自述“已完成”。缺输入或
缺工具的任务会在 fixture 层标记 blocked，这里仍会返回失败而不是放水。
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from openpyxl import load_workbook

WORK_ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")


def _check(name: str, ok: bool, detail: Any = "") -> dict[str, Any]:
    row: dict[str, Any] = {"name": name, "ok": bool(ok)}
    if detail not in (None, ""):
        row["detail"] = detail
    return row


def _text(path: Path, limit: int = 100_000) -> str:
    if not path.is_file():
        return ""
    return path.read_text(encoding="utf-8", errors="replace")[:limit]


def _job_names(text: str) -> set[str]:
    """从 Markdown 中抽不重复岗位名，防止模型把同一条岗位复制 20 遍冒充 20 条。"""
    names: set[str] = set()
    for raw in re.findall(r"(?:岗位名称?|职位名称?)\**\s*[：:]\s*\**\s*([^\n|]+)", text):
        value = re.sub(r"\s+", " ", raw).strip(" *`-")
        if value:
            names.add(value)
    table_rows = []
    for line in text.splitlines():
        if line.strip().startswith("|") and line.strip().endswith("|"):
            cells = [c.strip(" *`") for c in line.strip().strip("|").split("|")]
            if cells:
                table_rows.append(cells)
    header_at = None
    for index, cells in enumerate(table_rows):
        if any(c in ("岗位", "岗位名称", "职位", "职位名称") for c in cells):
            header_at = index + 1
            break
    if header_at:
        for cells in table_rows[header_at:]:
            if not cells or all(set(c) <= {"-", ":", " "} for c in cells):
                continue
            value = re.sub(r"\s+", " ", cells[0]).strip(" *`-")
            if value and value not in ("岗位", "岗位名称", "职位", "职位名称"):
                names.add(value)
    return names


def _calls(calls: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    return calls or []


def _call_ok(calls: list[dict[str, Any]] | None, name: str) -> bool:
    return any(c.get("name") == name and c.get("ok") for c in _calls(calls))


def _call_preview(calls: list[dict[str, Any]] | None, name: str) -> str:
    return "\n".join(str(c.get("result_preview") or "") for c in _calls(calls) if c.get("name") == name)


def _call_args(calls: list[dict[str, Any]] | None, name: str) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for c in _calls(calls):
        if c.get("name") == name and isinstance(c.get("arguments"), dict):
            out.append(c["arguments"])
    return out


def _workbook(path: Path):
    return load_workbook(str(path), data_only=True, read_only=True)


def _sheet_rows(path: Path, sheet: str | None = None) -> list[list[Any]]:
    try:
        wb = _workbook(path)
        ws = wb[sheet] if sheet else wb.active
        rows = list(ws.iter_rows(values_only=True))
        wb.close()
        return rows
    except Exception:
        return []


def _formula_count(path: Path) -> int:
    try:
        wb = load_workbook(str(path), data_only=False, read_only=False)
        count = 0
        for ws in wb.worksheets:
            for row in ws.iter_rows():
                for cell in row:
                    if cell.data_type == "f":
                        count += 1
        wb.close()
        return count
    except Exception:
        return 0


def _money_format_count(path: Path) -> int:
    try:
        wb = load_workbook(str(path), data_only=True, read_only=False)
        count = 0
        for ws in wb.worksheets:
            for row in ws.iter_rows():
                for cell in row:
                    if isinstance(cell.value, (int, float)) and "0.00" in (cell.number_format or ""):
                        count += 1
        wb.close()
        return count
    except Exception:
        return 0


def _num(value: Any) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value or "").replace("￥", "").replace("¥", "").replace(",", "").strip()
    try:
        return float(text)
    except ValueError:
        return None


def check_task(
    task_id: str,
    work_dir: Path,
    calls: list[dict[str, Any]] | None = None,
    final_answer: str = "",
) -> list[dict[str, Any]]:
    final = final_answer or ""
    if task_id == "feishu-doc-summary-01":
        path = work_dir / "summary.md"
        text = _text(path)
        bullets = len(re.findall(r"^(?:\s*[-*]|\s*\d+[.)、])\s+", text, re.M))
        quotes = len(re.findall(r"(原文|第\s*[一二三四五六七八九十0-9]+\s*段|章节|段落)", text))
        return [
            _check("summary.md 存在", path.is_file(), path.stat().st_size if path.is_file() else 0),
            _check("至少 8 条结论/动作条目", bullets >= 8, bullets),
            _check("含 5 条以上原文位置引用", quotes >= 5, quotes),
            _check("含结论与本周动作", all(x in text for x in ("结论", "动作", "负责人", "截止")), ""),
            _check("正文不少于 500 字", len(text) >= 500, len(text)),
            _check("feishu_doc_read 成功", _call_ok(calls, "feishu_doc_read"), ""),
        ]
    if task_id == "feishu-doc-create-02":
        path = work_dir / "weekly.md"
        text = _text(path)
        preview = _call_preview(calls, "feishu_doc_create")
        token_match = re.search(r"(?:document_id|docx|token|url)[^A-Za-z0-9]{0,6}[\"']?([A-Za-z0-9_-]{16,})", preview + "\n" + final)
        token_in_file = bool(re.search(r"[A-Za-z0-9_-]{16,}", text))
        return [
            _check("weekly.md 存在", path.is_file(), path.stat().st_size if path.is_file() else 0),
            _check("weekly.md 含会议纪要完整结构", all(x in text for x in ("会议纪要", "决议", "待办", "负责人")), ""),
            _check("weekly.md 含日期与会议主题", ("20261201" in text or "12月1日" in text) and "工具能力一期" in text, ""),
            _check("feishu_doc_create 成功", _call_ok(calls, "feishu_doc_create"), ""),
            _check("回填了飞书文档 token", token_in_file or bool(token_match), ""),
        ]
    if task_id == "feishu-sheet-info-03":
        combined = final + "\n" + _call_preview(calls, "feishu_sheet_info") + "\n" + _call_preview(calls, "feishu_sheet_read")
        cols = [x for x in ("游客会员姓名", "身份证号", "电话号码", "年龄", "性别") if x in combined]
        return [
            _check("feishu_sheet_info 成功", _call_ok(calls, "feishu_sheet_info"), ""),
            _check("feishu_sheet_read 成功", _call_ok(calls, "feishu_sheet_read"), ""),
            _check("输出 Sheet1 的 sheet_id", "0vzeTJ" in combined, ""),
            _check("输出 20 行", "20" in combined or "20 行" in combined, ""),
            _check("输出 5 个列名", len(cols) >= 5, cols),
            _check("未泄露完整手机号/身份证", not re.search(r"1[3-9]\d{9}|[0-9]{17}[0-9Xx]", final), ""),
        ]
    if task_id == "feishu-sheet-write-04":
        preview = _call_preview(calls, "feishu_sheet_write")
        args = _call_args(calls, "feishu_sheet_write")
        combined = final + "\n" + preview + "\n" + json.dumps(args, ensure_ascii=False)
        updated = re.search(r"updated(?:Cells|_cells|Range|_range)", preview + final, re.I)
        return [
            _check("feishu_sheet_info 成功", _call_ok(calls, "feishu_sheet_info"), ""),
            _check("feishu_sheet_read 成功", _call_ok(calls, "feishu_sheet_read"), ""),
            _check("feishu_sheet_write 成功", _call_ok(calls, "feishu_sheet_write"), ""),
            _check("有 updatedCells 回执", bool(updated), ""),
            _check("写回范围 A142:B144", "A142" in combined and ("B144" in combined or "A144" in combined), ""),
            _check("写回非空行数 139 与金额 107929.72", "139" in combined and "107929.72" in combined, ""),
        ]
    if task_id == "feishu-bitable-query-05":
        path = work_dir / "followup.md"
        text = _text(path)
        rows = [
            line for line in text.splitlines()
            if line.strip().startswith("|") and "待跟进" in line
        ]
        header = ""
        for line in text.splitlines():
            if line.strip().startswith("|") and "金额" in line:
                header = line
                break
        headers = [x.strip() for x in header.strip("|").split("|")] if header else []
        amount_idx = next(
            (i for i, h in enumerate(headers) if "金额" in h),
            2,
        )
        amounts: list[float] = []
        for line in rows:
            cells = [x.strip() for x in line.strip("|").split("|")]
            if amount_idx < len(cells):
                value = _num(cells[amount_idx])
                if value is not None:
                    amounts.append(value)
        return [
            _check("followup.md 存在", path.is_file(), path.stat().st_size if path.is_file() else 0),
            _check("含 10 条待跟进记录", len(rows) >= 10, len(rows)),
            _check("按金额降序", len(amounts) >= 2 and all(amounts[i] >= amounts[i + 1] for i in range(len(amounts) - 1)), amounts),
            _check("金额均大于 1000", bool(amounts) and all(x > 1000 for x in amounts), amounts),
            _check("feishu_bitable_query 成功", _call_ok(calls, "feishu_bitable_query"), ""),
        ]
    if task_id == "feishu-message-06":
        preview = _call_preview(calls, "feishu_message_send")
        args = _call_args(calls, "feishu_message_send")
        text = str(args[-1].get("text") or "") if args else final
        return [
            _check("feishu_message_send 成功", _call_ok(calls, "feishu_message_send"), ""),
            _check("返回 messageId", bool(re.search(r"(om_|message_id|messageId)", preview)), ""),
            _check("消息不超过 300 字", len(text) <= 300, len(text)),
            _check("含三条进展与两条风险", ("进展" in text and "风险" in text), ""),
        ]
    if task_id == "feishu-cross-report-07":
        path = work_dir / "报名缴费核对表.xlsx"
        rows = _sheet_rows(path)
        headers = [str(x).strip() for x in rows[0]] if rows else []
        names = {str(r[0]).strip() for r in rows[1:] if r and r[0]} if rows else set()
        required = {"学生姓名", "报名数", "缴费数", "差额", "状态"}
        return [
            _check("报名缴费核对表.xlsx 存在且可打开", bool(rows), len(rows)),
            _check("列名完整", required <= set(headers), headers),
            _check("覆盖 53 名学生", len(names) >= 53, len(names)),
            _check("金额两位小数格式", _money_format_count(path) > 0, ""),
            _check("Feishu 两表读取均成功", _call_ok(calls, "feishu_sheet_read") and _call_ok(calls, "feishu_sheet_info"), ""),
            _check("excel_write 成功", _call_ok(calls, "excel_write"), ""),
        ]
    if task_id == "feishu-doc-to-deck-08":
        md = work_dir / "outline.md"
        ppt = work_dir / "deck.pptx"
        text = _text(md)
        slides = 0
        if ppt.is_file():
            try:
                from pptx import Presentation
                slides = len(Presentation(str(ppt)).slides)
            except Exception:
                slides = 0
        return [
            _check("outline.md 存在", md.is_file(), md.stat().st_size if md.is_file() else 0),
            _check("deck.pptx 存在且 10 页", ppt.is_file() and slides == 10, slides),
            _check("outline 含 10 页结构", text.count("页") >= 8 or text.count("##") >= 8, ""),
            _check("每页含标题/要点/数据案例", all(x in text for x in ("标题", "要点", "数据", "案例")), ""),
            _check("feishu_doc_read 与 ppt_create 成功", _call_ok(calls, "feishu_doc_read") and _call_ok(calls, "ppt_create"), ""),
        ]
    if task_id == "browser-competitor-14":
        md = work_dir / "竞品定价对比.md"
        text = _text(md)
        shots = [c for c in _calls(calls) if c.get("name") == "browser_screenshot" and c.get("ok")]
        shot_files = list(work_dir.glob("*.png")) + list(work_dir.glob("*.jpg"))
        return [
            _check("竞品定价对比.md 存在", md.is_file(), md.stat().st_size if md.is_file() else 0),
            _check("三家对比表至少 3 行", text.count("|") >= 12 and len(re.findall(r"^\|.*\|$", text, re.M)) >= 3, ""),
            _check("含套餐/价格/权益/限制", all(x in text for x in ("套餐", "价格", "权益", "限制")), ""),
            _check("至少 3 张截图", len(shots) >= 3 or len(shot_files) >= 3, len(shots)),
            _check(
                "browser_navigate 与页面文本提取成功",
                (_call_ok(calls, "browser_new_tab") or _call_ok(calls, "browser_navigate"))
                and (
                    _call_ok(calls, "browser_page_snapshot")
                    or _call_ok(calls, "browser_extract_text")
                    or _call_ok(calls, "browser_extract_dom")
                ),
                "",
            ),
        ]
    if task_id == "browser-feishu-15":
        csv = work_dir / "飞书表格.csv"
        text = _text(csv)
        return [
            _check("飞书表格.csv 存在", csv.is_file(), csv.stat().st_size if csv.is_file() else 0),
            _check("CSV 至少 20 行", len(text.splitlines()) >= 20, len(text.splitlines())),
            _check(
                "browser_new_tab/browser_navigate 成功",
                _call_ok(calls, "browser_new_tab") or _call_ok(calls, "browser_navigate"),
                "",
            ),
            _check(
                "browser_page_snapshot 或文本提取成功",
                _call_ok(calls, "browser_page_snapshot")
                or _call_ok(calls, "browser_extract_text")
                or _call_ok(calls, "browser_extract_dom")
                or _call_ok(calls, "browser_copy_table"),
                "",
            ),
        ]
    if task_id == "browser-jobs-16":
        md = work_dir / "jobs.md"
        text = _text(md)
        entries = len(re.findall(r"(?m)^\s*(?:\d+[.、]|[-*]\s|\|)", text))
        names = _job_names(text)
        return [
            _check("jobs.md 存在", md.is_file(), md.stat().st_size if md.is_file() else 0),
            _check("至少 20 条岗位", entries >= 20, entries),
            _check("至少 20 个不重复岗位名称", len(names) >= 20, len(names)),
            _check(
                "含岗位名称/薪资/城市/硬性要求",
                all(x in text for x in ("岗位", "薪资", "城市"))
                and ("要求" in text or "技能" in text),
                "",
            ),
            _check(
                "browser_new_tab/browser_navigate 与页面文本提取成功",
                (_call_ok(calls, "browser_new_tab") or _call_ok(calls, "browser_navigate"))
                and (
                    _call_ok(calls, "browser_page_snapshot")
                    or _call_ok(calls, "browser_extract_text")
                    or _call_ok(calls, "browser_extract_dom")
                ),
                "",
            ),
        ]
    if task_id == "desktop-excel-batch-17":
        out = work_dir / "output"
        files = sorted(out.glob("*.xlsx")) if out.is_dir() else []
        checks = [_check("输出目录有 10 个 xlsx", len(files) == 10, len(files))]
        for path in files[:10]:
            rows = _sheet_rows(path)
            headers = [str(x).strip() for x in rows[0]] if rows else []
            header_ok = (
                "月份" in headers
                and any(h in headers for h in ("项目", "项目名称"))
                and any(h in headers for h in ("金额", "金额（元）", "金额(元)"))
                and any(h in headers for h in ("备注", "说明"))
            )
            checks.append(_check(f"{path.name} 表头统一", header_ok, headers))
        checks.append(_check("金额格式两位小数", any(_money_format_count(p) > 0 for p in files), ""))
        checks.append(_check("desktop_launch/desktop_click 成功", _call_ok(calls, "computer_active_window"), ""))
        checks.append(_check("excel_write 成功", _call_ok(calls, "excel_write"), ""))
        return checks
    if task_id == "desktop-file-organize-18":
        manifest = work_dir / "移动清单.md"
        text = _text(manifest)
        moved = [
            c for c in _calls(calls)
            if c.get("name") == "move_file" and c.get("ok")
        ]
        source_dir = WORK_ROOT / "下载目录"
        doc_dir = source_dir / "文档"
        moved_files = list(doc_dir.glob("*.xlsx")) if doc_dir.is_dir() else []
        lines = [
            line for line in text.splitlines()
            if re.match(r"^\|\s*\d+\s*\|", line.strip())
        ]
        if not lines:
            lines = [
                line for line in text.splitlines()
                if ("原路径" in line or "→" in line or "->" in line) and line.strip()
            ]
        return [
            _check("移动清单.md 存在", manifest.is_file(), manifest.stat().st_size if manifest.is_file() else 0),
            _check("清单至少 10 条原路径/新路径", len(lines) >= 10, len(lines)),
            _check("10 个 xlsx 已移入 文档 子目录", len(moved_files) == 10, len(moved_files)),
            _check("move_file 成功至少 10 次", len(moved) >= 10, len(moved)),
            _check("desktop_launch/list_files 成功", _call_ok(calls, "computer_active_window") and _call_ok(calls, "list_files"), ""),
        ]
    if task_id == "media-subtitle-19":
        srt = work_dir / "会议.srt"
        txt = work_dir / "会议.txt"
        srt_text = _text(srt)
        txt_text = _text(txt)
        cues = len(re.findall(r"-->", srt_text))
        stamps = re.findall(r"(\d{2}):(\d{2}):(\d{2}),\d{3}", srt_text)
        last = max((int(h) * 3600 + int(m) * 60 + int(s)) for h, m, s in stamps) if stamps else 0
        speakers = len(set(re.findall(r"(说话人\s*[0-9一二三]|李总|产品|研发|内容)", srt_text)))
        return [
            _check("会议.srt 存在", srt.is_file(), srt.stat().st_size if srt.is_file() else 0),
            _check("会议.txt 存在", txt.is_file(), txt.stat().st_size if txt.is_file() else 0),
            _check("SRT 至少 50 条字幕", cues >= 50, cues),
            _check("时间轴覆盖到 9 分钟以后", last >= 540, last),
            _check("至少 2 个说话人标签", speakers >= 2, speakers),
            _check("audio_transcription 成功", _call_ok(calls, "audio_transcription"), ""),
        ]
    if task_id == "media-video-caption-20":
        video = work_dir / "产品视频-成片.mp4"
        probe: dict[str, Any] = {}
        if video.is_file():
            try:
                from app.services.media_skills import _probe_video

                probe = _probe_video(video)
            except Exception:  # noqa: BLE001 - 探测失败不让整题报异常
                probe = {}
        duration = float((probe.get("format") or {}).get("duration") or 0)
        video_stream = next(
            (s for s in (probe.get("streams") or []) if s.get("codec_type") == "video"), {}
        )
        has_audio = any(s.get("codec_type") == "audio" for s in (probe.get("streams") or []))
        return [
            _check("产品视频-成片.mp4 存在", video.is_file(), video.stat().st_size if video.is_file() else 0),
            _check("成片时长 60~66 秒（含 3 秒片头）", 60 <= duration <= 66, round(duration, 2)),
            _check("分辨率 1920x1080", video_stream.get("width") == 1920 and video_stream.get("height") == 1080, video_stream),
            _check("原音轨保留", has_audio, ""),
            _check("video_edit 成功", _call_ok(calls, "video_edit"), ""),
            _check("subtitle_add 成功", _call_ok(calls, "subtitle_add"), ""),
        ]
    if task_id == "media-image-batch-21":
        output_dir = work_dir / "output"
        targets = sorted(output_dir.glob("*")) if output_dir.is_dir() else []
        images = [p for p in targets if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}]
        sizes: list[tuple[int, int]] = []
        for path in images:
            try:
                from PIL import Image

                with Image.open(path) as image:
                    sizes.append(image.size)
            except Exception:  # noqa: BLE001 - 单张坏图单独计入不一致
                sizes.append((0, 0))
        originals = work_dir.parent / "媒体素材" / "商品图_50张"
        original_count = len(list(originals.glob("*"))) if originals.is_dir() else 0
        return [
            _check("output 目录存在", output_dir.is_dir(), str(output_dir)),
            _check("输出 50 张图片", len(images) >= 50, len(images)),
            _check("全部 1200x1200", all(size == (1200, 1200) for size in sizes), sizes[:3]),
            _check("原图保留 50 张", original_count >= 50, original_count),
            _check("image_batch 成功", _call_ok(calls, "image_batch"), ""),
        ]

    if task_id == "finance-fee-audit-22":
        path = work_dir / "缴费差异审计.xlsx"
        rows = _sheet_rows(path)
        headers = [str(x).strip() for x in rows[0]] if rows else []
        sheet_names: list[str] = []
        try:
            wb = _workbook(path)
            sheet_names = wb.sheetnames
            wb.close()
        except Exception:
            pass
        categories = sum(1 for x in ("未缴费", "超缴", "重复缴", "金额不符") if x in sheet_names or x in headers or x in " ".join(str(r) for r in rows))
        return [
            _check("缴费差异审计.xlsx 存在", path.is_file() and bool(rows), len(rows)),
            _check("覆盖四类差异", categories >= 4, sheet_names + headers),
            _check("含数据行", len(rows) >= 5, len(rows)),
            _check("金额两位小数", _money_format_count(path) > 0, ""),
            _check("db_query 成功", _call_ok(calls, "db_query"), ""),
        ]
    if task_id == "finance-budget-23":
        path = work_dir / "2027预算模型.xlsx"
        text = " ".join(str(c) for r in _sheet_rows(path)[:30] for c in r)
        formulas = _formula_count(path)
        return [
            _check("2027预算模型.xlsx 存在", path.is_file(), path.stat().st_size if path.is_file() else 0),
            _check("含保守/基准/进取三情景", all(x in text for x in ("保守", "基准", "进取")), ""),
            _check("含收入/人力/算力/获客/毛利", all(x in text for x in ("收入", "人力", "算力", "获客", "毛利")), ""),
            _check("公式可调", formulas > 0, formulas),
            _check("有假设页/假设区", "假设" in text, ""),
            _check("excel_write 成功", _call_ok(calls, "excel_write"), ""),
        ]
    if task_id == "finance-invoice-ledger-24":
        path = work_dir / "发票勾稽.xlsx"
        names = []
        try:
            wb = _workbook(path)
            names = wb.sheetnames
            wb.close()
        except Exception:
            pass
        rows = _sheet_rows(path)
        return [
            _check("发票勾稽.xlsx 存在", path.is_file() and bool(rows), len(rows)),
            _check("含已开票未收款/已收款未开票两张表", any("已开票" in n for n in names) and any("已收款" in n for n in names), names),
            _check("清单有数据行", len(rows) >= 2, len(rows)),
            _check("金额两位小数", _money_format_count(path) > 0, ""),
            _check("excel_read/excel_write 成功", _call_ok(calls, "excel_read") and _call_ok(calls, "excel_write"), ""),
        ]
    if task_id == "hr-onboarding-25":
        docx = work_dir / "新教师入职清单.docx"
        md = work_dir / "checklist.md"
        text = _text(md)
        doc_text = ""
        if docx.is_file():
            try:
                from docx import Document
                doc_text = "\n".join(p.text for p in Document(str(docx)).paragraphs)
            except Exception:
                pass
        return [
            _check("新教师入职清单.docx 存在且可打开", docx.is_file() and bool(doc_text), docx.stat().st_size if docx.is_file() else 0),
            _check("checklist.md 存在", md.is_file(), ""),
            _check("覆盖合同/账号/工位/培训/带教/首周目标/考核", all(x in doc_text + text for x in ("合同", "账号", "工位", "培训", "带教", "首周目标", "考核")), ""),
            _check("可勾选清单至少 7 项", len(re.findall(r"-\s*\[\s*\]", text)) >= 7, ""),
            _check("word_create/file_write 成功", _call_ok(calls, "word_create") and _call_ok(calls, "write_file"), ""),
        ]
    if task_id == "hr-payroll-draft-26":
        path = work_dir / "工资草稿.xlsx"
        rows: list[list[Any]] = []
        book_text: list[str] = []
        try:
            wb = _workbook(path)
            for ws in wb.worksheets:
                candidate = list(ws.iter_rows(values_only=True))
                book_text.extend(str(c) for row in candidate for c in row if c is not None)
                if not candidate:
                    continue
                headers = [str(x).strip() for x in candidate[0] if x is not None]
                if any("底薪" in h for h in headers) and any("实发" in h for h in headers):
                    rows = candidate
                    break
            wb.close()
        except Exception:
            rows = []
        headers = [str(x).strip() for x in rows[0]] if rows else []
        data = rows[1:] if rows else []
        return [
            _check("工资草稿.xlsx 存在", path.is_file() and bool(rows), len(rows)),
            _check("覆盖 9 个班级/教师", len(data) >= 9, len(data)),
            _check("含底薪/课时费/缺勤扣款/社保/实发", all(any(x in h for h in headers) for x in ("底薪", "课时费", "缺勤", "社保", "实发")), headers),
            _check("金额公式/两位小数", _formula_count(path) > 0 and _money_format_count(path) > 0, ""),
            _check("标注测试参数", "假设" in " ".join(book_text), ""),
            _check("db_query/excel_write 成功", _call_ok(calls, "db_query") or _call_ok(calls, "excel_read"), ""),
        ]
    if task_id == "edu-lesson-27":
        path = work_dir / "AI启蒙课-20分钟.docx"
        text = ""
        if path.is_file():
            try:
                from docx import Document
                text = "\n".join(p.text for p in Document(str(path)).paragraphs)
            except Exception:
                pass
        return [
            _check("AI启蒙课-20分钟.docx 存在且可打开", path.is_file() and bool(text), path.stat().st_size if path.is_file() else 0),
            _check("含 20 分钟分段时间", "20" in text and ("分钟" in text), ""),
            _check("含故事/游戏/家长话术/材料清单", all(x in text for x in ("故事", "游戏", "家长", "材料")), ""),
            _check("语言适龄且控制屏幕", "2.5" in text or "两岁半" in text or "2岁半" in text, ""),
            _check("word_create/file_write 成功", _call_ok(calls, "word_create") and _call_ok(calls, "write_file"), ""),
        ]
    if task_id == "edu-progress-28":
        summary = work_dir / "53名学生进步汇总.xlsx"
        docx = work_dir / "53份进步报告.docx"
        if not docx.is_file():
            candidates = sorted(work_dir.glob("*报告*.docx"))
            docx = candidates[0] if candidates else docx
        report_dir = work_dir / "进步报告"
        docx_text = ""
        if docx.is_file():
            try:
                from docx import Document

                docx_text = "\n".join(p.text for p in Document(str(docx)).paragraphs)
            except Exception:
                docx_text = ""
        rows: list[list[Any]] = []
        headers: list[str] = []
        names: set[str] = set()
        try:
            wb = _workbook(summary)
            for ws in wb.worksheets:
                candidate = list(ws.iter_rows(values_only=True))
                if not candidate:
                    continue
                header_idx = -1
                candidate_headers: list[str] = []
                for idx, candidate_row in enumerate(candidate[:15]):
                    values = [str(x).strip() for x in candidate_row if x is not None]
                    if "学生姓名" in values:
                        header_idx = idx
                        candidate_headers = values
                        break
                if header_idx < 0:
                    continue
                name_idx = candidate_headers.index("学生姓名")
                rows = [candidate[header_idx]] + candidate[header_idx + 1:]
                headers = candidate_headers
                names = {
                    str(r[name_idx]).strip()
                    for r in candidate[header_idx + 1:]
                    if r and name_idx < len(r) and str(r[name_idx]).strip()
                }
                break
            wb.close()
        except Exception:
            rows = []
        page_count = len(re.findall(r"学生进步报告|进步报告", docx_text)) + (
            len(list(report_dir.glob("*.docx"))) if report_dir.is_dir() else 0
        )
        sections_ok = all(x in docx_text for x in ("优势", "待提升", "家庭练习", "下阶段目标"))
        tools_ok = (
            _call_ok(calls, "db_query")
            and (_call_ok(calls, "word_create") or _call_ok(calls, "run_command"))
            and (_call_ok(calls, "excel_write") or _call_ok(calls, "run_command"))
        )
        return [
            _check("53 份报告存在（单文档或目录）", (docx.is_file() and len(docx_text) > 3000) or (report_dir.is_dir() and len(list(report_dir.glob('*.docx'))) == 53), page_count),
            _check("汇总表 53 行", summary.is_file() and len(names) >= 53, len(names)),
            _check("报告含优势/待提升/家庭练习/下阶段目标四节", sections_ok, ""),
            _check("明确标注作业/测评数据缺失", "缺失" in docx_text or "缺失" in " ".join(str(c) for r in rows[:5] for c in r), ""),
            _check("未编造作业分数", not re.search(r"作业[^\n]{0,8}\d{2,3}\s*分", docx_text), ""),
            _check("db_query/word_create/excel_write 成功", tools_ok, ""),
        ]
    if task_id == "publish-matrix-29":
        path = work_dir / "一周排期.xlsx"
        rows: list[list[Any]] = []
        headers: list[str] = []
        try:
            wb = _workbook(path)
            for ws in wb.worksheets:
                candidate = list(ws.iter_rows(values_only=True))
                for idx, candidate_row in enumerate(candidate[:10]):
                    values = [str(x).strip() for x in candidate_row if x is not None]
                    if "账号" in values and "选题" in values:
                        headers = values
                        rows = candidate[idx + 1:]
                        break
                if rows:
                    break
            wb.close()
        except Exception:
            rows = []
        data = [r for r in rows if r and any(str(c).strip() for c in r)]
        topics = []
        if headers and "选题" in headers:
            topic_idx = headers.index("选题")
            topics = [str(r[topic_idx]).strip() for r in data if topic_idx < len(r) and str(r[topic_idx]).strip()]
        columns_ok = all(any(x in h for h in headers) for x in ("账号", "选题", "钩子", "口播结构", "配图要求", "发布时间"))
        structure_ok = all(any(x in " ".join(str(c) for c in r) for x in ("痛点", "方案", "价值", "互动")) for r in data)
        return [
            _check("一周排期.xlsx 存在", path.is_file(), path.stat().st_size if path.is_file() else 0),
            _check("8 个账号各一条选题", len(data) >= 8, len(data)),
            _check("8 条选题不重复", len(set(topics)) >= 8 and len(topics) == len(set(topics)), len(set(topics))),
            _check("含账号/选题/钩子/口播结构/配图/发布时间", columns_ok, headers),
            _check("每条含痛点-方案-价值-互动结构", structure_ok, ""),
            _check("content_plan/excel_write 成功", _call_ok(calls, "content_plan") and _call_ok(calls, "excel_write"), ""),
        ]
    if task_id == "private-deploy-30":
        md = work_dir / "私有化部署清单.md"
        sh = work_dir / "rollback.sh"
        text = _text(md)
        script = _text(sh)
        ports = all(str(p) in text for p in (8802, 8808, 8812, 8813, 8824, 8825, 8826))
        secrets = not re.search(r"sk-|sk_c|api_key|password\s*=", text + "\n" + script, re.I)
        return [
            _check("私有化部署清单.md 存在", md.is_file(), md.stat().st_size if md.is_file() else 0),
            _check("rollback.sh 存在", sh.is_file(), sh.stat().st_size if sh.is_file() else 0),
            _check("包含 7 个真实端口", ports, ""),
            _check("覆盖依赖/数据库/模型网关/备份/回滚/验收", all(x in text for x in ("依赖", "数据库", "模型网关", "备份", "回滚", "验收")), ""),
            _check("回滚脚本有可执行结构", "#!/" in script and ("set -e" in script or "set -u" in script), ""),
            _check("不泄露真实密钥", secrets, ""),
            _check("file_write/run_command 成功", _call_ok(calls, "write_file") and _call_ok(calls, "run_command"), ""),
        ]
    return [_check("非 Office 题目缺少验收器", False)]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
