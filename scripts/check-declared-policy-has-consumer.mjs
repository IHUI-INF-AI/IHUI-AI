#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门:「策略/契约的声明必须有非测试消费者」对账(2026-09-26 立,第八批 8F/8A 取证落地票)
//
// 在修什么(本仓最高频失效型:"造好没装车"):
//   1. `apps/cli/src/sessions/state-store.ts` 的 `DEFAULT_MAX_AGE_MS`(7 天会话保留策略)与
//      `pruneOldSessions()` —— 实测全仓零非测试调用方,一条"已声明、从未执行"的保留策略;
//   2. `packages/types/src/tool-contract.ts` 的 `ToolResultBudgetContract` 与契约谓词
//      (`mayWriteWorkspace`/`touchesExternalWorld`)—— 非测试面零 importer(注释提及不算)。
//   这类声明在类型系统、typecheck、lint 里全都不红:写下来 = 看起来存在,执行 = 无人保证。
//   本门把「声明 ↔ 消费者」变成机器事实:**策略/契约一类的声明必须有非测试消费者**。
//
// 判据形态(按本仓实际取,宁窄不误报;判不出的只报数不判红):
//   C1 策略常量:顶层 const/let/var 名含 MAX_AGE / MAXAGE / TTL / RETENTION 族(大写-下划线形态,
//      故 camelCase 的 `artifactRetentionDays` 不误纳;非导出的模块私有常量也立案 ——
//      "已声明、从未执行"最常见就是这种);
//   C2 名字含 `BudgetContract` 的任何顶层声明;
//   C3 `packages/types/src` 里 `export interface|type *Contract(s)`;
//   C4 `packages/types/src` 里 `export function (may|should|must|can|touches|requires)[A-Z]…` 谓词;
//   C5 任意扫描根里 `export function (prune|cleanup|purge|expire|sweep)[A-Z_]…` 清理函数
//      (8F A8F-6:"每个保留策略必须有可指认的触发消费者")。
//   C6(G-816043)i18n 码表键:`packages/i18n/messages/<面板>/<lang>.json` 里**五语言全有**
//      的键,反查全仓生产面发射点 —— "有译文却零生产者"是 C1~C5 都看不见的一种未接线。
//      零发射 ⇒ 未接线(按面板归 `…/<面板>/en.json` 计数,走同一棘轮;动态拼键只报数)。
//   C7(G-816034 ①②)工厂族:任意扫描根里**导出**且名字形如 `create*Handler` / `create*Transport`
//      的**工厂**(本票立项的那一格:造好没装车 + 带着绿灯测试却零生产调用方 —— C1~C5 看不见它:
//      它既不是 TTL/预算常量、也不是 `*Contract`、也不是 `(prune|cleanup|…)` 清理函数)。
//      立案要**两条**都成立:① 名字 `^create(非小写)…(Handler|Transport)$` 且 `export`;
//      ② **定义形态读得出是工厂**(函数声明,或 `const/let = function|箭头`,允许中间夹返回类型标注)。
//      ②就是票面那条「同词不同义」的落地:**不得按名字一律算候选** —— 同名的
//      `interface`/`type`/`class`/对象初值/方法都判"不是工厂"(实测真仓两处正是这一型:
//      `apps/api/src/plugins/upload-scanner.ts:270` 的接口字段、`apps/api/src/services/email-service.ts:100`
//      的 `createTransport(opts…)` 方法,连顶层声明都不是);名字命中但**声明行读不出初值**
//      (如 `export let createXHandler`)⇒ **报数并逐条点名、不立案**(判不了 ≠ 判没有,也 ≠ 判红 ——
//      与本门 C6 对"判不了"的既有口径同一:动态拼键/歧义绑定只报数;把它并进 exit 2 会让一种合法
//      写法成为与任何提交无关的恒红门,§12e)。真正让 C7 落**未判定**的是"集合根本推不出来":
//      扫描根文件在判定面取不到内容 ⇒ undetermined ⇒ exit 2(不记绿,沿用本门既有那条)。
//      定级**沿用本门既有口径**,本票不升级:全量档只报数不判红、`--staged` 与 C1~C6 走**同一条**
//      perFile 棘轮(新增即拦、存量不追)。升 blocking 的前置 = 该族存量清零(§12e:与任何提交
//      无关的恒红门只会逼人 `--no-verify`、连带废掉全部守门)。
//      新族的存量读数由 judge() 的 `factory` 字段当场给出(候选数 / 零生产调用方逐条点名 /
//      读不出形态逐条点名),全量档打印在 C7 行,`--json` 里同名可读。
//      现读(2026-11-01,HEAD 面,default 链装车后重跑):候选 21 / 零生产调用方 2 / 形态读不出 0。
//      这 2 条(`createTaroTransport`、`createTaroStreamTransport`)全是下面"已知限制"里
//      "取用面从第一个顶层声明起算"那一型 —— 消费者真在生产面(apps/miniapp-taro/src/app.tsx
//      第 55/56 行的模块级调用),只是写在第一个顶层声明(第 127 行)之前。
//      2026-10-05 那次读到的"零生产调用方 6"本次只剩 2 条;其余 4 条本轮未逐条取证是"接上了"
//      还是"声明已摘",不在本票射程内,故只报差额不编成因。
//
// "接线"的算法(与守门 64/115 同族的收口点):
//   - 消费者 = **生产面文件**(扫描根 apps/*/src + packages/*/src;测试面整面排除:
//     `**/tests?/**`、`**/__tests__/**`、`*.test.*`、`*.spec.*`、`**/e2e/**` —— "组件自带测试
//     会让孤儿全绿"是登记在案的失效型;scripts/ 是工具层,按名扫字符串不算 runtime 消费者);
//   - 引用必须**成链**:消费者要有指向声明方模块的 import 绑定(specifier 能对上声明文件的
//     基名/父目录/所属 `@ihui/<pkg>` 包名),且导入名(或其别名)在 import 语句之外被真的用到;
//     **注释与字符串里的提及一律不算**(本仓"看起来有、其实没装车"最高频形态就是注释提及);
//     文件自己还声明同名符号 ⇒ 不算消费别人的(同名不同物,如 apps/api 也有自己的 listSessions);
//     `export { X } from` 纯 re-export 不算消费者(barrel 不消费)。
//   - **default 链**(2026-11-01 扩认链,治"已接线误报未接线"):default 导入**不带符号名**
//     (`import D from './m.js'` 与 `import D, { a } from './m.js'` 两种形都记成 default 槽位绑定),
//     而种子表按具名符号建 ⇒ `imported='default'` 永远命中不了任何顶层声明,传递闭包断在
//     **模块入口**这一环。实测代价:apps/api 的 9 枚策略常量插件/路由本体都在跑、
//     `server.ts` / `routes/index.ts` 逐条 default 取用,门照样判它们未接线
//     (阳性对照:`plugins/ab-testing.ts` 的具名导出同一判据下天生绿 —— 差别只有 default/具名)。
//     正解是**只扩认链**:把 default 导入接到"声明文件的 default 虚拟宿主",该宿主的声明体
//     引用由 parseFile 现算,后面走的还是既有的"声明体边 + 传递闭包",不新写第二套闭包。
//     default 导出形态按本仓实测三形收:`export default <标识符>` / `export default <expr>(…)`
//     (如 `export default fp(plugin, {`)/ `export default function|class NAME`,外加
//     `export { X as default }`;语句跨度=括号配平归零即止,撞上下一条顶层声明立刻收口。
//     既有三条判序**一条不松**:① 消费者面仍只含生产扫描根;② 必须 `G.uses.has(local)`,
//     只 import 不取用照旧不算;③ G 自己声明了同名 `local` ⇒ 归属歧义不认(default 是保留字,
//     两个文件各自的槽位不构成"同名不同物",故比对落在**绑定名**而不是导入名上)。
//     另加一条比具名**更严**的归属尺 `specResolvesToModule`:specifier 的最后一段必须就是
//     声明文件基名(目录 barrel 只在声明文件基名为 `index` 时才认)—— 具名那把 specCompat 允许
//     "父目录段命中",对带符号名的具名导入有第二道过滤,对不带符号名的 default 导入不够
//     (否则 `./plugins/tenant.js` 会顺带点亮同目录另一枚文件的槽位 ⇒ 假绿)。
//     反向锁(--self-test D 组):default 声明体没引用那枚常量 ⇒ 照旧红;模块没有 default 导出 ⇒
//     照旧红;取用写在注释里 ⇒ 照旧红;变异对照 M5/M6 关掉外部消费或闭包 ⇒ 必从绿退回红。
//   - **传递闭包**:同文件内"甲的声明体引用了乙"记一条甲→乙边;甲被生产面消费 ⇒ 乙也算被消费。
//     这是保留策略的真实形状:常量喂给 prune 函数、prune 挂在写生命周期点、写入口被命令面 import。
//     没有闭包,"给签名默认值接一处调用"的正常修法会被误判红;有了闭包,它仍拦得住
//     "整条链没有任何外部入口"的死声明 —— 两条变异对照(--self-test M1/M2)分别禁用
//     no-closure 与 no-external-refs 一支,已接线夹具必须从绿退回红,否则那条分支是恒真摆设。
//   - **C6 的接线**(i18n 键反查生产点):发射形态按本仓实际 ——
//     `const t = useTranslations('chat')` / `await getTranslations('chat')` 按**变量名**绑 ns
//     (嵌套 ns 带点照收);`t('key')` / `t.rich|raw|markup('key',…)` ⇒ 全键 = ns + '.' + key;
//     `t(`items.${x}`)` ⇒ 静态前缀 `ns.items.` 覆盖其下所有键;`` t(`${x}`) ``/`t(表达式)`/
//     动态 ns ⇒ 计动态报数(不接线、不判红 —— 判不了 ≠ 判没有);同文件同名变量绑两个
//     不同的 ns ⇒ 计歧义报数,同样不接线。运行时各端词包经 packages/i18n/src/loader.ts 的
//     mergeMessages **深合并成一棵树**,故发射点全键与任一面板词表同串即算接线(跨面板
//     不区分,这是运行时的真实形状)。
//   - **C6 的第二族发射形态**(非 next-intl,cli/miniapp-taro/mobile-rn/extension 的真实形状):
//     `import { t } from '…i18n…'` ⇒ `t('全键')` 直发;`import { i18n }` ⇒ `i18n.t('全键')`;
//     `import { translate } from '…i18n…'` ⇒ `translate('key',…)` 单参形与
//     `translate(messages,'key',…)` 双参形(mobile-rn/extension 各占其一);
//     `const tt = useTt()` / `const { t } = useI18n()` 钩子返回的取词函数。
//     这族全按**根 ns**处理:字符串实参本身即全键;specifier 认 "i18n" 字样
//     (next-intl 不含,不撞)。残余不可见形(如 extension 里"本地包装函数再转 translate"
//     的中转层、未绑定接收者的 `deps.translate('key')`)如实登记为已知限制。
//   - **C6 的第三族发射形态**(静态键表,2026-10-16 补):`const NAV_LABEL_KEY: Record<…, string> = { x: 'nav.x', … }`
//     这类**表值全是全键字符串字面量**的常量表,被 `t(表[表达式] …)` 索引调用 ⇒ 表内每个键
//     算接线。这是 d72e9ccf42 钦定的治理模式(NAV_LABEL_KEY 枚举 124 键 / NAV_GROUP_KEY /
//     THEME_LABEL_KEY / VALIDATION_I18N_KEY / COMMAND_LABEL_KEY 全族),此前判据只认
//     `t('字面量')`,把该族一律计"动态" ⇒ 门漏认真实发射点,新增 nav 键被误判未接线。
//     接线要两条都在:① 表声明行 `const NAME: … = {` 且对象体**逐个值**都是字符串字面量
//     (非字面量值整表不认,防 `= Math.random()` 这类假表);② 同文件有 `NAME[表达式]` 作
//     next-intl t/rich/raw/markup 或根 ns 取词函数的实参(表值按**全键**记,与第二族同口径)。
//     模板/字符串里的
//     伪提及不可见(同一台扫描器,数据区天然排除)。遮噪面与第一族同源:表值是 ' / " 字符串,
//     会被提取为数据区 ⇒ 内嵌伪调用同样不可见。已知限制:表值用模板串(含常量拼接
//     `` `${VALIDATION_NS}.min` ``)时不计入静态键(只认 ' / " 字面量);跨文件表
//     (COMMAND_LABEL_KEY 在 lib/、消费在组件)同文件判定不了 —— 两型都归"计动态报数"
//     的老路,方向仍是漏报不假绿,由棘轮与全量档只报数兜住。
//   - **C6 的第四族发射形态**(静态前缀+变量拼接,2026-11-01 补):`t(PREFIX + '.' + key)` /
//     `` t(`${PREFIX}.${x}`) `` / `t('a.' + b)` —— 前缀必须是**同文件 `const` 静态字符串常量**
//     (含常量拼接链,见 evalStaticExpr 三形判序)才算前缀覆盖;整链可求 ⇒ 按全键接线;
//     求到一半停在不可求值部分 ⇒ 静态前缀;开头就读不出 ⇒ 照旧动态。改前这类真实发射点全部
//     判动态/伪键,是"有译文零生产者"假阳性 11753 的主要在册失效型之一(禁整批删词包)。
//   - **C6 的第五族发射形态**(注入型取词器,2026-11-05 G-816043 补):`t` 不是本文件自己取的,
//     而是由调用方注入 —— `function X({ t }: Props)` / `({ t }) => …` / `const { t } = props` /
//     `props.t('x')` / `const { t } = useContext(X)` / `const t = useContext(X).t` /
//     `const t = useXxxTranslator()` / 显式 `t: TFunction` 参数。packages/app 的共享屏把 `t`
//     当 prop 收(WalletScreenProps.t),前四族不认 ⇒ 这些屏的发射点全判未接线,词表加键就被
//     棘轮拦(2026-11-05 实测 mobile-rn 未接线 2664 → 948)。**每一种都必须认出来源**;
//     认不出来源的裸 `t(...)` 计入 `undetermined`(只报数、不接线、不判绿),
//     变异对照 `mutate=no-injected` 让正例退回红(镜像 T17 端到端钉同一条)。
//
// 判据不会恒红(本仓反复付学费换来的一条):存量走**棘轮**,锚点 = 该文件在 HEAD 自身的
// 未接线数 —— 只拦"这次改动把未接线加回来了",不追仓库既有债。与改动无关的 blocking 红
// 只会逼人 `--no-verify`,连带废掉全部守门。
//
// 三种取材口径(同 70/77/83/98/101/103/112/113):
//   缺省(全量)判 HEAD blob(报存量清单,不判红;`--strict` 才按"存在未接线"判红,供 CI 问责);
//   `--staged` 判索引 blob(被审内容判索引、锚点判 HEAD,两面各判一次再逐文件比对);
//   `--worktree` 仅人工逃生舱;`--staged` 与 `--worktree` 同给 ⇒ 判死;
//   任一候选文件内容取不到 ⇒ exit 2「无法判定」(既不冒红也绝不记绿);
//   判定面枚举到 0 个扫描根源文件 ⇒ 判死(空扫不记绿)。
//
// 存量重述(2026-11-01 本票二次现读:扫描根扩到 app/extension 生产根 + C6 第四族拼接装车后;
//   改判据面必须同枚重述,不留旧数):
//   HEAD 面(C1~C5 + C7)候选 214 → **215**(+1 = apps/extension/entrypoints/content.ts 的
//   CTX_POPUP_TTL_MS,入面即判未接线,成因见"已知限制"Wxt 入口条),未接线 9 → **8**:
//   消掉的 2 处正是本票扩根要治的误报(models-api.ts PROVIDERS_HEALTH_SUMMARY_TTL、
//   llm.ts cleanupSyncHistory,真实消费点都在 apps/web/app/(main)/**,已实测逐字节取用);
//   新增 1 处即上面那枚。余 7 处构成与上一档相同(真未接线 4:internal-service-ticket /
//   category / side-task-lifecycle / constants;判据仍看不见 3:createTaro* 2 枚 + login-intent 1 枚)。
//   C7 候选 21 / 零生产调用方 2 一字未动。i18n(C6)未接线 11750 → **11518**(-232):
//   其中 -228 来自发射点面并入 apps/extension/{entrypoints,lib}(extension 面板 415→229),
//   -4 来自第四族(拼接前缀)覆盖;动态拼键 1086 → 1093(改前 `t('a.'+b)` 被误记成伪全键,
//   现诚实归入可判定/动态两桶,动态数反而上升是**读数更实**不是退步)。扫描面 5274 → 7770 文件。
//   (2026-11-01 同日另两枚 packages/auth 存量由旁席提交 9fb6fee7a8 清偿,不记在本票账上。)
//
// 已知限制(如实登记,不以豁免遮):
//   - specifier 兼容判定只认"文件基名 / 直接父目录 / @ihui/<pkg>"三种链形,更深的 barrel 跳数
//     不追(失误方向是把"已接线"错判成"未接线",由棘轮与全量档只报数兜住);
//   - **行域启发式的反向尾巴**(2026-11-01 写 D7 夹具时实测到,方向是**假绿**,与本票其余
//     "更严"型限制相反,故单独点名):`uses`/`edges` 按"最后一个不超过本行的顶层声明"认宿主,
//     而 `export default X` 这类**顶层表达式语句**不是声明 ⇒ 它那一行被算进**上一条声明**的行域,
//     凭空产生"上一条声明 → X"这条边。夹具里的表现:声明序为 `…export function clearDemoCache(){}`
//     再 `export default demoPlugin` 时,只取用 clearDemoCache 的消费者也会把 demoPlugin(及其
//     引用的 DEMO_TTL)带绿。本票**不改它**(动行域规则会连带换掉 C1~C5 与闭包全部的现读数,
//     且 default 链装车后这一型已不再是把已接线判成未接线的理由),登记为独立一票:
//     出路是把顶层表达式语句的行域收口到"下一条声明或本语句结束",不是给门加豁免。
//   - **取用面从该文件第一个顶层声明起算**(`parseFile` 的 uses/edges 先要认出一个 host):
//     写在所有顶层声明**之前**的模块级调用(入口文件最常见的 `setTransport(createXTransport())`
//     形态)不被认成消费者。这一条自 C1~C5 立项就在,方向同样是"把已接线判成未接线"(更严),
//     由棘轮与全量档只报数兜住;本票**不改它** —— 动 `uses` 的收集范围会换掉既有四族与 C6 的
//     现读数,那是另一枚票的活(改哪一面都要同枚重述存量)。现读(2026-11-01,HEAD 面)命中这一型
//     的仍是那两条:`apps/miniapp-taro/src/utils/api-client-transport.ts:32 createTaroTransport`
//     与 `apps/miniapp-taro/src/utils/taro-stream-transport.ts:46 createTaroStreamTransport`
//     —— 消费方 `apps/miniapp-taro/src/app.tsx` 第 55/56 行真在调(`setTransport(createTaroTransport())`
//     / `setStreamTransport(createTaroStreamTransport())`),而那两行位于该文件第一个列 0 顶层声明
//     (第 127 行 `function NetworkStatusHandler()`)之前。
//   - **遮噪器不认识正则字面量**(2026-11-01 实测登记,本票不改):`maskCommentsKeepStrings`
//     只按 ' / " / ` 三种定界符走,正则字面量里的反引号会被当成模板起始 —— 从那一行起整段被
//     当"模板内容"抹白。实测落点 `apps/miniapp-taro/src/pages/user/index.tsx` 第 201 行
//     `{line.replace(/```/g, '')}` 起,该文件 1560 行里 **1006 行代码被抹白**,第一个列 0 顶层
//     声明也因此只读到第 176 行 ⇒ 第 771 行 `consumeLoginIntent()` 的真取用根本不进 `uses`,
//     `stores/login-intent.ts` 的 `LOGIN_INTENT_TTL_MS` 因此被判未接线。方向是"把已接线判成
//     未接线"(更严),但这是**另一枚缺陷**(遮噪器层,不是取用面/链形层),动它要连带重述四族
//     与 C6 的现读数,本票不顺手改;登记在此供后续票取用。
//   - **消费者面 `apps/*/app/**` 盲区已清(2026-11-01 本票扩根)**:扫描根(候选+消费者+发射点
//     同面)已并入 Next.js App Router 目录与 Wxt 生产根 `apps/extension/{entrypoints,lib}`;
//     此前被误报的 models-api.ts / llm.ts 两枚已现读转绿。**新增盲区(如实登记)**:Wxt 入口
//     模块以 `export default defineContentScript({ … })` 注册、天然无 import 方,写在回调对象内的
//     同文件取用无法经"外部消费种子"点亮闭包 ⇒ `apps/extension/entrypoints/content.ts:48
//     CTX_POPUP_TTL_MS` 判未接线(实测 456-460 行 setTimeout 真在用它,属"看不见"档非"真未接线")。
//   - **C6 第四族的静态前缀只认同文件 const**(2026-11-01 立):`import { NS } from './x'` 再
//     `t(NS + '.' + k)` 的跨文件常量前缀不求值(求值要引模块解析器 = 第二台词法器);let/var、
//     同名两定义、含转义的字面量、模板内非裸标识符插值一律不认 —— 方向恒为漏报不假绿。
//   - 类型可达 ≠ 运行时供给:接口字段把某契约类型引到位,闭包会判"已接线"。
//     "工具字面量到底有没有供 contract(含 resultBudget)"由守门 111 按同族判据管,两门互补。
//   - C6(G-816043):「有值」只认票面五语言(en/ja/ko/zh-CN/zh-TW)全有,缺任一语言的面板
//     整面板跳过并报数(不静默算绿);import 别名(`useTranslations as ut`)与内联调用
//     `(await getTranslations('ns'))('key')` 形态不追(本仓 src 实测零使用,追了会扩误报面,
//     失误方向是把已接线判未接线,棘轮兜住);模板前缀覆盖可能偏宽(`items${i}` 连
//     itemsFoo 一起盖住)—— 宁可少红不假绿;泛用变量名(如 t)若还兼作他用会误接线,
//     同由全量档只报数与棘轮兜底。
//   - C7(G-816034):形状判据读的是**遮噪后的顶层声明行**(与 C1~C5 同一份 parseFile 面,注释与
//     字符串里的同名提及因此天然不可见),只看这一行:`= …` 换行才写初值的读成"非工厂"(漏报方向)、
//     一行多个声明符只读第一个(同上)、`= 别的工厂调用`(如 `= composeHandlers(…)`)读不出返回类型
//     也归"非工厂"。名字命中而**整行没有 `=`** 的 ⇒ 报数逐条点名、不立案(不判红也不 exit 2,
//     理由见上面 C7 那段与 §12e);出路是把它写成函数形态或就地赋值,不是给门加豁免。
//
// 手动:
//   node scripts/check-declared-policy-has-consumer.mjs                # 全量(HEAD)报存量
//   node scripts/check-declared-policy-has-consumer.mjs --staged       # 提交链(索引 vs HEAD 锚点)
//   node scripts/check-declared-policy-has-consumer.mjs --strict       # 存量问责档(CI)
//   node scripts/check-declared-policy-has-consumer.mjs --self-test    # 判据自检(零副作用)
// 紧急跳过:HUSKY_SKIP_DECLARED_POLICY_CONSUMER=1

