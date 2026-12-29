// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { Metadata } from 'next'
import { WorkspacePortalScope } from '@ihui/ui-react'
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
 * - pb-2 pl-2 pr-2:跟 MainShell 完全一致(顶部间距由右侧工作区列容器 #work-area-portal-root 的 pt-1/pt-2
 *   + 顶栏 h-9+pb-1.5 合计 50px 提供,底部 8px + 左侧 8px + 右侧 8px 用 wrapper padding),确保 WebWorkPanel 的 mt-[50px] 在所有路由组都对齐
 *   工作区卡片顶部
 */
const MARKETING_TITLES: Record<LocaleKey, string> = {
  zh: '智汇 AI 社区 — 多端全覆盖 · 全量大模型 · 自研 CLI',
  'zh-TW': '智匯 AI 社群 — 多端全覆蓋 · 全量大模型 · 自研 CLI',
  en: 'IHUI AI Community — Multi-Platform · Full Model Catalog · In-House CLI',
  ja: 'IHUI AI コミュニティ — マルチプラットフォーム · 全モデル · 自社 CLI',
  ko: 'IHUI AI 커뮤니티 — 멀티 플랫폼 · 전체 모델 · 자체 CLI',
}

const MARKETING_DESCRIPTIONS: Record<LocaleKey, string> = {
  zh: '多端全覆盖(Web/桌面/移动/小程序/CLI/扩展/API/AI-Service)企业级 AI 平台。全量大模型一个 API Key 全访问,LangGraph+MCP+A2A 三栈合一;模型数、接口数与智能体数量由首页实时更新。免费版可体验,创作者版、专业版与企业版按需选择。',
  'zh-TW':
    '多端全覆蓋(Web/桌面/行動/小程式/CLI/擴充/API/AI-Service)企業級 AI 平台。全量大模型一個 API Key 全存取,LangGraph+MCP+A2A 三棧合一;模型數、介面數與智慧體數量由首頁即時更新。免費版可體驗,創作者版、專業版與企業版按需選擇。',
  en: 'Enterprise AI platform across web, desktop, mobile, mini program, CLI, extension, API and AI service. Access the full model catalog through one API key, with LangGraph + MCP + A2A in one stack. Live model, API and agent counts update automatically on the homepage.',
  ja: 'Web・デスクトップ・モバイル・ミニプログラム・CLI・拡張・API・AI-Service に対応するエンタープライズ AI プラットフォーム。全モデルを 1 つの API キーで利用でき、LangGraph + MCP + A2A を統合。モデル数・API 数・エージェント数はホームページで自動更新されます。',
  ko: '웹·데스크톱·모바일·미니프로그램·CLI·확장·API·AI-Service를 지원하는 엔터프라이즈 AI 플랫폼. 하나의 API 키로 전체 모델을 사용하며 LangGraph + MCP + A2A를 통합했습니다. 모델·API·에이전트 수는 홈페이지에서 자동으로 업데이트됩니다.',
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
      '多端全覆盖',
      '全量大模型',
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
      '团队协作',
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
    <WorkspacePortalScope>
      <div className="font-scope-marketing flex min-h-0 flex-1 flex-col pb-2 pl-[var(--topbar-content-left)] pr-2">
        <div
          className="workspace-container bg-shell-panel relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl [transform:translateZ(0)]"
          role="region"
          aria-label="工作区"
          data-workspace-card=""
        >
          {children}
        </div>
      </div>
    </WorkspacePortalScope>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
