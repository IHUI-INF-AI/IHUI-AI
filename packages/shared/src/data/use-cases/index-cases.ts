// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用例目录单一源：web `/use-cases` 索引页与 App「AI 用例」目录屏都读这里，
 * 每条的标题 / 场景徽标 / 图标名只在此定义一份（详情数据见 catalog.ts 与 simple-cases.ts）。
 */
export type UseCaseKind = 'rich' | 'simple' | 'extended'

export interface UseCaseIndexItem {
  id: string
  kind: UseCaseKind
  iconName: string
  /** 场景徽标（富用例取 heroBadge，标准用例取 scenario）。 */
  badge: string
  title: string
}

export const USE_CASE_INDEX: UseCaseIndexItem[] = [
  {
    id: 'customer-support',
    kind: 'rich',
    iconName: 'MessageSquare',
    badge: '客户支持',
    title: 'AI 智能客服 Agent:7×24 高质量服务体验',
  },
  {
    id: 'knowledge-base',
    kind: 'rich',
    iconName: 'Database',
    badge: '企业知识库',
    title: '企业知识库 RAG:让每个员工都拥有 AI 助手',
  },
  {
    id: 'code-assistant',
    kind: 'rich',
    iconName: 'Code',
    badge: '代码助手',
    title: 'AI 代码助手:让团队开发效率提升 50%',
  },
  {
    id: 'content-generation',
    kind: 'rich',
    iconName: 'FileText',
    badge: '内容创作',
    title: 'AI 内容创作:多平台多语言一键产出',
  },
  {
    id: 'data-analysis',
    kind: 'simple',
    iconName: 'Database',
    badge: '数据分析',
    title: 'AI 数据分析 Agent:自然语言取数 + 报表 + 归因',
  },
  {
    id: 'hr-recruiting',
    kind: 'simple',
    iconName: 'Users',
    badge: 'HR 招聘',
    title: 'AI HR 招聘 Agent:简历筛选 + 面试生成 + 入职引导',
  },
  {
    id: 'it-ops',
    kind: 'simple',
    iconName: 'Server',
    badge: 'IT 运维',
    title: 'AI IT 运维 Agent:故障诊断 + 工单分诊 + 日志分析',
  },
  {
    id: 'market-analysis',
    kind: 'simple',
    iconName: 'BarChart3',
    badge: '市场分析',
    title: 'AI 市场分析 Agent:竞品监控 + 舆情预警 + 趋势预测',
  },
  {
    id: 'product-analysis',
    kind: 'simple',
    iconName: 'Package',
    badge: '产品分析',
    title: 'AI 产品分析 Agent:行为分析 + A/B 测试 + 路线图',
  },
  {
    id: 'sales',
    kind: 'simple',
    iconName: 'TrendingUp',
    badge: '销售',
    title: 'AI 销售助手 Agent:线索分级 + 话术教练 + CRM 自动化',
  },
  {
    id: 'ai-design',
    kind: 'extended',
    iconName: 'PaintBucket',
    badge: '设计协作',
    title: 'AI 设计协作:草图转代码 + 品牌资产统一管理',
  },
  {
    id: 'ai-marketing',
    kind: 'extended',
    iconName: 'Megaphone',
    badge: '营销内容',
    title: 'AI 营销内容生成:多平台一键产出,产能提升 10 倍',
  },
  {
    id: 'ai-edu',
    kind: 'extended',
    iconName: 'GraduationCap',
    badge: 'AI 教育',
    title: 'AI 教育 Agent:课程编排/智能答疑/学习推荐',
  },
  {
    id: 'ai-research',
    kind: 'extended',
    iconName: 'BookOpen',
    badge: '学术研究',
    title: 'AI 学术研究助手:让文献调研效率提升 8 倍',
  },
  {
    id: 'ai-translation',
    kind: 'extended',
    iconName: 'Languages',
    badge: '多语翻译',
    title: 'AI 多语翻译:50+ 语种本地化,成本降低 70%',
  },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
