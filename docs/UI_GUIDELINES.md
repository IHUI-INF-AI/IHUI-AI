<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# UI 设计规范

> IHUI-AI 前端设计系统:compact 紧凑 + elegant 优雅风格、圆角守门、中文字体垂直对齐、组件库使用规范。强制规则见 [AGENTS.md §4 前端 UI 约束](../AGENTS.md),本文档聚焦设计系统与组件库实操,不重复规则条款。

---

## 1. 总览

IHUI-AI 前端遵循 **compact 紧凑 + elegant 优雅** 风格,通过 `packages/ui`(Web 组件库)+ Tailwind CSS 4 + shadcn/ui 实现设计系统。

- **组件库**:`@ihui/ui-react`(25+ 组件,详见 [packages/ui/src/index.ts](../packages/ui/src/index.ts))
- **样式引擎**:Tailwind CSS 4(`@theme` 序列化 `--color-*` 为 `hsl()`)
- **图标**:lucide-react
- **通知**:sonner toast
- **状态**:`@tanstack/react-query` 5(服务端)+ Zustand(客户端)
- **强制规则**:见 [AGENTS.md §4 前端 UI 约束](../AGENTS.md)

### 设计原则

1. **做减法**:最小化代码,零冗余,复用现有组件和模式
2. **每页 < 250 行**:超长页面拆分组件
3. **compact 紧凑**:信息密度高,间距克制
4. **elegant 优雅**:hover 用 subtle 颜色变化,**不要蓝色发光边框**
5. **复用 `packages/ui`**:Card / Button / Input / Dialog 等基础组件,不重复造轮子
6. **时间用 `Intl.DateTimeFormat`**:不用 moment/dayjs
7. **头像用 initials**:不用默认头像图

---

## 2. 设计原则详解

### 2.1 状态徽章颜色规则

| 状态              | 颜色                     | 场景       |
| ----------------- | ------------------------ | ---------- |
| draft(草稿)       | 灰色(`bg-muted`)         | 未发布内容 |
| published(已发布) | 绿色(`bg-success`)       | 已发布内容 |
| 积分正数          | 绿色(`text-success`)     | 积分增加   |
| 积分负数          | 红色(`text-destructive`) | 积分扣减   |

### 2.2 hover 规则

