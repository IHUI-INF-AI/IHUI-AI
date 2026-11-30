<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 移动端页面样式治理与统一修复 · 执行计划（工程师版）

> 项目：IHUI-AI
> 范围：`apps/mobile-rn`、`apps/miniapp-taro`、`packages/app`、`packages/ui-native`、`packages/design-tokens`、`packages/shared/src/ui`
> 目标：不改信息架构、路由、接口与文案，把 RN 端与小程序端页面统一到一套可执行的移动设计语言 **Mobile Surface 2.0**。
> 取证时点：2026-11-23。执行时所有数字现读重取，不把本文快照当本机事实（AGENTS §0.1）。

---

## 1. 设计（Design）

### 1.1 设计原则

- **紧凑但不拥挤**：12px 卡片内边距 + 12px 卡间距 + 20px 区块间距，用节奏而不是分割线分区。
- **平面分层**：页面底 / 卡片 / 内嵌三级表面，靠 `surface.bg` 与 `surface.card` 色差分，不靠描边和阴影。
- **一屏一强调**：每屏最多一个品牌强调色、一个主 CTA；其余动作走中性/幽灵/图标。
- **可扫描**：每屏最多 4 个字号角色 + 数字展示档；标题、正文、标签三层清楚。
- **触控优先**：视觉 36px 的控件，命中区不小于 44px。
- **暗色同构**：只走语义 token，不在页面写死颜色；暗色不发光、不纯黑。

### 1.2 页面骨架（唯一源 `packages/shared/src/ui/page-spec.ts`）

| 项              | 取值        | 说明                                                        |
| --------------- | ----------- | ----------------------------------------------------------- |
| 状态栏 / 导航行 | 44          | 复用 `navbar-spec.ts`，不另立                               |
| 页面水平留白    | 16          | `SPACING_ROLES.pagePadX = lg`                               |
| 区块间距        | 20          | `xl`，替代存量 24                                           |
| 卡片间距        | 12          | `md`，同组卡片只留缝隙，不画分割线                          |
| 卡片内边距      | 12          | 取自 `card-spec.ts`，禁止页面自写 14/16                     |
| 卡片圆角        | lg = 8      | 一律 `CARD_RADIUS_TIER`；hero/媒体最大 xl=12，禁止 2xl 卡片 |
| 列表行高        | ≥56         | 左右 16、上下 12                                            |
| 底部动作区      | 72 + 安全区 | 48 主按钮 + 12 上下留白                                     |
| 底部胶囊 Tab    | 62          | 复用 `tab-bar-spec.ts`，不另写                              |
| 内容最大宽度    | 560         | 平板/折叠屏不无限拉伸                                       |

### 1.3 字号语义档（不新造字号）

保留现有 `TYPE_STEPS` 作为兼容层，新增 `TYPE_ROLES` 语义映射；新代码只准用角色：

| 角色         | 档                   | 值           | 用途                   |
| ------------ | -------------------- | ------------ | ---------------------- |
| display      | display              | 24/32/700    | 页面主标题、金额首屏   |
| pageTitle    | heading              | 20/28/700    | 页面/弹层标题          |
| sectionTitle | title                | 16/24/600    | 区块标题、卡片标题     |
| bodyStrong   | strong               | 15/22/500    | 昵称、价格、强调正文   |
| body         | body                 | 14/20/400    | 正文                   |
| label        | label                | 12/16/400    | 表单标签、元信息       |
| caption      | caption              | 11/16/400    | 辅助说明、时间         |
| badge        | badge                | 10/12/600    | 计数徽标               |
| numeric      | headline / displayXl | 22/30、28/36 | 统计数字，tabular-nums |

约束：单屏正文区最多 4 个角色；不得用 17/19 这类 1px 邻档做“层级”；不得低于 10。

### 1.4 组件规格

