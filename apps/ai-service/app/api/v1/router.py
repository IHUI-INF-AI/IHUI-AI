# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""API v1 统一路由(挂载在 /api/v1 前缀)。

聚合 chat / agent / rag / knowledge-graph / sag2-lexical 子路由。
"""

from __future__ import annotations

from fastapi import APIRouter

from . import (
    agent,
    chat,
    external_import,
    knowledge_fs,
    knowledge_graph,
    knowledge_write,
    master_chat,
    master_runs,
    rag,
    sag2_lexical,
)

api_v1_router = APIRouter()
api_v1_router.include_router(chat.router, prefix="/ai", tags=["v1-chat"])
# 总管人格固定四工具（含 create_artifact）；普通 chat 不受影响（2026-11-28，P3-01/P3-02）
api_v1_router.include_router(master_chat.router, prefix="/ai/master", tags=["v1-master-chat"])
# 总管运行控制显式 HTTP 面：pause/resume/talk/stop 直接操作已知 runId
api_v1_router.include_router(master_runs.router, prefix="/ai/master", tags=["v1-master-runs"])
api_v1_router.include_router(agent.router, prefix="/ai", tags=["v1-agent"])
api_v1_router.include_router(rag.router, prefix="/ai", tags=["v1-rag"])
# 知识图谱(G5 - 2026-07-21)
api_v1_router.include_router(
    knowledge_graph.router, prefix="/ai/knowledge-graph", tags=["v1-knowledge-graph"]
)
# 知识文件系统(G2 - 2026-10-31,对齐 Trae ckg Cfs* 读半边,只读)
api_v1_router.include_router(
    knowledge_fs.router, prefix="/ai/knowledge-fs", tags=["v1-knowledge-fs"]
)
# 外部运行时导入(2026-10-31,对齐 Qoder 导入数据 4 维命名空间)
api_v1_router.include_router(
    external_import.router, prefix="/ai/external-import", tags=["v1-external-import"]
)
# 知识卡片 agent 写面(b43,2026-10-31,遵循统一工程规范)
api_v1_router.include_router(
    knowledge_write.router, prefix="/ai/knowledge-write", tags=["v1-knowledge-write"]
)
# SAG2 词法多跳检索通道(2026-11-08,复现 SAG Wiki 行为与设计并超越:零模型建库 + 查询时关联 + 显式降级留痕)
api_v1_router.include_router(sag2_lexical.router, prefix="/ai/sag2", tags=["v1-sag2-lexical"])
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
