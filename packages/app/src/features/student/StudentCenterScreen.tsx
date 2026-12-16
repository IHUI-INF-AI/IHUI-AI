// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 学生中心(学习报告)共享屏 — 对齐 web apps/web/app/(main)/student/page.tsx。
 *
 * 纯展示:报告统计(GET /api/edu/my-report 的 lessons/exams/certificates 三组指标)、
 * 报告导出三键(pdf/excel/json,对应 web :71-88 DropdownMenu)、六个快捷入口(:81-88)。
 * 取数/导出/导航由 RN 薄壳注入。
 */
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { useMemo } from 'react'
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  FileJson,
  FileSpreadsheet,
  FileText,
  ScrollText,
  StickyNote,
  XCircle,
} from 'lucide-react-native'
import type { LucideIcon } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { createStudentStyles, STUDENT_PALETTE } from './student-styles'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button, Loading, Tappable } from '@ihui/ui-native'
export type StudentReportFormat = 'pdf' | 'excel' | 'json'

export type StudentQuickLinkKey =
  'myLessons' | 'myNotes' | 'myCertificates' | 'wrongBook' | 'offlineRecords' | 'myPapers'

export interface StudentReportData {
  lessons: { total: number; completed: number; inProgress: number; avgProgress: number }
  exams: { total: number; passed: number; avgScore: number }
  certificates: { total: number }
}

export interface StudentCenterScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading?: boolean
  error?: string | null
  data?: StudentReportData
  onRefresh?: () => void
  onExport?: (format: StudentReportFormat) => void
  exporting?: boolean
  onQuickLink?: (key: StudentQuickLinkKey) => void
}

const QUICK_LINKS: Array<{ key: StudentQuickLinkKey; icon: LucideIcon }> = [
  { key: 'myLessons', icon: BookOpen },
  { key: 'myNotes', icon: StickyNote },
  { key: 'myCertificates', icon: Award },
  { key: 'wrongBook', icon: XCircle },
  { key: 'offlineRecords', icon: CalendarClock },
  { key: 'myPapers', icon: FileText },
]

const EXPORT_FORMATS: Array<{ format: StudentReportFormat; icon: LucideIcon; labelKey: string }> = [
  { format: 'pdf', icon: FileText, labelKey: 'studentPage.exportPdf' },
  { format: 'excel', icon: FileSpreadsheet, labelKey: 'studentPage.exportExcel' },
  { format: 'json', icon: FileJson, labelKey: 'studentPage.exportJson' },
]

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  styles,
}: {
  label: string
  value: string | number
  icon: LucideIcon
  tone?: 'completed' | 'brand'
  styles: ReturnType<typeof createStudentStyles>
}) {
  const valueStyle =
    tone === 'completed'
      ? styles.statValueCompleted
      : tone === 'brand'
        ? styles.statValueBrand
        : styles.statValue
  return (
    <View style={styles.statCard}>
      <View style={styles.statHead}>
        <Text style={styles.statLabel}>{label}</Text>
        <Icon size={ICON_SIZES.sm} color={STUDENT_PALETTE.muted.fg} strokeWidth={2} />
      </View>
      <Text style={valueStyle}>{value}</Text>
    </View>
  )
}

