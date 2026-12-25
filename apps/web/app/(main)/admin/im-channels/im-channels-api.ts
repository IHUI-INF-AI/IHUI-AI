// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IM 渠道管理前端 API 封装(2026-07-31 立,P0)。
 *
 * 调 @ihui/api-client 的 6 个 IM 端点函数(AGENTS.md §3 禁止端内直接 fetch)。
 * 本文件做薄包装:统一 try/catch + Error 归一化,供 useQuery / useMutation 直接消费。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { translateRuntime } from '@/i18n/fallback'
import {
  fetchImAdapters,
  fetchImMessages,
  fetchImPlatforms,
  fetchImStatus,
  sendImMessage,
  upsertImAdapter,
  type FetchImMessagesParams,
  type ImMessageHistoryPage,
  type SendImMessageInput,
  type SendImMessageResult,
} from '@ihui/api-client'
import type {
  ImAdapterConfig,
  ImAdapterUpsertInput,
  ImGatewayStatus,
  ImPlatformMeta,
} from '@ihui/types'

const rt = (key: string): string => translateRuntime('admin.imChannelsApiErrors', key)

async function call<T>(fn: () => Promise<T>, fallbackMsg: string): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    const msg = toFriendlyOr(err, fallbackMsg)
    throw new Error(msg)
  }
}

export const imChannelsApi = {
  /** 获取 16 平台元数据 */
  fetchPlatforms: (): Promise<ImPlatformMeta[]> => call(fetchImPlatforms, rt('fetchPlatformsFailed')),

  /** 获取已配置的适配器列表 */
  fetchAdapters: (): Promise<ImAdapterConfig[]> => call(fetchImAdapters, rt('fetchAdaptersFailed')),

  /** upsert 适配器配置 */
  upsertAdapter: (input: ImAdapterUpsertInput): Promise<ImAdapterConfig> =>
    call(() => upsertImAdapter(input), rt('upsertAdapterFailed')),

  /** 获取 16 平台连接状态 */
  fetchStatus: (): Promise<ImGatewayStatus[]> => call(fetchImStatus, rt('fetchStatusFailed')),

  /** 查询消息历史(分页) */
  fetchMessages: (params?: FetchImMessagesParams): Promise<ImMessageHistoryPage> =>
    call(() => fetchImMessages(params), rt('fetchMessagesFailed')),

  /** 发送出站测试消息 */
  sendMessage: (input: SendImMessageInput): Promise<SendImMessageResult> =>
    call(() => sendImMessage(input), rt('sendMessageFailed')),
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