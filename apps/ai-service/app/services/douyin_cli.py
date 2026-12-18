# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""抖音开放 CLI 的只读数据源（落地副本，放入 apps/ai-service/app/services/）。

定位：不是发布适配器，也不是账号池成员。只服务"当前 IHUI 用户本人登录的抖音号"，
提供官方作品列表、官方高精度文本、官方收藏列表三项只读能力。

登录态按 IHUI 用户隔离：每个 user_id 使用独立的 DOUYIN_OPEN_CLI_AUTH_DIR；
DOUYIN_OPEN_CLI_SHARED_USER_ID 指定的迁移用户沿用 CLI 默认存储。

边界（代码级强制）：
- 只允许 video list / video text / user favorites 三条命令，写动词一律拒绝；
- 不读取、不记录 token 与密钥，只透传 CLI 的登录状态；
- 子进程一律 windowsHide，禁止弹控制台（AGENTS.md §16）。

依赖：官方二进制 `douyin-open-cli`，安装位 `%LOCALAPPDATA%\\douyin-open-cli\\bin`。
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import os
import re
import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Final

_ALLOWED_COMMANDS: Final[frozenset[str]] = frozenset(
    {"video.list", "video.text", "video.parse", "user.favorites"}
)
_WRITE_MARKERS: Final[tuple[str, ...]] = (
    "publish",
    "comment",
    "reply",
    "like",
    "follow",
    "message",
    "dm",
    "create",
    "update",
    "delete",
)
_MAX_COUNT: Final[int] = 30
_USER_ID_PATTERN: Final[re.Pattern[str]] = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_READ_QUOTA_CAPACITY: Final[int] = 20
_READ_QUOTA_REFILL_PER_SEC: Final[float] = 0.5
_read_quota_state: dict[str, tuple[float, float]] = {}


def _auth_root() -> Path:
    store_root = os.environ.get("IHUI_STORE_ROOT", "").strip()
    base = Path(store_root).expanduser().resolve() if store_root else Path.home() / ".ihui"
    return base / "douyin-cli-auth"


def resolve_auth_dir(user_id: str | None, create: bool = True) -> str | None:
    """当前用户应使用的 CLI 凭据目录；None 表示沿用 CLI 默认存储。

    未传 user_id 时返回 None，保留给离线诊断脚本；AI 工具层强制要求注入身份。
    create=False 用于只读查询：目录不存在时 CLI 会返回 missing，不必落空目录。
    """
    if not user_id:
        return None
    uid = user_id.strip()
    if not _USER_ID_PATTERN.fullmatch(uid):
        raise DouyinCliError("E_INVALID_USER", "用户 ID 非法，无法定位抖音登录态")
    shared = os.environ.get("DOUYIN_OPEN_CLI_SHARED_USER_ID", "").strip()
    if shared and shared == uid:
        return None
    target = _auth_root() / uid
    if create:
        target.mkdir(parents=True, exist_ok=True, mode=0o700)
        if os.name != "nt":
            # mkdir 的 mode 只对新建目录生效；已存在目录可能沿用旧权限，显式收紧。
            with contextlib.suppress(OSError):
                target.chmod(0o700)
    return str(target)


class DouyinCliError(RuntimeError):
    """CLI 调用失败。code 供上层做分支，message 面向人。"""

    def __init__(self, code: str, message: str, **details: Any) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.details: dict[str, Any] = details


@dataclass(frozen=True)
class DouyinAuthStatus:
    logged_in: bool
    credential_status: str
    expires_at: str | None
    open_id: str | None
    missing_scopes: tuple[str, ...]


@dataclass(frozen=True)
class DouyinVideo:
    item_id: str
    title: str
    desc: str
    create_time_ms: int | None
    cover_url: str | None
    digg: int
    comment: int
    share: int
    collect: int
    author_nickname: str | None
    share_url: str | None


