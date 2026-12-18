// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 键盘焦点环的唯一真相源(2026-12-11 立)。
 *
 * 为什么要有这个文件:同一串 `focus-visible:outline-...outline-stroke-focus` 曾同时硬编码在
 * `button.tsx` / `icon-button.ts` / `close-button.ts` 三处,并在 `apps/web` 的 **280 行、209 个文件**
 * 里被逐字手抄(现读)。要换一次聚焦环观感,得改 280 处 —— 这正是"按钮不统一"最贵的一笔债。
 *
 * 规范(AGENTS §4「容器描边系统」的聚焦例外):聚焦环统一取 `stroke-focus` 角色,
 * 禁止取墨档(`primary` / `foreground`)。宽度 2px、offset 0,与 Button 基座一致。
 *
 * 三种生效面(2026-12-11 真浏览器实测,别把设计当 bug):
 *  ① `<button>` + 默认档:**看不到环是对的**。apps/web/app/globals.css 2150 行有意做了
 *     `button:focus, button:focus-visible { outline: none }`(2026-07-30 立的决定,原话
 *     「有背景色区分不就可以了吗」),按钮的键盘可见性由 hover/active 背景色承担;
 *  ② `html[data-focus-ring='true']` 键盘焦点环强化档:全局规则接管,实测 outline-style=solid、
 *     宽 2px、色 = stroke-focus,按钮也有环;
 *  ③ 非 `<button>` 的可点层(整行 `a` / `div` / Radix trigger):本常量直接生效,默认档就有环。
 *
 * **必须写 `outline-solid`,不能写裸 `outline`**:`cn()` 背后的 tailwind-merge 把裸 `outline`
 * 与 `outline-2` 归进同一冲突组,后者胜出 ⇒ 类被吞掉、`outline-style` 落回默认。实测把
 * `focus-visible:outline focus-visible:outline-2 ...` 交给 twMerge,出来的串里只剩 `outline-2`。
 * 全仓仍有 382 行 / 291 文件是这个裸写法(多为 input/textarea 的 className 字符串,不经 cn 因此
 * 侥幸能用),新增一律写 `outline-solid`,或直接用 `FOCUS_RING_CLASS` / `TapTarget`。
 */
export const FOCUS_RING_CLASS =
  'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'