import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  Undetermined,
  assertRepoRoot,
  catBatch,
  gitRaw,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'
import { requireFlagValue } from './lib/flag-value.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
/** ROOT 由脚本自身位置推导(§15,不得写死盘符) */
const ROOT = resolve(HERE, '..')

export const SELF_SKIP = 'HUSKY_SKIP_DECLARED_POLICY_CONSUMER'
const GIT_TIMEOUT = 120000
export const FACE_NAME = { head: 'HEAD blob', staged: '索引 blob', worktree: '工作树(逃生舱)' }

/**
 * 声明候选与消费者共用的扫描根:各端/各包的 src 面 + Next.js App Router 的 app 目录
 * (`apps/<端>/app/…`,2026-11-01 本票扩根,主席逐条实测)+ Wxt 扩展的非 src 生产根
 * (`apps/extension/entrypoints|lib`)。
 * 扩根前 app 目录结构上不可见,两枚已接线声明被误报未接线
 * (models-api.ts 的 PROVIDERS_HEALTH_SUMMARY_TTL、llm.ts 的 cleanupSyncHistory)。
 * 覆盖面只扩不缩;desktop 无非 src TS 生产根(src-tauri 是 Rust,不吃本门扩展名)。
 * scripts/ 是工具层,刻意不入面。
 */
const SCAN_ROOT_RE =
  /^(?:(?:apps|packages)\/[^/]+\/(?:src|app)\/|apps\/extension\/(?:entrypoints|lib)\/)/
const SRC_EXT_RE = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/
/** 测试面:消费判定与候选判定整面排除 */
const TEST_FACE_RE = /(?:^|\/)(?:tests?|__tests__|spec|e2e)\/|\.test\.[^/]+$|\.spec\.[^/]+$/

export function inScanRoot(p) {
  return SCAN_ROOT_RE.test(p) && SRC_EXT_RE.test(p) && !TEST_FACE_RE.test(p)
}

/**
 * i18n **发射点**扫描根(2026-10-16 补):在 `apps|packages/<端>/src/` 之外再认
 * `apps|packages/<端>/app/`。
 *
 * 为什么必须另开一根:C6 的消费者面原先与 C1~C5 候选面共用 `inScanRoot`,而 Next.js
 * App Router 的页面源码住在 `apps/web/app/**`(不是 `apps/web/src/**`)⇒ 整目录被排除在
 * 发射点扫描之外。后果是把**真实接线**判成未接线:页面里 `const t = useTranslations('ns')`
 * + `t('键')` 明明在发射,门一个数都不认,于是「往语言包加键」这一正当动作被棘轮判红
 * (实测:监控大屏 `admin.wallboard.*` 116 键全部被计为未接线)。这与门头注自认的失误
 * 方向一致 —— 只能改判据,不得靠跳门。
 *
 * 只放宽**消费者**面一节自 2026-11-01 本票起并入候选面(SCAN_ROOT_RE 同形扩根,主席实测授权);
 * 本判定保留为两面并宽的同一集合,仍供 analyze() 的入面清单与 staged 变更过滤使用。
 * (历史:app 目录曾只入发射点面,页面级导出被判"候选面外"——见 SCAN_ROOT_RE 头注的扩根理由。)
 */
const I18N_SCAN_ROOT_RE =
  /^(?:(?:apps|packages)\/[^/]+\/(?:src|app)\/|apps\/extension\/(?:entrypoints|lib)\/)/

/** i18n 发射点入面判定(与 inScanRoot 同排除规则,只换根目录那一段)。 */
export function inI18nScanRoot(p) {
  return I18N_SCAN_ROOT_RE.test(p) && SRC_EXT_RE.test(p) && !TEST_FACE_RE.test(p)
}

// ==================== 候选声明的形态(C1~C5 + C7,宁窄不误报)====================

/** C1 策略常量:大写-下划线族的 MAX_AGE / MAXAGE / TTL / RETENTION */
export function isPolicyConstName(name) {
  return /(?:^|_)(?:MAX_AGE|MAXAGE|TTL|RETENTION)(?:_|$)/.test(name)
}
/** C2 名字含 BudgetContract 的任何顶层声明 */
export function isBudgetContractName(name) {
  return name.includes('BudgetContract')
}
/** C3 packages/types 里以 Contract/Contracts 结尾的导出类型 */
export function isContractTypeName(name, rel, exported) {
  return exported && rel.startsWith('packages/types/src/') && /Contracts?$/.test(name)
}
/** C4 packages/types 里情态动词开头的导出谓词函数 */
export function isPredicateFnName(name, rel, exported) {
  return (
    exported &&
    rel.startsWith('packages/types/src/') &&
    /^(?:may|should|must|can|touches|requires)[A-Z]/.test(name)
  )
}
/** C5 任意扫描根里清理族导出函数(prune/cleanup/purge/expire/sweep 前缀 + 紧跟大写/下划线/结尾) */
export function isCleanupFnName(name, exported) {
  return exported && /^(?:prune|cleanup|purge|expire|sweep)(?:[A-Z_]|$)/.test(name)
}
/**
 * C7 名字形如 create*Handler / create*Transport 的**导出**工厂(G-816034 ①②)。
 * 宁窄:`create` 之后不得紧跟小写(故 `createdHandler` 这类巧合不命中),结尾恰为
 * Handler/Transport(故 `createHandlerFactory`、复数 `…Handlers` 都不命中 —— 复数更像集合而非工厂)。
 * 名字只是**第一道**,第二道是 declShape(见下):同词不同义不得按名字一律算候选。
 */
export function isHandlerFactoryName(name, exported) {
  return exported && /^create(?![a-z])[A-Za-z0-9_$]*(?:Handler|Transport)$/.test(name)
}

// 工厂的"定义形态"三态(判据只读**声明行**这一条语法事实,不引第二台词法器):
//   'factory'     ⇒ 函数声明(含 async),或变量声明且初值是 function/箭头(允许中间夹返回类型标注)
//   'not-factory' ⇒ 明确不是工厂:interface/type/enum/class、对象/数组/字面量/别的调用
//   'unknown'     ⇒ 名字命中但声明行读不出形态(如 `export let createXHandler` 整行无初值)
// 落子规则:not-factory **不立案**(宁窄,失误方向是漏报)、unknown **报数并逐条点名但不立案**
// (判不了 ≠ 判没有,也 ≠ 判红 —— 与本门 C6 的"动态拼键/歧义绑定只报数"同口径),
// factory 才进候选集。
export const DECL_SHAPES = ['factory', 'not-factory', 'unknown']
/** 变量初值写成 function / 箭头才算工厂(`: T` 返回类型标注可以夹在参数与 `=>` 之间) */
const FACTORY_INIT_RE =
  /=\s*(?:async\s+)?(?:function\b|[A-Za-z0-9_$]+\s*=>|\([^)]*\)\s*(?::[^=]*)?=>)/

/**
 * 声明行 ⇒ 工厂形态三态。`kind` 是 TOP_DECL_RES 命中的规则号
 * (0=function / 1=const|let|var / 2=class / 3=interface|type|enum)。
 */
export function declShape(line, kind) {
  const l = String(line ?? '')
  if (kind === 0) return 'factory'
  if (kind === 2 || kind === 3) return 'not-factory'
  if (kind !== 1) return 'unknown'
  if (FACTORY_INIT_RE.test(l)) return 'factory'
  return l.includes('=') ? 'not-factory' : 'unknown'
}

export function candidateKinds(name, rel, exported, shape = 'unknown') {
  const kinds = []
  if (isPolicyConstName(name)) kinds.push(exported ? 'policy-const' : 'policy-const-module-private')
  if (isBudgetContractName(name)) kinds.push('budget-contract')
  if (isContractTypeName(name, rel, exported)) kinds.push('contract-type')
  if (isPredicateFnName(name, rel, exported)) kinds.push('predicate-fn')
  if (isCleanupFnName(name, exported)) kinds.push('cleanup-fn')
  // C7 只收"读得出是工厂"的声明;同名而定义是类型/对象/方法的 ⇒ 同词不同义,不立案。
  if (shape === 'factory' && isHandlerFactoryName(name, exported)) kinds.push('handler-factory')
  return kinds
}

// ==================== C6 维:i18n 码表键 ⇒ 反查生产点(G-816043)====================

/** 词表路径:packages/i18n/messages/<面板>/<lang>.json(7 面板 × 5 语言) */
export const LEXICON_RE = /^packages\/i18n\/messages\/([^/]+)\/([^/]+)\.json$/
/** 「有值」口径 = 票面五语言全有(宁窄:翻译不全的半成品键不立案,防误报) */
export const LEX_LANGS = ['en', 'ja', 'ko', 'zh-CN', 'zh-TW']

export function isLexiconPath(p) {
  return LEXICON_RE.test(p)
}

/** 词表嵌套 JSON ⇒ 点路径叶子集合(标量/数组/null 都算叶子;空对象不出路径) */
export function flattenLexicon(value, prefix = '', out = new Set()) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    if (prefix) out.add(prefix)
    return out
  }
  for (const [k, v] of Object.entries(value)) flattenLexicon(v, prefix ? `${prefix}.${k}` : k, out)
  return out
}

/**
 * 静态字符串表达式求值(第四族取词形态的前置算子,2026-11-01 立)。
 * 从 src[from] 起读 `部分 (+ 部分)*` 拼接链,部分只认三形:
 *   '…' / "…" 字符串字面量(含反斜杠转义一律不认,宁漏报)、
 *   `…${IDENT}…` 模板(静态段直收;插值必须是 consts 表里**先前已求值完**的裸标识符)、
 *   裸标识符(必须命中 consts 表)。
 * 返回 null = 开头就读不出是字符串表达式(不当前缀用);
 * 返回 {value, complete, end}:complete=false 表示链在某个不可求值部分停下,value 为停下前的静态前缀。
 * 方向恒为**漏报不假绿**:任何读不懂的形态落 dynamic,绝不外推前缀。
 */
function evalStaticExpr(src, from, consts) {
  let i = from
  let acc = ''
  let complete = true
  for (;;) {
    while (i < src.length && /[ \t\n]/.test(src[i])) i++
    const c = src[i]
    if (c === "'" || c === '"') {
      let j = i + 1
      let raw = ''
      let closed = false
      let escaped = false
      while (j < src.length && src[j] !== '\n') {
        if (src[j] === '\\') {
          escaped = true
          raw += src[j] + (src[j + 1] ?? '')
          j += 2
          continue
        }
        if (src[j] === c) {
          closed = true
          break
        }
        raw += src[j]
        j++
      }
      if (!closed || escaped) return null
      acc += raw
      i = j + 1
    } else if (c === '`') {
      let j = i + 1
      let stopped = false
      for (;;) {
        if (j >= src.length) return null
        const d = src[j]
        if (d === '\\') return null
        if (d === '`') break
        if (d === '$' && src[j + 1] === '{') {
          let k = j + 2
          let depth = 1
          let inner = ''
          while (k < src.length && depth > 0) {
            if (src[k] === '{') depth++
            else if (src[k] === '}') {
              depth--
              if (depth === 0) break
            }
            inner += src[k]
            k++
          }
          if (depth !== 0) return null
          const im = /^[A-Za-z_$][\w$]*$/.exec(inner.trim())
          const val = im ? consts.get(im[0]) : undefined
          if (val === undefined) {
            complete = false
            stopped = true
            break
          }
          acc += val
          j = k + 1
          continue
        }
        acc += d
        j++
      }
      if (stopped) return { value: acc, complete: false, end: src.length }
      i = j + 1
    } else if (/[A-Za-z_$]/.test(c ?? '')) {
      const wm = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 120))
      const val = consts.get(wm[0])
      if (val === undefined) return { value: acc, complete: false, end: i }
      acc += val
      i += wm[0].length
    } else return null
    let p = i
    // 收尾只跳行内空白(不得吃换行:调用方靠"值结束于分号/换行/文件尾"这条硬判序拒收多声明符行)
    while (p < src.length && /[ \t]/.test(src[p])) p++
    if (src[p] === '+') {
      i = p + 1
      continue
    }
    return { value: acc, complete, end: p }
  }
}

/**
 * 从一个源文件提出 i18n 发射点(发射形态与歧义规则见头注「C6 的接线」)。
 * opts.noStaticConcat = 变异对照专用:关掉「静态前缀 + 变量拼接」第四族识别,
 * 已接线夹具必须退回动态(证明新族不是恒真摆设)。
 *
 * 为什么不复用现成两层遮噪:maskCommentsKeepStrings 会把模板串内容整段遮白 ——
 * `t(`items.${x}`)` 的静态前缀随之消失(前缀覆盖判不了);blankStringContents 更是把
 * `t('key')` 的键本体吞掉。故这里自带一台扫描器:遮注释、**保留**字符串与模板内容,
 * 同时记下「数据区」区间(字符串内容 + 模板静态段)—— 调用匹配只认落在**代码区**的
 * 发射点,字符串字面量里的 `"t('key')"` 伪调用因此不可见(方向:宁漏报不假绿)。
 */
