// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'

export interface AdminWorkspaceTab {
  href: string
  label: string
}

/** 定价工作台:总览、治理、价目维护共用一套入口,避免三套页面各挂各的。 */
export const PRICING_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/model-pricing', label: '价目总览' },
  { href: '/admin/model-pricing-console', label: '定价治理' },
  { href: '/admin/ai-pricing', label: '价目维护' },
]

/** 分析中心:经营总览、访问统计、访问趋势、统计快照统一入口。 */
export const ANALYTICS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/bi-dashboard', label: '经营总览' },
  { href: '/admin/visit-tracking', label: '访问统计' },
  { href: '/admin/visit-trend', label: '访问趋势' },
  { href: '/admin/statistics', label: '统计快照' },
  { href: '/admin/downloads', label: '下载统计' },
]

/** 用户中心:全部用户、会员、VIP 记录统一入口;组织成员已并入全部用户。 */
export const USER_CENTER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/users', label: '全部用户' },
  { href: '/admin/members', label: '会员' },
  { href: '/admin/auth-user-vip', label: 'VIP 记录' },
  { href: '/admin/members/levels', label: '等级配置' },
]

/** 健康检查:系统后端与 AI 供应商状态统一入口,排障时不用在两页之间猜。 */
export const HEALTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/backend-health', label: '系统健康' },
  { href: '/admin/providers-health', label: '供应商健康' },
]

/** 行为分析:事件统计与观看记录统一入口。 */
export const BEHAVIOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/behavior-analytics', label: '行为分析' },
  { href: '/admin/behavior', label: '观看记录' },
]

/** 教育中心:教育总览、教育设置、AI 经验学习统一入口。 */
export const EDU_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu', label: '教育总览' },
  { href: '/admin/edu-settings', label: '教育设置' },
  { href: '/admin/meta-learner', label: '经验学习' },
]

/** 学习管理:课程章节、课程分类、报名记录、专题分类统一入口。 */
export const LEARN_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/course/chapters', label: '课程章节' },
  { href: '/admin/edu/course/categories', label: '课程分类' },
  { href: '/admin/edu/learn/signup-batch', label: '报名批次' },
  { href: '/admin/edu/learn/signup-batchlesson', label: '批量报名(课次)' },
  { href: '/admin/edu/learn/topics', label: '专题分类' },
]

/** 学员管理:学员列表与等级配置统一入口。 */
export const STUDENT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/student', label: '学员管理' },
  { href: '/admin/edu/student/levels', label: '学员等级' },
]

/** 考试管理:考试主页、场次安排、成绩、排名统一入口。 */
export const EXAM_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/exam', label: '考试管理' },
  { href: '/admin/edu/exam/arrangements', label: '考试安排' },
  { href: '/admin/edu/exam/questions', label: '题库管理' },
  { href: '/admin/edu/exam/categories', label: '考试分类' },
  { href: '/admin/edu/exam/grades', label: '考试成绩' },
  { href: '/admin/edu/exam/records', label: '考试记录' },
  { href: '/admin/edu/exam/ranking', label: '成绩排名' },
]

/** 教育财务:支付日志、发票管理、财务统计统一入口。 */
export const EDU_FINANCE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/finance', label: '支付日志' },
  { href: '/admin/edu/finance/invoices', label: '发票管理' },
  { href: '/admin/edu/finance/statistics', label: '财务统计' },
]

/** 课程管理:课程列表与回收站统一入口。 */
export const COURSE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/course', label: '课程列表' },
  { href: '/admin/edu/course/trash', label: '回收站' },
]

/** 证书管理:证书、模板、已发放统一入口(模板与已发放此前零入口)。 */
export const CERTIFICATE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/certificate', label: '证书管理' },
  { href: '/admin/edu/certificate/templates', label: '证书模板' },
  { href: '/admin/edu/certificate/issued', label: '已发证书' },
]

/** 班级管理:班级、成员、课表统一入口(成员与课表此前零入口)。 */
export const CLASS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/class', label: '班级管理' },
  { href: '/admin/edu/class/members', label: '班级成员' },
  { href: '/admin/edu/class/schedule', label: '班级课表' },
]

/** 教师管理:教师名单与资格审核统一入口(审核此前零入口)。 */
export const TEACHER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/teacher', label: '教师管理' },
  { href: '/admin/edu/teacher/review', label: '教师审核' },
]

/** 答题卡:在线作答、答题卡、编程题统一入口。 */
export const ANSWER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/answer/online', label: '在线作答' },
  { href: '/admin/edu/answer/card', label: '答题卡' },
  { href: '/admin/edu/answer/programming', label: '编程题' },
]

