# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""通用网页平台真实发布任务测试：python web_task.py payload.json

payload.json:
{"platform":"baijiahao","account_id":17,"title":"...","text":"...","image":"D:\\...jpg","config":{}}
"""
import json
import os
import subprocess
import sys
import time

import requests

BASE = os.environ.get("PUBLISH_BASE", "http://127.0.0.1:8803")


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
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        spec = json.load(f)
    platform = spec["platform"]
    account_id = int(spec["account_id"])
    title = spec["title"]
    body = spec["text"]
    image = spec.get("image", "")
    config = spec.get("config") or {}
    tok = token()
    h = {"Authorization": f"Bearer {tok}"}
    cover = ""
    if image:
        with open(image, "rb") as f:
            r = requests.post(f"{BASE}/api/publish/upload", headers=h,
                              files={"file": (os.path.basename(image), f, "image/jpeg")}, timeout=60)
        print("UPLOAD", r.status_code, r.text[:500], flush=True)
        if r.status_code == 200:
            cover = r.json()["data"]["file_path"]

    payload = {
        "format": "md",
        "title": title,
        "text": body,
        "targets": [{"platform": platform, "account_id": account_id, "config": config}],
    }
    if cover:
        payload["cover_path"] = cover
    r = requests.post(f"{BASE}/api/publish/tasks", headers={**h, "Content-Type": "application/json"},
                      data=json.dumps(payload, ensure_ascii=False), timeout=60)
    print("CREATE", r.status_code, r.text[:1200], flush=True)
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
            print("POLL", i, data.get("status"), json.dumps(data, ensure_ascii=False)[:1800], flush=True)
            last = data
        if data.get("status") in ("success", "failed", "partial", "canceled"):
            print("FINAL", json.dumps(data, ensure_ascii=False, indent=2)[:3000], flush=True)
            break


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