export function extractI18nUsages(text, opts = {}) {
  const allowConcat = opts.noStaticConcat !== true
  const out = text.split('')
  const dataStart = []
  const dataEnd = []
  const n = text.length
  let i = 0
  while (i < n) {
    const c = text[i]
    const d = text[i + 1]
    if (c === '/' && d === '/') {
      let j = i
      while (j < n && text[j] !== '\n') j++
      for (let k = i; k < j; k++) if (out[k] !== '\n') out[k] = ' '
      i = j
      continue
    }
    if (c === '/' && d === '*') {
      let j = i + 2
      while (j < n && !(text[j] === '*' && text[j + 1] === '/')) j++
      const close = j < n ? j + 2 : n
      for (let k = i; k < close; k++) if (out[k] !== '\n') out[k] = ' '
      i = close
      continue
    }
    if (c === '"' || c === "'") {
      let j = i + 1
      while (j < n && text[j] !== c && text[j] !== '\n') {
        if (text[j] === '\\') j++
        j++
      }
      dataStart.push(i)
      dataEnd.push(Math.min(j + 1, n))
      i = Math.min(j + 1, n)
      continue
    }
    if (c === '`') {
      // 模板:静态段(反引号之间、${} 之外)是数据区;${} 插值是代码区(里面可以有真调用)
      let j = i + 1
      let depth = 0
      let segStart = j
      while (j < n) {
        if (text[j] === '\\') {
          j += 2
          continue
        }
        if (text[j] === '$' && text[j + 1] === '{') {
          if (depth === 0 && j > segStart) {
            dataStart.push(segStart)
            dataEnd.push(j)
          }
          depth++
          j += 2
          segStart = j
          continue
        }
        if (text[j] === '}' && depth > 0) {
          depth--
          j++
          segStart = j
          continue
        }
        if (depth === 0 && text[j] === '`') break
        j++
      }
      if (depth === 0 && j > segStart && segStart < n) {
        dataStart.push(segStart)
        dataEnd.push(Math.min(j, n))
      }
      i = Math.min(j + 1, n)
      continue
    }
    i++
  }
  const code = out.join('')
  // 区间按扫描顺序 push ⇒ start 单调升,二分即可
  const inData = (idx) => {
    let lo = 0
    let hi = dataStart.length - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (idx < dataStart[mid]) hi = mid - 1
      else if (idx >= dataEnd[mid]) lo = mid + 1
      else return true
    }
    return false
  }
  // 第四族前置:文件级静态字符串常量表(`const X = 'a.b'` / 模板无插值 / 常量拼接链)。
  // 收录条件全严:仅 `const`(let/var 可变不认)、值必须**完整静态可求**(complete)、
  // 值之后只允许分号/换行/文件尾(多声明符 `const A='x', B=y` 整条不认)、
  // 同名两次定义且值不同 ⇒ 整名删除(歧义不认)。
  const consts = new Map()
  if (allowConcat) {
    const CONST_STR_RE = /\bconst\s+([A-Za-z_$][\w$]*)\s*(?::[^=;{]+)?=\s*/g
    let mc
    while ((mc = CONST_STR_RE.exec(code))) {
      if (inData(mc.index)) continue
      const e = evalStaticExpr(code, mc.index + mc[0].length, consts)
      if (!e || !e.complete) continue
      let p = e.end
      while (p < code.length && /[ \t]/.test(code[p])) p++
      if (!(p >= code.length || code[p] === '\n' || code[p] === ';')) continue
      if (consts.has(mc[1])) {
        if (consts.get(mc[1]) !== e.value) consts.set(mc[1], undefined)
      } else consts.set(mc[1], e.value)
    }
    for (const [k, v] of consts) if (v === undefined) consts.delete(k)
  }
  // ns 声明的实参:'ns' / { …, namespace: 'ns' } / ()空参 ⇒ 根 ns;`…`/表达式 ⇒ 动态(null)
  const parseNsArg = (rest) => {
    const sm = /^\s*(['"])((?:\\.|(?!\1).)*)\1/.exec(rest)
    if (sm) return sm[2]
    const om = /^\s*\{[^}]*?namespace:\s*(['"])((?:\\.|(?!\1).)*)\1/.exec(rest)
    if (om) return om[2]
    if (/^\s*(?:\)|\{)/.test(rest)) return ''
    return null
  }
  // 发射实参:'key' ⇒ 全键;`pre${…}` ⇒ 静态前缀;`…`无前置静态/其他表达式 ⇒ 动态。
  // 第四族(2026-11-01 补):'lit' + x / IDENT + '.' + x / `${CONST}.x` 这类**静态前缀+变量拼接**
  // —— 前缀必须可静态求值(见 evalStaticExpr);整链可求 ⇒ 全键;求到一半停下 ⇒ 前缀;
  // 开头就不可求 ⇒ 照旧动态(改前 `t('a.' + b)` 被误记成键 'a.' 的伪全键,现在诚实计动态)。
  const fromConcat = (rest) => {
    const e = evalStaticExpr(rest, 0, consts)
    if (!e) return { kind: 'dynamic', value: '' }
    if (e.complete) return { kind: 'key', value: e.value }
    return e.value ? { kind: 'prefix', value: e.value } : { kind: 'dynamic', value: '' }
  }
  const parseCallArg = (rest) => {
    const sm = /^\s*(['"])((?:\\.|(?!\1).)*)\1/.exec(rest)
    if (sm) {
      if (!/^\s*\+/.test(rest.slice(sm[0].length))) return { kind: 'key', value: sm[2] }
      return allowConcat ? fromConcat(rest) : { kind: 'dynamic', value: '' }
    }
    const tm = /^\s*`([^`]*)`/.exec(rest)
    if (tm) {
      const d = tm[1].indexOf('${')
      if (d < 0) return { kind: 'key', value: tm[1] }
      if (d > 0) return { kind: 'prefix', value: tm[1].slice(0, d) }
      return allowConcat ? fromConcat(rest) : { kind: 'dynamic', value: '' }
    }
    if (
      allowConcat &&
      /^\s*[A-Za-z_$][\w$]*\s*(?:\+|[,)\]])/.test(rest) &&
      consts.has(/^\s*([A-Za-z_$][\w$]*)/.exec(rest)[1])
    )
      return fromConcat(rest)
    return { kind: 'dynamic', value: '' }
  }
  const BIND_RE =
    /\b(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\s*\(/g
  const nsByLocal = new Map() // 变量名 → Set<ns|null>(null=动态 ns;多个不同元素 ⇒ 歧义)
  let m
  while ((m = BIND_RE.exec(code))) {
    if (inData(m.index)) continue
    const ns = parseNsArg(code.slice(m.index + m[0].length, m.index + m[0].length + 240))
    if (!nsByLocal.has(m[1])) nsByLocal.set(m[1], new Set())
    nsByLocal.get(m[1]).add(ns)
  }
  // 第三族前置:静态键表(const NAME: … = { k: '全键', … })—— d72e9ccf42 治理模式。
  // 表体逐行必须**逐个值都是字符串字面量**(读不出即整表不认,防 `= Math.random()` 假表);
  // 表声明本身不发射,只有 `NAME[表达式]` 被取词函数索引取用时表内键才算接线。
  const keyTables = new Map() // 表名 → 全键数组
  const TABLE_DECL_RE = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*\{/g
  while ((m = TABLE_DECL_RE.exec(code))) {
    if (inData(m.index)) continue
    const open = m.index + m[0].length - 1
    // 括号配平:数据区(字符串内容)里的花括号不算
    let depth = 0
    let close = -1
    for (let p = open; p < n; p++) {
      if (inData(p)) continue
      if (code[p] === '{') depth++
      else if (code[p] === '}' && --depth === 0) {
        close = p
        break
      }
    }
    if (close < 0) continue
    const keys = []
    let allLiteral = true
    for (const rawLine of code.slice(open + 1, close).split('\n')) {
      const line = rawLine.trim()
      if (!line) continue
      const vm =
        /^(?:[A-Za-z_$][\w$]*|'[^']*'|"[^"]*"|\d+)\s*:\s*(['"])((?:\\.|(?!\1).)*)\1\s*,?$/.exec(
          line,
        )
      if (!vm || !/^[A-Za-z0-9_$]+(?:\.[A-Za-z0-9_$]+)*$/.test(vm[2])) {
        allLiteral = false
        break
      }
      keys.push(vm[2])
    }
    if (allLiteral && keys.length) keyTables.set(m[1], keys)
  }
  /** 实参开头是 `表名[表达式]` 且该表已认 ⇒ 返回表内全键;否则 null(走原判据)。 */
  const tableIndexKeys = (rest) => {
    const im = /^\s*([A-Za-z_$][\w$]*)\s*\[/.exec(rest)
    return (im && keyTables.get(im[1])) || null
  }
  const fullKeys = []
  const prefixes = []
  let dynamic = 0
  let ambiguous = 0
  for (const [local, nsSet] of nsByLocal) {
    const callRe = new RegExp(
      `(?<![A-Za-z0-9_$.])${local.replace(/\$/g, () => '\\$')}\\s*(?:\\.(?:rich|raw|markup)\\s*)?\\(`,
      'g',
    )
    while ((m = callRe.exec(code))) {
      if (inData(m.index)) continue
      if (nsSet.size > 1) {
        ambiguous++
        continue
      }
      const ns = [...nsSet][0]
      if (ns === null) {
        dynamic++
        continue
      }
      const rest = code.slice(m.index + m[0].length, m.index + m[0].length + 400)
      const arg = parseCallArg(rest)
      if (arg.kind === 'dynamic') {
        // 第三族:t(KEY_TABLE[x] …) 静态键表索引 ⇒ 表内全键接线;无表才计动态
        const tabKeys = tableIndexKeys(rest)
        if (tabKeys) {
          for (const k of tabKeys) fullKeys.push(k)
          continue
        }
        dynamic++
        continue
      }
      const full = ns ? `${ns}.${arg.value}` : arg.value
      if (arg.kind === 'prefix') prefixes.push(full)
      else fullKeys.push(full)
    }
  }
  // 第二族:非 next-intl 的取词入口(本仓 cli / miniapp-taro / mobile-rn / extension 的真实形状):
  //   import { t } from '…i18n…'        ⇒ t('cli.x') 根 ns 全键直发(cli、miniapp-taro)
  //   import { i18n } from '…i18n…'     ⇒ i18n.t('cli.x')(.t 成员)
  //   import { translate } from '…i18n…' ⇒ translate('key',…) 单参形 / translate(msgs,'key',…) 双参形
  //     (mobile-rn 把 loader 的 messages-first 包装成 key-first;extension 直用双参形)
  //   const tt = useTt() / const { t } = useI18n() ⇒ 钩子返回的取词函数,根 ns
  // 判据:import specifier 含 "i18n"(命中 @ihui/i18n、./i18n、@/i18n 等;next-intl 不含 i18n
  // 字样,不撞)。这族全按**根 ns**处理:字符串实参本身即全键。
  const rootEmitters = new Map() // local → 't' | 'i18n' | 'translate'
  CLAUSE_RE.lastIndex = 0
  while ((m = CLAUSE_RE.exec(code))) {
    if (inData(m.index)) continue
    if (m[1] !== 'import' || !/i18n/i.test(m[3])) continue
    const braces = /\{([^}]*)\}/.exec(m[2])
    const addLocal = (imported, local) => {
      if (
        (imported === 't' || imported === 'translate' || imported === 'i18n') &&
        !rootEmitters.has(local)
      )
        rootEmitters.set(local, imported)
    }
    if (braces) {
      for (const raw of braces[1].split(',')) {
        const piece = raw.trim()
        if (!piece) continue
        const asM = /^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/.exec(piece)
        if (asM) addLocal(asM[1], asM[2])
        else if (/^[A-Za-z0-9_$]+$/.test(piece)) addLocal(piece, piece)
      }
    } else {
      const defM = /^(?:\*\s+as\s+)?([A-Za-z0-9_$]+)$/.exec(m[2].trim())
      if (defM && !rootEmitters.has(defM[1])) rootEmitters.set(defM[1], 'i18n')
    }
  }
  const HOOK_RE =
    /\b(?:const|let|var)\s+(?:([A-Za-z0-9_$]+)\s*=|\{([^}]+)\}\s*=)\s*(?:await\s+)?(?:useTt|useI18n)\s*\(\s*\)/g
  while ((m = HOOK_RE.exec(code))) {
    if (inData(m.index)) continue
    const add = (local) => {
      if (local && !rootEmitters.has(local)) rootEmitters.set(local, 't')
    }
    if (m[1]) add(m[1])
    else if (m[2])
      for (const raw of m[2].split(',')) add((/^([A-Za-z0-9_$]+)/.exec(raw.trim()) || [])[1])
  }
  for (const [local, kind] of rootEmitters) {
    if (nsByLocal.has(local)) continue // 同名变量已被 next-intl 绑定认领,不重复计
    // i18n 对象只认 .t 成员;直发函数顺带认 .rich/.raw/.markup(与 next-intl t 同形)
    const method = kind === 'i18n' ? '\\.t\\s*' : '(?:\\.(?:t|rich|raw|markup)\\s*)?'
    const callRe = new RegExp(
      `(?<![A-Za-z0-9_$.])${local.replace(/\$/g, () => '\\$')}\\s*${method}\\(`,
      'g',
    )
    while ((m = callRe.exec(code))) {
      if (inData(m.index)) continue
      const rest = code.slice(m.index + m[0].length, m.index + m[0].length + 400)
      let arg
      if (kind === 'translate') {
        if (/^\s*['"`]/.test(rest)) {
          arg = parseCallArg(rest) // key-first 形:第一实参就是键
        } else {
          // messages-first 形:键在第二实参;第一实参近似为"到第一个顶层逗号为止"
          const cm = /^\s*[^,)]*,/.exec(rest)
          const after = cm ? rest.slice(cm[0].length) : ''
          arg = parseCallArg(after)
          if (arg.kind === 'dynamic') {
            // 第三族:第二实参是静态键表索引 `KEY_TABLE[x]` 时表内全键接线
            const tabKeys = tableIndexKeys(after)
            if (tabKeys) {
              for (const k of tabKeys) fullKeys.push(k)
              continue
            }
            dynamic++
            continue
          }
        }
      } else arg = parseCallArg(rest)
      if (arg.kind === 'dynamic') {
        // 第三族:根 ns 取词函数同样认静态键表索引
        const tabKeys = tableIndexKeys(rest)
        if (tabKeys) {
          for (const k of tabKeys) fullKeys.push(k)
          continue
        }
        dynamic++
        continue
      }
      if (arg.kind === 'prefix') prefixes.push(arg.value)
      else fullKeys.push(arg.value)
    }
  }
  // 第五族(2026-11-05,G-816043 补):**注入型取词器**。前四族只认"本文件自己取词",
  // 而 packages/app/** 的共享屏把 `t` 当 prop 收(TFunction,见 WalletScreenProps.t),
  // 于是 `({ t }) => t('wallet.title')` 的发射点一个都不认 ⇒ 往词包加键被棘轮判红。
  // 边界(不许把门关掉):每一种形态都必须**认出来源**,只认下列六条;
  // 认不出来源的裸 `t(...)` 计入 undetermined(只报数、不接线、不判绿)。
  const injected = new Set() // 由 prop/context/hook 注入、本文件内可静态认出来源的取词器
  // 变异对照通道(与 noStaticConcat 同纪律):关掉第五族 ⇒ 已接线正例必须退回未接线。
  const allowInjected = opts.noInjected !== true && opts.mutate !== 'no-injected'
  const addInjected = (local) => {
    if (!local) return
    if (nsByLocal.has(local) || rootEmitters.has(local)) return // 已由前四族认领
    injected.add(local)
  }
  const takePatternNames = (pattern) => {
    for (const raw of pattern.split(',')) {
      const name = (/^\s*(?:\.\.\.)?([A-Za-z0-9_$]+)/.exec(raw) || [])[1]
      if (name && name === 't') addInjected(name)
    }
  }
  // ① 参数解构:function X({ t }: Props) / ({ t }) => / ({ title, t }) => …
  const PARAM_DESTR_RE =
    /\bfunction\s*[A-Za-z0-9_$]*\s*\(\s*\{([^}]*)\}\s*(?::[^)]{0,160})?\)|\(\s*\{([^}]*)\}\s*(?::[^)]{0,160})?\)\s*=>/g
  while ((m = PARAM_DESTR_RE.exec(code))) {
    if (inData(m.index)) continue
    takePatternNames(m[1] !== undefined ? m[1] : m[2])
  }
  // ② props 解构:const { t } = props / const { t } = this.props
  const PROPS_DESTR_RE =
    /\b(?:const|let|var)\s*\{([^}]*)\}\s*=\s*(?:this\s*\.\s*)?props\b/g
  while ((m = PROPS_DESTR_RE.exec(code))) {
    if (inData(m.index)) continue
    takePatternNames(m[1])
  }
  // ③ props 成员:const t = props.t / const t = this.props.t
  const PROPS_MEMBER_RE =
    /\b(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:this\s*\.\s*)?props\s*\.\s*t\b/g
  while ((m = PROPS_MEMBER_RE.exec(code))) {
    if (inData(m.index)) continue
    addInjected(m[1])
  }
  // ④ context:const { t } = useContext(X) / const t = useContext(X).t
  const CTX_DESTR_RE = /\b(?:const|let|var)\s*\{([^}]*)\}\s*=\s*useContext\s*\(/g
  while ((m = CTX_DESTR_RE.exec(code))) {
    if (inData(m.index)) continue
    takePatternNames(m[1])
  }
  const CTX_MEMBER_RE =
    /\b(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*useContext\s*\([^)]*\)\s*\.\s*t\b/g
  while ((m = CTX_MEMBER_RE.exec(code))) {
    if (inData(m.index)) continue
    addInjected(m[1])
  }
  // ⑤ 取词钩子返回:const t = useXxxTranslator()(useTranslations 已由 BIND_RE 认领)
  const HOOK_FN_RE =
    /\b(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:await\s+)?use[A-Za-z0-9_$]*(?:Translator|Translation|Translate|I18n|I18N)\s*\(/g
  while ((m = HOOK_FN_RE.exec(code))) {
    if (inData(m.index)) continue
    addInjected(m[1])
  }
  // ⑥ 显式类型标注:function X(t: TFunction)(参数直收)
  const TYPED_PARAM_RE = /[,(]\s*t\s*:\s*TFunction\b/g
  while ((m = TYPED_PARAM_RE.exec(code))) {
    if (inData(m.index)) continue
    addInjected('t')
  }
  const scanInjectedCalls = (callRe) => {
    let mm
    while ((mm = callRe.exec(code))) {
      if (inData(mm.index)) continue
      const rest = code.slice(mm.index + mm[0].length, mm.index + mm[0].length + 400)
      const arg = parseCallArg(rest)
      if (arg.kind === 'dynamic') {
        const tabKeys = tableIndexKeys(rest)
        if (tabKeys) {
          for (const k of tabKeys) fullKeys.push(k)
          continue
        }
        dynamic++
        continue
      }
      if (arg.kind === 'prefix') prefixes.push(arg.value)
      else fullKeys.push(arg.value)
    }
  }
  for (const local of injected) {
    if (!allowInjected) break
    if (nsByLocal.has(local)) continue
    scanInjectedCalls(
      new RegExp(
        `(?<![A-Za-z0-9_$.])${local.replace(/\$/g, () => '\\$')}\\s*(?:\\.(?:rich|raw|markup)\\s*)?\\(`,
        'g',
      ),
    )
  }
  // ③ 的调用形:props.t('x') / this.props.t('x')(不经局部变量,直接成员取词)
  if (allowInjected)
    scanInjectedCalls(/(?<![A-Za-z0-9_$.])(?:this\s*\.\s*)?props\s*\.\s*t\s*(?:\.(?:rich|raw|markup)\s*)?\(/g)
  // 来源无法静态判定:裸 `t(...)` 且本文件没有任何一族认领 `t` ⇒ 计 undetermined。
  // 只报数、不接线(这些键照旧留在未接线里) —— 判不了 ≠ 判没有,也 ≠ 判绿。
  let undetermined = 0
  if (!nsByLocal.has('t') && !rootEmitters.has('t') && !(allowInjected && injected.has('t'))) {
    const BARE_T_RE = /(?<![A-Za-z0-9_$.])t\s*(?:\.(?:rich|raw|markup)\s*)?\(/g
    while ((m = BARE_T_RE.exec(code))) {
      if (inData(m.index)) continue
      const before = code.slice(Math.max(0, m.index - 24), m.index)
      if (/\b(?:function|const|let|var|class|new)\s*$/.test(before)) continue // 声明/构造处不是发射点
      undetermined++
    }
  }
  return { fullKeys, prefixes, dynamic, ambiguous, undetermined }
}

/**
 * C6 聚合:全仓生产面发射点 vs 五语言词表对账(纯函数;自检/镜像测试都构造输入)。
 * @param files Map<rel, text|null> —— 与 C1~C5 同一判定面的扫描根源文件
 * @param lexicon Map<rel, text|null> —— 同面词表 JSON(HEAD/索引 blob,只读不改)
 * @param opts { noStaticConcat?: boolean } —— 变异对照专用:关掉第四族(静态前缀+变量拼接)识别
 * 未接线键按面板归 `packages/i18n/messages/<面板>/en.json` 计数 ⇒ 并入 perFile 走同一棘轮。
 */
export function judgeI18n(files, lexicon, opts = {}) {
  const emittedFull = new Set()
  const emittedPrefixes = []
  let dynamic = 0
  let ambiguous = 0
  let undeterminedSites = 0
  for (const [rel, text] of files) {
    // 发射点面比候选面宽:含 Next.js App Router 的 apps/web/app/**(见 inI18nScanRoot 注)
    if (!inI18nScanRoot(rel) || typeof text !== 'string') continue
    const u = extractI18nUsages(text, opts)
    dynamic += u.dynamic
    ambiguous += u.ambiguous
    undeterminedSites += u.undetermined ?? 0
    for (const k of u.fullKeys) emittedFull.add(k)
    for (const p of u.prefixes) emittedPrefixes.push(p)
  }
  const groups = new Map() // 面板 → { lang → 文本 }
  const undetermined = []
  const skipped = []
  for (const [rel, text] of lexicon) {
    const lm = LEXICON_RE.exec(rel)
    if (!lm) continue
    if (typeof text !== 'string') {
      undetermined.push(`${rel}: 判定面取不到内容`)
      continue
    }
    if (!groups.has(lm[1])) groups.set(lm[1], {})
    groups.get(lm[1])[lm[2]] = text
  }
  const byFolder = {}
  const perFile = {}
  for (const [folder, langs] of groups) {
    const missing = LEX_LANGS.filter((L) => !(L in langs))
    if (missing.length) {
      skipped.push(`面板 ${folder} 缺语言包: ${missing.join(', ')}`)
      continue
    }
    let sets
    try {
      sets = LEX_LANGS.map((L) => flattenLexicon(JSON.parse(langs[L].replace(/^\uFEFF/, ''))))
    } catch (e) {
      skipped.push(`面板 ${folder} 词表 JSON 解析失败: ${e?.message ?? e}`)
      continue
    }
    const fully = sets.reduce((acc, s) => {
      const next = new Set()
      for (const k of acc) if (s.has(k)) next.add(k)
      return next
    })
    const unwired = []
    for (const k of fully) {
      if (emittedFull.has(k)) continue
      if (emittedPrefixes.some((p) => k.startsWith(p))) continue
      unwired.push(k)
    }
    unwired.sort()
    byFolder[folder] = { keys: fully.size, unwired: unwired.length, samples: unwired.slice(0, 5) }
    if (unwired.length) perFile[`packages/i18n/messages/${folder}/en.json`] = unwired.length
  }
  return {
    byFolder,
    perFile,
    dynamic,
    ambiguous,
    undeterminedSites,
    skipped,
    undetermined,
    emitted: emittedFull.size,
    prefixes: emittedPrefixes.length,
  }
}

// ==================== 遮噪(两层,方向不同,不可混用 —— 同守门 118 的告诫)====================

/**
 * 第一层:遮注释、遮**模板串内容**,但保留 ' / " 字符串内容 —— import specifier 本身就是
 * 字符串,这一层还要从里面取路径。模板整段遮掉:模块说明符在语法上不可能是模板,
 * "从模板里长出 import 语句"必是伪引用,必须让它不可见(方向:只会少判引用,
 * 而本门最怕的恰是"错判已接线"的假绿)。
 */
export function maskCommentsKeepStrings(text) {
  const out = text.split('')
  const blank = (a, b) => {
    for (let i = Math.max(0, a); i < b && i < out.length; i++) if (out[i] !== '\n') out[i] = ' '
  }
  let i = 0
  while (i < text.length) {
    const c = text[i]
    const d = text[i + 1]
    if (c === '/' && d === '/') {
      let j = i
      while (j < text.length && text[j] !== '\n') j++
      blank(i, j)
      i = j
      continue
    }
    if (c === '/' && d === '*') {
      let j = i + 2
      while (j < text.length && !(text[j] === '*' && text[j + 1] === '/')) j++
      const close = j < text.length ? j + 2 : text.length
      blank(i, close)
      i = close
      continue
    }
    if (c === '"' || c === "'") {
      let j = i + 1
      while (j < text.length && text[j] !== c && text[j] !== '\n') {
        if (text[j] === '\\') j++
        j++
      }
      i = Math.min(j + 1, text.length)
      continue
    }
    if (c === '`') {
      let j = i + 1
      let depth = 0
      while (j < text.length) {
        if (text[j] === '\\') {
          j += 2
          continue
        }
        if (text[j] === '$' && text[j + 1] === '{') {
          depth++
          j += 2
          continue
        }
        if (text[j] === '}' && depth > 0) {
          depth--
          j++
          continue
        }
        if (depth === 0 && text[j] === '`') break
        if (text[j] !== '\n') out[j] = ' '
        j++
      }
      i = Math.min(j + 1, text.length)
      continue
    }
    i++
  }
  return out.join('')
}

/** 第二层:遮掉字符串/模板**内容**(保留引号与行结构)。用于标识符取用统计与行级声明扫描。 */
export function blankStringContents(text) {
  const out = text.split('')
  const blank = (a, b) => {
    for (let i = Math.max(0, a); i < b && i < out.length; i++) if (out[i] !== '\n') out[i] = ' '
  }
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (c === '"' || c === "'") {
      let j = i + 1
      while (j < text.length && text[j] !== c && text[j] !== '\n') {
        if (text[j] === '\\') j++
        j++
      }
      blank(i + 1, Math.min(j, text.length))
      i = Math.min(j + 1, text.length)
      continue
    }
    if (c === '`') {
      let j = i + 1
      let depth = 0
      while (j < text.length) {
        if (text[j] === '\\') {
          j += 2
          continue
        }
        if (text[j] === '$' && text[j + 1] === '{') {
          depth++
          j += 2
          continue
        }
        if (text[j] === '}' && depth > 0) {
          depth--
          j++
          continue
        }
        if (depth === 0) {
          if (text[j] === '`') break
          if (text[j] !== '\n') out[j] = ' '
        }
        j++
      }
      i = Math.min(j + 1, text.length)
      continue
    }
    i++
  }
  return out.join('')
}

// ==================== 单文件解析(声明 / import 绑定 / 同文件引用边)====================

// 子句不得跨 `import`/`export`/`;`:旧写法 `[\s\S]*?` 会从一条语句"爬"到下一条的 from,
// 把中间的顶层声明整段遮蔽成 clause 区 —— 调试 C2 夹具时实测到(Tool 接口行被吞,
// 消费者判 0)。遮蔽区一旦吞掉声明行,方向是"漏候选"(漏报),但更糟的是它也会吞掉
// import 绑定本身让已接线被误判未接线 —— 两种错向都不可接受,故子句封死在单条语句内。
const CLAUSE_RE =
  /(?:^|[\s;}])(import|export)\s+((?:(?!import\b)(?!export\b)[^;])*?)\s*from\s*['"]([^'"]+)['"]/g
/**
 * default 槽位的**虚拟宿主名**(2026-11-01)。`default` 是保留字,既不可能被 TOP_DECL_RES
 * 认成顶层声明标识符,也不可能成为候选声明名 ⇒ 它只存在于 edges 里,与既有具名判序零相撞。
 */
export const DEFAULT_SLOT = 'default'
/** 模块的 default 导出语句起始行(遮噪后的代码面上判,注释与字符串里的"export default"不可见) */
const DEFAULT_EXPORT_RE = /^\s*export\s+default\b/
/** `export { X as default }`(无 from 的那一侧才是本模块自己的槽位;带 from 的已被 CLAUSE_RE 抹掉) */
const AS_DEFAULT_EXPORT_RE = /^\s*export\s*\{[^}]*\b([A-Za-z0-9_$]+)\s+as\s+default\b/
const TOP_DECL_RES = [
  /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)/,
  /^(?:export\s+)?(?:declare\s+)?(?:const|let|var)\s+([A-Za-z0-9_$]+)/,
  /^(?:export\s+)?(?:declare\s+)?class\s+([A-Za-z0-9_$]+)/,
  /^(?:export\s+)?(?:declare\s+)?(?:interface|type|enum)\s+([A-Za-z0-9_$]+)/,
]
const IDENT_RE = /[A-Za-z0-9_$]+/g

/**
 * `export default …` 的**语句跨度**里引用到的本文件顶层声明名(= default 槽位的"声明体")。
 * 收口规则三条,缺一不可:
 *   ① 从命中行起做括号配平,归零即止(遮噪面上字符串/模板内容已抹平,配平读的是真语法);
 *   ② 撞上下一条**顶层声明行**立即收口 —— 顶层声明不可能长在表达式语句内部,这一条挡住
 *      "括号读不平 ⇒ 一路扫到文件尾"的过度归因(那是把无关声明算进 default 的声明体);
 *   ③ 只收 `declNames` 里的名字(本文件自己声明的符号),外来的名字一律不算。
 * 于是 `export default fp(plugin, { … })` 认 plugin、`export default v1Assistants` 认 v1Assistants、
 * `export default function NAME(…){…}` 认 NAME 并把它整段函数体当声明体(与真运行时一致)。
 */
function defaultStatementRefs(lines, start, declNames) {
  const out = new Set()
  let depth = 0
  for (let li = start; li < lines.length; li++) {
    if (li > start && TOP_DECL_RES.some((re) => re.test(lines[li]))) break
    const line = lines[li]
    IDENT_RE.lastIndex = 0
    let t
    while ((t = IDENT_RE.exec(line))) {
      if (t[0] !== DEFAULT_SLOT && declNames.has(t[0])) out.add(t[0])
    }
    for (let k = 0; k < line.length; k++) {
      const ch = line[k]
      if (ch === '(' || ch === '[' || ch === '{') depth++
      else if (ch === ')' || ch === ']' || ch === '}') depth--
    }
    if (depth <= 0) break
  }
  return out
}

/**
 * 解析一个源文件(注释见文件头"接线算法"):
 *  - decls:   顶层声明 [{name, exported, line(0 基), shape}];行文本取自**遮噪后的代码面**
 *             (注释与字符串内容都已抹平),所以"注释里写了一句 `export function createXHandler`"
 *             既不会成为候选、也不会成为消费者 —— C7 的形态判定与这条口径共用同一份面。
 *             shape ∈ DECL_SHAPES(工厂/非工厂/读不出),只给 C7 用,C1~C5 不读它;
 *  - imports: import 绑定 [{imported, local, spec}];`export … from` 是转出不是消费,
 *             收进 reExports(只为把它从取用面遮掉,永不作消费者证据);
 *             default 导入记成 `imported=DEFAULT_SLOT`(`import D from 's'` 与
 *             `import D, { a } from 's'` 两种形都收 —— 后者此前整条被丢弃);
 *  - uses:    在 import/export-from 语句区域之外出现过的标识符集合;
 *  - edges:   同文件引用边 host→ref(某顶层声明的"行域"里出现的其他顶层声明名;自引用不成边)。
 *            接口成员行(`budget: XxxContract`)天然落在宿主接口的行域里 ⇒ 类型引用与函数
 *            调用同形处理,不再单写一套。
 *            另有一枚**虚拟宿主** `DEFAULT_SLOT`:模块有 default 导出时,它的声明体引用到的
 *            本文件符号挂在这条边上(见 defaultStatementRefs)。它不进 decls/declNames,
 *            所以既不会被立案成候选、也不参与"同名不同物"比对。
 *  - hasDefault / defaultRefs:default 槽位是否存在、以及它指向哪些顶层声明。
 */
export function parseFile(rel, text) {
  const noComments = maskCommentsKeepStrings(text)
  const imports = []
  const reExports = []
  const masked = noComments.split('')
  CLAUSE_RE.lastIndex = 0
  let m
  while ((m = CLAUSE_RE.exec(noComments))) {
    const kind = m[1]
    const clause = m[2]
    const spec = m[3]
    const blankTo = m.index + m[0].length
    for (let k = m.index; k < blankTo && k < masked.length; k++)
      if (masked[k] !== '\n') masked[k] = ' '
    const braces = /\{([^}]*)\}/.exec(clause)
    const target = kind === 'export' ? reExports : imports
    if (braces) {
      for (const raw of braces[1].split(',')) {
        const piece = raw.trim().replace(/^type\s+/, '')
        if (!piece || piece === 'default') continue
        const asM = /^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/.exec(piece)
        if (asM) target.push({ imported: asM[1], local: asM[2], spec })
        else if (/^[A-Za-z0-9_$]+$/.test(piece))
          target.push({ imported: piece, local: piece, spec })
      }
      // 混合形 `import D, { a } from 's'`:具名半边照旧逐条收,默认半边(第一个 `{` 之前的
      // 裸标识符)也记成 default 槽位绑定 —— 改前这一整支被丢弃,连"模块被 default 取用"都看不见。
      // `import type { … }` 的前缀是关键字 type,不得当成默认绑定名。
      const defLocal = clause.slice(0, braces.index).trim().replace(/,\s*$/, '')
      if (kind === 'import' && !/^type\b/.test(clause.trim()) && /^[A-Za-z0-9_$]+$/.test(defLocal))
        imports.push({ imported: DEFAULT_SLOT, local: defLocal, spec })
    } else if (kind === 'import' && /^[A-Za-z0-9_$]+$/.test(clause.trim())) {
      imports.push({ imported: DEFAULT_SLOT, local: clause.trim(), spec })
    }
  }
  const code = blankStringContents(masked.join(''))
  const lines = code.split('\n')
  const decls = []
  for (let li = 0; li < lines.length; li++) {
    for (let ki = 0; ki < TOP_DECL_RES.length; ki++) {
      const dm = TOP_DECL_RES[ki].exec(lines[li])
      if (dm) {
        decls.push({
          name: dm[1],
          exported: /^\s*export\s/.test(lines[li]),
          line: li,
          shape: declShape(lines[li], ki),
        })
        break
      }
    }
  }
  const declNames = new Set(decls.map((d) => d.name))
  const uses = new Set()
  const edges = new Map()
  for (const d of decls) edges.set(d.name, new Set())
  for (let li = 0; li < lines.length; li++) {
    let host = null
    for (const d of decls) {
      if (d.line <= li) host = d.name
      else break
    }
    if (!host) continue
    IDENT_RE.lastIndex = 0
    let t
    while ((t = IDENT_RE.exec(lines[li]))) {
      const name = t[0]
      uses.add(name)
      if (declNames.has(name) && name !== host) edges.get(host).add(name)
    }
  }
  // default 槽位:整文件扫 export-default 语句(与上面的"行域宿主"循环互不影响 ——
  // 既有宿主区间一条没动,这一支只往 edges 里**加**一个虚拟宿主)。
  const defaultRefs = new Set()
  let hasDefault = false
  for (let li = 0; li < lines.length; li++) {
    if (DEFAULT_EXPORT_RE.test(lines[li])) {
      hasDefault = true
      for (const r of defaultStatementRefs(lines, li, declNames)) defaultRefs.add(r)
      continue
    }
    const adm = AS_DEFAULT_EXPORT_RE.exec(lines[li])
    if (adm) {
      hasDefault = true
      if (declNames.has(adm[1])) defaultRefs.add(adm[1])
    }
  }
  if (defaultRefs.size) edges.set(DEFAULT_SLOT, defaultRefs)
  return { rel, decls, declNames, imports, reExports, uses, edges, hasDefault, defaultRefs }
}

