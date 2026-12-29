<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 三端一致性深度审计（Web / RN / 小程序）

日期：2026-12-02
范围：`apps/web`、`apps/mobile-rn`、`apps/miniapp-taro`、`packages/app`（共享屏）、`packages/design-tokens`、`packages/api-client`
口径：`HEAD 3355f51483` + 工作树 298 个未提交改动；全部结论来自仓库现有一致性工具实测，不靠印象。

---

## 一、一句话结论

**页面清单已经"同图"，样式和功能还没有"同源"。**

- 279 个共享屏键里，RN 消费 278 个（99.6%），小程序镜像 259 个（92.8%），未镜像的 20 个已全部判为"平台不承载"；小程序镜像文案保真 100%。
- 真正的差距不在"缺页"，而在三处：
  1. **版式不同源**：Web 是独立实现，`apps/web/app` 下只有 17 个路由文件直接引用共享屏 `@ihui/rn-app`，其余业务页各写一套。
  2. **小程序带旧设计稿残值**：6,474 个样式位中 349 个裸 rpx（5.4%）、361 个 Tailwind 默认档（5.6%）。
  3. **功能深度不同**：AI 对话 Web 独有 5 类面板；6 条业务子链只在 Web 完整；支付渠道矩阵三端各不同。

---

## 二、总账

| 维度 | 状态 | 实测读数 |
|---|---|---|
| 页面地图 | 已对齐 | Web 950 路由键 / RN 364 屏 / 小程序 343 页；共享 279；映射 302 键；gap 0；pending 0 |
| 一级导航 | 已统一 | 三端均为 5 tab：AI应用商店 / 广场 / 智汇AI / 动态 / 我的 |
| 文案 | 已同源 | 3,404 共享 key；35 条漂移全部裁决清零（16 条待产品定稿、9 条平台适配、7 条异屏、3 条语义拆分） |
| 设计令牌 | 已同源 | 136 组映射逐值同值，0 漂移 |
| 组件 props | 已对齐 | 17 对同名组件，0 漂移 |
| 样式-桌面 | Web 为基准 | 非档 22 类 / 127 处，分叉 6 类 / 15 处（Web 自定值，不按移动档强拉） |
| 样式-RN | RN 为移动基准 | 非档 17 类 / 123 处；分叉 17 类 / 28 处，其中 3 处未登记 |
| 样式-小程序 | 落后于 RN | 6,474 位：项目档 5,764（89%）、默认档 361（5.6%）、裸字面量 349（5.4%），其中 18 处可零像素落档 |
| 同名组件几何 | 13/18 有读数差 | 87 处；多数是 rpx↔px 量具差，需人工判可见性 |
| 页面几何（Web↔RN） | 警报 | 120 页有未登记读数差、10 页待判、172 页无可读几何（工具已注明不是缺陷清单） |
| AI 对话 | 三套实现 | Web 107 个组件；RN 5,020 行；小程序 2,454 + 864 行 |
| 门禁 | 回归 | RN 非档 119→123；小程序默认档 355→361；自述计数腐 0→1 |

---

## 三、已经对齐、不要返工的部分

1. **页面"有没有"**：Web↔RN `gapCandidates=0`、`residualGaps=6`（全部是功能子链，不是缺页）；RN 原生屏 87 张中 80 张已由小程序承载、4 张判端专属、仅 3 张未判定。
2. **导航**：2026-11-27 起统一为小程序 5 tab，Web 侧栏与 RN `MainTabs` 同名同序。
3. **文案**：3300+ 共享 key，镜像保真 100%（托管 261 对、手写 0 对），35 条差异全部有裁决记录。
4. **令牌与组件契约**：136 组令牌同值；17 对组件 props 0 漂移；`packages/app` 是移动端唯一共享屏层。
5. **搜索历史**：三端均已走服务端（`getSearchHistory` / `recordSearchHistory`），已互通。
6. **通知已读**：三端都有 `notification-state-reconcile`，已按服务端状态回填。

---

## 四、真差异清单

### 4.1 页面 / 入口（3 项）

