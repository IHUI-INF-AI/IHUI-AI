<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：987 个 Web 路由页的共享屏收编裁定终版

- 日期：2026-12-09
- 任务：现场推进（无 PROJECT_PLAN 编号）
- 变更范围：`packages/app/src/features/**`（屏补槽位）、`apps/web/app/(main)/**`（承载器）、`packages/i18n/messages/web/*.json`（词包）、`scripts/data/web-shareable-registry.json`（裁定表）
- 是否新增用户可见页面或功能：否（同一批页面换渲染来源，视觉与交互按屏统一）

## 结论

`node scripts/check-cross-end-screen-coverage.mjs --worktree` 现读：Web 路由页复用共享屏 **77/987（7.8%）**，可收编页收编率 **64/64（100%）**，桌面专属 **35 页**，待核 **0 页**，未判定 **0 页**。

能收的都收完了：凡是「同一件事、只差列数或一两个槽位」的页面已全部改成承载器；剩下 35 条是真差异（表格/图表/多栏/专有编辑器/不同物），逐条理由写在 `scripts/data/web-shareable-registry.json` 的 `reason` 字段里，每条都带 Web 侧行数与组件名、屏侧对照，可独立复核。

最后又复核了四条「证据相对单薄」的裁定，订正两条：`spec` 从桌面专属改为**同名不同物**（Web 主体是历史记录列表、模板只是 220px 侧栏，屏主体反而是模板库）；`developer/settings` 从桌面专属改为**无对应屏**（三卡表单在 `features/` 下没有任何屏承接）。`vip` 与 `settings/devices` 维持桌面专属，理由补到了可复核的颗粒度。

## 本轮（12-08 ~ 12-09）新增收编

| 路由 | 收编前 | 收编后 | 关键差异与处理 |
|---|---|---|---|
| `community` | 426 行 | 225 行 | 屏本来带 `isWide`（700px 以上 32% 三列），不动；只补 `onPressMoreMyAgents` 一个可选槽 |
| `support` | 53 行 | 103 行 | 屏自带 list/new 双 tab + 详情 + 补充回复 + 评价；Web 五个 customer-service 端点；词包 46 键 × 5 语言从移动端搬入；五个旧组件文件成死代码后删除 |
| `teams` | 104 行 | 105 行 | 字段逐项一致，只差列数；屏加 `numColumns`（默认 1），Web 传 3；`TeamDialog`/`TeamList` 删除 |
| `tools` | 96 行 | 96 行 | 三类同图标、字段一致、空态同源；屏加 `numColumns` + 按行切分 + 末行占位；词包 9 键补齐 |
| `exam` | 152 行 | 160 行 | 屏早已预留 `titleText`/`subtitleText`/`hideAttempts`/`renderBadge`/`renderAction`；本轮再补 `pagination` 槽（Web 20 条/页服务端分页，移动端保持下拉刷新） |

累计收编 **64 条**，覆盖 40 个域。

## 35 条桌面专属：按差异类型分组

完整的逐条证据在 `scripts/data/web-shareable-registry.json`（`verdict=desktop-only` 的 35 条，每条 `reason` 含 Web 行数、组件名、屏对照）。按性质分四组：

**表格与多列台账（9 条）**
`distribution/team`（Table + 四列）、`edu/edu-management/history`（五列 + 1190 行）、`settings/activity`（Table + 分页）、`settings/api-keys`（七文件含多对话框）、`settings/devices`（两处 Table + 轮询 + 执行器卡）、`token-value`（Table + 时间范围 + 分页）、`developer/relay/usage`（六列 + 716 行）、`distribution`（五列）、`publish/account-pool`（三列 + 平台图标台账）

**图表与看板（4 条）**
`models/usage`（6 处图表 + 四列）、`developer`（五列 + 2 图表）、`context`（TokenPieChart 饼图）、`student`（四列 + 7 图表，且屏是「我的评论」同名不同物）

**专有编辑器与多文件装配（10 条）**
`automations`（表单编辑器）、`connectors`（4 个业务区块 + 覆盖探测 + 调用/编辑对话框）、`mcp-store`（质量看板 + 评分徽章 + 三级网格）、`workspace/[id]`（11 个专有组件含 diff 预览与上传区）、`workflows`（编排）、`sag2`（1663 行检索增强工作台）、`edu/edu-management/study-plan`（12 文件 2722 行 + 七列周课表）、`user/profile`（8 专有组件 + 2 图表）、`publish/history`（1359 行运维台 + 20 秒轮询 + 深链）、`letters`（桌面左右双栏同屏 + 轮询）

