<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# AI 入口缺口派单清单（2026-12-07 现读）

> 数据来源：`node scripts/check-ai-empty-state-coverage.mjs`（全量 HEAD blob 面）。
> 读数：候选 300 = 已接 100 + 白名单 120 + 非空态 38 + **未覆盖 42**。
> 本清单是判据的一次快照，不是第二真相源；开工前与收尾时都以判据实时读数为准。
> 判据档位：`--staged` 拦新增，`--strict` 判存量全绿（收尾验收用）。

## 三端接法（判据认的标记，照抄即可）

- 小程序：`apps/miniapp-taro/src/components/EmptyState.tsx`，传 `aiPrompt="<具体上下文>"`。不传也会按空态文案自动生成一句；共享 `EmptyState` 默认带 AI 出口，不再提供关闭 AI 出口的开关；显式关闭一律按未覆盖判红，不设行内豁免或白名单。
- RN / 共享屏：`packages/app/src/components/ScreenStates.tsx` 的 `EmptyState`，传 `askAiLabel="问 AI"` + `onAskAi`；或外层包 `AiAskScope` 让屏内不传也继承。共享 `EmptyState` 默认带 AI 出口，显式关闭一律按未覆盖判红。
- web：`AiAssistButton` / `AiDiagnosisCard` / `AiAlert` 三选一。

派单原则：空态有真实用户困惑的才接，且提示词要带页面上下文；不设行内豁免或白名单；非空态文案须改写为事实陈述，空态须提供真实 AI 出口。

## 小程序组件层（7 条）

| 文件 | 页面性质 | 建议处置 |
|---|---|---|
| `apps/miniapp-taro/src/components/DrawerComponent.tsx` | 抽屉容器通用空槽 | 接通用入口（一处覆盖多个调用点） |
| `apps/miniapp-taro/src/components/Introduction.tsx` | 介绍/引导 | 接「让 AI 介绍这个功能」 |
| `apps/miniapp-taro/src/components/ModelList.tsx` | 模型列表 | 接「没找到模型，按我的用途推荐」，高价值 |
| `apps/miniapp-taro/src/components/PrivateMessageList.tsx` | 私信列表 | 接「帮我起草第一条消息」 |
| `apps/miniapp-taro/src/components/Ranking.tsx` | 排行榜 | 接「我还没上榜，怎么提升」 |
| `apps/miniapp-taro/src/components/SystemNotice.tsx` | 系统通知 | 建议豁免：通知为空=没有新消息，AI 介入无价值 |
| `apps/miniapp-taro/src/components/VideoPlayer.tsx` | 视频播放器 | 接失败诊断：「视频加载不出来，帮我排查」 |

## 小程序页面层（21 条）

| 文件 | 页面性质 | 建议处置 |
|---|---|---|
| `apps/miniapp-taro/src/pages/distribution/member-detail/index.tsx` | 分销成员详情 | 接「怎么邀请成员」 |
| `apps/miniapp-taro/src/pages/distribution/rank.tsx` | 分销排行 | 接「怎么提升排名」 |
| `apps/miniapp-taro/src/pages/distribution/team.tsx` | 分销团队 | 接「帮我搭团队」 |
| `apps/miniapp-taro/src/pages/exam/detail.tsx` | 考试详情 | 接「怎么备考/开始考试」 |
| `apps/miniapp-taro/src/pages/member/coupon-list.tsx` | 优惠券列表 | 接「有哪些拿券的方式」 |
| `apps/miniapp-taro/src/pages/member/vip-levels.tsx` | VIP 等级 | 接「怎么升级 VIP」 |
| `apps/miniapp-taro/src/pages/study/my-study/index.tsx` | 我的学习 | 接「帮我规划学习」，高价值 |
| `apps/miniapp-taro/src/pages/user/index.tsx` | 个人中心 | 接「帮我完善资料」 |
| `apps/miniapp-taro/src/pkg-about/about/contact.tsx` | 联系我们 | 接「AI 帮我起草留言」，高价值（机主不打电话，在线渠道优先） |
| `apps/miniapp-taro/src/pkg-ai/ai/special.tsx` | AI 专区 | 接「按我的需求推荐 AI 工具」 |
| `apps/miniapp-taro/src/pkg-ai/developer/income.tsx` | 开发者收益 | 接「怎么获得收益」 |
| `apps/miniapp-taro/src/pkg-ai/developer/subscribe.tsx` | 开发者订阅 | 接「怎么订阅」 |
| `apps/miniapp-taro/src/pkg-ai/ranking/detail.tsx` | AI 排行详情 | 接「怎么上榜」 |
| `apps/miniapp-taro/src/pkg-content/topic/list.tsx` | 话题列表 | 接「帮我发起/推荐话题」 |
| `apps/miniapp-taro/src/pkg-learn/live/calendar.tsx` | 直播日历 | 接「最近有什么课/帮我定提醒」 |
| `apps/miniapp-taro/src/pkg-learn/live/host/index.tsx` | 主播页 | 接「怎么开播」 |
| `apps/miniapp-taro/src/pkg-learn/live/subscribe.tsx` | 直播订阅 | 接「怎么订阅直播」 |
| `apps/miniapp-taro/src/pkg-learn/subscription/contracts/index.tsx` | 订阅合同（暂无自动续费签约） | 接「帮我解读合同/怎么管理自动续费」；AI 只解读不代签 |
| `apps/miniapp-taro/src/pkg-shop/pay/index.tsx` | 支付页（券空态是瞬时 toast） | **建议豁免**：支付链路里硬塞 AI 是噪音与误点风险，理由写进白名单 |
| `apps/miniapp-taro/src/pkg-user/bill/index.tsx` | 账单 | 接「消费明细怎么查/帮我看支出」 |
| `apps/miniapp-taro/src/pkg-user/following/index.tsx` | 关注列表 | 接「按我的兴趣推荐关注」 |