/** 学习报表:报名、课程、会员、企业学习四张报表统一入口。 */
export const REPORTS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/reports/signup', label: '报名报表' },
  { href: '/admin/edu/reports/lessonstudy', label: '课程报表' },
  { href: '/admin/edu/reports/memberstudy', label: '会员报表' },
  { href: '/admin/edu/reports/companystudy', label: '企业报表' },
]

/** 会员管理:企业、类型、部门、日志、待审核统一入口(除企业外此前均零入口)。 */
export const MEMBER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/member/companies', label: '企业' },
  { href: '/admin/member/company-types', label: '企业类型' },
  { href: '/admin/member/departments', label: '部门' },
  { href: '/admin/member/logs', label: '会员日志' },
  { href: '/admin/member/unaudited', label: '待审核' },
  { href: '/admin/member/blacklist', label: '黑名单' },
]

/** 安全中心:安全异常、IP 信誉、威胁看板统一入口。 */
export const SECURITY_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/security/anomalies', label: '安全异常' },
  { href: '/admin/security/ip-reputation', label: 'IP 信誉' },
  { href: '/admin/security/threat-dashboard', label: '威胁看板' },
]

/** 授权中心:授权应用、授权令牌、授权审计统一入口。 */
export const OAUTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/oauth/apps', label: '授权应用' },
  { href: '/admin/oauth/tokens', label: '授权令牌' },
  { href: '/admin/oauth/audit', label: '授权审计' },
]

/** 监控中心:面板、告警、转化漏斗统一入口。 */
export const MONITOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/monitor/panels', label: '监控面板' },
  { href: '/admin/monitor/alerts', label: '告警' },
  { href: '/admin/monitor/funnel', label: '转化漏斗' },
]

/** 定时任务:任务列表与执行日志统一入口。 */
export const SCHEDULE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/schedule', label: '定时任务' },
  { href: '/admin/schedule/logs', label: '执行日志' },
  { href: '/admin/backup-jobs', label: '备份任务' },
]

/** 税务:税务管理与电子税务局会话托管统一入口。 */
export const TAX_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/tax', label: '税务管理' },
  { href: '/admin/tax-session', label: '会话托管' },
]

/** 中转站:全部运营子页统一入口，避免侧栏收敛后子页失去导航入口。 */
export const RELAY_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/relay', label: '中转站' },
  { href: '/admin/relay/overview', label: '运行总览' },
  { href: '/admin/relay/models', label: '中转模型' },
  { href: '/admin/relay/channels', label: '渠道映射' },
  { href: '/admin/relay/key-pool', label: '密钥池' },
  { href: '/admin/relay/account-pool', label: '账号池' },
  { href: '/admin/relay/key-scheduling', label: '调度控制' },
  { href: '/admin/relay/auth-sessions', label: '授权会话' },
  { href: '/admin/relay/tasks', label: '任务管理' },
  { href: '/admin/relay/discovery', label: '动态发现' },
  { href: '/admin/relay/logs', label: '中转日志' },
  { href: '/admin/relay/alert-rules', label: '告警规则' },
  { href: '/admin/relay/error-rules', label: '错误透传' },
  { href: '/admin/relay/capacity', label: '容量与趋势' },
  { href: '/admin/relay/insights', label: '运营洞察' },
  { href: '/admin/relay/enterprise', label: '企业合规' },
  { href: '/admin/relay/plugins', label: '插件系统' },
  { href: '/admin/relay/peak-pricing', label: '分时倍率' },
  { href: '/admin/relay/prompt-audit', label: '提示词审计' },
  { href: '/admin/relay/user-attributes', label: '用户属性' },
  { href: '/admin/relay/data-management', label: '数据管理' },
  { href: '/admin/relay-param-ops', label: '参数覆盖' },
]

/** 内容审核:评论、日志与应用举报统一入口。 */
export const MODERATION_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/comments', label: '评论管理' },
  { href: '/admin/comment-logs', label: '评论日志' },
  { href: '/admin/video-logs', label: '视频日志' },
  { href: '/admin/gen-apps/reports', label: '应用举报' },
  { href: '/admin/demand-audit', label: '需求审核' },
]

/** 直播管理:直播、分类、讲师统一入口。 */
export const LIVE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/live', label: '直播管理' },
  { href: '/admin/live/categories', label: '直播分类' },
  { href: '/admin/live/lecturers', label: '讲师管理' },
]

/** 圈子管理:圈子与动态统一入口。 */
export const CIRCLES_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/circles', label: '圈子管理' },
  { href: '/admin/circles/dynamics', label: '圈子动态' },
]

