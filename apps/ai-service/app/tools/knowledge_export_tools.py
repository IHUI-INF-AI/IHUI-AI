# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""知识库导出 Agent 工具。

只通过既有 `/api/knowledge/docs` 与 `/api/knowledge/docs/:id/chunks` 读取当前用户
自己的知识库，把文档标题与切片按顺序拼成 Markdown 或 JSON 正文返回，供模型或
外部系统直接复用/另存为文件。不写任何服务端状态，不读取他人资料。
"""
from __future__ import annotations

import json
from typing import Any

from .api_ops_common import api_request

_TOOL = "export_knowledge"
_MAX_DOCS = 20
_MAX_CHUNKS_PER_DOC = 100
_MAX_CONTENT_CHARS = 120_000


def _fail(code: str, message: str) -> dict[str, Any]:
    return {"tool": _TOOL, "ok": False, "errorCode": code, "message": message}


def _as_list(payload: Any) -> list[Any]:
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("items", "data", "docs", "chunks", "list"):
            value = payload.get(key)
            if isinstance(value, list):
                return value
    return []


async def export_knowledge(arguments: dict[str, Any]) -> dict[str, Any]:
    """把当前用户知识库导出为 Markdown/JSON 正文（最多 20 篇、总计约 12 万字符）。"""
    if not isinstance(arguments, dict):
        return _fail("INVALID_ARGS", "arguments 必须为 dict")
    user_id = str(arguments.get("__user_id") or "").strip()
    if not user_id:
        return _fail("MISSING_USER", "缺少当前用户身份")
    fmt = str(arguments.get("format") or "markdown").strip().lower()
    if fmt in ("md", "markdown"):
        fmt = "markdown"
    elif fmt == "json":
        pass
    else:
        return _fail("INVALID_FORMAT", "format 仅支持 markdown 或 json")
    scope = str(arguments.get("scope") or "").strip()

    listed = await api_request(
        "GET",
        "/api/knowledge/docs",
        tool=_TOOL,
        user_id=user_id,
        params={"limit": 200, "offset": 0},
    )
    if not listed.get("ok"):
        return _fail(str(listed.get("errorCode") or "LIST_FAILED"), str(listed.get("message") or "读取知识库文档列表失败"))
    docs = [doc for doc in _as_list(listed) if isinstance(doc, dict)]
    if scope:
        keyword = scope.casefold()
        docs = [doc for doc in docs if keyword in str(doc.get("title") or "").casefold()]

    truncated = len(docs) > _MAX_DOCS
    exported: list[dict[str, Any]] = []
    for doc in docs[:_MAX_DOCS]:
        doc_id = doc.get("id")
        if isinstance(doc_id, bool) or not isinstance(doc_id, (int, str)):
            continue
        chunks_res = await api_request(
            "GET",
            f"/api/knowledge/docs/{doc_id}/chunks",
            tool=_TOOL,
            user_id=user_id,
            params={"limit": _MAX_CHUNKS_PER_DOC},
        )
        if not chunks_res.get("ok"):
            continue
        chunks = _as_list(chunks_res)
        text_parts = [
            str(chunk.get("content") or "").strip()
            for chunk in chunks
            if isinstance(chunk, dict) and str(chunk.get("content") or "").strip()
        ]
        exported.append(
            {
                "id": doc_id,
                "title": str(doc.get("title") or f"文档 {doc_id}"),
                "sourceType": doc.get("sourceType"),
                "createdAt": doc.get("createdAt"),
                "chunkCount": doc.get("chunkCount"),
                "content": "\n\n".join(text_parts),
            }
        )

    if fmt == "json":
        content = json.dumps(exported, ensure_ascii=False, indent=2)
    else:
        blocks = []
        for item in exported:
            blocks.append(f"# {item['title']}\n\n{item['content']}".rstrip())
        content = "\n\n---\n\n".join(blocks)
    if len(content) > _MAX_CONTENT_CHARS:
        content = content[:_MAX_CONTENT_CHARS]
        truncated = True
    return {
        "tool": _TOOL,
        "ok": True,
        "format": fmt,
        "count": len(exported),
        "truncated": truncated,
        "content": content,
    }