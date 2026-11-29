// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Agent 平台 API — mobile-rn 端。已下沉到 @ihui/api-client,本文件仅 re-export + 保留 AsyncStorage 持久化。 */
import { AGENT_DEFAULT_BASE_URL, AGENT_DEFAULT_TIMEOUT, createAgentClient } from '@ihui/api-client'
import { AGENT_CONFIG_STORAGE_KEY } from '@ihui/shared/constants'
import type { AgentConfig } from '@ihui/types'
import { createAsyncStorageTransport } from '../stores/storage-adapter'

// 旧下划线 key(迁移前),向后兼容一次后删除
const LEGACY_STORAGE_KEY = 'agent_config_v1'

// 单例 transport(零运行时开销,AsyncStorage 静态绑定)
const transport = createAsyncStorageTransport()

// ===== 共享层 re-export(类型 + 常量 + 错误类 + 工厂) =====
export {
  AGENT_DEFAULT_BASE_URL,
  AGENT_DEFAULT_TIMEOUT,
  AgentApiError,
  createAgentClient,
} from '@ihui/api-client'
export type { AgentClient } from '@ihui/api-client'
export type {
  AgentConfig,
  AgentChatMessage,
  AgentCreateChatOptions,
  AgentUsage,
  AgentChatCreated,
  AgentChatStatus,
  AgentChatMessageItem,
  AgentWorkflowRunResult,
  AgentStreamChatHandlers,
} from '@ihui/types'

// 旧名称别名(向后兼容)
export type { AgentChatMessage as ChatMessage } from '@ihui/types'
export type { AgentCreateChatOptions as CreateChatOptions } from '@ihui/types'
export type { AgentChatCreated as ChatCreated } from '@ihui/types'
export type { AgentChatStatus as ChatStatus } from '@ihui/types'
export type { AgentChatMessageItem as ChatMessageItem } from '@ihui/types'
export type { AgentWorkflowRunResult as WorkflowRunResult } from '@ihui/types'
export type { AgentStreamChatHandlers as StreamChatHandlers } from '@ihui/types'

// ===== 平台特定逻辑(AsyncStorage 持久化,不可下沉) =====

/**
 * 迁移旧下划线 key 'agent_config_v1' 到新连字符 key AGENT_CONFIG_STORAGE_KEY('agent-config-v1')。
 * 幂等:旧 key 不存在 / 新 key 已有数据时跳过写入,只在迁移成功后删除旧 key。
 * 调用时机:loadAgentConfig() / saveAgentConfig() / clearAgentConfig() 入口前。
 */
async function migrateLegacyKey(): Promise<void> {
  const legacyRaw = await transport.getItem(LEGACY_STORAGE_KEY)
  if (legacyRaw === null) return
  const existing = await transport.getItem(AGENT_CONFIG_STORAGE_KEY)
  if (existing === null) {
    await transport.setItem(AGENT_CONFIG_STORAGE_KEY, legacyRaw)
  }
  await transport.removeItem(LEGACY_STORAGE_KEY)
}

export async function loadAgentConfig(): Promise<AgentConfig> {
  await migrateLegacyKey()
  const raw = await transport.getItem(AGENT_CONFIG_STORAGE_KEY)
  if (raw) {
    try {
      const p = JSON.parse(raw) as Partial<AgentConfig>
      return {
        token: p.token ?? '',
        baseUrl: p.baseUrl ?? AGENT_DEFAULT_BASE_URL,
        botId: p.botId ?? '',
        timeout: p.timeout ?? AGENT_DEFAULT_TIMEOUT,
      }
    } catch {
      /* fallthrough */
    }
  }
  return { token: '', baseUrl: AGENT_DEFAULT_BASE_URL, botId: '', timeout: AGENT_DEFAULT_TIMEOUT }
}

export async function saveAgentConfig(cfg: AgentConfig): Promise<void> {
  await migrateLegacyKey()
  await transport.setItem(AGENT_CONFIG_STORAGE_KEY, JSON.stringify(cfg))
}

export async function clearAgentConfig(): Promise<void> {
  await migrateLegacyKey()
  await transport.removeItem(AGENT_CONFIG_STORAGE_KEY)
}

/** 测试连接(加载本地 config 后委托共享客户端) */
export async function testConnection(): Promise<{ ok: boolean; message: string }> {
  const cfg = await loadAgentConfig()
  return createAgentClient(cfg).testConnection()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
