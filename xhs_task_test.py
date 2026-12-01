# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""端到端：小红书账号 8 真实发布一条图文笔记，并回填 note_id / URL。"""
import json
import os
import subprocess
import time

import requests

BASE = os.environ.get("PUBLISH_BASE", "https://www.aizhs.top")
IMG = r"D:\DevEnv\ihui-prod\xhs_card.jpg"


def token() -> str:
    env_tok = os.environ.get("ADMIN_TOKEN", "").strip()
    if env_tok:
        return env_tok
    out = subprocess.check_output(["node", r"D:\DevEnv\secrets\ihui-admin-session.cjs", "token"], text=True)
    for line in out.splitlines():
        if line.strip().startswith("eyJ"):
            return line.strip()
    raise RuntimeError("no token")


def main():
    tok = token()
    h = {"Authorization": f"Bearer {tok}"}
    with open(IMG, "rb") as f:
        r = requests.post(f"{BASE}/api/publish/upload", headers=h,
                          files={"file": ("xhs_card.jpg", f, "image/jpeg")}, timeout=60)
    print("UPLOAD", r.status_code, r.text[:600], flush=True)
    if r.status_code != 200:
        return
    up = r.json()["data"]
    file_path = up.get("file_path") or up.get("path") or up.get("url")
    print("FILE_PATH", file_path, flush=True)

    body = {
        "format": "image",
        "title": "GPT-5语音延迟终验",
        "text": "GPT-5 Turbo语音到语音延迟实测：200毫秒以内，接近人类对话节奏，AI交互正在从指令式走向对话式。",
        "images": [file_path],
        "cover_path": file_path,
        "targets": [{
            "platform": "xiaohongshu",
            "account_id": 8,
            "config": {"tags": ["AI", "GPT-5", "人工智能"]},
        }],
    }
    r = requests.post(f"{BASE}/api/publish/tasks", headers={**h, "Content-Type": "application/json"},
                      data=json.dumps(body, ensure_ascii=False), timeout=60)
    print("CREATE", r.status_code, r.text[:1500], flush=True)
    if r.status_code != 200:
        return
    task_id = r.json()["data"]["task_id"]
    print("TASK_ID", task_id, flush=True)
    last = None
    for i in range(120):
        time.sleep(2)
        rr = requests.get(f"{BASE}/api/publish/tasks/{task_id}", headers=h, timeout=30)
        data = rr.json().get("data") or {}
        if data != last:
            print("POLL", i, data.get("status"), json.dumps(data, ensure_ascii=False)[:2000], flush=True)
            last = data
        if data.get("status") in ("success", "failed", "partial", "canceled"):
            print("FINAL", json.dumps(data, ensure_ascii=False, indent=2)[:3500], flush=True)
            break


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
