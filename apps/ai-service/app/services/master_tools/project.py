# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `project_ops` 工具（2026-12-27）。

项目自开发、自维护、自部署统一入口：查看代码仓库/远端同步/工作区改动、最近提交、
当前部署窗口与结果、生产守护检查与本地服务健康；读取最近部署日志；在用户明确确认后
写入现有部署循环的触发标记，由既有自动部署流程完成构建、切流与服务重启。

本工具不新造第二套部署或构建逻辑：只读取既有部署/守护状态文件与日志，触发动作复用
`deploy/win/.deploy-now.request` 这一官方入口；代码读写、命令执行、测试与 git 仍走
`tool_pack` 的 code 包，一人公司十部门走 `company_ops`。
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx

TOOL_NAME = "project_ops"

ACTION_VALUES = ["status", "health", "deploy_logs", "deploy"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ACTION_VALUES,
            "description": "动作名：status 项目与部署总览；health 服务健康；deploy_logs 部署日志；deploy 触发自动部署",
        },
        "confirm": {
            "type": "boolean",
            "description": "deploy 必填：必须用户明确确认后才传 true，未确认不得触发部署",
        },
        "reason": {
            "type": "string",
            "maxLength": 200,
            "description": "deploy 必填：本次部署原因/改动摘要（≤200 字）",
        },
        "lines": {
            "type": "integer",
            "minimum": 1,
            "maximum": 200,
            "default": 40,
            "description": "deploy_logs 返回的最近日志行数（默认 40，最多 200）",
        },
        "keyword": {
            "type": "string",
            "maxLength": 100,
            "description": "deploy_logs 可选关键词筛选（不区分大小写）",
        },
    },
}

DESCRIPTION = (
    "项目自开发、自维护、自部署统一入口。status：查看当前分支/提交、与远端主线是否同步、"
    "未提交改动数量与样例、最近提交、当前/最近部署窗口与结果、守护检查摘要、待处理部署请求和本地服务健康；"
    "health：只做生产守护检查与本地服务健康探测；deploy_logs：读取自动部署日志尾部，可按关键词筛选（默认过滤心跳）；"
    "deploy：触发现有自动部署循环（仅管理员，必须用户明确确认后传 confirm=true 并填写 reason，不能绕过用户确认）。"
    "代码阅读、修改、测试、构建与 git 操作走 tool_pack 的 code 包；全站后端接口经 tool_pack 搜索 api_endpoints_search/"
    "api_endpoint_call 调用，AI 服务接口经 ais_endpoints_search/ais_endpoint_call 调用；一人公司十部门走 company_ops。"
)

_BEIJING_TZ = timezone(timedelta(hours=8))
_DEPLOY_LOG_TAIL_BYTES = 262_144
_MAX_LOG_LINE_CHARS = 500


def _fail(code: str, message: str) -> dict[str, Any]:
    return {"ok": False, "tool": TOOL_NAME, "error": {"code": code, "message": message}}


def _default_root() -> Path:
    raw = os.environ.get("IHUI_PROD_ROOT", "").strip()
    if raw:
        candidate = Path(raw)
        if candidate.exists():
            return candidate.resolve()
    # project.py -> master_tools -> services -> app -> ai-service -> apps -> 仓库根
    return Path(__file__).resolve().parents[5]


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        raw = path.read_text(encoding="utf-8")
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else None
    except (OSError, ValueError):
        return None


def _tail_bytes(path: Path, max_bytes: int) -> str:
    try:
        size = path.stat().st_size
        with path.open("rb") as fh:
            if size > max_bytes:
                fh.seek(size - max_bytes)
            data = fh.read()
    except OSError:
        return ""
    text = data.decode("utf-8", errors="replace")
    if size > max_bytes:
        newline = text.find("\n")
        if newline >= 0:
            text = text[newline + 1 :]
    return text


def _truncate_line(line: str) -> str:
    return line if len(line) <= _MAX_LOG_LINE_CHARS else line[: _MAX_LOG_LINE_CHARS - 1] + "…"


class ProjectOpsTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA

    def __init__(
        self,
        *,
        root: str | Path | None = None,
        state_dir: str | Path | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._root = Path(root).resolve() if root else _default_root()
        self._state_dir = Path(state_dir).resolve() if state_dir else None
        self._transport = transport

    @property
    def _deploy_dir(self) -> Path:
        return self._root / "deploy" / "win"

    def _state_dirs(self) -> list[Path]:
        candidates: list[Path] = []
        if self._state_dir:
            candidates.append(self._state_dir)
        env_state = os.environ.get("IHUI_STATE_DIR", "").strip()
        if env_state:
            candidates.append(Path(env_state))
        candidates.append(self._root.parent / "state")
        candidates.append(self._deploy_dir)
        out: list[Path] = []
        seen: set[str] = set()
        for path in candidates:
            key = str(path)
            if key not in seen:
                seen.add(key)
                out.append(path)
        return out

    def _first_existing_json(self, filename: str) -> dict[str, Any] | None:
        for directory in self._state_dirs():
            data = _read_json(directory / filename)
            if data is not None:
                return data
        return None

    def _git(self, *args: str) -> str | None:
        git = shutil.which("git")
        if not git:
            for candidate in (
                r"C:\Program Files\Git\cmd\git.exe",
                r"C:\Program Files\Git\bin\git.exe",
            ):
                if Path(candidate).is_file():
                    git = candidate
                    break
        if not git:
            return None
        kwargs: dict[str, Any] = {}
        if sys.platform == "win32":
            kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        # 2027-01-02：超大脏工作树下 git status 可能长时间卡住；统一走免可选锁 + 短超时，
        # 超时由调用方按「未判定」呈现，绝不把没扫到当成 0 个未提交改动。
        timeout = 2.0 if args[:1] == ("status",) else 2.5
        try:
            proc = subprocess.run(
                [git, "--no-optional-locks", "-C", str(self._root), *args],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
                check=False,
                **kwargs,
            )
        except (OSError, subprocess.SubprocessError):
            return None
        if proc.returncode != 0:
            return None
        return (proc.stdout or "").strip()

    def _repo_info(self) -> dict[str, Any]:
        head = self._git("rev-parse", "HEAD")
        if not head:
            return {
                "available": False,
                "root": str(self._root),
                "note": "读取代码仓库状态失败，请确认部署目录与 git 可用",
            }
        branch = self._git("rev-parse", "--abbrev-ref", "HEAD") or ""
        origin_main = self._git("rev-parse", "origin/main")
        subject = self._git("log", "-1", "--format=%s", head) or ""
        status_raw = self._git("status", "--porcelain=v1", "-uno")
        dirty_available = status_raw is not None
        dirty_lines = (
            [line for line in status_raw.splitlines() if line.strip()]
            if dirty_available
            else []
        )
        recent_raw = self._git("log", "-5", "--format=%h %s", head) or ""
        ahead = behind = None
        if origin_main:
            counts = self._git("rev-list", "--left-right", "--count", f"{head}...{origin_main}")
            if counts:
                parts = counts.split()
                if len(parts) == 2 and all(part.isdigit() for part in parts):
                    ahead, behind = int(parts[0]), int(parts[1])
        info: dict[str, Any] = {
            "available": True,
            "root": str(self._root),
            "branch": branch,
            "head": head,
            "headShort": head[:12],
            "headSubject": subject,
            "originMain": origin_main or "",
            "originMainShort": (origin_main or "")[:12],
            "inSyncWithOriginMain": bool(origin_main and head == origin_main),
            "aheadOfOriginMain": ahead,
            "behindOriginMain": behind,
            "dirtyAvailable": dirty_available,
            "dirtyCount": len(dirty_lines) if dirty_available else None,
            "dirtySample": dirty_lines[:8],
            "recentCommits": [line for line in recent_raw.splitlines() if line.strip()][:5],
        }
        if not dirty_available:
            info["note"] = "工作区改动统计超时或读取失败，已跳过脏文件扫描（不影响分支、提交与健康信息）"
        return info

    def _deploy_log_lines(self, *, lines: int, keyword: str = "") -> dict[str, Any]:
        log_path = self._deploy_dir / "deploy-loop.log"
        text = _tail_bytes(log_path, _DEPLOY_LOG_TAIL_BYTES)
        raw_lines = [line.rstrip("\r") for line in text.splitlines() if line.strip()]
        needle = keyword.strip().lower()
        filtered = []
        for line in raw_lines:
            if not needle and "[loop] 心跳" in line:
                continue
            if needle and needle not in line.lower():
                continue
            filtered.append(_truncate_line(line))
        selected = filtered[-lines:]
        return {
            "available": bool(raw_lines),
            "lines": selected,
            "count": len(selected),
            "totalScanned": len(raw_lines),
            "filteredByKeyword": bool(needle),
            "note": "" if raw_lines else "未找到自动部署日志，可能尚未运行过部署循环",
        }

    def _deploy_info(self) -> dict[str, Any]:
        window = self._first_existing_json("ihui-deploy-window.json")
        pending = _read_json(self._deploy_dir / ".deploy-now.request")
        log = self._deploy_log_lines(lines=6)
        return {
            "window": window,
            "pendingRequest": pending,
            "recentEvents": log["lines"],
            "logAvailable": log["available"],
        }

    @staticmethod
    def _guard_summary(guard: dict[str, Any] | None) -> dict[str, Any] | None:
        if not isinstance(guard, dict):
            return None
        summary = guard.get("summary") if isinstance(guard.get("summary"), dict) else {}
        problems = guard.get("problems") if isinstance(guard.get("problems"), list) else []
        checks = guard.get("checks") if isinstance(guard.get("checks"), list) else []
        updated_raw = str(guard.get("updatedAt") or guard.get("lastCheckAt") or "").strip()
        stale = True
        try:
            stamp = datetime.fromisoformat(updated_raw.replace("Z", "+00:00"))
            if stamp.tzinfo is None:
                stamp = stamp.replace(tzinfo=_BEIJING_TZ)
            age_seconds = (datetime.now(timezone.utc) - stamp.astimezone(timezone.utc)).total_seconds()
            stale = age_seconds > 600 or age_seconds < -300
        except Exception:  # noqa: BLE001 -- 时间读不出按过期处理，避免拿旧故障当现况
            stale = True
        # 2027-01-02：计划任务丢失后 production-guard.json 可能停更；旧文件里的
        # “生产实例未响应”等结论不能当现况证据，过期时明确标 stale 且不输出旧故障项。
        if stale:
            return {
                "updatedAt": updated_raw,
                "phase": "stale",
                "stale": True,
                "note": "生产守卫状态超过 10 分钟未刷新，旧故障项不作为当前健康证据；请以实时服务探测为准",
                "summary": summary,
                "problems": [],
                "failedChecks": [],
            }
        return {
            "updatedAt": updated_raw,
            "phase": guard.get("phase"),
            "summary": summary,
            "problems": [
                {"text": item.get("text"), "level": item.get("level")}
                for item in problems
                if isinstance(item, dict)
            ][:10],
            "failedChecks": [
                {
                    "name": item.get("name"),
                    "key": item.get("key"),
                    "status": item.get("status"),
                    "detail": item.get("detail"),
                }
                for item in checks
                if isinstance(item, dict) and item.get("status") == "fail"
            ][:10],
        }

    @staticmethod
    def _health_urls() -> list[tuple[str, str]]:
        api_base = (
            os.environ.get("API_INTERNAL_BASE_URL", "").strip()
            or "http://127.0.0.1:8802"
        ).rstrip("/")
        # 2027-01-01：AI 服务默认端口是 8803（uvicorn 启动参数与 config.Settings.port），
        # 此前误写成 8813（本地临时 Web 控制台端口）导致 health 恒报「智能服务」连接失败。
        return [
            ("接口服务", f"{api_base}/api/health"),
            (
                "智能服务",
                os.environ.get("PROJECT_OPS_AI_HEALTH_URL", "").strip()
                or "http://127.0.0.1:8803/health",
            ),
            (
                "网页服务",
                os.environ.get("PROJECT_OPS_WEB_HEALTH_URL", "").strip()
                or "http://127.0.0.1:8801/robots.txt",
            ),
        ]

    async def _probe(self, client: httpx.AsyncClient, name: str, url: str) -> dict[str, Any]:
        try:
            response = await client.get(url)
            return {
                "name": name,
                "ok": 200 <= response.status_code < 400,
                "status": response.status_code,
            }
        except Exception as exc:  # noqa: BLE001 - 健康检查失败必须回结构化结果
            return {
                "name": name,
                "ok": False,
                "status": 0,
                "error": str(exc)[:200],
            }

    async def _health_info(self) -> dict[str, Any]:
        guard = self._first_existing_json("production-guard.json")
        async with httpx.AsyncClient(
            timeout=3.0,
            follow_redirects=False,
            transport=self._transport,
        ) as client:
            services = await asyncio.gather(
                *(self._probe(client, name, url) for name, url in self._health_urls())
            )
        return {
            "guard": self._guard_summary(guard),
            "services": list(services),
            "allServicesOk": all(item["ok"] for item in services),
        }

    def _deploy_request(self, *, reason: str) -> dict[str, Any]:
        deploy_dir = self._deploy_dir
        if not deploy_dir.is_dir():
            return _fail("PROJECT_OPS_DEPLOY_UNAVAILABLE", "找不到自动部署目录，当前环境不支持触发部署")
        head = self._git("rev-parse", "HEAD") or ""
        status_raw = self._git("status", "--porcelain=v1", "-uno")
        dirty_count = (
            len([line for line in status_raw.splitlines() if line.strip()])
            if status_raw is not None
            else None
        )
        current = self._first_existing_json("ihui-deploy-window.json") or {}
        phase = str(current.get("phase") or "").strip().lower()
        result = str(current.get("result") or "").strip().lower()
        in_progress = bool(phase and not result and phase not in {"idle", "done", "closed"})
        requested_at = datetime.now(_BEIJING_TZ).isoformat(timespec="milliseconds")
        payload: dict[str, Any] = {
            "requestedAt": requested_at,
            "reason": reason,
            "source": "master-project-ops",
        }
        if head:
            payload["sha"] = head
        request_path = deploy_dir / ".deploy-now.request"
        temp_path = deploy_dir / f".deploy-now.request.tmp-{os.getpid()}"
        try:
            temp_path.write_text(
                json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
            os.replace(temp_path, request_path)
        except OSError as exc:
            try:
                temp_path.unlink(missing_ok=True)
            except OSError:
                pass
            return _fail("PROJECT_OPS_DEPLOY_WRITE_FAILED", f"写入部署触发标记失败: {exc}")
        warnings: list[str] = []
        if dirty_count is None:
            warnings.append("工作区改动统计超时，未能确认工作区是否干净；部署前的合并可能被未提交改动阻塞")
        elif dirty_count:
            warnings.append(f"工作区有 {dirty_count} 个未提交改动，部署前的强推合并可能被阻塞")
        return {
            "ok": True,
            "tool": TOOL_NAME,
            "action": "deploy",
            "requested": True,
            "requestedAt": requested_at,
            "reason": reason,
            "head": head,
            "deployInProgress": in_progress,
            "currentPhase": phase,
            "currentHead": current.get("head"),
            "warnings": warnings,
            "note": "已写入自动部署触发标记；部署循环会自动构建、预热、切流并在需要时重启服务，稍后用 status 或 deploy_logs 查看结果。",
        }

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str = "",
        user_role: int = 0,
    ) -> dict[str, Any]:
        del user_id  # 身份已由上层校验；本工具不保存调用者标识
        action = str(arguments.get("action") or "").strip()
        if action not in ACTION_VALUES:
            return _fail(
                "PROJECT_OPS_ACTION_INVALID",
                f"未知动作: {action!r}，可用动作: {', '.join(ACTION_VALUES)}",
            )
        if action == "deploy":
            if int(user_role or 0) < 1:
                return _fail("PROJECT_OPS_ADMIN_REQUIRED", "触发部署需要管理员权限")
            if arguments.get("confirm") is not True:
                return _fail(
                    "PROJECT_OPS_CONFIRM_REQUIRED",
                    "触发部署前必须向用户说明并取得明确确认；确认后再传 confirm=true",
                )
            reason = str(arguments.get("reason") or "").strip()
            if len(reason) < 2:
                return _fail(
                    "PROJECT_OPS_REASON_REQUIRED",
                    "触发部署必须填写 reason（本次部署原因或改动摘要，至少 2 个字）",
                )
            return self._deploy_request(reason=reason[:200])

        if action == "deploy_logs":
            raw_lines = arguments.get("lines", 40)
            try:
                count = max(1, min(200, int(raw_lines)))
            except (TypeError, ValueError):
                count = 40
            keyword = str(arguments.get("keyword") or "").strip()[:100]
            data = self._deploy_log_lines(lines=count, keyword=keyword)
            return {"ok": True, "tool": TOOL_NAME, "action": "deploy_logs", **data}

        try:
            if action == "health":
                return {"ok": True, "tool": TOOL_NAME, "action": "health", **(await self._health_info())}
            # 2027-01-02：仓库读取（可能含大工作区 git 扫描）与三项健康探测并发执行；
            # 仓库读取放线程池，避免同步 subprocess 阻塞事件循环，整单耗时取两者较慢值而非相加。
            repo, deploy, health = await asyncio.gather(
                asyncio.to_thread(self._repo_info),
                asyncio.to_thread(self._deploy_info),
                self._health_info(),
            )
        except Exception as exc:  # noqa: BLE001 - 总管工具必须回结构化错误
            return _fail("PROJECT_OPS_STATUS_FAILED", f"读取项目状态失败: {str(exc)[:300]}")
        return {
            "ok": True,
            "tool": TOOL_NAME,
            "action": "status",
            "repo": repo,
            "deploy": deploy,
            "health": health,
        }


project_ops_tool = ProjectOpsTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