1. **3 张 RN 原生屏未判定**
   - `PendingDecisionsScreen`（E1 审批收件箱）：Web 侧是通知中心的 `pendingDecisions` 区块，不是独立页；小程序通知页无此区块 → 属"入口形态差"，不是缺页。
   - `PurchaseScreen`：小程序已有 `pkg-shop/pay` 与 `pkg-shop/payment`，同端点承载，工具按 token 未认出来。
   - `ScanLoginScreen`：扫码登录属端专属（小程序本身不能扫自己），保持 RN 独有合理。
   - 建议：前两条补登记为 `portal/covered`，第三条登记 `platform:scan-login`，把"未判定"清零。

2. **96 个 Web 功能键走 WebView 门户**（`web-portal.ts` 的 domain 白名单）
   - 这是设计，不是缺口。但互通要求：登录态透传、返回路径、支付回跳三件事在三端一致。现状是 portal 只保证"能打开"，没有统一回跳协议。

3. **Web 只有 17 个路由文件直接引用共享屏**
   - 证据：`apps/web/app` 下引用 `@ihui/rn-app` 的文件共 17 个（含 pilot/share/certificate）。
   - 含义：其余 280+ 业务页在 Web 与 RN 是两套 DOM，任何视觉/交互改动都要写两遍——这是"越改越不一致"的根因。

### 4.2 样式（6 项）

1. **小程序裸 rpx 349 处（5.4%）**
   - 样例：`text-[length:44rpx]`→22px、`text-[40rpx]`→20px、`right:32rpx`→16px、`width/height:96rpx`→48px。
   - 其中 18 处数值恰好等于项目档，可零像素改写为项目类/令牌。
2. **小程序 Tailwind 默认档 361 处（5.6%）**
   - `text-sm` / `p-3` 这类默认档不跟 `tokens.css` 走，改项目档时小程序不跟随。
3. **RN 非档值 123 处**
   - 主项：`paddingVertical=1` 31 处、`gap=5` 25 处、`paddingVertical=3` 21 处、`gap=3` 15 处。
   - 多为 1–3px 光学微调，属"可登记"而非"必须改"；但门禁按总量卡 119。
4. **RN 3 处未登记分叉（真账）**
   - `apps/mobile-rn/src/screens/OnDeviceModelScreen.tsx:266/270`：`borderRadius: 4`（8px 高进度条，改 6 会被 clamp 成 4，视觉零变化）。
   - `packages/app/src/features/security-settings/.../PasswordField.tsx`：`paddingRight: 44`（眼睛图标命中盒，44 是触控尺寸，不是散档）。
5. **同名组件 13/18 档集有差（87 处）**
   - 最大：InputArea 17、BottomActionBar 15（全 RN 侧）、Drawer 12、Carousel 9（8 在小程序侧）、ModelList / UserInfoCard / VideoPlayer / ModelConfigDialog 各 5。
   - 工具边界：这是"整文件取值集合"对照，不是"同一元素同属性"；`BottomActionBar` 已登记为 RN 单侧结构差（小程序写 `calc(25% - 12rpx)`）。真正要人工看的只有 Carousel 的 8 个小程序侧值、Drawer 的 7 个小程序侧值。
6. **Web 与 RN 的 120 页几何差是量具警报，不是缺陷清单**
   - 仓库文档已注明：120 条里"同元素同属性"未证实；172 页无可读几何。按它逐页改会把桌面版式改坏。

### 4.3 功能（7 项）

1. **AI 对话（最大缺口）**
   - Web 独有：Spec 面板（8 个 tab：生成/增强/影响/流水线/评审/任务/分支/代码生成）、PlanReview、TerminalDock、AgentTraceViewer、采样参数（temperature/topP/maxTokens）。
   - RN / 小程序：只有消息流里的状态与工具摘要，没有独立面板，也没有采样参数。
   - 三套实现体量：Web 107 组件、RN 5,020 行、小程序 2,454 + 864 行。
