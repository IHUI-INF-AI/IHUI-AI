// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 「AI 总管」操作记录抽屉（2026-12-20，对齐 Web 的 MasterOperationLogDialog）。
 *
 * 数据来自 GET /api/master/audit：当前登录用户对智能体做过的
 * 新增、修改、启停、删除、恢复与回滚，全部来自服务端审计链，换设备也能查到。
 * 只读展示；动作中文与语气判据走 `@ihui/shared/master`，不在这里另写一套。
 */
import { useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { RefreshCw, ScrollText } from 'lucide-react-native'
import { FONT_WEIGHTS, ICON_SIZES } from '@ihui/design-tokens'
import {
  MASTER_AUDIT_FILTERS,
  auditActionLabel,
  auditActionTone,
  formatMasterAuditTime,
  summarizeMasterAudit,
  type MasterAuditFilterKey,
  type MasterAuditTone,
} from '@ihui/shared/master'
import { Button, CloseButton, OptionChip, Tappable } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { ErrorToast } from '../../components/ErrorToast'
import { ErrorState } from '../../components/ScreenStates'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { createMasterOperationLogStyles } from './master-operation-log-styles'
import { useMasterOperationLog } from './use-master-operation-log'
import { useMasterT } from './master-i18n'

function toneColor(tone: MasterAuditTone, tk: AppThemeTokens): string {
  if (tone === 'success') return tk.success.deepText
  if (tone === 'warning') return tk.warning.amberText
  if (tone === 'danger') return tk.danger.deepText
  return tk.text.secondary
}

export function MasterOperationLogSheet({
  open,
  onClose,
  styles,
  tk,
  request,
  colorScheme = 'light',
  titleLabel,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  request?: MasterRequest
  colorScheme?: 'light' | 'dark'
  titleLabel?: string
}) {
  const chipPalette = {
    activeBg: tk.brand.cta,
    activeBorder: tk.line.selected,
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: tk.line.container,
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
  const t = useMasterT()
  const ownStyles = useMemo(() => createMasterOperationLogStyles(tk), [tk])
  const [category, setCategory] = useState<MasterAuditFilterKey>('all')
  const { entries, total, loading, loadingMore, error, refresh, loadMore } = useMasterOperationLog({
    request,
    open,
    category,
  })

  if (!open) return null

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.opsLog.closeA11y')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View style={ownStyles.headerRow}>
            <ScrollText size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.sheetTitle}>{titleLabel ?? t('master.opsLog.title')}</Text>
          </View>
          <Button
            variant="icon-muted"
            size="icon-sm"
            onPress={refresh}
            disabled={loading || !request}
            accessibilityLabel={t('master.opsLog.refreshA11y')}
          >
            <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
          </Button>
          <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>
        <Text style={styles.sheetHint}>{t('master.opsLog.hint')}</Text>
        <View style={ownStyles.body}>
          <View style={ownStyles.filters}>
            {MASTER_AUDIT_FILTERS.map((option) => (
              <OptionChip
                key={option.key}
                selected={category === option.key}
                role="radio"
                onPress={() => setCategory(option.key)}
                accessibilityLabel={t(`master.opsLog.filter.${option.key}`)}
                label={t(`master.opsLog.filter.${option.key}`)}
                variant="outline"
                palette={chipPalette}
              />
            ))}
          </View>
          {error && entries.length === 0 ? (
            <ErrorState
              message={t('master.opsLog.loadFailed', { error })}
              onRetry={refresh}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
              dense
            />
          ) : null}
          {error && entries.length > 0 ? (
            <ErrorToast message={t('master.opsLog.loadFailedShort', { error })} />
          ) : null}
          {!error && loading && entries.length === 0 ? (
            <Text style={styles.sheetHint}>{t('master.opsLog.loading')}</Text>
          ) : null}
          {!loading && entries.length === 0 && !error ? (
            <Text style={styles.sheetHint}>
              {category === 'all'
                ? t('master.opsLog.emptyAll')
                : t('master.opsLog.emptyCategory')}
            </Text>
          ) : null}
          {entries.length > 0 ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={ownStyles.listContent}
            >
              {entries.map((entry) => {
                const tone = auditActionTone(entry.action)
                const summary = summarizeMasterAudit(entry, t)
                return (
                  <View key={entry.id} style={ownStyles.row}>
                    <View style={ownStyles.rowHead}>
                      <Text style={[ownStyles.title, { color: toneColor(tone, tk) }]}>
                        {auditActionLabel(entry.action, t)}
                        {entry.agentName ? ` · ${entry.agentName}` : ''}
                      </Text>
                      <Text style={ownStyles.time}>{formatMasterAuditTime(entry.timestamp)}</Text>
                    </View>
                    {summary ? <Text style={ownStyles.summary}>{summary}</Text> : null}
                  </View>
                )
              })}
              {entries.length < total ? (
                <View style={ownStyles.footer}>
                  <Button
                    variant="tertiary"
                    size="sm"
                    onPress={loadMore}
                    disabled={loadingMore}
                    accessibilityLabel={t('master.opsLog.loadMoreA11y')}
                  >
                    <Text>
                      {loadingMore
                        ? t('master.opsLog.loadingMore')
                        : t('master.opsLog.loadMore', { count: total - entries.length })}
                    </Text>
                  </Button>
                </View>
              ) : null}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </>
  )
}
