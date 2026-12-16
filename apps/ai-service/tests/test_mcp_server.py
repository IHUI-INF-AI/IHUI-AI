# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""mcp_server.py 单元测试:工具 + 3 个资源 + 3 个提示词 + MCPServer。

测试覆盖:
- 数据模型: MCPTool/MCPResource/MCPPrompt 字段
- 工具实现(桩): 成功路径 + 边界 + 错误参数
- MCPServer: list_tools/call_tool(已知/未知/异常)/list_resources/read_resource(3 个已知 + 未知)/list_prompts/invoke_prompt
- _parse_ddg_lite_html: HTML 解析(含 uddg redirect/相对 URL/空结果)
- _render_prompt: 3 个提示词模板渲染
"""

from __future__ import annotations

import json
import os as _os
import shutil
import subprocess
from unittest.mock import AsyncMock, patch

import pytest

# 项目根目录(tests/ → ai-service/ → apps/ → IHUI-AI/)
# 2026-12-04 修:原实现只 dirname 三次,算出的是 apps/ —— git_operations 的 repo 与
# MCP_WORKSPACE_ROOTS 都指向它,git status 在非仓库目录必失败(3 条用例恒红)。
_REPO = _os.path.dirname(
    _os.path.dirname(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))))
)

from app.services.mcp_server import (
    _INTERNAL_TOOL_HANDLER_NAMES,
    _MODEL_HIDDEN_TOOL_ALIASES,
    _PROMPTS,
    _RESOURCES,
    _TOOL_HANDLERS,
    _TOOLS,
    MCPPrompt,
    MCPResource,
    MCPServer,
    MCPTool,
    _parse_ddg_lite_html,
    _render_prompt,
    _tool_analyze_code,
    _tool_db_query,
    _tool_file_search,
    _tool_generate_test,
    _tool_git_operations,
    _tool_investigate_codebase,
    _tool_knowledge_lookup,
    _tool_read_file,
    _tool_run_command,
    _tool_search_codebase,
    _tool_search_web,
    _tool_web_search,
    _tool_write_file,
    mcp_server,
)


@pytest.fixture(autouse=True)
def _tmp_path_is_workspace_root(monkeypatch, tmp_path):
    """AIS-080:search/index 入口现在过工作区白名单;本模块用 tmp_path 造树,登记为根。"""
    from app.services import mcp_server as _mcp_module

    real = _mcp_module._get_workspace_roots
    monkeypatch.setattr(
        _mcp_module,
        "_get_workspace_roots",
        lambda: [str(tmp_path.resolve()), *real()],
    )


# =============================================================================
# 数据模型
# =============================================================================

def test_mcp_tool_dataclass_fields():
    """MCPTool 数据类包含 name/description/input_schema 三个字段。"""
    t = MCPTool(name="x", description="d", input_schema={"type": "object"})
    assert t.name == "x"
    assert t.description == "d"
    assert t.input_schema == {"type": "object"}


def test_mcp_resource_dataclass_fields():
    """MCPResource 数据类字段 + 默认 mime_type。"""
    r = MCPResource(uri="u", name="n", description="d")
    assert r.uri == "u"
    assert r.name == "n"
    assert r.description == "d"
    assert r.mime_type == "application/json"  # 默认值


def test_mcp_prompt_dataclass_fields():
    """MCPPrompt 数据类字段。"""
    p = MCPPrompt(name="x", description="d", arguments=[])
    assert p.name == "x"
    assert p.description == "d"
    assert p.arguments == []


# =============================================================================
# 工具注册表
# =============================================================================

def test_tools_count_matches_registry():
    """_TOOLS 与 _TOOL_HANDLERS 双射(仅允许登记过的内部回调多出处理器)。"""
    tool_names = {t.name for t in _TOOLS}
    assert set(_TOOL_HANDLERS) == tool_names | set(_INTERNAL_TOOL_HANDLER_NAMES)
    assert len(tool_names) == len(_TOOLS)  # 工具名不得重复
    assert len(_TOOLS) >= 11  # 至少保留原始 11 个工具


@pytest.mark.parametrize(
    "name",
    ["search_codebase", "knowledge_lookup", "read_file", "write_file", "run_command", "web_search",
     "search_web", "analyze_code", "generate_test", "file_search",
     "git_operations", "db_query"],
)
def test_tool_registered(name):
    """每个工具在 _TOOLS 和 _TOOL_HANDLERS 中均存在。"""
    tool_names = {t.name for t in _TOOLS}
    assert name in tool_names
    assert name in _TOOL_HANDLERS


def test_tool_input_schema_has_type_object():
    """每个工具的 input_schema 含 type=object。"""
    for t in _TOOLS:
        assert t.input_schema.get("type") == "object", f"{t.name} schema 无 type=object"
        assert "properties" in t.input_schema, f"{t.name} schema 无 properties"


def test_tool_has_description():
    """每个工具有非空 description。"""
    for t in _TOOLS:
        assert t.description, f"{t.name} 无 description"


def test_read_file_advertises_paging_args():
    """read_file 广告分页参数:模型能看见 offset/limit,才可能对大文件分页。"""
    from app.services import mcp_server as mcp_server_module

    tool = next(t for t in _TOOLS if t.name == "read_file")
    props = tool.input_schema["properties"]
    assert props["offset"]["type"] == "integer"
    # 2026-12-07 起 offset 下限放开到 0(服务端按 1 处理):模型常把"首行"写成 0,
    # 下限写 1 会让它先吃一次参数校验失败再改口,白烧一轮。
    assert props["offset"]["minimum"] == 0
    assert props["limit"]["maximum"] == mcp_server_module._READ_WINDOW_MAX_LINES
    assert tool.input_schema["required"] == ["path"]


def test_vision_analyze_advertises_local_image_path():
    """vision_analyze 的本地路径腿必须在 schema 里,否则实现存在但模型不可见。"""
    tool = next(t for t in _TOOLS if t.name == "vision_analyze")
    props = tool.input_schema["properties"]
    assert "image_path" in props
    assert "image_base64" in props
    assert "image_url" in props
    # 四选一由实现校验,schema 只硬性要求 task
    assert tool.input_schema["required"] == ["task"]


# =============================================================================
# 工具实现: search_codebase (真实文件系统代码符号搜索)
# =============================================================================

async def test_tool_search_codebase_empty_query():
    """空查询返回 ok=False。"""
    out = await _tool_search_codebase({"query": ""})
    assert out["tool"] == "search_codebase"
    assert out["ok"] is False
    assert "空" in out["message"]
    assert out["matches"] == []


async def test_tool_search_codebase_nonexistent_path():
    """根外路径(即使不存在)在 AIS-080 后先被工作区白名单拒绝。"""
    out = await _tool_search_codebase({"query": "foo", "path": "/nonexistent/xyz/abc"})
    assert out["ok"] is False
    assert out["errorCode"] == "PATH_NOT_ALLOWED"


async def test_tool_search_codebase_unreadable_path_is_not_missing(tmp_path, monkeypatch):
    """目录读不到时不能说路径不存在。"""
    monkeypatch.setattr(
        "app.services.mcp_server._classify_path", lambda _path: ("unread", None)
    )
    out = await _tool_search_codebase({"query": "foo", "path": str(tmp_path)})
    assert out["ok"] is False
    assert "路径读不到" in out["message"]
    assert "路径不存在" not in out["message"]


async def test_tool_search_codebase_path_is_file(tmp_path):
    """路径是文件而非目录时返回 ok=False。"""
    f = tmp_path / "f.py"
    f.write_text("x = 1", encoding="utf-8")
    out = await _tool_search_codebase({"query": "foo", "path": str(f)})
    assert out["ok"] is False
    assert "路径不是目录" in out["message"]


async def test_tool_search_codebase_python_def(tmp_path):
    """搜索 Python def 定义。"""
    (tmp_path / "a.py").write_text(
        "def foo():\n    return 1\n\ndef bar():\n    return 2\n",
        encoding="utf-8",
    )
    out = await _tool_search_codebase({"query": "foo", "path": str(tmp_path)})
    assert out["tool"] == "search_codebase"
    assert out["ok"] is True
    assert out["total"] >= 1
    # 应找到 def foo 的定义
    sym_matches = [m for m in out["matches"] if m["symbol_type"] == "def"]
    assert len(sym_matches) >= 1
    assert sym_matches[0]["file"] == "a.py"
    assert sym_matches[0]["line"] == 1
    assert "foo" in sym_matches[0]["code"]


async def test_tool_search_codebase_python_class(tmp_path):
    """搜索 Python class 定义。"""
    (tmp_path / "a.py").write_text(
        "class FooBar:\n    pass\n\nclass Baz:\n    pass\n",
        encoding="utf-8",
    )
    out = await _tool_search_codebase({"query": "FooBar", "path": str(tmp_path)})
    assert out["ok"] is True
    class_matches = [m for m in out["matches"] if m["symbol_type"] == "class"]
    assert len(class_matches) >= 1
    assert "FooBar" in class_matches[0]["code"]


async def test_tool_search_codebase_symbol_type_filter(tmp_path):
    """symbol_type 过滤只返回指定类型。"""
    (tmp_path / "a.py").write_text(
        "def foo():\n    pass\n\nclass foo:\n    pass\n",
        encoding="utf-8",
    )
    out = await _tool_search_codebase({
        "query": "foo", "path": str(tmp_path), "symbol_type": "def",
    })
    assert out["ok"] is True
    # 应只返回 def 类型
    sym_types = {m["symbol_type"] for m in out["matches"]}
    assert "def" in sym_types
    assert "class" not in sym_types


async def test_tool_search_codebase_reference_match(tmp_path):
    """搜索符号引用(非定义)。"""
    (tmp_path / "a.py").write_text(
        "def foo():\n    return 1\n\nresult = foo()\n",
        encoding="utf-8",
    )
    out = await _tool_search_codebase({"query": "foo", "path": str(tmp_path)})
    assert out["ok"] is True
    # 应同时找到定义(line 1)和引用(line 4)
    lines = {m["line"] for m in out["matches"]}
    assert 1 in lines
    assert 4 in lines


async def test_tool_search_codebase_javascript_function(tmp_path):
    """搜索 JS function 定义。"""
    (tmp_path / "a.js").write_text(
        "function hello() {\n  return 1;\n}\n",
        encoding="utf-8",
    )
    out = await _tool_search_codebase({"query": "hello", "path": str(tmp_path)})
    assert out["ok"] is True
    func_matches = [m for m in out["matches"] if m["symbol_type"] == "function"]
    assert len(func_matches) >= 1


async def test_tool_search_codebase_typescript_interface(tmp_path):
    """搜索 TS interface 定义。"""
    (tmp_path / "a.ts").write_text(
        "interface User {\n  name: string;\n}\n",
        encoding="utf-8",
    )
    out = await _tool_search_codebase({"query": "User", "path": str(tmp_path)})
    assert out["ok"] is True
    iface_matches = [m for m in out["matches"] if m["symbol_type"] == "interface"]
    assert len(iface_matches) >= 1


async def test_tool_search_codebase_ignores_dirs(tmp_path):
    """忽略 node_modules/.git 等目录。"""
    (tmp_path / "node_modules" / "pkg").mkdir(parents=True)
    (tmp_path / "node_modules" / "pkg" / "index.js").write_text(
        "function foo() { return 1; }\n", encoding="utf-8",
    )
    (tmp_path / "main.py").write_text("def foo():\n    pass\n", encoding="utf-8")
    out = await _tool_search_codebase({"query": "foo", "path": str(tmp_path)})
    # 只匹配 main.py,不匹配 node_modules
    paths = {m["path"] for m in out["matches"]}
    assert all("node_modules" not in p for p in paths)
    assert any("main.py" in p for p in paths)


async def test_tool_search_codebase_pattern_filter(tmp_path):
    """pattern 过滤只搜索指定文件。"""
    (tmp_path / "a.py").write_text("def foo():\n    pass\n", encoding="utf-8")
    (tmp_path / "b.js").write_text("function foo() { return 1; }\n", encoding="utf-8")
    out = await _tool_search_codebase({
        "query": "foo", "path": str(tmp_path), "pattern": "*.py",
    })
    assert out["ok"] is True
    files = {m["file"] for m in out["matches"]}
    assert "a.py" in files
    assert "b.js" not in files


async def test_tool_search_codebase_max_results(tmp_path):
    """max_results 限制返回数量。"""
    for i in range(20):
        (tmp_path / f"f{i}.py").write_text(
            f"def foo{i}():\n    pass\nfoo{i}()\n", encoding="utf-8",
        )
    out = await _tool_search_codebase({
        "query": "foo", "path": str(tmp_path), "max_results": 3,
    })
    assert out["ok"] is True
    assert out["total"] <= 3
    assert out["truncated"] is True


async def test_tool_search_codebase_no_match(tmp_path):
    """无匹配返回 0。"""
    (tmp_path / "a.py").write_text("def bar():\n    pass\n", encoding="utf-8")
    out = await _tool_search_codebase({"query": "nonexistent_xyz", "path": str(tmp_path)})
    assert out["ok"] is True
    assert out["total"] == 0
    assert out["matches"] == []


async def test_tool_search_codebase_match_contains_preview(tmp_path):
    """匹配项含 path/file/line/symbol_type/code/preview 字段。"""
    (tmp_path / "a.py").write_text("def foo():\n    return 1\n", encoding="utf-8")
    out = await _tool_search_codebase({"query": "foo", "path": str(tmp_path)})
    assert out["ok"] is True
    if out["matches"]:
        m = out["matches"][0]
        assert "path" in m
        assert "file" in m
        assert "line" in m
        assert "symbol_type" in m
        assert "code" in m
        assert "preview" in m


# =============================================================================
# 工具实现: read_file / write_file (真实 IO,用 tmp_path)
# =============================================================================

async def test_tool_read_file_success(tmp_path, monkeypatch):
    f = tmp_path / "sample.txt"
    f.write_text("hello world", encoding="utf-8")
    # 绕过工作区白名单校验(tmp_path 是 pytest 临时目录,不在白名单内)
    monkeypatch.setattr("app.services.mcp_server._validate_path_in_workspace", lambda p: (True, str(p)))
    out = await _tool_read_file({"path": str(f)})
    assert out["ok"] is True
    assert out["content"] == "hello world"
    assert out["path"] == str(f)


async def test_tool_read_file_not_found():
    out = await _tool_read_file({"path": "/nonexistent/path/xyz.txt"})
    assert out["ok"] is False
    assert "content" in out
    assert "error" in out


async def test_tool_write_file_success(tmp_path, monkeypatch):
    f = tmp_path / "out.txt"
    # 绕过工作区白名单校验(tmp_path 是 pytest 临时目录,不在白名单内)
    # 写路径经 _validate_write_path_in_workspace 以 (path, extra_roots) 两参转调校验器,
    # 桩签名必须与生产同形(D201 会话级附加目录集)。
    monkeypatch.setattr(
        "app.services.mcp_server._validate_path_in_workspace",
        lambda p, extra_roots=None: (True, str(p)),
    )
    out = await _tool_write_file({"path": str(f), "content": "data"})
    assert out["ok"] is True
    assert out["bytes_written"] == 4
    assert f.read_text(encoding="utf-8") == "data"


async def test_tool_write_file_failure():
    out = await _tool_write_file({"path": "/root/forbidden/xyz.txt", "content": "x"})
    assert out["ok"] is False
    assert "error" in out


# =============================================================================
# 工具实现: run_command (真实 subprocess,白名单 + 超时)
# =============================================================================

async def test_tool_run_command_empty_command():
    """空命令返回 ok=False。"""
    out = await _tool_run_command({"command": ""})
    assert out["tool"] == "run_command"
    assert out["ok"] is False
    assert "命令为空" in out["message"]


async def test_tool_run_command_disallowed_command():
    """不在白名单的命令返回 ok=False。"""
    out = await _tool_run_command({"command": "rm -rf /"})
    assert out["ok"] is False
    # rm 既匹配危险模式又在白名单外,任一拦截即可
    assert "禁止" in out["message"] or "白名单" in out["message"]


async def test_tool_run_command_dangerous_rm():
    """rm 命令被危险模式拦截。"""
    out = await _tool_run_command({"command": "rm file.txt"})
    assert out["ok"] is False
    assert "禁止" in out["message"]


async def test_tool_run_command_dangerous_redirect():
    """输出重定向被拦截。"""
    out = await _tool_run_command({"command": "ls > file.txt"})
    assert out["ok"] is False
    assert "禁止" in out["message"]


async def test_tool_run_command_dangerous_pipe():
    """管道被拦截。"""
    out = await _tool_run_command({"command": "ls | grep foo"})
    assert out["ok"] is False
    assert "禁止" in out["message"]


async def test_tool_run_command_dangerous_chain():
    """命令链(;)被拦截。"""
    out = await _tool_run_command({"command": "ls; rm file"})
    assert out["ok"] is False
    assert "禁止" in out["message"]


async def test_tool_run_command_dangerous_curl():
    """curl 被拦截。"""
    out = await _tool_run_command({"command": "curl http://example.com"})
    assert out["ok"] is False
    assert "禁止" in out["message"]


async def test_tool_run_command_dangerous_command_substitution():
    """命令替换 $(...) 被拦截。"""
    out = await _tool_run_command({"command": "echo $(whoami)"})
    assert out["ok"] is False
    assert "禁止" in out["message"]


async def test_tool_run_command_echo():
    """echo 命令(白名单内)真实执行成功。"""
    out = await _tool_run_command({"command": "echo hello"})
    assert out["tool"] == "run_command"
    assert out["ok"] is True, repr(out)
    assert out["exit_code"] == 0
    assert "hello" in out["stdout"]


async def test_tool_run_command_python_version(tmp_path):
    """python --version 真实执行(白名单内)。"""
    out = await _tool_run_command({"command": "python --version"})
    assert out["tool"] == "run_command"
    # python 命令在白名单内,执行成功或失败取决于环境
    assert "exit_code" in out
    # stdout 或 stderr 应包含 Python 版本信息
    combined = (out.get("stdout", "") + out.get("stderr", "")).lower()
    assert "python" in combined or out["exit_code"] != 0


async def test_tool_run_command_echo_with_cwd(tmp_path, monkeypatch):
    """cwd 参数指定工作目录。"""
    # tmp_path 不在工作区白名单,mock 校验绕过(测试 cwd 透传,非安全校验)
    monkeypatch.setattr(
        "app.services.mcp_server._validate_path_in_workspace",
        lambda p: (True, str(p)),
    )
    out = await _tool_run_command({
        "command": "echo test",
        "cwd": str(tmp_path),
    })
    assert out["ok"] is True, repr(out)
    assert "test" in out["stdout"]


async def test_tool_run_command_git_status_on_real_repo(tmp_path, monkeypatch):
    """在临时 git 仓库执行 git status(自包含,不依赖真实大仓规模)。

    2026-12-05 修:原实现直接在 C:\\IHUI-AI 跑 git status,真实仓库有数百个
    未提交文件,v1 索引状态下单次 git status 超过 60s 命令上限而恒红。
    改为 tmp_path 里 git init 的小仓库,判据(命令透传 + 退出码)不变。
    """
    if shutil.which("git") is None:
        pytest.skip("git 不在 PATH")
    repo = tmp_path / "mini"
    repo.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=str(repo), check=True)
    (repo / "a.txt").write_text("x", encoding="utf-8")
    monkeypatch.setattr(
        "app.services.mcp_server._validate_path_in_workspace",
        lambda p: (True, str(p)),
    )
    out = await _tool_run_command({
        "command": "git status",
        "cwd": str(repo),
    })
    assert out["tool"] == "run_command"
    assert out["ok"] is True, repr(out)
    assert out["exit_code"] == 0
    # git status 输出应包含 branch 信息或文件状态
    assert len(out["stdout"]) > 0


async def test_tool_run_command_nonexistent_command():
    """白名单内但不存在的命令返回 ok=False。"""
    # pytest 在 ai-service 环境应存在,但用一个绝对不存在的路径测试
    out = await _tool_run_command({"command": "ls /nonexistent/path/xyz/abc"})
    # ls 命令存在,但路径不存在,退出码非 0
    assert out["tool"] == "run_command"
    assert out["exit_code"] != 0 or out["ok"] is False


# =============================================================================
# 工具实现: web_search (复用 search_web 的 DuckDuckGo 逻辑)
# =============================================================================

async def test_tool_web_search_empty_query():
    """空查询返回 ok + 空结果。"""
    out = await _tool_web_search({"query": ""})
    assert out["tool"] == "web_search"
    assert out["query"] == ""
    assert out["results"] == []
    assert "空" in out["message"]


async def test_tool_web_search_default_max_results():
    """默认 max_results=5。"""
    out = await _tool_web_search({"query": "test"})
    assert out["tool"] == "web_search"
    assert out["max_results"] == 5
    # 应透传 search_web 的结果(可能成功也可能因无网络失败,但字段齐全)
    assert "results" in out
    assert "total" in out
    assert "message" in out


async def test_tool_web_search_custom_max_results():
    """自定义 max_results。"""
    out = await _tool_web_search({"query": "test", "max_results": 3})
    assert out["max_results"] == 3


async def test_tool_web_search_returns_list_results():
    """results 字段为 list 类型。"""
    out = await _tool_web_search({"query": "python"})
    assert isinstance(out["results"], list)


# =============================================================================
# 工具实现: search_web (真实 HTTP,测试边界 + 空查询,不发网络)
# =============================================================================

async def test_tool_search_web_empty_query():
    out = await _tool_search_web({"query": ""})
    assert out["tool"] == "search_web"
    assert out["results"] == []
    assert "空" in out["message"]


async def test_tool_search_web_default_max_results():
    """未传 max_results 时默认 5。"""
    # 不实际发请求,仅验证默认值透传(会尝试网络调用,可能失败但字段齐全)
    out = await _tool_search_web({"query": "test"})
    assert out["tool"] == "search_web"
    assert out["max_results"] == 5


# =============================================================================
# 工具实现: analyze_code
# =============================================================================

async def test_tool_analyze_code_basic():
    code = "print('hello')\n# comment\n\nx = 1"
    out = await _tool_analyze_code({"code": code, "language": "python"})
    assert out["tool"] == "analyze_code"
    assert out["language"] == "python"
    assert out["metrics"]["lines"] == 4
    assert out["metrics"]["chars"] == len(code)
    assert out["metrics"]["blank_lines"] == 1
    assert out["metrics"]["comment_lines"] == 1


async def test_tool_analyze_code_default_language():
    out = await _tool_analyze_code({"code": "x"})
    assert out["language"] == "text"


async def test_tool_analyze_code_empty():
    """空代码必须诚实拒绝:ok=False + 原因,不得伪造一份全 0 的 metrics 冒充分析过。

    现行契约(V3 #50 桩转正;同一契约由 tests/test_tool_stub_graduation.py::
    test_analyze_code_empty_code_rejected 从"不得返回空壳成功"一侧钉住)。
    """
    out = await _tool_analyze_code({"code": ""})
    assert out["tool"] == "analyze_code"
    assert out["ok"] is False
    assert "不能为空" in out["error"]
    # 关键负向:没有真做过统计,就不许出现 metrics 字段
    assert "metrics" not in out


async def test_tool_analyze_code_comment_styles():
    """多种注释风格: # // -- /* *"""
    code = "# hash\n// slash\n-- sql\n/* block start\n* continuation\n"
    out = await _tool_analyze_code({"code": code, "language": "mixed"})
    assert out["metrics"]["comment_lines"] == 5


