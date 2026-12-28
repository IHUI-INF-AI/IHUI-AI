// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { apiOrThrow } from '@/lib/api'
import type {
  CommunityAnswer,
  CommunityAsk,
  CommunityCircle,
  CommunityComment,
  CommunityPost,
  Paged,
} from './types'

export const COMMUNITY_PAGE_SIZE = 10
export const CIRCLE_GRID_PAGE_SIZE = 12

/** 拼接查询串：空值不下发，避免服务端把 `search=` 当成显式过滤。 */
function communityQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue
    sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export function fetchCircles(params: { page?: number; pageSize?: number; search?: string } = {}) {
  return apiOrThrow<Paged<CommunityCircle>>(
    `/api/circles${communityQuery({
      page: params.page ?? 1,
      pageSize: params.pageSize ?? CIRCLE_GRID_PAGE_SIZE,
      search: params.search?.trim(),
    })}`,
  )
}

export function fetchCircle(id: string) {
  return apiOrThrow<{ circle: CommunityCircle }>(`/api/circles/${encodeURIComponent(id)}`)
}

export function fetchCirclePosts(
  id: string,
  params: { page?: number; pageSize?: number } = {},
) {
  return apiOrThrow<Paged<CommunityPost>>(
    `/api/circles/${encodeURIComponent(id)}/posts${communityQuery({
      page: params.page ?? 1,
      pageSize: params.pageSize ?? COMMUNITY_PAGE_SIZE,
    })}`,
  )
}

export function fetchPost(id: string) {
  return apiOrThrow<{ post: CommunityPost; liked?: boolean }>(
    `/api/circles/posts/${encodeURIComponent(id)}`,
  )
}

export function fetchPostComments(
  postId: string,
  params: { page?: number; pageSize?: number } = {},
) {
  return apiOrThrow<Paged<CommunityComment>>(
    `/api/circles/dynamic/comments${communityQuery({
      dynamicId: postId,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    })}`,
  )
}

export function fetchAsk(id: string) {
  return apiOrThrow<{ ask: CommunityAsk }>(`/api/asks/${encodeURIComponent(id)}`)
}

export function fetchAskAnswers(
  id: string,
  params: { page?: number; pageSize?: number } = {},
) {
  return apiOrThrow<Paged<CommunityAnswer>>(
    `/api/asks/${encodeURIComponent(id)}/answers${communityQuery({
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    })}`,
  )
}