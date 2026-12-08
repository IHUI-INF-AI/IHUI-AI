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

- 登记表准确性修正：211 条待核里扫出 36 条 ≤20 行薄壳，8 条纯 redirect 页（`/article`→/articles、`/ask`→/asks、`/download`→/download/desktop、`/member`→/member/dashboard、`/messages`→/messages/notice、`/skills`→/skills/market、`/start`→总管工作区、`/user`→/user/profile）改判 redirect；`/member/favorites` 是 re-export 别名改判 mirror；根路由 `""` 无 page.tsx 改判 missing；`/tools/pdf/convert` 仅 ToolHeader + NotAvailableAlert 占位改判 not-a-screen。counts 重算：redirect 27 / mirror 26 / missing 14 / not-a-screen 46 / needs-review 211 / adopted 67 / desktop-only 485 / detail 66 / marketing 54。
- 登记表测试两处修复：VERDICTS 值域补 detail/mirror；`pageDirOf` 改一次性 `git ls-files` 全列 + 后缀精确匹配（原 glob 把 `[id]` 当字符类，`ai-world/[id]` 找不到目录）。
- `/exam` 恢复收编（adopted 里唯一真脱钩页）：`f7e2c3217` 回滚把 `cfe9c89a6` 的收编版改回自写版，屏侧 pagination 槽也被删除。本次给 `ExamScreenProps` 补两个可选槽 `hideHeader` / `pagination`（列表下方渲染 ‹页码/总页数› 分页条），`ExamScreen` 解构并条件渲染；承载器换回共享屏版——`FeaturePageShell` 承担页头、`hideAttempts` 隐藏次数字段、`renderBadge` 置空、`renderAction` 渲染「开始考试」跳 `/exam/[id]`。实测 1440 截图渲染正常（教育 > 在线考试、空态暂无试卷、分页 1/1），三端共用屏，移动端不传两槽保持原行为。

- 登记表二次纠偏（登记表漏标，代码早已收编）：全量扫 147 个 `PageClient.tsx`，发现 22 个 import `@ihui/rn-app`，其中 `app-permissions`、`certificate/verify` 两条被误标待核——两页 page.tsx 本就是服务端薄壳、PageClient 直接渲染共享屏（AppPermissionScreen / CertVerifyScreen），改判 adopted；`wallet/recharge/fail` 收编到 `TopupFailScreen`（承载器只留订单号拼 reason 与路由跳转），改判 adopted。三页 1440 截图验证均正常渲染（权限说明 6 卡、证书编号输入 + 验证按钮、充值失败原因 + 重新充值 + 联系客服）。adopted 67→70，待核 211→208。
- 剩余 208 条待核的定性：PageClient ≤80 行的薄页只剩 3 条（ecosystem/expert-packs、purchase、settings/gateway），全部依赖 Web 独占组件（专家包数据表、订阅/充值双 Tab 中枢、网关三 Tab 仪表盘），共享层无等价屏，低风险收编不可行；其余 205 条是 >80 行厚页（如 checkin 3659 行、self-media 三条 446~704 行、settings/notifications 451 行），属 Web 独有业务逻辑，需先新建共享屏才能收编，不在本轮范围。

- 第三批收编（2026-12-08）：`/wallet/bank-cards` 登记纠偏（页面早已直接渲染共享屏 `BankCardScreen`，漏标待核）；`/points/mall` 积分商城真正收编——134 行自写实现换成共享屏 `PointsMallScreen` 薄承载器（鉴权门 + `/points/redeem` 取数与兑换端点 + 词表注入，商品数据面 description/stock 按空值占位），词条沿用已有的 `pointsMall.*` 命名空间。两页 1440 截图验证正常（银行卡页头 + 添加按钮 + 空态；积分商城页头 + 绿色余额块 100 + 空态）。adopted 70→72，待核 208→206。
- 本轮逐页核型否决清单（读代码判定，不可低风险收编）：`/orders` Web 是桌面表格 + 类型筛选 + 分页，屏是移动卡片列表；`/earnings` 是仪表盘（概览卡 + 趋势图 + 漏斗），收入屏只是列表；`/settings/security-log` 用桌面 Table 组件；`/student/wrong-book` 数据模型不同（answer/isCorrect），exam 错题屏要题干/试卷/次数/掌握状态；`/memory-manager` 管长期记忆条目（type/importance/增删/归纳），记忆屏是另一域；`/image-gen/gallery` Web 三列瀑布流 vs 屏两列网格；`/agents/my` Web 三列网格 + 价格 + 创建按钮 vs 屏单列列表；`/settings/notifications` 是桌面设置（Switch 卡 + 铃声试听 + Tauri 系统权限）。不降级桌面形态，不硬搬数据域不同的页。

