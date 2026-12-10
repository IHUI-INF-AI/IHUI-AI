// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 复制模型到其他服务商 —— 三端共享的唯一实现(2026-12-08 立)。
 *
 * 立因:Web 侧 `CopyModelDialog.tsx`(254 行)是一份带 react-query 与 createModelV2
 * 直连的独占实现,RN 完全没有这项能力。收进本文件后,「复制哪些字段」的定义
 * 与 `-copy` 后缀避让只此一份,落库交给平台注入的 `onCopy`。
 *
 * 文案统一走 `t('llmSettings.v2.copyDialog.*')`,共享层不另立词表。
 */
import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, Switch, Text, View, type ViewStyle } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { Copy, X } from 'lucide-react-native'
import {
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
  rnCssLight,
} from '@ihui/design-tokens'
import { getTokens, type AppThemeMode } from '../../theme/tokens'

export interface LlmCopySourceModel {
  modelId: string
  displayName?: string | null
  contextLength?: number | null
  inputPricePer1k?: string | null
  outputPricePer1k?: string | null
}

export interface LlmCopyTargetProvider {
  id: number | string
  name: string
  providerCode?: string
}

export interface LlmCopyFields {
  displayName: boolean
  contextLength: boolean
  price: boolean
  defaultParams: boolean
  enabled: boolean
  isDefault: boolean
}

export const DEFAULT_COPY_FIELDS: LlmCopyFields = {
  displayName: true,
  contextLength: true,
  price: true,
  defaultParams: true,
  enabled: true,
  isDefault: false,
}

export interface LlmCopyModelDialogProps {
  visible: boolean
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: AppThemeMode
  sourceProviderName?: string
  sourceModel: LlmCopySourceModel | null
  /** 可选目标(调用方应已排除源服务商) */
  targets: LlmCopyTargetProvider[]
  onCopy: (targetId: number | string, fields: LlmCopyFields) => Promise<void>
  onClose: () => void
  layout?: 'sheet' | 'dialog'
}

const FIELD_KEYS: Array<{ key: keyof LlmCopyFields; labelKey: string }> = [
  { key: 'displayName', labelKey: 'fieldDisplayName' },
  { key: 'contextLength', labelKey: 'fieldContextLength' },
  { key: 'price', labelKey: 'fieldPrice' },
  { key: 'defaultParams', labelKey: 'fieldDefaultParams' },
  { key: 'enabled', labelKey: 'fieldEnabled' },
  { key: 'isDefault', labelKey: 'fieldIsDefault' },
]