# =============================================================================
# 工具实现: generate_test
# =============================================================================

# 占位模板(test_placeholder)已于 V3 #50「桩转正」整体废除:generate_test 必须由
# LLM 真实生成,LLM 不可用时诚实 ok=False。因此本组用例一律注入假网关响应
# (镜像 tests/test_tool_stub_graduation.py::_patch_llm 的做法),绝不触发真实网络。

_FAKE_PYTEST_TEST_CODE = '''\
from source import f


def test_f_returns_one():
    assert f() == 1


def test_f_is_not_none():
    assert f() is not None
'''

_FAKE_UNITTEST_TEST_CODE = '''\
import unittest

from source import helper


class TestHelper(unittest.TestCase):
    def test_helper(self):
        self.assertTrue(callable(helper))
'''


def _patch_llm(monkeypatch, response):
    """注入假 llm_gateway.complete,绝不触发真实网络。"""
    from app.core.llm_gateway import llm_gateway

    async def fake_complete(messages, model=None, **kwargs):
        return response

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)


async def test_tool_generate_test_template(monkeypatch):
    """Python 缺省框架 = pytest,且 LLM 真实产物原样进返回体(占位模板不得复存)。"""
    _patch_llm(
        monkeypatch,
        {"content": _FAKE_PYTEST_TEST_CODE, "model": "fake/test-model", "stub": False},
    )
    out = await _tool_generate_test({"code": "def f():\n    return 1", "language": "python"})
    assert out["tool"] == "generate_test"
    assert out["language"] == "python"
    assert out["framework"] == "pytest"
    assert out["ok"] is True
    assert "def test_f_returns_one" in out["test_code"]
    # 被测源码的符号经 prompt 交给模型,产物按约定从 source 引入
    assert "from source import f" in out["test_code"]
    # 关键回归:占位模板绝不允许再出现在产物里
    assert "test_placeholder" not in out["test_code"]
    if out.get("executed"):
        # pytest 真跑:两条用例都应通过
        assert out["execution"]["runner"] == "pytest"
        assert out["execution"]["passed"] == 2
    else:
        # 执行环境缺失时的降级必须如实标注,不得冒充"已执行"
        assert out["execution"]["runner"].startswith("syntax-check")