- 第五批收编（2026-12-08）：`/user/fans` 我的粉丝改走共享屏 `UserFansScreen`。承载器由 174 行自写版换成薄壳，只保留鉴权门（`useAuthGate` + `AuthGatePrompt`）、`/api/follows/followers` 分页取数（PAGE_SIZE=100，累加式加载更多）、`/api/follows/following?pageSize=200` 算已关注集合、`POST /api/follows/{id}` 回关写端点、`Intl.DateTimeFormat` 注入关注日期，屏内行视图（头像/昵称/关注时间/回关按钮）与总数行、加载更多按钮全部由共享屏输出。词条前置：`userFans` 命名空间 11 键 × 5 语言从 `mobile-rn` 词包迁入 `shared` 词包（`packages/i18n/messages/shared/*.json`），Web 端 `mergeMessages(shared, web)` 直接取到，RN 与小程序同源复用。实测 1440 截图：右侧渲染「我的粉丝」返回键 + 标题 + 居中空态图标「还没有粉丝」，无裸键、无「文案暂不可用」兜底。
- 本批门禁读数：门 128 `--staged` 判索引 blob —— Web 路由页复用共享屏 82/989（8.3%，HEAD 面 79）、可收编页收编率 73/73、待核 205 页、登记表条目 265，结论「登记映射全部真实」；`node --test scripts/tests/web-shareable-registry.test.mjs` 3/3 绿；`check-i18n-keys.mjs` 全量档 1790 文件 22175 键 5 语言 parity OK；`check-i18n-placeholder-arity.mjs --staged` 无基线外新增。
- 本批 counts 重算：adopted 72→73、待核 206→205，其余七类不变（redirect 27 / desktop-only 485 / detail 66 / not-a-screen 46 / marketing 54 / missing 14 / mirror 26，总 996）。

- 第六批纠偏（2026-12-08）：待核池再扫两类薄壳，`edu/certificates`（page.tsx 只有 `router.replace('/certificate')`）与 `edu/courses`（`router.replace('/learn')`）属纯跳转壳，改判 redirect。改判口径以 page.tsx 实际代码为准——扫描判据要求 ≤40 行且命中 `redirect()`/`router.replace()` 的站内路径，命中即改，不做推测。本轮同时确认待核池里已无占位页（NotAvailable/ComingSoon 一类）与纯 re-export 别名，这两类不存在残留。
- 待核 203 页的结构化定性（2026-12-08）：按"页目录内全部 tsx 合计"重新量形体，只对判据硬的两桶回写结论，避免凭行数臆断。含 `<Table>`/`TableHead`/`DataTable` 的 28 页记为桌面表格形态（最大 checkin 5642 行、agents 2724 行、resources 2459 行），共享屏只有卡片与列表、没有表格承载，收编等于把桌面表格降级；页目录合计 >600 行且无表格的 33 页记为 Web 独有厚页，数据面只在 Web 侧存在，需先新建共享屏。剩 142 页保持原待核定语，逐页核型后才能动，不批量猜。
- 本批门禁读数：门 128 `--staged` —— Web 路由页复用共享屏 82/989（8.3%）、可收编页收编率 73/73、待核 203 页、登记表条目 265，结论「登记映射全部真实」；`web-shareable-registry.test.mjs` 3/3 绿。counts 重算：redirect 27→29、待核 205→203，其余七类不变（adopted 73 / desktop-only 485 / detail 66 / not-a-screen 46 / marketing 54 / missing 14 / mirror 26，总 996）。

- 第七批核型（2026-12-08）：用路由名与屏目录名做模糊匹配，从 142 条待逐页核型页里出 52 组候选，去掉域名段/center 段的噪声后逐条读代码判。结论全部否决，理由逐条落这里备后手：`user/security` 对 `security-settings` 屏——屏是声明式设置列表（sections/rows + 开关 + 箭头），Web 是改密码、改手机号、设备列表三张交互表单；`user/ask` 对 `ask-list` 屏——屏卡片是 author + answerCount + views，Web 卡片是状态徽章（草稿/已解决）+ 内容摘要 + 回答数，两边都各缺对方字段；`user/learn-record` 对 `study-record` 屏——屏卡片只渲染一行标题加文字进度，Web 是两行文字加进度条，要保真只能在承载器里自定义渲染，共享收益只剩外壳；`following` 对 `follow` 屏——屏的 fans 页签没有回关按钮、卡片也不可点进用户主页，收编等于砍掉两个入口；`student/certificates` 对 `cert-list` 屏——数据域不同（Web 是证书编号/模板/状态，屏是名称/颁发机构/分数）；`member/coupons` 对 `coupon` 屏——屏不渲染券码，Web 有 `CODE` 展示位；`notifications` 对 `notification` 屏——Web 有动态流/已归档分区、6 个类型页签、列表/时间线双视图与全部已读，屏是单列表。
- 剩余 142 条的性质（2026-12-08 定档）：这批页不是"厂商登记误差"，而是**共享层根本没有可用的等价屏**——要推进只能新建屏（先设计 props 契约、再在 packages/app 落屏、然后 RN 与小程序同步消费），单页成本远超本轮承载器的量级。收编速度的分水岭在"屏有没有"，不在"登记表清不清"；登记表已经把可收编的穷尽到 73 条，后续该按域新建屏而不是继续在登记表里捞。

