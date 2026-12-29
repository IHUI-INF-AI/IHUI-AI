// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 经营账本（共享屏，2026-12-17 立）。
 *
 * 一人公司路线：把三路接口折出来的总账、员工产出与排班摆在一屏：
 * 近 7 天派了多少活、成功率、消耗多少积分与 Token、按活种分布、谁在产出谁还没派过活。
 * 纯逻辑（折算/文案/判据）全在 `@ihui/shared/master`；宿主只负责取数与导航。
 * 读不到就写「读不到」，绝不把读不到画成 0。
 */
import { useMemo } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { RefreshCw } from 'lucide-react-native'

import { Button, Refreshable } from '@ihui/ui-native'
import {
  buildLedgerPrompt,
  buildWakeIdlePrompt,
  costText,
  employeeText,
  EMPLOYEE_LIMIT,
  idleLedgerEmployees,
  modeLabel,
  percentText,
  tokenText,
  type MasterLedger,
} from '@ihui/shared/master'
import { PageShell } from '../../components/PageShell'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { getTokens } from '../../theme/tokens'
import { createMasterOpsStyles } from './master-ops-styles'
import { FieldError } from '../../components/FieldError'
import { EmptyState } from '../../components/ScreenStates'
import type { TFunction } from '../../types'
import { useMasterT } from './master-i18n'

interface MasterLedgerScreenProps {
  colorScheme: 'light' | 'dark'
  ledger: MasterLedger
  loading?: boolean
  onRefresh?: () => void
  onBack?: () => void
  onAskMaster?: (text: string) => void
  onOpenExpand?: () => void
  onOpenMonetize?: () => void
  testID?: string
}

function nextRunText(iso: string | null, t: TFunction): string {
  if (!iso) return t('master.ledger.nextRunNone')
  const text = iso.replace('T', ' ').slice(0, 16)
  return t('master.ledger.nextRunAt', { time: text })
}

export function MasterLedgerScreen({
  colorScheme,
  ledger,
  loading = false,
  onRefresh,
  onBack,
  onAskMaster,
  onOpenExpand,
  onOpenMonetize,
  testID,
}: MasterLedgerScreenProps) {
  const t = useMasterT()
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createMasterOpsStyles(tk), [tk])
  const { summary, employees, staff, roster, schedule, unavailable, settled } = ledger
  const showNumbers = settled && !unavailable && summary !== null
  const active = employees.filter((e) => e.runs7d > 0)
  const shown = active.slice(0, EMPLOYEE_LIMIT)
  const hiddenActive = active.length - shown.length
  const idleCount = staff.length - active.length
  const idleEmployees = idleLedgerEmployees(employees)
  const wakePrompt = buildWakeIdlePrompt(employees, t)

  return (
    <PageShell
      colorScheme={colorScheme}
      title={t('master.ledger.title')}
      onBack={onBack}
      actions={
        onRefresh ? (
          <HeaderIconButton
            icon={RefreshCw}
            onPress={onRefresh}
            accessibilityLabel={t('master.ledger.refreshA11y')}
            colorScheme={colorScheme}
          />
        ) : undefined
      }
    >
      <View style={styles.body} testID={testID}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
          }
        >
          <View style={styles.tileRow}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{showNumbers ? String(summary.total) : '—'}</Text>
              <Text style={styles.tileLabel}>{t('master.ledger.tileDispatches')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {showNumbers ? percentText(summary.successRate) : '—'}
              </Text>
              <Text style={styles.tileLabel}>{t('master.ledger.tileSuccessRate')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {showNumbers ? costText(summary.totalCostPoints) : '—'}
              </Text>
              <Text style={styles.tileLabel}>{t('master.ledger.tileCost')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {showNumbers ? tokenText(summary.totalTokens) : '—'}
              </Text>
              <Text style={styles.tileLabel}>Token</Text>
            </View>
          </View>

          <Text style={styles.note}>
            {t('master.ledger.note')}
            {roster
              ? ' ' +
                t('master.ledger.rosterNote', {
                  total: roster.total,
                  registry: roster.registry,
                  workspace: roster.workspace,
                  role: roster.subagentRole,
                })
              : ''}
          </Text>
          <Text style={styles.subNote}>{nextRunText(schedule?.nextRunAt ?? null, t)}</Text>

          {!settled ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>{t('master.ledger.loading')}</Text>
            </View>
          ) : null}

          {settled && unavailable ? (
            <View style={styles.section}>
              <FieldError colorScheme={colorScheme} message={t('master.ledger.unavailable')} />
              {onRefresh ? (
                <View style={styles.actions}>
                  <Button variant="secondary" size="sm" onPress={onRefresh}>
                    {t('master.ledger.retry')}
                  </Button>
                </View>
              ) : null}
            </View>
          ) : null}

          {showNumbers && summary.total === 0 ? (
            <View style={styles.section}>
              <EmptyState bare title={t('master.ledger.empty')} colorScheme={colorScheme} />
            </View>
          ) : null}

          {showNumbers && summary.byMode.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('master.ledger.byMode')}</Text>
              {summary.byMode.map((bucket, index) => (
                <View key={bucket.mode} style={[styles.row, index > 0 && styles.rowDivider]}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>{modeLabel(bucket.mode, t)}</Text>
                    <Text style={styles.rowText}>
                      {t('master.ledger.bucket', {
                        total: bucket.total,
                        rate: percentText(bucket.successRate),
                      })}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {showNumbers && active.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('master.ledger.who')}</Text>
              <Text style={styles.subNote}>{t('master.ledger.sortNote')}</Text>
              {shown.map((emp, index) => (
                <View key={emp.id} style={[styles.row, index > 0 && styles.rowDivider]}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>{emp.title}</Text>
                    <Text style={styles.rowText}>{employeeText(emp, t)}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{emp.sourceLabel}</Text>
                  </View>
                </View>
              ))}
              {hiddenActive > 0 ? (
                <Text style={styles.subNote}>
                  {t('master.ledger.hiddenActive', { count: hiddenActive })}
                </Text>
              ) : null}
              {idleCount > 0 ? (
                <Text style={styles.subNote}>
                  {t('master.ledger.idleCount', { count: idleCount })}
                </Text>
              ) : null}
            </View>
          ) : null}

          {showNumbers && active.length === 0 && staff.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>{t('master.ledger.noActive')}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.ledger.nextStep')}</Text>
            <View style={styles.actions}>
              {wakePrompt && onAskMaster ? (
                <Button variant="secondary" size="sm" onPress={() => onAskMaster(wakePrompt)}>
                  {t('master.ledger.wakeIdle', { count: idleEmployees.length })}
                </Button>
              ) : null}
              {onAskMaster ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() => onAskMaster(buildLedgerPrompt(t))}
                >
                  {t('master.ledger.askNext')}
                </Button>
              ) : null}
              {onOpenExpand ? (
                <Button variant="tertiary" size="sm" onPress={onOpenExpand}>
                  {t('master.ledger.openExpand')}
                </Button>
              ) : null}
              {onOpenMonetize ? (
                <Button variant="tertiary" size="sm" onPress={onOpenMonetize}>
                  {t('master.ledger.openMonetize')}
                </Button>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </View>
    </PageShell>
  )
}
