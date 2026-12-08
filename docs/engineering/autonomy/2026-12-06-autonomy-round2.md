# 自治环第二轮硬化：从“跑得动”到“不白跑”

- 日期：2026-12-06
- 范围：会话失败分型、日预算记账、消息角色校验、会话并发排队
- 结论：四处真因已修并入库，落地链路当日实测通过

## 一、会话失败被错记成票的失败

现象：近 30 天 `session-failed` 95 笔、`session-ok` 14 笔。失败行里 `providerError` 集中在三类
基础设施故障：账号并发上限（`TM.00001041`）、登录过期（`登录已过期,请重新登录`）、
消息角色枚举 400（`Invalid option: expected one of "user"|"assistant"|"system"`）。

真因：`classifySessionFailure` 的传输故障签名表只覆盖了少数几种文案，上述三类落进兜底的
`kind:'session'`，于是被计入票的连败，好票被一步步封掉。

处置：`TRANSPORT_FAILURE_SIGNS` 补 4 条窄签名（并发上限、并发会话数已达上限、登录过期、
角色枚举），实测四档归类正确——三类基础设施故障归 `transport`（不计票连败），真正的业务
失败仍归 `session`。

## 二、上游抖动吃掉当日票额

现象：日预算 6 轮，一次上游抖动就消耗 1 轮，环当天自我饿死。

真因：`dispatched` 记账行在知道成败之前就写死了，两处日预算计数器只认 `action='dispatched'`。

处置：派遣记账新增 `budgetCharged`。施工级故障（上游限流、凭据过期、并发上限、发起腿断）
记 `false`，`isDispatchedToday` 与守门人的 `todayDispatched` 同口径跳账。旧行无此字段仍按
占额算，历史读数不变。

## 三、会话带工具结果就 400

现象：台账三笔失败，`providerError` 为角色枚举 400。

真因：`/llm/complete/stream` 的消息角色枚举只放 `user/assistant/system`，而下游 ai-service 的
`LLMMessage` 本就认四种（含 `tool`）。agent 多轮一旦带工具结果即被本层拦下。

处置：补 `tool` 角色，消息对象改 `passthrough`，`assistant.tool_calls` / `tool_call_id` 原样
透传。用例覆盖放行与透传两件事。

## 四、并发撞墙

现象：账号并发会话上限 3 是**全账号**口径，本机同时开两个会话只会互相撞墙，撞出来的那班
被记成票的失败。

处置：`lib/session-slot.mjs` 跨进程槽位锁。进程号判活为主、锁龄兜底、半截 JSON 30 秒后按残留
处理；判残留后复核持有者身份再移走（避免把别人刚重建的新锁当旧的，放行两个会话）。本机
`unlink` 静默无效，释放一律 `rename` 进 `state/session-slot.released/` 留档。派发前抢槽，
`spawn` 的 `try/finally` 里必放；等到上限仍轮不上按 `failureKind=transport` 返回，不占票额、
不算票连败。

## 五、当日实测

- `scripts/tests/auto-evolve.test.mjs` + `scripts/tests/session-slot.test.mjs`：89 项全绿。
- `apps/api/tests/llm-stream.test.ts`：6 项全绿（含新增 `tool` 用例）。
- 锁存量：`refs/tags` 下 0 枚；清障器连续三轮 `失败=0`。
- 本文件经官方落地器落地：首轮 CAS 成功，无人工清锁。

## 六、仍然存在的边界

1. 账号并发与限流属账号容量面，代码只能减少自己撞墙，挡不住别处占满三个槽位。
2. 登录过期必须人工重新登录一次，凭据不能由代码自续。
3. 白名单 16 类、日预算 6 轮、7 条停机等人属机主决策，未擅自放宽。