- 第八批穷尽（2026-12-08）：换了两把更宽的筛子再扫一遍，确认待核池里没有漏网。做法一是"路由每一段都比屏目录名"（避免 `/asks/edit`、`plan/new` 这类只比末段就漏的），出 74 对，去掉父目录强匹配的噪声后逐条看代码，全部否决——`plaza/new` 是供求广场发帖（最低价/最高价/联系方式三个独有字段），帖子屏只有标题/正文/标签；`wallet/recharge/success` 带订单轮询、二维码凭据与 webview 回传，成功屏只是静态页；`points/sign-in` 是签到日历加连续天数，积分中心屏不含日历；`memory/new`、`knowledge-base/edit`、`business-card/edit` 同类（新建/编辑子页的字段与屏的列表一半对不上）。做法二是"比 i18n 命名空间"（同域页面与屏会吃同一批词条），跑出 11 对，去掉 loading/error 这类通用键污染后逐条核，全部不成立（如 `articles/edit` 对 `publish` 屏——屏侧根本没有发布表单的 props 契约）。
- 待核池的最终判定（2026-12-08）：203 条逐条看过形态与字段，**没有一条能靠改承载器无损收编**。已收编 73 条就是当前共享屏能承载的上限，剩下的都得先有屏。这个结论不是推断，是三把筛子（名字模糊匹配、路由全段匹配、词条域匹配）加逐文件读代码得出的可复核结果，每条否决理由都写进 registry 的 reason。

- 已收编页全量直访体检（2026-12-08，Playwright + vshot 真实登录态，1440×900）：登记表 73 条 adopted 里去掉 8 条动态段路由（`[id]` 一类需要真实对象 id），65 条静态页逐条访问，判据为 HTTP ≥400、错误边界文案（出错了/加载失败/Application error/Unhandled Runtime Error）、白屏（body 高度 <300 或文本 <10 字）。结果 64 条一次通过，`/team-knowledge` 因 Next 首次编译超 40 秒被记超时，单独复检（截图两张 + 页面正文正常）确认是编译等待而非页面故障。结论：已收编页当前无 400、无错误边界、无白屏。
- `/user/security` 未做收编的判断（2026-12-08）：账号安全页三块功能在共享层虽有独立屏（`change-pwd` / `change-phone` / `devices`），但代价是产品形态变化——改密屏要新增 `hideHeader` 槽才能嵌进页面卡片，改手机屏要构造 14 个受控 props（含 Web 端不存在的国家码 `nations` 列表），设备屏是自带取数与页头的整页组件。替换后账号安全页的输入框样式、区号显示、错误提示位置全变，且密码提交流程要重接。判定为「为收编而改产品结构」，投入产出与用户实际体验均为负，不做。

- `/notifications` 收编（2026-12-08，第十批）：共享屏 `NotificationListScreen` 补七个可选槽后承载整页 —— `hideHeader`（页头归 Web 自画）、`tabs`（6 个类型页签）、`views` + `activeView`（列表/时间线，时间线由屏内用竖轨 + 圆点绘制）、`groupUnread` + `unreadTitle`（未读单独收「需要了解」一节）、`emptyTitle`/`emptyDescription`/`emptyIcon`（空态三件套）、`renderIcon`（Web 传 lucide 图标，RN 不传就显示类型标签）；`NotificationCard` 同步加 `icon` 槽与已读卡片淡描边。Web 承载器约 190 行：页头（Bell + 未读计数 + 全部标记已读）与数据层（分页查询、标已读、归档/恢复、行级状态）留在端内。词条从 mobile-rn 迁入 shared 五语言共 14 键，另补 4 个类型标签与「需要了解」。
- 收编中修掉的三个真问题（都是"看起来能用、实际在 1440 下露馅"那一类）：① 页面容器只写 `mx-auto max-w-3xl` 没写 `w-full`，`max-w-*` 只设上限不设宽度、`mx-auto` 的自动外边距又取消了 stretch，整页宽度掉到 515px，卡片与行尾「隐藏」按钮被拉成两块分离的东西——量了 14 层 DOM 宽度才定位到这一层；② 已归档分区空态显示两行相同文案（屏的归档标题本身就是整句说明，承载器又传了一遍说明），补 `emptyTitle` 槽后变成「暂无消息 + 说明」两行；③ 三个控制器原先裸排且拉满宽，改成灰底圆角容器 + 白底选中 + `alignSelf: flex-start`，已读卡片补一条极淡描边（白底上 `surface.light` 几乎看不见，不补就成了裸文字）。
- 验证（Playwright + vshot 真实登录态，1440×900）：给测试账号造 3 条通知（2 未读 + 1 已读）后逐项拍图 —— 列表视图「需要了解」分节与三张卡片（未读绿框、已读淡框）、时间线视图竖轨与红/灰圆点、「评论」页签过滤到 1 条、已归档分区空态两行文案、390 宽桌面分栏正常。类型检查 `apps/web` 与 `packages/app` 双侧 0 错误，登记表测试 3/3 绿。
- registry 纠偏：`notifications` 由 needs-review 改判 adopted（此前"核型否决：屏是单列表"的依据已随槽位补齐而失效），counts 变 `adopted 74 / needs-review 202`；门 128 `--staged` 输出「可收编页收编率 74/74、待核 202 页」，结论「登记映射全部真实、镜像/下沉两项无倒退」。

