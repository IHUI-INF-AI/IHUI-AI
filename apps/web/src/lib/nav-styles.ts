// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 【2026-07-19 立】导航项 + 通用按钮共享样式常量
 *
 * 集中维护以下 4 类高频复用样式,避免散落在各组件中导致:
 * 1. 修复对齐/尺寸/颜色等 bug 时遗漏某些位置
 * 2. 风格漂移(每个组件微调变体,最终 UI 不一致)
 * 3. 难以系统性优化(改一处忘了改另外 N 处)
 *
 * 命名规则:
 * - `NAV_ITEM_*`  →  侧边栏 / 顶栏导航项(主导航)
 * - `BTN_*`       →  通用按钮(新建任务/工具栏/筛选)
 * - `CHIP_*`      →  chip / 标签(可关闭标签 / status badge)
 *
 * 中文 + 图标垂直对齐硬约束 (2026-07-19):
 * 父容器 `flex h-* items-center` + 中文 span 时,文字 span 须应用 `translateY(0.3px)`。
 * 根因:中文字体 ascent(≈11px) ≠ descent(≈3px) 不对称,ink 中心比 box 中心低 0.4-0.5px。
 * 0.3px 是 14px 字号下肉眼可识别阈值(7%)的 1/3 以下,任何 DPR 下都安全,
 * 实测 11 个侧边栏 nav 一致 delta=0.000(完美居中)。
 *
 * 配套 globals.css 已建立 `--text-vcenter-offset: 0.3px` 全局 CSS 变量,
 * 并通过 `:where(button, a, [role=button], [role=menuitem]):has(> span) > span`
 * 全局选择器自动应用,无需手动加类;覆盖 icon+文字 和 纯文字 两种场景
 * (2026-07-24 从 :has(>svg):has(>span) 放宽到 :has(>span),根治纯文字按钮偏下)。
 *
 * 调优日志(浏览器 getBoundingClientRect + Range 实测,跨 11 个侧边栏 nav 验证):
 *   - 0.5px → delta = +0.4px(过冲,文字略低于图标,可见偏差)
 *   - 0.4px → delta = +0.2px(可接受)
 *   - 0.3px → delta =  0.0px(完美居中,选定)★ 所有 nav item 一致 0.000
 *   - 0.2px → delta = -0.2px(文字略高于图标,微弱可见)
 *   - 0.1px → delta = -0.4px(过冲反方向)
 *   - 0.0px → delta = -0.5px(自然态,文字明显高于图标)
 *
 * text-xs (12px) 字号下 delta 更大,globals.css 有专用 0.7px 规则兜底。
 */

/** 侧边栏导航菜单行基础几何（唯一真相源，2026-12-30 收口）
 *  - 覆盖快捷五入口 / 普通导航 NavLink / 可展开父项 / 二级子项 / 自定义空态引导；
 *    所有菜单行必须经由 SidebarMenuItem 渲染，调用点不再各自拼第二套几何或按钮基座。
 *  - h-9 = 36px、gap-2.5 = 10px、px-2.5 + py-2、rounded-md、text-sm font-medium；
 *  - shrink-0 必写：nav 是定高纵向 flex 滚动容器，菜单行被压缩会把 h-9 压矮成内容高度（同一列高矮不齐）；
 *  - justify-start 必写：共享 Button 基座自带 justify-center，横排图标+文字若漏写这一档，
 *    tailwind-merge 不会删掉基座 justify-center，内容会被当成一组居中（线上「新建任务」整行右移缩进就是这么来的）；
 *  - [&_svg]:size-5 必写：共享 Button 基座自带 [&_svg]:size-4（16px），会压小调用点的 20px 图标；
 *  - [&>span]:translate-y-[var(--text-vcenter-offset)] 对齐中文文字垂直居中（默认 0.3px）；
 *  - 禁止再加 leading-none：菜单文字 span 用 truncate（overflow:hidden），行高压到字号（11.9px）
 *    小于中文字形自然行盒（约 14px）时，`全部功能/我的公司/社区` 等所有菜单文字顶部会真实裁掉 1px；
 *    保留 text-sm 自带行高（1.4286）即可让字形完整落在 span 内，垂直居中仍由 h-9 + items-center 保证。
 */
