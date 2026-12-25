// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { rnRadius } from '@ihui/design-tokens'

interface CyberIconProps {
  className?: string
}

function useNeonId(): string {
  return React.useId().replace(/[^a-zA-Z0-9]/g, '')
}

function NeonDefs({ id, color }: { id: string; color: string }) {
  return (
    <defs>
      <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="1.15" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <linearGradient id={`${id}-grad`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={color} />
        <stop offset="100%" stopColor="#f472b6" />
      </linearGradient>
    </defs>
  )
}

const BASE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.35,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** 行情雷达员：切角六边形雷达 + 扫描扇面 + 目标光点 */
export function CyberRadarIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#22d3ee" />
      <g filter={`url(#${id}-glow)`}>
        <path d="M12 1.8 20.8 6.9v10.2L12 22.2 3.2 17.1V6.9L12 1.8Z" strokeOpacity="0.85" />
        <path
          d="M12 5.2 18.2 8.8v6.4L12 18.8 5.8 15.2V8.8L12 5.2Z"
          stroke="#22d3ee"
          strokeOpacity="0.55"
          strokeDasharray="2 2.2"
        />
        <path
          d="M12 12V5.2L17.8 8.6Z"
          fill="#22d3ee"
          fillOpacity="0.35"
          stroke="#67e8f9"
          strokeWidth="1"
        />
        <path
          d="M12 12 6.2 8.6M12 12l5.8 3.4M12 12l-6.2 3.4M12 12v6.4"
          stroke="#22d3ee"
          strokeOpacity="0.35"
          strokeWidth="0.9"
        />
        <circle cx="7.3" cy="9.6" r="1.15" fill="#f472b6" stroke="none" />
        <circle cx="16.1" cy="14.6" r="1" fill="#fbbf24" stroke="none" />
        <circle cx="12" cy="17.2" r="0.85" fill="#34d399" stroke="none" />
        <path d="M12 2.4v2.2M21.4 6.8l-2 1.2M2.6 6.8l2 1.2" stroke="#67e8f9" strokeWidth="1.1" />
      </g>
    </svg>
  )
}

/** 趋势策略师：霓虹折线脉冲 + 电路节点 */
export function CyberTrendIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#34d399" />
      <g filter={`url(#${id}-glow)`}>
        <path d="M2.8 18.2 7.8 12l4.2 3.4L19.8 5.8" stroke="#34d399" strokeWidth="1.7" />
        <path d="M15.8 5.8h4.6v4.6" stroke="#34d399" strokeWidth="1.7" />
        <path
          d="M3.2 5.2h1.6v3.2H3.2zM8.4 4.2h1.2v4.4H8.4zM13.2 3.4h1.4v3.6h-1.4z"
          fill="#34d399"
          fillOpacity="0.25"
          stroke="#6ee7b7"
          strokeWidth="0.8"
        />
        <path d="M3 21h18" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="0.9" />
        <path
          d="M6.4 15.2 5.2 16.8M10.4 15.4l-1 1.6M16.8 10.8l2 0.5"
          stroke="#f472b6"
          strokeWidth="1.1"
        />
        <circle cx="7.8" cy="12" r="1.15" fill="#04101f" stroke="#fbbf24" strokeWidth="1.2" />
        <circle cx="19.8" cy="5.8" r="1.25" fill="#34d399" stroke="none" />
      </g>
    </svg>
  )
}

/** 风控守门员：切角护盾 + 六边形锁芯 */
export function CyberShieldIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#2dd4bf" />
      <g filter={`url(#${id}-glow)`}>
        <path d="M12 1.9 20.2 5v6.4c0 4.7-3.2 8.2-8.2 10.7-5-2.5-8.2-6-8.2-10.7V5L12 1.9Z" />
        <path
          d="M12 5.4 16.9 7.4v4c0 3.1-2 5.5-4.9 7.2-2.9-1.7-4.9-4.1-4.9-7.2v-4L12 5.4Z"
          stroke="#2dd4bf"
          strokeOpacity="0.65"
        />
        <path
          d="M12 8.6 14.4 9.9v2.2c0 1.6-1 2.9-2.4 3.8-1.4-.9-2.4-2.2-2.4-3.8V9.9L12 8.6Z"
          fill="#2dd4bf"
          fillOpacity="0.22"
          stroke="#99f6e4"
          strokeWidth="1"
        />
        <path d="M12 10.6v2.5" stroke="#f472b6" strokeWidth="1.3" />
        <path
          d="M3.4 4.2 2.2 5.4M20.6 4.2l1.2 1.2M4.2 19.4l1.4-.7M19.8 19.4l-1.4-.7"
          stroke="#f472b6"
          strokeWidth="1"
        />
      </g>
    </svg>
  )
}

/** 模拟执行员：六边形能量框 + 闪电 */
export function CyberBoltIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#fbbf24" />
      <g filter={`url(#${id}-glow)`}>
        <path
          d="M12 1.8 20.8 6.9v10.2L12 22.2 3.2 17.1V6.9L12 1.8Z"
          stroke="#fbbf24"
          strokeOpacity="0.7"
        />
        <path
          d="M13.4 4.2 7.2 12.8h4.2l-1 7 6.5-9.2h-4.2l0.7-6.4Z"
          fill="#fbbf24"
          fillOpacity="0.22"
          stroke="#fde68a"
          strokeWidth="1.3"
        />
        <path d="M12 2.6v1.8M20.1 7.2l-1.6.9M3.9 7.2l1.6.9" stroke="#f472b6" strokeWidth="1.1" />
        <circle cx="18.9" cy="16.8" r="0.85" fill="#22d3ee" stroke="none" />
      </g>
    </svg>
  )
}