def resolve_cli_bin() -> str:
    """按显式环境变量 → 官方安装位 → PATH 解析可执行文件。"""
    explicit = os.environ.get("DOUYIN_OPEN_CLI_BIN")
    if explicit and Path(explicit).is_file():
        return explicit

    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        installed = Path(local_app_data) / "douyin-open-cli" / "bin" / "douyin-open-cli.exe"
        if installed.is_file():
            return str(installed)

    found = shutil.which("douyin-open-cli")
    if found:
        return found
    raise DouyinCliError("CLI_NOT_FOUND", "未找到 douyin-open-cli，请先按官方指南安装")


def assert_command_allowed(name: str) -> None:
    """白名单 + 写动词双闸，供工具层在派发前调用。"""
    lowered = name.lower()
    if any(marker in lowered for marker in _WRITE_MARKERS):
        raise DouyinCliError("E_WRITE_DISABLED", f"写操作 {name} 在只读阶段被禁用")
    if name not in _ALLOWED_COMMANDS:
        raise DouyinCliError("E_COMMAND_NOT_ALLOWLISTED", f"命令 {name} 不在只读白名单内")


def consume_read_quota(user_id: str, now: float | None = None) -> None:
    """按用户扣一次只读额度；与 Node API 同口径 20 突发 / 0.5 次/秒。

    AI 工具也是独立进程，不能只靠 API 限流。这里同步扣减（无 await），
    在单事件循环里不会被协程切换打断；超限直接抛 RATE_LIMITED。
    """
    if os.environ.get("DOUYIN_CLI_RATE_LIMIT_DISABLED") == "1":
        return
    stamp = time.monotonic() if now is None else now
    tokens, updated_at = _read_quota_state.get(user_id, (float(_READ_QUOTA_CAPACITY), stamp))
    tokens = min(
        float(_READ_QUOTA_CAPACITY),
        tokens + max(0.0, stamp - updated_at) * _READ_QUOTA_REFILL_PER_SEC,
    )
    if tokens < 1:
        _read_quota_state[user_id] = (tokens, stamp)
        retry_after = max(1, int((1 - tokens) / _READ_QUOTA_REFILL_PER_SEC + 0.999))
        raise DouyinCliError(
            "RATE_LIMITED",
            "抖音读取太频繁，请稍后再试",
            retry_after_seconds=retry_after,
        )
    _read_quota_state[user_id] = (tokens - 1, stamp)


def extract_envelope(stdout: str) -> dict[str, Any]:
    """CLI 的 stdout 会在 JSON 后追加二维码与提示行，必须逐行找 JSON。

    同时兼容美化输出（JSON 跨多行）：按 ``{`` 起点用 raw_decode 扫描，
    直到解析出一个 dict。此前的逐行解析遇到多行 JSON 会整段丢失。
    """
    text = stdout.strip()
    if not text:
        raise DouyinCliError("CLI_OUTPUT_EMPTY", "CLI 无输出")
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass
    for line in text.splitlines():
        candidate = line.strip()
        if not candidate.startswith("{"):
            continue
        try:
            parsed = json.loads(candidate)
        except json.JSONDecodeError:
            continue
        if isinstance(parsed, dict):
            return parsed

    decoder = json.JSONDecoder()
    index = text.find("{")
    while index != -1:
        try:
            parsed, _end = decoder.raw_decode(text[index:])
        except json.JSONDecodeError:
            parsed = None
        if isinstance(parsed, dict):
            return parsed
        index = text.find("{", index + 1)
    raise DouyinCliError("CLI_OUTPUT_UNPARSEABLE", "CLI 输出不是可识别的 JSON", tail=text[-400:])


