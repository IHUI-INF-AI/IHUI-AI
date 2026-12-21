// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-leaderboard-endpoints-20261221

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'

export interface ModelLeaderboardQuery {
  category?: string
  subcategory?: string
  limit?: number
}

/** 模型榜列表（GET /api/model-leaderboard）；消费方经共享 Hook 归一后渲染。 */
export function getModelLeaderboard(query: ModelLeaderboardQuery = {}): Promise<ApiResult<unknown>> {
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.subcategory) params.set('subcategory', query.subcategory)
  if (typeof query.limit === 'number') params.set('limit', String(query.limit))
  const suffix = params.toString()
  return fetchApi<unknown>(`/model-leaderboard${suffix ? `?${suffix}` : ''}`)
}

/** 九源全球权威模型榜最新快照（GET /api/ai-world/authoritative-leaderboard）。 */
export function getAuthoritativeLeaderboard(): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>('/ai-world/authoritative-leaderboard')
}