#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""Codex 接入体检仪。

为什么需要它：Codex 能不能在本机跑通，取决于 ~/.codex/config.toml 里**七个彼此
独立的键**同时正确（模型、家名、地址、协议、目录、项目指令预算、沙箱）。这七个
键里任意一个缺失或写错，现象都是同一句 `stream disconnected before completion`
或 502，看不出是哪一处 —— 2026-12-08 那天就是靠逐个人工试才对上号的。

本脚本把"对不对"变成可复读的判断，`--fix` 能在缺项时自动补齐（先备份）。
只碰白名单里的键，其它内容一字不动。

用法：
    python scripts/ops/codex-config-doctor.py            # 只体检
    python scripts/ops/codex-config-doctor.py --fix      # 缺什么补什么
    python scripts/ops/codex-config-doctor.py --json     # 机器读
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
import time
import tomllib
from pathlib import Path

HOME = Path.home()
CFG = HOME / ".codex" / "config.toml"
CATALOG = HOME / ".codex" / "model-catalog.local.json"
APPROVED = HOME / ".codex" / "model-catalog.approved.json"
REPO = Path(r"C:\IHUI-AI")

# 32K 档模型能吞下的项目指令预算（2026-12-08 实测：10000 稳、14000 空正文、32768 断连）
DOC_BUDGET = 8000
GATEWAY = "http://127.0.0.1:8821/v1"


def load_cfg() -> dict:
    if not CFG.exists():
        return {}
    try:
        return tomllib.loads(CFG.read_text(encoding="utf-8"))
    except Exception as exc:                                        # noqa: BLE001
        return {"__parse_error__": str(exc)}


def first_slug() -> str | None:
    """目录里 priority=1 的 slug（即"默认模型应该是什么"的唯一真相源）。"""
    try:
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
    except Exception:                                               # noqa: BLE001
        return None
    items = [m for m in data.get("models") or [] if isinstance(m, dict)]
    items.sort(key=lambda m: m.get("priority") or 999)
    return items[0].get("slug") if items else None


def catalog_sha_pair() -> tuple[str, str, int, int]:
    def shaa(p: Path) -> tuple[str, int]:
        if not p.exists():
            return "missing", 0
        b = p.read_bytes()
        return hashlib.sha256(b).hexdigest()[:8], len(b)
    (a, na), (b, nb) = shaa(CATALOG), shaa(APPROVED)
    return a, b, na, nb


def checks() -> list[dict]:
    cfg = load_cfg()
    out: list[dict] = []

    def add(key: str, want, got, why: str, fixable: bool = True):
        out.append(
            {
                "key": key,
                "want": want,
                "got": got,
                "ok": got == want,
                "why": why,
                "fixable": fixable,
            }
        )

    if cfg.get("__parse_error__"):
        out.append(
            {
                "key": "config.toml",
                "want": "可解析的 TOML",
                "got": f"解析失败：{cfg['__parse_error__']}",
                "ok": False,
                "why": "文件本身坏了，下面各项都无从谈起",
                "fixable": False,
            }
        )
        return out

    want_model = first_slug()
    add("model", want_model, cfg.get("model"), "默认模型必须是目录里排第一的那条", fixable=False)
    add("model_provider", "ihui", cfg.get("model_provider"), "家名要和 model_providers 里的键对上")

    prov = (cfg.get("model_providers") or {}).get("ihui") or {}
    add("model_providers.ihui.base_url", GATEWAY, prov.get("base_url"), "地址是网关，不是 ai-service")
    add("model_providers.ihui.wire_api", "responses", prov.get("wire_api"), "协议必须是 responses，chat 那条腿走不了工具")
    # 认证有两条合法形态：env_key 读环境变量，或 http_headers 直接写 Bearer。
    # 现状是本机走后者（既有配置，不动），只要求"有一种"，不强求哪一种。
    headers = prov.get("http_headers") or {}
    auth = headers.get("Authorization") or headers.get("authorization") or ""
    has_env = bool(prov.get("env_key"))
    has_bearer = auth.lower().startswith("bearer ") and len(auth) > 14
    out.append(
        {
            "key": "model_providers.ihui 认证方式",
            "want": "env_key 或 http_headers.Authorization 二者有其一",
            "got": f"env_key={prov.get('env_key')!r} · bearer={'有' if has_bearer else '无'}",
            "ok": has_env or has_bearer,
            "why": "两种都没有的话网关会回 401",
            "fixable": False,
            "note": "密钥是明文写在 http_headers 里的，机器共用时注意" if has_bearer else "",
        }
    )

    add(
        "model_catalog_json",
        str(CATALOG),
        cfg.get("model_catalog_json"),
        "目录路径写错就等于没指定，Codex 会用内置那几条",
    )
    add(
        "project_doc_max_bytes",
        DOC_BUDGET,
        cfg.get("project_doc_max_bytes"),
        f"32K 档模型只能吞 {DOC_BUDGET} 字节项目指令，给多了正文会被 reasoning 吃空",
    )

    # 沙箱这一项的键名 2026-12-08 实测纠正：Codex 认的是根级 `sandbox_mode`，
    # 而 `[windows] sandbox` 是另一层实现档（elevated/unelevated），写它不会改变
    # 启动横幅里的 `sandbox:` 一行。写错的表现是"模型愿意调工具、却被自己的
    # 沙箱拦住"，日志里是 `Failed to create unified exec process: helper_unknown_error`。
    add(
        "sandbox_mode",
        "danger-full-access",
        cfg.get("sandbox_mode"),
        "必须直连档，workspace-write 档在本机会起不来执行器（豆包客户端沙箱拦子进程）",
    )
    add(
        "approval_policy",
        "never",
        cfg.get("approval_policy"),
        "不设它每跑一条命令都要等一次批准，一次真实任务能拖到四分钟",
    )

    proj = (cfg.get("projects") or {}).get(str(REPO).lower()) or {}
    add(
        f"projects.{str(REPO).lower()}.trust_level",
        "trusted",
        proj.get("trust_level"),
        "不授信就每次都被问要不要信任这个目录",
        fixable=False,
    )

    a, b, na, nb = catalog_sha_pair()
    out.append(
        {
            "key": "catalog.local == approved",
            "want": f"逐字节一致（{na} 字节）",
            "got": f"local {a}/{na}B · approved {b}/{nb}B",
            "ok": a == b and na == nb,
            "why": "两份不同源，下一次 promote 就会把差异固化下来",
            "fixable": False,
        }
    )
    return out


