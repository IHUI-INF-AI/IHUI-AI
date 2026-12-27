// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { CSSProperties } from 'react'
import { rnRadius } from '@ihui/design-tokens'

/** 彗尾用「同起点、连续叠层弧光」画：每一层都是一整段不间断的弧，越短的层越亮越宽，
 *  越长的层越淡越细，叠在一起形成从亮头到淡尾的连续渐隐。
 *  不再用十几枚 1px 短线段首尾拼接（抗锯齿会把接缝露出来，视觉上就是一段一段的）。 */
const TAIL_LAYERS = Array.from({ length: 24 }, (_, i) => {
  const t = i / 23
  return {
    key: i,
    length: 3 + 34 * t,
    width: 2.4 - 0.9 * t,
    opacity: 0.95 * Math.pow(1 - t, 2.2),
  }
})

/**
 * LaserHaloRing — 「任务进行中」时套在按钮四周的旋转激光光带(2026-11-21 用户定档)。
 *
 * 挂载点(用户同日校订,只此两处):消息区的「下翻/跳到最新」按钮、底栏流式态的「停止」键。
 * 语义:任务在跑 ⇒ 按钮外沿一圈 2px 激光绕边旋行;任务结束(或停止键消失)⇒ active 变 false
 * 组件卸载,动画随之停止(不靠 JS 定时器,也不留"跑完还在转"的残影)。
 *
 * 形态约束:
 *  - 只画外沿:SVG 描边贴在按钮四边(inset -2px),按钮文案区不吃光、不铺底;
 *  - 圆角跟按钮同档(--radius-md),不是方形框;
 *  - 不拦截点击:pointer-events: none,光环在按钮之上也不影响下拉展开;
 *  - 不用 mask-image(§4 禁渐变遮罩),光带靠 stroke-dasharray 沿闭合路径流动;
 *  - 配色只取品牌强调档(brand-accent / brand-accent-deep),明暗两套由 tokens.css 供给;
 *  - 柔光来自「一层淡光晕 + 逐级收窄减淡的彗尾 + 0.5px 整体柔化」,不是 blur 糊成色块;
 *  - prefers-reduced-motion 下停转,但保留静态弧光,仍能读出"进行中"。
 *
 * 动画与配色单源在 animations.css 的 `.agent-laser-ring` / `@keyframes agent-laser-sweep`。
 * 宿主按钮必须自带 `relative`,否则绝对定位会贴到最近的定位祖先。
 */
export function LaserHaloRing({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <svg aria-hidden="true" className="agent-laser-ring" data-testid="agent-laser-halo">
      {/* 0 号光晕:一截连续淡光,裹住彗尾起点做扩散,不做大面积铺底 */}
      <rect
        className="agent-laser-ring-glow"
        style={{ '--laser-offset': '24' } as CSSProperties}
        x={1}
        y={1}
        width="98%"
        height="98%"
        rx={rnRadius.md}
        pathLength={100}
      />
      {/* 1..N 号连续叠层弧光:同起点，越长的弧越淡越细，叠出无缝渐隐彗尾 */}
      {TAIL_LAYERS.map((layer) => (
        <rect
          key={layer.key}
          className="agent-laser-ring-tail"
          style={{
            '--laser-offset': String(layer.length),
            strokeWidth: layer.width,
            opacity: layer.opacity,
            strokeDasharray: `${layer.length} ${100 - layer.length}`,
          } as CSSProperties}
          x={1}
          y={1}
          width="98%"
          height="98%"
          rx={rnRadius.md}
          pathLength={100}
        />
      ))}
    </svg>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