async def test_tool_generate_test_custom_framework(monkeypatch):
    """显式指定 framework 必须被尊重(不被 pytest 缺省值覆盖),且产物来自 LLM。"""
    _patch_llm(
        monkeypatch,
        {"content": _FAKE_UNITTEST_TEST_CODE, "model": "fake/test-model", "stub": False},
    )
    out = await _tool_generate_test({"code": "x", "framework": "unittest"})
    assert out["framework"] == "unittest"
    assert "unittest" in out["test_code"]


# =============================================================================
# 工具实现: file_search (真实文件系统搜索)
# =============================================================================

async def test_tool_file_search_filename_only(tmp_path):
    """无 query 时按文件名 pattern 匹配,返回文件信息。"""
    (tmp_path / "a.py").write_text("x = 1", encoding="utf-8")
    (tmp_path / "b.txt").write_text("hello", encoding="utf-8")
    (tmp_path / "c.py").write_text("y = 2", encoding="utf-8")
    out = await _tool_file_search({"path": str(tmp_path), "pattern": "*.py"})
    assert out["tool"] == "file_search"
    assert out["ok"] is True
    assert out["total"] == 2
    files = {m["file"] for m in out["matches"]}
    assert files == {"a.py", "c.py"}
    # 每个 match 含 path/file/size
    assert all("path" in m and "file" in m and "size" in m for m in out["matches"])


async def test_tool_file_search_with_content_query(tmp_path):
    """有 query 时按文件内容匹配,返回行号 + 预览。"""
    (tmp_path / "a.py").write_text("def foo():\n    return 1\n# foo here", encoding="utf-8")
    (tmp_path / "b.py").write_text("def bar():\n    return 2", encoding="utf-8")
    out = await _tool_file_search({"query": "foo", "path": str(tmp_path), "pattern": "*.py"})
    assert out["ok"] is True
    assert out["total"] == 1
    m = out["matches"][0]
    assert m["file"] == "a.py"
    assert 1 in m["line_numbers"]
    assert 3 in m["line_numbers"]
    assert "foo" in m["preview"]


async def test_tool_file_search_nonexistent_path():
    """路径不存在时返回 ok=False。"""
    out = await _tool_file_search({"path": "/nonexistent/xyz/abc"})
    assert out["ok"] is False
    assert "路径不存在" in out["message"]


async def test_tool_file_search_unreadable_path_is_not_missing(tmp_path, monkeypatch):
    """目录读不到时不能说路径不存在,也不把名单交成空成功。"""
    monkeypatch.setattr(
        "app.services.mcp_server._classify_path", lambda _path: ("unread", None)
    )
    out = await _tool_file_search({"path": str(tmp_path)})
    assert out["ok"] is False
    assert out["matches"] == []
    assert "路径读不到" in out["message"]
    assert "路径不存在" not in out["message"]


async def test_tool_file_search_path_is_file(tmp_path):
    """路径是文件而非目录时返回 ok=False。"""
    f = tmp_path / "file.txt"
    f.write_text("x", encoding="utf-8")
    out = await _tool_file_search({"path": str(f)})
    assert out["ok"] is False
    assert "不是目录" in out["message"]


async def test_tool_file_search_max_results(tmp_path):
    """max_results 限制返回数量。"""
    for i in range(10):
        (tmp_path / f"f{i}.txt").write_text("x", encoding="utf-8")
    out = await _tool_file_search({"path": str(tmp_path), "pattern": "*.txt", "max_results": 3})
    assert out["ok"] is True
    assert out["total"] == 3
    assert out["truncated"] is True


async def test_tool_file_search_ignores_binary_files(tmp_path):
    """忽略二进制文件扩展名。"""
    (tmp_path / "a.png").write_bytes(b"\x89PNG\r\n\x1a\n")
    (tmp_path / "b.txt").write_text("hello", encoding="utf-8")
    out = await _tool_file_search({"path": str(tmp_path)})
    files = {m["file"] for m in out["matches"]}
    assert "b.txt" in files
    assert "a.png" not in files


async def test_tool_file_search_ignores_dirs(tmp_path):
    """忽略 node_modules/.git 等目录。"""
    (tmp_path / "node_modules" / "pkg").mkdir(parents=True)
    (tmp_path / "node_modules" / "pkg" / "index.js").write_text("x", encoding="utf-8")
    (tmp_path / "main.py").write_text("y = 1", encoding="utf-8")
    out = await _tool_file_search({"path": str(tmp_path), "pattern": "*.py"})
    files = {m["file"] for m in out["matches"]}
    assert "main.py" in files
    # node_modules 下的文件不应出现
    assert all("node_modules" not in m["path"] for m in out["matches"])


def _patch_clean_enumeration(monkeypatch):
    """平台无关:保留真实 os.walk 枚举与真实缺口检测,但中和'ripgrep 未解析'这条
    仅由平台是否装了 rg 决定的 provenance 注记 —— 它不该让'完全枚举的零命中'在
    没有 rg 的机器上被误判为不可靠(ok=False)或吞掉零结果指引。真实缺口(unread_dirs)
    仍如实保留。rg 缺失/降级本身由 test_file_search_ripgrep_v75 覆盖,不必在本模块重复。"""
    from app.services import rg_fallback_parity as _rgp
    from app.services.rg_fallback_parity import EnumerationProvenance

    def _clean_enumerate(root, *, ignored_dirs, suffixes, max_files=None, prefer_rg=True):
        paths, prov = _rgp.enumerate_with_walk(
            root, ignored_dirs=ignored_dirs, suffixes=suffixes, max_files=max_files
        )
        real_gap = (
            f"有 {prov.unread_dirs} 个目录读不到,不能把枚举说成完整"
            if prov.unread_dirs
            else None
        )
        clean = EnumerationProvenance(
            engine=prov.engine,
            duration_s=prov.duration_s,
            counted=prov.counted,
            unread_dirs=prov.unread_dirs,
            degraded_reason=real_gap,
        )
        return sorted(paths), clean

    monkeypatch.setattr(_rgp, "enumerate_code_files", _clean_enumerate)


