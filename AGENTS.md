<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
# AGENTS.md — IHUI-AI 项目 Agent 指南
## 0a. 全部铁律速查(8KB 预算必读,细则见正文,冲突以正文为准)
> 2026-12-08 立:全文约 100KB,`project_doc_max_bytes=8000` 的模型只读得到开头,§14-§18
> 落在预算外。本表把全部硬约束压进预算;每条一句话,细节回正文。
- 0 以人为本、重交付结果:先问谁在用/要办成什么;交付不了真结果 = 没有;卖结果不卖过程。
- 0.1 零付费:任何环节不花钱,只走免费额度/已有资源;付费门当场改零成本或标记未完成。
- 0.2 零付费模型只走 admin 账号池反代:本机 API `/v1` 按账号池选号。裸模型名(`glm-`/`claude-`/`gpt-`)和厂商前缀(`deepseek/`、`openai/`)会打到官方 key,不算用了账号池。`ai_relay_key_pool` 是平台 key 轮换,不是 admin 账号池。开发、评测、ai-service 把官方形态改写到本机 `/v1`，用内部短期票选运营号池；签不出票或账号池失败就停，禁止落到官方 key 或平台 key 池。请求带 `X-Ihui-Account-Pool-Only`，禁止再回打造成回环。已带 `workbuddy/`、`ihui/`、`ihui_relay/` 的句柄不再改写。
- 0.2a **WorkBuddy 号池重登只走插件授权(2026-12-30 李总定规)**:一账号只收**一次**手机短信验证码,直接跑 `node scripts/relay-account-pool.mjs --from workbuddy --plugin-login`(规范与排查见 `docs/WORKBUDDY_RELOGIN.md`);严禁抓网页控制台 Cookie(`session`/`session_2`/`_pre_auth_session`)当号池凭据(只能看控制台,调聊天恒 401,API 导入入口已硬拒收);严禁为了重登先登网页控制台浪费一次验证码。
- 0.3 **禁止重复开发/统一唯一组件铁律(2026-12-22 李总定规,2026-12-24 扩展,最高优先级之一)**:动手前先全仓检索已有实现/组件/动作/接口/命令/共享层/单一真相源;项目已有的功能一律复用或原地扩展,严禁另起第二套、换名重写、复制粘贴改造或重复入口;组件/样式/共用代码必须统一且唯一,严禁重复冗余;现有不足时先沉淀 shared/设计令牌单一真相源,再让 Web/RN 各自原生接入;动效高亮按语义区分,仅余额/充值/奖励金额等涉钱场景允许金色扫光,默认不扫金;交付必须点名复用了哪些现有实现与新增单一来源,发现重复立即收敛返工。
- 1 数字现读:计数/门号/用例都重跑脚本取现值,不引用登记读数。
- 2 恒红门:与本次提交无关的红门只 warn/棘轮,升 blocking 前置 = 存量归零。
- 3 没判≠判过:取不到输入 exit 2 显式未判定;0 候选不记绿。
- 4 取材面:全量判 HEAD blob,staged 判索引 blob,worktree 仅人工。
- 5 棘轮锚点 = 该文件 HEAD 自身违规数,只拦本次新增。
- 6 单一真相源:同类判据全仓一份,测试 import 源脚本。
- 6.1 办公单一真相源:全项目一条 FileViewerDialog→UniversalFilePreview→FilePreview;判型/能力表只认 lib/file-preview-kind;禁在线 Office/第二套 PDF/CSV 预览回潮。
- 6.2 按压容器单节点单 style:PressScale 唯一形态是 AnimatedPressable 同节点(唯一 style),禁 containerStyle/外层布局包裹;宫格图标+文字必须同容器 alignItems:center+gap,禁靠 Text textAlign 掩盖图标偏斜;守门 R48。
- 6.5 **Web 原生渲染红线(2026-12-20 李总定规,最高优先级之一)**:Web 页面必须以 `@ihui/ui-react` / Web 原生组件渲染,严禁 import `@ihui/rn-app` / `@ihui/ui-native` / `react-native` / `react-native-web` 经 react-native-web 转出 RN 共享屏(会导致 Web 页出现 RN 移动端样式,钱包页已因此翻车);RN 端继续用共享屏 + 原生壳,跨端只共享类型、逻辑、API、hooks、i18n,不共享 RN 视图层。新增即红(Esc 变量 `HUSKY_SKIP_WEB_NATIVE_SCREEN_POLICY=1`),存量债务见 `scripts/data/web-native-screen-debt.json` 只减不增,迁移后运行 `node scripts/check-web-native-screen-policy.mjs --worktree --update-baseline` 缩表;守门 `scripts/check-web-native-screen-policy.mjs` + ESLint `no-restricted-imports` + 提交钩子;`check-cross-end-screen-coverage` W1/W1R 已改信息性,不再阻止 Web 迁原生。
- 6.6 **官网营销页视觉语言红线(2026-12-21 李总定规,最高优先级之一)**:`apps/web/src/components/marketing/**`、`apps/web/app/(marketing)/**`、`apps/web/app/en/**`、`apps/web/app/(main)/en/**` 与 `apps/web/app/(main)/enterprise/**` 只许沿用项目既有语义令牌与品牌黑白语言,禁止自创彩色渐变/极光/光晕/渐变文字/名色调色板/任意色值;「继续优化美化」不等于自由创作授权,改变官网视觉风格方向必须先向李总说明方案并获明确同意,改完用真实页面截图请李总确认。守门 `scripts/check-marketing-visual-language.mjs --staged` 直接判红且无跳过变量,已硬接 `pre-commit-hook.js`、`land-file.mjs`(`--no-guard` 也绕不过)、`object-space-land.mjs` 与推送中继接收端(`push-gate-check.mjs`);HEAD 全量按 `scripts/data/marketing-visual-language-baseline.json` 只减不增,存量下降跑 `--update-baseline` 缩表。
- 6.7 **跨端同批交付红线(2026-12-21 李总定规,最高优先级之一)**:任何面向用户的页面、已有页面内新增功能块/面板/入口/订阅流/通知/交互改造,必须 Web + RN 移动端同批开发、同批验证、同批提交(不只新增路由);逻辑/类型/API/Hook 共用 `@ihui/shared`,RN 必须有真实可点原生入口,禁止只做 Web 事后补;纯 Web 运维后台须在交付写明「平台独占:Web 管理端」。 守门：`scripts/check-cross-end-same-batch.mjs`（pre-commit 阻塞式，暂存含面向用户 Web 功能代码时必须同批有 RN 非测试原生实现；纯 Web 兼容修复应急跳过 `HUSKY_SKIP_CROSS_END_SAME_BATCH=1` 并在提交信息写「跨端:仅Web(原因)」）。
- 6.8 **内容配图随数据同批(2026-12-22 李总定规,最高优先级之一)**:新增/抓取/导入/展示任何面向用户的内容数据(资讯、论文、课程、知识库、圈子、社区、智能体、资源、直播、商品等),封面/头像/配图必须与数据一起找、一起落盘、一起入库、一起开发、一起验收,严禁先交数据后补图;列表/详情/收藏/分享及 Web/RN 同批展示,共用统一图片解析与兜底源(如 `packages/shared/src/constants/ai-world-cover.ts`、`circle-cover.ts`);数据迁移回填只补空值且幂等;无图/裂图按缺陷返工,交付必须用真实页面截图核对有图。
- 6.9 **无限画布视觉语言红线(2026-12-29 李总定规,最高优先级之一)**:所有画布视觉/样式/预览改动先读 `docs/UI_GUIDELINES.md` §14.1 与全局语义 token,禁止绕开 token 自创颜色、Tailwind 彩色名调色板或第二套样式;foreground/primary 只用于正文、主图标、主按钮、选中/聚焦态,禁止当装饰占位大面积填充或黑描边;画布总览/骨架预览只用中性灰弱对比语义令牌(bg-muted、bg-muted-soft、bg-muted-foreground/15~55、text-muted-foreground/…、border-line-divider),画布组件配色只用全局语义令牌（如 text-warning-text / bg-info / bg-success / bg-destructive）或全局 CSS 变量（var(--chart-*)），禁彩色硬编码 #hex/rgb/hsl（中性灰遮罩除外），RN 预览 toneHex 只能传 tk.text.tertiary;无限画布工作台外框与画布视口底色必须与工作区底卡同源，唯一使用 bg-shell-panel，禁改用 bg-card/bg-background/bg-master-canvas/bg-muted-soft、带透明度或内联背景色覆盖;右下角画布概览图唯一实现 CanvasMinimap(canvas-minimap.tsx)并复用 React Flow MiniMap,默认隐藏为淡色小圆点、靠近/聚焦淡入无标题栏磨砂悬浮窗、移开延迟收起、点击可固定(Esc 关闭),旧版最小化/展开常驻卡片不得回潮,缩略节点只用 line-container-strong/muted-foreground 中性灰,禁用 foreground/primary 填充,工作台禁止回退裸 MiniMap;画布整体走极简专业工具风(顶部仅标题/同步/更多/保存,撤销重做/缩放/适配进左下悬浮胶囊 canvas-view-dock.tsx,低倍率(<40%)不得整张铺灰或只显示灰色块，必须显示轻量内容缩略预览(AI 面板节点复用 CanvasAiPanelPreview 铺满模式，其他节点用类型图标+中性灰骨架线，卡片保持 bg-card 与浅描边、不渲染标题)，画布概览缩略节点必须经 nodeComponent=CanvasMinimapMarker 收缩成约 34% 直径的细小圆点(选中略大加深)、不得铺满节点灰块,「适配全部节点」在小窗里也必须完整装下全部节点(最低缩放允许到 5%,不得被 15% 下限截断),连线平时中性细线无发光、仅 AI 执行中保留语义高亮,点阵更淡更疏,动效适配 prefers-reduced-motion);守门 `scripts/check-canvas-visual-language.mjs` 已是全链路硬门(无放行变量):pre-commit、`land-file.mjs`、`object-space-land.mjs` 造树预检与推送中继 pre-receive 均拦截,即使 `--no-verify` 或 commit-tree 绕开本地钩子也会在推送接收端按新增行复核被拒;覆盖 Web 画布全部生产组件与 RN 画布，同时在 Web 画布预览测试中钉住源码回潮;改完必须真实生产页面截图确认无纯黑占位块/黑横条/重描边。
- 7 豁免验过才免且会到期,豁免族登记存活期,腐烂判红。
- 8 文档不写跑不通的出路;应急变量以 guardian-runner 注册条目现值为准。
- 9 造好没装车 = 没有;已接线必须文档点名。
- 10 失效方向 = 多要一次定向说明,绝不跳门。
- 11 永久中文;英文术语/指标/报错先用大白话解释。
- 12 dev server 共享:先 run-start-dev -Status,UP 即复用,仅 DOWN 才 dev:safe。
- 12.1 pnpm 安装单例:同机并发 install 会互清 `.pnpm`(实测 42 包/479 文件残缺);入口守卫 `scripts/lib/pnpm-entry-guard.mjs` + 锁源 `scripts/lib/install-lock.mjs` 已注入全部 corepack 入口,默认排队 120s,拒绝时不碰 node_modules;禁绕过 `pnpm` 直跑 pnpm.mjs。
- 13 逆向-复现-超越:REA 取证→自写复现→测试钉住→至少一轴超越;不粘源码/不破许可/不盗凭据。
- 14 生产外来改动落仓 rescue/,不再询问。
- 15 禁 `git worktree add --no-checkout`(空树提交)。
- 16 零弹窗:计划任务 pythonw/wscript //B/-WindowStyle Hidden;第三方走 run-hidden.py;GUI 日志落文件。
- 17 宿主不可污染:禁虚拟硬盘/bcdedit 写/改分区盘符;系统验证走 CI 或云主机;违规四清并留证据。
- 18 零 worktree/零整仓复制;并行实验走云主机或 isolated-git 私有索引;副本按内容判(≥2 仓库标志目录且 .git 缺失/失效)。
- 19 **浏览器铁律(2026-12-15 机主三次纠正,最高优先级)**:禁新开 Chrome 窗口/测试窗口、禁新建或复制 Chrome 配置目录;**自动化、调试、验证同样禁止自起 Chromium/Playwright 自带内核**。要真浏览器内核只许两个载体:①项目桌面端(智汇AI)内置浏览器;②机主真实在用的浏览器窗口(日常默认豆包内置浏览器右侧工作区标签,禁独立弹窗、禁超容器、右缘下缘 0px 贴边)。需取网页会话时,读机主浏览器自己的 Cookie 库或走桌面端 cookie jar,**不得另起浏览器**。违反即视为严重错误,交付作废。
- 20 **登录只走令牌(2026-12-15 李总定规)**:AI 登录一律用短期 JWT/SSO code/已保活会话,不向李总要密码或验证码,不猜解、不重置冻结密码;后端令牌走 benchmarks/tool-use/mint_e2e_token.mjs 现签,桌面走 SSO code;仅真机无令牌入口时经当次授权用 **DEV** 一次性注入,验收即删、不入库。豆包内置浏览器管理员自助登录标准流程见 §0d。
- 21 **真机自动调试不动系统方向设置(2026-12-18 李总纠偏)**:自动验收/调试禁止用 `adb shell settings put system accelerometer_rotation`/`user_rotation` 改手机方向锁定后不还原,更不得收尾时写死 `1`(等于取消李总的「方向锁定」,屏幕随重力乱转);确需临时锁竖屏,先读原值存盘、结束原样写回(细则 §17c)。
- 22 **交付眼见为实(2026-12-18 李总定规)**:每次改造/修复完成,先给李总看真机实拍或真实页面截图并说明改动,等李总确认后才算完成;禁止只口头汇报,禁止用示意图、模拟图或旧截图冒充当前结果。
- 机器事实(盘符/gitdir/远端/代理/服务宿主/PowerShell 身份/TEMP)每次用时现测,本文不写死。
- 计划:唯一 PROJECT_PLAN.md,完成即删行,认领即租约(日期+持有者)。
- 测试:禁连生产库(PG 8810/Redis 8811),跑两次行数不变才算过。
- 推送:origin/main 单远端逐 sha 同源(旧代码托管平台已彻底弃用并删除，不再配置为远端)。
- 工具输出判读:`exec_command` 输出开头的 `[env-pin] 已按注册表纠正…` 3 行是沙箱钩子噪音,不是命令结果;看到它即视为命令已执行,禁止再跑同一条命令"确认"。
> 作用域:本仓仓库根目录及其所有子目录。**根由当次实测取,本文不写盘符**(`git rev-parse --show-toplevel`,脚本按自身位置推导——§15)。<!-- 取证叙述已逐字迁 archive/AGENTS_trim-2026-12-12.md --> 凡「盘符 / gitdir 形态 / 远端 URL / 代理 / 服务承载体(nssm·计划任务·daemon) / PowerShell 解释器身份 / TEMP」七类机器事实,**每次使用前按当次实测取值**,不得把本文或另一台机的现状当本机事实写进判据。
<!-- 区甲 2 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
## 0. 全局铁律(先读,跨节通用)
0. **核心原则(总纲,2026-11-23 机主定案):本项目一切功能能力必须围绕「以人为本,重交付结果」**——① **以人为本**:做任何功能/交互/文案前先问"谁在用、他在什么场景用、他要办成什么事",以使用者的认知负担、操作步数、出错可恢复性与尊严为出发点;禁止用炫技、内部指标、流程完备冒充人的需要,能少一步就少一步、能自动就不让人手动。② **重交付结果**:一切工作以"用户真的拿到可用、可验收的结果"为终点,不以代码写完、接口跑通、门全绿、造好没装车当完成(§0.9);**交付不了真结果 = 功能不好使 = 等于没有**(不许降级验收);交付物必须真能打开、真能跑、真解决用户问题,验证证据现读。**卖给用户、让用户付费的永远是结果而不是过程;没有结果不可以让用户付费**。③ **取舍口径**:两者冲突时以人的实际体验与真实结果为先,内部便利与形式合规不得压过;新增能力、方案取舍、验收标准一律先过这一条。
   0.1 **零付费红线(2026-11-30 机主定案)**:本项目任何方案、资源、认证、订阅、短信、云服务、第三方 API 一律**不得产生付费开销,不花一分钱**;只允许使用永久免费额度或已有已付费资源,不得新开收费项、不得超免费额度、不得点付款/订阅/认证付费。遇到必须付费的路径当场停手并改零成本方案;无法零成本完成的,明确标记为未完成,禁止先垫付、代付或默认续费。零付费的模型调用只走 admin 账号池反代(见 §0a 的 0.2):官方厂商 key 与 `ai_relay_key_pool` 不是这批账号。
   0.3 **禁止重复开发铁律(2026-12-22 李总定规,最高优先级之一)**:李总明令「项目有的功能千万不要重复开发」。任何任务动手前,必须先全仓检索是否已有同功能实现——包括 Web/RN 页面与组件、共享包(`packages/shared`、`packages/types`、`packages/api-client`、`@ihui/ui-react`、`@ihui/rn-app`、`@ihui/ui-native`)、桌面壳命令、AI 动作与 MCP 工具、接口端点、数据库模型、脚本/守门、设计令牌、i18n 文案与路由入口;已有的一律直接复用或原地扩展现有出口(可增参数、增分支、扩类型、补入口),**严禁另建第二套平行实现、换名重写、复制粘贴改造、重复造组件/动作/接口/命令或新增重复入口**。只有全仓确认不存在且现有实现确实无法承载时,才允许新增,并必须在提交说明或交付里写清检索范围、无现成实现的依据、以及为什么扩展原实现不合适;新增能力优先沉淀到共享层/单一真相源,让后续任务继续复用。**金额数字动效唯一实现（2026-12-24 李总定规）**：全项目只允许 `packages/shared/src/ui/money-number-spec.ts` 一份动效规范 + 每端一个原生实现（RN：`packages/app/src/components/MoneyNumberText.tsx`；Web：`apps/web/src/components/common/MoneyNumberText.tsx`）；Web 旧计数器 `AnimatedNumber` 仅作兼容薄壳委托 Web 唯一实现，不得保留第二套数字动画；默认 `tone="neutral"` 不扫金，只有余额/充值/奖励金额等涉钱场景才可传 `tone="money"` 启用金色高亮，组件不得暴露任意 `highlightColor`；禁止再写第二套滚数字/扫金实现。守门 `scripts/check-money-number-single-source.mjs` 已接入 `scripts/lib/pre-commit-hook.js`（应急 `HUSKY_SKIP_MONEY_NUMBER_SINGLE_SOURCE=1` 须写定向说明）。交付前必须自查并列明「复用了哪些现有文件/组件/动作/接口」;若发现重复实现,当场合并收敛,不得以「新写更省事」交付;违反按未完成返工。
