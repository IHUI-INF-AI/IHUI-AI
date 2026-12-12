// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { PaintBucket, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RichUseCasePage } from '../../../use-cases/RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-design#webpage',
      url: 'https://www.aizhs.top/en/use-cases/ai-design',
      name: 'AI Design Collaboration Agent Use Case — IHUI AI',
      description:
        'AI design collaboration agent built on IHUI AI full-stack AI operating system: poster/Logo concepts, UI sketch to code, brand asset management, design review, design system retrieval. 30-minute onboarding, 8-endpoint distribution.',
      inLanguage: ['en', 'zh-CN', 'zh-TW', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-design#breadcrumb',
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
          name: 'AI Design',
          item: 'https://www.aizhs.top/en/use-cases/ai-design',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/en/use-cases/ai-design#howto',
      name: '30-Minute Setup of an AI Design Collaboration Agent',
      description:
        'Six-step workflow to build an AI design collaboration agent on IHUI AI: upload brand assets, configure design system, train concept generation, enable sketch to code, set review rules, connect collaboration tools. Design cycle cut by 60%.',
      inLanguage: ['en', 'zh-CN', 'zh-TW', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        {
          '@type': 'HowToSupply',
          name: 'Brand VI manual / past design drafts / design system tokens',
        },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI Design Concept Engine' },
        { '@type': 'HowToTool', name: 'IHUI AI Sketch-to-Code Module' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Upload brand assets',
          text: 'Upload brand VI, past posters, Logos, and design system tokens; AI extracts palette, fonts, and layout.',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Configure design system',
          text: 'Import Figma tokens (color, font size, spacing, radius, shadow); future generations strictly follow the system.',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Train concept generation',
          text: 'Train on past hit posters and Logos; AI produces 3-5 creative directions aligned with brand voice.',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: 'Sketch to code',
          text: 'Upload hand-drawn UI sketches; Agent recognizes component structure and produces React + Tailwind code with 85%+ accuracy.',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: 'Set review rules',
          text: 'Configure a11y, brand consistency, and responsive rules; Agent auto-reviews designs and flags required changes.',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: 'Connect collaboration tools',
          text: 'Integrate Figma, Sketch, JiShi Design, Lanhu, and Notion; AI embeds into existing workflows.',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI Design Collaboration — Poster / Logo / Sketch-to-Code / Design System | IHUI AI',
  description:
    'Build an AI design collaboration agent on IHUI AI: poster and Logo concepts + UI sketch to code + brand asset management + design review + design system retrieval. 30-minute onboarding, 8-endpoint distribution.',
  alternates: { canonical: '/en/use-cases/ai-design' },
  openGraph: {
    title: 'AI Design Collaboration Agent — IHUI AI',
    description: 'Sketch to code + brand assets + design review, 30-minute onboarding.',
    url: 'https://www.aizhs.top/en/use-cases/ai-design',
    type: 'article',
  },
}

const problems = [
  'Poster, Logo, and landing page design requests concentrate on senior designers; juniors cannot deliver independently, capacity is limited',
  'Hand-drawn UI sketches to code require rounds of communication; one sketch to code averages 2-3 days',
  'Brand assets (Logo, font, palette, layout) are scattered across multiple cloud drives and local files; new hires need 1-2 weeks to ramp up',
  'Design reviews depend on senior designers, feedback cycles are long, and design system consistency is hard to maintain',
  'After design system (Figma tokens) updates, historical drafts are not synchronized, lowering design asset reuse',
  'Marketing campaigns often need ad-hoc design; schedule conflicts are common and urgent requests force designers to work overtime',
]

const capabilities = [
  {
    title: 'Poster / Logo concept generation',
    desc: 'Input brand keywords and target audience; AI produces 3-5 creative directions (palette, layout, font) for the designer to deepen, cutting concept time from 1 day to 1 hour.',
  },
  {
    title: 'UI sketch to code',
    desc: 'Upload hand-drawn UI sketches; Agent recognizes component structure and produces React + Tailwind code with 85%+ accuracy and team-compliant readability.',
  },
  {
    title: 'Brand asset management',
    desc: 'Unified management of Logo, font, palette, layout, and icons; new hires ramp in 5 minutes, and asset reuse climbs from 30% to 80%.',
  },
  {
    title: 'Smart design review',
    desc: 'Configure a11y, brand consistency, responsive, and contrast rules; Agent auto-reviews and flags required changes within 10 minutes.',
  },
  {
    title: 'Design system retrieval',
    desc: 'Natural-language query (e.g., "find a 12px-radius card component"); Agent returns the best matching historical component from the design system.',
  },
  {
    title: 'Collaboration tool integration',
    desc: 'Integrate Figma, Sketch, JiShi Design, Lanhu, and Notion; AI embeds into existing workflows with near-zero learning cost.',
  },
]

const cases = [
  {
    title: 'Internet company UGC: H5 cycle 7 days to 1.5 days',
    desc: 'A leading internet company used the AI design collaboration agent for UGC campaigns. After hand-drawn sketches, shippable H5 code was generated within 1 hour, total design + dev cycle dropped from 7 days to 1.5 days, labor cost down 70%.',
  },
  {
    title: 'New consumer brand: 5x VI rollout efficiency',
    desc: 'A new tea beverage brand expanded stores and needed 200+ materials (poster, takeout packaging, menu) quickly. The AI design collaboration agent produced 80% first drafts from the brand VI library; designers only fine-tuned, lifting rollout efficiency 5x.',
  },
  {
    title: 'B2B SaaS: 98% design system consistency',
    desc: 'A 30-person B2B SaaS design team adopted AI design review; design pass rate rose from 65% to 98%, front-end fidelity rose from 75% to 95%, and iteration efficiency climbed 60%.',
  },
]

const toolchain = [
  {
    name: 'Next.js 16 + React 19',
    purpose: 'Web workbench for design collaboration and design system management',
  },
  {
    name: 'Fastify 5 + Drizzle ORM',
    purpose: 'API for design asset storage and version management',
  },
  {
    name: 'FastAPI + LangGraph + LiteLLM',
    purpose: 'Sketch recognition + code generation + design review',
  },
  { name: 'MCP tool protocol', purpose: 'Adapters for Figma, Sketch, JiShi Design, and Lanhu' },
  { name: 'Tauri 2 desktop', purpose: 'Local design asset cache and offline annotation' },
  {
    name: 'WXT browser extension',
    purpose: 'One-click capture of reference material from Figma and the web',
  },
  { name: 'Taro 4 mini-program', purpose: 'Mobile design review and commenting' },
  { name: 'CLI command line', purpose: 'Batch design asset processing and export' },
]

const metrics = [
  { value: '60%', label: 'Design cycle cut' },
  { value: '85%', label: 'Sketch-to-code accuracy' },
  { value: '5x', label: 'Brand asset reuse' },
  { value: '30min', label: 'Onboarding time' },
]

export default function AiDesignPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={PaintBucket}
      heroBadge="Design Collaboration"
      title="AI Design Collaboration: sketch to code plus unified brand assets"
      subtitle="Built on the IHUI AI full-stack AI operating system, 8-endpoint distribution, Apache 2.0 open source, on-premise support, with deep Figma and JiShi Design integration."
      metrics={metrics}
      problemTitle="Collaboration pain points in design teams"
      problems={problems}
      capabilitiesTitle="Six core capabilities"
      capabilities={capabilities}
      casesTitle="Customer success stories"
      cases={cases}
      toolchainTitle="Tech stack and toolchain"
      toolchainDescription="Built on the IHUI AI full-stack AI operating system with one codebase across 8 endpoints; all core components are open source and deeply integrated with Figma and JiShi Design."
      toolchain={toolchain}
      ctaTitle="Start building your AI design collaboration assistant"
      ctaDescription="Sign up and get 1000 credits, fork the design collaboration scenario template, and try sketch-to-code in 30 minutes."
      ctaPrimaryLabel="Free signup"
      ctaSecondaryLabel="View other use cases"
      contacts={[
        { icon: MessageSquare, label: "Design consult 8801" },
        { icon: GraduationCap, label: "Design academy 8805" },
        { icon: Palette, label: "Brand custom 8806" },
        { icon: Globe, label: "Figma plugin 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
