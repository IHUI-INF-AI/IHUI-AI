// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 社区板块（首页 / 广场 / 问答 / 圈子）Web 原生页共用类型。 */

export interface Paged<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

export interface CommunityCircle {
  id: string
  name: string
  slug?: string | null
  description?: string | null
  coverImage?: string | null
  memberCount: number
  postCount: number
  isJoined?: boolean
  createdAt?: string
  updatedAt?: string
}

export interface CommunityPost {
  id: string
  circleId: string
  userId?: string
  title: string
  content?: string | null
  images?: string[] | string | null
  viewCount?: number
  likeCount?: number
  replyCount: number
  isPinned?: boolean
  status?: number
  createdAt: string
  authorName?: string | null
}

export interface CommunityComment {
  id: string
  userId?: string
  nickname?: string | null
  avatar?: string | null
  content: string
  createdAt: string
  likes?: number
}

export interface CommunityAsk {
  id: string
  userId?: string
  title: string
  content?: string | null
  tags?: string[] | null
  answerCount: number
  viewCount: number
  isResolved: boolean
  authorName?: string | null
  createdAt: string
}

export interface CommunityAnswer {
  id: string
  userId?: string
  content: string
  authorName?: string | null
  isAccepted: boolean
  createdAt: string
}