1. **凡数字一律现读**:本文所有计数、门编号、例数都是登记时刻读数,派单/问责前必须重跑对应脚本取现值。
2. **恒红门禁令(§12e/§12f)**:与本次提交内容无关的红门,唯一结局是逼人 `--no-verify`、连带废掉全部守门。判机器状态/判历史存量的 → warn 或差值棘轮(只拦新增);**升 blocking 的前置 = 存量归零**。
3. **"没判"绝不写成"判过"**:取不到输入 ⇒ exit 2 显式「未判定」并点名原因,不记绿也不冒红;枚举到 0 个候选判死不记绿。
4. **守门取材面纪律(守门 118)**:全量档判 **HEAD blob**、`--staged` 判**索引 blob**、`--worktree` 仅人工逃生舱;清单与内容同面同轮;取不到不回落另一个面。
5. **棘轮锚点 = 该文件 HEAD 自身的违规数**:只拦"本次改动把违规加回来",存量只报数。
6. **单一真相源**:同类判据/清单/取值实现全仓只许一份,第二份必然漂移(§22c);测试 import 源脚本 `__test__`,禁止复制判据。
7. **豁免必须"验过才免"且会到期**(守门 108):行内豁免标记必须带原因、逐行生效;豁免族必须登记存活期;已登记的豁免若被审面不再命中 ⇒ 清单腐烂判红。
8. **文档不得写跑不通的出路**:给用户的每条命令必须真跑得通;应急跳过变量以 `scripts/guardian-runner.mjs` 注册条目现值为准,本文不逐枚罗列。
9. **判据必须在真跑它的那一刻才成立**:"造好没装车"= 没有;守门 89 R4:已接线而 AGENTS.md/README.md 通篇不点名 ⇒ 红。
10. **失效方向必须是"多要一次定向说明",绝不能是"多放一次跳门"**(归因、豁免、跳门留痕同此禁令)。
11. **必须永久中文回复,包括思考过程;英文术语、指标与报错必须先用大白话中文解释其含义**(用户 2026-10-21 定案;2026-11-29 补充术语条:不允许只甩英文缩写,工具名可保留原名但须附中文解释)。
12. **多 agent 并发复用同一套 dev server(强制,2026-11-21 机主实测)**:<!-- 实测读数已逐字迁 archive/AGENTS_trim-2026-12-12.md -->任何 agent 准备跑 dev/typecheck 前必须先 `node scripts/run-start-dev.mjs -Status` 现读:目标端口 UP/HTTP 200 就复用,禁止再起 `next dev`/`pnpm dev`/`tsc --noEmit`;仅当目标端口 DOWN 才用唯一官方入口 `pnpm run dev:safe`(带 PID 注册+端口单例+健康探针)。孤儿残留用工作区 `agent-env-guard.ps1`(dry-run 默认)回收。共享一套 dev server 可支撑 15-25 并发;各自拉整套只能 ≤5。
12.1 **同机并发 `pnpm install` 必须单例(2026-12-18 立,实测事故)**:多会话同时安装会互相 purge/relink `node_modules/.pnpm`,实测造成 42 个包 479 个文件残缺(webpack/ejs/stylelint/playwright 等 bin 目标丢失),tsc 误报、dev 500 都由此引发。机制:锁单一真相源 `scripts/lib/install-lock.mjs`(锁文件 `.ihui-agent/state/install-guard/install.lock`,`wx` 原子创建,持有者存活绝不自动过期,死锁自动回收);闸门装在 pnpm 入口 `scripts/lib/pnpm-entry-guard.mjs`,由 `scripts/install-pnpm-guard-shim.mjs` 幂等注入 corepack 全部 pnpm 入口(含 9.x CJS),抢不到锁时默认每 500ms 重试、最长 120s(`IHUI_PNPM_INSTALL_LOCK_WAIT_MS` 可调,0=快速拒绝),拒绝时完全不触碰 `node_modules`;`package.json` 的 `preinstall`(`node scripts/install-guard.mjs --preinstall`)复核「本次安装确实由入口守卫持锁」,标记存在却未持锁直接拒绝。查状态 `pnpm guard:status`,死锁回收 `node scripts/install-guard.mjs --prune`。**禁止绕过 `pnpm` 直接跑 pnpm.mjs/cjs 安装**;改依赖后如需修复残留临时目录,先确认 `_tmp_<pid>_<n>` 对应进程已死再删。
13. **逆向-复现-超越铁律(2026-10-30 立,机主定案)**:凡要实现的能力在某个外部程序里已存在,必须走四步:① 定位对照程序(机主给的路径优先;无可对照程序时在结论里标明「无外部对照」,不空跑逆向);② 用本仓 MCP 服务器 `rea`(REA 6.4.0,配置 `.ihui/mcp.json`,入口 `scripts/rea-mcp-entry.mjs`)对对照程序取证——Electron/前端包走应用分析,安装包走归档分析,原生二进制仅在装机具备 Ghidra/IDA/Hopper 时才反编译;结论必须带 Evidence,分清观察/推断/未知。③ 在本仓用现有栈复现该能力(复现行为与设计,写自己的代码),并用测试钉住行为。④ 至少在一个轴上超越对照(更贴本仓架构/更好测/补齐对照缺失的边界)。**红线**:不把对方专有源码原样粘进仓库,不破解许可证,不绕过付费,不提取凭据。**装机状态(2026-10-30)**:Ghidra 12.1.4 已装于 `D:\DevEnv\ghidra_12.1.4`(REA 6.4.0 验证版本,经 `.ihui/mcp.json` env 注入,原生 PE 反编译端到端已验证);IDA/Hopper 未装。逆向结论用本仓 `archify` 技能(`.ihui/skills/archify/`,v3.2.0)可视化成交互 HTML 架构图交付。
14. **生产签出外来改动一律落仓,不再询问**(2026-11-24):未进 git 的改动处置=快照入库 `rescue/prod-foreign-<日期>/`,禁再询问。
15. **`git worktree add --no-checkout` 会造空树提交**(2026-11-24):建 worktree 一律正常 checkout,禁该旗。
16. **Windows 控制台零弹窗铁律(2026-11-30 机主定案,最高优先级)**:本项目所有后台命令、脚本、计划任务、SSH 代理、服务启动器一律不得在桌面弹出 PowerShell / pwsh / cmd / conhost 窗口,只能以后台无窗形态运行。落地要求:计划任务必须用 `pythonw`、`wscript //B` 或 `-WindowStyle Hidden`;SSH `ProxyCommand` 必须带 `-WindowStyle Hidden`;禁止用裸 `Start-Process powershell` / `Start-Process pwsh` 启动后台任务。桌面端/工具宿主等 GUI 可执行文件必须在**所有构建(含 debug)**声明 `#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]`,GUI 进程日志禁止写 Stdout/Stderr,只能写文件/WebView;Android 调试只认真机,严禁启动安卓模拟器;其他第三方带控制台程序(含历史遗留 `emulator.exe`)如确需运行,必须经 `deploy/silent-guard/run-hidden.py`(`CREATE_NO_WINDOW`)启动。守卫 `deploy/silent-guard/windows-console-watcher.py` 必须由 `IHUI-Console-Watcher` 常驻,覆盖项目各仓路径与 agent 会话工作目录(会话里现造的 `run-*.cmd`/`build-*.cmd` 都在这里),并强制隐藏 `python.exe`、`node.exe`、`emulator.exe`、`ihui-desktop.exe`、`ihui-tool-host.exe` 的控制台窗口。**会话临时任务禁令(2026-12-11 实测复发,3 个黑窗常驻桌面)**:agent 禁止用 `schtasks` 以 `InteractiveToken` + 直接 `.cmd/.bat` 的方式跑后台任务——交互式控制台程序必然弹黑窗,且脚本卡住时窗口永不消失;长任务一律 `wscript //B` 隐藏包装或 `shell.Run(cmd,0,True)`,单次任务跑完必须 `schtasks /delete`,不得把一次性任务留在系统里等下一次触发。任何提交若新增可见控制台启动路径 = 阻断验收;需要交互终端只能由用户显式打开。
17. **宿主系统不可污染铁律(2026-12-01 机主定案,最高优先级)**:机主的办公/生产机不是实验台。任何 agent、脚本、构建、测试**一律禁止**:① 创建/挂载/附加虚拟硬盘(`diskpart create vdisk|attach vdisk`、`Mount-DiskImage`、Hyper-V 挂盘、VHD 引导);② 对 `bcdedit` 做任何写操作(`/set /create /delete /copy /import /export`),改动引导项、启动顺序或恢复入口;③ 为实验改分区/卷标/盘符或格式化任何卷;④ 把 ≥5GB 的系统镜像(ISO/ESD/WIM)下载、解包到项目盘或用户盘后不即时清理。需要验证 Windows/模拟器/系统级行为一律走 CI 或云主机(已有 GitHub Actions 与云主机),不得拿机主的机器当实验台。<!-- 代价先例已逐字迁 archive/AGENTS_trim-2026-12-12.md --> 违规即阻断验收;一旦留下残留,必须当场四清(引导项/挂载/文件/启动项)并把回滚证据写进 commit message。守门:`pnpm run check:host-integrity`(`scripts/ops/check-host-integrity.ps1`)。
18. **零持久 worktree + 零整仓复制铁律(2026-12-02 机主定案,2026-12-03 收紧为绝对禁令)**:本项目**禁止创建任何 git worktree**(含 `--detach` / `--no-checkout` / `agent-worktree.mjs --create` / `worktree-isolate.mjs new`),**同时禁止在本机任何位置整仓复制/克隆一份仓库**(`git clone`、`cp -r`、`robocopy /MIR`、把 `apps/`+`packages/`+`scripts/` 拷成 `D:\IHUI-AI-*` 这类"克隆壳"、以及给副本另拉一份 `node_modules`/缓存/日志——那些副本的依赖目录和本仓一样大,是磁盘被吃光的真凶)。隔离出路只有两条:① 等前席收尾再动同一批文件;② 走 §12i `isolated-git.mjs` 的 pathspec 级私有索引(不新建检出)。需要并行跑实验/构建 → 用云主机环境 `vm` 或 CI,**不得把本机当实验台**。唯一例外:提交链内部为判据对拍建的一次性检出,落点必须在 `<repo>/.DevEnv/Temp` 之下且秒级自毁。执行面 = `scripts/worktree-ban/enforce.mjs`(常驻守望 `--watch` + 盘点 `--status` + 回收 `--purge --apply`,自启走 `HKCU\...\Run` 与计划任务 `IHUI-WorktreeBan`;运行时状态仍落 `.ihui-agent/state/worktree-ban/`),判据静态锁 = `scripts/check-worktree-dev-banned.mjs`。**判据落在"内容"而不落在"名字"**:盘根任意目录只要顶层 ≥2 个仓库标志目录(`apps`/`packages`/`scripts`/`sdks`/`products`/`protocol`)且 `.git` 缺失或已失效,即判为副本(`C:\IE` 就是这种不按命名、旧判据完全扫不到的漏网形态)。**生产启动器与脚本一律从自身位置推导仓库根**(`Split-Path -Parent (Split-Path -Parent $PSScriptRoot)`),禁止写死任何盘符路径;机器级 `IHUI_PROD_ROOT`/`IHUI_API_ROOT`/`IHUI_AI_ROOT` 必须自证路径存在,指向已删目录时忽略并回落到推导值。**违反即阻断验收**;发现遗留副本当场清掉,不留到下一班。
19. **交付眼见为实(2026-12-18 李总定规)**:每次改造/修复完成,必须先给李总看真实效果——真机实拍或真实页面截图,说明改了什么,等李总确认后才算完成;禁止只口头汇报,禁止用示意图、模拟图或旧截图冒充当前结果。(与 §0a 速查第 22 条同规)
## 0b. 产品定位:AI Super App(2026-11-27 定案,全仓最高约束)
- IHUI AI 不是"传统 SaaS + 聊天框",是以智能体为操作系统的 AI 超级应用:用户交任务,AI 调工具、交付结果;前后端与智能体开发都围绕此定位。
- 前端:每个页面/状态都要有 AI 入口或协作路径;空态/错误态默认能交给 AI 接手,禁做只有说明+按钮的死胡同;AI 能力必须真能开会话/调工具,禁画不会干活的卡片充数。
- 后端:新能力先问"智能体怎么调用它",以 tool/API 暴露、可被 agent 编排;不可被调用的能力不算完成。
- 智能体:入口唯一、上下文贯通;跨页交接必须带上下文(失败原因/渠道/时间)。
- 验收:新页面/新功能必须回答"它让 AI 多做了什么",答不上来 = 方向错误。
- **验收载体(2026-12-03 立,门 334)**:模板 `docs/templates/delivery-report.md`(复制到 `docs/acceptance/YYYY-MM-DD-<任务号>-<短名>.md`),判据单源 `scripts/data/ai-super-app-acceptance.json`,自检 `node scripts/check-ai-super-app-acceptance.mjs --file <报告>`;`docs/acceptance/**` 内的报告必须带 `<!-- ai-super-app-acceptance:v1 -->` 并逐条回答五问(缺子节/字数不足逐条点名),「不适用」须附 ≥24 字理由;应急 `HUSKY_SKIP_AI_SUPER_APP_ACCEPTANCE=1`。验收资产真实性(截图须真实设备/真实浏览器拍摄,禁预览图/模拟图/合成图冒充)由 `scripts/check-acceptance-assets.mjs` 核验。
## 0c. Web 页面 ↔ RN 原生屏同生命周期(强制,2026-12-14 李总定案)
- **一个 web 页面 = 一张 RN 原生屏**:`apps/web/app/(main)/**/page.tsx` 的每个页面必须在 RN 端有原生屏承载;WebView 门户(`packages/shared/src/constants/web-portal.ts`)存量已清零(以基线现读为准),**之后只许保持 0、新增即红**;Web 端删除页面,RN 必须同批删除对应屏与映射,禁止留死链。
- **新增同批**:新增 web 页面必须同批建 RN 原生屏(共享屏 + 端内薄壳 + 路由注册)并在 `scripts/data/web-rn-screen-map.jsonl` 登记;禁止把新页面塞进 WebView 门户,也不许登记成 `gap` 拖账(「先上网页、原生以后补」同样算违约)。
- **删除同批**:web 页面删除/改名,必须同批删门户条目、台账行与 RN 路由/屏映射;删 web 留 RN 死屏或台账仍留旧键同样算违约(R7 判红)。
- **门户卫生**:门户条目必须指向在位路由;与原生屏重叠的存量债务与死链已按批清偿(现读以基线为准),之后只许保持 0;`knownDeadLinks` 到期日(2026-12-31)前必须清零。
- **唯一 WebView 例外(2026-12-15 李总拍板)**:手机远控电脑画面 `web /remote` 由 `RemoteControlScreen` → `WebViewScreen(fixedUrl)` 承载;它是实时画面承载,不是业务页门户,只许这一条固定地址,禁止扩到任何其他页面。`RemoteScreen` 设备列表必须是原生屏;新增/改造远控只许复用 `RemoteControlScreen`,不得新建第二个 WebView 屏。回归锁 `apps/mobile-rn/src/lib/__tests__/webview-portal.test.ts`:WebViewScreen 只有 RemoteControlScreen 一个消费方;直接使用 `react-native-webview` 只允许 WebViewScreen / LoginScreen(运营商一键登录)/ ArtifactPreviewScreen(产物沙箱)/ LiveVideoWebView(直播)四处,新增即红。
- **有屏必有点得到的入口(强制,2026-12-14 第 23 批)**:「屏在但点不到」= 没交付。路由注册了、数据对了,但全仓没有任何导航指向它,用户走不进去,与没做等价。三张清单分工唯一源 = `@ihui/shared/data/function-catalog`:① `FUNCTION_CATALOG` 可无参进入的功能屏,一律在「全部功能」目录屏(设置 → 全部功能)挂可见入口;② `FUNCTION_CATALOG_DEEPLINK_ONLY` 必须带参才能渲染(分享落地/孩子子页/协议详情),入口只许由父屏或系统深链给,不得塞进目录(点进去必然空态);③ `FUNCTION_CATALOG_NON_MENU` 错误页/首次引导/内部组件验证页,不是功能入口。**判据**:`apps/mobile-rn/tests/gen-apps-native.test.ts` 的死屏集合必须 ⊆ 上述三张清单(口径:扫 `apps/mobile-rn/src` 全部 `.ts/.tsx`,排除 `RootNavigator.tsx`、`ui-routes.generated.ts`、`linking.screens.generated.ts` 三个"每条路由必出现"的文件,只认 `navigate/onNavigate/push/replace/navigateTo` 调用与 `route:/name:/key:` 字面量)——**只扫 `.tsx` 会漏掉 `drawer-nav.ts`/`profileMenuData.ts` 这类入口表,口径必须含 `.ts`;不排除三个生成文件则恒假绿**。新增路由忘了挂入口,单测直接点名那条路由。
- 守门:`scripts/check-web-rn-sync-contract.mjs`(`--staged` 判索引面、默认 HEAD、`--worktree` 仅人工;自检 `--self-test`);判据复用 `check-web-rn-screen-parity.mjs` 的 `__test__`(零复算)。基线 `scripts/data/web-rn-sync-contract-baseline.json`。应急 `HUSKY_SKIP_WEB_RN_SYNC_CONTRACT=1`(须在提交信息写定向说明)。**已装车(2026-12-14)**:提交链 `scripts/lib/pre-commit-hook.js` 里跑 `--staged`(blocking),guardian 门 **348**(blocking,`stagedTriggers` 覆盖 `apps/web/app/`、`apps/mobile-rn/src/`、`packages/app/src/`、`packages/shared/src/data/`、台账与门户表),判面登记在 `scripts/data/gate-face-declarations.json`。
## 0d. 管理员账号登录规范(强制,2026-12-20 李总定规)
- **目标**:让李总本人的系统管理员账号在豆包内置浏览器稳定处于登录态,Agent 全程自助完成,**永不向李总要密码/验证码、不猜解、不重置密码,不把登录卡成待办**。
- **第一步:先认当前登录态**:绑定豆包内置浏览器现有标签(`browserId: 'bib'`),读 `/chat` 页面;若侧栏与正文已是「系统管理员」/「早上好,系统管理员」,即判定已登录并直接交付,不刷新破坏会话、不重新登录。
- **未登录时标准登录流程(全程不落盘)**:
  1. 在仓库根现签 10 分钟短期管理员令牌:`node benchmarks/tool-use/mint_e2e_token.mjs --print --ttl-sec 600`(脚本按现有最高权限账号现签,不手输密码;不打印/不记录令牌)。
  2. 用令牌向 `https://www.aizhs.top/api/auth/sso/code` 发 `POST`,请求头 `Authorization: Bearer <token>`,请求体 `{"clientId":"mobile-rn","redirectUri":"/chat"}`。`redirectUri` 必须用站内相对路径 `/chat`,写绝对地址会被服务端 400 拒绝。
  3. 在豆包内置浏览器当前同源标签内兑换一次性 code:`POST /api/auth/sso/exchange`,请求体 `{"code":"<code>","clientId":"mobile-rn"}`,带 `credentials:'include'` 与 `X-Requested-With: XMLHttpRequest`;服务端自动写入 HttpOnly 登录 Cookie。优先直接在同源页面用 `fetch` 兑换,不依赖 `/sso/mobile-auth` 页面脚本渲染。code 90 秒有效且只能消费一次;过期就回第 1 步重新签发。
  4. 重新打开/刷新 `https://www.aizhs.top/chat`,必须看到侧栏「系统管理员」与正文「早上好,系统管理员」才算完成并给李总看真实截图;仍显示未登录就按 1–3 重试,禁止转人工问密码。
