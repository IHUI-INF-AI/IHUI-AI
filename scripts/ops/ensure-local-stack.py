# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""确保本机验收栈(ai-service 8807 + 网关 8821)活着;死了就地拉起,不弹窗。

2026-12-07 实测:8807 会被并发会话/build 杀掉,日志无 traceback(外部终止)。
Codex 目录验收里那批走 ai-service 路由的模型(gemini/grok/nvidia/mistral/kimi 等)
因此 1-3s 内直接失败,被误判成"模型不可用"。判"能不能用"前必须先自愈栈。

用法:
  python scripts/ops/ensure-local-stack.py            # 检查并按需拉起
  python scripts/ops/ensure-local-stack.py --check    # 只检查,不拉起
退出码 0 = 都在;2 = 起不来(打印未判定原因)
"""
import argparse
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(r"C:\IHUI-AI")
LOG = ROOT / ".tmp" / "gw-guard"
AI_PY = ROOT / "apps" / "ai-service" / ".venv" / "Scripts" / "python.exe"
FLAGS = 0x08000000 | 0x00000008  # CREATE_NO_WINDOW | DETACHED_PROCESS


def alive(url: str, timeout: float = 3.0) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return 200 <= r.status < 300
    except Exception:
        return False


def spawn(argv, cwd: Path, log_name: str, env_extra: dict | None = None):
    LOG.mkdir(parents=True, exist_ok=True)
    fo = open(LOG / f"{log_name}.log", "a", encoding="utf-8", errors="ignore")
    fe = open(LOG / f"{log_name}.err", "a", encoding="utf-8", errors="ignore")
    env = dict(os.environ)
    env.setdefault("PYTHONIOENCODING", "utf-8")
    env.setdefault("PYTHONUTF8", "1")
    if env_extra:
        env.update(env_extra)
    p = subprocess.Popen(argv, cwd=str(cwd), stdout=fo, stderr=fe, stdin=subprocess.DEVNULL,
                         creationflags=FLAGS, env=env, close_fds=True)
    return p


def ensure_ai() -> bool:
    if alive("http://127.0.0.1:8807/health"):
        return True
    spawn([str(AI_PY), "-X", "utf8", "-m", "uvicorn", "app.main:app", "--app-dir",
           str(ROOT / "apps" / "ai-service"), "--host", "127.0.0.1", "--port", "8807"],
          ROOT / "apps" / "ai-service", "ai-8807-auto")
    for _ in range(90):
        if alive("http://127.0.0.1:8807/health"):
            return True
        time.sleep(1)
    return False


def ensure_api() -> bool:
    if alive("http://127.0.0.1:8821/health"):
        return True
    spawn(["node", "--import", "tsx", "--env-file=.env", "src/index.ts"], ROOT / "apps" / "api",
          "api-8821-auto", {"PORT": "8821", "AI_SERVICE_URL": "http://127.0.0.1:8807"})
    for _ in range(90):
        if alive("http://127.0.0.1:8821/health"):
            return True
        time.sleep(1)
    return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    state = {"ai8807": alive("http://127.0.0.1:8807/health"),
             "api8821": alive("http://127.0.0.1:8821/health")}
    if not a.check:
        if not state["ai8807"]:
            state["ai8807"] = ensure_ai()
        if not state["api8821"]:
            state["api8821"] = ensure_api()
    print(json.dumps(state, ensure_ascii=False))
    return 0 if all(state.values()) else 2


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