export const SIDEBAR_MENU_ITEM_BASE_CLASS =
  'flex h-9 min-w-0 w-full shrink-0 items-center justify-start gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)] [&_svg]:size-5'

/** 侧栏菜单行纵向间距唯一真相源（2026-12-30 收口）
 *  - 快捷入口、任务卡、自定义栏、分组菜单、更多子项、可展开子项、底部折叠动作统一只用这一档 4px；
 *  - 所有纵向菜单容器必须使用 SIDEBAR_MENU_LIST_CLASS（flex-col + 同一个 gap），由父容器负责行间距；
 *  - 禁止调用点另写 mb-1 / space-y-1 / gap-0.5 / pt-2 / mt-0.5 等第二套纵向节奏，否则边距叠出 0/2/4/12px 混排。
 */
export const SIDEBAR_MENU_LIST_GAP_CLASS = 'gap-1'

/** 侧栏菜单行纵向列表容器唯一实现：flex 纵向堆叠 + 统一行间距。 */
export const SIDEBAR_MENU_LIST_CLASS = `flex flex-col ${SIDEBAR_MENU_LIST_GAP_CLASS}`

/**
 * 侧栏浮层菜单行几何单一真相源（头像菜单 / 折叠条动作菜单 / 折叠态展开子菜单共用）。
 *
 * Radix DropdownMenu 默认行高只有 27px、字号 text-label、图标 14px，与主侧栏的 36px 行
 * 摆在一起会高矮粗细两套；这里用同一档 h-9 / px-2.5 / py-0 / text-sm / 20px 图标收口，
 * 调用点只传 Dropdown.itemClassName，不再在业务菜单项上另写 py-1.5 / text-label 等尺寸。
 * 富内容行（通知预览、多行下载项等）须在 itemClassName 里显式写 h-auto 保留自然高度。
 */
export const SIDEBAR_MENU_POPUP_ITEM_CLASS =
  'h-9 gap-2.5 px-2.5 py-0 text-sm font-medium [&>svg]:size-5'

/** 侧栏浮层菜单行间距：与主列表同一 4px 节奏，主内容与二级子菜单共用。 */
export const SIDEBAR_MENU_POPUP_LIST_CLASS = 'space-y-1'

/** 兼容旧命名：主导向导项与子项都引用同一份几何真相源，不再另写字面量。 */
export const NAV_ITEM_BASE_CLASS = SIDEBAR_MENU_ITEM_BASE_CLASS

/** 展开态宽度类:占满父容器宽度（基础几何已含 w-full，保留导出给历史调用/文档）。 */
export const NAV_ITEM_EXPANDED_CLASS = 'w-full'

/** 展开子项(子级导航,缩进 5 单位)：仅多缩进 10px，其余高度/字号/图标尺寸/颜色与父项同源。 */
export const NAV_CHILD_CLASS = `${SIDEBAR_MENU_ITEM_BASE_CLASS} pl-5 pr-2.5`

/**
 * 侧边栏导航菜单行（展开态）默认色单一真相源。
 *
 * 默认：次级灰，与下方导航项同档；hover：弱底 + 文字升主色；
 * active（当前所在页 / 总管开启 / 父级命中）：反色锁定，hover 也必须保持反色，
 * 否则悬停会从 cta-foreground 跌回 text-foreground，在反色底上变成「看不见的字」。
 * 调用点不得再写第二套颜色/悬停工具类。
 */
export const SIDEBAR_MENU_ITEM_CLASS = `${SIDEBAR_MENU_ITEM_BASE_CLASS} text-muted-foreground hover:bg-sidebar-item-hover-bg hover:text-foreground`

/** 展开态 active：反色锁定（亮色黑底白字 / 暗色白底黑字），hover 不回落。 */
export const SIDEBAR_MENU_ITEM_ACTIVE_CLASS =
  'bg-cta text-cta-foreground font-semibold hover:bg-cta hover:text-cta-foreground'

