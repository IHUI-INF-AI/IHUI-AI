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
      '@id': 'https://www.aizhs.top/en/use-cases/ai-translation#webpage',
      url: 'https://www.aizhs.top/en/use-cases/ai-translation',
      name: 'AI Multilingual Translation Agent Use Case — IHUI AI',
      description:
        'AI multilingual translation agent built on IHUI AI full-stack AI operating system: multi-language document translation, localization workflow, glossary management, translation review, cultural adaptation, subtitle translation. 30-minute onboarding, 8-endpoint distribution.',
      inLanguage: ['en', 'zh-CN', 'zh-TW', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-translation#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.aizhs.top' },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Use Cases',
          item: 'https://www.aizhs.top/use-cases',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI Translation',
          item: 'https://www.aizhs.top/en/use-cases/ai-translation',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-translation#howto',
      name: '30-Minute Setup of an AI Multilingual Translation Agent',
      description:
        'Six-step workflow to build an AI multilingual translation agent on IHUI AI: build glossary, upload translation memory, configure languages, train cultural adaptation, set review rules, connect to workflow. 6x faster translation, 70% cost reduction.',
      inLanguage: ['en', 'zh-CN', 'zh-TW', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        {
          '@type': 'HowToSupply',
          name: 'Glossary / translation memory / brand voice document / target language list',
        },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI Multilingual Translation Engine' },
        { '@type': 'HowToTool', name: 'IHUI AI Glossary Management Module' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Build glossary',
          text: 'Import product, brand, and industry terms across 50+ languages; Agent enforces strict term consistency and avoids divergent translations.',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Upload translation memory',
          text: 'Upload prior high-quality bilingual documents; Agent learns team style so AI output matches historical human output.',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Configure target languages',
          text: 'Choose 50+ target languages including regional variants (e.g., Traditional vs Simplified Chinese); batch translation starts in one click.',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: 'Train cultural adaptation',
          text: 'Fine-tune translation to target-market culture (Japanese keigo, Arabic RTL, Latin American vs Castilian Spanish); avoid cultural offense.',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: 'Set review rules',
          text: 'Configure term consistency, number format, date format, unit conversion, and sensitive-word rules; Agent auto-flags suspicious translations.',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: 'Connect to workflow',
          text: 'Integrate Git, CMS, Confluence, Notion, and Figma; translation updates sync automatically and humans only review critical content.',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI Multilingual Translation — Document / Localization / Glossary / Subtitle | IHUI AI',
  description:
    'Build an AI multilingual translation agent on IHUI AI: document translation + localization workflow + glossary management + review + cultural adaptation + subtitle translation. 30-minute onboarding, 8-endpoint distribution.',
  alternates: { canonical: '/en/use-cases/ai-translation' },
  openGraph: {
    title: 'AI Multilingual Translation Agent — IHUI AI',
    description:
      'Multi-language translation + glossary + cultural adaptation, 30-minute onboarding.',
    url: 'https://www.aizhs.top/en/use-cases/ai-translation',
    type: 'article',
  },
}

const problems = [
  'Going global needs 10+ language localization; outsourcing translation costs CNY 0.3-1.5 per 1,000 characters and multiplies by 10 languages',
  'Product terms and brand names are translated inconsistently across language versions, confusing users',
  'Documentation (API, help center, manuals) updates lag behind in translated versions, fragmenting user experience',
  'Marketing copy translation lacks cultural adaptation; literal translations cause target-market backlash',
  'Subtitles, UI strings, PDF, Word, Markdown, and JSON come in many formats; switching tools manually is painful',
  'Translation quality depends on a few senior translators, capacity is limited and turnover risk is high',
]

const capabilities = [
  {
    title: '50+ language document translation',
    desc: 'Support 50+ mainstream languages (Chinese, English, Japanese, Korean, French, German, Spanish, Russian, Arabic, Portuguese, Italian, Traditional/Simplified); batch-translate Word, PDF, Markdown, JSON, and CSV with 99% term consistency.',
  },
  {
    title: 'Localization workflow',
    desc: 'Integrate Git, CMS, Confluence, and Notion; source changes auto-trigger translation and humans only final-review critical content.',
  },
  {
    title: 'Glossary management',
    desc: 'Multi-language glossary enforces term consistency; brand, product, and technical terms have 0 mistranslation; TM is reusable across projects.',
  },
  {
    title: 'Smart translation review',
    desc: 'Configure term consistency, number/date/unit format, and sensitive-word rules; Agent auto-flags suspicious translations and reduces human review by 75%.',
  },
  {
    title: 'Cultural adaptation',
    desc: 'Adjust to target-market culture (Japanese keigo levels, Arabic RTL, Latin American vs Castilian Spanish) to avoid cultural offense and raise localization quality.',
  },
  {
    title: 'Subtitle translation',
    desc: 'Parse and translate SRT/VTT subtitle files; timeline auto-aligned and multilingual subtitle exports; subtitle translation speed 8x.',
  },
]

const cases = [
  {
    title: 'Going-global SaaS: localization cost -70%',
    desc: 'A Chinese SaaS company entering 12 countries (US, JP, KR, DE, FR, ES, RU, AR, etc.) cut annual localization cost from CNY 2.4M to CNY 720K, and translation update cycle from 2 weeks to 2 days.',
  },
  {
    title: 'Cross-border e-commerce: 6x faster multi-language listing',
    desc: 'A cross-border e-commerce platform batch-translated 10-language product info (title, detail, specs) with the AI translation agent; new product launch time fell from 1.5 days to 6 hours and GMV rose 38%.',
  },
  {
    title: 'Online education: 1-day subtitle localization across 8 languages',
    desc: 'An online education platform localized 1000+ course subtitles into 8 languages (JP, KR, EN, ES, PT, RU, AR, FR); cycle dropped from 30 days to 1 day and overseas paid conversion rose 52%.',
  },
]

const toolchain = [
  {
    name: 'Next.js 16 + React 19',
    purpose: 'Web workbench for translation and glossary management',
  },
  {
    name: 'Fastify 5 + Drizzle ORM',
    purpose: 'API for translation memory and project version management',
  },
  {
    name: 'FastAPI + LangGraph + LiteLLM',
    purpose: 'Multi-language translation + cultural adaptation + review engine',
  },
  { name: 'MCP tool protocol', purpose: 'Adapters for Git, CMS, Confluence, Notion, and Figma' },
  { name: 'Tauri 2 desktop', purpose: 'Local document translation and offline glossary' },
  { name: 'WXT browser extension', purpose: 'One-click webpage translation and term highlighting' },
  { name: 'Taro 4 mini-program', purpose: 'Mobile photo-translation' },
  { name: 'CLI command line', purpose: 'Batch document translation and CI/CD integration' },
]

const metrics = [
  { value: '50+', label: 'Supported languages' },
  { value: '6x', label: 'Translation speed' },
  { value: '70%', label: 'Cost reduction' },
  { value: '30min', label: 'Onboarding time' },
]

export default function AiTranslationPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={Languages}
      heroBadge="Multilingual Translation"
      title="AI Multilingual Translation: 50+ languages, 70% cost reduction"
      subtitle="Built on the IHUI AI full-stack AI operating system, 8-endpoint distribution, Apache 2.0 open source, on-premise support; glossary plus cultural adaptation ensures translation quality."
      metrics={metrics}
      problemTitle="Localization challenges for going-global teams"
      problems={problems}
      capabilitiesTitle="Six core capabilities"
      capabilities={capabilities}
      casesTitle="Customer success stories"
      cases={cases}
      toolchainTitle="Tech stack and toolchain"
      toolchainDescription="Built on the IHUI AI full-stack AI operating system with one codebase across 8 endpoints; all core components are open source, deeply integrated with Git, CMS, Confluence, and Notion."
      toolchain={toolchain}
      ctaTitle="Start building your AI multilingual translation assistant"
      ctaDescription="Sign up and get 1000 credits, fork the translation scenario template, and try multi-language batch translation in 30 minutes."
      ctaPrimaryLabel="Free signup"
      ctaSecondaryLabel="View other use cases"
      contacts={[
        { icon: MessageSquare, label: "Translation consult 8801" },
        { icon: GraduationCap, label: "Glossary training 8805" },
        { icon: Palette, label: "On-premise deploy 8806" },
        { icon: Globe, label: "Language extension 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