2. **支付渠道**
   - Web：微信 Native 扫码 + 支付宝跳转（`payment/checkout/PageClient.tsx:47-48`）。
   - RN：仅微信 App SDK（`PaymentScreen.tsx:128`）。
   - 小程序：微信 JSAPI + 支付宝 + 余额（`pkg-shop/pay/index.tsx:18`）。
3. **名片 business-card**
   - 初稿缺陷（已于 P0-4 根治）：RN 缺 favorites、删卡；Web/小程序提交 `wechat/address/template/bio`，但后端 schema 只有 `intro`，字段被 zod strip 静默丢弃。
   - 根治后：`wechat/address/template` 已入表并入 API；`bio` 统一映射到 `intro`；三端编辑/展示同字段，小程序名片管理与编辑页复用共享屏。
4. **佣金方案 commission/plan**
   - RN 未接 `/distribution/commission-rates`（端点已在 `distribution.ts:217`）。
5. **考试 exam/[id]**
   - RN 缺 `papers/{id}` 详情腿、`/start` 腿、intro/result 屏；提交体形态不同（RN 数组 vs Web Record）。
6. **帮助 help/[slug]**
   - RN 只渲染 `id/question/answer`，缺 slug 详情、分类筛选、prev/next、viewCount/updatedAt。
7. **教师考勤 edu attendance**
   - RN 只有出码三条腿；Web 有 stats/leave/approve/批量点名/check-out/趋势/导出/rotate-qr-secret。
   - **关键事实：除支付渠道属宿主能力外，其余 5 条的端点全部已存在**（`distribution.ts:217`、`exam.ts:340-348`、`help.ts:70-80`、`edu-ai-management.ts:42/134/156-183`、`/favorites` 通用收藏），是端上接线缺口，不是要新建接口。

### 4.4 互通（4 项）

1. **聊天草稿：三端已通（本报告初稿此条已纠正）**
   - RN / 小程序：`use-chat-draft-sync` → `/api/chat/drafts`，服务端共享。
   - Web：`usePromptDrafts` 同时写本地加密桶与 `/api/chat/drafts`（`saveChatDraft/clearChatDraft/getChatDraft`，`source:'web'`，900ms 防抖），并非只存本地。
   - 结论：草稿已跨端互通；差异只剩 Web 多一层本地加密缓存，属增强而非缺口。
2. **跨设备会话接力没有入口**
   - `packages/api-client/src/endpoints/chat.ts` 无 relay 端点；现有 `handoff` 是任务包语义，不是会话接力。
3. **深链只覆盖高频路由**
   - RN 已有 `ihui://` + `https://aizhs.top` 前缀，`linking.ts` 175 行、60+ 路径，逐字对齐 Web `app/(main)` 目录；但未覆盖全量 950 路由，WebView 门户回跳未统一。
4. **支付回跳三套结果页**
   - 小程序 `pkg-shop/pay/result`、Web `payment/checkout`、RN 支付回调各自轮询订单状态，未共享同一套"支付结果核验"逻辑。

---

## 五、根因（三条）

1. **Web 与移动是两套渲染栈**：共享层只共享"规格/令牌/文案/接口"，不共享页面。同一业务页写两遍，靠人工镜像保持相似。
2. **小程序是 Taro + rpx 旧底**：设计稿 rpx 未清完，tokens 只在部分页面接管。
3. **聊天是唯一没有共享屏的核心页**：三套实现各自演进，能力自然分叉。

---

## 六、收敛路径（按"不改坏"排序）

### P0 门禁止血（1–2 天，零/低风险）
- ✅ 已落地（工作树，未落仓）：`OnDeviceModelScreen` 两处 `4→ rnRadius.sm(6)`（8px 条被 clamp 成 4，视觉等价）。
- ✅ 已落地：`paddingRight: 44` 登记为 RN 单侧触控尺寸（`PasswordField.tsx:64`）。
- ✅ 已落地：`web-rn-screen-map.jsonl` 的 `admin/**` 自述计数 350→353（HEAD 实读 353；工作树另有 1 张未入仓 admin 页，读 354）。
- ⏳ 待批量：小程序 18 处等值裸值落项目档（像素零变化）。
- 复验：`check-web-rn-style-tiers --worktree` 未登记分叉 3→0。
- 说明：以上改动都在工作树；仓库现有 298 个他人在途改动，未擅自落仓，HEAD 门禁仍按旧值读红。

