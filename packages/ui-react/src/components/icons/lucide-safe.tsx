// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * lucide-safe — 绕开 Next 16 桶优化缺陷的内联图标(file: packages/ui-react/src/components/icons/lucide-safe.tsx，Web 与 ui-react 唯一安全图标源)
 *
 * ## 为什么需要这个文件(2026-12-16 实测,不是推测)
 * Next 16.4.6 把 `lucide-react` 硬并入 `optimizePackageImports`(next/dist/server/config 里
 * new Set([...user, 'lucide-react'])),任何具名导入都会被改写成
 * `__barrel_optimize__?names=X!=!lucide-react`,再由 next-barrel-loader 读
 * `lucide-react/dist/esm/lucide-react.mjs` 的 SWC 导出表回填。
 *
 * 实测该导出表对下列 13 个名字解析失败,webpack 报
 * `Attempted import error: 'X' is not exported from '__barrel_optimize__?names=X!=!lucide-react'`,
 * 运行时该名字就是 **undefined**:
 *   AlertCircle ArrowUpDown ArrowUpRight ChevronDown ChevronUp ExternalLink
 *   Eye EyeOff Flame Link ListTree Maximize2 Minimize2
 *
 * 事故证据(生产产物 t13, BUILD_ID YEVio8hbDpmaFfv1-5X96):
 *   - GET /settings/appearance 每次请求新增 1 条
 *     `Error: Element type is invalid ... got: undefined` digest 146830290;
 *     该页 SSR HTML 里 `lucide-list-tree` 计数 0(客户端 hydration 后才补上)。
 *   - GET /settings/gateway 等 settings 子页每次请求新增 digest 848033796;
 *     `lucide-eye-off` 计数 0 —— 来源是 nav-tier-card.tsx L44 的 `<EyeOff />`。
 *   - 同页 `lucide-palette`/`lucide-monitor`/`lucide-type` 正常(未在告警名单),证明不是全局失效。
 *   - dev(turbopack) 不复现:dev 不走该 barrel loader,所以"dev 绿"不能证明生产可用。
 *   - `ChevronDown`/`Eye` 在实测页面里仍能渲染,但同一名字在不同 chunk 表现可不一致
 *     (AGENTS.md 图标库段已记载),故 13 个一律走本文件,不再赌桶优化。
 *
 * ## 用法
 * 具名导入换成这里的安全版,其余 API 完全一致(默认 24x24、stroke=currentColor、aria-hidden):
 *   - import { EyeOff } from 'lucide-react'            -> import { EyeOff } from '@/components/icons/lucide-safe'
 *   - 保留 `lucide lucide-<kebab>` 类名,视觉与既有 CSS 选择器不变。
 *
 * ## 维护
 * 新增图标:从 node_modules/lucide-react/dist/esm/icons/<kebab>.mjs 抄 __iconNode 的 path d 值,
 * 按下面对齐即可;不要改成运行时 require/namespace import(那会把整包拖进 bundle)。
 * 复验:node scripts/check-lucide-icon-exports.mjs + 生产产物 SSR HTML 里图标类名计数。
 */

import * as React from 'react'

type SafeIconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref'> & {
  className?: string
  /** 与 lucide-react 的 size 简写对齐：同时设 width/height，调用方写法与 lucide-react 完全一致。 */
  size?: string | number
  /** 与 lucide-react 对齐：描边按 24/实际尺寸等比缩放，保证小尺寸下线条不显粗。 */
  absoluteStrokeWidth?: boolean
}

const BASE_STROKE = 2

function Svg({
  kebab,
  className,
  nodes,
  size,
  absoluteStrokeWidth,
  svgRef,
  ...rest
}: SafeIconProps & {
  kebab: string
  nodes: Array<[string, Record<string, string>]>
  svgRef?: React.Ref<SVGSVGElement>
}) {
  const px = size == null ? 24 : typeof size === 'number' ? size : Number.parseFloat(size) || 24
  const strokeWidth = absoluteStrokeWidth && px > 0 ? (BASE_STROKE * 24) / px : BASE_STROKE
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
      className={className ? `lucide lucide-${kebab} ${className}` : `lucide lucide-${kebab}`}
    >
      {nodes.map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
    </svg>
  )
}

const AlertCircleNodes: Array<[string, Record<string, string>]> = [
  [
    "circle",
    {
      "cx": "12",
      "cy": "12",
      "r": "10",
      "key": "1mglay"
    }
  ],
  [
    "line",
    {
      "key": "1pkeuh"
    }
  ],
  [
    "line",
    {
      "key": "4dfq90"
    }
  ]
]

export const AlertCircle = React.forwardRef<SVGSVGElement, SafeIconProps>(function AlertCircle(props, ref) {
  return <Svg svgRef={ref} kebab="circle-alert" nodes={AlertCircleNodes} {...props} />
})

const ArrowUpDownNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "m21 16-4 4-4-4",
      "key": "f6ql7i"
    }
  ],
  [
    "path",
    {
      "d": "M17 20V4",
      "key": "1ejh1v"
    }
  ],
  [
    "path",
    {
      "d": "m3 8 4-4 4 4",
      "key": "11wl7u"
    }
  ],
  [
    "path",
    {
      "d": "M7 4v16",
      "key": "1glfcx"
    }
  ]
]

export const ArrowUpDown = React.forwardRef<SVGSVGElement, SafeIconProps>(function ArrowUpDown(props, ref) {
  return <Svg svgRef={ref} kebab="arrow-up-down" nodes={ArrowUpDownNodes} {...props} />
})

const ArrowUpRightNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M7 7h10v10",
      "key": "1tivn9"
    }
  ],
  [
    "path",
    {
      "d": "M7 17 17 7",
      "key": "1vkiza"
    }
  ]
]

