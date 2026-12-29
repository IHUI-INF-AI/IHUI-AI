import { createElement, type ComponentType, type ElementType, type ReactElement } from 'react'
import { cn } from '@ihui/design-tokens'

/**
 * 卡片分区组件（CardHeader / CardContent / CardFooter）的跨端渲染核心。
 * 各端仍保留自己的「取值档 → 本端承载类」映射与字面量，供 Tailwind / NativeWind 扫描并受 spec 接线门核对；
 * 本核心只统一接收注入的 View 原语和已解析类名，避免两端各写一份相同的包装实现。
 */
export function makeCardSection<P extends { className?: string }>(
  View: ElementType,
  classNames: readonly (string | undefined)[],
): (props: P) => ReactElement {
  const Component = View as unknown as ComponentType<P>
  return function CardSection(props: P): ReactElement {
    const { className, ...rest } = props
    return createElement(Component, { ...rest, className: cn(...classNames, className) } as unknown as P)
  }
}
