<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# packages/app — 模块契约

单一入口:`@ihui/rn-app` → `./src/index.ts`(`package.json` 的 `exports` 只有 `"."` 一条)。
本文件是守门「架构契约对账」(id 103)判据 E2 认的那份模块根自述;改包的外部面必须同笔改这里。

## 1. 这个包是什么、对外给谁用

RN 侧**共享屏层**:`src/features/`(现读 194 个特性目录)装整屏级界面,`src/components/`(15 个)
装被这些屏共用的组件,`src/theme/` 装主题解析。它不是端,也不能独立运行 —— 必须被某个 RN 宿主
(App.tsx + expo/metro)装载。

消费方现读(`git grep -l "@ihui/rn-app" HEAD` 再逐条读上下文,区分真 import 与注释提及):

- **真 import:213 个文件,全部在 `apps/mobile-rn`**。
- **注释提及而非 import:`apps/miniapp-taro/src/pkg-ai/ai-chat-detail/index.tsx`、
  `apps/web/src/components/common/view-more-link.tsx`、`packages/types/src/app.ts`、
  `packages/shared/src/ui/section-header-spec.ts`** —— 这四条都在叙述"与 RN 侧同档"或
  "类型已迁出去以免被迫装 react-native peerDep",**没有一条真的引这个包**。把它们算成消费方
  会造出"web/小程序也在用 RN 包"的假账,而那一型正是本仓守门 77 B6 / 门 118 记过的"按名字命中
  就当装车"的错。
- 包内自身:`packages/app/src/index.ts` 是出口,`packages/shared`/`packages/types` 里那两处也是注释。

## 2. 公开面

- 运行时出口只有一个:主入口 `.`。`src/index.ts` 逐名 re-export features 与 components。
- 类型有一条**刻意分开的旁路**:`packages/app/src/types.ts` 只做 re-export,真实类型住在
  `packages/types/src/app.ts`。分开的理由写在该文件头注里 —— 非 RN 宿主(小程序/桌面 web 壳)
  只要类型时**不应**被迫装 `@ihui/rn-app`(它带 react-native peerDep)。取类型请走
  `@ihui/types`,不要为了一个 interface 把整包拖进依赖树。
- 没有子路径出口(`exports` 里除 `.` 之外零条目)。按 `@ihui/rn-app/src/...` 穿透内部属架构契约
  判据 D3 深导入,直接判红。

## 3. 依赖方向与边界

策略表登记:`layer: composite`、`exported: true`、`managed: true`、`requires: packages/design-tokens`

- `packages/types` + `packages/shared`(清单取表,勿在此另立一份)。

* 上游只能被更深的层消费;本包**不得** import 任何 `apps/*`(端应用 `exported:false`,D2 反向依赖)。
* 可见真值只有一处:色档 `packages/design-tokens/src/styles/tokens.css`、圆角 `radius.js`、
  几何 `geometry.js`。本包内**不得**出现第二个色值/圆角/尺寸字面量,派生副本一律由生成器写回。
* 主题透线:`packages/app` 的 theme-driven 组件形参若带 `colorScheme` 默认值,调用方必须在每个
  JSX 渲染点真传参(守门 91 判 missing/literal/spread-unknown)。
* 页头返回键的唯一实现是 `packages/app/src/components/BackChevron.tsx`(经本包导出);
  区段头(标题/副标题/更多)的唯一 RN primitive 是 `components/SectionHeader.tsx`(几何只取
  `@ihui/shared/ui/section-header-spec`,RN 端 1:1),其中「更多」仍委托 `components/MoreLink.tsx`
  (箭头/字号单源)。两端不得再自拼第三份(守门 102 S0)。

## 4. 已知缺口 / 未收口的点(现读,非"应该没有")

1. ~~`components/Selecter.tsx` 引的是 web 图标库 `lucide-react`~~ **已终(2026-10-19 判定)**:本包
   `src/components/Selecter.tsx` 已于 2026-10-15 随死载体摘除(注记见 `src/components/index.ts` 与
   `src/index.ts`),全仓零具名消费者;现役实现只剩小程序端 `apps/miniapp-taro/src/components/adapters/Selecter.taro.tsx`
   与 RN 端 `apps/mobile-rn/src/components/ModelConfigDialog.tsx` 自绘的 ModelSelecterDialog 两份,无缺口可收。
