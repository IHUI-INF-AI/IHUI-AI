// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { MONETIZATION_PRODUCTS } from '@ihui/shared'

/**
 * 首页在售方案单一来源(2026-12-20 从 HomePage4Pricing 抽出):
 * 定价卡与首页「体验月」提示共用同一份货架过滤结果,改价/改档只改 catalog 一处。
 */
export const HOME_PLANS = MONETIZATION_PRODUCTS.filter(
  (p) =>
    p.kind === 'subscription' &&
    p.status === 'active' &&
    p.purchaseMode === 'self_serve' &&
    p.priceCents > 0,
).sort((a, b) => a.priceCents - b.priceCents)

/** 首页最便宜的入门方案(用于「体验月 ¥xx/月」动态提示) */
export function getHomeEntryPlan() {
  return HOME_PLANS[0] ?? null
}