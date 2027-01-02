# Agent Team 领导层自动闭环验收（AT6-P4-01）

日期：2027-01-01
范围：每部门 / 每小组都有独立领导 agent；总管统一调度、逐级派发、逐级回收、最终向人类交办人汇总；跨部门经由总部议事厅互通。

## 结论

领导层已从“身份 + 消息链路 smoke”推进到**真实收件箱自动执行闭环**：

`总管收件箱 → 部门领导 → 小组领导 → 席位 → 小组汇总 → 部门汇总 → 总管最终汇总（写回人类交办人）`

闭环运行时：`apps/ai-service/app/scripts/agent_team_leader_runtime.py`
验收脚本：`apps/ai-service/app/scripts/verify_agent_team_leadership_loop.py`
单测：`apps/ai-service/tests/test_agent_team_leader_runtime.py`（4 条通过，含 60 席位整组轮询断言）

## 真实 API 验收（API 127.0.0.1:8899，真实团队收件箱，非模拟直写）

### 1. 8 席位（2 部门 × 2 小组 × 2 席位；7 位领导 agent）

- 9/9 项检查通过，`ok=true`
- bootstrap 0.62s，闭环 1.39s，总请求 185
- 7 个领导节点全部汇总（总管 1 + 部门 2 + 小组 4），聚合 7 次
- 8 个席位全部回报，逐级上报路由 14 条（8 席→组 + 4 组→部门 + 2 部门→总管）
- 所有智能体收件箱未读 0，最终汇总来自总管且覆盖全部部门，测试树已解散清理

证据：`docs/audits/agent-team-p4-01-leadership-loop-8seats-2027-01-01.json`

### 2. 60 席位（2 部门 × 3 小组 × 20 席位；6 位领导 agent，批量派发 + 并发消费）

- 9/9 项检查通过，`ok=true`
- bootstrap 1.42s，闭环 4.92s，总请求 608
- 6 个领导节点全部汇总（总管 1 + 部门 2 + 小组 3），聚合 6 次
- 60 个席位全部回报，逐级上报路由 65 条（60 席→组 + 3 组→部门 + 2 部门→总管）
- 所有智能体收件箱未读 0，最终汇总来自总管且覆盖全部部门，测试树已解散清理
- 小组 20 席位派发走 `send_message_batch` 批量入口，消费并发 16

证据：`docs/audits/agent-team-p4-01-leadership-loop-60seats-2027-01-01.json`

### 3. 120 席位（1 部门 × 2 小组 × 60 席位；4 位领导 agent，六万口径的 60 席小组形状）

- 9/9 项检查通过，`ok=true`
- bootstrap 1.66s，闭环 8.92s，总请求 920
- 4 个领导节点全部汇总（总管 1 + 部门 1 + 小组 2），聚合 4 次
- 120 个席位全部回报，逐级上报路由 123 条（120 席→组 + 2 组→部门 + 1 部门→总管）
- 每个 60 席小组的汇总正文控制在 4000 字上限内（首次实测触发 `参数 text 不合法` 400，已修复为按字数预算均分摘要并去掉重复身份前缀；摘要保留每席「完成 1/1」）
- 所有智能体收件箱未读 0，最终汇总来自总管且覆盖全部部门，测试树已解散清理

证据：`docs/audits/agent-team-p4-01-leadership-loop-120seats-2027-01-01.json`

### 4. 六万规模轮询优化复验（8 席位与 60 席位）

- 席位收件箱从「逐席 list_inbox」改为「按小组团队整表读」：`list_inbox` 省略 `toMemberId` 返回全团队流水，60 席小组每轮只发 1 次分页读，轮询请求量约降 60 倍；单测 `test_seat_inbox_polled_once_per_group_not_per_seat` 断言小组团队流水中不出现任何按席位 id 的查询
- 8 席位真实 API 复验（2 部门 × 2 小组 × 2 席位）：9/9 项检查通过，`ok=true`；bootstrap 0.48s（原 0.62s），闭环 0.81s（原 1.39s），总请求 145（原 185），未读 0，测试树已解散清理
- 60 席位真实 API 复验（2 部门 × 3 小组 × 20 席位，仍走 `send_message_batch` 批量派发）：9/9 项检查通过，`ok=true`；bootstrap 1.47s，闭环 3.41s（原 4.92s），总请求 372（原 608），未读 0，测试树已解散清理
- 领导读取仍按收件人过滤，席位写入/回报协议不变

证据：`docs/audits/agent-team-p4-01-leadership-loop-8seats-teamwide-2027-01-01.json`、`docs/audits/agent-team-p4-01-leadership-loop-60seats-teamwide-2027-01-01.json`

## 运行方式

```powershell
cd C:\IHUI-AI\apps\ai-service
.\.venv\Scripts\python.exe -m app.scripts.verify_agent_team_leadership_loop `
  --api-url http://127.0.0.1:8899 --user-id <管理员 UUID> `
  --seats 60000 --depts 60 --group-size 60 --timeout 3600 `
  --concurrency 64 --bootstrap-concurrency 64 --json-out <输出路径>
```

- 默认执行器是确定性调度策略（便于 6 万级可复现验收，不依赖外部模型额度）；接模型规划时只替换节点任务规划器，树拓扑与消息协议不变。
- 当前 24 小时 6 万席位压测（run-id `p331798729629`）运行期间**没有**在压测树上跑领导层，避免污染验收数据；6 万席位全量领导树与全量自动闭环待压测自动收官清理后执行。