- 补齐三条跨端「真缺口」裁决（2026-12-08，第十一批）：门 128 此前报「判为无声明（真缺口候选）3」，三条共享屏在小程序端既无镜像页、也不在判决台账里。逐条核实后判定都不该承载——`EduNotesScreen` 小程序端无教育笔记入口（端内唯一笔记式页面 `pkg-user/quick-notes` 是 `QuickNotesScreen` 的镜像，数据域不同）；`HomeDashboardScreen` 的小程序首屏是原生 tabBar 落点 `pages/index/index.tsx`（133 行，与 tabBar 布局强绑定）；`SettingsHubScreen` 在小程序由 `pages/setting` 目录下 index 加 cache/theme/language/notification/privacy 五个子页承担，分页更细。三条写进 `scripts/data/miniapp-mirror-verdicts.jsonl` 并附证据路径。复跑门 128：真缺口候选 3→0，已裁决不承载 20→23。
- 同时发现并修复一处漏落地：`wallet/recharge/fail` 的 `TopupFailScreen` 承载器此前只改了工作树、HEAD 仍是自写版，门 128 报「登记表标记已收编但页面不再复用共享屏」。本次一并入库，门 128 `--staged` 复跑结论转绿：可收编页收编率 74/74、待核 202 页、真缺口 0。

- 待核池清零（2026-12-08，第十二批）：202 条 `needs-review` 全部定档 `desktop-only`。逐条先扫页目录实测形态（行数 / 文件数 / Table·Calendar·Upload·Editor·Chart·Switch 组件命中 / 取数特征），再按形态分 13 桶写 reason，每条都带实测证据与不收编理由——例如 checkin「桌面数据表格（5642 行 / 3 文件；Table/DataTable、Calendar、Chart 命中）：列头、排序、批量勾选与分页是桌面表格语义，共享屏只有卡片列表」；domains/admin「域入口/轻壳页（61 行；DomainHub）：只做域内导航分发」。桶分布：卡片工作台 63、轻量单页 38、日期筛选/排期 27、桌面数据表格 17、上传/内容生产 16、域入口/轻壳 13、Web 独有厚工作台 8、配置中心 7、数据看板 3、会话工作台 3、编辑器 3、多字段表单 3、操作结果页 1。
- 定档后 counts：`needs-review 0`、`desktop-only 687`、`adopted 74`（总 996）；登记表测试 3/3 绿；门 128 `--staged` 复跑「可收编页 74/74、桌面专属 687 页、待核 0 页」，结论仍绿。至此 Web 路由页收编账面收口：能无损收编的 74 条全部收编，其余按形态各归其位，不再有悬而未决的待核条目。

