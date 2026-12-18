<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 总管 multi 模式 pause/resume 边界（2026-12-03 更新）

## 结论

`run_pause` / `run_resume` 对下面这些模式生效：

`single` / `parallel` / `pipeline` / `debate` / `vote` / `critique` / `decomposed` / `hierarchical`

暂停只发生在**安全边界**：步骤之间、轮次之间、阶段之间、并行批次之间。不会在某个
participant 执行到一半时伪造“已完成”，也不会把未落盘的副作用算成已执行。

`team` / `recursive` 仍不纳入 pause/resume：它们的扇出没有可序列化的参与者边界，
暂停请求会返回 `AGENT_RUN_PAUSE_UNSUPPORTED` 并带 `supportedModes`，调用方应改用
`run_stop`。

## 可依赖的语义

| 动作 | single | 可暂停 multi | team / recursive |
| --- | --- | --- | --- |
| `run_pause` | 支持；eager 或 boundary checkpoint | 支持；在安全边界落 checkpoint | 明确拒绝 |
| `run_resume` | 按 session 取最新 boundary checkpoint | 按 session 取最新 multi checkpoint，只跑未完成单元 | 拒绝，先 `run_stop` |
| `run_talk` | 本地 `steer` 或 Redis 跨实例队列 | 当前不承诺 steer 语义 | 当前不承诺 |
| `run_stop` / `run_cancel` | 支持 | 支持（终态停止） | 支持（终态停止） |

暂停响应必须带 `checkpointId`，恢复响应必须带 `status` 和 `runStatus`。没有 checkpoint
就不能报 `paused`；`_finish_multi_pause()` 在落盘失败时返回 `failed`，并带
`AGENT_PAUSE_CHECKPOINT_UNAVAILABLE`。

## 各类模式的边界

- `pipeline`：每步结束落一次边界。续跑从 `cursor.index` 开始，已完成步骤不重跑；
  失败步骤仍然“失败即停”，不会继续用坏输入跑后续步骤。
- `parallel`：暂停请求先置位，等在飞 participant 全部收口，再把已完成结果写进
  checkpoint；续跑只跑 checkpoint 里没有的 participant。
- `debate`：每轮全部发言收口后落边界；`rounds_history` 一并保存，续跑跳已完成轮次。
- `vote`：方案阶段、投票阶段、统计阶段之间落边界；续跑按 `phase` 跳过已完成阶段。
- `critique`：每轮“批判/改进”收口后落边界；续跑只补本轮缺失的 critic 和未完成的改进。
- `decomposed`：分解结果与调度决策一并写入 checkpoint；续跑不再重新分解，按子任务
  id 跳过已完成项，只在批次边界暂停。子任务 id 带 namespace 时同样按 id 恢复。
- `hierarchical`：每个对话任务是一个独立子 run；父 run 在全部对话任务收口后、
  汇总前落边界。续跑用 `aggregate_only` 直接汇总，不重跑子 run。

## 控制面接线

`_dispatch_multi()` 必须把编排器登记进 `agent_run_control.register_run()`，
否则 `pause_session` 会判 `UNKNOWN_SESSION`。派发结束在 `finally` 里
`detach_run()`：paused 记录保留，running 记录删除。

`_make_resume_runner()` 识别 checkpoint metadata 里的 `multi_state`：
走 `AgentOrchestrator.resume_multi()`，不再误走 single 的 `resume()`；续跑结束后
把新增步骤补写进父 run 的 ledger，并把状态从 `paused` 切回 `running`/终态。

## 验收锚点

- `tests/test_master_multimode_resume.py`：pipeline / parallel / debate / vote / critique /
  decomposed / hierarchical 的暂停与续跑，断言已完成单元不重跑、续跑只补未完成部分。
- `tests/test_master_multimode_resume.py::test_team_and_recursive_are_explicitly_excluded_from_pause`：
  白名单必须恰好排除 team / recursive，防止后续误加回来。
- `tests/test_master_ops_tool.py::test_run_pause_routes_multi_mode_to_safe_boundary`：
  multi pause 不再被一刀切拒绝，而是交给控制面。
- `tests/test_master_ops_tool.py::test_run_resume_rejects_non_paused_run`：
  非 paused run 仍拒绝续跑。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