- **安全红线**:JWT、SSO code、Cookie、`JWT_SECRET` 一律不得写入仓库、日志、提交信息、截图或聊天回复;`apps/api/.env` 只许脚本读取。禁止为登录另开 Chrome 窗口/测试配置/Playwright(§0a 第 19 条),只许豆包内置浏览器现有标签。
- **判据**:以 `/chat` 实际页面出现「系统管理员」为准;只看到接口 200 或令牌存在不算登录完成。
- **渲染层边界(2026-12-20 李总定规,与上条同生命但互不混用)**:「一个 web 页面 = 一张 RN 原生屏」是路由与功能承载对等要求,不是让 Web 用 RN 视图层渲染。Web 页面必须用 `@ihui/ui-react` / Web 原生组件渲染,禁止 import `@ihui/rn-app` / `@ihui/ui-native` / `react-native` / `react-native-web`;RN 端继续用共享屏 + 原生壳,两端通过共享类型/逻辑/API/i18n 对齐功能与数据契约。细则见 §4「Web 原生渲染红线」,守门 `scripts/check-web-native-screen-policy.mjs`。
## 0e. 生产客户端不可触碰铁律(强制,2026-12-29 李总定规,最高优先级之一)
- **立因(真实事故)**:2026-12-28 深夜为验 YouTube 8K,多个会话反复拿李总**正在用**的「智汇AI」正式版(安装目录 `D:\software\智汇AI\versions\*\ihui-app.exe`)做验证——用 `ihui-app.exe "<url>"` 单实例转发往它开页、用 `Stop-Process` 杀进程去写它的 Local Storage、强置前台截图,把李总正在用的客户端反复重启、抢走焦点。李总严厉批评:「为啥总动我生产使用客户端呢?我自己在用呢……非要占用我生产客户端程序?」定规:**开发端能干的绝不许碰生产客户端**。
- **硬规矩**:严禁对李总正在使用的生产客户端做任何操作——不得 `Start-Process`/单实例转发往它开页,不得 `Stop-Process`/taskkill 杀它,不得强置前台/模拟点击/截图,不得改写它的 Local Storage、配置或 `%LOCALAPPDATA%\com.ihui.desktop`(含 `builtin-browser-profile`)里的任何数据。
- **唯一出路 = 开发端独立实例**:一切验收/调试/探针/8K 验证走 `pnpm dev:desktop:saas`(dev 标识取 `apps/desktop/src-tauri/tauri.dev.json` 的 `com.ihui.desktop.dev` ⇒ 独立 single-instance 锁 `{id}-sim/-siw` + 独立 WebView2/app_data 目录 `%LOCALAPPDATA%\com.ihui.desktop.dev` + 独立日志)或本仓 `apps/desktop/src-tauri/target` 下的自建产物;`scripts/desktop-dev-saas.mjs` 的 `selectDesktopVictims` 只允许停本仓 target 目录里的实例,绝不动安装版(G-921)。确需正式版出场(眼见为实)时,先问李总何时方便,或由李总自己点开看。
- **守门**:`scripts/check-prod-client-untouched.mjs`(扫仓库跟踪的脚本源码:①同一行 `ihui-app` + 启动/杀进程/置前台/抓进程 类动作;②同一行生产数据目录 `com.ihui.desktop`(不含 `.dev`)+ 写/删类动作;命中即红;`--self-test` 自检,豁免标记 `prod-client-untouched:allow`);已挂 `scripts/lib/pre-commit-hook.js`(blocking,应急 `HUSKY_SKIP_PROD_CLIENT_UNTOUCHED=1` 须在提交信息写定向说明)。
## 1. 任务计划文档规则(强制)
- 唯一任务计划文档 = `PROJECT_PLAN.md`(根目录)。所有计划/进度/待办**只写**此文件,禁止在别处新建计划/TODO/ROADMAP 文件(唯一例外:`/goal` 模式的 `.ihui-agent/goal-runtime/STATE.md` + `loop-run-log.md`,以及 `.ihui-agent/skills/SKILL.md`)。
- **完成即整行删除**(2026-10-28 起结清即删:`live-doc-edit` 把 `[ ]`→`[x]` 默认转成删行;回退 `LIVE_KEEP_CLOSED_ROW=1` 才写已勾形态);新增任务追加到对应优先级末尾;commit message 用 `feat/fix/docs/chore/test/refactor` 前缀。
- **认领即租约**:开始任务在 `- [ ]` 后追加 `（进行中@YYYY-MM-DD/持有者短名）`,三要素齐备才算认领(裸 `（进行中）` 自 2026-10-22 定档起**新增即拦** = CL4,HEAD 已欠着的只报数;年龄 >72h 判红 = CL1;守门 109 四档同用 HEAD 存量棘轮,只拦本次带进来的);完成翻勾并摘牌;**提交链上的门绝不代摘任何人的认领**,而超龄牌由兜底器物 `scripts/strip-stale-claim-marks.mjs` 代摘(判据 import 守门 109 的 `claimMarkOf`+`resolveTtlHours`,本层零复算;只摘「完整租约 ∧ 超龄」——正在干活的席位会续租,天然落在射程外;落地走 `object-space-land` 并把旧形态逐行写进 `removed` ⇒ 活文档行 union 不得再从对侧取回这一型;裸标记由器物**默认代摘**,机主原话写进留痕条目的 `ruling` 字段(`IHUI_CLAIM_STRIP_LEGACY_RULING="<原话>"`),行内只留 `#seq` 指针,原牌日期/持有者/超龄量/摘除前后整行/基线与落地枚 sha 逐条落仓外留痕 `.ihui-agent/state/stale-claim-strip.jsonl`(90 天窗口老化,被裁条数必报,取不到判未判定)—— 注记本身会被活文档归并洗掉,所以可追责的真相源是留痕 + 提交信息,不是台账行)。派单前先扫进行中项:`node scripts/check-task-claims.mjs`。**挂牌判据单源 = `scripts/lib/plan-task-index.mjs` 的 `claimMarkOf`**(2026-10-22 收三口径漂移:① 复选框后可带空白、② 带 `@日期/持有者` 的完整租约形写在行尾也算、③ 反引号码段内的裸标记属叙述不算)。
- **一个编号只能有一行"当前状态"**:新登记同一件事必须把旧行删除(结清即删)或就地改写,不得再抄一份(复合主键 = 编号 + 标题前缀逐字等值,不是相似度;机器闸在 `scripts/live-doc-edit.mjs` 写盘闸 + 守门 130 差值棘轮)。归并出口:`node scripts/plan-tasks-merge.mjs --heal --commit`(F4 只加指针、绝不动勾选)。
- **派单口径只认一个入口**:`node scripts/plan-tasks.mjs --open --dispatchable --exclude-inflight`(数字现读;被摘除的"在飞"行是临时让位不是完成)。
- **证据指针禁止行号、禁止 7-12 位短 sha**:行号一次 append 就挪位;短 sha 腐烂率 30.2%——**要么全量 40 位,要么内容锚点**(编号 + 标题原文)。两条登记入口(`live-doc-edit.mjs` / `safe-commit.mjs`)已接机器闸。
- **未带指针而整行逐字节相同的未勾登记行,唯一合法摘除通道 = `node scripts/plan-tasks-merge.mjs --fold-identical-open-rows [--commit]`**:同文两份在派单清单里是两行 ⇒ 两个会话各领同一张票,该档把多重集折到 1,**不加任何注记**(机主 2026-10-13 明令),断言为「claimable 一枚不动 ∧ F4+F4b 副本计数恰好减去删除份数 ∧ 注记枚数不增」,任一不过即整批不落。同题不同号而正文已漂开的副本**不归它**(机器折半即有损,交人工),带指针的那一族仍走 `--dedupe-open-rows`;两面旗同给当场 exit 2。
- **新登记必须有交代**:一条 `- [ ]` 要么带租约、要么写明在等什么、要么带新鲜日期;三样皆无 = 无交代,提交链差值棘轮只拦本次带进来的(守门 130 F7/F8)。 **结构化侧车记录是第四种交代(2026-10-22 立,P1)**:侧车 = `scripts/data/plan-fields.jsonl`(键 = 编号 + 标题前缀逐字),写它只有 `node scripts/plan-fields-extract.mjs --apply` 一条出口(只搬说辞、一个台账行都不改;抽取前后每行归属桶零变化才放行,任一漂移整批不落);**归属改判**另有同源的声明式出口 `node scripts/plan-fields-reclassify.mjs --decl <json> [--apply]`(改判同样不许手改 jsonl,也不许借它绕 F11/F12);行内 `〔归:…｜等:…〕` 标头是**投影**、人不手写,渲染与对账的唯一实现 = `scripts/lib/plan-field-line.mjs`,机读判据 = `scripts/check-plan-fields.mjs`(blocking,档位只挂差值维:仅本次新增未勾行缺侧车 / 标头≠投影才红,存量缺侧车只报数不拦提交,§12e)。整行改写必须过的三维守恒(勾选态 ∧ 认领租约 ∧ 归属桶)实现位置 = `scripts/lib/plan-row-conservation.mjs`,调用方 import 它,不接受口头保证。
- **e2e skip 制度由门 311 判**(`scripts/check-e2e-skip-wait-policy.mjs`):`apps/web/e2e/` 与 `apps/web/tests/visual/` 下的 skip 必须带 ≥8 字理由 + `[SKIP:<id>]`,并在 `apps/web/e2e/skip-register.json` 登记(owner/reviewBy 齐备);固定等待必须紧邻 `// WAIT-POLICY:<TIMING-id> <理由>` 注解且 `timings` 有登记;裸 skip、无理由/无编号、孤儿或过期条目一律红。制度正文 `apps/web/e2e/SKIP-WAIT-POLICY.md`;复验 `node scripts/check-e2e-skip-wait-policy.mjs --staged`,自检 `--self-test`,应急 `HUSKY_SKIP_E2E_SKIP_WAIT_POLICY=1`(须人工确认并附定向说明)。
- **同题跨号禁止**:`{{NEXT_ID}}` 取号令牌 + 标题指纹查重(守门 203 `check-plan-task-duplicates.mjs` + `live-doc-edit` 写盘闸双接线);同号同题副本走 F4 归并。
<!-- 见 .ihui-agent/archive/AGENTS_trim-2026-11-22.md -->
- **台账只记真工作(2026-10-16 机主明令,同日收紧)**:登记门槛 = **可派单的真工作**(有人能动手做的);观察类、取证类、"等拍板/等环境/等他人"类发现一律**不进台账**——能当场修的当场修,修不掉的写进 commit message 交后手,不占台账行。登记行只留标题 + 一句现状/出路;验证过程、末行原文、取证流水一律只进 commit message(存档机制已退役,无归档件可写;既有机器判据不受影响)。
- **完成即删要有器物(2026-10-20 立,2026-10-21 补 H4)**:① 门 229(`check-plan-closed-stock.mjs`,blocking,stagedTriggers=PROJECT_PLAN.md):S1 拦「跨枚滞留」= 被审面某已勾登记行的**复合主键在父提交面也是已勾** ⇒ 红;刚翻勾那一枚不拦(守门 71 头注 (c) 要的 closed 配平凭据);S2 全量档只报数。② 兜底清扫器 `strip-stale-closed-rows.mjs`(判据 import 门 229)走 `object-space-land` 摘滞留行并自带推送腿;H1 未勾行逐字节同序 / H2 行数差==清扫数 / H3 摘后滞留集==本轮跳过集(基线 HEAD^)/ H4 摘前先借门 71 的 historyMarkers+missingFrom 问"摘了会不会被按未勾还原",仍保护的一律跳过并点名;结论 `SWEEP-RESULT state=clean|stripped|all-held|refused|undetermined`,all-held 落 exit 3;`--apply` 由 guardian 每 **5 分钟**派发,单批 ≤400 条;应急 `HUSKY_SKIP_PLAN_CLOSED_STOCK=1` + `..._REASON`。
<!-- 2026-11-01 门207清偿第6批:4 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-01b.md -->
- **自动档写活文档的硬规矩**:底稿一律取被审面(`git show HEAD:<文档>` / `scripts/lib/face-reader.mjs`),落盘走对象空间(临时索引 + `commit-tree` + CAS,不写工作树);落地前自证"父提交里每条 `[x]` 复合主键本次仍为 `[x]`",不成立拒绝落地。**改写整行时还必须断言 `dispositionOf`(归他人/等条件/等拍板/可做)、`claimMarkOf`(租约)、`keyOfRow`(主键) 三维逐行不变,任一变了就整行还原**账面要现读,不能只看守门 RC)。
## 2. 项目概览
<!-- 区丁 5 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
## 3. 代码风格
- 做减法、最小化、零冗余;复用现有代码与模式;不创建文档文件(除非明确要求);不加 license header;每页面 < 250 行;时间用 `Intl.DateTimeFormat`。
- **TypeScript 类型零技术债**:禁 `any`(例外三选一须行内 `// FIXME(any): 原因+移除计划`);公共 API 显式精确类型;新代码 `tsc --noEmit` 0 错误;`@typescript-eslint/no-explicit-any: error` 已生效(lint-staged 阻塞);typed-lint 目标态启用前置 = lint 性能优化 + 历史错误清零 + allowDefaultProject 就绪(评估见归档件);测试文件豁免;CI typecheck 全绿方可合并。
- `pnpm format:check` 只判本次改动文件(差值棘轮 `scripts/check-format-changed.mjs`;CI 用 `FORMAT_BASE_REF`,全量存量审计用 `pnpm format:check:all`)。
- **共享层优先(强制)**:写新代码前先查 `packages/shared/src/{hooks,utils,stores,constants}`、`packages/types`、`packages/api-client`,端内禁止重新实现共享层已有功能;跨端可用的先提取到 shared(工厂模式 + 平台 adapter 注入,禁止 `Platform.OS==='web'` 分支进共享层);平台特有的在文件头注释 `// 平台特有:依赖 [DOM/RN/Taro] API`。守门:`check-shared-layer-duplication.mjs`。
- **页面治理与重构红线(2026-12-19 李总定规)**:绝不能删除已开发好的功能——页面入口、交互流程、按钮、提示文案、边界分支一律保留;重复逻辑优先抽成共享组件/工具/Hook 整合复用,原有导出名与调用方式尽量保留兼容;只有全仓检索确认零调用且完全重复、没有任何价值的代码才可删除,删除前必须跑相关测试核对功能不减少。
## 4. 前端 UI 约束
### 官网营销页视觉语言红线(强制,2026-12-21 李总定规,根治擅自发明风格)
- **立因(真实事故)**:官网首页「能力全景」被要求「继续优化美化」后,擅自引入 violet/indigo/emerald 彩色极光、渐变标题、领域彩色渐变卡片与彩色光晕,被李总否决「太难看了 我们的项目设计规范 风格你觉得匹配吗?」。根因不是审美分歧,而是:① 规范只写了通用 compact/elegant 与圆角/描边令牌,没有明确覆盖官网营销页;② 旧守门只管 `.css` 验证/圆角/描边/令牌同步,TSX 里手写 Tailwind 彩色渐变没人拦;③ `land-file.mjs` 用 `commit-tree` 直写对象库不跑 git hooks,且 `--no-guard` 能跳过它仅有的两道检查,等于零守门直接上线;④ 把「美化」误当自由创作授权,风格方向变更未先向李总确认。
- **适用范围**:`apps/web/src/components/marketing/**`、`apps/web/app/(marketing)/**`、`apps/web/app/en/**`、`apps/web/app/(main)/en/**` 与企业官网落地页 `apps/web/app/(main)/enterprise/**` 下全部 `.ts/.tsx/.js/.jsx/.css/.scss`。
- **唯一设计语言**:只用语义令牌(`bg-card`、`text-foreground`、`text-muted-foreground`、`bg-secondary`、`bg-muted`、`border-line-*`、`bg-primary`/`text-primary-foreground`、语义状态色等)与品牌黑白 CTA(`brand.cta` / `--color-cta`);允许中性/语义渐变(如 `from-card/70 via-transparent to-transparent`)与中性灰阶点阵/蒙版(`#000`/`#fff` 或 `var(--color-line-*)`)。卡片/标签走 `Card`、`rounded-*` 阶位与已有 hover 反黑模式,靠间距、版式与层次做高级感,不靠加色。
- **禁止清单**:① Tailwind 品牌外名色调色板(任何 `bg-/text-/border-/from-/via-/to-/ring-/shadow-/outline-/...` + violet/indigo/fuchsia/purple/pink/rose/lime/emerald/teal/cyan/sky/blue/amber/orange/yellow/red/green/slate/gray/zinc/neutral/stone + `50/x00/950` 或无档位,含 `/opacity`、`border-t-*`/`ring-offset-*`/`divide-y-*` 侧边变体与响应式/状态/暗色变体);② 任意色值类(`bg-[#7c3aed]`、`from-[rgb(...)]`、`bg-[linear-gradient(...)]`、`bg-[purple]`、带颜色的 `shadow-[...]`);③ 硬编码颜色(CSS/TSX/SVG 任意位置的非中性 `#hex`、`rgb()/rgba()/hsl()/hsla()/oklch()/oklab()`、彩色 CSS 颜色名与彩色内联渐变);④ 大范围光晕 `blur-2xl`/`blur-3xl`/`blur-4xl`、大尺寸 `blur-[Npx]`(≥24px)与 CSS `filter: blur(≥24px)`;⑤ 渐变文字(`bg-clip-text` + `text-transparent`)。中性灰阶 `#000/#fff` 蒙版/阴影与 `var(--color-*)`/语义令牌放行。既有历史彩色装饰不因本门顺手重写(存量只报数),但本次新增/改动行一律判红。
- **流程红线**:李总说「优化」「美化」「美化不够」「继续优化美化」不等于放开自由创作;先对齐 `docs/UI_GUIDELINES.md` 与既有页面设计语言。**凡涉及视觉风格方向改变(新增色系/渐变/光效/版式语言),必须先向李总说明方案并获明确同意,不得先斩后奏、不得用「更炫」替代项目规范**;改完按 §0.19 用真实页面截图请李总确认,禁止用示意图/模拟图。
- **不可绕过的守门(四道独立通道)**:① `scripts/check-marketing-visual-language.mjs --staged`(索引面判新增/改动行,三态 0/1/2,`--self-test` 覆盖正反例);`scripts/lib/pre-commit-hook.js` 无条件直调(不设任何 `HUSKY_SKIP_*` 放行变量)。② `scripts/land-file.mjs` 在 `if (!noGuard)` 之前无条件执行同一守门,`--no-guard` 也绕不过;旁路入库器 `scripts/object-space-land.mjs` 在 `onTree` 造树阶段直调 `--rev <tree> --base <head> --only <paths> --root <root>`(`--staged` 接不到 commit-tree 通道),不设跳过变量。③ 推送中继 `scripts/lib/push-gate-check.mjs` 在 pre-receive 服务端对 `oldrev..newrev` 复用 `checkMarketingRange` 复核,客户端 `git push --no-verify` 跳不过;全局 `pushInsteadOf` 同时覆盖 https/http/SSH 地址,直连远端 URL 也会被改写进中继。④ HEAD 全量扫描按 `scripts/data/marketing-visual-language-baseline.json` 做只减不增棘轮,存量下降后跑 `node scripts/check-marketing-visual-language.mjs --update-baseline` 缩表。若未来要调整官网视觉语言,先由李总书面确认规则,再同步改守门与规范,禁止先改页面再补规则。