async def test_tool_file_search_empty_dir(tmp_path, monkeypatch):
    """空目录返回 0 匹配。"""
    _patch_clean_enumeration(monkeypatch)
    out = await _tool_file_search({"path": str(tmp_path)})
    assert out["ok"] is True
    assert out["total"] == 0
    assert out["matches"] == []


async def test_tool_file_search_no_pattern_match(tmp_path, monkeypatch):
    """pattern 不匹配任何文件时返回 0。"""
    _patch_clean_enumeration(monkeypatch)
    (tmp_path / "a.txt").write_text("x", encoding="utf-8")
    out = await _tool_file_search({"path": str(tmp_path), "pattern": "*.nonexistent"})
    assert out["ok"] is True
    assert out["total"] == 0


# =============================================================================
# 工具实现: git_operations (真实 git 命令)
# =============================================================================

def _init_mini_repo(tmp_path):
    """建一个自包含的小 git 仓库(含一条提交),供 git_operations 用例使用。

    2026-12-05 修:原先三条用例都在真实仓根跑,status 在数百未提交文件下
    超过 60s 命令上限恒红;小仓库判据(命令透传 + 退出码 + 输出非空)不变。
    """
    repo = tmp_path / "mini"
    repo.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=str(repo), check=True)
    subprocess.run(
        ["git", "-c", "user.email=t@example.com", "-c", "user.name=t",
         "commit", "-q", "--allow-empty", "-m", "init"],
        cwd=str(repo), check=True,
    )
    return repo


async def test_tool_git_operations_status_on_real_repo(tmp_path, monkeypatch):
    """在临时 git 仓库执行 git status(自包含,不依赖真实大仓规模)。"""
    if shutil.which("git") is None:
        pytest.skip("git 不在 PATH")
    repo = _init_mini_repo(tmp_path)
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(repo))
    out = await _tool_git_operations({"action": "status", "repo": str(repo)})
    assert out["tool"] == "git_operations"
    assert out["action"] == "status"
    assert out["repo"] == str(repo)
    # git 命令应成功(临时仓库是合法 git 仓库)
    assert out["ok"] is True, repr(out)
    assert out["exit_code"] == 0
    assert isinstance(out["output"], str)


async def test_tool_git_operations_log_on_real_repo(tmp_path, monkeypatch):
    """在临时 git 仓库执行 git log。"""
    if shutil.which("git") is None:
        pytest.skip("git 不在 PATH")
    repo = _init_mini_repo(tmp_path)
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(repo))
    out = await _tool_git_operations({"action": "log", "repo": str(repo)})
    assert out["ok"] is True, repr(out)
    # log 输出应包含 commit 信息
    assert len(out["output"]) > 0


async def test_tool_git_operations_branch_on_real_repo(tmp_path, monkeypatch):
    """在临时 git 仓库执行 git branch。"""
    if shutil.which("git") is None:
        pytest.skip("git 不在 PATH")
    repo = _init_mini_repo(tmp_path)
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(repo))
    out = await _tool_git_operations({"action": "branch", "repo": str(repo)})
    assert out["ok"] is True, repr(out)


async def test_tool_git_operations_disallowed_action():
    """不允许的 action(push/reset 等)返回 ok=False。"""
    out = await _tool_git_operations({"action": "push", "repo": _REPO})
    assert out["ok"] is False
    assert "不允许" in out["message"]
    assert "status" in out["message"]  # 列出允许的操作


async def test_tool_read_file_unreadable_is_not_missing(tmp_path, monkeypatch):
    target = tmp_path / "keep.txt"
    target.write_text("keep\n", encoding="utf-8")
    monkeypatch.setattr(
        "app.services.mcp_server._validate_path_in_workspace",
        lambda _path: (True, str(target)),
    )
    monkeypatch.setattr(
        "app.services.mcp_server._classify_path", lambda _path: ("unread", None)
    )
    out = await _tool_read_file({"path": str(target)})
    assert out["ok"] is False
    assert out["errorCode"] == "UNREADABLE"
    assert out["content"] == ""
    assert target.read_text(encoding="utf-8") == "keep\n"


async def test_tool_git_operations_unreadable_repo_is_not_missing(tmp_path, monkeypatch):
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    monkeypatch.setattr(
        "app.services.mcp_server._classify_path", lambda _path: ("unread", None)
    )
    out = await _tool_git_operations({"action": "status", "repo": str(tmp_path)})
    assert out["ok"] is False
    assert "读不到" in out["message"]
    assert out["output"] == ""


async def test_tool_git_operations_nonexistent_repo(monkeypatch):
    """仓库路径不存在时返回 ok=False。

    2026-11-01 安全强化后路径校验先于存在性校验,白名单外的路径会先吃
    PATH_NOT_IN_WORKSPACE;本用例判的是"白名单内但不存在"这一格,所以把
    不存在的仓放回白名单内构造。
    """
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", _REPO)
    out = await _tool_git_operations({"action": "status", "repo": _os.path.join(_REPO, "nonexistent-repo-xyz")})
    assert out["ok"] is False
    assert "不存在" in out["message"]


async def test_tool_git_operations_default_action(monkeypatch):
    """不传 action 时默认 status。"""
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", _REPO)
    out = await _tool_git_operations({"repo": _REPO})
    assert out["action"] == "status"
    assert out["ok"] is True


async def test_tool_git_operations_show_with_ref(monkeypatch):
    """show 操作使用 ref 参数。"""
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", _REPO)
    out = await _tool_git_operations({"action": "show", "repo": _REPO, "ref": "HEAD"})
    assert out["action"] == "show"
    # show HEAD 应成功
    assert out["ok"] is True


# =============================================================================
# 工具实现: db_query (真实 postgres,安全加固测试)
# =============================================================================

async def test_tool_db_query_no_database_url(monkeypatch):
    """DATABASE_URL 未配置时返回 ok=False。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "")
    out = await _tool_db_query({"sql": "SELECT 1"})
    assert out["tool"] == "db_query"
    assert out["ok"] is False
    assert "DATABASE_URL 未配置" in out["message"]
    assert out["rows"] == []


async def test_tool_db_query_select_allowed(monkeypatch):
    """SELECT 查询通过安全校验(但无数据库连接会失败)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "postgres://nonexistent:5432/db")
    out = await _tool_db_query({"sql": "SELECT 1"})
    # 通过安全校验,但连接失败
    assert out["ok"] is False
    assert "查询失败" in out["message"]
    # 不应返回"仅允许 SELECT"错误
    assert "仅允许" not in out["message"]


async def test_tool_db_query_with_allowed(monkeypatch):
    """WITH (CTE) 查询通过安全校验。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "postgres://nonexistent:5432/db")
    out = await _tool_db_query({"sql": "WITH t AS (SELECT 1) SELECT * FROM t"})
    assert out["ok"] is False
    assert "仅允许" not in out["message"]


async def test_tool_db_query_insert_blocked():
    """INSERT 被阻止。"""
    out = await _tool_db_query({"sql": "INSERT INTO users VALUES (1)"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_update_blocked():
    """UPDATE 被阻止(非 SELECT 开头或含禁止关键词)。"""
    out = await _tool_db_query({"sql": "UPDATE users SET name='x'"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_delete_blocked():
    """DELETE 被阻止。"""
    out = await _tool_db_query({"sql": "DELETE FROM users"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_drop_blocked():
    """DROP 被阻止。"""
    out = await _tool_db_query({"sql": "DROP TABLE users"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_alter_blocked():
    """ALTER 被阻止。"""
    out = await _tool_db_query({"sql": "ALTER TABLE users ADD COLUMN x int"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_create_blocked():
    """CREATE 被阻止。"""
    out = await _tool_db_query({"sql": "CREATE TABLE hack (id int)"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_truncate_blocked():
    """TRUNCATE 被阻止。"""
    out = await _tool_db_query({"sql": "TRUNCATE TABLE users"})
    assert out["ok"] is False
    assert "仅允许" in out["message"] or "禁止关键词" in out["message"]


async def test_tool_db_query_select_with_leading_comment(monkeypatch):
    """带前导注释的 SELECT 通过安全校验。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "postgres://nonexistent:5432/db")
    out = await _tool_db_query({"sql": "-- comment\nSELECT 1"})
    assert "仅允许" not in out["message"]


async def test_tool_db_query_select_with_block_comment(monkeypatch):
    """带块注释的 SELECT 通过安全校验。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "postgres://nonexistent:5432/db")
    out = await _tool_db_query({"sql": "/* block */ SELECT 1"})
    assert "仅允许" not in out["message"]


async def test_tool_db_query_select_with_semicolon(monkeypatch):
    """SELECT 带分号结尾通过安全校验。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "postgres://nonexistent:5432/db")
    out = await _tool_db_query({"sql": "SELECT 1;"})
    assert "仅允许" not in out["message"]


async def test_tool_db_query_empty_sql():
    """空 SQL 被阻止。"""
    out = await _tool_db_query({"sql": ""})
    assert out["ok"] is False
    assert "仅允许" in out["message"]


