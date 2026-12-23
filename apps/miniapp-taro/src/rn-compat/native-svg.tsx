// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/native-svg.tsx —— `react-native-svg` 的小程序端承载。
 *
 * 小程序没有 react-native-svg 的原生画布；这里把声明式 SVG 元素树
 * (`Svg`/`Path`/`Rect`/`Circle`/`Defs`/渐变等) 序列化成 SVG XML 字符串，
 * 再交给端内 `Image` 以 data URI 绘制，和 `SvgXml` 走同一条已验证链路。
 * `SvgUri` 直接交给 `Image` 加载远程/本地 SVG 地址。
 *
 * 边界：只序列化本文件导出的 SVG 元素；不处理事件、动画和外链滤镜。
 */
import { Children, Fragment, isValidElement } from 'react'
import type { JSX, ReactNode } from 'react'
import { Image, View } from '@tarojs/components'

type BoxProps = { style?: unknown; children?: ReactNode; [k: string]: unknown }
type SvgComponent = ((props: BoxProps) => JSX.Element) & { __svgTag?: string; displayName?: string }

const KEEP_CAMEL_ATTRS = new Set([
  'viewBox',
  'preserveAspectRatio',
  'gradientUnits',
  'gradientTransform',
  'patternUnits',
  'patternContentUnits',
  'clipPathUnits',
  'maskUnits',
  'maskContentUnits',
  'markerWidth',
  'markerHeight',
  'markerUnits',
  'refX',
  'refY',
  'spreadMethod',
  'textAnchor',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'letterSpacing',
  'wordSpacing',
  'textDecoration',
  'dominantBaseline',
  'alignmentBaseline',
  'baselineShift',
  'lengthAdjust',
  'startOffset',
  'pathLength',
  'colorInterpolation',
  'colorRendering',
  'shapeRendering',
])

const SVG_STYLE_KEYS = new Set([
  'fill',
  'fillOpacity',
  'fillRule',
  'stroke',
  'strokeWidth',
  'strokeOpacity',
  'strokeLinecap',
  'strokeLinejoin',
  'strokeDasharray',
  'strokeDashoffset',
  'strokeMiterlimit',
  'opacity',
  'clipPath',
  'clipRule',
  'display',
  'color',
  'stopColor',
  'stopOpacity',
])

function toCssSize(value: unknown): string | number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return `${value}px`
  if (typeof value === 'string' && value.trim()) {
    return /^\d+(\.\d+)?$/.test(value.trim()) ? `${value.trim()}px` : value.trim()
  }
  return undefined
}

function flattenStyle(style: unknown): Record<string, unknown> {
  if (!style) return {}
  if (Array.isArray(style)) {
    return style.reduce<Record<string, unknown>>((acc, item) => ({ ...acc, ...flattenStyle(item) }), {})
  }
  if (typeof style === 'object') return style as Record<string, unknown>
  return {}
}

function attrName(key: string): string {
  if (KEEP_CAMEL_ATTRS.has(key)) return key
  if (key.startsWith('data-') || key.startsWith('aria-')) return key
  return key.replace(/([A-Z])/g, '-$1').toLowerCase()
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function serializeValue(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => (typeof item === 'number' || typeof item === 'string' ? String(item) : ''))
      .filter(Boolean)
      .join(' ')
    return joined || null
  }
  return null
}

function serializeAttrs(props: BoxProps, skip: Set<string> = new Set()): string {
  const style = flattenStyle(props.style)
  let out = ''
  for (const [key, raw] of Object.entries(props)) {
    if (key === 'children' || key === 'style' || key === 'key' || key === 'ref' || skip.has(key)) continue
    if (key.startsWith('on') || key === 'testID' || key === 'nativeID' || key === 'accessibilityLabel') continue
    const value = raw === undefined && key in style ? style[key] : raw
    const serialized = serializeValue(value)
    if (serialized === null) continue
    out += ` ${attrName(key)}="${escapeAttr(serialized)}"`
  }
  // 兼容通过 style 传 fill/stroke 等 SVG 样式键的调用方。
  for (const [key, raw] of Object.entries(style)) {
    if (!SVG_STYLE_KEYS.has(key) || key in props) continue
    const serialized = serializeValue(raw)
    if (serialized === null) continue
    out += ` ${attrName(key)}="${escapeAttr(serialized)}"`
  }
  return out
}

