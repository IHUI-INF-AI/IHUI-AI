# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""压测专用最小服务: 只挂团队任务编排路由（AT6-P0-02）。

为什么单独起一个最小应用，而不是直接拉起整份 ``app.main:app``：
- 压测只需要 ``/api/orchestration/teams/{team_id}/tasks*`` 这几个真实路由，
  全量应用启动会附带调度器/后台任务，压测期间重复跑副作用大；
- 这里挂的仍是**同一份** ``app.routers.team_orchestration.router`` 与
  ``app.services.agent_teams.team_task_board``，走 PG 后端（``IHUI_TEAM_TASK_DSN``），
  不是另写一套逻辑。

用法（在 ``apps/ai-service`` 目录下，显式设置 DSN，不读 .env 里的空值）::

    .venv\\Scripts\\python.exe -m app.scripts.loadtest_team_tasks_server ^
        --port 8898 --dsn "postgresql://user:pass@127.0.0.1:5432/ihui"

健康检查 ``GET /health`` 返回当前任务板后端（postgres / json），压测前先确认是 postgres。
"""

from __future__ import annotations

import argparse
import os


def main() -> None:
    parser = argparse.ArgumentParser(description="AT6-P0-02 压测用团队任务编排最小服务")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8898)
    parser.add_argument("--dsn", required=True, help="Postgres 连接串，写入 IHUI_TEAM_TASK_DSN")
    args = parser.parse_args()

    # 必须在 import app.services.agent_teams 之前设置：team_task_board 是模块级单例，
    # 导入那一刻就决定走 PG 还是 JSON。
    os.environ["IHUI_TEAM_TASK_DSN"] = args.dsn

    import uvicorn
    from fastapi import FastAPI

    from app.routers.team_orchestration import router as team_orchestration_router
    from app.services.agent_teams import team_task_board

    app = FastAPI(title="ihui-team-tasks-loadtest", docs_url=None, redoc_url=None)
    app.include_router(team_orchestration_router, prefix="/api")

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {
            "status": "ok",
            "service": "ihui-team-tasks-loadtest",
            "backend": team_task_board.backend,
        }

    # keep-alive 放宽到 75 秒：uvicorn 默认 5 秒与 httpx 池默认 5 秒同刻，回收竞态会让
    # 复用的旧连接偶发 ReadError（上一轮 6 万任务创建里丢了 1 条）；客户端池 3 秒先回收即无竞态。
    uvicorn.run(
        app,
        host=args.host,
        port=args.port,
        log_level="warning",
        timeout_keep_alive=75,
    )


if __name__ == "__main__":
    main()
