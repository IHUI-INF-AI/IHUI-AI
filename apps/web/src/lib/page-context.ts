// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 页面上下文采集 —— 让全局 AI 面板知道"用户现在在哪一页"。
 *
 * 为什么需要:AI 侧栏是全站常驻的,但它此前只拿到一句通用欢迎语。用户在订单页
 * 遇到空态、在支付页失败时,AI 不知道自己在看什么 ⇒ 只能反问"请问你在哪个页面"。
 * 本模块把"当前路由 + 页面标题 + 可见提示 + 非敏感查询参数"收成一份结构化上下文,
 * 由面板一键带进输入框。
 *
 * 边界(宁可少采,不可越界):
 *  - 只读 DOM 里已经展示给用户看的文本(h1 / role=alert),不读表单值、不读 localStorage;
 *  - 查询参数剔除 token/code/secret/password/auth 等敏感键(URL 里可能带一次性凭据);
 *  - 所有文本截断到固定上限,避免把整页正文塞进提示词。
 */

import { buildPageAssistPrompt as buildSharedPageAssistPrompt } from '@ihui/shared/chat/page-assist'

export interface PageContext {
  /** 当前路径(不含查询串) */
  pathname: string
  /** 面向用户的中文页面名(路由词典命中,未命中则取末段可读化) */
  pageName: string
  /** 页面主标题(<main> 内 h1,退回全页 h1 / document.title) */
  heading: string | null
  /** 页面当前可见的错误/提示原文(role=alert 或 data-ai-error,截断) */
  alert: string | null
  /** 当前页面正在查看的记录 ID(如 /orders/12345 的 12345);没有则为 null */
  entityId: string | null
  /** 非敏感查询参数(已过滤 token/code 等;值截断) */
  query: Record<string, string>
  /** 采集时刻 ISO */
  capturedAt: string
}

const MAX_HEADING = 120
const MAX_ALERT = 300
const MAX_QUERY_VALUE = 80

/** 敏感查询键:URL 可能携带一次性凭据,绝不进提示词。 */
const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'code',
  'secret',
  'password',
  'passwd',
  'pwd',
  'auth',
  'authorization',
  'key',
  'apikey',
  'api_key',
  'signature',
  'sig',
  'session',
  'sessionid',
  'ticket',
])