/** 侧边栏分组折叠标题（「自定义」「热门」「更多」共用唯一几何与字号口径）
 *  - 同样经由 SidebarMenuItem variant="section" 走共享 Button 基座，不再散落裸 TapTarget；
 *  - 与菜单行保持同一 h-9 / px-2.5 左边界，分组标题比菜单项更克制：小号分区标题 + 弱灰；
 *  - shrink-0 必写且不得带 flex-1：分区标题在纵向 flex 滚动容器里是独立行，flex-1 会把它按
 *    flex-basis:0% 压成 20px 文字高（「更多」那一行实测 20px 而其余行 36px）；横向的「自定义」
 *    标题行由调用点补 flex-1 占据剩余宽度，纵向「更多」直接渲染保持 h-9；
 *  - 箭头统一 16px 靠右，点击整行折叠；展开态专属行由 data-sidebar-expanded-only 控制。
 */
export const SIDEBAR_SECTION_TOGGLE_CLASS =
  'flex h-9 min-w-0 w-full shrink-0 items-center justify-start gap-2 rounded-md px-2.5 text-left section-title-sm tracking-wider text-muted-foreground/60 transition-colors hover:bg-sidebar-item-hover-bg hover:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus [&>span]:translate-y-[var(--text-vcenter-offset)] [&_svg]:size-4'

/** 分组折叠箭头统一样式：靠右、16px、状态颜色由调用方用语义色覆盖方向/高亮。 */
export const SIDEBAR_SECTION_CHEVRON_CLASS = 'ml-auto shrink-0 transition-[transform,color]'

/** 侧边栏图标型动作按钮的统一颜色口径（折叠条 / 标题行 + 号 / 行内拖拽删除等共用） */
export const SIDEBAR_ICON_ACTION_CLASS =
  'text-muted-foreground transition-colors hover:bg-sidebar-item-hover-bg hover:text-foreground'

/** 折叠态 36×36 图标入口：颜色口径与展开态逐字一致（同默认灰 / 同 hover 提亮），图标同为 20px。 */
export const SIDEBAR_MENU_ICON_CLASS = `${SIDEBAR_ICON_ACTION_CLASS} [&_svg]:size-5`

/** 折叠态 active：反色锁定，hover 不回落（同展开态）。 */
export const SIDEBAR_MENU_ICON_ACTIVE_CLASS =
  'bg-cta text-cta-foreground hover:bg-cta hover:text-cta-foreground'

/** 兼容旧命名：快捷区旧常量全部指向上面同一份菜单行真相源，禁止再维护第二套。 */
export const SIDEBAR_QUICK_ITEM_CLASS = SIDEBAR_MENU_ITEM_CLASS
export const SIDEBAR_QUICK_ITEM_ACTIVE_CLASS = SIDEBAR_MENU_ITEM_ACTIVE_CLASS
export const SIDEBAR_QUICK_ICON_CLASS = SIDEBAR_MENU_ICON_CLASS
export const SIDEBAR_QUICK_ICON_ACTIVE_CLASS = SIDEBAR_MENU_ICON_ACTIVE_CLASS

/** 通用 chip / 可关闭标签
 *  - h-7 = 28px(比主导航项略矮)
 *  - text-xs 字号小,自动走 globals.css text-xs 专用 0.7px 偏移规则
 */

/** 顶部标题栏 (h-14 = 56px,含主标题 + 副标题)
 *  - 用于 ai-side-panel / chat-header 等场景
 *  - [&>div>span:first-child]:translate-y-[var(--text-vcenter-offset)] 对齐主标题
 */