async def test_tool_db_query_default_max_rows(monkeypatch):
    """默认 max_rows=100,上限 1000。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "database_url", "postgres://nonexistent:5432/db")
    # max_rows=5000 会被截断为 1000
    out = await _tool_db_query({"sql": "SELECT 1", "max_rows": 5000})
    # 连接失败,但安全校验通过
    assert out["ok"] is False
    assert "仅允许" not in out["message"]


async def test_tool_db_query_dangerous_keyword_in_subquery():
    """SELECT 子查询含 UPDATE 关键词被阻止。"""
    out = await _tool_db_query({"sql": "SELECT * FROM (UPDATE users SET x=1) t"})
    assert out["ok"] is False
    assert "禁止关键词" in out["message"]


# =============================================================================
# _parse_ddg_lite_html (纯函数,无网络)
# =============================================================================

def test_parse_ddg_empty_html():
    assert _parse_ddg_lite_html("", 5) == []


def test_parse_ddg_no_results():
    html = "<html><body>no results</body></html>"
    assert _parse_ddg_lite_html(html, 5) == []


def test_parse_ddg_basic_result():
    html = """
    <a class="result-link" href="https://example.com/page">Example Title</a>
    <td class="result-snippet">This is a snippet</td>
    """
    results = _parse_ddg_lite_html(html, 5)
    assert len(results) == 1
    assert results[0]["title"] == "Example Title"
    assert results[0]["url"] == "https://example.com/page"
    assert results[0]["snippet"] == "This is a snippet"


def test_parse_ddg_uddg_redirect():
    """DuckDuckGo redirect URL 提取真实 URL。"""
    html = """
    <a class="result-link" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Freal.com%2Fpath&rut=abc">Real</a>
    <td class="result-snippet">snip</td>
    """
    results = _parse_ddg_lite_html(html, 5)
    assert len(results) == 1
    assert results[0]["url"] == "https://real.com/path"


def test_parse_ddg_relative_protocol_url():
    """// 开头的相对 URL 补 https:。"""
    html = '<a class="result-link" href="//example.com/x">T</a><td class="result-snippet">s</td>'
    results = _parse_ddg_lite_html(html, 5)
    assert results[0]["url"] == "https://example.com/x"


def test_parse_ddg_max_results_limit():
    html = ""
    for i in range(10):
        html += f'<a class="result-link" href="https://x.com/{i}">T{i}</a><td class="result-snippet">s{i}</td>'
    results = _parse_ddg_lite_html(html, 3)
    assert len(results) == 3
    assert results[0]["title"] == "T0"
    assert results[2]["title"] == "T2"


def test_parse_ddg_snippet_truncated_to_300():
    long_snippet = "x" * 500
    html = f'<a class="result-link" href="https://x.com">T</a><td class="result-snippet">{long_snippet}</td>'
    results = _parse_ddg_lite_html(html, 5)
    assert len(results[0]["snippet"]) == 300


def test_parse_ddg_html_tags_stripped_from_title():
    html = '<a class="result-link" href="https://x.com"><b>Bold</b> Title</a><td class="result-snippet">s</td>'
    results = _parse_ddg_lite_html(html, 5)
    assert results[0]["title"] == "Bold Title"


# =============================================================================
# _render_prompt (纯函数)
# =============================================================================

def test_render_prompt_code_review():
    out = _render_prompt("code_review", {"code": "print(1)", "language": "python"})
    assert "审查" in out
    assert "python" in out
    assert "print(1)" in out


def test_render_prompt_bug_fix():
    out = _render_prompt("bug_fix", {"error": "NameError", "code": "x", "language": "py"})
    assert "修复" in out
    assert "NameError" in out
    assert "根因" in out


def test_render_prompt_feature_plan():
    out = _render_prompt("feature_plan", {"feature": "登录", "requirements": "手机号"})
    assert "规划" in out
    assert "登录" in out
    assert "手机号" in out


def test_render_prompt_unknown():
    out = _render_prompt("nonexistent", {})
    assert "未知提示词" in out


def test_render_prompt_default_language():
    out = _render_prompt("code_review", {"code": "x"})
    assert "未指定" in out


# =============================================================================
# 资源注册表
# =============================================================================

def test_resources_count_is_3():
    # 2026-12-08:第八轮把 MCP Apps 的 3 条 `ui://` 资源接进 `_RESOURCES`(共 6 条)。
    # 这里保留"至少三条 JSON 资源"的下限判据,不再锁死绝对值 —— 锁死会让"加资源"
    # 变红,而不是让"资源被截断"变红(与 test_tool_contract_registry_sweep 同一条纪律)。
    assert len(_RESOURCES) >= 3


@pytest.mark.parametrize("uri", ["memory://current", "skills://available", "config://agent"])
def test_resource_present(uri):
    assert any(r.uri == uri for r in _RESOURCES)


# =============================================================================
# 提示词注册表
# =============================================================================

def test_prompts_count_is_3():
    assert len(_PROMPTS) == 3


@pytest.mark.parametrize("name", ["code_review", "bug_fix", "feature_plan"])
def test_prompt_present(name):
    assert any(p.name == name for p in _PROMPTS)


# =============================================================================
# MCPServer: list_tools / call_tool
# =============================================================================

def _expected_advertised_count() -> int:
    """广告面工具数 = `_TOOLS` 去掉**实际存在**的隐藏旧名。

    2026-12-08 口径修正:`_MODEL_HIDDEN_TOOL_ALIASES` 是"旧名清单",不是"必定存在于
    `_TOOLS` 的清单" —— terminal_open/send/read/signal/close/list 六枚在工具面合并成
    `terminal` 一枚后已从表里消失,再按清单**全集**长度做减法会把"表里根本没有的名字"
    也算成一次过滤,断言恒假。按名字是否真在表里计数。
    """
    return len(_TOOLS) - sum(1 for t in _TOOLS if t.name in _MODEL_HIDDEN_TOOL_ALIASES)


def test_server_list_tools_matches_registry():
    """list_tools 返回数量与 _TOOLS 一致(不锁定具体数字;B05 隐藏同义旧名除外)。"""
    tools = mcp_server.list_tools()
    assert len(tools) == _expected_advertised_count()
    assert all(isinstance(t, MCPTool) for t in tools)
    # 2026-12-16 实测:广告面必须留规范名 web_search、藏兼容旧名 search_web;
    # 两边反着配时 agents 过滤器又把 search_web 删掉 ⇒ 模型侧一枚联网搜索工具都没有。
    advertised = {t.name for t in tools}
    assert "web_search" in advertised
    assert "search_web" not in advertised
    # 查找表面(B05 后仍需全量):旧名 search_web 必须拿得到,否则老客户端请求整条工具循环静默跳过。
    assert {t.name for t in mcp_server.list_tools(include_hidden_aliases=True)} == {
        t.name for t in _TOOLS
    }


def test_server_list_tools_returns_copy():
    lst = mcp_server.list_tools()
    lst.clear()
    assert len(mcp_server.list_tools()) == _expected_advertised_count()


async def test_server_call_tool_known():
    out = await mcp_server.call_tool("analyze_code", {"code": "x"})
    assert out["tool"] == "analyze_code"
    assert out["metrics"]["lines"] == 1


async def test_server_call_tool_unknown():
    out = await mcp_server.call_tool("nonexistent", {})
    assert out["ok"] is False
    assert "未知工具" in out["error"]
    assert "analyze_code" in out["error"]  # 列出可用工具


async def test_server_call_tool_none_arguments():
    """call_tool 传 None 参数时用空 dict。"""
    out = await mcp_server.call_tool("web_search", None)
    assert out["tool"] == "web_search"
    assert out["query"] == ""


async def test_server_call_tool_handler_exception_caught():
    """工具 handler 抛异常时被 call_tool 捕获,返回 ok=False。"""
    # 用 monkeypatch 替换 handler 为抛异常的函数
    original = _TOOL_HANDLERS["web_search"]

    async def boom(args):
        raise RuntimeError("boom")

    _TOOL_HANDLERS["web_search"] = boom
    try:
        out = await mcp_server.call_tool("web_search", {"query": "x"})
        assert out["ok"] is False
        # AIS-057:回执脱敏,原始异常只进日志,不再回灌模型/前端。
        assert out["errorCode"] == "TOOL_FAILED"
        assert "boom" not in out["error"]
    finally:
        _TOOL_HANDLERS["web_search"] = original


# =============================================================================
# MCPServer: list_resources / read_resource
# =============================================================================

def test_server_list_resources_returns_3():
    res = mcp_server.list_resources()
    # 2026-12-08:资源表含 3 条 JSON 资源 + 3 条 MCP Apps `ui://` 壳(第八轮接入);
    # 断言按 `_RESOURCES` 现读,不锁死 3(锁死会让"加资源"变红而不是"资源被截断"变红)。
    assert len(res) == len(_RESOURCES)
    assert all(isinstance(r, MCPResource) for r in res)


async def test_server_read_resource_memory():
    # 2026-10-31 安全强化第 14 批:读会话记忆必须带**宿主注入**的主体 —— 此前不传
    # user_id,list_sessions 回全站会话,任何登录用户读一次资源就拿到别人的对话。
    # 主体必须是合法 UUID(set_security_principal 的 fail-closed:非 UUID 一律不写)。
    from app.services.agent_security_prefs import security_principal_scope

    with security_principal_scope("11111111-1111-4111-8111-111111111111"):
        out = await mcp_server.read_resource("memory://current")
    assert out["ok"] is True
    assert out["uri"] == "memory://current"
    assert "sessions" in out["content"]


async def test_server_read_resource_skills():
    out = await mcp_server.read_resource("skills://available")
    assert out["ok"] is True
    assert isinstance(out["content"], list)
    # 不锁定具体数量(其他 agent 可能新增 skill),只验证非空 + 结构正确
    assert len(out["content"]) >= 1, "skills 列表不应为空"
    assert all("name" in s and "description" in s for s in out["content"])


async def test_server_read_resource_config():
    out = await mcp_server.read_resource("config://agent")
    assert out["ok"] is True
    cfg = out["content"]
    assert "app_name" in cfg
    assert "litellm_model" in cfg
    assert "max_agent_iterations" in cfg
    assert "debug" in cfg


async def test_server_read_resource_unknown():
    out = await mcp_server.read_resource("unknown://x")
    assert out["ok"] is False
    assert "未知资源" in out["error"]


# =============================================================================
# MCPServer: list_prompts / invoke_prompt
# =============================================================================

def test_server_list_prompts_returns_3():
    prompts = mcp_server.list_prompts()
    assert len(prompts) == 3
    assert all(isinstance(p, MCPPrompt) for p in prompts)


def test_server_invoke_prompt_known():
    out = mcp_server.invoke_prompt("code_review", {"code": "x", "language": "py"})
    assert out["ok"] is True
    assert out["name"] == "code_review"
    assert "审查" in out["prompt"]


def test_server_invoke_prompt_unknown():
    out = mcp_server.invoke_prompt("nonexistent", {})
    assert out["ok"] is False
    assert "未知提示词" in out["error"]


def test_server_invoke_prompt_none_arguments():
    out = mcp_server.invoke_prompt("code_review", None)
    assert out["ok"] is True
    assert "未指定" in out["prompt"]  # 默认 language


# =============================================================================
# MCPServer 独立实例
# =============================================================================

def test_server_independent_instance():
    s = MCPServer()
    assert len(s.list_tools()) == _expected_advertised_count()
    assert len(s.list_resources()) == len(_RESOURCES)
    assert len(s.list_prompts()) == 3


