// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 色相族 tint 表 —— RN / 共享屏侧「按色相给业务分类配底色」的唯一真相源。
 *
 * 立因(2026-10-31 实测):同一族 emerald tint 在 packages/app 里被手抄进 8 个文件
 * (edu-ai-styles / plan-styles / status-styles / support-styles / student-styles /
 * SignUpScreen / ArtifactsScreen / AgentCard),抄本之间已漂开三种实缺陷:
 *  ① 同族 alpha 不一致 —— emerald 有 0.10 也有 0.12;
 *  ② 族名与色相对不上 —— sign-up 把 blue-600 `#2563eb` + rgba(59,130,246) 登记成 `sky`;
 *  ③ 同一族灰三张名字两种值 —— rgba(115,115,115) 分别叫 slate(edu-ai)、muted(sign-up)、
 *     doc(ArtifactsScreen),而 doc 的 fg 取 #737373、另两张取 #52525b。
 *
 * 2027-01-01 去液态玻璃收口(round23):底档由「-500 通道 + 半透明 alpha」改为**预混实色**,
 * 消除全站残留的半透明结构底色 —— 半透明色叠在任何页面/卡片上都携带透底,真机上会透出下层内容,
 * 也容易被父容器圆角/overflow 裁成方形灰块。现在:
 *  - 仍按原 alpha 0.10 / 0.12 与对应主题卡片底做 alpha 混合后取整成 6 位 hex:
 *    浅色叠 #FFFFFF(light),深色叠 #262626(dark);观感档位关系保持,颜色本身不再透明。
 *  - `rnHue` / `rnHueTintOnly` 是浅色档(向后兼容既有静态引用);
 *    深色档走 `rnHueDark` / `rnHueTintOnlyDark`,或按 `colorScheme` 调 `getRnHue(mode)` / `getRnHueTintOnly(mode)`。
 *  - `fg` / `fgStrong` / `dot` 仍按 -600 / -700 / -500 档固定,不随明暗改值。
 *
 * 取值规则(不是审美偏好,逐条可复核):
 *  - `fg` = 该族 Tailwind -600 档(web 侧同类元素实际用的那一档);
 *  - `dot` = 该族 -500 档(状态点/图标墨迹,web 侧 bg-emerald-500 同值);
 *  - `tint` = -500 通道 + alpha **0.10** 与主题卡片底混合后的实色; `tintStrong` = 同通道 + alpha **0.12**;
 *    两档命名沿用本仓既成法(`--color-danger-tint` / `--color-danger-tint-strong`),不新造第三种写法。
 *  - 消费方按它原本用的 alpha 选档(0.10 走 tint、0.12 走 tintStrong),并按当前 `colorScheme` 取明/暗档。
 *
 * 与本仓 `gray.*` 档的关系(易混,写死在这里):`rnTokens.gray.500` = `#737373` 是 Tailwind
 * **neutral** 系,而 Tailwind **gray** 系是 `#6b7280`。两族不同值、不得互换,故本表把它们
 * 分列为 `neutral` 与 `tailwindGray` 两个族名 —— 用 `gray` 当族名会被读成本仓 gray 档。
 *
 * 同值但不重复登记的两枚,由锁测试逐条对账(见 scripts/tests/hue-tints.test.mjs):
 *  - `amber.dot` 与 `rnTokens.warning.amber` 同值(#f59e0b)
 *  - `neutral.fg` 与 `rnTokens.gray.500` 同值(#737373)
 * 本文件刻意不 import rn-tokens(.js 引不了 .ts,反向依赖会成环),同值关系交给机器判而不是注释。
 */

const ALPHA_TINT = 0.1
const ALPHA_TINT_STRONG = 0.12

/** 主题卡片底:浅色 #FFFFFF、深色 #262626(与 rnDarkTokens.surface.light 同值)。 */
const TINT_BASES = {
  light: [255, 255, 255],
  dark: [38, 38, 38],
}

/** 族名 → [Tailwind -500 的 rgb 三元组, -600 前景, 可选 -500 圆点] */
const FAMILIES = {
  sky: { rgb: [14, 165, 233], fg: '#0284c7', dot: '#0ea5e9' },
  blue: { rgb: [59, 130, 246], fg: '#2563eb', fgStrong: '#1d4ed8', dot: '#3b82f6' },
  indigo: { rgb: [99, 102, 241], fg: '#4f46e5' },
  violet: { rgb: [139, 92, 246], fg: '#7c3aed' },
  purple: { rgb: [168, 85, 247], fg: '#9333ea' },
  fuchsia: { rgb: [217, 70, 239], fg: '#c026d3' },
  rose: { rgb: [244, 63, 94], fg: '#e11d48', dot: '#f43f5e' },
  amber: { rgb: [245, 158, 11], fg: '#d97706' },
  emerald: { rgb: [16, 185, 129], fg: '#059669', dot: '#10b981' },
  orange: { rgb: [249, 115, 22], fg: '#ea580c' },
  slate: { rgb: [100, 116, 139], fg: '#475569', dot: '#64748b' },
  zinc: { rgb: [115, 115, 115], fg: '#52525b' },
  tailwindGray: { rgb: [107, 114, 128], fg: '#6b7280' },
}

/**
 * 只有底档、没有前景的三族。
 *  - neutral 的前景 #737373 **已经**由 tokens.css 派生进 RN 令牌表
 *    (rnDarkTokens.text.tertiary ← --color-text-tertiary),在这里再写一枚就是
 *    守门 93 R8 明令禁止的第二真相,消费方取前景一律走语义档 tk.text.tertiary;
 *  - red / green 是 Tailwind 的另一组同名色:support 的驳回底用 red-500(239,68,68)、
 *    AgentCard / CourseCard 的图标底用 green-500(34,197,94),而本仓 danger/success 档是
 *    #dc2626/#22c55e —— 同语义不同族,正是"看着是绿、其实不是同一张表"的成因;这两族的前景
 *    在仓内没有消费方(§4 明令新档须同笔有消费者),故刻意不登记。
 */
const BASE_ONLY_FAMILIES = {
  neutral: { rgb: [115, 115, 115] },
  red: { rgb: [239, 68, 68] },
  green: { rgb: [34, 197, 94] },
}

const hex2 = (n) => Math.round(n).toString(16).padStart(2, '0').toUpperCase()

/** 把 -500 通道按 alpha 叠到主题卡片底上,输出不透明的 6 位 hex(不带 alpha 通道)。 */
const solidTint = ([r, g, b], alpha, base) => {
  const [br, bg, bb] = base
  const mix = (c, bc) => bc * (1 - alpha) + c * alpha
  return `#${hex2(mix(r, br))}${hex2(mix(g, bg))}${hex2(mix(b, bb))}`
}

/** 把任意 hex 前景色按 alpha 叠到实色底上,输出不透明 6 位 hex(去玻璃收口:动态色底不得再返回带 alpha 的字符串)。 */
const parseHexRgb = (hex) => {
  const raw = String(hex ?? '')
    .trim()
    .replace(/^#/, '')
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`solidTintHex:非法 hex 颜色 ${hex}`)
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
}

export function solidTintHex(foregroundHex, alpha, baseHex) {
  return solidTint(parseHexRgb(foregroundHex), alpha, parseHexRgb(baseHex))
}

/**
 * 展平后的消费入口,与 `rnGeometry` 同形:`rnHue.emerald.fg` / `rnHue.emerald.tint`。
 * 族名取自本表,不得在端内再写 `const *_TINT = '#…'`(geometry.js 头注同一条禁令)。
 */
const expand = (map, mode) =>
  Object.fromEntries(
    Object.entries(map).map(([name, f]) => [
      name,
      {
        ...(f.fg ? { fg: f.fg } : {}),
        ...(f.fgStrong ? { fgStrong: f.fgStrong } : {}),
        ...(f.dot ? { dot: f.dot } : {}),
        tint: solidTint(f.rgb, ALPHA_TINT, TINT_BASES[mode]),
        tintStrong: solidTint(f.rgb, ALPHA_TINT_STRONG, TINT_BASES[mode]),
      },
    ]),
  )

/** 浅色档(默认入口,保持既有静态引用兼容)。 */
export const rnHue = expand(FAMILIES, 'light')

/** 深色档:同 alpha 叠深色卡片底 #262626,颜色不透明。 */
export const rnHueDark = expand(FAMILIES, 'dark')

/** 纯底档族(没有 fg)。把它们混进 rnHue 会让 `fg: string` 类型的消费表要么编译不过、要么类型说谎。 */
export const rnHueTintOnly = expand(BASE_ONLY_FAMILIES, 'light')

export const rnHueTintOnlyDark = expand(BASE_ONLY_FAMILIES, 'dark')

/** 按已解析主题取带前景色相表(消费方一律传当前 colorScheme,不要写死浅色档)。 */
export function getRnHue(mode = 'light') {
  return mode === 'dark' ? rnHueDark : rnHue
}

export function getRnHueTintOnly(mode = 'light') {
  return mode === 'dark' ? rnHueTintOnlyDark : rnHueTintOnly
}

/** 函数形态(族名来自变量时用,如分类配置表驱动渲染) */
export function hueFamilies() {
  return Object.keys(FAMILIES)
}

/** 只有底档的族名清单 */
export function hueTintOnlyFamilies() {
  return Object.keys(BASE_ONLY_FAMILIES)
}

const lookup = (name, mode = 'light') => {
  const full = getRnHue(mode)
  const only = getRnHueTintOnly(mode)
  return full[name] ?? only[name]
}

export function hueTint(name, mode = 'light') {
  const entry = lookup(name, mode)
  if (!entry) throw new Error(`hueTint:色相族 ${name} 不在表内(要加族请在本表落档,不得端内自立)`)
  return entry.tint
}

export function hueTintStrong(name, mode = 'light') {
  const entry = lookup(name, mode)
  if (!entry) throw new Error(`hueTintStrong:色相族 ${name} 不在表内`)
  return entry.tintStrong
}