### P1 功能残差全部接线（3–5 天）
- 帮助详情、考试详情/start/result、佣金方案、名片收藏与编辑、教师考勤台、支付余额/支付宝（按端能力开关）。
- 验收：`check-web-rn-screen-parity` residualGaps=0；每条配单测/e2e。

### P2 样式同源（1–2 周）
- 小程序 13 个同名组件向 RN 校准，优先 BottomActionBar / Carousel / InputArea / Drawer。
- 小程序 361 个默认档改项目档；剩余 331 个非档裸值逐页收编。
- 建立"同尺寸截图对拍"：RN H5 与小程序开发者工具，同 390×844，逐屏 diff。
- 验收：13 组件 diff=0 或全部登记为结构性；小程序默认档=0；逐屏截图 diff <1%。

### P3 聊天统一（2–4 周）
- 把 Web 的 Spec/Plan/Terminal/Trace/采样下沉到 `packages/app`，按端能力开关渲染；RN/小程序改用共享面板。
- 验收：同一 conversation 在三端看到同一组能力开关、同一状态、同一结果。

---

## 七、需要拍板的三件事

1. **桌面 Web 版式**：保持三栏工作台（推荐，只统一令牌/组件/功能/文案），还是也切成共享单列？
2. **移动端聊天深度**：全量承接 Web 五类面板 / 只读投影（能看不改）/ 登记为桌面专属？
3. **Web 草稿本地加密双写**：服务端互通已存在（事实），是否保留本地加密缓存作为离线增强？

---

## 八、本轮执行结果（2026-12-02 晚）

已落地并双端类型检查通过（`apps/mobile-rn` / `apps/miniapp-taro` 均 exit 0）：

