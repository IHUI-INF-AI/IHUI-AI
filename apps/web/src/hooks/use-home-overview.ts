// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/content'

/**
 * 官网首页实时数据概览(2026-12-20 立)。
 * 模型数 / API 端点数 / 智能体数均由后端实时计算,60 秒自动刷新 + 切回窗口立即刷新,
 * 首页各分页不再显示写死的旧数字。
 */
export interface HomeOverviewStats {
  /** 网关公开上架去重后的模型数（接入目录） */
  models: number
  /** 实测通过且运行在正常通道上的对话模型数 */
  availableModels?: number
  /** 对外开放的开发者 API 操作数（/v1、/v1beta 真实注册路由） */
  apis: number
  /** 已发布的智能体数量 */
  agents: number
  /** 核心通道健康汇总 */
  status?: 'operational' | 'degraded' | 'maintenance'
  operationalChannels?: number
  totalChannels?: number
  updatedAt: string
}

const HOME_OVERVIEW_QUERY_KEY = ['home-overview'] as const
// 首页统计数字变化很慢：由 60 秒放宽到 5 分钟，切回窗口仍按 staleTime 自动刷新，
// 长期驻留首页不再每分钟重复拉取概览。
const REFETCH_INTERVAL_MS = 5 * 60 * 1000

export function useHomeOverview(): HomeOverviewStats | null {
  const { data } = useQuery<HomeOverviewStats>({
    queryKey: HOME_OVERVIEW_QUERY_KEY,
    queryFn: async () => {
      const payload = await api<{ stats: HomeOverviewStats }>('/api/home/overview')
      return payload.stats
    },
    staleTime: REFETCH_INTERVAL_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })
  return data ?? null
}

/** 统计值未就绪或为 0 时返回占位符,避免首页闪出旧数字或 0 */
export function overviewValue(value: number | undefined): number | string {
  return typeof value === 'number' && value > 0 ? value : '…'
}
