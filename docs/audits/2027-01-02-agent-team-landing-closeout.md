# 2027-01-02 智能体团队 P0–P4 开发成果补全入仓与接线验证

## 1. 本轮发现（为什么说之前还没开发彻底）

复核 `origin/main` 后发现：2026-12-31～2027-01-02 在本地工作区完成的智能体团队 6 万席位专项核心开发有大量文件尚未进入远端主线：

- 确实缺失于 `origin/main`：52 个核心文件，包括 `agent-team-observability-service.ts`、`agent-team-inbox-guard.ts`、`agent-instance-service.ts`、`agent-instance-queries.ts`、`agent-message-fabric-service.ts`、`agent-message-fabric-runtime.ts`、`agent-message-stream.ts`、`agent-message-worker-pool.ts`、`agent-message-worker.ts`、`agent-message-queries.ts`、`agent-instances-internal.ts`、`agent-instances.ts`/`agent-messages.ts` schema、4 个 Drizzle 迁移、`coordination.ts`/`observability.ts`、`team_task_store.py`、`loadtest_agent_team.py`、`loadtest_team_tasks_server.py`、`agent_team_leader_runtime.py`、verify 脚本、相关单测、路线图与 P0–P4 验收证据文档。
- 已存在但本地版本落后于远端：`agent-team-service.ts`、`agent-team.ts`、`apps/web/src/lib/agent-team.ts` 在远端 `63337f8880`（四边界原生化）已包含 handoff 路由/服务，但本地 P2–P4 新功能分支没有包含该改动；直接提交本地版会回退远端产物转交能力。
- 本地工作区有 P3-03 编排脚本 `run_p3_03_soak.py`、`finalize_p3_03.py`、`watch_p3_03_finalize.py`、`run_p2_03_worker.ts`，但全部硬编码会话工作区路径，未入仓且无法在新环境直接复跑。

## 2. 本轮修复与合并

- **三方合并冲突处理**：以 `63337f8880^` 为基线，将远端 handoff 改动与本地 P2–P4 新功能三方合并到 `agent-team-service.ts` / `agent-team.ts` / `apps/web/src/lib/agent-team.ts`，两份能力均保留；`agent-team-handoff.test.ts` 采用远端最新版。
- **API 接线（在远端最新文件上精确打补丁，不回退其它主线提交）**：
  - `apps/api/src/routes/index.ts` 只补 `agentInstancesInternalRoutes` 导入与 `/api/internal/agent-instances` 注册；
  - `apps/api/src/index.ts` 只补 `startAgentMessageWorker` 导入、启动与 `stopAgentMessageWorker` 停机相位；
  - `apps/api/src/worker-entry.ts` 补独立 worker 进程的 `startAgentMessageWorker`、健康检查与停机；
  - `packages/database/src/schema/index.ts` 导出 `agent-instances` / `agent-messages` schema；`_journal.json` 登记 4 个迁移（idx 592–595）。
- **数据库迁移**：`20261231100000_agent_instances.sql`、`20261231160000_agent_teams_tree.sql`、`20261231180000_agent_messages.sql`、`20261231190000_agent_messages_observability_index.sql` 随代码入仓。
- **P3-03 复跑脚本入仓**：新增 `apps/ai-service/app/scripts/p3_03/`：`run_p3_03_soak.py`、`finalize_p3_03.py`、`watch_p3_03_finalize.py`、`worker_runner.ts`。全部改仓库相对路径（支持 `IHUI_P3_03_WORKDIR` / `IHUI_REPO_ROOT` 覆写）；`run_p3_03_soak.py` 默认输出到脚本同目录 `p3-03-final/`，与 `watch_p3_03_finalize.py` 默认目录对齐；保留 `py_compile` 通过、`--help` 可运行。
- **文档**：`docs/agent-team-60000-roadmap.md` 与 P0–P4 验收报告/JSON/截图随同入仓；路线图登记复跑入口并明确 24 小时实跑仍暂缓。

## 3. 验证结果

- Python 定向测试：`test_loadtest_agent_team.py`、`test_agent_team_leader_runtime.py`、`test_agent_team_leadership.py` → **38 passed**；`test_agent_teams.py`、`test_agent_teams_task_board.py` → **41 passed**。
- API 定向测试（13 个文件）：`agent-team-service` / `inbox-actor` / `inbox-batch` / `inbox-governance` / `observability` / `pagination` / `tree-route` / `discuss-route` / `agent-teams-internal` / `agent-instances` / `agent-message-fabric` / `agent-message-worker-pool` / `agent-team-handoff` → **13 files / 146 passed**。
- Shared 定向测试：`agent-teams-observability.test.ts` → **1 file / 3 passed**。
- 脚本检查：`py_compile` 退出码 0；`run_p3_03_soak.py --help` 退出码 0；`finalize_p3_03.py` 推导 `REPO=C:\IHUI-AI` 且 `ROADMAP` 存在。

## 4. 仍未完成（不伪造）

- `AT6-P3-03` 六万席位 24 小时稳定性/泄漏实跑：本轮完成的是**代码、脚本、证据与复跑入口全部入仓**；真实 24 小时挂机压测仍按李总 2027-01-01 指示暂缓，需明确恢复后才执行，不能伪造 24 小时读数。
- 远程电源真实 live 动作、真实跨机 WOL、多引擎杀软扫描等仍属硬件/在场确认边界，本轮未执行真实电源动作。
