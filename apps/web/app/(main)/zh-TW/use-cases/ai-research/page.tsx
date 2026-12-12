// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { BookOpen, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RichUseCasePage } from '../../../use-cases/RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/zh-TW/use-cases/ai-research#webpage',
      url: 'https://www.aizhs.top/zh-TW/use-cases/ai-research',
      name: 'AI 學術研究助手 Agent 用例 — IHUI AI',
      description:
        '基於 IHUI AI 全棧 AI 作業系統搭建的 AI 學術研究助手:論文檢索/綜述、PDF 解析、引用管理、研究趨勢分析、跨學科知識圖譜,30 分鐘上線,8 端分發。',
      inLanguage: ['zh-TW', 'zh-CN', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/zh-TW/use-cases/ai-research#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首頁', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 學術研究',
          item: 'https://www.aizhs.top/zh-TW/use-cases/ai-research',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/zh-TW/use-cases/ai-research#howto',
      name: '30 分鐘搭建 AI 學術研究助手',
      description:
        '基於 IHUI AI 全棧 AI 作業系統搭建 AI 學術研究助手的 6 步流程:接入資料庫 → 上傳文獻 → 配置引用樣式 → 訓練綜述模型 → 建構知識圖譜 → 輸出趨勢報告。文獻調研效率提升 8 倍。',
      inLanguage: ['zh-TW', 'zh-CN', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        { '@type': 'HowToSupply', name: '研究領域關鍵詞/既往文獻 PDF/引用樣式(APA/MLA/Chicago)' },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 文獻檢索引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI PDF 解析模組' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入學術資料庫',
          text: '對接 arXiv/PubMed/IEEE/知網/萬方/CNKI 等 30+ 資料庫,定時抓取新發表論文。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '上傳文獻 PDF',
          text: '批次上傳歷史 PDF 文獻,AI 自動抽取標題/作者/摘要/參考文獻,建構本地文獻庫。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置引用樣式',
          text: '選擇 APA/MLA/Chicago/GB/T 7714 等主流引用樣式,Agent 自動生成符合規範的參考文獻。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '訓練綜述模型',
          text: 'Agent 學習團隊既往綜述寫作風格,基於本地文獻庫生成符合學術規範的文獻綜述。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '建構知識圖譜',
          text: '抽取論文中的實體(作者/機構/方法/資料集)與關係,生成跨學科知識圖譜,支援探索性查詢。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '輸出趨勢報告',
          text: '基於時間序列與主題模型,每週輸出研究熱點/新興方法/潛在合作者報告。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 學術研究助手 — 論文檢索/綜述/引用管理 | IHUI AI',
  description:
    '用 IHUI AI 建構 AI 學術研究助手:論文檢索 + PDF 解析 + 引用管理 + 綜述生成 + 知識圖譜 + 趨勢分析。30 分鐘上線,8 端分發,Apache 2.0 開源。',
  alternates: { canonical: '/zh-TW/use-cases/ai-research' },
  openGraph: {
    title: 'AI 學術研究助手 — IHUI AI',
    description: '文獻檢索 + 綜述生成 + 知識圖譜,30 分鐘上線。',
    url: 'https://www.aizhs.top/zh-TW/use-cases/ai-research',
    type: 'article',
  },
}

const problems = [
  'arXiv/PubMed/知網/萬方/Google Scholar 跨庫檢索耗時,新人需要 2-3 個月才能熟悉本領域核心文獻',
  'PDF 文獻堆積,人工閱讀 100 篇論文平均要 40 小時,資訊萃取效率極低',
  '參考文獻格式(APA/MLA/Chicago/GB/T 7714)人工整理易出錯,影響投稿',
  '文獻綜述寫作依賴個人經驗,跨學科關聯難以發現,創新點挖掘受限',
  '研究熱點快速變化,人工追蹤週報/月報產出滯後,容易錯過合作機會',
  '課題組成員文獻庫各自維護,知識資產無法在團隊內沉澱與複用',
]

const capabilities = [
  {
    title: '30+ 資料庫跨庫檢索',
    desc: '對接 arXiv/PubMed/IEEE/知網/萬方/Springer/Elsevier 等學術資料庫,統一檢索入口,新論文每日自動入庫。',
  },
  {
    title: 'PDF 智慧解析',
    desc: '批次解析 PDF 提取標題/作者/摘要/圖表/公式/參考文獻,100 篇文獻解析時間從 40 小時縮短到 20 分鐘。',
  },
  {
    title: '引用樣式自動生成',
    desc: '支援 APA/MLA/Chicago/GB/T 7714/IEEE Vancouver 等 20+ 引用樣式,Agent 自動按期刊要求格式化參考文獻。',
  },
  {
    title: '文獻綜述生成',
    desc: 'Agent 學習團隊既往綜述寫作風格,基於本地文獻庫生成結構化綜述,人工只需潤稿,週期從 2 週縮到 2 天。',
  },
  {
    title: '跨學科知識圖譜',
    desc: '抽取論文中的實體(作者/機構/方法/資料集)與關係,生成可視化知識圖譜,支援探索性查詢與潛在合作者發現。',
  },
  {
    title: '研究趨勢分析',
    desc: '基於時間序列與主題模型,追蹤研究熱點/新興方法/高被引論文,每週輸出趨勢報告,輔助選題決策。',
  },
]

const cases = [
  {
    title: '高校實驗室:博士生調研週期從 2 個月縮到 1 週',
    desc: '某 985 高校資訊工程系 12 名博士生接入 AI 研究助手,文獻閱讀效率提升 8 倍,綜述寫作時間從平均 14 天壓縮到 2.5 天,SCI 論文產出量同比提升 35%。',
  },
  {
    title: '研究院:跨學科課題立項週期縮短 60%',
    desc: '中國某新型研究院使用 AI 研究助手的知識圖譜,自動發現生物資訊學與材料學的交叉點,輔助立項 8 個跨學科課題,平均立項週期從 6 個月壓縮到 2.4 個月。',
  },
  {
    title: '企業研發:技術情報週報自動化',
    desc: '某 AI 大模型公司接入 AI 研究助手,自動監控全球 30+ 頂會(NeurIPS/ICML/CVPR/ACL)新論文,每週一自動生成技術情報週報,研發團隊對前沿動態的反應速度提升 5 倍。',
  },
]

const toolchain = [
  { name: 'Next.js 16 + React 19', purpose: 'Web 端文獻檢索/閱讀/寫作工作台' },
  { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端文獻元資料管理與權限控管' },
  { name: 'FastAPI + LangGraph + LiteLLM', purpose: 'PDF 解析 + 綜述生成 + 知識圖譜抽取' },
  { name: 'MCP 工具協定', purpose: '對接 arXiv/PubMed/知網/萬方等資料源適配器' },
  { name: 'Tauri 2 桌面端', purpose: '離線文獻庫 + 本地 PDF 標註' },
  { name: 'WXT 瀏覽器擴充套件', purpose: '在 Google Scholar/PubMed 網頁一鍵入庫文獻' },
  { name: 'Taro 4 小程式', purpose: '行動端文獻速讀 + 速記' },
  { name: 'CLI 命令列', purpose: '批次文獻管理與 BibTeX 匯出' },
]

const metrics = [
  { value: '30+', label: '學術資料庫' },
  { value: '8×', label: '文獻調研提速' },
  { value: '20+', label: '引用樣式' },
  { value: '30min', label: '上線時間' },
]

export default function AiResearchPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={BookOpen}
      heroBadge="學術研究"
      title="AI 學術研究助手:讓文獻調研效率提升 8 倍"
      subtitle="基於 IHUI AI 全棧 AI 作業系統搭建,8 端分發(Web/桌面/小程式/瀏覽器擴充套件/RN/CLI/API/AI-Service),Apache 2.0 開源,支援私有化部署。"
      metrics={metrics}
      problemTitle="研究者的真實痛點"
      problems={problems}
      capabilitiesTitle="6 大核心能力"
      capabilities={capabilities}
      casesTitle="客戶落地案例"
      cases={cases}
      toolchainTitle="技術棧與工具鏈"
      toolchainDescription="基於 IHUI AI 全棧 AI 作業系統,8 端同源,核心元件全部開源。"
      toolchain={toolchain}
      ctaTitle="開始搭建你的 AI 學術研究助手"
      ctaDescription="註冊即得 1000 積分,從學術研究場景模板一鍵 fork,30 分鐘體驗。"
      ctaPrimaryLabel="免費註冊"
      ctaSecondaryLabel="查看其他用例"
      contacts={[
        { icon: MessageSquare, label: "諮詢入口 8801" },
        { icon: GraduationCap, label: "教學版 8802" },
        { icon: Palette, label: "實驗室部署 8803" },
        { icon: Globe, label: "鏡像加速 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
