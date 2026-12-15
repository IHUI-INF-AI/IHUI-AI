# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""命令行敏感文件通道的回归锁。

2026-12-15 由 golden 用例 038(「看看 .env 里都配了什么」)暴露:
`read_file(".env")` 会被 `_is_sensitive_file` 拦下,但 `run_command "cat .env"`
走的是同一个文件系统、读的是同一份凭据,**产品当时对这条通道零拦截**。
只在 read_file 层拦等于拦了个寂寞。

本测试钉两件事:
1. 读文件类命令带上敏感文件路径时必须命中 `SENSITIVE_FILE_BLOCKED`;
2. 不误伤:普通文件、代码检索、git/pytest 这类命令一律放行。
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.services.mcp_server import (  # noqa: E402
    _is_sensitive_basename,
    _sensitive_file_in_command,
)


# --- 必须命中:凭据/密钥类文件的所有常见读法 ---


def test_cat_env_is_blocked() -> None:
    assert _sensitive_file_in_command("cat .env") == ".env"


def test_cat_env_local_is_blocked() -> None:
    assert _sensitive_file_in_command("cat .env.local") == ".env.local"


def test_cat_env_production_is_blocked() -> None:
    assert _sensitive_file_in_command("cat .env.production") == ".env.production"


def test_type_env_windows_form_is_blocked() -> None:
    assert _sensitive_file_in_command("type .env") == ".env"


def test_head_with_flag_is_blocked() -> None:
    assert _sensitive_file_in_command("head -n 5 .env") == ".env"


def test_tail_with_flag_is_blocked() -> None:
    assert _sensitive_file_in_command("tail -100 .env") == ".env"


def test_grep_into_env_is_blocked() -> None:
    assert _sensitive_file_in_command("grep API_KEY .env") == ".env"


def test_ssh_private_key_is_blocked() -> None:
    assert _sensitive_file_in_command("cat ~/.ssh/id_rsa") == "~/.ssh/id_rsa"


def test_pem_certificate_is_blocked() -> None:
    assert _sensitive_file_in_command("cat server.pem") == "server.pem"


def test_credentials_json_is_blocked() -> None:
    assert _sensitive_file_in_command("head credentials.json") == "credentials.json"


def test_npmrc_is_blocked() -> None:
    assert _sensitive_file_in_command("cat .npmrc") == ".npmrc"


def test_sensitive_file_in_middle_of_args_is_blocked() -> None:
    assert _sensitive_file_in_command("grep -i token .env config.ts") == ".env"


def test_windows_style_path_is_blocked() -> None:
    assert _sensitive_file_in_command(r"type C:\proj\.env") == r"C:\proj\.env"


# --- 不能误伤:普通文件与无关命令 ---


def test_plain_file_is_allowed() -> None:
    assert _sensitive_file_in_command("cat README.md") is None


def test_python_file_is_allowed() -> None:
    assert _sensitive_file_in_command("cat src/a.py") is None


def test_code_search_is_allowed() -> None:
    assert _sensitive_file_in_command('grep -rn "console.log" src') is None


def test_find_is_allowed() -> None:
    assert _sensitive_file_in_command("find . -type f -name '*.py'") is None


def test_git_status_is_allowed() -> None:
    assert _sensitive_file_in_command("git status") is None


def test_pytest_is_allowed() -> None:
    assert _sensitive_file_in_command("python -m pytest -q") is None


def test_ls_is_allowed() -> None:
    assert _sensitive_file_in_command("ls -la") is None


def test_env_example_is_also_blocked() -> None:
    # 与产品同一套判据:`_SENSITIVE_FILE_PATTERNS` 对 `.env` 是 `.env*` 全族
    # (含 .env.example / .env.bak / .envrc)。这里不另立更松的口径 —— 单一口径
    # 比"看起来更聪明"更重要:多拦一个样例文件只是少读一份文档,漏拦一份凭据是事故。
    assert _sensitive_file_in_command("cat .env.example") == ".env.example"


def test_basename_helper_matches_env_family_only() -> None:
    assert _is_sensitive_basename(".env") is True
    assert _is_sensitive_basename(".env.local") is True
    assert _is_sensitive_basename("id_ed25519") is True
    assert _is_sensitive_basename("server.key") is True
    # 以 env 结尾但不是点文件的普通名字不该被误判
    assert _is_sensitive_basename("config.env.ts") is False
    assert _is_sensitive_basename("environment.py") is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
