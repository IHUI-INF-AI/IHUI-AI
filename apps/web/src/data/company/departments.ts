// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的公司」部门与能力登记表（2026-12-09 立）
 *
 * 口径：
 *  - 只做**归口与命名**，不新增、不删除任何页面；每条 href 都指向已存在路由。
 *  - 一个能力 = 一个业务入口 + 若干保留页面（pages），既整合入口，又不丢已开发功能。
 *  - 部门 pageCount 来自 935 条原始 Web 路由体检的归口读数（当前 UI_ROUTES 用户页为 934）；
 *    含跨部门共用页，故合计大于总数。
 *  - 图标从现有导航清单按 href 反查，避免第二份图标表漂移。
 */

import {
  Building2,
  Code2,
  GraduationCap,
  LifeBuoy,
  Megaphone,
  Newspaper,
  Radio,
  ShoppingBag,
  UsersRound,
  Wallet,
} from 'lucide-react'

import { COMPANY_DEPARTMENT_META_BY_ID, type CompanyDepartmentId } from '@ihui/shared/constants'
import { DOMAIN_HUB_GROUPS, NAV_GROUPS, flattenNavItems } from '@/components/sidebar/nav-data'
import type { NavItem } from '@/components/sidebar/types'

/** 与侧边栏同源的图标类型：只约定 className，避免第二套图标契约。 */
export type CompanyIcon = NavItem['icon']

export interface CompanyPageLink {
  name: string
  href: string
  /** 仅管理员可见（页面本身有后端守卫，前端隐藏不承担鉴权）。 */
  adminOnly?: boolean
  /** 需要任一权限点；管理员自动放行。 */
  permission?: string
}

export interface CompanyCapability {
  name: string
  summary: string
  href: string
  pages?: CompanyPageLink[]
  /** 仅管理员可见（页面本身有后端 admin 守卫，前端隐藏不承担鉴权）。 */
  adminOnly?: boolean
  /** 需要任一权限点；管理员自动放行。 */
  permission?: string
}

export interface CompanySection {
  id: string
  title: string
  summary: string
  capabilities: CompanyCapability[]
}

export interface CompanyDepartment {
  id: string
  name: string
  codename: string
  lead: string
  summary: string
  icon: CompanyIcon
  pageCount: number
  /**
   * 与本部门业务对得上的功能域工作台(/domains/<slug>)。
   *
   * 公司和域是同一批能力的两个视图,以前互不相通:从公司进部门后就出不去,
   * 从域入口页也回不到部门。这条只做「相关工作台」的可见回链,不是归属声明
   * —— 一个域可服务多个部门(如平台运营部与客服合规部都走管理域),不重复登记页面。
   */
  domainHref?: string
  /** domainHref 的显示名(与域入口页大标题同口径:教育 / 内容 / 交易 / 人事部 / 开发者 / 管理) */
  domainName?: string
  sections: CompanySection[]
}

/** 现有导航全量索引：用于按 href 取图标，不复制第二份图标清单。 */
const NAV_INDEX: Map<string, NavItem> = (() => {
  const map = new Map<string, NavItem>()
  for (const group of [...NAV_GROUPS, ...DOMAIN_HUB_GROUPS]) {
    for (const item of flattenNavItems(group.items)) {
      if (!map.has(item.href)) map.set(item.href, item)
    }
  }
  return map
})()

export function companyIcon(href: string, fallback: CompanyIcon): CompanyIcon {
  return NAV_INDEX.get(href)?.icon ?? fallback
}

const p = (name: string, href: string): CompanyPageLink => ({ name, href })
const pa = (name: string, href: string): CompanyPageLink => ({ name, href, adminOnly: true })

