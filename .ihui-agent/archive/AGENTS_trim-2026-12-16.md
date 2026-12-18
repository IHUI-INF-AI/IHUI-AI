<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

  本文件是 AGENTS.md 体积预算(96,000 字节)的归档落点:整段逐字移入,判据与内容一字未改。
  移出原因:AGENTS.md 逐字注入每一轮对话,细则/取证叙述留在正文会挤掉真正要读的规则;
  原位只保留一句指针注记。下列段落按 AGENTS.md 原行顺序逐字复刻(2026-12-16 裁剪)。
-->
# AGENTS.md 体积归档 · 2026-12-16

## 1、来自 §4「办公/文档能力单一真相源」的「判型与能力表唯一源」条(原 L103)

- **判型与能力表唯一源** `apps/web/src/lib/file-preview-kind.ts`:`previewKindOf` / `previewExtOf` / `OFFICE_RENDER_EXTS` / `OFFICE_CONVERT_EXTS` / `VIDEO_EXTS` 全仓一份;`office-preview` 的 `SUPPORTED_EXTS` 只是别名,禁止再写第二张 `new Set([...])`。MIME 与上传别名唯一源 `packages/shared/src/utils/file-mime.ts` 的 `UPLOAD_MIME_ALIASES_BY_EXT` / `MIME_BY_EXT` / `mimeOfFile` / `extOfMime` / `textMimeOfExt`,任何端不得再写 `MIME_BY_EXT` / `EXT_BY_MIME` / `MAGIC_EXT_BY_MIME` 第二张表;文档能力集合(AI 分析/转 Markdown/AI 修订)唯一源 `packages/shared/src/utils/document-capabilities.ts`,web 只薄再导出。上传键集与上传分型唯一入口 `packages/shared/src/utils/upload-policy.ts` 的 `UPLOADABLE_EXTS` / `UPLOAD_VIDEO_EXTS` / `uploadKindOfName`,键集从 `UPLOAD_MIME_ALIASES_BY_EXT` 派生,RN/小程序不得再写视频正则或文档扩展名数组。取扩展名只认 `packages/shared/src/utils/file-ext.ts` 的 `fileExtOf`,web/共享/RN/小程序/服务端/CLI 源码里不得再出现 `split('.').pop()` 或 `lastIndexOf('.')` 形式的本地判型(去后缀取基名的 `getBaseName`、文件名限长截断除外);`previewExtOf` 只是薄委托。**唯一允许的 UI 字面投影**:知识库 `UploadDialog` 的 `accept="..."` 必须与 shared `KNOWLEDGE_UPLOAD_EXTS` 全等(逐项白名单比对,由 `office-single-source.test.ts` 拦截);`file-preview-kind` 的 `VIDEO_EXTS`/`AUDIO_EXTS` 是唯一“档 → 媒体渲染器”字面表,能力口径仍以 shared 媒体 MIME 档为准,新增格式必须先改 shared 再同步此表。

## 2、来自 §4「圆角单一源头」(原 L122-L123)

### 圆角单一源头(强制)
- 唯一真相源 `packages/design-tokens/src/radius.js`:`RADIUS_STEPS` = xs 2 / md 6 / lg 8 / xl 12 / 2xl 16(px;2026-11-26 删除 4px 档);角色档 `RADIUS_ROLES` = tiny→xs / control→md / chip→md / card→lg / panel→xl / hero→2xl,新增角色必须同笔有消费方。取用形态:web/Tailwind 用 `rounded-xs..2xl` 与 `var(--radius-*)`;RN 用 `rnRadius.<step>` / `rnRadiusFor.<角色>`;CSS 用 `var(--radius-*)`;**禁止** `rounded-sm`(4px 档已删除)、px/rpx 字面量、`rounded-[任意值]`、字符串形态 `borderRadius:'8px'`、本地 `*_RADIUS` 常量。SVG 内联写 `rx={rnRadius.xs}`;生成式 HTML/CSS 字符串用 `RADIUS_CSS_PX` 插值。**B6 引用 `rnRadius`、`rnRadiusFor`、`RADIUS_CSS_PX` 却未在本文件 import ⇒ 判红**(悬空标识符 typecheck 与 HEAD 门双盲)。真圆/胶囊靠量出来的形状不靠标记:半径一刀切 ≤2xl;胶囊判红三条件 = 盒形只取自身属性区 + 非正方盒 + 短边 ≥16px;细于 16px 的进度条/骨架/指示点只开队列不判。守门:`check-radius-single-source.mjs`(77)三判据 A 档位表对账 / B 端内取用 / C 覆盖面;`check-radius-role-conformance.mjs` 角色档;`check-rounded-full.mjs`(11)容器纯圆。

## 3、来自 §4「Web 按钮单一源」(原 L136-L139)

### Web 按钮单一源(强制)
- `apps/web` 的按钮一律走 `@ihui/ui-react` 的 `<Button>` / `buttonVariants`;裸 `<button>` 既未接基座、className 又命中「内边距 / 圆角 / 底色或描边 / 高度」≥3 类,即判"自搓一套按钮外观"(存量按逐文件锚点差值棘轮,只拦本次新增)。图标按钮写 `<Button size="icon" variant="ghost">`,不得自己 `h-8 w-8 rounded-md hover:bg-*`。行内豁免 `button-exempt: <原因>`。**无外观可点层(纯文字/图标热区)唯一出口 = `TapTarget`**(只注焦点环+禁用语义,不透尺寸/颜色/圆角);域描边薄壳按域自建(如 master 域 `MasterButton`),禁域内再造通用 Button。守门 `check-web-button-single-source.mjs`(判据见脚本头注;`--list` 逐条明细,`--self-test` 固定正反样本)。
- **射程含基座包本身(2026-12-13 起)**:`TARGETS` = `apps/web/app` + `apps/web/src` + **`packages/ui-react/src`** —— 基座包自己先乱、下游每一处引用都跟着乱,所以复合组件里的裸 `<button>` 与 `apps/web` 同判据(原「只扩焦点、不扩形状」只对族根文件成立,对复合组件不成立,已证伪)。`SELF_FILES` 是族根白名单(`button`/`icon-button`/`tap-target`/`close-button`/`selectable-card`/`selectable-chip`/`tabs`),只免「自搓」判据、不免裸 `outline`;新增族根必须同批登记,否则会被当成自搓。
- **焦点判据的空射程守卫**:`FOCUS_EXTRA_TARGETS` 为空时**不得**退化成 `git ls-files` 全仓枚举(实测会卷进 15109 个 ts/tsx 含 `rescue/` 历史快照,造出假红);`rescue/` 一律排除(§14 归档件不是当次源码面)。

## 4、来自 §4「文字盒光学居中」(原 L143-L150)

### 文字盒光学居中(强制,2026-12-15 立,全项目)
- **射程不止徽章**:所有 10–14px 的圆角小文字盒——按钮、状态标签、计数徽章、筛选 chip、菜单行徽章、表头标签——都适用本节。任何“文字在盒里偏上/偏下”的回报都按本节处理,不得只修当前页面。
- **单一出口**:徽章/菜单行一律用 `@ihui/ui-react` 的 `<Badge size="md">`(24px 高 + `leading-none` + `pt-0.5`);其他小盒用 `h-* + items-center + justify-center + leading-none + pt-px`,禁止 `py-0.5 + leading-tight`/`leading-4` 这套相对行高。共享 `Badge` 的 `default` 档固定 22px 高并用 `pt-[3px] pb-[1px]` 做光学补偿。
- **位移只走 translate**:文字居中统一用 `<CenteredText>`(只输出 `data-text-vcenter`,位移由 `tokens.css` 单源提供);**禁止**再写 `transform: translateY(...)`——`transform` 与全局 `translate` 是两个属性,会叠加成 1px(2026-12-15 实测 `新建用户` 按钮 0.7+0.3=1.0px)。手写 `[&>span]:translate-y-[...]` 只能引用上面三个变量,禁止写死数字。
- **根因**:flex `items-center` 居中的是文字行盒,不是中文字形墨迹;中文字形墨迹中心与行盒中心天然有 0.3–1px 偏差。全局 `translate` 补偿已豁免 flex 徽章(整盒下推会偏下),所以徽章必须靠固定高度 + `leading-none` 自己居中;非徽章文字盒则必须用同一 `translate` 机制,不能另起 transform。
- **守门 350**:`node scripts/check-badge-vertical-center.mjs`(`--staged` 索引面 / 默认 HEAD 面 / `--worktree` 仅人工);R1/R2 拦旧徽章几何,R3 拦 transform 叠加,R4 拦硬编码位移量。pre-commit 与 guardian 均 blocking,应急 `HUSKY_SKIP_BADGE_VERTICAL_CENTER=1`(须在提交信息写定向说明)。
- **渲染面守门**:`apps/web/e2e/text-box-optical-center.spec.ts` 用真实 Chromium 逐页量 TextRange 中心 vs 盒内容中心(>0.9px 判红),并检查同一 span 的 translate/transform 双补偿;页面池 = 固定高价值页 + 侧边栏/后台导航实际链接(最多 24 个),新增导航页自动入池。
- **回归锁**:`packages/ui-react/src/components/__tests__/badge-geometry.test.ts` 钉住 default/md 两档几何与 `py-0.5` 覆盖;`apps/web/src/components/chat/__tests__/model-selector-badge-geometry.test.ts` 钉住模型行只走共享 Badge;`apps/web/src/components/common/__tests__/centered-text.test.tsx` 钉住 `CenteredText` 只出标记、不再写 transform。

