// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnType, rnSpacing } from '@ihui/design-tokens'
import type { ReactNode, CSSProperties } from 'react'
import { ChevronLeft } from 'lucide-react'
import { backChevronGlyphPx } from '@ihui/shared/ui/back-chevron-spec'
import { getTokens, type AppThemeMode } from '../theme/tokens'

/**
 * NavBar 顶部导航栏(跨端共享层)。
 *
 * 对齐 mobile-rn/NavBar.tsx 的"返回 + 标题 + 副标题 + 右侧操作"模式。
 *
 * 平台无关:
 * - 不依赖 @tarojs/* 或 react-native,使用 div/span + style + onClick
 * - **不处理状态栏顶距**:唯一注入点是 apps/mobile-rn/App.tsx 的 <SafeAreaView edges={['top']>;
 *   再开一个 statusBarHeight 岔口 = 第二个真相源(守门 check-statusbar-single-source.mjs 直接拦该标识符)。
 * - i18n 通过 `t: TFunction` prop 注入(可选用,用于未来国际化扩展)
 */
export interface NavBarProps {
  /** 主标题 */
  title?: string
  /** 副标题 */
  subtitle?: string
  /** 返回按钮点击回调(未传则不渲染返回按钮) */
  onBack?: () => void
  /** 右侧操作区节点 */
  rightAction?: ReactNode
  /** 透传模式(无背景色 + 无下边框) */
  transparent?: boolean
  className?: string
  /** 已解析主题,默认 'light' */
  colorScheme?: AppThemeMode
}

const HEIGHT_DEFAULT = 44
const HEIGHT_WITH_SUBTITLE = 56
const BACK_BUTTON_SIZE = 32
const SIDE_PLACEHOLDER_WIDTH = 32

const viewStyles = {
  container: (tk: ReturnType<typeof getTokens>, transparent: boolean): CSSProperties => ({
    width: '100%',
    backgroundColor: transparent ? 'transparent' : tk.surface.bg,
    borderBottomWidth: 0,
    borderBottomStyle: 'none',
  }),
  row: (contentHeight: number): CSSProperties => ({
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: rnSpacing['sm-loose'],
    paddingRight: rnSpacing['sm-loose'],
    height: contentHeight,
  }),
  backBtn: (): CSSProperties => ({
    width: BACK_BUTTON_SIZE,
    height: BACK_BUTTON_SIZE,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  }),
  center: (): CSSProperties => ({
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  }),
  right: (): CSSProperties => ({
    minWidth: SIDE_PLACEHOLDER_WIDTH,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
  }),
  sidePlaceholder: (): CSSProperties => ({
    width: SIDE_PLACEHOLDER_WIDTH,
    flexShrink: 0,
  }),
}

const textStyles = {
  title: (tk: ReturnType<typeof getTokens>): CSSProperties => ({
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    color: tk.brand.DEFAULT,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  }),
  subtitle: (tk: ReturnType<typeof getTokens>): CSSProperties => ({
    fontSize: rnType.label.size,
    color: tk.text.secondary,
    marginTop: rnSpacing['2xs'],
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  }),
}

export function NavBar({
  title,
  subtitle,
  onBack,
  rightAction,
  transparent = false,
  className,
  colorScheme = 'light',
}: NavBarProps) {
  const tk = getTokens(colorScheme)
  const contentHeight = subtitle ? HEIGHT_WITH_SUBTITLE : HEIGHT_DEFAULT

  return (
    <div className={className} style={viewStyles.container(tk, transparent)}>
      <div style={viewStyles.row(contentHeight)}>
        {onBack ? (
          <div
            role="button"
            tabIndex={0}
            onClick={onBack}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onBack()
              }
            }}
            style={viewStyles.backBtn()}
            aria-label="返回"
          >
            <ChevronLeft size={backChevronGlyphPx()} color={tk.brand.DEFAULT} />
          </div>
        ) : (
          <div style={viewStyles.sidePlaceholder()} />
        )}

        <div style={viewStyles.center()}>
          {title ? <span style={textStyles.title(tk)}>{title}</span> : null}
          {subtitle ? <span style={textStyles.subtitle(tk)}>{subtitle}</span> : null}
        </div>

        {rightAction ? (
          <div style={viewStyles.right()}>{rightAction}</div>
        ) : (
          <div style={viewStyles.sidePlaceholder()} />
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
