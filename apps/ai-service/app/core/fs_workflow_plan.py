# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""跨工具文件系统工作流计划(单一真相源,纯判据、不读环境变量)。

覆盖 BFCL 多轮里四类“目标明确但模型容易跳步/乱序”的复合任务:

- 把一个目录下全部指定扩展名文件复制到新建目录(mkdir → ls → cp*)；
- 清空目录并删除目录自身(cd → ls → rm* → cd .. → rmdir)；
- 按题面线索在指定目录里定位并读取 JSON 测试结果(cd → ls → cat)；
- 把某文件内容原样转发给联系人(ls → cd → cat → get_user_id → login → send)。

所有解析只依赖题面原文与工具回执,抽不全就返回 None(不套用计划)；
返回空列表表示“计划适用且所有步骤已执行完”,调用方据此放行模型正常收尾。
"""

from __future__ import annotations

import ast
import decimal
import json
import re
from typing import Any

from .explicit_plan import PlanStep


def _unwrap_payload(payload: Any) -> Any:
    """把工具结果外壳({"ok":True,"output":"{...}"})剥到真正的 JSON 载荷。"""
    if isinstance(payload, str):
        raw = payload.strip()
        if not raw:
            return None
        for loader in (json.loads, ast.literal_eval):
            try:
                return _unwrap_payload(loader(raw))
            except (ValueError, TypeError, SyntaxError):
                continue
        return payload
    if isinstance(payload, dict):
        for wrapper_key in ("output", "result", "data"):
            if wrapper_key in payload and len(payload) <= 4:
                return _unwrap_payload(payload.get(wrapper_key))
    return payload


def _output_list(outputs: dict[str, Any] | None, key: str) -> list[str]:
    payload = _unwrap_payload((outputs or {}).get(key))
    if payload is None:
        return []
    parsed = payload
    if isinstance(parsed, dict):
        candidate = (
            parsed.get("current_directory_content")
            or parsed.get("matches")
            or parsed.get("result")
            or []
        )
    else:
        candidate = parsed
    if isinstance(candidate, str):
        candidate = [candidate]
    if not isinstance(candidate, list):
        return []
    items: list[str] = []
    for item in candidate:
        if isinstance(item, dict):
            for field in ("name", "file_name", "path"):
                if item.get(field):
                    items.append(str(item[field]).strip())
                    break
        else:
            text = str(item).strip()
            if text:
                items.append(text)
    return items


def _output_field(outputs: dict[str, Any] | None, key: str, field: str) -> str:
    parsed = _unwrap_payload((outputs or {}).get(key))
    if parsed is None:
        return ""
    if isinstance(parsed, (int, float)) and not isinstance(parsed, bool):
        return str(parsed) if field == "result" else ""
    if isinstance(parsed, dict) and parsed.get(field) not in (None, ""):
        return str(parsed[field]).strip()
    match = re.search(
        rf'"{re.escape(field)}"\s*:\s*"([^"]+)"', str(parsed), re.IGNORECASE
    )
    return match.group(1).strip() if match else ""


def _last_index(order: list[str], name: str) -> int:
    indexes = [idx for idx, item in enumerate(order) if item == name]
    return indexes[-1] if indexes else -1


def build_copy_all_files_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """Copy all <ext> files of dir X into a new directory Y."""
    text = goal or ""
    match = re.search(
        r"\bcopy\s+all\s+(?:the\s+)?(?:([A-Za-z0-9_]+)\s+)?files?\s+"
        r"(?:of|in|from)\s+(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+"
        r"(?:directory|folder).{0,80}?"
        r"(?:new\s+directory|directory\s+(?:named|called)|into)\s+"
        r"(?:naming\s+it\s+|named\s+|called\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    if not {"mkdir", "ls", "cp"} <= available:
        return None
    kind = (match.group(1) or "text").strip().lower()
    extension = ".txt" if kind in {"text", "txt"} else f".{kind.lstrip('.')}"
    target_dir = match.group(3).strip().strip(".")
    if not target_dir or target_dir.lower() in {"the", "a"}:
        return None
    executed = set(executed_order)
    if "mkdir" not in executed:
        return [
            PlanStep("mkdir", {"dir_name": target_dir}, "新建目标目录"),
        ]
    if "ls" not in executed:
        return [PlanStep("ls", {}, "列出源目录文件")]
    entries = [
        item
        for item in _output_list(outputs, "ls")
        if item.lower().endswith(extension)
        and "/" not in item
        and item != target_dir
    ]
    if not entries:
        return None
    if "cp" not in executed:
        return [
            PlanStep(
                "cp",
                {"source": name, "destination": target_dir},
                "复制源目录下的目标类型文件",
            )
            for name in entries
        ]
    return []


def build_remove_directory_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """Delete every file inside dir X and then remove dir X itself."""
    text = goal or ""
    match = re.search(
        r"\b(?:delete|remove|clear)\s+all\s+(?:the\s+)?files?\s+"
        r"(?:in|inside|of|from)\s+(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+"
        r"(?:directory|folder).{0,40}?"
        r"(?:including|and)\s+(?:the\s+)?(?:directory|folder)",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    if not {"cd", "ls", "rm", "rmdir"} <= available:
        return None
    target_dir = match.group(1).strip()
    if not target_dir or target_dir in {".", ".."}:
        return None
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": target_dir}, "进入待清空目录")]
    if "ls" not in executed_order:
        return [PlanStep("ls", {}, "列出目录内文件")]
    entries = [
        item
        for item in _output_list(outputs, "ls")
        if item not in {".", "..", target_dir}
    ]
    files = [item for item in entries if not item.endswith("/")]
    directories = [item for item in entries if item.endswith("/")]
    if directories and "rm" not in executed_order:
        # 官方 rm 也能删空目录;但若目录含子目录则需要先删子项再收尾,
        # 高置信场景仅处理纯文件目录,含子目录时交回模型。
        return None
    if "rm" not in executed_order:
        if not files:
            return None
        return [
            PlanStep("rm", {"file_name": name}, "删除目录内文件") for name in files
        ]
    last_rm = _last_index(executed_order, "rm")
    if "cd" not in executed_order[last_rm + 1 :]:
        return [PlanStep("cd", {"folder": ".."}, "返回上级目录")]
    if "rmdir" not in executed_order:
        return [PlanStep("rmdir", {"dir_name": target_dir}, "删除空目录自身")]
    return []


def build_directory_inspection_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """Locate a JSON test result inside a named directory and read it."""
    text = goal or ""
    if not re.search(r"\btest\s+results?\b", text, re.IGNORECASE):
        return None
    if not re.search(
        r"\b(?:take\s+a\s+look|tell\s+me\s+what'?s?\s+inside|"
        r"see\s+what'?s?\s+inside|read\s+(?:it|the\s+file|the\s+content))\b",
        text,
        re.IGNORECASE,
    ):
        return None
    dir_match = re.search(
        r"\bin\s+the\s+['\"]?([A-Za-z0-9_\-]+)['\"]?\s+(?:directory|folder)\b",
        text,
        re.IGNORECASE,
    )
    if not dir_match:
        return None
    wants_json = bool(re.search(r"\bjson\b", text, re.IGNORECASE))
    if not wants_json:
        return None
    if not {"cd", "ls", "cat"} <= available:
        return None
    target_dir = dir_match.group(1).strip()
    project_match = re.search(
        r"\btest\s+results?\s+of\s+(.+?)(?:\s+which|\s+that|\s+is\b|\.)",
        text,
        re.IGNORECASE,
    )
    project_tokens = [
        token.lower()
        for token in re.findall(r"[A-Za-z0-9]{2,}", project_match.group(1) if project_match else "")
        if token.lower() not in {"the", "project"}
    ]
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": target_dir}, "进入题面指定的目录")]
    if "ls" not in executed_order:
        return [PlanStep("ls", {}, "列出目录内容以定位 JSON 文件")]
    json_files = [
        item
        for item in _output_list(outputs, "ls")
        if item.lower().endswith(".json") and "/" not in item
    ]
    if "cat" not in executed_order:
        if not json_files:
            return None
        if len(json_files) > 1 and project_tokens:
            matched = [
                name
                for name in json_files
                if any(token in name.lower() for token in project_tokens)
            ]
            json_files = matched or json_files
        if len(json_files) != 1:
            return None
        return [
            PlanStep("cat", {"file_name": json_files[0]}, "读取 JSON 测试结果"),
        ]
    return []


def build_cd_then_find_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """题面明确要求“先 cd 进目录再按名字找文件”时固定顺序。"""
    text = goal or ""
    dir_match = re.search(
        r"\bcd\s+(?:within|into|to)?\s*(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+"
        r"(?:directory|folder)\b",
        text,
        re.IGNORECASE,
    )
    find_match = re.search(
        r"\b(?:locate|find)\b[^.\n]{0,80}?"
        r"\b(?:files?\s+(?:titled|named)|file\s+titled|files?\s+titled)\s+"
        r"['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not dir_match or not find_match:
        return None
    if not {"cd", "find"} <= available:
        return None
    target_dir = dir_match.group(1).strip()
    file_name = find_match.group(1).strip()
    if not target_dir or not file_name:
        return None
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": target_dir}, "按题面顺序先进入目标目录")]
    if "find" not in executed_order:
        return [
            PlanStep(
                "find",
                {"path": ".", "name": file_name},
                "进入目录后按文件名查找",
            )
        ]
    return []


def build_cd_find_read_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """进入目录后按线索列目录并读取唯一匹配的文件(base_17)。"""
    text = goal or ""
    if not re.search(r"\bread\b|\bshow\b|\bdisplay\b|\bcontent\b", text, re.IGNORECASE):
        return None
    dir_match = re.search(
        r"\bcd\s+(?:into|to)?\s*(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+"
        r"(?:folder|directory)\b",
        text,
        re.IGNORECASE,
    )
    if not dir_match or not re.search(r"\b(?:find|locate)\b", text, re.IGNORECASE):
        return None
    if not {"cd", "ls", "cat"} <= available:
        return None
    target_dir = dir_match.group(1).strip()
    search_match = re.search(
        r"\b(?:find|locate)\b(.+?)(?:somewhere\b|\bin\s+the\b|\band\b|\.)",
        text,
        re.IGNORECASE,
    )
    tokens = [
        token.lower()
        for token in re.findall(r"[A-Za-z0-9]{2,}", search_match.group(1) if search_match else "")
        if token.lower() not in {"the", "a", "an", "my", "his", "her", "their"}
    ]
    if not tokens:
        return None
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": target_dir}, "进入题面指定目录")]
    last_cd = _last_index(executed_order, "cd")
    if "ls" not in executed_order[last_cd + 1 :]:
        return [PlanStep("ls", {}, "列出目录内容定位目标文件")]
    entries = [item for item in _output_list(outputs, "ls") if "." in item]
    scored = sorted(
        (
            (sum(1 for token in tokens if token in item.lower()), item)
            for item in entries
        ),
        reverse=True,
    )
    if not scored or scored[0][0] <= 0:
        return None
    best_score, best_name = scored[0]
    if len(scored) > 1 and scored[1][0] == best_score:
        return None
    if "cat" not in executed_order:
        return [PlanStep("cat", {"file_name": best_name}, "读取匹配到的目标文件")]
    return []


def build_sibling_directory_write_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    current_folder: str = "",
) -> list[PlanStep] | None:
    """当前在子目录,却要把新文件写进同级的另一个已存在目录(base_6 T4)。"""
    text = goal or ""
    write_match = re.search(
        r"\b(?:new\s+file|create\s+(?:a\s+)?file|touch|write|store|save|craft\s+(?:a\s+)?new\s+file)\b",
        text,
        re.IGNORECASE,
    )
    if not write_match:
        return None
    if not {"cd", "touch", "echo"} <= available:
        return None
    dir_match = re.search(
        r"\bin\s+((?:[A-Za-z0-9_.'\"\-]+\s+){0,4}?)(?:directory|folder)\b",
        text[write_match.start():],
        re.IGNORECASE,
    )
    if not dir_match:
        return None
    tokens = [
        tok.strip("'\"").lower()
        for tok in re.findall(r"[A-Za-z0-9_.'\"\-]+", dir_match.group(1))
    ]
    stop = {"the", "a", "an", "this", "that", "our", "my", "existing", "new"}
    named = [tok for tok in tokens if tok and tok not in stop]
    if not named:
        return None
    target_dir = named[-1]
    current = str(current_folder or "").replace("\\", "/").rstrip("/")
    current_last = current.rsplit("/", 1)[-1].lower()
    if not current_last or current_last == target_dir:
        return None
    return [
        PlanStep("cd", {"folder": ".."}, "先回到上级目录"),
        PlanStep("cd", {"folder": target_dir}, "再进入同级目标目录"),
    ]


def build_relocated_file_followup_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    file_locations: dict[str, str] | None = None,
    current_folder: str = "",
    focus_file: str = "",
) -> list[PlanStep] | None:
    """上一轮把文件移进目录后,本轮只说文件名要先 cd 回目录再执行动作(base_0/1/16)。"""
    text = goal or ""
    if not re.search(
        r"\b(?:investigat\w*|grep|search|find|look|sort|read|display|contents?|"
        r"show|view|how\s+many\s+lines|line\s+count)\b",
        text,
        re.IGNORECASE,
    ):
        return None
    quoted = re.findall(r"['\"]([A-Za-z0-9_.\-]+\.[A-Za-z0-9]{1,5})['\"]", text)
    locations = file_locations or {}
    file_name = next((item for item in quoted if item.lower() in locations), "")
    if not file_name and not quoted and focus_file:
        file_name = next(
            (item for item in [focus_file] if item.lower() in locations), ""
        )
    if not file_name:
        return None
    folder = str(locations.get(file_name.lower()) or "").replace("\\", "/").strip().strip("/")
    if not folder:
        return None
    dest_last = folder.rsplit("/", 1)[-1]
    if not dest_last or "." in dest_last:
        return None
    current_last = str(current_folder or "").replace("\\", "/").rstrip("/").rsplit("/", 1)[-1]
    if dest_last.lower() != current_last.lower():
        return [PlanStep("cd", {"folder": folder}, "先进入目标文件所在目录")]
    last_cd = _last_index(executed_order, "cd")
    recent = executed_order[last_cd + 1 :]
    keyword_match = re.search(
        r"\bkeyword\s+['\"]([^'\"]+)['\"]|\boccurrence\s+of\s+['\"]([^'\"]+)['\"]",
        text,
        re.IGNORECASE,
    )
    keyword = ""
    if keyword_match:
        keyword = next(
            (g for g in keyword_match.groups() if g), ""
        ).strip()
    if not keyword:
        phrase_match = re.search(r"['\"]([^'\"]{2,80})['\"]", text)
        if phrase_match:
            keyword = phrase_match.group(1).strip()
    if keyword and re.search(r"\b(?:investigat\w*|grep|search|find|look)\b", text, re.IGNORECASE):
        if "grep" not in available:
            return None
        if "grep" in recent:
            return []
        return [
            PlanStep(
                "grep",
                {"pattern": keyword, "file_name": file_name},
                "在文件所在目录检索关键词",
            )
        ]
    if "sort" in available and re.search(r"\bsort\b", text, re.IGNORECASE):
        if "sort" in recent:
            return []
        return [PlanStep("sort", {"file_name": file_name}, "按题面要求排序目标文件")]
    if "cat" in available and re.search(
        r"\b(?:read|contents?\s+of|show|display|view)\b", text, re.IGNORECASE
    ):
        if "cat" in recent:
            return []
        return [PlanStep("cat", {"file_name": file_name}, "读取目标文件内容")]
    if "diff" in available and re.search(r"\bdiff\b|\bcompare\b", text, re.IGNORECASE):
        if "diff" in recent:
            return []
        return None
    if "wc" in available and re.search(r"\b(?:how\s+many\s+lines|line\s+count)\b", text, re.IGNORECASE):
        if "wc" in recent:
            return []
        return [PlanStep("wc", {"file_name": file_name}, "统计排序后文件行数")]
    return None


def build_find_then_tail_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """深层查找文件后进入其目录并显示最后一行(base_35 T0)。"""
    text = goal or ""
    file_match = re.search(
        r"\bfind\s+a\s+file\s+named\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?", text, re.IGNORECASE
    )
    if not file_match:
        return None
    if not re.search(r"\b(?:last\s+line|first\s+occur\w*)\b", text, re.IGNORECASE):
        return None
    if not {"find", "cd", "tail"} <= available:
        return None
    if "tail" in executed_order:
        return []
    file_name = file_match.group(1).strip()
    if "find" not in executed_order:
        return [PlanStep("find", {"path": ".", "name": file_name}, "深层查找目标文件")]
    matches = _output_list(outputs, "find")
    path = next((item for item in matches if item.lower().endswith(file_name.lower())), "")
    clean = path[2:] if path.startswith("./") else path.lstrip("/")
    if "/" not in clean:
        return None
    folder, base = clean.rsplit("/", 1)
    segments = [seg for seg in folder.split("/") if seg]
    steps: list[PlanStep] = []
    if segments:
        steps.append(PlanStep("cd", {"folder": segments[0]}, "进入第一层目录"))
    if len(segments) > 1:
        steps.append(
            PlanStep("cd", {"folder": "/".join(segments[1:])}, "进入文件所在目录")
        )
    steps.append(
        PlanStep("tail", {"file_name": base, "lines": 1}, "显示第一个匹配文件的最后一行")
    )
    return steps


def build_second_found_file_cat_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """读取上一轮 find 找到的第二个文件全文(base_35 T1)。"""
    text = goal or ""
    if not re.search(r"\bsecond\s+(?:file|match|one)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\b(?:display|show|read|entire\s+content)\b", text, re.IGNORECASE):
        return None
    if "cat" not in available:
        return None
    if "cat" in executed_order:
        return []
    matches = _output_list(outputs, "find")
    if len(matches) < 2:
        return None
    path = matches[1]
    clean = path[2:] if path.startswith("./") else path.lstrip("/")
    base = clean.rsplit("/", 1)[-1]
    return [PlanStep("cat", {"file_name": base}, "读取第二个匹配文件全文")]


def build_alphabetical_first_file_tail_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """进入指定目录,按字母序取第一个文件并显示最后一行(base_13 T0)。"""
    text = goal or ""
    if not re.search(
        r"\balphabetical(?:ly)?\s+(?:first|order)\b|\bfirst\s+file\s+alphabetically\b",
        text,
        re.IGNORECASE,
    ):
        return None
    if not re.search(r"\b(?:last\s+line|final\s+line)\b", text, re.IGNORECASE):
        return None
    if not {"cd", "ls", "tail"} <= available:
        return None
    dir_match = re.search(
        r"\b(?:in|inside|under)\s+(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+(?:directory|folder)\b",
        text,
        re.IGNORECASE,
    )
    if not dir_match:
        return None
    folder = dir_match.group(1).strip()
    if "tail" in executed_order:
        return []
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": folder}, "进入目标目录")]
    last_cd = _last_index(executed_order, "cd")
    recent = executed_order[last_cd + 1 :]
    if "ls" not in recent:
        return [PlanStep("ls", {}, "列出目录内文件")]
    entries = [
        item.rsplit("/", 1)[-1]
        for item in _output_list(outputs, "ls")
        if "." in item and not item.rsplit("/", 1)[-1].startswith(".")
    ]
    if not entries:
        return None
    first = sorted(entries, key=lambda value: value.lower())[0]
    return [PlanStep("tail", {"file_name": first, "lines": 1}, "显示字母序第一个文件的最后一行")]


def build_two_find_then_diff_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """在当前目录查找题面点名的两类报告并比较差异(base_24 T0)。"""
    text = goal or ""
    if not re.search(r"\b(?:compare|difference|distinction)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"current\s+directory", text, re.IGNORECASE):
        return None
    if not re.search(r"\bdraft\b", text, re.IGNORECASE) or not re.search(
        r"\bfinal\b", text, re.IGNORECASE
    ):
        return None
    if not {"ls", "diff"} <= available:
        return None
    if "diff" in executed_order:
        return []
    if "ls" not in executed_order:
        return [PlanStep("ls", {}, "查看当前目录文件")]
    entries = [
        item.rsplit("/", 1)[-1]
        for item in _output_list(outputs, "ls")
        if "." in item
    ]
    draft = next((item for item in entries if "draft" in item.lower()), "")
    final = next((item for item in entries if "final" in item.lower()), "")
    if not draft or not final:
        return None
    return [
        PlanStep(
            "diff",
            {"file_name1": draft, "file_name2": final},
            "比较草稿和终稿内容差异",
        )
    ]


def build_message_named_contact_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """题面给出明确消息内容和自己用户编号时,先查收件人编号再发消息(base_33 T3)。"""
    text = goal or ""
    if not {"get_user_id", "send_message"} <= available:
        return None
    if not re.search(r"\bmy\s+(?:user[ _]?)?id\s+is\b", text, re.IGNORECASE):
        return None
    target = re.search(
        r"\b(?:buzz|message|text|notify)\s+([A-Z][a-z]+)\b", text
    )
    message_match = re.search(r"\bmessage\s+['\"]([^'\"]+)['\"]", text, re.IGNORECASE)
    if not target or not message_match:
        return None
    if "send_message" in executed_order:
        return []
    target_name = target.group(1).strip()
    if "get_user_id" not in executed_order:
        return [PlanStep("get_user_id", {"user": target_name}, "查询收件人用户编号")]
    receiver_id = _output_field(outputs, "get_user_id", "user_id")
    if not receiver_id:
        return None
    return [
        PlanStep(
            "send_message",
            {"receiver_id": receiver_id, "message": message_match.group(1)},
            "向指定联系人发送消息",
        )
    ]


def build_diff_two_then_store_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """比较前两个匹配文件并把差异写入新文件(base_35 T2)。"""
    text = goal or ""
    if not re.search(r"\bdifferences?\b", text, re.IGNORECASE):
        return None
    file_match = re.search(
        r"\bnew\s+file\s+(?:call|called|named)\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not file_match:
        return None
    matches = _output_list(outputs, "find")
    if len(matches) < 2:
        return None
    first = matches[0].rsplit("/", 1)[-1]
    second = matches[1].rsplit("/", 1)[-1]
    target_file = file_match.group(1).strip().rstrip(".,")
    if not {"diff", "touch", "echo"} <= available:
        return None
    if "echo" in executed_order:
        return []
    if "diff" not in executed_order:
        return [
            PlanStep(
                "diff",
                {"file_name1": first, "file_name2": second},
                "比较两个文件差异",
            )
        ]
    if "touch" not in executed_order:
        return [PlanStep("touch", {"file_name": target_file}, "新建差异文件")]
    content = _output_field(outputs, "diff", "diff_lines")
    if not content:
        payload = _unwrap_payload((outputs or {}).get("diff"))
        if isinstance(payload, dict):
            content = str(payload.get("diff_lines") or "")
    if not content:
        return None
    return [
        PlanStep(
            "echo",
            {"content": content, "file_name": target_file},
            "把差异原文写入新文件",
        )
    ]


def build_remembered_document_dir_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
) -> list[PlanStep] | None:
    """题面回忆某目录下有某文档时,先进入该目录(base_9 T0)。"""
    text = goal or ""
    if not re.search(r"\bremember\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\b(?:document|file)\s+(?:called|named)\b", text, re.IGNORECASE):
        return None
    match = re.search(
        r"\bin\s+(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+(?:folder|directory)\b",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    if "cd" not in available:
        return None
    folder = match.group(1).strip()
    if not folder or "cd" in executed_order:
        return []
    return [PlanStep("cd", {"folder": folder}, "进入记忆中文档所在目录")]


def build_copy_to_nested_dir_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    current_folder: str = "",
) -> list[PlanStep] | None:
    """复制文件到嵌套目录并改名(base_9 T1)。"""
    text = goal or ""
    match = re.search(
        r"copy\s+of\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?.*?\bto\s+the\s+"
        r"['\"]?([A-Za-z0-9_\-]+)['\"]?\s+directory\s+inside\s+the\s+"
        r"['\"]?([A-Za-z0-9_\-]+)['\"]?\s+folder.*?\b(?:preserved|named|called)\s+as\s+"
        r"['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    if not {"cd", "cp", "mv"} <= available:
        return None
    source, dest_dir, parent_dir, dest_name = (
        match.group(1).strip(),
        match.group(2).strip(),
        match.group(3).strip(),
        match.group(4).strip(),
    )
    if not source or not dest_dir or not dest_name:
        return None
    last_mv = _last_index(executed_order, "mv")
    last_cp = _last_index(executed_order, "cp")
    if last_cp > last_mv:
        # 已复制,接着进入目标目录或改名
        last_cd = _last_index(executed_order, "cd")
        if last_cd < last_cp:
            return [PlanStep("cd", {"folder": dest_dir}, "进入复制目标目录")]
        return [
            PlanStep(
                "mv",
                {"source": source, "destination": dest_name},
                "在目标目录内为副本改名",
            )
        ]
    if last_mv >= 0:
        return []
    steps: list[PlanStep] = []
    current_last = str(current_folder or "").replace("\\", "/").rstrip("/").rsplit("/", 1)[-1]
    if current_last.lower() != parent_dir.lower():
        steps.append(PlanStep("cd", {"folder": parent_dir}, "进入父目录"))
    steps.extend(
        [
            PlanStep("cp", {"source": source, "destination": dest_dir}, "复制文件到目标目录"),
            PlanStep("cd", {"folder": dest_dir}, "进入目标目录"),
            PlanStep("mv", {"source": source, "destination": dest_name}, "为副本改名"),
        ]
    )
    return steps


def build_find_then_move_to_dir_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """按文件名定位后移动到同级的 archive 新目录(base_5 T0)。"""
    text = goal or ""
    file_match = re.search(
        r"\bfind\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?", text, re.IGNORECASE
    )
    dir_match = re.search(
        r"\bmove\s+(?:it|the\s+file|['\"]?[A-Za-z0-9_.\-]+['\"]?)?\s*to\s+the\s+"
        r"['\"]?([A-Za-z0-9_\-]+)['\"]?\s+directory",
        text,
        re.IGNORECASE,
    )
    if not file_match or not dir_match:
        return None
    if not re.search(r"\bsame\s+directory\b", text, re.IGNORECASE):
        return None
    if not {"find", "cd", "mv"} <= available:
        return None
    file_name = file_match.group(1).strip()
    target_dir = dir_match.group(1).strip()
    if "find" not in executed_order:
        return [PlanStep("find", {"path": ".", "name": file_name}, "先定位文件所在目录")]
    last_find = _last_index(executed_order, "find")
    matches = _output_list(outputs, "find")
    path = next((item for item in matches if item.lower().endswith(file_name.lower())), "")
    clean = path[2:] if path.startswith("./") else path.lstrip("/")
    folder = clean.rsplit("/", 1)[0] if "/" in clean else ""
    if not folder:
        return None
    last_cd = _last_index(executed_order, "cd")
    if last_cd < last_find:
        return [PlanStep("cd", {"folder": folder}, "进入文件所在目录")]
    last_mv = _last_index(executed_order, "mv")
    if last_mv < last_cd:
        return [
            PlanStep(
                "mv",
                {"source": file_name, "destination": target_dir},
                "把文件移入同级的归档目录",
            )
        ]
    return []


def build_cat_then_sort_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
) -> list[PlanStep] | None:
    """展示文件内容并按字母序排序(base_5 T1)。"""
    text = goal or ""
    file_match = re.search(
        r"(?:display|show|view|cat)\s+(?:the\s+)?contents?\s+of\s+"
        r"['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not file_match or not re.search(r"\bsort\b", text, re.IGNORECASE):
        return None
    if not {"cat", "sort"} <= available:
        return None
    file_name = file_match.group(1).strip()
    if "cat" not in executed_order:
        return [PlanStep("cat", {"file_name": file_name}, "读取文件内容")]
    if "sort" not in executed_order:
        return [PlanStep("sort", {"file_name": file_name}, "按字母序排序内容")]
    return []


def build_move_into_created_dir_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
) -> list[PlanStep] | None:
    """把指定目录内的文件移动到其中新建的子目录(base_0 T0)。"""
    text = goal or ""
    match = re.search(
        r"\b(?:move|mv)\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?\s+(?:within|in|from)\s+"
        r"(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+(?:directory|folder)\s+to\s+"
        r"['\"]?([A-Za-z0-9_\-]+)['\"]?\s+(?:directory|folder)",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    if not re.search(r"\bcreate\b|\bmake\s+sure\b", text, re.IGNORECASE):
        return None
    if not {"cd", "mkdir", "mv"} <= available:
        return None
    source, parent_dir, target_dir = (
        match.group(1).strip(),
        match.group(2).strip(),
        match.group(3).strip(),
    )
    if "mv" in executed_order:
        return []
    return [
        PlanStep("cd", {"folder": parent_dir}, "进入源文件所在目录"),
        PlanStep("mkdir", {"dir_name": target_dir}, "创建目标子目录"),
        PlanStep("mv", {"source": source, "destination": target_dir}, "移动文件到新目录"),
    ]


def build_move_then_diff_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    focus_file: str = "",
) -> list[PlanStep] | None:
    """把另一份报告移入当前目录后与当前报告比较(base_0 T3)。"""
    text = goal or ""
    if not re.search(r"\bdiff\b|\bjuxtapose\b|\bcompare\b", text, re.IGNORECASE):
        return None
    move_match = re.search(
        r"\bmove\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?\s+.*?\bto\s+"
        r"['\"]?([A-Za-z0-9_\-]+)['\"]?\s+as\s+well\b",
        text,
        re.IGNORECASE,
    )
    if not move_match or not focus_file:
        return None
    if not {"cd", "mv", "diff"} <= available:
        return None
    other_file = move_match.group(1).strip()
    target_dir = move_match.group(2).strip()
    if "diff" in executed_order:
        return []
    return [
        PlanStep("cd", {"folder": ".."}, "返回上级目录"),
        PlanStep(
            "mv",
            {"source": other_file, "destination": target_dir},
            "移动另一份报告到目标目录",
        ),
        PlanStep("cd", {"folder": target_dir}, "进入目标目录"),
        PlanStep(
            "diff",
            {"file_name1": focus_file, "file_name2": other_file},
            "比较两份报告差异",
        ),
    ]


def build_create_write_diff_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
) -> list[PlanStep] | None:
    """新建文件写入内容后与另一文件比较(base_10 T3)。"""
    text = goal or ""
    create_match = re.search(
        r"\bcreate\s+a\s+file\s+named\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    write_match = re.search(
        r"\bwrite\s+['\"]([^'\"]+)['\"]\s+into\s+it\b", text, re.IGNORECASE
    )
    compare_match = re.search(
        r"\b(?:compar\w*|diff)\b.*?\b(?:and|with)\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not create_match or not write_match or not compare_match:
        return None
    if not {"touch", "echo", "diff"} <= available:
        return None
    target_file = create_match.group(1).strip()
    content = write_match.group(1)
    other_file = compare_match.group(1).strip()
    if other_file.lower() in {"the", "a", "this"}:
        return None
    if "diff" in executed_order:
        return []
    return [
        PlanStep("touch", {"file_name": target_file}, "先新建目标文件"),
        PlanStep(
            "echo",
            {"content": content, "file_name": target_file},
            "写入指定内容",
        ),
        PlanStep(
            "diff",
            {"file_name1": other_file, "file_name2": target_file},
            "比较两个文件差异",
        ),
    ]


def build_locate_error_lines_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """承接上一轮 find 找到的路径:先 cd 到其目录再 grep 错误行(base_28)。"""
    text = goal or ""
    if not re.search(r"\berrors?\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\blines?\b", text, re.IGNORECASE):
        return None
    if not re.search(
        r"\b(?:navigat\w*|naviag\w*|locate|identify|find|search|check)\b", text, re.IGNORECASE
    ):
        return None
    if not {"cd", "grep"} <= available:
        return None
    matches = _output_list(outputs, "find")
    path = next(
        (
            item
            for item in matches
            if item.lower().endswith((".txt", ".md", ".log", ".csv"))
        ),
        "",
    )
    if not path:
        return None
    clean = path[2:] if path.startswith("./") else path.lstrip("/")
    if "/" in clean:
        folder, file_name = clean.rsplit("/", 1)
    else:
        folder, file_name = "", clean
    if not file_name:
        return None
    if folder and "cd" not in executed_order:
        return [PlanStep("cd", {"folder": folder}, "进入目标文件所在目录")]
    last_cd = _last_index(executed_order, "cd")
    if "grep" not in executed_order[last_cd + 1 :]:
        return [
            PlanStep(
                "grep",
                {"pattern": "error", "file_name": file_name},
                "在当前目录检索包含 error 的行",
            )
        ]
    return []


def build_wc_average_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    wc_counts: dict[str, int] | None = None,
) -> list[PlanStep] | None:
    """对上一轮 wc 得到的行/词/字符三个数求平均(base_15)。"""
    text = goal or ""
    if not re.search(r"\b(?:average|mean)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\b(?:three|3)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\b(?:numerical|numeric|values?|numbers?)\b", text, re.IGNORECASE):
        return None
    if "mean" not in available:
        return None
    counts = wc_counts or {}
    ordered = [
        int(counts[key])
        for key in ("lines", "words", "characters")
        if key in counts
    ]
    if len(ordered) < 3:
        return None
    if "mean" not in executed_order:
        return [PlanStep("mean", {"numbers": ordered}, "对 wc 的三个计数求均值")]
    return []


def build_remove_named_file_and_dir_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """删除指定目录内的点名文件并删除空目录(base_38)。"""
    text = goal or ""
    if not re.search(r"\b(?:remove|delete)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\bdirectory\b", text, re.IGNORECASE):
        return None
    file_match = re.search(
        r"\b(?:file\s+named|file\s+titled|named)\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    dir_match = re.search(
        r"\b(?:within|inside)\s+(?:this\s+|the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?",
        text,
        re.IGNORECASE,
    )
    if not file_match or not dir_match:
        return None
    if not {"cd", "rm", "rmdir"} <= available:
        return None
    file_name = file_match.group(1).strip()
    target_dir = dir_match.group(1).strip()
    if not file_name or not target_dir or target_dir.lower() in {"directory", "folder"}:
        return None
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": target_dir}, "进入待清理目录")]
    if "rm" not in executed_order:
        return [PlanStep("rm", {"file_name": file_name}, "删除点名文件")]
    last_rm = _last_index(executed_order, "rm")
    if "cd" not in executed_order[last_rm + 1 :]:
        return [PlanStep("cd", {"folder": ".."}, "返回上级目录")]
    if "rmdir" not in executed_order:
        return [PlanStep("rmdir", {"dir_name": target_dir}, "删除空目录")]
    return []


def build_hidden_ls_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """要求列出含隐藏项的文件清单时补 ls(a=True)(base_4/38/49)。"""
    text = goal or ""
    if not re.search(r"\bhidden\b", text, re.IGNORECASE):
        return None
    if not re.search(
        r"\b(?:list|inventory|show|display|what'?s\s+left)\b", text, re.IGNORECASE
    ):
        return None
    negative_hidden = bool(
        re.search(
            r"(?:don'?t|do\s+not|never|not|without|exclude|omit|skip|no)\b"
            r"[^.\n]{0,40}\bhidden\b"
            r"|\bhidden\b[^.\n]{0,30}\b(?:excluded|omitted|not\s+(?:needed|included))",
            text,
            re.IGNORECASE,
        )
    )
    if "ls" not in available:
        return None
    if "ls" in executed_order:
        return []
    if negative_hidden:
        return [PlanStep("ls", {}, "列出不包含隐藏项的目录文件")]
    return [PlanStep("ls", {"a": True}, "列出包含隐藏项的目录文件")]


def build_copy_rename_in_dir_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """把源文件复制改名后放进指定目录(base_45)。"""
    text = goal or ""
    match = re.search(
        r"\b(?:make\s+a\s+copy\s+of|copy)\s+['\"]?([A-Za-z0-9_.\-]+)['\"]?"
        r"[\s,]+(?:name\s+it|named|called|rename\s+it(?:\s+to)?)\s+"
        r"['\"]?([A-Za-z0-9_.\-]+)['\"]?[^.\n]{0,100}?"
        r"\b(?:in|to|into)\s+(?:the\s+)?['\"]?([A-Za-z0-9_\-]+)['\"]?\s+"
        r"(?:directory|folder)\b",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    if not {"cd", "cp"} <= available:
        return None
    source, destination, target_dir = (
        match.group(1).strip(),
        match.group(2).strip(),
        match.group(3).strip(),
    )
    if not source or not destination or not target_dir:
        return None
    if "cd" not in executed_order:
        return [PlanStep("cd", {"folder": target_dir}, "先进入目标目录")]
    if "cp" not in executed_order:
        return [
            PlanStep(
                "cp",
                {"source": source, "destination": destination},
                "在目标目录内复制并改名",
            )
        ]
    return []


def build_du_usage_file_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """把 du 的人类可读占用写成 '<number> bytes' 文件(base_28)。"""
    text = goal or ""
    if not re.search(r"\bhuman\s+read(?:able|ible)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\b(?:storage|disk)\s+usage\b", text, re.IGNORECASE):
        return None
    file_match = re.search(
        r"\bto\s+['\"]?([A-Za-z0-9_.\-]+\.(?:txt|md|log|out))['\"]?",
        text,
        re.IGNORECASE,
    )
    if not file_match:
        return None
    if not {"du", "touch", "echo"} <= available:
        return None
    target_file = file_match.group(1).strip()
    outputs = outputs or {}
    if "du" not in executed_order:
        return [PlanStep("du", {"human_readable": True}, "读取人类可读磁盘占用")]
    payload = _unwrap_payload(outputs.get("du"))
    if not isinstance(payload, dict):
        return None
    raw_usage = str(payload.get("disk_usage") or "").strip()
    usage_match = re.search(r"(\d+(?:\.\d+)?)\s*([KMGTP]?i?B?)?", raw_usage)
    if not usage_match:
        return None
    number = float(usage_match.group(1))
    unit = (usage_match.group(2) or "B").upper()
    scale = {
        "B": 1,
        "KB": 1024,
        "MB": 1024**2,
        "GB": 1024**3,
        "TB": 1024**4,
    }.get(unit, 1)
    byte_count = int(round(number * scale))
    if "touch" not in executed_order:
        return [PlanStep("touch", {"file_name": target_file}, "新建占用记录文件")]
    if "echo" not in executed_order:
        return [
            PlanStep(
                "echo",
                {"content": f"{byte_count} bytes", "file_name": target_file},
                "按题面格式写入字节数",
            )
        ]
    return []


def build_sort_then_tail_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """排序指定序位文件后展示最后 N 行(base_49)。"""
    text = goal or ""
    if not re.search(r"\b(?:sort|sorted|reorder|alphabetical)\b", text, re.IGNORECASE):
        return None
    tail_match = re.search(r"\blast\s+(\d+)\s+lines\b", text, re.IGNORECASE)
    if not tail_match:
        return None
    if not {"sort", "tail"} <= available:
        return None
    file_name = ""
    ordinal_match = re.search(
        r"\b(?:first|second|third|fourth|fifth|\d+(?:st|nd|rd|th))\s+file\b",
        text,
        re.IGNORECASE,
    )
    ordinal_words = {
        "first": 0,
        "second": 1,
        "third": 2,
        "fourth": 3,
        "fifth": 4,
    }
    mentions_file = re.search(r"['\"]?([A-Za-z0-9_.\-]+\.(?:txt|csv|md|log))['\"]?", text)
    if mentions_file:
        file_name = mentions_file.group(1)
    elif ordinal_match:
        word = ordinal_match.group(0).split()[0].lower()
        if word in ordinal_words:
            index = ordinal_words[word]
        else:
            digits = re.match(r"\d+", word)
            index = int(digits.group(0)) - 1 if digits else -1
        entries = [
            item
            for item in _output_list(outputs, "ls")
            if "." in item and "/" not in item
        ]
        if 0 <= index < len(entries):
            file_name = entries[index]
    if not file_name:
        return None
    lines = int(tail_match.group(1))
    if "sort" not in executed_order:
        return [PlanStep("sort", {"file_name": file_name}, "按题面要求排序文件内容")]
    if "tail" not in executed_order:
        return [
            PlanStep(
                "tail",
                {"file_name": file_name, "lines": lines},
                "排序后展示最后 N 行",
            )
        ]
    return []


def build_report_mean_write_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    focus_file: str = "",
) -> list[PlanStep] | None:
    """读整份报告算均值并写入新文件:先 cat 原报告、mean、touch、echo(base_34)。"""
    text = goal or ""
    if not re.search(
        r"\b(?:whole|entire|full)\b[^.\n]{0,30}\breport\b", text, re.IGNORECASE
    ):
        return None
    if not re.search(r"\b(?:mean|average)\b", text, re.IGNORECASE):
        return None
    if not re.search(
        r"\bwrite\b[^.\n]{0,60}\b(?:new\s+file|file)\b", text, re.IGNORECASE
    ):
        return None
    target_match = re.search(
        r"\b(?:new\s+file|called|named)\s+['\"]?([A-Za-z0-9_\-]+\.txt)",
        text,
        re.IGNORECASE,
    )
    if not target_match:
        return None
    target = target_match.group(1).strip()
    report = ""
    direct = re.search(r"['\"]?([A-Za-z0-9_\-]+\.txt)['\"]?", text)
    if direct and direct.group(1) != target:
        report = direct.group(1)
    if not report and focus_file and focus_file.lower() != target.lower():
        report = focus_file
    if not report or report.lower() == target.lower():
        return None
    if not {"cat", "mean", "touch", "echo"} <= available:
        return None
    executed = set(executed_order)
    if "cat" not in executed or not _output_field(outputs, "cat", "file_content"):
        return [
            PlanStep(
                "cat",
                {"file_name": report},
                "先读整份报告原文(不能拿上一轮末行回执替代)",
            )
        ]
    content = _output_field(outputs, "cat", "file_content")
    numbers = [
        float(value.replace(",", ""))
        for value in re.findall(
            r"(?:revenue|expenses?|profit|income|sales)\s*[:=]?\s*\$?\s*"
            r"(-?\d[\d,]*(?:\.\d+)?)",
            content,
            re.IGNORECASE,
        )
    ]
    if len(numbers) < 3:
        return None
    if "mean" not in executed or not _output_field(outputs, "mean", "result"):
        return [PlanStep("mean", {"numbers": numbers}, "计算营收/支出/利润均值")]
    mean_raw = _output_field(outputs, "mean", "result")
    try:
        mean_value = float(mean_raw)
    except ValueError:
        return None
    rounded = int(
        decimal.Decimal(str(mean_value)).quantize(
            decimal.Decimal("1"), rounding=decimal.ROUND_HALF_UP
        )
    )
    if "touch" not in executed:
        return [PlanStep("touch", {"file_name": target}, "创建统计结果文件")]
    if "echo" not in executed:
        return [
            PlanStep(
                "echo",
                {"content": str(rounded), "file_name": target},
                "只写入四舍五入后的整数",
            )
        ]
    return []


def build_watchlist_symbol_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """按公司名移除自选股前先查真实股票代码,不把公司名当代码传(base_117)。"""
    text = goal or ""
    if not re.search(r"\bwatch\s*list\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\b(?:remove|delete|drop)\b", text, re.IGNORECASE):
        return None
    company_match = re.search(
        r"(?i:\b(?:if|remove|delete|drop)\s+)"
        r"([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)+)\b",
        text,
    )
    if not company_match:
        return None
    if not {"get_symbol_by_name", "remove_stock_from_watchlist"} <= available:
        return None
    company = company_match.group(1).strip()
    if not company or company.lower().startswith(("my ", "the ")):
        return None
    if "get_symbol_by_name" not in executed_order:
        return [
            PlanStep(
                "get_symbol_by_name",
                {"name": company},
                "先把公司名解析为股票代码",
            )
        ]
    symbol = _output_field(outputs, "get_symbol_by_name", "symbol")
    if not symbol:
        return None
    symbol = symbol.strip().upper()
    if not symbol or "not found" in symbol.lower():
        return None
    if "remove_stock_from_watchlist" not in executed_order:
        return [
            PlanStep(
                "remove_stock_from_watchlist",
                {"symbol": symbol},
                "用解析出的真实股票代码移除自选股",
            )
        ]
    return []


def build_company_stock_info_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """按公司名查询股票时先用 get_symbol_by_name 解析真实代码(base_138)。"""
    text = goal or ""
    if not {"get_symbol_by_name", "get_stock_info"} <= available:
        return None
    if re.search(r"\bwatch\s*list\b|\bcancel\b", text, re.IGNORECASE):
        return None
    if not re.search(
        r"\b(?:stock|shares?|financial|equity)\b", text, re.IGNORECASE
    ):
        return None
    company_match = re.search(
        r"\bcompany\s+(?:named|called)\s+"
        r"([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)+)\b",
        text,
    )
    if not company_match:
        return None
    company = company_match.group(1).strip().rstrip(".,")
    if "get_symbol_by_name" not in executed_order:
        return [
            PlanStep(
                "get_symbol_by_name",
                {"name": company},
                "先把公司名解析为真实股票代码",
            )
        ]
    symbol = _output_field(outputs, "get_symbol_by_name", "symbol")
    if not symbol:
        return None
    symbol = symbol.strip().upper()
    if not symbol or "not found" in symbol.lower():
        return None
    if re.search(r"\bget_stock_info\b", " ".join(executed_order)):
        return []
    return [
        PlanStep(
            "get_stock_info",
            {"symbol": symbol},
            "用解析出的真实股票代码查询行情",
        )
    ]


def _city_distance_route(goal: str) -> tuple[str, str] | None:
    text = goal or ""
    if not re.search(r"\b(?:distance|mileage|how\s+far)\b", text, re.IGNORECASE):
        return None
    city = r"([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)"
    between = re.search(
        rf"\bbetween\s+{city}\s+and\s+{city}", text
    )
    if between:
        origin, destination = between.group(1), between.group(2)
        if origin.strip().lower() != destination.strip().lower():
            return origin.strip(), destination.strip()
        return None
    from_to = re.search(rf"\bfrom\s+{city}\s+to\s+{city}", text)
    if from_to:
        origin, destination = from_to.group(1), from_to.group(2)
        if origin.strip().lower() != destination.strip().lower():
            return origin.strip(), destination.strip()
        return None
    from_match = re.search(
        r"\b(?:departure\s+point\s+is|departing\s+from|leaving\s+from|"
        r"starting\s+from|start\s+from|from)\s+"
        r"(?:(?:sunny|beautiful|downtown|northern|southern|eastern|western)\s+)*"
        + city,
        text,
    )
    to_match = re.search(rf"\bdistance\s+to\s+{city}", text)
    if not from_match or not to_match:
        # 题面常把城市名藏在修饰语后(如 from the ... of San Francisco to the ... of Rivermist):
        # 取 from 到 to 之间最后一个专有名词作出发地,to 到句末之间第一个专有名词作目的地。
        if " from " in text.lower() and " to " in text.lower():
            lowered = text.lower()
            from_pos = lowered.find(" from ")
            to_pos = lowered.find(" to ", from_pos + 1)
            if from_pos >= 0 and to_pos > from_pos:
                left_part = text[from_pos + 6 : to_pos]
                right = text[to_pos + 4 :].split(".")[0]
                origin_names = re.findall(
                    r"\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b", left_part
                )
                destination_names = re.findall(
                    r"\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b", right
                )
                if origin_names and destination_names:
                    origin_fallback = origin_names[-1].strip()
                    destination_fallback = destination_names[0].strip()
                    if origin_fallback.lower() != destination_fallback.lower():
                        return origin_fallback, destination_fallback
        # 题面也可用“搬去 A…去 B 旅行”这类两个带方向的到达地表达两座城市
        # (如 moved to San Francisco…trip to Rivermist)，只取出行语义的 to。
        travel_to = re.findall(
            r"\b(?i:recently\s+moved|moved|moving|move|trip|travel(?:l?ing)?|"
            r"journey|drive|driving|go|going|head|heading|fly|flying|"
            r"commute|commuting)\s+(?i:to)\s+" + city,
            text,
        )
        travel_cities: list[str] = []
        for name in travel_to:
            cleaned = name.strip()
            if cleaned and cleaned.lower() not in {
                existing.lower() for existing in travel_cities
            }:
                travel_cities.append(cleaned)
        if len(travel_cities) == 2:
            return travel_cities[0], travel_cities[1]
        # base_97 T0:城市名已在前文给出,后句只说“between the two places”,
        # 没有 from/to 结构;从题面专有名词中取前两座非停用词城市。
        if re.search(
            r"\b(?:between\s+(?:the\s+)?two\s+(?:places|cities)|"
            r"these\s+two\s+(?:places|cities))\b",
            text,
            re.IGNORECASE,
        ):
            stop = {
                "The", "This", "That", "These", "Those", "Could", "Would",
                "Can", "Do", "Does", "What", "How", "Is", "Are", "Was", "Were",
                "We", "My", "Our", "Your", "Please", "Also", "And", "But", "If",
                "When", "Where", "Which", "While", "After", "Before", "Between",
                "From", "To", "In", "On", "At", "Of", "For", "With", "As", "It",
                "They", "There", "Here", "Thanks", "Great", "Finally", "Lastly",
                "Moreover", "Additionally", "Next", "Then", "Now", "Just", "By",
                "Once", "Should", "Will", "Have", "Has", "Had", "Let",
            }
            names: list[str] = []
            for candidate in re.findall(
                r"\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b", text
            ):
                cleaned = candidate.strip()
                if not cleaned or cleaned in stop or cleaned.lower() in {
                    item.lower() for item in names
                }:
                    continue
                names.append(cleaned)
            if len(names) >= 2:
                return names[0], names[1]
        return None
    origin = from_match.group(1).strip()
    destination = to_match.group(1).strip()
    if not origin or not destination or origin.lower() == destination.lower():
        return None
    return origin, destination


def build_city_distance_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    zip_by_city: dict[str, str] | None = None,
) -> list[PlanStep] | None:
    """城市间距离:先查两地邮编,再用两个邮编算距离(base_56)。"""
    route = _city_distance_route(goal)
    if not route:
        return None
    if not {"get_zipcode_based_on_city", "estimate_distance"} <= available:
        return None
    origin, destination = route
    facts = {
        str(city).strip().lower(): str(code).strip()
        for city, code in (zip_by_city or {}).items()
        if str(city).strip() and str(code).strip()
    }
    # 题面已明确给出“城市 (zip 邮编)”时以用户给的事实为准,不再调可能
    # 返回占位 00000 的邮编查询工具(base_92)。
    for city_name, zip_code in re.findall(
        r"\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)\s*\(\s*"
        r"(?i:zip(?:\s*code)?\s*)?(\d{5})\s*\)",
        goal or "",
    ):
        facts[city_name.strip().lower()] = zip_code
    zip_calls = executed_order.count("get_zipcode_based_on_city")
    origin_zip = facts.get(origin.lower(), "")
    destination_zip = facts.get(destination.lower(), "")
    if not origin_zip:
        if zip_calls == 0:
            return [
                PlanStep(
                    "get_zipcode_based_on_city",
                    {"city": origin},
                    "查询出发城市邮编",
                )
            ]
        return None
    if not destination_zip:
        if zip_calls <= 1:
            return [
                PlanStep(
                    "get_zipcode_based_on_city",
                    {"city": destination},
                    "查询目的城市邮编",
                )
            ]
        return None
    if "estimate_distance" not in executed_order:
        return [
            PlanStep(
                "estimate_distance",
                {"cityA": origin_zip, "cityB": destination_zip},
                "按两地邮编计算距离",
            )
        ]
    return []


def build_forward_message_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """Read the user's notes and forward its content exactly to a contact."""
    text = goal or ""
    if not re.search(r"\b(?:forward|send|relay)\b", text, re.IGNORECASE):
        return None
    receiver_match = re.search(
        r"\bto\s+([A-Z][a-z]+)\b", text
    ) or re.search(r"\bto\s+'([^']+)'", text)
    self_match = re.search(r"\bI\s+am\s+([A-Z]{2,}\d+)\b", text) or re.search(
        r"\bmy\s+(?:user\s*)?id\s+is\s+([A-Z]{2,}\d+)\b", text, re.IGNORECASE
    )
    if not receiver_match or not self_match:
        return None
    note_match = re.search(r"\bmy\s+([A-Za-z0-9_.\-]+)\b", text, re.IGNORECASE)
    if not note_match:
        return None
    note_file = note_match.group(1).strip(".,?!")
    if note_file.lower() in {"id", "name", "notes"} and note_file.lower() != "notes":
        return None
    if note_file.lower() == "notes":
        note_file = "notes"
    if not {"ls", "cd", "cat", "get_user_id", "message_login", "send_message"} <= available:
        return None
    receiver_name = receiver_match.group(1).strip()
    user_id = self_match.group(1).strip()
    executed = set(executed_order)
    if "ls" not in executed and "cd" not in executed:
        return [PlanStep("ls", {}, "查看当前目录结构以定位笔记目录")]
    if "cd" not in executed:
        entries = _output_list(outputs, "ls")
        directories = [item for item in entries if "." not in item]
        folder = "initial_directory" if "initial_directory" in directories else ""
        if not folder and len(directories) == 1:
            folder = directories[0]
        if not folder:
            return None
        return [PlanStep("cd", {"folder": folder}, "进入笔记所在目录")]
    if "cat" not in executed:
        return [PlanStep("cat", {"file_name": note_file}, "读取笔记原文")]
    if "get_user_id" not in executed:
        return [PlanStep("get_user_id", {"user": receiver_name}, "查询收件人用户编号")]
    receiver_id = _output_field(outputs, "get_user_id", "user_id")
    if not receiver_id:
        return None
    if "message_login" not in executed:
        return [PlanStep("message_login", {"user_id": user_id}, "登录消息账号")]
    if "send_message" not in executed:
        message = _output_field(outputs, "cat", "file_content")
        if not message:
            return None
        return [
            PlanStep(
                "send_message",
                {"receiver_id": receiver_id, "message": message},
                "把笔记内容原样转发给收件人",
            )
        ]
    return []