### 内容配图随数据同批交付(强制,2026-12-22 李总定规,最高优先级之一)
- **同批原则**:新增、抓取、导入或展示任何面向用户的内容数据(资讯、论文、课程、知识库、圈子、社区、智能体、资源、直播、商品等)时,封面/头像/配图必须跟数据一起找、一起落盘、一起入库、一起开发、一起验收;严禁「先上文字数据、图片以后再补」,没有配图的内容功能按未完成处理。
- **数据面**:内容表必须有图片字段,抓取/导入脚本与回填迁移同批写入;历史空值回填必须用 `IS NULL OR = ''` 条件、幂等且不覆盖用户已上传图片;API 查询 `select`、响应契约和 TypeScript 类型必须同批返回该图片字段,不得前端自己猜路径或拼字段。
- **素材面**:优先从免费真实图库(如 Pexels)或已有合规素材找图,是否允许 AI 生成以李总当次要求为准(默认真图);按列表/详情展示比例统一裁剪并落盘站内资产目录(如 `apps/web/public/images/...`),禁止依赖会失效的外链;同主题沉淀可复用图池与固定命名。
- **展示面**:列表/卡片、详情页、收藏页、分享页、首页/入口卡以及 Web 与 RN 两端必须同批接入展示;所有消费方共用单一真相源的图片解析/兜底函数(现有如 `packages/shared/src/constants/ai-world-cover.ts`、`circle-cover.ts`),缺图按内容类型/ID 稳定回落,禁止卡片因无图而隐藏或留白;新增字段需同时补齐 Web 与 RN 的展示尺寸和裁切。
- **验收红线**:缺图、裂图、无兜底视同缺陷;交付前必须用真实页面截图核对列表与详情均有图,不能只查接口或口头汇报;后续数据导入/爬取任务把「图片已抓取、已入库、页面已显示」列为完成判据。
### Web 原生渲染红线(强制,2026-12-20 李总定规,根治 Web 页出现 RN 样式)
- **立因(真实事故)**:Web 钱包 `/assets/bank-cards`、`/assets/recharge/fail` 曾通过 `@ihui/rn-app/pilot` 共享屏 + `react-native-web` 转出 RN 界面,导致 Web 页面显示 RN 移动端遗留样式,与 Web 桌面设计系统不一致;根因是项目一度把 Web 薄壳"收编共享屏"批量接到 `@ihui/rn-app`,并由 `check-cross-end-screen-coverage` 的 W1 反向阻止 Web 退出共享屏。
- **硬规矩**:Web 端页面/组件一律用 `@ihui/ui-react` + Web 原生组件(`PageShell`、`Card`、`Button`、`Input`、`Dialog` 等)渲染;**严禁** `apps/web/**` 生产代码 import `@ihui/rn-app`、`@ihui/ui-native`、`react-native`、`react-native-web`(含子路径与 `require`/动态 `import`)来渲染 RN 共享屏或 RN 基础组件。允许的只有纯类型/纯逻辑/纯数据/API/hooks/i18n 共享(从 `@ihui/shared` 等非视图包引入);确需共享界面时,先抽平台无关逻辑或数据到 shared,再分别写 Web 原生视图与 RN 原生视图,禁止用 `react-native-web` 把 RN 视图当 Web 页面。
- **跨端口径**:Web 桌面端是 UI 形态基准,RN 向 Web 看齐;RN 端继续使用 `@ihui/rn-app` 共享屏 + 原生壳。「一个 web 页面 = 一张 RN 原生屏」只约束功能/路由对等,不等于 Web 可复用 RN 视图层。"三端最大化共用代码"只共享不依赖视图层的代码(类型/逻辑/API/i18n/hooks),不共享 RN 组件树。
- **迁移做法**:每一页按 Web 原生重写(保留接口、鉴权、i18n 与 `data-testid`),用真实浏览器截图验收后再缩表;禁止借迁移删功能或降级 Web 桌面形态。
- **守门(2026-12-20 装车,同日补漏)**:`scripts/check-web-native-screen-policy.mjs`(TS AST 判非 type-only 的 import/export/require/动态 import,`--staged` 索引面 / 默认 HEAD 面 / `--worktree` 人工;`--self-test` 9 例;扫描面除 `apps/web` 外还覆盖 Web 依赖包 `packages/*/src`(排除 RN 专属视图包 `app`、`ui-native`)与 `apps/extension` —— 根治「Web 依赖包内部转出 RN 适配壳」的漏网路径,SearchInput 曾因此让 190 个 Web 页吃到 RN 样式;基线 `scripts/data/web-native-screen-debt.json`,差值棘轮只拦新增/增量,缩表运行 `--update-baseline`;应急 `HUSKY_SKIP_WEB_NATIVE_SCREEN_POLICY=1` 须写定向说明),已接入 `scripts/lib/pre-commit-hook.js` 与 `apps/web/eslint.config.js` `no-restricted-imports`(存量债务文件在 ESLint 侧沿用基线 ignores)。`scripts/check-cross-end-screen-coverage.mjs` 的 W1/W1R 已降为信息性,不再把「Web 页退出 RN 共享屏」判红;历史 `web-native-verdicts.json` 已删除。
### 办公/文档能力单一真相源(强制,2026-12-13 机主定案)
- **跨端能力唯一实现(2026-12-31 李总定规,最高优先级之一)**:Web 与 RN 的办公编辑能力整套必须共用唯一实现——所有能力统一沉淀到 `packages/shared/src/utils/**` 单一真相源，Web 与 RN 只做各自原生界面和保存接线；严禁各写一套、复制粘贴改造或只对后续新功能共用而保留存量双轨；存量重复实现（如 Web 旧 DOM 版 `apps/web/src/lib/pptx-revision.ts` 等）必须整体收敛到唯一实现，不得以“以后补”延后。新增或修改任何办公能力，先查/改共享层再接两端；发现重复当场收敛返工。
- **全项目只允许一条办公链**:文档中心、项目文件、工作区、IDE、对象存储、聊天附件统一走 `FileViewerDialog` → `UniversalFilePreview` → `FilePreview`;业务页面禁止直引 `PDFViewer` / `OfficePreview` / `OfficeConvertPreview`。预览、下载、AI 解读、AI 修订、版本历史都从这条链取,页面不得自带第二套弹窗或取数。
- **判型与能力表唯一源**:`apps/web/src/lib/file-preview-kind.ts`(`previewKindOf`/`previewExtOf`/`OFFICE_RENDER_EXTS`/`OFFICE_CONVERT_EXTS`/`VIDEO_EXTS` 全仓一份,禁写第二张能力表);MIME/上传别名唯一源 `packages/shared/src/utils/file-mime.ts`,文档能力集合 `packages/shared/src/utils/document-capabilities.ts`,上传键集 `packages/shared/src/utils/upload-policy.ts`,取扩展名只认 `packages/shared/src/utils/file-ext.ts` 的 `fileExtOf`。全清单与唯一 UI 字面投影(知识库 UploadDialog accept 对账等)见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`。
- **永久禁回潮**:在线 Office iframe(`OfficeViewer` / `officeapps.live.com`)、旧 `message-file-preview` 的 `PdfEmbed` / `CsvPreview`、`PdfFilePreview`、以及 `RichFilePreview` 别名层与 `file-preview/index.ts` barrel;后两者已删除,不得重建。
- **独立实现边界**:课堂工作台等独立文档实现只算受限离线回退;要进项目必须接统一办公链,不得自称或冒充统一办公底层。新增 Office 格式只改 `file-preview-kind` 一张表加对应渲染器,不得在页面里按扩展名分支;`packages/shared/src/chat/artifact-turn.ts` 的产物分型表必须同批覆盖 Office 全族,漏登由 `office-single-source.test.ts` 拦截。
- **课堂工作台边界**:`智汇课堂教学工作台.html` 是受限离线回退,只保留打印/PDF 与本地 JSON;不得再内置 Word/Office 导出。需要 Word 一律到统一办公链用 `buildDocx` 生成。
- **Word 导出必须真实 OOXML**:Word 只允许 `apps/api/src/utils/docx-builder.ts` 的 `buildDocx` 生成 `.docx`,Content-Type 为 `application/vnd.openxmlformats-officedocument.wordprocessingml.document`;禁止用 HTML/RTF 改后缀冒充 `.doc`/`.docx`,禁止把 `application/msword` 当新导出。守门:`apps/api/src/utils/__tests__/docx-builder.test.ts` 与 `office-single-source.test.ts`。
- 守门:`apps/web/src/components/media/__tests__/office-single-source.test.ts` 与 `apps/web/tests/preview-stack-unified.test.ts`(blocking)。
- compact 紧凑、elegant 优雅;hover 用 subtle 颜色变化,不要蓝色发光边框;复用 `packages/ui-react` 的 Card/Button/Input/Dialog;状态徽章 draft 灰/published 绿;积分正绿负红。
### 品牌 CTA / 主按钮色同源(强制)
- **唯一写法**:品牌实底 + 其上文字,RN/共享包写 `brand.cta`(底)+ `brand.ctaForeground`(字)成对;CSS 侧 `--color-cta` + `--color-cta-foreground`。黑/白反转:亮=纯黑底白字,暗=纯白底黑字,`.dark` 显式覆盖。调观感只改 `tokens.css` 一处,三端同动,禁止端内单独覆盖或自立 CTA 档(`brand.ctaFill/ctaText` 类混血键已删,不得加回)。跨端 Button 基座唯一源 = `packages/design-tokens/src/button-variants.ts`(`SHARED_BUTTON_BASE/VARIANT/SIZE` 三表,两端 cva 先 spread 再追加,禁止端内抄同档 class string;锁定 `scripts/tests/shared-button-tier-base.test.mjs`)。新增品牌档:先落 `tokens.css` → 同源对账门映射表登记;RN 专属键进 `RN_ONLY_BRAND_KEYS` 须写明理由,豁免项消失同样算红。
### 描边系统:单层 7 线型(强制,2026-12-19 李总拍板单层化)
- **唯一词汇**:全端只有 7 个线型 `divider / container / container-strong / inverse / focus / selected / danger`;CSS 写 `--color-line-<线型>`(值直接写在 `tokens.css` 亮/暗两档,不再有 `--color-stroke-*` 第二套),Tailwind/组件写 `border-line-*` / `ring-line-*` / `outline-line-*` / `bg-line-*` / `text-line-*`,RN 写 `tokens.line.*`(`divider/container/containerStrong/inverse/focus/selected/danger`),小程序写 `border-line-*` 与 `--color-line-*`。契约表 `packages/design-tokens/src/line-roles.ts`;旧 `stroke-subtle/default/strong`、`--color-stroke-*`、`tokens.stroke.*`、`*-stroke-<role>` 工具类已全量删除,禁止回潮。**7 线型是封闭终态,不扩也不砍**:禁止随手新增第 8 个线型,守门 R14 对未知 `--color-line-*` / `tokens.line.*` / `*-line-*` 工具类与 registry 多出条目一律判红;确需新增必须先证明现有 7 个无法表达并同批更新契约表、`tokens.css`、四张派生表、守门白名单与测试。
- **7 线型一览(亮 / 暗)**:

  | 线型 | 用途 | 亮档 | 暗档 |
  | --- | --- | --- | --- |
  | `divider` | 分隔线/嵌套内区最轻线(默认单边) | `rgba(0,0,0,0.06)` | `rgba(255,255,255,0.08)` |
  | `container` | 卡片/面板/控件默认边界 | `rgba(0,0,0,0.12)` | `rgba(255,255,255,0.14)` |
  | `container-strong` | 悬停/强调边界 | `rgba(0,0,0,0.2)` | `rgba(255,255,255,0.24)` |
  | `inverse` | 深色/反色表面上的线 | `rgba(255,255,255,0.2)` | `rgba(0,0,0,0.3)` |
  | `focus` | 聚焦唯一墨档 | `#000000` | `#ffffff` |
  | `selected` | 选中/强调容器 | `#456f88` | `#a3c4d6` |
  | `danger` | 错误态/危险操作 | `#dc2626` | `#ef4444` |

