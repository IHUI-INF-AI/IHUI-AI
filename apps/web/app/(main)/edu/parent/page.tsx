// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Users,
  UserPlus,
  Link2,
  Loader2,
  BookOpen,
  UtensilsCrossed,
  ClipboardList,
  CalendarCheck,
  Award,
  Clock,
  MapPin,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trash2,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Wallet,
  LogOut,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduParentBindingCreate,
  eduParentBindingDelete,
  eduParentBindingList,
  eduParentBindingUpdate,
  eduParentChildAttendance,
  eduParentChildBills,
  eduParentChildGrades,
  eduParentChildMeals,
  eduParentChildSchedule,
  eduParentChildStudyPlans,
  eduParentChildren,
} from '@ihui/api-client'
import { CHART_BLUE } from '@ihui/design-tokens'
import { AuthGatePrompt } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatCny } from '@/lib/display-currency'
import { Card, CardContent, CardHeader, CardTitle, Button, Tabs, TabsList, TabsTrigger, TabsContent, TapTarget } from '@ihui/ui-react'
import { Alert, ConfirmDialog, Tooltip } from '@/components/feedback'
import { Input } from '@/components/form'
import { Badge } from '@/components/data'
import { AiAlert } from '@/components/ai/ai-assist'

/* ─── Types ─── */

interface ChildInfo {
  bindingId: string
  studentId: string
  relationship: string
  status: string
  student: {
    id: string
    username: string
    nickname: string
    avatar: string | null
  } | null
}

interface BindingRecord {
  id: string
  parentId: string
  studentId: string
  relationship: string
  status: string
  confirmedAt: string | null
  createdAt: string
}

interface CourseItem {
  id: string
  courseName: string
  teacher: string | null
  weekday: number
  startTime: string
  endTime: string
  classroom: string | null
  color: string | null
}

interface MealItem {
  id: string
  date: string
  mealType: string
  dishName: string
  ingredients: string | null
  nutrition: string | null
  imageUrl: string | null
}

interface StudyPlanItem {
  id: string
  title: string
  planType: string
  startDate: string
  endDate: string
  description: string | null
  status: string
}

interface AttendanceRecord {
  id: string
  date: string
  status: string
  checkInTime: string | null
  checkOutTime: string | null
  checkInMethod: string | null
  checkOutMethod: string | null
}

interface GradeItem {
  id: string
  subject: string
  examName: string
  score: number
  totalScore: number
  examDate: string
}

/* ─── API Helper ─── */

/* ─── Constants ─── */

const RELATIONSHIP_OPTIONS = ['father', 'mother', 'guardian', 'other']

/** 关系码 → eduParent 取词键;渲染处 t(key),未知码回退原码 */
const RELATIONSHIP_LABEL_KEYS: Record<string, string> = {
  father: 'relationshipFather',
  mother: 'relationshipMother',
  guardian: 'relationshipGuardian',
  other: 'relationshipOther',
}

const BINDING_STATUS_KEYS: Record<string, string> = {
  pending: 'bindingStatusPending',
  confirmed: 'bindingStatusConfirmed',
  rejected: 'bindingStatusRejected',
}

const BINDING_STATUS_STYLES: Record<string, string> = {
  // 2026-11-28:补 dark: 变体(暗色下 -100/-700 亮色块刺眼;对齐 procurement 页同款映射)
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  confirmed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

const WEEKDAY_KEYS = [
  'weekdayMon',
  'weekdayTue',
  'weekdayWed',
  'weekdayThu',
  'weekdayFri',
  'weekdaySat',
  'weekdaySun',
]

const MEAL_TYPE_KEYS: Record<string, string> = {
  breakfast: 'mealBreakfast',
  lunch: 'mealLunch',
  dinner: 'mealDinner',
  snack: 'mealSnack',
}

const MEAL_TYPE_ORDER = ['breakfast', 'lunch', 'dinner', 'snack']

const STUDY_PLAN_STATUS_KEYS: Record<string, string> = {
  draft: 'planStatusDraft',
  active: 'planStatusActive',
  completed: 'planStatusCompleted',
  archived: 'planStatusArchived',
}

const STUDY_PLAN_STATUS_STYLES: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  active: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  archived: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
}