| 组件                 | 规格                                                                     |
| -------------------- | ------------------------------------------------------------------------ |
| Card                 | 12px 内边距、圆角 8、静息无描边、无阴影；按压只做透明度/背景一档         |
| Button               | xs 28 / sm 32 / default 36 / lg 40；主 CTA 移动端 40–48；图标按钮命中 44 |
| Input                | 视觉高 36、左右 12、圆角 4；焦点 1px `stroke-focus`；整行命中 44         |
| Composer / InputArea | 外壳高 62、输入最小高 48、左右 10、圆角 12、1px field 描边               |
| ListRow              | ≥56，左右 16，右箭头/动作 20，分隔靠 8–12 间距或表面色差                 |
| Chip                 | 高 32，圆角 6，左右 12；选中态只换色不换宽                               |
| Sheet / Dialog       | 圆角 12，顶部 16，遮罩 40% 黑；只用共享 Dialog/Sheet                     |
| SectionHeader        | 16/24 标题 + 可选右侧“更多”文字链；上下 20/12                            |
| ScreenState          | 骨架 `list/card/grid`、空态图标+标题+一个动作、错误态+重试               |

### 1.5 页面族设计配方

| 页面族             | 目标结构                                     | 关键规格                                                                       |
| ------------------ | -------------------------------------------- | ------------------------------------------------------------------------------ |
| 首页 / 对话        | 问候层 → 快捷入口 → 推荐区 → 输入 dock       | 问候 20/28，副标题 13/18；入口卡 12；dock 圆角 12、输入 48、发送 40；安全区 12 |
| 智能体列表 / 详情  | 搜索 → 分类 chips → 列表/双列卡 → 底部动作   | 搜索 36；chip 32；双列 gap 12；卡 12；详情头图 16:9 圆角 8                     |
| 我的 / 设置        | 身份头 → 数据三列 → 功能宫格 → 菜单卡 → 退出 | 头像 64；昵称 20/28；数字 22/30；菜单行 56；退出 48 次级                       |
| 分享星球 / 信息流  | 标题切换 → 搜索 → 信息流卡                   | 封面 16:9 圆角 8；标题 16/24；摘要 13/18；元信息 12/16；无阴影                 |
| 课程 / 学习        | 区块标题 → 进度 → 课程卡 → CTA               | 进度条 4；卡 12；CTA 40；区块 20                                               |
| 会员 / 钱包 / 订单 | 资产数字 → 权益卡 → 订单卡 → 底部 CTA        | 金额 28/36 tabular；订单卡 12；底部 CTA 48 + 安全区                            |
| 商城 / 购物车      | 商品双列 → 结算条                            | 商品卡 12；价格 15/22；结算条 72                                               |
| 表单 / 编辑器      | 分组 → 字段 → 帮助文本 → 提交                | 分组 20；字段 36/44 命中；标签 12；帮助 11；错误贴在字段下 4                   |

### 1.6 动效、暗色、无障碍

- 动效：按压 120ms、弹层 200ms、页面淡入 180ms；`ease-out`；尊重“减少动态效果”，只保留透明度变化。
- 暗色：卡片 `surface.card`（#1A1A1A）与页面 `surface.bg`（#242424）色差分层；不纯黑、不发光、不叠双层 alpha。
- 无障碍：文字对比 ≥4.5:1；图标/文字按钮命中 ≥44；所有图标按钮带 `accessibilityLabel`；动态字号倍率夹在 0.9–1.3。

---

## 2. 现状问题（执行前必须修复）

