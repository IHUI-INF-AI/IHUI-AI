// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 批量导入/导出 —— 三端共享的唯一实现(2026-12-08 立)。
 *
 * 立因:Web 侧 `BulkImportExportDialog.tsx`(397 行)绑着 react-query 缓存读、
 * Blob 下载与 `<input type=file>`,整套只有桌面能用;RN 侧完全没有这项能力。
 * 收进本文件后,序列化与反序列化(版本校验 / 脱敏 / ENV 生成)只此一份,
 * 平台差异全部走注入:
 *   - `onExport(filename, content, mime)` —— Web 走 Blob + a.download,RN 走 Share
 *   - `onPickFile()` —— Web 弹文件选择框,RN 走 DocumentPicker
 *   - `onImport(bundle, report)` —— 平台自己决定怎么落库(逐个 create 或批量)
 * 任何一项不传就降级:导出仍可复制文本,导入仍可粘贴文本。
 *
 * 文案统一走 `t('llmSettings.v2.bulk.*')`,共享层不另立词表。
 */
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View, type ViewStyle } from 'react-native'
import { Button, Tappable } from '@ihui/ui-native'
import { Download, FileJson, Upload, X } from 'lucide-react-native'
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

/** 导出/导入的 provider 载体 —— 与 Web 侧 UserLlmProvider 的必需子集对齐 */
export interface LlmBulkProvider {
  providerCode: string
  name: string
  apiFormat: string
  baseUrl: string
  providerGroup?: string | null
  groupLabel?: string | null
  description?: string | null
  enabled: boolean
  models?: Array<{
    modelId: string
    displayName?: string | null
    contextLength: number
    inputPricePer1k: string
    outputPricePer1k: string
    defaultParams?: Record<string, unknown> | null
    enabled: boolean
    isDefault: boolean
  }>
}

export interface LlmBulkBundle {
  version: 2
  exportedAt: string
  providers: Array<{
    providerCode: string
    name: string
    apiFormat: string
    baseUrl: string
    providerGroup: string
    groupLabel: string
    description: string
    enabled: boolean
    models: Array<{
      modelId: string
      displayName: string
      contextLength: number
      inputPricePer1k: string
      outputPricePer1k: string
      defaultParams: Record<string, unknown>
      enabled: boolean
      isDefault: boolean
    }>
  }>
}

export interface LlmBulkImportReport {
  providers: number
  models: number
  errors: string[]
}

export interface LlmBulkDialogProps {
  visible: boolean
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: AppThemeMode
  providers: LlmBulkProvider[]
  /** 平台注入:把内容交出去(下载/分享/复制)。不传则只提示已生成 */
  onExport?: (filename: string, content: string, mime: string) => void
  /** 平台注入:选一个本地文件并把文本回灌。不传则不渲染「选择文件」 */
  onPickFile?: () => Promise<string | null>
  /** 提交导入。平台自己决定怎么落库 */
  onImport: (bundle: LlmBulkBundle) => Promise<LlmBulkImportReport>
  onComplete?: (report: LlmBulkImportReport) => void
  onClose: () => void
  layout?: LlmFormLayout
}

export function buildBundle(providers: LlmBulkProvider[]): LlmBulkBundle {
  const mapped = providers.map((p) => ({
    providerCode: p.providerCode,
    name: p.name,
    apiFormat: p.apiFormat,
    baseUrl: p.baseUrl,
    providerGroup: p.providerGroup ?? 'default',
    groupLabel: p.groupLabel ?? '',
    description: p.description ?? '',
    enabled: p.enabled,
    models: (p.models ?? []).map((m) => ({
      modelId: m.modelId,
      displayName: m.displayName ?? '',
      contextLength: m.contextLength,
      inputPricePer1k: m.inputPricePer1k,
      outputPricePer1k: m.outputPricePer1k,
      defaultParams: m.defaultParams ?? {},
      enabled: m.enabled,
      isDefault: m.isDefault,
    })),
  }))
  return { version: 2, exportedAt: new Date().toISOString(), providers: mapped }
}

export function buildEnvFile(providers: LlmBulkProvider[]): string {
  const lines: string[] = [
    '# IHUI-AI LLM Configuration Export',
    '# NOTE: API Keys are placeholders — fill in your actual keys before use.',
    '',
  ]
  for (const p of providers) {
    const prefix = p.providerCode.toUpperCase().replace(/[^A-Z0-9]/g, '_')
    lines.push(`# ${p.name}`)
    lines.push(`${prefix}_API_KEY=<your-api-key>`)
    if (p.baseUrl) lines.push(`${prefix}_BASE_URL=${p.baseUrl}`)
    const models = p.models ?? []
    if (models.length > 0 && models[0]?.modelId) lines.push(`${prefix}_MODEL=${models[0].modelId}`)
    lines.push('')
  }
  return lines.join('\n')
}