- **不得取墨档**:除 `focus` 外,禁止取 `primary/foreground/text.primary/brand.*` 充当容器/卡片/按钮描边;中性边界一律 `container` / `container-strong`。
- **分层规则(2026-12-18 李总拍板)**:能用间距分不用底色,能用底色分不用线。L1 区域容器透明无四边框(确需断开用单条 `divider`),靠间距 + 区块标题分区;L2 卡片 `bg-card` + 圆角无边框(共享 `Card` / RN `cardSurface`,页面禁手写三件套);L3 浮层/弹层/压图浮卡 1px `container`,强调才用 `container-strong`;控件(输入框/可选块)1px `container`、聚焦 2px `focus`、选中 `selected`;错误控件态才用 `danger`;空态/占位只走共享 `Empty`,页面禁手写 `border-dashed` 框。**状态容器(warning/success/info/brand-ai)不画描边**:改浅底色 `bg-xxx/N` + 图标/文字状态色;品牌金线等装饰线走品牌 token(RN `masterGoldLine`),不借描边状态色。守门 R8:结构标签(div/section/article/aside/header/footer/main/nav/form/fieldset/ul/ol/dl/figure/details)同时含「四边 border + 任意 `border-line-<线型>`」即判区域框(差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增;浮层/交互控件/条件分支/`stroke-exempt:` ≥6 字理由除外)。
- **区域唯一载体 = `Section`(2026-12-18 立)**:区域容器禁写裸 `<div>` 再加框。Web 用 `@ihui/ui-react` 的 `Section`/`SectionHeader`,RN 用 `@ihui/rn-app` 的 `Section`,几何单源 `@ihui/shared/ui/section-spec`。三种合法形态:①透明无框(默认,靠 `SectionHeader` 标题 + 间距分区);②`surface="muted"` 极浅底 + 圆角(需要视觉分组时给**底**不给线;暗色下 1px 细线在 2 倍屏抗锯齿后只剩半物理像素会发脏,极浅底始终成立);③确需断开只画单条 `border-line-divider`,禁四边。零描边承诺由 `packages/shared/src/ui/__tests__/section-wiring.test.ts` 钉住:两端壳正文出现任何 `border*`/`ring*`/`outline*` 即红(`borderRadius`/`rounded-*` 属圆角、不算描边)。Section 刻意不提供 `bg-card` 档——要卡片请用 `Card` / RN `cardSurface`。
- **不得自创中间值**:线型值只在 `tokens.css` 亮/暗两档直写一处;要更淡用 `divider`,不再用 `*-soft` 或 `/N` 透明度表达边界。任何线型一律禁止再叠 `/N`(含不透明强调色);要边界取原值。
- **状态不改宽**:rest/hover/focus/selected 只换颜色不换宽度;三档宽度只在 `packages/design-tokens/src/stroke.ts` 的 `STROKE_WIDTH`(`hairline 0.5/1rpx` 仅发丝线 / `base 1/2rpx` 默认 / `emphasis 2/4rpx` 仅聚焦框/强调容器;小程序 `STROKE_WIDTH_RPX` 1/2/4);RN 聚焦档禁几何键;禁裸宽度数字。
- **focus 例外**:聚焦统一 `line-focus`;CSS 写 `outline-line-focus`(共享 Input/Button 为 outline 四件套),RN 走 `wrapFocusInk(tk)` / `line.focus`。
- **高对比**:高对比块必须同时覆盖 `--color-line-divider/container/container-strong/inverse`(其余 `focus/selected/danger` 为不透明强调色,无需替换);缺一组即等于高对比下描边消失。
- **禁回潮**:历史别名 `border-border/input/ring/light/master-*`、`stroke-field`、`--color-border/input/ring/border-medium/border-light/master-*`、已删的 10 个旧描边角色及 RN `tokens.border.*` 已全量清零(tokens.css 也不留兼容别名),不得重建。守门 `check-border-system.mjs`(R1–R11、R13、R14:7 线型源头直写 + 别名清零/颜色与线型白名单/宽度三档/四表对账/禁 `/N`/豁免带理由/区域容器禁四边描边(差值棘轮)/输入壳双描边/静态壳 CSS/RN 静息卡面描边/页面层手写输入控件禁自带描边/封闭词表拒绝未知线型;行内 `stroke-exempt:`、`border-width-exempt:` 须附 ≥6 字理由)。### 圆角单一源头(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 唯一源 `packages/design-tokens/src/radius.js`(`RADIUS_STEPS` xs2/md6/lg8/xl12/2xl16 + `RADIUS_ROLES`);web/Tailwind 用 `rounded-xs..2xl`,RN 用 `rnRadius.*`/`rnRadiusFor.*`;禁 `rounded-sm`、px/rpx 字面量、`rounded-[任意值]`、本地 `*_RADIUS` 常量;**容器/头像/图标底板一律禁 `rounded-full`、`borderRadius:'50%'`、`border-radius:50%`、`9999px` 等正圆/胶囊写法(仅 ≤14px 装饰点、Switch/Radio 滑块、Spinner 加载环豁免,数字徽章不算装饰点)**;守门 `check-radius-single-source.mjs`(77)/`check-radius-role-conformance.mjs`/`check-rounded-full.mjs`(11,全量档已 blocking,违规 exit 1)。细则见归档。
### 间距单一源头 + 页面垂直/水平留白(强制,2026-12-16 李总定案)
- 唯一真相源 `packages/design-tokens/src/spacing.ts`:`SPACING_STEPS` 档位 + `SPACING_ROLES` 角色;RN 取 `rnSpacing.<step>` / `rnSpacingFor.<角色>`,小程序取 `taroSpacing*`;禁止端内再写 `const PADDING=16` 第二份真相。
- **页面容器留白只走角色**(2026-12-16 实测收口,同日第七轮补完水平叠加):顶部呼吸 = `rnSpacingFor.pagePadTop`(PageFrame 唯一落点,不得回潮成 `rnSpacing.xl` 硬编码);底部留白 = `rnSpacingFor.pageBottom`(PageFrame 对主滚动体取 `max(屏内值, 角色)`,屏内 TabBar 遮挡预留 96 等保留;悬浮按钮遮挡预留写成以角色为基的派生表达式 `rnSpacingFor.pageBottom + rnGeometry.fabBox + rnSpacing.sm`,不写死数字);水平 = `rnSpacingFor.pagePadX`(PageFrame gut 统一供,固定顶部区 `before` 每个子元素由骨架包一层 `paddingHorizontal: gut`,主滚动体由 contentContainerStyle 的 gut 供,两者不叠;独立屏/早期过渡分支用 `screenPad` 角色样式)。**改 spacing.ts 一处,全站页面留白同步** —— 这就是李总要的「改一个数全局都变」。
- **正文透明包装零水平叠层(强制,2026-12-16 第十三轮,李总「那得根治啊,不能再犯」)**:`PageFrame` 已统一给每屏水平 gut,页面正文里任何透明包装容器(`View`/`Animated.View`/`KeyboardAvoidingView`/滚动体等,无底色/描边/圆角/阴影)都不得再自带水平 `padding`/`margin`(含简写、`paddingHorizontal`、左右/Start/End、`marginHorizontal` 与 NativeWind `px-/p-/mx-` 等;`0` 与 margin `auto` 放行);横向行容器只判自身、有面色块/卡片面工厂(`cardSurface*`)为合法内距边界,行内间距用 `gap`,纵向保留 `paddingVertical`/`paddingTop`/`paddingBottom`。结构判据唯一实现 `scripts/lib/rn-page-wrapper-spacing.mjs`(TS AST:从 `PageShell`/`PageFrame` 直接子节点沿竖向流下钻,覆盖滚动体、FlatList 渲染项、局部 `renderX()`/JSX 变量、Fragment、三元、`className`、`as`/`satisfies` 与单行样式块;`PageShell.Header`/`PageHeader`/absolute 浮层/独立屏不判)。
- **全量间距属性 / 共享规格 / 列表分隔器统一走 token(2026-12-16 第十四轮,李总「这种问题太多了 全部分析找出来 统一数值 统一管理」)**:RN 三包生产代码全部 `padding/margin/gap` 属性只认 `rnSpacing.*` / `rnSpacingFor.*` / `0` / 动态值 / token 派生表达式,禁裸数字、`rpx()` 裸数、局部写死间距常量;共享规格 `*-spec.ts` 与 `*-appearance.ts` 里的间距常量必须从 `rnSpacing` / `rnSpacingFor` 派生;列表 `ItemSeparatorComponent` 高度统一 `rnSpacingFor.cardGap`(聊天消息列表特例 `rnSpacingFor.gap`);NativeWind 标准数字间距类(0.5–16)在 `tailwind.config.cjs` 显式映射到 `SPACING_STEPS`,未映射数字键(如 `p-7`)、任意值(如 `px-[16px]`)与退役 `r*` 类一律判红。判据唯一实现 `scripts/lib/rn-spacing-token-guard.mjs`(R12–R14),回归锁 `packages/app/tests/rn-spacing-token-guard.test.tsx`(7 例)。
- 立因、五轮/七轮/八轮/十轮/十一轮/十二轮/十三轮/十四轮迁移取证与 R1–R14 逐条判据全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`「RN 页面留白 R10 与迁移细则」及守门脚本头注。
- 守门 `scripts/check-rn-page-spacing-roles.mjs`(R1–R14;`--self-test` 96 例;已接 pre-commit `--staged`;Windows 长路径分批 + 读不到一律未判定 exit 2);回归锁 `packages/app/tests/page-frame-spacing-roles.test.tsx`(9 例)、`packages/app/tests/page-frame-wrapper-spacing.test.tsx`(11 例)与 `packages/app/tests/rn-spacing-token-guard.test.tsx`(7 例)。应急 `HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1`(须在提交信息写定向说明)。
### 弹层/表单动作按钮层级(强制,2026-12-19 李总定规)
- 弹层固定底栏(`footer`)与表单成对动作行只有两级:**主操作**走默认档(黑底白字)或 `destructive`;**取消 / 关闭 / 返回编辑 / 次操作**在全端(Web 与 RN)一律走 `variant="tertiary"`(灰底无框)或 `ghost`。**禁止用 `variant="outline"` 表示取消/关闭,禁止 footer 内出现任何 `outline`**。立因:编辑资料弹层取消键曾无依据地选了 `outline`(透明底 + 1px 描边),结果描边抢眼、取消比保存还像主操作;取消键的档位必须由动作角色决定,不凭个人偏好自选描边。
- `outline` 只留给工具条/并排的独立功能按钮;`ActionButton` 的 `tone="light"` 等价 `outline`,同样受禁。新建弹层时复用 `BottomPops` 的 `footer` 槽位,先选 `tertiary` 不选 `outline`。
- RN 守门 `scripts/check-rn-ui-single-source.mjs` **R47**(AST 判据:`footer` 属性内任何 `outline` 命中;成对动作行里主操作是保存/确认/导入族、本按钮是取消族且为 `outline`/`tone="light"` 命中;自测 13 例;随 RN UI 单源门自动进提交链与 guardian,RN 与共享应用屏存量已清零,新增即红;确属工具条特例在命中行上方写 `cancel-outline-exempt: 原因`)。
- Web 守门 `scripts/check-web-dialog-outline.mjs`(门 357,AST 同判据:`Footer` 标签或任意 `footer` 属性内 `outline` 命中;Dialog/Sheet/Drawer/Modal/Alert/Popup 内取消/关闭族 `outline` 命中;成对动作行主操作旁的取消族 `outline` 命中;自测 13 例;已接 pre-commit `--staged` 与 guardian;Web 端 363 处底栏/取消键已迁 `tertiary` 清零,新增即红;逃生舱同为行上方 `cancel-outline-exempt: 原因`)。
- 依赖完整性守门 `scripts/check-node-modules-integrity.mjs`:核对 pnpm store 与 `node_modules` 链接/包完整性,退出码 0 完整 / 1 有缺失 / 2 无法判定;支持 `--links`、`--strict`;已接 CI 与 guardian。
- 搜索框单一源守门 `scripts/check-search-input-single-source.mjs`:按端原生各一份实现 —— Web/扩展 `packages/ui-react/src/components/search-input.tsx`(纯 DOM,严禁经 `react-native-web` 转出 RN 实现),RN/共享屏 `packages/app/src/components/SearchInput.tsx`;S1–S6 拦截第二出口、第三实现与手写搜索框;文件级豁免 `search-box-exempt: 原因`;已接 pre-commit 与 guardian。
### 按压容器单节点单 style 与图标/文字对齐(强制,2026-12-19 李总定规,全项目唯一要求)
- **唯一形态**:`PressScale` 必须是一个节点——`Animated.createAnimatedComponent(Pressable)` 同时承载按压手势、缩放 transform、布局与外观,对外**只有一个 `style` 入口**。**禁止恢复 `containerStyle`、禁止在 PressScale 外包一层只负责缩放/定位的容器**;`packages/ui-native/src/press-scale.tsx` 的 `PressScaleProps` 不得再出现 `containerStyle`。
- **为什么定死**:旧双层结构里 `containerStyle` 落在外层 `Animated.View`(只有内层 Pressable 一个子节点),`alignItems / justifyContent / gap / flexDirection` 等布局属性放进去等于失效;内层 Pressable 被标签文字宽度撑开后,固定 64 的图标盒只能贴左,4 字标签图标偏 10dp(20px)、3 字偏 7px、2 字标签比图标窄才碰巧对齐,长期掩盖问题。布局与外观必须在同一个节点上,「图标盒 + 文字」一律写进同一个 `alignItems:'center'` + `gap` 的容器,不得再用 `Text width:'100%' + textAlign:'center'` 掩盖图标偏斜。
- **全项目同类组件同规**:任何新设计/新开发的按压、动效或带包装的容器组件一律单节点单 style;确因平台限制必须多节点时,接口名必须明确区分且内容布局属性只能落在承载子元素的内层节点,同时必须补守门与回归测试。任何 agent 设计开发都不得再引入「外层 containerStyle 看起来能写布局」的第二套入口。
- **落地与守门**:`scripts/check-rn-ui-single-source.mjs` **R48**(`<PressScale>` 出现 `containerStyle`、`press-scale.tsx` 重新出现 `containerStyle` 或 `<Animated.View>` 内包 `<Pressable>` 双节点,新增即红,随 RN UI 单源门自动进提交链与 guardian);回归锁 `apps/mobile-rn/tests/press-scale-single-style.test.ts`。本次全量调用点已迁为唯一 `style`(含「我的」页快捷宫格与「全部功能」整行),大字号档 `quickItemLarge` 同步改为 `flexBasis:'50%'` 真正两列。
### Button 高度档位守门(强制)
- `@ihui/ui-react` 的 `<Button>` 禁止 className `h-*`/`w-*` 覆盖,必须用 `size` 档(**xs 28 / sm 32 / default 36 / lg 40 / auto 自适应；icon-xs 28 / icon 32 / icon-lg 36 / icon-xl 40**；2026-12-30 全端四档整合，2xs/xl/2xl/3xl/icon-2xs/icon-3xs/icon-sm 等旧档已删除);新高度先在 `button.tsx` size 表立档。守门 `check-button-height.mjs`(档位清单动态解析;非显式 `size="auto"` 的按钮出现固定高宽 `h-4…h-24`/`w-4…w-24`、任意 `h-[...]`/`w-[...]`、`min-h-*` 抬高压高、内联 `height:'auto'`、任何 `h-auto` 一律拦;扫描 Web/扩展入口/桌面/Web与RN共享包/小程序/移动端/共享业务屏;小程序 `Button as SharedButton` 别名标签同样入扫,自定义按钮 CSS 类高度统一为 56/64/72/80rpx 四档;`style={styles.X}` 引用的样式对象顶层 `height`/`minHeight`/`maxHeight` 同样入扫(嵌套 `shadowOffset.height` 不算),未显式 `size="auto"` 直接拦)。
- **尺寸抵消类禁止与档位抢尺寸**(2026-12-27 发送按钮被 `h-auto` 压成 32×16 扁条后补):`<Button>` 的 className 不得同时出现 `h-auto`/`w-auto` 与固定尺寸 `h-7…h-24`/`w-7…w-24`;`size="icon-*"` 的图标钮不得在 className 再写 `h-auto`/`justify-start`(会覆盖档位的 `h-8`/`justify-center`);`<Button>` 的 className 不得引用 `ICON_BUTTON_*` 尺寸常量(常量只给原生 `<button>`;尺寸一律走 `size` 档,`<IconButton>` 薄壳也只传 `size` 档)。同判据已并入 `check-button-height.mjs`(宽松取词覆盖模板串/双引号/常量引用,自检正反成对)。
- **`xs`(28px)是小按钮的统一落点**(2026-12-30 四档整合):原 24px 的 `2xs` 已并入 `xs`，全端不再保留 24px 按钮档；操作钮、行内次级动作、工具栏小按钮统一走 `size="xs"`，不再用 className 拼 `h-6/h-7` 覆盖高度。
- **字号差档的按钮不硬套 xs**:`text-size-badge`(10px)与 `text-size-caption`(11px)是密集工具条里有意的层次(徽标/辅助说明),套进 12px 档会放大字号 ⇒ 字号保持各自 className;高度仍走四档或显式 `size="auto"`,不得再用 `h-5/h-6` 压高度。
- **图标按钮尺寸只有一张表**(2026-12-30 四档整合):`packages/design-tokens/src/icon-button.ts` 的 `ICON_BUTTON_SIZES` 四档 = `xs` 28 / `sm` 32 / `lg` 36 / `xl` 40(px 容器);`<Button size="icon-xs / icon / icon-lg / icon-xl">` 逐档引用该表的 `box`/`svg` 字段,不再在 `button.tsx` 里另写一份。
- **图标按钮唯一写法,`<IconButton>` 零消费**(2026-12-13 定案,门 343 第四组判):全项目图标按钮只写 `<Button size="icon-*" variant="icon-muted">`;`<IconButton>` 组件本身已收编为 Button 的薄壳(焦点环/禁用态/图标尺寸全部由基座承担),在 `apps/web` 与 `packages/ui-react/src` 里**新增一处调用即红**。web 侧曾 77 处(73 处常规 + 4 处尺寸被容器挤压的特殊场景)全部迁完、实测消费 0,回潮一次就要重拆 44 个文件。图标尺寸要偏离档位默认值时用 `[&_svg]:size-*` 补偿(例:`icon-xs` + `[&_svg]:size-3` = 28px 容器配 12px 图标),不要为改图标尺寸而退回 IconButton。
### Web 按钮单一源(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- `apps/web` 与 `packages/ui-react/src` 的按钮一律走 `@ihui/ui-react` 的 `<Button>` / `buttonVariants`(图标按钮 `<Button size="icon-*" variant="icon-muted">`,禁新增 `<IconButton>` 调用);裸 `<button>` 命中外观 ≥3 类即红(存量差值棘轮,行内 `button-exempt: <原因>`);无外观可点层唯一出口 `TapTarget`;族根白名单见脚本 `SELF_FILES`;守门 `scripts/check-web-button-single-source.mjs`。细则见归档。
### 中文字体 + 图标垂直对齐(强制)
- web `globals.css` 已有 vcenter 补偿(0.3px,text-xs 0.7px);button/a 内 icon + 文字必须包 `<span>`(`<Button>` 已内置 `wrapRawTextChildren`;手写原生元素须自包);**严禁** `-mt-px` 反向 hack;flex/inline-flex span 豁免补偿。守门 `apps/web/e2e/icon-text-alignment.spec.ts`(|delta| ≤ 0.15px)。
- **数字计数徽章模板(强制)**:`inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-*/… px-1 text-[10px] font-semibold leading-none tabular-nums`,禁止裸 span 手搓。
- **中文截断文字禁止 leading-none(强制,2026-12-31 李总定规)**:带 `truncate`/`overflow-hidden`/`overflow-clip`/`line-clamp-*`/`text-ellipsis` 的元素自身及其祖先不得叠加 `leading-none`(line-height:1 小于中文字形自然行盒,溢出隐藏会裁平中文顶部),让 `text-*` 自带行高生效;仅固定高度且不含截断文字的徽章/图标/数字可用。唯一判据 `scripts/lib/text-glyph-clip-scan.mjs`,守门 `scripts/check-text-glyph-clip.mjs`(364/364p,自检 `--self-test`,已接 pre-commit / guardian 全量 / push 364p / Web 构建 / land-file / object-space-land / 推送中继接收端全链硬门,无跳过变量;规范见 `docs/UI_GUIDELINES.md` §4.7)。
- **控件最小高宽比 1:2.5（强制，2026-12-31 李总定规）**：按钮/页签/分段/宫格控件坚持「上下窄、左右宽」，宽度不设上限，控件宽度 ÷ 高度不得超过 2.5:1（整行通栏 CTA 与输入框例外）；多列网格超限时改小列数、加高 `min-h-*` 或改用标准 `size` 档。唯一判据 `scripts/check-control-aspect.mjs`（guardian 365/365p，自检 `--self-test`，无跳过变量，已接 pre-commit / guardian 全量 / push-gate-check 接收端 / Web 构建 / land-file / object-space-land 全链硬门；规范见 `docs/UI_GUIDELINES.md` §16）。
- **AI 面板输入框底栏不换行不变量(强制,2027-01-01 李总定规「彻底根治 杜绝再发生」)**:引用/添加/实时对话/模型选择/发送这排底栏只许单行 `.ai-input-toolbar-right` 与 `.ai-input-toolbar-actions` 必须 `flex-wrap:nowrap`,模型触发钮 `.ai-input-toolbar-actions > *:has(.model-selector-text)` 必须 `flex-shrink:1`(唯一可压窄出省略号的项),固定锚点(left/actions/send 直接子项)`flex-shrink:0`。立因:模型名很长时底栏被挤成两行导致三条垂直基线错位(篡位),且修复曾被并发整文件写回 `globals.css` 冲掉。唯一判据 `scripts/lib/toolbar-nowrap-guard.mjs`,守门 `scripts/check-toolbar-nowrap.mjs`(guardian 366/366p,自检 `--self-test`,无跳过变量,已接 pre-commit / guardian 全量 / push 366p / push-gate-check 接收端 / Web 构建 / land-file / object-space-land 硬门(旁路入库 CLI 支持 --rev);整文件写回 globals.css 前必须先取最新 HEAD 快照)。
### 文字盒光学居中(强制,2026-12-15 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 10–14px 圆角小文字盒一律光学居中:徽章/菜单行走 `@ihui/ui-react` 的 `<Badge size="md">`,其他小盒用 `h-* + items-center + justify-center + leading-none + pt-px`,位移只走 `<CenteredText>`(禁自写 `transform: translateY`);守门 `scripts/check-badge-vertical-center.mjs`(350)。根因/回归锁见归档。
### 网格列数按容器宽度(强制,2026-12-15 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 可能被放进右侧工作区面板(≈320–480px)的页面,网格列数禁视口断点(`sm:/md:/lg:/xl:`、`min-[Npx]:`),必须 `grid-cols-[repeat(auto-fit,minmax(min(100%,Npx),1fr))]`(卡片类 N=240~260、统计/资讯块 N=150),骨架屏同源;守门 `scripts/check-panel-grid-width.mjs`。例外/已改点见归档。
### 浮层水平居中(强制,2026-12-15 立)
- **默认 center**:按钮/图标触发的下拉、选择器、弹层,面板水平中心必须对准触发器中心(`align="center"`);只有靠近视口左右边缘时才允许 Radix/PortalPanel 的视口 clamp 自动平移,禁止为了“贴边”预先写 `align="start"` / `align="end"`。
- **共享默认**:`apps/web/src/lib/portal-panel-position.ts` 的 `PortalPanelAnchor.align` 默认 `center`;`DropdownMenuContent` 不传 `align` 时也走 Radix 的 center。新增弹层不写 `align` 即可,写 `start` / `end` 必须在行内注明锚点类型(输入框/光标/行尾操作)。
- **例外**:锚点是输入框/搜索框且面板宽度跟随输入框、光标位置的 @ / / 补全、行尾 `...` 操作菜单、图上拓扑节点,可保留 `start` / `end`;按钮触发的模型、智能体、模式、工作区、权限、状态、画布、顶栏加号/生态菜单一律 center。
- **回归锁**:`apps/web/src/lib/__tests__/portal-panel-position.test.ts` 钉住不传 align 时 center,以及 start/end 显式覆盖和左右边缘 clamp。
### 模型行展示名单一源(强制,2026-12-15 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 三种名字(账号池代号 / 路由档位 / 平台前缀)必须拼通道「通道 · 名」,反推不出就老实显示代号、禁编造;真实模型名不加通道前缀,原名非汉字保留官方英文写法,裸代码美化;探活 `down` 的通道默认隐藏;单一源 `packages/shared/src/model-vendor.ts`,守门 `scripts/check-model-row-display-name.mjs`。细则见归档。
### 图标库桶优化陷阱与页面可打开守门(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 要点:`lucide-react` 在 Next 生产桶优化下个别图标(含 `LogIn`)会解析成 `undefined` 致整页崩(HTTP 仍 200);关键 UI 图标用内联 SVG(`LoginGlyph`),危险图标走 `apps/web/src/components/icons/lucide-safe.tsx`;构建后用 `scripts/check-next-build-integrity.mjs` 自检产物、`scripts/check-web-routes-smoke.mjs --errlog <本次日志>` 做路由冒烟;守门 `check-lucide-icon-exports.mjs` / `check-lucide-safe-icons.mjs`;构建期由 next.config.ts 的 `LucideBarrelGuard` 硬闸自动拦未知桶优化失败名字(判据单源 `apps/web/src/config/lucide-barrel-guard.ts`,名单 `scripts/data/lucide-safe-icons-baseline.json`);部署日志用新文件名。改前先读归档全文。
### 页头返回键 / 「更多」入口单一源头(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 返回键/更多入口/箭头只用矢量图标(禁字符 `› » → ‹ ←` 或「返回」两字当箭头);三端唯一实现与豁免通道(`back-label-exempt` 等)、守门 `check-glyph-arrow-icon.mjs`(102)/门 102 S0 见归档。
### 其他 UI 硬规则(强制)
- **分类菜单单一源头(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:RN/共享端分类菜单唯一组件 `packages/app/src/components/category/CategoryMenu.tsx`(收起触发按钮 + 锚定网格面板,无第二形态,各屏禁手写分类 chip/胶囊/下拉);守门 `scripts/check-category-menu-single.mjs`(341)。细则见归档。
- **分类菜单位置锁(2026-12-17 立,S11)**:页面级单轴分类/排序/周期筛选统一放顶部标题栏右侧动作槽(`PageShell.Header` 右侧 / `PageShell actions` / `NavBar.rightAction`),禁止落在正文或 `ListHeaderComponent`;表单字段选择、局部筛选、多轴筛选组留在各自语义区。全仓每处 `<CategoryMenu>` 必须在 `scripts/data/rn-category-menu-placement.json` 逐处登记位置类型,新增/删改未同步或登记 header 却不在页头动作槽一律判红(守门 S11)。
- **空态唯一出口(2026-12-15 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:Web `apps/web/src/components/common/Empty.tsx` ↔ RN `ScreenStates.tsx` 的 `EmptyState` 共用 `@ihui/shared/ui/empty-state-spec` 几何档,屏内禁手写整套空态;RN 唯一实现是 `ScreenStates.EmptyState`;判据 `scripts/check-cross-end-spec-coverage.mjs` 的 `empty-state` 原子。几何档数值见归档。
- **错误态同一份几何(2026-12-15 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:错误态不另立规格、复用空态几何;RN 唯一实现 `ScreenStates.ErrorState`、Web 唯一实现 `apps/web/src/components/common/ErrorState.tsx`;失败提示条走 `AiAlert`/`Alert`,整屏/卡片占位才走 `ErrorState`。细则见归档。
- **手搓空态零容忍(2026-12-15 立,门 344 R31;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:RN 三根面禁自绘空态样式键,一律走 `ScreenStates.EmptyState` 三档(完整/dense/bare);守门 `scripts/check-rn-ui-single-source.mjs` R31(基线 0),留痕豁免 `empty-exempt: <原因>`。细则见归档。
- **Web 空态/表单基座/重复函数体的判据脚本(2026-12-16 补点名,门 89 R4 曾判"文档看不见")**:Web 空态唯一出口由 `scripts/check-web-empty-state-single-source.mjs` 判,Web 表单控件基座由 `scripts/check-web-form-controls-single-source.mjs` 判,重复函数体由 `scripts/scan-duplicate-bodies.mjs` 扫;三枚都已在权威接线点登记,本段把人话用途补进文档 —— 缺了这段,后来者会再造第二套同名判据。
- **骨架屏同一份几何(2026-12-15 立)**:加载占位共用 `@ihui/shared/ui/skeleton-spec`。Web 唯一实现 = `apps/web/src/components/ui/skeleton.tsx`(`PulseLine` = `animate-pulse rounded-md bg-muted`);RN 唯一实现 = `packages/app/src/components/ScreenStates.tsx` 的 `ScreenSkeleton`(`Shimmer` 呼吸透明度 0.55↔1)。**底色一律 `muted` 档**——Web `--color-muted` 与 RN `surface.muted` 同值(#EBEBEB 亮 / #262626 暗),**禁再用 `text.secondary` 叠低透明度**(旧写法骨架块明显偏深,两端不同色,2026-12-15 已改)。list 档几何(头像 40、行距 12、行内 gap 8、主行 16、次行 12)两端同值;`table-row`/`stat`(后台表格)与 `grid`(图片网格)属平台合理差异,不在射程内。骨架块圆角取 `SKELETON_RADIUS_TIER`(md)。
- **图标实绘尺寸单一档(2026-12-15 立)**:`<Icon size={…}>` 只取 `packages/design-tokens/src/typography.ts` 的 `ICON_SIZES` 八档 —— `xs 12 / sm 14 / md 16 / lg 18 / xl 20 / 2xl 24 / 3xl 28 / 4xl 32`,与 Web 的 `h-3`/`h-3.5`/`h-4`/`h-5`/`h-6`/`h-8` 一一对应。**禁再造中间值**(12/13/14/15/16 五种挤在一起肉眼难辨,却是同一屏「图标大小不一」的直接来源):13→14、15→16 已全量归一(169 处 / 54 文件)。与 `GLYPH_BOX_SIZES` 不是同一件事 —— 那个是「Text 里撑盒的字号」,不许互相套用。新增图标只从八档里挑,需要密集工具栏就用 `lg 18` 或 `sm 14`。
- **RN 容器底色分层 + 卡片/徽标/搜索框单一出口(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:四层契约 L0 页底 `surface.bg` / L1 区域容器透明(不铺 `surface.muted`/`surface.inputBg`,靠间距 + 标题 + 单条分隔线分区,不画四边框) / L2 卡片 `surface.card`(禁 `surface.light`,静息无描边) / L3 输入框 `surface.inputBg`;卡片走 `cardSurface(tk)`(静息卡片不画描边,仅浮层/遮罩上的卡片用 `cardSurfaceRaised`),徽标走 `badgeBox`/`badgeTextStyle`,搜索框唯一实现 `packages/app/src/components/SearchInput.tsx`(R27);守门 `scripts/check-rn-surface-layers.mjs`(342) 与门 344(R27/R31)。豁免标记与细则见归档。
- **静息容器去描边(2026-12-17 李总同意执行)**:静息卡片/内嵌块不画描边,靠底色差、投影与间距分层。Web 侧 `bg-card` 卡片不得自带 `border border-line-container/subtle`(共享 `<Card>`、`SelectableCard` 基态、`Tabs` 下划线容器、`DataTable` 外框、骨架屏与批量清理的静息卡已统一去掉);RN 侧静息卡片统一走 `cardSurface(tk)`,手写 `backgroundColor: surface.card + borderColor: line.container/subtle` 的静息卡一律去掉描边(可选项用 `borderColor: 'transparent'` 保留 1px 几何,选中态再上 `stroke-selected`)。描边只保留给有信息承载的场景:输入框/搜索框/下拉、勾选/开关、按钮描边变体、弹窗/浮层/下拉/Tooltip、语义状态(pressed/error/selected/warning/success/info)、画布节点/拓扑、表格内输入与顶部浮动工具条、可点击 chip/链接按钮。判据:容器已有底色差/投影/间距能分层且描边不再承载上述信息 ⇒ 去掉。
- **RN 端 UI 单源(强制,2026-12-11 立,2026-12-12 接进全量档)**:RN 三根面(`apps/mobile-rn/src` / `packages/app/src` / `packages/ui-native/src`)里「同一件事的第二条出口」共**三十档**(R1-R30,2026-12-15 新增 R27 手搓搜索框 / R28 SearchInput 缺 colorScheme / R29 手搓字号 / R30 Button label 无色),存量**全部归零**、现为零容忍 —— **逐条点名与行内豁免名的唯一清单 = `scripts/check-rn-ui-single-source.mjs` 的 RULES 表与头注**(README 那一段已滞后于 R27+,本文件不再抄第二份枚举,§6 单一真相源)。写 RN 代码前先查 `@ihui/ui-native` 与 `@ihui/shared` 是否已有出口,端内禁止再搓一套。守门 `scripts/check-rn-ui-single-source.mjs`(派发 id **344**,blocking;`--staged` 判索引面、否则判 **HEAD 面**、`--worktree` 仅人工),基线 `scripts/data/rn-ui-single-source-baseline.json` 各档为 0 ⇒ 任何新增即红;自检 `--self-test`;应急 `HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1`(须在提交信息写定向说明)。
- **RN 图标尺寸统一 token(强制,2026-12-17 李总定案,门 356)**:所有可交互/列表/顶栏图标只取 `@ihui/design-tokens` 的 `ICON_SIZES` 八档(xs12/sm14/md16/lg18/xl20/2xl24/3xl28/4xl32);空态/结果页/二维码占位这类非交互大号图形走同包 `DISPLAY_GLYPH_SIZES` 三档(md48/lg64/qrCanvas200)。`rnGeometry.glyph*`、`rnType.*.size`(字号)、本地 `ICON_SIZE`/`EMPTY_ICON_PX` 常量、`Loading sizeMap`、`ScreenStates`/`Empty`/`TabBar` 散档一律收编;守门 `scripts/check-rn-icon-sizes.mjs`(派发 id **356**,blocking;AST 判据四类,历史盒子/角标常量留痕白名单),已接 pre-commit `--staged`;自检 `--self-test`;应急 `HUSKY_SKIP_RN_ICON_SIZES=1`(须在提交信息写定向说明)。
- **液态玻璃零残留(强制,2026-12-14 李总定案;2026-12-31 扩到全部产品面;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:彻底不用液态玻璃、一律纯色,Web/共享组件/浏览器扩展/RN/小程序/桌面内嵌页全部禁止 `backdrop-blur*`/`backdrop-[...]`/`backdrop-filter`/`<BlurView>`/`expo-blur`/`@react-native-community/blur` 及结构面半透明底(`bg-card/…`、`bg-background/…`、`bg-popover/…`、`bg-shell-panel/…`、`bg-master-*/…`、任意 `bg-[…]/透明度`、`bg-[…]` 色值内嵌近实心 alpha(如 `bg-[rgba(0,0,0,0.92)]`/`bg-[#ffffffeb]`))、Canvas `fillStyle` 矩形表面填充(如打印页码底板)、鸿蒙 ArkUI `backgroundBlurStyle`/`backdropBlur`,结构面 CSS 令牌(`--color-card`/`--color-background`/`--color-popover`/`--color-shell-panel`/`--color-sidebar`/`--color-master-*` 及 `--panel`/`--panel-N`/`--surface`/`--surface-N`)定义也不得带 `transparent` 或任何 alpha 取值;浮层/提示标签/小按钮/变量底色不得用近实心半透明 `rgba(alpha≥0.8)`、`color-mix(...≥80%, transparent)` 或 `transparent` 占比 ≤20%、`withAlpha`/现代颜色函数/带 TS 类型标注常量映射/多层渐变冒充实底,静态非交互近实心背景类(如 `bg-white/90`、`bg-red-500/95`、`bg-muted/90`、`bg-master-soft/80`、`dark:bg-emerald-700/80`)与通过近实心白色/黑色透明档令牌间接作为背景的写法(如 `bg-[var(--color-black-90)]`、`bg-white-95`、`bg-(--color-white-95)`、`rnCssLight.white98` 用作底色)、渐变停靠点近实心透明类(如 `from-card/95`、`via-[rgba(0,0,0,0.92)]`、`to-info/80`、`from-white-95`、`via-[var(--color-black-90)]`、`from-(--color-white-90)`)、吸顶/吸底(sticky)元素半透明背景类(如 `bg-muted/50`、`bg-cta/5`、`bg-white/[0.06]`)、结构语义标签与共享结构原语(`Card`/`Section`/`TableHeader`/`TableRow`/`thead` 等)静止态任意半透明背景(含 `bg-muted/40`、`bg-primary/5`、`bg-emerald-500/8`)、静态 CSS/HTML 结构容器(`.card`/`.panel`/`details`)半透明底同样禁止(仅悬停等交互态、全屏遮罩与标注“豁免类别”的效果光除外);统一判据 `scripts/lib/no-glass-scan.mjs`(覆盖含 `apps/mobile-rn/App.tsx` 与 `apps/mobile-rn/harmony/*.ets`),测试 `apps/web/src/app-tests/no-glass-implementation.test.ts` 与 `no-glass-surface-alpha.test.ts`,Web 构建前置硬门 `scripts/check-no-glass.mjs`(接入 `scripts/web-prebuild.mjs`)。豁免三类见归档。
- **禁止分割线**:`<hr>`/`divide-*`/单边 `border-t/b/l/r` 当纯分隔线一律禁止,用 `space-y-*`/背景对比替代;结构性边框(容器边框收口、引用块左边框、IDE diff)允许;低透明度单边边框由 `check-no-divider.mjs` WARN;菜单内分隔组件(Radix Separator / DropdownMenuSeparator / ContextMenuSeparator / divider:true)同属禁止,用 DropdownMenu.Label 分组 + 间距替代;带 aria-orientation/指针交互的 role=separator 拖拽手柄为结构性允许项。
- **禁止渐变遮罩**:mask-image/linear-gradient 边缘淡出禁止(`check-no-mask-image.mjs`),用显式 UI 元素替代。
- **禁用原生提示窗**:`title`/`alert()`/`confirm()`/`prompt()` 禁止,用项目 `Tooltip`(`check-no-native-dialog.mjs`)。
- **图标一律图标库**:web `lucide-react`、RN `lucide-react-native`、小程序 `static/images/icons/` lucide 风格 SVG(`node scripts/gen-taro-lucide-icons.mjs <name>` 生成);禁止 emoji 充当 UI 图标(`check-no-emoji-icons.mjs`);**品牌/平台图标必须官方真实图标**(favicon 直取 → Google s2 → favicon.im → 官方 CDN,人工目检;`publish-icons/` 与 footer mono 剪影两套素材禁止混用;`.ico` 仅为兜底)。
- **常驻开关图标画状态、不画动作(强制,2026-11-21 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:带 `aria-pressed` 的按钮真值态必须画开启态图标;置顶族统一用 `apps/web/src/components/common/pin-toggle-icon.tsx` 的 `<PinToggleIcon pressed={…}/>`;守门 `check-toggle-icon-semantics.mjs`。细则见归档。
- **圆角容器内 absolute 子元素避让**:父 `rounded-xl`+`overflow-hidden` 时贴边子元素禁 `h-full/w-full`,用 `top-<radius> bottom-<radius>` 映射(lg→2/xl→3/2xl→4)。
- **浮动弹层内边距四档**:内容面板 `p-3`、菜单列表 `p-1`、轻提示 `px-2 py-1`、复合面板外层零 padding 行级自带;禁止自创中间值,同族组件必须同档。
- **状态栏避让单一源头(97)**:唯一注入点 `apps/mobile-rn/App.tsx` 的 `<SafeAreaView edges={['top']}>`;`packages/app` 不碰顶距;禁 `StatusBar.currentHeight`/`statusBarHeight` 取值与 24..60 魔法顶距;豁免 `statusbar-exempt: <原因>`。守门 `check-statusbar-single-source.mjs`。
- **聚焦反馈(门 212)**:描边的输入/选择控件必须有聚焦反馈,三端各自书写语言全覆盖,证据窗 = 元素自己的属性区;存量按该文件 HEAD 自身棘轮只报数;RN `focusedStyle` 禁几何键。
- **侧边栏可见性三层分治(2026-10-20;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:`adminOnly`/`permission` 管能不能看,`advancedOnly` 只管降噪,禁合并;唯一组合点 `useNavVisibilityFilter`,分档状态源 `apps/web/src/stores/nav-visibility.ts`。细则见归档。
### 跨端样式同步铁律(强制)
- **一键级联入口(2026-11-04)**:改完任一端先跑 `pnpm sync:cross-end`(只读预演),`sync:cross-end:apply` 才落盘;按依赖序跑完派生→落档→造页→重建→校验(段数看 `STAGES`,文档不写死),含 `gen-ui-mirror` 小程序 spec 派生与 web↔RN 屏覆盖/props/措辞三把功能尺。本层零判据,只派发既有器物。
- **跨端样式同步(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:web 与 miniapp-taro 视觉须一致(对账门 `check-cross-end-ui-parity.mjs` 128);单一色值源 `packages/design-tokens/src/styles/tokens.css`,各端副本一律派生态禁手改(守门 36/93);主题与 Tailwind 版本事实见归档。
## 5. 后端约束
- Drizzle ORM 0.38 + postgres-js;Zod 校验请求参数;复用 `packages/auth` 的 authenticate;admin 路由 preHandler 统一校验(roleId ≥ 1);幂等用 `onConflictDoNothing`;slug 自动生成;API 响应统一 `{ code, message, data }`。
- **鉴权面公开化必须显式列举(强制)**:禁止兜底正则放行参数路由(会连静态子路由一起放行,fail-open 崩 500);显式白名单列路径;新增 `/agents/<静态段>` GET 必须同步登记 `AGENTS_PROTECTED_STATIC_SEGMENTS`;游客数据 handler 自证 `status=published` + 脱敏;改鉴权面前全仓 grep 调用方。对外能力白名单对账:`check-public-exposure-list.mjs`(X1 精确 location/X2 站点壳与 docker 壳同批/X3 资格/X4 剥身份头/X7 handler 真解析身份;刻意不接提交链,接了镜像 T6 就红)。
- **模型市场目录是唯一允许匿名的 LLM 端面(强制,2026-12-15 立)**:`GET /api/llm/models` 只在 `apps/ai-service/app/core/jwt_auth.py` 的 `_ALWAYS_PUBLIC` 里按**精确路径**放行,禁写 `/api/llm/` 前缀 —— 同前缀下 `llm/complete`、`llm/verify-key`、`llm/models/sync` 必须继续鉴权。匿名可读的代价由**目录侧 fail-closed 过滤**承担:`list_models` 只有明确查到 `is_system_admin=true` 才下发受限模型,其余(含 `system-worker` 与查询异常)一律按普通用户过滤;改这段必须跑 `apps/api/src/plugins/__tests__/public-paths.test.ts`,并核对「匿名条数 == 普通用户条数、受限泄露 0」。目录快照缓存 30s(`_catalog_snapshot`)只存**身份无关的全量目录**,过滤必须发生在缓存之后,禁止把过滤结果写回缓存。api 侧同批在 `AUTH_PUBLIC_PREFIX_PATHS` 与 `TENANT_BYPASS_PREFIX_PATHS` 各登记精确条目(浏览器从不发 `X-Tenant-Id`,严格模式会 401)。前端免费判据唯一源 = `apps/web/app/(main)/models/helpers/models-format.ts` 的 `isFreeModel`:未上中转站看官方价,上了中转站看**用户实付价**(`relayEffectiveInputPricePer1k`),按张/按秒看单位价,按次/动态成本一律不判免费;统计卡、工具栏「N 个免费」、`free` 快筛三处都调它,禁止各写一份。探活 `/llm/providers/health` 是主动预检(会真打上游),**保持需登录**,前端 `enabled: isAuthenticated`,8s 预算 = 主 5s + 降级 3s(`PROVIDERS_HEALTH_*` 派生,禁硬编码 8000),超预算显示「未探测」而非「不可用」。
- **认证不等于授权(强制)**:归属型记录的入口,令牌主体必须由承载层显式入参传入,不得丢弃、不得从被操作记录反推、不得信客户端自报;身份不得住客户端可整写字段;越权用例必须断言"副作用没发生"并成对留正向对照。出口 `require_request_user_id` / `IDENTITY_METADATA_KEYS` 单源。
- **测试隔离铁律(强制)**:测试一律禁止连生产库(PG 8810/Redis 8811);共享连接池必须 monkeypatch;跑两次 + 行数不变才算通过。
## 5b. `.git` 存续治理(强制)
- **嵌套 ref 存续**:`git update-ref` 对 depth ≥2 嵌套命名空间静默假成功;对齐 `origin/main` 唯一正解 = `git fetch origin main` → `node scripts/git-refs-heal.mjs`(FETCH_HEAD 权威值固化 packed-refs);禁止手工 update-ref/松散直写 origin/main;禁止 `HUSKY_SKIP_COMMIT_LOSS_CHECK=1` 绕 30a。远端 stale 分支出路 = `git-refs-heal.mjs --refresh-remote`(fetch --prune 连期望清单一起摘)。
- **worktree/索引自愈**(`heal-worktree-tracked.mjs`,挂 guardian tick):①恢复被外部删除的跟踪文件(索引==HEAD ∧ HEAD 存在)——**先问删除意图账**:该路径最新一条留痕若仍是 `report-only`(摘标未超 TTL,默认 2h,`IHUI_STAGED_INTENT_TTL_HOURS`)则只报数不代裁;超 TTL 而归属会话已不在 ⇒ 回盘并把逐字路径清单写回同一本账;②对齐幻影漂移(索引==HEAD ∧ 工作区==某祖先版本);③刷新落后索引(逐路径 update-index,绝不全局 reset);**MERGE_HEAD 在 ⇒ 各写索引层整轮让路**。
- **恢复源增量刷新**:`git-backup-refresh.mjs` 由 guardian 每轮先 `--check` 再增量刷——**关键自愈层不得挂在会自己消失的计划任务上**(兜底可以,唯一挂点不行)。
- **派生进程纪律**:`spawn/exec` 一律 `windowsHide: true`(机器级默认钩子 `install-console-window-hook.mjs --apply`,换机必跑;不得因钩子省略逐点参数);**派生 git 必须显式 stdio**(§12g);`NODE_OPTIONS` 钩子文件必须 `.mjs` 且放仓库外。禁弹窗排查先查 `HKCU\Console\%%Startup` 委托键。
## 5c. 溯源水印与生成产物(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 要点:新建源文件必跑 `node scripts/watermark.mjs inject <file>`;禁对含载荷文件做文本级批量改写(先 clean → 改 → inject);三层水印与上游工具生成物豁免细则见归档。
## 5d. 模型密钥引导与 `.env` 回填(强制)
- 密钥不入仓、不入聊天记录。权威来源 = 网盘同步目录 `密钥/模型/`(每厂商一个 txt);盘符不写死,统一走 `scripts/lib/key-dir.mjs`(F→D→E→G→C 取存在者;非 node 调用方走 `node scripts/secret-path.mjs <子目录> <文件名>`,stdout 恒为路径绝不含凭据;候选序解析器必须同时提供「出处」出口 `resolveKeyDirDetailed()`),env `IHUI_MODEL_KEY_DIR` 可覆盖。
- 回填:`node scripts/env-backfill-model-keys.mjs --verify` 巡检 → `--verify --apply` 写盘;只写空值键、绝不覆盖;apply 前自动备份;输出恒脱敏 `前6***后2 (len=N)`;判读只有「鉴权通过」算有效,网络不可达 ≠ key 无效;换机后 ai-service 静默降级首选跑本脚本。node stdout 的中文路径会被 GBK 码页吃掉——凡"读回来继续用"的值,调 node 前 `[Console]::OutputEncoding = UTF8` 并 finally 还原。
## 5e. 运维到人通知 = 邮件单通道(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 要点:告警/运维到人只有邮件一条通道(禁自设每日总量上限);发信经 `apps/api/scripts/notify-deploy-failure.ts`(守门 81);删除类运维动作不推回用户(agent 自己删验);发信量台账 `.ihui-agent/state/mail-send-ledger.jsonl`(守门 224)。细则见归档。
## 5f. 本机构建环境与运维硬事实(强制)
- **本节全文已按门 207 体积清偿整区移入 `docs/AGENTS_ops-facts.md`(2026-12-11,逐字保留、约束效力不变)**;
  内含:pnpm 安装唯一入口与 storeDir、pnpm junction 兜底补丁、Rust/MSVC 注入、chcp 65001、
  `--dev` 中断语义、未签名打包豁免、npm 发布不启 2FA、隧道腿哨兵、tmp 体积哨兵、ProxyCommand 正斜杠、
  回收站被沙箱灌爆的治理与 `C:\DevEnv\clean-run.ps1`。动手改这些链路前**先读该文件**,不得凭记忆操作。
## 6. 验证命令
```bash
pnpm turbo build typecheck lint test          # 全量验证(必须全绿)
pnpm turbo typecheck --filter=@ihui/api   # 后端(必须走 turbo 形态:裸 --filter 绕过依赖图,dist 陈旧报假红)
pnpm turbo typecheck --filter=@ihui/web   # 前端(同上,"^build" 先重建 @ihui/types 等上游 dist)
cd apps/ai-service && mypy app --ignore-missing-imports --strict   # Python 类型
pnpm check:pytest                             # Python 用例唯一入口(透传: pnpm check:pytest -- tests/test_x.py)
pnpm dev                                      # 启动所有服务(端口见 docs/port-management.md)
node scripts/guardian-runner.mjs --only=<id|script>   # 单门直跑的**唯一**入口:走派发层 ⇒ 带门体同代自检;直接 `node scripts/check-x.mjs` 只有 import 判面层的门才自检(存量 48 道见 scripts/data/gate-body-direct-run-allowlist.json,门 312 = check-gate-body-direct-run-coverage.mjs 只许收紧)
```
### 测试提速定稿(强制,禁止回退;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 定稿档与远程缓存口径整段移入归档(改 vitest 配置前先读):web `maxWorkers=8` + `test.deps.optimizer.web`,api `maxWorkers=16`;禁 isolate=false/串行/threads/降预算换速度;turbo 远程缓存已接,token 不入仓。
## 7. 删除/重构安全规则(强制)
删除任何 git 对象(分支/stash/commit/文件)前必答三问:①承载什么功能?②有无等价实现?③无 ⇒ 不可删,先迁移/开发替代。禁止基于"路径不兼容""看起来是垃圾"擅自 drop;stash drop / branch -D 同样适用。
## 8. goal 模式工作流(强制)
- 目标条件硬门槛(单条 ≤4000 字符):核心任务 + 验证标准 + 约束边界 + 质量要求 + 异常处理,缺一拒绝启动。
- 运行时文件:`.ihui-agent/goal-runtime/STATE.md`(状态机 active/paused/achieved/blocked/budget_limited)+ `loop-run-log.md`(逐轮追加)。
- 7 步循环:目标解析 → 单轮执行 → 独立评估(禁模型自评 yes)→ 循环判定(连续 3 轮 no 无进展 ⇒ blocked)→ 最终交付校验 → 状态清除交还 → 摘要入 PROJECT_PLAN + 清理运行时文件。
- 红线:单目标 ≤20 轮;高危操作必须暂停等人工;严禁扩展需求;每轮完整承接上下文;连续 5 轮工具失败 ⇒ blocked。blocked/budget_limited 下**禁止** `git reset --hard`/`checkout .`/`clean -f`;必须在 PROJECT_PLAN 记录现场,回滚决策权归用户。**提交/推送/合并不属"高危操作"**:它们一律由 agent 自主执行(见 §12h 补条),不得借本条停手等批。
## 9. 多端同步开发强制规则(强制)
- **跨端同批交付红线(2026-12-21 李总定规,最高优先级,覆盖本节旧口径)**:任何面向用户的页面、已有页面内新增功能块/面板/入口/订阅流/通知/交互改造,必须 **Web 与 RN 移动端同批开发、同批验证、同批提交**,不是只约束新增路由或新增页面。数据与契约先落 `@ihui/shared`(模型/类型/API/Hook/文案),Web 用 `@ihui/ui-react` 原生组件、RN 用 `@ihui/rn-app` 原生组件分别消费同一份共享逻辑;RN 必须有真实可点入口并走原生界面,禁止 WebView 套壳,禁止只交付 Web 后说「移动端以后补」。纯桌面运维/管理后台可在交付说明明确标注「平台独占:Web 管理端」并说明理由;除该豁免外,缺 RN 同批实现或 RN 验证的提交 = 未完成,不得报完成。改完必须给出 Web 与 RN 两端的验证结果。小程序已于 2026-12-24 由李总恢复维护并准备上线，不再视为退役：涉及用户可见功能时同样按共享逻辑与相同规格对齐，构建与产物验证按常规执行。 守门：`scripts/check-cross-end-same-batch.mjs`（pre-commit 阻塞式，暂存含面向用户 Web 功能代码时必须同批有 RN 非测试原生实现；纯 Web 兼容修复应急跳过 `HUSKY_SKIP_CROSS_END_SAME_BATCH=1` 并在提交信息写「跨端:仅Web(原因)」）。
- 其余端(桌面/扩展/CLI)按任务实际范围同步;API/共享包必须同批支撑 Web 与 RN 两端。平台独占豁免须在 PROJECT_PLAN 或交付说明显式标注;跨端契约对齐不下放。
- **登录/SSO 链路跨端自动同步**:共享登录 UI 只覆盖 mobile-rn,miniapp 登录页独立实现,两端都要动;deep-link scheme:mobile-rn/desktop `ihui://sso/callback`、miniapp `ihui-miniapp://sso/callback`,新增 scheme 同步登记 `SSO_ALLOWED_DEEP_LINK_SCHEMES`;web OAuth 中转页 + `apps/web/app/sso/*` 出口页。
- 守门(warn):`check-multi-end-sync.mjs`(pre-commit 第 21 项)。
## 9b. 单分支开发强制规则(强制)
- 除 main 外禁止新建分支;普通功能/修复/重构/文档一律 main 直接 commit。豁免(逐条点名不静默):`/goal` 的 `goal/*` 临时分支(完成立即删)、48h 在飞窗口内的 PR 分支、**存量** linked worktree checkout 分支及其 origin 镜像(收敛期逐条点名;§12d 已停用新建,不再产生新的 worktree 分支)、镜像远端与幻影引用、stale 远程跟踪引用(出路 `--refresh-remote`)、**`backup/` 与 `ihui-backup/` 引用永不判红**。已合并分支本会话内删净;删未合并分支前必须 tag 备份(§22)。日常 `git fetch origin --prune`。守门:`check-single-branch.mjs`(41,blocking;在飞窗口 `IHUI_SINGLE_BRANCH_GRACE_HOURS`)。
## 10. 交付报告一致性硬约束(强制)
交付报告必须与实际产出一致:声称完成的每条给出验证证据(typecheck/test/守门末行现读),禁止"已完成"却没有对应 diff/测试;报告含后续建议与 P1-P5 优化项时不得与"无后续工作"互斥(判据见 `check-delivery-report-consistency.mjs`)。
## 11. 多 Subagent 并行开发强制规则(强制)
任务分配格式(强制字段):任务目标 / 受影响文件(绝对路径,只允许清单内)/ 禁止修改 / 验证命令(子任务完成后必须自行运行)/ 约束边界 / 交付物。**我方现状格(强制,G-830)**:派单前写明当前分支/HEAD、相关文件在飞状态、已有等价实现;前提自检声明"本格内容按当次实测填写"。门不得读自己(判"前提是否腐烂"的门扫被审面,不扫自己)。
## 12. 多会话并行操作同一仓库强制规则(强制)
- **§12 五条细则(五步法 / git 写锁 / stash 禁止 / 12i 私有索引 / 12j 后台任务台账)已按门 207 体积清偿整区逐字移入 `docs/AGENTS_multi-session.md`(2026-12-11)**;
- **stash 全面禁止**(多会话共享工作区 stash 会吞他人现场)。**跨会话现场隔离一律不得用 git worktree(2026-11-12 停用,机主定案:合并太麻烦)**:出路 = ① 等前席收尾再动同一批文件;② 走 §12i 私有索引通道(`isolated-git.mjs`)pathspec 级隔离——**只隔离暂存区、绝不新建检出**,无需后续合并。凡 `agent-worktree.mjs --create` / `worktree-isolate.mjs new` 一律拒绝创建(§12d)。
- **全工作树口径(强制)**:未提交结论须覆盖全部 worktree;唯一口径 `scripts/check-worktree-status.mjs`(门 281,提交口 `--gate`)。
<!-- 12j 后台任务生命周期已随其余四条一并移入 docs/AGENTS_multi-session.md(2026-12-11)。 -->
<!-- 2026-11-23 门207清偿:12i 两条细则移入 .ihui-agent/archive/AGENTS_trim-2026-11-23.md -->
- **12e 恒红门优先级(强制)**:与提交内容无关的红门唯一结局是人人 `--no-verify` 连带废掉全部守门——**修红不得顺手削判据**;存量未清时上 blocking = 恒红门;升档前置 = 存量归零。
- **12f 恒红门优先级(同日三道实测)**:同型。判据失效的表现永远是安静;凡"文档写了出路"必须实测真跑得通。
- **12g 派生 git 必须显式接管 stdio(2026-10-03 立,EBUSY 实测)**:本机任何派生 git 必须显式写 `stdio`(不写稳定 EBUSY;`shell:true` 经 cmd.exe 100% 复现;绝对路径不是豁免)。样板:`const stdio = opts.input === undefined ? ['ignore','pipe','pipe'] : ['pipe','pipe','pipe']`(带 input 必须 `['pipe','pipe','pipe']`)。判据门:`check-git-stdio-discipline.mjs`(193,括号配平取整个调用、只判属性名不判取值、禁行内豁免,豁免走具名台账)。反向门 `check-spawn-output-channel.mjs`(199):stdio 丢 stdout 又去读 ⇒ 结论恒 null,拦。任何"这行是否必要"的判断必须 ≥20 次成组对照,单次成功不构成"不需要"的证据。
<!-- 区乙 5 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
- 2026-10-30 worktree 回收与 TEMP 清扫那一串补刀(①—④)属**已落地修复的取证叙述**,现判据住在 `scripts/lib/git-guardian-worktree-reap.mjs`、`scripts/scrub-temp-fixtures.mjs` 与各自镜像测试里;整区逐字在 `.ihui-agent/archive/AGENTS_trim-2026-11-04.md`。
- **12h-补:提交 / 推送 / 合并 = agent 自主强制动作(2026-10-30 机主令,凌驾本仓一切"等机主确认 / 待拍板 / 你看要不要"惯例)**:每轮工作收尾**必须**自行走完提交→推送→回读(`local == remote`),需要合并的一律由 agent 依证据自主裁决并执行;**禁止**以"等你决定要不要提交/推送/合并"停手,也**禁止**把"未提交"当作可交付状态。`git push` 仍走本仓既有自动腿(post-commit `git-push-guard.mjs` 自动推送并回读 + `git-push-converge.mjs` 核验),不手写 push。唯一例外 = 与提交内容无关的不可逆破坏面(`reset --hard` / 回滚 / 强推),仍按 §7 / §22 的备份与人工口径。
## 13. 文件修改持久化强制规则(强制)
写盘后必须 Read 验证修改生效,禁止只凭工具返回"成功"就声明完成(缓存/缓冲会让磁盘与预期不一致)。
## 14. Agent 自主验证强制规则(强制)
交付前必须自主运行验证命令(§6)并贴末行现读;禁止把"我写的应该没问题"当验证。
## 15. 工作区卫生强制规则(强制)
- 临时文件一律 `.ihui-agent/tmp/<任务名>/`(gitignored),任务完成清理;路径推导用 `$PSScriptRoot`/`import.meta.url`,禁硬编码绝对路径;ROOT 由脚本自身位置推导,禁 `process.cwd()` 定根(共享工作区 cwd 不可靠,守门 70 镜像 13/14 恒红同型)。
- **15b 项目外落点唯一制**:项目外落点只允许批准目录(`D:\DevEnv\{Temp,logs,backups,cache}` 等);临时夹具唯一落点 `scripts/lib/scratch-dir.mjs`(`mkScratch`/`rmScratch`,工作树同盘 `DevEnv/Temp/ihui-scratch`,**不得** `os.tmpdir()`(TEMP 可能钉 C 盘)、不得落仓库树内(git 夹具会向上逃逸到真仓));两把只读尺子 `check-scratch-root-no-nesting.mjs` / `check-fixture-tmpdir.mjs`。守门 `check-workspace-hygiene.mjs`;`check-temp-landing.mjs` 为配套只读对账工具(未接提交链)。
- **15c/15d 工作树内禁嵌套 git 仓与盘根写入回归锁(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:守门 208 `check-no-nested-git.mjs`、守门 213 `check-disk-root-write.mjs`,均 blocking;细则见归档。
## 16. Push 阶段跨 Agent 改动保护规则(强制)
push 前必须确认远端无并发会话新提交(`git-push-converge.mjs` 六态);非快进一律走 converge,禁止强推;commit 污染防护 = `.husky/commit-msg` 的 `check-commit-scope-consistency.mjs`(跳过 `HUSKY_SKIP_SCOPE_CHECK=1`)。
- **16b 推送协议**:只说「推送」时**第一动作固定为 `git push origin main`**,禁止先预判冲突去跑 merge/converge/读工具源码;仅当 push 以 non-fast-forward 失败才进入收敛,且收敛最多一轮 fetch→converge→重生成派生件(README 数字 `gen-doc-numbers --markdown`、`ui-routes` 钉)→再 push。收敛产物(合并树上的生成文件)用普通 `git add` + `git commit`,不再叠 safe-commit/AGENT_SCOPE。
- **16c 钩子装载位对账**:`core.hooksPath` 必须指向真实存在的钩子目录且 `pre-commit`/`post-commit` 齐备(守门 226 H3)。
## 17. UI 改动验证强制规则(强制)
UI 改动必须真机/真浏览器验证(截图或 e2e),禁止只凭代码审查声明"改好了";web 样式改动 commit message 带 `Verified-DOM:` trailer(`check-style-verification.mjs`,warn)。
- **17b e2e skip / 固定等待**:制度与台账见 §1 与 `apps/web/e2e/SKIP-WAIT-POLICY.md`;裸 skip 或无编号 skip 判失败;固定等待只用于不可观察的计时窗口并紧邻 `// WAIT-POLICY:TIMING-<id>`;守门 311 `check-e2e-skip-wait-policy.mjs`(blocking)。
- **17c 真机自动调试不得改用户方向锁定(2026-12-18 立,李总投诉纠偏)**:自动调试/自动真机验收为统一竖屏截图直接 `adb shell settings put system accelerometer_rotation 0`、`user_rotation 0`,收尾又把 `accelerometer_rotation` "恢复"成 `1`(= 方向锁定被取消、屏幕随重力横竖乱转)——算改坏用户手机状态。规矩:①**优先不改**这两个系统设置,截图是什么方向就按什么方向;②必须临时固定时,动手前先 `settings get system accelerometer_rotation`/`user_rotation` 读出原值存盘(存进会话或 `.ihui-agent/tmp/`),收尾按原值原样写回,禁止写死 `0`/`1`;③恢复后 `settings get` 复验并在汇报里贴读数。
## 18. 启动项目语义(强制)
"启动项目"= `pnpm dev` 全栈(web+api+ai-service);单端启动须显式说端名。`dev`/`dev:clean`/`dev:stable` 三条入口统一走启动器(拿锁在 spawn 前)。
- **常驻服务按需启停(2026-11-10 机主令)**:开发服务只在有人用时跑,收尾必须 `pnpm dev:safe:stop` 停掉;禁止开机自启常驻白占(IHUI-DevStack / IHUI-DevStackWatchdog / IHUI-ImageCDN-Watch 三任务已禁用;自启安装器与看门狗默认拒注/拒复活,判据单源 `scripts/lib/dev-stack-residency-policy.mjs`,仅 `IHUI_DEV_AUTOSTART_OWNER_ALLOW=1` 显式放行)。
## 19. i18n 约束规则(强制)
- 翻译文件语言纯度:zh-TW/ko 阻塞中文残留、ja warn(`scan-i18n-zh-residue.mjs`);en 破损检测 `check-i18n-broken-en.mjs`;parity `check-i18n-keys.mjs`(五语言键集对齐);**新增状态词必须同批补齐五语言**,禁止端内硬编码中文(`scan-hardcoded-zh.mjs` 70,基线棘轮)。
- **JSON 重复键禁止**:JSON.parse last-wins 静默遮蔽;同层重复键守门 `check-i18n-duplicate-namespaces.mjs`(2e-dupns,blocking)。
- parity 绿 ≠ 语种对:逐语种必查 CJK 三族互判 + 扫同名自套一层(`{"x":{"x":…}}`),这两型已由守门 133 `check-i18n-locale-content-language.mjs` 判(blocking,已装车)。
- **i18n 数据驱动键族与占位符族(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)**:数据表键消费统一 `t(item.labelKey)`,新增数据驱动清单须登记 `scripts/data/i18n-data-key-namespaces.json`,守门 2h-datakeys `check-i18n-data-keys.mjs`;值里有 `{var}` 调用缺参即裸键,守门 2i-arity `check-i18n-placeholder-arity.mjs`,改词条五语言同批;新增文案键禁新增模板拼接。细则与补键器物见归档。
## 20. 任务完成硬定义(强制)
6 条全满足才可声明"完成":①代码合入 main 并推送;②验证齐绿(typecheck/build/test);③守门全过;④结清行已按「完成即删」删除(回退档才翻勾);⑤交付报告带证据;⑥**后台任务清零**(`TaskOutput` 枚举 + `TaskStop` 逐项停 + `pnpm bg:close` + `pnpm bg:check` 绿,§12j)。commit 后忘记 push = 协作事故;5 道自动防线:post-commit 自动 push / push-state 跟踪 / converge 核验 / 任务完成定义 / 后台任务台账。工具失联按流程升级,不得静默放弃。
- **"完成"的字面判据 = 远端同步成功(强制,2026-10-30 立)**:上 5 条满足 ≠ 完成;**commit 不算、staged 绿不算、`origin` 与本地不一致不算**。声明"完成"前必须确认 `origin/<branch>` 与本地 `HEAD` 完全一致且推送已落地(核验 `node scripts/git-push-converge.mjs` 六态 = synced)。**禁止把瞬断 / TLS 错误 / 超时当借口提前宣告完成**——2026-10-30 曾误判 `origin` 不可达而过早收口,被用户纠正。遇推送失败:先重测连通性 → 循环 `fetch → converge → push` 直到 `origin` 与本地一致,或配自动化兜底重试,**不得口头宣称完成**(参照本仓 §20 收尾核验 + §22 推送协议)。
## 21. 功能开发同步更新 README 规则(强制)
触发:新增功能模块/API 路由/页面/端能力。强制动作:同 commit 更新 README(功能说明 + 使用方式 + 所属端),缺一视为交付事故;豁免:纯内部重构/修复。守门(warn):`check-readme-sync.mjs`、`check-readme-table-integrity.mjs`。
## 22. 防止 commit/push/merge 提交丢失硬性规则(强制)
- 任何丢 commit 风险操作(reset --hard/checkout ./clean/filter-branch/rebase)前:先备份(tag `backup/cleanup-<date>-<branch>` 本地+远端双留),再操作;**已合并分支删除同样先确认远端在**。
- 守门 30a `check-commit-loss-guard.mjs`(blocking):reflog 50 步 + 远端 tag 校验 + tag 可达性 + **悬空 commit 30 天窗维**(2026-10-11 立:近 30 天内新产生且无 `lost-commit/*` 备份的悬空 commit 阻塞,须先 `git tag lost-commit/<name> <hash>` 再 commit;超窗只报数 = §29 人工 GC 存量;时刻读不到 ⇒ 保守算窗内照拦;`--window-days 0` 回全量语义,`--strict` 问责存量)。tag 自动同步 + 全命名空间一致性校验:`sync-lost-commit-tags.mjs`(`--check` 比名字 + SHA,覆盖全部命名空间;仅本地/同名 SHA 分歧/备份族仅远端 ⇒ exit 1,非备份族仅远端只告警;本脚本不在提交链注册表,post-commit 只跑 `--auto-push`);永久档案 `docs/lost-commit-archive.md`。
- reset 丢失的 commit 永久记录于 tag;守门 100 `check-merge-addition-loss.mjs` 拦合并吞掉对侧独有新增(A1:P ∈ 某父 ∧ P ∉ 基底 ⇒ P 必须 ∈ 结果;默认只判未入 origin/main 的合并,增量台账判到一次);守门 168 `check-merge-deletion-resurrection.mjs` 拦本侧删除被合并写回(DR1/DR2;豁免 = 提交信息 `intentional-delete:` 或具名 allowlist)。归并修复出口 `scripts/union-converge.mjs`(集合运算:本侧整树 ∪ 对侧自改路径 ∪ 活文档行级 union;落地前零丢失自证;`--take-ours` 是声明式例外,必须逐条附两版取证)。
## 22b. staged-typecheck 闸门(2026-08-18 立)
全量 include + 错误过滤:暂存面 typecheck 必须全量 include(临时 tsconfig 摘 include = 假绿),错误按白名单过滤;退出码约定:0 成功 / 1 业务失败 / 2 脚本自身异常。守门集成 + 镜像 `check-staged-typecheck.test.mjs`;红线:禁止临时缩小 include 面消红。
## 22c. 镜像常量守门模式规范(2026-08-18 立)
- **三步根治**:①源脚本 export `__test__ = { 核心函数 }`;②镜像测试 `import { __test__ as X } from '../source.mjs'` 直接用生产判据;③守门 `check-staged-typecheck-mirror-sync.mjs` 三阶段检测 export/key/import 锚点。**禁止在测试里复制一份判据常量**(必然漂移;跨门判据 `check-test-judge-not-replicated.mjs` 191,warn,行内出口 `judge-replica-exempt`)。
- 通用形态锁:镜像测试还须断言"注册条目 blocking+skipEnv 成套(装车证明读 HEAD 面 runner)""未注册时头注不得自称已接线""全 runner id 不得重复(反查法)"。
## 22d. `isDirectRun` 模式规范:ESM 脚本"双形态"入口守护(2026-08-18 立)
`.mjs` 工具脚本需同时支持 CLI 直执行与被 import,顶层直接 `main().catch(...)` 会让测试 import 时触发主流程副作用。模板(底部顶层,export 之后):
```javascript
import { pathToFileURL } from 'node:url'
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  })
}
export const __test__ = {/* 暴露给测试的核心函数 */}
```
红线:`main()` 必须是 async/Promise;禁手拼 `'file:///' + process.argv[1]`(Windows 反斜杠永不匹配,必须 `pathToFileURL`);守卫放顶层不放 main 内部;`.cjs` 不适用(用 `require.main === module`)。跨门判据 `check-direct-run-guard.mjs`(194,blocking,差值棘轮,豁免只走具名台账 `scripts/data/direct-run-guard-exemptions.json`,无行内豁免)。
## 23. `.gitignore __*` 规则静默忽略 `__tests__/` 教训(强制)
`.gitignore` 的 `__*` 规则会静默吞 `__tests__/` 目录且 `git status` 完全不显示。硬规矩:项目内测试目录用 `tests/`;新建目录前 `git check-ignore -v <path>` 确认不被忽略;守门 `check-test-paths.mjs` 拦被吞的 `__tests__/`。同理警惕 `.cjs` 静默忽略(NODE_OPTIONS 钩子必须 `.mjs`)。
## 24. 新增功能决策口径(2026-10-23 机主强制令修订,原"须用户确认"流程作废)
触发 = 引入 PROJECT_PLAN 清单之外的新能力。强制动作改为:**agent 深度分析 → 直接选定最优建议/最优推荐方案 → 执行落地 → 补登记 PLAN(结清注记写明决策与依据)→ `feat:` 前缀**。原"暂停 → `AskUserQuestion` 确认 → 显式同意后才开发"流程**不再适用**——机主已强制要求所有原属"等拍板"的决策由 agent 代裁代执行。红线不变项:禁止伪装成修复绕过既有判据、禁止留"写完了你看下要不要"式半成品等人验收;拿不准的多方案一律按证据选**最优且可回退**的一档执行,落选方案与理由写进 commit message。PLAN 已有条目细化、纯修复/重构/测试/文档仍按原口径直接执行。
## 25. `verify-*.mjs` / `verify-*.ts` 临时验证文件归档规则(强制)
临时验证脚本放 `.ihui-agent/tmp/<任务名>/`,禁止放 apps/* 根目录或 `.ihui-agent/` 根目录,禁止 commit,禁止留 v1/v2/v3 版本号后缀;`git add` 只加本任务文件。豁免:正式守门脚本(`scripts/check-*.mjs`)、测试文件、已纳 CI 的 `scripts/e2e-*.mjs`。守门:`check-verify-tmp-files.mjs`(warn)。
## 26. C 盘防护强制规则(强制;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 要点:开发工具缓存/临时目录一律指 D 盘(家目录工具态 junction 改道);禁硬编码 C 盘路径作写入目标(守门 `check-c-drive-paths.mjs` 45 / `check-c-drive-pollution.mjs` 93);盘根写歪项用 junction 封口不删;递归枚举/删除先判 `ReparsePoint` 防穿透;改 runner/package.json/CI 逐块核对 diff。细则见归档。
## 27. PowerShell 7 强制规则(强制)
## 28. 根目录整洁铁律(强制)
一级目录只允许 `check-root-dir-clean.mjs` 白名单内条目(配置/标准文档/`AGENTS.md`/`PROJECT_PLAN.md`/标准目录);禁止在一级目录生成 .log/.html/cookies/截图/ad-hoc 脚本,临时产物进 `tmp/`/`logs/`;新增合法条目必须显式改白名单随 commit 提交;指向 `D:/DevEnv/{Temp,Logs}` 的 junction 由 `isSealedLink` 放行(实体目录照旧红);任务收尾跑 `node scripts/check-root-dir-clean.mjs --staged`;被忽略的一级条目纳入只告警层。守门 44(blocking,跳过 `HUSKY_SKIP_ROOT_DIR_GUARD=1`)。
## 29. dangling commit 备份策略(2026-08-19 立)
- `commit-loss-check` 检出的悬空 commit 一律备份为 `lost-commit/*` tag 再继续;保留期 **30 天**,GC 由维护者人工触发(守门不擅自删 tag):确认工作区 clean → 列 tag 预演 → 删 → 验证 `git fsck --unreachable`。红线:不推 origin 之外的 mirror;GC 前未确认 clean = 丢工作;一次删 >1000 tag 后必须 fsck 验证再 push;本节定稿后修订走新小节,不回头改。
## 42. React SyntheticEvent 闭包陷阱(强制)
React 事件对象的 `e.currentTarget` 在 handler 返回后置 null:异步回调(setTimeout/promise/memoized 闭包)内**禁止访问 `e.` 任何属性**;同步作用域先缓存字段(`const id = e.currentTarget.dataset.id`)或用 ref 管理 DOM。守门:`check-event-closure-leak.mjs`(42,blocking,括号配对提取异步回调首参搜 `e.X`)。
## 30. 代理与会话面的状态词汇与撤销语义(强制,2026-09-27 立)
- 状态词汇是一等契约:子智能体六态、后台进程六态、阶段性回复三键、截断提示文案,必须走 i18n 五语言同批补齐,禁端内硬编码。**两套撤销语义分离**:代码 `rollback`(回检查点)与会话 `revert`(撤销一次回答及副作用)不得共用标签;机器代批拒绝后必须留人工放行入口。**钩子无终态不得渲染成"完成"**(没有终态就写"已完成" = 本仓最高频失效型)。
## 附加强制条款(2026-09/10 收口;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 原 12 条(豁免验过才免 / 会话状态 / 工作队列死亡机制 / 提示块唯一出口 / shared 非 Node 宿主纯度 / 声明必须有消费者 / 批量写计数诚实性 / provider 健康四档单源 / 迁移正文不可变 / 元运维巡检 / 跳门留痕)整区移入归档;对应门 `check-prompt-injection-registry.mjs`(129)、`check-declared-policy-has-consumer.mjs`(121)、`check-batch-write-count-honesty.mjs`(134)、`check-ops-patrol.mjs` 等以 runner 现值为准,动手前先读归档。
## 关键参考文档
| 文档                      | 说明                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `PROJECT_PLAN.md`         | 唯一任务计划文档(必读)                                                                       |
| `.ihui-agent/archive/`    | 历史归档(只读;含本次压缩前完整原文 `AGENTS_full-pre-compact-2026-10-14.md`)                  |
| `docs/architecture.md`    | 系统架构文档                                                                                 |
| `docs/port-management.md` | 端口注册表(88xx 段;端口表描述部署形态,不判引擎存在性——判引擎先读应用自己的 DSN 再看监听归谁) |
| `docs/UI_GUIDELINES.md`   | UI 规范(§3.1 圆角角色、§4.6 图标对齐算式)                                                    |
| `docs/learning-assets.md` | 学习资产登记(新增/删除工作流必须同步)                                                        |
## 守门脚本速查(压缩索引)
<!-- 2026-12-16 门207清偿:本节逐门速查条目(门 334/336/337/防膨胀/横向边线/RN 强调色/worktree 运行面等)与「不迁的三条硬约束」原文已整区逐字移入 .ihui-agent/archive/AGENTS_trim-2026-12-16.md;门名全量清单见 README.md「守门门名全量清单」,逐门判据见 docs/GATEKEEPERS.md,档位/跳过变量以 scripts/guardian-runner.mjs 现值为准。 -->
- **已接线门点名(门 89 R4 双向可见,改名/下线前先补行)**:`check-ai-empty-state-coverage.mjs` `check-alert-identity-volatility.mjs` `check-cross-end-tokens.mjs` `check-disk-root-hygiene.mjs` `check-env-drift.mjs` `check-miniapp-css-landing.mjs` `check-miniapp-taro-style-parity.mjs` `check-miniapp-tokens-sync.mjs` `check-nav-dead-links.mjs` `check-prod-bundle-shadow.mjs` `check-public-path-probe.mjs` `check-rn-accent-surface.mjs` `check-semantic-icons.mjs` `check-service-binary-paths.mjs` `check-watermark-coverage.mjs` `check-worktree-runtime.mjs` `check-web-avatar-single-source.mjs` `check-image-border-single-source.mjs` `check-desktop-computer-actions-parity.mjs` `check-rn-header-actions.mjs` `check-share-single-source.mjs` `check-tooltip-single-source.mjs` `check-i18n-production-preflight.mjs` `check-chat-toolbar-parity.mjs` `check-desktop-shell-controls-single-source.mjs` `check-i18n-glossary.mjs` `check-i18n-icu-syntax.mjs` `check-miniapp-form-controls-single-source.mjs` `check-static-html-controls-single-source.mjs`。
- **表单控件单源门点名(2026-12-30,门 89 R4 双向可见)**:`check-web-form-controls-single-source.mjs`(覆盖 Web/扩展/共享 Web 基座 F1-F3,仅 input/textarea/native-select 三枚基座文件可各自保留原生标签;自检 `--self-test`;应急 `HUSKY_SKIP_WEB_FORM_CONTROLS=1`)、`check-desktop-shell-controls-single-source.mjs`(桌面静态壳 button/input/textarea/select D1-D7 必须加载 shell-controls.css,含 button 与表单控件基座/focus-visible/disabled,动态创建控件的壳脚本引用页同样纳入;自检 `--self-test`;应急 `HUSKY_SKIP_DESKTOP_SHELL_CONTROLS=1`)、`check-miniapp-form-controls-single-source.mjs`(小程序 M1-M10 输入走 FocusField、选择器走 FormPicker、开关/单选/复选走 @ihui/ui-native;自检 `--self-test`;应急 `HUSKY_SKIP_MINIAPP_FORM_CONTROLS=1`);另补点名 `check-chat-toolbar-parity.mjs`、`check-i18n-glossary.mjs`、`check-i18n-icu-syntax.mjs`;`check-web-button-single-source.mjs` 扫描面同步扩展到 `apps/extension` 与共享 Web 基座,按钮裸 `<button>` 自搓外观及 Web/共享基座 `document.createElement('button')` 动态按钮未走 `buttonVariants` 基座新增即红;`check-static-html-controls-single-source.mjs`(服务端渲染/独立静态 HTML 页 S1-S5:TS 生成页调用共享 `staticHtmlControlsStyleTag()`,独立 HTML(含 Service Worker 离线兜底页与桌面离线兜底页)同步共享基座块且块须位于首个 `<style>` 之前,制品 HTML 包装器/运行时注入器(含评论面板、PWA 离线页、JSX 外壳、OG 注入)调用共享 `ensureStaticHtmlControlsStyleTag()` 或 `staticHtmlControlsStyleTag()` 注入基座(包装动态控件与 Shadow DOM 同样不得绕过),扩展 content script 用 `staticHtmlControlsScopedCss()` 以容器作用域复用同一基座(不全局污染宿主页面),S4 还自动识别扫描面内 createElement 动态创建原生控件的文件,S5 要求桌面 Rust 注入脚本(如内嵌浏览器阅读模式)动态创建的原生控件类各自保留 `cursor:pointer`、`:disabled{cursor:not-allowed}` 与 `:focus-visible` 聚焦环并纳入推送接收端拦截;自检 `--self-test`;应急 `HUSKY_SKIP_STATIC_HTML_CONTROLS=1`)。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
## 23. 桌面零窗口铁律:部署只准投递 marker(强制,2026-11-27 立;全文见 `.ihui-agent/archive/AGENTS_trim-2026-12-16.md`)
- 任何 agent/自动化会话不得直跑 `deploy\win\ihui-deploy.ps1`(会弹可见控制台);唯一入口 `node scripts/prod-deploy-now.mjs --no-wait`(Session 0 的 `IHUI-DEPLOYLOOP` 无窗执行);人工自己终端排障可直跑。
- **origin 单远端逐 sha 同源(强制，旧代码托管平台已彻底弃用并删除)**:任何“推送 / 收尾 / 完成”的硬判据是 `local HEAD == origin/main`;唯一收尾出口 `node scripts/git-push-converge.mjs --branch main`,只读复核 `node scripts/check-remote-parity.mjs --branch main`;禁只推其它分支或未推送就宣称完成,分叉先收敛,禁强推;完整口径 `docs/git-remote-parity.md`。项目愿景原文见归档。
> 2026-11-28 门 207 体积清偿：本区原 56 条逐门说明（17,372 字节）已整区逐字移入 `.ihui-agent/archive/AGENTS_guardian-index-2026-11-28.md`；下方只保留门名与脚本入口，判据/档位/豁免以 `scripts/guardian-runner.mjs` 与 `docs/GATEKEEPERS.md` 现值为准。
- **两端同名组件 props 对账由门 288 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **小程序交互卫生由门 290 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **web↔RN 措辞一致性由门 291 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **API 端点扫描(生成器,非门,2026-11-09)** — `scripts/scan-api-routes.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **A8 黑腿探测器(2026-11-04)** — `scripts/lib/autonomy-leg-liveness.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **读准防线元门点名(R4,2026-11-07)**；判据与档位见 `docs/GATEKEEPERS.md`。
- **门名点名(R4 去后缀同名命中面;2026-11-18 由 7 条历史重复行合并为一枚并集,门名一枚未减,并补登 320/守夜人两门)**；判据与档位见 `docs/GATEKEEPERS.md`。
- **临时派生检出寿命由 Y-71 判** — `scripts/check-temp-worktree-lifetime.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **屏/路由/小程序页登记同步由门 302r 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **298/346** — `scripts/check-staged-downgrade.mjs`、`scripts/check-icon-button-accessible-name.mjs`；判据见 `docs/GATEKEEPERS.md`。
- **207 体积对账**；判据与档位见 `docs/GATEKEEPERS.md`。
- **门名点名(R4)全量补登(2026-11-22,共 294 枚)** — `scripts/guardian-runner.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **防膨胀器物存活由门判** — `scripts/check-bloat-guards-alive.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **横向边线单一源由门判** — `scripts/check-horizontal-gutter.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
## 守门脚本速查(压缩索引,2026-12-03 移入归档)
原 18KB 逐条索引已整区移入 `docs/AGENTS_guard-index-archive-2026-12-03.md`,避免逐字注入面超预算。
查询与执行唯一入口:`node scripts/guardian-runner.mjs --only=<id|script>`;档位与应急跳过变量以 runner 及各门脚本现值为准。
<!-- 2026-12-11 体积清偿:本节原 357-359 行(品牌 Logo 门 333 / 禁止分割线 / 空态 AI 入口覆盖)与 §114「其他 UI 硬规则」、§318(325 行空态 AI)逐字重复,整三段移入 .ihui-agent/archive/AGENTS_trim-2026-12-11.md;门名与判据以 runner / 门体现值为准,不另立第二份。 -->
<!-- 2026-12-11 体积清偿:RN 容器底色分层原在本节有第二份(23 例旧版),与 §114 的 26 例新版逐字冲突 ⇒ 删旧留新,以 §114 那份为唯一正文。 -->
- **RN 图标尺寸统一 token(强制,2026-12-17 李总定案,门 356)**:所有可交互/列表/顶栏图标只取 `@ihui/design-tokens` 的 `ICON_SIZES` 八档(xs12/sm14/md16/lg18/xl20/2xl24/3xl28/4xl32),顶栏独立动作图标统一 `4xl(32)`(2026-12-17 三轮定档:20→24→28→32,返回键同档);`<Button>` 内图标按四档口径统一收口:四档一律 `md(16)`,`icon-xl`→`xl(20)`,顶栏动作例外 `4xl(32)`。空态/结果页/二维码占位这类非交互大号图形走同包 `DISPLAY_GLYPH_SIZES`(md48/lg64/qrCanvas180);Text 里撑盒的 emoji/文字字形走 `GLYPH_BOX_SIZES`(xs22/sm26/md32/lg36/xl40/2xl48/3xl56/4xl60/hero64/decorSm120/decorLg160),不得与 `ICON_SIZES` 互套。`rnGeometry.glyph*`、`rnType.*.size`(字号)当图标尺寸、裸数字、本地 `ICON_SIZE`/`QR_SIZE` 常量、图标描述对象/默认参数里的数字、图标样式 `fontSize` 取 `rnType`、`QRCode` 不走 `DISPLAY_GLYPH_SIZES` 一律收编;守门 `scripts/check-rn-icon-sizes.mjs`(派发 id **356**,blocking;AST 判据 A–F 覆盖 JSX size/描述对象/默认参数/常量/样式 fontSize/Button 子树,历史盒子与角标常量留痕白名单),已接 pre-commit `--staged`;自检 `--self-test`;应急 `HUSKY_SKIP_RN_ICON_SIZES=1`(须在提交信息写定向说明)。