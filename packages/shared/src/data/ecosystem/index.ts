// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「生态统一入口 / 专家包」的结构单一源(2026-12-14 下沉)。
 *
 * 为什么下沉:web `/ecosystem`、`/ecosystem/expert-packs`、`/ecosystem/expert-packs/[slug]`
 * 与 App 的专家包两屏讲的是同一件事 —— 五个既有能力市场、两个按工作流串起来的专家包。
 * 此前这张表只住在 `apps/web/src/components/ecosystem/expert-packs.ts`,App 端拿不到,
 * 于是「专家包」长期只能在浏览器里看。
 *
 * 边界:本文件只描述**结构**(哪几个市场、哪几个包、包内顺序、图标语义名、两端跳转标识),
 * 不含任何一端的路由实现与图标组件;文案全走 i18n 键(ecosystem 命名空间已下沉 shared 词包)。
 */

/** 生态里的五个既有能力市场(D17 收敛对象,老 URL 一律继续可达) */
export type EcosystemMarketKey =
  'aiSkills' | 'mcpStore' | 'capabilityMarket' | 'skillsMarket' | 'connectors'

/** 市场/专家包图标语义名(共享层不引图标库,两端各做一次映射) */
export type EcosystemIconName = 'sparkles' | 'store' | 'boxes' | 'wrench' | 'library' | 'rocket'

export interface EcosystemMarket {
  key: EcosystemMarketKey
  /** web 端路由(既有页面,不改老 URL) */
  webHref: string
  /** App 端原生路由名;空串 = App 侧无对应原生屏,由平台回落浏览器 */
  rnRoute: string
  iconName: EcosystemIconName
  /**
   * 是否有「单条详情」可直达。
   * 只有**真存在详情屏**的市场才为 true —— 缺省即两侧都只渲染列表入口,
   * 不得凭空拼一个 404 地址(死链是本仓反复被抓的那类交付事故)。
   */
  hasDetail: boolean
}

export const ECOSYSTEM_MARKETS: Record<EcosystemMarketKey, EcosystemMarket> = {
  aiSkills: {
    key: 'aiSkills',
    webHref: '/ai-skills',
    rnRoute: 'AiSkill',
    iconName: 'sparkles',
    hasDetail: true,
  },
  mcpStore: {
    key: 'mcpStore',
    webHref: '/mcp-store',
    rnRoute: 'McpStore',
    iconName: 'store',
    hasDetail: false,
  },
  capabilityMarket: {
    key: 'capabilityMarket',
    webHref: '/capability-market',
    rnRoute: 'CapabilityMarket',
    iconName: 'boxes',
    hasDetail: false,
  },
  skillsMarket: {
    key: 'skillsMarket',
    webHref: '/skills/market',
    rnRoute: 'SkillMarketList',
    iconName: 'wrench',
    hasDetail: true,
  },
  connectors: {
    key: 'connectors',
    webHref: '/connectors',
    rnRoute: 'Connectors',
    iconName: 'library',
    hasDetail: true,
  },
}

/** 市场展示顺序(与 web 既有顺序逐字一致,不得按字母重排) */
export const ECOSYSTEM_MARKET_ORDER: readonly EcosystemMarketKey[] = [
  'aiSkills',
  'mcpStore',
  'capabilityMarket',
  'skillsMarket',
  'connectors',
]

/** 专家包 = 跨多个既有市场的能力组合(纯导航聚合,不新增数据实体、不新增接口) */
export interface ExpertPack {
  /** URL slug(kebab-case) */
  slug: string
  /** i18n 词表键前缀(ecosystem.bundles.<titleKey>.*) */
  titleKey: string
  iconName: EcosystemIconName
  /** 该包按顺序走通市场的路径;每一项都是既有市场 */
  members: readonly EcosystemMarketKey[]
}

export const EXPERT_PACKS: readonly ExpertPack[] = [
  {
    slug: 'content-creator',
    titleKey: 'contentCreator',
    iconName: 'rocket',
    members: ['aiSkills', 'skillsMarket', 'connectors'],
  },
  {
    slug: 'developer-extension',
    titleKey: 'developerExtension',
    iconName: 'wrench',
    members: ['mcpStore', 'capabilityMarket'],
  },
]

/** 统一入口本体(子页回链的唯一地址,不得在各页各写一份) */
export const ECOSYSTEM_HUB_HREF = '/ecosystem'

/** 专家包列表页 web 地址 */
export const EXPERT_PACKS_HREF = '/ecosystem/expert-packs'

/** 专家包详情 web 地址 */
export function expertPackHref(slug: string): string {
  return `/ecosystem/expert-packs/${encodeURIComponent(slug)}`
}

export function findExpertPack(slug: string | undefined): ExpertPack | undefined {
  if (!slug) return undefined
  return EXPERT_PACKS.find((p) => p.slug === slug)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