/** 高频路由 → 中文页名。只收"用户会问 AI"的业务页;长尾走末段可读化。 */
const PAGE_NAMES: Record<string, string> = {
  '/': '首页',
  '/home': '首页',
  '/dashboard': '工作台',
  '/chat': 'AI 对话',
  '/master': 'AI 总管',
  '/agents': '智能体',
  '/agent-market': '智能体市场',
  '/agent-workbench': '智能体工作台',
  '/agent-teams': '智能体团队',
  '/workspace': '工作区',
  '/plaza': '广场',
  '/community': '社区',
  '/articles': '文章',
  '/news': '资讯',
  '/search': '搜索',
  '/notifications': '通知中心',
  '/messages': '消息',
  '/settings': '设置',
  '/settings/account': '账号设置',
  '/settings/security': '安全设置',
  '/settings/devices': '设备与派单',
  '/settings/usage': '用量',
  '/profile': '个人主页',
  '/orders': '订单',
  '/wallet': '钱包',
  '/wallet/bank-cards': '银行卡',
  '/wallet/withdraw': '提现',
  '/points': '积分',
  '/vip': '会员',
  '/payment': '支付',
  '/purchase': '购买',
  '/learn': '学习',
  '/edu': '教育',
  '/exam': '考试',
  '/knowledge-base': '知识库',
  '/knowledge-rag': '知识库问答',
  '/memory': '记忆',
  '/artifacts': '交付物',
  '/tasks': '任务',
  '/task-center': '任务中心',
  '/automations': '自动化',
  '/workflows': '工作流',
  '/connectors': '连接器',
  '/mcp-store': 'MCP 商店',
  '/capability-market': '能力市场',
  '/api-keys': 'API 密钥',
  '/developer': '开发者',
  '/usage': '用量',
  '/billing': '账单',
  '/publish': '发布',
  '/self-media': '自媒体',
  '/account-pool': '账号池',
  '/devices': '设备',
  '/cloud-agent': '云智能体',
  '/cloud-run': '云端运行',
  '/deep-research': '深度研究',
  '/image-gen': '图像生成',
  '/drama': '短剧',
  '/live': '直播',
  '/teams': '团队',
  '/team-memory': '团队记忆',
  '/team-knowledge': '团队知识库',
  '/help': '帮助中心',
  '/feedback': '反馈',
  '/onboarding': '新手引导',
  '/cost-dashboard': '成本看板',
  '/bi-dashboard': '数据看板',
  '/agent-timeline': '活动时间线',
  '/security-audit': '安全审计',
  '/app-permissions': '应用权限',
  '/skills-market': '技能市场',
  '/mcp-projects': 'MCP 项目',
  '/models': '模型',
  '/models-pricing': '模型价格',
  '/free-ai': '免费 AI',
  '/playground': '试验场',
  // 管理台整体一条兜底(345 个子页共用);下面按业务域补常用入口。
  // 2026-12-05 补齐三个此前"含义不确定"的段:已按页面实际文案核实
  // (forge h1 走词包 forge.title=研发流水线;carte 是智汇社社群邀请卡;sag2 是 SAG2 多跳检索页)。
  '/forge': '研发流水线',
  '/sag2': 'SAG2 多跳检索',
  '/carte': '智汇社社群',
  '/admin': '管理台',
  // 2026-12-05 管理台高频子页细化:此前 170 个子目录共用"管理台"一个兜底名,
  // 用户问"这个页面怎么用"时 AI 分不清是用户管理还是订单管理。
  // 下列每条都按页面实际词条/标题核实(zh-CN.json 的 admin.<ns>.title 或页内 h1 中文)。
  '/admin/users': '用户管理',
  '/admin/orders': '订单管理',
  '/admin/articles': '文章管理',
  '/admin/post': '帖子管理',
  '/admin/comments': '评论管理',
  '/admin/feedbacks': '反馈管理',
  '/admin/refund': '退款审核',
  '/admin/withdrawal': '提现审核',
  '/admin/logs': 'API 日志',
  '/admin/roles': '角色管理',
  '/admin/menu': '菜单管理',
  '/admin/skills': '技能管理',
  '/admin/announcements': '公告管理',
  '/admin/sensitive-words': '敏感词管理',
  '/admin/workflows': '工作流管理',
  '/admin/distribution': '分销中心',
  '/about': '关于',
  '/agreement': '用户协议',
  '/announcements': '公告',
  '/activities': '活动',
  '/article': '文章详情',
  '/blog': '博客',
  '/comments': '评论',
  '/topics': '话题',
  '/ai-news': 'AI 资讯',
  '/newsletter': '订阅通讯',
  '/circles': '圈子',
  '/groups': '群组',
  '/following': '关注',
  '/favorites': '收藏',
  '/checkin': '签到',
  '/member': '会员中心',
  '/members': '成员',
  '/invitations': '邀请',
  '/ranking': '排行榜',
  '/share': '分享',
  '/contact': '联系我们',
  '/support': '客户支持',
  '/faq': '常见问题',
  '/feature-center': '功能中心',
  '/app-square': '应用广场',
  '/apps': '应用',
  '/products': '产品',
  '/services': '服务',
  '/resources': '资源',
  '/assets': '资产',
  '/domains': '域名',
  '/design-system': '设计系统',
  '/design': '设计',
  '/pricing': '价格',
  '/subscriptions': '订阅',
  '/invoices': '发票',
  '/refund': '退款',
  '/commission': '佣金',
  '/earnings': '收益',
  '/finance-ai': '金融 AI',
  '/fund-data': '基金数据',
  '/stock': '股票',
  '/traders': '交易员',
  '/token-value': '令牌价值',
  '/enterprise': '企业版',
  '/business-license': '营业执照',
  '/legal': '法务',
  '/certificate': '证书',
  '/student': '学生',
  '/lecturers': '讲师',
  '/recruitment': '招聘',
  '/hr': '人力资源',
  '/edu-ai': '教育 AI',
  '/edu-points': '教育积分',
  '/a2a': 'A2A 协作',
  '/agent-canvas': '智能体画布',
  '/agent-kanban': '智能体看板',
  '/agent-plan': '智能体计划',
  '/agent-runtime': '智能体运行时',
  '/ai-skills': 'AI 技能',
  '/ai-world': 'AI 世界',
  '/n8n-agents': 'n8n 智能体',
  '/subagents': '子智能体',
  '/super-agent': '超级智能体',
  '/orchestration': '编排',
  '/registry': '注册表',
  '/capabilities': '能力',
  '/tools': '工具',
  '/web-tools': '网页工具',
  '/plugins': '插件',
  '/skills': '技能',
  '/hooks': '钩子',
  '/context': '上下文',
  '/context-compaction': '上下文压缩',
  '/memory-manager': '记忆管理',
  '/personas': '人格',
  '/voices': '音色',
  '/schedule': '日程',
  '/plan': '计划',
  '/patrol': '巡查',
  '/self-healing': '自愈',
  '/repo-wiki': '仓库百科',
  '/docs': '文档',
  '/developers': '开发者中心',
  '/ecosystem': '生态',
  '/distribution': '分销',
  '/promote': '推广',
  '/media-tasks': '媒体任务',
  '/knowledge': '知识',
  '/knowledge-cards': '知识卡片',
  '/knowledge-graph': '知识图谱',
  '/knowledge-planet': '知识星球',
  '/task-receiver': '任务接收',
  '/mobile-dashboard': '移动工作台',
  '/business-card': '名片',
  '/computer-use': '电脑操作',
  '/remote': '远程控制',
  '/api-test': 'API 测试',
  '/boot-status': '启动状态',
  '/channel-status': '渠道状态',
  '/available-channels': '可用渠道',
  '/figma-import': 'Figma 导入',
  '/user': '用户主页',
  '/start': '开始',
  '/download': '下载',
  '/play-beta': '内测',
  '/agent-step-recorder': '智能体步骤记录',
  '/ai-career': 'AI 职业',
  '/ai-generation': 'AI 生成',
  '/ask': '提问',
  '/asks': '提问列表',
  '/capability-apps': '能力应用',
  '/compare': '对比',
  '/letters': '信件',
  '/oauth': '授权登录',
  '/rea-capabilities': 'REA 能力',
  '/rules': '规则',
  '/spec': '规格',
  '/sponsor': '赞助',
  '/tags': '标签',
  '/use-cases': '场景',
  '/qoder-reset': 'Qoder 重置',
  '/workbuddy-reset': 'WorkBuddy 重置',
  '/openclaw': 'OpenClaw',
}