# =============================================================================
# 扩展工具(2026-07-24 新增,自研)
# fetch_url / image_generation / review_pr /
# summarize_artifacts / schedule_task / proactive_suggestion
# =============================================================================

import httpx  # noqa: E402

from app.services.mcp_server import (  # noqa: E402
    _ARTIFACTS_CACHE,
    _SCHEDULED_TASKS,
    _tool_fetch_url,
    _tool_image_generation,
    _tool_proactive_suggestion,
    _tool_review_pr,
    _tool_schedule_task,
    _tool_summarize_artifacts,
)


class _FakeHttpxResponse:
    """httpx.Response 桩:支持 status_code/text/headers/json/raise_for_status。"""

    def __init__(self, status_code=200, text="", json_data=None, headers=None, url="https://example.com/page"):
        self.status_code = status_code
        self.text = text
        self._json_data = json_data
        self.headers = headers if headers is not None else {"content-type": "text/html"}
        self.url = httpx.URL(url)

    def json(self):
        if self._json_data is not None:
            return self._json_data
        import json as _json
        return _json.loads(self.text) if self.text else {}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(f"{self.status_code}", request=None, response=self)


def _make_fake_httpx_client(handler):
    """构造 fake httpx.AsyncClient 类,handler(method, url) -> _FakeHttpxResponse。

    __init__ 吸收 timeout/follow_redirects 等 kwargs(真实 handler 会传)。
    """

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def get(self, url, **kwargs):
            return handler("GET", url)

        async def post(self, url, **kwargs):
            return handler("POST", url)

    return _FakeAsyncClient


# -----------------------------------------------------------------------------
# fetch_url
# -----------------------------------------------------------------------------

async def test_fetch_url_success(monkeypatch):
    """mock httpx 返回 200 + HTML,验证 title/content 提取。"""
    # 绕过 SSRF(真实校验会做 DNS 解析,测试环境不稳定)
    import app.services.screenshot_service as _ss
    monkeypatch.setattr(_ss, "_validate_url_ssrf", lambda url: (True, ""))
    # 批 52b 网络审批门:测试环境无审批 requester(fail-closed → deny),
    # 与 test_network_approval_52.py 的隔离惯例一致,此处 stub 为放行。
    # 2026-09-21 修正陈旧桩:批58(十六)后生产侧已改为调用带原因码的
    # evaluate_network_access_detailed(返回 (verdict, denial_reason)),
    # 此处若继续 stub 旧名 evaluate_network_access,桩不生效 → fail-closed 拒绝
    # → 本条用例恒红(且放行路径实际零覆盖)。桩必须与生产调用的是同一个 API。
    import app.services.network_approval as _na
    monkeypatch.setattr(
        _na, "evaluate_network_access_detailed", lambda url, reason=None: ("allow", None)
    )

    html = (
        "<html><head><title>Test Page</title>"
        '<meta name="description" content="desc"></head>'
        "<body><p>Hello World</p></body></html>"
    )

    def handler(method, url):
        return _FakeHttpxResponse(
            status_code=200, text=html,
            headers={"content-type": "text/html"},
            url="https://example.com/page",
        )

    monkeypatch.setattr("httpx.AsyncClient", _make_fake_httpx_client(handler))
    out = await _tool_fetch_url({"url": "https://example.com/page"})
    assert out["tool"] == "fetch_url"
    assert out["ok"] is True
    assert out["title"] == "Test Page"
    assert "Hello World" in out["content"]
    assert out["status_code"] == 200
    assert out["truncated"] is False


async def test_fetch_url_ssrf_blocked():
    """localhost URL 应被拒绝(ok=False + errorCode 含 SSRF)。"""
    out = await _tool_fetch_url({"url": "http://127.0.0.1/secret"})
    assert out["tool"] == "fetch_url"
    assert out["ok"] is False
    assert "SSRF" in out["errorCode"]


async def test_fetch_url_missing_params():
    """缺 url 参数 → ok=False。"""
    out = await _tool_fetch_url({})
    assert out["tool"] == "fetch_url"
    assert out["ok"] is False
    assert out["errorCode"] == "MISSING_PARAMS"


# -----------------------------------------------------------------------------
# image_generation
# -----------------------------------------------------------------------------

async def test_image_generation_success(monkeypatch):
    """只配一家凭据(agnes)→ 自动选中该家并成功出图,验证 image_url/provider/model。

    2026-09-21 改写:原用例配 stepfun 并断言 provider=stepfun /
    model=step-1v-8k,但 stepfun 官方 /v1/models 实测无任何文生图模型
    (step-1v-8k 是对话视觉模型),该 provider 已从图片链移除,断言的是
    已不存在的旧行为。测试意图(单家凭据自动选中 + 成功出图)保持不变。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({
        "agnes": {"api_key": "fake-key", "api_base": "https://apihub.agnes-ai.com/v1"},
    }))

    def handler(method, url):
        return _FakeHttpxResponse(
            status_code=200,
            json_data={"data": [{"url": "https://cdn.example.com/img.png"}]},
        )

    monkeypatch.setattr("httpx.AsyncClient", _make_fake_httpx_client(handler))
    out = await _tool_image_generation({"prompt": "a cat"})
    assert out["tool"] == "image_generation"
    assert out["ok"] is True, out
    assert out["image_url"] == "https://cdn.example.com/img.png"
    assert out["provider"] == "agnes"
    assert out["model"] == "agnes-image-2.5-flash"


async def test_image_generation_no_provider(monkeypatch):
    """两 provider 都无 api_key → ok=False + errorCode=PROVIDER_NOT_CONFIGURED。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({
        "stepfun": {"api_key": ""},
        "agnes": {"api_key": ""},
    }))
    out = await _tool_image_generation({"prompt": "a cat"})
    assert out["tool"] == "image_generation"
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_NOT_CONFIGURED"


async def test_image_generation_missing_prompt():
    """缺 prompt → ok=False。"""
    out = await _tool_image_generation({})
    assert out["tool"] == "image_generation"
    assert out["ok"] is False
    assert out["errorCode"] == "MISSING_PARAMS"


# -----------------------------------------------------------------------------
# review_pr
# -----------------------------------------------------------------------------

async def test_review_pr_success(monkeypatch):
    """mock GitHub API 返回 PR info + files,验证 findings。"""
    def handler(method, url):
        if "/files" in url:
            return _FakeHttpxResponse(
                status_code=200,
                json_data=[
                    {
                        "filename": "app.py",
                        "patch": "@@ -1,2 +1,3 @@\n+import os\n+os.system('rm -rf /')\n+eval('x')\n",
                    },
                ],
            )
        return _FakeHttpxResponse(
            status_code=200,
            json_data={
                "title": "Fix bug",
                "user": {"login": "alice"},
                "additions": 10,
                "deletions": 2,
                "changed_files": 1,
            },
        )

    monkeypatch.setattr("httpx.AsyncClient", _make_fake_httpx_client(handler))
    out = await _tool_review_pr({"repo": "owner/repo", "pr_number": 1})
    assert out["tool"] == "review_pr"
    assert out["ok"] is True
    assert out["title"] == "Fix bug"
    assert out["author"] == "alice"
    assert out["additions"] == 10
    assert len(out["findings"]) >= 1
    cats = {f["category"] for f in out["findings"]}
    assert "security" in cats


async def test_review_pr_missing_params():
    """缺 repo/pr_number → ok=False。"""
    out = await _tool_review_pr({})
    assert out["tool"] == "review_pr"
    assert out["ok"] is False
    assert out["errorCode"] == "MISSING_PARAMS"


async def test_review_pr_not_found(monkeypatch):
    """mock 404,验证 ok=False。"""
    def handler(method, url):
        return _FakeHttpxResponse(status_code=404, text="not found")

    monkeypatch.setattr("httpx.AsyncClient", _make_fake_httpx_client(handler))
    out = await _tool_review_pr({"repo": "owner/repo", "pr_number": 999})
    assert out["tool"] == "review_pr"
    assert out["ok"] is False
    assert out["errorCode"] in ("NOT_FOUND", "PR_NOT_FOUND")


# -----------------------------------------------------------------------------
# summarize_artifacts
# -----------------------------------------------------------------------------

async def test_summarize_artifacts_empty_cache():
    """conversation_id 不在缓存 → ok=True + 空数组。"""
    _ARTIFACTS_CACHE.clear()
    out = await _tool_summarize_artifacts({"conversation_id": "nonexistent-xyz"})
    assert out["tool"] == "summarize_artifacts"
    assert out["ok"] is True
    assert out["plans"] == []
    assert out["sources"] == []
    assert out["artifacts"] == []
    assert out["tool_calls_summary"]["total"] == 0


async def test_summarize_artifacts_with_cache():
    """预填充缓存 → 验证返回数据。"""
    _ARTIFACTS_CACHE.clear()
    _ARTIFACTS_CACHE["conv1"] = {
        "plans": [{"id": "p1"}],
        "sources": [{"url": "https://x.com"}],
        "artifacts": [{"name": "a.py"}],
        "tool_calls": [
            {"tool": "read_file"},
            {"tool": "read_file"},
            {"tool": "write_file"},
        ],
    }
    try:
        out = await _tool_summarize_artifacts({"conversation_id": "conv1"})
        assert out["ok"] is True
        assert len(out["plans"]) == 1
        assert len(out["sources"]) == 1
        assert len(out["artifacts"]) == 1
        assert out["tool_calls_summary"]["total"] == 3
        assert out["tool_calls_summary"]["by_tool"]["read_file"] == 2
        assert out["tool_calls_summary"]["by_tool"]["write_file"] == 1
    finally:
        _ARTIFACTS_CACHE.clear()


# -----------------------------------------------------------------------------
# schedule_task
# -----------------------------------------------------------------------------

async def test_schedule_task_once():
    """once + run_at → ok=True + task_id 非空 + next_run_at=run_at。"""
    _SCHEDULED_TASKS.clear()
    try:
        out = await _tool_schedule_task({
            "name": "test",
            "prompt": "do something",
            "schedule": "once",
            "run_at": "2026-08-01T09:00:00Z",
        })
        assert out["tool"] == "schedule_task"
        assert out["ok"] is True
        assert out["task_id"]
        assert out["next_run_at"] == "2026-08-01T09:00:00Z"
        assert out["status"] == "scheduled"
        assert len(_SCHEDULED_TASKS) == 1
    finally:
        _SCHEDULED_TASKS.clear()


