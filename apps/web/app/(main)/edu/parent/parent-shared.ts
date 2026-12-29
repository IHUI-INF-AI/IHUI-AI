// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface ChildInfo {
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

/** 家长端展示孩子的可读名称，避免直接暴露一串学生 ID。 */
export function childDisplayName(child: ChildInfo): string {
  const nickname = child.student?.nickname?.trim()
  const username = child.student?.username?.trim()
  return nickname || username || child.studentId
}

export interface BindingRecord {
  id: string
  parentId: string
  studentId: string
  relationship: string
  status: string
  confirmedAt: string | null
  createdAt: string
}

export interface CourseItem {
  id: string
  courseName: string
  teacher: string | null
  weekday: number
  startTime: string
  endTime: string
  classroom: string | null
  color: string | null
}

export interface MealItem {
  id: string
  date: string
  mealType: string
  dishName: string
  ingredients: string | null
  nutrition: string | null
  imageUrl: string | null
}

export interface StudyPlanItem {
  id: string
  title: string
  planType: string
  startDate: string
  endDate: string
  description: string | null
  status: string
}

export interface AttendanceRecord {
  id: string
  date: string
  status: string
  checkInTime: string | null
  checkOutTime: string | null
  checkInMethod: string | null
  checkOutMethod: string | null
}

export interface GradeItem {
  id: string
  subject: string
  examName: string
  score: number
  totalScore: number
  examDate: string
}

/* ─── API Helper ─── */

/* ─── Constants ─── */

export const RELATIONSHIP_OPTIONS = ['father', 'mother', 'guardian', 'other']

/** 关系码 → eduParent 取词键;渲染处 t(key),未知码回退原码 */
export const RELATIONSHIP_LABEL_KEYS: Record<string, string> = {
  father: 'relationshipFather',
  mother: 'relationshipMother',
  guardian: 'relationshipGuardian',
  other: 'relationshipOther',
}

export const BINDING_STATUS_KEYS: Record<string, string> = {
  pending: 'bindingStatusPending',
  confirmed: 'bindingStatusConfirmed',
  rejected: 'bindingStatusRejected',
}

export const BINDING_STATUS_STYLES: Record<string, string> = {
  // 2026-11-28:补 dark: 变体(暗色下 -100/-700 亮色块刺眼;对齐 procurement 页同款映射)
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  confirmed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

export const WEEKDAY_KEYS = [
  'weekdayMon',
  'weekdayTue',
  'weekdayWed',
  'weekdayThu',
  'weekdayFri',
  'weekdaySat',
  'weekdaySun',
]

export const MEAL_TYPE_KEYS: Record<string, string> = {
  breakfast: 'mealBreakfast',
  lunch: 'mealLunch',
  dinner: 'mealDinner',
  snack: 'mealSnack',
}

export const MEAL_TYPE_ORDER = ['breakfast', 'lunch', 'dinner', 'snack']

export const STUDY_PLAN_STATUS_KEYS: Record<string, string> = {
  draft: 'planStatusDraft',
  active: 'planStatusActive',
  completed: 'planStatusCompleted',
  archived: 'planStatusArchived',
}

export const STUDY_PLAN_STATUS_STYLES: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  active: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  archived: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
}

export const ATTENDANCE_STATUS_KEYS: Record<string, string> = {
  present: 'attendancePresent',
  late: 'attendanceLate',
  early: 'attendanceEarly',
  absent: 'attendanceAbsent',
  leave: 'attendanceLeave',
}

export const ATTENDANCE_STATUS_STYLES: Record<string, string> = {
  present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  late: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  early: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  absent: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  leave: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
}

/* ─── i18n Helper ─── */

type Translator = (key: string) => string

/** 码 → 取词键 → 本地化文案;未知码回退原码(与后端比对的全是英文码,不参与中文匹配) */
export function codeLabel(t: Translator, keys: Record<string, string>, code: string): string {
  const key = keys[code]
  return key ? t(key) : code
}

/* ─── Main Page ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