def toml_literal(v) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    return json.dumps(str(v), ensure_ascii=False)


def set_root_key(text: str, key: str, literal: str) -> str:
    """在根级（第一个 [table] 之前）设一个键，存在就原位替换，不存在就插在预算键后面。"""
    line = f"{key} = {literal}"
    if re.search(rf"^[ \t]*{re.escape(key)}[ \t]*=", text, re.M):
        return re.sub(
            rf'^[ \t]*{re.escape(key)}[ \t]*=[^\n]*', line, text, count=1, flags=re.M
        )
    anchor = f"project_doc_max_bytes = {DOC_BUDGET}"
    if anchor in text:
        return text.replace(anchor, anchor + "\n" + line, 1)
    return line + "\n" + text


def apply_fix(item: dict) -> str:
    key, want = item["key"], item["want"]
    text = CFG.read_text(encoding="utf-8")
    if key in ("sandbox_mode", "approval_policy"):
        text = set_root_key(text, key, json.dumps(str(want)))
    elif key == "model_providers.ihui.base_url":
        pat = r'(\[model_providers\.ihui\]\s*\n(?:[^\[].*\n)*?base_url\s*=\s*)"[^"]*"'
        text, n = re.subn(pat, lambda m: m.group(1) + toml_literal(want), text, count=1)
        if not n:
            return "没找到 [model_providers.ihui] 的 base_url 行，手工看一眼"
    elif key == "model_providers.ihui.wire_api":
        pat = r'(\[model_providers\.ihui\]\s*\n(?:[^\[].*\n)*?wire_api\s*=\s*)"[^"]*"'
        text, n = re.subn(pat, lambda m: m.group(1) + toml_literal(want), text, count=1)
        if not n:
            return "没找到 [model_providers.ihui] 的 wire_api 行，手工看一眼"
    elif key == "model_providers.ihui.env_key":
        pat = r'(\[model_providers\.ihui\]\s*\n(?:[^\[].*\n)*?env_key\s*=\s*)"[^"]*"'
        text, n = re.subn(pat, lambda m: m.group(1) + toml_literal(want), text, count=1)
        if not n:
            return "没找到 [model_providers.ihui] 的 env_key 行，手工看一眼"
    elif key == "project_doc_max_bytes":
        if re.search(r"^\s*project_doc_max_bytes\s*=", text, re.M):
            text = re.sub(
                r"^\s*project_doc_max_bytes\s*=\s*\d+",
                f"project_doc_max_bytes = {want}",
                text,
                count=1,
                flags=re.M,
            )
        else:
            anchor = 'model_reasoning_effort = "medium"'
            if anchor in text:
                text = text.replace(anchor, anchor + f"\nproject_doc_max_bytes = {want}", 1)
            else:
                text = f"project_doc_max_bytes = {want}\n" + text
    elif key == "model_catalog_json":
        if re.search(r"^\s*model_catalog_json\s*=", text, re.M):
            text = re.sub(
                r'^\s*model_catalog_json\s*=\s*"[^"]*"',
                f"model_catalog_json = {toml_literal(want)}",
                text,
                count=1,
                flags=re.M,
            )
        else:
            text = f"model_catalog_json = {toml_literal(want)}\n" + text
    else:
        return "这一项不支持自动修"

    bak = CFG.with_suffix(f".toml.bak-doctor-{time.strftime('%m%d%H%M')}")
    shutil.copy2(CFG, bak)
    CFG.write_text(text, encoding="utf-8")
    return f"已修，备份 {bak.name}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fix", action="store_true", help="缺项自动补齐")
    ap.add_argument("--json", action="store_true", help="输出机器可读")
    args = ap.parse_args()

    if not CFG.exists():
        print(f"[致命] 没有配置文件：{CFG}")
        return 2

    rows = checks()
    bad = [r for r in rows if not r["ok"]]

    if args.fix:
        for r in [x for x in bad if x["fixable"]]:
            print(f"[修] {r['key']}: {apply_fix(r)}")
        rows = checks()
        bad = [r for r in rows if not r["ok"]]

    if args.json:
        print(json.dumps({"ok": not bad, "rows": rows}, ensure_ascii=False, indent=2))
    else:
        for r in rows:
            mark = "OK " if r["ok"] else "✗  "
            print(f"{mark}{r['key']}")
            if not r["ok"]:
                print(f"     要的是 {r['want']!r}，现在是 {r['got']!r}")
                print(f"     为什么：{r['why']}")
            if r.get("note"):
                print(f"     注意：{r['note']}")
        print()
        print(f"结论：{'全通' if not bad else f'{len(bad)} 项不对'}（共 {len(rows)} 项）")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
