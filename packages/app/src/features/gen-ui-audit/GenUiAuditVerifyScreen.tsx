// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 审计导出包公开验签屏（App 原生，对应 Web 端 `/gen-ui-audit-verify`）。
 *
 * 与 web `app/gen-ui-audit-verify/client.tsx` 的契约逐条对齐：
 *  - 文件在端侧选＋读文本（`pickJson` 注入，共享包不碰平台 API）；
 *  - 验签 POST `/api/gen-ui/spec-events/public/verify`，body `{ package: <解析后的 JSON> }`；
 *  - 响应 `{ valid, reason, computedHash, signature }` 原样呈现；
 *  - 公开公钥走 `/api/gen-ui/spec-events/public-key`，2026-12-16 起在端内展开查看，
 *    不再打开系统浏览器。
 *
 * `GEN_UI_VERIFY_REASONS` 与 web 的 `REASON_TEXT` 十六个原因码逐条同值，单测直接读 web 文件比对。
 */
import { useCallback, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { cardSurface, Tappable, Button } from '@ihui/ui-native'
import { fetchApi } from '@ihui/api-client'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { ErrorState } from '../../components/ScreenStates'
import { FieldError } from '../../components/FieldError'

/** 校验失败原因码 → 中文解释（与 web REASON_TEXT 同源，逐条同值） */
export const GEN_UI_VERIFY_REASONS: Record<string, string> = {
  ok: '哈希、签名与导出包结构全部通过',
  package_invalid: '不是合法的导出包对象',
  exported_at_invalid: 'exportedAt 字段不合法',
  total_events_invalid: 'totalEvents 字段不合法',
  pages_invalid: 'pages 字段不合法',
  page_invalid: '某个页面缺少 specId / total / events',
  page_total_mismatch: '某个页面的 total 与 events 条数不一致',
  total_mismatch: 'totalEvents 与 pages 中的事件总数不一致',
  hash_mismatch: '按稳定序列化复算的 sha256 与包内 exportHash 不一致',
  signature_missing: '导出包没有 HMAC 或 Ed25519 签名',
  hmac_signature_missing: '导出包没有 HMAC 签名',
  hmac_signature_invalid: 'HMAC 签名不通过',
  public_signature_missing: '导出包没有 Ed25519 公钥签名',
  public_key_mismatch: 'publicKeyId 与当前公开公钥不一致',
  public_signature_invalid: 'Ed25519 公钥签名不通过',
  structure_invalid: '导出包结构不合法',
}

/** 离线复核命令（与 web 页面展示的同一条 CLI） */
export const GEN_UI_OFFLINE_CMD = [
  'pnpm --filter @ihui/api verify:gen-ui-audit-export \\',
  '  --package export.json \\',
  '  --public-key <ed25519-public.pem>',
].join('\n')

export const GEN_UI_VERIFY_REASON_KEYS: Record<string, string> = {
  ok: 'reasonOk',
  package_invalid: 'reasonPackageInvalid',
  exported_at_invalid: 'reasonExportedAtInvalid',
  total_events_invalid: 'reasonTotalEventsInvalid',
  pages_invalid: 'reasonPagesInvalid',
  page_invalid: 'reasonPageInvalid',
  page_total_mismatch: 'reasonPageTotalMismatch',
  total_mismatch: 'reasonTotalMismatch',
  hash_mismatch: 'reasonHashMismatch',
  signature_missing: 'reasonSignatureMissing',
  hmac_signature_missing: 'reasonHmacSignatureMissing',
  hmac_signature_invalid: 'reasonHmacSignatureInvalid',
  public_signature_missing: 'reasonPublicSignatureMissing',
  public_key_mismatch: 'reasonPublicKeyMismatch',
  public_signature_invalid: 'reasonPublicSignatureInvalid',
  structure_invalid: 'reasonStructureInvalid',
}

export interface PickedAuditJson {
  name: string
  text: string
}

export interface GenUiAuditVerifyScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 读取公开公钥文本（端内展示，不打开浏览器） */
  loadPublicKey: () => Promise<string>
  /** 端侧选 JSON 并读出文本；用户取消返回 null */
  pickJson: () => Promise<PickedAuditJson | null>
}