| #   | 问题                   | 实测证据                                                                                                                                                                                                                        | 直接后果                                   |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 1   | 卡片契约双源、组件空转 | `card-spec.ts:47` 定 12px、移动端静息无描边；`spacing.ts:89` 的 `cardPad` 仍写 `lg`=16px。65 个文件 86 处 `padding: rnSpacing.lg`；62 个文件 97 处手拼 `bg-card rounded-* p-*`；`Card/Input/Sheet` 显式引用 0，`Button` 仅 3 页 | 同屏卡片 12/14/16 三种内边距；描边有无不一 |
| 2   | 主路径不同源           | 小程序 5 个主 Tab 中 4 个手写：`pages/index` 63 处 `rpx()`、`pages/community` 14、`pages/user` 19、`pages/share` 2；RN 头部屏反而渲染共享屏                                                                                     | 第一眼页面成为规范盲区                     |
| 3   | 同名组件双实现         | 15 族、121 处差异，全部白名单到 2027-06-30，开放欠债 0：InputArea 19、BottomActionBar 17、DrawerComponent 15、LoginPopUp 10、VoiceInput 8、ModelConfigDialog 8、ModelList 7、UserInfoCard 6、BottomFadeMask 6、VideoPlayer 5    | 主 Tab 输入区/抽屉/模型列表逐项漂移        |
| 4   | 档位过密 + 裸值成灾    | 15 个字号档中 10–20 连续 11 档；14 个间距档；1873 处几何裸值、265 处硬编码 lineHeight、143 处 RN 未入档、374 处小程序字面量、322 处 `rpx()`                                                                                     | 层级失效，两端同元素差 1–2px               |
| 5   | 两套视觉语言并存       | 手写页保留旧 Uniapp 渐变 + 2xl=16 圆角 + 重阴影；共享屏已转扁平紧凑、卡片 8px、静息无描边                                                                                                                                       | 主 Tab 与次级页两副面孔                    |
| 6   | 状态与暗色不齐         | 手写页各自空态/加载，错误一行字无重试；主 Tab 首屏无骨架                                                                                                                                                                        | 首屏空洞、加载跳动                         |
| 7   | 验收“全豁免”           | `cross-end-ui-parity-debt.json`：total 121、waivedTotal 121、openTotal 0                                                                                                                                                        | 门绿是因为差异被允许，不是被修掉           |

补充：手写页共 80 个（`hand-pages-conversion-plan.json`）：50 个 A_thin 可机械转壳、19 个 B 需补共享屏 props、5 个 C 小程序独有、6 个 D 真相源未定。

---

## 3. 执行工作流

> 顺序：W0 → W1 → W3（先修主 Tab 依赖的组件族）→ W2 → W4 → W5 → W6。每阶段以门禁+测试收口后再进下一阶段；不并行改同一文件。

### W0 基线重取与审计初始化

- 运行现有跨端门与三本账，记录修复前读数。
- 创建 `docs/engineering/mobile-page-audit-2026-11-23.md` 的“修复前”栏。
- 所有数字现读，不沿用计划快照。

### W1 规范收口与底座装车

- 新建 `packages/shared/src/ui/page-spec.ts`：`PAGE_PADDING_X_PX=16`、`SECTION_GAP_PX=20`、`CARD_GAP_PX=12`、`LIST_ROW_MIN_HEIGHT_PX=56`、`BOTTOM_ACTION_HEIGHT_PX=72`、`CONTENT_MAX_WIDTH_PX=560`；卡片取值从 `card-spec.ts` 导入，不复制。
- 改 `packages/design-tokens/src/spacing.ts`：`cardPad` 改 `md`（12），新增 `cardGap: 'md'`、`pageSection: 'xl'`、`pageBottom: '3xl'`。
- 改 `packages/design-tokens/src/typography.ts`：新增 `TYPE_ROLES`（display/pageTitle/sectionTitle/bodyStrong/body/label/caption/badge），只映射现有档，不新增字号。
- 新建 `packages/ui-native/src/page.tsx`：`PageScroll`、`PageSection`、`PageHeader`，消费 page-spec。
- `apps/miniapp-taro/src/components/Card.tsx` 改为消费 `CARD_PADDING_PX`/`CARD_RADIUS_TIER`；新增 `components/Page.tsx` 对等薄壳。
- 测试：`page-spec` 与 `card-spec` 取值一致；Card/Page 两端薄壳逐常量有消费；`spacing.cardPad === CARD_PADDING_PX`。

### W3 同名组件收敛（15 族 / 121 处）

- 优先 8 族（主 Tab 直接使用）：InputArea、BottomActionBar、DrawerComponent、LoginPopUp、VoiceInput、ModelConfigDialog、ModelList、Carousel。
- 次批 7 族：IntelligentAssistant、UserInfoCard、BottomFadeMask、VideoPlayer、NavBar、ScreenStates、SectionHeader。
- 落法：`packages/shared/src/ui/<family>-spec.ts` 存几何档 → RN/小程序薄壳各消费 → 页面只引薄壳；禁止两端各写一份数字。
- `BottomFadeMask` 按 AGENTS“禁止渐变遮罩”收敛为实心 dock/表面分区；确需保留滚动边缘则只留一处并登记机制差异。
- 删除 `cross-end-allowed-diffs.json` 中对应 121 条白名单；`cross-end-ui-parity-debt` 轴一 `openTotal` 必须为 0。
- 测试：每族新增 shape/wiring 测试；gate 128 无白名单通过。