/** 资讯管理:资讯与分类统一入口。 */
export const NEWS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/news', label: '资讯管理' },
  { href: '/admin/news/categories', label: '资讯分类' },
]

/** 营销运营:规则、变现、热词与会员转化统一入口。 */
export const MARKETING_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/promotion-rule', label: '营销规则' },
  { href: '/admin/monetization', label: '变现管理' },
  { href: '/admin/search-hot-words', label: '搜索热词' },
  { href: '/admin/vip-enterprise-leads', label: '企业询价线索' },
  { href: '/admin/vip-funnel', label: '会员转化漏斗' },
]

/** 渠道与集成配置:基础配置、配额、充值与消息渠道统一入口。 */
export const CONFIG_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/configs', label: '系统配置' },
  { href: '/admin/channel-quota', label: '渠道配额' },
  { href: '/admin/topup-config', label: '充值配置' },
  { href: '/admin/im-channels', label: '消息渠道' },
  { href: '/admin/wechat-hub', label: '微信中心' },
]

/** 客户支持:客服、工单、工单回复与私信统一入口。 */
export const SUPPORT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/customer-service', label: '客服' },
  { href: '/admin/ticket', label: '工单' },
  { href: '/admin/ticket-reply', label: '工单回复' },
  { href: '/admin/private-letters', label: '私信管理' },
]

/** 分销中心:总览、订单、结算、规则、提现统一入口。 */
export const DISTRIBUTION_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/distribution', label: '分销总览' },
  { href: '/admin/distribution/orders', label: '分销订单' },
  { href: '/admin/distribution/settlements', label: '结算记录' },
  { href: '/admin/distribution/rules', label: '佣金规则' },
]

/** 学习内容:学习主页、直播、录播、资料、作业、记录、计划、地图、专题、提醒、社区统一入口。 */
export const LEARN_CONTENT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/learn', label: '学习内容' },
  { href: '/admin/edu/learn/live', label: '直播' },
  { href: '/admin/edu/learn/recorded', label: '录播' },
  { href: '/admin/edu/learn/materials', label: '资料' },
  { href: '/admin/edu/learn/homework', label: '作业' },
  { href: '/admin/edu/learn/records', label: '记录' },
  { href: '/admin/edu/learn/plan', label: '计划' },
  { href: '/admin/edu/learn/maps', label: '地图' },
  { href: '/admin/edu/learn/topics', label: '专题' },
  { href: '/admin/edu/learn/remind', label: '提醒' },
  { href: '/admin/edu/learn/community', label: '社区' },
]

/** 生成式 UI 管理台:总览、AI 生成、审计台账、漂移检测、页面预览统一入口。 */
export const GEN_UI_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/gen-ui', label: '生成式 UI' },
  { href: '/admin/gen-ui/ai', label: 'AI 生成' },
  { href: '/admin/gen-ui/audit-ledger', label: '审计台账' },
  { href: '/admin/gen-ui/drift', label: '漂移检测' },
  { href: '/admin/gen-ui/preview', label: '页面预览' },
]

/** 多语言看板:看板、语言对比、缺失 Key 统一入口。 */
export const I18N_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/i18n-dashboard', label: '多语言看板' },
  { href: '/admin/i18n-dashboard/compare', label: '语言对比' },
  { href: '/admin/i18n-dashboard/missing', label: '缺失 Key' },
]

/** 积分中心:积分渠道、发放记录、积分规则统一入口。 */
export const POINT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/point', label: '积分管理' },
  { href: '/admin/point/records', label: '积分记录' },
  { href: '/admin/point/rules', label: '积分规则' },
]

/** 资源管理:资源总览、资源分类、商品分类、商品、标签统一入口。 */
export const RESOURCES_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/resources', label: '资源总览' },
  { href: '/admin/resources/categories', label: '资源分类' },
  { href: '/admin/resources/product-categories', label: '商品分类' },
  { href: '/admin/resources/products', label: '资源商品' },
  { href: '/admin/resources/tags', label: '资源标签' },
]

/** SaaS 租户:租户列表、租户证书、运营指标统一入口。 */
export const SAAS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/saas', label: '租户管理' },
  { href: '/admin/saas/certificates', label: '租户证书' },
  { href: '/admin/saas/metrics', label: '运营指标' },
]

/** 短信中心:短信模板、发送运维、短信接收统一入口。 */
export const SMS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/sms', label: '短信管理' },
  { href: '/admin/sms/operations', label: '短信运维' },
  { href: '/admin/sms-receive', label: '短信接收' },
]

