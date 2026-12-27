// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Users,
  BookOpen,
  UtensilsCrossed,
  ClipboardList,
  CalendarCheck,
  Award,
  Clock,
  MapPin,
  ChevronRight,
  ArrowLeft,
  Wallet,
} from 'lucide-react'

import {
  eduParentChildBills,
  eduParentChildMeals,
  eduParentChildSchedule,
} from '@ihui/api-client'
import { CHART_BLUE } from '@ihui/design-tokens'

import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatCny } from '@/lib/display-currency'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TapTarget,
  Button,
} from '@ihui/ui-react'
import { ParentErrorState, ParentLoadingCard } from './parent-view-state'

/* ─── Types ─── */
import {
  type ChildInfo,
  type CourseItem,
  type MealItem,
  RELATIONSHIP_LABEL_KEYS,
  WEEKDAY_KEYS,
  MEAL_TYPE_KEYS,
  MEAL_TYPE_ORDER,
  childDisplayName,
  codeLabel,
} from './parent-shared'

/** 绑定管理仅在切到绑定标签后加载，首屏不再携带创建/审核/删除链路。 */
const BindingsManagement = dynamic(
  () => import('./bindings-management').then((m) => m.BindingsManagement),
  { ssr: false, loading: () => <div className="min-h-48" aria-busy="true" /> },
)
export { BindingsManagement }

/** 学习计划 / 成绩 / 考勤仅在打开子女详情对应子标签后加载，首屏不再携带。 */
const StudyPlansView = dynamic(
  () => import('./parent-learning-views').then((m) => m.StudyPlansView),
  { ssr: false, loading: () => <div className="min-h-32" aria-busy="true" /> },
)
const GradesView = dynamic(
  () => import('./parent-learning-views').then((m) => m.GradesView),
  { ssr: false, loading: () => <div className="min-h-32" aria-busy="true" /> },
)
const AttendanceView = dynamic(
  () => import('./parent-learning-views').then((m) => m.AttendanceView),
  { ssr: false, loading: () => <div className="min-h-32" aria-busy="true" /> },
)

