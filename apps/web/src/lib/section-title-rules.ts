/** 浏览器标签标题路由规则：pattern 匹配已去掉语言前缀、去尾斜杠的站内路径 */
export interface SectionTitleRule {
  pattern: string
  /** 根命名空间下的词条键，如 nav.studentCenter */
  labelKey: string
}

export const LEARN_SECTION_TITLE_RULES: readonly SectionTitleRule[] = [
  { pattern: '^/learn/[^/]+/homework$', labelKey: 'learnHomeworkPage.title' },
  { pattern: '^/learn/[^/]+/rate$', labelKey: 'learn.review' },
  { pattern: '^/learn/buyconfirm$', labelKey: 'learn.buyConfirm' },
  { pattern: '^/learn/payment/confirm$', labelKey: 'learn.paymentConfirm' },
  { pattern: '^/learn/topic(?:/.*)?$', labelKey: 'nav.learnTopic' },
  { pattern: '^/learn/review$', labelKey: 'nav.learnDailyReview' },
  { pattern: '^/learn(?:/[^/]+)?$', labelKey: 'learn.title' },
]

export const STUDENT_SECTION_TITLE_RULES: readonly SectionTitleRule[] = [
  { pattern: '^/student/certificates$', labelKey: 'nav.certificates' },
  { pattern: '^/student/my-articles$', labelKey: 'nav.myArticlesNav' },
  { pattern: '^/student/my-asks$', labelKey: 'nav.myQa' },
  { pattern: '^/student/my-circles$', labelKey: 'nav.myCircles' },
  { pattern: '^/student/my-lessons$', labelKey: 'nav.myLessons' },
  { pattern: '^/student/my-resources$', labelKey: 'nav.myResources' },
  { pattern: '^/student/notes$', labelKey: 'nav.studyNotes' },
  { pattern: '^/student/offline-records$', labelKey: 'nav.offlineRecords' },
  { pattern: '^/student/papers$', labelKey: 'nav.examPapers' },
  { pattern: '^/student$', labelKey: 'nav.studentCenter' },
]

export function matchSectionTitleKey(
  pathname: string,
  rules: readonly SectionTitleRule[],
): string | null {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/'
  for (const rule of rules) {
    if (new RegExp(rule.pattern).test(normalized)) return rule.labelKey
  }
  return null
}
