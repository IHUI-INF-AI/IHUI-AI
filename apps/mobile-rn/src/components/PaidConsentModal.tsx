// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 付费模型运行时授权确认弹窗中文文案(产品定为中文单语) until 2027-06-30

import { toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { AppModal } from './common/AppModal'
import BlockLoading from './common/Loading'
import { Button, Checkbox, Tappable, cardSurfaceRaised } from '@ihui/ui-native'
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { useDialogMaxHeightStyle } from '../lib/use-dialog-height'
import { apiOrThrow } from '@ihui/api-client'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { FieldError } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../theme/active-tokens'
import {
  storePaidConsentToken,
  useAiPaidConsentStore,
  type PaidConsentModel,
} from '../stores/ai-paid-consent'

interface PolicyChannel {
  id: number
  name: string
  providerCode: string
  models: Array<{ modelId: string; displayName: string | null }>
}

interface CatalogData {
  channels: PolicyChannel[]
}

const PROVIDER_LABELS: Record<string, string> = {
  tencent: '腾讯混元（平台直连）',
  dashscope: '通义千问 / 万相（平台直连）',
  doubao: '豆包（平台直连）',
  gemini: 'Gemini（平台直连）',
  kling: '可灵（平台直连）',
  suno: 'Suno（平台直连）',
  sora2: 'Sora（平台直连）',
  jimeng4: '即梦（平台直连）',
  volcengine: '火山引擎（平台直连）',
  swiftapi_image: '智汇AI 生图',
  platform: '平台付费通道',
}

function entryKey(providerCode: string, modelId: string): string {
  return `${providerCode.toLowerCase()}\u0000${modelId.toLowerCase()}`
}

function normalizeModel(model: string): string {
  return model.trim().toLowerCase()
}

function modelMatches(requested: string, candidate: string): boolean {
  const req = normalizeModel(requested)
  const cand = normalizeModel(candidate)
  if (!req || !cand) return false
  if (req === cand) return true
  const tail = req.includes('/') ? req.slice(req.lastIndexOf('/') + 1) : req
  return tail === cand || req === cand.slice(cand.lastIndexOf('/') + 1)
}

function findModel(
  channels: PolicyChannel[],
  modelId: string,
  providerHint?: string,
): { channel: PolicyChannel; modelId: string } | null {
  const wanted = (providerHint ?? '').trim().toLowerCase()
  const ordered = wanted
    ? [
        ...channels.filter((ch) => ch.providerCode.toLowerCase() === wanted),
        ...channels.filter((ch) => ch.providerCode.toLowerCase() !== wanted),
      ]
    : channels
  for (const channel of ordered) {
    for (const model of channel.models) {
      if (modelMatches(modelId, model.modelId)) return { channel, modelId: model.modelId }
    }
  }
  return null
}

export function PaidConsentModal(): React.JSX.Element | null {
  const request = useAiPaidConsentStore((s) => s.request)
  const close = useAiPaidConsentStore((s) => s.close)
  const open = Boolean(request)

  const [catalog, setCatalog] = React.useState<CatalogData | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState('')
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [showAll, setShowAll] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState('')
  const initializedSig = React.useRef('')
  const modalMaxHeightStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)

  const requiredModels = React.useMemo<PaidConsentModel[]>(() => {
    const explicit = (request?.requiredModels ?? []).filter((item) => item.modelId.trim())
    if (explicit.length > 0) {
      const seen = new Set<string>()
      return explicit.filter((item) => {
        const key = entryKey(item.providerCode || 'platform', item.modelId)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    }
    if (request?.modelId) {
      return [{ providerCode: request.providerCode || 'platform', modelId: request.modelId }]
    }
    return []
  }, [request])

  React.useEffect(() => {
    setSelected(new Set())
    setShowAll(false)
    setSaveError('')
    setCatalog(null)
    setLoadError('')
    if (!open) {
      initializedSig.current = ''
      return
    }
    let cancelled = false
    setLoading(true)
    void apiOrThrow<CatalogData>('/api/ai/paid-channel-catalog')
      .then((data) => {
        if (!cancelled) setCatalog(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(toFriendlyOr(err, '加载失败，请稍后重试'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, request])

  const allChannels = React.useMemo<PolicyChannel[]>(() => {
    const base = (catalog?.channels ?? []).map((channel) => ({
      ...channel,
      models: [...channel.models],
    }))
    for (const required of requiredModels) {
      if (findModel(base, required.modelId, required.providerCode)) continue
      const providerCode = required.providerCode || 'platform'
      let channel = base.find(
        (item) => item.providerCode.toLowerCase() === providerCode.toLowerCase(),
      )
      if (!channel) {
        channel = {
          id: -1,
          name: PROVIDER_LABELS[providerCode.toLowerCase()] ?? providerCode,
          providerCode,
          models: [],
        }
        base.push(channel)
      }
      if (!channel.models.some((model) => modelMatches(required.modelId, model.modelId))) {
        channel.models.push({ modelId: required.modelId, displayName: null })
      }
    }
    return base
  }, [catalog, requiredModels])

  const requiredKeys = React.useMemo(() => {
    const keys: string[] = []
    const seen = new Set<string>()
    for (const required of requiredModels) {
      const found = findModel(allChannels, required.modelId, required.providerCode)
      if (!found) continue
      const key = entryKey(found.channel.providerCode, found.modelId)
      if (seen.has(key)) continue
      seen.add(key)
      keys.push(key)
    }
    return keys
  }, [allChannels, requiredModels])

  const initSig = React.useMemo(() => {
    if (!open) return ''
    return `${requiredKeys.join('|')}|${catalog ? 'catalog' : 'pending'}`
  }, [open, requiredKeys, catalog])

  React.useEffect(() => {
    if (!open || requiredKeys.length === 0) return
    if (initializedSig.current === initSig) return
    initializedSig.current = initSig
    setSelected(new Set(requiredKeys))
  }, [open, requiredKeys, initSig])

  const requiredKeySet = React.useMemo(() => new Set(requiredKeys), [requiredKeys])
  const shownChannels = React.useMemo(() => {
    if (showAll) return allChannels
    return allChannels
      .map((channel) => ({
        ...channel,
        models: channel.models.filter((model) =>
          requiredKeySet.has(entryKey(channel.providerCode, model.modelId)),
        ),
      }))
      .filter((channel) => channel.models.length > 0)
  }, [allChannels, requiredKeySet, showAll])

  const missingRequired = requiredKeys.filter((key) => !selected.has(key))
  const canSubmit = requiredKeys.length > 0 && missingRequired.length === 0 && !saving

  const toggle = (key: string): void => {
    setSaveError('')
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const onConfirm = async (): Promise<void> => {
    if (!canSubmit) return
    const allowedModels: PaidConsentModel[] = []
    for (const channel of allChannels) {
      for (const model of channel.models) {
        if (selected.has(entryKey(channel.providerCode, model.modelId))) {
          allowedModels.push({ providerCode: channel.providerCode, modelId: model.modelId })
        }
      }
    }
    setSaving(true)
    setSaveError('')
    try {
      const result = await apiOrThrow<{ token: string; expiresIn: number }>(
        '/api/ai/paid-channel-consent',
        {
          method: 'POST',
          body: JSON.stringify({ allowedModels }),
        },
      )
      const allRequiredCovered = requiredKeys.every((key) => selected.has(key))
      if (allRequiredCovered) {
        storePaidConsentToken(result.token, result.expiresIn, allowedModels)
      }
      const retry = request?.onRetry
      close()
      if (allRequiredCovered && retry) await retry()
    } catch (err) {
      setSaveError(toFriendlyOr(err, '确认失败，请稍后重试'))
    } finally {
      setSaving(false)
    }
  }

  if (!open || !request) return null

  const primaryName =
    requiredModels.map((item) => item.modelId).join('、') || request.modelId || '未能识别模型名'

  return (
    <AppModal
      visible={open}
      variant="fade"
      statusBarTranslucent={false}
      onRequestClose={() => {
        if (!saving) close()
      }}
    >
      <View style={styles.modalRoot}>
        <View style={[styles.modalCard, modalMaxHeightStyle]}>
          <Text style={styles.modalTitle}>需要你同意使用付费模型</Text>
          <Text style={styles.modalDesc}>
            AI
            这次请求用到了平台付费模型。平台默认全部拦截，只有你在这里同意并勾选的模型才能用于本次请求。
          </Text>

          <View style={styles.requestBox}>
            <Text style={styles.caption}>本次 AI 请求的模型</Text>
            <Text style={styles.modelName}>{primaryName}</Text>
            {requiredModels.length > 1 ? (
              <Text style={styles.caption}>本次需要同时勾选以上全部模型才能继续</Text>
            ) : null}
          </View>

          {loading ? <BlockLoading text="正在加载付费模型清单…" /> : null}
          <FieldError
            message={loadError ? `模型清单加载失败：${loadError}` : null}
            colorScheme={currentRnTheme()}
          />

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {shownChannels.map((channel) => (
              <View key={channel.providerCode} style={styles.channelBlock}>
                <Text style={styles.channelName}>{channel.name}</Text>
                {channel.models.map((model) => {
                  const key = entryKey(channel.providerCode, model.modelId)
                  const checked = selected.has(key)
                  const required = requiredKeySet.has(key)
                  return (
                    <Tappable
                      key={key}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => toggle(key)}
                      style={styles.modelRow}
                    >
                      <Checkbox checked={checked} />
                      <View style={styles.modelTextWrap}>
                        <Text style={styles.modelLabel}>
                          {model.displayName || model.modelId}
                          {required ? '（本次需要）' : ''}
                        </Text>
                        <Text style={styles.caption}>{model.modelId}</Text>
                      </View>
                    </Tappable>
                  )
                })}
              </View>
            ))}
          </ScrollView>

          {allChannels.length > requiredKeys.length ? (
            <Button
              variant="ghost"
              size="mini"
              className="h-auto"
              onPress={() => setShowAll((prev) => !prev)}
              style={styles.expandBtn}
              accessibilityLabel={showAll ? '只看本次需要的模型' : '展开全部付费模型'}
            >
              <Text style={styles.linkText}>
                {showAll ? '只看本次需要的模型' : '展开全部付费模型'}
              </Text>
            </Button>
          ) : null}

          {missingRequired.length > 0 ? (
            <Text style={styles.warningText}>
              要同意本次请求，请保留本次需要模型的勾选；不想使用可以点「暂不允许」。
            </Text>
          ) : null}
          <FieldError message={saveError} colorScheme={currentRnTheme()} />

          <View style={styles.modalActions}>
            <Button
              variant="ghost"
              size="regular"
              disabled={saving}
              onPress={close}
              accessibilityLabel="暂不允许"
            >
              暂不允许
            </Button>
            <Button
              variant="default"
              size="regular"
              loading={saving}
              disabled={!canSubmit}
              onPress={() => {
                void onConfirm()
              }}
              accessibilityLabel="同意并继续"
              style={styles.actionBtn}
            >
              同意并继续
            </Button>
          </View>
        </View>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: tokens.overlay.modal,
    justifyContent: 'center',
    padding: rnSpacing.lg,
  },
  modalCard: {
    ...cardSurfaceRaised(tokens, 'subtle'),
    // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull) 叠加数值上限
    gap: rnSpacing.xs,
    padding: rnSpacing.lg,
  },
  modalTitle: {
    color: tokens.text.primary,
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  modalDesc: {
    color: tokens.text.secondary,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.body.lineHeight,
  },
  requestBox: {
    padding: rnSpacing.sm,
    gap: rnSpacing['2xs'],
  },
  caption: {
    color: tokens.text.secondary,
    fontSize: rnType.caption.size,
  },
  modelName: {
    color: tokens.text.primary,
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.medium,
  },
  list: {
    maxHeight: 260,
  },
  listContent: {
    gap: rnSpacing.xs,
    paddingVertical: rnSpacing.xs,
  },
  channelBlock: {
    padding: rnSpacing.sm,
    gap: rnSpacing.xs,
  },
  channelName: {
    color: tokens.text.primary,
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  modelTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  modelLabel: {
    color: tokens.text.primary,
    fontSize: rnType.bodySm.size,
  },
  warningText: {
    color: tokens.warning.amberText,
    fontSize: rnType.caption.size,
  },
  expandBtn: {
    paddingVertical: rnSpacing.xs,
  },
  linkText: {
    color: tokens.text.secondary,
    fontSize: rnType.caption.size,
    textDecorationLine: 'underline',
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: rnSpacing.sm,
    marginTop: rnSpacing.sm,
  },
  actionBtn: {
    minWidth: 88,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