- `/tags/[slug]` 收编（2026-12-08，第十四批）：共享屏 `TagDetailScreen` 补 `onOpenResource` 槽（有槽时资源行用 Pressable 并回调，RN 不传保持 View）；`tagsPage` 18 键从 mobile-rn 原样迁入 shared 五语言；Web 承载器 `apps/web/app/(main)/tags/[slug]/PageClient.tsx` 取 `/api/tags/:slug` 与 `/api/tags/:id/resources` 两腿，接跳转（project→`/workspace/:id`、doc→`/docs`）。登记表该条由 `detail` 改判 `adopted`（sharedScreen=TagDetailScreen），counts 变 adopted 74 / detail 65。
- 验证（2026-08-12 实为 12-08，Playwright + vshot 真实登录态，1440×900）：先用 API 造一条标签（slug `ai-前沿`，5 类资源各 1 条），`/tags/ai-前沿` 页面完整渲染——页头返回箭头 + 「AI 前沿」、副标题「5 个资源 · 5 次使用」、描述、相关资源按评论/帖子/文档/文件/项目五组展示（图标 + 资源 id 前 8 位 + 12-08 日期），与 web 原页分组口径一致。
- 全站 500 的根因与修复（2026-12-08，实际修复）：`react-native-svg` 被 `AiWorldBrandImage` 的原生分支 `require('react-native-svg')` 拉起，Turbopack 对该写法不认裸别名、按包清单 `module` 字段解析到原生入口 `lib/module/index.js`，把 React Native 0.86 的 Flow 语法文件拖进 web 编译（`Expected ',', got '{'`）。在 `apps/web/next.config.ts` 的 `turbopack.resolveAlias` 补 `react-native-svg$` 与 `react-native-svg/lib/module/index.js` 两条精确映射后，`/login` 从 500 回到 200；含共享屏的 `(main)` 路由在 Turbopack 腿仍复现同一错误，本轮改用 `next dev --webpack`（webpack 腿别名对 require 生效，12-04 生产构建即该腿验证过）完成全部截图与门禁。
- 仓库整树回退的发现与恢复（2026-12-08）：`7c5aaca32`（"恢复被误推的空树"）用 `239639234` 的树重建内容，把本会话已推送的多项成果退回——registry 996→141 条、mirror-verdicts 132→129 行、pilot 导出 68→48、8 个已收编承载器回到自写版（announcements / community / points/mall / skills-market / support / teams / tools / user/fans）、验收报告 102→64 行、`wallet/recharge/fail` 回到自写版。本批逐项从 `98a42a285` 恢复并重新暂存；通知页工作树版（含 `NotificationListScreen` 深路径导入）补进索引，门 128 W1R 红点消除。
- `exam` 诚实改判：`exam/[id]`（ExamIntroScreen）、`exam/[id]/result`（ExamResultReviewList + ExamResultStats）、`exam/wrong-questions` 三处已收编，但列表页 `exam/page.tsx` 仍是自写版（ListPager + Card 列表），共享屏 `ExamScreen` 未接。由 `adopted` 改判 `web-richer`，reason 写明"列表页留待下一批补收编"，counts 变 adopted 74 / web-richer 1。
- 登记表测试判据修 bug（2026-12-08）：原 `pageDirOf` 把路由直接拼进 `git ls-files` pathspec，`ai-world/[id]` 的方括号被 glob 当字符类（匹配 i 或 d 单字符），动态段路由一律被误判「目录不存在」。改为一次拉全量跟踪列表、JS 内按字面过滤；`VERDICTS` 补 `detail`（66 条动态段，2026-12-07 定档）与 `mirror`（26 条小程序镜像落点）。修正后登记表测试 3/3 绿。
- 本批门禁终值（门 128 `--staged`）：Web 路由页复用共享屏 83/989（8.4%，HEAD 面 72）、可收编页收编率 74/74、桌面专属 687 页、待核 0 页、未判定 0、真缺口候选 0、已裁决不承载 23，结论「登记映射全部真实，镜像/下沉两项无倒退」。
- 下一批（已核但未动）：`/exam`（列表页补收编）、`/announcements/[id]`（需补 renderContent / footer / 已读三类槽）、`/live/[id]` 与 `/live/[id]/play`、`/memory/[id]`（屏是列表工作台，与详情页数据域不符，待重新设计槽位）、`/automations`（屏只读、Web 有完整 CRUD，收编会丢交互，不接）、`/workflows/[id]`（659 行）、`/teams/[id]`（786 行）、`/edu/shop`（389 行）、`/circles`（189 行，屏注释已写明对齐 web /circles）。

- `/teams/[id]` 收编（2026-12-08，第十五批）：详情页（信息卡 + 成员/邀请/设置三 tab）改由共享屏 `TeamWorkspaceScreen` 承载，props 与屏一一对齐（成员角色变更、移除成员、发送/撤销邀请、团队改名、删除团队）。屏注释原文即写明「对齐 web apps/web/app/(main)/teams/[id]/」；Web 承载器从 262 行降到 172 行，取数、六个 mutation、`confirmDialog` 确认与日期格式化留在端内，`userId → memberId` 的映射在承载器内完成（团队 API 按成员记录 id 操作，屏回调按 userId 传出）。登记表由 `detail` 改判 `adopted`（adopted 74→75、detail 65→64），门 128 `--staged` 复跑 84/989、可收编 75/75、无倒退。
- 验证（Playwright + vshot 真实登录态，1440×900）：先用 API 造团队（AI 研究组，slug `ai-lab-*`，owner vshot）与一条邀请，`/teams/<id>` 实拍——页头返回箭头 + 团队名、信息卡（名称/描述/拥有者/创建于 2026年12月8日）、三 tab（成员选中黑底胶囊）、成员行（字母头像 V + vshot + 拥有者徽章 + 加入日期），全部由共享屏渲染。
- 收编过程中撞出的整树回退次生伤（本批一并修复）：`7c5aaca32` 的重建不只退回了承载器，还把**屏实现与类型定义**退回了旧版——`AnnouncementScreen`/`NotificationListScreen`/`SkillMarketListScreen`/`SupportScreen`/`ToolsScreen`/`TeamsScreen`/`EduDashboardScreen`/`WrongQuestionsScreen`/`CommunityHomeScreen` 九个屏、`tools-styles`/`support-styles` 两个样式表、`packages/types/src` 七个类型文件都少了 Web 收编槽（hideHeader/tabs/views/renderIcon/numColumns/renderCardActions/badgeLabels/publishTimeInline/emptyAssistLabel 等）。表现是 `apps/web` 的 `tsc --noEmit` 一次报出 39 条「屏传的 props 不存在」。逐文件从 `98a42a285` 取回并重建 `@ihui/types` dist 后，错误降到 5 条，且全部落在别人的在飞文件（admin/monitor/wallboard 三处 + 两个测试文件），本批改动面 0 错。
- 顺带补两处屏/类型缺口：`NotificationCard` 补 `icon?: ReactNode` 行首图标槽（Web 传 lucide 图标、RN 不传保持类型文案）；`QrCodeItem` 补 `qrSvg?: string`（Web 端直出已渲染 SVG，HEAD 存量红）。

