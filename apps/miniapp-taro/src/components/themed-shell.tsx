import type { ComponentType } from 'react'
import ThemeRoot from './ThemeRoot'

/** 用统一主题根包裹共享屏，避免每个小程序页面重复套壳。 */
export function withThemeRoot(Shell: ComponentType): ComponentType {
  return function ThemedShellPage() {
    return (
      <ThemeRoot>
        <Shell />
      </ThemeRoot>
    )
  }
}
