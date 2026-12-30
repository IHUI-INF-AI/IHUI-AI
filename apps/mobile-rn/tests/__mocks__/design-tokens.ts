// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * @ihui/design-tokens mock for vitest/jsdom environment
 *
 * 绕过 esbuild 对 source 文件中 `export type RnTokens = typeof rnTokens` 的
 * TypeScript typeof 类型操作符解析失败问题。
 */

// ── RN tokens 数据（直接从源码复制，避免运行时引入 design-tokens）──

export const rnTokens = {
  brand: {
    DEFAULT: '#000000',
    dark: '#34D399',
  },
  surface: {
    light: '#FFFFFF',
    muted: '#F9FAFB',
    card: '#F3F4F6',
    dark: '#1F2937',
  },
  text: {
    primary: '#111827',
    secondary: '#6B7280',
    tertiary: '#9CA3AF',
    medium: '#374151',
  },
  border: {
    light: '#E5E7EB',
    medium: '#D1D5DB',
  },
  error: {
    bg: '#FEE2E2',
    text: '#B91C1C',
  },
  overlay: {
    modal: 'rgba(0,0,0,0.4)',
  },
  brandAccent: {
    light: '#ebebeb',
    DEFAULT: '#456f88',
    deep: '#4a7a96',
    foreground: '#ffffff',
    gradFrom: '#5b7f97',
    gradTo: '#456f88',
  },
  warning: {
    light: '#fffbeb',
    amberLight: '#fef3c7',
    orangeLight: '#fff7ed',
    amber: '#f59e0b',
    DEFAULT: '#d97706',
    amberText: '#92400e',
  },
  success: {
    lightest: '#f0fdf4',
    lighter: '#d1fae5',
    light: '#ecfdf5',
    DEFAULT: '#10B981',
    deep: '#16a34a',
    deepText: '#065F46',
  },
  danger: {
    light: '#fee2e2',
    DEFAULT: '#dc2626',
    bright: '#f87171',
    deepText: '#b91c1c',
  },
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
    black: '#000',
  },
} as const

export const rnLightTokens = {
  brand: { DEFAULT: '#000000', dark: '#34D399' },
  surface: { bg: '#FFFFFF', light: '#FFFFFF', muted: '#F9FAFB', card: '#F3F4F6', dark: '#1F2937' },
  text: { primary: '#111827', secondary: '#6B7280', tertiary: '#9CA3AF', medium: '#374151' },
  border: { light: '#E5E7EB', medium: '#D1D5DB' },
  stroke: {
    subtle: 'rgba(0,0,0,0.06)',
    default: 'rgba(0,0,0,0.10)',
    strong: 'rgba(0,0,0,0.18)',
    inverse: 'rgba(255,255,255,0.20)',
    field: 'rgba(0,0,0,0.14)',
    focus: '#000000',
    selected: '#4a7a96',
    danger: '#dc2626',
  },
  line: {
    divider: 'rgba(0,0,0,0.06)',
    container: 'rgba(0,0,0,0.10)',
    containerStrong: 'rgba(0,0,0,0.18)',
    inverse: 'rgba(255,255,255,0.20)',
    focus: '#000000',
    selected: '#4a7a96',
    danger: '#dc2626',
  },
  error: { bg: '#FEE2E2', text: '#B91C1C' },
  overlay: { modal: 'rgba(0,0,0,0.4)' },
  brandAccent: {
    light: '#ebebeb',
    DEFAULT: '#456f88',
    deep: '#4a7a96',
    foreground: '#ffffff',
    gradFrom: '#5b7f97',
    gradTo: '#456f88',
  },
  warning: {
    light: '#fffbeb',
    amberLight: '#fef3c7',
    orangeLight: '#fff7ed',
    amber: '#f59e0b',
    DEFAULT: '#d97706',
    amberText: '#92400e',
  },
  success: {
    lightest: '#f0fdf4',
    lighter: '#d1fae5',
    light: '#ecfdf5',
    DEFAULT: '#10B981',
    deep: '#16a34a',
    deepText: '#065F46',
  },
  danger: { light: '#fee2e2', DEFAULT: '#dc2626', bright: '#f87171', deepText: '#b91c1c' },
  vip: { gold: '#FFD700', goldEnd: '#FFAA00' },
  gray: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
    black: '#000',
  },
}

