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
  { pattern: '^/learn(?!/me(?:/|$))(?:/[^/]+)?$', labelKey: 'learn.title' },
]

export const STUDENT_SECTION_TITLE_RULES: readonly SectionTitleRule[] = [
  { pattern: '^/learn/me/certificates$', labelKey: 'nav.certificates' },
  { pattern: '^/learn/me/my-articles$', labelKey: 'nav.myArticlesNav' },
  { pattern: '^/learn/me/my-asks$', labelKey: 'nav.myQa' },
  { pattern: '^/learn/me/my-circles$', labelKey: 'nav.myCircles' },
  { pattern: '^/learn/me/my-lessons$', labelKey: 'nav.myLessons' },
  { pattern: '^/learn/me/my-resources$', labelKey: 'nav.myResources' },
  { pattern: '^/learn/me/notes$', labelKey: 'nav.studyNotes' },
  { pattern: '^/learn/me/offline-records$', labelKey: 'nav.offlineRecords' },
  { pattern: '^/learn/me/papers$', labelKey: 'nav.examPapers' },
  { pattern: '^/learn/me$', labelKey: 'nav.studentCenter' },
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