### W2 主路径页面重构（保 IA、保功能）

小程序：

- `pages/index/index.*`、`pages/community/index.*`、`pages/user/index.*`、`pages/share/index.*`
- 保留现有宿主逻辑（分享、支付、抽屉、滑杆、胶囊避让），只换视觉骨架：
  - 删装饰性渐变、2xl 卡片、静息描边、重阴影；
  - 卡片统一 12/8，区块 20，页面 16；
  - 空/载/错接入 `ScreenStates.taro`；
  - 尺寸走语义档，布局不再新增 `rpx()`。

RN 宿主与共享头部：

- `apps/mobile-rn/src/screens/HomeScreen.tsx`、`ChatScreen.tsx`、`AgentScreen.tsx`、`ProfileScreen.tsx`、`ShareScreen.tsx`
- `packages/app/src/features/home/HomeScreen.tsx`：卡片 16→12、区块 24→20、字号角色化；
- `features/profile/ProfileScreen.tsx`、`features/agent-screen/AgentScreen.tsx`、`features/share/ShareScreen.tsx`、`components/SectionHeader.tsx`、`features/cards/UserInfoCard.tsx` 同步。
- RN 宿主只负责导航/SafeArea/业务注入，页面主体继续渲染共享屏。

验收：这些文件 0 处卡片静息描边、0 处 2xl 卡片、0 处装饰性渐变卡、0 处 14/16 卡片内边距；四个小程序主 Tab 与 RN 对应页的组件族几何差异为 0。

### W4 手写页转壳与卡片迁移

- A_thin 50 页：按 `hand-pages-conversion-plan.json` 逐页转 `host + 共享屏` 薄壳，逐页核对 `taroApis` 与回调腿，确保无平台能力丢失；保留 `index.config.ts`、分享/导航钩子。
- B_new_screen 19 页：补共享屏 props 后转壳；本轮先做视觉可见度最高的 8 页，其余逐页登记缺失腿与后续票，不冒充完成。
- C_miniapp_only 5 页：不转壳，按 Mobile Surface 2.0 就地重构。
- D_undetermined 6 页：先定“哪一端是真相源”，能转则转，不能转登记原因。
- 存量卡片迁移：只对“`bg-card`/`surface.card` + 圆角 lg 以上 + 内边距 14/16”的卡片候选做 codemod；输入框、浮层、头像、媒体框不在此列。先 dry-run 出清单，再分批落盘。
- 迁移后：小程序 14px 卡片内边距清零；RN 卡片 16px 从 86 处降到 ≤10 处；所有新增卡片走 Card/PageSection。

### W5 状态、暗色、无障碍

- 头部 40 页接入骨架/空态/错误重试/按压态；手写页统一 `ScreenStates.taro`。
- 图标按钮补 44 命中（RN `hitSlop`，小程序 padding/`hoverClass`）。
- 暗色逐页走 token；禁止页面级 hex；对比度抽查。
- 动效统一 120/180/200ms；弹层只走共享 Sheet/Dialog。

### W6 闸门与验收

- 新增 `scripts/check-mobile-page-conformance.mjs`（staged 只拦新增、全量只报数，存量走基线棘轮）：
  - C1 卡片：卡片容器必须取 `CARD_PADDING_PX` / `CARD_RADIUS_TIER`，移动端静息不得有 `borderWidth`/`border-*`；
  - C2 页面：页面根必须 16 留白/20 区块/12 卡间距，不得新写 14/15/18/24；
  - C3 字号：`fontSize` 必须落在 `TYPE_STEPS` 或 `TYPE_ROLES`；禁止 9px 以下与 1px 邻档新增；
  - C4 颜色：移动页面禁止 hex/rgb 字面量；
  - C5 组件：新卡片/按钮/输入必须引共享件；
  - C6 台账：基线只减不增，取不到输入 exit 2 未判定，绝不冒绿。
- 单测 `scripts/tests/check-mobile-page-conformance.test.mjs`（含“空扫描不得判绿”的形状锁）。
- 更新 `docs/engineering/rn-miniapp-design-language.md`：指向新 spec，并把“卡片 12/8/无描边”写成移动端硬档。
- 产出审计报告：修复前后读数、页面矩阵、目检清单、未判定项。