## 5、来自 §4「网格列数按容器宽度」(原 L151-L158)

### 网格列数按容器宽度(强制,2026-12-15 立)
- **判据**:凡可能被放进右侧工作区面板(实测 ≈320–480px 宽)的页面,网格列数**不得**用视口断点决定(`min-[Npx]:grid-cols-*`、`sm:/md:/lg:/xl:grid-cols-*`),必须按容器宽度自适应:`grid-cols-[repeat(auto-fit,minmax(min(100%,Npx),1fr))]`,卡片类 N=240~260、统计块/资讯块 N=150。
- **根因(2026-12-15 实测)**:`/models` 常驻 440px 面板,视口 1280 被断点判成"很宽"→ 排 3 列,每列压到 130px,「官方价/实付价/输出价」竖排单字;四项统计卡把「模型总数」截成「模…」;6 张资讯卡挤成 6 列标题全断。改 auto-fit+minmax 后同一份类名在面板内 1~2 列、全屏 3~4 列都成立。
- **已改点(模型中心族 13 处 + 全局骨架)**:`ModelsMarketplace`(260)、`ModelsHeader`(150)、`AiNewsStrip`(150×2)、`models/usage/page.tsx`(150×2)、`models/openclaw/page.tsx`(260/200)、`available-channels/PageClient.tsx`(300)、`channel-status/PageClient.tsx`(150/300)、`models/contact/page.tsx`(240 卡片 / 200 表单)、`models/eval/page.tsx`(150 统计块)。2026-12-15 第二批把原先因占用挂豁免的 contact/eval 一并改掉并删豁免(prompts 页本身无 `grid-cols`,豁免属空挂,同批删除),实测 `/models/contact` 在 413px 面板内由「4 列各 140px」变为「1 列 413px」,文字完整不挤压,SSR HTML 同时含 240px 与 200px 两处新类名。
- **骨架屏也必须跟容器走**:`apps/web/src/components/common/PageSkeleton.tsx` 原用 `grid-cols-1 min-[640px]:grid-cols-2 tablet-lg:grid-cols-4`,在 440px 面板里被视口断点判成 4 列、加载完跳成 1 列。改 `repeat(auto-fit,minmax(min(100%,320px),1fr))` —— 320px 阈值下 1280px 宽屏仍是 4 列(与原来一致)、面板内自然收成 1 列。骨架与真实内容列数必须同源,否则加载瞬间会跳版。
- **守门**:`node scripts/check-panel-grid-width.mjs`(R1 面板族禁视口断点定列数 / R2 豁免须带原因+到期日 / R3 已改点须保持 `repeat(auto-fit`;`--self-test` 5 例、`--list` 逐条明细)。扫面 = `models/**`、`available-channels/**`、`channel-status/**`;注释里举例说明旧写法不算违规(先剥注释再判,保留换行)。已接线 pre-commit(blocking,应急 `HUSKY_SKIP_PANEL_GRID_WIDTH=1`)。
- **例外**:无侧栏、容器≈视口的独占页可保留视口断点,但须在行内注明「独占页」。
- **写 JSX 注意**:三元表达式分支里不能塞 `{/* 注释 */}`,`({/* … */}<div/>)` 会被解析成对象字面量并报 `Expected '</', got 'ident'`;注释要写在三元之外。

## 6、来自 §4「模型行展示名单一源」(原 L164-L170)

### 模型行展示名单一源(强制,2026-12-15 立)
- **三种名字必须拼通道**(李总定档):①账号池内部代号 `dmodel`/`dfmodel`/`gmodel`/`gfmodel`/`jmodel`/`kmodel_latest`/`mmodel`/`qmodel_latest`/`qfmodel` → 「通道 · D 模型」;②路由档位 `auto`/`default`/`fast`/`speed`/`balanced-model`/`deep-model`/`fast-model`/`auto-model` → 「通道 · 自动选择/默认/快速/均衡模式/深度模式」;③平台前缀包装 `person-*`/`sn-*` → 「通道 · 官方模型名」。代号反推不出真实模型就老实显示代号,**禁止编造模型名**。
- **真实模型名不加通道前缀**;原名不是汉字的,一律保留官方英文写法,禁止擅自翻成中文(`Hunyuan 4 Flash` 不许写成「混元 4 Flash」)。
- **裸代码一律美化**:品牌大小写混写也算裸代码(`MiniMax-M2.7`→`MiniMax M2.7`、`Doubao-Seed-Code`→`Doubao Seed Code`、`Qwen/Qwen3.5-27B`→去命名空间后美化);同步器挂的尾部日期戳(`-261017`)不是模型名,展示时剥掉。
- **测试失败的通道默认隐藏**:探活判死(`health_status==='down'`)的路由不进选择器;未探测(`unknown`)保留,不许把没测过的当坏的(本机不做满额验证)。
- **单一源**:`packages/shared/src/model-vendor.ts` 的 `modelRowLabelOf`/`internalCodenameLabelOf`/`routeModeLabelOf`/`providerDisplayLabelOf`/`stripProviderCodePrefix`;web 只做美化包装 `formatModelDisplayLabel(name,id,provider)`。选择器必须按 route 计算展示名并传 provider,禁止回退成 `formatModelDisplayLabel(m.name, m.id)`。
- **守门**:`scripts/check-model-row-display-name.mjs`(R1–R4,9 判据,`--self-test` 3 例);回归锁 `apps/web/src/components/chat/__tests__/model-row-display-name.test.ts` 与 `packages/shared/src/__tests__/model-vendor.test.ts`。

## 7、来自 §4「图标库桶优化陷阱与页面可打开守门」(原 L171-L178)

### 图标库桶优化陷阱与页面可打开守门(强制,2026-12-15 立)
- **事故**:`apps/web/src/components/common/auth-gate-prompt.tsx` 里 `import { LogIn } from 'lucide-react'`,在 webpack 生产构建 + Next 16.4.6 **强制**桶优化(`optimizePackageImports` 把 `lucide-react` 硬并入默认清单,用户侧摘不掉)下被解析成 `undefined`。后果:凡是渲染该组件的页面服务端抛 `Element type is invalid: expected a string ... but got: undefined`,**HTTP 仍是 200**,客户端被 `loading.tsx` 骨架屏永久兜住。2026-12-15 实测命中 6 页:`/models/usage`、`/models/prompts`、`/models/eval`、`/models/channels`、`/models/trajectory`、`/settings/usage`。dev(turbopack) 完全相同源码不复现,**只看 dev 绿不能证明生产可用**。
- **规避口径**:① 登录引导这类「一崩整页打不开」的关键 UI,图标一律内联 SVG(已改 `LoginGlyph`),不要从 `lucide-react` 具名导入;② 普通列表/卡片图标可用 lucide,但同一名字在不同文件里可能一个正常一个 undefined(鼠标探针实测 `BarChart3` 正常、`LogIn` undefined),**不能靠抽样证明安全**;③ 新增/改动任何 client 组件后,必须过下面的路由冒烟。
- **产物自洽检查**(`scripts/check-next-build-integrity.mjs`,退出码 0 过/1 不自洽/2 取不到;构建后人工验收档,需现成 dist,日常提交链不跑它):R1 BUILD_ID 非空;R2 `server/preview-props.json`+`prerender-manifest.json`+`required-server-files.json` 存在;R3 `static/chunks` js ≥50;R4 每个有客户端组件的路由必须有 `page-*.js`。**R4 只判 chunk 存在性,不要把 `page.js` 里的 `c.bind(c,<id>)` 当 webpack 模块 id 去 `static/chunks` 找**(那是 RSC client reference 序号,住在 `page_client-reference-manifest.js`,按模块 id 判会全量误报)。**R5(可选,需 `--log <构建日志>`)**:解析日志里的 `Attempted import error: 'X' is not exported from '__barrel_optimize__…'`,出现**不在 13 个已知黑洞名单**里的名字即判红(那才是新出现的服务端 undefined 候选);已知名字只报数。t15 产物实测:12 个已知名字 exit 0,注入 `TotallyNewIcon` 后 exit 1 精确点名。
- **路由冒烟检查**(`scripts/check-web-routes-smoke.mjs`;构建后人工验收档,需已启动的 `next start` 与 err 日志,日常提交链不跑它):扫 `apps/web/app/**/page.tsx` 生成静态路由(动态段跳过并报数),逐条请求并比对**请求前后 `next start` 的 err 日志增量**,出现 `Element type is invalid`/`Minified React error` 即判该页崩;2xx/3xx 通过(3xx 是未登录重定向),4xx/5xx 失败。用法:`node scripts/check-web-routes-smoke.mjs --errlog logs/web-prod-<stamp>.err.log [--routes a,b] [--json]`。退出码 0 全绿/1 有失败/2 未判定。2026-12-15 全量基线:790 条静态路由 790/790 通过。
- **29 条导入告警：判「全部无害」错、判「全部致命」也错（2026-12-16 带令牌实测定档）**:构建稳定报 `Attempted import error: 'X' is not exported from '__barrel_optimize__?names=X!=!lucide-react'`，涉及 13 个图标（`AlertCircle`/`ArrowUpDown`/`ArrowUpRight`/`ChevronDown`/`ChevronUp`/`ExternalLink`/`Eye`/`EyeOff`/`Flame`/`Link`/`ListTree`/`Maximize2`/`Minimize2`）。**2026-12-15 判「webpack 回退成功、运行时无害」，2026-12-16 证伪其绝对性**：签 admin 短期令牌跑完全部 790 条静态路由（790/790 返回 200）后统计 SSR HTML，`lucide-chevron-down` 1686 次/787 页、`lucide-link` 56/28 页、`lucide-external-link` 51/8 页、`lucide-eye` 8/7 页、`lucide-flame` 4/4 页、`lucide-circle-alert` 3/3 页、`lucide-chevron-up` 3/3 页、`lucide-arrow-up-down` 7 次（admin/asks）、`lucide-arrow-up-right` 9 次（hr-approval）—— **这些确实回退成功、渲染正常**；而 `lucide-list-tree` 与 `lucide-eye-off` 当时计数 0 且两页每请求抛 `Element type is invalid`（digest 146830290 / 848033796）—— **这两处是真崩，已由 `lucide-safe.tsx` 修掉**（修后计数各 1）。`Minimize2` 全站 0 次属正常：14 处用法全是 `fullscreen ? <Minimize2/> : <Maximize2/>` 条件渲染，SSR 默认不渲染。
- **结论口径：无法静态区分「回退成功」与「真 undefined」，所以按最坏情况设防**——①`scripts/check-lucide-icon-exports.mjs` 判「名字是否真实存在」（基线 8388 处具名导入/490 唯一/缺失 0）；②`scripts/check-lucide-safe-icons.mjs`（2026-12-16 立）判「危险名字是否又回到 lucide-react 具名导入」，差值棘轮基线 362 条只拦新增，扫描范围按前缀判 `apps/web/` + `packages/ui-react/`（**不能靠 git pathspec**：`git ls-files apps/web -- '*.ts' '*.tsx'` 两组是「或」关系，实测把 `rescue/` 归档件和 `apps/extension` 都扫进来）；③新增危险图标一律走 `apps/web/src/components/icons/lucide-safe.tsx`（13 个内联 SVG，props 兼容 `size`/`absoluteStrokeWidth`，回归锁 `src/components/icons/__tests__/lucide-safe.test.tsx` 钉死「导出集合==基线」与「kebab 与上游 barrel 一致」）。两道守门均接线 pre-commit（应急 `HUSKY_SKIP_LUCIDE_ICON_EXPORTS=1` / `HUSKY_SKIP_LUCIDE_SAFE_ICONS=1`），`--staged` 面 0.17s（全量起 `git show :file` 实测 3 分钟跑不完）。
- **部署日志必须用新文件名**:`logs\web-prod.out.log` 会被残留进程占用导致 `next start` 直接抛错;照 `logs\web-prod-<HHmmss>.out.log/.err.log` 命名,冒烟才能对着本次日志判增量。