function truncate(input: string, max: number): string {
  const text = input.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  return `${text.slice(0, max)}…`
}

/** 路径 → 中文页名:精确命中 > 最长前缀命中 > 末段可读化。 */
export function pageNameFromPath(pathname: string): string {
  const withoutQuery = pathname.split('?')[0] ?? ''
  const clean = (withoutQuery.split('#')[0] ?? '').replace(/\/+$/, '') || '/'
  const exact = PAGE_NAMES[clean]
  if (exact) return exact
  const prefix = Object.keys(PAGE_NAMES)
    .filter((key) => key !== '/' && clean.startsWith(`${key}/`))
    .sort((a, b) => b.length - a.length)[0]
  const prefixName = prefix ? PAGE_NAMES[prefix] : undefined
  if (prefixName) return prefixName
  const seg = clean.split('/').filter(Boolean).pop() ?? ''
  if (!seg) return '首页'
  // 动态段(纯数字/uuid)不当作页名,退回上一段
  if (/^[0-9a-f-]{8,}$/i.test(seg) || /^\d+$/.test(seg)) {
    const parent = clean.split('/').filter(Boolean).slice(-2, -1)[0] ?? ''
    return PAGE_NAMES[`/${parent}`] ?? (parent || '页面')
  }
  return seg.replace(/[-_]/g, ' ')
}