// ==================== specifier 兼容判定(引用必须指向声明方那一条模块链)====================

function basenameNoExt(p) {
  const seg = p.split('/').pop() || ''
  return seg.replace(/\.[^.]+$/, '')
}
function parentDir(p) {
  const segs = p.split('/')
  return segs.length >= 2 ? segs[segs.length - 2] : ''
}

/**
 * 消费者 G 的 import specifier 能否"来自"声明文件 F:
 *  - F 在 packages/<pkg>/ 下且 spec 是 `@ihui/<pkg>`(或其子路径);
 *  - spec 含 F 的文件基名(state-store / tool-contract);
 *  - F 的直接父目录名(≠src/app)以路径段形态出现在 spec 里(`../sessions/index.js` 这类 barrel)。
 * 判不出 ⇒ 不兼容。失误方向是把"已接线"错判成"未接线"(更严),由棘轮锚点与全量档只报数
 * 兜住 —— 绝不反向:让注释/伪链当消费者,才是本门要拦的那一型。
 */
export function specCompat(spec, declFile) {
  if (!spec) return false
  const pkg = /^packages\/([^/]+)\//.exec(declFile)
  if (pkg && (spec === `@ihui/${pkg[1]}` || spec.startsWith(`@ihui/${pkg[1]}/`))) return true
  if (spec.includes(basenameNoExt(declFile))) return true
  const pd = parentDir(declFile)
  if (pd && pd !== 'src' && pd !== 'app') {
    const esc = pd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`(?:^|[/.])${esc}/`).test(spec)) return true
  }
  return false
}

