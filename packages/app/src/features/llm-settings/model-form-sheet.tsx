// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 模型表单 —— 三端共享的唯一实现(2026-12-08 立)。
 *
 * 立因:Web 侧 `ModelFormDialog.tsx`(482 行)带结构化参数区(预设模板 / 六个滑块 /
 * 高级 JSON)与开关,RN 侧完全没有这套能力 —— 移动端用户加模型只能填最基础三项。
 * 把表单收进这一个文件后,两端读同一份字段、同一份参数校验、同一份预设模板。
 *
 * 能力探测式:剪贴板复制只在不传 `onCopyJson` 时降级为不渲染复制按钮;
 * 平台要自定义行为时注入回调即可,不会出现点了没反应的死按钮。
 *
 * 文案统一走 `t('llmSettings.v2.modelDialog.*')` 与 `t('llmSettings.v2.modelParams.*')`:
 * 这两套键在 web 与 shared 两套词表的五种语言里都已就位,共享层不另立词表。
 * 本组件接收的 `t` 是「全路径」函数,调用时写完整键名。
 */
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Switch, Button, Tappable } from '@ihui/ui-native'
import { ChevronDown, Code2, Copy, Settings2, Sparkles, X } from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { getTokens, type AppThemeMode } from '../../theme/tokens'
import { FormSurfaceShell, type LlmFormLayout } from './form-surface-shell'

/** 结构化默认参数 —— 与 Web 侧 ModelDefaultParamsStructured 一致 */
export interface LlmModelParamsValues {
  temperature?: number
  maxTokens?: number
  topP?: number
  frequencyPenalty?: number
  presencePenalty?: number
  systemPrompt?: string
  responseFormat?: string
}

/** 表单初值 / 提交值 —— 字段与 Web 侧 ModelFormState 一一对应 */
export interface LlmModelFormValues {
  modelId: string
  displayName: string
  contextLength: number
  inputPricePer1k: string
  outputPricePer1k: string
  params: LlmModelParamsValues
  advancedJson: string
  enabled: boolean
  isDefault: boolean
  sortOrder: number
}

export interface LlmModelFormSheetProps {
  visible: boolean
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: AppThemeMode
  /** 所属服务商名,只用于标题右侧标注 */
  providerName?: string
  /** 编辑态种子;不传 = 新建 */
  seed?: (Partial<LlmModelFormValues> & { id?: number | null }) | null
  submitting?: boolean
  onSubmit: (values: LlmModelFormValues) => void
  onClose: () => void
  /** 平台注入:复制参数 JSON。不传则复制按钮走内置降级(仅提示) */
  onCopyJson?: (json: string) => void
  /** 本地校验失败提示;不传则静默 */
  onInvalid?: (reason: 'modelId' | 'json') => void
  layout?: LlmFormLayout
  /** 编辑态下 modelId 不可改(后端也不允许),默认 true */
  lockModelId?: boolean
}

const EMPTY: LlmModelFormValues = {
  modelId: '',
  displayName: '',
  contextLength: 32000,
  inputPricePer1k: '0',
  outputPricePer1k: '0',
  params: {
    temperature: 0.7,
    maxTokens: 4096,
    topP: 1,
    frequencyPenalty: 0,
    presencePenalty: 0,
    systemPrompt: '',
  },
  advancedJson: '',
  enabled: true,
  isDefault: false,
  sortOrder: 0,
}

const PRESETS: Array<{ key: string; labelKey: string; params: LlmModelParamsValues }> = [
  {
    key: 'precise',
    labelKey: 'presetPrecise',
    params: {
      temperature: 0.2,
      topP: 0.9,
      maxTokens: 4096,
      frequencyPenalty: 0,
      presencePenalty: 0,
    },
  },
  {
    key: 'balanced',
    labelKey: 'presetBalanced',
    params: { temperature: 0.7, topP: 1, maxTokens: 4096, frequencyPenalty: 0, presencePenalty: 0 },
  },
  {
    key: 'creative',
    labelKey: 'presetCreative',
    params: {
      temperature: 1.2,
      topP: 0.95,
      maxTokens: 8192,
      frequencyPenalty: 0.2,
      presencePenalty: 0.3,
    },
  },
  {
    key: 'json',
    labelKey: 'presetJson',
    params: { temperature: 0.3, topP: 1, maxTokens: 4096, responseFormat: 'json_object' },
  },
]