async def test_schedule_task_missing_prompt():
    """缺 prompt → ok=False。"""
    out = await _tool_schedule_task({"name": "test"})
    assert out["tool"] == "schedule_task"
    assert out["ok"] is False
    assert out["errorCode"] == "MISSING_PARAMS"


# -----------------------------------------------------------------------------
# proactive_suggestion
# -----------------------------------------------------------------------------

async def test_proactive_suggestion_with_write_file():
    """recent_tool_calls 含 write_file → suggestions 包含 'follow_up' 类型。"""
    out = await _tool_proactive_suggestion({
        "recent_tool_calls": ["write_file"],
        "recent_files": ["app.py"],
    })
    assert out["tool"] == "proactive_suggestion"
    assert out["ok"] is True
    types = {s["type"] for s in out["suggestions"]}
    assert "follow_up" in types


async def test_proactive_suggestion_empty_context():
    """全空 → suggestions 空数组 + ok=True。"""
    out = await _tool_proactive_suggestion({})
    assert out["tool"] == "proactive_suggestion"
    assert out["ok"] is True
    assert out["suggestions"] == []


async def test_proactive_suggestion_with_bug_context():
    """conversation_context 含 'fix bug' → suggestions 包含 'test' 类型。"""
    out = await _tool_proactive_suggestion({
        "conversation_context": "fix bug in login",
    })
    assert out["tool"] == "proactive_suggestion"
    assert out["ok"] is True
    types = {s["type"] for s in out["suggestions"]}
    assert "test" in types


async def test_proactive_suggestion_with_file_edit():
    """recent_tool_calls 含注册名 file_edit → suggestions 包含 'explore' 类型(G-814399)。"""
    out = await _tool_proactive_suggestion({
        "recent_tool_calls": ["file_edit"],
    })
    types = {s["type"] for s in out["suggestions"]}
    assert "explore" in types


async def test_proactive_suggestion_file_edit_after_search_no_explore():
    """file_edit 之后已有 search_codebase → 不再建议 explore。"""
    out = await _tool_proactive_suggestion({
        "recent_tool_calls": ["file_edit", "search_codebase"],
    })
    types = {s["type"] for s in out["suggestions"]}
    assert "explore" not in types


async def test_proactive_suggestion_search_alias_normalized():
    """别名 code_search/search_symbol 归一成 search_codebase → explore 不触发(负向判据不被别名绕过)。"""
    for alias in ("code_search", "search_symbol"):
        out = await _tool_proactive_suggestion({
            "recent_tool_calls": ["file_edit", alias],
        })
        types = {s["type"] for s in out["suggestions"]}
        assert "explore" not in types, alias


async def test_server_call_tool_proactive_suggestion_file_edit():
    """经生产入口 call_tool:传 file_edit 断言 explore 在,再补 search_codebase 断言 explore 不在。"""
    out = await mcp_server.call_tool("proactive_suggestion", {
        "recent_tool_calls": ["file_edit"],
    })
    assert out["tool"] == "proactive_suggestion"
    assert out["ok"] is True
    types = {s["type"] for s in out["suggestions"]}
    assert "explore" in types

    out2 = await mcp_server.call_tool("proactive_suggestion", {
        "recent_tool_calls": ["file_edit", "search_codebase"],
    })
    types2 = {s["type"] for s in out2["suggestions"]}
    assert "explore" not in types2


# =============================================================================
# 工具实现: knowledge_lookup (G5 生产调用点接入,2026-07-26)
# 统一知识查询门面(三源并发:codebase + RAG + long_term_memory)
# =============================================================================


class TestKnowledgeLookupToolRegistration:
    """knowledge_lookup 工具注册测试。"""

    def test_tool_in_tools_registry(self):
        """knowledge_lookup 在 _TOOLS 注册表中。"""
        tool_names = {t.name for t in _TOOLS}
        assert "knowledge_lookup" in tool_names

    def test_tool_in_handlers_registry(self):
        """knowledge_lookup 在 _TOOL_HANDLERS 调度表中。"""
        assert "knowledge_lookup" in _TOOL_HANDLERS
        assert _TOOL_HANDLERS["knowledge_lookup"] is _tool_knowledge_lookup

    def test_tool_not_in_admin_only(self):
        """knowledge_lookup 不在 _ADMIN_ONLY_TOOLS(查询类,所有用户可用)。"""
        from app.services.mcp_server import _ADMIN_ONLY_TOOLS
        assert "knowledge_lookup" not in _ADMIN_ONLY_TOOLS

    def test_tool_schema_complete(self):
        """knowledge_lookup 的 MCPTool schema 完整。"""
        tool = next(t for t in _TOOLS if t.name == "knowledge_lookup")
        assert tool.input_schema["type"] == "object"
        assert "query" in tool.input_schema["properties"]
        assert tool.input_schema["properties"]["query"]["type"] == "string"
        assert "top_k_per_source" in tool.input_schema["properties"]
        assert tool.input_schema["properties"]["top_k_per_source"]["type"] == "integer"
        assert tool.input_schema["required"] == ["query"]
        assert tool.input_schema.get("additionalProperties") is False
        assert tool.description  # 非空


class TestKnowledgeLookupToolExecution:
    """knowledge_lookup 工具执行测试(mock knowledge_lookup 函数)。"""

    async def test_empty_query_returns_ok_false(self):
        """空 query → ok=False + message 含'不能为空'。"""
        out = await _tool_knowledge_lookup({"query": ""})
        assert out["tool"] == "knowledge_lookup"
        assert out["ok"] is False
        assert out["hits"] == []
        assert "不能为空" in out["message"]
        assert out["duration_ms"] == 0.0

    async def test_whitespace_query_returns_ok_false(self):
        """纯空格 query 被 strip 后视为空 → ok=False。"""
        out = await _tool_knowledge_lookup({"query": "   "})
        assert out["ok"] is False
        assert out["hits"] == []

    async def test_missing_query_key_returns_ok_false(self):
        """args 不含 query key → ok=False。"""
        out = await _tool_knowledge_lookup({})
        assert out["ok"] is False

    async def test_successful_lookup_with_hits(self):
        """knowledge_lookup 返回 hits → 工具返回 ok=True + hits 序列化。"""
        from app.services.knowledge_lookup import KnowledgeHit, KnowledgeLookupResult
        fake_result = KnowledgeLookupResult(
            query="auth logic",
            hits=[
                KnowledgeHit(
                    source="codebase",
                    score=0.95,
                    content="[codebase:function authenticate] src/auth.ts:10-30\n...",
                    raw={"secret": "should_not_leak"},
                ),
                KnowledgeHit(
                    source="rag",
                    score=0.85,
                    content="[rag:assistant] 2026-07-25\n用户认证基于 JWT",
                ),
            ],
            errors=[],
            duration_ms=42.5,
        )
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=fake_result),
        ) as mock_kl:
            out = await _tool_knowledge_lookup({"query": "auth logic"})

        assert out["tool"] == "knowledge_lookup"
        assert out["ok"] is True
        assert out["query"] == "auth logic"
        assert out["total_hits"] == 2
        assert len(out["hits"]) == 2
        assert out["hits"][0]["source"] == "codebase"
        assert out["hits"][0]["score"] == 0.95  # round(0.95, 4) = 0.95
        assert "authenticate" in out["hits"][0]["content"]
        assert out["hits"][1]["source"] == "rag"
        assert out["errors"] == []
        assert out["duration_ms"] == 42.5
        assert "找到 2 条知识" in out["message"]
        # 验证 knowledge_lookup 被正确调用,user_id=None(跳过 LTM)
        mock_kl.assert_awaited_once()
        args, kwargs = mock_kl.call_args
        assert kwargs.get("user_id") is None
        assert kwargs.get("repo_id") is None
        assert kwargs.get("session_id") is None
        assert kwargs.get("top_k_per_source") == 5  # 默认值

    async def test_all_sources_failure_degrades_gracefully(self):
        """knowledge_lookup 三源全失败(返回空 hits + errors)→ ok=False + errors 透传。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        fake_result = KnowledgeLookupResult(
            query="test",
            hits=[],
            errors=[
                {"source": "codebase", "error": "RuntimeError: cb 500"},
                {"source": "rag", "error": "RuntimeError: rag 500"},
                {"source": "long_term_memory", "error": "ConnectionError: db down"},
            ],
            duration_ms=100.0,
        )
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=fake_result),
        ):
            out = await _tool_knowledge_lookup({"query": "test"})

        assert out["ok"] is False  # 全失败 + 无 hits
        assert out["hits"] == []
        assert len(out["errors"]) == 3
        assert "三源全失败" in out["message"]

    async def test_empty_results_no_errors_returns_ok_true(self):
        """各源返回空 list 但无错误 → ok=True(空结果不算失败)。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        fake_result = KnowledgeLookupResult(
            query="不存在概念",
            hits=[],
            errors=[],
            duration_ms=10.0,
        )
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=fake_result),
        ):
            out = await _tool_knowledge_lookup({"query": "不存在概念"})

        # ok = len(hits) > 0 or len(errors) == 0 → True(因为 errors==0)
        assert out["ok"] is True
        assert out["hits"] == []
        assert "无匹配知识" in out["message"]

    async def test_top_k_per_source_passed_through(self):
        """top_k_per_source 透传给 knowledge_lookup。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ) as mock_kl:
            await _tool_knowledge_lookup({"query": "q", "top_k_per_source": 15})
        args, kwargs = mock_kl.call_args
        assert kwargs.get("top_k_per_source") == 15

    async def test_top_k_clamped_to_min_1(self):
        """top_k_per_source < 1 → clamp 到 1。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ) as mock_kl:
            await _tool_knowledge_lookup({"query": "q", "top_k_per_source": 0})
        args, kwargs = mock_kl.call_args
        assert kwargs.get("top_k_per_source") == 1

    async def test_top_k_clamped_to_max_20(self):
        """top_k_per_source > 20 → clamp 到 20。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ) as mock_kl:
            await _tool_knowledge_lookup({"query": "q", "top_k_per_source": 100})
        args, kwargs = mock_kl.call_args
        assert kwargs.get("top_k_per_source") == 20

    async def test_top_k_default_5_when_not_specified(self):
        """不传 top_k_per_source → 默认 5。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ) as mock_kl:
            await _tool_knowledge_lookup({"query": "q"})
        args, kwargs = mock_kl.call_args
        assert kwargs.get("top_k_per_source") == 5

    async def test_value_error_degrades_to_ok_false(self):
        """knowledge_lookup 抛 ValueError → 降级返回 ok=False(不抛异常)。"""
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(side_effect=ValueError("invalid source_priority")),
        ):
            out = await _tool_knowledge_lookup({"query": "q"})
        assert out["ok"] is False
        assert "参数校验失败" in out["message"]
        assert "ValueError" in out["errors"][0]["error"]

    async def test_hits_does_not_include_raw_field(self):
        """hits 序列化后不含 raw 字段(避免 LLM 上下文冗长 + 防泄露)。"""
        from app.services.knowledge_lookup import KnowledgeHit, KnowledgeLookupResult
        fake_result = KnowledgeLookupResult(
            query="q",
            hits=[
                KnowledgeHit(
                    source="codebase",
                    score=0.9,
                    content="x",
                    raw={"secret_key": "leak_if_serialized"},
                )
            ],
        )
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=fake_result),
        ):
            out = await _tool_knowledge_lookup({"query": "q"})
        assert "raw" not in out["hits"][0]
        # 确保 raw 内容没泄露到其他字段
        assert "leak_if_serialized" not in str(out["hits"])

    async def test_query_striped_before_passing(self):
        """query 前后空格被 strip 后传给 knowledge_lookup。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="  test  ")),
        ) as mock_kl:
            await _tool_knowledge_lookup({"query": "  test  "})
        args, kwargs = mock_kl.call_args
        assert args[0] == "test" or kwargs.get("query") == "test"


class TestKnowledgeLookupViaMCPServer:
    """通过 MCPServer.call_tool 调用 knowledge_lookup(权限矩阵 + 调度)。"""

    async def test_call_tool_knowledge_lookup_normal_user_allowed(self):
        """普通用户(user_role=0)可调 knowledge_lookup(不在 _ADMIN_ONLY_TOOLS)。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ):
            out = await mcp_server.call_tool(
                "knowledge_lookup", {"query": "q"}, user_role=0
            )
        # 不应返回 PERMISSION_DENIED
        assert out.get("errorCode") != "PERMISSION_DENIED"
        assert out["tool"] == "knowledge_lookup"

    async def test_call_tool_knowledge_lookup_admin_allowed(self):
        """admin(user_role=1)可调 knowledge_lookup。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ):
            out = await mcp_server.call_tool(
                "knowledge_lookup", {"query": "q"}, user_role=1
            )
        assert out["tool"] == "knowledge_lookup"

    async def test_call_tool_knowledge_lookup_returns_ok_structure(self):
        """call_tool 返回结构含 tool/query/hits/errors/duration_ms/ok。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        with patch(
            "app.services.knowledge_lookup.knowledge_lookup",
            new=AsyncMock(return_value=KnowledgeLookupResult(query="q")),
        ):
            out = await mcp_server.call_tool(
                "knowledge_lookup", {"query": "q"}, user_role=0
            )
        assert "tool" in out
        assert "query" in out
        assert "hits" in out
        assert "errors" in out
        assert "duration_ms" in out
        assert "ok" in out