const ATTENDANCE_STATUS_KEYS: Record<string, string> = {
  present: 'attendancePresent',
  late: 'attendanceLate',
  early: 'attendanceEarly',
  absent: 'attendanceAbsent',
  leave: 'attendanceLeave',
}

const ATTENDANCE_STATUS_STYLES: Record<string, string> = {
  present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  late: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  early: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  absent: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  leave: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
}

/* ─── i18n Helper ─── */

type Translator = (key: string) => string

/** 码 → 取词键 → 本地化文案;未知码回退原码(与后端比对的全是英文码,不参与中文匹配) */
function codeLabel(t: Translator, keys: Record<string, string>, code: string): string {
  const key = keys[code]
  return key ? t(key) : code
}

/* ─── Main Page ─── */

export default function ParentPortalPage() {
  const t = useTranslations('eduParent')
  const [activeTab, setActiveTab] = React.useState('children')
  const [selectedChildId, setSelectedChildId] = React.useState<string | null>(null)
  const [childSubTab, setChildSubTab] = React.useState('courses')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  // (主查询加 enabled;子视图查询随 Tabs 不渲染而不会挂载,同样被门住)
  const { allow } = useAuthGate()

  /* ── Children Query ── */
  const childrenQuery = useQuery({
    queryKey: ['parent', 'children'],
    queryFn: async () => {
      const r = await eduParentChildren<{ children: ChildInfo[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const children = childrenQuery.data?.children ?? []
  const confirmedChildren = children.filter((c) => c.status === 'confirmed')
  const selectedChild = confirmedChildren.find((c) => c.studentId === selectedChildId)

  const handleBackToChildren = () => {
    setSelectedChildId(null)
    setChildSubTab('courses')
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('pageSubtitle')}
      icon={CalendarDays}
      domain="edu"
    >
      {!allow ? (
        <AuthGatePrompt message={t('needLogin')} />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="children">
              <Users className="mr-1.5 h-4 w-4" />
              {t('tabMyChildren')}
            </TabsTrigger>
            <TabsTrigger value="bindings">
              <Link2 className="mr-1.5 h-4 w-4" />
              {t('tabBindings')}
            </TabsTrigger>
          </TabsList>

          {/* ════════════════ Tab: 我的孩子 ════════════════ */}
          <TabsContent value="children" className="space-y-4">
            {selectedChildId && selectedChild ? (
              <ChildDetailView
                child={selectedChild}
                childSubTab={childSubTab}
                onSubTabChange={setChildSubTab}
                onBack={handleBackToChildren}
              />
            ) : (
              <ChildrenListView
                items={confirmedChildren}
                isLoading={childrenQuery.isLoading}
                error={childrenQuery.error}
                onSelectChild={(id) => setSelectedChildId(id)}
              />
            )}
          </TabsContent>

          {/* ════════════════ Tab: 绑定管理 ════════════════ */}
          <TabsContent value="bindings" className="space-y-4">
            <BindingsManagement />
          </TabsContent>
        </Tabs>
      )}
    </FeaturePageShell>
  )
}

/* ─── Children List View ─── */

function ChildrenListView({
  items,
  isLoading,
  error,
  onSelectChild,
}: {
  items: ChildInfo[]
  isLoading: boolean
  error: Error | null
  onSelectChild: (id: string) => void
}) {
  const t = useTranslations('eduParent')

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('childrenLoadFailed')}
      />
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed py-12">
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
      {items.map((child) => (
        <button
          key={child.bindingId}
          onClick={() => onSelectChild(child.studentId)}
          className="group rounded-md border border-input bg-card p-3 text-left transition-colors hover:bg-accent"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-body font-bold text-primary">
              {child.studentId.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="text-body font-medium">{child.studentId}</p>
              <p className="text-label text-muted-foreground">
                {codeLabel(t, RELATIONSHIP_LABEL_KEYS, child.relationship)}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" />
          </div>
        </button>
      ))}
    </div>
  )
}

/* ─── Child Detail View ─── */

function ChildDetailView({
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
        <TapTarget
          onClick={onBack}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
        </TapTarget>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-body font-bold text-primary">
            {childId.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-body font-medium">{childId}</p>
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
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'courses'],
    queryFn: async () => {
      const r = await eduParentChildSchedule<{ list: CourseItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const courses = data?.list ?? []
  const grouped = courses.reduce<Record<number, CourseItem[]>>((acc, c) => {
    ;(acc[c.weekday] ??= []).push(c)
    return acc
  }, {})

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingCourses')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('coursesLoadFailed')}
      />
    )
  }

  if (courses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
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
                  className="rounded-lg border-l-4 bg-card px-3 py-2"
                  style={{ borderLeftColor: c.color ?? CHART_BLUE }}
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
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'meals'],
    queryFn: async () => {
      const r = await eduParentChildMeals<{ list: MealItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const meals = data?.list ?? []
  const grouped = meals.reduce<Record<string, MealItem[]>>((acc, m) => {
    ;(acc[m.mealType] ??= []).push(m)
    return acc
  }, {})

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingMeals')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('mealsLoadFailed')}
      />
    )
  }

  if (meals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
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
                <div key={m.id} className="rounded-lg border bg-card px-3 py-2">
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
  const { data, isLoading, error } = useQuery({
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
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingBills')}
        </CardContent>
      </Card>
    )
  }
  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t('billsLoadFailed')}
        </CardContent>
      </Card>
    )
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

function StudyPlansView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'study-plans'],
    queryFn: async () => {
      const r = await eduParentChildStudyPlans<{ list: StudyPlanItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const plans = data?.list ?? []

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingStudyPlans')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('studyPlansLoadFailed')}
      />
    )
  }

  if (plans.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
        <ClipboardList className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoStudyPlans')}</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
      {plans.map((p) => (
        <Card key={p.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-body">
                {p.planType === 'monthly' ? (
                  <CalendarDays className="h-4 w-4 text-primary" />
                ) : (
                  <Clock className="h-4 w-4 text-primary" />
                )}
                {p.title}
              </CardTitle>
              <Badge className={STUDY_PLAN_STATUS_STYLES[p.status] ?? ''}>
                {codeLabel(t, STUDY_PLAN_STATUS_KEYS, p.status)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-body">
            <div className="flex items-center gap-1 text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>
                {p.startDate} ~ {p.endDate}
              </span>
            </div>
            {p.description && <p className="line-clamp-2 text-muted-foreground">{p.description}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/* ─── Grades View ─── */

function GradesView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'grades'],
    queryFn: async () => {
      const r = await eduParentChildGrades<{ list: GradeItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const grades = data?.list ?? []

  const grouped = grades.reduce<Record<string, GradeItem[]>>((acc, g) => {
    ;(acc[g.subject] ??= []).push(g)
    return acc
  }, {})

  const subjectAvgs = Object.entries(grouped).flatMap(([subject, items]) => {
    // 分母为零 ⇒ 这一档「没有读数」:不渲染该档,而不是用 0/NaN 冒充平均分
    if (items.length === 0) return []
    const avg = Math.round(items.reduce((s, i) => s + i.score, 0) / items.length)
    const totalScore = items[0]?.totalScore ?? 100
    const percentage = Math.round((avg / totalScore) * 100)
    return [{ subject, avg, percentage, totalScore, count: items.length }]
  })

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingGrades')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('gradesLoadFailed')}
      />
    )
  }

  if (grades.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
        <Award className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoGrades')}</p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {subjectAvgs.map((s) => (
          <Card key={s.subject}>
            <CardHeader className="pb-2">
              <CardTitle className="text-body font-medium">{s.subject}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-display font-bold">{s.avg}</span>
                <span className="text-body text-muted-foreground">/ {s.totalScore}</span>
                {s.percentage >= 80 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-500" />
                )}
              </div>
              <div className="h-2 overflow-hidden rounded-xs bg-muted">
                <div
                  className={cn(
                    'h-full rounded transition-all',
                    s.percentage >= 80
                      ? 'bg-emerald-500'
                      : s.percentage >= 60
                        ? 'bg-amber-500'
                        : 'bg-red-500',
                  )}
                  style={{ width: `${s.percentage}%` }}
                />
              </div>
              <p className="text-label text-muted-foreground">
                {t('examCount', { count: s.count })}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body font-medium">{t('gradeDetails')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {grades.map((g) => {
              const percentage = Math.round((g.score / g.totalScore) * 100)
              return (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-lg border bg-card px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body font-medium">{g.subject}</span>
                      <span className="text-label text-muted-foreground">{g.examName}</span>
                    </div>
                    <p className="text-label text-muted-foreground">{g.examDate}</p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'text-lg font-bold',
                          percentage >= 80
                            ? 'text-emerald-600'
                            : percentage >= 60
                              ? 'text-amber-600'
                              : 'text-red-600',
                        )}
                      >
                        {g.score}
                      </span>
                      <span className="text-label text-muted-foreground">/ {g.totalScore}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/* ─── Attendance View ─── */

function AttendanceView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'attendance'],
    queryFn: async () => {
      const r = await eduParentChildAttendance<{ list: AttendanceRecord[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const records = data?.list ?? []

  const stats = {
    total: records.length,
    present: records.filter((r) => r.status === 'present').length,
    late: records.filter((r) => r.status === 'late').length,
    absent: records.filter((r) => r.status === 'absent').length,
    leave: records.filter((r) => r.status === 'leave').length,
  }
  const attendanceRate = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingAttendance')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('attendanceLoadFailed')}
      />
    )
  }

  if (records.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
        <CalendarCheck className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoAttendance')}</p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 min-[640px]:grid-cols-5">
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold">{attendanceRate}%</p>
            <p className="text-label text-muted-foreground">{t('attendanceRate')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-emerald-600">{stats.present}</p>
            <p className="text-label text-muted-foreground">{t('attendancePresent')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-amber-600">{stats.late}</p>
            <p className="text-label text-muted-foreground">{t('attendanceLate')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-red-600">{stats.absent}</p>
            <p className="text-label text-muted-foreground">{t('attendanceAbsent')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-blue-600">{stats.leave}</p>
            <p className="text-label text-muted-foreground">{t('attendanceLeave')}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body font-medium">{t('checkInRecords')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg border bg-card px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="text-body font-medium">{r.date}</div>
                  <Badge className={ATTENDANCE_STATUS_STYLES[r.status] ?? ''}>
                    {codeLabel(t, ATTENDANCE_STATUS_KEYS, r.status)}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-label text-muted-foreground">
                  {r.checkInTime && (
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(r.checkInTime).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  )}
                  {r.checkOutTime && (
                    <div className="flex items-center gap-1">
                      <LogOut className="h-3 w-3" />
                      {new Date(r.checkOutTime).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/* ─── Bindings Management ─── */

function BindingsManagement() {
  const t = useTranslations('eduParent')
  const queryClient = useQueryClient()
  const { allow } = useAuthGate()

  const [studentId, setStudentId] = React.useState('')
  const [relationship, setRelationship] = React.useState('father')
  const [showDeleteId, setShowDeleteId] = React.useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'bindings'],
    queryFn: async () => {
      const r = await eduParentBindingList<{ list: BindingRecord[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const bindings = data?.list ?? []

  const createMutation = useMutation({
    mutationFn: async (body: { parentId: string; studentId: string; relationship: string }) => {
      const r = await eduParentBindingCreate(body)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
      queryClient.invalidateQueries({ queryKey: ['parent', 'children'] })
      setStudentId('')
      setRelationship('father')
    },
  })

  const confirmMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingUpdate(id, { status: 'confirmed' })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
      queryClient.invalidateQueries({ queryKey: ['parent', 'children'] })
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingUpdate(id, { status: 'rejected' })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingDelete(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
      queryClient.invalidateQueries({ queryKey: ['parent', 'children'] })
      setShowDeleteId(null)
    },
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!studentId.trim()) return
    createMutation.mutate({ parentId: '', studentId: studentId.trim(), relationship })
  }

  return (
    <>
      {/* 创建绑定 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <UserPlus className="h-4 w-4 text-primary" />
            {t('addBinding')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <p className="text-body font-medium">{t('studentIdLabel')}</p>
              <Input
                value={studentId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setStudentId(e.target.value)}
                placeholder={t('studentIdPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <p className="text-body font-medium">{t('relationshipField')}</p>
              <select
                value={relationship}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setRelationship(e.target.value)
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-body focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
              >
                {RELATIONSHIP_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {codeLabel(t, RELATIONSHIP_LABEL_KEYS, value)}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" disabled={createMutation.isPending || !studentId.trim()}>
              {createMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="mr-2 h-4 w-4" />
              )}
              {t('submitBinding')}
            </Button>
            {createMutation.isError && (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
                variant="danger"
                description={(createMutation.error as Error).message}
              />
            )}
            {createMutation.isSuccess && (
              <Alert variant="success" description={t('bindingSubmitted')} />
            )}
          </form>
        </CardContent>
      </Card>

      {/* 绑定列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <Link2 className="h-4 w-4 text-primary" />
            {t('bindingRecords')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-4 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : bindings.length === 0 ? (
            <p className="py-4 text-center text-body text-muted-foreground">
              {t('emptyNoBindings')}
            </p>
          ) : (
            <div className="space-y-3">
              {bindings.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg border bg-card px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body font-medium">{b.studentId}</span>
                      <Badge className={BINDING_STATUS_STYLES[b.status] ?? ''}>
                        {codeLabel(t, BINDING_STATUS_KEYS, b.status)}
                      </Badge>
                    </div>
                    <p className="text-label text-muted-foreground">
                      {t('relationshipPrefix')}{' '}
                      {codeLabel(t, RELATIONSHIP_LABEL_KEYS, b.relationship)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.status === 'pending' && (
                      <>
                        <Tooltip content={t('actionConfirm')}>
                          <TapTarget
                            onClick={() => confirmMutation.mutate(b.id)}
                            className="rounded-md p-2 text-emerald-600 transition-colors hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </TapTarget>
                        </Tooltip>
                        <Tooltip content={t('actionReject')}>
                          <TapTarget
                            onClick={() => rejectMutation.mutate(b.id)}
                            className="rounded-md p-2 text-red-600 transition-colors hover:bg-red-50"
                          >
                            <XCircle className="h-4 w-4" />
                          </TapTarget>
                        </Tooltip>
                      </>
                    )}
                    <Tooltip content={t('actionDelete')}>
                      <TapTarget
                        onClick={() => setShowDeleteId(b.id)}
                        className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent"
                      >
                        <Trash2 className="h-4 w-4" />
                      </TapTarget>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 删除确认对话框 */}
      <ConfirmDialog
        open={showDeleteId !== null}
        title={t('confirmDelete')}
        content={t('confirmDeleteContent')}
        variant="danger"
        confirmText={t('confirmDelete')}
        cancelText={t('cancel')}
        loading={deleteMutation.isPending}
        onConfirm={() => showDeleteId && deleteMutation.mutate(showDeleteId)}
        onCancel={() => setShowDeleteId(null)}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
