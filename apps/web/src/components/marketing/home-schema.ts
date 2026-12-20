// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Server-Driven UI schema for marketing/home sections (P3-4.3).
 *
 * 把 HomeSections 的硬编码 7-section 改为 JSON schema 驱动:
 * - section 顺序/显隐可通过配置(后端 system_configs)调整,无需改代码
 * - admin 可编辑 schema,前端渲染时加载后端 schema(fallback 默认)
 * - 局部增强:只改造 HomeSections,不作整体架构
 *
 * 组件注册表在 SchemaDrivenSections.tsx,schema 只描述"渲染哪个组件 + 是否启用"。
 * section 内部布局由组件自己封装,schema 不控制子元素(避免过度设计)。
 */

/** 可渲染的 section 组件类型(注册表 key) */
export type SectionComponentType =
  | 'hero' // Page 1: TypewriterHero + 4 信任徽章 + 能力速览 + Marquee + GithubStarBanner
  | 'capabilityAtlas' // 能力全景:10 大领域 96 项能力(可搜索/可筛选/直达功能页)
  | 'personas' // 按身份选场景:6 类人群高频入口
  | 'featureGrid' // (v1 兼容) 6 个 Bento 数字卡片
  | 'scenarios' // (v1 兼容) 3 个场景卡
  | 'roi' // 量化 ROI
  | 'comparison' // 平台能力对比
  | 'pricing' // 定价 + 实时数据 + BrandMarquee
  | 'magazine' // 资讯 + SiteFooter(可选)

/** 单个 section 的 schema 描述 */
export interface HomeSectionSchema {
  /** 唯一标识(admin 排序/显隐用) */
  id: string
  /** 渲染哪个 section 组件 */
  component: SectionComponentType
  /** 是否渲染(false 则跳过该 section) */
  enabled: boolean
  /** 预留扩展(props 透传,当前未使用) */
  props?: Record<string, unknown>
}

/** 首页完整 schema */
export interface HomeSchema {
  /** schema 版本(向后兼容检测) */
  version: string
  /** section 列表(顺序即渲染顺序) */
  sections: HomeSectionSchema[]
}

/** 所有可用的 section 组件类型(用于 admin UI 列表 + 校验) */
export const ALL_SECTION_COMPONENTS: readonly SectionComponentType[] = [
  'hero',
  'capabilityAtlas',
  'personas',
  'featureGrid',
  'scenarios',
  'roi',
  'comparison',
  'pricing',
  'magazine',
] as const

/**
 * 默认 schema(2026-12-21 v2 首页改版)。
 * - 第 2 屏换成「能力全景」、第 3 屏换成「按身份选场景」,把平台全部实用能力一屏摊开
 * - v1 旧组件 featureGrid / scenarios 仍保留注册,仅作兼容;默认流不再引用
 * - 版本号与 safeGetHomeSchema 的版本闸联动:后端仍是旧版本(1.0.0)的配置会被忽略并回落本默认,
 *   避免线上旧配置把新首页盖回旧版
 */
export const DEFAULT_HOME_SCHEMA: HomeSchema = {
  version: '2.0.0',
  sections: [
    { id: 'page-1-hero', component: 'hero', enabled: true },
    { id: 'page-2-atlas', component: 'capabilityAtlas', enabled: true },
    { id: 'page-3-personas', component: 'personas', enabled: true },
    { id: 'page-4-roi', component: 'roi', enabled: true },
    { id: 'page-5-comparison', component: 'comparison', enabled: true },
    { id: 'page-6-pricing', component: 'pricing', enabled: true },
    { id: 'page-7-magazine', component: 'magazine', enabled: true },
  ],
}

/** 计算启用 section 数量(用于 PageIndicator total) */
export function getEnabledSectionCount(schema: HomeSchema): number {
  return schema.sections.filter((s) => s.enabled).length
}

/** 校验 schema 合法性(后端返回的 schema 可能损坏,前端需防御) */
export function validateHomeSchema(schema: unknown): schema is HomeSchema {
  if (typeof schema !== 'object' || schema === null) return false
  const s = schema as Record<string, unknown>
  if (typeof s.version !== 'string') return false
  if (!Array.isArray(s.sections)) return false
  return s.sections.every((sec) => {
    if (typeof sec !== 'object' || sec === null) return false
    const r = sec as Record<string, unknown>
    return (
      typeof r.id === 'string' &&
      typeof r.component === 'string' &&
      (ALL_SECTION_COMPONENTS as readonly string[]).includes(r.component) &&
      typeof r.enabled === 'boolean'
    )
  })
}

/**
 * 安全获取 schema:校验失败或版本号不是当前版本则 fallback 默认。
 * 版本闸(2026-12-21 首页 v2):后端 system_configs 里可能还存着 v1(1.0.0, 老 7 屏)的配置,
 * 若直接采用会把新首页盖回旧版;所以只接受与 DEFAULT_HOME_SCHEMA 同版本的配置。
 */
export function safeGetHomeSchema(schema: unknown): HomeSchema {
  if (!validateHomeSchema(schema)) return DEFAULT_HOME_SCHEMA
  if (schema.version !== DEFAULT_HOME_SCHEMA.version) return DEFAULT_HOME_SCHEMA
  return schema
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
