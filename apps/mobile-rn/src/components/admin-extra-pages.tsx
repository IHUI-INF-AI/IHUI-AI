// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 管理后台 29 个原桌面专属页的原生组件路由表。 */
import {
  AdminDistributionHome,
  AdminDistributionOrders,
  AdminDistributionRules,
  AdminDistributionSettlements,
  AdminTenantBackups,
  AdminTenantDetail,
} from './AdminDistributionPages'
import {
  AdminAnswerCard,
  AdminAnswerOnline,
  AdminAnswerProgramming,
  AdminClassMembers,
  AdminCourseChapters,
  AdminCoursePay,
  AdminExamQuestions,
  AdminStudentDetail,
  AdminTeacherDetail,
} from './AdminEducationPages'
import { AdminGenSpecPage, AdminGenUiAi, AdminGenUiPreview, AdminToolGen } from './AdminGenPages'
import {
  AdminCrewDetail,
  AdminImChannels,
  AdminIpReputation,
  AdminLoginLogs,
  AdminNotificationDispatch,
  AdminRoleUsers,
  AdminSiteMap,
  AdminTaxSession,
  AdminUnauthorized,
} from './AdminOpsPages'
import type { AdminColorScheme, AdminPageProps } from './admin-extra-ui'

const EXTRA_ADMIN_PAGE_KEYS = [
  'crew/[id]',
  'distribution',
  'distribution/orders',
  'distribution/rules',
  'distribution/settlements',
  'edu/answer/card',
  'edu/answer/online',
  'edu/answer/programming',
  'edu/class/members',
  'edu/course/chapters',
  'edu/course/pay',
  'edu/exam/questions/[type]',
  'edu/student/detail',
  'edu/teacher/detail',
  'gen-ui/ai',
  'gen-ui/preview',
  'gen/[specId]',
  'im-channels',
  'notification-dispatch',
  'roles/auth-user',
  'roles/select-user',
  'saas/[slug]',
  'saas/[slug]/backups',
  'security/ip-reputation',
  'site-map',
  'system/login-logs',
  'tax-session',
  'tool/gen',
  'unauthorized',
] as const

export type ExtraAdminPageKey = (typeof EXTRA_ADMIN_PAGE_KEYS)[number]

const EXTRA_SET: ReadonlySet<string> = new Set(EXTRA_ADMIN_PAGE_KEYS)

export function isExtraAdminPage(pageKey: string): boolean {
  return EXTRA_SET.has(pageKey)
}

function splitRawRoute(raw: string): { path: string; query: Record<string, string> } {
  const clean = raw
    .trim()
    .replace(/^ihui:\/\//, '')
    .replace(/^https?:\/\/[^/]+/, '')
  const [beforeHash = ''] = clean.split('#')
  const [pathPart = '', queryPart = ''] = beforeHash.split('?')
  const query: Record<string, string> = {}
  new URLSearchParams(queryPart).forEach((v, k) => {
    if (v) query[k] = v
  })
  let path = pathPart.replace(/^\/+/, '').replace(/\/+$/, '')
  if (path.startsWith('admin/')) path = path.slice('admin/'.length)
  else if (path === 'admin') path = ''
  return { path, query }
}

/** 从实际深链路径匹配 `[param]` 段并提取参数 */
export function adminRouteParamsOf(
  pageKey: string,
  rawRoute?: string,
): { params: Record<string, string>; query: Record<string, string>; pathOnly: string } {
  const { path, query } = splitRawRoute(rawRoute ?? '')
  const pattern = pageKey.split('/').filter(Boolean)
  const actual = path.split('/').filter(Boolean)
  const params: Record<string, string> = {}
  if (pattern.length === actual.length) {
    for (let i = 0; i < pattern.length; i += 1) {
      const p = pattern[i] ?? ''
      const a = actual[i] ?? ''
      if (p.startsWith('[') && p.endsWith(']') && a) {
        params[p.slice(1, -1)] = decodeURIComponent(a)
      }
    }
  }
  const rawQueryIdx = (rawRoute ?? '').indexOf('?')
  const rawQuery: Record<string, string> = {}
  if (rawQueryIdx >= 0) {
    new URLSearchParams((rawRoute ?? '').slice(rawQueryIdx + 1)).forEach((v, k) => {
      if (v) rawQuery[k] = v
    })
  }
  return { params, query: { ...rawQuery, ...query }, pathOnly: path }
}

export function AdminExtraPage({
  pageKey,
  rawRoute,
  colorScheme,
  onOpenPage,
}: {
  pageKey: string
  rawRoute?: string
  colorScheme: AdminColorScheme
  onOpenPage: (key: string) => void
}) {
  const { params, query } = adminRouteParamsOf(pageKey, rawRoute)
  const props: AdminPageProps = {
    colorScheme,
    pageKey,
    rawRoute,
    params,
    query,
    onOpenPage,
  }

  switch (pageKey) {
    case 'distribution':
      return <AdminDistributionHome {...props} />
    case 'distribution/orders':
      return <AdminDistributionOrders {...props} />
    case 'distribution/rules':
      return <AdminDistributionRules {...props} />
    case 'distribution/settlements':
      return <AdminDistributionSettlements {...props} />
    case 'saas/[slug]':
      return <AdminTenantDetail {...props} />
    case 'saas/[slug]/backups':
      return <AdminTenantBackups {...props} />
    case 'crew/[id]':
      return <AdminCrewDetail {...props} />
    case 'edu/answer/card':
      return <AdminAnswerCard {...props} />
    case 'edu/answer/online':
      return <AdminAnswerOnline {...props} />
    case 'edu/answer/programming':
      return <AdminAnswerProgramming {...props} />
    case 'edu/class/members':
      return <AdminClassMembers {...props} />
    case 'edu/course/chapters':
      return <AdminCourseChapters {...props} />
    case 'edu/course/pay':
      return <AdminCoursePay {...props} />
    case 'edu/exam/questions/[type]':
      return <AdminExamQuestions {...props} />
    case 'edu/student/detail':
      return <AdminStudentDetail {...props} />
    case 'edu/teacher/detail':
      return <AdminTeacherDetail {...props} />
    case 'gen-ui/ai':
      return <AdminGenUiAi {...props} />
    case 'gen-ui/preview':
      return <AdminGenUiPreview {...props} />
    case 'gen/[specId]':
      return <AdminGenSpecPage {...props} />
    case 'tool/gen':
      return <AdminToolGen {...props} />
    case 'im-channels':
      return <AdminImChannels {...props} />
    case 'notification-dispatch':
      return <AdminNotificationDispatch {...props} />
    case 'roles/auth-user':
    case 'roles/select-user':
      return <AdminRoleUsers {...props} />
    case 'security/ip-reputation':
      return <AdminIpReputation {...props} />
    case 'system/login-logs':
      return <AdminLoginLogs {...props} />
    case 'tax-session':
      return <AdminTaxSession {...props} />
    case 'site-map':
      return <AdminSiteMap {...props} />
    case 'unauthorized':
      return <AdminUnauthorized {...props} />
    default:
      return null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
