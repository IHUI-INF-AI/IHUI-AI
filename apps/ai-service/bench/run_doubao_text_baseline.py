# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""豆包纯对话基线：同一批 30 题提示，只让模型用文字回答，不提供任何工具。

这不是“同题工具基线”，而是一份可审计的对照：证明豆包桥能回答哪些题、
在 3 万 token 上下文窗口下哪些题根本进不去，以及纯文字回答能覆盖多少任务。
"""

from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any

from bench.run_company_tools import DEFAULT_TASKS, _provider_config, _read_env_value

SERVICE_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = SERVICE_ROOT / ".tmp" / "company-baseline-doubao-text.json"


def _call(prompt: str, key: str, secret: str, model: str, timeout: float = 180.0) -> dict[str, Any]:
    body = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "你是豆包。请直接回答用户任务，用文字给出可执行方案和关键内容；"
                    "你没有工具，不能创建文件，必须明确说明哪些交付物只是文字草案。"
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 900,
    }
    req = urllib.request.Request(
        "http://127.0.0.1:8808/v1/chat/completions",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {key}",
            "X-Api-Secret": secret,
            "Content-Type": "application/json; charset=utf-8",
        },
        method="POST",
    )
    started = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        elapsed = time.time() - started
        message = ((raw.get("choices") or [{}])[0].get("message") or {})
        content = str(message.get("content") or "")
        return {
            "ok": True,
            "status": resp.status,
            "latency_s": round(elapsed, 2),
            "usage": raw.get("usage") or {},
            "content": content,
            "chars": len(content),
            "finish_reason": (raw.get("choices") or [{}])[0].get("finish_reason"),
        }
    except urllib.error.HTTPError as exc:
        return {
            "ok": False,
            "status": exc.code,
            "latency_s": round(time.time() - started, 2),
            "error": exc.read().decode("utf-8", errors="replace")[:1200],
            "chars": 0,
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "ok": False,
            "status": 0,
            "latency_s": round(time.time() - started, 2),
            "error": f"{type(exc).__name__}: {exc}"[:1200],
            "chars": 0,
        }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--tasks", type=Path, default=DEFAULT_TASKS)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--model", default="Doubao-Seed-2.1-Pro")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--sleep", type=float, default=2.0)
    args = parser.parse_args()
    payload = json.loads(args.tasks.read_text(encoding="utf-8"))
    tasks = payload.get("tasks") or []
    if args.limit:
        tasks = tasks[: args.limit]
    provider = _provider_config("doubao_web")
    key = str(provider.get("api_key") or "")
    secret = _read_env_value("DOUBAO_WEB_API_SECRET")
    rows: list[dict[str, Any]] = []
    for index, task in enumerate(tasks, 1):
        prompt = (
            str(task.get("prompt") or "")
            + "\n\n请只输出文字方案和关键内容，不要声称已经创建文件；"
            "如果需要交付物，请明确标注“以下为文字草案，未落盘”。"
        )
        result = _call(prompt, key, secret, args.model)
        result.update(
            {
                "task_id": task.get("id"),
                "title": task.get("title"),
                "category": task.get("category"),
                "points": task.get("points"),
                "prompt_chars": len(prompt),
            }
        )
        rows.append(result)
        print(
            f"[{index}/{len(tasks)}] {task.get('id')} "
            f"{'OK' if result['ok'] else 'ERR'} {result['status']} {result['chars']}字 {result['latency_s']}s"
        )
        time.sleep(max(0.0, args.sleep))
    summary = {
        "model": args.model,
        "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "tasks": len(rows),
        "ok": sum(1 for r in rows if r["ok"]),
        "failed": sum(1 for r in rows if not r["ok"]),
        "total_chars": sum(r["chars"] for r in rows),
        "total_tokens": sum(int((r.get("usage") or {}).get("total_tokens") or 0) for r in rows),
        "avg_latency_s": round(sum(r["latency_s"] for r in rows) / max(1, len(rows)), 2),
        "artifacts_written": 0,
        "note": "纯对话基线：没有工具、没有文件落盘，不能当作同题工具胜率。",
    }
    doc = {"summary": summary, "results": rows}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))
    print(f"json -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
