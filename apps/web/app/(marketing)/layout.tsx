// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { Metadata } from 'next'
import { readPreferredLocale, type LocaleKey } from '@/lib/localized-meta'

// 营销首页窄子集字体(2026-11-03 FEO 落地):@font-face('HarmonyOS Sans SC Home')+
// .font-scope-marketing 作用域类。只在本路由组生效,后台/用户路由仍用 globals.css 的全量子集。
import './marketing-fonts.css'

/**
 * Marketing 路由组布局
 *
 * - Server Component(含 metadata export)
 * - Sidebar + AISidePanel 由根 layout.tsx 的 GlobalShell 全局提供(全站统一导航)
 * - 与 (main) 路由组 MainShell 同款 wrapper + 卡片双层结构:
 *     wrapper: pb-2 pl-2 pr-2    ← 给卡片跟 work-area 四边各 8px 呼吸空
 *     card:    rounded-xl bg-shell-panel overflow-hidden
 *   2026-07-31 第十六次微调(用户反馈"内容展示区左侧贴屏边 / 右侧有间距,应该统一"):
 *   之前单层 div 既是 wrapper 又是卡片(卡片全宽,pl-2/pr-2 只是卡片内部 padding,
 *   卡片本身仍贴屏),现在拆成 wrapper + 卡片双层,卡片本身有 8px 边距跟 work-area 隔开,
 *   移动端 sidebar 隐藏时卡片左右都有 8px 呼吸空(跟桌面端 sidebar 130px 右侧的视觉一致)。
 * - 已移除 MarketingHeader(2026-07-20):sidebar 已含全部 6 个路由
 *   (enterprise/learn/agents/news/ai-world/dashboard)+ 登录入口 + 品牌 logo,
 *   MarketingHeader 是纯冗余,违反"左侧侧边栏统一导航"项目设定
 * - SiteFooter 由各子页面自行渲染(首页放在 main 滚动流末尾,作为最后一个 snap section,
 *   跟随 main 滚动可见,避免 layout 中悬浮不可达)
 *
 * 路由组 (marketing) 不影响 URL 路径:
 *   /(marketing)/page.tsx          → /
 *
 * 结构(填充在 GlobalShell 内容槽内):
 *   div pb-2 pl-2 pr-2              ← wrapper(给卡片 8px 边距)
 *     div rounded-xl bg-shell-panel overflow-hidden
 *       children                    (首页 main 用 height: calc(100vh - 58px) 独立滚动,
 *                                    SiteFooter 在 main 内部末尾,跟随 main 滚动可见)
 *   /div
 *
 * 高度策略:
 * - wrapper flex-1 min-h-0:在 GlobalShell 内容槽(flex 容器)中正确填充
 * - card flex-1 min-h-0:在 wrapper 中填充(扣除 pb-2 后的剩余高度)
 * - overflow-hidden:裁剪子元素溢出 + 保持圆角不被覆盖
 * - pb-2 pl-2 pr-2:跟 MainShell 完全一致(顶部间距由 GlobalTopBar 的 pt-2+h-9+pb-1.5=50px 提供,
 *   底部 8px + 左侧 8px + 右侧 8px 用 wrapper padding),确保 WebWorkPanel 的 mt-[50px] 在所有路由组都对齐
 *   工作区卡片顶部
 */
const MARKETING_TITLES: Record<LocaleKey, string> = {
  zh: '智汇 AI 社区 — 8 端全覆盖 · 100+ LLM · 自研 CLI · 省 ¥18 万/年',
  'zh-TW': '智匯 AI 社群 — 8 端全覆蓋 · 100+ LLM · 自研 CLI · 省 ¥18 萬/年',
  en: 'IHUI AI Community — 8 Platforms · 100+ LLMs · In-House CLI · Save ¥180K/Year',
  ja: 'IHUI AI コミュニティ — 8 プラットフォーム · 100+ LLM · 自社 CLI · 年間 ¥18 万節約',
  ko: 'IHUI AI 커뮤니티 — 8개 플랫폼 · 100+ LLM · 자체 CLI · 연 ¥18만 절감',
}

