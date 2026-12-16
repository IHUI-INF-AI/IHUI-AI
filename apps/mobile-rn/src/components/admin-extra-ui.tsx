// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 管理后台原生扩展页共用小件：卡片、字段行、输入框、分段选项、按钮条。
 * 样式全部走 design-tokens 与 ui-native 唯一出口，避免在各页重复手搓。
 */
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, Input, Tappable } from '@ihui/ui-native'

export type AdminColorScheme = 'light' | 'dark'
export type AdminTk = ReturnType<typeof getTokens>

export interface AdminPageProps {
  colorScheme: AdminColorScheme
  pageKey?: string
  rawRoute?: string
  params: Record<string, string>
  query: Record<string, string>
  onOpenPage: (key: string) => void
}

/** 取不同后台页的公共主题与表单样式 */
export function useAdminUi(colorScheme: AdminColorScheme) {
  const tk = getTokens(colorScheme)
  const card = {
    backgroundColor: tk.surface.card,
    borderColor: tk.stroke.default,
    borderWidth: 1,
  }
  return { tk, card }
}

export function inputStyleOf(tk: AdminTk, multiline = false) {
  return {
    backgroundColor: tk.surface.inputBg,
    borderColor: tk.stroke.field,
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    color: tk.text.primary,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    minHeight: multiline ? 76 : undefined,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    textAlignVertical: multiline ? ('top' as const) : undefined,
  }
}

export function PageTitle({
  tk,
  title,
  subtitle,
  right,
}: {
  tk: AdminTk
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <View style={styles.titleRow}>
      <View style={styles.flex1}>
        <Text
          style={{
            color: tk.text.primary,
            fontSize: rnType.body.size,
            fontWeight: FONT_WEIGHTS.semibold,
            lineHeight: rnType.body.lineHeight,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              color: tk.text.tertiary,
              fontSize: rnType.caption.size,
              lineHeight: rnType.caption.lineHeight,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  )
}

export function CardBox({
  tk,
  card,
  children,
}: {
  tk: AdminTk
  card: { backgroundColor: string; borderColor: string; borderWidth: number }
  children: ReactNode
}) {
  return <View style={[styles.card, card, { backgroundColor: tk.surface.card }]}>{children}</View>
}

export function FieldLine({ tk, label, value }: { tk: AdminTk; label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>{label}</Text>
      <Text
        style={{
          color: tk.text.primary,
          fontSize: rnType.bodySm.size,
          lineHeight: rnType.bodySm.lineHeight,
        }}
      >
        {value}
      </Text>
    </View>
  )
}

export function Notice({
  tk,
  text,
  tone = 'danger',
}: {
  tk: AdminTk
  text: string
  tone?: 'danger' | 'muted' | 'ok'
}) {
  if (!text) return null
  const color =
    tone === 'danger' ? tk.danger.deepText : tone === 'ok' ? tk.success.deepText : tk.text.tertiary
  return <Text style={{ color, fontSize: rnType.bodySm.size }}>{text}</Text>
}

export function LabeledInput({
  tk,
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
}: {
  tk: AdminTk
  label: string
  value: string
  onChangeText: (v: string) => void
  placeholder?: string
  multiline?: boolean
  keyboardType?: 'default' | 'numeric' | 'email-address'
}) {
  return (
    <View style={styles.block}>
      <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>{label}</Text>
      <Input
        plain
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={tk.text.tertiary}
        multiline={multiline}
        keyboardType={keyboardType}
        style={inputStyleOf(tk, multiline)}
      />
    </View>
  )
}

export function InputInline({
  tk,
  value,
  onChangeText,
  placeholder,
  onSubmitEditing,
}: {
  tk: AdminTk
  value: string
  onChangeText: (v: string) => void
  placeholder: string
  onSubmitEditing?: () => void
}) {
  return (
    <Input
      plain
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={tk.text.tertiary}
      returnKeyType="search"
      onSubmitEditing={onSubmitEditing}
      style={[inputStyleOf(tk), styles.flex1]}
    />
  )
}

export function SegChips<T extends string>({
  tk,
  value,
  options,
  onChange,
}: {
  tk: AdminTk
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <View style={styles.chips}>
      {options.map((item) => {
        const on = item.value === value
        return (
          <Tappable
            key={item.value}
            onPress={() => onChange(item.value)}
            style={[
              styles.chip,
              {
                backgroundColor: on ? tk.brand.cta : tk.surface.card,
                borderColor: on ? tk.brand.cta : tk.stroke.default,
                borderWidth: 1,
              },
            ]}
          >
            <Text
              style={{
                color: on ? tk.brand.ctaForeground : tk.text.secondary,
                fontSize: rnType.caption.size,
                lineHeight: rnType.caption.lineHeight,
              }}
            >
              {item.label}
            </Text>
          </Tappable>
        )
      })}
    </View>
  )
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>
}

export function ActionButton({
  label,
  onPress,
  variant = 'default',
  loading,
  disabled,
}: {
  label: string
  onPress: () => void
  variant?: 'default' | 'outline' | 'destructive'
  loading?: boolean
  disabled?: boolean
}) {
  return (
    <Button
      variant={variant}
      size="sm"
      loading={loading}
      disabled={disabled}
      onPress={onPress}
      style={styles.actionBtn}
    >
      {label}
    </Button>
  )
}

export function LoadingLine({ tk }: { tk: AdminTk }) {
  return <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>加载中…</Text>
}

export function Divider({ tk }: { tk: AdminTk }) {
  return <View style={{ backgroundColor: tk.stroke.subtle, height: 1 }} />
}

export function asList(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[]
  const box = value as { list?: unknown; items?: unknown; rows?: unknown; data?: unknown } | null
  const nested = box?.list ?? box?.items ?? box?.rows ?? box?.data
  return Array.isArray(nested) ? (nested as Record<string, unknown>[]) : []
}

export function str(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

export function fmtDate(value: unknown): string {
  if (!value) return '—'
  const n = typeof value === 'number' ? value : Number.NaN
  const d = Number.isFinite(n) ? new Date(n) : new Date(String(value))
  if (Number.isNaN(d.getTime())) return String(value)
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function parseJsonObject(text: string): Record<string, string> {
  const clean = text.trim()
  if (!clean) return {}
  try {
    const parsed = JSON.parse(clean) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      out[k] = typeof v === 'string' ? v : String(v ?? '')
    }
    return out
  } catch {
    return {}
  }
}

const styles = StyleSheet.create({
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
  flex1: { flex: 1 },
  field: { gap: rnSpacing['2xs'] },
  block: { gap: rnSpacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  chip: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  actionBtn: { minWidth: 88 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
