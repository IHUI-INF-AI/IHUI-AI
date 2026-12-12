// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Languages, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RichUseCasePage } from '../../../use-cases/RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/zh-TW/use-cases/ai-translation#webpage',
      url: 'https://www.aizhs.top/zh-TW/use-cases/ai-translation',
      name: 'AI 多語翻譯 Agent 用例 — IHUI AI',
      description:
        '基於 IHUI AI 全棧 AI 作業系統搭建的 AI 多語翻譯 Agent:多語種文件翻譯、本地化工作流、術語庫管理、譯文審校、文化適配、字幕翻譯,30 分鐘上線,8 端分發。',
      inLanguage: ['zh-TW', 'zh-CN', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/zh-TW/use-cases/ai-translation#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首頁', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 多語翻譯',
          item: 'https://www.aizhs.top/zh-TW/use-cases/ai-translation',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/zh-TW/use-cases/ai-translation#howto',
      name: '30 分鐘搭建 AI 多語翻譯 Agent',
      description:
        '基於 IHUI AI 全棧 AI 作業系統搭建 AI 多語翻譯 Agent 的 6 步流程:建立術語庫 → 上傳歷史譯文 → 配置語種 → 訓練文化適配 → 設定審校規則 → 接入工作流。翻譯效率提升 6 倍,成本降低 70%。',
      inLanguage: ['zh-TW', 'zh-CN', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '術語表/歷史譯文/品牌調性文件/目標語種列表' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 多語翻譯引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 術語庫管理模組' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '建立術語庫',
          text: '錄入產品/品牌/行業術語(中英日韓繁等 50+ 語種),Agent 嚴格遵循術語一致性,避免一詞多譯。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '上傳歷史譯文',
          text: '上傳既往優質雙語對照文件,Agent 學習團隊譯文風格,確保 AI 產出與人工歷史風格一致。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置目標語種',
          text: '選擇目標語種(支援 50+ 主流語種 + 方言變體如繁體/簡體的細分地區版本),批次翻譯一鍵啟動。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '訓練文化適配',
          text: '基於目標市場文化習慣微調翻譯(如日語敬語/阿拉伯語右起/西語拉美 vs 西班牙變體),避免文化冒犯。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '設定審校規則',
          text: '配置術語一致性/數字格式/日期格式/單位換算/敏感詞檢查等審校規則,Agent 自動標記可疑譯文。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '接入工作流',
          text: '對接 Git/CMS/Confluence/Notion/Figma 等內容源,翻譯更新自動同步,人工只需終審關鍵內容。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 多語翻譯 — 文件/本地化/術語庫/字幕翻譯 | IHUI AI',
  description:
    '用 IHUI AI 建構 AI 多語翻譯 Agent:文件翻譯 + 本地化工作流 + 術語庫管理 + 譯文審校 + 文化適配 + 字幕翻譯。30 分鐘上線,8 端分發。',
  alternates: { canonical: '/zh-TW/use-cases/ai-translation' },
  openGraph: {
    title: 'AI 多語翻譯 Agent — IHUI AI',
    description: '多語種翻譯 + 術語庫 + 文化適配,30 分鐘上線。',
    url: 'https://www.aizhs.top/zh-TW/use-cases/ai-translation',
    type: 'article',
  },
}

const problems = [
  '出海產品需 10+ 語種本地化,人工翻譯外包成本高(每千字 0.3-1.5 元 × 10 語種成本激增)',
  '產品術語/品牌名在不同語種版本中翻譯不一致,導致使用者認知混亂',
  '文件(API 文件/說明中心/產品手冊)更新後翻譯版本滯後,使用者體驗割裂',
  '行銷文案翻譯缺乏文化適配,直譯引發目標市場使用者反感(文化冒犯事件頻發)',
  '字幕/UI 文案/PDF/Word/Markdown/JSON 多格式翻譯,人工切換工具繁瑣',
  '翻譯品質依賴少數資深譯者,產能受限且人員變動風險高',
]

const capabilities = [
  {
    title: '50+ 語種文件翻譯',
    desc: '支援 50+ 主流語種(中/英/日/韓/法/德/西/俄/阿拉伯/葡/意/繁簡等),批次翻譯 Word/PDF/Markdown/JSON/CSV 等格式,術語一致性 99%。',
  },
  {
    title: '本地化工作流',
    desc: '對接 Git/CMS/Confluence/Notion 等內容源,源文件更新後自動觸發翻譯,譯文同步推送,人工只需終審關鍵內容。',
  },
  {
    title: '術語庫管理',
    desc: '建立多語種術語庫,AI 嚴格遵循術語一致性,品牌名/產品名/技術術語 0 誤譯,翻譯記憶(TM)跨專案複用。',
  },
  {
    title: '譯文智慧審校',
    desc: '配置術語一致性/數字格式/日期格式/單位換算/敏感詞等審校規則,Agent 自動標記可疑譯文,人工審校工作量減少 75%。',
  },
  {
    title: '文化適配',
    desc: '基於目標市場文化習慣自動調整表達(日語敬語分級/阿拉伯語 RTL/西語拉美 vs 西班牙變體),避免文化冒犯,提升本地化品質。',
  },
  {
    title: '字幕翻譯',
    desc: '支援影片字幕 SRT/VTT 檔案解析與翻譯,自動對齊時間軸,匯出多語種字幕版本,字幕翻譯效率提升 8 倍。',
  },
]

const cases = [
  {
    title: '出海 SaaS:本地化成本 -70%',
    desc: '某中國 SaaS 出海至 12 國(美/日/韓/德/法/西/俄/阿拉伯等),使用 AI 翻譯 Agent 後,本地化年度成本從 240 萬元降至 72 萬元,翻譯更新週期從 2 週壓縮到 2 天。',
  },
  {
    title: '跨境電商:商品多語上架提速 6 倍',
    desc: '某跨境電商平台接入 AI 翻譯 Agent,商品資訊(標題/詳情/規格) 10 語種批次翻譯,新商品上架時間從 1.5 天縮到 6 小時,GMV 提升 38%。',
  },
  {
    title: '線上教育:字幕本地化 1 天覆蓋 8 語種',
    desc: '某線上教育平台 1000+ 課程影片接入 AI 字幕翻譯,8 語種(日/韓/英/西/葡/俄/阿/法)字幕本地化週期從 30 天壓縮到 1 天,海外使用者付費轉換率提升 52%。',
  },
]

const toolchain = [
  { name: 'Next.js 16 + React 19', purpose: 'Web 端翻譯工作台與術語庫管理' },
  { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端翻譯記憶(TM)與專案版本管理' },
  { name: 'FastAPI + LangGraph + LiteLLM', purpose: '多語種翻譯 + 文化適配 + 審校規則引擎' },
  { name: 'MCP 工具協定', purpose: '對接 Git/CMS/Confluence/Notion/Figma 等內容源' },
  { name: 'Tauri 2 桌面端', purpose: '本地文件翻譯 + 離線術語庫' },
  { name: 'WXT 瀏覽器擴充套件', purpose: '網頁一鍵翻譯 + 術語標註' },
  { name: 'Taro 4 小程式', purpose: '行動端文件拍照翻譯' },
  { name: 'CLI 命令列', purpose: '批次文件翻譯 + CI/CD 整合' },
]

const metrics = [
  { value: '50+', label: '支援語種' },
  { value: '6×', label: '翻譯效率' },
  { value: '70%', label: '成本降低' },
  { value: '30min', label: '上線時間' },
]

export default function AiTranslationPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={Languages}
      heroBadge="多語翻譯"
      title="AI 多語翻譯:50+ 語種本地化,成本降低 70%"
      subtitle="基於 IHUI AI 全棧 AI 作業系統搭建,8 端分發,Apache 2.0 開源,支援私有化部署,術語庫 + 文化適配雙引擎保障譯文品質。"
      metrics={metrics}
      problemTitle="出海團隊的本地化困境"
      problems={problems}
      capabilitiesTitle="6 大核心能力"
      capabilities={capabilities}
      casesTitle="客戶落地案例"
      cases={cases}
      toolchainTitle="技術棧與工具鏈"
      toolchainDescription="基於 IHUI AI 全棧 AI 作業系統,8 端同源,核心元件全部開源,深度對接 Git/CMS/Confluence/Notion。"
      toolchain={toolchain}
      ctaTitle="開始搭建你的 AI 多語翻譯助手"
      ctaDescription="註冊即得 1000 積分,從翻譯場景模板一鍵 fork,30 分鐘體驗多語種批次翻譯。"
      ctaPrimaryLabel="免費註冊"
      ctaSecondaryLabel="查看其他用例"
      contacts={[
        { icon: MessageSquare, label: "翻譯諮詢 8801" },
        { icon: GraduationCap, label: "術語庫培訓 8805" },
        { icon: Palette, label: "私有化部署 8806" },
        { icon: Globe, label: "語種擴充 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