---

## 4. 测试（Testing）

### 4.1 工程门

```bash
pnpm turbo typecheck --filter=@ihui/mobile-rn --filter=@ihui/miniapp-taro --filter=@ihui/rn-app --filter=@ihui/ui-native
pnpm check:cross-end-tokens
pnpm check:miniapp-parity
pnpm check:rn-parity
pnpm check:radius-role
pnpm check:border-system
pnpm check:cross-end-ui-parity
node scripts/check-mobile-page-conformance.mjs --staged
pnpm --filter @ihui/miniapp-taro build
node scripts/check-miniapp-css-landing.mjs --min-coverage 0.9
pnpm --filter @ihui/mobile-rn test
pnpm --filter @ihui/miniapp-taro test
```

- 以上全绿；`check-miniapp-css-landing` 覆盖率 ≥90%，不再用 0.5 的构建档冒充。
- 测试跑两次读数一致；不新增任何豁免。

### 4.2 完成定义

- [ ] `page-spec.ts` 是页面几何唯一源；`spacing.cardPad` 与 `CARD_PADDING_PX` 同为 12；仓库内无第二份“卡片 16”实现。
- [ ] Card/Input/Button/Sheet 两端薄壳逐常量有消费；单测钉死 12/8/无描边。
- [ ] 小程序 4 个手写主 Tab 全部按新骨架重构；0 处 2xl 卡片、0 处静息描边、0 处装饰性渐变卡、0 处 14px 卡片内边距。
- [ ] RN 5 个头部宿主与共享头部屏同步；卡片 16→12，区块 24→20。
- [ ] 50 个 A_thin 页完成转壳；每个页面 `taroApis` 逐条核对无能力丢失。
- [ ] 15 族 121 处差异清零；`cross-end-ui-parity-debt` 轴一 `openTotal=0`；对应白名单删除。
- [ ] 头部 40 页有骨架/空态/错误重试/按压态；暗色无页面级写死颜色。
- [ ] 设备目检：微信开发者工具 + Android 真机（机主定案：绝不使用安卓模拟器），至少 10 个关键页；环境不可用则记“未判定”。

### 4.3 存量读数（只减不增）

| 指标              | 现值               | 目标   |
| ----------------- | ------------------ | ------ |
| 几何裸值          | 1873               | ≤800   |
| 硬编码 lineHeight | 265                | ≤80    |
| RN 未入档         | 143                | ≤20    |
| 小程序字面量      | 374                | ≤50    |
| 卡片 16px（RN）   | 86 处              | ≤10 处 |
| 小程序卡片 14px   | 3 个主 Tab 内 6 处 | 0      |

---

## 5. 边界（不做）

- 不改底部 Tab 的信息架构、标签、顺序、路由；两端产品定位差异保留。
- 不改接口、数据结构、业务流程、文案（转壳所需 i18n 键除外）。
- 不改 web / desktop 视觉；共享 `card-spec` 的 web 行为保持不变。
- 不新增品牌色、字号档、间距档、圆角档；只用现有 token 与语义角色。
- 不做无分类的全仓 codemod；不靠延长白名单消红。
- 不把“造好组件”当完成；必须有页面真实消费。

---

## 6. 审批与提问机制说明

本计划的审批、提问与计划模式共用同一套机制：**无论普通对话还是 plan mode，需要确认的决策都必须先向用户提问或提交计划，得到明确答复后再执行**；计划模式下不得提前创建 Agent、任务条目、写产物或交付文件。该机制同样约束后续追问、范围变更与再次提交计划。

---

## 7. 执行顺序与停止条件

1. W0 基线重取。
2. W1 规范与底座。
3. W3 组件族（先 8 族）。
4. W2 主路径页面。
5. W4 手写页转壳与卡片迁移。
6. W5 状态/暗色/无障碍。
7. W6 样式门与最终验收。

**停止条件**：某页转壳需改变产品行为/接口且无现成 props 腿 → 登记 B/C；平台机制差异 → 登记规则 6 锚点；设备目检不可用 → 视觉项记“未判定”；无关存量红门 → 只报数，不阻断可判项；无法判定时 exit 2。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