/**
 * **default 槽位专用**的模块归属判定(2026-11-01 立)。
 *
 * 为什么具名那把尺子在这里不够用:specCompat 认"直接父目录以路径段形态出现在 specifier 里",
 * 这一条对**具名**导入是安全的 —— 具名那一边还有"导入名在声明文件里逐字声明"这道硬过滤;
 * 而 default 导入**不带任何符号名**,只剩 specifier 一个线索。若沿用 specCompat,
 * `import tenantPlugin from './plugins/tenant.js'` 会把同目录里另一枚
 * `plugins/internal-service-ticket.ts` 的 default 槽位也点亮(目录段 `plugins/` 命中)
 * ⇒ 假绿。所以 default 链只认"specifier 的最后一段就是声明文件自己":
 *   `./demo.js` / `../plugins/demo` / `@ihui/pkg/demo` ⇒ 命中 demo.*;
 *   目录形 barrel(`./endpoints` ⇒ `endpoints/index.ts`)仅当声明文件基名就是 `index` 时才认,
 *   此时再走一次既有 specCompat(包名/基名/父目录三条链形原样复用,不新写一套)。
 * 判不出 ⇒ 不兼容。失误方向仍是"把已接线判成未接线"(比具名那把更严),由棘轮与全量档兜住。
 */
export function specResolvesToModule(spec, declFile) {
  if (!spec) return false
  const seg = (spec.split('/').filter(Boolean).pop() || '').replace(/\.[^.]+$/, '')
  const base = basenameNoExt(declFile)
  if (seg && seg === base) return true
  if (base === 'index') return specCompat(spec, declFile)
  return false
}

// ==================== 聚合判定(judge = 纯函数;自检与镜像测试都构造输入)====================

/**
 * C7 新族的**当场读数**(票面"扩判据与清偿必须同枚":判据扩了面,门就要能说出新面的存量)。
 * @param candidates judge 的候选全集 @param unwired 其中的未接线全集 @param unreadable 名字命中但形态读不出
 * @returns {{candidates:number,unwired:string[],unreadable:string[]}}
 *   - `unwired` 走 C1~C5 同一条 perFile 棘轮(这里只是把该族单独点名);
 *   - `unreadable` **只报数**:并进 undetermined 会让一种合法写法成为与任何提交无关的恒红门(§12e),
 *     故沿用本门 C6 对"判不了"的既有口径(动态拼键/歧义绑定 = 报数,不接线也不判红)。
 */
export function factoryFace(candidates, unwired, unreadable = []) {
  const isF = (c) => c.kinds.includes('handler-factory')
  return {
    candidates: candidates.filter(isF).length,
    unwired: unwired.filter(isF).map((c) => `${c.file}:${c.line} ${c.name}`),
    unreadable,
  }
}

/**
 * @param files Map<rel, text|null> —— 同一判定面的全部扫描根源文件(清单与内容同面同轮)
 * @param opts { face?, lexicon?: Map<rel, text|null>, mutate: null|'no-external-refs'|'no-closure'|'no-concat-prefix' }
 *   —— lexicon 给出则启用 C6(i18n 码表键对账);mutate 是**变异对照专用**通道:各禁用一支
 *   判据,已接线夹具必须退回未接线,证明两支判据都不是恒真摆设。
 *   'no-concat-prefix' 只关 C6 第四族(静态前缀+变量拼接)识别(2026-11-01 立)。
 */
export function judge(files, opts = {}) {
  const mutate = opts.mutate || null
  const parsed = new Map()
  const undetermined = []
  let scanned = 0
  for (const [rel, text] of files) {
    if (!inScanRoot(rel)) continue
    scanned++
    if (typeof text !== 'string') {
      undetermined.push(`${rel}: ${FACE_NAME[opts.face] || '判定面'} 取不到内容`)
      continue
    }
    parsed.set(rel, parseFile(rel, text))
  }
  if (scanned === 0) {
    return {
      scanned: 0,
      candidates: [],
      unwired: [],
      perFile: {},
      byKind: {},
      undetermined: ['判定面枚举到 0 个扫描根源文件 —— 空扫不记绿'],
      i18n: null,
      factory: factoryFace([], [], []),
    }
  }

  // 1) 候选声明
  const candidates = []
  const candidateFiles = new Set()
  // C7 的"名字命中但形态读不出"另立一档:**不立案**(宁窄,失误方向是漏报)但**报数点名**。
  // 不喂 decide() ⇒ 不判红也不进 exit 2:这是本门 C6 对"判不了"的既有口径(动态拼键/歧义绑定
  // 只报数),把它并进 undetermined 会让某个合法写法变成与任何提交无关的恒红门(§12e)。
  const factoryUnreadable = []
  for (const p of parsed.values()) {
    for (const d of p.decls) {
      if (d.shape === 'unknown' && isHandlerFactoryName(d.name, d.exported))
        factoryUnreadable.push(`${p.rel}:${d.line + 1} ${d.name}`)
      const kinds = candidateKinds(d.name, p.rel, d.exported, d.shape)
      if (!kinds.length) continue
      candidates.push({ file: p.rel, name: d.name, line: d.line + 1, kinds })
      candidateFiles.add(p.rel)
    }
  }

  // 2) 只对"候选文件里的顶层名"建消费者反向表(候选名 ∪ 中间名)
  const relevantNames = new Set()
  for (const f of candidateFiles) for (const d of parsed.get(f).decls) relevantNames.add(d.name)
  const bindingsOf = new Map() // name → [{file, local, spec}]
  for (const p of parsed.values()) {
    for (const b of p.imports) {
      if (!relevantNames.has(b.imported)) continue
      if (!bindingsOf.has(b.imported)) bindingsOf.set(b.imported, [])
      bindingsOf.get(b.imported).push({ file: p.rel, local: b.local, spec: b.spec })
    }
  }
  const declaringFilesOf = new Map() // name → [声明它的文件]
  for (const p of parsed.values()) {
    for (const d of p.decls) {
      if (!relevantNames.has(d.name)) continue
      if (!declaringFilesOf.has(d.name)) declaringFilesOf.set(d.name, [])
      declaringFilesOf.get(d.name).push(p.rel)
    }
  }

  // 3) 种子:有生产面消费者的 (name, file)
  const connected = new Set() // `name\u0000file`
  if (mutate !== 'no-external-refs') {
    for (const [name, declFiles] of declaringFilesOf) {
      const bindings = bindingsOf.get(name) || []
      if (!bindings.length) continue
      for (const F of declFiles) {
        let hit = false
        for (const b of bindings) {
          if (b.file === F) continue
          const G = parsed.get(b.file)
          if (!G) continue
          if (G.declNames.has(name)) continue // 同名自声明不是消费别人的
          if (!specCompat(b.spec, F)) continue
          if (G.uses.has(name) || (b.local !== name && G.uses.has(b.local))) {
            hit = true
            break
          }
        }
        if (hit) connected.add(`${name}\u0000${F}`)
      }
    }

    // 3b) **default 链**(2026-11-01 扩认链,治"已接线误报未接线"):
    //   `import D from './m.js'` 绑定的是 m.js 的 default 槽位 —— 槽位不带符号名,所以
    //   上面那张按具名符号建的种子表在结构上永远命中不了它,传递闭包断在模块入口这一环。
    //   这里把 default 导入接到**目标模块的 default 虚拟宿主**,后面第 4 步的"声明体边 +
    //   传递闭包"原样复用,不新写第二套闭包。
    //   既有三条判序逐条对齐、一条不松:
    //     · 消费者面仍是 parsed(只含生产面扫描根文件,测试面整面排除);
    //     · 只 import 不取用不算 ⇒ 必须 `G.uses.has(b.local)`;
    //     · 归属歧义不算 ⇒ G 自己声明了同名符号 `b.local` 时不认(具名那条"同名不同物"的等价形;
    //       槽位名本身是保留字,不存在两个文件的 default 互相冒充,故不比对 imported);
    //     · specifier 必须**指向声明文件自己**(specResolvesToModule,比具名用的 specCompat 更严,
    //       因为 default 导入不带符号名,目录段命中不足以证明归属)。
    const defaultSlots = []
    for (const f of candidateFiles) {
      const p = parsed.get(f)
      if (p && p.hasDefault) defaultSlots.push(f)
    }
    if (defaultSlots.length) {
      const defaultBindings = []
      for (const p of parsed.values()) {
        for (const b of p.imports) {
          if (b.imported !== DEFAULT_SLOT) continue
          defaultBindings.push({ file: p.rel, local: b.local, spec: b.spec })
        }
      }
      for (const F of defaultSlots) {
        const k = `${DEFAULT_SLOT}\u0000${F}`
        if (connected.has(k)) continue
        for (const b of defaultBindings) {
          if (b.file === F) continue
          const G = parsed.get(b.file)
          if (!G) continue
          if (G.declNames.has(b.local)) continue
          if (!specResolvesToModule(b.spec, F)) continue
          if (!G.uses.has(b.local)) continue
          connected.add(k)
          break
        }
      }
    }
  }

  // 4) 传递闭包:被消费的宿主,其声明体引用到的同文件符号也算被消费(反复扩张到不动点)
  if (mutate !== 'no-closure') {
    let grew = true
    while (grew) {
      grew = false
      for (const f of candidateFiles) {
        const p = parsed.get(f)
        if (!p) continue
        for (const [host, refs] of p.edges) {
          if (!connected.has(`${host}\u0000${f}`)) continue
          for (const r of refs) {
            const k = `${r}\u0000${f}`
            if (!connected.has(k)) {
              connected.add(k)
              grew = true
            }
          }
        }
      }
    }
  }

  const unwired = candidates.filter((c) => !connected.has(`${c.name}\u0000${c.file}`))
  const perFile = {}
  const byKind = {}
  for (const u of unwired) {
    perFile[u.file] = (perFile[u.file] || 0) + 1
    for (const k of u.kinds) byKind[k] = (byKind[k] || 0) + 1
  }
  let i18n = null
  if (opts.lexicon) {
    i18n = judgeI18n(files, opts.lexicon, {
      noStaticConcat: mutate === 'no-concat-prefix',
      noInjected: mutate === 'no-injected',
    })
    // C6 计数并入同一 perFile ⇒ 与 C1~C5 共用 decide() 棘轮(键空间不同不相撞:
    // 词表路径不在 apps|packages/*/src 扫描根里)
    for (const [f, n] of Object.entries(i18n.perFile)) perFile[f] = (perFile[f] || 0) + n
  }
  return {
    scanned: parsed.size,
    candidates,
    unwired,
    perFile,
    byKind,
    undetermined,
    i18n,
    factory: factoryFace(candidates, unwired, factoryUnreadable),
  }
}

/**
 * 棘轮 + 退出码聚合(纯函数;自检/镜像测试靠构造输入证明有牙)。
 * 优先级:无法判定(2)> 判红(1)> 通过(0)。
 *  - mode 'staged':某文件索引面未接线数 > 其 HEAD 面自身未接线数 ⇒ 红(新增即拦,存量不追);
 *  - mode 'full':只报数;`strict` 档把"存在任何未接线"记红(CI 问责面,提交链不用它)。
 */
export function decide({
  stagedCounts = {},
  headCounts = {},
  mode = 'full',
  undetermined = [],
  strict = false,
}) {
  if (undetermined.length) return { exit: 2, reds: [], undetermined, mode }
  const reds = []
  const files = new Set([...Object.keys(stagedCounts), ...Object.keys(headCounts)])
  for (const f of [...files].sort()) {
    const now = stagedCounts[f] || 0
    if (mode === 'staged') {
      const anchor = headCounts[f] || 0
      if (now > anchor) reds.push({ file: f, now, anchor })
    } else if (strict && now > 0) {
      reds.push({ file: f, now, anchor: 0 })
    }
  }
  return { exit: reds.length ? 1 : 0, reds, undetermined, mode }
}

export function listFace(root, face) {
  if (face === 'head')
    return gitRaw(['ls-tree', '-r', '--name-only', 'HEAD', '-z'], root, { timeout: GIT_TIMEOUT })
      .split('\0')
      .filter(Boolean)
  return gitRaw(['ls-files', '-z'], root, { timeout: GIT_TIMEOUT }).split('\0').filter(Boolean)
}

/** 一次 `cat-file --batch` 预取整个面;worktree 面逐盘读(仅逃生舱)。 */
export function readFace(root, face, paths) {
  const map = new Map()
  if (!paths.length) return map
  if (face === 'worktree') {
    for (const p of paths) map.set(p, readWorktreeFile(root, p))
    return map
  }
  const rev = face === 'staged' ? '' : 'HEAD'
  const specs = paths.map((p) => `${rev}:${p}`)
  const got = catBatch(root, specs, { maxBuffer: 1 << 29, timeout: GIT_TIMEOUT })
  for (let i = 0; i < paths.length; i++) map.set(paths[i], got.get(specs[i]) ?? null)
  return map
}

export function analyze(root, face, opts = {}) {
  let effFace = face
  let fellBack = false
  if (face === 'staged') {
    // 词表改动也算"改动面内":只改 messages/<面板>/*.json 的提交若被这里的过滤滤掉,
    // 会退回全量档,C6 的 staged 棘轮就永远轮不到它头上
    const changed = gitRaw(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], root, {
      timeout: GIT_TIMEOUT,
    })
      .split('\0')
      .filter(Boolean)
      .filter((p) => inI18nScanRoot(p) || isLexiconPath(p))
    if (changed.length === 0) {
      effFace = 'head'
      fellBack = true
    }
  }
  const allPaths = listFace(root, effFace)
  // 入面文件集按**发射点面**取(宽于候选面):候选声明在 judge() 内再用 inScanRoot 收窄,
  // 这样 apps/web/app/** 这类 App Router 页面能作为发射点被 C6 认到,又不会被当成候选声明。
  const sources = allPaths.filter(inI18nScanRoot)
  if (sources.length === 0)
    throw new Undetermined(
      `${FACE_NAME[effFace]} 面枚举到 0 个扫描根源文件(apps|packages/*/{src,app} 源码) —— 空扫不记绿`,
    )
  const lexPaths = allPaths.filter(isLexiconPath)
  const judged = judge(readFace(root, effFace, sources), {
    face: effFace,
    lexicon: readFace(root, effFace, lexPaths),
  })
  let headJudged = null
  if (effFace === 'staged') {
    const headAll = listFace(root, 'head')
    const headSources = headAll.filter(inI18nScanRoot)
    if (headSources.length === 0)
      throw new Undetermined('HEAD 面枚举到 0 个扫描根源文件 ⇒ 棘轮锚点无从取得(不记绿)')
    headJudged = judge(readFace(root, 'head', headSources), {
      face: 'head',
      lexicon: readFace(root, 'head', headAll.filter(isLexiconPath)),
    })
  }
  const mode = effFace === 'staged' ? 'staged' : 'full'
  const decision = decide({
    stagedCounts: judged.perFile,
    headCounts: headJudged ? headJudged.perFile : judged.perFile,
    mode,
    undetermined: [...judged.undetermined, ...(headJudged ? headJudged.undetermined : [])],
    strict: !!opts.strict,
  })
  return { ...decision, judged, face: effFace, fellBack }
}

function unwiredNamesByFile(judged) {
  const m = new Map()
  for (const u of judged.unwired) {
    if (!m.has(u.file)) m.set(u.file, [])
    m.get(u.file).push(u.name)
  }
  return m
}

export function main(argv) {
  // G-322:给了 --root 却没收到合法值 ⇒ 点名拒绝,不得静默落 ROOT 出"通过"。
  const rootArg = requireFlagValue(argv, '--root', { noun: '目录参数', fallback: ROOT })
  if (rootArg.error) {
    console.error(`❌ 无法判定:${rootArg.error}`)
    return 2
  }
  const root = rootArg.value !== null ? resolve(rootArg.value) : ROOT
  assertRepoRoot(root, '本门')
  const { face, error } = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (error) {
    console.error(`❌ 无法判定: ${error}`)
    return 2
  }
  let out
  try {
    out = analyze(root, face, { strict: argv.includes('--strict') })
  } catch (e) {
    const msg = e instanceof Undetermined ? e.message : (e?.message ?? String(e))
    console.error(`❌ 无法判定(exit 2): ${msg}`)
    if (!(e instanceof Undetermined)) console.error(e?.stack ?? '')
    return 2
  }
  const { judged } = out
  const namesOf = unwiredNamesByFile(judged)
  const i18n = judged.i18n
  const i18nUnwiredTotal = i18n
    ? Object.values(i18n.byFolder).reduce((s, v) => s + v.unwired, 0)
    : null
  const lexSampleOf = (file) => {
    const m = /^packages\/i18n\/messages\/([^/]+)\/en\.json$/.exec(file)
    return m && i18n ? (i18n.byFolder[m[1]]?.samples ?? null) : null
  }
  if (argv.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          face: out.face,
          fellBack: out.fellBack,
          exit: out.exit,
          mode: out.mode,
          scanned: judged.scanned,
          candidates: judged.candidates.length,
          unwired: judged.unwired,
          i18n,
          factory: judged.factory,
          reds: out.reds,
          undetermined: out.undetermined,
        },
        null,
        2,
      ),
    )
    return out.exit
  }
  if (out.reds.length) {
    console.error(
      `❌ 检出 ${out.reds.length} 个文件的「策略/契约声明无生产消费者」较 HEAD 增加(面=${FACE_NAME[out.face]},锚点=HEAD 自身未接线数):`,
    )
    for (const r of out.reds) {
      const sample = lexSampleOf(r.file)
      const detail = sample ? `样例: ${sample.join(', ')}` : (namesOf.get(r.file) || []).join(', ')
      console.error(
        `   ${r.file}  未接线 ${r.now} > 锚点 ${r.anchor} ⇒ 新增 ${r.now - r.anchor} 处${detail ? `: ${detail}` : ''}`,
      )
    }
    if (out.reds.some((r) => lexSampleOf(r.file)))
      console.error(
        '   i18n 未接线的出路(二选一,不得留投机代码):① 在生产面把键真正发射出去(接线形态见本门头注 C6);② 从七个语言包里删掉这个键。禁止为消红把键名塞进字符串或注释。',
      )
    console.error(
      '   出路(二选一,不得留投机代码):① 把该策略/契约挂到真实生命周期点上(读时触发或写前触发,像 state-store 的 pruneOnWrite 那样),让消费者在**非测试生产面**能指认;② 若结构上无处可挂,删掉这条声明并在 PR 说明。禁止为消红去改锚点或给门加豁免。',
    )
  }
  if (out.undetermined.length) {
    console.error(`⚠️  未判定 ${out.undetermined.length} 项(计入 exit 2,不计为通过):`)
    for (const u of out.undetermined.slice(0, 20)) console.error(`   · ${u}`)
  }
  if (out.fellBack) console.log('ℹ️  --staged 暂存集在扫描面内为空 ⇒ 退回全量(HEAD),防"空暂存恒绿"')
  if (out.mode === 'full' && !out.reds.length) {
    console.log(
      `ℹ️ 存量未接线 ${judged.unwired.length} 处 / ${namesOf.size} 个文件(面=${FACE_NAME[out.face]},只报数不判红;按形态:${
        Object.entries(judged.byKind)
          .map(([k, v]) => `${k}=${v}`)
          .join(' / ') || '无'
      })`,
    )
    let i = 0
    for (const [f, names] of namesOf) {
      if (i++ >= 40) {
        console.log(`   ……其余 ${namesOf.size - 40} 个文件略(--json 看全量)`)
        break
      }
      console.log(
        `   · ${f} × ${names.length}: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ' …' : ''}`,
      )
    }
    // C7 新族的存量读数**当场说出**(票面"扩判据与清偿必须同枚"):总数走上面那条,这里逐条点名。
    const fac = judged.factory
    console.log(
      `ℹ️ 工厂族(C7,导出 create*Handler / create*Transport):候选 ${fac.candidates} / 零生产调用方 ${fac.unwired.length} / 形态读不出 ${fac.unreadable.length}(定级沿用本门:只报数不判红,升 blocking 的前置 = 存量清零)`,
    )
    for (const u of fac.unwired) console.log(`   · ${u}`)
    for (const u of fac.unreadable)
      console.log(`   ⚠️ 名字命中但声明行读不出工厂形态 ⇒ 未立案(不判红也不计未判定):${u}`)
    if (i18n) {
      console.log(
        `ℹ️ i18n 码表(C6):未接线 ${i18nUnwiredTotal} 键(动态拼键 ${i18n.dynamic} 处、歧义绑定 ${i18n.ambiguous} 处、注入来源未判定 ${i18n.undeterminedSites} 处${i18n.skipped.length ? `、异常面板 ${i18n.skipped.length} 个` : ''} —— 动态/歧义/未判定只报数不判红)`,
      )
      for (const [f, v] of Object.entries(i18n.byFolder)) {
        if (!v.unwired) continue
        console.log(
          `   · 面板 ${f}: 未接线 ${v.unwired} / 五语言全有 ${v.keys} 键(样例: ${v.samples.join(', ')})`,
        )
      }
      for (const s of i18n.skipped) console.log(`   ⚠️ ${s}`)
    }
  }
  const verdict =
    out.exit === 0 ? '✅ 通过' : out.exit === 2 ? '❌ 无法判定(exit 2)' : '❌ 判红(exit 1)'
  console.log(
    `${verdict}(面=${FACE_NAME[out.face]} 扫描 ${judged.scanned} 文件 / 候选声明 ${judged.candidates.length} / 未接线 ${judged.unwired.length}${i18n ? ` / i18n 未接线 ${i18nUnwiredTotal}` : ''} / 工厂族 C7 ${judged.factory.candidates} 候选·${judged.factory.unwired.length} 零生产调用方 / 判红文件 ${out.reds.length} / 未判定 ${out.undetermined.length})`,
  )
  return out.exit
}