/** 复盘记录员：悬浮全息卡片堆叠 + 扫描线 */
export function CyberLedgerIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#38bdf8" />
      <g filter={`url(#${id}-glow)`}>
        <path d="M3.4 8.4 12 4.2l8.6 4.2L12 12.6 3.4 8.4Z" stroke="#38bdf8" />
        <path
          d="M4.8 12.4 12 16l7.2-3.6M4.8 16.2 12 19.8l7.2-3.6"
          stroke="#38bdf8"
          strokeOpacity="0.7"
        />
        <path
          d="M7.2 8.4 12 6.1l4.8 2.3L12 10.7 7.2 8.4Z"
          fill="#38bdf8"
          fillOpacity="0.25"
          stroke="#bae6fd"
          strokeWidth="0.9"
        />
        <path d="M8.6 8.4h6.8" stroke="#f472b6" strokeWidth="1.1" />
        <path d="M18.8 3.4v2.4M17.6 4.6h2.4" stroke="#fbbf24" strokeWidth="1" />
      </g>
    </svg>
  )
}

/** 托管调度员：芯片核心 + 轨道节点 */
export function CyberCoreIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#34d399" />
      <g filter={`url(#${id}-glow)`}>
        <rect x="6.2" y="6.2" width="11.6" height="11.6" rx={rnRadius.xs} stroke="#34d399" />
        <path
          d="M9.4 6.2V3.4M14.6 6.2V3.4M9.4 20.6v-2.8M14.6 20.6v-2.8M6.2 9.4H3.4M6.2 14.6H3.4M20.6 9.4h-2.8M20.6 14.6h-2.8"
          stroke="#34d399"
          strokeOpacity="0.8"
        />
        <path
          d="M12 8.3 15.3 12 12 15.7 8.7 12 12 8.3Z"
          fill="#34d399"
          fillOpacity="0.24"
          stroke="#a7f3d0"
          strokeWidth="1.1"
        />
        <circle cx="12" cy="12" r="1.4" fill="#22d3ee" stroke="none" />
        <path
          d="M3.4 3.4h2.2M20.6 3.4h-2.2M3.4 20.6h2.2M20.6 20.6h-2.2"
          stroke="#f472b6"
          strokeWidth="1"
        />
      </g>
    </svg>
  )
}

/** AI 决策中枢：四芒神经星 + 轨道 */
export function CyberSparkIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#22d3ee" />
      <g filter={`url(#${id}-glow)`}>
        <path
          d="M12 1.8 14.3 9.7 22.2 12l-7.9 2.3L12 22.2l-2.3-7.9L1.8 12l7.9-2.3L12 1.8Z"
          fill="#22d3ee"
          fillOpacity="0.16"
          stroke="#67e8f9"
        />
        <path
          d="M12 7.4 13.2 10.8 16.6 12l-3.4 1.2L12 16.6l-1.2-3.4L7.4 12l3.4-1.2L12 7.4Z"
          fill="#f472b6"
          fillOpacity="0.55"
          stroke="none"
        />
        <circle cx="19.6" cy="5.2" r="0.9" fill="#fbbf24" stroke="none" />
        <circle cx="4.4" cy="18.8" r="0.8" fill="#34d399" stroke="none" />
        <path d="M18.4 6.4 16.7 8.1M5.6 17.6l1.7-1.7" stroke="#67e8f9" strokeWidth="0.9" />
      </g>
    </svg>
  )
}

/** 全球真股票：经纬线全息地球 */
export function CyberGlobeIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#22d3ee" />
      <g filter={`url(#${id}-glow)`}>
        <circle cx="12" cy="12" r="9.2" stroke="#22d3ee" />
        <ellipse cx="12" cy="12" rx="4.1" ry="9.2" stroke="#22d3ee" strokeOpacity="0.7" />
        <path d="M2.8 12h18.4M4.4 7.3h15.2M4.4 16.7h15.2" stroke="#22d3ee" strokeOpacity="0.6" />
        <path d="M15.8 4.4 19.8 7.4" stroke="#f472b6" strokeWidth="1.2" />
        <circle cx="19.6" cy="6.8" r="1.1" fill="#fbbf24" stroke="none" />
        <circle cx="5.6" cy="17.4" r="0.9" fill="#34d399" stroke="none" />
      </g>
    </svg>
  )
}

/** 全球指数：多面体晶体 */
export function CyberCrystalIcon({ className }: CyberIconProps) {
  const id = useNeonId()
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <NeonDefs id={id} color="#a78bfa" />
      <g filter={`url(#${id}-glow)`}>
        <path d="M12 1.9 21 9l-3 11.2H6L3 9l9-7.1Z" stroke="#a78bfa" />
        <path
          d="M3 9h18M12 1.9 8.4 9l3.6 11.2L15.6 9 12 1.9Z"
          stroke="#c4b5fd"
          strokeOpacity="0.7"
          strokeWidth="0.9"
        />
        <path
          d="M12 8.2 14.7 12 12 15.8 9.3 12 12 8.2Z"
          fill="#f472b6"
          fillOpacity="0.45"
          stroke="none"
        />
      </g>
    </svg>
  )
}