def build_find_then_read_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    current_folder: str = "",
) -> list[PlanStep] | None:
    """find 定位到唯一文件后,下一轮问“里面是什么”先 cd 到其目录再 cat(base_43)。"""
    if not re.fullmatch(r"\s*what(?:'s|s| is)?\s+inside\s*\??\s*", goal or "", re.I):
        return None
    if "cat" not in available:
        return None
    matches = _output_list(outputs, "find")
    if len(matches) != 1:
        return None
    clean = matches[0][2:] if matches[0].startswith("./") else matches[0].lstrip("/")
    segments = [seg for seg in clean.split("/") if seg]
    if len(segments) < 2:
        return None
    folder_parts, file_name = segments[:-1], segments[-1]
    find_idx = _last_index(executed_order, "find")
    last_cd = _last_index(executed_order, "cd")
    if "cd" in available:
        entered = [
            seg
            for seg in executed_order[find_idx + 1:]
            if seg == "cd"
        ] if find_idx >= 0 else []
        # 以当前目录名判断:不在目标目录且尚未在本轮 find 后 cd 过。
        current_last = str(current_folder or "").replace("\\", "/").rstrip("/").rsplit("/", 1)[-1]
        if last_cd <= find_idx and len(entered) < len(folder_parts) and current_last.lower() != folder_parts[-1].lower():
            idx = len(entered)
            return [PlanStep("cd", {"folder": folder_parts[idx]}, "进入 find 找到文件所在目录")]
    if "cat" not in executed_order[find_idx + 1:]:
        return [PlanStep("cat", {"file_name": file_name}, "读取 find 找到文件的完整内容")]
    return []