## RN 独立屏（8 条）

| 文件 | 页面性质 | 建议处置 |
|---|---|---|
| `apps/mobile-rn/src/screens/CertificateScreen.tsx` | 我的证书（暂无证书） | 接「怎么获得证书」，高价值 |
| `apps/mobile-rn/src/screens/ConversationHistoryScreen.tsx` | 会话历史 | 接「开始一段新对话」 |
| `apps/mobile-rn/src/screens/DistributionScreen.tsx` | 分销 | 接「怎么开始分销」 |
| `apps/mobile-rn/src/screens/FollowScreen.tsx` | 关注 | 接「按兴趣推荐关注」 |
| `apps/mobile-rn/src/screens/OrderScreen.tsx` | 订单 | 接「订单为空，怎么下单/查物流」 |
| `apps/mobile-rn/src/screens/RemoteScreen.tsx` | 远程控制（同账号还没有待命的电脑） | **接诊断**：排障「电脑为什么没出现在列表」，高价值 |
| `apps/mobile-rn/src/screens/StudyIndexScreen.tsx` | 学习首页 | 接「帮我制定学习计划」，高价值 |
| `apps/mobile-rn/src/screens/SubscriptionsScreen.tsx` | 订阅 | 优先收编到共享屏 `packages/app/src/features/subscriptions/SubscriptionsScreen.tsx`（该共享屏已接 AiAskScope），避免两份实现漂移 |

## 共享屏（5 条）

| 文件 | 页面性质 | 建议处置 |
|---|---|---|
| `packages/app/src/features/business-card/BusinessCardManageScreen.tsx` | 名片管理 | 接「帮我设计名片/怎么分享」 |
| `packages/app/src/features/earn-commission/EarnCommissionScreen.tsx` | 赚佣金 | 接「怎么赚佣金」，高价值 |
| `packages/app/src/features/edu/EduLeaveScreen.tsx` | 请假 | 接「帮我起草请假申请」，高价值 |
| `packages/app/src/features/master/MasterScreen.tsx` | 名师（聊天形态） | 接「怎么成为名师/帮我找名师」 |
| `packages/app/src/features/study-publish/StudyPublishScreen.tsx` | 学习发布 | 接「帮我写发布内容」，高价值 |

## web（1 条）

| 文件 | 页面性质 | 建议处置 |
|---|---|---|
| `apps/web/app/(main)/ai-world/favorites/page.tsx` | AI 世界收藏 | 接「收藏为空，按我的偏好推荐」 |

## 白名单腐烂（1 条，顺手清）

`apps/web/app/(main)/models/AiNewsStrip.tsx` 本轮零命中，按 §0.7「豁免验过才免且会到期」应删除该条目；若仍有豁免必要，须重新给出能命中路径的写法与理由。

## 建议批次

- 第一批（排障与创作，用户可感知最强）：VideoPlayer、RemoteScreen、EduLeaveScreen、StudyPublishScreen、StudyIndexScreen、CertificateScreen、my-study、contact。
- 第二批（找东西与转化）：ModelList、Ranking、ai/special、coupon-list、vip-levels、distribution 三条、bill、following、earn-commission、business-card、master、ai-world/favorites、OrderScreen、FollowScreen、ConversationHistoryScreen。
- 第三批（低优先与豁免）：Introduction、DrawerComponent、PrivateMessageList、SystemNotice、exam/detail、developer 两条、ranking/detail、topic/list、live 三条、contracts、subscriptions（收编）、pay（豁免）。

## 收尾验收

- `node scripts/check-ai-empty-state-coverage.mjs --strict` 必须 exit 0（存量未覆盖归零）。
- `node scripts/check-ai-empty-state-coverage.mjs --staged` 在提交链上保持绿。
- 每条接完后人工点一遍：空态出现按钮 → 点击后 AI 拿到带页面上下文的提问，而不是空白输入框。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
