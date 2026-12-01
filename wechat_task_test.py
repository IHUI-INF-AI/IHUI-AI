# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""端到端：公众号账号 6 草稿 + freepublish 真实发布验证。"""
import json
import os
import subprocess
import time

import requests

BASE = os.environ.get("PUBLISH_BASE", "http://127.0.0.1:8803")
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
                          files={"file": ("wechat_cover.jpg", f, "image/jpeg")}, timeout=60)
    print("UPLOAD", r.status_code, r.text[:500], flush=True)
    if r.status_code != 200:
        return
    cover = r.json()["data"]["file_path"]

    body = {
        "format": "md",
        "title": "公众号发布能力验证",
        "text": "这是一次公众号真实发布链路验证。\n\n公众号适配器通过 draft/add 建立草稿，再调用 freepublish/submit 提交发布。\n\n验证目标：确认账号具备群发发布权限，并能从平台侧核验文章。",
        "cover_path": cover,
        "targets": [{
            "platform": "wechat",
            "account_id": 6,
            "config": {
                "publish_now": True,
                "author": "智汇AI",
                "digest": "公众号真实发布链路验证",
            },
        }],
    }
    r = requests.post(f"{BASE}/api/publish/tasks", headers={**h, "Content-Type": "application/json"},
                      data=json.dumps(body, ensure_ascii=False), timeout=60)
    print("CREATE", r.status_code, r.text[:1200], flush=True)
    if r.status_code != 200:
        return
    task_id = r.json()["data"]["task_id"]
    print("TASK_ID", task_id, flush=True)
    last = None
    for i in range(90):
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
