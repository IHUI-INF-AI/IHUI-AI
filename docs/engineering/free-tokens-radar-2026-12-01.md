© 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

# 免费额度雷达（Token 羊毛）落地说明（2026-12-01）

## 一句话

`/free-ai` 页顶部那块「今天能白拿的 AI 额度」：只从厂商官方页抓，每条都留厂商原话，活动失效自动下架，不接第三方成品数据。

## 链路

信源轮询 → 抓 HTML → 抽条目 → 关键词预筛 → 模型判定（列活动 + 给 verdict）→ 规则二次过滤 → 上架（写 offers，同时抓页面取原话快照）→ 每日两次巡查（原话比对）→ 用户领取 / 卡册点亮。

分层刻意分开：判定和核实是两件事，各自能重试，模型判错不会把线索一起丢掉。

## 数据

五张表，金额一律整数分（`amount_cents`）：

| 表 | 作用 |
| --- | --- |
| `free_token_sources` | 信源，tier=1 官方（当前 14 条全是官方页） |
| `free_token_candidates` | 抓到的线索，`raw_hash` 唯一防重复灌入 |
| `free_token_offers` | 对外可见的条目，`slug` 唯一，`quote_snapshot` 是巡查判据 |
| `free_token_claims` | 领取记录，`(user, offer, cycle_key)` 唯一，撤销写 `revoked_at` 不删行 |
| `free_token_cards` | 我的卡册，`best_level` 保留历史最高 |

周期键按北京时区算：`daily`=2026-12-01、`weekly`=2026-W49、`monthly`=2026-12、`once`=once。

## 加信源

改 `apps/api/src/services/free-tokens/sources.ts`，同 slug 的行会被 `ensureSeedSources` 同步更新（线上库手改会被覆盖，要改就改代码）。

实测结论：**厂商官网首页基本都是纯前端空壳**（智谱 / 火山 / ModelScope / 讯飞 / MonkeyCode 首页 SSR 正文 0 字），要抓定价页、计费文档、FAQ 这类服务端渲染页。新增源先跑一次 dry 看能不能捞到正文。

## 判定口径

预筛故意宽（多放一条只多一次很短的模型调用，漏掉一条就再也找不回来），真正的闸在规则库：

- 七类硬毙：转发送额度、邀请返利、代理中转、仅付费用户、老模型堆料、抽奖名额、需要先充值。
- 折价只按面值 / 官方单价推算，算不出就留 0，页面展示「原文额度」，绝不为了数字好看硬折。

## 去重键

`offerSlug(provider, cadence, 额度指纹)`。额度指纹 = 从额度文案抽「数字 + 单位」（100万 tokens → `100万token`）。

为什么不拿标题：模型对同一个活动每次措辞都不同（「首次开通获赠 100 万 tokens」和「共 100 万 tokens，共享消耗」是同一件事），拿标题当键会让同一个活动在库里繁殖成好几行。实测腾讯混元一个活动被写成 5 条，改用指纹后收敛成 1 条。

## 巡查

每日 09:05 / 21:05。规则：

- 原话按句拆（句号、问号、感叹号、**分号**、换行），命中一半算还在。分号必须算分句：定价页常把「前 5 张免费」和「超出按张计费」放在两个 div，整句连续匹配会假失配。
- 疑似失效时**再抓一次**：同一 URL 两次正文长度能差一倍，CDN 偶尔给空壳，一次抓空就记 miss 是误杀。
- **原话还在就是还在**。页面别处出现「活动结束后恢复原价」这类字眼，不能推翻一条原话仍在的条目。
- 连续两次 miss 才派模型复查，判不准退回 `paused` 而不是直接下架。

## 运维动作

- 误降级：`update free_token_offers set status='active', miss_count=0 where id=...`
- 临时停抓某信源：`update free_token_sources set enabled=false where slug=...`
- 关雷达 / 关巡查：环境变量 `ENABLE_FREE_TOKEN_RADAR=false` / `ENABLE_FREE_TOKEN_WATCH=false`
- 单轮预算：雷达每轮最多 30 次模型调用、8 个信源；上架每轮最多 20 条；巡查每轮最多 24 条。

## 接口

`/api/free-tokens`：`offers`（匿名可读）、`summary`（匿名可读）、`offers/:id/claim` POST/DELETE（需登录）、`cards`（需登录）。

列表对匿名开放是有意的：羊毛本身就是给访客看的公开信息，先挡住内容再让人注册等于把唯一的转化入口关死。

## 已知边界

- 只收官方信源，没有做垂类媒体/博主源（tier=2 交叉验证逻辑留了位置，未接）。
- 领取是「标记为已领」，不代用户点厂商按钮——代点等于替用户操作第三方账号，不做。
- 「折不出金额」的条目会如实计入 `unpricedCount`，页面显示原文额度而不是 0。
- 本地开发库有 76 条历史迁移没记录（缺 `gen_apps`、`hr_overtime_record` 等表），是长期 push 模式的既有状态，与免费额度无关；生产走正常 migrate 顺序。

## 本次踩过的坑（改这里之前先看）

1. LLM 内部调用路径是 `/api/llm/complete`，写成 `/api/v1/ai/llm/complete`（OpenAI 兼容网关）会 404，判定会静默全失败、日志只显示 `judged: N` 而没有羊毛。
2. 判定通过不等于上架。上架只有 `promoteWoolCandidates` 一条路径（在 watch 里），radar 里另写一份会把同一活动插成两行。
3. 撤销后再次领取必须复活同一行，否则页面显示已领、点撤销又报「本周期没有可领取记录」，用户直接卡死。
4. 抽原话匹配数字要带边界，`5` 不能命中 `1.5`，否则会给「前 5 张免费」配上「按标准价格的 1.5 倍计费」。
