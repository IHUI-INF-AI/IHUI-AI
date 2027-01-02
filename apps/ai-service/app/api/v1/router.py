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
    agent_chat,
    agent_tasks,
    chat,
    external_import,
    knowledge_fs,
    knowledge_graph,
    knowledge_write,
    master_chat,
    master_confirmations,
    master_projects,
    master_remote,
    master_runs,
    master_schedule,
    master_tool_pack,
    rag,
    sag2_lexical,
)

api_v1_router = APIRouter()
api_v1_router.include_router(chat.router, prefix="/ai", tags=["v1-chat"])
# 总管人格固定四工具（含 create_artifact）；普通 chat 不受影响（2026-11-28，P3-01/P3-02）
api_v1_router.include_router(master_chat.router, prefix="/ai/master", tags=["v1-master-chat"])
# 单智能体单聊/执行入口（2026-12-08 接线）：此前模块与处理器都已写好但**没挂载**，
# 团队派单与"找某个智能体单独干一件活"在运行时全是 404 —— 属于"造好没装车"，
# 挂载即其唯一失效点。人格、工具包与边界文案都在该模块内固定，不在此复制。
api_v1_router.include_router(agent_chat.router, prefix="/ai/master/agents", tags=["v1-agent-chat"])
# 总管运行控制显式 HTTP 面：pause/resume/talk/stop 直接操作已知 runId
api_v1_router.include_router(master_runs.router, prefix="/ai/master", tags=["v1-master-runs"])
# 总管定时任务 HTTP 面（2026-12-11）：/ai/master/schedule 的列表与撤销，
# 供 Web 控制台展示/撤销；归属过滤与 stub 防御全在 MasterScheduleTool 内。
api_v1_router.include_router(master_schedule.router, prefix="/ai/master", tags=["v1-master-schedule"])
# 总管待拍板统一队列显式 HTTP 面（Y1-Q2-01，2027-01-01）：列表/一键确认/驳回，
# 预检摘要重核与受限令牌执行都在 master_tool_confirmation 内，不另起第二套确认语义。
api_v1_router.include_router(master_confirmations.router, prefix="/ai/master", tags=["v1-master-confirmations"])
# 总管项目档案 HTTP 面（2026-12-19）：/ai/master/projects 列表与 /projects/brief 只读档案，
# 供驾驶舱「项目档案 / 项目切换」；白名单与摘要实现全在 master_tools/memory.py。
api_v1_router.include_router(master_projects.router, prefix="/ai/master", tags=["v1-master-projects"])
# 总管工具包显式 HTTP 面（2027-01-02 Y1-Q4-01 补）：list/search/schema/call 四动作与
# master_tool_pack 工具同一实现，供 Web 控制台与移动端工作台原生入口调用。
api_v1_router.include_router(master_tool_pack.router, prefix="/ai/master", tags=["v1-master-tool-pack"])
# 云端执行器入口（2026-12-03）：只有 CLOUD_EXECUTOR_ENABLED=true 才执行，内部票主体鉴权
api_v1_router.include_router(master_remote.router, prefix="/ai/master", tags=["v1-master-remote"])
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
# 持久任务队列(2026-12-01,7×24 交付第四刀的对外门:提交/查询/水位,执行由常驻 worker 领)
api_v1_router.include_router(agent_tasks.router, prefix="/ai/agent-tasks", tags=["v1-agent-tasks"])
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