## 8、来自 §4「页头返回键 / 「更多」入口单一源头」(原 L179-L181)

### 页头返回键 / 「更多」入口单一源头(强制)
- 三端唯一实现(S0 机制清单,摘线或无人 import 即红,守门 102 S0):小程序返回键 `apps/miniapp-taro/src/components/BackChevron.tsx`、RN/共享屏返回键 `packages/app/src/components/BackChevron.tsx`(`colorScheme` 必填 prop)、RN 更多 `packages/app/src/components/MoreLink.tsx`、web 更多 `apps/web/src/components/common/view-more-link.tsx`、小程序更多/返回箭头复用 `apps/miniapp-taro/src/components/LineIcon/icons.ts` 素材、共享输入框 `packages/app/src/components/TextField.tsx`。web 返回键唯一实现 = `GlobalTopBar.tsx` 的 `TopBarBackButton`(守门 46 拦私接 `router.back()`)。
- 箭头必须矢量图标,禁止字符 `› » → ‹ ←` 当图标(GA1)、「返回」两字当返回箭头(GA4)、混写(GA5)、双返回(GA6 原生导航栏)、导航锚点内字形+带宾语文案(GA8)。豁免通道:`glyph-arrow-exempt` / `back-label-exempt` / `nav-chrome-exempt`(各带原因、互不串门、进守门 108 存活期表)。守门:`check-glyph-arrow-icon.mjs`(102)。

## 9、来自 §4「其他 UI 硬规则」的「RN 容器底色分层」条(原 L190)