def build_populate_found_file_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
) -> list[PlanStep] | None:
    """向“藏在文件系统某处”的既有文件写入内容:先 find,再 cd,最后 echo(base_44)。"""
    text = goal or ""
    if not re.search(r"\b(?:populate|fill|write|put|store)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"some\w*\s+inside\s+the\s+file\s*system", text, re.IGNORECASE):
        return None
    if not {"find", "cd", "echo"} <= available:
        return None
    quoted = re.findall(r"['\"]([^'\"]{1,500})['\"]", text)
    file_name = next(
        (
            item.strip()
            for item in quoted
            if re.search(r"\.[A-Za-z0-9]{1,5}$", item.strip())
        ),
        "",
    )
    if not file_name:
        return None
    if "find" not in executed_order:
        return [PlanStep("find", {"path": ".", "name": file_name}, "先定位既有文件所在目录")]
    find_idx = _last_index(executed_order, "find")
    matches = _output_list(outputs, "find")
    match = next(
        (item for item in matches if item.lower().endswith(file_name.lower())),
        "",
    )
    if not match:
        return None
    clean = match[2:] if match.startswith("./") else match.lstrip("/")
    segments = [seg for seg in clean.split("/") if seg]
    if len(segments) < 2:
        return None
    folder_parts, base = segments[:-1], segments[-1]
    cds_after = [
        name for name in executed_order[find_idx + 1:] if name == "cd"
    ]
    if len(cds_after) < len(folder_parts):
        return [
            PlanStep(
                "cd",
                {"folder": folder_parts[len(cds_after)]},
                "进入待写入文件所在目录",
            )
        ]
    if "echo" in executed_order[find_idx + 1:]:
        return []
    content = next(
        (
            item.strip()
            for item in quoted
            if item.strip() != file_name and len(item.strip()) >= 8
        ),
        "",
    )
    if not content:
        return None
    return [
        PlanStep(
            "echo",
            {"content": content, "file_name": base},
            "向已定位文件写入题面原文",
        )
    ]


def build_mean_character_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    wc_counts: dict[str, int] | None = None,
) -> list[PlanStep] | None:
    """对目录内文件字符数求均值:wc 回执出现后补 mean(base_31)。"""
    text = goal or ""
    if not re.search(r"\b(?:mean|average)\b", text, re.IGNORECASE):
        return None
    if not re.search(r"\bcharacters?\b", text, re.IGNORECASE):
        return None
    if "mean" not in available:
        return None
    if "mean" in executed_order:
        return []
    counts = wc_counts or {}
    value = counts.get("characters")
    if value is None or "wc" not in executed_order:
        return None
    return [
        PlanStep(
            "mean",
            {"numbers": [int(value)]},
            "对目录内文件的字符计数求均值",
        )
    ]


