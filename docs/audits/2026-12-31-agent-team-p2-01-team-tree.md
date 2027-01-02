# AT6-P2-01 团队树（parent / depth / path）+ 全树广播 · 实现与验证记录

日期：2026-12-31　范围：`agent_teams` 团队树字段与接口扩展、全树广播、总管 `agent_teams` 工具同步。
原始验证数据：`docs/audits/agent-team-p2-01-verify-2026-12-31.json`。

## 1. 实现内容

| 层 | 文件 | 改动 |
|---|---|---|
| 数据库迁移 | `packages/database/drizzle/20261231160000_agent_teams_tree.sql` | `agent_teams` 新增 `parent_team_id`（自引用外键，`ON DELETE SET NULL`）、`depth`（默认 0，CHECK 0..8）、`path`（物化路径 `/{id}`，回填存量后去掉临时默认值并加 `<> ''` CHECK）；索引 `agent_teams_parent_idx`、`agent_teams_path_idx`；整份 SQL 可重复执行 |
| Schema | `packages/database/src/schema/agent-teams.ts`、`drizzle/meta/_journal.json` | Drizzle 自引用列与三条 CHECK、两个索引；迁移日志 idx=593（`when=1798732800000`） |
| 仓储 | `apps/api/src/db/agent-team-queries.ts` | `createTeamWithLead` 支持预生成 `id` 与 `parentTeamId/depth/path`；新增 `listChildTeams`（LEFT JOIN 聚合直接子团队在队人数）、`countSubtreeRecipientsOverLimit`（子树未读满额槽位数）、`listSubtreeMembers`（`DISTINCT ON` 按成员去重、落最浅层团队）、`insertTreeBroadcastRows`（跨团队多行 INSERT 幂等跳过） |
| 服务 | `apps/api/src/services/agent-team-service.ts` | 新增常量 `AGENT_TEAM_MAX_DIRECT_MEMBERS=500`、`AGENT_TEAM_TREE_MAX_DEPTH=8`、`AGENT_TEAM_TREE_BROADCAST_MAX=100000`；新增错误码 `TEAM_MEMBER_LIMIT_EXCEEDED`、`TEAM_TREE_DEPTH_EXCEEDED`、`TEAM_BROADCAST_TOO_LARGE`；`createTeam(actor,name,{parentTeamId?})` 校验父团队 lead 并生成 `path=父path/子id`；`addMember` 在队成员满 500 拒绝；新增 `getTeamTree`、`broadcastTree`（仅 lead、支持席位发送身份、发送者自己不收、背压整体 429、按 1,000 行分片落库、幂等键 `tb:sha256(广播键|成员标签)`） |
| 路由 | `apps/api/src/routes/agent-team.ts`、`agent-teams-internal.ts` | 公共建队 body 增加可选 `parentTeamId`；内部 ops 增加 `parentTeamId` 字段、`team_tree`、`broadcast_tree` 两个动作，`presentTeam`/`list` 与 `team_tree` 输出 `parentTeamId/depth/path` |
| 总管工具 | `apps/ai-service/app/services/master_tools/teams.py` | `ACTION_VALUES`/`_ACTION_FIELDS`/schema/描述同步新增 `team_tree`、`broadcast_tree` 与 `create.parentTeamId` |

## 2. 语义口径

- **团队树**：根团队 `parentTeamId=null`、`depth=0`、`path=/{自身id}`；子团队 `depth=父+1`、`path=父path/{自身id}`；只允许父团队 lead 建子团队；层级超过 8 直接 409。
- **成员上限**：任一团队直连在队成员 ≤500，满 500 再拉人 409 `TEAM_MEMBER_LIMIT_EXCEEDED`（引导建下级团队分层承载）。
- **全树广播**：沿物化路径前缀一次取出整棵活跃子树成员；同一成员跨多层只投最浅层团队收件箱；发送者本人不收；任一收件人未读满 100 条整次 429 `INBOX_RECIPIENT_BACKPRESSURED`（不静默漏投）；同一幂等键重放 0 写入。

## 3. 自动化回归

- API 单测（9 个 agent-team 相关文件）：**120 条全绿**（`agent-team-service.test.ts` 41 条，含新增 8 条 P2-01 用例：根/子/孙路径与 depth、非 lead/队外权限、8 层上限、500 人上限、`getTeamTree`、子树广播与去重/重放、广播权限与空正文、未读满 100 背压 429）。
- Python 测试：`tests/test_master_teams_tool.py` **16 条全绿**（新增 `parentTeamId` 透传、`team_tree`/`broadcast_tree` 字段裁剪、schema/描述登记）。
- 类型检查：`tsc --noEmit` 全量 7 条既有无关报错，agent-team / agent-team-queries / agent-instances 相关文件 **0 报错**。
- 格式：改动 TS/JSON 文件 `prettier --check` 通过；Python 文件 `ruff check` + `ruff format --check` 通过。