- **RN 容器底色分层(强制,2026-12-10 立)**:四层契约——L0 页底只由导航器画 `surface.bg`、页面根容器也只许 `surface.bg`/`transparent`/不写底色(全屏黑底 `gray.black`/`surface.dark` 与遮罩层 `overlay.*` 放行;页底取自局部变量写 `page-bg-exempt: <原因>`);L1 **区域容器不铺色(透明)**,靠间距/描边分区;**大块区域容器禁铺 `surface.muted`/`surface.inputBg`**(该令牌亮档比卡片暗、暗档比卡片亮,两主题语义相反;工具栏槽/图位占位确需保留时行内写 `region-bg-exempt: <原因>`);L2 卡片/面板/弹层用 `surface.card`(暗色 #1A1A1A 才比页底 #242424 深),小块标签/头像底用 `surface.muted`;**禁 `surface.light` 作容器底**(该令牌是「品牌底上的对比白字」,深色下 #262626 与页底只差 2 阶 ⇒ 卡片融进背景;控件确需抬起如滑块/旋钮/悬浮钮,行内写 `surface-light-exempt: <原因>`);L3 输入框族(枚举表 + `input`/`textarea`/`field` 后缀兜底,四件套形状=高度+描边+内边距+字号)一律 `surface.inputBg`(写 `bg`/`muted`/`card` 在暗档更暗或与卡片糊在一起、两主题反语义 ⇒ R5 拦)。**`position:'absolute'` 的浮层(压在图片/地图/画布上的按钮)不在 R1 射程内**——浮层两态都要实底才读得出,用页底色会糊进底图。**卡片表面唯一出口(2026-12-15 立)**:`packages/ui-native/src/card-appearance.ts` 的 `cardSurface(tk)`(卡底 + 卡片圆角,不画描边)与 `cardSurfaceRaised(tk, tone)`(加一层中性描边,`tone` 取 `default`/`subtle`),三根面 295 个文件已收编;屏内禁再手写「`surface.card` + 卡片圆角 + 描边」三件套,图片样式块除外(`ImageStyle` 不吃 `ViewStyle` 展开,保留字面写法)。**徽标几何与文字唯一档(2026-12-15 立)**:`packages/ui-native/src/badge-appearance.ts` 的 `badgeBox`(横内距 `rnSpacing.sm`/纵内距 2/chip 圆角/`flex-start`)与 `badgeTextStyle`(caption 11 + medium)是全项目徽标盒形与徽标字形的唯一来源,三根面 124 文件 / 143 个徽标块 + 35 文件 / 40 个徽标文字块已收编;颜色语义仍按业务取 `tokens.*.light` 等,**禁再手写徽标的横纵内距、圆角、字号、字重四件套**;方形计数角标(有固定宽高)不在射程内。**搜索框唯一出口(2026-12-15 立)**:`packages/app/src/components/SearchInput.tsx` 是全项目搜索框的唯一实现(40 高 / control 圆角 / `stroke.default` 描边 / 内置放大镜+清除+语音切换 / 聚焦走 `useWrapFocus`);能力位 `inputRef`(打开弹层即聚焦)、`testID`、`onSearchIconPress`(放大镜兼作提交入口)、`trailingSlot`(语音/图片等业务尾随按钮)、`containerStyle`(外距覆盖)。三根面 33 处手搓搜索井已全部收编,`placeholder` 带「搜索/search」语义的 `TextField`/`TextInput` 归零;屏内禁再自建第二套搜索壳(高度/描边/图标/清除各写一遍),语义不是搜索的表单字段(带 label 的多行输入等)行内写 `search-exempt: <原因>`。守门 = 门 344 第 **R27** 档(blocking,基线 0 ⇒ 新增即红)。守门 `scripts/check-rn-surface-layers.mjs`(342,R1–R7 全 blocking;**R6** 区域/行容器禁铺 `surface.bg`(只该透明或 `surface.card`)、**R7** 描边旧族 `border.light`/`border.medium` 零容忍;判据与扫描面以该脚本头注现值为准,`--self-test` 50 例)。

## 10、来自 §4「其他 UI 硬规则」的「液态玻璃零残留」条(原 L192)

- **液态玻璃零残留(强制,2026-12-14 李总定案)**:本项目彻底不用液态玻璃、一律纯色。产品面(`apps/web` 含 `public` 静态页 / `packages/{ui-react,ui-native,app,shared}/src` / `apps/mobile-rn` / `apps/miniapp-taro`)禁止出现 `backdrop-blur*` 工具类、`backdrop-filter` / `backdropFilter` 声明、`<BlurView` 调用与 `from 'expo-blur'` 导入;守门 `apps/web/src/app-tests/no-glass-implementation.test.ts`(扫描面与豁免口径以该文件头注现值为准,违例点名到文件行)。**豁免只三类**:注释行、测试断言、元素自身的 `filter: blur()` 入场动画/装饰光斑与 SVG `feGaussianBlur`(不透出背后内容,不是玻璃)。`.ihui/skills/**` 技能资产(架构图渲染器)与 `apps/desktop/scripts/lib/strip-glass-css.mjs`(负责剥离玻璃的工具)不在射程内。

## 11、来自 §4「其他 UI 硬规则」的「侧边栏可见性三层分治」条(原 L202)

- **侧边栏可见性三层分治(2026-10-20)**:`adminOnly`/`permission` 判**能不能看**(越权 = 权限漏洞,须与后端对齐);`advancedOnly` 判**要不要给普通人看**(纯降噪,不是鉴权);三者禁止合并成一个字段。`filterNavItemsByRole` + `filterNavItemsByTier` 两层由 `apps/web/src/components/sidebar/use-nav-visibility.ts` 的 `useNavVisibilityFilter` 单点组合,Sidebar 与 `components/layout/DomainHub.tsx` 共用该出口,禁止自行抄过滤;分档状态唯一真相源 `apps/web/src/stores/nav-visibility.ts`(`ALL_NAV_TIERS` + `hiddenTiers`),落 `user_preferences.group='preferences'` 的 `navTiers`,复用通用端点、不新开路由/不加迁移;改名 tier 须同改类型 `NavAdvancedTier` + `ALL_NAV_TIERS` + 设置页卡片;子项继承父项档位,父项要保留时只能逐子项标注;计数由 `__tests__/nav-tier-visibility.test.ts` 实跑钉住(数字现读)。

## 12、来自 §4「跨端样式同步铁律」四条细则(原 L205-L208)

- web 与 miniapp-taro 视觉必须完全一致(除平台独占差异);**任何一端改样式必须同步另一端,这是交付门槛**。小程序与 RN 必须长成同一张脸:一份平台无关组件源 + 平台 adapter,禁止两端各写一份靠对账追平;对账门 `check-cross-end-ui-parity.mjs`(128,blocking,棘轮基线 `cross-end-ui-parity-baseline.json`,含圆角 RD 维与 web 腿 WD 维,差异必须显式登记 waivers,静默不同形与为消红补数字都违规)。
- **单一色值源** `packages/design-tokens/src/styles/tokens.css`;各端副本(`app.css` 受管块、`mobile-rn/global.css`、`rn-tokens.ts`、`@theme` 注册区、theme.json/THEME_CHROME)一律**派生态**:原位写回、幂等、禁止手改,由 `scripts/lib/design-token-blocks.mjs` 唯一取源 + `sync-miniapp-tokens.mjs`/`sync-miniapp-chrome.mjs` 等派生,挂 `TOKEN_SYNC_TARGETS` 自动写回;守门 36(`check-miniapp-tokens-sync.mjs`)核 `:root/.dark/@theme` 三面。改 token 只改源头 + 跑 sync。新增跨端档位顺序:tokens.css → sync → 门复核。
- 主题系统:miniapp 路由页顶层 `<ThemeRoot>`;切主题必须 `setThemePreference`(同步原生导航栏/tabBar);RN `dark:` 类依赖 `color-scheme-sync.ts` 落 store,不得混用两套色源;禁止深色科技风回潮与同名工具类冲突。守门 `check-miniapp-taro-style-parity.mjs`、`check-cross-end-tokens.mjs`(93)。
- Tailwind 版本事实(现读为准):miniapp 实跑 v4(vendored by weapp-tailwindcss),`/alpha` 在 v4 原生、v3 端(mobile-rn/NativeWind)靠 `tailwind-alpha-plugin.js`(新颜色档必须同笔进插件);v3 端裸 rpx 任意值必须 `text-[length:28rpx]`(守门 93 R7)。判"到端生效"看 `check-miniapp-css-landing.mjs`(先认 C5/C6 构建档位再说百分比)。

## 13、来自 §5c「溯源水印与生成产物」(原 L220-L225)

## 5c. 溯源水印与生成产物(强制)
- 三层水印(`scripts/watermark.mjs`):L1 可见横幅、L2 横幅内零宽载荷、L3 文件末独立不可见行。载荷必须**可解码且等于 `WATERMARK_TEXT`**;五态:完好/残迹/载荷损坏/仅隐写/未覆盖,后四者 `watermark.mjs verify` 与 `check-watermark-coverage.mjs` 均 exit 1。
<!-- 2026-11-04 门207清偿第2批:重复副本与历史 marker 见 .ihui-agent/archive/AGENTS_trim-2026-11-04*.md -->
- 新建源文件必跑 `node scripts/watermark.mjs inject <file>`;门禁自愈式(检出缺口自动 clean+inject 回写并 git add;单次缺口 >200 拒绝自动回写;CI 用 `verify` 严格判定);生成器 writeFileSync 后必须紧随注入(用 `process.execPath` + 绝对路径)。
- **禁止对含载荷文件做文本级批量改写**(reflow/正则替换/sed -i/编码往返会毁零宽链);需批量改先 clean → 改 → inject;注入幂等。
- **上游工具生成物不进水印覆盖面**(唯一出口 `scripts/data/watermark-tool-generated.json` + 判据 `scripts/lib/tool-generated-roots.mjs`,2026-10-16 立):免的是"必须带载荷"这一项,**不免前提** —— 三条缺一不生效:① 路径落在登记 root 前缀内(逐字节比);② 该文件在**被审面**上自述为工具产物(命中 markerRegex);③ `expires` 未到期。不自述 ⇒ 回到覆盖面按缺载荷判红;台账形状坏 ⇒ 水印层拒绝判定(既不冒绿也不冒红,与第三方台账同一条判序)。接线点在 `watermark.mjs` 的 `scanCoverage` 且**必须在 total++ 之前**,`list-uncovered` / `check-watermark-coverage` / CI 那一步自动继承。这一档不是行内豁免族,**不进守门 108 的族表**,存活期逐条写在台账里。

## 14、来自 §5e「运维到人通知 = 邮件单通道」(原 L229-L235)

## 5e. 运维到人通知 = 邮件单通道(强制)
- 告警/运维到人只有邮件一条通道,第三方推送腿已整体摘除;配额只按身份去重(默认 4h),**禁止自设每日总量上限**(撞顶 = 静默丢投递)。发信一律经 `apps/api/scripts/notify-deploy-failure.ts`(版式唯一源 `email-templates.ts`,守门 81 硬拦自拼 SMTP);多行中文正文走 `--message-file`(无 BOM UTF-8);调用方不得传 `--env-file`。
- **告警"可整改性"准入(5e-1)**:判据挂到人通道前必须回答"红了收信人能做什么"——能整改给可执行下一步;不能整改但合法进白名单写明理由;判据本身有问题就拆/撤。同一故障按稳定语义身份去重(dedupKey = 类别+计数,不按会抖动的明细清单)。
- **删除类运维动作不得推回用户(5e-2)**:"需要你手动跑 X"禁止对用户说;agent 自己查端口/进程、自己清、自己验证、只汇报结果。唯一例外 = 需用户职权的动作。大批量删除正解 = `robocopy /MIR` 镜像空目录(独立进程,不经 node fs 守卫;exit 2=成功);深路径先 rename 到短路径再删;Git Bash 传参会吞 `/MIR` 必须走 PowerShell。递归删除前核验三件事:已摘登记面/无进程持有/无未入库工作。失败必须响(UNDELIVERED 标记 + 下次成功自动清)。
- 通道"可用"必须被量到,不能靠"没人记下失败";改通道改完必须重启对应服务;判断"执行的是哪份文件"按 `nssm get <svc> AppParameters` 实际路径,不按 `git ls-files`(`deploy/prod-bundle/` 运行副本可与入库源不同,影子对账由 `check-prod-bundle-shadow.mjs` 判逐字节等值)。
- **发信量必须量得到,而且量的必须是"身份"(5e-3,2026-10-18 立)**:每一次投递尝试(成功**与**失败)都由发信层追写 `.ihui-agent/state/mail-send-ledger.jsonl`(ASCII 键 + ISO 时刻,身份只存 fp 前缀,收件人只存脱敏形态),量算仪 `alert-volume-report.mjs` 的"①b 发信面之二"按 `(producer, fp)` 数 24h 封数、同身份 60 分钟内 ≥2 封即点名风暴。同一天立守门 224(`check-alert-identity-volatility.mjs`)从源头拦"把 sha/时刻/原始计数/异常原文写进去重身份";量与拦必须同批,只装一边都算没修(只拦 ⇒ 下一种抖动没人识;只量 ⇒ 看见了还是照寄)。取不到台账一律落 `null`/未判定,**不得用 0 冒充"没寄过"**。
- **出口台账三条实测边界(2026-10-19)**:① 行身份 = `schema 2` 的 `source + alertId + subject`;未给 `--alert-id` 的调用退到"折过数字的标题"分桶,git-guardian 已传真身份(`buildGuardMailArgv` 的 `--alert-id`)。② CI 寄的信在本机无账。③ 人读档"去重压住 N 轮"只算**出口** `--alert-id` 窗口压住的轮数,各生产者自压的轮次走不到出口。三处边界登记在 `scripts/data/alert-mail-faces.json` 的 `note`/`gapReason`。

## 15、来自 §6「测试提速定稿」(原 L251-L257)

### 测试提速定稿(强制,禁止回退;2026-11-22 机主令「提速到极致且以后都要这么快」)
- 定稿档:web `fileParallelism=true` + `maxWorkers=8` + `test.deps.optimizer.web` 预打包 react/@testing-library(**必须挂在 `test.deps` 下,放顶层 `deps` 会被 vitest 忽略且 tsc 报 TS2769**);api `maxWorkers=16`。A/B 全表与否决理由(12 worker 超订、isolate=false 179 条污染、threads 破 TZ)逐条写在各自 `vitest.config.ts` 注释里,**改配置前先读那张表**。
- 实测(12C/20T,全量):web 30.7min→4.75min(931 文件全绿)、api 14.2min→5.5min(1866 文件/20203 用例全绿)、全仓 45min→**6m04s(32/32 全绿,最近一次读数;缓存命中 30/32 时只有 api+web 真跑)**。
- 想再快只有两条正路:`turbo run test` 的 inputs 命中缓存(未改动的包秒回,勿加 `--force`)、或减少断言外的固有开销(每文件起环境/重建模块图);**禁止**用 isolate=false、串行、threads、降预算换来速度。
- **远程缓存(已接,2026-11-22)**:团队 slug `ok502319984-4579s-projects` **不入库**(`.turbo/` 整目录属生成物,`git rm --cached` 实测被 pre-push 的生成物拦截打回)。本机承载:`%APPDATA%\turborepo\config.json` **只放 `teamSlug`**;凭据在**同目录的 `auth.json`**(由 `turbo login` 设备码流程产出,带 `refreshToken` 自动续期)——**不要把 `token` 快照抄进 `config.json`**,快照会过期且不会自愈(实测只放 teamSlug 时凭据照样可用:`• Remote caching enabled` + `FULL TURBO` 9.57s)。CI 承载在 `.github/workflows/smoke-new-modules.yml` 的 job 级 env(`TURBO_TEAM` 硬编码 + `TURBO_TOKEN: ${{ secrets.TURBO_TOKEN }}`;secret 未配时为空串 ⇒ turbo 自动打印 `Remote caching disabled` 退化为本地缓存,**不判红**)。**token 绝不入仓**。换机/新席位接入二选一:该机 `turbo login` 走设备码,或 CI 侧配好 secret。登录只有设备码一条路(Windows 非 TTY 下 `turbo link` / `login --manual` 一律 `IO error: not a terminal`,且 `--token` 参数不存在);外部浏览器窗口在 agent 看不见时用内置浏览器输码并点 Allow Access。
- **远程缓存实测(判据是"清本地缓存后仍命中")**:清空 `.turbo/cache`(195MB)后 `turbo run test --filter=@ihui/shared` 仍 `Cached: 4 cached` / `FULL TURBO` / 21–36s ⇒ 命中来自远端;冷跑一次后该包产物即驻留远端,任何机器与 CI 都能秒回。**"以后都快"指的是这条腿:稳态=缓存命中,不是冷跑。**
- **子进程类用例的 PATH 前提(当次实测,勿写死)**:`apps/api/tests/process-probe.test.ts` 与 `tests/workspace-sandbox-containment.test.ts` 要 spawn `cmd.exe` 与 `bash`/`cat`/`cp`。报 `spawn cmd.exe ENOENT` 或断言 `exitCode` 为 `null` 时,先核当次 PATH 是否含 `C:\Windows\System32` 与 `C:\Program Files\Git\{bin,usr\bin}` —— 实测缺这两段就是这两条红的唯一成因,补齐后复跑即绿;**不要改用例去迁就 PATH**。

## 16、来自 §15「工作区卫生」的 15c/15d 两条(原 L294-L295)

- **15c 工作树内禁止嵌套 git 仓**(守门 208 `check-no-nested-git.mjs`,blocking,`stagedTriggers: ['scripts/']` 把射程收到"能造出该状态的那一面";全量档一律跑):需要临时 git 仓的夹具一律走 `mkScratch()`。射程外只有一格:扫根直属一层的 `.worktrees/`;同名目录出现在更深位置照旧命中。〔补登@2026-10-20〕同一仓**已注册的** linked worktree 不再靠落点位置豁免,改由门按 `gitfile⇄admin 面双向核验`分流并逐条打印;故另设第二把载体 `scripts/data/no-nested-git-sites.jsonl`:每处一行、只记意图与归属/到期,**存续由门在判的那一刻现算**,失去命中只 ⚠ 不清红;旧 JSON 台账的语义与腐烂红一字未动(镜像 ⑨⑩ 钉住"未命中免不了任何东西、到期不免、坏行零免")。另 `entryBudget` 属只增不减覆盖面的加强档。
- **15d 盘根写入回归锁**(守门 213 `check-disk-root-write.mjs`,blocking,无 stagedTriggers=任何提交都跑):扫描仓库代码里“往磁盘根(D:/G:/C: 一级,即项目树与 DevEnv 之外)写文件/建目录”的模式,对**本次提交新增**的判红(差值棘轮,锚点 = 该文件 HEAD 自身 W1 数;存量只报数不判红,§12e 恒红门禁令)。与 15b 的**盘上**卫生 `check-disk-root-hygiene.mjs` 收窄集 = literal 首段 ∈ `{IHUI-AI, DevEnv}`(§15b 批准落点,精确匹配非前缀)不立 W1;已知合法生产者走豁免台账 `scripts/data/disk-root-write-exemptions.json`(`{file, reason, ticket, until}`,到期回队列重裁)。配套影子工具 `scripts/quarantine-disk-root-strays.mjs`。应急放行 `HUSKY_SKIP_DISK_ROOT_WRITE=1 git commit ...`(不推荐)。

## 17、来自 §19「i18n 约束规则」的数据驱动键族与占位符族两条(原 L310-L311)

- **数据驱动键族不得"假称复用既有键"(强制,2026-11-22 立)**:侧栏/域入口这类把导航项抽成数据表的组件,渲染侧统一 `t(item.labelKey)` —— 键来自**数据表字符串**而不是 `t('字面量')`。旧 `check-i18n-keys.mjs` 只认字面量 + state 键流(`traceKeyFlow`),这一族整族在射程外:实测 `nav.hrGroup / nav.financeAi / nav.eduHubTitle / nav.contentHubTitle / nav.tradeHubTitle` 五枚原样画在侧栏按钮上,而四道既有防线全绿(parity 是五语言互比,一致地缺 ⇒ 恒绿;单测把 key 回显当契约;`check-nav-dead-links` 只解析 href)。守门 **2h-datakeys** `scripts/check-i18n-data-keys.mjs`(blocking,差额棘轮,基线 `scripts/data/i18n-data-keys-baseline.json`):字段族 + 字面量族 + 登记数据模块三档,支持 `--staged` / `--self-test` / `--update-baseline`;**新增数据驱动清单必须登记到 `scripts/data/i18n-data-key-namespaces.json`**,未登记的数据模块门判不到(数据表里没有 `t()` 调用,消费在渲染侧)。补键唯一器物 `node scripts/i18n-add-keys.mjs --keys <payload.json> [--apply]`(五语言齐备才落盘 + 写后**键数守恒**自证,防重名块 last-wins 遮蔽)。**禁止以"消息文件在 packages/i18n、本批无写权"为由宣称"复用既有键"** —— 键不存在,界面上就是裸键;运行期兜底 `apps/web/src/providers/i18n-provider.tsx` 的 `onError` 会把缺键第一次出现就打到控制台。
- **占位符族:值里有 `{var}` 而调用没给参数 = 裸键(强制,2026-11-23 立)**:next-intl 的 `MISSING_MESSAGE` 与 `INSUFFICIENT_PARAMS` 都**不抛错**,把整条键路径(`appearanceSettings.autoContrastHint`)原样画上屏 —— 与缺键同症状、不同成因,keys / parity / data-keys 三道门全在原地(parity 是五语言互比,一致地缺参数 ⇒ 恒绿)。守门 **2i-arity** `scripts/check-i18n-placeholder-arity.mjs`(blocking,差额棘轮,基线 `scripts/data/i18n-placeholder-arity-baseline.json`,判据单一源 `scripts/lib/i18n-placeholder-arity.mjs`):A 调用侧齐备(逐语言比实参与值里参数集)、B 五语言参数集一致、D 模板拼接键 `t(\`ns.${x}.k\`)` 棘轮(候选域只有运行时才知道,静态判不到,只拦新增)。`t.raw` 不参与判据(raw 不插值,花括号留给下游 `fillTemplate`);要让说明文本里的花括号原样显示也走 `t.raw`。**改词条必须五语言同批** —— 某语言多一个参数就是该语言下的裸键。运行期双保险 `apps/web/src/i18n/fallback.ts`:client(`i18n-provider.tsx`)与 server(`i18n/request.ts`)双侧挂 `getMessageFallback`,漏网时显示「文案暂不可用」而不是键名。**新增文案键一律数据表字面量键 + `t(item.key)` 字面量消费,禁新增模板拼接。**

## 18、来自 §26「C 盘防护强制规则」(原 L346-L353)

## 26. C 盘防护强制规则(强制)
- **所有开发工具全局缓存/临时目录必须指向 D 盘**:`TEMP/TMP→D:\DevEnv\Temp`、`PNPM_HOME=D:\DevEnv\tools\pnpm`、npm/pip/uv cache、`GOPATH/GOMODCACHE/GOCACHE`、`PLAYWRIGHT_BROWSERS_PATH=D:\DevEnv\cache\playwright`;家目录工具态(`.cargo/.rustup/.m2/.cache/.codex/.trae*/.deepseek/.ollama/.ihui/com.ihui.desktop`等)一律 junction 改道到 `D:\DevEnv\cache\userhome\`,**改道机制定为 junction 不 env 优先**(硬编码读取方靠旧路径可解析;换机/重装后重跑)。
- **盘根"写歪项"封口改道不删**:闭源程序按相对路径写盘根,删必复发;唯一正解 = 名字换 junction 指向批准落点。唯一入口 `scripts/seal-c-root-stray.mjs`(`--check`/`--apply`,清单 `SEALED_DIRS` 带 owner+evidence),并挂进 `git-guardian` 自愈轮(`--apply` 的 junction 会被重启清掉,只靠每日体检不够)。
- **junction 头号危险 = 递归穿透**:PowerShell `Get-ChildItem -Recurse` 会穿过 junction 清空 D 盘真实目标。递归删除/枚举前必须判 `ReparsePoint`;断链用 `[System.IO.Directory]::Delete($path,$false)`;量体积不跟随;`attrib +h` 是陷阱(设到目标侧),隐藏用提供器属性 + 父目录枚举回读。
- **junction 管路径管不了身份**:LocalSystem 服务 TEMP = `C:\Windows\Temp`,HKCU 迁移对它无效。服务/守护脚本落临时物必须显式指定目录 + 用完必删(实测部署日志 526 项泄漏即此型);守门扫描面必须并入 `SystemRoot\Temp`。
- **禁止硬编码 C 盘路径作写入目标**(`C:\temp\*`、`C:\Users\*\AppData\Local\Temp\*` 等;用 `os.tmpdir()`/`$env:TEMP`)。守门:`check-c-drive-paths.mjs`(45,源码字面量)、`check-c-drive-pollution.mjs`(93,warn,实地扫 C 盘 + TEMP 漂移判据,只读永不删;`--strict` 问责)。
- **自动维护**:`IHUI C-Drive AutoMaintain` 计划任务(每天 3am,`c-drive-maintain-hidden.vbs` → pwsh;**注册名含空格,查存在只认 `schtasks /query /fo CSV` 全量列名法**);删除出口唯一 `ForceDelete`,`-DryRun` 拦在该出口;删除面按名字白名单不整片删。页面文件改动留"待重启生效"哨兵。
- 改共享注册类文件(runner/package.json/CI)必须逐块核对 diff,防覆盖他人注册块;判据要能让机器自己发现撞号(runner id 反查唯一性)。

## 19、来自「附加强制条款」(原 L363-L374)

## 附加强制条款(2026-09/10 收口)
- **内部机器调用的豁免必须"验过才免"**:豁免与它跳过的校验共用同一判定实现;越权用例断言"未发出查询/未产生副作用"。
- **会话状态**:登出标记必须比凭据活得久、且不同层;判据唯一出口单源。
- **工作队列必须有死亡机制**;收敛链"崩溃 ≠ 裁决"(git-sync-converge/union-converge 三道口径:崩溃退出不得被读成合并失败或成功)。
- **宿主级提示块唯一出口** `apps/cli/src/utils/prompt-boundary.ts`(`frameSystemReminder`/`neutralizeBoundaries`);`[系统提醒]` 裸前缀禁止复用;第三方内容被省略必须留计数行。守门 `check-prompt-injection-registry.mjs`(129)。
- **shared 包非 Node 宿主纯度**:`packages/shared` 可达闭包禁 `node:` 内建导入(126,blocking;修法 = adapter 注入或移出共享面)。
- **声明必须有消费者**:`check-declared-policy-has-consumer.mjs`(121,五类声明 + `create*Handler/Transport` 工厂);**工具契约三面投影单源** `packages/types/src/{tool-contract,schema-projection}.ts`(111/113/115:契约声明、路由身份键 `ROUTING_IDENTITY_KEYS` 禁入模型参数、入参校验 shadow 档默认 off)。
- **批量写计数诚实性**:`check-batch-write-count-honesty.mjs`(134,blocking):`.where(inArray)` 批量写必须 `.returning({id})` 回库确认集合,响应带 `missedIds`,禁把请求侧 `.length` 当 affected;B3–B7 五维只拦新增。
- **provider 健康四档单一真相源**(200):canonical = `apps/web/app/(main)/settings/llm/types-v2.ts` 的 `PROVIDER_HEALTH_STATUSES`(as const),全仓禁第二份同值声明(PV2)。
- **迁移正文不可变**(185):已进 journal 的 .sql 禁就地改正文(IM1 首次入库 blob 对照/IM2 索引 vs HEAD);守门 49 记账结构(B1-B5 离线,B6-B9 连库)。**受管 `.env` 键值被清空对账** `check-env-drift.mjs`(守护巡检档,判机器状态不进提交链)。
- **元运维巡检轮** `check-ops-patrol.mjs`:看守者本身还活着吗(P1-P6:副本漂移/规则不热加载/时钟失步/无上限/心跳无人判/引用不存在指标)。**服务存续双探测**:`check-service-binary-paths.mjs`(warn,STATE/nssm Application 存在/端口应答,nssm stdout 是 UTF-16)、`check-public-path-probe.mjs`(outage 与常态分序列,取证经 `run-evidence.mjs` 封缄,truncated 不成合格证)。
- **跳门留痕**:钩子失败归因是量出来的(`scripts/lib/commit-gate-attribution.mjs`:逐道复跑、点名本次文件 ⇒ 必修;批没跑完 ⇒ safe-commit 自跑一遍再归因;汇总块必须先过"轮次绑定"锁——之前那次 staged 清单回显必须完整包含本次声明集)。跳门次数唯一真值 = `.ihui-agent/state/safe-commit-attestation.jsonl`。**默认允许跳钩(2026-11-23 机主改定)**:归因 mine ⇒ 必修后重跑;**非 mine(not-ours / env-blocked / unattributed)⇒ safe-commit 自动 `--no-verify` 落地并留痕**(正文一行「自动跳钩:<归因>」+ 台账 skipAuthorization),`--forbid-skip-hooks` 可退回旧口径;并发锁争用 3 次指数退避、总预算 60s,耗尽 exit≠0 且不落地;`--allow-skip-hooks="<原因>"` 仍作人工显式授权入口。

## 20、来自「守门脚本速查(压缩索引)」(水印行留在原位)(原 L384-L397)

## 守门脚本速查(压缩索引)
- **不迁的三条硬约束**:① 门 89 R4 —— 已接线门必须在 AGENTS.md 或 README.md **可见(去后缀同名)**,改名/下线前先补下面这行门名;② `mode/blocking/skipEnv/编号` 一律以 `scripts/guardian-runner.mjs` 现值为准(§0.1),文档面不另写第二份;③ 改判据面(`scripts/check-*.mjs` / `scripts/lib/**` / runner / AGENTS.md)或门体,提交必须带 `immutable-exempt: <≥10 字理由>` trailer。
<!-- 区丙 14 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
- **逐门判据说明已外迁(2026-12-03)**:288/290/291/302r/298/Y-71/品牌 Logo 等逐门说明逐字迁入 `docs/GATEKEEPERS.md`「速查索引(自 AGENTS.md 迁入)」;门名全量清单见 `README.md`「守门门名全量清单」。
- **AI Super App 验收清单由门 334 判**(`check-ai-super-app-acceptance.mjs`):射程 = `docs/acceptance/**/*.md`(目录即约定,存量 0 份不恒红),报告必须带 `<!-- ai-super-app-acceptance:v1 -->` 并逐条回答五问(它让 AI 多做了什么 / 入口 / 空态错误态 / 可被智能体调用 / 上下文贯通),缺子节或字数不足逐条点名;「不适用」须附 ≥24 字理由;判据数据单源 `scripts/data/ai-super-app-acceptance.json`;应急 `HUSKY_SKIP_AI_SUPER_APP_ACCEPTANCE=1`;自查 `node scripts/check-ai-super-app-acceptance.mjs --file <报告>`。
- **语义图标单一真相源由门 336 判**(`scripts/check-semantic-icons.mjs`):生成物漂移或 UI 层硬编码 Wand2/wand-sparkles 即红;改法见门体头注,应急 `HUSKY_SKIP_SEMANTIC_ICONS=1`;自查 `node scripts/check-semantic-icons.mjs --self-test`。
- **worktree 运行面由 `check-worktree-runtime.mjs` 判**(2026-12-03 立):存量 worktree 只许收尾,新增路径不得过 commit/push;`--reap-clean` 只回收无未提交/未跟踪文件的新树,脏树不碰;档位与 runner 现值同形。
- **空态 AI 入口覆盖由门 337 判**(`scripts/check-ai-empty-state-coverage.mjs`):web `(main)`、RN(`apps/mobile-rn` + `packages/app`)与小程序(`apps/miniapp-taro`)的空态文案必须带对应端 AI 出口,显式关闭须写 `ai-entry-exempt: <≥8 字原因>` 或走白名单,未覆盖即红;白名单与判据在门体内单源,应急 `HUSKY_SKIP_AI_EMPTY_STATE_GUARD=1`;自查 `node scripts/check-ai-empty-state-coverage.mjs --self-test`。
<!-- 门名全量清单见 README.md。 -->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
- **防膨胀器物存活由门判**(`scripts/check-bloat-guards-alive.mjs`):按终态符号存在性判,不判 diff;git-guardian/prune-tmp-scratch 关键机制被整份退回即红;自查 `node scripts/check-bloat-guards-alive.mjs --self-test`,无应急跳过变量,档位以 runner 现值为准。
- **横向边线单一源由门判**(`scripts/check-horizontal-gutter.mjs`):首页关键 padding/margin 必须走 `home-layout-spec`,新页面自造横向值即红;存量在 `scripts/data/horizontal-gutter-baseline.json` 差值棘轮;自查 `node scripts/check-horizontal-gutter.mjs`,无应急跳过变量。
- **RN 强调色表面单一源由 `scripts/check-rn-accent-surface.mjs` 判**:RN 组件不得自造强调色表面表;档位与豁免以 `scripts/guardian-runner.mjs` 现值为准;自查 `node scripts/check-rn-accent-surface.mjs --self-test`。
- **门名全量清单见 `README.md`「守门门名全量清单」**(2026-12-11 门 207 体积清偿:本节原 331/332 两行压缩门名索引与 README 重复,已删)。

## 21、来自 §23「桌面零窗口铁律」(原 L398-L403)

## 23. 桌面零窗口铁律:部署只准投递 marker(强制,2026-11-27 立)
- **任何 agent/自动化会话都不得直跑 `deploy\win\ihui-deploy.ps1`**(含 `-dryrun` / `-diagnose` / `-deployLatest`)。`pwsh -File` 起进程时会在会话 1 新开一个**可见控制台**,而一轮部署要跑 10~30 分钟 ⇒ 桌面长时间挂着 `Administrator: …pwsh.exe`。2026-11-27 安全日志 4688 已锁定创建者是 agent 沙箱的 pwsh(`-File …\ihui-deploy.ps1 -deployLatest`),**不是** `IHUI-DEPLOYLOOP`、**不是**计划任务。
- 唯一入口:`node scripts/prod-deploy-now.mjs --no-wait`(只新建 `deploy\win\.deploy-now.request`;由 Session 0 的 `IHUI-DEPLOYLOOP` 无窗口执行,`--no-wait` 秒回、不占会话超时)。进度看 `deploy\win\deploy-loop.log`,不要靠新开窗口看输出。
- 人工在自己已打开的终端里排障可以直跑(**窗口是用户主动开的**);机器派生、脚本派生、agent 派生一律走上面唯一入口。Node 派生侧的 `windowsHide` 由 §5f 的机器级钩子兜底;PowerShell 派生同受本条约束。
- **项目愿景(2026-11-27 机主定案)**:做 AI 时代第一 AI Super App、做这个时代最前沿的项目——以「以人为本、重交付结果」为总纲,把 AI 能力收束为用户真正能用、能验收、能付费的结果;交付至上,只卖已交付的价值,不卖过程、不卖概念、不卖未落地功能;用户只为结果付费,不为预期预付。交付价值是唯一增长飞轮。
- **双远端逐 sha 同源(强制,2026-11-27 机主令)**:本仓 `main` 同时写 `origin`(GitHub) 与 `gitee`(Gitee),两者是同一生产分支的两个写远端,**不是主备关系**。任何“推送 / 收尾 / 完成”的硬判据只有一个:`local HEAD == origin/main == gitee/main`(逐 sha 相等);任一边 behind / ahead / diverged / 分支缺失 / remote 未配置都不得报完成。唯一收尾出口 = `node scripts/git-push-converge.mjs --branch main`(默认自动纳入已配置的 origin+gitee,并在推送后强制跑 `check-remote-parity`);只读复核 = `node scripts/check-remote-parity.mjs --branch main`。**禁止**只跑 `git push origin` 或 `git push gitee` 单腿后宣称完成;并发远端推进时先 `fetch` + `git merge-tree --write-tree` + `git commit-tree` 对象层合并,再双推;分叉/失败先收敛,禁止强推。推送前先对全部远端做只读预检,任一边 UNREACHABLE/BEHIND/DIVERGED 则本轮**一枚远端都不推**;推送中途失败立即停止,不推剩余远端,禁止留下“一边已推、一边没推”的单腿现场。完整口径见 `docs/git-remote-parity.md`。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 来自 §4「其他 UI 硬规则」的「分类菜单单一源头」条(第二批)(原 L157)

- **分类菜单单一源头(强制,2026-12-09 唯一呈现定案)**:RN/共享端全部分类菜单唯一组件 = `packages/app/src/components/category/CategoryMenu.tsx`,唯一呈现 = 收起触发按钮(恒高 32/control 圆角/field 描边/常驻回显当前类+计数+chevron,已激活取 stroke-selected 描边)+ 锚定换行网格面板(选中 chip 走 brand.cta+ctaForeground 黑白反转)。无 variant/wrap/pinned/横滑 任何第二形态;各屏禁手写分类 chip/胶囊/下拉。自检脚本 `scripts/check-category-menu-single.mjs`(S1 旧文件不回潮 / S2 旧标识符零残留 / S3 条目核心单消费方 / S4 禁横滑回潮;守护调度注册随本行同批入库,编号 341)。

## 来自 §4「其他 UI 硬规则」的「空态唯一出口」条(第二批)(原 L158)

- **空态唯一出口(2026-12-15 立)**:Web `apps/web/src/components/common/Empty.tsx` ↔ RN `packages/app/src/components/ScreenStates.tsx` 的 `EmptyState`,两端共用 `@ihui/shared/ui/empty-state-spec` 几何档(图标砖 64×64 + 2xl 圆角 + 图标 32 + 纵向 gap 12 + 上下 padding 32;标题 title 16/500、描述 body 14;动作间距 8)。屏内禁再手写整套「暂无…」空态(图标砖/标题/描述各写一遍);表格单元格/列表行内的紧凑文案用 RN `EmptyState bare` 档(或端内 `Empty` 的 bare 参数),不画图标砖。**RN 唯一实现是 ScreenStates.EmptyState,不得在 ui-native 另建第二套**(2026-12-15 实测:曾误建 ui-native/empty-state.tsx,当日收回删除)。判据 = `scripts/check-cross-end-spec-coverage.mjs` 的 `empty-state` 原子(`--strict` 要求两端消费、`--ratchet` 要求覆盖率不跌,基线 `scripts/data/cross-end-spec-baseline.json` 现 11/11)。

## 来自 §4「其他 UI 硬规则」的「错误态同一份几何」条(第二批)(原 L159)

- **错误态同一份几何(2026-12-15 立)**:错误态不另立规格,复用空态几何。RN 唯一实现 = `packages/app/src/components/ScreenStates.tsx` 的 `ErrorState`(复用 `stateWrap`/`stateGlyphCircle`/`stateTitle`);Web 唯一实现 = `apps/web/src/components/common/ErrorState.tsx`(消费 `@ihui/shared/ui/empty-state-spec`,两档:整屏档 = 图标砖+标题+说明+实底重试,`dense` = 卡片内紧凑档,与既有 `OverviewError` 同形——后者已改为本件的薄壳,4 个调用点零改动)。**行内提示条不是错误态出口**:失败提示条仍走 `AiAlert`/`Alert`(带 AI 诊断),整屏/卡片占位才走 `ErrorState`,两者不得互相顶替。页面里禁再手写「图标 + 文案 + 重试」三件套(`models/usage`、`models/trajectory` 的本地 `ErrorState` 已收编)。

## 来自 §4「其他 UI 硬规则」的「手搓空态零容忍」条(第二批)(原 L160)

- **手搓空态零容忍(2026-12-15 立,门 344 R31)**:RN 三根面(`apps/mobile-rn/src`、`packages/app/src`、`packages/ui-native/src`)禁再自绘空态样式键(`emptyText`/`emptyWrap`/`emptyItem`/`emptyBox`/`emptyTip`/`emptyContainer`/`emptyStateText`/`emptyStateWrap` 后跟 `{` 即判),一律走 `ScreenStates.EmptyState` 三档:完整档(图标砖 + 标题 + 描述 + `actionLabel`)、`dense` 档(44 图标 + 13 标题)、`bare` 档(单行文案,`bareSize`/`barePadding` 受控枚举)。判据 = `scripts/check-rn-ui-single-source.mjs` 的 **R31**(`--staged` 判索引面、默认 HEAD、`--worktree` 仅人工;`--self-test` 188 例);**存量 19 处已于当日全部清零、基线归 0**(R1–R31 当前全零容忍)。两类留痕例外:`empty-exempt: <原因>` 行内豁免(布局等高占位、营销文案块、空态内挂自定义按钮/`InlineAiAsk` 的特化布局);加载占位(`Loading` + 加载文案)与卡片内一行小提示(`emptyTitle`/`emptyDesc`)不是空态,命名须避开空态词族。

## 来自 §4「其他 UI 硬规则」的「常驻开关图标画状态」条(第二批)(原 L171)

- **常驻开关图标画状态、不画动作(强制,2026-11-21 立)**:带 `aria-pressed`(或 `data-state on|off`)的按钮,真值态必须画「开启态」图标;`pinned ? <PinOff/> : <Pin/>` 会让"已开启+高亮"读成未开启(用户实报"桌面端置顶按钮正好相反",功能链路没错、错在图标语义)。置顶族统一用 `apps/web/src/components/common/pin-toggle-icon.tsx` 的 `<PinToggleIcon pressed={…}/>`;一次性菜单项(role=menuitem,带文字)与展开/收起控件(aria-expanded)仍用动作图标;关闭态族(VolumeX / MicOff / VideoOff / Unlock)本身即状态,不在此列。守门 `check-toggle-icon-semantics.mjs`(--staged,blocking)。


## RN 页面留白 R10 与迁移细则(2026-12-16 追加归档)

- 立因(2026-12-16 现读):垂直方向此前无归属 —— 顶部硬编码 `rnSpacing.xl`、底部各屏自写 24/32/40/48/96 五派、`pageBottom` 角色定义了却 0 消费(注释指向的 page-spec 文件不存在,属"造好没装车");水平方向同样残留 81 处页面级容器直引 `rnSpacing.md/sm-loose/lg/md-loose`(10/12/14/16 四派),且 PageShell 屏外层 ScrollView/View style 上的水平 padding 与骨架 gut 叠加成 26~28dp 双重留白(第四轮一并清掉)。第五轮又扫出 5 处页面级写死数字(GenAppViewScreen/RecruitmentDetailScreen body 36,PlazaScreen 默认 80,StudyIndexScreen 两处 FAB 预留 96),写死数字同样不随角色联动,已全部改角色/派生表达式。
- 迁移口径(2026-12-16 五轮全量清零):第一轮全部 Screen 页面级 `paddingBottom: rnSpacing['3xl'|'4xl'|'2xl']` 换角色(3xl 视觉零变化,4xl 40→32 紧 8px、2xl 24→32 松 8px);第三轮把 `paddingTop` / `paddingVertical` / `padding` 简写 / 内联 `contentContainerStyle={{…}}` 一并归角色(273 文件 276 样式块 + 11 个额外容器名 scrollBody/contentWrap/chatListContent/articleBody/wizardBody/indexContent/formBody/screen 手工收口);第四轮把页面级 `paddingHorizontal` 引档 81 处收口(51 处改 `rnSpacingFor.pagePadX`;30 处 PageShell 屏外层 style 水平 padding 移除、由骨架 gut 单源承担,消除双重留白;5 个早期 loading/error 分支补 `screenPad` 角色样式);第五轮把页面级写死数字 5 处清零(36→pageBottom;80→pageBottom;96→pageBottom+fabBox+sm 派生);第七轮(2026-12-16 真机「我的订单」实测分类 16/搜索 26/热力卡 44/订单卡 32 四套边距)把页面级容器再写的 136 处 `paddingHorizontal: rnSpacingFor.pagePadX` 清零(改由 PageFrame gut 单源给,回潮即 32dp 双重留白)并把 62 处页面级区块 `marginHorizontal: rnSpacing.*`(10/12/16 不等,随档位漂移)清零,只剩 5 处局部气泡/分隔符/页头标题按行内 `spacing-role-exempt:` 登记放行。第八轮(2026-12-16)继续清理未走 PageFrame 的独立旧屏与共享屏嵌套留白:ShareScreen 滚动容器 `padding: rpx(32)`+内层 `section padding: rpx(24)`(叠加成 28dp)、TopicListScreen 列表/搜索/页签/行槽位 12dp、CommunityScreen/DevEnterScreen 10dp、CourseDetailScreen 页头 10dp 与正文 16dp 错位、PlazaScreen 搜索栏 10dp、LiveDetailScreen 多段 10dp、ProfileScreen errorBar 在 body 内再叠 10dp、StudyIndex 搜索栏 10dp、StudyPublish 页签 10dp、MyPapers 表单外层 12dp 再叠 body 16dp、Ranking/Share/TopicList/DevEnter/Distribution/HomeScreen 页面底部 `rpx()` 各自写死全部改为 `rnSpacingFor.pagePadTop/pagePadX/pageBottom`(独立屏没有 PageFrame 骨架,角色由屏内页面级容器直接消费;共享屏嵌套的 PageFrame 已带 gut 时只改外层区块对齐同一竖线,不重复叠 gut)。页面级垂直留白只剩 pagePadTop / pageBottom、水平只剩 pagePadX;两处 R3/R5 豁免(TeamsScreen listBody/listBodyFlush 归零、CommunityHome 96 TabBar 遮挡预留),局部卡片/非页面容器不判。历史独立常量 `HOME_PAGE_GUTTER_X_PX`(旧首页及其底部胶囊/输入区 10dp 体系)保持单一源、不与新页面混用。第十轮(2026-12-16)补两道口子:① 类名形态 —— 页面级水平留白只认 `mx-4`/`px-4`(=16dp,与 `pagePadX` 同值、与 Web `Container.tsx` 的 `px-4` 同值),`px-2/px-3/px-5/px-6/px-8` 这类非 4 档只允许出现在输入框、徽章、空态等局部控件里(全仓实测 28 行,全部为局部控件);② 裸数字形态 —— WorkspaceScreen 页签条 `marginHorizontal: 16` 改 `rnSpacingFor.pagePadX` 后,全仓 `*Screen.tsx` 水平留白裸数字清零并加 R9 守门;③ 区块横向叠层 —— 滚动体内**无底色的区块容器**禁再给横向 padding(课程页 `section: { padding: cardPad }` 四边全给,横向 12dp 叠在 pagePadX 16dp 之上 → 区块内容线 28dp,与同页页头卡/全宽卡的 16dp 不齐,真机实测 56px vs 32px),改为 `paddingVertical: cardPad` 只留纵向节奏;卡片内部 padding 不受此限。第十一轮(2026-12-16)补 R10 —— 固定顶部区形态:PageFrame 把「页头之后、主滚动体之前」的每个子节点各包一层 `paddingHorizontal: gut`,这一区的搜索条/筛选条/页签条/说明行若自己再写一份 `paddingHorizontal`,就叠成 24~32dp(真机「模型广场」实证:搜索框与厂商胶囊在 28dp,而同页「选择供应商」标题、厂商卡、类型页签、模型卡在 16dp,一屏四套竖线),故 22 个固定顶部区样式名(`searchRow/searchBar/searchWrap/filterRow/filterSection/filterZone/tabRow/head/header/headerBar/headerSection/subtitle/actionRow/customActionRow/topSlot/bannerSlot/modeRow/modelRow/inputRow/tlRow/hintBar/footerBar`)禁带水平内边距,有面色块(底色/描边/圆角/阴影/`...cardSurface` 展开)自带内距不受此限;零引用样式块不在 R10 计数面(属死代码清理面)。
- 守门 `scripts/check-rn-page-spacing-roles.mjs`(R1 骨架消费三角色 / R2 三角色有消费 / R3 页面级留白九属性 paddingTop|paddingBottom|paddingVertical|padding|paddingHorizontal|paddingLeft|paddingRight|paddingStart|paddingEnd 零引档,含内联 contentContainerStyle 与跨行回溯,注释行不判 / R4 档位存在 / R5 页面级留白九属性零写死数字(0 设计归零放行,角色派生表达式放行,局部容器不判) / R6 走骨架的屏页面级容器与内联 contentContainerStyle 禁再写 `paddingHorizontal: rnSpacingFor.pagePadX`(与 gut 叠成 32dp;独立屏自带布局放行,`screenPad` 等局部名不在名单) / R7 走骨架的屏页面级区块禁写 `marginHorizontal: rnSpacing.*`(行内 `spacing-role-exempt: <原因>` 豁免) / R8 全部 Screen 的页面级容器与内联 contentContainerStyle 禁写 `padding*: rpx(…)`(独立旧屏曾用 rpx(32)/rpx(40)/rpx(120) 各自写死页面留白,局部控件不判) / R9 全部 Screen 内水平留白禁写裸数字(`marginHorizontal: 16` 这类既不是角色也不是 rpx/档位,只能人肉记数值:页面级改 `rnSpacingFor.pagePadX`,局部控件改 `rnSpacing.*` 档位或 `rpx()`,`0` 设计归零放行、行内 `spacing-role-exempt: <原因>` 豁免) / R10 走骨架的屏固定顶部区(22 个样式名)禁带水平内边距(骨架已给这一区每个子节点包 gut,再写一份就叠成 24~32dp;有面色块与零引用样式块不判);`--self-test` 50 例;已接 pre-commit `--staged`;2026-12-16 第四轮修 `--staged` 盲绿 —— Windows 命令行 32767 字符上限下 748 个 Screen 路径一次传 `git ls-files -s` 会 ENAMETOOLONG 被吞成全员 null 假绿,现已按字符预算分批 + 读不到一律「未判定」exit 2);回归锁 `packages/app/tests/page-frame-spacing-roles.test.tsx`(9 例,断言写角色不写死数字 + 角色由档位唯一派生 + 骨架 gut 覆盖旧水平 padding 不叠加 + 固定顶部区与滚动体同一 gut 竖线)。应急 `HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1`(须在提交信息写定向说明)。
