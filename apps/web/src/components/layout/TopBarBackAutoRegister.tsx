// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useTopBarBackStore } from '@/stores/topbar-back'

/**
 * TopBarBackAutoRegister — 子页面统一返回键自动声明器(2026-09-09 立)
 *
 * 背景(用户反馈"还有页面有遗漏"):上一轮只把"页面已自行声明的返回意图"收敛到顶栏,
 * 但绝大多数详情/子页面(agents/[id]、articles/[id]、admin/** 二级页等 60+ 路由)
 * 从未声明返回意图,顶栏返回键不出现 = 统一返回键覆盖不全。
 *
 * 本组件全局挂载(GlobalShell),按路由深度自动声明:
 * - 路径深度 ≥ 2(如 /agents/123、/settings/profile)→ 声明 fallbackHref = 一级父路由
 *   (一级父路由必然存在:app/(main) 全部一级目录均有 page.tsx,已穷举核对)
 * - 一级列表页 / 首页 / 营销页 → 不声明,顶栏返回键动画收起
 * - 页面级自定义声明(useTopBarBack / <BackButton />)优先:子组件 effect 先于本组件执行
 *   (React 自底向上),已有人注册时本组件让位不覆盖;页面撤回后自然回落
 *
 * 免返回前缀(公开分享/认证/h5 壳,非"工作区子页"语义):
 * /sso、/h5、/share(含 /chat/share、/business-card/share、/news/ai-world/share)。
 * 认证路由(/login、/forgot-password、/callback、/apple、/google、/forbidden、/status)
 * 路径深度均 < 2,天然不触发;/login 在 GlobalShell 早退分支,本组件不挂载。
 *
 * en/ja/ko/zh-TW/zh-CN 语言镜像路由：剥掉 locale 前缀后再按深度判定。
 * 一级目录若只是分组、没有自己的 page.tsx（如 /domains、/edu、/messages），
 * 兜底到 FALLBACK_BY_PREFIX 里登记的真实页面，避免直接打开子页时返回 404。
 */
export const EXEMPT_PREFIXES = [
  '/sso',
  '/h5',
  '/share',
  '/chat/share',
  '/business-card/share',
  '/news/ai-world/share',
  '/m',
  '/p',
  '/s',
  '/oauth',
  '/google',
  '/apple',
  '/e2e-harness',
]

/**
 * 一级目录没有自己的 page.tsx 时，退回一个真实存在、且语义最近的上层页面。
 * 2026-12-10 修：原实现直接 `/${segs[0]}`，但 /domains、/edu、/user、/messages
 * 等一级目录只是分组，没有 index 页；直接打开这些子页时返回键会落到 404。
 * 漏登记的一级目录由 __tests__/topbar-back-auto.test.tsx 对照 UI_ROUTES 守住。
 */
export const FALLBACK_BY_PREFIX: Record<string, string> = {
  domains: '/company',
  agreement: '/',
  edu: '/domains/edu',
  'edu-ai': '/domains/edu',
  hr: '/domains/hr',
  user: '/',
  member: '/',
  legal: '/',
  certificate: '/',
  'self-media': '/domains/content',
  download: '/',
  commission: '/distribution',
  messages: '/notifications',
  'capability-apps': '/capability-market',
  skills: '/ai-skills',
  // 2026-12-18 补登记：/publish 无列表页（发布子页以历史为入口）；/wallet 主页面已并入资产中心
  publish: '/publish/history',
  wallet: '/assets',
}

/**
 * 一级路由本身没有上级目录，但语义上属于某个工具集时，显式给它一个返回落点。
 * 例：/team-memory、/team-knowledge 都是 /teams 下的工具页。
 */
export const ONE_SEGMENT_FALLBACK: Record<string, string> = {
  '/team-memory': '/teams',
  '/team-knowledge': '/teams',
}

const LOCALE_PREFIXES = ['en', 'ja', 'ko', 'zh-TW', 'zh-CN']

export function TopBarBackAutoRegister() {
  const pathname = usePathname()

  React.useEffect(() => {
    if (!pathname || pathname === '/') return
    if (EXEMPT_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return

    const segs = pathname.split('/').filter(Boolean)
    const head = segs[0]
    if (head && LOCALE_PREFIXES.includes(head)) segs.shift()
    if (segs.length === 0) return

    const exactFallback = ONE_SEGMENT_FALLBACK[`/${segs.join('/')}`]
    if (segs.length < 2 && !exactFallback) return

    // 页面级自定义声明优先(如 CloudRunsView 详情视图的 onBack),不覆盖
    if (useTopBarBackStore.getState().config) return

    const parentSeg = segs[0]
    if (!parentSeg) return
    const parent = `/${parentSeg}`
    const fallbackHref =
      exactFallback ?? ONE_SEGMENT_FALLBACK[parent] ?? FALLBACK_BY_PREFIX[parentSeg] ?? parent
    const config = { fallbackHref }
    const store = useTopBarBackStore.getState()
    store.setConfig(config)
    return () => store.clearConfig(config)
  }, [pathname])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
