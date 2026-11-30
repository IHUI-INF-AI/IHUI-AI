"""本地 UI→AI 鉴权桥（仅回环，开发验收用，不要用于生产）。

Web 8813 的 IHUI_AI_PROXY_TARGET 指向 8824；浏览器里的 auth_token 过期后，
ai-service 会 401。这个桥把请求原样转给 127.0.0.1:8803，并用本地开发 JWT
覆盖 Authorization；不接触豆包、不改模型链路，只解决本地 UI 验收的旧cookie问题。

启动前设置（或用 start-local-doubao-stack.ps1 自动生成）：
  UI_AI_BRIDGE_TOKEN_FILE  本地 JWT 文件，默认 D:\\IHUI-Work\\ma-api\\.tmp\\jwt-long.txt
可选：
  UI_AI_BRIDGE_UPSTREAM    默认 http://127.0.0.1:8803
  UI_AI_BRIDGE_PORT        默认 8824
"""
from __future__ import annotations

import os
import pathlib
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = os.environ.get("UI_AI_BRIDGE_UPSTREAM", "http://127.0.0.1:8803")
TOKEN_FILE = os.environ.get(
    "UI_AI_BRIDGE_TOKEN_FILE", r"D:\IHUI-Work\ma-api\.tmp\jwt-long.txt"
)
PORT = int(os.environ.get("UI_AI_BRIDGE_PORT", "8824"))
TOKEN = pathlib.Path(TOKEN_FILE).read_text(encoding="utf-8").strip()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # noqa: A003
        return

    def _forward(self) -> None:
        length = int(self.headers.get("Content-Length") or "0")
        body = self.rfile.read(length) if length else None
        headers = {
            "Authorization": f"Bearer {TOKEN}",
            "Accept": self.headers.get("Accept", "application/json"),
            "Content-Type": self.headers.get("Content-Type", "application/json"),
        }
        req = urllib.request.Request(
            UPSTREAM + self.path,
            data=body,
            headers=headers,
            method=self.command,
        )
        try:
            resp = urllib.request.urlopen(req, timeout=180)
            status = resp.status
            payload = resp.read()
            content_type = resp.headers.get("Content-Type", "application/json")
        except urllib.error.HTTPError as exc:
            status = exc.code
            payload = exc.read()
            content_type = exc.headers.get("Content-Type", "application/json")
        except Exception as exc:  # noqa: BLE001
            status = 502
            payload = f'{{"code":502,"message":"ui-ai bridge: {type(exc).__name__}"}}'.encode()
            content_type = "application/json"

        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    do_POST = _forward
    do_GET = _forward
    do_PUT = _forward
    do_DELETE = _forward
    do_OPTIONS = _forward


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