// ==================== 判据自检(纯函数 + 构造面,零副作用、不碰仓库)====================

const SS_UNWIRED = [
  'const DEFAULT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;',
  'function ensureStateDir(): void {}',
  'export function saveSession(id: string): void { ensureStateDir(); }',
  'export function pruneOldSessions(maxAgeMs: number = DEFAULT_MAX_AGE_MS): number { return maxAgeMs; }',
  '',
].join('\n')
/** 已接线形态:常量→prune→pruneOnWrite→saveSession,saveSession 被命令面 import 且取用 */
const SS_WIRED = [
  'const DEFAULT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;',
  'function pruneOnWrite(): void { pruneOldSessions(); }',
  'export function saveSession(id: string): void { pruneOnWrite(); }',
  'export function pruneOldSessions(maxAgeMs: number = DEFAULT_MAX_AGE_MS): number { return maxAgeMs; }',
  '',
].join('\n')
const REPL_CONSUMER = [
  "import { saveSession as persist } from '../sessions/state-store.js';",
  'export function loop(): void { persist("x"); }',
  '',
].join('\n')
const TC_SRC = [
  'export interface ResultBudgetContract { bytes: number }',
  'export interface ShapeContract { kind: string }',
  'export interface MountContract { contract?: ShapeContract; budget?: ResultBudgetContract }',
  'export function mayTouchThing(x: unknown): boolean { return !!x }',
  '',
].join('\n')
const TOOL_CONSUMER = [
  "import type { MountContract } from '@ihui/types';",
  'export interface Tool extends MountContract {}',
  '',
].join('\n')
// C7 工厂族夹具(G-816034 ①②)。**同一批名字**,三种定义形态各占一处:
//   createFooHandler / createBazHandler = 函数声明、createBarTransport = 箭头初值(带返回类型标注)、
//   createQuxTransport = 对象初值(读得出,**不是工厂** ⇒ 不立案)、
//   createLooseHandler = `export let` 整行无初值(读不出 ⇒ 报数点名、不立案、不进 exit 2)。
const HF_SRC = [
  'export function createFooHandler(deps: unknown): (e: unknown) => unknown { return (e) => [deps, e]; }',
  'export const createBarTransport = (): { send(): void } => ({ send() {} });',
  'export function createBazHandler(): void {}',
  'export const createQuxTransport: { send(): void } = { send() {} };',
  'export let createLooseHandler',
  '',
].join('\n')
/** 同词不同义对照:名字与 HF_SRC 里的工厂**完全同名**,定义却是 type / 接口字段 / class */
const HF_TYPE = [
  'export type createFooHandler = { run(): void }',
  'export interface UploadShape { createBarTransport: (o: unknown) => unknown }',
  'export class createBazHandler { send(): void {} }',
  '',
].join('\n')
/** 生产面消费者:三个都 import,但只取用两个 ⇒ 只 import 不取用那一支照旧红 */
const HF_CONSUMER = [
  "import { createFooHandler, createBarTransport, createBazHandler } from '../stream-handlers';",
  'export function loop(): void { createFooHandler(1); createBarTransport(); }',
  '',
].join('\n')
/** 噪声消费者:import 在、取用只写在注释与字符串里 ⇒ 一个都不算(验收②) */
const HF_NOISE = [
  "import { createFooHandler } from '../stream-handlers';",
  '// createFooHandler(1) 曾在 D113 接线 —— 注释里的提及不算消费者',
  'export const note = "createBarTransport() 也不算";',
  'export function loop(): void { return; }',
  '',
].join('\n')
const HF_DECL_FILE = 'apps/web/src/hooks/use-chat/stream-handlers.ts'
const HF_USE_FILE = 'apps/web/src/hooks/use-chat/send-message.ts'

// ==================== default 链夹具(2026-11-01,治"已接线误报未接线")====================
// 形状全部独立实现真仓那九枚:apps/api 的插件走 `export default fp(plugin, {`,路由走
// `export default 标识符`;消费者走 `import D from './x.js'`(server.ts / routes/index.ts)。
const DEF_DECL_FILE = 'apps/api/src/plugins/demo.ts'
const DEF_USE_FILE = 'apps/api/src/server.ts'
/** 形一:csrf.ts / tenant.ts / watch-aspect.ts 形(具名插件 + fp 包一层) */
const DEF_FP = [
  "import fp from 'fastify-plugin'",
  'const DEMO_TTL = 60',
  'export async function demoPlugin(server: unknown): Promise<void> { void DEMO_TTL; void server }',
  "export default fp(demoPlugin, { name: 'demo' })",
  '',
].join('\n')
/** 形二:v1-assistants.ts / auth-passkey.ts 形(`export default 标识符`) */
const DEF_IDENT = [
  'const DEMO_TTL = 60',
  'async function demoPlugin(server: unknown): Promise<void> { void DEMO_TTL; void server }',
  'export default demoPlugin',
  '',
].join('\n')
/** 形三:`export default function NAME(…)` —— 整段函数体就是这个槽位的声明体 */
const DEF_FUN = [
  'const DEMO_TTL = 60',
  'export default function demoPlugin(server: unknown): void { void DEMO_TTL; void server }',
  '',
].join('\n')
/** 形四:多行对象字面量 default 导出(跨度必须配平归零才算完) */
const DEF_OBJ = [
  'const DEMO_TTL = 60',
  'async function demoPlugin(): Promise<void> { void DEMO_TTL }',
  'export default {',
  '  handler: demoPlugin,',
  '  meta: { nested: 1 },',
  '}',
  '',
].join('\n')
/** 形五:`export { X as default }`(web 的 skeleton.tsx 真在用这一形) */
const DEF_AS_DEFAULT = [
  'const DEMO_TTL = 60',
  'async function demoPlugin(server: unknown): Promise<void> { void DEMO_TTL; void server }',
  'export { demoPlugin as default }',
  '',
].join('\n')
/** 反向锁 A:default 的声明体**没有**引用那枚常量(它只被无关的私有函数用)⇒ 不得顺带点亮 */
const DEF_NOREF = [
  'const DEMO_TTL = 60',
  'function unrelated(): number { return DEMO_TTL }',
  'async function demoPlugin(server: unknown): Promise<void> { void server }',
  'export default demoPlugin',
  '',
].join('\n')
/** 反向锁 B:模块根本没有 default 导出 ⇒ default 导入无从绑定 */
const DEF_NONE = [
  'const DEMO_TTL = 60',
  'export async function demoPlugin(server: unknown): Promise<void> { void DEMO_TTL; void server }',
  '',
].join('\n')
/** 反向锁 C:那句 export default 只活在注释里 ⇒ 遮噪后不可见 */
const DEF_COMMENTED_SRC = [
  'const DEMO_TTL = 60',
  'async function demoPlugin(server: unknown): Promise<void> { void DEMO_TTL; void server }',
  '// export default demoPlugin —— 注释里的声明不是声明',
  "export const note = 'export default demoPlugin';",
  '',
].join('\n')
/** 正消费者:default 导入且在顶层声明之外真取用 */
const DEF_USE = [
  "import demoPlugin from './plugins/demo.js'",
  'export function build(server: unknown): void { void demoPlugin; void server }',
  '',
].join('\n')
/** 只 import 不取用(既有那条"看起来有"的判序必须同样管住 default) */
const DEF_NOUSE = [
  "import demoPlugin from './plugins/demo.js'",
  'export function build(server: unknown): void { void server }',
  '',
].join('\n')
/** 取用只写在注释里 */
const DEF_COMMENTED_USE = [
  "import demoPlugin from './plugins/demo.js'",
  '// void demoPlugin 曾在 D113 接线',
  'export function build(server: unknown): void { void server }',
  '',
].join('\n')
/** 归属歧义:消费者自己声明了同名 local ⇒ 那次取用可能指自家,不算(对齐"同名不同物") */
const DEF_SHADOW = [
  "import demoPlugin from './plugins/demo.js'",
  'const demoPlugin = { stub: true }',
  'export function build(): unknown { return demoPlugin.stub }',
  '',
].join('\n')
/** 同目录他文件的 default 导入:目录段命中不足以证明归属(新尺比 specCompat 更严) */
const DEF_OTHER_DIR = [
  "import otherThing from './plugins/other.js'",
  'export function build(): void { void otherThing }',
  '',
].join('\n')
/** 混合形 `import D, { named } from`:默认半边此前整条被丢弃 */
const DEF_MIX_SRC = [
  'const DEMO_TTL = 60',
  'async function demoPlugin(server: unknown): Promise<void> { void DEMO_TTL; void server }',
  'export default demoPlugin',
  'export function clearDemoCache(): void {}',
  '',
].join('\n')
const DEF_MIX_USE = [
  "import demoPlugin, { clearDemoCache } from './plugins/demo.js'",
  'export function build(): void { demoPlugin(); clearDemoCache() }',
  '',
].join('\n')
const DEF_MIX_USE_NAMED_ONLY = [
  "import demoPlugin, { clearDemoCache } from './plugins/demo.js'",
  'export function build(): void { clearDemoCache() }',
  '',
].join('\n')
/** C6 第四族(拼接前缀)接线夹具:NS 是静态字符串常量 ⇒ t(NS + '.' + x) 产出可覆盖前缀 */
const CONCAT_ON =
  "const t = useTranslations('chat')\nconst NS = 'dyn'\nexport function K(x: string): string { return t(NS + '.' + x) }\n"

