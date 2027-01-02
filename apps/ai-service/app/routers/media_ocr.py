# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""聊天图片 OCR 端点（本地 RapidOCR，零 key / 零费用 / 完全离线）。

Web / RN / 小程序选中 OCR 模型时由 API 服务代理上传图片到这里；与全文检索 OCR 共用
``sag2_lexical.ocr_text`` 单例与版式重排，聊天场景不套 12 字下限（短标签也要能认）。
"""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel

from ..core.jwt_auth import require_request_user_id
from ..utils.upload_read import read_capped

router = APIRouter()

MAX_OCR_UPLOAD_BYTES = 32 * 1024 * 1024
_ALLOWED_SUFFIXES = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff", ".gif")


class OCRResponse(BaseModel):
    text: str
    engine: str
    model: str = "rapidocr-zh-local"
    stub: bool = False
    layout: str = "unknown"


def _suffix_of(filename: str | None) -> str:
    name = (filename or "").lower()
    return "." + name.rsplit(".", 1)[-1] if "." in name else ""


@router.post("/voice/ocr", response_model=OCRResponse)
async def voice_ocr(
    file: UploadFile = File(..., description="待识别图片(png/jpg/webp/bmp/tiff/gif)"),
    _user_id: str = Depends(require_request_user_id),
) -> OCRResponse:
    """上传图片 → 本地 RapidOCR 识别为文字（短标签保留，不进行 12 字下限过滤）。"""
    suffix = _suffix_of(file.filename or "")
    mime = (file.content_type or "").lower()
    if suffix not in _ALLOWED_SUFFIXES and not mime.startswith("image/"):
        raise HTTPException(status_code=400, detail="仅支持 png / jpg / webp / bmp / tiff / gif 图片")

    data = await read_capped(file, MAX_OCR_UPLOAD_BYTES)
    if data is None:
        raise HTTPException(
            status_code=413,
            detail=f"图片超过 {MAX_OCR_UPLOAD_BYTES // (1024 * 1024)}MB 上限",
        )
    if not data:
        raise HTTPException(status_code=400, detail="图片内容为空")

    from ..services.sag2_lexical import ocr_text

    text, engine, reason, meta = await asyncio.to_thread(ocr_text.ocr_chat_image_bytes, data)
    if not text or not text.strip():
        reason_text = reason or "empty"
        if reason_text.startswith("decode-failed"):
            raise HTTPException(status_code=422, detail="图片解码失败，请换一张清晰的标准图片重试")
        if "missing" in reason_text or "engine-init-failed" in reason_text:
            raise HTTPException(status_code=503, detail=f"本地 OCR 引擎暂不可用（{reason_text}）")
        raise HTTPException(status_code=422, detail=f"未识别到文字（{reason_text}）")
    return OCRResponse(
        text=text.strip(),
        engine=engine or "rapidocr",
        layout=str(meta.get("layout") or "unknown"),
    )