export const rnDarkTokens = {
  brand: { DEFAULT: '#FFFFFF', dark: '#34D399' },
  surface: { bg: '#1F2937', light: '#FFFFFF', muted: '#111827', card: '#374151', dark: '#0F172A' },
  text: { primary: '#F9FAFB', secondary: '#9CA3AF', tertiary: '#6B7280', medium: '#D1D5DB' },
  border: { light: '#374151', medium: '#4B5563' },
  stroke: {
    subtle: 'rgba(255,255,255,0.08)',
    default: 'rgba(255,255,255,0.12)',
    strong: 'rgba(255,255,255,0.22)',
    inverse: 'rgba(0,0,0,0.30)',
    field: 'rgba(255,255,255,0.16)',
    focus: '#FFFFFF',
    selected: '#a3c4d6',
    danger: '#ef4444',
  },
  line: {
    divider: 'rgba(255,255,255,0.08)',
    container: 'rgba(255,255,255,0.12)',
    containerStrong: 'rgba(255,255,255,0.22)',
    inverse: 'rgba(0,0,0,0.30)',
    focus: '#FFFFFF',
    selected: '#a3c4d6',
    danger: '#ef4444',
  },
  error: { bg: '#7F1D1D', text: '#FCA5A5' },
  overlay: { modal: 'rgba(0,0,0,0.6)' },
  brandAccent: {
    light: '#262626',
    DEFAULT: '#a3c4d6',
    deep: '#a3c4d6',
    foreground: '#0a0a0a',
    gradFrom: '#5b7f97',
    gradTo: '#a3c4d6',
  },
  warning: {
    light: '#451a03',
    amberLight: '#78350f',
    orangeLight: '#431407',
    amber: '#fbbf24',
    DEFAULT: '#f59e0b',
    amberText: '#fbbf24',
  },
  success: {
    lightest: '#052e16',
    lighter: '#064e3b',
    light: '#052e16',
    DEFAULT: '#10B981',
    deep: '#16a34a',
    deepText: '#86efac',
  },
  danger: { light: '#7f1d1d', DEFAULT: '#ef4444', bright: '#fca5a5', deepText: '#ff9e9e' },
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
    black: '#000',
  },
}

export function getRnTokens(theme: 'light' | 'dark') {
  return theme === 'dark' ? rnDarkTokens : rnLightTokens
}

// ── 类型定义（用显式接口替代 typeof 语法，避免 esbuild 解析失败）──

export type RnTokens = {
  brand: { DEFAULT: string; dark: string }
  surface: { light: string; muted: string; card: string; dark: string }
  text: { primary: string; secondary: string; tertiary: string; medium: string }
  border: { light: string; medium: string }
  stroke: {
    subtle: string
    default: string
    strong: string
    inverse: string
    field: string
    focus: string
    selected: string
    danger: string
  }
  line: {
    divider: string
    container: string
    containerStrong: string
    inverse: string
    focus: string
    selected: string
    danger: string
  }
  error: { bg: string; text: string }
  overlay: { modal: string }
  brandAccent: {
    light: string
    DEFAULT: string
    deep: string
    foreground: string
    gradFrom: string
    gradTo: string
  }
  warning: RnWarningTokens
  success: RnSuccessTokens
  danger: RnDangerTokens
  gray: { [k: string]: string }
}
export type RnThemeMode = 'light' | 'dark'
export type RnThemeTokens = {
  brand: { DEFAULT: string; dark: string }
  surface: { bg: string; light: string; muted: string; card: string; dark: string }
  text: { primary: string; secondary: string; tertiary: string; medium: string }
  border: { light: string; medium: string }
  stroke: {
    subtle: string
    default: string
    strong: string
    inverse: string
    field: string
    focus: string
    selected: string
    danger: string
  }
  line: {
    divider: string
    container: string
    containerStrong: string
    inverse: string
    focus: string
    selected: string
    danger: string
  }
  error: { bg: string; text: string }
  overlay: { modal: string }
  brandAccent: {
    light: string
    DEFAULT: string
    deep: string
    foreground: string
    gradFrom: string
    gradTo: string
  }
  warning: RnWarningTokens
  success: RnSuccessTokens
  danger: RnDangerTokens
  gray: { [k: string]: string }
}

