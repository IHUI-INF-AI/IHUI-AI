// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 服务商表单 —— 三端共享的唯一实现(2026-12-08 立)。
 *
 * 立因:Web 侧 `apps/web/app/(main)/settings/llm/ProviderFormDialog.tsx`(381 行)
 * 与 RN 只有「BYOK 四步向导」构成两套能力 —— RN 用户能新建服务商,却改不了已有的
 * baseUrl / 分组 / 协议。把表单收敛进这一个文件后,两端读同一份字段与校验,平台差异
 * 只走注入回调(`onReadClipboard` / `onOpenDocs`)而不是各写一套 UI。
 *
 * 能力探测式:所有可选能力只在回调被传入时才渲染 —— 不传 `onReadClipboard` 就不显示
 * 「粘贴」按钮,不会出现点了没反应的死按钮。
 *
 * 文案统一走 `t('llmSettings.v2.providerDialog.*')`:这套键在 web 与 shared 两套词表
 * 的五种语言里都已就位,共享层不另立词表。
 */
import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { Check, ChevronDown, ClipboardPaste, FileText, X } from 'lucide-react-native'
import {
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
  rnCssLight,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { getTokens, type AppThemeMode } from '../../theme/tokens'

/** 表单初值 / 提交值 —— 字段与 Web 侧 ProviderFormState 一一对应 */
export interface LlmProviderFormValues {
  providerCode: string
  name: string
  apiKey: string
  baseUrlOverride: string
  apiFormat: 'openai_chat' | 'openai_responses' | 'anthropic_messages'
  providerGroup: string
  groupLabel: string
  description: string
  enabled: boolean
}

export interface LlmPlatformTemplateView {
  code: string
  name: string
  baseUrl: string
  apiFormat: string
  isOfficial?: boolean
  docsUrl?: string
}

export interface LlmProviderGroupOption {
  group: string
  groupLabel: string
}

export interface LlmProviderFormSheetProps {
  visible: boolean
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: AppThemeMode
  templates: LlmPlatformTemplateView[]
  existingGroups: LlmProviderGroupOption[]
  /** 编辑态种子;不传 = 新建 */
  seed?: (Partial<LlmProviderFormValues> & { id?: number | null }) | null
  submitting?: boolean
  onSubmit: (values: LlmProviderFormValues) => void
  onClose: () => void
  /** 平台注入:读剪贴板填入 API Key。不传则不渲染「粘贴」 */
  onReadClipboard?: () => Promise<string | null>
  /** 平台注入:打开文档链接。不传则不渲染「文档」 */
  onOpenDocs?: (url: string) => void
  /** 本地校验失败提示(名称为空 / custom 缺 Base URL);不传则静默 */
  onInvalid?: (reason: 'name' | 'baseUrl') => void
  /**
   * 外壳形态。移动端默认 'sheet'（底部整屏）；
   * 桌面浏览器传 'dialog'，渲染成居中卡片 + 半透明遮罩，
   * 避免同一份表单在 1440px 宽屏上被拉成一整片。
   */
  layout?: 'sheet' | 'dialog'
}

const EMPTY: LlmProviderFormValues = {
  providerCode: 'openai',
  name: '',
  apiKey: '',
  baseUrlOverride: '',
  apiFormat: 'openai_chat',
  providerGroup: 'default',
  groupLabel: 'default',
  description: '',
  enabled: true,
}

const API_FORMATS: LlmProviderFormValues['apiFormat'][] = [
  'openai_chat',
  'openai_responses',
  'anthropic_messages',
]

const FORMAT_LABEL: Record<string, string> = {
  openai_chat: 'OpenAI Chat',
  openai_responses: 'OpenAI Responses',
  anthropic_messages: 'Anthropic Messages',
}

/** 下拉选择的内嵌弹层 —— 共享层没有 Picker,用同族 Modal 保证三端观感一致 */
function PickerSheet({
  visible,
  title,
  options,
  selected,
  tone,
  onSelect,
  onClose,
  closeLabel,
}: {
  visible: boolean
  title: string
  options: { value: string; label: string }[]
  selected: string
  tone: ReturnType<typeof getTokens>
  onSelect: (v: string) => void
  onClose: () => void
  closeLabel: string
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        accessibilityRole="button"
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: tone.overlay.modal }}
        onPress={onClose}
      >
        <Pressable
          accessibilityRole="button"
          style={{
            backgroundColor: tone.surface.card,
            borderTopLeftRadius: rnRadius.xl,
            borderTopRightRadius: rnRadius.xl,
            maxHeight: '70%',
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: rnSpacing.md,
              paddingVertical: rnSpacing.sm,
            }}
          >
            <Text style={{ fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold }}>
              {title}
            </Text>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={onClose}
              style={{ padding: rnSpacing.xs }}
              hitSlop={8}
            >
              <X size={18} color={tone.text.secondary} />
            </Tappable>
          </View>
          <ScrollView>
            {options.map((o) => (
              <Tappable
                accessibilityRole="button"
                key={o.value}
                onPress={() => {
                  onSelect(o.value)
                  onClose()
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: rnSpacing.md,
                  minHeight: rnControlHeight.touch,
                }}
              >
                <Text style={{ fontSize: rnType.body.size, color: tone.text.primary }}>
                  {o.label}
                </Text>
                {o.value === selected ? <Check size={16} color={tone.brand.cta} /> : null}
              </Tappable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function FieldLabel({ text, tone }: { text: string; tone: ReturnType<typeof getTokens> }) {
  return (
    <Text
      style={{
        fontSize: rnType.caption.size,
        color: tone.text.secondary,
        marginBottom: rnSpacing['2xs'],
      }}
    >
      {text}
    </Text>
  )
}

export function LlmProviderFormSheet({
  visible,
  t,
  colorScheme = 'light',
  templates,
  existingGroups,
  seed,
  submitting = false,
  onSubmit,
  onClose,
  onReadClipboard,
  onOpenDocs,
  onInvalid,
  layout = 'sheet',
}: LlmProviderFormSheetProps) {
  const tone = getTokens(colorScheme)
  const isEdit = Boolean(seed?.id)
  const isDialog = layout === 'dialog'

  const initial = useMemo<LlmProviderFormValues>(() => {
    if (seed) {
      const merged = { ...EMPTY, ...seed }
      return {
        ...merged,
        apiFormat: (seed.apiFormat as LlmProviderFormValues['apiFormat']) ?? EMPTY.apiFormat,
      }
    }
    const tpl = templates[0]
    return {
      ...EMPTY,
      providerCode: tpl?.code ?? EMPTY.providerCode,
      name: tpl?.name ?? '',
      baseUrlOverride: tpl?.baseUrl ?? '',
      apiFormat: (tpl?.apiFormat as LlmProviderFormValues['apiFormat']) ?? EMPTY.apiFormat,
    }
  }, [seed, templates])

  /** 用 opening 指纹:每次打开都重置成种子值,不残留上次输入 */
  const opening = `${visible}:${seed?.id ?? 'new'}:${seed?.name ?? ''}`
  const [draft, setDraft] = useState<LlmProviderFormValues>(initial)
  const [lastOpening, setLastOpening] = useState(opening)
  if (opening !== lastOpening) {
    setLastOpening(opening)
    setDraft(initial)
  }

  const [picker, setPicker] = useState<'platform' | 'group' | 'format' | null>(null)
  const [showKey, setShowKey] = useState(false)

  const currentTpl = templates.find((x) => x.code === draft.providerCode)
  const patch = (p: Partial<LlmProviderFormValues>) => setDraft((d) => ({ ...d, ...p }))

  const handleSubmit = () => {
    if (!draft.name.trim()) {
      onInvalid?.('name')
      return
    }
    if (draft.providerCode === 'custom' && !draft.baseUrlOverride.trim()) {
      onInvalid?.('baseUrl')
      return
    }
    onSubmit({
      ...draft,
      name: draft.name.trim(),
      apiKey: draft.apiKey.trim(),
      baseUrlOverride: draft.baseUrlOverride.trim(),
    })
  }

  const platformOptions = templates.map((x) => ({
    value: x.code,
    label: x.isOfficial ? `${x.name} ★` : x.name,
  }))
  const groupOptions = [
    { value: 'default', label: t('llmSettings.v2.providerDialog.defaultGroup') },
    ...existingGroups
      .filter((g) => g.group !== 'default')
      .map((g) => ({ value: g.group, label: g.groupLabel })),
  ]
  const formatOptions: { value: string; label: string }[] = API_FORMATS.map((f) => ({
    value: f,
    label: FORMAT_LABEL[f] ?? f,
  }))

  const boxStyle = {
    borderWidth: 1,
    borderColor: tone.border.light,
    borderRadius: rnRadius.md,
    backgroundColor: tone.surface.card,
  }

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
                  maxWidth: 560,
                  maxHeight: '90%',
                  backgroundColor: tone.surface.bg,
                  borderRadius: rnRadius.lg,
                  overflow: 'hidden',
                }
              : { flex: 1 }
          }
        >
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
              {isEdit
                ? t('llmSettings.v2.providerDialog.titleEdit')
                : t('llmSettings.v2.providerDialog.title')}
            </Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView
            contentContainerStyle={{ padding: rnSpacing.md, paddingBottom: rnSpacing['2xl'] }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel text={t('llmSettings.v2.providerDialog.platform')} tone={tone} />
              <Tappable
                accessibilityRole="button"
                onPress={() => !isEdit && setPicker('platform')}
                style={{
                  ...boxStyle,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: rnSpacing.sm,
                  minHeight: rnControlHeight.regular,
                  opacity: isEdit ? 0.6 : 1,
                }}
              >
                <Text style={{ fontSize: rnType.body.size, color: tone.text.primary }}>
                  {currentTpl?.name || t('llmSettings.v2.providerDialog.platformPlaceholder')}
                </Text>
                {isEdit ? null : <ChevronDown size={16} color={tone.text.secondary} />}
              </Tappable>
              {currentTpl?.docsUrl && onOpenDocs ? (
                <Tappable
                  accessibilityRole="button"
                  onPress={() => onOpenDocs(currentTpl.docsUrl!)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}
                >
                  <FileText size={13} color={tone.text.primary} />
                  <Text style={{ fontSize: rnType.caption.size, color: tone.text.primary }}>
                    {t('llmSettings.v2.providerDialog.docs')}
                  </Text>
                </Tappable>
              ) : null}
            </View>

            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel text={t('llmSettings.v2.providerDialog.name')} tone={tone} />
              <TextField
                colorScheme={colorScheme}
                value={draft.name}
                onChangeText={(v: string) => patch({ name: v })}
                placeholder={t('llmSettings.v2.providerDialog.namePlaceholder')}
                autoCapitalize="none"
              />
            </View>

            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel text={t('llmSettings.v2.providerDialog.apiKey')} tone={tone} />
              <View style={{ flexDirection: 'row', gap: rnSpacing.xs }}>
                <View style={{ flex: 1 }}>
                  <TextField
                    colorScheme={colorScheme}
                    value={draft.apiKey}
                    onChangeText={(v: string) => patch({ apiKey: v })}
                    placeholder={
                      isEdit
                        ? t('llmSettings.v2.providerDialog.keyPlaceholderEdit')
                        : t('llmSettings.v2.providerDialog.keyPlaceholderNew')
                    }
                    secureTextEntry={!showKey}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                {onReadClipboard ? (
                  <Tappable
                    accessibilityRole="button"
                    accessibilityLabel={t('llmSettings.v2.providerDialog.pasteFromClipboard')}
                    onPress={async () => {
                      const text = await onReadClipboard()
                      if (text) patch({ apiKey: text.trim() })
                    }}
                    style={{
                      ...boxStyle,
                      width: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ClipboardPaste size={15} color={tone.text.primary} />
                  </Tappable>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ fontSize: rnType.caption.size, color: tone.text.secondary }}>
                  {isEdit ? t('llmSettings.v2.providerDialog.keyKeepEmpty') : ''}
                </Text>
                <Tappable
                  accessibilityRole="button"
                  onPress={() => setShowKey((s) => !s)}
                  hitSlop={8}
                >
                  <Text style={{ fontSize: rnType.caption.size, color: tone.text.secondary }}>
                    {showKey
                      ? t('llmSettings.v2.providerDialog.hideKey')
                      : t('llmSettings.v2.providerDialog.showKey')}
                  </Text>
                </Tappable>
              </View>
            </View>

            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel
                text={`${t('llmSettings.v2.providerDialog.baseUrl')}${
                  draft.providerCode === 'custom'
                    ? ' *'
                    : ` (${t('llmSettings.v2.providerDialog.optional')})`
                }`}
                tone={tone}
              />
              <TextField
                colorScheme={colorScheme}
                value={draft.baseUrlOverride}
                onChangeText={(v: string) => patch({ baseUrlOverride: v })}
                placeholder={currentTpl?.baseUrl || 'https://api.example.com/v1'}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </View>

            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel text={t('llmSettings.v2.providerDialog.group')} tone={tone} />
              <Tappable
                accessibilityRole="button"
                onPress={() => setPicker('group')}
                style={{
                  ...boxStyle,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: rnSpacing.sm,
                  minHeight: rnControlHeight.regular,
                }}
              >
                <Text style={{ fontSize: rnType.body.size, color: tone.text.primary }}>
                  {draft.groupLabel || draft.providerGroup}
                </Text>
                <ChevronDown size={16} color={tone.text.secondary} />
              </Tappable>
            </View>

            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel text={t('llmSettings.v2.providerDialog.protocol')} tone={tone} />
              <Tappable
                accessibilityRole="button"
                onPress={() => setPicker('format')}
                style={{
                  ...boxStyle,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: rnSpacing.sm,
                  minHeight: rnControlHeight.regular,
                }}
              >
                <Text style={{ fontSize: rnType.body.size, color: tone.text.primary }}>
                  {FORMAT_LABEL[draft.apiFormat] ?? draft.apiFormat}
                </Text>
                <ChevronDown size={16} color={tone.text.secondary} />
              </Tappable>
            </View>

            <View style={{ marginBottom: rnSpacing.sm }}>
              <FieldLabel text={t('llmSettings.v2.providerDialog.description')} tone={tone} />
              <TextField
                colorScheme={colorScheme}
                value={draft.description}
                onChangeText={(v: string) => patch({ description: v })}
                placeholder={t('llmSettings.v2.providerDialog.descriptionPlaceholder')}
                multiline
              />
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: rnSpacing.sm,
              }}
            >
              <Text style={{ fontSize: rnType.body.size, color: tone.text.primary }}>
                {t('llmSettings.v2.providerDialog.enabled')}
              </Text>
              <Switch value={draft.enabled} onValueChange={(v) => patch({ enabled: v })} />
            </View>

            <Tappable
              accessibilityRole="button"
              onPress={handleSubmit}
              disabled={submitting}
              style={{
                marginTop: rnSpacing.md,
                minHeight: rnControlHeight.touch,
                borderRadius: rnRadius.md,
                backgroundColor: tone.brand.cta,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: submitting ? 0.6 : 1,
              }}
            >
              <Text
                style={{
                  fontSize: rnType.body.size,
                  fontWeight: FONT_WEIGHTS.semibold,
                  color: tone.brand.ctaForeground,
                }}
              >
                {submitting
                  ? t('llmSettings.v2.providerDialog.saving')
                  : t('llmSettings.v2.providerDialog.save')}
              </Text>
            </Tappable>
          </ScrollView>

          <PickerSheet
            visible={picker === 'platform'}
            title={t('llmSettings.v2.providerDialog.platform')}
            options={platformOptions}
            selected={draft.providerCode}
            tone={tone}
            closeLabel={t('a11y.close')}
            onSelect={(v) => {
              const tpl = templates.find((x) => x.code === v)
              patch({
                providerCode: v,
                baseUrlOverride: tpl?.baseUrl ?? '',
                apiFormat: (tpl?.apiFormat as LlmProviderFormValues['apiFormat']) ?? 'openai_chat',
                name: draft.name || tpl?.name || '',
              })
            }}
            onClose={() => setPicker(null)}
          />

          <PickerSheet
            visible={picker === 'group'}
            title={t('llmSettings.v2.providerDialog.group')}
            options={groupOptions}
            selected={draft.providerGroup}
            tone={tone}
            closeLabel={t('a11y.close')}
            onSelect={(v) => {
              const matched = existingGroups.find((g) => g.group === v)
              patch({ providerGroup: v, groupLabel: matched?.groupLabel ?? v })
            }}
            onClose={() => setPicker(null)}
          />

          <PickerSheet
            visible={picker === 'format'}
            title={t('llmSettings.v2.providerDialog.protocol')}
            options={formatOptions}
            selected={draft.apiFormat}
            tone={tone}
            closeLabel={t('a11y.close')}
            onSelect={(v) => patch({ apiFormat: v as LlmProviderFormValues['apiFormat'] })}
            onClose={() => setPicker(null)}
          />
        </View>
      </View>
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
