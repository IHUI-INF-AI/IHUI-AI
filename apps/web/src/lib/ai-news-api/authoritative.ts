// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { AiWorldAuthoritativeLeaderboard } from '@ihui/types'
import fallback from '@/data/authoritative-leaderboard.json'
import { safeApi } from './http'

/** 服务端读取最新九源权威榜快照；接口不可用时回落构建期内置底稿。 */
export async function fetchAuthoritativeLeaderboard(): Promise<AiWorldAuthoritativeLeaderboard> {
  const live = await safeApi<AiWorldAuthoritativeLeaderboard>(
    '/api/ai-world/authoritative-leaderboard',
  )
  if (live && Array.isArray(live.overallAll) && live.overallAll.length > 0) return live
  return fallback as unknown as AiWorldAuthoritativeLeaderboard
}
