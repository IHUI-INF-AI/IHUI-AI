// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:D17 生态统一入口的"专家包"注册表 —— 结构已下沉共享层,本文件只做 web 侧适配。

import { Boxes, Library, Rocket, Store, Wrench } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  ECOSYSTEM_MARKETS,
  ECOSYSTEM_MARKET_ORDER,
  EXPERT_PACKS as SHARED_EXPERT_PACKS,
  EXPERT_PACKS_HREF,
  ECOSYSTEM_HUB_HREF,
  expertPackHref,
  findExpertPack as findSharedExpertPack,
  type EcosystemIconName,
  type EcosystemMarketKey,
  type ExpertPack as SharedExpertPack,
} from '@ihui/shared/data/ecosystem'

/**
 * 2026-12-14:五个市场与两个专家包的结构整份沉到 `@ihui/shared/data/ecosystem` ——
 * App 端 `/ecosystem/expert-packs` 两屏要用同一份清单,这里不再自持第二份。
 * 本文件只保留 web 专属的两件事:**图标组件映射** 与 **详情页 href 拼接**。
 */

export type MarketKey = EcosystemMarketKey

/** iconName → lucide 组件(共享层不引图标库,映射留在各端) */
const ICON_BY_NAME: Record<EcosystemIconName, LucideIcon> = {
  sparkles: Rocket,
  store: Store,
  boxes: Boxes,
  wrench: Wrench,
  library: Library,
  rocket: Rocket,
}

interface MarketMeta {
  key: MarketKey
  /** 列表页 href(既有页面) */
  href: string
  icon: LucideIcon
  /**
   * 详情页 href 构造器。
   * 只有**真存在详情页**的市场才有值 —— 缺省即入口只渲染列表链接,
   * 不得凭空拼一个 404 地址(死链是本仓反复被抓的那类交付事故)。
   */
  detailHref?: (id: string) => string
}

export const MARKETS: Record<MarketKey, MarketMeta> = {
  aiSkills: {
    key: 'aiSkills',
    href: ECOSYSTEM_MARKETS.aiSkills.webHref,
    icon: ICON_BY_NAME[ECOSYSTEM_MARKETS.aiSkills.iconName],
    // apps/web/app/(main)/ai-skills/[id]/page.tsx 在库
    detailHref: aiSkillDetailHref,
  },
  mcpStore: {
    key: 'mcpStore',
    href: ECOSYSTEM_MARKETS.mcpStore.webHref,
    icon: ICON_BY_NAME[ECOSYSTEM_MARKETS.mcpStore.iconName],
  },
  capabilityMarket: {
    key: 'capabilityMarket',
    href: ECOSYSTEM_MARKETS.capabilityMarket.webHref,
    icon: ICON_BY_NAME[ECOSYSTEM_MARKETS.capabilityMarket.iconName],
  },
  skillsMarket: {
    key: 'skillsMarket',
    href: ECOSYSTEM_MARKETS.skillsMarket.webHref,
    icon: ICON_BY_NAME[ECOSYSTEM_MARKETS.skillsMarket.iconName],
    // 详情统一落到新 /skills/market，用 q 预筛；旧 /skills-market/[id] 已删除
    detailHref: skillDetailHref,
  },
  connectors: {
    key: 'connectors',
    href: ECOSYSTEM_MARKETS.connectors.webHref,
    icon: ICON_BY_NAME[ECOSYSTEM_MARKETS.connectors.iconName],
  },
}

export const MARKET_ORDER: MarketKey[] = [...ECOSYSTEM_MARKET_ORDER]

/** Skill 市场详情：统一落到新 `/skills/market` 并用 q 预筛，旧 `/skills-market/[id]` 已删除 */
export function skillDetailHref(name: string): string {
  return `/skills/market?q=${encodeURIComponent(name)}`
}

/** AI 技能详情页(`ai-skills/[id]` 在库,动态段是 skill id) */
export function aiSkillDetailHref(id: string): string {
  return `/ai-skills/${encodeURIComponent(id)}`
}

/**
 * 连接器授权详情:`/connectors` 是唯一的配置/同步实现,
 * 本路由只做**只读**的授权状态与文档概览 + 回链到配置页,不复制第二套编辑表单。
 */
export function connectorAuthDetailHref(key: string): string {
  return `/ecosystem/connectors/${encodeURIComponent(key)}`
}

/** 专家包(web 侧带上图标组件;结构来自共享层) */
export interface ExpertPack extends SharedExpertPack {
  icon: LucideIcon
}

export const EXPERT_PACKS: ExpertPack[] = SHARED_EXPERT_PACKS.map((p) => ({
  ...p,
  icon: ICON_BY_NAME[p.iconName],
}))

/** 统一入口本体(子页回链的唯一地址,不得在各页各写一份) */
export const ecosystemHubHref = ECOSYSTEM_HUB_HREF

export function expertPackListHref(): string {
  return EXPERT_PACKS_HREF
}

export function expertPackDetailHref(slug: string): string {
  return expertPackHref(slug)
}

export function findExpertPack(slug: string | undefined): ExpertPack | undefined {
  const found = findSharedExpertPack(slug)
  if (!found) return undefined
  return EXPERT_PACKS.find((p) => p.slug === found.slug)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