/** 主题中心:主题列表、新建、配色、字体、暗色模式、资源、预设、导出统一入口。 */
export const THEME_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/theme', label: '主题列表' },
  { href: '/admin/theme/create', label: '新建主题' },
  { href: '/admin/theme/colors', label: '配色方案' },
  { href: '/admin/theme/fonts', label: '字体设置' },
  { href: '/admin/theme/dark-mode', label: '暗色模式' },
  { href: '/admin/theme/assets', label: '主题资源' },
  { href: '/admin/theme/presets', label: '主题预设' },
  { href: '/admin/theme/export', label: '导出主题' },
]

const WORKSPACES: AdminWorkspaceTab[][] = [
  PRICING_TABS,
  ANALYTICS_TABS,
  USER_CENTER_TABS,
  HEALTH_TABS,
  BEHAVIOR_TABS,
  EDU_TABS,
  LEARN_TABS,
  STUDENT_TABS,
  EXAM_TABS,
  EDU_FINANCE_TABS,
  COURSE_TABS,
  CERTIFICATE_TABS,
  CLASS_TABS,
  TEACHER_TABS,
  ANSWER_TABS,
  REPORTS_TABS,
  MEMBER_TABS,
  SECURITY_TABS,
  OAUTH_TABS,
  MONITOR_TABS,
  SCHEDULE_TABS,
  TAX_TABS,
  RELAY_TABS,
  DISTRIBUTION_TABS,
  LEARN_CONTENT_TABS,
  GEN_UI_TABS,
  I18N_TABS,
  POINT_TABS,
  RESOURCES_TABS,
  SAAS_TABS,
  SMS_TABS,
  THEME_TABS,
  MODERATION_TABS,
  LIVE_TABS,
  CIRCLES_TABS,
  NEWS_TABS,
  MARKETING_TABS,
  CONFIG_TABS,
  SUPPORT_TABS,
]

/** 页签超过该数量时折叠：直显前 N 项，其余收进「更多」下拉，避免 20+ 项横向长条滚动找不着北。 */
const MAX_VISIBLE_TABS = 9

const TAB_CLASS = 'rounded-md px-3 py-1.5 text-label transition-colors'
const TAB_ACTIVE_CLASS = 'bg-cta text-cta-foreground'
const TAB_IDLE_CLASS = 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'

export function AdminWorkspaceTabs({ items }: { items?: AdminWorkspaceTab[] }) {
  const pathname = usePathname()
  const tabs = items ?? WORKSPACES.find((group) => group.some((item) => item.href === pathname))
  if (!tabs) return null

  // 超过阈值才折叠（10 项及以内原样平铺）；当前页若落在折叠区，提到可见区末尾，保证用户始终看得见自己在哪一页。
  let visible = tabs
  let hidden: AdminWorkspaceTab[] = []
  if (tabs.length > MAX_VISIBLE_TABS + 1) {
    const activeIndex = tabs.findIndex((item) => item.href === pathname)
    if (activeIndex >= MAX_VISIBLE_TABS) {
      visible = [...tabs.slice(0, MAX_VISIBLE_TABS - 1), tabs[activeIndex]!]
      hidden = tabs.filter((tab) => !visible.some((item) => item.href === tab.href))
    } else {
      visible = tabs.slice(0, MAX_VISIBLE_TABS)
      hidden = tabs.slice(MAX_VISIBLE_TABS)
    }
  }

  return (
    <nav
      aria-label="工作台分区"
      className="border-line-container bg-background sticky top-0 z-20 -mx-4 mb-4 overflow-x-auto border-b px-4"
    >
      <div className="flex min-w-max items-center gap-1 py-2">
        {visible.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(TAB_CLASS, active ? TAB_ACTIVE_CLASS : TAB_IDLE_CLASS)}
            >
              {item.label}
            </Link>
          )
        })}
        {hidden.length > 0 && (
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={`更多分区（${hidden.length} 项）`}
                className={cn(TAB_CLASS, TAB_IDLE_CLASS, 'inline-flex items-center gap-1')}
              >
                更多
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={6}
                className="z-[2200] max-h-[60vh] min-w-[10rem] overflow-y-auto rounded-md border border-line-container-strong bg-popover p-1 text-popover-foreground shadow-elevation-md"
              >
                {hidden.map((item) => (
                  <DropdownMenu.Item key={item.href} asChild>
                    <Link
                      href={item.href}
                      aria-current={pathname === item.href ? 'page' : undefined}
                      className="flex items-center rounded-sm px-2 py-1.5 text-label text-popover-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent"
                    >
                      {item.label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </div>
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
