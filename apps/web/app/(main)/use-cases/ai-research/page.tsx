// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { BookOpen, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RichUseCasePage } from '../RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/ai-research#webpage',
      url: 'https://www.aizhs.top/use-cases/ai-research',
      name: 'AI 学术研究助手 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 学术研究助手:论文检索/综述、PDF 解析、引用管理、研究趋势分析、跨学科知识图谱,30 分钟上线,8 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/ai-research#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 学术研究',
          item: 'https://www.aizhs.top/use-cases/ai-research',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/ai-research#howto',
      name: '30 分钟搭建 AI 学术研究助手',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 学术研究助手的 6 步流程:接入数据库 → 上传文献 → 配置引用样式 → 训练综述模型 → 构建知识图谱 → 输出趋势报告。文献调研效率提升 8 倍。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        { '@type': 'HowToSupply', name: '研究领域关键词/既往文献 PDF/引用样式(APA/MLA/Chicago)' },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 文献检索引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI PDF 解析模块' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入学术数据库',
          text: '对接 arXiv/PubMed/IEEE/知网/万方/CNKI 等 30+ 数据库,定时抓取新发表论文。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '上传文献 PDF',
          text: '批量上传历史 PDF 文献,AI 自动抽取标题/作者/摘要/参考文献,构建本地文献库。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置引用样式',
          text: '选择 APA/MLA/Chicago/GB/T 7714 等主流引用样式,Agent 自动生成符合规范的参考文献。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '训练综述模型',
          text: 'Agent 学习团队既往综述写作风格,基于本地文献库生成符合学术规范的文献综述。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '构建知识图谱',
          text: '抽取论文中的实体(作者/机构/方法/数据集)与关系,生成跨学科知识图谱,支持探索性查询。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '输出趋势报告',
          text: '基于时间序列与主题模型,每周输出研究热点/新兴方法/潜在合作者报告。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 学术研究助手 — 论文检索/综述/引用管理 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 学术研究助手:论文检索 + PDF 解析 + 引用管理 + 综述生成 + 知识图谱 + 趋势分析。30 分钟上线,8 端分发,Apache 2.0 开源。',
  alternates: { canonical: '/use-cases/ai-research' },
  openGraph: {
    title: 'AI 学术研究助手 — IHUI AI',
    description: '文献检索 + 综述生成 + 知识图谱,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/ai-research',
    type: 'article',
  },
}

const problems = [
  'arXiv/PubMed/知网/万方/Google Scholar 跨库检索耗时,新人需要 2-3 个月才能熟悉本领域核心文献',
  'PDF 文献堆积,人工阅读 100 篇论文平均要 40 小时,信息提取效率极低',
  '参考文献格式(APA/MLA/Chicago/GB/T 7714)人工整理易出错,影响投稿',
  '文献综述写作依赖个人经验,跨学科关联难以发现,创新点挖掘受限',
  '研究热点快速变化,人工追踪周报/月报产出滞后,容易错过合作机会',
  '课题组成员文献库各自维护,知识资产无法在团队内沉淀与复用',
]

const capabilities = [
  {
    title: '30+ 数据库跨库检索',
    desc: '对接 arXiv/PubMed/IEEE/知网/万方/Springer/Elsevier 等学术数据库,统一检索入口,新论文每日自动入库。',
  },
  {
    title: 'PDF 智能解析',
    desc: '批量解析 PDF 提取标题/作者/摘要/图表/公式/参考文献,100 篇文献解析时间从 40 小时缩短到 20 分钟。',
  },
  {
    title: '引用样式自动生成',
    desc: '支持 APA/MLA/Chicago/GB/T 7714/IEEE Vancouver 等 20+ 引用样式,Agent 自动按期刊要求格式化参考文献。',
  },
  {
    title: '文献综述生成',
    desc: 'Agent 学习团队既往综述写作风格,基于本地文献库生成结构化综述,人工只需润色,周期从 2 周缩到 2 天。',
  },
  {
    title: '跨学科知识图谱',
    desc: '抽取论文中的实体(作者/机构/方法/数据集)与关系,生成可视化知识图谱,支持探索性查询与潜在合作者发现。',
  },
  {
    title: '研究趋势分析',
    desc: '基于时间序列与主题模型,追踪研究热点/新兴方法/高被引论文,每周输出趋势报告,辅助选题决策。',
  },
]

const cases = [
  {
    title: '高校实验室:博士生调研周期从 2 个月缩到 1 周',
    desc: '某 985 高校计算机系 12 名博士生接入 AI 研究助手,文献阅读效率提升 8 倍,综述写作时间从平均 14 天压缩到 2.5 天,SCI 论文产出量同比提升 35%。',
  },
  {
    title: '研究院:跨学科课题立项周期缩短 60%',
    desc: '中国某新型研究院使用 AI 研究助手的知识图谱,自动发现生物信息学与材料学的交叉点,辅助立项 8 个跨学科课题,平均立项周期从 6 个月压缩到 2.4 个月。',
  },
  {
    title: '企业研发:技术情报周报自动化',
    desc: '某 AI 大模型公司接入 AI 研究助手,自动监控全球 30+ 顶会(NeurIPS/ICML/CVPR/ACL)新论文,每周一自动生成技术情报周报,研发团队对前沿动态的反应速度提升 5 倍。',
  },
]

const toolchain = [
  { name: 'Next.js 16 + React 19', purpose: 'Web 端文献检索/阅读/写作工作台' },
  { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端文献元数据管理与权限控制' },
  { name: 'FastAPI + LangGraph + LiteLLM', purpose: 'PDF 解析 + 综述生成 + 知识图谱抽取' },
  { name: 'MCP 工具协议', purpose: '对接 arXiv/PubMed/知网/万方等数据源适配器' },
  { name: 'Tauri 2 桌面端', purpose: '离线文献库 + 本地 PDF 标注' },
  { name: 'WXT 浏览器插件', purpose: '在 Google Scholar/PubMed 网页一键入库文献' },
  { name: 'Taro 4 小程序', purpose: '移动端文献速读 + 速记' },
  { name: 'CLI 命令行', purpose: '批量文献管理与 BibTeX 导出' },
]

const metrics = [
  { value: '30+', label: '学术数据库' },
  { value: '8×', label: '文献调研提速' },
  { value: '20+', label: '引用样式' },
  { value: '30min', label: '上线时间' },
]

export default function AiResearchPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      icon={BookOpen}
      heroBadge="学术研究"
      title="AI 学术研究助手:让文献调研效率提升 8 倍"
      subtitle="基于 IHUI AI 全栈 AI 操作系统搭建,8 端分发(Web/桌面/小程序/浏览器插件/RN/CLI/API/AI-Service),Apache 2.0 开源,支持私有化部署。"
      metrics={metrics}
      problemTitle="研究者的真实痛点"
      problems={problems}
      capabilities={capabilities}
      cases={cases}
      toolchainDescription="基于 IHUI AI 全栈 AI 操作系统,8 端同源,核心组件全部开源。"
      toolchain={toolchain}
      ctaTitle="开始搭建你的 AI 学术研究助手"
      ctaDescription="注册即得 1000 积分,从学术研究场景模板一键 fork,30 分钟体验。"
      contacts={[
        { icon: MessageSquare, label: "咨询入口 8801" },
        { icon: GraduationCap, label: "教学版 8802" },
        { icon: Palette, label: "实验室部署 8803" },
        { icon: Globe, label: "镜像加速 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