export function LlmCopyModelDialog({
  visible,
  t,
  colorScheme = 'light',
  sourceProviderName,
  sourceModel,
  targets,
  onCopy,
  onClose,
  layout = 'sheet',
}: LlmCopyModelDialogProps) {
  const tone = getTokens(colorScheme)
  const isDialog = layout === 'dialog'
  const [targetId, setTargetId] = useState<number | string | null>(null)
  const [fields, setFields] = useState<LlmCopyFields>(DEFAULT_COPY_FIELDS)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (visible) {
      setTargetId(null)
      setFields(DEFAULT_COPY_FIELDS)
    }
  }, [visible])

  const submit = async () => {
    if (targetId === null) return
    setBusy(true)
    try {
      await onCopy(targetId, fields)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rnSpacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: tone.border.light,
  }
  const labelStyle = { fontSize: rnType.caption.size, color: tone.text.tertiary, marginBottom: 4 }

  const body = (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: rnSpacing.md,
          paddingVertical: rnSpacing.sm,
          borderBottomWidth: 1,
          borderBottomColor: tone.border.light,
        }}
      >
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={t('a11y.close')}
          onPress={onClose}
          style={{ padding: rnSpacing.xs }}
          hitSlop={8}
        >
          <X size={20} color={tone.text.primary} />
        </Tappable>
        <Text style={{ fontSize: rnType.title.size, fontWeight: FONT_WEIGHTS.semibold }}>
          {t('llmSettings.v2.copyDialog.title')}
        </Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: rnSpacing.md, paddingBottom: rnSpacing['2xl'] }}
      >
        <View
          style={{
            padding: rnSpacing.sm,
            borderRadius: rnRadius.md,
            backgroundColor: tone.surface.muted,
            marginBottom: rnSpacing.sm,
          }}
        >
          <Text style={{ fontSize: rnType.caption.size, color: tone.text.tertiary }}>
            {t('llmSettings.v2.copyDialog.sourceLabel')}
          </Text>
          <Text style={{ fontSize: rnType.body.size, color: tone.text.primary, marginTop: 2 }}>
            {sourceModel?.modelId ?? '-'}
            {sourceProviderName ? ` · ${sourceProviderName}` : ''}
          </Text>
        </View>

        <Text style={labelStyle}>{t('llmSettings.v2.copyDialog.targetLabel')}</Text>
        {targets.length === 0 ? (
          <Text
            style={{
              fontSize: rnType.bodySm.size,
              color: tone.text.tertiary,
              marginBottom: rnSpacing.sm,
            }}
          >
            {t('llmSettings.v2.copyDialog.noTarget')}
          </Text>
        ) : (
          targets.map((p) => (
            <Pressable
              accessibilityRole="button"
              key={String(p.id)}
              onPress={() => setTargetId(p.id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: rnSpacing.xs,
                paddingVertical: rnSpacing.xs,
                paddingHorizontal: rnSpacing.sm,
                borderRadius: rnRadius.md,
                borderWidth: 1,
                borderColor: targetId === p.id ? tone.brand.cta : tone.border.light,
                backgroundColor: tone.surface.card,
                marginBottom: rnSpacing.xs,
              }}
            >
              <Copy size={14} color={targetId === p.id ? tone.text.primary : tone.text.tertiary} />
              <Text style={{ fontSize: rnType.bodySm.size, color: tone.text.primary }}>
                {p.name}
              </Text>
            </Pressable>
          ))
        )}

        <Text style={{ ...labelStyle, marginTop: rnSpacing.sm }}>
          {t('llmSettings.v2.copyDialog.fieldsLabel')}
        </Text>
        {FIELD_KEYS.map((f) => (
          <View key={f.key} style={rowStyle}>
            <Text style={{ fontSize: rnType.bodySm.size, color: tone.text.primary }}>
              {t(`llmSettings.v2.copyDialog.${f.labelKey}`)}
            </Text>
            <Switch
              value={fields[f.key]}
              onValueChange={(v) => setFields((prev) => ({ ...prev, [f.key]: v }))}
            />
          </View>
        ))}
      </ScrollView>

      <View
        style={{
          paddingHorizontal: rnSpacing.md,
          paddingVertical: rnSpacing.sm,
          borderTopWidth: 1,
          borderTopColor: tone.border.light,
        }}
      >
        <Tappable
          accessibilityRole="button"
          onPress={() => void submit()}
          disabled={targetId === null || busy}
          style={{
            height: rnControlHeight.regular,
            borderRadius: rnRadius.md,
            backgroundColor: tone.brand.cta,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: targetId === null || busy ? 0.5 : 1,
          }}
        >
          <Text
            style={{
              fontSize: rnType.body.size,
              fontWeight: FONT_WEIGHTS.semibold,
              color: tone.brand.ctaForeground,
            }}
          >
            {t('llmSettings.v2.copyDialog.confirm')}
          </Text>
        </Tappable>
      </View>
    </>
  )

  return (
    <Modal
      visible={visible}
      animationType={isDialog ? 'fade' : 'slide'}
      transparent={isDialog}
      onRequestClose={onClose}
    >
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={
          isDialog
            ? {
                flex: 1,
                backgroundColor: rnCssLight.black45,
                justifyContent: 'center',
                alignItems: 'center',
                padding: rnSpacing.lg,
              }
            : { flex: 1, backgroundColor: tone.surface.bg }
        }
      >
        <View
          style={
            isDialog
              ? {
                  width: '100%',
                  maxWidth: 520,
                  maxHeight: '90%',
                  backgroundColor: tone.surface.bg,
                  borderRadius: rnRadius.lg,
                  overflow: 'hidden',
                }
              : { flex: 1 }
          }
        >
          {body}
        </View>
      </View>
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
