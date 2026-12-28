# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AI 助教 / 教育工具。

复用既有 `/api/ai-tutor/*`（讲解、提示、出题）与 `/api/learn/*`（课程检索、
课程详情、学习进度）。工具只负责编排和读取，不自行生成课程数据；课程内容
仍以学习平台已发布的数据为准。
"""
from __future__ import annotations

from typing import Any

from .api_ops_common import dispatch, fail

_TOOL = "ai_tutor"
_ROUTES: dict[str, tuple[str, str]] = {
    "explain": ("POST", "/api/ai-tutor/explain"),
    "hint": ("POST", "/api/ai-tutor/hint"),
    "quiz": ("POST", "/api/ai-tutor/quiz"),
    # 2026-12-23:作业/试卷拍照批改复用既有 /api/ai-marking/grade(个人号池算力、不扣智汇值),
    # 与教育板块「AI 一键批改作业」同一接口、同一落库记录,不在工具层另起一套。
    "grade": ("POST", "/api/ai-marking/grade"),
    "courses": ("GET", "/api/learn/lessons"),
    "course_detail": ("GET", "/api/learn/lessons/:lessonId"),
    "progress": ("GET", "/api/learn/lessons/:lessonId/progress"),
}
# 视觉批改单档常见 20-40s、多档轮转预算 150s,API 代理 deadline 170s;
# 这里给 185s,避免 30s 默认值把正常批改拦腰截断(与 learning_tools 其它 action 不同)。
_TIMEOUTS: dict[str, float] = {"grade": 185.0}


async def ai_tutor(arguments: dict[str, Any]) -> dict[str, Any]:
    """按学段/主题讲解、出题，或检索课程与学习进度。

    action:
      - explain(默认):讲清一个学科概念
      - hint:给提示但不直接给答案
      - quiz:按知识点出题
      - courses:按关键词/分类检索课程
      - course_detail:看某门课的章节与小节
      - progress:看某门课的学习进度
    """
    if not isinstance(arguments, dict):
        return fail(_TOOL, "INVALID_ARGS", "arguments 必须为 dict")
    action = str(arguments.get("action") or "explain").strip()
    payload = arguments.get("payload")
    if not isinstance(payload, dict):
        # MCP schema 的字段是平铺的；action / __user_id 只走控制面，不进入业务请求体。
        payload = {
            key: value
            for key, value in arguments.items()
            if key not in ("action", "payload", "__user_id") and value is not None
        }
    if action == "grade":
        images = payload.get("images")
        if images is None:
            images = payload.pop("image_urls", None)
        if isinstance(images, str):
            images = [images]
        if not isinstance(images, list) or not [x for x in images if isinstance(x, str) and x.strip()]:
            return fail(
                _TOOL,
                "MISSING_IMAGES",
                "批改需要作业/试卷图片：请把用户消息里的图片链接(或 /uploads/ 路径)原样放进 images 数组，最多 6 张。",
            )
        payload["images"] = images[:6]
    return await dispatch(
        _TOOL,
        {"action": action, "__user_id": arguments.get("__user_id"), "payload": payload},
        _ROUTES,
        hint="课程类 action 只读取平台已发布内容；没有匹配课程时如实说明，不虚构课程或进度。",
        timeouts=_TIMEOUTS,
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
