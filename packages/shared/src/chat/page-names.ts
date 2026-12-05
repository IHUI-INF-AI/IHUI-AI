// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 页面名与记录 ID 解析 —— 三端单源(2026-12-05 自 web 下沉)。
 *
 * 为什么下沉:同一份"路径 → 中文页名"此前只在 web 侧栏用,浏览器插件的页面感知条
 * 拿浏览器标签标题顶替(「订单管理 - 智汇AI」而不是「订单管理」),移动端接入时必然
 * 出现第三份。字典与最长前缀匹配规则只此一份,端内只负责取 pathname。
 *
 * 边界:
 *  - 纯函数,零平台依赖(不碰 window/DOM),任何端都能在 Node 测试里直跑;
 *  - 字典只收"用户会问 AI"的业务页,长尾走末段可读化;
 *  - 记录 ID 必须"末段像 ID 且父路径命中字典",避免把 /settings/devices 的 devices 当 ID。
 */

/** 高频路由 → 中文页名。只收"用户会问 AI"的业务页;长尾走末段可读化。 */
export const PAGE_NAMES: Record<string, string> = {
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
  // 2026-12-05 管理台第二批 160 条:按 zh-CN.json 的 admin.<ns>.title 或页内标题提取,
  // 只收纯中文标题(剔除"加载失败/确认删除/请选择"等提示语误值),按路径字典序。
  // 同批人工复核修正 7 条被表头/弹窗文案污染的条目(见各条行尾)。
  '/admin/about-us': '关于我们',
  '/admin/advertise': '广告管理',
  '/admin/agent-rule': '智能体规则管理',
  '/admin/agent-rules': 'Agent 规则管理',
  '/admin/agent-task': 'Agent任务管理',
  '/admin/agents': '智能体管理',
  '/admin/agents/categories': '智能体分类管理',
  '/admin/agents/settlement': '智能体结算',
  '/admin/agreements': '用户协议管理',
  '/admin/ai-feed': 'AI 资讯采集健康看板',
  '/admin/ai-metrics': 'AI 运行指标',
  '/admin/ai-pricing': '模型定价管理',
  '/admin/asks': '问答管理',
  '/admin/behavior': '用户行为',
  '/admin/behavior-analytics': '行为埋点分析',
  '/admin/bi-dashboard': 'BI 仪表板',
  '/admin/carousel': '轮播图管理',
  '/admin/channel-quota': '渠道配额管理',
  '/admin/circles': '圈子管理',
  '/admin/circles/dynamics': '圈子动态管理',
  '/admin/comment-logs': '评论日志',
  '/admin/configs': '系统配置',
  '/admin/dashboard-stat': '仪表板统计',
  '/admin/demand-audit': '需求审核',
  '/admin/demand-square': '需求广场',
  '/admin/deploy-diagnosis': '部署诊断',
  '/admin/distribution/orders': '分销订单',
  '/admin/distribution/rules': '佣金规则',
  '/admin/distribution/settlements': '结算记录',
  '/admin/distribution/withdrawals': '提现申请',
  '/admin/docs': '文档管理',
  '/admin/downloads': '下载统计',
  '/admin/edu': '教育管理',
  '/admin/edu-settings': '教育设置',
  '/admin/edu/answer/card': '答题卡',
  '/admin/edu/answer/online': '在线答题',
  '/admin/edu/answer/programming': '编程答题',
  '/admin/edu/certificate': '证书管理',
  '/admin/edu/class': '班级管理',
  '/admin/edu/class/members': '班级成员',
  '/admin/edu/class/schedule': '班级排课',
  '/admin/edu/course/audit': '课程审核',
  '/admin/edu/course/categories': '课程分类',
  '/admin/edu/course/chapters': '课程章节',
  '/admin/edu/course/pay': '课程付费',
  '/admin/edu/course/platform-log': '视频发布平台记录',
  '/admin/edu/course/trash': '课程回收站',
  '/admin/edu/exam/arrangements': '考试安排',
  '/admin/edu/exam/categories': '考试分类',
  '/admin/edu/exam/grades': '成绩批阅',
  '/admin/edu/exam/papers-manual': '手动组卷',
  '/admin/edu/exam/papers-random': '随机组卷',
  '/admin/edu/exam/papers-template': '模板组卷',
  '/admin/edu/exam/questions': '题库管理',
  '/admin/edu/exam/ranking': '成绩排名',
  '/admin/edu/exam/records': '答题记录',
  '/admin/edu/finance/invoices': '发票管理',
  '/admin/edu/finance/statistics': '财务统计',
  '/admin/edu/learn/community': '学习社区',
  '/admin/edu/learn/homework': '作业学习',
  '/admin/edu/learn/live': '直播学习',
  '/admin/edu/learn/maps': '学习地图',
  '/admin/edu/learn/materials': '资料学习',
  '/admin/edu/learn/plan': '学习计划',
  '/admin/edu/learn/progress': '学习进度',
  '/admin/edu/learn/ranking': '学习排行',
  '/admin/edu/learn/recorded': '课程视频',
  '/admin/edu/learn/records': '学习记录',
  '/admin/edu/learn/remind': '学习提醒',
  '/admin/edu/learn/signup-batch': '批量报名管理',
  '/admin/edu/learn/signup-batchlesson': '批量课程报名',
  '/admin/edu/learn/topics': '学习话题',
  '/admin/edu/organization': '平台组织',
  '/admin/edu/platform': '平台发布管理',
  '/admin/edu/reports/companystudy': '公司学习报表',
  '/admin/edu/reports/lessonstudy': '课程学习报表',
  '/admin/edu/reports/memberstudy': '会员学习报表',
  '/admin/edu/reports/signup': '报名报表',
  '/admin/edu/student': '学员管理',
  '/admin/edu/student/levels': '学员等级',
  '/admin/edu/teacher': '讲师管理',
  '/admin/edu/teacher/review': '讲师审核',
  '/admin/edu/user-platform': '用户平台关系',
  '/admin/edu/zhs-identity': '平台身份',
  '/admin/events': '系统事件',
  '/admin/exam-marking': '考试答题批阅',
  '/admin/exchange-rates': '汇率管理',
  '/admin/gen-apps/reports': '应用广场举报',
  '/admin/gen-ui/audit-ledger': '审计账本总览',
  '/admin/gen-ui/drift': '表结构巡检',
  '/admin/github-app': 'GitHub App 管理',
  '/admin/help': '帮助文章管理',
  '/admin/i18n-dashboard/compare': '语言对比',
  '/admin/identity-proportion': '身份比例管理',
  '/admin/integrations': '集成管理',
  '/admin/invoices/applications': '发票申请管理',
  '/admin/invoices/titles': '发票抬头管理',
  '/admin/learn': '学习管理',
  '/admin/learn/topic/category': '学习专题分类',
  '/admin/live': '直播管理',
  '/admin/members': '会员管理',
  '/admin/members/levels': 'VIP管理',
  '/admin/menu-permission': '菜单权限',
  '/admin/message-overview': '消息概览',
  '/admin/message-templates': '消息模板管理',
  '/admin/model-pricing-console': '定价管控台',
  '/admin/notification-logs': '通知日志',
  '/admin/online-users': '在线用户', // 修正:原自动提取值为表头「用户名」
  '/admin/oss': '存储管理',
  '/admin/permissions': '权限管理',
  '/admin/plugins-stats': '插件市场监测',
  '/admin/private-letters': '私信管理',
  '/admin/product-identity': '产品身份管理',
  '/admin/projects': '项目管理',
  '/admin/redis-monitor': 'Redis 监控', // 修正:原自动提取值为表头「内存」
  '/admin/relay-param-ops': '参数覆盖规则',
  '/admin/relay/auth-sessions': '授权会话管理', // 修正:原自动提取值为弹窗「撤销该授权会话?」
  '/admin/relay/capacity': '容量与趋势',
  '/admin/relay/channels': '渠道管理', // 修正:原自动提取值为弹窗「确认移除该成员?」
  '/admin/relay/tasks': '号池任务中心',
  '/admin/resources': '资源管理',
  '/admin/revenue-stat': '营收统计', // 修正:原自动提取值为指标「累计营收」
  '/admin/saas': '租户管理',
  '/admin/saas/certificates': '证书状态',
  '/admin/schedule/logs': '任务日志',
  '/admin/search-hot-words': '搜索热词管理',
  '/admin/sensitive-word': '敏感词',
  '/admin/shop/funds': '资金账户管理',
  '/admin/shop/payments': '支付订单',
  '/admin/shop/products': '商品管理',
  '/admin/shop/withdrawals': '提现管理',
  '/admin/signin-rule': '签到规则',
  '/admin/skill-batch': '技能批量操作',
  '/admin/skill-categories': '技能分类管理',
  '/admin/skill-market': '技能市场交易',
  '/admin/skill-stats': '技能使用统计',
  '/admin/system/login-logs': '登录日志',
  '/admin/system/monitor': '系统监控',
  '/admin/system/operation-logs': '操作日志',
  '/admin/system/tasks': '系统任务',
  '/admin/tags': '标签管理',
  '/admin/theme': '主题列表',
  '/admin/theme/assets': '品牌资产',
  '/admin/theme/colors': '颜色方案',
  '/admin/theme/create': '创建主题',
  '/admin/theme/dark-mode': '暗色模式',
  '/admin/theme/export': '导出 / 导入',
  '/admin/theme/fonts': '字体配置',
  '/admin/theme/presets': '预设主题',
  '/admin/tool/gen': '代码生成器',
  '/admin/topup-config': '充值阶梯折扣配置',
  '/admin/user-agent-audio': '用户Agent音频',
  '/admin/user-agent-context': '用户Agent上下文',
  '/admin/user-agent-image': '用户Agent图片',
  '/admin/user-stat': '用户统计', // 修正:原自动提取值为指标「用户总数」
  '/admin/video-logs': '视频日志',
  '/admin/visit-tracking': '访问追踪统计',
  '/admin/visit-trend': '访问趋势', // 修正:原自动提取值为指标「总 PV」
  '/admin/wallet': '用户钱包',
  '/admin/zhs-activity': 'ZHS活动管理',
  '/admin/relay': '模型中转站',
  '/admin/relay/account-pool': '账号池管理',
  '/admin/relay/account-proxy': '账号代理',
  '/admin/relay/alert-rules': '告警规则引擎',
  '/admin/relay/data-management': '数据保留与清理',
  '/admin/relay/discovery': '动态发现审批',
  '/admin/relay/enterprise': '企业合规',
  '/admin/relay/error-rules': '上游错误透传规则',
  '/admin/relay/insights': '运营洞察',
  '/admin/relay/key-scheduling': '号池调度精细控制',
  '/admin/relay/logs': '调用日志',
  '/admin/relay/models': '模型管理',
  '/admin/relay/overview': '实时监控',
  '/admin/relay/peak-pricing': '分时高峰倍率',
  '/admin/relay/plugins': '插件系统',
  '/admin/relay/prompt-audit': '提示词审计',
  '/admin/relay/user-attributes': '用户自定义属性',
  '/admin/hr-approval': '请假多级审批',
  '/admin/hr-attendance': '人事考勤',
  '/admin/hr-data': '人事数据',
  '/admin/hr-lifecycle': '人事生命周期',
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

/** 去掉 query/hash/尾斜杠,并归一空路径为 `/`(与 pageNameFromPath 同一口径)。 */
function cleanPathname(pathname: string): string {
  const withoutQuery = pathname.split('?')[0] ?? ''
  return (withoutQuery.split('#')[0] ?? '').replace(/\/+$/, '') || '/'
}

/**
 * 只认字典登记过的页名(精确 > 最长前缀),**不做末段可读化兜底**。
 *
 * 与 pageNameFromPath 的差别只在最后一步:遇到 `/circle` 这种没登记的路径,
 * 本函数返回 null 而不是 "circle"。给"端路由映射"这类需要判断"这个路径到底
 * 有没有登记过"的场景用 —— 兜底出来的英文词不是页名,拿它当上下文会让 AI 认错现场。
 */
export function knownPageNameFromPath(pathname: string): string | null {
  const clean = cleanPathname(pathname)
  const exact = PAGE_NAMES[clean]
  if (exact) return exact
  const prefix = Object.keys(PAGE_NAMES)
    .filter((key) => key !== '/' && clean.startsWith(`${key}/`))
    .sort((a, b) => b.length - a.length)[0]
  return prefix ? (PAGE_NAMES[prefix] ?? null) : null
}

/** 路径 → 中文页名:精确命中 > 最长前缀命中 > 末段可读化。 */
export function pageNameFromPath(pathname: string): string {
  const known = knownPageNameFromPath(pathname)
  if (known) return known
  const clean = cleanPathname(pathname)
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

/** 是否为 IHUI 自己的 Web 应用(生产域或本机开发)。插件据此决定用字典还是网页标题。 */
export function isIhuiWebHost(hostname: string): boolean {
  return (
    hostname === 'aizhs.top' ||
    hostname.endsWith('.aizhs.top') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