2. ~~`src/components/UserInfoCard.tsx` 与 `src/features/cards/UserInfoCard.tsx` 同族两份活实现并存~~ **已终(2026-12-13 持有者裁决:删 DOM 死副本)**:前者经全仓现读零深导入
   (唯一出口是 `components/index.ts` 的两条 export,而 `src/index.ts` 从未取用过它 —— 对 `./components` 全是具名导出、没有 `export *`),
   自述 `div/span/img + onClick` 属 DOM 形态,已连出口一起摘除。现役唯一实现 = `src/features/cards/UserInfoCard.tsx`
   (社交资料卡);RN 同物是 `apps/mobile-rn/src/components/UserInfoCard.tsx` 的会员钱包卡,语义不同不并族。
   （原写"守门 128 的配对源不含 features/**"属过期表述:**2026-09-29 O92 票① 起配对源已含
    `packages/app/src/features/`,guardian stagedTriggers 同含该前缀**,2026-12-13 现读更正。）
3. **本包 features 目录存在 DOM 形态与 RN 形态混写**(§1 那条"注释提及"链路的成因之一)。
   跨端对账门(128)**已覆盖** `packages/app/src/features/**`(配对源 2026-09-29 O92 票① 起纳入,
   guardian stagedTriggers 同含该前缀);但门 128 只比对**同名成对文件**的可见几何档 —— 与端内不同名的
   组件不在其射程。本条原写"今天对本包没有配对面"属过期表述,2026-12-13 更正。
4. `packages/app` 无自有 `build`/`test` 脚本入口登记在本文件 —— 端内测试由 `apps/mobile-rn` 的
   vitest 装载本包源码跑,本包自身不产 dist。
5. ~~`components/Toolbar.tsx` / `components/TabBar.tsx` / `components/PayButton.tsx` 三份"跨端共享同构组件"~~
   **已终(2026-12-13 持有者裁决:连出口摘除)**:三份均为 DOM 形态(`div/span/img + onClick`、`CSSProperties`、
   `lucide-react` web 版图标),全仓零具名消费者;端内各有现役实现(RN TabBar 10 屏、RN PayButton 1 屏、
   小程序原生 tabBar + PayPopup,见 miniapp 适配器 README 二批"不落地");PayButton 的 web 版 lucide-react
   已实测致 Metro 打包报错(metro.config.cjs 重定向注释)。门 128 因与端内**不同名**而看不见它们 —— 留着
   只会让下一个人误以为它是现役单一源。出口摘除位置:`components/index.ts` 与 `src/index.ts` 两处。
6. ~~`features/community/NewsCategoryScreen.tsx`(339 行)与 `features/news/NewsCategoryScreen.tsx` 同名两份~~
   **已终(2026-12-13 逐条取证后摘除死副本)**:community 那份是 RN 形态(`ScrollView/StyleSheet/View`)但
   **零消费者**——端内 `apps/mobile-rn/src/screens/NewsCategoryScreen.tsx:38` 有注释自述"2026-10-30 契约修正:
   此前这里**误接**了 `NewsCategoryArticleRow`(community 分类屏的..)",其后只按 `features/news/` 那份的契约接;
   `src/index.ts` 对 community 那份只有一条型别出口 `NewsCategoryArticleRow`,而该型别全仓除定义与自身
   props 外**零引用**;miniapp 的 `pkg-mirror/news-category` 走自己的 `@rn-shells/NewsCategoryScreen`,不 import 本包。
   现役唯一实现 = `features/news/NewsCategoryScreen.tsx`(被 `src/index.ts:360` 具名导出、web 腿经
   `@ihui/rn-app/pilot` 消费)。
7. **storage 面已核,判为合理例外族(2026-12-13 现读,不是缺口)**:端内 `AsyncStorage` 直取剥注释后
   41 文件 / 66 处调用。其中 adapter/平台层 4 处(合法出口)、测试 2 处;3 处自造 transport
   (`lib/notice-log-storage.ts` / `screens/MasterScreen.tsx` / `screens/PlanScreen.tsx`)各按共享层契约收窄
   类型(`NoticeLogStorage` 纯 Promise 返回、`PlanStorage` 无 removeItem),统一成 `PersistTransport`
   工厂会 tsc 不通过,属形状适配不是"第二条出口";其余为纯字符串单值读写(草稿/deviceId/时间戳/mode/
   单选 id),而 `createJsonStorage` 只处理 JSON 对象,**迁不了也不该迁**。真手搓 JSON 的仅
   `use-chat-goal` / `ai-style` / `AskCreateScreen` / `NewsScreen` / `credential-storage`(后者用自定义
   `encodeRememberedAccount`,序列化格式不等价)。**结论:不立项改造;约束是禁新增第二套 JSON 读写形态。**