interface VerifyResult {
  valid: boolean
  reason: string
  computedHash: string | null
  signature: string
}

export function GenUiAuditVerifyScreen({
  t,
  colorScheme = 'light',
  onBack,
  loadPublicKey,
  pickJson,
}: GenUiAuditVerifyScreenProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tk), [tk])

  const [fileName, setFileName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [publicKeyBusy, setPublicKeyBusy] = useState(false)
  const [publicKeyError, setPublicKeyError] = useState<string | null>(null)

  const onTogglePublicKey = useCallback(() => {
    if (publicKey) {
      setPublicKey(null)
      return
    }
    if (publicKeyBusy) return
    setPublicKeyBusy(true)
    setPublicKeyError(null)
    void loadPublicKey()
      .then((text) => setPublicKey(text))
      .catch((e: unknown) =>
        setPublicKeyError(e instanceof Error ? e.message : t('genUiVerify.error')),
      )
      .finally(() => setPublicKeyBusy(false))
  }, [loadPublicKey, publicKey, publicKeyBusy, t])

  const verify = useCallback(
    (picked: PickedAuditJson) => {
      void (async () => {
        setBusy(true)
        setError(null)
        setResult(null)
        setFileName(picked.name)
        try {
          let parsed: unknown
          try {
            parsed = JSON.parse(picked.text)
          } catch {
            throw new Error(t('genUiVerify.notJson'))
          }
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error(t('genUiVerify.rootNotObject'))
          }
          const res = await fetchApi<VerifyResult>('/api/gen-ui/spec-events/public/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ package: parsed }),
          })
          if (!res.success || !res.data) {
            throw new Error(res.error || t('genUiVerify.requestFailed'))
          }
          setResult(res.data)
        } catch (e) {
          setError(e instanceof Error ? e.message : t('genUiVerify.error'))
        } finally {
          setBusy(false)
        }
      })()
    },
    [t],
  )

  const onPick = useCallback(() => {
    if (busy) return
    void (async () => {
      try {
        const picked = await pickJson()
        if (picked) verify(picked)
      } catch (e) {
        setError(e instanceof Error ? e.message : t('genUiVerify.error'))
      }
    })()
  }, [busy, pickJson, t, verify])

  const reasonText = (reason: string) => {
    const key = GEN_UI_VERIFY_REASON_KEYS[reason]
    return key ? t(`genUiVerify.${key}`) : t('genUiVerify.unknownReason', { reason })
  }

  return (
    <PageShell
      title={t('genUiVerify.title')}
      onBack={onBack}
      backLabel={t('genUiVerify.title')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>{t('genUiVerify.kicker')}</Text>
        <Text style={styles.subtitle}>{t('genUiVerify.subtitle')}</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('genUiVerify.step1')}</Text>
          <Text style={styles.hint}>{t('genUiVerify.step1Desc')}</Text>
          <Tappable
            onPress={onPick}
            disabled={busy}
            style={styles.dashBtn}
            accessibilityLabel={t('genUiVerify.pickFile')}
          >
            <Text style={styles.dashTitle}>
              {busy ? t('genUiVerify.picking') : t('genUiVerify.pickFile')}
            </Text>
            <Text style={styles.hint}>
              {fileName ? `${t('genUiVerify.picked')}: ${fileName}` : t('genUiVerify.step1Desc')}
            </Text>
          </Tappable>
          <View style={styles.row}>
            <Button
              variant="outline"
              size="mini"
              onPress={onTogglePublicKey}
              accessibilityLabel={t('genUiVerify.publicKey')}
            >
              <Text style={styles.smallBtnText}>
                {publicKeyBusy
                  ? t('genUiVerify.busy')
                  : publicKey
                    ? t('genUiVerify.hidePublicKey')
                    : t('genUiVerify.publicKey')}
              </Text>
            </Button>
            {fileName ? (
              <Button
                variant="outline"
                size="mini"
                onPress={() => {
                  setFileName(null)
                  setError(null)
                  setResult(null)
                }}
                accessibilityLabel={t('genUiVerify.reset')}
              >
                <Text style={styles.smallBtnText}>{t('genUiVerify.reset')}</Text>
              </Button>
            ) : null}
          </View>
          {publicKeyError ? (
            <FieldError
              message={`${t('genUiVerify.error')}: ${publicKeyError}`}
              colorScheme={colorScheme}
            />
          ) : null}
          {publicKey ? (
            <View style={styles.codeBlock}>
              <Text selectable style={styles.mono}>
                {publicKey}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('genUiVerify.step2')}</Text>

          {!result && !error && !busy ? (
            <Text style={styles.hint}>{t('genUiVerify.empty')}</Text>
          ) : null}
          {busy ? <Text style={styles.hint}>{t('genUiVerify.busy')}</Text> : null}
          {error ? (
            <ErrorState
              message={`${t('genUiVerify.error')}: ${error}`}
              colorScheme={colorScheme}
              dense
            />
          ) : null}

          {result ? (
            <View style={styles.resultBox}>
              <Text
                style={[styles.verdict, { color: result.valid ? tk.brand.cta : tk.line.danger }]}
              >
                {result.valid ? t('genUiVerify.pass') : t('genUiVerify.fail')}
              </Text>
              <Text style={styles.hint}>{reasonText(result.reason)}</Text>

              <Text style={styles.fieldLabel}>{t('genUiVerify.hashLabel')}</Text>
              <Text style={styles.mono}>{result.computedHash ?? '—'}</Text>

              <Text style={styles.fieldLabel}>{t('genUiVerify.sigLabel')}</Text>
              <Text style={styles.mono}>{result.signature}</Text>

              <Text style={styles.fieldLabel}>{t('genUiVerify.reasonLabel')}</Text>
              <Text style={styles.mono}>{result.reason}</Text>

              <Text style={styles.hint}>{t('genUiVerify.disclaimer')}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('genUiVerify.offlineTitle')}</Text>
          <Text style={styles.hint}>{t('genUiVerify.offlineDesc')}</Text>
          <View style={styles.codeBlock}>
            <Text style={styles.codeText}>{GEN_UI_OFFLINE_CMD}</Text>
          </View>
        </View>
      </ScrollView>
    </PageShell>
  )
}

const createStyles = (tk: AppThemeTokens) =>
  StyleSheet.create({
    content: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    kicker: {
      color: tk.brand.cta,
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.medium,
      letterSpacing: TYPE_TRACKING.stamp,
    },
    subtitle: {
      color: tk.text.secondary,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.size * 1.6,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.xs,
    },
    cardTitle: {
      color: tk.text.primary,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
    },
    hint: {
      color: tk.text.tertiary,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.size * 1.6,
    },
    // button-exempt: 虚线文件占位上传框，非按钮外观
    dashBtn: {
      marginTop: rnSpacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderStyle: 'dashed',
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.control,
      paddingVertical: rnSpacing.md,
      gap: rnSpacing['2xs'],
    },
    dashTitle: {
      color: tk.text.primary,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs, marginTop: rnSpacing.xs },

    smallBtnText: { color: tk.text.secondary, fontSize: rnType.caption.size },
    resultBox: { gap: rnSpacing['2xs'], marginTop: rnSpacing.xs },
    verdict: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    fieldLabel: {
      color: tk.text.tertiary,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      marginTop: rnSpacing.xs,
    },
    mono: {
      color: tk.text.primary,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontFamily: RN_FONT_FAMILIES.mono,
    },
    codeBlock: {
      marginTop: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      padding: rnSpacing.sm,
    },
    codeText: {
      color: tk.text.primary,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontFamily: RN_FONT_FAMILIES.mono,
    },
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