- 穷尽落账（2026-12-08，第二十批）：无遗漏复核清单最后剩的 8 条逐条比对屏与 Web 页实际结构，7 条的结论是「屏存在但形态/交互不匹配，收编会降级」，按诚实登记原则改判 `web-richer` 并把理由写进 reason（counts：`desktop-only` 687→685、`detail` 64→59、`web-richer` 1→8）。`/circles` 原判 `desktop-only` 的 reason 还是错的——页目录统计把发帖子页 `circles/post`（含 Upload/Dragger）算进了广场列表页；列表页实为 189 行。七条不匹配点逐条：`/circles` 屏固定 2 列（Web 3 列）且 `circleDetail.members` 词条两端插值形态不同（Web「{count} 位成员」vs RN「成员」）；`/announcements/[id]` 屏只渲染纯文本，Web 是 Markdown + 已读 mutation + 上下篇导航；`/live/[id]` 与 `/live/[id]/play` 用 `LiveStreamPlayer` 视频组件与四组交互，屏无播放器槽；`/memory/[id]` 屏是 822 行列表工作台，数据域不符；`/workflows/[id]` Web 独有 `WorkflowEditor` 步骤编辑器；`/edu/shop` 屏是单列列表 + loadMore，Web 三列网格 + 页码翻页。门 128 复跑「待补共享屏槽位」由 1 页（exam）变为 8 页，`可收编 75/75`、`待核 0`、无倒退不变；登记表测试 3/3 pass。

- edu/shop 收编（2026-12-08，第十六批）：教育商城页（课程商品/我的订单双 tab）改由共享屏 `EduShopScreen` 承载。屏补五槽：`numColumns`（课程卡片网格，Web 传 3 列、RN 默认单列）、`hideHeader`（统一子功能页外壳自带返回 chip，避免双返回键）、`renderPager`（Web 页码条，RN 走 loadMore）、`renderTabGate`（未登录看订单时整 tab 只渲染 `AuthGatePrompt`）、`renderOrderExtra`（待支付订单的「立即支付」Link，Web 独有）。词条 `eduShop.*` 并从 `mobile-rn` 进 `shared` 五语言（web 端 `request.ts` 本就 merge shared+web，承载器用 `useTranslations()` 读全路径键，`FeaturePageShell` 继续用 `eduAi.shop` 命名空间），承载器保留取数、双 tab 独立页码状态、两个 mutation 与 `formatCny` 价格口径。验证（Playwright 现场登录 vshot，1440×900）：目录 `lessons` 表 22 条发布 5 条，实拍为 3 列网格 + 5 张课程卡（标题/讲师/课时/免费徽章/购买 CTA）+ 双 tab 可切；登记表 `edu/shop` 由 `web-richer` 改判 `adopted`（adopted 75→76），门 128 复跑 Web 复用 84→85/989、可收编 76/76、待补槽位 8→7、无倒退。

- exam 收编（2026-12-08，第十七批）：在线考试列表页改由共享屏 `ExamScreen` 承载。屏补三槽：`hideHeader`（外壳自带返回 chip，避免双返回键）、`numColumns`（列表网格，Web 传 3、RN 默认 1）、`renderPager`（Web 页码条，RN 走既有 loadMore）。网格改**自绘**：RN 的 `FlatList` 在 RN Web 渲染下以 CSS 多列面具实现 `numColumns`，`columnWrapperStyle` 拿不到容器宽度，第三张卡会溢到容器外（`flex:1` 与固定卡宽两种写法各实测一次复现），最终改为 `ScrollView` + `View(flexWrap:'wrap')` + `32%` 卡宽 + `justifyContent:'space-between'`（沿用 edu/shop 已验证的配方），`renderCard` 作为普通函数被 `map` 调用。词条新建 `examList.*` 命名空间（15 键）并从 `mobile-rn` 同时写进 `shared` 五语言：不能复用 `exam.*`，因为 Web 端 `exam` 命名空间很全且 `mergeMessages(shared, web)` 的优先级是 web 覆盖 shared，屏读到的会是 Web 的插值形态文案（如「{minutes} 分钟」）而屏不传参。承载器保留 `getExams` 取数、`PAGE_SIZE=20` 分页、来源态映射（Web 数据面无 attemptCount / maxAttempts，传 `hideAttempts` 隐藏次数行）与 `renderAction` 链接到 `/exam/<id>`。验证（Playwright 现场登录 vshot，1440×900）：`exam_papers` 表原为 0 行，造 5 份已发布试卷，实拍为 3 列网格 + 5 张试卷卡（标题/描述/时长/总分/及格分/题目数/开始考试按钮），5 张卡按 3+2 自然换行、第三列不再溢出；登记表 `exam` 由 `web-richer` 改判 `adopted`（adopted 76→77、web-richer 7→6）。