- 用 subtle 颜色变化(`hover:bg-accent` / `hover:bg-muted`),**不要蓝色发光边框**
- 侧边栏按钮 hover 用同色系 stroke(`--color-sidebar-item-hover-bg`)
- 登录栏 `.login-scope` 内 hover 强制为纯白(凸出 hover 语义),详见 [§7 登录弹窗视觉规范](#7-登录弹窗视觉规范)

### 2.3 时间格式化

```typescript
// 用 Intl.DateTimeFormat,不用 moment/dayjs
const formatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})
formatter.format(new Date()) // 2026/07/22 14:30
```

### 2.4 头像 initials

```typescript
function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
// "李思涵" → "李", "John Doe" → "JD"
```

---

## 3. 圆角守门

**禁止**纯圆形 / 胶囊形状容器。守门脚本:`scripts/check-rounded-full.mjs`(pre-commit 第 11 项,阻塞)。

### 3.1 规范圆角档位

**档位值的唯一真相源是 `packages/design-tokens/src/radius.js` 的 `RADIUS_STEPS`，"哪类元素用哪档"的唯一记录是同文件的 `RADIUS_ROLES`。** 本表是它两节的展开，改档位只改 JS 表、再回头同步本表，不得在本表另立数字。

| Tailwind 类   | 像素值 | 角色键    | 用途                                                                                                                                         |
| ------------- | ------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `rounded-xs`  | 2px    | `tiny`    | 极小元素（标签内角、计数点）                                                                                                                 |
| `rounded-md`  | 6px    | `control` | 小元素（按钮、输入框）——**项目最小控件圆角**（2026-11-26 定档，原 4px `rounded-sm` 档已删除并全部并入本档）                                  |
| `rounded-md`  | 6px    | `chip`    | 中等元素（导航项、chip）                                                                                                                     |
| `rounded-lg`  | 8px    | `card`    | **卡片、下拉、列表项容器**                                                                                                                   |
| `rounded-xl`  | 12px   | `panel`   | 大容器（面板、弹窗）                                                                                                                         |
| `rounded-2xl` | 16px   | `hero`    | 特大容器（主卡片）                                                                                                                           |
| `rounded-md`  | 6px    | `popover` | **轻量浮层**（右键菜单、tooltip、贴锚小菜单）—— 不是 panel：一个 160px 宽的菜单套 12px 会变成卡片；也不同于**下拉列表**（下拉列表按 `card`） |
| `rounded-2xl` | 16px   | `bubble`  | **聊天气泡**（会话流消息盒）—— 与卡片不同类，两端实测同值 16px，并进 `card` 等于把聊天界面重新设计                                           |

> **身份怎么被认出来（2026-09-28 票㉘）**：守门 150 的类别证据按强弱排序，**名字与身份优先于颜色档** ——
> ① 显式取用 `rnRadiusFor.<role>`（最硬，作者已经把类别说出来）；② 元素自身的 JSX 标签名 / 样式键名；
> ③ **容器包含关系**（自称 card 而祖先模态 ⇒ 按 panel，见守门 150 C4）；④ 组件根容器的**组件名**（C5，只认根元素）；
> ⑤ **身份通道**：ARIA `role=`（`menu`/`dialog`/`tooltip`…，ARIA 角色就是元素的身份）、`data-testid`（作者给盒子起的名字）、
> 显式身份标记类 `ui-<role>`（角色名封闭集，给"连名字都没有"的元素留的出口）、以及色档里唯一算身份的 `bg-popover`（浮层类族名）。
> ⑥ 其余颜色档（`bg-card`、`bg-muted`）**只是背景档**，一律进"弱证据待裁"名单，不据此判红 ——
> 按色档批量改档 = 拿 20–70% 判错率的证据重新设计界面；要给一个元素定性，就把它写进代码（命名 / `role=` / `ui-<role>`），
> 让门从此能判。

> 档位表已两次收口：2026-09-27 更正 `rounded` 旧文档值（现 8px，与 `rounded-lg` 同值）；2026-11-26 机主定档删除 4px 档，原 `rounded-sm` / `control→sm` 全部并入 `rounded-md`（6px），此后源码不得再出现 `rounded-sm`。

> **卡片取 `lg`（8px）是 2026-09-27 的定档**，不得在某一端单独改取 `xl`：实测同一张 `UserInfoCard` 小程序 8px、App(RN) 12px 长期并存，而两端都规矩引用 token，圆角单一源守门（77）看不见这一型。跨端同名组件的圆角对账现由守门 128 负责（见其 `RADIUS_FORM_RE` 一条）。

### 3.2 禁止模式

```
rounded-full          ❌
rounded-pill          ❌
border-radius: 9999px ❌
border-radius: 50%    ❌
```

### 3.3 唯一豁免清单

仅限**非容器装饰元素**(不承载主要内容/交互):

| 豁免                                | 场景                       | 检测特征                                                                          |
| ----------------------------------- | -------------------------- | --------------------------------------------------------------------------------- |
| `<img>` / `<Image>` / `AvatarImage` | 头像图片本身               | `<img ... rounded-full`                                                           |
| Switch Thumb                        | Radix Switch 拇指          | `block rounded-full bg-background shadow-lg` / `data-[state=checked]:translate-x` |
| Radio                               | Radix RadioGroup Indicator | `flex h-4 w-4 items-center justify-center rounded-full border border-stroke-default`       |
| `<=14px` 装饰点                     | 纯装饰状态点               | `w-2 h-2` / `h-1.5 w-1.5`                                                         |
| 未读红点底                          | 红点背景                   | `bg-red-500` + `min-w-[16px] h-4`                                                 |
| `animate-spin`                      | 进度环 / LoadingSpinner    | `border` + `animate-spin`                                                         |

> 详见 [GATEKEEPERS.md 第 11 项](./GATEKEEPERS.md)。

### 3.4 投影与裁剪分层(强制)

**投影必须允许溢出容器边界**:承载 `shadow-elevation-*` / `var(--shadow-elevation-*)` 的同一元素不得同时写 `overflow-hidden`(Web)或 `overflow: hidden`(RN/CSS),否则外散阴影会被容器边界硬裁。

- 需要圆角裁剪内容时拆两层:外层只负责尺寸、圆角、边框与投影,不写裁剪;内层与外层同档圆角并写 `overflow-hidden` 裁剪内容。
- 滚动/裁剪容器内叠加悬浮投影时,须为对应档位预留溢出空间(`sm` ≥3px、`md` ≥10px、`lg` ≥20px、`xl` ≥32px),或把悬浮层提升到不裁剪的宿主层。
- **背景模糊必须由裁剪层承载(强制)**:Chromium 对 `backdrop-filter` 的背景采样按**方形边界**建立合成层,与圆角写在同一元素时,四个圆角外侧会露出方形模糊灰块并被容器直边裁切(2026-12-31 李总在左下角工具条截图四角现场指出);按 2026-12-14「液态玻璃零残留、一律纯色」,全部产品面(Web / 共享组件 / 浏览器扩展 / RN / 小程序 / 桌面内嵌页)禁止 `backdrop-blur*` / `backdrop-[...]` / `backdrop-filter` / `<BlurView>` / `expo-blur` 及结构面半透明底(`bg-card/…`、`bg-background/…`、`bg-popover/…`、`bg-shell-panel/…`、`bg-master-*/…`、任意 `bg-[…]/透明度`、`bg-[…]` 方括号色值自身内嵌近实心 alpha(如 `bg-[rgba(0,0,0,0.92)]`、`bg-[#ffffffeb]`、`bg-[color-mix(...)]`)),结构面 CSS 令牌(`--color-card`/`--color-background`/`--color-popover`/`--color-shell-panel`/`--color-sidebar`/`--color-master-*` 及 `--panel`/`--panel-N`/`--surface`/`--surface-N`)定义也不得使用 `transparent` 或任何 alpha 取值(含 `color-mix(... transparent)`、带透明度 `rgba`/`hsla`/`#RGBA`/`#RRGGBBAA`),浮层/提示标签/小按钮/变量底色/封面悬浮贴片不得用任何近实心半透明冒充实底:含 `rgba`/`hsla`/`rgb(var(--x) / …)` 逗号、斜杠或 var 语法、`hwb`/`lab`/`lch`/`oklab`/`oklch`/`color(...)` 现代颜色函数、`#RGBA`/`#RRGGBBAA`、`color-mix(...≥80%, transparent)` 或 `transparent` 占比 ≤20%、`withAlpha/withOpacity/alpha(...)`、JS/JSX 三元表达式、常量对象属性及带 TS 类型标注的常量映射(如 `const HEADER_BG: Record<..., string> = {...}`)、CSS 多层渐变与渐变内嵌颜色,以及 `bg-white/90`、`bg-red-500/95`、`bg-muted/90`、`bg-master-soft/80`、`dark:bg-emerald-700/80` 等任意静态非交互近实心背景类(不再只限中性色;`hover:/focus:/active:` 等交互态与全屏 `fixed/absolute + inset:0` / `overlayClassName` 遮罩除外),以及 Canvas `fillStyle` 矩形表面填充(如打印页码底板 `rgba(...,0.82)`)、通过近实心白色/黑色透明档令牌间接作为背景的写法(如 `bg-[var(--color-black-90)]`、`bg-white-95`、`bg-(--color-white-95)`、`rnCssLight.white98` 用作背景/底色;文字与图标前景色不在此列)、渐变停靠点近实心透明类(如 `from-card/95`、`via-[rgba(0,0,0,0.92)]`、`to-info/80`、`from-white-95`、`via-[var(--color-black-90)]`、`from-(--color-white-90)`;结构面板渐变不得以近实心透明停靠点透底,图表数据条等装饰性渐变须标注“豁免类别”);吸顶/吸底(sticky)元素会盖在滚动内容之上,背景必须用实色(如 `bg-muted`、`bg-card`、`bg-sidebar`),不得使用任何半透明背景类(如 `bg-muted/50`、`bg-cta/5`、`bg-white/[0.06]`);结构语义标签(`section`/`aside`/`nav`/`header`/`footer`/`form`/`dialog`/`article`/`thead`/`tfoot` 等)与共享结构原语(`Card`/`Section`/`TableHeader`/`TableRow` 等)静止态背景一律实色,`bg-muted/40`、`bg-primary/5`、`bg-emerald-500/8`、`bg-white/[0.035]` 等中性或彩色淡底都不允许,仅悬停等交互态、全屏遮罩与标注豁免除外;静态 CSS/HTML 里的 `.card`/`.panel`/`details` 等结构容器同样必须实色,深色大屏、演示者视图与 `deploy/oneclick` 静态页不例外;扫光、光束、图表刻度等装饰性渐变须在声明上方或同行标注“豁免类别”注释;画布悬浮工具条、概览窗、选区栏、提示条统一实色 `bg-card` / `bg-shell-panel` / `bg-background`;任何背景模糊实现(包括原生 Android/iOS/ArkUI/Windows 与自研采样模块)一律禁止,不得再以“拆层承载”当例外。
- 远控台与手机远控域(`apps/web/app/(main)/remote/**`、`apps/web/src/components/remote/**`)静止态背景一律实色,不得用 `bg-white/[0.06]`、`bg-red-500/15`、`dark:bg-amber-500/10` 等低透明度底色冒充实底按钮/输入框/提示条;深色沉浸域的 `Button variant="immersive"` 同样使用实色暗面底 `bg-neutral-900` + 实色悬停 `hover:bg-neutral-800`;`--color-notification-bg` 等状态面令牌也锁实色,三端深色统一为 `#451a03`;`deploy/oneclick` 静态页全部静态 CSS 规则的背景均按结构面判实色,只有 `:hover` 等交互态可用透明叠色。
- 守门:统一判据 `scripts/lib/no-glass-scan.mjs`(扫描面覆盖 Web / 共享组件 / 浏览器扩展 / RN 源码与原生模块 `apps/mobile-rn/modules`(`.kt/.java/.swift/.m/.mm/.h`)与根级 `apps/mobile-rn/App.tsx`、`apps/mobile-rn/global.css`、鸿蒙 `apps/mobile-rn/harmony/*.ets`(含 ArkUI `backgroundBlurStyle`/`backdropBlur` 原生模糊 API) / 小程序 / 桌面 `src-tauri` 内嵌页与 `resources` 脚本、`deploy/oneclick` 静态页;测试 `apps/web/src/app-tests/no-glass-implementation.test.ts` 与 `no-glass-surface-alpha.test.ts`;Web 构建前置硬门 `scripts/check-no-glass.mjs`,接入 `scripts/web-prebuild.mjs`);`scripts/check-shadow-single-source.mjs` 对 Web/RN 同层裁剪判红(Web 存量按 `scripts/data/shadow-clip-baseline.json` 只减不增,新增即红;画布组件存量已清零)。 画布生产组件另由 `scripts/check-canvas-visual-language.mjs` 的 `canvas-backdrop-glass` 判红,禁止 `backdrop-blur*` / `backdrop-filter` 回潮。

---

## 4. 中文字体 + 图标垂直对齐

中文字体(HarmonyOS Sans SC)ascent(≈11px)≠ descent(≈3px)不对称,14px 字号下 ink 几何中心比 line-box 中心低 0.4-0.5px,导致 flex `items-center` 时图标与文字视觉不齐。

### 4.1 根治方案

`apps/web/app/globals.css` 建立 CSS 变量 + 全局规则,自动应用 GPU 位移:

```css
/* globals.css 第 163 行 */
:root {
  --text-vcenter-offset: 0.3px;
}

/* globals.css 第 171 行 — 全局自动应用 */
:where(button, a, [role='button'], [role='menuitem']):has(> svg):has(> span) > span {
  transform: translateY(var(--text-vcenter-offset));
}

/* globals.css 第 179 行 — text-xs (12px) 专用 0.7px */
button.text-xs:has(> svg):has(> span) > span,
a.text-xs:has(> svg):has(> span) > span,
[role='button'].text-xs:has(> svg):has(> span) > span,
[role='menuitem'].text-xs:has(> svg):has(> span) > span {
  transform: translateY(0.7px);
}
```

**触发条件**:父级是 `button` / `a` / `[role='button']` / `[role='menuitem']` 语义元素 + 同时含 `svg` 子节点(图标)+ `span` 子节点(文字)。纯文字按钮(no svg)自动排除。

> **2026-09-24 校正(实测,勿照上面代码块去 grep)**:上面两段是 2026-09-15 立项时的形态。规则本体现在
> `packages/design-tokens/src/styles/tokens.css`(不在 `globals.css`),且已于 2026-08-28 从
> `transform: translateY()` **改为 `translate` 属性**(原因见 tokens.css 内注:Tailwind v4 的 `translate-y-*`
> 编译成独立 `translate` 属性,与 `transform` 同时命中会几何叠加成 0.6px)。因此读 `getComputedStyle` 时
> **必须看 `.translate`** —— 本票复核 `ViewMoreLink` 时先读 `.transform` 得到 `none`,一度误判补偿规则没生效。

### 4.2 实测调优日志

跨 11 个侧边栏 nav 验证(`getBoundingClientRect` + Range 实测):

| 偏移值    | delta     | 结论                    |
| --------- | --------- | ----------------------- |
| 0.5px     | +0.4px    | 过冲,文字略低于图标     |
| 0.4px     | +0.2px    | 可接受                  |
| **0.3px** | **0.0px** | **完美居中,选定** ★     |
| 0.2px     | -0.2px    | 文字略高于图标          |
| 0.0px     | -0.5px    | 自然态,文字明显高于图标 |

### 4.3 配套组件与常量

| 资源                           | 路径                                              | 用途                               |
| ------------------------------ | ------------------------------------------------- | ---------------------------------- |
| `CenteredText` 组件            | `apps/web/src/components/common/CenteredText.tsx` | 非语义元素(div/li)场景显式应用偏移 |
| `NAV_ITEM_BASE_CLASS`          | `apps/web/src/lib/nav-styles.ts`                  | 侧边栏 / 顶栏主导航项基础类        |
| `NAV_CHILD_CLASS`              | `apps/web/src/lib/nav-styles.ts`                  | 展开子项(缩进 5 单位)              |
| `BTN_NEW_CONVERSATION_CLASS`   | `apps/web/src/lib/nav-styles.ts`                  | 通用按钮(新建任务 / 工具栏)        |
| `HEADER_BAR_CLASS`             | `apps/web/src/lib/nav-styles.ts`                  | 顶部标题栏(h-14)                   |
| `MODEL_SELECTOR_TRIGGER_CLASS` | `apps/web/src/lib/nav-styles.ts`                  | 模型选择器下拉触发器               |

**`CenteredText` 用法**:

```tsx
import { CenteredText } from '@/components/common/CenteredText'

// 非语义元素(div/li)场景用 CenteredText 显式应用偏移
;<div className="flex h-9 items-center gap-2">
  <Icon className="h-4 w-4" />
  <CenteredText>我的学习</CenteredText>
</div>
```

> button/a/[role=button]/[role=menuitem] 场景无需手动包组件,全局规则自动应用。

### 4.4 严禁反向微调

```css
/* ❌ 严禁 -mt-px / margin-top: -1px 反向微调 */
/* 实测让 delta 从 0 变 -0.5,反向恶化 */
.nav-item span {
  margin-top: -1px;
}
```

### 4.5 守门

`apps/web/e2e/icon-text-alignment.spec.ts`:5 个 case,阈值 |delta| ≤ 0.15px,跨 6 个关键 nav + 新建任务按钮 + AI panel header + CSS 变量验证。任何漏改 → CI fail。

### 4.6 区段头「更多」入口(三端唯一实现)

用户实拍反馈"查看更多按钮图标跟文字错位"。量产后确认这不是一处疏忽,而是一类写法错误:
**箭头被当成文字写**(字符 `›` / `>`),而且给的字号比它自己的标签还大。

| 端                           | 唯一实现                                                        | 取用形态                                                            |
| ---------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------- |
| RN(mobile-rn + packages/app) | `packages/app/src/components/MoreLink.tsx`(`@ihui/rn-app` 导出) | `<MoreLink label={t('common.more')} onPress={…} colorScheme={…} />` |
| web                          | `apps/web/src/components/common/view-more-link.tsx`             | `<ViewMoreLink label={tc('more')} href={…} />`                      |
| 小程序                       | 复用 `LineIcon name="chevron-right"`(`icons.ts` 已含,零新素材)  | `<SectionHeader … />` 或页面级 flex 行                              |

**三条硬约束**:

1. **禁止用字符 `›` / `»` / `>` 充当箭头图标**。半行距模型下,字形相对自身行盒中心的偏移
   `d = (ascent − descent) / 2 + 墨迹中心`,**与 line-height 无关、与字号无关**。用应用实际字体
   HarmonyOS Sans SC 实测:12px 的「更」d = −1.0px(墨迹偏上),而 `›` 在 14/16/18/20px 档
   d = +1.0 ~ +1.5px(墨迹偏下)—— 两者是**相加**不是相消,所以"标签 12px + 箭头 16/18px"
   的旧写法实测错位 **2.0 ~ 2.5px**。lucide `ChevronRight` 是 24 单位网格的固定几何、
   墨迹天然居中外框中心(d = 0),换掉载体即把"相加"变成"抵消"。
2. **标签与箭头必须同一光学尺寸**(web/RN 12px、小程序 24rpx),并且**必须同一缩放倍率**。
   旧写法箭头带 `allowFontScaling={false}` 而标签允许缩放,用户在系统里调大字号后两者分叉 ——
   换掉字形载体并不消除这一半病因,固定 dp 的 SVG 同样不随字号长。`MoreLink` 现把同一个
   倍率同时喂给 `Text.maxFontSizeMultiplier` 与图标尺寸(clamp 到 1..1.4)。Android 另需
   `includeFontPadding: false`(端内既有 8 处同样写法),否则 `fm.top`/`fm.bottom` 的
   不对称字体留白把行盒撑高,又变回"盒对齐、字不对齐"。
3. **禁止反向微调补丁** —— 承 §4.4。`MyAgents.tsx` 曾带 `teamArrow: { marginBottom: -2 }`,
   数值正是在补第 1 条那个 2px,换机型即失效,已随迁移删除。

**文案**:统一取 `common.more`(zh `更多` / en `More` / ja `もっと見る` / ko `더 보기`),
不得再出现"查看更多 / 查看全部 / 完整榜单"。但 `accessibilityLabel` **刻意保留更长口径**
(如"查看更多模型")—— 可见文案求短,无障碍名称必须脱离上下文也能成立。

### 4.7 中文截断文字禁止 leading-none(强制,2026-12-31 李总定规)

**立因(真实事故)**:侧栏菜单「全部功能 / 我的公司 / AI应用 / 社区」等中文文字顶部被裁成平头。根因不是字体或字号,而是 `leading-none` 把行高压到 `line-height: 1`(小于中文字形自然行盒),同时文字节点带 `truncate`(`overflow: hidden`),浏览器按行盒边界裁剪,中文字形顶部直接被裁掉。只修侧栏一处必然在其他页面回潮,因此升级为全产品面红线。

- **红线**:任何会截断文字的元素自身(含 `truncate` / `overflow-hidden` / `overflow-x-hidden` / `overflow-clip` / `line-clamp-*` / `text-ellipsis` / `ihui-ellipsis`)以及它的祖先,禁止出现 `leading-none`(含 `hover:leading-none` 等变体、类名常量与跨文件共享基类);让 `text-*` / `text-size-*` / `text-label` 等 token 自带行高生效。
- **允许**:固定高度且不含任何截断文字的徽章、图标、纯数字可以使用 `leading-none`;不要把 `leading-none` 挂在包含 `truncate` 子元素的容器/按钮基类上。
- **双保险**:
  - 源码门禁:`scripts/lib/text-glyph-clip-scan.mjs` 为唯一判据(TS AST 判 R1 同元素、R2 祖先继承、R3 类名常量);`scripts/check-text-glyph-clip.mjs` 为 CLI 守门(支持 `HEAD` / `--staged` / `--worktree` / `--rev <tree> --base <rev> --only <paths>` / `--self-test`,退出码 0/1/2,无跳过变量),已接入 `scripts/lib/pre-commit-hook.js`(staged 面 blocking)、`scripts/guardian-runner.mjs`(门 364 全量 + push 364p)、`scripts/web-prebuild.mjs`(Web 构建前置,`--worktree` 面)、`scripts/land-file.mjs`(无条件硬门)与 `scripts/object-space-land.mjs` / `scripts/lib/push-gate-check.mjs`(commit-tree 与推送中继接收端区间复核),全部无跳过变量。
  - CSS 安全网:`apps/web/app/globals.css` 与 `apps/extension/entrypoints/sidepanel/globals.css` 对「截断类 + leading-none」组合直接声明 `line-height: 1.4`(直接声明恒胜祖先继承,保留子级显式 `leading-*`),仅兜底截断文字,不影响固定高度徽章的几何。
  - 回归测试:`apps/web/src/app-tests/text-glyph-clip-guard.test.ts` 直接 import 同一扫描模块扫工作区源码,与构建守门共用判据不复制规则。
- **自检**:`node scripts/check-text-glyph-clip.mjs --self-test`;扫描当前 HEAD:`node scripts/check-text-glyph-clip.mjs`。

---

## 5. 禁止分割线

| 禁止                                 | 替代方案                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `<hr>`                               | 区块间距(`gap-*`/`space-y-*`)或容器背景色对比(`bg-card` vs `bg-background`) |
| `divide-y` / `divide-x`              | 间距分隔(`gap-*`)                                                        |
| 区域容器四边框(圆角+描边+内边距三件套) | 间距 + 区块标题分区;确需断开用单条 `border-t border-stroke-subtle` 分隔线 |

**允许**:

- 区块间距(`gap-*` / `space-y-*`)与区块标题分区
- 容器背景色对比(`bg-card` vs `bg-background`;L2 卡片无描边)
- 确需断开时的单条 `border-t border-stroke-subtle` 分隔线
- 浮层/控件 1px `border-stroke-default`(聚焦 `stroke-focus`、选中 `stroke-selected`)

---

## 6. 禁止渐变遮罩

| 禁止                           | 替代方案       |
| ------------------------------ | -------------- |
| `mask-image`                   | 显式 UI 元素   |
| `-webkit-mask-image`           | "查看更多"按钮 |
| `linear-gradient` 用作边缘淡出 | 计数徽章       |
|                                | 分页           |

---

## 7. 登录弹窗视觉规范

`.login-scope` 作用域(AuthShell 容器)为凸出 hover 语义,把 `--color-muted` 覆写为 `hsl(0 0% 100%)`(亮)/ `hsl(0 0% 22%)`(暗)。这导致作用域内所有 `bg-muted` / `bg-muted/40` 容器在亮色下与 `bg-card` 完全同色,看不出"凹槽"结构。

### 7.1 强制约束

`.login-scope` 内需要呈现"凹槽"语义的容器(TabsList、密码强度条轨道等)**必须用显式 `hsl()` 值,禁止用 `var(--color-muted)`** — 后者会被 `.login-scope` 覆写为白,绕不开继承链。

| 元素              | 选择器                                      | 亮色                      | 暗色                      | 与 bg-card L 差距 |
| ----------------- | ------------------------------------------- | ------------------------- | ------------------------- | ----------------- |
| TabsList 凹槽容器 | `.login-scope [role='tablist']`             | `hsl(0 0% 92%)` `#EBEBEB` | `hsl(0 0% 18%)` `#2E2E2E` | ~8%(对称)         |
| 密码强度条轨道    | `.login-scope [data-slot='strength-track']` | `hsl(0 0% 92%)` `#EBEBEB` | `hsl(0 0% 18%)` `#2E2E2E` | ~8%(对称)         |

**实现位置**:`apps/web/app/globals.css` 第 263-278 行。

**data-slot 锚点**:密码强度条轨道用 `data-slot="strength-track"` 属性(在 `PasswordStrengthIndicator.tsx`),比 class 匹配更稳定。

### 7.2 守门

`apps/web/tests/visual/login-tabs-groove.spec.ts`:2 个 test case(light + dark),断言:

- TabsList 容器亮 `rgb(235, 235, 235)` / 暗 `rgb(46, 46, 46)`
- strength-track 轨道亮 `rgb(235, 235, 235)` / 暗 `rgb(46, 46, 46)`

### 7.3 .login-scope hover 高亮

```css
/* globals.css 第 240 行 */
.login-scope {
  --color-accent: hsl(0 0% 100%); /* 亮色:hover 凸出为纯白 */
  --color-accent-foreground: hsl(0 0% 3.9%);
  --color-muted: hsl(0 0% 100%);
}
.dark .login-scope {
  --color-accent: hsl(0 0% 22%); /* 暗色:hover 提到 22% */
  --color-muted: hsl(0 0% 22%);
}
.login-scope .border-stroke-default:hover {
  border-color: hsl(0 0% 3.9% / 0.2); /* 亮色:hover 边框微微变深 */
}
.dark .login-scope .border-stroke-default:hover {
  border-color: hsl(0 0% 98% / 0.2); /* 暗色:hover 边框微微变浅 */
}
```

**作用域**:AuthShell 弹窗外壳(主站 LoginDialog + `/sso/login` + `/sso/register`)+ LoginPopup。

---

## 8. 圆角容器内 absolute 子元素避让

父容器 `rounded-xl` + `overflow-hidden` 时,贴边子元素**禁止** `h-full`/`w-full`,会撑满到圆角外溢。

### 8.1 替代方案

用 `top-<radius> bottom-<radius>`(纵向)或 `left-<radius> right-<radius>`(横向)替代:

| 父容器圆角          | 替代类(纵向)     | 替代类(横向)     |
| ------------------- | ---------------- | ---------------- |
| `rounded-lg`(8px)   | `top-2 bottom-2` | `left-2 right-2` |
| `rounded-xl`(12px)  | `top-3 bottom-3` | `left-3 right-3` |
| `rounded-2xl`(16px) | `top-4 bottom-4` | `left-4 right-4` |

### 8.2 拖拽手柄

拖拽手柄用**双层 div 结构**(外层命中区 + 内层可见细线),**禁止** `before:` 伪元素方案:

```tsx
// ✅ 双层 div 结构
<div className="absolute left-2 right-2 top-3 bottom-3 cursor-ew-resize">
  <div className="h-full w-0.5 bg-stroke-default mx-auto" />
</div>

// ❌ 禁止 before: 伪元素
// <div className="before:content-[''] before:absolute before:h-full ..." />
```

---

## 9. 输入框规则

- **亮色/暗色**:输入框统一走语义角色 `--color-stroke-default`(亮 `rgba(0, 0, 0, 0.12)` / 暗 `rgba(255, 255, 255, 0.14)`;原 `stroke-field` 已并入)
- **不要其他颜色**

### 9.1 CSS 颜色 token 嵌套守门

**禁止** `hsl(var(--xxx))` / `rgb(var(--xxx))` 嵌套形式。根因:Tailwind v4 `@theme` 把 `--color-*` 序列化为 `hsl()`,外层包裹变成 `hsl(hsl(...))` 非法,被浏览器静默丢弃。

```css
/* ❌ 禁止 */
border-color: hsl(var(--color-stroke-default));
background: rgb(var(--color-muted));

/* ✅ 正确 */
border-color: var(--color-stroke-default);
/* 需要透明度用 color-mix */
background: color-mix(in srgb, var(--color-muted) 60%, transparent);
```

**守门**:`scripts/check-input-border-var.mjs`(pre-commit 第 17 项,阻塞)。

---

## 10. 禁止原生 title tooltip

用 `packages/ui` 的 `<Tooltip>` 替代 HTML `title` 属性(浏览器原生样式与项目 `<Tooltip>` 不一致)。

```tsx
// ❌ 禁止
<Button title="点击保存">保存</Button>
<td title="详细说明">...</td>

// ✅ 正确
<Tooltip>
  <TooltipTrigger asChild>
    <Button>保存</Button>
  </TooltipTrigger>
  <TooltipContent>点击保存</TooltipContent>
</Tooltip>
```

**豁免**:

- `<Modal>` / `<Alert>` / `<StatCard>` 等组件自带 `title` prop
- `<Button asChild title="...">`(透传)
- `<iframe title="...">`(a11y 必需)

**守门**:`scripts/check-native-title-tooltip.mjs`(pre-commit 第 18 项,阻塞)。

---

## 11. Tailwind class 冲突

防止 className 模板字面量 BASE/BRANCH 出现多套 size 类,后值覆盖前值导致 UI 实际渲染与设计意图脱节。

```tsx
// ❌ 冲突:h-4/h-2 + w-1.5/w-2,后值覆盖前值
<div className={`h-4 w-1.5 ${active ? '' : 'h-2 w-2'}`} />

// ✅ 正确:用 cn() 合并
<div className={cn('h-4 w-1.5', !active && 'h-2 w-2')} />
```

**豁免**:行内/上方一行 `// tailwind-class-conflict-allow` / 纯三元 / 纯字符串 / `cn()` 调用。

**守门**:`scripts/check-tailwind-class-conflict.mjs`(pre-commit 第 20 项,阻塞)。

---

## 12. 组件库使用

### 12.1 @ihui/ui-react 组件清单

`packages/ui/src/index.ts` 导出 25+ 组件:

| 分类 | 组件                                                                  |
| ---- | --------------------------------------------------------------------- |
| 基础 | Button、Input、Label、Checkbox、Switch                                |
| 容器 | Card(+ Header/Title/Description/Content/Footer)、Dialog、Sheet        |
| 导航 | Sidebar(+ SidebarItem/SidebarGroup)、Tabs、TreeSelect                 |
| 数据 | Table(+ Header/Body/Footer/Head/Row/Cell)、DataTable、Badge、VipBadge |
| 反馈 | Tooltip、Collapsible、CodeBlock、LogViewer                            |
| 其他 | Select、Upload、ThemeLogo、Resizable、WebViewFrame、WorkPanel         |

### 12.2 使用示例

```tsx
import { Button, Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'

export function UserCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>用户信息</CardTitle>
      </CardHeader>
      <CardContent>
        <Button variant="default">编辑</Button>
      </CardContent>
    </Card>
  )
}
```

---

## 13. 新增页面 / 组件 checklist

新增页面或组件前,逐项确认:

- [ ] 页面 < 250 行,超长拆分组件
- [ ] 复用 `@ihui/ui-react` 组件,不重复造轮子
- [ ] 圆角用规范档位(§3),无 `rounded-full`/`9999px`/`50%`
- [ ] 中文字体 + 图标同行布局自动应用 `--text-vcenter-offset`(§4),非语义元素用 `<CenteredText>`
- [ ] 无 `<hr>` / `divide-y` / `divide-x` / 单边 border 当分割线(§5)
- [ ] 无 `mask-image` / `linear-gradient` 渐变遮罩(§6)
- [ ] 圆角容器内 absolute 子元素用 `top-<radius> bottom-<radius>` 避让(§8)
- [ ] 输入框描边用 `var(--color-stroke-default)`,无 `hsl(var(--xxx))` 嵌套(§9)
- [ ] hover 用 subtle 颜色变化,无蓝色发光边框(§2.2)
- [ ] 用 `<Tooltip>` 替代原生 `title`(§10)
- [ ] className 模板字面量用 `cn()` 合并,无 BASE/BRANCH size 冲突(§11)
- [ ] 状态徽章:draft 灰 / published 绿,积分正绿负红(§2.1)
- [ ] 时间用 `Intl.DateTimeFormat`,头像用 initials(§2.3 / §2.4)
- [ ] i18n key 已添加(见 [I18N.md §7](./I18N.md))
- [ ] 涉及 CSS 改动附 `Verified-DOM:` trailer(见 [AGENTS.md §17](../AGENTS.md))

## 7. 主题皮肤(换肤)边界

皮肤(customTheme 色板,如「芭比粉」)只在 `apps/web/app/globals.css` 的
`html[data-custom-theme='true']` 与 `html.dark[data-custom-theme='true']` 两段里映射;
新增任何 `--color-*` 容器/描边角色时,必须同时回答"是否随皮肤":

| 族         | 变量                                                                                                                                                              | 随皮肤        |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 基础面     | background / foreground / card / popover / muted / secondary / accent / sidebar 族 / shell-panel / chrome / screen-canvas / surface-light / glass-bg / muted-soft | ✅            |
| 品牌主色   | primary / primary-foreground / brand-accent-deep / cta / cta-foreground / link / link-bg / selection / selection-foreground                                       | ✅            |
| 描边       | 随肤:stroke-subtle/default/strong/selected;全局固定:stroke-inverse/focus/danger(2026-12-18 三层模型 17→7,原 warning/success/info/brand-ai 与 *-soft 淡边档已删,状态容器改浅底色 + 图标/文字色) | 部分          |
| 容器底     | streamed-container-bg(+hover) / float-indicator-bg / tag-inactive-bg / pinned-tag-bg / track-active-bg                                                            | ✅            |
| 文字       | text-medium / text-tertiary / muted-foreground                                                                                                                    | ✅            |
| 语义       | success / warning / danger / destructive / info 全族                                                                                                              | ❌ 语义恒定   |
| 装饰       | gold / vip / rank-* / brand / brand-* / gradient-* / ai-input-glow-* / model-type-*                                                                               | ❌ 品牌资产   |
| 遮罩/提示  | scrim / scrim-foreground / notification-bg / warm-bg / toast-*                                                                                                    | ❌ 对比度优先 |
| 结构透明度 | black-* / white-* 阶 / stroke-inverse / surface-dark 深面                                                                                                         | ❌ 叠层 alpha |

- **高对比 > 皮肤**:`html[data-high-contrast]` 两块必须排在皮肤段**之后**(同特异度后写者胜,
  顺序即优先级,勿上移);皮肤用户开高对比时描边回中性高对比阶梯。
- **固定亮档**:粉色皮肤 `applySkinChoice('pink')` 固定 `light`,不跟随系统深色
  (深色粉板观感发灰黑,用户已否决;需要暗色请增设独立皮肤,不要改跟随语义)。
- **新增角色三选一**:接进皮肤映射 / 本表"不随"并写理由 / 行内 `skin-surface-exempt: <原因>`。

---

## 14. 官网营销页视觉语言(强制,2026-12-21 李总定规)

适用范围:`apps/web/src/components/marketing/**`、`apps/web/app/(marketing)/**`、`apps/web/app/en/**`、`apps/web/app/(main)/en/**` 与企业官网落地页 `apps/web/app/(main)/enterprise/**` 全部 `.ts/.tsx/.js/.jsx/.css/.scss`。

- **只用语义令牌与品牌黑白语言**:`bg-card`、`text-foreground`、`text-muted-foreground`、`bg-secondary`、`bg-muted`、`border-line-*`、`bg-primary`/`text-primary-foreground`、语义状态色;允许中性/语义渐变(如 `from-card/70 via-transparent to-transparent`)与中性灰阶点阵/蒙版(`#000`/`#fff` 或 `var(--color-line-*)`)。
- **禁止自创彩色视觉**:① Tailwind 名色调色板(violet/indigo/fuchsia/emerald/blue/amber 等 `50/x00/950` 或无档位,含 `/opacity`、侧边变体与状态/暗色变体);② 任意色值类(`bg-[#7c3aed]`、`from-[rgb(...)]`、`bg-[linear-gradient(...)]`、`bg-[purple]`、彩色 `shadow-[...]`);③ 硬编码颜色(CSS/TSX/SVG 里的非中性 `#hex`、`rgb()/hsl()/oklch()`、CSS 颜色名、彩色内联渐变);④ `blur-2xl/3xl/4xl`、大尺寸 `blur-[≥24px]`、CSS `filter: blur(≥24px)` 极光光晕;⑤ 渐变文字(`bg-clip-text` + `text-transparent`)。中性灰阶 `#000/#fff` 蒙版/阴影、`var(--color-*)` 与语义令牌放行。
- **高级感来自版式、间距、层次与黑白对比**,不是加色、发光或渐变;卡片/标签沿用 `Card`、`rounded-*` 规范档位与既有 hover 反黑模式。
- **流程**:"继续优化美化"不等于自由创作授权;视觉风格方向改变前必须先向李总说明方案并获明确同意,改完用真实页面截图请李总确认。既有历史彩色装饰不顺手重写,存量只减不增。
- **守门(四道独立通道,无放行开关)**:`scripts/check-marketing-visual-language.mjs --staged` 已接入 `scripts/lib/pre-commit-hook.js` 与 `scripts/land-file.mjs`(`--no-guard` 也绕不过);`scripts/object-space-land.mjs` 在造树阶段直调 `--rev --base --only --root`;推送中继 `scripts/lib/push-gate-check.mjs` 在服务端 pre-receive 按 `oldrev..newrev` 复核,`--no-verify` 跳不过;全局 `pushInsteadOf` 同时覆盖 https/http/SSH 地址,直连远端 URL 也会被改写进中继。HEAD 全量基线 `scripts/data/marketing-visual-language-baseline.json`,存量下降后跑 `node scripts/check-marketing-visual-language.mjs --update-baseline` 缩表。规则变更须李总书面确认后,同步改脚本与本文档。

---

## 14.1 无限画布 / AI 面板总览预览视觉语言(强制,2026-12-29 李总定规)

立因:画布视觉重做中,AI 面板总览预览占位把原来的紫色示意块统一改成 `bg-foreground` / `text-foreground` / `bg-muted-foreground` 的纯黑填充,节点卡片里出现刺眼黑横条、黑实心圆和黑块。李总当场否决:「都有全局 token 为啥还要自己瞎搞?没规范吗?没记忆吗?」全局 token 不是装饰配色建议,是语义边界;`foreground` / `primary` 不是画示意图的颜料。

- **适用范围**:`apps/web/src/components/canvas/` 下全部生产 `.ts/.tsx`(排除 `__tests__`、`*.test.*` 以及自身是多色插画资产的 `canvas-ai-cursor.tsx`)、`apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx`、`apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx` 的 `toneHex` 传参;小程序画布复用 RN 画布屏,同受约束。新增画布工具栏、属性面板、侧栏、节点卡片、总览/骨架/缩略图组件一律适用;画布组件不得使用 Tailwind 彩色名调色板(如 `bg-sky-500`、`text-amber-600`),也不得硬编码彩色 `#hex` / `rgb()` / `hsl()`,统一改用全局语义令牌(如 `text-warning-text`、`bg-info`、`bg-success`、`bg-destructive`)或全局 CSS 变量(`var(--chart-*)`),中性灰 `rgba` 遮罩除外;零引用旧配色表直接删除,不得保留第二套调色板。
- **token 语义红线**:`foreground`、`primary` 及其派生的纯黑/纯主色只允许用于正文、主图标、主按钮、选中/聚焦态和真实数据强调;禁止用它们做装饰占位的大面积填充、粗横线、实心圆、色块或黑描边。不要因为「黑白墨色」就把紫色换纯黑——这是把一种违规配色换成另一种违规配色。
- **画布底色与工作区同源**:无限画布工作台外框(`data-testid="ai-panel-infinite-canvas"`)与画布视口(`data-testid="infinite-canvas"`)的底色必须与工作区底卡(`[data-workspace-card]`)使用同一枚全局语义令牌 `bg-shell-panel`;禁止改用 `bg-card` / `bg-background` / `bg-master-canvas` / `bg-muted-soft`、带透明度或任意色值等第二套画布底色,也不得用内联 `backgroundColor` 覆盖。工作区底卡令牌如调整,画布必须同步并更新守门测试。
- **右下角概览图单源且默认隐藏悬浮(2026-12-30 李总定规,同日按极简专业工具风重做)**:无限画布右下角概览图唯一实现在 `apps/web/src/components/canvas/canvas-minimap.tsx`,必须复用 `@xyflow/react` 的 `MiniMap`(不得另写第二套缩略实现)。默认不显示卡片,只在右下角留一个很淡的小圆点(`canvas-minimap-trigger`,对比度约 `muted-foreground/25`);鼠标进入约 88px 热区或键盘聚焦时淡入无标题栏的实色悬浮小窗(`canvas-minimap-panel`,约 138×90、`bg-card` + `shadow-elevation-md`,禁止 `backdrop-blur`),移开后延迟约 150ms 自动收起;点击小圆点可固定/取消固定,`Esc` 可关闭,触屏与键盘同样可用。旧版常驻「概览」卡片与最小化/展开按钮(`canvas-minimap-collapse` / `canvas-minimap-expand`)及本地折叠记忆已退役,不得回潮。缩略节点只用 `var(--color-line-container-strong)` / `var(--color-muted-foreground)` 中性灰弱对比令牌(未选中节点可用 `color-mix` 取 `muted-foreground` 低透明度,选中节点用全浓度 `muted-foreground`)且不得把节点矩形铺满成密集灰块:必须通过 `nodeComponent`(单源 `CanvasMinimapMarker`)把每个节点轮廓居中收缩成约 34% 直径的细小圆点(选中略大加深),当前视口只用细中性灰描边、不做整块灰蒙层,禁止用 `foreground` / `primary` 填充;工作台只渲染 `<CanvasMinimap />`,禁止回退成裸 `<MiniMap>`。RN/小程序画布屏本身没有概览图组件,本项为 Web 桌面画布专属。
- **极简专业工具风画布界面(2026-12-30 李总确认,参照 Figma / FigJam)**:① 外层面板不再叠双层卡片框与重阴影,工作台外框与视口只用工作区同源 `bg-shell-panel` + 一道轻边界;② 顶部栏只留侧栏开关、标题、同步状态、更多菜单与保存(保存只在有改动/出错时点亮),撤销重做/缩放/适配下沉到画布左下角悬浮工具条(`canvas-view-dock.tsx`,圆角用 `rounded-lg`,唯一实现不得重复造第二套),自动排版与导入 AI 面板收进「更多」菜单;③ 节点卡片减重:卡头 36px、标题单行、分组文字只在放大到 175% 后出现、图标去掉硬边框、选中为细线 + 轻阴影、统一内边距;低倍率(<40%)总览不得整张铺灰,必须显示轻量内容缩略预览:AI 面板节点复用 `CanvasAiPanelPreview`(铺满模式 `framed={false}`)展示内容骨架,其他节点用中性灰类型图标 + 骨架线,卡片表面保持 `bg-card` 与浅描边、不渲染标题文字;④ 连线平时为中性灰细线、无发光、小箭头,悬停/选中加深加粗,仅 AI 执行中保留源→目标语义渐变与流动虚点,连线使用非缩放描边(`non-scaling-stroke`)保证低倍率下仍清晰可辨;⑤ 点阵更淡更疏,只做空间参照;AI 活动/错误提示放顶部(左上或顶部居中),底部只留视图工具条与右下角概览点;空画布只留一行浅色引导;⑥ 只保留有意义动效(缩放/适配约 160ms 平滑、概览窗淡入淡出、节点边框阴影),必须适配 `prefers-reduced-motion`;新画布默认舒适比例,老画布保留上次视野,不得强行重置已保存视口。
- **占位预览唯一灰阶档**:轨道、条形、气泡、节点、进度条、图表柱等装饰示意,统一使用中性灰弱对比语义令牌:`bg-muted`、`bg-muted-soft`、`bg-muted-foreground/15~55`、`text-muted-foreground/...`、`border-line-divider`、`text-muted-foreground`;禁止全浓度 `bg-muted-foreground` / `text-muted-foreground` 做填充,禁止硬编码 `#hex` / `rgb()` / `hsl()` 和 Tailwind 彩色名色调色板。
- **RN 预览单源**:`CanvasNodeCard` 传给 `CanvasNodePreview` 的 `toneHex` 只能传中性文字令牌 `tk.text.tertiary`,禁止传 `tk.text.primary` 或 `tk.text.secondary` 把整张预览刷黑;节点图标底座的品牌黑白块属于控件语义,不在此限,但节点普通描边仍走 `line.*` 中性令牌。
- **普通描边与选中态分开**:节点卡片静息描边继续用 `--color-line-container` / `--color-line-divider` 浅灰令牌;黑色聚焦环 `--color-line-focus` 只允许真实键盘/选中状态使用,不得当作装饰描边铺到所有卡片上。
- **动手前先读**:任何画布视觉/样式/预览相关任务,动代码前必须先读本节与 `packages/design-tokens` / `globals.css` 中现有语义令牌,先查是否有可复用组件或预览形态,禁止自创色值和第二套占位实现;改完必须用真实页面截图请李总确认,截图前专门检查有无纯黑占位块、黑横线和重描边。
- **守门**:`scripts/check-canvas-visual-language.mjs` 是全链路硬门(无放行变量):pre-commit、`land-file.mjs`、`object-space-land.mjs` 造树预检与推送中继 pre-receive(`checkCanvasRange`)均拦截,即使 `--no-verify` 或 commit-tree 绕开本地钩子也会在推送接收端按新增行复核被拒;支持 `--all` 全检工作树中 Web 画布全部生产组件与 RN 画布、`--self-test` 纯函数自检。除预览占位规则外,画布任意生产组件出现 Tailwind 彩色名调色板即判红;另在 Web 画布预览测试中钉住源码不得出现 `bg-foreground` / `text-foreground` / 全浓度 `bg-muted-foreground` 等回潮标记。无限画布工作台外框与画布视口底色由守门逐元素核对,只允许唯一 `bg-shell-panel`,出现其它背景类或内联背景色即判红;右下角概览图由守门校验工作台只渲染 `CanvasMinimap`、组件内复用 `MiniMap` 并保留淡色触发点/悬浮小窗/悬停热区/延迟收起/展开状态标记(`data-minimap-state`、`aria-expanded`),缩略节点出现 `foreground`/`primary` 变量填充即判红,且必须保留 `CanvasMinimapMarker` 小标记点实现不得回退成铺满节点的灰块。违反即阻断提交,不得以「黑白墨色」「统一风格」为理由绕过。

---

## 14.2 界面交付必须展示真实样式截图(强制,2027-01-02 李总定规)

立因:李总反馈「在哪显示呢 不给我看呢咋」「你能不能记住 写成规范 必须给我看到真实样式」。界面改动只报代码路径、组件名、testid 或口头描述不算交付,必须让李总亲眼看到实际渲染样式和它在程序里的具体位置。

- **交付硬要求**:每次 UI 改动、样式调整,或新增展示块/卡片/按钮/面板/入口,交付回复必须直接包含真实样式截图,并说明具体位置(例如「设置 → 外观 → 左上第一张卡片『网络加速 · 8K』→ 运行态状态行下方的『实时最快网速』行」);禁止只写文件名、组件名、testid、行号或文字描述,禁止以「已提交/已推送」代替截图。
- **截图来源优先级**:① 已包含改动的真实桌面端/真机/浏览器页面截图(真实数据、真实交互);② 生产客户端尚未更新、或当前构建受无关错误阻塞时,允许用当前代码里的真实组件 + 项目真实样式(`globals.css`、`@ihui/ui-react`、设计令牌)在真实浏览器中渲染截图;此类截图必须明确标注「样式预览」,截图中的数字/节点名/时间为示例读数时同样必须说明,不得冒充生产客户端实时数据。
- **禁止事项**:手绘示意图、自画模拟图、结构草图、旧版本截图、只截代码/控制台/日志;不得因赶进度或编译失败跳过截图只给文字说明。
- **发版后补真机**:样式预览交付后,含该改动的新版本安装包上线,仍须补一张真实桌面端截图请李总确认最终效果;样式预览只解决「改完立刻能看真实组件样式」,不替代最终真机验收。
- **与验收资产规则的关系**:本条适用于所有 UI 交付回复(不只 docs/acceptance 报告);截图落盘遵守 `scripts/check-acceptance-assets.mjs` 的真实截图要求,样式预览须在文件名或配套说明中标注 preview,不得伪装成生产页面实拍。

---

---

## 15. 「工作区」区域定义(术语定死,2026-12-27 李总确认)

全项目(含用户与 AI 对话)说「工作区」,只指**顶部标签栏下方、AI 面板右侧、独立背景色(`bg-shell-panel`)的圆角内容容器**——不含顶部标签栏那一行,也不是 AI 面板。

- **唯一实现**:`apps/web/src/components/layout/MainShell.tsx` 的工作区卡片 = `[data-workspace-card]`(同节点 `role="region"` + `aria-label="工作区"`)。营销路由复用同一卡片标记:`apps/web/app/(marketing)/layout.tsx` 的 `data-workspace-card`。
- **边界**:左 = AI 面板右缘(6px 间隔);上 = GlobalTopBar/TagsView 标签栏下方;右、下 = 距窗口边各 8px(`pr-2 pb-2`);内部唯一滚动容器 = `<main id="main">`。
- **封闭画框(2026-12-27)**:卡片同时挂 `isolate` + `[transform:translateZ(0)]`——建立独立层叠上下文,并成为内部 `position: fixed` 的包含块:页面/预览里的 fixed 浮层(分页圆点、弹层、浮窗)一律以卡片为参照,不再按整窗定位而漂出工作区;`z-index` 也只在卡片内比较,压不到卡片外的 AI 面板/标签栏。营销路由卡片同步具备。
- **易混点(都不是工作区)**:① 左侧「AI 面板」(黑色竖栏,`data-testid="ai-panel-root"`);② AI 面板顶部「项目文件夹」选择器(2027-01-02 对标 Qoder/Trae 重做:未绑定时按钮显示「选择项目文件夹」,已绑定时显示「项目文件夹」;`emptyWorkspace`/`addWorkspace`/`clearWorkspace` 词条对应「未选择工作目录 / 选择项目文件夹 / 清空当前工作目录」,指本机文件夹绑定,另一概念)。
- **开发约定**:布局 / 预览 / 文件 / 漂移 / 层级类需求里说「工作区」一律指本容器;DOM 选择器统一用 `[data-workspace-card]`(已有消费方:`file-viewer-dialog.tsx`、`topbar-workarea-align.spec.ts` 等);新增页面内容必须挂在 `<main id="main">` 内,不得绕开卡片另起容器,或让浮层盖住 AI 面板/标签栏。
- **防回退锁**:`apps/web/src/components/layout/__tests__/workspace-region-contract.test.ts` 钉死 `[data-workspace-card]` 唯一且带 `role="region"` + `aria-label="工作区"`,并钉住本节词条。
- **卡内 `fixed` 浮层写法(2026-12-28 根治清单,开发必看)**:卡片封闭画框后,卡内 `position: fixed` 的包含块是卡片、层级只在卡内比较——
  - 坐标/尺寸一律按卡片算:禁止把鼠标视口坐标 `clientX/clientY` 直接当局部坐标,禁止再叠 `left: var(--work-area-left)` 等视口偏移(盈亏剧场模式已因此回移被裁);
  - 右键菜单类浮层统一用 `apps/web/src/lib/workspace-fixed-layer.ts` 的 `clampWorkspaceFixedPos(x, y, 宽, 高)`(IDE 文件/文件树/变更列表/编辑器标签/终端五处已接);
  - 画布点击换算(内嵌 CDP 浏览器)统一用 `apps/web/src/lib/browser-canvas-coords.ts` 的 `clientToBrowserDeviceCoords`(先减画布左上角,再按画布内部分辨率与 `object-cover` 裁剪换算);
  - 需要覆盖整窗的浮层一律 portal 到 `document.body`(Radix 弹窗/图表预览/Office 批注气泡/PortalPanel/PPT 放映/聊天侧右键菜单等);留在卡内的弹层用 `absolute inset-0` 或按卡片收敛(如模板弹窗 `min(720px, calc(100% - 32px))`、图片查看器 `max-w-[min(90vw,100%)] max-h-[min(90vh,100%)]`);
  - 卡内提示条统一用 `FloatingBanner` 的 `anchor="workspace"`(`left:0 + right:0` 在卡片内居中);卡片内不得吃 `--topbar-tags-right`/`--work-area-left` 等视口 left 变量——否则右移一个卡片原点被裁(草稿预览条已按此修,契约锁⑭);
  - 远程控制页的体检面板(`RemoteTuneupPanel`)/常用命令面板(`RemoteCommandsPanel`)属工作区浮层:统一用 `apps/web/src/lib/workspace-fixed-layer.ts` 的 `workspacePortalHost()` portal 进 `[data-workspace-card]`,遮罩 `z-sticky`、面板 `z-overlay`,宽度上限 `max-w-[calc(100%-3rem)]` 按卡片收敛,不再挂 `document.body` 写 `z-40/z-50` + 视口高度(契约锁⑯);
  - 多栏工作台(如设计页 220 / 280 / 画布 / 280 四栏)的固定栏必须可收缩(`flex: 0 1 …` + `minWidth` 下限),行容器 `overflowX: auto` 兜底——1280 视口下工作区仅 806px 宽,固定四栏会把画布挤到 16px、右栏超出 42px 把 `main` 撑出横向滚动(契约锁⑮);
  - 远程控制旋转兜底态:根节点尺寸按卡片高/宽互换(`rotateBox`),触控与本地光标反解按卡片原点、root 未旋转高=卡片宽换算;
  - 层级:卡内普通浮层 ≤ `z-sticky`(990);工作区文件预览 = `z-overlay`(1000, `absolute inset-0` 且 portal 进卡片);站内弹窗 `z-modal`(2000)只在卡内;全局层(通知/强更/AI 光标)挂 body;
  - 停靠浏览器/内容区加载罩几何与卡片同参:`ml-[var(--topbar-content-left)] mr-2 mb-2` + `rounded-xl`;
  - 卡片里的长无空格字符串(路径/函数签名/探针证据等)必须能断行:文本容器加 `[overflow-wrap:anywhere]`(配合 `min-w-0`),否则 min-content 超过卡片宽会把 `<main id="main">` 撑出横向滚动(`/rea-capabilities` 的 `measured`/`probe` 曾把 806 卡片撑到 1036,已修,契约锁⑰);
  - 同一节点的 `className` 里 `fixed` 与 `relative` 互斥(构建 CSS 中 `.relative` 在 `.fixed` 之后输出,两个都写计算结果成了 `position: relative`):弹层要固定在卡片上就只写 `fixed`——`/feature-center/documents` 的 Markdown 预览弹层曾因尾部多写一个 `relative` 退回文档流(契约锁⑱);
  - **模态弹层默认入卡(2026-12-28 立)**:`MainShell` 与营销布局都包了 `WorkspacePortalScope`(`@ihui/ui-react` 的 `packages/ui-react/src/lib/workspace-portal.tsx`),`Dialog/Drawer/Sheet/SearchInput` 在作用域内默认把 Portal 挂进 `[data-workspace-card]`——按卡片居中、层级封在卡内,不再挂 `document.body` 按整窗定位盖住 AI 面板/标签栏;显式 `portalContainer` 优先(文件预览);登录/更新/通知等全局弹层在作用域外仍挂 `document.body`;`Select/DropdownMenu/Tooltip` 等 popper 仍挂 body(跟随触发点定位,不能塞进 transform 卡片)。新增模态弹层一律复用这四个共享组件,不要在页面里手写 `createPortal(..., document.body)` 的对话框;契约锁⑲;
  - **popper 浮层不搬出 body 但边界收敛到卡片(2026-12-28 立)**:`Select/DropdownMenu/Tooltip` 挂在 `body` 才能保持视口坐标(fixed 浮层塞进 `transform:translateZ(0)` 卡片会整体偏一个卡片原点);但它们现在通过 `useWorkspacePopperBoundary()` 把 Radix 的 `collisionBoundary` 设为工作区卡片(或局部 popper 边界作用域),靠近卡片右/下缘时自动翻转/内收,不会探出工作区盖住 AI 面板/标签栏。新增 popper 类浮层复用这三个共享组件即可继承该约束;统一浮层 `PortalPanel`(IDE 菜单/表单 Select 等)同样通过 `useWorkspacePopperBoundary()` 把边界矩形传给 `computePortalPanelCoords` 作为碰撞边界,靠边界边翻转/内收;契约锁⑳/㉔;
  - **工作区自建 portal 一律进卡或按卡片边界约束(2026-12-28 补)**:共享自动提示层 `AutoTooltipLayer`(原生 title 兜底)按 `[data-workspace-card]` 矩形翻转/clamp 并限宽;大师智能体编辑抽屉、移动端总管记忆/偏好弹层、幻灯片放映、交易大屏展开态通过 `useWorkspacePortalContainer()` 挂进工作区卡片(作用域外才回退 body);资讯批注选区工具条用 `workspacePortalHost()` 挂进卡片、坐标转卡内并走 `z-overlay`;内置浏览器右键菜单现按画布容器自身矩形 clamp 并挂 `body` 保持视口坐标;`PortalPanel` 额外输出 `maxWidth` 并显式 `pointer-events:auto`,固定宽面板在窄卡下不溢出且弹窗打开时仍可点;禁止在工作区页面再手写 `createPortal(..., document.body)`;契约锁㉑;
  - **命令式/根部宿主弹层按触发来源入卡(2026-12-28 补)**:`ConfirmServiceHost`(123 处工作区删除/停用确认)与 `PaidConsentDialogHost` 挂在 `app/layout` 根部,拿不到 `WorkspacePortalScope`;现在交互监听统一在 `workspace-fixed-layer.ts` 的 `workspaceHostFromLastInteraction()` 捕获最近交互所在 `[data-workspace-card]`,通过 `ConfirmDialog`/`Modal`/`DialogContent` 的 `portalContainer` 透传进卡片;从顶栏/侧栏/AI 面板触发仍回退整窗。挂 body 的共享 popper 内容(下拉/选择/提示/`PortalPanel`)带 `data-workspace-origin`,点击其中删除项仍正确归属工作区。新增任何挂在 app 根部但由工作区触发的弹层,必须复用该 helper 并通过 `portalContainer` 显式传宿主;`(main)` 布局里的全局快捷检索 `GlobalSearchPalette` 挂在 `MainShell` 之外,现经 `createPortal(overlay, workspacePortalHost())` 入卡,遮罩不再盖住 AI 面板;契约锁㉒;
  - **抽屉/侧边栏/popper 按包含块宽度收口(2026-12-28 补)**:共享 `Drawer`/`Sheet` 左右侧宽度从 `w-[90vw]` 改为 `w-[90%]`(工作区卡片内=卡片宽,卡外=视口宽)并加 `max-w-full` 兜住调用方固定像素宽度(如 `Drawer width="24rem"`);`CategoryShell` 移动端 `sheetContent` 同步改 `w-[90%] max-w-full`;`Tooltip/Select/DropdownMenu` 在工作区作用域内按 `workspaceContainer.clientWidth - 16` 设置 `maxWidth`,窄卡片下不会出现宽气泡/菜单探出卡片;管理端页签下拉移除越级的 `z-[2200]` 回到 `z-popover` 令牌;内置浏览器面板在 `MainShell` 外,新增 `WorkspacePopperBoundaryScope` 以面板根节点作为停靠/悬浮/全屏三态各自的 popper 边界(`Tooltip/Select/DropdownMenu/PortalPanel` 读取 `useWorkspacePopperBoundary()`),面板内提示气泡/菜单不会按整窗漂到 AI 面板或工作区外;契约锁㉓/㉔;
  - **工作区弹层按宿主卡片自动内缩(2026-12-28 补)**:共享 `DialogContent` 在工作区宿主(卡片或显式 `portalContainer` 传入的卡片)内挂载后实测自身尺寸与宿主矩形,超出时只对溢出轴加内联上限(宽/高均为宿主尺寸减 24px),高度溢出且原 `overflow-y` 为 `visible` 时补 `overflow-y:auto`;未超出的弹层保持调用方原档位与响应式类不变,不被撑宽;全局弹层(宿主 body)不生效。解决卡片较窄/较矮时 `max-w-2xl/3xl/4xl/5xl`、`max-h-[90vh]` 弹窗被卡片 `overflow-hidden` 裁掉关闭按钮与边框的问题;契约锁㉕;
- **提示条/Modal full 档层级与宽度收口(2026-12-28 补)**:`FloatingBanner` 去掉越级 `z-[9999]`,视口锚定用 `z-notification` 令牌、工作区卡内锚定(`anchor="workspace"`)用 `z-sticky` 令牌,不再压住工作区弹窗;`Modal` 的 `full` 档由 `max-w-[90vw]` 改为 `max-w-[90%]`(卡内=卡片宽 90%,卡外=视口宽 90%);契约锁㉖;
- **工作区模态抬升卡片层叠上下文(2026-12-28 补)**:内置浏览器停靠面板是 `MainShell` 的兄弟节点且 `z-[1000]`,工作区弹层入卡后被卡片层叠上下文封住,会被停靠面板整体压住;`Dialog/Drawer/Sheet/SearchInput` 入卡时输出 `data-workspace-modal`,全局快捷检索遮罩同样标记,`globals.css` 用 `[data-workspace-card]:has([data-workspace-modal]) { z-index: 1001 }` 在模态打开期间把卡片临时抬到停靠面板之上(仍低于全局 `z-modal 2000`/`z-notification 9999`),同时用 `[data-workspace-card]:has(.fixed.z-modal)` 覆盖页面自建的 47 处固定定位模态,关闭即自动回落;契约锁㉗;
- **工作区滚动容器封住横向漂移(2026-12-28 补)**:`main#main` 原先只写 `overflow-y-auto`,按 CSS 规则 `overflow-x` 会被计算为 `auto`,任意超宽元素都能让整张工作区页面左右滑动或被裁;现显式加 `overflow-x-hidden` 强制封住横向溢出,宽表格/代码块必须由各页面自己包 `overflow-x-auto` 内层滚动,禁止撑宽整个工作区;契约锁㉘;
- **自动提示层边界覆盖内置浏览器面板(2026-12-28 补)**:`AutoTooltipLayer` 原先只把 `[data-workspace-card]` 当边界,锚点在内置浏览器面板(`[data-testid="web-work-panel"]`)内时仍按整窗定位,靠左按钮的原生 title/`data-tooltip` 提示会漂到 AI 面板上方;现最近边界优先取工作区卡片、否则取内置浏览器面板根节点,停靠/悬浮/全屏三态下自动提示都按面板矩形翻转/内收/限宽(宽卡片/面板下仍保留原 24rem 上限,不再被内联宽度拉成长条);契约锁㉙;
- **入卡弹窗内部 popper 同样拿卡片边界(2026-12-28 补)**:文件预览、根部署名确认框等经 `portalContainer` 入卡的弹窗,React 树仍在工作区作用域之外,弹窗内部 `Tooltip/Select/Dropdown` 拿不到卡片边界;共享 `DialogContent` 在 Portal 内包一层 `WorkspacePopperBoundaryScope container={workspaceBound}`,弹窗内提示/下拉/选择器全部按卡片或当前工作区边界收敛;契约锁㉚;
- **远程悬浮提示条宽度按容器再收口(2026-12-28 补)**:远程页横屏沉浸态提示 `max-w-[78vw]` 在工作区卡片较窄(AI 面板展开时卡片仅约 63vw)仍可能超出卡片被裁;改为 `max-w-[min(78vw,calc(100%-1rem))]`,在卡片/容器内再内缩 1rem,窄卡不再截断提示文字;契约锁㉛;
- **内联 AI 编辑浮层宽度按容器收口(2026-12-28 补)**:`inline-edit-dialog` 居中绝对定位浮层原 `max-w-[640px]` 在窄工作区卡片/编辑器容器内可能超出被裁;改为 `max-w-[min(640px,calc(100%-1rem))]`,宽度同时受所在容器的包含块约束;契约锁㉜;
- **页面自建固定模态高度按卡片收口(2026-12-28 补)**:隐藏 47 处手写 `fixed inset-0 z-modal` 遮罩内的面板常用 `max-h-[8xvh]` 按视口计算,矮/窄工作区卡片里会超出被裁;在 `globals.css` 对 `[data-workspace-card] .fixed.inset-0.z-modal > :not(.h-full)` 统一设 `max-height: calc(100% - 2rem); overflow-y: auto`,全高抽屉(`h-full`)与共享 Dialog/卡片外不受影响;契约锁㉝;
- **文档批注悬浮卡按实际高度收口(2026-12-28 补)**:`HoverPreviewCard` 在工作区卡片内使用 `useWorkspacePopperBoundary()` 取卡片边界,`useLayoutEffect` 实测气泡宽高并按卡片四边 clamp(含 `ResizeObserver` 跟随内容变化),长批注换行后底部不再超出卡片被裁;卡片外 AI 面板等场景保持原调用方坐标不变;契约锁㉞;
- **PPTX 工作区放映层层级回落(2026-12-28 补)**:`pptx-visual` 的工作区放映层原固定 `z-[10000]`,在卡片内高于共享弹窗 `z-modal 2000`;改为仅卡片外保留 `z-[10000]`,卡片内 (`workspaceContainer` 存在)合并回 `z-modal` 令牌,不压工作区弹窗;契约锁㉟;
- **body 浮层来源标记带类型(2026-12-28 补)**:`Select/DropdownMenu/Tooltip/PortalPanel` 挂在 body 时输出的 `data-workspace-origin` 从空值升级为 `card` / `panel`,自动提示层遇到这类浮层内再触发的原生 title/`data-tooltip`,按来源类型回查工作区卡片或内置浏览器面板作为边界,不再退回整窗;契约锁㊱;
- **命令式弹层来源回收(2026-12-28 补)**:确认框、付费模型授权从挂在 body 的浮层项触发时,若来源标记为 `panel` 则回收到 `[data-testid="web-work-panel"]` 面板，标记为 `card` 才回收到工作区卡片，避免在浏览器面板里触发确认框却切回卡片层叠;契约锁㊲;
- **共享搜索弹层位置按容器算(2026-12-28 补)**:`SearchInput` 面板在工作区卡片内按宿主高度百分比定位(`top-[8%]`)，高度上限收紧为 `calc(92%-2rem)` 留足底部安全边距，不再用 `8vh` 按整窗高度把矮卡片里的面板顶出底部被裁;契约锁㊳;
- **全局快捷检索弹层高度自适应(2026-12-28 补)**:工作区卡片内快捷检索面板加 `max-h-full min-h-0`，头部/筛选/底栏 `shrink-0`，结果区 `min-h-0 flex-1` 自适应滚动，矮卡片不再把面板底部裁掉;契约锁㊴;
- **主智能体工作区层级令牌统一(2026-12-28 补)**:主智能体的行菜单/会话历史/收件箱/身份弹层/能力抽屉及监控模型详情抽屉全部去掉 `z-20/40/50` 魔数，按语义改用 `z-overlay(遮罩)/z-popover(菜单与弹层)`，避免页内层级互压;契约锁㊵;
- **管理后台加载遮罩层级统一(2026-12-28 补)**:备份任务与中转站各管理页的整卡加载遮罩由 `z-50` 统一改为 `z-overlay`，与页面遮罩同层，避免被页内高 z 元素盖住;契约锁㊶;
- **内置浏览器面板弹窗高度收口(2026-12-28 补)**:下载/权限/设置/二维码/来源/媒体库/AI 时间线 7 个面板弹窗的高度上限改为 `min(原vh上限,100%)`，停靠或悬浮面板变矮时按面板可用高度收缩，不再被裁掉底部;契约锁㊷;
- **窄卡片抽屉与弹层限宽(2026-12-28 补)**:文档目录移动抽屉改 `min(16rem,85%)`、主智能体报告收件箱改 `min(352px,calc(100vw-5rem))`、身份改名弹层在窄屏改左对齐，避免写死像素宽度被卡片裁边;契约锁㊸;
- **图表提示气泡容器内收敛(2026-12-28 补)**:ECharts 统一提示配置开启 `confine: true`，气泡始终收敛在图表容器内，工作区卡片边缘不再把提示裁掉;契约锁㊹;
- **Recharts 提示气泡按卡片限宽(2026-12-28 补)**:`ChartTip` 通过工作区 popper 边界实测卡片宽度，将提示气泡最大宽度压到 `min(384, 卡片宽-16)`，窄卡片不再横向溢出;契约锁㊺;
- **主智能体下拉窄屏限宽(2026-12-28 补)**:会话历史下拉/档位选择器宽度按 `min(原宽,100vw-5rem)` 收敛，报告收件箱高度改 `min(28rem,60dvh)`，窄卡片不再超出边界;契约锁㊻;
- **签到账号表窄屏横向滚动(2026-12-28 补)**:签到账号表外层补 `overflow-x-auto`，最小宽度 380px 的表格在窄卡片内可滚动查看，不再被裁掉列;契约锁㊼;
- **第二批层级令牌与固定宽度收口(2026-12-28 补)**:资讯频道菜单、PDF 批注纽、Cookie 状态卡、表格筛选气泡改 `z-popover`；身份改名弹层宽度按 `min(300px,100vw-5rem)`；产物页/监控剧场页改 `z-overlay`；远程页与生成应用顶条改 `z-sticky`；管理端更多页签下拉限高；契约锁㊽;
- **付费管理宽表与交易大屏层级(2026-12-28 补)**:付费管理页宽表外层补 `overflow-x-auto`；盈亏交易大屏展开层改 `z-overlay`、退出按钮改 `z-popover`;契约锁㊾;
- **IDE/画布/EPUB 批量收口(2026-12-28 补)**:IDE 终端历史搜索/诊断/建议浮层宽度改容器 `min()`；画布检查器与侧栏宽度按容器收口；主智能体 composer 菜单/命令台提示/分栏手柄/盈亏页面菜单改 `z-popover`；EPUB 阅读器高度同时受父容器约束;契约锁㊿;
- **共享弹窗高度溢出统一纵向滚动(2026-12-28 补)**:`DialogContent` 在工作区宿主内只要高度超出可用空间，无论调用方是否为 `overflow-hidden`，都自动开启纵向滚动，覆盖资讯搜索弹层/审批弹窗/回滚确认/会话对比等固定内高场景;契约锁51;
- **占位页与快捷检索顶部留白收口(2026-12-28 补)**:快捷检索顶端留白改 `min(12vh,12%)`；聊天占位页高度改 `min(calc(100vh-58px),100%)`；未授权/社区/授权/资讯占位最小高度改 `min(60vh,100%)`，短卡片下不再撑出整页滚动;契约锁52;
- **错题表滚动与设计模板弹层层级(2026-12-28 补)**:错题表外层改 `overflow-x-auto`；设计页模板弹窗内联层级 50 改 2000，与模态层级对齐;契约锁53;
- **客服工作台侧栏与设计工具栏下拉(2026-12-28 补)**:客服工作台左侧会话列表宽度改 `min(18rem,42%)` 并允许收缩；设计工具栏导出下拉内联层级改 2000;契约锁54;
- **固定宽侧栏按卡片比例收缩(2026-12-28 补)**:主控台侧栏、远程终端主机栏、演示者备注栏改 `min(原宽,卡片比例)` 保留桌面原宽并防窄卡挤压；客服侧栏比例回调为 56% 保留 288px;契约锁55;
- **通知/资讯/IDE/工作流固定宽面板(2026-12-28 补)**:通知筛选栏去 min-w-80 改可横向滚动；资讯引擎最新列表 minmax 加 min(100%,360px)；IDE 四类侧栏与文件树按卡片比例收缩；工作流属性栏与派单历史卡片按卡片比例收缩;契约锁56;
- **工作区命名容器与多栏卡片断点(2026-12-28 补)**:工作区卡片挂 `workspace-container` 启用 `@container workspace`；规格详情三栏、健康页双栏、超级智能体双栏改按卡片 900px 断点，窄卡自动上下排列;契约锁57;
- **剩余自动网格与三处工作区断点(2026-12-28 补)**:全仓 auto-fit/fill 固定最小列宽统一加 `min(100%,Npx)` 兜底；浏览器模板编辑器/设置学习页/资讯重置台改命名容器断点；采购编辑明细行横向滚动兜底;契约锁58;
- **主智能体浮层与短视口最小高度(2026-12-28 补)**:主智能体五个下拉/消息浮层宽度改用工作区容器单位 `cqw`；批量清除确认框高度贴合卡片；设计页、客服工作台、智能体运行面板补最小高度;契约锁59;
- **内置浏览器悬浮工作面板宽度(2026-12-28 补)**:悬浮模式宽度由 `72vw` 改 `72cqw`，按工作区卡片宽度计算不再超出被裁;契约锁60;
- **主智能体自绘弹窗高度(2026-12-28 补)**:5 个自绘弹窗 max-h 88vh/86vh/80vh 改 max-h-full，贴合卡片可用高度不被裁;契约锁61;
- **工作区自绘弹窗高度全面贴合(2026-12-28 补)**:12 个自绘 fixed 弹窗的 80/85/90vh 全部改 max-h-full，短视口不再超出卡片;契约锁62;
- **工作区嵌套错误兜底高度(2026-12-28 补)**:通用错误边界加 `error-fallback-surface` 标记，工作区卡片内最小高度收敛 320px，嵌套报错不再撑出整屏;契约锁63;
- **共享弹窗自身溢出检测(2026-12-28 补)**:DialogContent 增加 `scrollHeight > clientHeight` 检测，调用方 max-h + overflow-hidden 内容溢出时也自动启用纵向滚动;契约锁64;
- **共享抽屉顶/底形态高度兜底(2026-12-28 补)**:Drawer/Sheet 顶部与底部展开形态加 max-h-full overflow-y-auto，长内容不再超出卡片被裁;契约锁65;
- **PPTX 放映层单一层级类(2026-12-28 补)**:工作区/卡片外二选一使用 `z-modal` 或 `z-[10000]`，避免双类冲突;契约锁66;
- **工作区级吸顶栏层级令牌(2026-12-28 补)**:admin-workspace-tabs 与 workspace-frame 吸顶条改 `z-sticky`;契约锁67;
- **页面级吸顶工具条层级统一(2026-12-28 补)**:考试答题、监控页头/墙板、模型对比、资讯阅读、通知底栏 7 处吸顶条改 `z-sticky`;契约锁68;
- **工作区绝对下拉菜单宽度兜底(2026-12-28 补)**:多维表格气泡、浏览器地址栏/菜单补 `max-w-[calc(100cqw-1rem)]`;契约锁69;
- **工作区通用 min-h-screen 兜底与剩余小菜单(2026-12-28 补)**:卡片内 `.min-h-screen` 统一收敛 320px；主控台两个小菜单与远程游戏面板补卡片最大宽;契约锁70;
- **IDE 固定宽菜单宽度兜底(2026-12-28 补)**:新会话菜单、录制入口、视图切换器补 `max-w-[calc(100cqw-1rem)]`;契约锁71;
- **内置浏览器工作面板边界容器(2026-12-29 硬根因)**:WebWorkPanel 是 MainShell 卡片兄弟、不在 `.workspace-container` 内——`72cqw/100cqw` 无容器可量回落为小视口(72cqw 实为 72vw:1280 视口 920px > 卡片 706px)、full/float 的 fixed 也按整窗定位(全屏盖住顶栏/侧栏/AI 面板,悬浮伸出盖住 AI 面板,z-1000 > 面板 z-sticky 990)。GlobalShell 用 `.work-panel-scope`(absolute inset-0 + container-type:inline-size + transform:translateZ(0) 同款封闭画框 + z-overlay 1000 + pointer-events:none)包住 WebWorkPanel，三态补 pointer-events-auto;实测 Chrome 只写 container-type 不会成为 fixed 包含块必须叠 transform;契约锁60b;
- **WorkspacePortalScope 首帧绑定与晚挂载续接(2026-12-29)**:作用域由 useEffect 一次性 querySelector 改为同构 layoutEffect(绘制前绑定,开屏弹层不再先按整窗画一帧)+ 卡片晚挂载时 MutationObserver 续接,不会整个会话永久回落 body;契约锁60c;
- 契约锁 `workspace-region-contract.test.ts` 共 74 条(封闭画框、层级令牌、停靠与加载罩几何、坐标工具、CDP 坐标、远程旋转、模板弹窗、图片查看器、盈亏剧场无 `--work-area-left`、提示条锚定、设计页四栏、远程浮层入卡、能力目录长串断行、fixed/relative 互斥、工作区模态弹层入卡作用域、popper 碰撞边界收敛卡片、自建 portal 入卡/自动提示边界、根部命令式弹层来源捕获、共享抽屉/侧边栏包含块限宽、卡片外工作面板的 popper 边界与右键菜单 clamp、工作区弹层按宿主自动内缩限宽限高、提示条与 Modal full 档令牌收口、工作区模态抬升卡片层叠上下文、主滚动容器封住横向漂移、自动提示层覆盖内置浏览器面板边界、入卡弹窗内部 popper 边界、远程悬浮提示条宽度收口、内联 AI 编辑浮层容器限宽、自建固定模态高度收口、批注悬浮卡实测高度收口、PPTX 工作区放映层层级回落、body 浮层来源类型回查边界、命令式弹层按来源回收卡片/面板、共享搜索弹层按宿主高度定位、全局快捷检索面板高度自适应、主智能体工作区层级令牌统一、管理后台加载遮罩层级统一、内置浏览器面板弹窗高度收口、窄卡片抽屉与弹层限宽、图表提示气泡容器内收敛、Recharts 提示气泡按卡片限宽、主智能体下拉窄屏限宽、签到账号表窄屏横向滚动、第二批层级令牌与固定宽度收口、付费管理宽表与交易大屏层级、IDE/画布/EPUB 批量收口、共享弹窗高度溢出统一纵向滚动、内置浏览器工作面板边界容器、WorkspacePortalScope 首帧绑定与晚挂载续接、账号池管理页头部按钮行可换行不撑出横向滚动),改动相关代码后必跑。
- **桌面壳四区位置速查(看图认区,防再认错)**:

  | 区域 | 位置 | 唯一锚点 |
  | --- | --- | --- |
  | 导航栏 | 最左窄条图标列 | `main-sidebar` |
  | AI 面板(黑色竖栏) | 导航栏右侧,顶部标题显示「未选择工作目录」/ 项目文件夹名、标题旁有「项目文件夹」按钮的那块 | `[data-testid="ai-panel-root"]` |
  | 顶部标签栏 | 工作区上方独立一行(搜索 / ＋ / 页签 / 窗口按钮) | `[data-global-topbar]` / TagsView |
  | **工作区** | **标签栏下方、AI 面板右侧、独立背景色圆角容器** | **`[data-workspace-card]`(aria-label="工作区")** |

---

## 16. 页签 / 分段控件长宽比(强制,2026-12-31 李总定规)

- **宽度不设上限**：页签、分段选择器等横向控件容器宽度由内容与布局自然决定，禁止用固定最大宽度或 `minmax(0, …)` 上限把按钮卡窄；背景容器必须同时包住图标和文字，不得只包图标。
- **防矮胖按高度守底线（最小高宽比 1:2.5）**：容器高度不得低于按钮标准档（最低 32px），且高度不得低于宽度的五分之二；宽度自然超过高度的 2.5 倍时，必须提高按钮高度档、减少同排项或拆成多行，不得靠压矮高度或锁死宽度解决。
- **例外**：整行操作按钮（提交/退出等通栏 CTA）与输入框不受本比例限制；页签/分段控件的共用外底条同样按本比例判。
- 当前落地：手机远控控制中心四个页签用四列网格，按钮取 `sm` 32px 标准高度、图标与文字横排铺满列宽（约 59×32px，约 1.84:1）；操作页三列宫格 80×32px（正好 2.5:1）；工具页两组两列按钮改三列（80×32px）；画面页四个带两行说明的画质卡片保持两列、高度提到 56px（约 123×56px，约 2.2:1），背景均完整包住图标和文字。
- **守门（2026-12-31 接入，全链无跳过变量）**：判据唯一真相源 `scripts/check-control-aspect.mjs`（`collectControlAspectViolations` / `checkControlAspectRange` / `checkControlAspectStaged` / `checkControlAspectWorktree`），自带 CLI：默认 `HEAD^..HEAD` 最新提交区间、`--staged` 索引面、`--worktree` 工作区面、`--rev <rev> --base <rev> [--only a;b]` 显式区间、`--self-test` 夹具自检（22 例正反成对）。**已装车全链**：① 本地 pre-commit 钩子（blocking，无 `HUSKY_SKIP_*` 变量）；② `scripts/land-file.mjs` 无条件硬门（`--no-guard` 不可绕过）；③ `scripts/object-space-land.mjs` 造树预检 `runControlAspectGate`（`--rev/--base/--only/--root`，commit-tree 旁路硬拦）；④ `scripts/guardian-runner.mjs` 门 `365`（blocking）与推送门 `365p`；⑤ `scripts/lib/push-gate-check.mjs` 推送中继接收端（`--no-verify` / `commit-tree` 绕不过；判据文件列入 `UI_REDLINE_GATE_FILES`，改动须在提交信息写 `immutable-exempt: <≥10 字理由>`）；⑥ `scripts/lib/ui-redline-range.mjs`（`scripts/check-ui-redlines-range.mjs` 命令行与生产净面构建 `scripts/web-prebuild.mjs`）。判据：① `grid-cols-N`（N≥2）等宽网格内直接子控件（`Button` / `StackTile` / `KeyTile` / `RowTile` / `TabsTrigger`）按「单格宽 ÷ 高度」计算，超过 2.5:1 判红；② 控件自身同时写死固定宽度与高度且超过 2.5:1 判红；③ 网格宽度或控件高度无法解析时（如 `RowTile` 进未知宽度多列网格、`size="auto"` 且缺 `min-h-*`）不能证明达标，同样判红并给出反推最小高度；④ 带 `data-remote-tab` 的远控页签必须位于 `grid-cols-4` 等宽网格。单列通栏 CTA 与输入框按本节例外跳过；只拦本次新增/扩大的违规，存量与单纯挪行不误伤。

- **大半径 filter 模糊光斑清零并纳入扫描(2027-01-01 round25 补口)**:除 `backdrop-filter` 背景模糊外,`blur-xl`(24px) 及以上工具类与 `filter: blur(≥24px)` 装饰柔光同样会形成彩色光斑/雾化观感,全部清除:首页轮播 `HomeBanner` 两团 `blur-3xl`、模块封面 `ModuleCover` 两团 `blur-2xl`、资讯模型专栏头图/空态 `NewsModelDeskView` 与 `NewsModelHero` 四团 `blur-3xl`、首页右栏 `NewsDailyCard` 一团 `blur-2xl`,以及所有页头共用的 `workspace-tokens.ts` `HERO_GLOW`(`blur-3xl` 主色光斑,涉及 `CategoryShell`/`FeaturePageShell` 与公司域三处头卡);对应 `glow` 配置字段与空占位节点一并移除,头卡保留 `HERO_SURFACE` 实色中性底。扫描器 `scripts/lib/no-glass-scan.mjs` 新增 `scanLargeFilterBlur`,覆盖全部产品源码的 `blur-xl|2xl|3xl|4xl`、`blur-[Npx]`(N≥24) 与 CSS/JSX `filter: blur(Npx)`(N≥24),跳过离线编译产物里的 Tailwind 工具类定义,仅放行带“豁免类别/glass-scan-allow”批注的刻意效果,夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。

- **语义色渐变透底清零并纳入扫描(2027-01-01 round26 补口)**:`bg-gradient-to-* from-primary/10 to-primary/5` 等把封面占位、文档提示块、头卡壳层、编辑器空态画成淡色渐变半透明底,实际是在实色底上叠半透明渐变,会透出下层底色;已全部改为实底令牌:封面占位/文档提示块/头卡 `HERO_SURFACE`/编辑器空态/营销资讯占位/消息链接预览块统一 `bg-muted-soft`,分享页外层 `bg-background`,AI 修订面板 `bg-card`。扫描器 `scripts/lib/no-glass-scan.mjs` 新增 `scanSemanticAlphaGradientStops`,禁止 `from|via|to-(primary|muted|card|background|secondary|accent)/N` 在非交互态、非全屏叠层、无豁免批注处出现;夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。

- **产物模板与 Swagger 静态透底、小范围模糊光晕清零(2027-01-01 round27 补口)**:`apps/api/src/services/relay-magpie-artifacts-shell.ts` 中 diff 行 `.dl.add`/`.dl.del`、文档库选中项 `.db-item.on` 与版本菜单选中项 `ver-item[aria-checked="true"]` 的扁平 rgba 底改为 `color-mix(in srgb, … , var(--card))` 不透明预混;`relay-magpie-artifacts-runtime.ts` 自定义控件 Shadow DOM 按钮底由 `currentColor … transparent` 改为按 `var(--card,#fff)` 预混;`apps/api/src/plugins/swagger-theme.ts` 的 6 处 `withAlpha` 改为 `solidTintHex(…, CHART_BG_LIGHT)` 实色;手机语音悬浮按钮移除 `bg-cta/25 blur-md` 柔光层。扫描器 `scripts/lib/no-glass-scan.mjs` 新增 `scanApiArtifactFlatBackdrops`(产物壳 CSS 模板静态半透明底,豁免 hover/focus/active、全屏遮罩与框选/标注叠层)与 `scanAlphaBlurGlow`(alpha 背景配 blur-sm/md/lg),夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。
- **分享页外层渐变透底清零与模糊光晕扫描区分编译产物(2027-01-01 round28 补口)**:`apps/web/app/h5/share/[code]/PageClient.tsx` 主滚动容器由 `bg-gradient-to-b from-muted/40 to-background` 改为实色 `bg-background`;`apps/web/app/globals.css` 的 `.quant-live-beam-glow` 与 `.quant-live-icon-halo` 装饰光晕移除 `filter: blur(4px)`(保留渐隐渐变与透明度);`scanAlphaBlurGlow` 对 `.css/.less/.scss` 改为按真实规则块判定(同一规则块同时含 alpha 背景与 `filter: blur(...)` 才判红),对 `.html/.htm` 仅扫描 `<style>` 内真实规则块与元素 `class` 属性,不再把离线编译产物里分散的 Tailwind `.bg-cta/25` 与 `.blur-md` 工具类定义误报为光晕;夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。
- **圆角描边结构块半透明底清零并纳入扫描(2027-01-01 round29 补口)**:此前只按语义标签(`section`/`aside`/`form`/`dialog`/`table` 等)与共享结构原语判结构面,`div`/`pre`/`details`/`span`/`label`/`kbd`/`p` 等带 `rounded-*` 圆角与边框的提示块、代码块、面板仍是漏网半透明底(`bg-muted/20~60`、`bg-primary/5`、`bg-destructive/5`、`bg-warning/5`、`bg-white/[0.04]` 等);现全部改实色语义令牌(中性面 `bg-muted-soft`、选中提示 `bg-muted-soft`、危险面 `bg-destructive-soft`/`bg-danger-tint`、警告面 `bg-warning-tint`、成功面 `bg-success-tint`、深色浮层固定实色 `bg-neutral-800~900`),扫描器新增 `scanAlphaStructuralBlocks` 禁止非语义标签的圆角描边结构块静止态使用任何 alpha 背景工具类(悬停等交互态、全屏遮罩与标注豁免除外),夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。
- **圆角结构块半透明底扩面清零(2027-01-01 round30 补口)**:`scanAlphaStructuralBlocks` 放宽为覆盖所有带 `rounded-*` 的非语义标签结构块(徽章、提示块、面板、代码块、分段胶囊等,无论是否带边框),全站 875 个文件 2033 处静止态 alpha 背景全部改为实色语义令牌(`bg-muted-soft`、`bg-secondary`、`bg-destructive-soft`、`bg-danger-tint`、`bg-warning-tint`、`bg-success-tint`、`bg-info-tint`、`bg-primary` 等语义实色;骨架/指示条按明暗固定中性灰),仍豁免 `hover:`/`focus-visible:`/`open:`/`before:`/`after:`/`group-*:` 等交互与伪元素态、全屏遮罩与带“豁免类别”批注的元素;夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。
- **全站静止态半透明背景工具类清零并纳入扫描(2027-01-01 round31 补口)**:前两轮只扫 `.tsx/.jsx` 里带 `rounded-*` 的元素,`.ts` 色表/对象映射中的背景字符串(如 `status-colors.ts`、`spec-panel/constants.ts`)、无圆角 `<tr>`/`<div>` 提示条与状态徽章仍是漏网半透明底(`bg-emerald-500/10`、`bg-amber-500/10`、`bg-primary/10`、`bg-muted/40`、`bg-black/60` 等);扫描器新增 `scanStaticAlphaBackgrounds`,覆盖 `.ts/.tsx/.js/.jsx/.mjs/.cjs/.html/.htm/.vue/.svelte` 全部静止态 `bg-*/alpha` 工具类(仅豁免 `hover:`/`focus:`/`checked:`/`disabled:`/`open:`/`group-*:`/`peer-*:`/`before:`/`after:`/`aria-*:` 等交互与伪元素态、真全屏遮罩 `fixed|absolute inset-0`、测试文件与带“豁免类别”批注的行),全站 593 个文件 1760 处统一改为实色语义令牌:彩色彩度底走 `bg-success-tint`/`bg-warning-tint`/`bg-danger-tint`/`bg-info-tint`(高浓度走 `bg-success`/`bg-warning`/`bg-danger`/`bg-info`),中性面走 `bg-muted-soft`/`bg-muted`/`bg-secondary`/`bg-destructive-soft`,主色低浓度走 `bg-muted-soft`、高浓度走 `bg-primary`,紫色/靛色/粉色等非语义装饰色收敛为 `bg-muted-soft`,深色遮罩类走 `bg-black`;夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。
- **全色系渐变透底、CSS 表格与内联半透明背景清零并纳入扫描(2027-01-01 round32 补口)**:补上此前扫描器的三类遗漏:① `scanSemanticAlphaGradientStops` 从 6 个语义颜色前缀扩到全部色系/状态色/调色板颜色/任意括号色值(`from-info/30`、`via-warning/10`、`to-cyan-500/20`、`via-[#05070a]/75` 等),并把遮罩豁免收紧为真全屏 `fixed|absolute inset-0`,不再把 `inset-x-0`/`inset-y-0` 装饰扫描条当全屏跳过;② 新增 `scanCssAlphaBackgrounds`,解析 `.css/.scss/.less/.sass/.wxss` 规则块及 `.html/.htm/.vue/.svelte` 的 `<style>` 块,凡 `background/background-color/background-image` 值含 `rgba()/hsla()`、斜杠 alpha、4/8 位 alpha hex、`color-mix(... transparent)` 或渐变内 `transparent` 停靠点即判红(跳过 `transparent` 合法重置、交互态/伪元素、`@keyframes` 步、`background-clip:text` 文字渐变、编译后 Tailwind 转义工具类、测试文件与带“豁免类别”批注的装饰光效);③ TSX 残留清零:监控页渐变数据柱→实色 `bg-info`/`bg-danger`、监控图标/抽屉/页头扫光层移除、底轨 `bg-muted/40~50`→`bg-muted`,免费额度等级卡→实色 `bg-muted-soft`/`bg-info-tint`/`bg-warning-tint` 与三色实色 tint 渐变,图标块→`bg-info-tint`,趋势柱→`bg-info`,画中画底部渐隐层移除改实色 `bg-[#05070a]` 控制条,直播控制条→`bg-black`,盘口进度条→`bg-info`,阅读尺去 `bg-primary/5` 并移除全屏装饰点阵/顶部扫光;CSS 中滚动条/选中/行归因/消息高亮/水墨页面底按 `var(--color-background)` 预混不透明,`.quant-live-scan` 实色、`.quant-stock-radar`/`.quant-stock-tab-active` 按 `#040d1a` 预混不透明,小程序 `skin-ink` 预混不透明、`.tishi-box-gradient` 改实色边框色 `--color-line-container`,Element Plus 动画 fallback 改实色 hex;仅保留已批注的扫光/光晕/网格装饰与全屏遮罩。夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts` 的 round32 用例。
- **透明 CSS 变量当背景、内嵌模板字面量、任意值透底与 Canvas 半透明涂色清零并纳入扫描(2027-01-01 round33 补口)**:补上 round32 后仍漏网的五类隐蔽半透明底:① 小程序把 `rgba` 分隔线变量 `--color-line-container` 当标签/时间线/按钮/拖拽条底色、`--color-scrim`/`--color-black-40` 图片标题条、扩展本地 `--color-warning`/`--color-info-muted` 高亮底,分别改实色 `--color-muted`/`--color-neutral-800`/`--color-black`/`#fde68a`/`#ecf9f8`;② TS/TSX 内嵌 CSS 模板与内联 style 中的 `rgba(...)`/`color-mix(... transparent)`(资讯批注马克笔底与搜索 `::highlight` 改不透明浅色底+深色字、分享海报 canvas 全部改实色并移除径向光晕、社区横幅底部压暗渐变改实色 `bg-black` 标题条、模型中心透明网格与压缩状态栏扫光层移除、`app-renderer` 径向渐变透底改 `bg-background`、监控大屏滚动条按底色预混、终端搜索命中/头像裁切遮罩/截屏暗化遮罩/设备指纹离屏画布加“豁免类别”批注);③ Tailwind 任意值 `bg-[...]` 含 `transparent`/`rgba`/4或8位 hex 的背景清除;④ 扩展与桌面内嵌浏览器的元素拾取/锁定叠层按批注或改 `transparent`(保留描边与事件拦截),产物模板 Chart.js 数据色与动态光球尾迹改实色/批注;⑤ RN 健康 3D 人体板半透明常量 `ANATOMY_BOARD_BG` 删除,改 `styles.boardSurface` 取 `tk.surface.muted`;设计检查器批注卡 `var(--background, transparent)` 兜底改实色 `var(--color-card)`;AI 侧栏与官网能力区点阵装饰改用不透明预混点色并显式批注装饰图案。扫描器 `scripts/lib/no-glass-scan.mjs` 新增 `scanAlphaVarBackgrounds`(按文件域解析透明变量定义,全屏遮罩/交互态/批注豁免,离线抓取快照仍走专用扫描)、`scanEmbeddedAlphaBackgrounds`(TS/JS/RS/PY 内嵌 CSS 与 JS style 字面量)、`scanArbitraryAlphaUtilityBackgrounds`(任意值 `bg-[...]` 透底)与 `scanCanvasAlphaFills`(Canvas `fillStyle`/`addColorStop` 半透明字面量),全部接入 `scanSurfaceAlpha`。夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts` 的 round33 用例。
- **Android 原生玻璃模糊模块与底栏模糊取样链彻底删除(2027-01-01 round34 补口)**:扫描器此前不含 `apps/mobile-rn/modules` 与 `.kt/.java/.swift/.m/.mm/.h`,漏掉了自研 Expo 模块 `IHUIGlassBlur/GlassBlurView`(每帧 OnPreDraw 采样根视图 + 盒式模糊 + 半透明 TINT)及 `BarHaloBlurTarget/BarHaloBlurLayer` 整条 RN 底栏真背景模糊链路;本轮删除整个 `apps/mobile-rn/modules/glass-blur` 与 `packages/app/src/components/bar-halo-blur`,移除 `BOTTOM_BAR_BLUR_RADIUS_DP`、BottomFadeMask blur props、TabBar/PageFrame/9 屏取样接线及 expo-blur 测试替身,胶囊下方空隙改用同页面底色实心 `bottom-bar-solid` 封住,保留 `BarHaloMask` 24px 边缘渐变;扫描器扩展扫描目录与原生扩展名,原生模糊规则覆盖 `GlassBlurView/GlassBlurModule/IHUIGlassBlur/createBlurEffect/setRenderEffect/BlurMaskFilter/UIBlurEffect/NSVisualEffectView/DwmEnableBlurBehindWindow/SetWindowCompositionAttribute` 等。夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts` 的 round34 用例与 `apps/mobile-rn/src/components/__tests__/bar-halo-blur.test.ts` 反向回归锁。

## 相关文档

- [AGENTS.md §4 前端 UI 约束](../AGENTS.md) — 强制规则原文(圆角守门 / 中文字体对齐 / 禁止分割线 / 禁止渐变遮罩 / 圆角避让)
- [GATEKEEPERS.md](./GATEKEEPERS.md) — UI 守门(第 11/17/18/20 项)详解
- [architecture.md §4 前端架构](./architecture.md) — 路由组织 / API 调用 / i18n / 登录弹窗视觉规范
- [I18N.md](./I18N.md) — 前端 i18n 使用
- [PACKAGES.md](./PACKAGES.md) — `@ihui/ui-react` / `@ihui/ui-native` 组件库

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

- **桌面内嵌壳与浅底标签同样锁实色(2026-12-31 round11 补口)**:`apps/desktop/src-tauri/shell` 下设置页、统计页、HUD、截屏工具条的扁平 `background: rgba(...)`(含 `--panel-soft`、`--accent-soft` 令牌与 `.chip`/`.outcome`/`.bar-track`/`.model-stat`/按钮组等小组件底色)一律按所在面板混色后写成实色 hex;仅批注选区高亮叠层可保留半透明,须在声明旁标注“豁免类别”并由扫描器 `scanDesktopShellFlatBackdrops` 放行;静态预览页徽标、产物预览模板与分享壳的扁平 rgba 底色同样改实色。

- **公开静态页与 `.htm` 纳入去玻璃扫描(2026-12-31 round12 补口)**:`apps/web/public` 下的下载页、验证码页及二维码样式静态源码里的扁平 `background: rgba(...)`(含 `.chip`/`.bar` 与 `.code:hover` 等小组件和交互态)一律按所在底色混色写成实色 hex;`scripts/lib/no-glass-scan.mjs` 的扫描扩展名补 `.htm`,新增 `scanPublicHtmlFlatBackdrops` 对公开静态页 `.html`/`.htm`/`.css` 做扫描,仅显式“豁免类别”装饰叠层可放行。 

- **低透明度 CSS 表面与 `--color-destructive-soft` 实色令牌(2026-12-31 round13 补口)**:`color-mix(... transparent)` 等低透明度混色同样属于半透明表面,`.form-error`/`.form-error-box` 提示底改用实色语义令牌 `--color-destructive-soft`(亮 `#ffebeb` / 暗 `#311d1d`,登记在 `tokens.css`、`token-registry.ts` 与 `tailwind-preset.ts`),Markdown 表格斑马纹改用实色 `--color-muted-soft`,窗口失焦控制按钮不再叠半透明卡片底;`scanCssStructuralBackdrops` 的结构选择器补充表单错误提示与 `tbody tr` 斑马纹,防止低透明度混色再次混入。 

- **内容引擎渲染器内联样式纳入去玻璃扫描(2026-12-31 round14 补口)**:`apps/ai-service/app/skills/content_engine/lib/*.py` 生成文章 HTML 的静止态扁平 `background: rgba(...)`(封面标签、药丸标签底)必须按所在底色混色改实色 hex;扫描器新增 `scanAiServiceFlatBackdrops` 覆盖该目录的 `.py` 渲染器(渐变装饰线不算扁平底色),同时 `ihui-electric-node` 节点底色改用实色。 

- **跨端控制与标签底色令牌清零低透明度(2026-12-31 round17 补口)**:`--color-link-bg`(导航/输入/链接底)、`--color-track-active-bg`(分类激活底)、`--color-success-tag-bg`、`--color-warm-bg`、`--color-rank-top1-bg` 全部由 `rgba(...)` 按所在亮/暗底色混色改成实色 hex,同步 Web/RN/小程序令牌、RN 深色档与 `token-registry` 缺省值;`scanSurfaceTokens` 的令牌正则纳入这 5 个低透明度控制底色令牌,防止再次漂回半透明。

- **状态淡底 tint 与金色 muted 令牌清零低透明度(2026-12-31 round18 补口)**:`--color-success-tint`/`-tint-strong`、`--color-warning-tint`/`-strong`、`--color-danger-tint`/`-strong`、`--color-info-tint`/`-strong`、`--color-pink-tint`、`--color-gold-tint`、`--color-vip-gold-tint`、`--color-brand-accent-tint`/`-strong` 与 `--color-gold-muted` 全部按亮/暗卡面底色混色改成实色 hex,并同步 Web/RN/小程序令牌、`rn-tokens.ts`、`token-registry` 缺省值;`--color-vip-gold-tint` 补暗档覆盖;`scanSurfaceTokens` 纳入这些令牌。

- **离线兜底页状态底与水墨皮肤导航选中底清零透底(2026-12-31 round19 补口)**:桌面端离线状态页模板(`apps/desktop/scripts/build-offline-page.mjs`)里 `--status-bg`/`--status-border` 的 `color-mix(... transparent)` 透底改为按白卡底混成的实色(信息 `#e2f4fc`/`#addff7`、警示 `#fef3e2`/`#fcdeac`、成功 `#e4f8ec`/`#b4ebc8`);水墨皮肤 `html[data-skin='ink'] nav a.bg-cta` 静止态选中底由 7%/12% 朱砂透明混色改为按宣纸/暗纸底混成的实色 `#f0e5da`/`#292020`(hover 交互态仍按原规则豁免)。扫描器 `scripts/lib/no-glass-scan.mjs` 的 CSS 结构面规则不再把 `nav a.bg-cta` 当普通行内链接跳过,并新增 `scanOfflineTemplateStatusBackdrops`;夹具测试见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。

- **桌面协作条默认态变量底清零透底(2026-12-31 round20 补口)**:`apps/desktop/src-tauri/shell/desktop-hud.html` 的 `--accent-soft` 默认值原为 `rgba(89, 183, 255, 0.22)`,被 `.mode-chip` 直接当静态背景使用;按协作条底色 `#1f232d` 混成实色 `#2c445b`(各 phase 覆盖值此前已是实色)。扫描器 `scanDesktopShellFlatBackdrops` 新增:桌面壳里变量定义成 `rgba(...)` 且被 `background: var(--x)` 直接当静态背景使用时判红(纯 `box-shadow` 光晕变量不误报);夹具见 `no-glass-surface-alpha.test.ts`。

- **已编进 exe 的离线兜底页同步清零状态底透底(2026-12-31 round21 补口)**:`apps/desktop/src-tauri/offline/index.html` 是仓库内已生成的离线兜底页产物,上一轮只改了构建源未同步它;四档 `--status-bg`/`--status-border` 同样改为实色,离线模板扫描 `scanOfflineTemplateStatusBackdrops` 同时覆盖构建源与生成产物,夹具见 `no-glass-surface-alpha.test.ts`。

- **离线兜底快照旧令牌与交互态变量豁免(2026-12-31 round22 补口)**:`apps/desktop/src-tauri/offline/source/shell.css` 与已生成的 `offline/index.html` 仍内嵌 round17/18 之前编译的 15 处半透明 tint/gold-muted 令牌及水墨 `nav a.bg-cta` 透明混色,已全部同步成对应实色(浅色 `#c5e8d2`/`#fceeee` 等、暗色 `#285539`/`#392626` 等与 `#f0e5da`/`#292020`);扫描器 `scanDesktopShellFlatBackdrops` 对 `background: var(--x)` 仅在非 hover/focus/active 静止态使用时才判 rgba 变量定义违规,截屏工具条悬停/按下变量不再误报。

- **RN/共享屏色相底档表全部改预混实色(2027-01-01 round23 补口)**:`packages/design-tokens/src/hue-tints.js` 的 `rnHue`/`rnHueTintOnly` 过去把 `tint`/`tintStrong` 写成 `rgba(...,0.10/0.12)`,被 RN 共享屏大量直接当卡片、徽标、模块背景用;现按原 alpha 与主题卡片底预混为不透明 6 位 hex(浅色叠 `#FFFFFF`、深色叠 `#262626`),新增 `rnHueDark`/`rnHueTintOnlyDark` 与按主题取档的 `getRnHue(mode)`/`getRnHueTintOnly(mode)`,全部 `packages/app` 共享屏与 `apps/mobile-rn` 消费点按当前 `colorScheme`/`currentRnTheme()` 取对应档。扫描器 `scripts/lib/no-glass-scan.mjs` 新增 `scanRnHueTints`(禁止该表再出现 rgba 或 4/8 位半透明 hex 底档),锁定测试 `scripts/tests/hue-tints.test.mjs` 同时钉住明暗两档形态、值与 dist 一致性;夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。

- **动态拼接/withAlpha 结构底色清零并纳入扫描(2027-01-01 round24 补口)**:静态令牌扫描抓不到模板串拼出的低透明度底色(如 `${color}1a`、`${tk.success.DEFAULT}1A`、`${localeColor}20`)与直接写进 `backgroundColor` 的 `withAlpha(...)`;现统一改为预混实色:RN/共享屏取 `@ihui/design-tokens` 新增的 `solidTintHex(前景 hex, alpha, 主题底色)`(唯一实色预混 helper,与 `hue-tints.js` 单源),Web 取 CSS `color-mix(in srgb, <色> <百分比>, var(--color-card))`(叠在不透明卡片底上,结果不透明);扫描器 `scripts/lib/no-glass-scan.mjs` 新增 `scanDynamicAlphaBackdrops`,只豁免全屏遮罩(`*Overlay` 且 `flex:1`)与画布骨架预览占位(规范允许的中性灰弱对比,白名单仅 `CanvasNodePreview.tsx`),夹具见 `apps/web/src/app-tests/no-glass-surface-alpha.test.ts`。
