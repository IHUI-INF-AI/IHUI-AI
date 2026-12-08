# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""号池探针:把 .env 里 LLM_PROVIDERS 的每个 provider 各打一发最小请求。

为什么要单独一个探针:引擎跑一轮要几十秒,号池挂了只会看到"空文本",定位不到是谁挂。
这个脚本把每个 provider 单独打一次 chat/completions,只回状态码、耗时和正文前若干字,
不打印任何密钥。

用法:
    .venv\\Scripts\\python.exe scripts\\llm_pool_probe.py
    .venv\\Scripts\\python.exe scripts\\llm_pool_probe.py --only ihui_relay,stepfun
"""

from __future__ import annotations

import argparse
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
PROMPT = "只回复两个字:可以"
TIMEOUT = 25


def load_env(path: Path) -> dict[str, str]:
    data: dict[str, str] = {}
    if not path.exists():
        return data
    for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        data[key.strip()] = value
    return data


DEFAULT_MODELS = {
    "stepfun": "step-router-v1",
    "gemini": "gemini-3.8-flash",
}


def pick_model(spec: dict, fallback: str = "") -> str:
    if fallback:
        return fallback
    if spec.get("default_model"):
        return str(spec["default_model"])
    models = spec.get("models") or []
    if models:
        return str(models[0])
    return str(spec.get("model") or "")


UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


def probe_one(name: str, spec: dict, fallback_model: str = "") -> dict:
    api_key = str(spec.get("api_key") or "")
    api_base = str(spec.get("api_base") or "").rstrip("/")
    model = pick_model(spec, fallback_model or DEFAULT_MODELS.get(name, ""))
    if not api_base or not model:
        return {"provider": name, "ok": False, "note": "缺 api_base 或 model"}
    body = json.dumps(
        {
            "model": model,
            "messages": [{"role": "user", "content": PROMPT}],
            "max_tokens": 16,
            "temperature": 0,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{api_base}/chat/completions",
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "User-Agent": UA,
        },
        method="POST",
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            raw = resp.read().decode("utf-8", errors="ignore")
            elapsed = int((time.perf_counter() - started) * 1000)
            text = ""
            try:
                payload = json.loads(raw)
                choices = payload.get("choices") or []
                if choices:
                    text = str((choices[0].get("message") or {}).get("content") or "")
            except json.JSONDecodeError:
                text = raw[:120]
            return {
                "provider": name,
                "ok": resp.status == 200,
                "status": resp.status,
                "model": model,
                "ms": elapsed,
                "text": text.strip()[:80],
            }
    except urllib.error.HTTPError as exc:
        elapsed = int((time.perf_counter() - started) * 1000)
        snippet = exc.read().decode("utf-8", errors="ignore")[:160].replace("\n", " ")
        return {
            "provider": name,
            "ok": False,
            "status": exc.code,
            "model": model,
            "ms": elapsed,
            "text": snippet,
        }
    except Exception as exc:  # noqa: BLE001 - 探针只报结论
        elapsed = int((time.perf_counter() - started) * 1000)
        return {
            "provider": name,
            "ok": False,
            "status": 0,
            "model": model,
            "ms": elapsed,
            "text": f"{type(exc).__name__}: {exc}"[:120],
        }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="", help="逗号分隔的 provider 名")
    parser.add_argument(
        "--model",
        default="",
        help="统一覆盖 model 名(用于 provider 没写 default_model 的情况)",
    )
    args = parser.parse_args()

    env = load_env(ENV_PATH)
    raw = env.get("LLM_PROVIDERS", "")
    if not raw:
        print(f"[probe] {ENV_PATH} 里没有 LLM_PROVIDERS")
        return 2
    try:
        providers = json.loads(raw)
    except json.JSONDecodeError as exc:
        print(f"[probe] LLM_PROVIDERS 不是合法 JSON: {exc}")
        return 2

    only = {x.strip() for x in args.only.split(",") if x.strip()}
    results = []
    for name, spec in providers.items():
        if only and name not in only:
            continue
        if not isinstance(spec, dict):
            continue
        result = probe_one(name, spec, args.model)
        results.append(result)
        flag = "OK  " if result.get("ok") else "FAIL"
        print(
            f"[{flag}] {result['provider']:<12} status={result.get('status')} "
            f"{result.get('ms')}ms model={result.get('model')}"
        )
        if result.get("text"):
            print(f"        {result['text']}")
        _ = os.environ.get("PYTHONIOENCODING")  # 只为显式引用,避免 lint 报未用

    ok = [r["provider"] for r in results if r.get("ok")]
    print("\n=== 结论 ===")
    print(f"可用:{', '.join(ok) if ok else '无'}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