export const ArrowUpRight = React.forwardRef<SVGSVGElement, SafeIconProps>(function ArrowUpRight(props, ref) {
  return <Svg svgRef={ref} kebab="arrow-up-right" nodes={ArrowUpRightNodes} {...props} />
})

const ChevronDownNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "m6 9 6 6 6-6",
      "key": "qrunsl"
    }
  ]
]

export const ChevronDown = React.forwardRef<SVGSVGElement, SafeIconProps>(function ChevronDown(props, ref) {
  return <Svg svgRef={ref} kebab="chevron-down" nodes={ChevronDownNodes} {...props} />
})

const ChevronUpNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "m18 15-6-6-6 6",
      "key": "153udz"
    }
  ]
]

export const ChevronUp = React.forwardRef<SVGSVGElement, SafeIconProps>(function ChevronUp(props, ref) {
  return <Svg svgRef={ref} kebab="chevron-up" nodes={ChevronUpNodes} {...props} />
})

const ExternalLinkNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M15 3h6v6",
      "key": "1q9fwt"
    }
  ],
  [
    "path",
    {
      "d": "M10 14 21 3",
      "key": "gplh6r"
    }
  ],
  [
    "path",
    {
      "d": "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
      "key": "a6xqqp"
    }
  ]
]

export const ExternalLink = React.forwardRef<SVGSVGElement, SafeIconProps>(function ExternalLink(props, ref) {
  return <Svg svgRef={ref} kebab="external-link" nodes={ExternalLinkNodes} {...props} />
})

const EyeNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",
      "key": "1nclc0"
    }
  ],
  [
    "circle",
    {
      "cx": "12",
      "cy": "12",
      "r": "3",
      "key": "1v7zrd"
    }
  ]
]

export const Eye = React.forwardRef<SVGSVGElement, SafeIconProps>(function Eye(props, ref) {
  return <Svg svgRef={ref} kebab="eye" nodes={EyeNodes} {...props} />
})

const EyeOffNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49",
      "key": "ct8e1f"
    }
  ],
  [
    "path",
    {
      "d": "M14.084 14.158a3 3 0 0 1-4.242-4.242",
      "key": "151rxh"
    }
  ],
  [
    "path",
    {
      "d": "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",
      "key": "13bj9a"
    }
  ],
  [
    "path",
    {
      "d": "m2 2 20 20",
      "key": "1ooewy"
    }
  ]
]

export const EyeOff = React.forwardRef<SVGSVGElement, SafeIconProps>(function EyeOff(props, ref) {
  return <Svg svgRef={ref} kebab="eye-off" nodes={EyeOffNodes} {...props} />
})

const FlameNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
      "key": "1slcih"
    }
  ]
]

export const Flame = React.forwardRef<SVGSVGElement, SafeIconProps>(function Flame(props, ref) {
  return <Svg svgRef={ref} kebab="flame" nodes={FlameNodes} {...props} />
})

const LinkNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
      "key": "1cjeqo"
    }
  ],
  [
    "path",
    {
      "d": "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
      "key": "19qd67"
    }
  ]
]

export const Link = React.forwardRef<SVGSVGElement, SafeIconProps>(function Link(props, ref) {
  return <Svg svgRef={ref} kebab="link" nodes={LinkNodes} {...props} />
})

const ListTreeNodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M8 5h13",
      "key": "1pao27"
    }
  ],
  [
    "path",
    {
      "d": "M13 12h8",
      "key": "h98zly"
    }
  ],
  [
    "path",
    {
      "d": "M13 19h8",
      "key": "c3s6r1"
    }
  ],
  [
    "path",
    {
      "d": "M3 10a2 2 0 0 0 2 2h3",
      "key": "1npucw"
    }
  ],
  [
    "path",
    {
      "d": "M3 5v12a2 2 0 0 0 2 2h3",
      "key": "x1gjn2"
    }
  ]
]

export const ListTree = React.forwardRef<SVGSVGElement, SafeIconProps>(function ListTree(props, ref) {
  return <Svg svgRef={ref} kebab="list-tree" nodes={ListTreeNodes} {...props} />
})

const Maximize2Nodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "M15 3h6v6",
      "key": "1q9fwt"
    }
  ],
  [
    "path",
    {
      "d": "m21 3-7 7",
      "key": "1l2asr"
    }
  ],
  [
    "path",
    {
      "d": "m3 21 7-7",
      "key": "tjx5ai"
    }
  ],
  [
    "path",
    {
      "d": "M9 21H3v-6",
      "key": "wtvkvv"
    }
  ]
]

export const Maximize2 = React.forwardRef<SVGSVGElement, SafeIconProps>(function Maximize2(props, ref) {
  return <Svg svgRef={ref} kebab="maximize-2" nodes={Maximize2Nodes} {...props} />
})

const Minimize2Nodes: Array<[string, Record<string, string>]> = [
  [
    "path",
    {
      "d": "m14 10 7-7",
      "key": "oa77jy"
    }
  ],
  [
    "path",
    {
      "d": "M20 10h-6V4",
      "key": "mjg0md"
    }
  ],
  [
    "path",
    {
      "d": "m3 21 7-7",
      "key": "tjx5ai"
    }
  ],
  [
    "path",
    {
      "d": "M4 14h6v6",
      "key": "rmj7iw"
    }
  ]
]

export const Minimize2 = React.forwardRef<SVGSVGElement, SafeIconProps>(function Minimize2(props, ref) {
  return <Svg svgRef={ref} kebab="minimize-2" nodes={Minimize2Nodes} {...props} />
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
