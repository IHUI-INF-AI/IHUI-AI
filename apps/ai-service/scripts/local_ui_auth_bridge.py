# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

import json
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

    def _send_json(self, status: int, payload: bytes, content_type: str = "application/json") -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def _read_body(self) -> bytes | None:
        """读完请求体，包含 chunked；否则 keep-alive 下残留字节会被当成下一个请求行。"""
        if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
            chunks: list[bytes] = []
            while True:
                line = self.rfile.readline().strip()
                size = int(line.split(b";", 1)[0], 16)
                if size == 0:
                    self.rfile.readline()
                    break
                chunks.append(self.rfile.read(size))
                self.rfile.readline()
            return b"".join(chunks) or None
        length = int(self.headers.get("Content-Length") or "0")
        return self.rfile.read(length) if length else None

    def _forward(self) -> None:
        # 本地验收浏览器没有真实的 refresh_token cookie。上游 /auth/refresh 因此回
        # 400「refreshToken 必填」，前端 useAuthBootstrap 会判未登录，历史页查询
        # 就一直停在 SSR 的 0 值上。桥本来就持有可用令牌，这里直接按刷新成功的
        # 信封回给浏览器；后续 /auth/me 仍走真实上游，不是伪造用户资料。
        if self.command == "POST" and self.path.split("?", 1)[0] == "/api/auth/refresh":
            self._read_body()  # 必须消费请求体，否则 keep-alive 下一请求会解析错乱
            payload = json.dumps(
                {
                    "code": 0,
                    "message": "success",
                    "data": {"accessToken": TOKEN, "refreshToken": TOKEN},
                }
            ).encode()
            self._send_json(200, payload)
            return

        body = self._read_body()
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

        self._send_json(status, payload, content_type)

    do_POST = _forward
    do_GET = _forward
    do_PUT = _forward
    do_DELETE = _forward
    do_OPTIONS = _forward


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
