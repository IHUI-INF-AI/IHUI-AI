// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { getTokens, type AppThemeMode } from '../theme/tokens'
import type { AppIcon } from '@ihui/types'

import { rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'

/**
 * Toolbar 横向操作按钮组(跨端共享层)。
 *
 * 对齐 mobile-rn/Toolbar.tsx 的"32×32 工具按钮阵列 + 分隔条"模式。
 *
 * 平台无关:
 * - 不依赖 @tarojs/* 或 react-native,使用 div/span/img + onClick
 * - active 态有独立 backgroundColor + border + boxShadow(替代 RN shadow/elevation)
 * - icon 字段:URL/绝对路径视为图片,其他短文本视为 emoji/字符
 */
export interface ToolbarItem {
  /** 唯一标识(用于 activeKey 匹配 + React key) */
  key: string
  /** 图标:http(s) URL / 绝对路径视为图片;lucide 组件;其他短文本视为 emoji/字符 */
  icon: AppIcon | string
  /** 单项激活态(activeKey 缺省时生效) */
  active?: boolean
  /** 点击回调 */
  onPress: () => void
}

export interface ToolbarProps {
  items: ToolbarItem[]
  /** 分隔条位置:在指定 key 之后插入分隔条 */
  separators?: string[]
  /** 全局激活 key(覆盖 items[].active) */
  activeKey?: string
  className?: string
  /** 已解析主题,默认 'light' */
  colorScheme?: AppThemeMode
}

/** 判断 icon 是否为图片路径(URL / 绝对路径) */
function isImagePath(icon: string): boolean {
  return /^(https?:)?\/\//.test(icon) || icon.startsWith('/')
}

const viewStyles = {
  container: (tk: ReturnType<typeof getTokens>): CSSProperties => ({
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: rnSpacing.md,
    paddingRight: rnSpacing.md,
    paddingTop: rnSpacing.sm,
    paddingBottom: rnSpacing.sm,
    backgroundColor: tk.surface.muted,
    borderRadius: rnRadius.xl,
    gap: rnSpacing.xs,
  }),
  rowItem: (): CSSProperties => ({
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  }),
  tool: (): CSSProperties => ({
    width: 32,
    height: 32,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rnRadius.xl,
  }),
  toolInactive: (): CSSProperties => ({
    backgroundColor: 'transparent',
  }),
  toolActive: (tk: ReturnType<typeof getTokens>): CSSProperties => ({
    // surface-light-exempt: 分段控件抬起滑块 —— 未选中压 muted 轨道,选中/按下抬成实底,是控件高度不是区域底色 until 2027-12-10
    backgroundColor: tk.surface.light,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: tk.border.light,
    boxShadow: 'var(--shadow-elevation-sm)',
  }),
  toolPressed: (tk: ReturnType<typeof getTokens>): CSSProperties => ({
    // surface-light-exempt: 同上,按下态滑块;与选中态同档,不能取 surface.card(深色下会沉进 muted 轨道) until 2027-12-10
    backgroundColor: tk.surface.light,
  }),
  icon: (): CSSProperties => ({
    width: 18,
    height: 18,
    objectFit: 'contain',
    display: 'block',
  }),
  separator: (): CSSProperties => ({
    // 旧版契约分隔条:§4 禁分割线,已清线只留间距(margin 维持原排布几何)
    height: 20,
    marginLeft: rnSpacing.xs,
    marginRight: rnSpacing.xs,
  }),
}

const textStyles = {
  iconEmoji: (tk: ReturnType<typeof getTokens>): CSSProperties => ({
    fontSize: rnType.title.size,
    lineHeight: '20px',
    color: tk.text.primary,
  }),
}

export function Toolbar({
  items,
  separators,
  activeKey,
  className,
  colorScheme = 'light',
}: ToolbarProps) {
  const tk = getTokens(colorScheme)
  const separatorSet = useMemo<Set<string>>(() => new Set(separators ?? []), [separators])

  return (
    <div className={className} style={viewStyles.container(tk)}>
      {items.map((item) => {
        const isActive = activeKey !== undefined ? activeKey === item.key : item.active === true
        const showSeparator = separatorSet.has(item.key)
        return (
          <div key={item.key} style={viewStyles.rowItem()}>
            <div
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              onClick={item.onPress}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  item.onPress()
                }
              }}
              style={{
                ...viewStyles.tool(),
                ...(isActive ? viewStyles.toolActive(tk) : viewStyles.toolInactive()),
              }}
            >
              {typeof item.icon === 'function' ? (
                <item.icon size={18} color={tk.text.primary} />
              ) : isImagePath(item.icon) ? (
                <img src={item.icon} alt="" style={viewStyles.icon()} />
              ) : (
                <span style={textStyles.iconEmoji(tk)}>{item.icon}</span>
              )}
            </div>
            {showSeparator ? <div style={viewStyles.separator()} /> : null}
          </div>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
