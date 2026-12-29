# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `master_memory` 工具（P3-06 / R3）。

用户作用域走四层记忆服务；团队作用域走 `apps/api` 的 `/api/team-memory`
（短期内部票 scope=team-memory），权限由 API 统一按团队成员/管理员判定。
`agent` 作用域仍明确拒绝：v2 的 `agent_memory.py` 只是进程内缓存，不是长期 DB 权威。
"""

from __future__ import annotations

import os
import subprocess
import time
import uuid
from pathlib import Path
from typing import Any

from ...core.tool_argument_hygiene import coerce_schema_value

TOOL_NAME = "master_memory"

ACTION_VALUES = ["memory_search", "memory_write", "memory_update", "memory_forget", "project_brief"]
TEAM_KINDS = frozenset({"decision", "convention", "pitfall", "fingerprint", "fact"})

# 项目作用域只读文件的硬白名单:不跑任意 glob,不读 .env / 密钥 / node_modules。
_PROJECT_BRIEF_FILES = (
    "AGENTS.md",
    "README.md",
    "PROJECT_PLAN.md",
    "package.json",
    "pnpm-workspace.yaml",
)
_PROJECT_SCAN_SKIP_DIRS = frozenset(
    {
        ".git",
        ".next",
        ".turbo",
        "node_modules",
        "dist",
        "build",
        "coverage",
        ".venv",
        "__pycache__",
        ".ihui-agent",
    }
)
_PROJECT_SCAN_SUFFIXES = frozenset(
    {
        ".md",
        ".txt",
        ".json",
        ".yaml",
        ".yml",
        ".toml",
        ".ts",
        ".tsx",
        ".js",
        ".jsx",
        ".py",
        ".sql",
        ".css",
        ".html",
    }
)
_PROJECT_BRIEF_MAX_CHARS = 1600
_PROJECT_SCAN_MAX_FILES = 400
_PROJECT_SCAN_MAX_BYTES = 256 * 1024
_PROJECT_SEARCH_MAX_RESULTS = 20

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES, "description": '动作名:memory_search/memory_write/memory_update/memory_forget/project_brief'},
        "query": {"type": "string", "maxLength": 500, "description": "检索关键词或问题（memory_search / project_brief 用）"},
        "scope": {
            "type": "string",
            "description": "记忆作用域:user 用户、team 团队、project 项目、agent 智能体",
            "enum": ["user", "team", "project", "agent"],
            "default": "user",
        },
        "scopeId": {
            "type": "string",
            "maxLength": 128,
            "description": "team 作用域填团队 UUID 或共享 workspace key；agent 作用域填 agentId 或角色名",
        },
        "projectPath": {
            "type": "string",
            "maxLength": 512,
            "description": "项目作用域必填：项目绝对路径（必须在 MASTER_PROJECT_ROOTS 白名单内）",
        },
        "project": {
            "type": "string",
            "maxLength": 512,
            "description": "projectPath 的别名，二选一",
        },
        "kind": {
            "type": "string",
            "description": "记忆类型:preference 偏好、fact 事实、event 事件、skill 技能、relationship 关系、decision 决策、convention 约定、pitfall 坑、fingerprint 指纹",
            "enum": [
                "preference",
                "fact",
                "event",
                "skill",
                "relationship",
                "decision",
                "convention",
                "pitfall",
                "fingerprint",
            ],
        },
        "tags": {
            "type": "array",
            "items": {"type": "string", "maxLength": 64},
            "maxItems": 30,
            "description": "记忆标签数组（可选，最多 30 个）",
        },
        "limit": {"type": "integer", "minimum": 1, "maximum": 20, "default": 5},
        "content": {"type": "string", "maxLength": 4000, "description": "要写入的记忆正文（memory_write 必填，≤4000 字）；memory_update 传它表示改写后的新正文"},
        "summary": {"type": "string", "maxLength": 200, "description": "记忆摘要（memory_write 可选；团队记忆 memory_update 用它改标题，≤200 字）"},
        "importance": {"type": "number", "minimum": 0, "maximum": 1, "description": "重要度 0-1（memory_write/memory_update 可选）"},
        "source": {"type": "string", "maxLength": 200, "description": "记忆来源说明（可选）"},
        "memoryId": {"type": "string", "description": "要更新/遗忘的记忆 id（memory_update/memory_forget 必填，先用 memory_search 查回）"},
        "confirm": {
            "type": "boolean",
            "description": "记忆改写/遗忘确认：memory_forget 与 memory_update 第一次不传只回条目摘要或前后对比，用户明确同意后传 true 再调；memory_update 的确认绑定预检时的具体修改内容，改了内容必须重新预检",
        },
        "reason": {"type": "string", "maxLength": 500, "description": "写入或遗忘原因/审计备注（可选）"},
    },
}

DESCRIPTION = (
    "检索、写入、改写、遗忘长期记忆，以及读取项目现场。user 作用域写用户语义记忆；"
    "memory_update 按 memoryId 原地改写已有记忆（可改 content/kind/importance，团队记忆还可改"
    "标题与标签；先 memory_search 查清目标，第一次必须不带 confirm 只回修改前后摘要、不会写入，"
    "等用户下一条消息明确同意后再带 confirm=true 重试；确认只对预检时展示的那份具体内容有效，"
    "确认轮换了正文/重要度/作用域会要求重新预检）；"
    "memory_forget 第一次必须先不带 confirm 调一次，只返回将要遗忘的条目摘要、不会删除，"
    "等用户下一条消息明确同意后再带 confirm=true 重试；"
    "team 作用域写团队共享记忆，必须给 scopeId；project 作用域必须给 projectPath，"
    "可读项目白名单文件（AGENTS.md/README.md/PROJECT_PLAN.md/package.json/"
    "pnpm-workspace.yaml）并在项目内检索，写入落在当前用户的 project 记忆，路径必须在 "
    "MASTER_PROJECT_ROOTS 白名单内。agent 作用域记某个子智能体的长期经验，必须给 scopeId"
    "（agentId 或角色名），与用户其它记忆同库但按 agent 隔离。project_brief 直接返回项目"
    "摘要，不改任何文件。只在明确“记住”或稳定偏好时写；一次性任务、日程、提醒、订阅不写。"
)


class MemoryToolError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        retryable: bool = False,
        details: dict[str, Any] | None = None,
        suggestion: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable
        self.details = details or {}
        self.suggestion = suggestion


def _api_base_url() -> str:
    override = os.environ.get("API_INTERNAL_BASE_URL", "").strip()
    if override:
        return override.rstrip("/")
    from ...core.config import settings

    return str(getattr(settings, "api_service_url", "http://localhost:8802")).rstrip("/")


def _legacy_secret() -> str:
    return (
        os.environ.get("AI_CALLBACK_SECRET", "").strip()
        or os.environ.get("INTERNAL_SERVICE_TOKEN", "").strip()
    )


def _project_roots() -> list[Path]:
    """项目白名单根。

    `MASTER_PROJECT_ROOTS` 用系统路径分隔符（Windows `;` / Linux `:`）声明；
    未声明时给本机常见根兜底，仍逐条 `resolve()` 后比对，不做字符串前缀匹配。
    """
    raw = os.environ.get("MASTER_PROJECT_ROOTS", "").strip()
    candidates: list[str] = []
    if raw:
        candidates.extend(part for part in raw.split(os.pathsep) if part.strip())
    else:
        candidates.extend(
            [
                str(Path.cwd()),
                str(Path.home() / "ma-api"),
                str(Path.home() / "IHUI-AI-closeout"),
                r"C:\IHUI-AI",
                r"D:\IHUI-Work\ma-api",
                r"D:\IHUI-Work",
            ]
        )
    roots: list[Path] = []
    seen: set[str] = set()
    for item in candidates:
        try:
            resolved = Path(item).expanduser().resolve()
        except (OSError, RuntimeError):
            continue
        key = str(resolved).lower() if os.name == "nt" else str(resolved)
        if key in seen or not resolved.is_dir():
            continue
        seen.add(key)
        roots.append(resolved)
    return roots


def _resolve_project_path(arguments: dict[str, Any]) -> Path:
    raw = str(arguments.get("projectPath") or arguments.get("project") or "").strip()
    if not raw:
        raise MemoryToolError(
            "MEMORY_PROJECT_PATH_REQUIRED",
            "project 作用域需要 projectPath（项目绝对路径）",
        )
    try:
        target = Path(raw).expanduser().resolve()
    except (OSError, RuntimeError) as error:
        raise MemoryToolError(
            "MEMORY_PROJECT_PATH_INVALID",
            f"项目路径无法解析: {error}",
            details={"projectPath": raw},
        ) from error
    if not target.is_dir():
        raise MemoryToolError(
            "MEMORY_PROJECT_NOT_FOUND",
            "项目路径不存在或不是目录",
            details={"projectPath": str(target)},
        )
    roots = _project_roots()
    if not any(target == root or root in target.parents for root in roots):
        raise MemoryToolError(
            "MEMORY_PROJECT_FORBIDDEN",
            "项目路径不在白名单根内，拒绝读取",
            details={
                "projectPath": str(target),
                "allowedRoots": [str(root) for root in roots],
            },
            suggestion="把项目根加进 MASTER_PROJECT_ROOTS 后再试",
        )
    return target


def _read_text_limited(path: Path, limit: int = _PROJECT_BRIEF_MAX_CHARS) -> str:
    try:
        raw = path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    text = raw.strip()
    if len(text) <= limit:
        return text
    return text[:limit].rstrip() + "\n…（已截断）"


def _git_snapshot(project: Path) -> dict[str, str]:
    """只跑只读 git 命令；超时/未安装一律返回空，不把失败当项目事实。"""
    try:
        branch = subprocess.run(
            ["git", "-C", str(project), "rev-parse", "--abbrev-ref", "HEAD"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        head = subprocess.run(
            ["git", "-C", str(project), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return {}
    snapshot: dict[str, str] = {}
    if branch.returncode == 0 and branch.stdout.strip():
        snapshot["branch"] = branch.stdout.strip()
    if head.returncode == 0 and head.stdout.strip():
        snapshot["head"] = head.stdout.strip()
    return snapshot


def _package_summary(project: Path) -> dict[str, Any]:
    path = project / "package.json"
    if not path.is_file():
        return {}
    try:
        import json

        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not isinstance(data, dict):
        return {}
    scripts = data.get("scripts")
    return {
        "name": str(data.get("name") or ""),
        "version": str(data.get("version") or ""),
        "scripts": sorted(scripts.keys())[:20] if isinstance(scripts, dict) else [],
    }


def _plan_summary(project: Path) -> dict[str, Any]:
    path = project / "PROJECT_PLAN.md"
    if not path.is_file():
        return {}
    text = _read_text_limited(path, 200_000)
    open_tasks: list[str] = []
    closed = 0
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("- [ ]"):
            open_tasks.append(stripped[5:].strip()[:160])
        elif stripped.startswith("- [x]") or stripped.startswith("- [X]"):
            closed += 1
    return {
        "openCount": len(open_tasks),
        "closedCount": closed,
        "openTasks": open_tasks[:12],
    }


def _project_brief(project: Path) -> dict[str, Any]:
    sections: list[str] = [f"项目：{project.name}", f"路径：{project}"]
    git = _git_snapshot(project)
    if git:
        sections.append(
            f"Git：{git.get('branch', '未知分支')} @ {(git.get('head') or '')[:12]}"
        )
    package = _package_summary(project)
    if package:
        sections.append(
            f"包：{package.get('name') or '未命名'} {package.get('version') or ''}".strip()
        )
        if package.get("scripts"):
            sections.append("可用脚本：" + "、".join(package["scripts"]))
    plan = _plan_summary(project)
    if plan:
        sections.append(
            f"计划：未完成 {plan['openCount']} 条，已完成 {plan['closedCount']} 条"
        )
        if plan["openTasks"]:
            sections.append("未完成摘录：\n" + "\n".join(f"- {item}" for item in plan["openTasks"]))
    for filename in _PROJECT_BRIEF_FILES:
        path = project / filename
        if filename in {"package.json", "PROJECT_PLAN.md"} or not path.is_file():
            continue
        text = _read_text_limited(path)
        if text:
            sections.append(f"## {filename}\n{text}")
    try:
        dirs = sorted(
            item.name
            for item in project.iterdir()
            if item.is_dir() and item.name not in _PROJECT_SCAN_SKIP_DIRS
        )[:20]
    except OSError:
        dirs = []
    if dirs:
        sections.append("顶层目录：" + "、".join(dirs))
    return {
        "project": str(project),
        "name": project.name,
        "git": git,
        "package": package,
        "plan": plan,
        "brief": "\n\n".join(sections),
        "sources": [str(project / name) for name in _PROJECT_BRIEF_FILES if (project / name).is_file()],
    }


_PROJECT_LIST_MAX = 30
_PROJECT_MARKERS = ("package.json", "PROJECT_PLAN.md", "pyproject.toml", ".git")


def _looks_like_project(path: Path) -> bool:
    return any((path / marker).exists() for marker in _PROJECT_MARKERS)


def _project_list_item(project: Path) -> dict[str, Any]:
    package = _package_summary(project)
    plan = _plan_summary(project)
    return {
        "path": str(project),
        "name": project.name,
        "git": _git_snapshot(project),
        "package": (
            {
                "name": str(package.get("name") or ""),
                "version": str(package.get("version") or ""),
            }
            if package
            else {}
        ),
        "plan": (
            {
                "openCount": int(plan.get("openCount") or 0),
                "closedCount": int(plan.get("closedCount") or 0),
            }
            if plan
            else {}
        ),
    }


def project_catalog() -> dict[str, Any]:
    """列出 MASTER_PROJECT_ROOTS 白名单内像项目的目录，供驾驶舱「项目档案」切换。

    只扫描每个白名单根自身与它的一级子目录；是否像项目只认几个固定标记文件/目录，
    不递归、不读任意文件。最多 30 条，超出时 truncated=True。
    """
    roots = _project_roots()
    seen: set[str] = set()
    items: list[dict[str, Any]] = []
    truncated = False
    for root in roots:
        candidates: list[Path] = [root]
        try:
            candidates.extend(
                sorted(
                    (
                        child
                        for child in root.iterdir()
                        if child.is_dir()
                        and child.name not in _PROJECT_SCAN_SKIP_DIRS
                        and not child.name.startswith(".")
                    ),
                    key=lambda item: item.name.lower(),
                )
            )
        except OSError:
            pass
        for candidate in candidates:
            if not _looks_like_project(candidate):
                continue
            try:
                resolved = candidate.resolve()
            except (OSError, RuntimeError):
                continue
            key = str(resolved).lower() if os.name == "nt" else str(resolved)
            if key in seen:
                continue
            seen.add(key)
            if len(items) >= _PROJECT_LIST_MAX:
                truncated = True
                break
            items.append(_project_list_item(resolved))
        if truncated:
            break
    return {
        "items": items,
        "roots": [str(root) for root in roots],
        "truncated": truncated,
    }


def project_brief_for_path(raw_path: str) -> dict[str, Any]:
    """HTTP 面与工具面共用的唯一入口：白名单校验 + 项目摘要。"""
    project = _resolve_project_path({"projectPath": raw_path})
    return _project_brief(project)


def _project_search(project: Path, query: str, limit: int) -> list[dict[str, Any]]:
    needle = query.casefold()
    results: list[dict[str, Any]] = []
    scanned = 0
    for root, dirs, files in os.walk(project):
        dirs[:] = [name for name in dirs if name not in _PROJECT_SCAN_SKIP_DIRS]
        if len(results) >= limit or scanned >= _PROJECT_SCAN_MAX_FILES:
            break
        for filename in files:
            if len(results) >= limit or scanned >= _PROJECT_SCAN_MAX_FILES:
                break
            path = Path(root) / filename
            if path.suffix.lower() not in _PROJECT_SCAN_SUFFIXES:
                continue
            try:
                if path.stat().st_size > _PROJECT_SCAN_MAX_BYTES:
                    continue
            except OSError:
                continue
            scanned += 1
            try:
                text = path.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
            for line_no, line in enumerate(text.splitlines(), start=1):
                if needle in line.casefold():
                    results.append(
                        {
                            "file": path.relative_to(project).as_posix(),
                            "line": line_no,
                            "snippet": line.strip()[:300],
                        }
                    )
                    if len(results) >= limit:
                        break
    return results


def _semantic_update_fields(
    arguments: dict[str, Any],
) -> tuple[str | None, float | None, dict[str, Any] | None]:
    """从入参提取语义记忆可改字段；至少改一项，否则拒绝。"""
    content: str | None = None
    if arguments.get("content") is not None:
        content = str(arguments.get("content") or "").strip()
        if not content:
            raise MemoryToolError("MEMORY_CONTENT_REQUIRED", "memory_update 的 content 不能为空")
    importance: float | None = None
    if arguments.get("importance") is not None:
        try:
            importance = float(arguments.get("importance"))
        except (TypeError, ValueError) as error:
            raise MemoryToolError("MEMORY_IMPORTANCE_INVALID", "importance 必须是 0 到 1 之间的数字") from error
        if importance < 0 or importance > 1:
            raise MemoryToolError("MEMORY_IMPORTANCE_INVALID", "importance 必须是 0 到 1 之间的数字")
    metadata_patch: dict[str, Any] = {}
    kind = str(arguments.get("kind") or "").strip()
    if kind:
        metadata_patch["kind"] = kind
    summary = str(arguments.get("summary") or "").strip()
    if summary:
        metadata_patch["summary"] = summary[:200]
    if content is None and importance is None and not metadata_patch:
        raise MemoryToolError(
            "MEMORY_UPDATE_EMPTY",
            "memory_update 至少要改 content / kind / importance 中的一项",
            suggestion="先从 memory_search 找到目标条目，再传要改的新内容",
        )
    return content, importance, metadata_patch or None


def _team_update_payload(arguments: dict[str, Any]) -> dict[str, Any]:
    """团队记忆 memory_update 的 PUT 局部更新体；至少改一项。"""
    payload: dict[str, Any] = {}
    if arguments.get("content") is not None:
        content = str(arguments.get("content") or "").strip()
        if not content:
            raise MemoryToolError("MEMORY_CONTENT_REQUIRED", "memory_update 的 content 不能为空")
        payload["content"] = content
    if arguments.get("summary") is not None:
        title = " ".join(str(arguments.get("summary") or "").split())
        if not title:
            raise MemoryToolError("MEMORY_TITLE_REQUIRED", "memory_update 的 summary（标题）不能为空")
        payload["title"] = title[:300]
    kind = str(arguments.get("kind") or "").strip()
    if kind:
        if kind not in TEAM_KINDS:
            raise MemoryToolError(
                "MEMORY_KIND_UNSUPPORTED",
                f"团队记忆不支持 kind={kind!r}",
                details={"allowedKinds": sorted(TEAM_KINDS)},
                suggestion="团队记忆只收 decision/convention/pitfall/fingerprint",
            )
        payload["kind"] = kind
    tags = arguments.get("tags")
    if isinstance(tags, list) and tags:
        payload["tags"] = [str(tag)[:64] for tag in tags][:30]
    if not payload:
        raise MemoryToolError(
            "MEMORY_UPDATE_EMPTY",
            "memory_update 至少要改 content / summary / kind / tags 中的一项",
            suggestion="先从 memory_search 找到目标条目，再传要改的新内容",
        )
    return payload


def _memory_meta(row: dict[str, Any]) -> dict[str, Any]:
    meta = row.get("metadata")
    return meta if isinstance(meta, dict) else {}


def _forget_preview(
    row: dict[str, Any], memory_id: str, scope: str, **extra: Any
) -> dict[str, Any]:
    """返回「将要遗忘什么」的摘要，不泄露完整正文、不执行删除。"""
    content = str(row.get("content") or "")
    summary = str(row.get("summary") or "").strip() or content[:120]
    payload: dict[str, Any] = {
        "memoryId": memory_id,
        "status": "preview",
        "needsConfirm": True,
        "scope": scope,
        "summary": summary[:200],
        "contentPreview": content[:240],
        "hint": "这次没有删除任何记忆；请把摘要给用户看，等用户下一条消息明确同意后再带 confirm=true 重调 memory_forget。",
    }
    payload.update(extra)
    return payload


def _update_preview(
    row: dict[str, Any],
    memory_id: str,
    scope: str,
    proposed: dict[str, Any],
    **extra: Any,
) -> dict[str, Any]:
    """返回「将要怎么改」的前后摘要，不执行写入。"""
    content = str(row.get("content") or "")
    before = {
        "summary": str(row.get("summary") or row.get("title") or "").strip() or content[:120],
        "contentPreview": content[:240],
        "importance": row.get("importanceScore", row.get("importance")),
    }
    for key in ("kind", "title", "tags"):
        if key in row and row.get(key) not in (None, [], ""):
            before[key] = row.get(key)
    after = {key: value for key, value in proposed.items() if value is not None and value != {}}
    payload: dict[str, Any] = {
        "memoryId": memory_id,
        "status": "preview",
        "needsConfirm": True,
        "scope": scope,
        "before": before,
        "after": after,
        "hint": "这次没有修改任何记忆；请把前后对比给用户看，等用户下一条消息明确同意后再带 confirm=true 重调 memory_update。",
    }
    payload.update(extra)
    return payload


class MasterMemoryTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA

    def __init__(
        self,
        service: Any | None = None,
        *,
        base_url: str | None = None,
        transport: Any | None = None,
    ) -> None:
        self._service = service
        self._base_url = (base_url or _api_base_url()).rstrip("/")
        self._transport = transport

    def _memory_service(self) -> Any:
        if self._service is None:
            from ..memory_service import memory_service

            self._service = memory_service
        return self._service

    async def handle(self, arguments: dict[str, Any], *, user_id: str) -> dict[str, Any]:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        started = time.monotonic()

        def envelope(data: Any = None, error: MemoryToolError | None = None) -> dict[str, Any]:
            body: dict[str, Any] = {
                "action": str(arguments.get("action") or ""),
                "meta": {
                    "requestId": request_id,
                    "durationMs": round((time.monotonic() - started) * 1000, 2),
                },
            }
            if error is not None:
                body["ok"] = False
                body["error"] = {
                    "code": error.code,
                    "message": error.message,
                    "retryable": error.retryable,
                    "details": error.details,
                    **({"suggestion": error.suggestion} if error.suggestion else {}),
                }
            else:
                body["ok"] = True
                body["data"] = data
            return body

        try:
            action, data = await self._dispatch(arguments, user_id=user_id)
        except MemoryToolError as error:
            return envelope(error=error)
        except Exception as error:  # noqa: BLE001 -- 工具永不抛裸异常
            return envelope(
                error=MemoryToolError(
                    "MEMORY_UNAVAILABLE",
                    f"记忆服务不可用: {error}",
                    retryable=True,
                )
            )
        return envelope(data)

    async def _dispatch(self, arguments: dict[str, Any], *, user_id: str) -> tuple[str, Any]:
        arguments = {
            key: coerce_schema_value(value, INPUT_SCHEMA["properties"].get(key))
            for key, value in arguments.items()
        }
        action = str(arguments.get("action") or "").strip()
        if action not in ACTION_VALUES:
            raise MemoryToolError("AGENT_ACTION_INVALID", f"未知 action: {action!r}")
        scope = str(arguments.get("scope") or "user")
        if action == "project_brief":
            project = _resolve_project_path(arguments)
            return action, _project_brief(project)
        if scope == "agent":
            return await self._agent_dispatch(action, arguments, user_id=user_id)
        if scope == "project":
            return await self._project_dispatch(action, arguments, user_id=user_id)
        if scope == "team":
            return await self._team_dispatch(action, arguments, user_id=user_id)
        if scope != "user":
            raise MemoryToolError("MEMORY_SCOPE_UNSUPPORTED", f"未知作用域: {scope!r}")

        service = self._memory_service()
        if action == "memory_search":
            query = str(arguments.get("query") or "").strip()
            if not query:
                raise MemoryToolError("MEMORY_QUERY_REQUIRED", "memory_search 需要 query")
            rows = await service.recall(
                user_id,
                query,
                top_k=int(arguments.get("limit") or 5),
            )
            return action, {"items": rows}

        if action == "memory_write":
            content = str(arguments.get("content") or "").strip()
            if not content:
                raise MemoryToolError("MEMORY_CONTENT_REQUIRED", "memory_write 需要 content")
            metadata = {
                "kind": arguments.get("kind") or "fact",
                "source": arguments.get("source"),
            }
            row = await service.save(
                user_id=user_id,
                content=content,
                layer="semantic",
                summary=arguments.get("summary"),
                importance_score=arguments.get("importance"),
                metadata=metadata,
            )
            return action, row

        if action == "memory_update":
            memory_id = str(arguments.get("memoryId") or "").strip()
            if not memory_id:
                raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_update 需要 memoryId")
            content, importance, metadata_patch = _semantic_update_fields(arguments)
            existing = await service.get_semantic(user_id, memory_id)
            if not existing or _memory_meta(existing).get("scope") in ("agent", "project"):
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在、不属于当前作用域或不属于当前用户",
                    details={"memoryId": memory_id, "scope": "user"},
                )
            if arguments.get("confirm") is not True:
                return action, _update_preview(
                    existing,
                    memory_id,
                    "user",
                    {"content": content, "importance": importance, "metadataPatch": metadata_patch},
                )
            updated = await service.update_semantic(
                user_id,
                memory_id,
                content=content,
                importance_score=importance,
                metadata_patch=metadata_patch,
            )
            if not updated:
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在或不属于当前用户",
                    details={"memoryId": memory_id, "scope": "user"},
                )
            return action, {"item": updated, "memoryId": memory_id, "scope": "user"}

        memory_id = str(arguments.get("memoryId") or "").strip()
        if not memory_id:
            raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_forget 需要 memoryId")
        existing = await service.get_semantic(user_id, memory_id)
        if not existing or _memory_meta(existing).get("scope") in ("agent", "project"):
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在、不属于当前作用域或不属于当前用户",
                details={"memoryId": memory_id, "scope": "user"},
            )
        if arguments.get("confirm") is not True:
            return action, _forget_preview(existing, memory_id, "user")
        deleted = await service.delete_semantic(user_id, memory_id)
        if not deleted:
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在、不属于当前作用域或不属于当前用户",
                details={"memoryId": memory_id, "scope": "user"},
            )
        return action, {"memoryId": memory_id, "status": "deleted", "scope": "user"}

    # ── 子智能体作用域：按 agentId 隔离的本人长期记忆（metadata 分层，不建新表） ──

    async def _agent_dispatch(
        self, action: str, arguments: dict[str, Any], *, user_id: str
    ) -> tuple[str, Any]:
        """`scope=agent` 的长期记忆（2026-12-07 接通）。

        存储沿用 users 的语义记忆层：`metadata={scope:"agent", agent:<agentId>}` 做逻辑分层，
        归属仍记在 user_id 上 —— 与 project 作用域同一套介质，不新建表、不新增迁移。
        检索返回后按 metadata 精确过滤：语义检索召回再宽，也不会串到别的 agent 或别的 scope。
        """
        agent_id = str(arguments.get("scopeId") or "").strip()
        if not agent_id:
            raise MemoryToolError(
                "MEMORY_SCOPE_ID_REQUIRED",
                "agent 作用域需要 scopeId（子智能体的 agentId 或角色名）",
            )
        service = self._memory_service()

        if action == "memory_search":
            query = str(arguments.get("query") or "").strip()
            if not query:
                raise MemoryToolError("MEMORY_QUERY_REQUIRED", "memory_search 需要 query")
            limit = int(arguments.get("limit") or 5)
            rows = await service.recall(user_id, query, top_k=max(limit * 4, 10))
            items: list[dict[str, Any]] = []
            for row in rows:
                entry = row.get("entry") if isinstance(row, dict) else None
                metadata = (entry or {}).get("metadata") if isinstance(entry, dict) else None
                if not isinstance(metadata, dict):
                    continue
                if metadata.get("scope") != "agent":
                    continue
                if str(metadata.get("agent") or "") != agent_id:
                    continue
                items.append(row)
                if len(items) >= limit:
                    break
            return action, {"items": items, "agentId": agent_id, "scope": "agent"}

        if action == "memory_write":
            content = str(arguments.get("content") or "").strip()
            if not content:
                raise MemoryToolError("MEMORY_CONTENT_REQUIRED", "memory_write 需要 content")
            metadata = {
                "kind": arguments.get("kind") or "fact",
                "scope": "agent",
                "agent": agent_id,
                "source": arguments.get("source"),
            }
            row = await service.save(
                user_id=user_id,
                content=content,
                layer="semantic",
                summary=arguments.get("summary"),
                importance_score=arguments.get("importance"),
                metadata=metadata,
            )
            return action, {"item": row, "agentId": agent_id, "scope": "agent"}

        if action == "memory_update":
            memory_id = str(arguments.get("memoryId") or "").strip()
            if not memory_id:
                raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_update 需要 memoryId")
            content, importance, metadata_patch = _semantic_update_fields(arguments)
            existing = await service.get_semantic(user_id, memory_id)
            meta = _memory_meta(existing) if existing else {}
            if (
                not existing
                or meta.get("scope") != "agent"
                or str(meta.get("agent") or "") != agent_id
            ):
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在、不属于这个智能体或不属于当前用户",
                    details={"memoryId": memory_id, "agentId": agent_id, "scope": "agent"},
                )
            if arguments.get("confirm") is not True:
                return action, _update_preview(
                    existing,
                    memory_id,
                    "agent",
                    {"content": content, "importance": importance, "metadataPatch": metadata_patch},
                    agentId=agent_id,
                )
            updated = await service.update_semantic(
                user_id,
                memory_id,
                content=content,
                importance_score=importance,
                metadata_patch=metadata_patch,
            )
            if not updated:
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在或不属于当前用户",
                    details={"memoryId": memory_id, "agentId": agent_id, "scope": "agent"},
                )
            return action, {
                "item": updated,
                "memoryId": memory_id,
                "scope": "agent",
                "agentId": agent_id,
            }

        memory_id = str(arguments.get("memoryId") or "").strip()
        if not memory_id:
            raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_forget 需要 memoryId")
        existing = await service.get_semantic(user_id, memory_id)
        meta = _memory_meta(existing) if existing else {}
        if (
            not existing
            or meta.get("scope") != "agent"
            or str(meta.get("agent") or "") != agent_id
        ):
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在、不属于这个智能体或不属于当前用户",
                details={"memoryId": memory_id, "agentId": agent_id, "scope": "agent"},
            )
        if arguments.get("confirm") is not True:
            return action, _forget_preview(existing, memory_id, "agent", agentId=agent_id)
        deleted = await service.delete_semantic(user_id, memory_id)
        if not deleted:
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在或不属于当前用户",
                details={"memoryId": memory_id, "agentId": agent_id},
            )
        return action, {"memoryId": memory_id, "status": "deleted", "agentId": agent_id}

    # ── 项目作用域：项目现场只读 + 当前用户的 project 记忆 ──

    async def _project_dispatch(
        self, action: str, arguments: dict[str, Any], *, user_id: str
    ) -> tuple[str, Any]:
        project = _resolve_project_path(arguments)
        project_key = str(project)
        service = self._memory_service()

        if action == "memory_search":
            query = str(arguments.get("query") or "").strip()
            if not query:
                raise MemoryToolError("MEMORY_QUERY_REQUIRED", "memory_search 需要 query")
            source = str(arguments.get("source") or "files").strip().lower()
            if source == "memory":
                rows = await service.recall(
                    user_id, query, top_k=max(int(arguments.get("limit") or 5) * 4, 10)
                )
                items: list[dict[str, Any]] = []
                for row in rows:
                    entry = row.get("entry") if isinstance(row, dict) else None
                    metadata = (entry or {}).get("metadata") if isinstance(entry, dict) else None
                    if not isinstance(metadata, dict):
                        continue
                    if metadata.get("scope") != "project":
                        continue
                    if str(metadata.get("project") or "") != project_key:
                        continue
                    items.append(row)
                    if len(items) >= int(arguments.get("limit") or 5):
                        break
                return action, {"items": items, "project": project_key, "source": "memory"}
            limit = max(1, min(int(arguments.get("limit") or 5), _PROJECT_SEARCH_MAX_RESULTS))
            hits = _project_search(project, query, limit)
            return action, {
                "items": hits,
                "project": project_key,
                "source": "files",
                "query": query,
            }

        if action == "memory_write":
            content = str(arguments.get("content") or "").strip()
            if not content:
                raise MemoryToolError("MEMORY_CONTENT_REQUIRED", "memory_write 需要 content")
            metadata = {
                "kind": arguments.get("kind") or "fact",
                "scope": "project",
                "project": project_key,
                "source": arguments.get("source"),
            }
            row = await service.save(
                user_id=user_id,
                content=content,
                layer="semantic",
                summary=arguments.get("summary"),
                importance_score=arguments.get("importance"),
                metadata=metadata,
            )
            return action, {"item": row, "project": project_key, "scope": "project"}

        if action == "memory_update":
            memory_id = str(arguments.get("memoryId") or "").strip()
            if not memory_id:
                raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_update 需要 memoryId")
            content, importance, metadata_patch = _semantic_update_fields(arguments)
            existing = await service.get_semantic(user_id, memory_id)
            meta = _memory_meta(existing) if existing else {}
            if (
                not existing
                or meta.get("scope") != "project"
                or str(meta.get("project") or "") != project_key
            ):
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在、不属于这个项目或不属于当前用户",
                    details={"memoryId": memory_id, "project": project_key, "scope": "project"},
                )
            if arguments.get("confirm") is not True:
                return action, _update_preview(
                    existing,
                    memory_id,
                    "project",
                    {"content": content, "importance": importance, "metadataPatch": metadata_patch},
                    project=project_key,
                )
            updated = await service.update_semantic(
                user_id,
                memory_id,
                content=content,
                importance_score=importance,
                metadata_patch=metadata_patch,
            )
            if not updated:
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在或不属于当前用户",
                    details={"memoryId": memory_id, "project": project_key, "scope": "project"},
                )
            return action, {
                "item": updated,
                "memoryId": memory_id,
                "project": project_key,
                "scope": "project",
            }

        memory_id = str(arguments.get("memoryId") or "").strip()
        if not memory_id:
            raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_forget 需要 memoryId")
        existing = await service.get_semantic(user_id, memory_id)
        meta = _memory_meta(existing) if existing else {}
        if (
            not existing
            or meta.get("scope") != "project"
            or str(meta.get("project") or "") != project_key
        ):
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在、不属于这个项目或不属于当前用户",
                details={"memoryId": memory_id, "project": project_key, "scope": "project"},
            )
        if arguments.get("confirm") is not True:
            return action, _forget_preview(existing, memory_id, "project", project=project_key)
        deleted = await service.delete_semantic(user_id, memory_id)
        if not deleted:
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在或不属于当前用户",
                details={"memoryId": memory_id, "project": project_key},
            )
        return action, {"memoryId": memory_id, "status": "deleted", "project": project_key}

    # ── 团队作用域：apps/api /api/team-memory（内部票 scope=team-memory） ──

    async def _team_dispatch(
        self, action: str, arguments: dict[str, Any], *, user_id: str
    ) -> tuple[str, Any]:
        scope_id = str(arguments.get("scopeId") or "").strip()
        if not scope_id:
            raise MemoryToolError(
                "MEMORY_SCOPE_ID_REQUIRED",
                "team 作用域需要 scopeId（团队 UUID 或共享 workspace key）",
            )

        if action == "memory_search":
            query = str(arguments.get("query") or "").strip()
            if not query:
                raise MemoryToolError("MEMORY_QUERY_REQUIRED", "memory_search 需要 query")
            kind = arguments.get("kind")
            if kind is not None and kind not in TEAM_KINDS:
                raise MemoryToolError(
                    "MEMORY_KIND_UNSUPPORTED",
                    f"团队记忆不支持 kind={kind!r}",
                    details={"allowedKinds": sorted(TEAM_KINDS)},
                )
            params: dict[str, Any] = {
                "scopeId": scope_id,
                "keyword": query,
                "limit": int(arguments.get("limit") or 5),
            }
            if kind:
                params["kind"] = kind
            body = await self._team_request("GET", "/api/team-memory", user_id=user_id, params=params)
            rows = body.get("data")
            if not isinstance(rows, list):
                raise MemoryToolError("MEMORY_UNAVAILABLE", "团队记忆响应缺少数组 data")
            return action, {"items": rows, "scopeId": scope_id}

        if action == "memory_write":
            content = str(arguments.get("content") or "").strip()
            if not content:
                raise MemoryToolError("MEMORY_CONTENT_REQUIRED", "memory_write 需要 content")
            kind = str(arguments.get("kind") or "decision")
            if kind not in TEAM_KINDS:
                raise MemoryToolError(
                    "MEMORY_KIND_UNSUPPORTED",
                    f"团队记忆不支持 kind={kind!r}",
                    details={"allowedKinds": sorted(TEAM_KINDS)},
                    suggestion="团队记忆只收 decision/convention/pitfall/fingerprint",
                )
            title = str(arguments.get("summary") or "").strip() or content[:120]
            tags = arguments.get("tags")
            if not isinstance(tags, list):
                tags = []
            payload = {
                "scopeId": scope_id,
                "kind": kind,
                "title": title[:300],
                "content": content,
                "tags": [str(tag)[:64] for tag in tags][:30],
            }
            body = await self._team_request(
                "POST", "/api/team-memory", user_id=user_id, json=payload
            )
            return action, {"item": body.get("data"), "scopeId": scope_id}

        if action == "memory_update":
            memory_id = str(arguments.get("memoryId") or "").strip()
            if not memory_id:
                raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_update 需要 memoryId")
            payload = _team_update_payload(arguments)
            existing_body = await self._team_request(
                "GET", f"/api/team-memory/{memory_id}", user_id=user_id
            )
            existing = existing_body.get("data")
            if not isinstance(existing, dict) or str(existing.get("scopeId") or "") != scope_id:
                raise MemoryToolError(
                    "MEMORY_NOT_FOUND",
                    "记忆不存在、不属于这个团队作用域或当前账号无权限",
                    details={"memoryId": memory_id, "scopeId": scope_id},
                )
            if arguments.get("confirm") is not True:
                return action, _update_preview(
                    existing, memory_id, "team", payload, scopeId=scope_id
                )
            body = await self._team_request(
                "PUT", f"/api/team-memory/{memory_id}", user_id=user_id, json=payload
            )
            return action, {"item": body.get("data"), "memoryId": memory_id, "scopeId": scope_id}

        memory_id = str(arguments.get("memoryId") or "").strip()
        if not memory_id:
            raise MemoryToolError("MEMORY_ID_REQUIRED", "memory_forget 需要 memoryId")
        existing_body = await self._team_request(
            "GET", f"/api/team-memory/{memory_id}", user_id=user_id
        )
        existing = existing_body.get("data")
        if not isinstance(existing, dict) or str(existing.get("scopeId") or "") != scope_id:
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                "记忆不存在、不属于这个团队作用域或当前账号无权限",
                details={"memoryId": memory_id, "scopeId": scope_id, "scope": "team"},
            )
        if arguments.get("confirm") is not True:
            return action, _forget_preview(existing, memory_id, "team", scopeId=scope_id)
        await self._team_request(
            "DELETE", f"/api/team-memory/{memory_id}", user_id=user_id
        )
        return action, {"memoryId": memory_id, "status": "deleted", "scopeId": scope_id}

    async def _team_request(
        self,
        method: str,
        path: str,
        *,
        user_id: str,
        params: dict[str, Any] | None = None,
        json: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        import httpx

        from ...core.internal_ticket import (
            InternalServiceCredentialError,
            internal_service_headers,
        )

        try:
            headers = internal_service_headers(
                user_id,
                "team-memory",
                legacy_token=_legacy_secret(),
            )
        except InternalServiceCredentialError as error:
            raise MemoryToolError(
                "MEMORY_UNAVAILABLE",
                f"内部服务凭据不可用: {error}",
                retryable=True,
            ) from error
        try:
            async with httpx.AsyncClient(timeout=15.0, transport=self._transport) as client:
                response = await client.request(
                    method,
                    f"{self._base_url}{path}",
                    headers=headers,
                    params=params,
                    json=json,
                )
        except httpx.HTTPError as error:
            raise MemoryToolError(
                "MEMORY_UNAVAILABLE",
                f"团队记忆请求失败: {error}",
                retryable=True,
            ) from error
        try:
            body = response.json()
        except ValueError as error:
            raise MemoryToolError(
                "MEMORY_UNAVAILABLE",
                f"团队记忆响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error
        if response.status_code == 404:
            raise MemoryToolError(
                "MEMORY_NOT_FOUND",
                str(body.get("message") or "团队记忆不存在或无权限"),
                details={"httpStatus": 404},
            )
        if response.status_code == 403:
            raise MemoryToolError(
                "MEMORY_SCOPE_FORBIDDEN",
                str(body.get("message") or "无权访问该团队作用域"),
                details={"httpStatus": 403},
            )
        if response.status_code >= 400 or body.get("code") != 0:
            raise MemoryToolError(
                str(body.get("errorCode") or "MEMORY_UNAVAILABLE"),
                str(body.get("message") or f"团队记忆请求失败 HTTP {response.status_code}"),
                retryable=response.status_code >= 500,
                details={"httpStatus": response.status_code},
            )
        if not isinstance(body, dict):
            raise MemoryToolError("MEMORY_UNAVAILABLE", "团队记忆响应不是对象")
        return body


master_memory_tool = MasterMemoryTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