export function ChildrenListView({
  items,
  isLoading,
  error,
  onRetry,
  onSelectChild,
}: {
  items: ChildInfo[]
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  onSelectChild: (id: string) => void
}) {
  const t = useTranslations('eduParent')

  if (isLoading) {
    return <ParentLoadingCard label={t('loading')} />
  }

  if (error) {
    return <ParentErrorState message={t('childrenLoadFailed')} onRetry={onRetry} />
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg py-12">
        <Users className="h-12 w-12 text-muted-foreground" />
        <div className="text-center">
          <p className="text-body font-medium">{t('emptyNoChildren')}</p>
          <p className="text-label text-muted-foreground">{t('emptyNoChildrenHint')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
      {items.map((child) => {
        const displayName = childDisplayName(child)
        return (
          <TapTarget
            key={child.bindingId}
            onClick={() => onSelectChild(child.studentId)}
            className="group rounded-md border border-line-container bg-card p-3 text-left transition-colors hover:bg-accent"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-body font-bold text-primary">
                {displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1">
                <p className="text-body font-medium">{displayName}</p>
                <p className="text-label text-muted-foreground">
                  {codeLabel(t, RELATIONSHIP_LABEL_KEYS, child.relationship)}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" />
            </div>
          </TapTarget>
        )
      })}
    </div>
  )
}

/* ─── Child Detail View ─── */

export function ChildDetailView({
  child,
  childSubTab,
  onSubTabChange,
  onBack,
}: {
  child: ChildInfo
  childSubTab: string
  onSubTabChange: (tab: string) => void
  onBack: () => void
}) {
  const t = useTranslations('eduParent')
  const childId = child.studentId
  const displayName = childDisplayName(child)
  const relationship = codeLabel(t, RELATIONSHIP_LABEL_KEYS, child.relationship)

  const SUB_TABS = [
    { value: 'courses', labelKey: 'subTabCourses', icon: BookOpen },
    { value: 'meals', labelKey: 'subTabMeals', icon: UtensilsCrossed },
    { value: 'study-plans', labelKey: 'subTabStudyPlans', icon: ClipboardList },
    { value: 'grades', labelKey: 'subTabGrades', icon: Award },
    { value: 'attendance', labelKey: 'subTabAttendance', icon: CalendarCheck },
    // 催缴通知现在会发给已确认家长,家长侧必须有一处能核对"哪期、多少、何时到期" ——
    // 没有这一格,通知就是一条没有落点的信息。
    { value: 'bills', labelKey: 'subTabBills', icon: Wallet },
  ]

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="bare"
          size="icon-2xs"
          aria-label={t('backAria')}
          onClick={onBack}
          className="text-muted-foreground transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-body font-bold text-primary">
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-body font-medium">{displayName}</p>
            <p className="text-label text-muted-foreground">{relationship}</p>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <Tabs value={childSubTab} onValueChange={onSubTabChange}>
        <TabsList className="flex-wrap">
          {SUB_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              <tab.icon className="mr-1.5 h-4 w-4" />
              {t(tab.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="courses" className="space-y-4">
          <CoursesView childId={childId} />
        </TabsContent>

        <TabsContent value="meals" className="space-y-4">
          <MealsView childId={childId} />
        </TabsContent>

        <TabsContent value="study-plans" className="space-y-4">
          <StudyPlansView childId={childId} />
        </TabsContent>

        <TabsContent value="grades" className="space-y-4">
          <GradesView childId={childId} />
        </TabsContent>

        <TabsContent value="bills" className="space-y-4">
          <BillsView childId={childId} />
        </TabsContent>

        <TabsContent value="attendance" className="space-y-4">
          <AttendanceView childId={childId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/* ─── Courses View ─── */

function CoursesView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parent', 'children', childId, 'courses'],
    queryFn: async () => {
      const r = await eduParentChildSchedule<{ list: CourseItem[] }>(childId)
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  const courses = data?.list ?? []
  const grouped = courses.reduce<Record<number, CourseItem[]>>((acc, c) => {
    ;(acc[c.weekday] ??= []).push(c)
    return acc
  }, {})

  if (isLoading) {
    return <ParentLoadingCard label={t('loadingCourses')} />
  }

  if (error) {
    return <ParentErrorState message={t('coursesLoadFailed')} onRetry={() => refetch()} />
  }

  if (courses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
        <BookOpen className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoCourses')}</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
      {WEEKDAY_KEYS.map((dayKey, idx) => {
        const dayCourses = grouped[idx + 1]
        if (!dayCourses) return null
        return (
          <Card key={idx}>
            <CardHeader className="pb-2">
              <CardTitle className="text-body font-medium">{t(dayKey)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {dayCourses.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border-l-2 bg-card px-3 py-2"
                  style={{
                    borderLeftColor:
                      c.color ??
                      CHART_BLUE /* stroke-exempt: 课程分类色条(数据驱动内容色,非主题语义描边) */,
                  }}
                >
                  <p className="text-body font-medium">{c.courseName}</p>
                  <div className="mt-1 space-y-0.5 text-label text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {c.startTime} - {c.endTime}
                    </div>
                    {c.teacher && (
                      <div className="flex items-center gap-1">
                        <span>{c.teacher}</span>
                      </div>
                    )}
                    {c.classroom && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {c.classroom}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

/* ─── Meals View ─── */

function MealsView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parent', 'children', childId, 'meals'],
    queryFn: async () => {
      const r = await eduParentChildMeals<{ list: MealItem[] }>(childId)
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  const meals = data?.list ?? []
  const grouped = meals.reduce<Record<string, MealItem[]>>((acc, m) => {
    ;(acc[m.mealType] ??= []).push(m)
    return acc
  }, {})

  if (isLoading) {
    return <ParentLoadingCard label={t('loadingMeals')} />
  }

  if (error) {
    return <ParentErrorState message={t('mealsLoadFailed')} onRetry={() => refetch()} />
  }

  if (meals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
        <UtensilsCrossed className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoMeals')}</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
      {MEAL_TYPE_ORDER.map((type) => {
        const items = grouped[type]
        if (!items) return null
        return (
          <Card key={type}>
            <CardHeader className="pb-2">
              <CardTitle className="text-body font-medium">
                {codeLabel(t, MEAL_TYPE_KEYS, type)}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {items.map((m) => (
                <div key={m.id} className="rounded-lg bg-card px-3 py-2">
                  <p className="text-body font-medium">{m.dishName}</p>
                  {m.ingredients && (
                    <p className="mt-1 text-label text-muted-foreground">{m.ingredients}</p>
                  )}
                  {m.nutrition && (
                    <p className="mt-0.5 text-label text-emerald-600">{m.nutrition}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

/* ─── Study Plans View ─── */

/**
 * 孩子的学费账单(只读)。
 * 欠费额、到期日、逾期天数全部由 api 侧账目出口算好递过来(ledger 字段),
 * 本页**不做任何减法** —— 前端自己算欠费是第三个口径,本仓已因"三处各算一遍"
 * 产出过"催缴发给错人"与"汇总把总欠费冲小"两类事故。
 * ledger 取不到时明写"未就绪",不猜一个数字出来。
 */
function BillsView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parent', 'children', childId, 'bills'],
    queryFn: async () => {
      const r = await eduParentChildBills<{
        bills: Array<{
          enrollmentId: string
          className: string
          termName: string
          status: string
          totalFee: number
          ledger: {
            arrears: number
            paidAmount: number
            nextDueDate: string | null
            overdueCount: number
            dueSoonCount: number
            schedules: Array<{
              dueDate: string
              amountDue: number
              status: string
              overdueDays: number
            }>
          } | null
        }>
      }>(childId)
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  if (isLoading) {
    return <ParentLoadingCard label={t('loadingBills')} />
  }
  if (error) {
    return <ParentErrorState message={t('billsLoadFailed')} onRetry={() => refetch()} />
  }
  const bills = data?.bills ?? []
  if (bills.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">{t('noBills')}</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {bills.map((b) => {
        const ledger = b.ledger
        return (
          <Card key={b.enrollmentId}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-body">
                <span>{`${b.className} · ${b.termName}`}</span>
                <span
                  className={
                    ledger && ledger.arrears > 0
                      ? 'rounded-md bg-destructive/10 px-2 py-0.5 text-label font-medium text-destructive'
                      : 'rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground'
                  }
                >
                  {ledger
                    ? ledger.arrears > 0
                      ? `${t('arrearsLabel')} ${formatCny(ledger.arrears)}`
                      : t('allPaid')
                    : t('ledgerNotReady')}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-body">
                <span className="text-muted-foreground">{t('totalFeeLabel')}</span>
                <span>{formatCny(b.totalFee)}</span>
              </div>
              <div className="flex items-center justify-between text-body">
                <span className="text-muted-foreground">{t('paidLabel')}</span>
                <span>{formatCny(ledger?.paidAmount ?? 0)}</span>
              </div>
              {ledger?.schedules?.length ? (
                <div className="space-y-1">
                  {ledger.schedules.map((s, i) => (
                    <div
                      key={`${b.enrollmentId}-${s.dueDate}-${i}`}
                      className="flex items-center justify-between text-label"
                    >
                      <span className="text-muted-foreground">
                        {`${s.dueDate} · ${formatCny(s.amountDue)}`}
                      </span>
                      <span
                        className={
                          s.overdueDays > 0
                            ? 'font-medium text-destructive'
                            : 'text-muted-foreground'
                        }
                      >
                        {s.overdueDays > 0 ? `${t('overdueLabel')} ${s.overdueDays}` : s.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
