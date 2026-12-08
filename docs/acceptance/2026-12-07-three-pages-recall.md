<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：tools/teams/support 三页回归共享屏 + announcements 列表行收编，修掉整站 500

- 日期：2026-12-07
- 任务：现场修复（三页回滚补偿 + 整站 500 根因 + 公告屏列表行收编）
- 变更范围：web（四个承载器 + 一个测试 + content 类型 + 空态 i18n）、packages/app（四屏槽位 + 两个样式文件 + 一个品牌图组件）、packages/types（AnnouncementItem.type / publishTimeInline）、packages/i18n（zh-CN / zh-TW 各 12 条 ctx 词条）
- 是否新增用户可见页面或功能：是（`/support` 空态新增「交给 AI 排查」入口；`/announcements` 列表行新增四类图标与四色徽章）

## 验证证据

- `packages/types` tsc → 0 错误；`packages/app` tsc → 0 错误；`apps/web` tsc → 0 错误
- 守门：`check-cross-end-screen-coverage.mjs` → 判绿，Web 路由页复用共享屏 78/987（7.9%），可收编页收编率 66/66，登记映射全部真实
- 守门：`check-i18n-parity` / `check-i18n-locale-content-language` / `check-i18n-keys` 三门 → 全绿（22239 键 5 语言 parity OK）
- 守门：`check-cross-end-ui-parity.mjs --staged` → 折进退出码 0，超量 0（InputArea geometry 第 19 档按平台差登记：`minWidth:84` 由 `7c0aef6a7` 引入、小程序同元素走百分比宽度无数值载体，`b8f1887d5` 已按实测重锚 18→19，后被 `f7e2c3217` 夹带回滚成 18，本轮恢复该登记）
- 水印：本次纳入口径文件逐个 `watermark.mjs verify` → 全部「已携带完整溯源水印」
- 真实链路：dev server 实测四页 200
- 改前改后 1440 截图比对（最终值）：tools 0.62%、teams 0.52%、support 0.93%（support 重截在 0.90%~0.93% 间波动），三页全部在 2% 阈值内且均低于 1%
- support 从 3.03% 压到 1.23% 的根因与改法：屏内 tab 条原取 `surface.muted` 实色（#ebebeb，比 web 自写版 `bg-muted/30` 叠白后的 #f9f9f9 深 14 个亮度）、圆角 6px 对 `rounded-lg` 8px、内衬 14/7 对 `px-3 py-1.5` 的 12/6；改为 `surface.inputBg` + `rnRadius.lg` + `rnSpacing.md`/`xs-loose` 后该区域差异基本归零
- support 从 1.23% 再压到 0.90% 的第二轮根因（全部实测定位）：① 屏根容器铺 `surface.bg`（#F5F5F5）把 Web 白底盖成灰，整块区域偏 10 个亮度；② 承载器 `px-4 py-4`(16) 与屏内 ScrollView `padding 12` 双重内衬，内容整体下移 12px；③ tab 选中胶囊取 `selection.DEFAULT`（纯白 #FFF）而原版是 `bg-background`（#F5F5F5，实测胶囊中心 255 vs 245）；④ 按钮没按 ui-react `sm` 档（固定 32 高 `h-8` + `text-xs` 12px + `font-medium`），旧实现内衬撑出 28 高、13px 字；⑤ 空态 AI 入口缺右箭头、图标缺 `text-muted-foreground/40` 的淡灰。改法：屏新增 `hideBackground` 槽（Web 承载器传 true ⇒ 容器透明、内衬归零、块间距取 16）、胶囊改 `surface.bg`、按钮固定 32 高 12px、补 `ArrowRight` 与 `opacity={0.4}`。剩余 0.90% 集中在文字抗锯齿与虚线相位，经差异图逐段核对属跨渲染引擎固有差
- 公告屏列表行实测（造 4 条覆盖四类型 + 一条置顶）：四条公告、四类图标（info/warning/maintenance/update）、四色徽章（蓝/黄/橙/绿）、置顶琥珀标、日期右上、标题加粗、摘要两行、中间三按钮中文，全部正常
- i18n 补齐：`ja` / `ko` 各 12 条 `chat.permission.ctx*` 已按中文原文逐条写成本地语言（非机翻），三门 i18n 守门全绿（22239 键五语言 parity OK）
- 截图闸自身修复：`shot.cjs` 登录态解析补 `Max-Age`（后端只下发 `Max-Age=2592000` 无 `Expires`，旧实现记成会话态导致 cookie 丢失、截图失真 401）