const COMPANY_DEPARTMENT_ROWS: Omit<CompanyDepartment, 'name' | 'summary'>[] = [
  {
    id: 'gm',
    domainHref: '/domains/admin',
    domainName: '管理',
    codename: 'GM',
    lead: '你（董事长）',
    icon: Building2,
    pageCount: 26,
    sections: [
      {
        id: 'cockpit',
        title: '经营驾驶舱',
        summary: '一屏看清业务、组织与风险，不用在多个后台之间来回切。',
        capabilities: [
          {
            name: '经营总览',
            summary: '管理后台总入口，汇总用户、订单、内容与系统状态。',
            href: '/admin',
            adminOnly: true,
            pages: [
              p('经营统计', '/admin/statistics'),
              p('业务驾驶舱', '/admin/bi-dashboard'),
              p('绩效看板', '/admin/performance-dashboard'),
              p('错误看板', '/admin/error-dashboard'),
            ],
          },
          {
            name: '组织治理',
            summary: '用户、成员、角色与工作流一处编排。',
            href: '/admin/org-governance',
            adminOnly: true,
            pages: [
              p('用户中心', '/admin/user-center'),
              p('成员管理', '/members'),
              p('工作流审批', '/admin/workflows'),
            ],
          },
        ],
      },
      {
        id: 'governance',
        title: '制度与审计',
        summary: '每一次关键操作都留痕，出了问题能追到人和时间。',
        capabilities: [
          {
            name: '审计日志',
            summary: '管理操作、系统操作与授权审计统一检索。',
            href: '/admin/logs',
            adminOnly: true,
            pages: [
              p('系统操作日志', '/admin/system/operation-logs'),
              p('授权审计', '/admin/oauth/audit'),
            ],
          },
          {
            name: '主题与品牌',
            summary: '全站视觉、导航与品牌素材的统一配置。',
            href: '/admin/theme',
            adminOnly: true,
          },
        ],
      },
      {
        id: 'collab',
        title: '跨部门协同',
        summary: '找不到的功能、要跨部门办的事，从这里进。',
        capabilities: [
          {
            name: '全站功能索引',
            summary: '934 个用户页按部门与关键词统一检索，不再靠记 URL。',
            href: '/all',
          },
          {
            name: '生态市场',
            summary: '应用、广场与外部生态的统一入口。',
            href: '/ecosystem',
            pages: [p('AI应用', '/agents'), p('广场', '/plaza')],
          },
        ],
      },
    ],
  },
  {
    id: 'edu',
    domainHref: '/domains/edu',
    domainName: '教育',
    codename: 'EDU',
    lead: 'AI 教学总监',
    icon: GraduationCap,
    pageCount: 141,
    sections: [
      {
        id: 'teaching',
        title: '教学主流程',
        summary: '学生从学习、直播、考试到复习，入口只留一条主线。',
        capabilities: [
          {
            name: '学习中心',
            summary: '课程学习、笔记、问答与进度聚合。',
            href: '/learn',
            pages: [
              p('学习仪表盘', '/dashboard'),
              p('教育仪表盘', '/edu/dashboard'),
              p('课堂笔记', '/edu/notes'),
              p('学习问答', '/edu/qa'),
              p('学习进度', '/edu/progress'),
            ],
          },
          {
            name: '直播课堂',
            summary: '直播授课与 AI 视频编排。',
            href: '/live',
            pages: [p('AI 视频编排', '/edu-ai/video-compose')],
          },
          {
            name: '考试与错题',
            summary: '考试、错题本与每日复习闭环。',
            href: '/exam',
            pages: [
              p('错题本', '/exam/wrong-questions'),
              p('教育考试', '/edu/exam'),
              p('每日复习', '/learn/review'),
            ],
          },
          {
            name: '课表与出勤',
            summary: '课表、学生考勤与教务排课。',
            href: '/schedule',
            pages: [
              p('学生课表', '/edu/schedule'),
              p('我的考勤', '/edu/attendance'),
              p('教务排课', '/edu/edu-management/schedule'),
              p('教务考勤', '/edu/edu-management/attendance'),
            ],
          },
        ],
      },
      {
        id: 'academic',
        title: '教务管理',
        summary: '班级、课程、考试、证书与教学财务，后台一次办完。',
        capabilities: [
          {
            name: '教务总台',
            summary: '排课、考勤、成绩、作业、招生、历史、财务、食堂与采购。',
            href: '/edu/edu-management/schedule',
            permission: 'edu:manage',
            pages: [
              p('成绩管理', '/edu/edu-management/grades'),
              p('作业管理', '/edu/edu-management/homework'),
              p('智能排课', '/edu/edu-management/scheduling'),
              p('招生管理', '/edu/edu-management/enrollment'),
              p('历史记录', '/edu/edu-management/history'),
              p('教育财务', '/edu/edu-management/finance'),
              p('食堂管理', '/edu/edu-management/meal'),
              p('学习计划', '/edu/edu-management/study-plan'),
              p('食堂采购', '/edu/edu-management/procurement'),
            ],
          },
          {
            name: '班级与课程',
            summary: '班级、课程与班级成员的后台维护。',
            href: '/admin/edu',
            adminOnly: true,
            pages: [
              p('班级管理', '/admin/edu/class'),
              p('课程管理', '/admin/edu/course'),
              p('班级成员', '/admin/edu/class/members'),
              p('班级课表', '/admin/edu/class/schedule'),
            ],
          },
          {
            name: '考试与证书',
            summary: '在线答题、编程题、证书模板与签发。',
            href: '/admin/edu/exam',
            adminOnly: true,
            pages: [
              p('答题卡', '/admin/edu/answer/card'),
              p('在线答题', '/admin/edu/answer/online'),
              p('编程题', '/admin/edu/answer/programming'),
              p('证书管理', '/admin/edu/certificate'),
              p('已签发证书', '/admin/edu/certificate/issued'),
              p('证书模板', '/admin/edu/certificate/templates'),
            ],
          },
        ],
      },
      {
        id: 'teachers',
        title: '教师与教研',
        summary: '讲师、听评课、教研报表与课程审核。',
        capabilities: [
          {
            name: '讲师中心',
            summary: '讲师资料与课程展示。',
            href: '/lecturers',
          },
          {
            name: '教研与听评课',
            summary: '教研报表、听课评课与课程审核。',
            href: '/admin/edu/reports/lessonstudy',
            adminOnly: true,
            pages: [
              p('公司学习报表', '/admin/edu/reports/companystudy'),
              p('会员学习报表', '/admin/edu/reports/memberstudy'),
              p('报名报表', '/admin/edu/reports/signup'),
              p('教师审核', '/admin/edu/teacher/review'),
              p('课程审核', '/admin/edu/course/audit'),
            ],
          },
        ],
      },
      {
        id: 'edu-ai',
        title: 'AI 教学',
        summary: '批改、课程、学习地图、教师认证与家长端。',
        capabilities: [
          {
            name: 'AI 批改',
            summary: '作业与试卷的 AI 批改。',
            href: '/edu-ai/marking',
          },
          {
            name: 'AI 课程与学习地图',
            summary: 'AI 课程、学习地图与 AIGC 教学工具。',
            href: '/edu-ai/courses',
            pages: [p('学习地图', '/edu-ai/map'), p('AIGC 工具', '/edu-ai/aigc-tools')],
          },
          {
            name: '教师认证与政策',
            summary: 'AI 教师认证与教育政策库。',
            href: '/edu-ai/certification',
            pages: [p('政策库', '/edu-ai/policy')],
          },
          {
            name: '家长端',
            summary: '家长绑定学生、查看孩子学习数据。',
            href: '/edu/parent',
          },
          {
            name: '课程商城',
            summary: '课程购买与教育商品。',
            href: '/edu/shop',
          },
        ],
      },
    ],
  },
  {
    id: 'content',
    domainHref: '/domains/content',
    domainName: '内容',
    codename: 'CONTENT',
    lead: 'AI 内容主编',
    icon: Newspaper,
    pageCount: 51,
    sections: [
      {
        id: 'production',
        title: '内容生产',
        summary: '公众号、口播、多平台发布与文档工具。',
        capabilities: [
          {
            name: '公众号创作',
            summary: '选题、写作、排版与公众号群发。',
            href: '/self-media/wechat',
          },
          {
            name: '口播创作',
            summary: '口播脚本、数字人与短视频成片。',
            href: '/self-media/koubo',
          },
          {
            name: '多平台发布',
            summary: '一份内容分发到 14 个平台，发布记录可回看。',
            href: '/publish/history',
          },
          {
            name: '文档与音视频工具',
            summary: '在线文档、PDF 工具与语音转写。',
            href: '/feature-center/documents',
            pages: [p('PDF 工具台', '/tools/pdf'), p('语音转写', '/tools/voice-stt')],
          },
        ],
      },
      {
        id: 'community',
        title: '社区与资讯',
        summary: '广场、资讯、话题、问答、圈子与资源。',
        capabilities: [
          {
            name: '广场',
            summary: '全站内容与创作者动态。',
            href: '/plaza',
          },
          {
            name: '资讯与公告',
            summary: '资讯发布与站内公告。',
            href: '/news',
            pages: [p('公告', '/announcements')],
          },
          {
            name: '话题与问答',
            summary: '话题讨论与问答。',
            href: '/topics',
            pages: [p('问答', '/asks')],
          },
          {
            name: '圈子与资源',
            summary: '圈子、资源库与标签。',
            href: '/circles',
            pages: [p('资源库', '/resources'), p('标签', '/tags')],
          },
        ],
      },
      {
        id: 'messages',
        title: '消息与协作',
        summary: '站内消息、私信与群组。',
        capabilities: [
          {
            name: '站内消息',
            summary: '通知、评论、粉丝、点赞、收藏与私信。',
            href: '/messages/notice',
          },
          {
            name: '私信与群组',
            summary: '用户一对一私信与自建群组。',
            href: '/letters',
            pages: [p('群组', '/groups')],
          },
        ],
      },
      {
        id: 'assets',
        title: '企业与内容资产',
        summary: '企业中心、团队、分销、博客与授权平台。',
        capabilities: [
          {
            name: '企业中心',
            summary: '企业资料、团队与成员协作。',
            href: '/enterprise',
            pages: [p('团队', '/teams')],
          },
          {
            name: '分销推广',
            summary: '内容分销与推广链接。',
            href: '/distribution',
          },
          {
            name: '技术博客',
            summary: '对外技术文章与品牌内容。',
            href: '/blog',
          },
          {
            name: '授权平台',
            summary: '第三方应用授权与 OAuth 平台。',
            href: '/oauth/platform',
          },
        ],
      },
    ],
  },
  {
    id: 'marketing',
    domainHref: '/domains/content',
    domainName: '内容',
    codename: 'MKT',
    lead: 'AI 增长负责人',
    icon: Megaphone,
    pageCount: 64,
    sections: [
      {
        id: 'growth',
        title: '增长与分发',
        summary: '分销、邀请、活动与生态流量。',
        capabilities: [
          {
            name: '分销推广',
            summary: '分销关系、佣金与邀请奖励。',
            href: '/distribution',
            pages: [p('邀请奖励', '/invitations')],
          },
          {
            name: '活动运营',
            summary: '站内活动、报名与奖品。',
            href: '/activities',
          },
          {
            name: '生态市场',
            summary: '应用商店、广场与生态合作入口。',
            href: '/ecosystem',
            pages: [
              p('AI应用', '/agents'),
              p('AI 技能', '/ai-skills'),
              p('技能市场', '/skills/market'),
              p('能力市场', '/capability-market'),
              p('生成应用广场', '/app-square'),
              p('我的应用', '/apps'),
              p('MCP 商店', '/mcp-store'),
              p('插件市场', '/plugins'),
              p('工具市场', '/tools'),
              p('模型广场', '/models'),
              p('模型价格', '/models-pricing'),
              p('规格中心', '/spec'),
              p('AI 世界', '/ai-world'),
              p('广场', '/plaza'),
            ],
          },
        ],
      },
      {
        id: 'brand',
        title: '品牌与内容营销',
        summary: '自媒体矩阵、资讯投放与技术博客。',
        capabilities: [
          {
            name: '自媒体矩阵',
            summary: '公众号、口播、多平台发布与技术博客。',
            href: '/self-media/wechat',
            pages: [
              p('口播创作', '/self-media/koubo'),
              p('多平台发布', '/publish/history'),
              p('技术博客', '/blog'),
            ],
          },
          {
            name: '资讯投放',
            summary: '资讯与公告的对外投放。',
            href: '/news',
            pages: [p('公告', '/announcements')],
          },
        ],
      },
      {
        id: 'insight',
        title: '市场洞察',
        summary: '股票、基金、AI 世界与经营看板。',
        capabilities: [
          {
            name: '股票与基金',
            summary: '行情分析与基金数据。',
            href: '/stock',
            pages: [p('基金数据', '/fund-data')],
          },
          {
            name: 'AI 世界',
            summary: 'AI 资讯、收藏与趋势观察。',
            href: '/ai-world',
            pages: [p('AI 收藏', '/ai-world/favorites')],
          },
          {
            name: '经营看板',
            summary: '市场与经营数据的统一看板。',
            href: '/bi-dashboard',
          },
        ],
      },
      {
        id: 'leads',
        title: '线索与客户',
        summary: '企业客户、团队与外呼获客。',
        capabilities: [
          {
            name: '企业客户',
            summary: '企业资料、团队与客户消息。',
            href: '/enterprise',
            pages: [p('团队', '/teams'), p('客户消息', '/messages/notice')],
          },
          {
            name: '外呼营销',
            summary: '批量外呼任务与话术编排。',
            href: '/edu-ai/outbound',
          },
        ],
      },
    ],
  },
  {
    id: 'sales',
    domainHref: '/domains/trade',
    domainName: '交易',
    codename: 'SALES',
    lead: 'AI 销售总监',
    icon: ShoppingBag,
    pageCount: 53,
    sections: [
      {
        id: 'orders',
        title: '交易与订单',
        summary: '下单、支付、钱包与发票。',
        capabilities: [
          {
            name: '订单中心',
            summary: '全部订单与订单状态。',
            href: '/orders',
          },
          {
            name: '收银与支付',
            summary: '收银台与支付方式。',
            href: '/payment',
          },
          {
            name: '钱包',
            summary: '余额、充值、提现与流水。',
            href: '/wallet',
          },
          {
            name: '发票',
            summary: '开票申请与发票管理。',
            href: '/invoices',
          },
        ],
      },
      {
        id: 'member',
        title: '会员与权益',
        summary: '会员中心、订阅、优惠券、积分与 VIP。',
        capabilities: [
          {
            name: '会员中心',
            summary: '会员总览、权益、优惠券、地址、收藏、历史、邀请、反馈、帮助与设置。',
            href: '/member/dashboard',
            pages: [
              p('会员权益', '/member/benefits'),
              p('优惠券', '/member/coupons'),
              p('收货地址', '/member/addresses'),
              p('会员收藏', '/member/favorites'),
              p('浏览历史', '/member/history'),
              p('会员反馈', '/member/feedback'),
              p('会员帮助', '/member/help'),
              p('会员设置', '/member/settings'),
              p('积分', '/points'),
              p('教育积分', '/edu-points'),
              p('VIP', '/vip'),
            ],
          },
          {
            name: '会员订阅',
            summary: '订阅计划、续费与退款。',
            href: '/member/subscription',
            pages: [p('退款', '/refund'), p('邀请奖励', '/invitations')],
          },
        ],
      },
      {
        id: 'channel',
        title: '渠道与佣金',
        summary: '收益、交易员、分销与基金股票。',
        capabilities: [
          {
            name: '收益中心',
            summary: '佣金、收益与提现记录。',
            href: '/earnings',
          },
          {
            name: '交易员与分销',
            summary: '交易员入驻、分销关系与邀请奖励。',
            href: '/traders',
            pages: [p('分销', '/distribution'), p('邀请奖励', '/invitations')],
          },
          {
            name: '基金与股票',
            summary: '基金数据与股票行情。',
            href: '/fund-data',
            pages: [p('股票分析', '/stock')],
          },
        ],
      },
      {
        id: 'smart-sales',
        title: '智能销售',
        summary: '外呼与销售自动化。',
        capabilities: [
          {
            name: '外呼营销',
            summary: '批量外呼任务、话术与结果回看。',
            href: '/edu-ai/outbound',
          },
        ],
      },
    ],
  },
  {
    id: 'finance',
    domainHref: '/domains/trade',
    domainName: '交易',
    codename: 'FIN',
    lead: 'AI 财务主管',
    icon: Wallet,
    pageCount: 22,
    sections: [
      {
        id: 'finance-ai',
        title: '财务 AI',
        summary: '智能记账、税务申报与财务账套。',
        capabilities: [
          {
            name: '财务 AI',
            summary: 'AI 记账与税务申报。',
            href: '/finance-ai',
          },
          {
            name: '账套与申报',
            summary: '客户、凭证复核、报表结账与税务申报。',
            href: '/admin/fin-accounting',
            adminOnly: true,
          },
        ],
      },
      {
        id: 'cashflow',
        title: '收支与结算',
        summary: '钱包、支付、订单、发票与退款。',
        capabilities: [
          {
            name: '收支总览',
            summary: '钱包余额、收益与流水。',
            href: '/wallet',
            pages: [p('收益中心', '/earnings')],
          },
          {
            name: '支付与订单',
            summary: '支付流水与订单结算。',
            href: '/payment',
            pages: [p('订单中心', '/orders')],
          },
          {
            name: '发票与退款',
            summary: '开票、退款与售后结算。',
            href: '/invoices',
            pages: [p('退款', '/refund')],
          },
        ],
      },
      {
        id: 'billing',
        title: '订阅与计费',
        summary: '会员订阅与开发者账单。',
        capabilities: [
          {
            name: '会员订阅',
            summary: '会员订阅计划与续费。',
            href: '/member/subscription',
          },
          {
            name: '开发者账单',
            summary: 'API 订阅、账单与用量计费。',
            href: '/developer/billing',
            pages: [
              p('开发者订阅', '/developer/subscription'),
              p('API 订阅包', '/developer/relay/subscriptions'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'hr',
    domainHref: '/domains/hr',
    domainName: '人事部',
    codename: 'HR',
    lead: 'AI 人事经理',
    icon: UsersRound,
    pageCount: 17,
    sections: [
      {
        id: 'self-service',
        title: '员工自助',
        summary: '考勤、请假、工资条、绩效、培训与报销。',
        capabilities: [
          {
            name: '考勤与请假',
            summary: '我的考勤与请假申请。',
            href: '/hr/my-attendance',
            pages: [p('我的请假', '/hr/my-leave')],
          },
          {
            name: '工资条',
            summary: '每月工资条与明细。',
            href: '/hr/my-payroll',
          },
          {
            name: '绩效与培训',
            summary: '我的绩效与培训记录。',
            href: '/hr/my-perf',
            pages: [p('我的培训', '/hr/my-training')],
          },
          {
            name: '报销',
            summary: '费用报销申请与进度。',
            href: '/hr/my-expense',
          },
        ],
      },
      {
        id: 'hr-admin',
        title: '人事管理',
        summary: '考勤、审批、人事数据与员工全周期。',
        capabilities: [
          {
            name: '人事总台',
            summary: '考勤、审批、数据看板与合同/试用/招聘/离职/发薪闭环。',
            href: '/admin/hr-attendance',
            adminOnly: true,
            pages: [
              p('人事审批', '/admin/hr-approval'),
              p('人事数据', '/admin/hr-data'),
              p('人事全周期', '/admin/hr-lifecycle'),
            ],
          },
        ],
      },
      {
        id: 'org',
        title: '组织与行政',
        summary: '团队、企业、成员与员工帮助。',
        capabilities: [
          {
            name: '团队与成员',
            summary: '团队、企业、成员与用户中心。',
            href: '/teams',
            pages: [
              p('企业中心', '/enterprise'),
              pa('成员管理', '/members'),
              pa('用户中心', '/admin/user-center'),
            ],
          },
          {
            name: '员工帮助',
            summary: '帮助中心与反馈。',
            href: '/help',
            pages: [p('会员帮助', '/member/help'), p('反馈', '/feedback')],
          },
        ],
      },
    ],
  },
  {
    id: 'tech',
    domainHref: '/domains/developer',
    domainName: '开发者',
    codename: 'TECH',
    lead: 'AI 首席架构师',
    icon: Code2,
    pageCount: 160,
    sections: [
      {
        id: 'developer',
        title: '开发者平台',
        summary: 'API、密钥、用量、订阅与开发者工具。',
        capabilities: [
          {
            name: '开发者总台',
            summary: 'API 文档、中转站、密钥与用量。',
            href: '/developer',
            pages: [
              p('API 文档', '/developer/api-docs'),
              p('中转站', '/developer/relay'),
              p('API 密钥', '/developer/relay/keys'),
              p('API 用量', '/developer/relay/usage'),
              p('API 订阅包', '/developer/relay/subscriptions'),
            ],
          },
          {
            name: 'API 工具',
            summary: '在线测试、Webhook、沙箱、限额、日志、版本与错误码。',
            href: '/playground',
            pages: [
              p('Webhook', '/developer/webhooks'),
              p('沙箱', '/developer/sandbox'),
              p('限额', '/developer/limits'),
              p('调用日志', '/developer/logs'),
              p('版本', '/developer/versions'),
              p('错误码', '/developer/error-codes'),
              p('开发者通知', '/developer/notifications'),
            ],
          },
          {
            name: '团队与设置',
            summary: '开发者团队、设置、订阅、账单与购买。',
            href: '/developer/team',
            pages: [
              p('开发者设置', '/developer/settings'),
              p('开发者账单', '/developer/billing'),
              p('开发者订阅', '/developer/subscription'),
              p('购买 API', '/purchase'),
            ],
          },
        ],
      },
      {
        id: 'ai-engineering',
        title: 'AI 工程',
        summary: '模型、智能体、高级 AI 工具与工作区。',
        capabilities: [
          {
            name: '模型中心',
            summary: '模型总览、业务模型、财务与资源。',
            href: '/models',
          },
          {
            name: '智能体平台',
            summary: '智能体、工作台、画布、团队、研发流水线与云端运行。',
            href: '/agents',
            pages: [
              p('智能体工作台', '/agent-workbench'),
              p('智能体画布', '/agent-canvas'),
              p('智能体团队', '/agent-teams'),
              p('研发流水线', '/forge'),
              p('云端运行', '/cloud-run'),
            ],
          },
          {
            name: '高级 AI 工具',
            summary: '记忆、子智能体、上下文、规格、计划、注册中心、A2A、编排与计算机操作。',
            href: '/memory',
            pages: [
              p('子智能体', '/subagents'),
              p('上下文', '/context'),
              p('规格', '/spec'),
              p('计划', '/plan'),
              p('注册中心', '/registry'),
              p('A2A', '/a2a'),
              p('编排', '/orchestration'),
              p('上下文压缩', '/context-compaction'),
              p('计算机操作', '/computer-use'),
            ],
          },
          {
            name: '工作区',
            summary: '文件、项目与任务工作区。',
            href: '/workspace',
          },
        ],
      },
      {
        id: 'knowledge',
        title: '知识与检索',
        summary: '知识库、RAG、图谱、词法检索与仓库知识。',
        capabilities: [
          {
            name: '知识库',
            summary: '知识库、RAG、图谱、SAG2、仓库 Wiki、知识卡与团队知识。',
            href: '/knowledge-base',
            pages: [
              p('知识 RAG', '/knowledge-rag'),
              p('知识图谱', '/knowledge-graph'),
              p('SAG2 词法检索', '/sag2'),
              p('仓库 Wiki', '/repo-wiki'),
              p('知识卡', '/knowledge-cards'),
              p('团队知识', '/team-knowledge'),
            ],
          },
        ],
      },
      {
        id: 'ops-device',
        title: '运维与设备',
        summary: '账号、声纹、媒体、网页工具与 IoT 设备。',
        capabilities: [
          {
            name: '账号与签到',
            summary: '账号池与服务端签到。',
            href: '/checkin',
            pages: [p('个人号池', '/account-pool')],
          },
          {
            name: '声纹与媒体',
            summary: '声纹库与媒体任务。',
            href: '/voices',
            pages: [p('媒体任务', '/media-tasks')],
          },
          {
            name: '网页与设计工具',
            summary: '网页抓取与设计稿转码。',
            href: '/web-tools',
            pages: [p('设计稿转码', '/figma-import')],
          },
          {
            name: 'IoT 与自进化',
            summary: 'IoT 设备后台与 Meta-Learner 自进化管理。',
            href: '/edu-ai/tbox',
            adminOnly: true,
            pages: [p('Meta-Learner', '/admin/meta-learner')],
          },
        ],
      },
    ],
  },
  {
    id: 'ops',
    domainHref: '/domains/admin',
    domainName: '管理',
    codename: 'OPS',
    lead: 'AI 运营总监',
    icon: Radio,
    pageCount: 134,
    sections: [
      {
        id: 'cockpit',
        title: '运营总览',
        summary: '经营、监控与错误看板。',
        capabilities: [
          {
            name: '运营后台',
            summary: '管理后台总入口、经营统计与绩效/错误看板。',
            href: '/admin',
            adminOnly: true,
            pages: [
              p('经营统计', '/admin/statistics'),
              p('绩效看板', '/admin/performance-dashboard'),
              p('错误看板', '/admin/error-dashboard'),
            ],
          },
          {
            name: '业务看板',
            summary: '业务数据驾驶舱。',
            href: '/bi-dashboard',
            pages: [pa('管理驾驶舱', '/admin/bi-dashboard')],
          },
          {
            name: '监控大屏',
            summary: '监控大屏、告警、漏斗、面板与系统监控。',
            href: '/admin/monitor/dashboard',
            adminOnly: true,
            pages: [
              p('告警', '/admin/monitor/alerts'),
              p('漏斗', '/admin/monitor/funnel'),
              p('面板', '/admin/monitor/panels'),
              p('大屏', '/admin/monitor/wallboard'),
              p('系统监控', '/admin/system/monitor'),
            ],
          },
        ],
      },
      {
        id: 'content-ops',
        title: '内容与社区运营',
        summary: '内容审核、直播资讯、社区反馈。',
        capabilities: [
          {
            name: '内容审核',
            summary: '圈子动态与资讯分类审核。',
            href: '/admin/circles/dynamics',
            adminOnly: true,
            pages: [p('资讯分类', '/admin/news/categories')],
          },
          {
            name: '直播与资讯',
            summary: '直播、资讯与公告运营。',
            href: '/admin/live',
            adminOnly: true,
            pages: [
              p('资讯管理', '/admin/news'),
              p('公告管理', '/admin/announcements'),
              p('直播课堂', '/live'),
              p('资讯', '/news'),
            ],
          },
          {
            name: '社区与反馈',
            summary: '社区、广场与用户反馈。',
            href: '/admin/feedbacks',
            adminOnly: true,
            pages: [p('社区', '/community'), p('广场', '/plaza')],
          },
        ],
      },
      {
        id: 'growth-ops',
        title: '增长与活动',
        summary: '智能体市场、需求广场、活动与分销。',
        capabilities: [
          {
            name: '智能体市场',
            summary: '智能体、分类、审核、结算与需求广场。',
            href: '/admin/agents',
            adminOnly: true,
            pages: [
              p('分类', '/admin/agents/categories'),
              p('审核', '/admin/agents/examine'),
              p('结算', '/admin/agents/settlement'),
              p('需求广场', '/admin/demand-square'),
            ],
          },
          {
            name: '营销活动',
            summary: '活动、公告与分销。',
            href: '/activities',
            pages: [p('公告', '/announcements'), p('分销', '/distribution')],
          },
        ],
      },
      {
        id: 'system',
        title: '系统与发布',
        summary: '工作流、灰度、事件总线、数据库与 API 运维。',
        capabilities: [
          {
            name: '工作流',
            summary: '运营工作流编排。',
            href: '/admin/workflows',
            adminOnly: true,
          },
          {
            name: '灰度与事件',
            summary: '灰度发布、事件总线与数据库优化。',
            href: '/admin/gray-release',
            adminOnly: true,
            pages: [
              p('事件总线监控', '/admin/event-bus-monitor'),
              p('数据库优化', '/admin/database-optimization'),
            ],
          },
          {
            name: 'API 运维',
            summary: 'API 调试、分组、日志与用量。',
            href: '/admin/api-debug',
            adminOnly: true,
            pages: [
              p('API 分组', '/admin/api-groups'),
              p('API 日志', '/admin/api-logs'),
              p('API 用量', '/admin/api-usage'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'cs',
    domainHref: '/domains/admin',
    domainName: '管理',
    codename: 'CS',
    lead: 'AI 客服与合规官',
    icon: LifeBuoy,
    pageCount: 39,
    sections: [
      {
        id: 'ticket',
        title: '工单与反馈',
        summary: '工单、反馈与帮助中心。',
        capabilities: [
          {
            name: '工单管理',
            summary: '工单列表与工单回复。',
            href: '/admin/ticket',
            adminOnly: true,
            pages: [p('工单回复', '/admin/ticket-reply')],
          },
          {
            name: '用户反馈',
            summary: '后台反馈与用户侧反馈。',
            href: '/admin/feedbacks',
            adminOnly: true,
            pages: [p('反馈', '/feedback'), p('会员反馈', '/member/feedback')],
          },
          {
            name: '帮助中心',
            summary: '帮助、支持与会员帮助。',
            href: '/help',
            pages: [p('支持', '/support'), p('会员帮助', '/member/help')],
          },
        ],
      },
      {
        id: 'after-sale',
        title: '售后与退款',
        summary: '退款审核、订单售后与发票。',
        capabilities: [
          {
            name: '退款审核',
            summary: '后台退款审核与用户退款申请。',
            href: '/admin/refund',
            adminOnly: true,
            pages: [p('退款', '/refund')],
          },
          {
            name: '订单售后',
            summary: '订单与发票售后。',
            href: '/orders',
            pages: [p('发票', '/invoices')],
          },
        ],
      },
      {
        id: 'compliance',
        title: '合规与审计',
        summary: '安全风控、授权审计、数据权利与人事合规。',
        capabilities: [
          {
            name: '安全风控',
            summary: '威胁看板、异常与 IP 信誉。',
            href: '/admin/security/threat-dashboard',
            adminOnly: true,
            pages: [
              p('安全异常', '/admin/security/anomalies'),
              p('IP 信誉', '/admin/security/ip-reputation'),
            ],
          },
          {
            name: '授权审计',
            summary: 'OAuth 审计、应用与令牌。',
            href: '/admin/oauth/audit',
            adminOnly: true,
            pages: [
              p('授权审计看板', '/admin/oauth-audit-dashboard'),
              p('授权应用', '/admin/oauth/apps'),
              p('授权令牌', '/admin/oauth/tokens'),
            ],
          },
          {
            name: '数据权利',
            summary: '数据导出与数据权利。',
            href: '/settings/data-rights',
            pages: [p('数据导出', '/settings/data-export')],
          },
          {
            name: '人事合规',
            summary: '人事审批与操作日志。',
            href: '/admin/hr-approval',
            adminOnly: true,
            pages: [p('审计日志', '/admin/logs')],
          },
        ],
      },
    ],
  },
]

/**
 * 部门名称与摘要统一从共享常量取，页面对象只保留本部门独有的组织结构。
 * 这样三端改名只改一处，不会再出现 Web 叫“人事行政部”、手机叫“人事部”的漂移。
 */
export const COMPANY_DEPARTMENTS: CompanyDepartment[] = COMPANY_DEPARTMENT_ROWS.map((row) => {
  const meta = COMPANY_DEPARTMENT_META_BY_ID[row.id as CompanyDepartmentId]
  return { ...row, name: meta.name, summary: meta.summary }
})

export const COMPANY_PUBLIC_ASSETS = [
  { href: '/agents', labelKey: 'market' },
  { href: '/plaza', labelKey: 'plaza' },
  { href: '/ecosystem', labelKey: 'ecosystemHub' },
  { href: '/all', labelKey: 'allFeatures' },
  { href: '/settings', labelKey: 'settings' },
] as const

export function companyDepartment(id: string): CompanyDepartment | undefined {
  return COMPANY_DEPARTMENTS.find((d) => d.id === id)
}

export function companyCapabilityCount(dept: CompanyDepartment): number {
  return dept.sections.reduce((n, s) => n + s.capabilities.length, 0)
}

export function companyPageCount(dept: CompanyDepartment): number {
  const set = new Set<string>()
  for (const section of dept.sections) {
    for (const cap of section.capabilities) {
      set.add(cap.href)
      for (const page of cap.pages ?? []) set.add(page.href)
    }
  }
  return set.size
}

export const COMPANY_TOTAL_CAPABILITIES = COMPANY_DEPARTMENTS.reduce(
  (n, d) => n + companyCapabilityCount(d),
  0,
)

export const COMPANY_TOTAL_PAGES = COMPANY_DEPARTMENTS.reduce((n, d) => n + d.pageCount, 0)

/** 能力库实际登记去重后的入口数（主入口 + 保留页面），用于如实展示检索覆盖面。 */
export const COMPANY_REGISTERED_PAGES = (() => {
  const set = new Set<string>()
  for (const dept of COMPANY_DEPARTMENTS) {
    for (const section of dept.sections) {
      for (const cap of section.capabilities) {
        set.add(cap.href)
        for (const page of cap.pages ?? []) set.add(page.href)
      }
    }
  }
  return set.size
})()

/**
 * 用户页总数：以当前 `ui-routes.generated.ts` 的 934 条 UI_ROUTES 为准。
 * 早期 935 条体检清单还含 sso/auth、旧路由等非公司页，已按当前路由表收口。
 * 只作展示锚点，不参与归口计算。
 */
export const COMPANY_ROUTE_TOTAL = 934
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