async def _run_cli(
    args: list[str],
    timeout_s: float = 30.0,
    user_id: str | None = None,
    create_auth_dir: bool = False,
) -> dict[str, Any]:
    binary = resolve_cli_bin()
    env = {**os.environ, "METRICS_LOG_LEVEL": os.environ.get("METRICS_LOG_LEVEL", "none")}
    auth_dir = resolve_auth_dir(user_id, create=create_auth_dir)
    if auth_dir:
        env["DOUYIN_OPEN_CLI_AUTH_DIR"] = auth_dir
    try:
        proc = await asyncio.create_subprocess_exec(
            binary,
            *args,
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            env=env,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0,
        )
    except OSError as exc:
        raise DouyinCliError("CLI_SPAWN_FAILED", f"无法启动 CLI：{exc}") from exc

    try:
        stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout_s)
    except TimeoutError as exc:
        proc.kill()
        # 必须回收子进程，否则长驻服务里会留下僵尸进程与未关闭的管道。
        with contextlib.suppress(ProcessLookupError):
            await proc.wait()
        raise DouyinCliError("CLI_TIMEOUT", "CLI 调用超时", timeout_s=timeout_s) from exc

    stdout = stdout_b.decode("utf-8", errors="replace")
    stderr = stderr_b.decode("utf-8", errors="replace")
    try:
        envelope = extract_envelope(stdout)
    except DouyinCliError as exc:
        # 排障时 stderr 与退出码比 stdout 尾部更有用，统一挂到错误详情上。
        exc.details.setdefault("exit_code", proc.returncode)
        if stderr.strip():
            exc.details.setdefault("stderr_tail", stderr[-400:])
        raise
    if envelope.get("ok") is False or envelope.get("error"):
        error = envelope.get("error") or {}
        raise DouyinCliError(
            str(error.get("code") or "CLI_BUSINESS_ERROR"),
            str(error.get("message") or "抖音接口返回失败"),
            logid=error.get("logid"),
            data=envelope.get("data"),
        )
    return envelope


def _payload(envelope: dict[str, Any]) -> dict[str, Any]:
    """剥掉 {err_no,err_msg,log_id,data} 这层接口元信息，err_no 非 0 抛错。"""
    outer = envelope.get("data") or {}
    err_no = outer.get("err_no")
    if err_no is not None:
        try:
            err_no_value = int(err_no)
        except (TypeError, ValueError) as exc:
            raise DouyinCliError(
                "DOUYIN_API_ERROR",
                f"抖音接口返回无法解析的 err_no: {err_no!r}",
                err_no=str(err_no),
                logid=outer.get("log_id"),
            ) from exc
        if err_no_value != 0:
            raise DouyinCliError(
                "DOUYIN_API_ERROR",
                str(outer.get("err_msg") or "抖音接口返回业务错误"),
                err_no=err_no,
                logid=outer.get("log_id"),
            )
    inner = outer.get("data") or {}
    return inner if isinstance(inner, dict) else {}


def _cover_url(cover: Any) -> str | None:
    if not isinstance(cover, dict):
        return None
    urls = cover.get("UrlList")
    if isinstance(urls, list) and urls:
        first = urls[0]
        return first if isinstance(first, str) else None
    if isinstance(urls, str) and urls:
        return urls
    uri = cover.get("Uri")
    return uri if isinstance(uri, str) else None


def _as_int(value: Any) -> int:
    try:
        return max(0, int(value or 0))
    except (TypeError, ValueError):
        return 0


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _as_str(value: Any) -> str:
    return value if isinstance(value, str) else ""


def normalize_item(raw: dict[str, Any]) -> DouyinVideo:
    info = _as_dict(raw.get("ItemInfo")) or raw
    base = _as_dict(info.get("BaseInfo"))
    stats = _as_dict(info.get("StatisticsInfo"))
    video_info = _as_dict(info.get("VideoInfo"))
    share_info = _as_dict(info.get("ShareInfo"))

    nickname: str | None = None
    author_map = _as_dict(raw.get("RelatedUserInfo"))
    if author_map:
        first_author = _as_dict(next(iter(author_map.values()), None))
        author_base = _as_dict(first_author.get("BaseInfo"))
        raw_nickname = author_base.get("Nickname")
        nickname = raw_nickname if isinstance(raw_nickname, str) else None

    item_id = base.get("Id")
    create_time = base.get("CreateTime")
    desc = _as_str(base.get("Desc"))
    title = _as_str(base.get("ItemTitle"))
    share_url = share_info.get("Url")
    return DouyinVideo(
        item_id=str(item_id) if item_id is not None else "",
        title=title or (desc.splitlines()[0] if desc else ""),
        desc=desc,
        create_time_ms=_as_int(create_time) * 1000 if create_time else None,
        cover_url=_cover_url(video_info.get("Cover")),
        digg=_as_int(stats.get("DiggCountI64") or stats.get("DiggCount")),
        comment=_as_int(stats.get("CommentCountI64") or stats.get("CommentCount")),
        share=_as_int(stats.get("ShareCountI64") or stats.get("ShareCount")),
        collect=_as_int(stats.get("CollectCount")),
        author_nickname=nickname,
        share_url=share_url if isinstance(share_url, str) else None,
    )