export function parseBundle(text: string): LlmBulkBundle {
  const bundle = JSON.parse(text.trim()) as LlmBulkBundle
  if (!bundle || bundle.version !== 2 || !Array.isArray(bundle.providers)) {
    throw new Error('schema mismatch')
  }
  return bundle
}

export function LlmBulkDialog({
  visible,
  t,
  colorScheme = 'light',
  providers,
  onExport,
  onPickFile,
  onImport,
  onComplete,
  onClose,
  layout = 'sheet',
}: LlmBulkDialogProps) {
  const tone = getTokens(colorScheme)

  const [tab, setTab] = useState<'export' | 'import'>('export')
  const [format, setFormat] = useState<'json' | 'env'>('json')
  const [importText, setImportText] = useState('')
  const [parsed, setParsed] = useState<LlmBulkBundle | null>(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('')

  useEffect(() => {
    if (!visible) {
      setImportText('')
      setParsed(null)
      setTab('export')
      setFormat('json')
      setHint('')
    }
  }, [visible])

  const counts = useMemo(() => {
    const totalModels = providers.reduce((acc, p) => acc + (p.models?.length ?? 0), 0)
    return { providers: providers.length, models: totalModels }
  }, [providers])

  const doExport = () => {
    const dateStr = new Date().toISOString().slice(0, 10)
    if (format === 'env') {
      const content = buildEnvFile(providers)
      if (onExport) onExport(`llm-configs-${dateStr}.env`, content, 'text/plain')
      else setHint(t('llmSettings.v2.bulk.exportSuccess', { count: counts.providers, models: 0 }))
      return
    }
    const bundle = buildBundle(providers)
    const content = JSON.stringify(bundle, null, 2)
    if (onExport) onExport(`llm-configs-${dateStr}.json`, content, 'application/json')
    else
      setHint(
        t('llmSettings.v2.bulk.exportSuccess', { count: counts.providers, models: counts.models }),
      )
  }

  const doParse = () => {
    try {
      const bundle = parseBundle(importText)
      setParsed(bundle)
      setHint(
        t('llmSettings.v2.bulk.importSuccess', {
          providers: bundle.providers.length,
          models: bundle.providers.reduce((acc, p) => acc + p.models.length, 0),
        }),
      )
    } catch {
      setParsed(null)
      setHint(t('llmSettings.v2.bulk.invalidJson'))
    }
  }

  const doImport = async () => {
    if (!parsed) return
    setBusy(true)
    try {
      const report = await onImport(parsed)
      onComplete?.(report)
      onClose()
    } catch (e) {
      setHint((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const tabStyle = (active: boolean): ViewStyle => ({
    flex: 1,
    height: rnControlHeight.compact,
    borderRadius: rnRadiusFor.chip,
    borderWidth: 1,
    borderColor: active ? tone.brand.cta : tone.stroke.default,
    backgroundColor: active ? tone.brand.cta : tone.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: rnSpacing['xs-loose'],
  })
  const tabTextStyle = (active: boolean) => ({
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: active ? tone.brand.ctaForeground : tone.text.secondary,
  })
  const btnStyle: ViewStyle = {
    height: rnControlHeight.regular,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tone.brand.cta,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: rnSpacing.sm,
  }
  const labelStyle = {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tone.text.tertiary,
    marginBottom: rnSpacing.xs,
  }

  const header = (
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
      >
        {t(
          tab === 'export' ? 'llmSettings.v2.bulk.exportTitle' : 'llmSettings.v2.bulk.importTitle',
        )}
      </Text>
      <View style={{ width: 28 }} />
    </View>
  )

  const body = (
    <>
      {header}
      <ScrollView
        contentContainerStyle={{ padding: rnSpacing.md, paddingBottom: rnSpacing['2xl'] }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: 'row', gap: rnSpacing.xs, marginBottom: rnSpacing.sm }}>
          <Tappable
            accessibilityRole="button"
            style={tabStyle(tab === 'export')}
            onPress={() => setTab('export')}
          >
            <Download
              size={ICON_SIZES.sm}
              color={tab === 'export' ? tone.brand.ctaForeground : tone.text.secondary}
            />
            <Text style={tabTextStyle(tab === 'export')}>{t('llmSettings.v2.bulk.export')}</Text>
          </Tappable>
          <Tappable
            accessibilityRole="button"
            style={tabStyle(tab === 'import')}
            onPress={() => setTab('import')}
          >
            <Upload
              size={ICON_SIZES.sm}
              color={tab === 'import' ? tone.brand.ctaForeground : tone.text.secondary}
            />
            <Text style={tabTextStyle(tab === 'import')}>{t('llmSettings.v2.bulk.import')}</Text>
          </Tappable>
        </View>

        {hint ? (
          <View
            style={{
              padding: rnSpacing.xs,
              borderRadius: rnRadiusFor.popover,
              backgroundColor: tone.surface.muted,
              marginBottom: rnSpacing.sm,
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

        {tab === 'export' ? (
          <View>
            <Text
              style={{
                fontSize: rnType.bodySm.size,
                color: tone.text.secondary,
                marginBottom: rnSpacing.xs,
              }}
            >
              {t('llmSettings.v2.bulk.exportDesc', {
                count: counts.providers,
                models: counts.models,
              })}
            </Text>
            <Text style={labelStyle}>{t('llmSettings.v2.bulk.formatLabel')}</Text>
            <View style={{ flexDirection: 'row', gap: rnSpacing.xs }}>
              {(['json', 'env'] as const).map((f) => (
                <Tappable
                  accessibilityRole="button"
                  key={f}
                  onPress={() => setFormat(f)}
                  style={{
                    flex: 1,
                    height: rnControlHeight.compact,
                    borderRadius: rnRadiusFor.chip,
                    borderWidth: 1,
                    borderColor: format === f ? tone.brand.cta : tone.stroke.default,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: rnSpacing['xs-loose'],
                    backgroundColor: tone.surface.card,
                  }}
                >
                  <FileJson
                    size={ICON_SIZES.sm}
                    color={format === f ? tone.brand.cta : tone.text.tertiary}
                  />
                  <Text
                    style={{
                      fontSize: rnType.bodySm.size,
                      lineHeight: rnType.bodySm.lineHeight,
                      color: format === f ? tone.text.primary : tone.text.tertiary,
                    }}
                  >
                    {f === 'json' ? 'JSON' : 'ENV'}
                  </Text>
                </Tappable>
              ))}
            </View>
            <Button style={{ marginTop: rnSpacing.sm }} onPress={doExport}>
              <Text
                style={{
                  fontSize: rnType.body.size,
                  lineHeight: rnType.body.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                  color: tone.brand.ctaForeground,
                }}
              >
                {t('llmSettings.v2.bulk.exportAction')}
              </Text>
            </Button>
          </View>
        ) : (
          <View>
            <Text
              style={{
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                color: tone.text.secondary,
                marginBottom: rnSpacing.xs,
              }}
            >
              {t('llmSettings.v2.bulk.importDesc')}
            </Text>
            {onPickFile ? (
              <Tappable
                accessibilityRole="button"
                onPress={async () => {
                  const text = await onPickFile()
                  if (text) {
                    setImportText(text)
                    setHint(t('llmSettings.v2.bulk.fileLoaded'))
                  }
                }}
                style={{
                  height: rnControlHeight.compact,
                  borderRadius: rnRadiusFor.control,
                  borderWidth: 1,
                  borderColor: tone.stroke.default,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: rnSpacing.xs,
                }}
              >
                <Text
                  style={{
                    fontSize: rnType.bodySm.size,
                    lineHeight: rnType.bodySm.lineHeight,
                    color: tone.text.secondary,
                  }}
                >
                  {t('llmSettings.v2.bulk.pickFile')}
                </Text>
              </Tappable>
            ) : null}
            <TextField
              value={importText}
              onChangeText={(v) => {
                setImportText(v)
                setParsed(null)
              }}
              colorScheme={colorScheme}
              multiline
              numberOfLines={8}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder='{"version":2,"providers":[...]}'
              style={{ minHeight: 160 }}
            />
            <Button
              className="h-auto px-0"
              accessibilityRole="button"
              style={{ ...btnStyle, backgroundColor: tone.surface.muted }}
              onPress={doParse}
            >
              <Text
                style={{
                  fontSize: rnType.body.size,
                  lineHeight: rnType.body.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                  color: tone.text.primary,
                }}
              >
                {t('llmSettings.v2.bulk.parseAction')}
              </Text>
            </Button>
            <Button
              style={{ marginTop: rnSpacing.sm }}
              disabled={!parsed || busy}
              onPress={() => void doImport()}
            >
              <Text
                style={{
                  fontSize: rnType.body.size,
                  lineHeight: rnType.body.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                  color: tone.brand.ctaForeground,
                }}
              >
                {t('llmSettings.v2.bulk.importAction')}
              </Text>
            </Button>
          </View>
        )}
      </ScrollView>
    </>
  )

  return (
    <FormSurfaceShell
      visible={visible}
      onClose={onClose}
      layout={layout}
      tone={tone}
      maxWidth={680}
    >
      {body}
    </FormSurfaceShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
