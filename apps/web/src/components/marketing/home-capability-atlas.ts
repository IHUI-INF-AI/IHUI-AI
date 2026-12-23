// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官网首页「能力全景」+「按身份选场景」的单一数据源（2026-12-21 首页改版）。
 *
 * 设计口径：
 * - 目标：访客在首页一屏内看完「智汇 AI 能干的全部实用能力」，每条都能点进真实功能页直接用。
 * - 10 大领域、96 项能力、6 类身份，覆盖 (main) 下全部可用功能簇。
 * - 每一项的 href 都指向已存在的真实路由（不是占位页、不是外链）；新增/下线功能只改这一张表。
 * - 名称/描述为业务中文数据（与 packages/shared 的功能目录同口径），界面壳文案走 i18n。
 */

import {
  BookOpen,
  Briefcase,
  Code2,
  GraduationCap,
  HeartPulse,
  MessagesSquare,
  MonitorSmartphone,
  Palette,
  Sparkles,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface CapabilityItem {
  /** 域内唯一 id（DOM key 用） */
  id: string
  /** 能力名（短，一眼看懂） */
  name: string
  /** 一句话说清能做到什么 */
  desc: string
  /** 真实功能页路由 */
  href: string
  /** 点击时是否直接在当前位置展开 AI 面板(对话入口统一走首页 + 面板，不再跳裸 /chat) */
  opensChat?: boolean
}

export interface CapabilityDomain {
  id: string
  /** 领域中文名 */
  name: string
  /** 领域英文眉题 */
  nameEn: string
  /** 一句话领域价值 */
  tagline: string
  icon: LucideIcon
  items: CapabilityItem[]
}

export const CAPABILITY_DOMAINS: CapabilityDomain[] = [
  {
    id: 'ai',
    name: 'AI 总管与智能体',
    nameEn: 'AGENTS & AUTOMATION',
    tagline: '一句话派活，AI 自己拆解、调工具、交结果',
    icon: Sparkles,
    items: [
      {
        id: 'master',
        name: 'AI 总管',
        desc: '一句话派活，自动拆解并调度智能体把事做完',
        href: '/master',
      },
      {
        id: 'chat',
        name: 'AI 对话',
        desc: '多模型任选，联网搜索、文件解析、语音输入',
        href: '/',
        opensChat: true,
      },
      {
        id: 'agents',
        name: '智能体中心',
        desc: '按行业与职能挑选开箱即用的智能体',
        href: '/agents',
      },
      {
        id: 'create-agent',
        name: '创建智能体',
        desc: '自定义提示词、知识与工具，发布分享',
        href: '/agents/create',
      },
      {
        id: 'workflows',
        name: '工作流编排',
        desc: '拖拽节点，把重复流程变成自动化',
        href: '/workflows',
      },
      {
        id: 'automations',
        name: '定时自动化',
        desc: '按天、按周、按点让 AI 自动执行',
        href: '/automations',
      },
      { id: 'hooks', name: '事件触发', desc: '遇到指定事件自动执行动作', href: '/hooks' },
      {
        id: 'deep-research',
        name: '深度研究',
        desc: '多轮检索交叉验证，输出带引用报告',
        href: '/deep-research',
      },
      {
        id: 'computer-use',
        name: '电脑操作',
        desc: 'AI 打开网页点按、填表、截图取证',
        href: '/computer-use',
      },
      { id: 'memory', name: '长期记忆', desc: '记住你的偏好、习惯与项目上下文', href: '/memory' },
      {
        id: 'subagents',
        name: '多智能体协作',
        desc: '把大任务拆给子智能体并行完成',
        href: '/subagents',
      },
    ],
  },
  {
    id: 'knowledge',
    name: '知识与文档',
    nameEn: 'KNOWLEDGE & DOCS',
    tagline: '上传即问，个人与团队的文档都在一处',
    icon: BookOpen,
    items: [
      {
        id: 'kb',
        name: '知识库',
        desc: '上传文档即可问答，支持多种格式解析',
        href: '/knowledge-base',
      },
      {
        id: 'rag',
        name: '检索增强',
        desc: '文档切片与向量召回，回答有出处',
        href: '/knowledge-rag',
      },
      {
        id: 'kg',
        name: '知识图谱',
        desc: '自动抽取实体与关系，一图看清',
        href: '/knowledge-graph',
      },
      { id: 'sag2', name: '多跳检索', desc: '词法多跳检索，复杂问题找得全', href: '/sag2' },
      {
        id: 'team-kb',
        name: '团队知识库',
        desc: '团队空间、角色权限与修订历史',
        href: '/team-knowledge',
      },
      {
        id: 'team-memory',
        name: '团队记忆',
        desc: '经验一次沉淀，全员随时可用',
        href: '/team-memory',
      },
      {
        id: 'workspace',
        name: '工作空间',
        desc: '绑定文件夹，AI 直接读写你的文件',
        href: '/workspace',
      },
      {
        id: 'artifacts',
        name: '产物中心',
        desc: '生成的文档、图片、报告统一归档',
        href: '/artifacts',
      },
      {
        id: 'repo-wiki',
        name: '代码仓库文档',
        desc: '为代码仓库自动生成模块说明',
        href: '/repo-wiki',
      },
    ],
  },
  {
    id: 'create',
    name: '多模态创作',
    nameEn: 'CREATION & MEDIA',
    tagline: '写稿、生图、做视频、配音、发全网',
    icon: Palette,
    items: [
      { id: 'image-gen', name: 'AI 生图', desc: '文生图、图生图、模板与画廊', href: '/image-gen' },
      {
        id: 'ai-video',
        name: 'AI 视频',
        desc: '文生视频、图生视频与任务管理',
        href: '/ai-generation',
      },
      { id: 'drama', name: 'AI 短剧', desc: '剧本、分镜到成片一站生成', href: '/drama' },
      {
        id: 'koubo',
        name: '口播创作',
        desc: '一键口播稿，合成数字人口播',
        href: '/self-media/koubo',
      },
      {
        id: 'wechat',
        name: '公众号创作',
        desc: '选题、写稿、排版到发布',
        href: '/self-media/wechat',
      },
      { id: 'media', name: '音乐与配音', desc: '生成音乐、配音与音效', href: '/media-tasks' },
      { id: 'voices', name: '声音克隆', desc: '上传声纹，克隆专属音色', href: '/voices' },
      { id: 'stt', name: '语音转文字', desc: '录音、会议、课程一键转写', href: '/tools/voice-stt' },
      { id: 'publish', name: '多平台发布', desc: '一次创作，多平台分发排期', href: '/publish/new' },
      {
        id: 'self-media',
        name: '自媒体工作台',
        desc: '账号矩阵、内容日历与数据看板',
        href: '/publish/workspace',
      },
      { id: 'design', name: '设计画布', desc: '在线排版设计，导出可用素材', href: '/design' },
    ],
  },
  {
    id: 'edu',
    name: '教育教学',
    nameEn: 'EDUCATION',
    tagline: '排课、考勤、作业、考试、家长端全流程',
    icon: GraduationCap,
    items: [
      { id: 'learn', name: '在线学习', desc: '课程、章节、笔记与学习进度', href: '/learn' },
      { id: 'live', name: '直播课堂', desc: '开播授课、互动与回放', href: '/live' },
      { id: 'exam', name: '在线考试', desc: '题库组卷、在线作答与成绩', href: '/exam' },
      {
        id: 'wrong',
        name: '错题本',
        desc: '自动收录错题，生成复习计划',
        href: '/exam/wrong-questions',
      },
      {
        id: 'scheduling',
        name: '排课调课',
        desc: '班级、教师、课表一键排',
        href: '/edu/edu-management/scheduling',
      },
      {
        id: 'edu-attendance',
        name: '校园考勤',
        desc: '学生请假、打卡与出勤统计',
        href: '/edu/edu-management/attendance',
      },
      {
        id: 'grades',
        name: '成绩作业',
        desc: '作业发布、成绩录入与学情分析',
        href: '/edu/edu-management/grades',
      },
      {
        id: 'enrollment',
        name: '招生报名',
        desc: '报名、缴费与名额管理',
        href: '/edu/edu-management/enrollment',
      },
      {
        id: 'parent',
        name: '家长端',
        desc: '孩子课表、考勤、成绩、餐食一站看',
        href: '/edu/parent',
      },
      {
        id: 'marking',
        name: 'AI 批改',
        desc: '作业作文智能批改，减轻老师负担',
        href: '/edu-ai/marking',
      },
      {
        id: 'aigc-tools',
        name: 'AI 备课',
        desc: '教案、课件、习题与学习地图',
        href: '/edu-ai/aigc-tools',
      },
      { id: 'cert', name: '证书验真', desc: '证书在线查验与下载', href: '/certificate/verify' },
    ],
  },
  {
    id: 'enterprise',
    name: '企业与人事',
    nameEn: 'HR & FINANCE',
    tagline: '考勤请假、工资绩效、报销、记账报税',
    icon: Briefcase,
    items: [
      {
        id: 'attendance',
        name: '考勤打卡',
        desc: '上下班打卡、补卡与外勤',
        href: '/hr/my-attendance',
      },
      { id: 'leave', name: '请假审批', desc: '请假、加班、出差在线申请', href: '/hr/my-leave' },
      { id: 'payroll', name: '电子工资条', desc: '工资明细在线查看与确认', href: '/hr/my-payroll' },
      { id: 'perf', name: '绩效管理', desc: '目标、自评与考核', href: '/hr/my-perf' },
      { id: 'expense', name: '费用报销', desc: '发票上传、审批与打款进度', href: '/hr/my-expense' },
      { id: 'training', name: '培训学习', desc: '企业课程、考试与学分', href: '/hr/my-training' },
      {
        id: 'recruitment',
        name: '招聘管理',
        desc: '职位发布、简历筛选与面试安排',
        href: '/recruitment',
      },
      {
        id: 'finance-ai',
        name: '财务 AI',
        desc: '记账、报税、财务分析有问必答',
        href: '/finance-ai',
      },
      {
        id: 'finance-accounting',
        name: '财务账套',
        desc: '凭证、报表、结账、税务申报一条线',
        href: '/finance-accounting',
      },
      {
        id: 'approvals',
        name: '审批中心',
        desc: '请假、报销、用章集中审批',
        href: '/master/approvals',
      },
      { id: 'teams', name: '团队协作', desc: '成员、权限、分组与协作', href: '/teams' },
    ],
  },
  {
    id: 'biz',
    name: '交易与会员',
    nameEn: 'MEMBERSHIP & BILLING',
    tagline: '开会员、充钱包、开发票、退款、赚收益',
    icon: Wallet,
    items: [
      { id: 'vip', name: '会员订阅', desc: '会员权益、企业版与授权', href: '/vip' },
      { id: 'assets', name: '钱包充值', desc: '余额、银行卡与充值记录', href: '/assets' },
      { id: 'orders', name: '订单与发票', desc: '订单查询、开票与下载', href: '/orders' },
      { id: 'refund', name: '退款售后', desc: '自助发起退款，进度可查', href: '/refund' },
      { id: 'coupons', name: '优惠券', desc: '领取与使用优惠券', href: '/member/coupons' },
      { id: 'invitations', name: '邀请返利', desc: '邀请好友得奖励', href: '/invitations' },
      { id: 'distribution', name: '分销中心', desc: '推广链接、佣金与结算', href: '/distribution' },
      { id: 'earnings', name: '收益中心', desc: '技能、模型与推广收益明细', href: '/earnings' },
    ],
  },
  {
    id: 'life',
    name: '健康与工具',
    nameEn: 'HEALTH & TOOLS',
    tagline: 'AI 健康、行情分析、PDF、远程控制都在这',
    icon: HeartPulse,
    items: [
      {
        id: 'hospital',
        name: 'AI 健康',
        desc: '3D 人体点选、健康问答与指标跟踪',
        href: '/hospital',
      },
      { id: 'stock', name: '股票分析', desc: '行情、个股诊断与 AI 解读', href: '/stock' },
      { id: 'fund', name: '基金数据', desc: '基金净值、排行与筛选', href: '/fund-data' },
      { id: 'traders', name: '交易员社区', desc: '实盘分享与策略讨论', href: '/traders' },
      { id: 'pdf', name: 'PDF 工具箱', desc: '合并、拆分、加水印', href: '/tools/pdf' },
      { id: 'exchange', name: '汇率换算', desc: '实时汇率与换算', href: '/tools/exchange-rates' },
      { id: 'remote', name: '远程控制电脑', desc: '用手机或网页远控另一台电脑', href: '/remote' },
      {
        id: 'remote-terminal',
        name: 'SSH 远程终端',
        desc: '浏览器里直连服务器',
        href: '/remote-terminal',
      },
      {
        id: 'mobile-dashboard',
        name: '手机遥控大屏',
        desc: '手机扫码当遥控器',
        href: '/mobile-dashboard',
      },
    ],
  },
  {
    id: 'community',
    name: '社区与资讯',
    nameEn: 'COMMUNITY & NEWS',
    tagline: '交流、问答、看资讯、找资源',
    icon: MessagesSquare,
    items: [
      { id: 'plaza', name: '社区广场', desc: '发帖、互动与热门内容', href: '/community/plaza' },
      { id: 'asks', name: '问答社区', desc: '提问与回答，专家答疑', href: '/community/asks' },
      { id: 'circles', name: '圈子', desc: '同好圈子与主题讨论', href: '/community/circles' },
      { id: 'news', name: '资讯中心', desc: '每日 AI 新闻与深度文章', href: '/news' },
      { id: 'ai-world', name: 'AI 世界', desc: '全球 AI 产品与动态', href: '/news/ai-world' },
      { id: 'resources', name: '资源中心', desc: '模板、素材与工具资源', href: '/resources' },
      { id: 'business-card', name: '商务名片', desc: '在线名片与收藏', href: '/business-card' },
      { id: 'ranking', name: '排行榜', desc: '学习、活跃与创作榜单', href: '/ranking' },
    ],
  },
  {
    id: 'developer',
    name: '开发者平台',
    nameEn: 'DEVELOPERS',
    tagline: '一个 Key 调通全部大模型，把 AI 接进你的产品',
    icon: Code2,
    items: [
      {
        id: 'relay',
        name: 'API 网关',
        desc: '一个 Key 调用全部大模型，兼容 OpenAI 接口',
        href: '/developer/relay',
      },
      {
        id: 'api-docs',
        name: 'API 文档',
        desc: '全部开放接口与在线调试',
        href: '/developer/api-docs',
      },
      {
        id: 'playground',
        name: 'Playground',
        desc: '在线调试模型、提示词与参数',
        href: '/playground',
      },
      { id: 'models', name: '模型广场', desc: '模型能力、价格与上下文对比', href: '/models' },
      {
        id: 'api-keys',
        name: 'API Key 管理',
        desc: '多把 Key、额度与用量统计',
        href: '/settings/api-keys',
      },
      {
        id: 'webhooks',
        name: 'Webhook 回调',
        desc: '任务完成自动通知你的服务',
        href: '/developer/webhooks',
      },
      { id: 'logs', name: '日志与错误码', desc: '调用留痕与排障', href: '/developer/logs' },
      { id: 'mcp', name: 'MCP 扩展', desc: '接入外部工具与数据源', href: '/mcp-projects' },
      {
        id: 'cli',
        name: 'CLI 与 ACP',
        desc: '自研 CLI 对标 Claude Code，可嵌入编辑器',
        href: '/docs/manual/developer-access',
      },
      { id: 'sdk', name: 'SDK 下载', desc: '客户端 SDK 与示例代码', href: '/feature-center/sdks' },
    ],
  },
  {
    id: 'platform',
    name: '多端与账号',
    nameEn: 'APPS & ACCOUNT',
    tagline: '网页、桌面、手机、插件、命令行同源',
    icon: MonitorSmartphone,
    items: [
      { id: 'web', name: 'Web 网页版', desc: '打开浏览器即用，无需安装', href: '/', opensChat: true },
      {
        id: 'desktop',
        name: '桌面客户端',
        desc: 'Windows 原生，快捷键与内置浏览器',
        href: '/download/desktop',
      },
      { id: 'ios', name: 'iOS App', desc: '随时随地对话与办公', href: '/download/ios' },
      {
        id: 'extension',
        name: '浏览器插件',
        desc: '网页划词、总结与截图提问',
        href: '/download/extension',
      },
      {
        id: 'cli-app',
        name: '命令行客户端',
        desc: '终端里直接调用 AI 能力',
        href: '/download/cli',
      },
      {
        id: 'privacy',
        name: '数据与隐私',
        desc: '数据导出、授权管理与账号注销',
        href: '/settings/data-export',
      },
      { id: 'all', name: '全部功能目录', desc: '650+ 功能页一页找全', href: '/all' },
    ],
  },
]

export const CAPABILITY_TOTAL = CAPABILITY_DOMAINS.reduce((sum, d) => sum + d.items.length, 0)

interface PersonaSceneLink {
  label: string
  href: string
}

interface PersonaScene {
  id: string
  name: string
  /** 一句话说清「这个身份最常用什么」 */
  summary: string
  icon: LucideIcon
  links: PersonaSceneLink[]
}

/** 「按身份选场景」6 类人群，每类 4-6 个最常用入口 */
export const PERSONA_SCENES: PersonaScene[] = [
  {
    id: 'creator',
    name: '内容创作者 / 自媒体',
    summary: '写稿、口播、做图、剪片、发全网',
    icon: Palette,
    links: [
      { label: '口播创作', href: '/self-media/koubo' },
      { label: '公众号创作', href: '/self-media/wechat' },
      { label: 'AI 生图', href: '/image-gen' },
      { label: 'AI 视频', href: '/ai-generation' },
      { label: '多平台发布', href: '/publish/new' },
    ],
  },
  {
    id: 'educator',
    name: '老师与学校',
    summary: '排课、考勤、作业考试、AI 批改',
    icon: GraduationCap,
    links: [
      { label: '排课调课', href: '/edu/edu-management/scheduling' },
      { label: '校园考勤', href: '/edu/edu-management/attendance' },
      { label: '成绩作业', href: '/edu/edu-management/grades' },
      { label: '在线考试', href: '/exam' },
      { label: 'AI 批改', href: '/edu-ai/marking' },
      { label: 'AI 备课', href: '/edu-ai/aigc-tools' },
    ],
  },
  {
    id: 'parent',
    name: '家长',
    summary: '孩子课表、考勤、成绩、餐食随时看',
    icon: HeartPulse,
    links: [
      { label: '家长端', href: '/edu/parent' },
      { label: '在线学习', href: '/learn' },
      { label: '错题本', href: '/exam/wrong-questions' },
      { label: 'AI 健康', href: '/hospital' },
    ],
  },
  {
    id: 'company',
    name: '企业管理者 / HR / 财务',
    summary: '考勤请假、工资绩效、报销、记账报税',
    icon: Briefcase,
    links: [
      { label: '考勤打卡', href: '/hr/my-attendance' },
      { label: '请假审批', href: '/hr/my-leave' },
      { label: '电子工资条', href: '/hr/my-payroll' },
      { label: '费用报销', href: '/hr/my-expense' },
      { label: '财务账套', href: '/finance-accounting' },
      { label: '审批中心', href: '/master/approvals' },
    ],
  },
  {
    id: 'developer',
    name: '开发者',
    summary: '一个 Key 用遍全部大模型，接进自己的产品',
    icon: Code2,
    links: [
      { label: 'API 网关', href: '/developer/relay' },
      { label: 'API 文档', href: '/developer/api-docs' },
      { label: 'Playground', href: '/playground' },
      { label: '模型广场', href: '/models' },
      { label: 'CLI 与 ACP', href: '/docs/manual/developer-access' },
      { label: 'SDK 下载', href: '/feature-center/sdks' },
    ],
  },
  {
    id: 'everyone',
    name: '每个人',
    summary: 'AI 总管、深度研究、知识库、远程控制',
    icon: Sparkles,
    links: [
      { label: 'AI 总管', href: '/master' },
      { label: '深度研究', href: '/deep-research' },
      { label: '知识库', href: '/knowledge-base' },
      { label: '工作空间', href: '/workspace' },
      { label: '远程控制电脑', href: '/remote' },
      { label: '全部功能', href: '/all' },
    ],
  },
]