def clamp_count(value: Any, default: int = 10) -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        parsed = default
    return max(1, min(_MAX_COUNT, parsed))


async def get_auth_status(user_id: str | None = None) -> DouyinAuthStatus:
    envelope = await _run_cli(["auth", "status"], timeout_s=20.0, user_id=user_id)
    data = envelope.get("data") or {}
    scopes = data.get("missing_scopes")
    return DouyinAuthStatus(
        logged_in=bool(data.get("logged_in")),
        credential_status=str(data.get("credential_status") or "unknown"),
        expires_at=data.get("expires_at") if isinstance(data.get("expires_at"), str) else None,
        open_id=data.get("open_id") if isinstance(data.get("open_id"), str) else None,
        missing_scopes=tuple(str(s) for s in scopes) if isinstance(scopes, list) else (),
    )


async def list_my_videos(
    count: int = 10, max_time_ms: int | None = None, user_id: str | None = None
) -> tuple[list[DouyinVideo], int | None, bool]:
    """返回 (作品列表, 下一页游标, 是否还有更多)。MaxTime 为毫秒、开区间。"""
    assert_command_allowed("video.list")
    if user_id:
        consume_read_quota(user_id)
    body: dict[str, Any] = {"Count": clamp_count(count)}
    body["MaxTime"] = max_time_ms if max_time_ms else _now_ms()
    envelope = await _run_cli(
        ["video", "list", "--data", json.dumps(body, ensure_ascii=False)], user_id=user_id
    )
    payload = _payload(envelope)
    raw_items = payload.get("AwemeList")
    items = (
        [normalize_item(item) for item in raw_items if isinstance(item, dict)]
        if isinstance(raw_items, list)
        else []
    )
    cursor = payload.get("Cursor")
    return items, int(cursor) if isinstance(cursor, int) else None, bool(payload.get("HasMore"))


async def get_video_text(item_id: str, user_id: str | None = None) -> str:
    """官方高精度文本。空字符串表示该作品没有可提取文本，不是错误。"""
    assert_command_allowed("video.text")
    if not isinstance(item_id, str) or not item_id.strip():
        raise DouyinCliError("E_INVALID_ARGUMENT", "item_id 不能为空")
    if user_id:
        consume_read_quota(user_id)
    envelope = await _run_cli(
        ["video", "text", "--data", json.dumps({"item_id": item_id.strip()})], user_id=user_id
    )
    payload = _payload(envelope)
    text = payload.get("high_quality_text")
    return text if isinstance(text, str) else ""


async def list_my_favorites(
    count: int = 10, max_time_us: int | None = None, user_id: str | None = None
) -> tuple[list[DouyinVideo], int | None, bool]:
    """收藏列表。注意：MaxTime 单位是微秒，且为闭区间。"""
    assert_command_allowed("user.favorites")
    if user_id:
        consume_read_quota(user_id)
    body: dict[str, Any] = {"Count": clamp_count(count)}
    body["MaxTime"] = max_time_us if max_time_us else _now_ms() * 1000
    envelope = await _run_cli(
        ["user", "favorites", "--data", json.dumps(body, ensure_ascii=False)], user_id=user_id
    )
    payload = _payload(envelope)
    raw_items = payload.get("Items")
    items = (
        [normalize_item(item) for item in raw_items if isinstance(item, dict)]
        if isinstance(raw_items, list)
        else []
    )
    cursor = payload.get("Cursor")
    return items, int(cursor) if isinstance(cursor, int) else None, bool(payload.get("HasMore"))


def _now_ms() -> int:
    return int(time.time() * 1000)


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