function appendChildren(children: ReactNode, parts: string[]): void {
  Children.forEach(children, (child) => {
    if (child === null || child === undefined || typeof child === 'boolean') return
    if (typeof child === 'string' || typeof child === 'number') return
    if (Array.isArray(child)) {
      appendChildren(child, parts)
      return
    }
    if (!isValidElement(child)) return
    if (child.type === Fragment) {
      appendChildren((child.props as BoxProps).children, parts)
      return
    }
    const tag = (child.type as SvgComponent).__svgTag
    if (!tag) return
    const props = child.props as BoxProps
    const { children: grandChildren, ...rest } = props
    const attrs = serializeAttrs(rest)
    if (grandChildren === undefined || grandChildren === null || grandChildren === false) {
      parts.push(`<${tag}${attrs}/>`)
      return
    }
    parts.push(`<${tag}${attrs}>`)
    appendChildren(grandChildren, parts)
    parts.push(`</${tag}>`)
  })
}

/** 把 `<Svg>` 的 props/children 序列化成完整 SVG XML 字符串（可单测的纯函数）。 */
export function serializeSvg(props: BoxProps): string {
  const { width, height, style, children, ...rest } = props
  const styleObj = flattenStyle(style)
  const widthValue = width ?? styleObj.width
  const heightValue = height ?? styleObj.height
  const rootAttrs = serializeAttrs({
    ...rest,
    ...(widthValue !== undefined ? { width: widthValue } : {}),
    ...(heightValue !== undefined ? { height: heightValue } : {}),
  })
  const parts: string[] = []
  appendChildren(children, parts)
  return `<svg xmlns="http://www.w3.org/2000/svg"${rootAttrs}>${parts.join('')}</svg>`
}

/** XML 串 → 端内 Image 的 data URI(SVG)。 */
export function SvgXml({ xml, style }: { xml?: string; style?: unknown }): JSX.Element {
  if (!xml) return <View style={{ display: 'none' }} />
  return (
    <Image
      src={`data:image/svg+xml,${encodeURIComponent(xml)}`}
      style={(style as object) ?? { width: 24, height: 24 }}
      mode="aspectFit"
    />
  )
}

/** 远程/本地 SVG URI 直接交给端内 Image 加载。 */
export function SvgUri({
  uri,
  width,
  height,
  style,
  onError,
}: {
  uri?: string | null
  width?: number | string
  height?: number | string
  style?: unknown
  onError?: () => void
}): JSX.Element {
  if (!uri) return <View style={{ display: 'none' }} />
  const styleObj = flattenStyle(style)
  const merged: Record<string, unknown> = { ...styleObj }
  const w = toCssSize(width ?? styleObj.width)
  const h = toCssSize(height ?? styleObj.height)
  if (w !== undefined) merged.width = w
  if (h !== undefined) merged.height = h
  return <Image src={uri} style={merged} mode="aspectFit" onError={() => onError?.()} />
}

function makeVectorNode(tag: string): SvgComponent {
  const VectorNode = ((props: BoxProps): JSX.Element => {
    // 单独渲染(不在 <Svg> 内)时没有根画布，保持空容器，避免误把子元素当普通 View 展开。
    void props
    return <View style={{ display: 'none' }} />
  }) as SvgComponent
  VectorNode.__svgTag = tag
  VectorNode.displayName = `Svg${tag}`
  return VectorNode
}

function Svg(props: BoxProps): JSX.Element {
  const xml = serializeSvg(props)
  const styleObj = flattenStyle(props.style)
  const imageStyle: Record<string, unknown> = {}
  const w = toCssSize(props.width ?? styleObj.width)
  const h = toCssSize(props.height ?? styleObj.height)
  if (w !== undefined) imageStyle.width = w
  if (h !== undefined) imageStyle.height = h
  if (w === undefined) imageStyle.width = '24px'
  if (h === undefined) imageStyle.height = '24px'
  return (
    <Image
      src={`data:image/svg+xml,${encodeURIComponent(xml)}`}
      style={imageStyle}
      mode="aspectFit"
    />
  )
}

export default Svg
export const Path = makeVectorNode('path')
export const Rect = makeVectorNode('rect')
export const Circle = makeVectorNode('circle')
export const Ellipse = makeVectorNode('ellipse')
export const Line = makeVectorNode('line')
export const Polygon = makeVectorNode('polygon')
export const Polyline = makeVectorNode('polyline')
export const G = makeVectorNode('g')
export const Defs = makeVectorNode('defs')
export const Stop = makeVectorNode('stop')
export const LinearGradient = makeVectorNode('linearGradient')
export const RadialGradient = makeVectorNode('radialGradient')
export const ClipPath = makeVectorNode('clipPath')
export const Mask = makeVectorNode('mask')
export const Text = makeVectorNode('text')
export const TSpan = makeVectorNode('tspan')

export type SvgProps = Record<string, unknown>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