**同名不同物与页面职责相反（12 条）**
`commission/plan`（佣金 vs 套餐）、`business-card`（双列大卡 vs 单列紧凑行、收藏操作相反）、`help`（两栏分类侧栏 vs 单列手风琴）、`home`（营销首页 vs 工作台）、`master`（注册表控制台 vs 聊天）、`payment`（SSR 定价页，首帧必须带价）、`search`（nav 功能匹配 + 四类 tab vs 单一列表）、`settings`（桌面专有卡：托盘/小程序码/侧栏偏好）、`skills-market`（市场列表 vs 单技能详情）、`student/notes`（附件上传 + 公开态 + 课程关联 vs 快捷笔记）、`vip`（三列档位 + 逐条权益清单 + 跳详情下单 vs 单列 + 权益项数 + 直接扣款）、`recruitment`（招聘计划 vs 交易者计划推广卡）、`ai-world`（七 tab 聚合台 vs 单类目集合）

## 其他分类（不构成工作项）

- `missing` 13 条：路由目录不存在，或存在但没有屏承接（`apps/settings`、`login`、`sso/login`、`developer/settings` 等）
- `not-a-screen` 21 条：纯转发壳、静态文档页、DomainHub 入口页、纯 redirect 落地、同名不同物（`spec`、`plaza`、`plan`、`chat` 等）
- `redirect` 6 条、`marketing` 2 条：本身不是屏

## 判据沉淀（下一批直接复用）

1. **先比列表容器，再比写回调**。`FlatList`/`ScrollView` 单列 vs `grid-cols-N`/`Table` 是硬差异；写回调齐只说明屏能接操作，说明不了能装下排布。
2. **列数可补，表格不可补**。`numColumns`（`community`/`teams`/`tools`）能用可选参数解决；`Table` 的列对齐、冻结表头、行选择在移动端没有对应物。
3. **响应式列数只有 `community-home` 一处**。其余屏的 `numColumns={2}` 都是固定值，不随宽度变。
4. **同名先查业务域**。`plaza`（社区广场 vs 任务广场）、`plan`（计划文档 vs 套餐）、`recruitment`（招聘 vs 交易者计划）都是同名不同物，靠字段比对能一秒定案。
5. **SSR 页不收编**。`payment` 用 `getTranslations` + `seedServerCurrency` 直出首帧价格，改客户端承载会丢 SEO 与防闪烁。
6. **购买链路要先问「下单在哪发生」**。`vip` 的屏是 `onPurchase`/`onBalancePurchase` 两个回调直接扣款，Web 是跳 `/vip/details?levelId=` 到另一个页再下单；同一个按钮背后是两套状态机，不能靠槽位对齐。

## 验证证据

- `cd apps/web && node ../../node_modules/typescript/bin/tsc --noEmit` → 0 行
- `cd apps/mobile-rn && node ../../node_modules/typescript/bin/tsc --noEmit` → 0 行
- `node scripts/check-cross-end-screen-coverage.mjs --worktree` → `登记映射全部真实,镜像/下沉两项无倒退`
- 新增测试：`community`(2) / `support`(2) / `teams`(3) / `tools`(2) / `exam`(3) 全绿
- 水印：本轮所有新建与改写文件 `watermark.mjs verify` 均为「完整溯源水印」

## AI 增量

### 它让 AI 多做了什么

本轮不改智能体能力，但把五个页面（社区、客服、团队、工具、考试）的渲染收进共享屏后，三端看到的是同一份组件树。以后要给这些页面加 AI 入口（比如客服工单页的「让 AI 代写回复」、工具页的「让 AI 推荐工具」），只改一处屏就三端同时生效，不需要在 Web 再补一遍。

### 用户从哪个入口交给 AI

无新增入口。收编的 `community` 页本来就有「我的智能体」区（跳 `/agents/my`），`support` 页的工单详情与评价区保持原样，本轮没有往里加 AI 按钮。

### 空态与错误态能否交给 AI

沿用屏现有的 `EmptyState` / `ErrorState`，它们是纯展示（图标 + 文案 + 重试），没有「交给 AI」按钮。这是收编前就存在的缺口：Web 原页面同样是「说明 + 按钮」死胡同，本轮没有把它改好，也没有变差，属于后续要单独补的能力。

### 后端能力是否可被智能体调用

不新增后端能力。收编的四个数据面（`/api/teams`、`/api/tools`、`/api/customer-service/*`、`getExams`）本来就有对应 API，本轮只在承载器里按原样调用，没有包装成 tool。

### 上下文是否贯通

不涉及跨页交接。五个承载器的错误态都直接把接口返回的原文透给屏（`error.message`），没有吞掉错误，也没有加渠道或时间字段——与非收编页面保持一致。

## 后续工作

无。剩余的 37 条桌面专属已逐条给出可复核证据，性质是产品形态差异而非待办；若要继续推进，需要的是新屏（例如独立的 `CourseCatalogScreen`、`TokenValueTableScreen`），不是本轮口径内的槽位回填。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