8. ~~`src/features/agent-runtime/AgentRuntimePanel.tsx`(419 行)自称"共享层唯一实现、两端真消费"~~
   **已终(2026-12-13 现读裁定:摘除孤儿)**。四条取证:① **无任何 barrel 出口** —— `src/index.ts`
   与 `pilot.ts` 全仓 grep `AgentRuntimePanel`/`agent-runtime` **零命中**;② **端内零消费** —— 唯一
   import 是 `packages/app/tests/agent-runtime-panel.test.tsx`(自己测自己);③ **两端各有真在跑的实现** ——
   RN 端 `apps/mobile-rn/src/components/AgentRuntimePanel.tsx`(188 行,`ShareScreen.tsx:46` 用,
   且它消费的是 `@ihui/shared` 的 `useAgentRuntime`/`toolDisplayKey`/`permissionDecisionWord`,
   架构正确)、web 端 `apps/web/src/components/ai/agent-runtime-panel.tsx`(402 行,
   `agents/[id]/PageClient.tsx:28` 与 `ai-side-panel-tools.tsx:69` 用),两端各自的测试覆盖;
   ④ **它连 `maxHeight` 都两头没人跟** —— 其 `ScrollView maxHeight` 取 `runtimePanelScrollMaxHeight`
   档(320),而 RN/web 两份现役面板**都不写 maxHeight**(各自 grep 零命中)。
   **随之回收**:`packages/design-tokens` 的 `runtimePanelScrollMaxHeight` 档(该档立的依据就是这份
   共享实现的 maxHeight,实现没装车 ⇒ 档跟着回收,不留零消费死档),改动落在
   `geometry.js` / `geometry.d.ts` / `tokens-invariants.test.ts`(十六档 → 十五档)。
   **共享层真源在哪**:`AgentRuntimePanelLabels`/`AgentRuntimePanelProps` 类型在
   `packages/types/src/ui-native-components.ts`,RN 端经 `apps/mobile-rn/src/components/agent-runtime-panel-labels.ts`
   取词;运行时 hook 在 `@ihui/shared`。**裁决:不要在本包重建第三份面板;统一动作应发生在
   `@ihui/shared` 的 hook 层与两端渲染层,不在 `packages/app` 的 features 里。**
9. **`features/llm-settings/` 六件不是孤儿(2026-12-13 裁定);`features/chat/` 块 3–6 六件已于 2026-12-23 清理**
   这 13 个 `.tsx`(合计 5900 行)在 `apps/mobile-rn` 与 `apps/web` 里确实零 import,看着像孤儿 —— 上一轮判定曾因此写错。
   现状(2026-12-23 现读):
   - **已清理**:`features/chat/` 的 `ChatComposer / ChatActionBar / ChatPanels / ChatDrawer / ChatVoiceTurn / ChatPickers` 六件(ChatScreen 从未接线,共享聊天现役输入/列表走 `MessageInput` / `ChatMessageList`),同批删除 `CONTRACTS.md` 与 `apps/miniapp-taro/tests/chat-Chat{Composer,ActionBar,Panels,Drawer,VoiceTurn,Pickers}-contract.test.tsx` 六枚专属契约测试(`packages/app/src/features/chat/` 现役只剩 ChatHeader / ChatMessageList / MessageInput / ContextUsagePanel / ChatMessageItem / ChatScreen / ConnectorAuthCard / ConversationHistoryScreen)。
   - **仍在锚点内**:`features/llm-settings/` 六件由 **RN 弹层几何测试** `apps/mobile-rn/tests/dialog-geometry.test.ts` 读源码文本断言
     `form-surface-shell.tsx` 导出 `LlmFormLayout = 'sheet' | 'dialog'` 且走 `useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)`,
     并逐件断言 `bulk-dialog(680)` / `compare-dialog(900)` / `copy-model-dialog(520)` / `model-form-sheet(620)` / `provider-form-sheet(560)`
     五件都用 `<FormSurfaceShell>` + 指定 `maxWidth` 且**不用 `AppModal`**。
     同目录 `features/chat/` 现役的 `ChatHeader.tsx` / `ChatMessageList.tsx` 仍由 `apps/miniapp-taro/tests/chat-header-contract.test.tsx` / `chat-message-list-contract.test.tsx` 直接 import 锚定。
   **裁定:以上 8 件不删。** 小程序端的机主口径(2026-12-13)是「**只暂停发版;同步开发照做;不花时间做真机/发版验证**」——
   它们的契约仍是小程序同步开发时的权威源,每轮同步按共享层这份改。
   要动它们的前提只有「小程序不再同步开发」,那才是仓级决策;**只删 = 让专属测试直接挂、把小程序侧契约依据毁掉**。
   **判死活时务必把 `apps/*/tests`、`packages/*/tests` 与 `scripts/tests` 三个面都算进消费腿**,只看端内 import 会造出假死。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