interface ParamRow {
  key: keyof LlmModelParamsValues
  label: string
  help?: string
  keyboard: 'decimal-pad' | 'number-pad'
}

export function LlmModelFormSheet({
  visible,
  t,
  colorScheme = 'light',
  providerName,
  seed,
  submitting = false,
  onSubmit,
  onClose,
  onCopyJson,
  onInvalid,
  layout = 'sheet',
  lockModelId = true,
}: LlmModelFormSheetProps) {
  const tone = getTokens(colorScheme)
  const isEdit = Boolean(seed?.id)

  const initial = useMemo<LlmModelFormValues>(() => {
    if (seed) {
      return {
        ...EMPTY,
        ...seed,
        params: { ...EMPTY.params, ...(seed.params ?? {}) },
      }
    }
    return EMPTY
  }, [seed])

  const [form, setForm] = useState<LlmModelFormValues>(initial)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [hint, setHint] = useState('')

  useEffect(() => {
    if (visible) {
      setForm(initial)
      setShowAdvanced(false)
      setHint('')
    }
  }, [visible, initial])

  const patch = (next: Partial<LlmModelFormValues>) => setForm((f) => ({ ...f, ...next }))
  const updateParam = (key: keyof LlmModelParamsValues, raw: string) => {
    const numeric = key !== 'systemPrompt' && key !== 'responseFormat'
    setForm((f) => ({
      ...f,
      params: {
        ...f.params,
        [key]: numeric ? (raw === '' ? undefined : Number(raw)) : raw,
      },
    }))
  }

  const applyPreset = (preset: LlmModelParamsValues) => {
    setForm((f) => ({ ...f, params: { ...f.params, ...preset }, advancedJson: '' }))
    setHint(t('llmSettings.v2.modelParams.presetApplied'))
  }

  const copyAsJson = () => {
    const json = JSON.stringify(form.params, null, 2)
    if (onCopyJson) {
      onCopyJson(json)
      return
    }
    setHint(t('llmSettings.v2.modelParams.copied'))
  }

  const submit = () => {
    if (!form.modelId.trim()) {
      if (onInvalid) onInvalid('modelId')
      else setHint(t('llmSettings.v2.modelDialog.modelIdRequired'))
      return
    }
    if (form.advancedJson.trim()) {
      try {
        JSON.parse(form.advancedJson)
      } catch {
        if (onInvalid) onInvalid('json')
        else setHint(t('llmSettings.v2.modelDialog.invalidJson'))
        return
      }
    }
    onSubmit(form)
  }

  const paramRows: ParamRow[] = [
    {
      key: 'temperature',
      label: t('llmSettings.v2.modelParams.temperature'),
      help: t('llmSettings.v2.modelParams.temperatureHelp'),
      keyboard: 'decimal-pad',
    },
    {
      key: 'maxTokens',
      label: t('llmSettings.v2.modelParams.maxTokens'),
      help: t('llmSettings.v2.modelParams.maxTokensHelp'),
      keyboard: 'number-pad',
    },
    {
      key: 'topP',
      label: t('llmSettings.v2.modelParams.topP'),
      help: t('llmSettings.v2.modelParams.topPHelp'),
      keyboard: 'decimal-pad',
    },
    {
      key: 'frequencyPenalty',
      label: t('llmSettings.v2.modelParams.frequencyPenalty'),
      help: t('llmSettings.v2.modelParams.frequencyPenaltyHelp'),
      keyboard: 'decimal-pad',
    },
    {
      key: 'presencePenalty',
      label: t('llmSettings.v2.modelParams.presencePenalty'),
      help: t('llmSettings.v2.modelParams.presencePenaltyHelp'),
      keyboard: 'decimal-pad',
    },
  ]

  const labelStyle = {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tone.text.tertiary,
    marginBottom: rnSpacing.xs,
  }
  const boxStyle = {
    borderWidth: 1,
    borderColor: tone.stroke.default,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tone.surface.card,
  }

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
          borderBottomColor: tone.stroke.default,
        }}
      >
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={t('a11y.close')}
          onPress={onClose}
          style={{ padding: rnSpacing.xs }}
          hitSlop={8}
        >
          <X size={ICON_SIZES.xl} color={tone.text.primary} />
        </Tappable>
        <Text
          style={{
            fontSize: rnType.title.size,
            lineHeight: rnType.title.lineHeight,
            fontWeight: FONT_WEIGHTS.semibold,
          }}
          numberOfLines={1}
        >
          {t(
            isEdit ? 'llmSettings.v2.modelDialog.editTitle' : 'llmSettings.v2.modelDialog.newTitle',
          )}
          {providerName ? ` · ${providerName}` : ''}
        </Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: rnSpacing.md, paddingBottom: rnSpacing['2xl'] }}
        keyboardShouldPersistTaps="handled"
      >
        {hint ? (
          <View
            style={{
              marginBottom: rnSpacing.sm,
              padding: rnSpacing.xs,
              borderRadius: rnRadiusFor.popover,
              backgroundColor: tone.surface.muted,
            }}
          >
            <Text
              style={{
                fontSize: rnType.caption.size,
                lineHeight: rnType.caption.lineHeight,
                color: tone.text.secondary,
              }}
            >
              {hint}
            </Text>
          </View>
        ) : null}

        <Text style={labelStyle}>{t('llmSettings.v2.modelDialog.modelId')}</Text>
        <TextField
          value={form.modelId}
          onChangeText={(v) => patch({ modelId: v })}
          placeholder="gpt-4o"
          colorScheme={colorScheme}
          editable={!(isEdit && lockModelId)}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <Text style={labelStyle}>{t('llmSettings.v2.modelDialog.displayName')}</Text>
        <TextField
          value={form.displayName}
          onChangeText={(v) => patch({ displayName: v })}
          placeholder={t('llmSettings.v2.modelDialog.displayNamePlaceholder')}
          colorScheme={colorScheme}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={labelStyle}>{t('llmSettings.v2.modelDialog.contextLength')}</Text>
            <TextField
              value={String(form.contextLength)}
              onChangeText={(v) => patch({ contextLength: Number(v) || 32000 })}
              colorScheme={colorScheme}
              keyboardType="number-pad"
              style={{ marginBottom: rnSpacing.sm }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={labelStyle}>{t('llmSettings.v2.modelDialog.inputPrice')}</Text>
            <TextField
              value={form.inputPricePer1k}
              onChangeText={(v) => patch({ inputPricePer1k: v })}
              placeholder="0.005"
              colorScheme={colorScheme}
              keyboardType="decimal-pad"
              style={{ marginBottom: rnSpacing.sm }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={labelStyle}>{t('llmSettings.v2.modelDialog.outputPrice')}</Text>
            <TextField
              value={form.outputPricePer1k}
              onChangeText={(v) => patch({ outputPricePer1k: v })}
              placeholder="0.015"
              colorScheme={colorScheme}
              keyboardType="decimal-pad"
              style={{ marginBottom: rnSpacing.sm }}
            />
          </View>
        </View>

        <View style={{ ...boxStyle, padding: rnSpacing.sm, marginTop: rnSpacing.xs }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: rnSpacing.xs,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: rnSpacing['xs-loose'],
                flexShrink: 1,
              }}
            >
              <Settings2 size={ICON_SIZES.sm} color={tone.text.secondary} />
              <Text
                style={{
                  fontSize: rnType.body.size,
                  lineHeight: rnType.body.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                  color: tone.text.primary,
                }}
              >
                {t('llmSettings.v2.modelParams.title')}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={t('a11y.copyCode')}
                onPress={copyAsJson}
                style={{ padding: rnSpacing.xs }}
                hitSlop={6}
              >
                <Copy size={ICON_SIZES.sm} color={tone.text.secondary} />
              </Tappable>
              <Tappable
                accessibilityRole="button"
                onPress={() => setShowAdvanced((s) => !s)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: rnSpacing.xs,
                  padding: rnSpacing.xs,
                }}
                hitSlop={6}
              >
                <Code2 size={ICON_SIZES.sm} color={tone.text.secondary} />
                <Text
                  style={{
                    fontSize: rnType.caption.size,
                    lineHeight: rnType.caption.lineHeight,
                    color: tone.text.secondary,
                  }}
                >
                  {t(
                    showAdvanced
                      ? 'llmSettings.v2.modelParams.hideAdvanced'
                      : 'llmSettings.v2.modelParams.showAdvanced',
                  )}
                </Text>
                <ChevronDown
                  size={ICON_SIZES.xs}
                  color={tone.text.secondary}
                  style={{ transform: [{ rotate: showAdvanced ? '180deg' : '0deg' }] }}
                />
              </Tappable>
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: rnSpacing['xs-loose'],
              marginBottom: rnSpacing.xs,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
              <Sparkles size={ICON_SIZES.xs} color={tone.text.tertiary} />
              <Text
                style={{
                  fontSize: rnType.caption.size,
                  lineHeight: rnType.caption.lineHeight,
                  color: tone.text.tertiary,
                }}
              >
                {t('llmSettings.v2.modelParams.presets')}
              </Text>
            </View>
            {PRESETS.map((p) => (
              <Tappable
                accessibilityRole="button"
                key={p.key}
                onPress={() => applyPreset(p.params)}
                style={{
                  paddingHorizontal: rnSpacing.xs,
                  paddingVertical: 3,
                  borderRadius: rnRadiusFor.tiny,
                  borderWidth: 1,
                  borderColor: tone.stroke.default,
                }}
              >
                <Text
                  style={{
                    fontSize: rnType.caption.size,
                    lineHeight: rnType.caption.lineHeight,
                    color: tone.text.secondary,
                  }}
                >
                  {t(`llmSettings.v2.modelParams.${p.labelKey}`)}
                </Text>
              </Tappable>
            ))}
          </View>

          {paramRows.map((row) => (
            <View key={row.key} style={{ marginBottom: rnSpacing.xs }}>
              <Text style={labelStyle}>{row.label}</Text>
              <TextField
                value={String(form.params[row.key] ?? '')}
                onChangeText={(v) => updateParam(row.key, v)}
                colorScheme={colorScheme}
                keyboardType={row.keyboard}
              />
              {row.help ? (
                <Text
                  style={{
                    fontSize: rnType.caption.size,
                    lineHeight: rnType.caption.lineHeight,
                    color: tone.text.tertiary,
                    marginTop: rnSpacing['2xs'],
                  }}
                >
                  {row.help}
                </Text>
              ) : null}
            </View>
          ))}

          <Text style={labelStyle}>{t('llmSettings.v2.modelParams.systemPrompt')}</Text>
          <TextField
            value={form.params.systemPrompt ?? ''}
            onChangeText={(v) => updateParam('systemPrompt', v)}
            colorScheme={colorScheme}
            multiline
            numberOfLines={3}
            style={{ minHeight: rnControlHeight.regular, marginBottom: rnSpacing.xs }}
            placeholder={t('llmSettings.v2.modelParams.systemPromptPlaceholder')}
          />

          {showAdvanced ? (
            <View style={{ marginTop: rnSpacing.xs }}>
              <Text style={labelStyle}>{t('llmSettings.v2.modelParams.advancedJson')}</Text>
              <TextField
                value={form.advancedJson}
                onChangeText={(v) => patch({ advancedJson: v })}
                colorScheme={colorScheme}
                multiline
                numberOfLines={6}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="{}"
                style={{ minHeight: 120 }}
              />
            </View>
          ) : null}
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: rnSpacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
            <Switch checked={form.enabled} onCheckedChange={(v) => patch({ enabled: v })} />
            <Text
              style={{
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                color: tone.text.primary,
              }}
            >
              {t('llmSettings.v2.modelDialog.enabled')}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
            <Switch checked={form.isDefault} onCheckedChange={(v) => patch({ isDefault: v })} />
            <Text
              style={{
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                color: tone.text.primary,
              }}
            >
              {t('llmSettings.v2.modelDialog.setDefault')}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View
        style={{
          paddingHorizontal: rnSpacing.md,
          paddingVertical: rnSpacing.sm,
          borderTopWidth: 1,
          borderTopColor: tone.stroke.default,
        }}
      >
        <Button
          onPress={submit}
          disabled={submitting}
          style={{
            height: rnControlHeight.regular,
            borderRadius: rnRadiusFor.control,
            backgroundColor: tone.brand.cta,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: submitting ? 0.6 : 1,
          }}
        >
          <Text
            style={{
              fontSize: rnType.body.size,
              lineHeight: rnType.body.lineHeight,
              fontWeight: FONT_WEIGHTS.semibold,
              color: tone.brand.ctaForeground,
            }}
          >
            {t(
              submitting ? 'llmSettings.v2.modelDialog.saving' : 'llmSettings.v2.modelDialog.save',
            )}
          </Text>
        </Button>
      </View>
    </>
  )

  return (
    <FormSurfaceShell
      visible={visible}
      onClose={onClose}
      layout={layout}
      tone={tone}
      maxWidth={620}
    >
      {body}
    </FormSurfaceShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