export function StudentCenterScreen({
  t,
  onBack,
  colorScheme = 'light',
  loading = false,
  error = null,
  data,
  onRefresh,
  onExport,
  exporting = false,
  onQuickLink,
}: StudentCenterScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStudentStyles(tk), [tk])

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <Text>{t('studentPage.title')}</Text>
    </PageShell.Header>
  )

  if (error && !loading) {
    return (
      <PageShell style={styles.container} header={header}>
        <View style={[styles.card, styles.errorBox]}>
          <Text style={styles.errorText}>{error}</Text>
          {onRefresh ? (
            <Button
              variant="default"
              style={{ alignSelf: 'center' }}
              accessibilityLabel={t('studentPage.retry')}
              onPress={onRefresh}
            >
              {t('studentPage.retry')}
            </Button>
          ) : null}
        </View>
      </PageShell>
    )
  }

  if (loading && !data) {
    return (
      <PageShell style={styles.container} header={header}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.skeletonTitle} />
          <View style={styles.card}>
            <View style={styles.skeletonRow} />
            <View style={styles.skeletonRow} />
          </View>
        </ScrollView>
      </PageShell>
    )
  }

  const lessons = data!.lessons
  const exams = data!.exams
  const certs = data!.certificates

  return (
    <PageShell style={styles.container} header={header}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('studentPage.title')}
          subtitle={t('studentPage.subtitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="student-center-hero"
        />

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.sectionTitle}>{t('studentPage.exportReport')}</Text>
            {exporting ? <Loading size={ICON_SIZES.xl} color={tk.text.secondary} /> : null}
          </View>
          <View style={styles.exportRow}>
            {EXPORT_FORMATS.map(({ format, icon: Icon, labelKey }) => (
              <Button
                key={format}
                variant="outline"
                disabled={exporting || !onExport}
                accessibilityLabel={t(labelKey)}
                onPress={() => onExport?.(format)}
              >
                <Icon size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.exportBtnText}>{t(labelKey)}</Text>
              </Button>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <BookOpen size={ICON_SIZES.lg} color={tk.brand.DEFAULT} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('studentPage.lessons')}</Text>
          </View>
          <View style={styles.statGrid}>
            <StatCard
              label={t('studentPage.totalLessons')}
              value={lessons.total}
              icon={BookOpen}
              styles={styles}
            />
            <StatCard
              label={t('studentPage.completedLessons')}
              value={lessons.completed}
              icon={Award}
              tone="completed"
              styles={styles}
            />
            <StatCard
              label={t('studentPage.inProgressLessons')}
              value={lessons.inProgress}
              icon={BarChart3}
              tone="brand"
              styles={styles}
            />
            <StatCard
              label={t('studentPage.avgProgress')}
              value={`${lessons.avgProgress}%`}
              icon={BarChart3}
              styles={styles}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <BarChart3 size={ICON_SIZES.lg} color={tk.brand.DEFAULT} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('studentPage.exams')}</Text>
          </View>
          <View style={styles.statGrid}>
            <StatCard
              label={t('studentPage.totalExams')}
              value={exams.total}
              icon={BarChart3}
              styles={styles}
            />
            <StatCard
              label={t('studentPage.passedExams')}
              value={exams.passed}
              icon={Award}
              tone="completed"
              styles={styles}
            />
            <StatCard
              label={t('studentPage.avgScore')}
              value={exams.avgScore}
              icon={BarChart3}
              styles={styles}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Award size={ICON_SIZES.lg} color={tk.brand.DEFAULT} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('studentPage.certificates')}</Text>
          </View>
          <View style={styles.statGrid}>
            <StatCard
              label={t('studentPage.totalCerts')}
              value={certs.total}
              icon={Award}
              styles={styles}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <ScrollText size={ICON_SIZES.lg} color={tk.brand.DEFAULT} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('studentPage.quickLinks')}</Text>
          </View>
          <View style={styles.quickGrid}>
            {QUICK_LINKS.map(({ key, icon: Icon }) => (
              <Tappable
                key={key}
                style={styles.quickItem}
                accessibilityRole="button"
                accessibilityLabel={t(`studentPage.${key}`)}
                onPress={() => onQuickLink?.(key)}
              >
                <View style={styles.quickIconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.brandAccent.deep} strokeWidth={2} />
                </View>
                <Text style={styles.quickText}>{t(`studentPage.${key}`)}</Text>
              </Tappable>
            ))}
          </View>
        </View>

        {loading ? (
          <View style={{ paddingVertical: rnSpacing.sm }}>
            <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