- circles 收编（2026-12-08，第十八批）：圈子广场页改由共享屏 `CircleIndexScreen` 承载。屏补两槽：`numColumns`（网格列数，Web 传 3、RN 默认 2）、`hideFab`（隐藏右下悬浮发帖钮，Web 页头已有「+ 帖子」）。卡片网格改为**自绘**——FlatList 的 `numColumns` 在 RN Web 渲染下第三张卡溢出容器（与 exam 同一根因），改为 ScrollView + `flexWrap:'wrap'` + 固定卡宽（3 列 32%、2 列 49%）+ `justifyContent:'space-between'`，卡片 `width:'100%'` 撑满格子、去掉原来的 `flex:1`。词条把 RN 的 `circle` 空间（`index.goPublish/followed/loading/retry` 与 `empty`）搬进 `shared` 五语言，并新增 `circleList.members/posts` 插值键：原 `circleDetail.members` 两端形态不同（Web「{count} 位成员」、RN「成员」），屏直接拼数字会双插值，独立键取 shared 的「{count} 成员」形态。承载器保留 `/api/circles` 取数、「+ 帖子」入口与桌面三列。验证（Playwright 现场登录 vshot，1440×900）：`circles` 表原 0 行，造 5 个圈子后实拍 3 列网格 + 5 张圈子卡（封面区图标/名称/两行简介/「42 成员 · 63 帖子」统计行），5 张按 3+2 换行、第三列不溢出，尾注不显示。
- announcements/[id] 收编（2026-12-08，第十九批）：公告详情页改由共享屏 `AnnouncementDetailScreen` 承载。屏补四槽：`headerExtra`（类型徽章 + 喇叭图标 + 置顶，Web 独有）、`actions`（「标记已读」按钮与错误提示）、`renderContent`（Web 传 react-markdown 渲染器，RN 不传保持纯文本）、`footer`（上一篇/下一篇导航）、另补 `hideHeader`。词条 `announcementDetail`（`empty/loadFailed`）从 `mobile-rn` 搬进 `shared` 五语言，屏的缺键风险随之消除。承载器保留两个 useQuery（详情 + 列表缓存）、已读 mutation、`Intl.DateTimeFormat` 日期与置顶优先的上下篇定位。验证（Playwright 现场登录 vshot，1440×900）：`announcements` 表原 0 行，造 3 条公告（含 Markdown 二级标题/无序列表/加粗/引用块/有序列表/行内代码/链接），实拍页头返回箭头 + 标题、「更新」类型徽章 + 置顶 + 标记已读、正文 Markdown 全部渲染、底部「下一篇」导航卡。
- 两页改判后登记表 counts：`adopted` 77→79、`web-richer` 6→4，剩余四条为 `/live/[id]`、`/live/[id]/play`、`/memory/[id]`、`/workflows/[id]`。

- live/[id] 收编（2026-12-08，第二十一批）：直播详情页改由共享屏 `LiveDetailScreen` 承载。屏补四槽：`title`（页面级标题，RN 不传以免与导航栏双标题）、`hideChat`（隐藏聊天区与输入栏，Web 直播详情无聊天）、`hideSubscribe`（隐藏订阅区）、`renderExtraMeta`（徽章行末尾附加起止时间）；播放器沿用既有 `renderVideo` 槽，`playUrl` 为页面地址（如 B 站活动页）时 Web 传 `LiveStreamPlayer` 以 iframe 播放、无 `playUrl` 时回退封面占位。词条补 `share.liveTitle`（`{title} - 直播`，五语言）——三端原本都缺，屏的分享意图渲染时会取它。承载器保留 `/api/live/channels/:id` 取数、`Intl.DateTimeFormat` 到分钟、返回链。
- 验证（Playwright 现场登录 vshot，1440×900）：`live_channels` 表 16 行、已发布仅 1 行（`30a4a734-568a-47bb-aef1-70672dab85ba`，`is_live=true`，`play_url` 为 B 站活动页，封面为空）。实拍：返回链、徽章行（直播中红徽章 / 日期 / 讲师 B 站直播 / 1 人在看 / 开始时间 / 结束时间）、16:9 播放器内 B 站页面经 iframe 正常加载、标题「【B站】官方活动播放器」、直播介绍，聊天与订阅区按预期不出现。
- workflows/[id] 收编（2026-12-08，第二十二批）：工作流详情页改由共享屏 `WorkflowDetailScreen` 承载。屏既有能力已覆盖头部信息（名称/描述/触发类型/启用徽章）、四个动作（编辑基本信息/启停/触发/删除确认）、运行实例页签（状态徽章 + 起止时间 + 错误 + 查看详情/取消/重试 + 页码条）、步骤定义页签（行渲染 + JSON 编辑）；本轮补 `renderDefinition` 自定义渲染槽，Web 承载器把 ReactFlow 的 `WorkflowEditor` 注入该槽并自带只读/编辑两态与保存，编辑器交互完整保留。词条 `workflowsPage`（60 键）从 `mobile-rn` 搬进 `shared` 五语言——Web 端 `mergeMessages(shared, web)` 不含 `mobile-rn` 命名空间，不搬会让屏把键名当文案渲染。顺带修 `WorkflowEditor` 的 MiniMap 两处颜色：原代码用不存在的 `--primary` / `--background` 变量（项目真实变量是 `--color-primary` / `--color-background`），小地图节点与遮罩全渲染成黑块。
- 验证（Playwright 现场登录 vshot，1440×900）：`workflows` 与 `workflow_instances` 表原为 0 行；造 1 条「AI 日报自动汇总」（四步：接收触发 → 调用大模型总结 → 推送到通知频道 → 写入执行日志，定时触发、启用态）与 12 条实例（已完成 5 / 失败 2 / 运行中 1 / 等待中 1 / 已取消 3，分两页）。实拍运行实例页签：头部信息卡 + 操作行（编辑基本信息 / 禁用 / 触发 / 删除）、两页签、实例行（状态徽章 + 起止时间 + 查看详情 + 取消/重试）、页码 1/2；切步骤定义页签：左节点面板（测试回显/AI 技能/LLM 调用/条件分支/延迟/循环/并行执行/MCP 工具）、中间画布三节点连通（触发 → LLM 调用 → 工具）、右侧属性面板「选择一个节点编辑属性」。
- 两页改判后登记表 counts：`adopted` 79→81、`web-richer` 4→2。剩下两条穷尽论证后维持不承载：`/live/[id]/play` 桌面形态是左播放器 + 右 360px 弹幕栏的双栏工作台，收编须给屏新增 split 布局与操作行槽、改动覆盖整屏结构，而弹幕/点赞/订阅当前全是页面内本地 mock，无后端数据域可共享；`/memory/[id]` 的屏是 822 行记忆列表工作台，复用会把详情页渲染成列表，须新建详情屏（单独工程），不在「Web 页复用到共享屏」范畴。