## 4. 真库端到端验证（开发库 `ihui` + 临时纯 API 8899）

先以 `packages/database/drizzle/20261231160000_agent_teams_tree.sql` 对开发库执行两次（验证幂等）：最终列 `depth integer NOT NULL DEFAULT 0`、`parent_team_id uuid NULL`、`path varchar(512) NOT NULL 无默认值`；约束含 `agent_teams_parent_team_id_agent_teams_id_fk`、`agent_teams_depth_check`、`agent_teams_path_check`；索引 `agent_teams_parent_idx`、`agent_teams_path_idx` 均在位。

临时 API 以 `PORT=8899 ENABLE_WORKER=false IHUI_HTTP_CONN_PER_IP=200 node --max-old-space-size=4096 --import tsx src/index.ts` 隐藏窗口启动，健康检查通过后经总管工具同款内部票（scope `agent-teams`）调用 `/api/internal/agent-teams/ops`：

| 检查 | 结果 |
|---|---|
| 建 4 团队树：总部 → 研发部（depth1）→ 研发一组（depth2）、内容部（depth1） | 字段与 `parentTeamId/depth/path` 断言全过 |
| `team_tree` 总部 | `childCount=2`；研发部 `memberCount=3`、内容部 `memberCount=1`，depth/path 与建队一致 |
| `broadcast_tree` 总部（idempotencyKey `p2-01-<stamp>`） | `teamCount=3`（总部/研发部/研发一组实际落收件箱）、`total=4`、`inserted=4`、`duplicated=0` |
| 同幂等键重放 | `total=4`、`inserted=0`、`duplicated=4`，DB `tb:` 行 4 条且 distinct 4 |
| 收件箱逐人核对 | 总部 `p2seat-root` 1 条；研发部 `p2seat-a` 1 条、`p2seat-b` 1 条；研发一组 `p2seat-b` 0 条（跨层去重落最浅的研发部）、`p2seat-c` 1 条；正文与发送者一致、`kind=message`、未读 |
| 背压真库验证 | 给研发一组 `p2seat-c` 再批量写 99 条（累计未读 100）后再次广播 → HTTP 429 `INBOX_RECIPIENT_BACKPRESSURED`，库中零新增该次广播文本 |
| 权限 | 普通 human 成员（非 lead）广播 → HTTP 403 `NOT_TEAM_LEAD` |
| DB 对账 | 4 条团队行 `parent/depth/path` 与接口返回逐项一致；收件箱总行数 103（4 广播 + 99 占位）、`tb:` 广播行 4 条无重复 |
| 公共路由 | 用短期令牌 `POST /api/agent-teams`（带 `parentTeamId`）建根/子团队，返回 `depth=0/1`、`path` 正确，`GET /api/agent-teams/:id` 读回一致 |

验证过程中发现并当场修复一处缺陷：`listChildTeams` 最初用 Drizzle `sql` 相关子查询统计子团队在队人数，真库实测返回 0（子查询里的列引用未按预期关联到外层团队）；改为 `LEFT JOIN agent_team_members ... count(m.id) GROUP BY agent_teams.id` 后，真库 `team_tree` 返回 `memberCount=3/1`，与单独 SQL 及成员表实际行数一致。

## 5. 清理

验证结束后清理：内部 ops 验证删收件箱 103、成员 10、团队 4；公共路由验证删团队 2；复查 `agent_teams / agent_team_members / agent_team_inbox` 三表均为 0 行；临时 API（8899）已停止，8899 无监听。原有 8801/8802/8803 开发服务未触碰。

## 6. 复跑要点

1. 对目标库执行 `packages/database/drizzle/20261231160000_agent_teams_tree.sql`（可重复执行）。
2. 起临时纯 API：`apps/api` 下设置 `PORT=8899`、`ENABLE_WORKER=false`、`IHUI_HTTP_CONN_PER_IP=200`，运行 `node --max-old-space-size=4096 --import tsx src/index.ts`，等 `GET /health` 返回 `{"status":"ok"}`。
3. 用 `apps/ai-service` 的 `internal_service_headers(<用户id>, "agent-teams", legacy_token=...)` 调 `/api/internal/agent-teams/ops`，依次：`create`（根）→ `create` 带 `parentTeamId`（部门/小组）→ `add_member` → `team_tree` → `broadcast_tree`（两次同 `idempotencyKey`）→ `list_inbox` 逐人核对。
4. 结束清理 `agent_team_inbox` / `agent_team_members` / `agent_teams` 中验证团队数据并停掉 8899 临时 API。