/** 顶栏按钮/标签共享基础类 (h-9 = 36px, 2026-07-30 立)
 *  - 复用范围:GlobalTopBar(Plus 按钮 / 窗口控制按钮 Min/Max/Close)+ TagsView(搜索按钮 / 标签 Link / Dropdown trigger)
 *  - 4 处元素高度雷同(都是 h-full 撑满 h-9 父容器),共享 base 杜绝"看似不同其实只是 padding/bg 不同"的雷同 className 重复
 *  - 约束:所有子项 h-full 撑满父容器严丝合缝对齐 / rounded-md (6px) / 文字图标垂直水平居中
 *  - 包含 focus 行为(focus-visible:bg-accent),4 类元素统一焦点环
 *
 *  2026-07-30 用户规则:"这些按钮应该有背景色设定啊 全局统一 hover时突出"
 *  2026-07-30 用户反馈:"睁开你的狗眼看看 哪里有背景色?跟底色背景也没区分开啊"
 *
 *  修正(原 bg-muted/30 在亮色下计算 94.87% L,跟背景 96.1% L 差距仅 1.23% L 肉眼不可见):
 *  - 默认 bg-card:亮色 100% L(比 bg 96.1% 亮 3.9%,更白符合用户偏好)/
 *    暗色 10% L(比 bg 14% 深 4%,更黑符合用户偏好)— 与背景明显区分
 *  - hover:bg-accent:亮色 88% L(比默认 100% 深 12%,明显加深)/
 *    暗色 17% L(比默认 10% 浅 7%,反相但差距足够大,突出)— hover 突出
 *  - text-foreground/80:统一文字色(原本散落在各使用处,现提到 base 统一)
 *  - 层级:bg-card(默认 亮100/暗10) < bg-accent(hover 亮88/暗17) ≤ bg-accent text-foreground(active,Plus 打开,文字加深)
 *  - close 变体保留红色 hover(WindowControlButton variant='close'),在 base 之后追加覆盖
 *
 *  ⚠️ 防回归(2026-08-01 立):本常量是顶栏/TagsView 等场景的共享 base,默认 bg-card 是用户既定要求,
 *  不得擅自移除。侧边栏底部工具栏5按钮(收起/语言/下载/消息/主题)用户要求默认透明,
 *  应在 sidebar.tsx 使用处用 cn(TOPBAR_BTN_BASE, 'bg-transparent', ...) 局部覆盖,
 *  不得改本常量影响其他按钮(Plus/窗口控制/搜索/标签/Dropdown trigger 等)。
 */
export const TOPBAR_BTN_BASE =
  'inline-flex shrink-0 items-center justify-center rounded-md bg-card text-foreground/80 transition-colors hover:bg-accent focus:outline-none focus-visible:bg-accent'

/**
 * 36×36 定尺寸 wrapper(2026-10-18 立,侧边栏三分支共用)。
 *
 * 为什么必须存在:TOPBAR_BTN_BASE 内置 `h-full`,它只在**确定高度**的父容器里才解析成 36px ——
 * 历史事故:折叠态 header 是 flex-col 自动高度,Chrome 把循环百分比一次性解析成 60px,
 * 按钮变 36×60 长方形压住下方内容;移动端 h-[44px] header 里则被拉成 36×44。
 * 故三处(header 折叠态 / header 移动关闭 / 快捷区)一律先套这个 36×36 wrapper。
 *
 * 三份逐字相同的 class 曾各写各的(2026-09-21 那次只改了两处),本次提到单一真相源。
 */
export const ICON_BTN_36_WRAPPER = 'flex h-9 w-9 shrink-0 items-center justify-center'

/**
 * 侧边栏折叠/展开(及移动端关闭)按钮共享样式(2026-10-18 立)。
 *
 * 组成:TOPBAR_BTN_BASE(36px 高 + 圆角 6px + 焦点态,与顶栏 4 类按钮同源)
 *      + TOPBAR_BTN_W9(36px 宽,正方形)
 *      + 侧边栏局部覆盖:
 *        · bg-transparent —— 2026-08-01 用户要求"收起按钮默认无背景容器色"
 *        · [&>svg]:!h-5 [&>svg]:!w-5 —— 2026-08-01 用户要求"图标加大、容器大小不变"
 *          (覆盖 base 末尾的 3.5 = 14px;tailwind-merge 同特异性后定义胜出)
 *        · text-foreground/70 → hover:text-foreground —— 静默态略退、hover 提亮,
 *          比 base 的 /80 更克制,与侧边栏整体低刺激基调一致
 *        · hover / active 底色统一用 sidebar-item-hover-bg —— 2026-12-31 收口:
 *          TOPBAR_BTN_BASE 的 hover:bg-accent(#f2f2f2/#303030)只服务顶栏;侧栏菜单行与折叠条
 *          按钮统一用 sidebar-item-hover-bg(#fff/#000),头部收起/展开按钮同列必须同一 hover 底色
 *        · focus-visible:bg-transparent —— 顶栏基座的 focus-visible:bg-accent 也置透明,让全局
 *          键盘聚焦叠加层(9% currentColor)接管,与菜单行/链接的键盘焦点表现一致
 *        · group/toggle —— 供内部箭头的 hover 微位移(见 SIDEBAR_ARROW_NUDGE_* )
 */