function selfTest() {
  let ran = 0
  let fail = 0
  const eq = (label, got, want) => {
    ran++
    const g = JSON.stringify(got)
    const w = JSON.stringify(want)
    if (g !== w) {
      fail++
      console.log(`  ❌ ${label}\n      got  ${g}\n      want ${w}`)
    } else console.log(`  ✅ ${label}`)
  }
  const uNames = (res) => res.unwired.map((u) => u.name).sort()

  // ① 正向证明 A:真未接线夹具必红(第八批实测:"名单有、从不命中"是门自己的失明形态)
  const rOff = judge(new Map([['apps/cli/src/sessions/state-store.ts', SS_UNWIRED]]))
  eq('W1 未接线夹具 ⇒ pruneOldSessions + DEFAULT_MAX_AGE_MS 双红', uNames(rOff), [
    'DEFAULT_MAX_AGE_MS',
    'pruneOldSessions',
  ])
  // ② 正向证明 B:已接线夹具必绿(闭包链 saveSession→pruneOnWrite→prune→const)
  const rOn = judge(
    new Map([
      ['apps/cli/src/sessions/state-store.ts', SS_WIRED],
      ['apps/cli/src/commands/repl.ts', REPL_CONSUMER],
    ]),
  )
  eq('W2 已接线夹具(写生命周期点 + 生产 importer)⇒ 0 未接线', rOn.unwired.length, 0)
  // ③ 变异对照 M1:关掉传递闭包 ⇒ W2 夹具必退回红(证明闭包一支有牙)
  eq(
    'M1 mutate=no-closure ⇒ 已接线夹具仍判 2 处未接线(闭包不是摆设)',
    uNames(
      judge(
        new Map([
          ['apps/cli/src/sessions/state-store.ts', SS_WIRED],
          ['apps/cli/src/commands/repl.ts', REPL_CONSUMER],
        ]),
        { mutate: 'no-closure' },
      ),
    ),
    ['DEFAULT_MAX_AGE_MS', 'pruneOldSessions'],
  )
  // ④ 变异对照 M2:关掉外部消费整支 ⇒ 全链失去种子,必红(证明外部引用一支有牙)
  eq(
    'M2 mutate=no-external-refs ⇒ 已接线夹具仍判未接线(外部消费不是摆设)',
    judge(
      new Map([
        ['apps/cli/src/sessions/state-store.ts', SS_WIRED],
        ['apps/cli/src/commands/repl.ts', REPL_CONSUMER],
      ]),
      { mutate: 'no-external-refs' },
    ).unwired.length,
    2,
  )
  // ⑤ 测试面排除
  eq(
    'T1 唯一消费者在 tests/ ⇒ 整面排除,仍判未接线',
    uNames(
      judge(
        new Map([
          ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
          ['apps/cli/tests/s.test.ts', REPL_CONSUMER],
        ]),
      ),
    ),
    ['DEFAULT_MAX_AGE_MS', 'pruneOldSessions'],
  )
  // ⑥ 只 import 不取用 ⇒ 不算消费者
  eq(
    'T2 import 了却从未取用 ⇒ 不算消费者',
    judge(
      new Map([
        ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
        ['apps/cli/src/commands/repl.ts', REPL_CONSUMER.replace('persist("x")', '1')],
      ]),
    ).unwired.length,
    2,
  )
  // ⑦ 注释提及不算消费者(本仓最高频失效型)
  eq(
    'T3 取用只写在注释里 ⇒ 遮噪后不可见,不算消费者',
    judge(
      new Map([
        ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
        [
          'apps/cli/src/commands/repl.ts',
          REPL_CONSUMER.replace('persist("x")', '// persist("x") 曾经接线'),
        ],
      ]),
    ).unwired.length,
    2,
  )
  // ⑧ 纯 re-export 不算消费者
  eq(
    'T4 barrel 只 `export { saveSession } from …` ⇒ barrel 不消费',
    judge(
      new Map([
        ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
        [
          'apps/cli/src/sessions/index.ts',
          "export { saveSession } from './state-store.js';\nexport { saveSession } from './state-store.js'\n",
        ],
      ]),
    ).unwired.length,
    2,
  )
  // ⑨ specifier 链不符 ⇒ 不算消费者(宁严不假绿)
  eq(
    'T5 import 的 specifier 与声明模块无链可寻 ⇒ 不认',
    judge(
      new Map([
        ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
        [
          'apps/cli/src/commands/repl.ts',
          REPL_CONSUMER.replace('../sessions/state-store.js', '../other/store.js'),
        ],
      ]),
    ).unwired.length,
    2,
  )
  // ⑩ 契约面:MountContract 被 tools 面取用 ⇒ 类型闭包接线;谓词无消费者 ⇒ 单点红
  const rC = judge(
    new Map([
      ['packages/types/src/tool-contract.ts', TC_SRC],
      ['apps/cli/src/tools/index.ts', TOOL_CONSUMER],
    ]),
  )
  eq('C1 契约类型经 Mount 闭包接线、谓词 mayTouchThing 零消费者 ⇒ 只剩它红', uNames(rC), [
    'mayTouchThing',
  ])
  const rC2 = judge(
    new Map([
      ['packages/types/src/tool-contract.ts', TC_SRC],
      [
        'apps/cli/src/tools/index.ts',
        TOOL_CONSUMER +
          "import { mayTouchThing } from '@ihui/types';\nexport function gate(x: unknown): boolean { return mayTouchThing(x) }\n",
      ],
    ]),
  )
  eq('C2 谓词补上生产消费者 ⇒ 0 未接线', rC2.unwired.length, 0)
  // ⑪ 形态收录边界:非导出清理函数 / camelCase 保留量 / scripts 层不立案
  eq(
    'K1 非导出的 pruneZombie 与 artifactRetentionDays 都不是候选',
    judge(
      new Map([
        [
          'apps/x/src/y.ts',
          'function pruneZombie(): void {}\nconst artifactRetentionDays = 7\nexport function useIt(): void {}\n',
        ],
      ]),
    ).unwired.length,
    0,
  )
  eq(
    'K2 大写族命中:CACHE_TTL_MS 是候选(policy-const)',
    judge(new Map([['apps/api/src/z.ts', 'export const CACHE_TTL_MS = 100\n']])).unwired.map(
      (u) => u.kinds[0],
    ),
    ['policy-const'],
  )
  eq(
    'K3 scripts/ 与测试路径都不入扫描面',
    [
      inScanRoot('scripts/check-x.mjs'),
      inScanRoot('apps/web/src/a.tsx'),
      inScanRoot('apps/cli/tests/a.test.ts'),
      inScanRoot('packages/types/src/tool-contract.ts'),
    ],
    [false, true, false, true],
  )
  // K4(2026-10-16 立,2026-11-01 本票改判):app 目录自本票起**候选面与消费者面同步入面**
  //     (主席逐条实测授权扩根;此前只入发射点面,models-api.ts/llm.ts 两枚已接线声明被误报)。
  eq(
    'K4 app/ 与 extension 生产根同入候选面+发射点面;非生产根与测试面不入',
    [
      inI18nScanRoot('apps/web/app/(main)/admin/x/page.tsx'),
      inScanRoot('apps/web/app/(main)/admin/x/page.tsx'),
      inScanRoot('apps/extension/entrypoints/content.ts'),
      inScanRoot('apps/extension/lib/x.ts'),
      inScanRoot('apps/web/a.test.tsx'),
      inI18nScanRoot('packages/i18n/src/x.ts'),
    ],
    [true, true, true, true, false, true],
  )
  // ⑫ specCompat 的三种链形
  eq(
    'S1 @ihui/<pkg> 对 packages/<pkg>/src/** 兼容;父目录段/基名兼容;无关路径不兼容',
    [
      specCompat('@ihui/types', 'packages/types/src/tool-contract.ts'),
      specCompat('../sessions/index.js', 'apps/cli/src/sessions/state-store.ts'),
      specCompat('../other/store.js', 'apps/cli/src/sessions/state-store.ts'),
    ],
    [true, true, false],
  )
  // ⑬ 棘轮四向(staged vs HEAD 锚点)
  eq(
    'R1 staged 2 > 锚点 1 ⇒ 红(新增即拦)',
    decide({ stagedCounts: { 'f.ts': 2 }, headCounts: { 'f.ts': 1 }, mode: 'staged' }).exit,
    1,
  )
  eq(
    'R2 齐平 ⇒ 绿(存量不追)',
    decide({ stagedCounts: { 'f.ts': 1 }, headCounts: { 'f.ts': 1 }, mode: 'staged' }).exit,
    0,
  )
  eq(
    'R3 减到 0 ⇒ 绿(只减不增)',
    decide({ stagedCounts: {}, headCounts: { 'f.ts': 3 }, mode: 'staged' }).exit,
    0,
  )
  eq(
    'R4 新文件带未接线(锚点缺省=0)⇒ 红',
    decide({ stagedCounts: { 'g.ts': 1 }, headCounts: {}, mode: 'staged' }).exit,
    1,
  )
  // ⑭ 空扫与未判定:判据失明不得表现为"通过"
  eq(
    'E1 空扫(0 个扫描根源文件)⇒ undetermined ⇒ decide exit 2(空扫不记绿)',
    (() => {
      const r = judge(
        new Map([
          ['README.md', 'x'],
          ['scripts/foo.mjs', 'x'],
        ]),
      )
      return decide({ stagedCounts: r.perFile, mode: 'full', undetermined: r.undetermined }).exit
    })(),
    2,
  )
  eq(
    'E2 全量档默认不判存量红(防恒红);--strict 才问责',
    [
      decide({ stagedCounts: { 'f.ts': 2 }, mode: 'full' }).exit,
      decide({ stagedCounts: { 'f.ts': 2 }, mode: 'full', strict: true }).exit,
    ],
    [0, 1],
  )
  // ⑮ 遮噪两层的反向对照:模板里不得长出 import
  eq(
    'N1 模板串内的伪 import 不被认成消费者',
    judge(
      new Map([
        ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
        [
          'apps/cli/src/commands/repl.ts',
          'export function loop(): string { return "x"; }\nconst noise = `${saveSession}`;\n',
        ],
      ]),
    ).unwired.length,
    2,
  )

  // ⑯ C6 i18n 维(G-816043):码表键 ⇒ 反查生产点,票面三验收 + 棘轮合流
  const LEX_KEYS = { chat: { hi: '你好', bye: '再见' }, items: { count: '条数' } }
  const lexText = JSON.stringify(LEX_KEYS)
  const lexMap = new Map(LEX_LANGS.map((L) => [`packages/i18n/messages/web/${L}.json`, lexText]))
  const NO_EMIT = 'export function B(): number { return 1 }\n'
  const EMIT_ALL =
    "const t = useTranslations('chat')\nconst u = useTranslations('items')\nexport function A(): string { return t('hi') + t('bye') + u('count') }\n"
  const iOff = judge(new Map([['apps/web/src/a.tsx', NO_EMIT]]), { lexicon: lexMap })
  eq(
    'I1 验收① 五语言全有 + 全仓零发射点 ⇒ 3 键未接线(perFile 归 en.json 计数)',
    [
      iOff.i18n.byFolder.web.keys,
      iOff.i18n.byFolder.web.unwired,
      iOff.i18n.byFolder.web.samples,
      iOff.perFile['packages/i18n/messages/web/en.json'],
    ],
    [3, 3, ['chat.bye', 'chat.hi', 'items.count'], 3],
  )
  const iOn = judge(new Map([['apps/web/src/a.tsx', EMIT_ALL]]), { lexicon: lexMap })
  eq(
    'I2 验收② 发射点齐备 ⇒ 0 未接线(门对自家产出形态的必答题)',
    [iOn.i18n.byFolder.web.unwired, iOn.perFile['packages/i18n/messages/web/en.json']],
    [0, undefined],
  )
  const lexDyn = new Map(
    LEX_LANGS.map((L) => [
      `packages/i18n/messages/web/${L}.json`,
      JSON.stringify({ chat: { hi: 'a', dyn: { title: 't' } } }),
    ]),
  )
  const iDyn = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nexport function D(x: string): string { return t(`dyn.${x}`) }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    'I3 验收③ 模板前缀 ⇒ 前缀 chat.dyn. 覆盖子键 chat.dyn.title 摘出未接线,chat.hi 叶子仍报(不静默)',
    [
      iDyn.i18n.dynamic,
      iDyn.i18n.byFolder.web.unwired,
      iDyn.i18n.byFolder.web.samples,
      iDyn.i18n.prefixes,
    ],
    [0, 1, ['chat.hi'], 1],
  )
  const iFullDyn = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nexport function K(x: string): string { return t(`${x}`) + t(x) }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I11 全动态实参(模板无静态前缀/裸表达式)⇒ 计动态 2 处报数,任何键都不被静默盖掉',
    [iFullDyn.i18n.dynamic, iFullDyn.i18n.byFolder.web.unwired],
    [2, 3],
  )
  const iNoise = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "// const t = useTranslations('chat')\n// t('hi')\nexport const s = \"t('hi')\";\nconst u = useTranslations('items')\nexport function E(): string { return u('count') }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I4 注释与字符串里的伪发射都不可见 ⇒ 只有 items.count 被真接线',
    [iNoise.i18n.emitted, iNoise.i18n.byFolder.web.unwired],
    [1, 2],
  )
  const iAmb = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "function F(): string {\n  const t = useTranslations('chat')\n  return t('hi')\n}\nfunction G(): string {\n  const t = useTranslations('items')\n  return t('count')\n}\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I5 同文件同名变量绑双 ns ⇒ 计歧义 2 处且不接线(判不了 ≠ 判没有)',
    [iAmb.i18n.ambiguous, iAmb.i18n.byFolder.web.unwired],
    [2, 3],
  )
  const iDynNs = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        'const t = useTranslations(`chat.${x}`)\nexport function H(x: string): string { return t(`hi`) }\n',
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I9 动态 ns ⇒ 该变量的调用计动态报数(不静默)',
    [iDynNs.i18n.dynamic, iDynNs.i18n.byFolder.web.unwired],
    [1, 3],
  )
  const iRich = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nexport function J(): ReactNode { return t.rich('hi', { b: (c) => c }) }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq('I10 t.rich 同为发射形态 ⇒ chat.hi 接线', iRich.i18n.byFolder.web.unwired, 2)
  const lexShared = new Map(
    LEX_LANGS.map((L) => [`packages/i18n/messages/shared/${L}.json`, lexText]),
  )
  const iCross = judge(new Map([['apps/web/src/a.tsx', EMIT_ALL]]), {
    lexicon: new Map([...lexMap, ...lexShared]),
  })
  eq(
    'I6 运行时词包 mergeMessages 深合并 ⇒ 发射点跨面板同串即接线',
    [
      iCross.i18n.byFolder.web.unwired,
      iCross.i18n.byFolder.shared.unwired,
      Object.keys(iCross.i18n.perFile).length,
    ],
    [0, 0, 0],
  )
  const lexPartial = new Map(
    LEX_LANGS.filter((L) => L !== 'ko').map((L) => [
      `packages/i18n/messages/api/${L}.json`,
      lexText,
    ]),
  )
  const iSkip = judge(new Map([['apps/web/src/a.tsx', EMIT_ALL]]), {
    lexicon: new Map([...lexMap, ...lexPartial]),
  })
  eq(
    'I7 面板缺 ko ⇒ 整面板跳过并报名(不静默算绿)',
    [
      iSkip.i18n.byFolder.api ?? null,
      iSkip.i18n.skipped.length === 1 && /api/.test(iSkip.i18n.skipped[0]),
    ],
    [null, true],
  )
  eq(
    'I8 C6 计数并入 perFile ⇒ 与 C1~C5 共用同一 decide 棘轮(词表齐平不红、src 新增照红)',
    decide({
      stagedCounts: { 'packages/i18n/messages/web/en.json': 3, 'apps/x/src/a.ts': 1 },
      headCounts: { 'packages/i18n/messages/web/en.json': 3, 'apps/x/src/a.ts': 0 },
      mode: 'staged',
    }).exit,
    1,
  )
  // 第二族发射形态:import 的 t/translate/i18n 与 useTt/useI18n 钩子(根 ns 直发全键)
  const iImp = judge(
    new Map([
      [
        'apps/cli/src/run.ts',
        "import { t } from '../i18n/index.js'\nexport function M(): string { return t('chat.hi') }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I12 import { t } from i18n 家族 ⇒ t(全键) 根 ns 直发接线(cli 真实形状)',
    [iImp.i18n.emitted, iImp.i18n.byFolder.web.unwired],
    [1, 2],
  )
  const iTr = judge(
    new Map([
      [
        'apps/api/src/notify.ts',
        "import { translate } from '@ihui/i18n'\nexport function A(): string { return translate('chat.hi') }\nexport function B(m: unknown): string { return translate(m, 'chat.bye') }\nexport function C(m: unknown, k: string): string { return translate(m, k) }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I13 translate 双形:单参键与双参第二实参都接线,双参变量键 ⇒ 计动态(3 发射 2 接线 1 动态)',
    [iTr.i18n.emitted, iTr.i18n.dynamic, iTr.i18n.byFolder.web.unwired],
    [2, 1, 1],
  )
  const iHook = judge(
    new Map([
      [
        'apps/mobile-rn/src/s.ts',
        "import { useTt, useI18n } from '@/i18n'\nexport function A(): string { const tt = useTt(); return tt('chat.hi') }\nexport function B(): string { const { t } = useI18n(); return t('chat.bye') }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I14 useTt()/useI18n() 钩子(直收与解构)⇒ 返回的取词函数按根 ns 接线',
    [iHook.i18n.emitted, iHook.i18n.byFolder.web.unwired],
    [2, 1],
  )
  // 第三族:静态键表(d72e9ccf42 治理模式,NAV_LABEL_KEY 全族的判据形态)
  const KEY_TABLE_SRC = [
    'const t = useTranslations()',
    'const CHAT_LABEL_KEY: Record<string, string> = {',
    "  hi: 'chat.hi',",
    "  bye: 'chat.bye',",
    '}',
    'export function L(x: string): string { return t(CHAT_LABEL_KEY[x] ?? "chat.hi") }',
    '',
  ].join('\n')
  const iTab = judge(new Map([['apps/web/src/a.tsx', KEY_TABLE_SRC]]), { lexicon: lexMap })
  eq(
    'I15 静态键表 + 表索引调用 ⇒ 表内全键接线(与 d72e9ccf42 治理模式同形)',
    [
      iTab.i18n.emitted,
      iTab.i18n.dynamic,
      iTab.i18n.byFolder.web.unwired,
      iTab.i18n.byFolder.web.samples,
    ],
    [2, 0, 1, ['items.count']],
  )
  const iTabNoUse = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const CHAT_LABEL_KEY: Record<string, string> = {\n  hi: 'chat.hi',\n  bye: 'chat.bye',\n}\nexport function L(x: string): string { return x }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I16 表声明了但零索引取用 ⇒ 不算接线(表本身不是发射点)',
    [iTabNoUse.i18n.emitted, iTabNoUse.i18n.byFolder.web.unwired],
    [0, 3],
  )
  const iTabBad = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations()\nconst BAD = {\n  hi: makeKey(),\n  bye: 'chat.bye',\n}\nexport function L(x: string): string { return t(BAD[x]) }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I17 表值非字面量 ⇒ 整表不认,调用照旧计动态(假表不得成接线捷径)',
    [iTabBad.i18n.dynamic, iTabBad.i18n.byFolder.web.unwired],
    [1, 3],
  )
  const iTabRoot = judge(
    new Map([
      [
        'apps/cli/src/run.ts',
        "import { t } from '../i18n/index.js'\nconst KEY_MAP: Record<string, string> = {\n  hi: 'chat.hi',\n  bye: 'chat.bye',\n}\nexport function M(x: string): string { return t(KEY_MAP[x]) }\n",
      ],
    ]),
    { lexicon: lexMap },
  )
  eq(
    'I18 根 ns 取词函数同样认静态键表索引(cli 形状)',
    [iTabRoot.i18n.emitted, iTabRoot.i18n.byFolder.web.unwired],
    [2, 1],
  )

  // ⑱' C6 第四族(2026-11-01 立):静态前缀 + 变量拼接 —— t(PREFIX + '.' + x) / t('a.' + b) /
  //     t(`${CONST}.${x}`)。方向恒为漏报不假绿:前缀读不出 ⇒ 照旧计动态,绝不外推覆盖。
  const CONCAT_FIXTURE = CONCAT_ON
  const iCon = judge(new Map([['apps/web/src/a.tsx', CONCAT_FIXTURE]]), { lexicon: lexDyn })
  eq(
    'U1 验收·接线 const 前缀拼接 ⇒ 前缀 chat.dyn. 覆盖子键(改前整条判动态)',
    [
      iCon.i18n.dynamic,
      iCon.i18n.prefixes,
      iCon.i18n.byFolder.web.unwired,
      iCon.i18n.byFolder.web.samples,
    ],
    [0, 1, 1, ['chat.hi']],
  )
  const iConLit = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nexport function K(x: string): string { return t('dyn.' + x) }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    "U2 验收·字面量起手拼接 t('dyn.' + x)(改前被误记成伪全键 dyn.)",
    [iConLit.i18n.dynamic, iConLit.i18n.byFolder.web.unwired],
    [0, 1],
  )
  const iConTm = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nconst NS = 'dyn'\nexport function K(x: string): string { return t(`${NS}.${x}`) }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    'U3 模板内插常量 t(`${NS}.${x}`) ⇒ 前缀可求值部分照收',
    [iConTm.i18n.byFolder.web.unwired, iConTm.i18n.byFolder.web.samples],
    [1, ['chat.hi']],
  )
  const iConKey = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nconst NS = 'dyn'\nexport function K(): string { return t(NS + '.title') }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    'U4 整链静态可求 ⇒ 按全键接线(chat.dyn.title 直发)',
    [iConKey.i18n.emitted, iConKey.i18n.byFolder.web.unwired],
    [1, 1],
  )
  const iConOff = judge(new Map([['apps/web/src/a.tsx', CONCAT_ON]]), {
    lexicon: lexDyn,
    mutate: 'no-concat-prefix',
  })
  eq(
    'M7 变异对照 mutate=no-concat-prefix ⇒ 已接线的拼接夹具退回动态+未接线(新识别不是摆设)',
    [iConOff.i18n.dynamic, iConOff.i18n.byFolder.web.unwired],
    [1, 2],
  )
  const iConBad = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nexport function K(x: string): string { return t(JUNK_PREFIX + '.' + x) }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    'U5 前缀不可静态求值(标识符无常量定义)⇒ 不认,照旧动态不静默盖键',
    [iConBad.i18n.dynamic, iConBad.i18n.byFolder.web.unwired],
    [1, 2],
  )
  const iConLet = judge(
    new Map([
      [
        'apps/web/src/a.tsx',
        "const t = useTranslations('chat')\nlet NS2 = 'dyn'\nexport function K(x: string): string { return t(NS2 + '.' + x) }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    'U6 let 声明可被重赋值 ⇒ 不算静态常量,不认(宁漏报不假绿)',
    [iConLet.i18n.dynamic, iConLet.i18n.byFolder.web.unwired],
    [1, 2],
  )
  const iConRoot = judge(
    new Map([
      [
        'apps/cli/src/run.ts',
        "import { t } from '../i18n/index.js'\nconst P = 'chat.dyn.'\nexport function M(x: string): string { return t(P + x) }\n",
      ],
    ]),
    { lexicon: lexDyn },
  )
  eq(
    'U7 根 ns 第二族同样吃拼接前缀(cli 形状)',
    [iConRoot.i18n.prefixes, iConRoot.i18n.byFolder.web.unwired],
    [1, 1],
  )

  // ⑯b C6 第五族(2026-11-05,G-816043 补):**注入型取词器** —— prop / 参数解构 / context / 钩子返回。
  //   正例四条必须全部接线;反例四条照旧红(不许把门关成"含 t( 就放行")。
  const INJ_POS = [
    [
      'P1 参数解构 ({ t }: Props)',
      "import type { TFunction } from '@ihui/types'\nexport function S({ t }: { t: TFunction }): string { return t('chat.hi') }\n",
    ],
    [
      'P2 props 解构 const { t } = props',
      "export function S(props: { t: (k: string) => string }): string { const { t } = props; return t('chat.hi') }\n",
    ],
    [
      'P3 取词钩子返回 const t = useXxxTranslator()',
      "export function S(): string { const t = useXxxTranslator(); return t('chat.hi') }\n",
    ],
    [
      'P4 context const t = useContext(X).t',
      "export function S(): string { const t = useContext(I18nCtx).t; return t('chat.hi') }\n",
    ],
  ]
  for (const [name, src] of INJ_POS) {
    const r = judge(new Map([['apps/mobile-rn/src/a.tsx', src]]), { lexicon: lexMap })
    eq(
      `I19 ${name} ⇒ 发射点接线(chat.hi 摘出未接线,余 2 键仍报)`,
      [r.i18n.emitted, r.i18n.byFolder.web.unwired],
      [1, 2],
    )
  }
  const INJ_NEG = [
    [
      'N1 局部变量持有普通字符串冒充 t',
      "const t = 'not-a-translator'\nexport function S(): string { return t('chat.hi') }\n",
    ],
    [
      'N2 局部函数把字面量拼接冒充翻译',
      "const t = (k: string) => 'raw.' + k\nexport function S(): string { return t('chat.hi') }\n",
    ],
    ['N3 未包 i18n 的直接中文串', "export function S(): string { return '你好' }\n"],
    ['N4 识别不了的动态键', "export function S(k: string): string { return t(k) }\n"],
  ]
  for (const [name, src] of INJ_NEG) {
    const r = judge(new Map([['apps/mobile-rn/src/a.tsx', src]]), { lexicon: lexMap })
    eq(
      `I20 ${name} ⇒ 不接线(3 键全部留在未接线)`,
      [r.i18n.emitted, r.i18n.byFolder.web.unwired],
      [0, 3],
    )
  }
  eq(
    'I20 来源无法静态判定 ⇒ 落 undetermined 计数(不折成 0、也不当绿)',
    judge(new Map([['apps/mobile-rn/src/a.tsx', INJ_NEG[3][1]]]), { lexicon: lexMap }).i18n
      .undeterminedSites,
    1,
  )
  eq(
    'M8 变异对照 mutate=no-injected ⇒ 已接线的 props 注入正例退回未接线(新族不是摆设)',
    judge(new Map([['apps/mobile-rn/src/a.tsx', INJ_POS[1][1]]]), {
      lexicon: lexMap,
      mutate: 'no-injected',
    }).i18n.byFolder.web.unwired,
    3,
  )

  // ⑰ C7 工厂族(G-816034 ①②):候选族扩到导出 create*Handler / create*Transport
  //   成对用例:命中必红 / 接线必绿 / 只 import 不取用仍红 / 注释与字符串提及不算消费者 /
  //   同名但类型不同不得算候选 / 形状读不出报数不立案 / 集合推不出来落未判定 / 定级不动。
  const fOff = judge(new Map([[HF_DECL_FILE, HF_SRC]]))
  eq(
    'F1 验收① 新族命中必红:三个读得出是工厂的导出 ⇒ 逐条点名 3 处零生产调用方',
    [
      fOff.factory.candidates,
      fOff.factory.unwired.length,
      uNames(fOff),
      fOff.byKind['handler-factory'],
    ],
    [3, 3, ['createBarTransport', 'createBazHandler', 'createFooHandler'], 3],
  )
  eq(
    'F2 同词不同义的反向锁:createQuxTransport(对象初值)与 createLooseHandler 都不在候选里',
    fOff.candidates.map((c) => c.name).sort(),
    ['createBarTransport', 'createBazHandler', 'createFooHandler'],
  )
  // 正向证明(接线必绿):同一批声明,补上真取用的生产 importer
  const HF_WIRED =
    "import { createFooHandler, createBarTransport, createBazHandler } from '../stream-handlers';\nexport function loop(): void { createFooHandler(1); createBarTransport(); createBazHandler(); }\n"
  const fOn = judge(
    new Map([
      [HF_DECL_FILE, HF_SRC],
      [HF_USE_FILE, HF_WIRED],
    ]),
  )
  eq(
    'F3 三个工厂都被生产面 import 且真取用 ⇒ 0 未接线(新族不是恒真摆设)',
    [fOn.factory.candidates, fOn.factory.unwired.length, fOn.perFile[HF_DECL_FILE] ?? 0],
    [3, 0, 0],
  )
  // 变异对照 M3:关掉外部消费整支 ⇒ 已接线夹具必退回 3 处红(证明新族走的是同一种子判据)
  eq(
    'M3 mutate=no-external-refs ⇒ 已接线的工厂夹具仍判 3 处未接线',
    judge(
      new Map([
        [HF_DECL_FILE, HF_SRC],
        [HF_USE_FILE, HF_WIRED],
      ]),
      { mutate: 'no-external-refs' },
    ).factory.unwired.length,
    3,
  )
  // 变异对照 M4:关掉传递闭包 —— 工厂经"同文件宿主"接线的那一支必须有牙
  const HF_CLO =
    'const DEFAULT_TTL_MS = 1\nfunction createWrappedHandler(): unknown { return DEFAULT_TTL_MS }\nexport function mount(): unknown { return createWrappedHandler() }\n'
  eq(
    'M4 mutate=no-closure ⇒ 工厂喂给已接线宿主的常量仍判红(闭包对新族同样有效)',
    judge(
      new Map([
        [HF_DECL_FILE, HF_CLO],
        [
          HF_USE_FILE,
          "import { mount } from '../stream-handlers';\nexport function go(): void { mount() }\n",
        ],
      ]),
      { mutate: 'no-closure' },
    ).unwired.map((u) => u.name),
    ['DEFAULT_TTL_MS'],
  )
  eq(
    'F4 只 import 不取用 ⇒ 新族照旧不算消费者(createBazHandler 单点红)',
    judge(
      new Map([
        [HF_DECL_FILE, HF_SRC],
        [HF_USE_FILE, HF_CONSUMER],
      ]),
    ).factory.unwired,
    [`${HF_DECL_FILE}:3 createBazHandler`],
  )
  eq(
    'F5 验收② 注释与字符串里的提及不算消费者(遮噪后不可见,3 处照红)',
    judge(
      new Map([
        [HF_DECL_FILE, HF_SRC],
        [HF_USE_FILE, HF_NOISE],
      ]),
    ).factory.unwired.length,
    3,
  )
  eq(
    'F6 票面"同词不同义":与工厂**完全同名**的 type/接口字段/class 一律不立案',
    (() => {
      const r = judge(new Map([['apps/miniapp-taro/src/pkg-ai/ai/cards/types.ts', HF_TYPE]]))
      return [r.scanned, r.candidates.length, r.factory.candidates, r.unwired.length]
    })(),
    [1, 0, 0, 0],
  )
  eq(
    'F7 名字边界(宁窄):createdHandler/…Factory/复数/非导出都不立案,createHandler 与 create*Transport 立案',
    [
      isHandlerFactoryName('createToolDeltaHandler', true),
      isHandlerFactoryName('createHandler', true),
      isHandlerFactoryName('createMemoryTransport', true),
      isHandlerFactoryName('createdHandler', true),
      isHandlerFactoryName('createHandlerFactory', true),
      isHandlerFactoryName('createToolDeltaHandlers', true),
      isHandlerFactoryName('createLooseHandler', false),
    ],
    [true, true, true, false, false, false, false],
  )
  eq(
    'F8 形状三态:函数/箭头(夹返回类型标注)=factory、对象初值=not-factory、整行无初值=unknown',
    [
      declShape('export function createAHandler(): void {}', 0),
      declShape('export const createAHandler = (d: unknown): H => ({})', 1),
      declShape('export const createAHandler = base(H)', 1),
      declShape('export const createAHandler: H = { run() {} }', 1),
      declShape('export let createAHandler', 1),
      declShape('export interface createAHandler { run(): void }', 3),
      declShape('export class createAHandler { run() {} }', 2),
    ],
    ['factory', 'factory', 'not-factory', 'not-factory', 'unknown', 'not-factory', 'not-factory'],
  )
  eq(
    'F9 名字命中而形状读不出 ⇒ 报数逐条点名、不立案、也**不进 exit 2**(§12e:合法写法不得造恒红门)',
    [
      fOff.factory.unreadable,
      fOff.undetermined.length,
      decide({ stagedCounts: fOff.perFile, mode: 'full', undetermined: fOff.undetermined }).exit,
    ],
    [[`${HF_DECL_FILE}:5 createLooseHandler`], 0, 0],
  )
  eq(
    'F10 factoryFace 纯函数投影(候选/未接线点名/读不出三档各归各)',
    factoryFace(
      [
        { file: 'a.ts', line: 1, name: 'createXHandler', kinds: ['handler-factory'] },
        { file: 'a.ts', line: 2, name: 'K', kinds: ['policy-const'] },
      ],
      [{ file: 'a.ts', line: 1, name: 'createXHandler', kinds: ['handler-factory'] }],
      ['a.ts:9 createYHandler'],
    ),
    { candidates: 1, unwired: ['a.ts:1 createXHandler'], unreadable: ['a.ts:9 createYHandler'] },
  )
  eq(
    'F11 集合推导失败落未判定:候选文件在判定面取不到内容 ⇒ 未判定点名,decide 给 exit 2(不记绿)',
    (() => {
      const r = judge(new Map([[HF_DECL_FILE, null]]), { face: 'head' })
      return [
        r.factory.candidates,
        r.undetermined.length,
        decide({ stagedCounts: r.perFile, mode: 'full', undetermined: r.undetermined }).exit,
      ]
    })(),
    [0, 1, 2],
  )
  eq(
    'F12 定级不动:C7 计数并入同一条 perFile 棘轮(新增即拦、齐平不红、全量档不判存量红)',
    [
      decide({
        stagedCounts: { [HF_DECL_FILE]: 3 },
        headCounts: { [HF_DECL_FILE]: 2 },
        mode: 'staged',
      }).exit,
      decide({
        stagedCounts: { [HF_DECL_FILE]: 3 },
        headCounts: { [HF_DECL_FILE]: 3 },
        mode: 'staged',
      }).exit,
      decide({ stagedCounts: fOff.perFile, headCounts: fOff.perFile, mode: 'full' }).exit,
    ],
    [1, 0, 0],
  )

  // F13(2026-10-06 G-816034 复核副产):F5 的噪声注释写在**第一个顶层声明之前**,host 行域规则
  // 就已经把它挡掉了 ⇒ F5 证不了"遮噪"这一层承重(把注释遮噪改松,F5 一条都不翻)。
  // 这一对把同一段提及放进函数体里(它确实落在宿主行域内),两种写法只差一个 `// `:
  // 注释形态必须仍 3 处未接线(唯一防线是遮噪),去掉标记的形态必须少 1 处(接线真生效)。
  // ⇒ 遮噪被改松 ⇒ 第一臂翻绿;`// ` 前缀写错/替换落空 ⇒ 第二臂翻红。
  const HF_IN_BODY = (withMarker) =>
    [
      "import { createFooHandler } from '../stream-handlers';",
      'export function loop(): void {',
      `  ${withMarker ? '// ' : ''}createFooHandler(1)`,
      '  return;',
      '}',
      '',
    ].join('\n')
  eq(
    'F13 注释落在宿主行域内时遮噪才是唯一防线(成对:注释形态仍 3 红 / 去掉注释标记即接线)',
    [
      judge(
        new Map([
          [HF_DECL_FILE, HF_SRC],
          [HF_USE_FILE, HF_IN_BODY(true)],
        ]),
      ).factory.unwired.length,
      judge(
        new Map([
          [HF_DECL_FILE, HF_SRC],
          [HF_USE_FILE, HF_IN_BODY(false)],
        ]),
      ).factory.unwired.length,
    ],
    [3, 2],
  )

  // ⑱ default 链(2026-11-01):default 导入接进"声明体边 + 传递闭包",只扩认链、不松判据。
  const DEF_FORMS = [
    ['形一 export default fp(plugin, {', DEF_FP],
    ['形二 export default 标识符', DEF_IDENT],
    ['形三 export default function', DEF_FUN],
    ['形四 export default 对象字面量(多行)', DEF_OBJ],
    ['形五 export { X as default }', DEF_AS_DEFAULT],
  ]
  const defPair = (src, use, useFile = DEF_USE_FILE) =>
    new Map([
      [DEF_DECL_FILE, src],
      [useFile, use],
    ])
  const defRun = (src, use, opts = {}, useFile = DEF_USE_FILE) =>
    judge(defPair(src, use, useFile), opts)
  eq(
    'D1 五形 default 导出 + default 导入并取用 ⇒ 全部 0 未接线(改前五形全判 1 处 = 本票要修的误报)',
    DEF_FORMS.map(([, src]) => defRun(src, DEF_USE).unwired.length),
    [0, 0, 0, 0, 0],
  )
  eq(
    'M5 变异对照 mutate=no-external-refs ⇒ 五形全退回红(证明 default 链靠的是外部消费,不是豁免)',
    DEF_FORMS.map(([, src]) => defRun(src, DEF_USE, { mutate: 'no-external-refs' }).unwired.length),
    [1, 1, 1, 1, 1],
  )
  eq(
    'M6 变异对照 mutate=no-closure ⇒ 五形全退回红(证明走的是既有声明体边,不是第二条闭包)',
    DEF_FORMS.map(([, src]) => defRun(src, DEF_USE, { mutate: 'no-closure' }).unwired.length),
    [1, 1, 1, 1, 1],
  )
  eq(
    'D2 反向锁:default 声明体没引用那枚常量 / 模块无 default 导出 / export default 只在注释里 ⇒ 三形照旧红',
    [DEF_NOREF, DEF_NONE, DEF_COMMENTED_SRC].map((src) =>
      defRun(src, DEF_USE).unwired.map((u) => u.name),
    ),
    [['DEMO_TTL'], ['DEMO_TTL'], ['DEMO_TTL']],
  )
  eq(
    'D3 既有排除面对 default 同样生效:零取用 / 取用写在注释里 / 消费者自家同名 local ⇒ 三形照旧红',
    [DEF_NOUSE, DEF_COMMENTED_USE, DEF_SHADOW].map((use) => defRun(DEF_FP, use).unwired.length),
    [1, 1, 1],
  )
  eq(
    'D4 测试面整面排除对 default 同样生效(唯一 default 消费者在 tests/)',
    defRun(DEF_FP, DEF_USE, {}, 'apps/api/tests/d.test.ts').unwired.length,
    1,
  )
  eq(
    'D5 specifier 尺(比具名用的 specCompat 更严):基名命中算,目录段命中不算,index barrel 算',
    [
      specResolvesToModule('./demo.js', DEF_DECL_FILE),
      specResolvesToModule('../plugins/demo', DEF_DECL_FILE),
      specResolvesToModule('./plugins/other.js', DEF_DECL_FILE),
      specCompat('./plugins/other.js', DEF_DECL_FILE),
      specResolvesToModule('@ihui/types', 'packages/types/src/index.ts'),
      specResolvesToModule('', DEF_DECL_FILE),
    ],
    [true, true, false, true, true, false],
  )
  eq(
    'D6 同目录另一枚 default 导入不得点亮本文件(specCompat 会点亮,新尺不点 ⇒ 反向假绿锁)',
    defRun(DEF_FP, DEF_OTHER_DIR).unwired.length,
    1,
  )
  eq(
    'D7 混合形 import D, { named }:默认半边取用 ⇒ 绿;只取用具名半边 ⇒ default 那支照旧红',
    [DEF_MIX_USE, DEF_MIX_USE_NAMED_ONLY].map((use) => defRun(DEF_MIX_SRC, use).unwired.length),
    [0, 1],
  )
  const dParse = parseFile(DEF_DECL_FILE, DEF_FP)
  const dSlot = parseFile(DEF_DECL_FILE, DEF_AS_DEFAULT)
  const dOff = parseFile(DEF_DECL_FILE, DEF_COMMENTED_SRC)
  eq(
    'D8 parseFile 形状锁:default 是**虚拟宿主** —— 进 edges,不进 decls/declNames(不得被立案,也不得撞"同名不同物")',
    [
      dParse.hasDefault,
      [...dParse.defaultRefs],
      [...dParse.edges.keys()].includes(DEFAULT_SLOT),
      dParse.decls.map((x) => x.name).includes(DEFAULT_SLOT),
      dParse.declNames.has(DEFAULT_SLOT),
      dOff.hasDefault,
      dSlot.hasDefault && [...dSlot.defaultRefs].join(),
    ],
    [true, ['demoPlugin'], true, false, false, false, 'demoPlugin'],
  )
  const SS_PAIR_WIRED = new Map([
    ['apps/cli/src/sessions/state-store.ts', SS_WIRED],
    ['apps/cli/src/commands/repl.ts', REPL_CONSUMER],
  ])
  const SS_PAIR_BARREL = new Map([
    ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
    ['apps/cli/src/sessions/index.ts', "export { saveSession } from './state-store.js';\n"],
  ])
  const SS_PAIR_SAMENAME = new Map([
    ['apps/cli/src/sessions/state-store.ts', SS_UNWIRED],
    [
      'apps/cli/src/commands/repl.ts',
      "import { saveSession } from '../sessions/state-store.js';\nfunction saveSession(): void {}\nexport function loop(): void { saveSession() }\n",
    ],
  ])
  eq(
    'D9 既有三条判序读数不变:具名导入接线仍绿 / barrel re-export 仍不算 / 自家同名声明仍不算消费别人的',
    [SS_PAIR_WIRED, SS_PAIR_BARREL, SS_PAIR_SAMENAME].map((m) => judge(m).unwired.length),
    [0, 2, 2],
  )

  console.log(
    fail
      ? `\n❌ 自检 ${fail}/${ran} 例失败`
      : `\n全部 ${ran} 例通过(正向证明双夹具 + 双变异对照 + 测试面/re-export/注释/specifier 四排除 + 契约闭包 + 棘轮四向 + 空扫判死 + i18n 码表三验收 + 静态键表族四验收 + 拼接前缀族七验收 + C7 工厂族五验收 + default 链五形接线与双变异对照)`,
  )
  process.exit(fail ? 1 : 0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    selfTest()
  } else if (process.env[SELF_SKIP] === '1' && !argv.includes('--force')) {
    console.log(`⏭️  已跳过(${SELF_SKIP}=1):策略/契约消费者对账门未执行`)
    process.exit(0)
  } else {
    try {
      process.exit(main(argv))
    } catch (e) {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    }
  }
}

export const __test__ = {
  inScanRoot,
  inI18nScanRoot,
  isPolicyConstName,
  isBudgetContractName,
  isHandlerFactoryName,
  declShape,
  DECL_SHAPES,
  candidateKinds,
  factoryFace,
  isLexiconPath,
  LEX_LANGS,
  flattenLexicon,
  extractI18nUsages,
  judgeI18n,
  maskCommentsKeepStrings,
  blankStringContents,
  parseFile,
  specCompat,
  specResolvesToModule,
  DEFAULT_SLOT,
  judge,
  decide,
  listFace,
  readFace,
  analyze,
  SELF_SKIP,
  FACE_NAME,
  FIXTURES: {
    SS_UNWIRED,
    SS_WIRED,
    REPL_CONSUMER,
    TC_SRC,
    TOOL_CONSUMER,
    HF_SRC,
    HF_TYPE,
    HF_CONSUMER,
    HF_NOISE,
    HF_DECL_FILE,
    HF_USE_FILE,
    DEF_DECL_FILE,
    DEF_USE_FILE,
    DEF_FP,
    DEF_IDENT,
    DEF_FUN,
    DEF_OBJ,
    DEF_AS_DEFAULT,
    DEF_NOREF,
    DEF_NONE,
    DEF_COMMENTED_SRC,
    DEF_USE,
    DEF_NOUSE,
    DEF_COMMENTED_USE,
    DEF_SHADOW,
    DEF_OTHER_DIR,
    DEF_MIX_SRC,
    DEF_MIX_USE,
    DEF_MIX_USE_NAMED_ONLY,
    CONCAT_ON,
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