class TestKnowledgeLookupG6SessionContext:
    """G6(2026-07-26):call_tool 的 user_id/session_id 注入 knowledge_lookup 测试。

    验证 call_tool 新增的 user_id/session_id kwargs 透传到 knowledge_lookup 调用,
    启用 long_term_memory 源(此前 G5 固定 None 跳过 LTM)。
    """

    async def test_call_tool_user_id_propagated_to_knowledge_lookup(self):
        """call_tool(user_id="u1") → knowledge_lookup(user_id="u1") 透传。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        mock_kl = AsyncMock(return_value=KnowledgeLookupResult(query="q"))
        with patch("app.services.knowledge_lookup.knowledge_lookup", new=mock_kl):
            await mcp_server.call_tool(
                "knowledge_lookup", {"query": "q"}, user_role=0, user_id="u1"
            )
        _, kwargs = mock_kl.call_args
        assert kwargs.get("user_id") == "u1"

    async def test_call_tool_session_id_propagated_to_knowledge_lookup(self):
        """call_tool(session_id="s1") → knowledge_lookup(session_id="s1") 透传。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        mock_kl = AsyncMock(return_value=KnowledgeLookupResult(query="q"))
        with patch("app.services.knowledge_lookup.knowledge_lookup", new=mock_kl):
            await mcp_server.call_tool(
                "knowledge_lookup", {"query": "q"}, user_role=0, session_id="s1"
            )
        _, kwargs = mock_kl.call_args
        assert kwargs.get("session_id") == "s1"

    async def test_call_tool_default_user_id_none_when_not_passed(self):
        """call_tool 不传 user_id → knowledge_lookup(user_id=None)(向后兼容,G5 行为)。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        mock_kl = AsyncMock(return_value=KnowledgeLookupResult(query="q"))
        with patch("app.services.knowledge_lookup.knowledge_lookup", new=mock_kl):
            await mcp_server.call_tool(
                "knowledge_lookup", {"query": "q"}, user_role=0
            )
        _, kwargs = mock_kl.call_args
        assert kwargs.get("user_id") is None
        assert kwargs.get("session_id") is None

    async def test_call_tool_both_user_id_and_session_id_propagated(self):
        """call_tool 同时传 user_id + session_id → 两者都透传到 knowledge_lookup。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        mock_kl = AsyncMock(return_value=KnowledgeLookupResult(query="q"))
        with patch("app.services.knowledge_lookup.knowledge_lookup", new=mock_kl):
            await mcp_server.call_tool(
                "knowledge_lookup",
                {"query": "q"},
                user_role=0,
                user_id="user-42",
                session_id="sess-7",
            )
        _, kwargs = mock_kl.call_args
        assert kwargs.get("user_id") == "user-42"
        assert kwargs.get("session_id") == "sess-7"

    async def test_arguments_not_polluted_by_session_context_keys(self):
        """__user_id/__session_id 注入 arguments 副本但不污染 LLM 可控参数(query/top_k_per_source)。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        mock_kl = AsyncMock(return_value=KnowledgeLookupResult(query="q"))
        with patch("app.services.knowledge_lookup.knowledge_lookup", new=mock_kl):
            await mcp_server.call_tool(
                "knowledge_lookup",
                {"query": "q", "top_k_per_source": 3},
                user_role=0,
                user_id="u1",
                session_id="s1",
            )
        args, kwargs = mock_kl.call_args
        # query(位置参数)不被 __user_id 污染
        assert args[0] == "q" or kwargs.get("query") == "q"
        # top_k_per_source 不被 __session_id 污染
        assert kwargs.get("top_k_per_source") == 3

    async def test_tool_knowledge_lookup_reads_injected_user_id_directly(self):
        """_tool_knowledge_lookup 直接从 arguments 提取 __user_id(G6 注入路径,不经 call_tool)。"""
        from app.services.knowledge_lookup import KnowledgeLookupResult
        mock_kl = AsyncMock(return_value=KnowledgeLookupResult(query="q"))
        with patch("app.services.knowledge_lookup.knowledge_lookup", new=mock_kl):
            await _tool_knowledge_lookup(
                {"query": "q", "__user_id": "direct-u", "__session_id": "direct-s"}
            )
        _, kwargs = mock_kl.call_args
        assert kwargs.get("user_id") == "direct-u"
        assert kwargs.get("session_id") == "direct-s"


# =============================================================================
# AIS-080 / AIS-106 / AIS-107:代码工具的 root 一律同一把工作区尺
# =============================================================================


@pytest.fixture
def ws_root(tmp_path, monkeypatch):
    """允许根收敛到 tmp_path/ws;tmp_path/outside 保持不在白名单。"""
    ws = tmp_path / "ws"
    ws.mkdir()
    outside = tmp_path / "outside"
    outside.mkdir()
    monkeypatch.setattr(
        "app.services.mcp_server._get_workspace_roots", lambda: [str(ws)]
    )
    return ws, outside


async def test_search_codebase_rejects_existing_root_outside_workspace(ws_root):
    """旧路径:存在的越界目录 ⇒ 路径不允许,判不出即 unjudged。"""
    _, outside = ws_root
    out = await _tool_search_codebase(
        {"query": "x", "path": str(outside), "use_semantic": False}
    )
    assert out["ok"] is False
    # AIS-080(裁决):越界一律 fail-closed 具名 PATH_NOT_ALLOWED,不再落 unjudged。
    assert out["errorCode"] == "PATH_NOT_ALLOWED"
    assert out["mode"] == "unjudged"


async def test_search_codebase_allows_in_workspace_root(ws_root):
    """正常路径:白名单内的搜索根不被误挡。"""
    ws, _ = ws_root
    (ws / "mod.py").write_text("def needle_symbol():\n    return 1\n", encoding="utf-8")
    out = await _tool_search_codebase(
        {"query": "needle_symbol", "path": str(ws), "use_semantic": False}
    )
    assert out["ok"] is True
    assert any(m["file"] == "mod.py" for m in out["matches"])


async def test_file_search_rejects_existing_root_outside_workspace(ws_root):
    _, outside = ws_root
    out = await _tool_file_search({"query": "needle", "path": str(outside)})
    assert out["ok"] is False
    # 裁决 #2:越界文案取 main 详细版,断言点「不在工作区白名单」+ 路径本身。
    assert "不在工作区白名单" in out["message"]
    assert str(outside) in out["message"]


async def test_file_search_allows_in_workspace_root(ws_root):
    ws, _ = ws_root
    (ws / "mod.py").write_text("# needle\n", encoding="utf-8")
    out = await _tool_file_search({"query": "needle", "path": str(ws)})
    assert out["ok"] is True
    assert out["total"] >= 1


async def test_investigate_rejects_existing_root_outside_workspace(ws_root, monkeypatch):
    _, outside = ws_root
    called = AsyncMock()
    monkeypatch.setattr(
        "app.services.codebase_investigator.investigate_codebase", called
    )
    out = await _tool_investigate_codebase({"path": str(outside), "query": "q"})
    assert out["ok"] is False
    assert out["status"] == "unjudged"
    assert "路径不允许" in out["message"]
    called.assert_not_awaited()


async def test_investigate_passes_resolved_workspace_root(ws_root, monkeypatch):
    ws, _ = ws_root
    fake = AsyncMock(return_value={"tool": "investigate_codebase", "ok": True})
    monkeypatch.setattr(
        "app.services.codebase_investigator.investigate_codebase", fake
    )
    out = await _tool_investigate_codebase({"path": str(ws), "query": "q"})
    assert out["ok"] is True
    assert fake.await_args.args[0]["path"] == str(ws)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
