# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""mcp_server.py 覆盖率补强测试(2026-07-26 立)。

补强 test_mcp_server.py 未覆盖的 mcp_server.py 关键路径:
- _tool_agent_control(完全未测试):fail-closed 密钥校验 + httpx 转发 + 超时/异常分支
- _tool_screenshot_url(MCP 入口未测试):参数校验 + take_screenshot 转发 + 异常降级
- _tool_file_edit(test_mcp_server.py 未覆盖):INVALID_ARGUMENT / PATH_NOT_ALLOWED /
  NOT_FOUND / AMBIGUOUS_MATCH / replace_all / happy_path(含 .bak 副作用)
- SamplingHandler(完全未测试):5 层护栏(rate_limit / model_whitelist / max_tool_rounds /
  timeout / audit_log)+ 默认配置
- MCPServer Sampling API(完全未测试):list_sampling_capabilities / call_sampling 委托 /
  read_resource("sampling://handler")

每个测试断言 3 维度:返回值结构 + 错误处理 + 副作用。
"""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import httpx
import pytest

from app.services.mcp_server import (
    _DESKTOP_BROWSER_ACTIONS,
    MCPServer,
    SamplingHandler,
    _tool_agent_control,
    _tool_desktop_browser,
    _tool_file_edit,
    _tool_screenshot_url,
    mcp_server,
    sampling_handler,
)

# =============================================================================
# 共享辅助:fake httpx.AsyncClient(对齐 test_mcp_server.py 风格)
# =============================================================================


class _FakeHttpxResponse:
    """httpx.Response 桩:支持 status_code/text/json/raise_for_status。"""

    def __init__(
        self,
        status_code: int = 200,
        text: str = "",
        json_data: dict | None = None,
        headers: dict | None = None,
    ):
        self.status_code = status_code
        self.text = text
        self._json_data = json_data
        self.headers = headers if headers is not None else {"content-type": "application/json"}

    def json(self):
        if self._json_data is not None:
            return self._json_data
        import json as _json
        return _json.loads(self.text) if self.text else {}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(f"{self.status_code}", request=None, response=self)


def _make_fake_httpx_client(handler, exc=None):
    """构造 fake httpx.AsyncClient 类,handler(method, url) -> _FakeHttpxResponse。

    exc: 若提供,post() 抛出该异常(用于测试 timeout / 通用异常分支)。
    """

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc_info):
            return False

        async def post(self, url, **kwargs):
            if exc is not None:
                raise exc
            return handler("POST", url)

    return _FakeAsyncClient


# =============================================================================
# _tool_agent_control(完全未测试)
# =============================================================================


class TestMcpServerCoverageAgentControl:
    """_tool_agent_control 覆盖率补强:fail-closed + httpx 转发 + 异常分支。"""

    @pytest.fixture(autouse=True)
    def _principal(self, monkeypatch):
        """2026-10-31 第 14 批:控制指令必须带宿主注入的主体(否则拒发)。

        生产由 security_principal_scope 发布;此处按同一出口打桩。无主体的分支由
        test_refuses_without_principal 单独钉死。
        """
        monkeypatch.setattr(
            "app.services.agent_security_prefs.current_security_principal",
            lambda: "u-agent-control-test",
        )

    async def test_no_secret_returns_missing_secret_fail_closed(self, monkeypatch):
        """AGENT_CONTROL_INTERNAL_SECRET 未配置 → ok=False + MISSING_SECRET + 不发 HTTP。"""
        # 结构:隔离 .env 真实 secret(env + settings 双通道清空)
        monkeypatch.delenv("AGENT_CONTROL_INTERNAL_SECRET", raising=False)
        from app.core.config import settings
        monkeypatch.setattr(settings, "agent_control_internal_secret", "")

        post_calls: list = []
        monkeypatch.setattr(
            "httpx.AsyncClient",
            _make_fake_httpx_client(lambda m, u: post_calls.append((m, u)) or _FakeHttpxResponse()),
        )

        out = await _tool_agent_control("browser", "screenshot", {"url": "https://x.com"})

        # 返回值结构
        assert out["tool"] == "browser_screenshot"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "MISSING_SECRET"
        assert "fail-closed" in out["error"]
        # 副作用:httpx 未发送任何请求
        assert post_calls == []

    async def test_success_returns_ok_with_result_data(self, monkeypatch):
        """secret 已配置 + api 返回 success=True → ok=True + 透传 result data。"""
        from app.core.config import settings
        monkeypatch.setattr(settings, "agent_control_internal_secret", "test-secret-xyz")

        captured: dict = {}

        def handler(method, url):
            captured["method"] = method
            captured["url"] = url
            captured["auth"] = None  # 将在下面断言 headers
            return _FakeHttpxResponse(
                status_code=200,
                json_data={
                    "code": 0,
                    "message": "ok",
                    "data": {"success": True, "screenshot": "base64-data", "area": "viewport"},
                },
            )

        captured_headers: dict = {}

        class _CapturingClient:
            def __init__(self, *args, **kwargs):
                pass

            async def __aenter__(self):
                return self

            async def __aexit__(self, *exc_info):
                return False

            async def post(self, url, json=None, headers=None, **kwargs):
                captured_headers.update(headers or {})
                captured["url"] = url
                captured["json"] = json
                return handler("POST", url)

        monkeypatch.setattr("httpx.AsyncClient", _CapturingClient)

        out = await _tool_agent_control(
            "browser", "click_element", {"selector": "#btn", "timeout": 5000}
        )

        # 返回值结构
        assert out["tool"] == "browser_click_element"
        assert out["ok"] is True
        assert out["action"] == "click_element"
        assert out["category"] == "browser"
        assert out["result"]["screenshot"] == "base64-data"
        # 错误处理:无 error 字段
        assert "error" not in out
        # 副作用:Authorization header 带 Bearer + 透传 requestId/category/action/params/timeout
        assert captured_headers["Authorization"] == "Bearer test-secret-xyz"
        assert captured["json"]["category"] == "browser"
        assert captured["json"]["action"] == "click_element"
        assert captured["json"]["params"] == {"selector": "#btn"}
        assert captured["json"]["timeout"] == 5000
        assert captured["json"]["requestId"].startswith("mcp-")

    async def test_http_timeout_returns_timeout_error_code(self, monkeypatch):
        """httpx.TimeoutException → ok=False + errorCode=TIMEOUT + 错误信息含毫秒数。"""
        from app.core.config import settings
        monkeypatch.setattr(settings, "agent_control_internal_secret", "s")

        monkeypatch.setattr(
            "httpx.AsyncClient",
            _make_fake_httpx_client(
                lambda m, u: _FakeHttpxResponse(),
                exc=httpx.TimeoutException("read timeout"),
            ),
        )

        out = await _tool_agent_control(
            "computer", "mouse_move", {"x": 10, "y": 20, "timeout": 8000}
        )

        # 返回值结构
        assert out["tool"] == "computer_mouse_move"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "TIMEOUT"
        assert "8000ms" in out["error"]
        # 副作用:无 result 字段(超时分支不构造 result)
        assert "result" not in out

    async def test_generic_exception_returns_execution_failed(self, monkeypatch):
        """httpx 抛通用异常 → ok=False + errorCode=EXECUTION_FAILED + 错误类型名。

        本条只测 httpx 异常分支本身:必须把本地回退钉成 None。否则真实 BrowserHub
        会被拉起(venv 正常时是真启动 Edge),断言变成"回退成功",与本条意图无关;
        回退链有专属回归 tests/test_browser_hub_fallback.py(11 例)。
        """
        from app.core.config import settings
        monkeypatch.setattr(settings, "agent_control_internal_secret", "s")

        import app.services.mcp_server as _mcp

        async def _no_fallback(*_a, **_kw):
            return None

        monkeypatch.setattr(_mcp, "_browser_hub_fallback", _no_fallback)

        monkeypatch.setattr(
            "httpx.AsyncClient",
            _make_fake_httpx_client(
                lambda m, u: _FakeHttpxResponse(),
                exc=ConnectionError("refused"),
            ),
        )

        out = await _tool_agent_control("browser", "navigate", {"url": "https://x.com"})

        # 返回值结构
        assert out["tool"] == "browser_navigate"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "EXECUTION_FAILED"
        assert "ConnectionError" in out["message"]
        assert "refused" in out["error"]
        # 副作用:错误信息被截断到 200 字符
        assert len(out["error"]) <= 200

    async def test_api_returns_success_false_propagates_ok_false(self, monkeypatch):
        """api 返回 data.success=False → ok=False(extension 端执行失败透传)。"""
        from app.core.config import settings
        monkeypatch.setattr(settings, "agent_control_internal_secret", "s")

        monkeypatch.setattr(
            "httpx.AsyncClient",
            _make_fake_httpx_client(
                lambda m, u: _FakeHttpxResponse(
                    status_code=200,
                    json_data={"data": {"success": False, "error": "element not found"}},
                )
            ),
        )

        out = await _tool_agent_control("browser", "click_element", {"selector": "#missing"})

        # 返回值结构
        assert out["tool"] == "browser_click_element"
        assert out["ok"] is False
        # 错误处理:handler 不构造 error 字段(由 data.success 决定 ok),result 透传
        assert out["result"]["success"] is False
        assert out["result"]["error"] == "element not found"
        # 副作用:仍透传 action/category
        assert out["action"] == "click_element"
        assert out["category"] == "browser"


async def test_agent_control_refuses_without_principal(monkeypatch):
    """2026-10-31 第 14 批:无宿主主体 ⇒ PRINCIPAL_REQUIRED,且一次 HTTP 都不发。

    变异自证:摘掉 _tool_agent_control 里的主体检查,本用例会退化成"按最近活跃端
    发出去"(post_calls 非空),当场翻红。
    """
    monkeypatch.setattr(
        "app.services.agent_security_prefs.current_security_principal", lambda: None
    )
    post_calls: list = []
    monkeypatch.setattr(
        "httpx.AsyncClient",
        _make_fake_httpx_client(lambda m, u: post_calls.append((m, u)) or _FakeHttpxResponse()),
    )

    out = await _tool_agent_control("browser", "screenshot", {"url": "https://x.com"})

    assert out["ok"] is False
    assert out["errorCode"] == "PRINCIPAL_REQUIRED"
    assert post_calls == []


async def test_agent_control_forwards_principal_and_strips_metadata(monkeypatch):
    """转发体必须带 userId(= 宿主主体),且 `__` 前缀元数据不进 params。"""
    monkeypatch.setattr(
        "app.services.agent_security_prefs.current_security_principal",
        lambda: "u-forward-1",
    )
    from app.core.config import settings

    monkeypatch.setattr(settings, "agent_control_internal_secret", "test-secret")
    sent: list[dict] = []

    class _CapturingClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc_info):
            return False

        async def post(self, url, **kwargs):
            sent.append(kwargs.get("json") or {})
            return _FakeHttpxResponse()

    monkeypatch.setattr("httpx.AsyncClient", _CapturingClient)

    await _tool_agent_control(
        "browser",
        "click_element",
        {"selector": "#a", "__user_id": "spoofed", "__session_id": "s1"},
    )

    assert sent, "应当发出一次控制请求"
    body = sent[0]
    assert body["userId"] == "u-forward-1"
    assert body["params"] == {"selector": "#a"}


# =============================================================================
# _tool_screenshot_url(MCP 入口未测试)
# =============================================================================


class TestMcpServerCoverageScreenshotUrl:
    """_tool_screenshot_url 覆盖率补强:参数校验 + 转发 + 异常降级。"""

    async def test_missing_url_returns_error_no_call(self, monkeypatch):
        """缺 url 参数 → ok=False + 不调 take_screenshot。"""
        take_calls: list = []
        async def _no_call(*a, **kw):
            take_calls.append((a, kw))
            return {
                "url": "x", "title": "t", "can_embed": True,
                "screenshot": "x", "captured_at": "x",
            }
        monkeypatch.setattr("app.services.screenshot_service.take_screenshot", _no_call)

        out = await _tool_screenshot_url({})

        # 返回值结构
        assert out["tool"] == "screenshot_url"
        assert out["ok"] is False
        # 错误处理
        assert "缺少 url" in out["error"]
        # 副作用:take_screenshot 未被调用
        assert take_calls == []

    async def test_success_returns_metadata_no_base64_leak(self, monkeypatch):
        """take_screenshot 成功 → ok=True + 元数据 + 不直接返回 base64。"""
        async def _ok(url, **kw):
            return {
                "url": url,
                "title": "Test Page",
                "can_embed": True,
                "screenshot": "base64-" + "x" * 500,
                "captured_at": "2026-07-26T00:00:00Z",
            }
        monkeypatch.setattr("app.services.screenshot_service.take_screenshot", _ok)

        captured_kwargs: dict = {}
        async def _capturing(url, **kw):
            captured_kwargs.update(kw)
            return await _ok(url, **kw)
        monkeypatch.setattr("app.services.screenshot_service.take_screenshot", _capturing)

        out = await _tool_screenshot_url({
            "url": "https://example.com",
            "width": 1024,
            "height": 768,
            "full_page": True,
            "wait_until": "networkidle",
            "timeout": 20000,
        })

        # 返回值结构
        assert out["tool"] == "screenshot_url"
        assert out["ok"] is True
        assert out["url"] == "https://example.com"
        assert out["title"] == "Test Page"
        assert out["can_embed"] is True
        assert out["captured_at"] == "2026-07-26T00:00:00Z"
        # 错误处理:无 error 字段
        assert "error" not in out
        # 副作用:参数透传 + screenshot_length 反映 base64 长度 + 不直接返回 base64 字段
        assert captured_kwargs["width"] == 1024
        assert captured_kwargs["height"] == 768
        assert captured_kwargs["full_page"] is True
        assert captured_kwargs["wait_until"] == "networkidle"
        assert captured_kwargs["timeout"] == 20000
        assert out["screenshot_length"] == 507  # len("base64-" + "x"*500) = 7 + 500
        assert "screenshot" not in out  # 不直接返回 base64(防响应过大)

    async def test_take_screenshot_raises_returns_screenshot_failed(self, monkeypatch):
        """take_screenshot 抛 RuntimeError → ok=False + SCREENSHOT_FAILED + 类型名。"""
        async def _boom(url, **kw):
            raise RuntimeError("playwright not installed")
        monkeypatch.setattr("app.services.screenshot_service.take_screenshot", _boom)

        out = await _tool_screenshot_url({"url": "https://example.com"})

        # 返回值结构
        assert out["tool"] == "screenshot_url"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "SCREENSHOT_FAILED"
        assert "RuntimeError" in out["message"]
        assert "playwright not installed" in out["error"]
        # 副作用:错误信息截断到 200 字符
        assert len(out["error"]) <= 200

    async def test_default_dimensions_applied_when_omitted(self, monkeypatch):
        """不传 width/height/full_page/wait_until/timeout → 用默认值。"""
        captured: dict = {}
        async def _capture(url, **kw):
            captured.update(kw)
            return {
                "url": url, "title": "t", "can_embed": True,
                "screenshot": "x", "captured_at": "x",
            }
        monkeypatch.setattr("app.services.screenshot_service.take_screenshot", _capture)

        out = await _tool_screenshot_url({"url": "https://example.com"})

        # 返回值结构
        assert out["ok"] is True
        # 错误处理:无 error
        assert "error" not in out
        # 副作用:默认值透传(1280x720 / full_page=False / wait_until=load / timeout=15000)
        assert captured["width"] == 1280
        assert captured["height"] == 720
        assert captured["full_page"] is False
        assert captured["wait_until"] == "load"
        assert captured["timeout"] == 15000


# =============================================================================
# _tool_file_edit(test_mcp_server.py 未覆盖,补强 happy path + 错误分支)
# =============================================================================


class TestMcpServerCoverageFileEdit:
    """_tool_file_edit 覆盖率补强:参数/路径/匹配/替换/副作用(.bak)。"""

    async def test_empty_old_string_returns_invalid_argument(self):
        """old_string 为空 → ok=False + INVALID_ARGUMENT + 不查文件。"""
        out = await _tool_file_edit({"file_path": "/tmp/x", "old_string": "", "new_string": "y"})

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "INVALID_ARGUMENT"
        assert "old_string" in out["error"]
        # 副作用:file_path 透传(未走到 _validate_path_in_workspace)
        assert out["file_path"] == "/tmp/x"

    async def test_path_outside_workspace_returns_path_not_allowed(self, monkeypatch):
        """路径不在白名单 → ok=False + PATH_NOT_ALLOWED + 不读文件。"""
        isfile_calls: list = []
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            # 生产签名 = (path, extra_roots=None)(D201 会话级附加目录集);
            # 写路径经 _validate_write_path_in_workspace 以两参转调,桩必须同形。
            lambda p, extra_roots=None: (False, "路径不在工作区白名单内"),
        )
        monkeypatch.setattr(
            "os.path.isfile", lambda p: isfile_calls.append(p) or False
        )

        out = await _tool_file_edit({
            "file_path": "/etc/passwd",
            "old_string": "x",
            "new_string": "y",
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "PATH_NOT_ALLOWED"
        assert "白名单" in out["error"]
        # 副作用:os.path.isfile 未被调用(校验失败前置拦截)
        assert isfile_calls == []

    async def test_file_not_found_returns_not_found(self, monkeypatch, tmp_path):
        """文件不存在 → ok=False + FILE_NOT_FOUND。"""
        target = tmp_path / "missing.py"
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            lambda p, extra_roots=None: (True, str(target)),
        )

        out = await _tool_file_edit({
            "file_path": str(target),
            "old_string": "x",
            "new_string": "y",
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "FILE_NOT_FOUND"
        # 副作用:file_path 是 resolved 路径
        assert out["file_path"] == str(target)

    async def test_ambiguous_match_returns_error_with_count(self, monkeypatch, tmp_path):
        """2 处匹配且未指定 replace_all → ok=False + AMBIGUOUS_MATCH + match_count=2。"""
        target = tmp_path / "a.py"
        target.write_text("foo\nfoo\nbar\n", encoding="utf-8")
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            lambda p, extra_roots=None: (True, str(target)),
        )

        out = await _tool_file_edit({
            "file_path": str(target),
            "old_string": "foo",
            "new_string": "baz",
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "AMBIGUOUS_MATCH"
        assert out["match_count"] == 2
        # 副作用:原文件未被修改(回滚或不写入)
        assert target.read_text(encoding="utf-8") == "foo\nfoo\nbar\n"

    async def test_not_found_returns_not_found_with_zero_count(self, monkeypatch, tmp_path):
        """0 处匹配 → ok=False + NOT_FOUND + match_count=0。"""
        target = tmp_path / "a.py"
        target.write_text("hello world\n", encoding="utf-8")
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            lambda p, extra_roots=None: (True, str(target)),
        )

        out = await _tool_file_edit({
            "file_path": str(target),
            "old_string": "nonexistent_str",
            "new_string": "x",
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "NOT_FOUND"
        assert out["match_count"] == 0
        # 副作用:文件内容未变
        assert target.read_text(encoding="utf-8") == "hello world\n"

    async def test_happy_path_replaces_and_creates_backup(self, monkeypatch, tmp_path):
        """单匹配 → ok=True + replaced_count=1 + .bak 备份 + 内容已更新 + diff_preview。"""
        target = tmp_path / "a.py"
        # 用 write_bytes 避免 Windows 换行符翻译(\n → \r\n),保证 raw 备份可断言
        target.write_bytes(b"def foo():\n    return 1\n")
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            lambda p, extra_roots=None: (True, str(target)),
        )

        out = await _tool_file_edit({
            "file_path": str(target),
            "old_string": "return 1",
            "new_string": "return 2",
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is True
        assert out["replaced_count"] == 1
        # 错误处理:无 error 字段
        assert "error" not in out
        # 副作用:文件内容已替换 + .bak 备份已创建 + diff_preview 含变更
        assert target.read_bytes() == b"def foo():\n    return 2\n"
        backup = target.parent / "a.py.bak"
        assert backup.exists()
        assert backup.read_bytes() == b"def foo():\n    return 1\n"
        assert "return 2" in out["diff_preview"]
        assert "return 1" in out["diff_preview"]

    async def test_replace_all_replaces_all_occurrences(self, monkeypatch, tmp_path):
        """replace_all=True + 多匹配 → replaced_count=count + 全部替换。"""
        target = tmp_path / "a.py"
        # 用 write_bytes 避免 Windows 换行符翻译,保证 raw 备份可断言
        target.write_bytes(b"foo\nfoo\nfoo\n")
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            lambda p, extra_roots=None: (True, str(target)),
        )

        out = await _tool_file_edit({
            "file_path": str(target),
            "old_string": "foo",
            "new_string": "bar",
            "replace_all": True,
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is True
        # 错误处理:无 error
        assert "error" not in out
        # 副作用:3 处全部替换 + 备份是原始内容
        assert out["replaced_count"] == 3
        assert target.read_bytes() == b"bar\nbar\nbar\n"
        backup = target.parent / "a.py.bak"
        assert backup.read_bytes() == b"foo\nfoo\nfoo\n"

    async def test_binary_file_with_nul_byte_rejected(self, monkeypatch, tmp_path):
        """文件含 NUL 字节 → ok=False + BINARY_FILE。"""
        target = tmp_path / "a.bin"
        target.write_bytes(b"\x00\x01\x02foo\x00")
        monkeypatch.setattr(
            "app.services.mcp_server._validate_path_in_workspace",
            lambda p, extra_roots=None: (True, str(target)),
        )

        out = await _tool_file_edit({
            "file_path": str(target),
            "old_string": "foo",
            "new_string": "bar",
        })

        # 返回值结构
        assert out["tool"] == "file_edit"
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "BINARY_FILE"
        assert "NUL" in out["error"]
        # 副作用:文件内容未修改
        assert target.read_bytes() == b"\x00\x01\x02foo\x00"


# =============================================================================
# SamplingHandler(完全未测试)
# =============================================================================


class TestMcpServerCoverageSamplingHandler:
    """SamplingHandler 5 层护栏覆盖率补强。"""

    def test_default_guardrails_set_on_construction(self):
        """无参数构造 → DEFAULT_GUARDRAILS 全部就位 + 内部状态空。"""
        h = SamplingHandler()

        # 返回值结构:get_stats 返回 total_calls/blocked_calls/guardrails 三字段
        stats = h.get_stats()
        assert set(stats.keys()) == {"total_calls", "blocked_calls", "guardrails"}
        # 错误处理:默认值符合契约
        g = stats["guardrails"]
        assert g["rate_limit_rpm"] == 10
        assert g["model_whitelist"] == []
        assert g["max_tool_rounds"] == 5
        assert g["timeout_seconds"] == 30
        assert g["audit_log"] is True
        # 副作用:初始状态 0 调用
        assert stats["total_calls"] == 0
        assert stats["blocked_calls"] == 0
        assert h.get_audit_logs() == []

    def test_custom_guardrails_override_defaults(self):
        """自定义 guardrails 覆盖默认值(部分覆盖,其余保留)。"""
        h = SamplingHandler(guardrails={"rate_limit_rpm": 2, "timeout_seconds": 5})
        g = h.get_stats()["guardrails"]
        # 返回值结构:自定义值生效
        assert g["rate_limit_rpm"] == 2
        assert g["timeout_seconds"] == 5
        # 错误处理:未覆盖的保留默认
        assert g["max_tool_rounds"] == 5
        assert g["model_whitelist"] == []
        # 副作用:audit_log 字段仍在
        assert g["audit_log"] is True

    async def test_rate_limit_exceeded_returns_blocked(self):
        """调用次数 ≥ rate_limit_rpm → blocked=True + rate_limit_exceeded。"""
        h = SamplingHandler(guardrails={"rate_limit_rpm": 1, "audit_log": False})
        # 预填一个时间戳(模拟已有 1 次调用)
        import time
        h._call_timestamps.append(time.monotonic())

        out = await h.handle_sampling({
            "callerTool": "t1",
            "messages": [{"role": "user", "content": "hi"}],
            "model": "gpt-4o",
        })

        # 返回值结构
        assert out["blocked"] is True
        assert out["content"] == ""
        assert out["usage"] is None
        # 错误处理
        assert out["blockedReason"] == "rate_limit_exceeded"
        # 副作用:audit_log 关闭,不记录
        assert h.get_audit_logs() == []

    async def test_model_not_whitelisted_returns_blocked(self):
        """whitelist 非空 + model 不在白名单 → blocked=True + model_not_whitelisted。"""
        h = SamplingHandler(guardrails={
            "rate_limit_rpm": 10,
            "model_whitelist": ["allowed-model"],
            "audit_log": False,
        })

        out = await h.handle_sampling({
            "callerTool": "t1",
            "messages": [],
            "model": "blocked-model",
        })

        # 返回值结构
        assert out["blocked"] is True
        assert out["model"] == "blocked-model"
        # 错误处理
        assert out["blockedReason"] == "model_not_whitelisted"
        # 副作用:未调用 LLM(无 audit log)
        assert h.get_audit_logs() == []

    async def test_max_tool_rounds_exceeded_returns_blocked(self):
        """callerTool 成功调用次数 ≥ max_tool_rounds → blocked + max_tool_rounds_exceeded。"""
        h = SamplingHandler(guardrails={
            "rate_limit_rpm": 100,
            "max_tool_rounds": 2,
            "audit_log": True,
        })
        # 预填 2 条成功调用记录(模拟 callerTool=cli 已用满额度)
        h._audit_logs = [
            {
                "callerTool": "cli", "model": "m",
                "blocked": False, "timestamp": "2026-07-26T00:00:00",
            },
            {
                "callerTool": "cli", "model": "m",
                "blocked": False, "timestamp": "2026-07-26T00:00:01",
            },
        ]

        out = await h.handle_sampling({
            "callerTool": "cli",
            "messages": [],
            "model": "m",
        })

        # 返回值结构
        assert out["blocked"] is True
        assert out["model"] == "m"
        # 错误处理
        assert out["blockedReason"] == "max_tool_rounds_exceeded"
        # 副作用:rate_limit 通过(未加时间戳),audit_logs 未新增
        assert len(h._call_timestamps) == 0
        assert len(h.get_audit_logs()) == 2  # 未新增

    async def test_successful_call_returns_content_and_logs_audit(self):
        """正常调用 → content/model/usage 透传 + audit_logs 新增 1 条。"""
        h = SamplingHandler(guardrails={"rate_limit_rpm": 10, "audit_log": True})
        fake_result = {"content": "LLM response", "model": "gpt-4o", "usage": {"prompt_tokens": 5}}
        with patch("app.core.llm_gateway.llm_gateway") as gw_mock:
            gw_mock.complete = AsyncMock(return_value=fake_result)
            out = await h.handle_sampling({
                "callerTool": "tool_x",
                "messages": [{"role": "user", "content": "hi"}],
                "model": "gpt-4o",
                "context": "ctx-xyz",
            })

        # 返回值结构
        assert out["blocked"] is False
        assert out["content"] == "LLM response"
        assert out["model"] == "gpt-4o"
        assert out["usage"] == {"prompt_tokens": 5}
        # 错误处理:无 blockedReason
        assert "blockedReason" not in out
        # 副作用:audit_logs 新增 1 条 + 时间戳记录 + stats total_calls=1
        logs = h.get_audit_logs()
        assert len(logs) == 1
        assert logs[0]["callerTool"] == "tool_x"
        assert logs[0]["model"] == "gpt-4o"
        assert logs[0]["blocked"] is False
        assert "ctx-xyz" in logs[0]["context"]
        assert len(h._call_timestamps) == 1
        stats = h.get_stats()
        assert stats["total_calls"] == 1
        assert stats["blocked_calls"] == 0

    async def test_llm_timeout_returns_blocked_with_audit(self):
        """llm_gateway.complete 超时 → blocked=True + timeout + audit_logs 记录 blocked。"""
        import asyncio
        h = SamplingHandler(guardrails={
            "rate_limit_rpm": 10,
            "timeout_seconds": 0.01,  # 极短超时,必触发
            "audit_log": True,
        })
        async def _slow_complete(messages, model=None):
            await asyncio.sleep(1)  # 远超 0.01s 超时
            return {"content": "x"}
        with patch("app.core.llm_gateway.llm_gateway") as gw_mock:
            gw_mock.complete = _slow_complete
            out = await h.handle_sampling({
                "callerTool": "t",
                "messages": [],
                "model": "m",
            })

        # 返回值结构
        assert out["blocked"] is True
        assert out["content"] == ""
        assert out["usage"] is None
        # 错误处理
        assert out["blockedReason"] == "timeout"
        # 副作用:audit_logs 记录 blocked=True
        logs = h.get_audit_logs()
        assert len(logs) == 1
        assert logs[0]["blocked"] is True
        assert logs[0]["blockedReason"] == "timeout"
        assert h.get_stats()["blocked_calls"] == 1

    async def test_llm_exception_returns_blocked_with_error_reason(self):
        """llm_gateway.complete 抛通用异常 → blocked=True + blockedReason 含 error。"""
        h = SamplingHandler(guardrails={"rate_limit_rpm": 10, "audit_log": False})
        with patch("app.core.llm_gateway.llm_gateway") as gw_mock:
            gw_mock.complete = AsyncMock(side_effect=RuntimeError("api down"))
            out = await h.handle_sampling({
                "callerTool": "t",
                "messages": [],
                "model": "m",
            })

        # 返回值结构
        assert out["blocked"] is True
        assert out["model"] == "m"
        # 错误处理:blockedReason 含 "error:" 前缀 + 异常信息
        assert out["blockedReason"].startswith("error:")
        assert "api down" in out["blockedReason"]
        # 副作用:audit_log 关闭 → 不记录
        assert h.get_audit_logs() == []

    async def test_empty_model_skips_whitelist_check(self):
        """request.model 为空 → 跳过白名单校验(空白名单=允许所有,空 model=允许)。"""
        h = SamplingHandler(guardrails={
            "rate_limit_rpm": 10,
            "model_whitelist": ["only-this"],
            "audit_log": False,
        })
        with patch("app.core.llm_gateway.llm_gateway") as gw_mock:
            gw_mock.complete = AsyncMock(return_value={"content": "ok", "model": "default"})
            out = await h.handle_sampling({
                "callerTool": "t",
                "messages": [],
                # 不传 model
            })

        # 返回值结构:成功调用,未触发 whitelist 拦截
        assert out["blocked"] is False
        assert out["content"] == "ok"
        # 错误处理:无 blockedReason
        assert "blockedReason" not in out
        # 副作用:llm_gateway 被调用
        gw_mock.complete.assert_awaited_once()


# =============================================================================
# MCPServer Sampling API(完全未测试)
# =============================================================================


class TestMcpServerCoverageSamplingApi:
    """MCPServer.call_sampling / list_sampling_capabilities / read_resource 覆盖率。"""

    def test_list_sampling_capabilities_returns_uri_and_guardrails(self):
        """list_sampling_capabilities 返回 uri/name/description/guardrails 4 字段。"""
        out = mcp_server.list_sampling_capabilities()

        # 返回值结构
        assert out["uri"] == "sampling://handler"
        assert out["name"] == "sampling_handler"
        assert isinstance(out["description"], str)
        assert len(out["description"]) > 0
        # 错误处理:guardrails 字段存在(从 sampling_handler.get_stats 透传)
        assert "guardrails" in out
        assert "rate_limit_rpm" in out["guardrails"]
        # 副作用:不影响全局 sampling_handler 状态
        assert mcp_server.list_sampling_capabilities() == out  # 幂等

    async def test_call_sampling_delegates_to_handle_sampling(self):
        """call_sampling 委托给 sampling_handler.handle_sampling + 透传 request。"""
        captured: dict = {}
        async def _fake_handle(req):
            captured.update(req)
            return {"content": "resp", "model": "m", "usage": None, "blocked": False}
        original = sampling_handler.handle_sampling
        sampling_handler.handle_sampling = _fake_handle
        try:
            out = await mcp_server.call_sampling({
                "callerTool": "my_tool",
                "messages": [{"role": "user", "content": "hi"}],
                "model": "gpt-4o",
                "maxTokens": 100,
            })
        finally:
            sampling_handler.handle_sampling = original

        # 返回值结构
        assert out["blocked"] is False
        assert out["content"] == "resp"
        assert out["model"] == "m"
        # 错误处理:无 blockedReason
        assert "blockedReason" not in out
        # 副作用:request 完整透传到 handle_sampling
        assert captured["callerTool"] == "my_tool"
        assert captured["model"] == "gpt-4o"
        assert captured["maxTokens"] == 100
        assert len(captured["messages"]) == 1

    async def test_read_resource_sampling_handler_returns_stats(self):
        """read_resource('sampling://handler') → ok=True + content=get_stats()。"""
        out = await mcp_server.read_resource("sampling://handler")

        # 返回值结构
        assert out["ok"] is True
        assert out["uri"] == "sampling://handler"
        assert isinstance(out["content"], dict)
        # 错误处理:无 error
        assert "error" not in out
        # 副作用:content 含 total_calls/blocked_calls/guardrails(sampling_handler.get_stats 输出)
        assert "total_calls" in out["content"]
        assert "blocked_calls" in out["content"]
        assert "guardrails" in out["content"]

    def test_independent_mcp_server_instance_has_sampling_api(self):
        """独立 MCPServer 实例的 sampling API 可用(不依赖全局 mcp_server 单例)。"""
        s = MCPServer()
        # 返回值结构
        out = s.list_sampling_capabilities()
        assert out["uri"] == "sampling://handler"
        # 错误处理:独立实例的 guardrails 与全局一致(共用 sampling_handler 单例)
        assert out["guardrails"]["rate_limit_rpm"] == 10
        # 副作用:不影响全局 mcp_server
        assert mcp_server.list_sampling_capabilities()["uri"] == "sampling://handler"


# =============================================================================
# admin 权限矩阵补强(file_edit / screenshot_url / configure_automation_task)
# =============================================================================


class TestMcpServerCoverageAdminPermissions:
    """admin 专属工具普通用户调用 → PERMISSION_DENIED(补强未覆盖的工具)。"""

    async def test_file_edit_denied_for_normal_user(self):
        """file_edit 是 admin 专属,普通用户(user_role=0)调用 → PERMISSION_DENIED。"""
        out = await mcp_server.call_tool(
            "file_edit",
            {"file_path": "/tmp/x", "old_string": "a", "new_string": "b"},
            user_role=0,
        )

        # 返回值结构
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "PERMISSION_DENIED"
        assert "file_edit" in out["error"]
        assert "role >= 1" in out["error"]
        # 副作用:handler 未被执行(无 file_path 透传 / 无 io 副作用)
        assert "replaced_count" not in out
        assert "diff_preview" not in out

    async def test_screenshot_url_denied_for_normal_user(self):
        """screenshot_url 是 admin 专属(SSRF 入口),普通用户 → PERMISSION_DENIED。"""
        out = await mcp_server.call_tool(
            "screenshot_url",
            {"url": "https://example.com"},
            user_role=0,
        )

        # 返回值结构
        assert out["ok"] is False
        # 错误处理
        assert out["errorCode"] == "PERMISSION_DENIED"
        # 副作用:take_screenshot 未被调用
        assert "screenshot_length" not in out

    async def test_admin_user_passes_permission_check(self, monkeypatch):
        """admin(user_role=1)调用 screenshot_url → 通过权限检查(后续由 handler 决定 ok)。"""
        async def _ok_screenshot(url, **kw):
            return {
                "url": url, "title": "t", "can_embed": True,
                "screenshot": "x", "captured_at": "x",
            }
        monkeypatch.setattr("app.services.screenshot_service.take_screenshot", _ok_screenshot)

        out = await mcp_server.call_tool(
            "screenshot_url",
            {"url": "https://example.com"},
            user_role=1,
        )

        # 返回值结构:通过权限 + handler 成功
        assert out["tool"] == "screenshot_url"
        assert out["ok"] is True
        # 错误处理:无 PERMISSION_DENIED
        assert out.get("errorCode") != "PERMISSION_DENIED"
        # 副作用:screenshot_length 字段存在(证明 handler 被执行)
        assert "screenshot_length" in out


class TestDesktopBrowserTool:
    """desktop_browser(2026-11-30 立):动作白名单与两个超时的语义拆开。"""

    async def test_unknown_action_rejected_before_side_effect(self):
        called = False

        async def _boom(*args, **kwargs):
            nonlocal called
            called = True
            return {}

        with patch("app.services.mcp_server._tool_agent_control", _boom):
            out = await _tool_desktop_browser({"action": "rm -rf /"})

        assert out["ok"] is False
        assert out["errorCode"] == "UNSUPPORTED_ACTION"
        assert out["tool"] == "desktop_browser"
        # 白名单外动作不得产生一次端侧往返
        assert called is False
        assert "state" in out["supported"]
        assert set(out["supported"]) == set(_DESKTOP_BROWSER_ACTIONS)

    async def test_wait_ms_is_wait_ceiling_not_service_timeout(self):
        captured: dict = {}

        async def _fake(category, action, arguments):
            captured.update(category=category, action=action, arguments=dict(arguments))
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser(
                {
                    "action": "wait_for_element",
                    "selector": "#kw",
                    "waitMs": 20000,
                    "timeout": 30000,
                }
            )

        assert out["ok"] is True
        assert captured["category"] == "desktop_browser"
        assert captured["action"] == "wait_for_element"
        # 端侧拿到的等待上限仍是 waitMs
        assert captured["arguments"]["waitMs"] == 20000
        # 整单超时必须比等待上限更长,否则 API 会先于端侧判 TIMEOUT
        assert captured["arguments"]["timeout"] >= 25000

    async def test_invalid_wait_ms_fails_fast(self):
        out = await _tool_desktop_browser(
            {"action": "wait_for_element", "selector": "#kw", "waitMs": "abc"}
        )
        assert out["ok"] is False
        assert out["errorCode"] == "INVALID_ARGUMENT"

    async def test_confirm_timeout_covers_user_wait(self):
        """confirm 端侧阻塞等用户点确认条(60s),整单超时不得停在默认 30s。

        不抬的后果:API 先判 TIMEOUT,而确认条还挂在页面上;用户随后点「同意执行」,
        凭据被消费、动作真的执行,模型却只看到超时 —— 状态彻底不一致。
        """
        captured: dict = {}

        async def _fake(category, action, arguments):
            captured.update(category=category, action=action, arguments=dict(arguments))
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser(
                {
                    "action": "confirm",
                    "targetAction": "click",
                    "targetParams": {"selector": "#pay"},
                }
            )

        assert out["ok"] is True
        assert captured["action"] == "confirm"
        assert captured["arguments"]["timeout"] >= 65000

        captured.clear()
        with patch("app.services.mcp_server._tool_agent_control", _fake):
            await _tool_desktop_browser({"action": "confirm", "timeout": 90000})
        # 模型显式给的更大值不得被压低
        assert captured["arguments"]["timeout"] == 90000

        # waitSecs 申请更长的等待时,整单超时要跟着抬(否则又是一次 API 先超时)
        captured.clear()
        with patch("app.services.mcp_server._tool_agent_control", _fake):
            await _tool_desktop_browser({"action": "confirm", "waitSecs": 120})
        assert captured["arguments"]["timeout"] >= 125000
        assert captured["arguments"]["waitSecs"] == 120

        # waitSecs 超过端侧上限(180)时端侧只会等 180 秒,整单超时不得按原值抬
        captured.clear()
        with patch("app.services.mcp_server._tool_agent_control", _fake):
            await _tool_desktop_browser({"action": "confirm", "waitSecs": 999})
        assert captured["arguments"]["timeout"] == 185000

    async def test_handoff_actions_are_whitelisted(self):
        """交收权三动作必须与 Rust/web 三处一致,少一项模型就调不动。"""
        from app.services.mcp_server import _DESKTOP_BROWSER_ACTIONS

        assert {"control", "handoff", "resume"}.issubset(_DESKTOP_BROWSER_ACTIONS)

    async def test_handoff_required_blocks_before_side_effect(self):
        """bypass_barrier 档必须交权:不得产生端侧往返。"""
        called = False

        async def _boom(*args, **kwargs):
            nonlocal called
            called = True
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _boom):
            out = await _tool_desktop_browser(
                {"action": "click", "selector": "#wall", "risk": "bypass_barrier"}
            )

        assert out["ok"] is False
        assert out["errorCode"] == "HANDOFF_REQUIRED"
        assert called is False

    async def test_confirm_required_blocks_until_user_approves(self):
        """financial 档:未同意不执行;带 preApproved 才放行一次。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked = await _tool_desktop_browser(
                {"action": "click", "selector": "#pay", "risk": "financial"}
            )
            assert blocked["ok"] is False
            assert blocked["errorCode"] == "CONFIRM_REQUIRED"
            assert calls == []

            allowed = await _tool_desktop_browser(
                {
                    "action": "click",
                    "selector": "#pay",
                    "risk": "financial",
                    "preApproved": True,
                }
            )
            assert allowed["ok"] is True
            assert len(calls) == 1

    async def test_sensitive_marker_surfaces_to_model(self):
        """端侧是最权威的敏感判据:命中密码/上传/提交,回执要带 needsUserConfirm。"""

        async def _fake(category, action, arguments):
            return {"ok": True, "result": {"success": True, "data": {"sensitive": True}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser({"action": "click", "selector": "#submit"})

        assert out["needsUserConfirm"] is True
        assert "确认" in out["hint"]

    async def test_chinese_sensitive_payload_blocks_type_without_risk(self):
        """兜底(2026-12-03):不传 risk 时,往表单里打中文敏感内容也必须先确认。

        历史缺陷:`\\b密码\\b` 在中文里永不成立(中文前后都是 \\w),整条中文敏感
        判定形同虚设 —— "我的密码是abc123" 实测判 False。这条钉住两件事:中文词能
        命中,且不依赖模型自觉申报 risk。
        """
        called = False

        async def _boom(*args, **kwargs):
            nonlocal called
            called = True
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _boom):
            out = await _tool_desktop_browser(
                {"action": "type", "selector": "#pwd", "text": "我的密码是abc123"}
            )

        assert out["ok"] is False
        assert out["errorCode"] == "CONFIRM_REQUIRED"
        assert out["riskCategory"] == "transmit_sensitive"
        assert called is False

        # 用户明确同意后放行(且仍不依赖 risk)
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ok = await _tool_desktop_browser(
                {
                    "action": "type",
                    "selector": "#pwd",
                    "text": "我的密码是abc123",
                    "preApproved": True,
                }
            )
        assert ok["ok"] is True
        assert len(calls) == 1

    async def test_plain_type_is_not_blocked(self):
        """反向对照:普通文本不能被误拦,否则每敲一次输入都要确认,没人受得了。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser(
                {"action": "type", "selector": "#q", "text": "长春明天天气怎么样"}
            )

        assert out["ok"] is True
        assert len(calls) == 1

    async def test_photo_word_alone_is_not_sensitive(self):
        """反向对照(2026-12-03):'照片'是普通词,单独出现不能拦 —— 否则每次搜索
        都要用户点确认。只有'上传/发送照片'这类真正外传的语境才算敏感。"""
        from app.services.browser_confirmation_policy import classify_sensitive_data

        assert classify_sensitive_data("帮我找好看的照片")[0] is False
        assert classify_sensitive_data("上传照片给她")[0] is True

    async def test_new_browser_actions_are_whitelisted(self):
        """2026-12-21 补齐的 AI 自动操作动作必须与服务端白名单一致。"""
        expected = {
            "snapshot",
            "hover",
            "press_key",
            "select_option",
            "get_attribute",
            "wait_for",
            "wait_for_response",
            "console_messages",
            "network_requests",
            "network_har",
            "dialog",
            "upload_file",
            "drag",
            "history",
            "extract_data",
            "fill_form",
            "storage",
            "library",
            "request_rules",
            "selection",
            "highlight",
            "clipboard",
            "inspect",
            "emulate",
            "wait_for_download",
            "audit",
            "workflow",
            "network_har",
            "page_markdown",
            "session",
        }
        assert expected.issubset(_DESKTOP_BROWSER_ACTIONS)
        assert len(_DESKTOP_BROWSER_ACTIONS) == 65

    async def test_wait_for_default_and_timeout_raise(self):
        captured: dict = {}

        async def _fake(category, action, arguments):
            captured.update(category=category, action=action, arguments=dict(arguments))
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser({"action": "wait_for", "selector": "#late"})
        assert out["ok"] is True
        assert captured["arguments"]["waitMs"] == 10000
        assert captured["arguments"]["timeout"] >= 15000

        captured.clear()
        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser(
                {"action": "wait_for", "networkIdle": True, "waitMs": 60000, "timeout": 20000}
            )
        assert out["ok"] is True
        assert captured["arguments"]["waitMs"] == 60000
        assert captured["arguments"]["timeout"] >= 65000

    async def test_wait_for_response_defaults_forward_and_timeout_raise(self):
        captured: dict = {}

        async def _fake(category, action, arguments):
            captured.update(category=category, action=action, arguments=dict(arguments))
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser(
                {
                    "action": "wait_for_response",
                    "urlContains": "/api/order",
                    "bodyContains": "已支付",
                    "statusMin": 200,
                    "statusMax": 299,
                }
            )
        assert out["ok"] is True
        assert captured["action"] == "wait_for_response"
        assert captured["arguments"]["waitMs"] == 15000
        assert captured["arguments"]["timeout"] >= 20000
        assert captured["arguments"]["urlContains"] == "/api/order"
        assert captured["arguments"]["bodyContains"] == "已支付"
        assert captured["arguments"]["statusMin"] == 200
        assert captured["arguments"]["statusMax"] == 299

        captured.clear()
        with patch("app.services.mcp_server._tool_agent_control", _fake):
            out = await _tool_desktop_browser(
                {
                    "action": "wait_for_response",
                    "urlRegex": "/api/items/\\d+",
                    "waitMs": 60000,
                    "timeout": 20000,
                    "includeBody": False,
                    "includeExisting": False,
                }
            )
        assert out["ok"] is True
        assert captured["arguments"]["waitMs"] == 60000
        assert captured["arguments"]["timeout"] >= 65000
        assert captured["arguments"]["includeBody"] is False
        assert captured["arguments"]["includeExisting"] is False

    async def test_upload_file_requires_confirmation_by_default(self):
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked = await _tool_desktop_browser(
                {"action": "upload_file", "selector": "#file", "file": "C:\\tmp\\a.pdf"}
            )
            assert blocked["ok"] is False
            assert blocked["errorCode"] == "CONFIRM_REQUIRED"
            assert blocked["riskCategory"] == "upload"
            assert calls == []

            allowed = await _tool_desktop_browser(
                {
                    "action": "upload_file",
                    "selector": "#file",
                    "file": "C:\\tmp\\a.pdf",
                    "preApproved": True,
                }
            )
            assert allowed["ok"] is True
            assert len(calls) == 1
            assert calls[0]["file"] == "C:\\tmp\\a.pdf"

    async def test_fill_form_forwards_fields_and_blocks_sensitive_values(self):
        """fill_form 批量字段原样透传;任一字段带敏感数据必须先确认,同意后放行。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {"action": "fill_form"}}}

        fields = [
            {"selector": "#name", "action": "type", "text": "李总"},
            {"selector": "#city", "action": "select", "optionLabel": "长春"},
        ]
        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ok = await _tool_desktop_browser(
                {"action": "fill_form", "fields": fields, "dryRun": True, "stopOnError": False}
            )
        assert ok["ok"] is True
        assert len(calls) == 1
        assert calls[0]["fields"] == fields
        assert calls[0]["dryRun"] is True
        assert calls[0]["stopOnError"] is False

        blocked_calls: list[dict] = []

        async def _fake2(category, action, arguments):
            blocked_calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake2):
            blocked = await _tool_desktop_browser(
                {
                    "action": "fill_form",
                    "fields": [
                        {"selector": "#name", "text": "李总"},
                        {"selector": "#pwd", "text": "我的密码是abc123"},
                    ],
                }
            )
        assert blocked["ok"] is False
        assert blocked["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked["riskCategory"] == "transmit_sensitive"
        assert blocked_calls == []

        approved_calls: list[dict] = []

        async def _fake3(category, action, arguments):
            approved_calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake3):
            approved = await _tool_desktop_browser(
                {
                    "action": "fill_form",
                    "fields": [{"selector": "#pwd", "text": "我的密码是abc123"}],
                    "preApproved": True,
                }
            )
        assert approved["ok"] is True
        assert len(approved_calls) == 1

    async def test_extract_data_forwards_options_and_schema_exposes_new_actions(self):
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append(dict(arguments))
            return {"ok": True, "result": {"success": True, "data": {"tables": []}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ok = await _tool_desktop_browser(
                {"action": "extract_data", "mode": "tables,links", "selector": "#main", "maxItems": 20}
            )
        assert ok["ok"] is True
        assert calls[0]["mode"] == "tables,links"
        assert calls[0]["selector"] == "#main"
        assert calls[0]["maxItems"] == 20

        from app.services.mcp_server import _TOOLS

        browser_tool = next(t for t in _TOOLS if t.name == "desktop_browser")
        props = browser_tool.input_schema["properties"]
        assert "extract_data" in props["action"]["enum"]
        assert "fill_form" in props["action"]["enum"]
        assert "storage" in props["action"]["enum"]
        assert "library" in props["action"]["enum"]
        assert "request_rules" in props["action"]["enum"]
        assert "wait_for_response" in props["action"]["enum"]
        for extra in ("selection", "highlight", "clipboard", "inspect", "emulate", "wait_for_download", "audit", "workflow", "network_har", "page_markdown", "session"):
            assert extra in props["action"]["enum"], f"schema 动作枚举缺少 {extra}"
            assert extra in _DESKTOP_BROWSER_ACTIONS
        assert "session" in props["action"]["description"]
        assert "session" in props["path"]["description"]
        assert "session" in props["saveTo"]["description"]
        assert props["scope"]["enum"] == ["site", "all"]
        assert "session" in props["scope"]["description"]
        for key in ("replace", "allowCrossOrigin"):
            assert key in props, f"schema 缺少登录态导入字段 {key}"
            assert "session" in props[key]["description"]
        assert "page_markdown" in props["action"]["description"]
        assert "page_markdown" in props["saveTo"]["description"]
        assert "page_markdown" in props["mode"]["description"]
        assert "page_markdown" in props["maxChars"]["description"]
        assert "page_markdown" in props["selector"]["description"]
        for key in ("frontMatter", "includeLinks", "includeImages"):
            assert key in props, f"schema 缺少 Markdown 导出字段 {key}"
            assert key in props["action"]["description"] or key in str(browser_tool.description)
        assert props["ruleAction"]["enum"] == ["block", "allow", "mock", "redirect"]
        for key in ("requestHeaders", "removeRequestHeaders", "headers", "contentType", "body", "redirectTo", "redact", "redactQuery", "includeBodies"):
            assert key in props, f"schema 缺少网络调试字段 {key}"
        assert "network_har" in props["action"]["description"]
        assert "network_har" in props["saveTo"]["description"]
        assert "network_har" in str(browser_tool.description)
        assert "vars" in props and "stepDelayMs" in props
        assert "workflow" in props["operation"]["description"]
        assert "workflow" in props["action"]["description"]
        assert "record_start" in props["action"]["description"]
        assert "{{" in props["vars"]["description"]
        assert props["stepDelayMs"]["maximum"] == 5000
        assert "workflow" in str(browser_tool.description)
        assert "WORKFLOW_STEP_FAILED" in str(browser_tool.description)
        assert "workflow" in props["id"]["description"]
        assert "workflow" in props["name"]["description"]
        assert "workflow" in props["stopOnError"]["description"]
        assert "pattern" in props and "ruleAction" in props and "note" in props
        for key in (
            "method",
            "statusMin",
            "statusMax",
            "bodyContains",
            "bodyRegex",
            "includeBody",
            "includeExisting",
            "annotation",
            "color",
            "rect",
            "padding",
            "durationMs",
            "autoScroll",
            "start",
            "end",
            "props",
            "ancestors",
            "includeHitTest",
            "categories",
            "includePassed",
            "maxExamples",
            "viewport",
            "colorScheme",
            "reducedMotion",
            "forcedColors",
            "prefersContrast",
            "geolocation",
            "timezone",
            "locale",
            "fileNameContains",
            "pathContains",
            "timeoutMs",
            "fromX",
            "fromY",
        ):
            assert key in props, f"schema 缺少 {key}"
        assert "fromX" in props["x"]["description"] or "拖拽起点" in props["x"]["description"]
        assert "fromY" in props["fromX"]["description"] and "不自动滚动" in props["fromX"]["description"]
        assert "fromX" in props["fromY"]["description"] or "起点" in props["fromY"]["description"]
        assert "不自动滚动" in props["toX"]["description"]
        assert "fromX" in str(browser_tool.description)
        assert "inspect" in props["ref"]["description"]
        assert "audit" in props["action"]["description"]
        assert "audit" in props["frameId"]["description"]
        assert props["categories"]["items"]["enum"] == ["a11y", "seo", "performance"]
        assert props["geolocation"]["properties"]["latitude"]["minimum"] == -90
        assert props["geolocation"]["properties"]["longitude"]["maximum"] == 180
        assert props["geolocation"]["properties"]["accuracy"]["default"] == 20
        assert props["geolocation"]["required"] == ["latitude", "longitude"]
        assert "active" in props["forcedColors"]["description"]
        assert "more" in props["prefersContrast"]["description"]
        assert "latitude" in props["geolocation"]["description"]
        assert "wait_for_download" in props["urlContains"]["description"]
        assert "complete" in props["state"]["enum"] and "finished" in props["state"]["enum"]
        assert props["color"]["enum"] == ["yellow", "green", "blue", "red", "purple", "orange"]
        for word in ("selection", "clipboard"):
            assert word in props["operation"]["description"], f"operation 描述缺少 {word}"
        assert "clipboard write" in props["text"]["description"]
        assert "clipboard read" in props["maxChars"]["description"]
        assert "selection" in props["ref"]["description"] and "highlight" in props["ref"]["description"]
        assert "selection" in props["frameId"]["description"] and "highlight" in props["frameId"]["description"]
        assert "highlight clear" in props["id"]["description"]
        assert "annotation" in props["label"]["description"]
        assert "article" in props["mode"]["description"]
        assert "fields" in props and "mode" in props and "dryRun" in props and "stopOnError" in props
        for key in (
            "articleMaxChars",
            "area",
            "collection",
            "prefix",
            "cookiePath",
            "maxAge",
            "sameSite",
            "secure",
        ):
            assert key in props, f"schema 缺少 {key}"

    async def test_storage_and_library_actions_forward_and_require_confirmation(self):
        """storage 读写与 library 删除/清空必须经过敏感预检与删除确认,同意后原样透传。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append({"_action": action, **dict(arguments)})
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ok_storage = await _tool_desktop_browser(
                {"action": "storage", "area": "local", "operation": "set", "key": "theme", "value": "dark"}
            )
        assert ok_storage["ok"] is True
        assert calls[-1]["_action"] == "storage"
        assert calls[-1]["operation"] == "set"
        assert calls[-1]["key"] == "theme"
        assert calls[-1]["value"] == "dark"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked_sensitive = await _tool_desktop_browser(
                {"action": "storage", "operation": "set", "key": "notice", "value": "我的密码是abc123"}
            )
        assert blocked_sensitive["ok"] is False
        assert blocked_sensitive["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked_sensitive["riskCategory"] == "transmit_sensitive"
        assert "要写入页面存储的内容" in blocked_sensitive["error"]

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked_remove = await _tool_desktop_browser(
                {"action": "storage", "operation": "remove", "key": "theme"}
            )
        assert blocked_remove["ok"] is False
        assert blocked_remove["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked_remove["riskCategory"] == "delete_data"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            allowed_remove = await _tool_desktop_browser(
                {"action": "storage", "operation": "remove", "key": "theme", "preApproved": True}
            )
        assert allowed_remove["ok"] is True
        assert calls[-1]["operation"] == "remove"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked_clear = await _tool_desktop_browser(
                {"action": "library", "collection": "history", "operation": "clear"}
            )
        assert blocked_clear["ok"] is False
        assert blocked_clear["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked_clear["riskCategory"] == "delete_data"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            allowed_clear = await _tool_desktop_browser(
                {"action": "library", "collection": "history", "operation": "clear", "preApproved": True}
            )
        assert allowed_clear["ok"] is True
        assert calls[-1]["_action"] == "library"
        assert calls[-1]["collection"] == "history"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked_bookmark = await _tool_desktop_browser(
                {"action": "library", "collection": "bookmarks", "operation": "remove", "id": "b1"}
            )
        assert blocked_bookmark["ok"] is False
        assert blocked_bookmark["riskCategory"] == "delete_data"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ok_rule_add = await _tool_desktop_browser(
                {"action": "request_rules", "operation": "add", "pattern": "*/ads/*", "ruleAction": "block", "note": "验收"}
            )
        assert ok_rule_add["ok"] is True
        assert calls[-1]["_action"] == "request_rules"
        assert calls[-1]["pattern"] == "*/ads/*"
        assert calls[-1]["ruleAction"] == "block"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            blocked_rule_clear = await _tool_desktop_browser({"action": "request_rules", "operation": "clear"})
        assert blocked_rule_clear["ok"] is False
        assert blocked_rule_clear["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked_rule_clear["riskCategory"] == "delete_data"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            allowed_rule_clear = await _tool_desktop_browser(
                {"action": "request_rules", "operation": "clear", "preApproved": True}
            )
        assert allowed_rule_clear["ok"] is True
        assert calls[-1]["_action"] == "request_rules"
        assert calls[-1]["operation"] == "clear"

    async def test_selection_highlight_clipboard_forward_and_policy(self):
        """第八轮:选区/高亮/剪贴板动作原样透传;剪贴板写敏感内容与清除须确认,高亮不弹确认。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append({"_action": action, **dict(arguments)})
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            sel = await _tool_desktop_browser(
                {
                    "action": "selection",
                    "operation": "read",
                    "frameId": "f1",
                    "selector": "#article",
                    "maxChars": 1200,
                }
            )
        assert sel["ok"] is True
        assert calls[-1]["_action"] == "selection"
        assert calls[-1]["operation"] == "read"
        assert calls[-1]["selector"] == "#article"
        assert calls[-1]["frameId"] == "f1"
        assert calls[-1]["maxChars"] == 1200

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            sel_range = await _tool_desktop_browser(
                {"action": "selection", "operation": "select", "selector": "#note", "start": 2, "end": 8}
            )
        assert sel_range["ok"] is True
        assert calls[-1]["start"] == 2 and calls[-1]["end"] == 8

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            sel_copy = await _tool_desktop_browser({"action": "selection", "operation": "copy"})
        assert sel_copy["ok"] is True
        assert calls[-1]["operation"] == "copy"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            hl = await _tool_desktop_browser(
                {
                    "action": "highlight",
                    "operation": "show",
                    "selector": "#title",
                    "annotation": "关键标题",
                    "color": "blue",
                    "rect": {"x": 10, "y": 20, "w": 120, "h": 40},
                    "padding": 6,
                    "durationMs": 3000,
                    "autoScroll": False,
                }
            )
        assert hl["ok"] is True
        assert calls[-1]["_action"] == "highlight"
        assert calls[-1]["annotation"] == "关键标题"
        assert calls[-1]["color"] == "blue"
        assert calls[-1]["rect"] == {"x": 10, "y": 20, "w": 120, "h": 40}
        assert calls[-1]["padding"] == 6
        assert calls[-1]["durationMs"] == 3000
        assert calls[-1]["autoScroll"] is False

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            hl_list = await _tool_desktop_browser({"action": "highlight", "operation": "list"})
        assert hl_list["ok"] is True
        assert calls[-1]["operation"] == "list"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            hl_clear = await _tool_desktop_browser({"action": "highlight", "operation": "clear", "id": "hl-1"})
        assert hl_clear["ok"] is True
        assert calls[-1]["operation"] == "clear" and calls[-1]["id"] == "hl-1"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            cb_write = await _tool_desktop_browser({"action": "clipboard", "text": "普通文本"})
        assert cb_write["ok"] is True
        assert calls[-1]["_action"] == "clipboard"
        assert calls[-1]["text"] == "普通文本"
        assert "operation" not in calls[-1]

        blocked_calls: list[dict] = []

        async def _fake_blocked(category, action, arguments):
            blocked_calls.append({"_action": action, **dict(arguments)})
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _fake_blocked):
            blocked_cb = await _tool_desktop_browser(
                {"action": "clipboard", "operation": "write", "text": "我的密码是abc123"}
            )
        assert blocked_cb["ok"] is False
        assert blocked_cb["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked_cb["riskCategory"] == "transmit_sensitive"
        assert "要写入剪贴板的内容" in blocked_cb["error"]
        assert blocked_calls == []

        with patch("app.services.mcp_server._tool_agent_control", _fake_blocked):
            approved_cb = await _tool_desktop_browser(
                {
                    "action": "clipboard",
                    "operation": "write",
                    "text": "我的密码是abc123",
                    "preApproved": True,
                }
            )
        assert approved_cb["ok"] is True
        assert len(blocked_calls) == 1
        assert blocked_calls[0]["text"] == "我的密码是abc123"

        with patch("app.services.mcp_server._tool_agent_control", _fake_blocked):
            blocked_clear = await _tool_desktop_browser({"action": "clipboard", "operation": "clear"})
        assert blocked_clear["ok"] is False
        assert blocked_clear["errorCode"] == "CONFIRM_REQUIRED"
        assert blocked_clear["riskCategory"] == "delete_data"
        assert len(blocked_calls) == 1

        with patch("app.services.mcp_server._tool_agent_control", _fake_blocked):
            allowed_clear = await _tool_desktop_browser(
                {"action": "clipboard", "operation": "clear", "preApproved": True}
            )
        assert allowed_clear["ok"] is True
        assert blocked_calls[-1]["_action"] == "clipboard"
        assert blocked_calls[-1]["operation"] == "clear"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            cb_read = await _tool_desktop_browser({"action": "clipboard", "operation": "read", "maxChars": 500})
        assert cb_read["ok"] is True
        assert calls[-1]["operation"] == "read"
        assert calls[-1]["maxChars"] == 500

    async def test_inspect_emulate_wait_for_download_forward_and_timeout(self):
        """第九轮:inspect/emulate/wait_for_download 原样透传;等待下载拉高整单超时。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append({"_action": action, **dict(arguments)})
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            inspected = await _tool_desktop_browser(
                {
                    "action": "inspect",
                    "selector": "#title",
                    "props": ["color", "fontSize"],
                    "ancestors": 3,
                    "includeHitTest": False,
                    "autoScroll": False,
                }
            )
        assert inspected["ok"] is True
        assert calls[-1]["_action"] == "inspect"
        assert calls[-1]["selector"] == "#title"
        assert calls[-1]["props"] == ["color", "fontSize"]
        assert calls[-1]["ancestors"] == 3
        assert calls[-1]["includeHitTest"] is False
        assert calls[-1]["autoScroll"] is False

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            emulated = await _tool_desktop_browser(
                {
                    "action": "emulate",
                    "viewport": {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True},
                    "colorScheme": "dark",
                    "reducedMotion": "reduce",
                    "forcedColors": "active",
                    "prefersContrast": "more",
                    "geolocation": {"latitude": 39.9042, "longitude": 116.4074, "accuracy": 30},
                    "timezone": "Asia/Shanghai",
                    "locale": "zh-CN",
                }
            )
        assert emulated["ok"] is True
        assert calls[-1]["_action"] == "emulate"
        assert calls[-1]["viewport"]["width"] == 390
        assert calls[-1]["colorScheme"] == "dark"
        assert calls[-1]["reducedMotion"] == "reduce"
        assert calls[-1]["forcedColors"] == "active"
        assert calls[-1]["prefersContrast"] == "more"
        assert calls[-1]["geolocation"] == {"latitude": 39.9042, "longitude": 116.4074, "accuracy": 30}
        assert calls[-1]["timezone"] == "Asia/Shanghai"
        assert calls[-1]["locale"] == "zh-CN"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            reset = await _tool_desktop_browser({"action": "emulate", "reset": True})
        assert reset["ok"] is True
        assert calls[-1]["reset"] is True

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            waited = await _tool_desktop_browser(
                {"action": "wait_for_download", "fileNameContains": "报表.csv", "state": "complete"}
            )
        assert waited["ok"] is True
        assert calls[-1]["_action"] == "wait_for_download"
        assert calls[-1]["timeoutMs"] == 15000
        assert calls[-1]["timeout"] >= 20000
        assert calls[-1]["fileNameContains"] == "报表.csv"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            waited_long = await _tool_desktop_browser(
                {"action": "wait_for_download", "timeoutMs": 90000, "timeout": 20000}
            )
        assert waited_long["ok"] is True
        assert calls[-1]["timeoutMs"] == 90000
        assert calls[-1]["timeout"] >= 95000

        invalid = await _tool_desktop_browser({"action": "wait_for_download", "timeoutMs": "abc"})
        assert invalid["ok"] is False
        assert invalid["errorCode"] == "INVALID_ARGUMENT"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            audited = await _tool_desktop_browser(
                {
                    "action": "audit",
                    "categories": ["seo", "a11y"],
                    "includePassed": True,
                    "maxExamples": 3,
                    "frameId": "f1",
                }
            )
        assert audited["ok"] is True
        assert calls[-1]["_action"] == "audit"
        assert calls[-1]["categories"] == ["seo", "a11y"]
        assert calls[-1]["includePassed"] is True
        assert calls[-1]["maxExamples"] == 3
        assert calls[-1]["frameId"] == "f1"

    async def test_workflow_forwarding_and_run_timeout(self):
        """第十三轮:workflow 各操作原样透传;run 抬整单超时,非法 timeout 拒收。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append({"_action": action, **dict(arguments)})
            return {"ok": True, "result": {"success": True, "data": {}}}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            started = await _tool_desktop_browser(
                {"action": "workflow", "operation": "record_start", "name": "每日签到"}
            )
            stopped = await _tool_desktop_browser(
                {"action": "workflow", "operation": "record_stop", "description": "每天运行"}
            )
            listed = await _tool_desktop_browser({"action": "workflow", "operation": "list"})
            got = await _tool_desktop_browser({"action": "workflow", "operation": "get", "id": "wf-1"})
            deleted = await _tool_desktop_browser({"action": "workflow", "operation": "delete", "id": "wf-1"})
        for out in (started, stopped, listed, got, deleted):
            assert out["ok"] is True
            assert calls[-1]["_action"] == "workflow"
        assert calls[-5]["operation"] == "record_start"
        assert calls[-5]["name"] == "每日签到"
        assert calls[-4]["operation"] == "record_stop"
        assert calls[-4]["description"] == "每天运行"
        assert calls[-1]["id"] == "wf-1"

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ran = await _tool_desktop_browser(
                {
                    "action": "workflow",
                    "operation": "run",
                    "name": "每日签到",
                    "vars": {"账号": "alice"},
                    "stepDelayMs": 50,
                    "stopOnError": False,
                }
            )
        assert ran["ok"] is True
        assert calls[-1]["_action"] == "workflow"
        assert calls[-1]["operation"] == "run"
        assert calls[-1]["vars"] == {"账号": "alice"}
        assert calls[-1]["stepDelayMs"] == 50
        assert calls[-1]["stopOnError"] is False
        assert calls[-1]["timeout"] == 120000

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            ran_long = await _tool_desktop_browser(
                {"action": "workflow", "operation": "run", "id": "wf-1", "timeout": 250000}
            )
        assert ran_long["ok"] is True
        assert calls[-1]["timeout"] == 250000

        bad = await _tool_desktop_browser(
            {"action": "workflow", "operation": "run", "id": "wf-1", "timeout": "abc"}
        )
        assert bad["ok"] is False
        assert bad["errorCode"] == "INVALID_ARGUMENT"

    async def test_network_debug_rules_and_har_forwarding(self):
        """第十四轮：mock/redirect/改头规则与 HAR 导出参数原样透传。"""
        calls: list[dict] = []

        async def _fake(category, action, arguments):
            calls.append({"category": category, "action": action, **dict(arguments)})
            return {"ok": True}

        with patch("app.services.mcp_server._tool_agent_control", _fake):
            added = await _tool_desktop_browser(
                {
                    "action": "request_rules",
                    "operation": "add",
                    "pattern": "*/api/user",
                    "ruleAction": "mock",
                    "status": 201,
                    "headers": {"X-Mock": "1"},
                    "contentType": "application/json",
                    "body": "{\"ok\":true}",
                }
            )
            assert added["ok"] is True
            assert calls[-1]["action"] == "request_rules"
            assert calls[-1]["ruleAction"] == "mock"
            assert calls[-1]["body"] == "{\"ok\":true}"

            redirect = await _tool_desktop_browser(
                {
                    "action": "request_rules",
                    "operation": "add",
                    "pattern": "*/old",
                    "ruleAction": "redirect",
                    "redirectTo": "http://127.0.0.1:8798/new",
                }
            )
            assert redirect["ok"] is True
            assert calls[-1]["redirectTo"] == "http://127.0.0.1:8798/new"

            headers = await _tool_desktop_browser(
                {
                    "action": "request_rules",
                    "operation": "add",
                    "pattern": "*/api/echo",
                    "ruleAction": "allow",
                    "requestHeaders": {"X-Debug": "1"},
                    "removeRequestHeaders": ["User-Agent"],
                }
            )
            assert headers["ok"] is True
            assert calls[-1]["requestHeaders"] == {"X-Debug": "1"}
            assert calls[-1]["removeRequestHeaders"] == ["User-Agent"]

            exported = await _tool_desktop_browser(
                {
                    "action": "network_har",
                    "filter": "api",
                    "limit": 50,
                    "includeBodies": True,
                    "redact": True,
                    "redactQuery": True,
                    "saveTo": "C:\\Temp\\out.har",
                }
            )
            assert exported["ok"] is True
            assert calls[-1]["action"] == "network_har"
            assert calls[-1]["filter"] == "api"
            assert calls[-1]["redact"] is True
            assert calls[-1]["redactQuery"] is True
            assert calls[-1]["includeBodies"] is True
            assert calls[-1]["saveTo"] == "C:\\Temp\\out.har"

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