/** 记录 ID 的形态:纯数字 / UUID / 16 位以上十六进制 / 20 位以上字母数字 slug。 */
const ENTITY_ID_SHAPE =
  /^(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,}|[A-Za-z0-9_-]{20,})$/i

/**
 * 从路径里取当前查看的记录 ID。
 *
 * 边界:最后一段必须像 ID,且父路径必须命中页名字典(精确/单段/最长前缀)。
 * 这样 `/settings/devices` 不会把 "devices" 当 ID,`/some-new-page` 也不会;
 * 而 `/orders/12345`、`/chat/<uuid>` 能取到真实记录号,AI 可直接用它查这条。
 */
export function entityIdFromPath(pathname: string): string | null {
  const clean = (pathname.split('?')[0] ?? '').split('#')[0]?.replace(/\/+$/, '') ?? ''
  const segs = clean.split('/').filter(Boolean)
  if (segs.length < 2) return null
  const last = segs[segs.length - 1]
  if (!last || !ENTITY_ID_SHAPE.test(last)) return null
  const parentKey = `/${segs.slice(0, -1).join('/')}`
  const parentSeg = segs[segs.length - 2]
  const parentNamed =
    Boolean(PAGE_NAMES[parentKey]) ||
    (parentSeg ? Boolean(PAGE_NAMES[`/${parentSeg}`]) : false) ||
    Object.keys(PAGE_NAMES).some((key) => key !== '/' && parentKey.startsWith(`${key}/`))
  return parentNamed ? last : null
}

function readQuery(search: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!search) return out
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  params.forEach((value, key) => {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) return
    if (!value) return
    out[key] = truncate(value, MAX_QUERY_VALUE)
  })
  return out
}

function readDocument(doc: Document | undefined): { heading: string | null; alert: string | null } {
  if (!doc) return { heading: null, alert: null }
  const mainHeading =
    doc.querySelector('main h1')?.textContent ?? doc.querySelector('h1')?.textContent
  const heading = mainHeading ? truncate(mainHeading, MAX_HEADING) : null
  const alertEl = doc.querySelector('[role="alert"], [data-ai-error]')
  const alert = alertEl?.textContent ? truncate(alertEl.textContent, MAX_ALERT) : null
  return { heading: heading || null, alert }
}

/**
 * 采集当前页面上下文。
 * @param pathname 当前路由(必传,便于在测试里构造)
 * @param doc      文档对象(默认取浏览器 document;测试可注入)
 * @param search   查询串(默认取 window.location.search)
 */
export function collectPageContext(pathname: string, doc?: Document, search?: string): PageContext {
  const effectiveDoc = doc ?? (typeof document !== 'undefined' ? document : undefined)
  const effectiveSearch = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const { heading, alert } = readDocument(effectiveDoc)
  return {
    pathname: pathname.split('?')[0] ?? pathname,
    pageName: pageNameFromPath(pathname),
    heading,
    alert,
    entityId: entityIdFromPath(pathname),
    query: readQuery(effectiveSearch),
    capturedAt: new Date().toISOString(),
  }
}

/**
 * 把上下文拼成一段可直接发送的中文提示词。
 *
 * 模板已下沉到 `@ihui/shared/chat/page-assist`(三端单源),本函数只做 Web 采集形状
 * (PageContext)到共享入参的映射;以后 RN/小程序接自己的采集时,话术不会再漂一份。
 */
export function buildPageAssistPrompt(ctx: PageContext): string {
  return buildSharedPageAssistPrompt({
    pageName: ctx.pageName,
    pathname: ctx.pathname,
    heading: ctx.heading,
    entityId: ctx.entityId,
    alert: ctx.alert,
    query: ctx.query,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