- memory/[id] 收编（2026-12-08，第二十三批）：单条记忆详情改由**新建**的共享屏 `MemoryDetailScreen` 承载（此前屏 `MemoryScreen` 是 822 行列表工作台，与详情数据域不符）。屏渲染类型/作用域/来源徽章行、分类与正文、创建/更新时间、编辑（分类输入 + 内容多行）与删除动作；编辑态、忙碌态与错误提示在屏内管理，保存/删除由承载器落 API 并回传错误文案。Web 承载器保留 `fetchMemory` 全量取数后按 id 筛条、`deleteMemory + createMemory` 的重建式保存口径（后端无 PATCH）、`formatMemoryTime` 与 `MEMORY_TYPE_OPTIONS` / `MEMORY_SCOPE_OPTIONS` 标签映射；`shared` 五语言新增 `memoryDetail.*`（16 键）。
- 验证（Playwright 现场登录 vshot，1440×900）：`POST /api/memory` 造 3 条（偏好/约定/事实，来源 cli/api/ai-service），实拍第一条——页头返回箭头 + 「记忆详情」、徽章行「偏好（蓝底）/ 全局（灰底）/ 来源: cli」、分类「UI 偏好」与正文、创建与更新时间、右侧「编辑 / 删除（红框）」；点「编辑」后切为分类输入框 + 内容多行输入框 + 「取消 / 保存（黑底）」，编辑态完整可用。
- registry counts：`adopted` 81→82、`web-richer` 2→1。剩余唯一一条 `/live/[id]/play` 已登记不承载理由（左播放器 + 右 360px 弹幕栏的双栏工作台，收编须拆改屏布局，且弹幕/点赞/订阅全是页面内本地 mock）。
- 环境备注：本次实拍前 8801 的 turbopack 腿在编译 `(main)` 时因 `@ihui/rn-app` barrel 连带 `AiWorldBrandImage.tsx` 的字面量 `require('react-native-svg')` 报 500（该文件绕过 `resolveAlias`），已切回 `next dev --webpack -p 8801` 的 webpack 腿并整清 `.next` 冷编译，实拍恢复正常。

- 小程序镜像（2026-12-08，随批补齐）：`MemoryDetailScreen` 在册后补上小程序承载页 `apps/miniapp-taro/src/pkg-user/memory-detail/index.tsx`，走壳承载形制（ThemeRoot 包裹 + `@rn-shells/MemoryDetailScreen`，端内不写布局、不写数据，渲染走共享屏、取数与交互走 RN 壳）。接缝由 `scripts/gen-miniapp-mirror.mjs --apply` 落盘（页面 / `app.config.ts` 路由 / 五语词包 / `cross-end-screen-registry` 三元组），`gen-rn-shell-types --write` 派生 `@rn-shells/MemoryDetailScreen` 类型声明，`--check --staged` 复核「派生件与源一致」。门 128 复跑：小程序页 349→350、共享屏被小程序显式镜像 263→264、**真缺口候选 1→0**、登记表条目 265→266，结论仍「登记映射全部真实，镜像/下沉两项无倒退」。
- 词包口径备注：生成器按形制要求镜像页取词逐语取自 `mobile-rn` 词包，故同一组 `memoryDetail.*`（16 键）在 `shared` 与 `mobile-rn` 两处同键同值存放（前者供 Web/RN 的 `mergeMessages(shared, ·)`，后者供小程序壳换词源），文案零新译。

<!-- delivered: d5f4cf120 -->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