export type RnSuccessTokens = {
  lightest: string
  lighter: string
  light: string
  DEFAULT: string
  deep: string
  deepText: string
}

export type RnWarningTokens = {
  light: string
  amberLight: string
  orangeLight: string
  amber: string
  DEFAULT: string
  amberText: string
}

export type RnDangerTokens = {
  light: string
  DEFAULT: string
  bright: string
  deepText: string
}

// ── token-registry 导出（mock 最小实现，测试不需要完整注册表）──

export const TOKEN_REGISTRY: Record<string, { name: string; type: string; defaultValue: string }> =
  {}
export const TOKEN_NAMES: string[] = []
export const TOKEN_COUNT = 0

export function validateTokenConsistency(): {
  consistent: boolean
  missingInCss: string[]
  valueMismatches: never[]
} {
  return { consistent: true, missingInCss: [], valueMismatches: [] }
}

export function listMissingTokens(_cssContent: string): string[] {
  return []
}

export function extractCssVars(_content: string): Map<string, string> {
  return new Map()
}

// ── 品牌暖金色板(空态/区段头/总管等共享组件直接读 rnCssLight / rnCssDark)──
// 值镜像 packages/design-tokens/src/rn-tokens.ts 的暖金纸感/墨色两套主色,只补齐组件真实用到的键。
const masterLight = {
  masterCanvas: '#fbfaf7',
  masterSurface: '#ffffff',
  masterSoft: '#f2eee7',
  masterLine: '#ded8ce',
  masterInk: '#2c2823',
  masterInkMuted: '#6d665b',
  masterInkSubtle: '#8d8579',
  masterGold: '#8a6114',
  masterGoldSoft: '#fbf1d9',
  masterGoldLine: '#e4d6bd',
} as const

const masterDark = {
  masterCanvas: '#1a1815',
  masterSurface: '#22201c',
  masterSoft: '#2a2723',
  masterLine: '#3a352e',
  masterInk: '#f0eae0',
  masterInkMuted: '#b3aa9c',
  masterInkSubtle: '#857d70',
  masterGold: '#d9a441',
  masterGoldSoft: '#3a2f1a',
  masterGoldLine: '#5a4a2a',
} as const

export const rnCssLight = {
  black20: 'rgba(0,0,0,0.2)',
  white70: 'rgba(255,255,255,0.7)',
  white80: 'rgba(255,255,255,0.8)',
  ...masterLight,
} as const

export const rnCssDark = {
  black20: 'rgba(0,0,0,0.2)',
  white70: 'rgba(255,255,255,0.7)',
  white80: 'rgba(255,255,255,0.8)',
  ...masterDark,
} as const

// ── component-props 导出 ──

export interface VipBadgeBaseProps {
  size?: 'sm' | 'md'
  label?: string
}

export type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export interface BadgeBaseProps {
  variant?: BadgeVariant
}

export type ButtonBaseVariant = 'default' | 'destructive' | 'outline' | 'ghost'

export type ButtonBaseSize = 'xs' | 'sm' | 'default' | 'lg'

export interface ButtonBaseProps {
  variant?: ButtonBaseVariant
  size?: ButtonBaseSize
}

// ── cn 工具函数 ──

export function cn(...classes: Array<string | boolean | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
