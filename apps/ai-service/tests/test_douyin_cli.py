# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""douyin_cli 服务的离线单测（不打网络、不依赖二进制）。

落地后放入 apps/ai-service/tests/，导入改为
`from app.services.douyin_cli import ...` 即可，用例本身不用改。
"""

from __future__ import annotations

import asyncio
import importlib.util
import sys
from pathlib import Path
from types import ModuleType

import pytest

_MODULE_PATH = Path(__file__).resolve().parents[1] / "app" / "services" / "douyin_cli.py"


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location("douyin_cli_under_test", _MODULE_PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    # dataclass 在处理 from __future__ import annotations 时要查 sys.modules，必须先注册。
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


cli = _load()


def test_stdout_with_qr_noise_still_parses() -> None:
    stdout = '{"ok":true,"data":{"status":"pending"}}\nQR image: C:\\tmp\\a.png\n████▄▄███\nOpen the QR image above to scan.'
    envelope = cli.extract_envelope(stdout)
    assert envelope["data"]["status"] == "pending"


def test_pretty_printed_json_with_qr_noise_still_parses() -> None:
    stdout = '提示\n{\n  "ok": true,\n  "data": {\n    "status": "pending"\n  }\n}\n████▄▄███'
    envelope = cli.extract_envelope(stdout)
    assert envelope["data"]["status"] == "pending"


def test_decimal_numbers_stay_numbers() -> None:
    envelope = cli.extract_envelope('{"ok":true,"data":{"score":3.14,"ratio":0.5}}')
    assert envelope["data"]["score"] == 3.14
    assert isinstance(envelope["data"]["score"], float)
    assert isinstance(envelope["data"]["ratio"], float)


def test_unparseable_output_raises() -> None:
    with pytest.raises(cli.DouyinCliError) as exc:
        cli.extract_envelope("not json at all")
    assert exc.value.code == "CLI_OUTPUT_UNPARSEABLE"


def test_big_item_id_is_not_truncated() -> None:
    envelope = cli.extract_envelope(
        '{"ok":true,"data":{"err_no":0,"data":{"ItemIds":[7712679091123621146]}}}'
    )
    assert envelope["data"]["data"]["ItemIds"][0] == 7712679091123621146


def test_payload_surfaces_business_error() -> None:
    envelope = {
        "ok": True,
        "data": {"err_no": 28001007, "err_msg": "查询失败", "log_id": "abc", "data": {}},
    }
    with pytest.raises(cli.DouyinCliError) as exc:
        cli._payload(envelope)
    assert exc.value.code == "DOUYIN_API_ERROR"
    assert exc.value.details["logid"] == "abc"


def test_payload_non_numeric_err_no_raises_cli_error() -> None:
    with pytest.raises(cli.DouyinCliError) as exc:
        cli._payload({"ok": True, "data": {"err_no": "oops", "err_msg": "坏返回"}})
    assert exc.value.code == "DOUYIN_API_ERROR"
    assert exc.value.details["err_no"] == "oops"


def test_normalize_item_reads_nested_shape() -> None:
    raw = {
        "ItemInfo": {
            "BaseInfo": {
                "Id": 7712679091123621146,
                "CreateTime": 1795748052,
                "Desc": "第一行\n第二行",
                "ItemTitle": "",
            },
            "VideoInfo": {"Cover": {"UrlList": ["https://cdn.example/cover.jpeg"]}},
            "StatisticsInfo": {
                "DiggCountI64": 12,
                "CommentCountI64": 3,
                "ShareCountI64": 1,
                "CollectCount": 2,
            },
            "ShareInfo": {"Url": "https://www.iesdouyin.com/share/video/1"},
        },
        "RelatedUserInfo": {"7712679091123621146": {"BaseInfo": {"Nickname": "测试号"}}},
    }
    video = cli.normalize_item(raw)
    assert video.item_id == "7712679091123621146"
    assert video.title == "第一行"
    assert video.create_time_ms == 1795748052000
    assert video.cover_url == "https://cdn.example/cover.jpeg"
    assert (video.digg, video.comment, video.share, video.collect) == (12, 3, 1, 2)
    assert video.author_nickname == "测试号"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [(0, 1), (1, 1), (50, 30), (10, 10), (None, 10), ("7", 7)],
)
def test_clamp_count(raw: object, expected: int) -> None:
    assert cli.clamp_count(raw) == expected


def test_write_command_is_blocked() -> None:
    with pytest.raises(cli.DouyinCliError) as exc:
        cli.assert_command_allowed("video.publish")
    assert exc.value.code == "E_WRITE_DISABLED"


def test_unknown_command_is_blocked() -> None:
    with pytest.raises(cli.DouyinCliError) as exc:
        cli.assert_command_allowed("search.keyword")
    assert exc.value.code == "E_COMMAND_NOT_ALLOWLISTED"


def test_read_commands_pass() -> None:
    for name in ("video.list", "video.text", "video.parse", "user.favorites"):
        cli.assert_command_allowed(name)


def test_read_quota_burst_and_refill() -> None:
    user_id = "py-quota-user"
    for _ in range(20):
        cli.consume_read_quota(user_id, now=1_000.0)
    with pytest.raises(cli.DouyinCliError) as exc:
        cli.consume_read_quota(user_id, now=1_000.0)
    assert exc.value.code == "RATE_LIMITED"
    assert exc.value.details["retry_after_seconds"] == 2
    cli.consume_read_quota(user_id, now=1_002.0)


def test_auth_dir_is_isolated_per_user(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IHUI_STORE_ROOT", str(tmp_path))
    monkeypatch.delenv("DOUYIN_OPEN_CLI_SHARED_USER_ID", raising=False)
    first = cli.resolve_auth_dir("user-a")
    second = cli.resolve_auth_dir("user-b")
    assert first and second
    assert first != second
    assert Path(first).is_dir()
    assert Path(first).parent == tmp_path / "douyin-cli-auth"


def test_shared_user_keeps_default_auth_store(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("IHUI_STORE_ROOT", str(tmp_path))
    monkeypatch.setenv("DOUYIN_OPEN_CLI_SHARED_USER_ID", "owner")
    assert cli.resolve_auth_dir("owner") is None
    assert cli.resolve_auth_dir("guest") == str(tmp_path / "douyin-cli-auth" / "guest")


def test_invalid_user_id_rejected() -> None:
    with pytest.raises(cli.DouyinCliError) as exc:
        cli.resolve_auth_dir("../escape")
    assert exc.value.code == "E_INVALID_USER"


def test_tool_requires_host_injected_user() -> None:
    from app.tools.douyin_cli_tools import read_douyin_account

    result = asyncio.run(read_douyin_account({"action": "status"}))
    assert result["ok"] is False
    assert result["errorCode"] == "MISSING_USER"


def test_tool_invalid_count_falls_back_to_default(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.tools import douyin_cli_tools

    captured: dict[str, object] = {}

    async def fake_list(
        count: int = 10, max_time_ms: int | None = None, user_id: str | None = None
    ) -> tuple[list[object], int | None, bool]:
        captured["count"] = count
        return [], None, False

    monkeypatch.setattr(douyin_cli_tools, "list_my_videos", fake_list)
    result = asyncio.run(
        douyin_cli_tools.read_douyin_account(
            {"action": "videos", "count": "abc", "__user_id": "u-1"}
        )
    )
    assert result["ok"] is True
    assert captured["count"] == 10


def test_tool_transcript_truncates_at_2000(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.tools import douyin_cli_tools

    async def fake_text(item_id: str, user_id: str | None = None) -> str:
        assert item_id == "1"
        return "字" * 2500

    monkeypatch.setattr(douyin_cli_tools, "get_video_text", fake_text)
    result = asyncio.run(
        douyin_cli_tools.read_douyin_account(
            {"action": "transcript", "itemId": "1", "__user_id": "u-1"}
        )
    )
    assert result["ok"] is True
    assert len(result["text"]) == 2000
    assert result["textLength"] == 2500
    assert result["truncated"] is True


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