## AI 增量

### 它让 AI 多做了什么

`/support` 的工单空态现在能一键把「当前没有任何工单 + 错误码 support.tickets_empty + 发生时间」交给 AI，AI 拿到完整上下文后可直接排查问题或替用户提交第一张工单，而不是让用户面对一个空白列表自己想办法。

`/announcements` 由自写 Tailwind 列表换成共享屏后，Web 与移动端读的是同一份公告数据结构（`type` / `isPinned` / `publishedAt` / `content`），AI 在两端引用公告时不会再遇到「Web 有摘要、移动端没有」的口径分裂；同时修掉了摘要整列为空（取 `summary` 但 API 只回 `content`）这个长期空渲染。

### 用户从哪个入口交给 AI

客服中心页面 `/support` 的空态框内，按钮「交给 AI 排查」（`SupportScreen` 的 `emptyAssistLabel` / `onEmptyAssist` 槽位，Web 承载器注入回调）。

### 空态与错误态能否交给 AI

能。空态点击后由 `buildAiAssistPrompt` 组装带渠道（list）、错误码（support.tickets_empty）与 ISO 时间的提示词，`handoffToAi` 写入草稿并打开 AI 面板，用户可继续补充描述；不是「说明 + 按钮」死胡同。

### 后端能力是否可被智能体调用

沿用现有工单 API（`/api/v1/support/tickets` 系列，已登记在 API 能力清单），本次未新增后端路由；AI 入口复用 `apps/web/src/components/ai/ai-assist.tsx` 的既有单源，不新增不可调用能力。

### 上下文是否贯通

贯通。交接上下文包含渠道（channel: list）、错误码（support.tickets_empty）、发生时间（ISO 8601）；对象 id 在空态场景不存在，故不传。

## 后续工作

- 989 个 Web 路由页已完成全量定性并写入 `scripts/data/web-shareable-registry.json`（996 条，含 7 条历史路由），裁决分布：已收编 67 / 桌面专属 485 / 三端候选待收编 222 / 动态详情 66 / 营销 54 / 非屏 45 / 多语言镜像 25 / 跳转 19 / 目录已不存在 13。口径：管理端与内部开发者工具仅桌面承载；动态段跟随列表页；语言镜像跟随母页；营销与法务文档不进 App；222 条三端业务页按域优先级分批收编，未收编前 Web 自有实现继续服务，不批量改、不做无质量批量迁移。
- 本地开发库 4 条演示公告已删除（按标题精确匹配，删前全表仅这 4 条，删后 0 条）；演示数据未进代码、未进迁移，公告页验收截图已留存 `shots/ann4`。
- support 剩余 0.93% 为共享屏与自写版在文字抗锯齿、虚线相位上的固有差，实测已将可控项全部对齐，不再为消数字改移动端观感。
- teams / tools 的第三轮对齐（support 的 `hideBackground` 红利推广）：两屏同型加 `hideBackground`（容器透明 + 列表内衬归零），tools 同时按原版补齐三处缺口——`section` 段内间距 6px 对 `space-y-3` 的 12px、分类标题行高 28px、空态正文 14px/20px、分类图标 20px、承载器顶部 20px 对原版 `py-4` 的 16px；teams 按原版把「新建团队」搬到页头右侧（承载器复用既有 `TeamDialog`，屏内新增 `hideActionRow` 槽），空态补虚线框 + 32px 用户图标。teams 1.23% → 0.52%、tools 1.26% → 0.62%。
- tools 排查中发现一处漏改：list 分支的 `GlassPage` 是旧写法，导致容器仍铺 `surface.bg` 把白底压成灰（实测框内 245、框外 255）；补透明后底色恢复纯白。
- 59 个静态收编页全量体检（Playwright 逐页访问，判据为 HTTP ≥400、错误边界文案、白屏）：全部 200、无错误边界、无白屏；另 8 个动态段页（`/ai-world/[id]`、`/ai-world/edit/[id]`、`/edu/edu-management/grades/trend/[studentId]`、`/help/[slug]`、`/knowledge-base/[id]`、`/learn/[id]/homework`、`/lecturers/[id]`、`/news/category/[id]`）需真实对象 id 才能直访，未纳入直访体检。67 = 59 + 8，与登记表 adopted 数一致。

<!-- delivered: d5f4cf120 -->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