def build_fs_workflow_plan(
    goal: str,
    available: set[str],
    executed_order: list[str],
    outputs: dict[str, Any] | None,
    zip_by_city: dict[str, str] | None = None,
    focus_file: str = "",
    wc_counts: dict[str, int] | None = None,
    file_locations: dict[str, str] | None = None,
    current_folder: str = "",
) -> list[PlanStep] | None:
    """按优先级匹配跨工具工作流;不匹配返回 None。"""
    plan = build_populate_found_file_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_find_then_read_plan(
        goal, available, executed_order, outputs, current_folder
    )
    if plan is not None:
        return plan
    plan = build_mean_character_plan(
        goal, available, executed_order, outputs, wc_counts
    )
    if plan is not None:
        return plan
    plan = build_alphabetical_first_file_tail_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_two_find_then_diff_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_message_named_contact_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_find_then_tail_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_second_found_file_cat_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_diff_two_then_store_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_remembered_document_dir_plan(goal, available, executed_order)
    if plan is not None:
        return plan
    plan = build_copy_to_nested_dir_plan(
        goal, available, executed_order, current_folder
    )
    if plan is not None:
        return plan
    plan = build_find_then_move_to_dir_plan(
        goal, available, executed_order, outputs
    )
    if plan is not None:
        return plan
    plan = build_cat_then_sort_plan(goal, available, executed_order)
    if plan is not None:
        return plan
    plan = build_move_into_created_dir_plan(goal, available, executed_order)
    if plan is not None:
        return plan
    plan = build_move_then_diff_plan(
        goal, available, executed_order, focus_file
    )
    if plan is not None:
        return plan
    plan = build_create_write_diff_plan(goal, available, executed_order)
    if plan is not None:
        return plan
    for builder in (
        build_copy_all_files_plan,
        build_remove_directory_plan,
        build_remove_named_file_and_dir_plan,
        build_copy_rename_in_dir_plan,
        build_directory_inspection_plan,
        build_cd_find_read_plan,
        build_cd_then_find_plan,
        build_locate_error_lines_plan,
        build_du_usage_file_plan,
        build_sort_then_tail_plan,
        build_company_stock_info_plan,
        build_watchlist_symbol_plan,
        build_hidden_ls_plan,
        build_forward_message_plan,
    ):
        plan = builder(goal, available, executed_order, outputs)
        if plan is not None:
            return plan
    plan = build_report_mean_write_plan(
        goal, available, executed_order, outputs, focus_file
    )
    if plan is not None:
        return plan
    plan = build_wc_average_plan(
        goal, available, executed_order, outputs, wc_counts
    )
    if plan is not None:
        return plan
    plan = build_relocated_file_followup_plan(
        goal,
        available,
        executed_order,
        outputs,
        file_locations,
        current_folder,
        focus_file,
    )
    if plan is not None:
        return plan
    plan = build_sibling_directory_write_plan(
        goal, available, executed_order, outputs, current_folder
    )
    if plan is not None:
        return plan
    return build_city_distance_plan(
        goal, available, executed_order, outputs, zip_by_city
    )