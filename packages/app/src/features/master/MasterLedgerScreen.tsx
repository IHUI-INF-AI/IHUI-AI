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
import { rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { Button, Refreshable } from '@ihui/ui-native'
import {
  buildWakeIdlePrompt,
  costText,
  employeeText,
  EMPLOYEE_LIMIT,
  idleLedgerEmployees,
  LEDGER_PROMPT,
  modeLabel,
  percentText,
  tokenText,
  type MasterLedger,
} from '@ihui/shared/master'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { getTokens } from '../../theme/tokens'
import { createMasterOpsStyles } from './master-ops-styles'
import { FieldError } from '../../components/FieldError'

export interface MasterLedgerScreenProps {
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

function nextRunText(iso: string | null): string {
  if (!iso) return '还没有排定时任务'
  const text = iso.replace('T', ' ').slice(0, 16)
  return `下一次定时任务：${text}`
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
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createMasterOpsStyles(tk), [tk])
  const { summary, employees, staff, roster, schedule, unavailable, settled } = ledger
  const showNumbers = settled && !unavailable && summary !== null
  const active = employees.filter((e) => e.runs7d > 0)
  const shown = active.slice(0, EMPLOYEE_LIMIT)
  const hiddenActive = active.length - shown.length
  const idleCount = staff.length - active.length
  const idleEmployees = idleLedgerEmployees(employees)
  const wakePrompt = buildWakeIdlePrompt(employees)

  return (
    <PageShell
      colorScheme={colorScheme}
      title="经营账本"
      onBack={onBack}
      actions={
        onRefresh ? (
          <Button
            variant="icon-muted"
            size="icon-lg"
            onPress={onRefresh}
            accessibilityLabel="刷新经营账本"
            hitSlop={8}
          >
            <RefreshCw size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
          </Button>
        ) : undefined
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title="经营账本"
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-ledger-hero"
      />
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
              <Text style={styles.tileLabel}>派活</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {showNumbers ? percentText(summary.successRate) : '—'}
              </Text>
              <Text style={styles.tileLabel}>成功率</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {showNumbers ? costText(summary.totalCostPoints) : '—'}
              </Text>
              <Text style={styles.tileLabel}>消耗积分</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {showNumbers ? tokenText(summary.totalTokens) : '—'}
              </Text>
              <Text style={styles.tileLabel}>Token</Text>
            </View>
          </View>

          <Text style={styles.note}>
            数字来自运行账本与员工战绩（近 7 天），不估算；Token 是模型读写文字的计量单位。
            {roster
              ? ` 在编 ${roster.total} 个（注册表 ${roster.registry} · 工作台 ${roster.workspace} · 角色 ${roster.subagentRole}）。`
              : ''}
          </Text>
          <Text style={styles.subNote}>{nextRunText(schedule?.nextRunAt ?? null)}</Text>

          {!settled ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>正在翻经营账本…</Text>
            </View>
          ) : null}

          {settled && unavailable ? (
            <View style={styles.section}>
              <FieldError colorScheme={colorScheme} message={'账本暂时读不到，再试一次。'} />
              {onRefresh ? (
                <View style={styles.actions}>
                  <Button variant="secondary" size="sm" onPress={onRefresh}>
                    再试一次
                  </Button>
                </View>
              ) : null}
            </View>
          ) : null}

          {showNumbers && summary.total === 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>
                近 7 天还没派过活。先去扩编一套班子，或让总管把一件事拆成任务派出去。
              </Text>
            </View>
          ) : null}

          {showNumbers && summary.byMode.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>按活种看</Text>
              {summary.byMode.map((bucket, index) => (
                <View key={bucket.mode} style={[styles.row, index > 0 && styles.rowDivider]}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>{modeLabel(bucket.mode)}</Text>
                    <Text style={styles.rowText}>
                      派 {bucket.total} 次 · 成功率 {percentText(bucket.successRate)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {showNumbers && active.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>谁在产出、谁在拖后腿</Text>
              <Text style={styles.subNote}>按近 7 天消耗积分从高到低</Text>
              {shown.map((emp, index) => (
                <View key={emp.id} style={[styles.row, index > 0 && styles.rowDivider]}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>{emp.title}</Text>
                    <Text style={styles.rowText}>{employeeText(emp)}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{emp.sourceLabel}</Text>
                  </View>
                </View>
              ))}
              {hiddenActive > 0 ? (
                <Text style={styles.subNote}>
                  还有 {hiddenActive} 位没列出来（按消耗排前面的已列出）
                </Text>
              ) : null}
              {idleCount > 0 ? (
                <Text style={styles.subNote}>另有 {idleCount} 个在编的还没派过活</Text>
              ) : null}
            </View>
          ) : null}

          {showNumbers && active.length === 0 && staff.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>
                在编的智能体里还没有派过活的，先把第一单派出去试试。
              </Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>下一步</Text>
            <View style={styles.actions}>
              {wakePrompt && onAskMaster ? (
                <Button variant="secondary" size="sm" onPress={() => onAskMaster(wakePrompt)}>
                  叫醒空闲员工派第一单（{idleEmployees.length} 人）
                </Button>
              ) : null}
              {onAskMaster ? (
                <Button variant="secondary" size="sm" onPress={() => onAskMaster(LEDGER_PROMPT)}>
                  让总管读账本给下一步
                </Button>
              ) : null}
              {onOpenExpand ? (
                <Button variant="tertiary" size="sm" onPress={onOpenExpand}>
                  打开扩编套件
                </Button>
              ) : null}
              {onOpenMonetize ? (
                <Button variant="tertiary" size="sm" onPress={onOpenMonetize}>
                  打开变现路径
                </Button>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </View>
    </PageShell>
  )
}
