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
      '@id': 'https://www.aizhs.top/en/use-cases/ai-research#webpage',
      url: 'https://www.aizhs.top/en/use-cases/ai-research',
      name: 'AI Academic Research Assistant Agent Use Case — IHUI AI',
      description:
        'AI academic research assistant built on IHUI AI full-stack AI operating system: paper retrieval/review, PDF parsing, citation management, research trend analysis, cross-discipline knowledge graph. 30-minute onboarding, 8-endpoint distribution.',
      inLanguage: ['en', 'zh-CN', 'zh-TW', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-research#breadcrumb',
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
          name: 'AI Research',
          item: 'https://www.aizhs.top/en/use-cases/ai-research',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-research#howto',
      name: '30-Minute Setup of an AI Academic Research Assistant',
      description:
        'Six-step workflow to build an AI academic research assistant on IHUI AI: connect databases, upload literature, configure citation styles, train review generation, build knowledge graph, output trend reports. 8x faster literature research.',
      inLanguage: ['en', 'zh-CN', 'zh-TW', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        {
          '@type': 'HowToSupply',
          name: 'Research keywords / prior PDF literature / citation style (APA/MLA/Chicago)',
        },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI Literature Retrieval Engine' },
        { '@type': 'HowToTool', name: 'IHUI AI PDF Parsing Module' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Connect academic databases',
          text: 'Integrate 30+ databases such as arXiv, PubMed, IEEE, CNKI, and Wanfang, with daily ingestion of newly published papers.',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Upload PDF literature',
          text: 'Batch-upload prior PDF papers; AI extracts title, authors, abstract, and references to build a local library.',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Configure citation styles',
          text: 'Choose from APA, MLA, Chicago, GB/T 7714, IEEE, and Vancouver; references are generated to journal specifications.',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: 'Train review model',
          text: 'Agent learns the team prior review-writing style and produces structured literature reviews with minimal editing.',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: 'Build knowledge graph',
          text: 'Extract entities (authors, institutions, methods, datasets) and relationships; visualize cross-discipline exploration.',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: 'Output trend reports',
          text: 'Time-series and topic models surface research hotspots, emerging methods, and potential collaborators weekly.',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI Academic Research Assistant — Paper Retrieval / Review / Citation | IHUI AI',
  description:
    'Build an AI academic research assistant on IHUI AI: paper retrieval + PDF parsing + citation management + review generation + knowledge graph + trend analysis. 30-minute onboarding, 8-endpoint distribution, Apache 2.0 open source.',
  alternates: { canonical: '/en/use-cases/ai-research' },
  openGraph: {
    title: 'AI Academic Research Assistant — IHUI AI',
    description:
      'Literature retrieval + review generation + knowledge graph, 30-minute onboarding.',
    url: 'https://www.aizhs.top/en/use-cases/ai-research',
    type: 'article',
  },
}

const problems = [
  'Cross-database searches across arXiv, PubMed, CNKI, Wanfang, and Google Scholar take time; new researchers need 2-3 months to map core literature in a field',
  'PDF papers pile up; reading 100 papers manually takes 40 hours on average, making information extraction highly inefficient',
  'Manual reference formatting in APA, MLA, Chicago, GB/T 7714 is error-prone and damages submission quality',
  'Literature reviews depend on individual experience; cross-discipline links are hard to surface, limiting innovation discovery',
  'Research hotspots change quickly; weekly or monthly manual tracking lags and causes missed collaboration opportunities',
  'Each research-group member maintains their own literature library; knowledge assets do not accumulate or get reused across the team',
]

const capabilities = [
  {
    title: '30+ Database cross-search',
    desc: 'Integrate arXiv, PubMed, IEEE, CNKI, Wanfang, Springer, and Elsevier in one search entry; new papers are ingested daily.',
  },
  {
    title: 'Smart PDF parsing',
    desc: 'Batch-parse PDFs to extract title, authors, abstract, figures, formulas, and references. 100-paper parsing time drops from 40 hours to 20 minutes.',
  },
  {
    title: 'Auto citation style generation',
    desc: 'Support 20+ citation styles including APA, MLA, Chicago, GB/T 7714, and IEEE Vancouver; references are formatted to journal requirements.',
  },
  {
    title: 'Literature review generation',
    desc: 'Agent learns the team review-writing style and produces structured reviews; cycle drops from 2 weeks to 2 days.',
  },
  {
    title: 'Cross-discipline knowledge graph',
    desc: 'Extract entities (authors, institutions, methods, datasets) and relationships; visualize the graph and discover potential collaborators.',
  },
  {
    title: 'Research trend analysis',
    desc: 'Time-series and topic models track research hotspots, emerging methods, and highly-cited papers; weekly trend reports support topic selection.',
  },
]

const cases = [
  {
    title: 'University lab: PhD research cycle from 2 months to 1 week',
    desc: 'A 985-university computer science lab onboarded 12 PhD students to the AI research assistant. Literature reading efficiency rose 8x, average review writing time dropped from 14 days to 2.5 days, and SCI publications increased 35% year-over-year.',
  },
  {
    title: 'Research institute: 60% shorter cross-discipline project cycle',
    desc: 'A Chinese research institute used the knowledge graph in the AI research assistant to surface intersections between bioinformatics and materials science, helping launch 8 cross-discipline projects; average project cycle dropped from 6 months to 2.4 months.',
  },
  {
    title: 'Enterprise R&D: automated technical intelligence weekly report',
    desc: 'An AI foundation-model company uses the AI research assistant to monitor new papers across 30+ top conferences (NeurIPS, ICML, CVPR, ACL); a weekly intelligence report is auto-generated every Monday, accelerating the R&D team response to frontier research by 5x.',
  },
]

const toolchain = [
  {
    name: 'Next.js 16 + React 19',
    purpose: 'Web workbench for literature retrieval, reading, and writing',
  },
  {
    name: 'Fastify 5 + Drizzle ORM',
    purpose: 'API for literature metadata management and access control',
  },
  {
    name: 'FastAPI + LangGraph + LiteLLM',
    purpose: 'PDF parsing + review generation + knowledge graph extraction',
  },
  { name: 'MCP tool protocol', purpose: 'Adapters for arXiv, PubMed, CNKI, Wanfang data sources' },
  { name: 'Tauri 2 desktop', purpose: 'Offline literature library and local PDF annotation' },
  {
    name: 'WXT browser extension',
    purpose: 'One-click import of papers from Google Scholar and PubMed',
  },
  { name: 'Taro 4 mini-program', purpose: 'Mobile fast-reading and quick notes' },
  { name: 'CLI command line', purpose: 'Batch literature management and BibTeX export' },
]

const metrics = [
  { value: '30+', label: 'Academic databases' },
  { value: '8x', label: 'Literature research speed' },
  { value: '20+', label: 'Citation styles' },
  { value: '30min', label: 'Onboarding time' },
]

export default function AiResearchPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={BookOpen}
      heroBadge="Academic Research"
      title="AI Academic Research Assistant: 8x faster literature research"
      subtitle="Built on the IHUI AI full-stack AI operating system, distributed across 8 endpoints (Web, desktop, mini-program, browser extension, RN, CLI, API, AI-Service), Apache 2.0 open source, with on-premise deployment support."
      metrics={metrics}
      problemTitle="Real pain points of researchers"
      problems={problems}
      capabilitiesTitle="Six core capabilities"
      capabilities={capabilities}
      casesTitle="Customer success stories"
      cases={cases}
      toolchainTitle="Tech stack and toolchain"
      toolchainDescription="Built on the IHUI AI full-stack AI operating system with one codebase across 8 endpoints; all core components are open source."
      toolchain={toolchain}
      ctaTitle="Start building your AI academic research assistant"
      ctaDescription="Sign up and get 1000 credits, fork the academic research scenario template, and try it in 30 minutes."
      ctaPrimaryLabel="Free signup"
      ctaSecondaryLabel="View other use cases"
      contacts={[
        { icon: MessageSquare, label: "Consult port 8801" },
        { icon: GraduationCap, label: "Teaching edition 8802" },
        { icon: Palette, label: "Lab deployment 8803" },
        { icon: Globe, label: "Mirror acceleration 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