const MARKETING_DESCRIPTIONS: Record<LocaleKey, string> = {
  zh: '8 端全覆盖(Web/桌面/移动/小程序/CLI/扩展/API/AI-Service)企业级 AI 平台,覆盖范围较广。100+ LLM 大模型一个 API Key 全访问(国际 30+/国产 15+/云 40+),LangGraph+MCP+A2A 三栈合一,11 MCP 工具+5 A2A 端点+6 ACP 扩展,17 项 pre-commit 守门+122+ migrations 工业级严谨。5 大决策者场景(降本/提效/学习/创新/决策)· 8 项可量化 ROI(省 ¥18-30 万/年 · 10× 加速 · 60% 降本 · 99.9% SLA)· 8 行竞品对比多维度可对齐统一规范。免费版每天 100 点,创作者版 ¥69/月起(体验月 ¥19.9),专业版 ¥199/月起,企业版支持私有化与按范围报价。',
  'zh-TW':
    '8 端全覆蓋(Web/桌面/行動/小程式/CLI/擴充/API/AI-Service)企業級 AI 平台。100+ LLM 大模型一個 API Key 全存取(國際 30+/國產 15+/雲 40+),LangGraph+MCP+A2A 三棧合一,11 MCP 工具+5 A2A 端點+6 ACP 擴充。5 大決策者場景(降本/提效/學習/創新/決策)· 8 項可量化 ROI(省 ¥18-30 萬/年 · 10× 加速 · 60% 降本 · 99.9% SLA)。免費版每天 100 點,創作者版 ¥69/月起(體驗月 ¥19.9),專業版 ¥199/月起,企業版支持私有化與按範圍報價。',
  en: 'Enterprise AI platform across 8 platforms (Web, Desktop, Mobile, Mini Program, CLI, Extension, API, AI-Service). 100+ LLMs through one API key, LangGraph + MCP + A2A in one stack, 11 MCP tools, 5 A2A endpoints and 6 ACP extensions. Five decision-maker scenarios and eight quantifiable ROI levers — save ¥180K-300K per year, 10x speed-up, 60% cost reduction, 99.9% SLA.',
  ja: '8 プラットフォーム(Web/デスクトップ/モバイル/ミニプログラム/CLI/拡張/API/AI-Service)対応のエンタープライズ AI プラットフォーム。100+ LLM を 1 つの API キーで利用、LangGraph + MCP + A2A の三段構成、11 の MCP ツールと 5 の A2A エンドポイント。5 つの意思決定シーンと 8 つの定量 ROI(年間 ¥18-30 万の削減、10 倍高速化、60% コスト削減、99.9% SLA)。',
  ko: '8개 플랫폼(Web/데스크톱/모바일/미니프로그램/CLI/확장/API/AI-Service)을 지원하는 엔터프라이즈 AI 플랫폼. 하나의 API 키로 100+ LLM 사용, LangGraph + MCP + A2A 통합, 11개 MCP 도구와 5개 A2A 엔드포인트. 5대 의사결정 시나리오와 8가지 정량 ROI(연 ¥18-30만 절감, 10배 가속, 60% 비용 절감, 99.9% SLA).',
}

const OG_LOCALES: Record<LocaleKey, string> = {
  zh: 'zh_CN',
  'zh-TW': 'zh_TW',
  en: 'en_US',
  ja: 'ja_JP',
  ko: 'ko_KR',
}

/**
 * 2026-12-11 第二批:首页(/ 由本路由组承载)原静态中文 title 在切到英文/日文/韩文后
 * 仍是中文,改为按 locale cookie 输出;品牌模板后缀随语言切换。
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await readPreferredLocale()
  const title = MARKETING_TITLES[locale] ?? MARKETING_TITLES.zh
  const description = MARKETING_DESCRIPTIONS[locale] ?? MARKETING_DESCRIPTIONS.zh
  const brand = locale === 'zh' || locale === 'zh-TW' ? '智汇 AI' : 'IHUI AI'
  return {
    // 2026-12-11：用 absolute 锁死最终标题。此前的 default+template 会被根 layout
    // 的 template 再套一层，实测输出成 "…| IHUI AI | IHUI AI" 双后缀。
    title: { absolute: title },
    description,
    keywords: [
      'AI 平台',
      '8 端全覆盖',
      '100+ LLM',
      'LangGraph',
      'MCP',
      'A2A',
      'ACP Server',
      '自研 CLI',
      'Claude Code 替代',
      'Cursor 替代',
      'ChatGPT 替代',
      '企业 AI',
      '决策者社群',
      'AI 文化落地',
      '人机协同',
      'Qwen',
      'DeepSeek',
      'GLM',
      'Llama',
      'AI 降本',
      'AI 提效',
      'ROI',
      'AI 教育',
      'AI 培训',
      'AI 课程',
      'AI 直播',
      '企业 AI 平台',
      '决策者 AI 顾问',
      '18 席决策者',
      'AI 工作流',
      '智能体',
    ],
    openGraph: {
      type: 'website',
      locale: OG_LOCALES[locale] ?? 'zh_CN',
      siteName: brand,
      title,
      description,
    },
  }
}

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    // 2026-07-31 第十六次微调(用户反馈"内容展示区左侧贴屏边 / 右侧有间距,应该统一"):
    // 拆成 wrapper + 卡片双层,跟 MainShell 完全对齐:
    // - wrapper: pb-2 pl-[var(--topbar-content-left)] pr-2  ← 左侧对齐顶栏搜索按钮,右侧底部 8px 边距
    // - card:    rounded-xl bg-shell-panel overflow-hidden  ← 卡片视觉
    // 移动端 sidebar 隐藏 → wrapper 占满 work-area → 卡片有正确左侧偏移(=mobileMenu宽度)+右侧 8px 呼吸空
    // 桌面端 sidebar 130px → wrapper 在 sidebar 右侧 → 卡片左侧对齐搜索按钮(pl=0)+右侧 8px 呼吸空
    //
    // ⚠️ 2026-08-01 修复:pl-2 硬编码 8px → pl-[var(--topbar-content-left)] 与 MainShell 对齐,
    // 消除 8px 错位。与 MainShell 统一:
    // - 桌面端(≥1024px):--topbar-content-left=0px,无左侧 padding
    // - 移动端(<1024px):--topbar-content-left=46px(动态测量),对齐搜索按钮
    // - pl-2 去掉:MainShell wrapper 也没有单独的 pl-2
    // 2026-08-12 回退:pb-0 → pb-2(用户反馈"工作展示区不应贴屏底,应保留 8px 呼吸空";
    // 上一版改 pb-0 是为了强行让 footer 贴屏底,破坏了卡片底部 8px 呼吸空。
    // 正确策略:让 footer 在 page-7 内部自然紧跟内容,外层 8px padding 保留视觉舒适度)
    <div className="font-scope-marketing flex min-h-0 flex-1 flex-col pb-2 pl-[var(--topbar-content-left)] pr-2">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-shell-panel">
        {children}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