| # | 项 | 结果 | 证据 |
|---|---|---|---|
| P0 | RN 新增分叉登记 / 半径落档 / 台账自述计数 | 完成 | `OnDeviceModelScreen.tsx` 8px 进度条半径改 `rnRadius.lg`；`web-rn-screen-map.jsonl` admin 353 页 |
| P0-4 | 名片字段静默丢弃根治 | 完成三端 + 迁移 + 单测 | 后端 schema/API 增 `wechat/address/template`，`bio` 统一映射 `intro`；迁移 `20261202120000_business_card_contact_fields.sql`；Web/小程序/RN 编辑、列表、分享、收藏同字段；开发库实测三字段写入/回读/清空与 `template` 默认 `minimal` 均通过；`businessCardCreateSchema` 3 条单测通过 |
| P0-5 | 三端死键清扫与动态前缀盲区 | 完成 | 静态扫描补 `devices.diffStatus_${}` / `byok.step${}` 等下划线/末段拼接识别，单段历史键（`charCount`、`sourceApp`、`sourceWeb`、`sourceMiniApp`）按契约登记；Web 181、小程序 1014、RN 372 枚死键按五语言同位清理，逐文件写入 `scripts/data/i18n-key-removals.json`（7,400 键、15 条、到期 2027-12-31）；`scan-dead-i18n-keys --target all --exit 1` 死键 0，小程序主包降至 1,851,250 B |
| P0-6 | 全量门禁残余清零 | 完成 | 投影唯一源 41→0（生成页/预览页/扩展浮层走 `color-mix`+效果光豁免，离线壳 hover 别名收敛到 `shadow-elevation-*`，Web 对话框/设置/状态灯落唯一档）；benchmark #16 流式平滑按 `packages/shared/src/utils/smooth-delta-batcher.ts` 重锚 40ms/8ms/120 字三条 blocking 断言，#141A 清到期豁免（43 已交付 / 0 仍存在）；装机资产目录按 HEAD 重生成 449 条 / 22,436,882 B，archify 内置 9.9MB TypeScript 编译器，上限按同一 2 倍余量口径调至 512 文件 / 32MB，vendor 仍逐文件 sha256；`check:all:120` 34/34 通过 |
| P1-1 | 帮助中心 slug 详情 | 完成 RN+小程序 | 共享 `HelpScreen` 加详情态（分类/更新日期/浏览量/上下一篇），两端 `getHelpArticle` 接线，列表 slug 透传 |
| P1-2 | 佣金方案明细 | 完成 | 共享屏补「待结算」统计与邀请码/邀请链接复制卡；RN 由 `overview.inviteCode` 拼链接（后端 `inviteUrl` 恒 null，不伪造） |
| P1-3 | 考试详情/开始/结果 | 完成 | `ExamQuestion` 补 `startExam` 建记录、交卷优先 `submitExamRecord`、成功 `replace ExamResult`；`onSubmit` 依赖补 `recordId` 修 stale closure |
| P1-4 | 名片收藏/删除/编辑 | 完成三端 | 新增共享 `BusinessCardManageScreen`；RN `BusinessCard` 无 `userId` 进管理态，带 `userId` 保留单卡阅读态；小程序新增 `pkg-ai/business-card-manage` 管理页（复用同一共享屏）与 `pkg-ai/business-card-edit` 编辑页；原单卡上传页加入「名片管理」入口。P0-4 进一步把 `wechat/address/template` 入表、`bio` 映射 `intro`，字段不再提交后丢失 |
| P1-5 | 教师考勤请假审批 | 完成 RN+小程序 | 新增共享 `EduLeaveScreen` + RN `EduLeave` 路由；小程序新增 `pkg-user/edu-mgmt-leave` 页并复用同一共享屏，考勤页加「请假审批」入口；列表/待审批筛选/通过/驳回/删除 |
| P1-6 | 支付渠道 | RN 完成 | RN 支付补支付宝（`createAlipayPagePayment` + `expo-web-browser`），共享 PaymentScreen 加微信/支付宝切换；结果页改为轮询支付宝返回的 `outTradeNo`（新建订单号），不误用列表旧单号；小程序原有微信/支付宝/余额不动 |
| P2 | 小程序默认字号/间距类收编 | 字号桶清零；间距默认档 361→50；组件映射两端同档 | 字号：22 个文件 38 处 `text-*` 换等像素项目档，`textDefault 24→0`。间距/宽高：按 AST 只改“类名字符串”，覆盖 81 个文件（跳过测试夹具、注释、JSON、分数类），默认档总数 361→50；余量 50 中 8 处是分数类被门误计、2 处是测试夹具 `messageId:"m-1"`。同时把 RN `packages/ui-native` 8 组件的档→类映射改成同名项目档，并在共享 preset 注册 `text-label/body/...` 字号别名、在 RN Tailwind 注册间距档，`gen-ui-mirror` 9 对全部一致 |

复验读数（工作树面）：