export const SIDEBAR_TOGGLE_BTN_CLASS =
  `${TOPBAR_BTN_BASE}` +
  ' bg-transparent text-foreground/70 transition-colors hover:bg-sidebar-item-hover-bg hover:text-foreground' +
  ' focus-visible:bg-transparent active:bg-sidebar-item-hover-bg [&>svg]:!h-5 [&>svg]:!w-5'

/** 折叠/展开箭头 hover 微位移:展开态箭头朝左 ⇒ 向左轻推;折叠态箭头朝右 ⇒ 向右轻推。
 *  只位移 svg 内的 <g>,不改 svg 自身 20×20 与按钮 36×36 的盒子 —— 视觉守门测的是外层盒,
 *  位移不参与布局,不会让任何断言翻红。 */
export const SIDEBAR_ARROW_NUDGE_LEFT =
  'transition-transform duration-200 group-hover/toggle:-translate-x-[1.5px]'
export const SIDEBAR_ARROW_NUDGE_RIGHT =
  'transition-transform duration-200 group-hover/toggle:translate-x-[1.5px]'

/** 模型选择器下拉触发器 (h-9,icon + 文字 + chevron)
 *  - 三元素同行,中间文字 span 加 translateY
 */

/** 消息输入框附加状态栏 — 容器 (2026-08-07 立)
 *  - 位于 message-input.tsx 顶部第一行(权限模式/历史/添加 三按钮所在)
 *  - 父 div 高度 = INPUT_ATTACHMENT_BAR_BTN_BASE 的 h-7(28px)+ py-1(8px)= 36px
 *  - 之前 py-1.5(12px)+ 子按钮最高 h-9(36px)= 48px,缩窄 12px
 *  - bg-muted/50 + rounded-t-xl:与输入卡片顶部融合(卡片无独立描边时也有视觉分界)
 *  - 配套按钮类 INPUT_ATTACHMENT_BAR_BTN_BASE(h-7,28px)严格统一
 */
export const INPUT_ATTACHMENT_BAR_CLASS =
  'flex items-center gap-1 rounded-t-xl bg-muted-soft px-2 py-1'

/** 消息输入框附加状态栏 — 按钮基础类 (h-7 = 28px,2026-08-07 立)
 *  - 高度规整 h-7(28px),与 chip / 状态徽章档一致,小于底部 ai-input-toolbar 的 h-8(32px)
 *  - 视觉层级:顶部附加栏(状态/切换) < 底部工具栏(主操作),h-7 < h-8 自然分层
 *  - gap-1.5 + px-2 + text-xs 自带行高:紧凑可点击,文字图标不偏斜(截断文本不吃 leading-none)
 *  - text-xs 字号下,globals.css 专用 0.7px 偏移规则兜底图标/中文对齐
 *  - 含 disabled 兜底(disabled:cursor-not-allowed disabled:opacity-50)
 *  - 不含颜色态(text-/bg-/hover-):使用方按场景在 cn() 中追加(权限模式有风险色变体,历史/添加用中性色)
 *  - 不含 shrink-0 之外的尺寸约束(部分按钮是纯图标如历史,可补 w-7 形成 28×28 正方形)
 *  - 根治规则(2026-08-07 立):消息输入框附加栏所有 button 必须 import 此常量,禁止各组件独立写 h-*,
 *    杜绝"h-7 / h-9 / py-1 各写各的"导致高度参差再发生。
 */
export const INPUT_ATTACHMENT_BAR_BTN_BASE =
  'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