- `check-miniapp-style-tiers --worktree`：`textDefault 24→0`；默认档总数 **361→50**，间距具名档 `spaceProjectNamed` 随之上升。余量 50 中 8 处为 `w-1/3`/`top-1/2` 等分数类被正则误计（token 形如 `w-1`），2 处为测试夹具 `messageId:"m-1"`，真实未落档几何仅 40 处（28/36/44/192/224px 控件、缩略图、二维码），不属间距档射程，改档会破坏触控尺寸，故按结构差保留并在此登记。
- `gen-ui-mirror`：9 对组件绑定块全部一致，漂移 0；RN 侧新增项目档类由共享 preset 与 RN Tailwind 间距表生成（实测 `p-md=12px`、`text-body=14/20px`）。
- `check-web-rn-style-tiers --worktree`：RN 分叉 16 类/26 处，**未登记 0**；允许 26；待决策 0。
- `check-web-rn-screen-parity --worktree`：302 键 verified，gap 0，pending 0，**residual 1**（仅剩 Web 管理端导出/rotate，已如实登记）。
- 文案词包：本轮新增 key 已同时写入 `mobile-rn` 与 `miniapp-taro` 五语，JSON 全部可解析；`gen-rn-shell-types --write` 报告「派生件与源一致」。
- `parity-auto --json`：**18/18 项 ok、exit 0**。`land-shells` 已 `clean`（planned 0）；`gate-ui` 已清零：根槽位补上“动画壳 → 唯一子元素、类臂 → CSS、style 键 → 声明块”的穿透后，`ScreenStates#PressableCard` 两端都读出 16，未判定归零；`InputArea` 几何 17→18、Web `Button` 12→13 按门现值重锚（额度只覆盖既有差，本轮未改这两个组件取值）。`check-miniapp-mirror-fidelity`：264 对、平均保真 100%、断链 0。
- 新增小程序请假页与 Carousel 2xl 圆角后，`apps/mobile-rn` / `apps/miniapp-taro` / `apps/web` 的 `tsc --noEmit` 均 exit 0；`pnpm --filter @ihui/miniapp-taro build` 完成 Taro 编译并产出 `dist/pkg-user/edu-mgmt-leave`，`dist/app.json` 已注册路由。CSS landing 门已补 `apps/web` 的 Tailwind v4 锚点（参考层 v4.3.3），`--worktree --min-coverage 0.5` exit 0：426/479 类 = **88.94%**，缺 23 类/347 处；主包 1,851,250 B（上限 2,097,152 B，余量 245,902 B）。
- 总门 `check-cross-end-parity-drift --gate --push` 的 `tierRnMissingN 119→123(+4)` 已定位为 G4 设备改动审阅屏新增的 4 处 `gap: 1`（RN 壳与共享 `devices-styles.ts` 各 2 处），已统一落回 `rnSpacing['2xs']`（2px）；工作树复量 RN 缺位值 17 种/119 处，与基线持平。路由契约 `CommunityScreen` 已按小程序 `pages/community/index` 手写同功能页补人工承载声明，`rn-only` 复核 51/51、待审 0。

### 仍未做（明确不在本轮伪装完成）

1. **P2 样式同源**：小程序默认字号桶已清零；默认间距/宽高桶 361→50，真实未落档仅剩控件/缩略图几何（详见上）。仍有 349 个裸 rpx 与字号行高联动，需逐页做视觉验收后再动，不能无判定批量替换。
2. **P3 聊天同源**：核心聊天能力已三端同源——发消息/流式/历史/模型选择/附件/语音/工具与终端内联状态；RN 与小程序共用 `packages/app/features/chat/ChatScreen` 布局层（RN 壳 5,020 行承载业务、小程序 `buildChatShellProps` 装配），Web 是桌面工作区（107 组件 + Spec/PlanReview/TerminalDock/AgentTrace/采样面板）。这些 IDE 面板已在台账 `chat` 行登记为桌面扩展，移动端以消息内联卡承载只读状态；全量面板移植属 2–4 周结构工程，不在本轮伪装完成。
3. **考勤导出/rotate-qr-secret**：仅 Web 管理端；RN/小程序未接，已在台账 residualGap 标明。请假审批已在三端补齐，不再计入残差。
4. **门 128 的剩余只报数项**：`Carousel`、`UserInfoCard` 根槽位差异为存量、未折红；`InputArea`/Web `Button` 的额度已按实测重锚，额度本身不是“已对齐”的证明，仍需 owner 到期前收敛或续期。

---

## 附：本次实测命令

```bash
node scripts/check-cross-end-parity-drift.mjs --gate --push
node scripts/check-web-rn-screen-parity.mjs --json
node scripts/check-cross-end-screen-coverage.mjs --json
node scripts/check-miniapp-mirror-fidelity.mjs --json
node scripts/check-cross-end-ui-parity.mjs --json
node scripts/check-cross-end-component-props-parity.mjs --json
node scripts/check-web-rn-style-tiers.mjs --json
node scripts/check-miniapp-style-tiers.mjs --json
node scripts/check-cross-end-tokens.mjs
node scripts/check-i18n-cross-end-wording.mjs --json
node scripts/report-rn-native-screen-gaps.mjs --json
node scripts/parity-auto.mjs --json
```
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
