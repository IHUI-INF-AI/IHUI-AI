// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CLI 侧模型通道解析的唯一入口。
 *
 * 背景:平台模型与个人/运营号池模型共用同一个聊天入口,服务端按 `channel`
 * 分流;CLI 的 REPL / ACP / agent-core 三个面都必须拿到同一判据,不能各自
 * 凭 id 前缀猜。统一目录 `/chat/models` 是唯一来源,拉不到时保持旧行为
 * (platform),但绝不把号池模型静默当平台发。
 */

import { fetchChatModels } from '@ihui/api-client';

export type ChatChannel = 'platform' | 'pool';

/** 显式目录查询参数:无头单发/ACP 用当次 API 地址与凭据,不依赖 api-client 的全局 baseUrl。 */
export interface ChatChannelLookupOptions {
  apiUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}

/**
 * 只查统一目录;目录不可用或 id 未命中时返回 undefined,让调用方自己决定
 * 是沿用旧通道还是告警。缓存必须建立在"真命中"之上,不能缓存兜底值。
 */
export async function lookupChatChannel(
  modelId: string,
  options: ChatChannelLookupOptions = {},
): Promise<ChatChannel | undefined> {
  try {
    // 2026-12-12 门 73：两条腿都走 @ihui/api-client 的 fetchChatModels。
    // `--api-url` / `--api-key` 作为**单次请求级**覆盖传入，不动进程级 setBaseUrl/tokenProvider。
    const catalog = await fetchChatModels({
      ...(options.apiUrl ? { baseUrl: options.apiUrl.replace(/\/+$/, '') } : {}),
      ...(options.apiKey ? { apiKey: options.apiKey } : {}),
      ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
    })
    const models: Array<{ id?: string; channel?: string }> | undefined = catalog?.models
    const hit = models?.find((model) => model.id === modelId);
    if (hit?.channel === 'pool' || hit?.channel === 'platform') {
      return hit.channel;
    }
  } catch {
    // 目录拉取失败 = 无法判定;调用方不得据此推断号池。
  }
  return undefined;
}

/**
 * 按模型 id 从统一目录解析发送通道。
 *
 * @param modelId 目录中的模型 id
 * @param fallback 目录不可用/未命中时的兜底通道;缺省 platform(旧行为)
 * @param options 显式 API 地址/凭据;缺省走 api-client 全局配置
 */
export async function resolveChatChannel(
  modelId: string,
  fallback: ChatChannel = 'platform',
  options?: ChatChannelLookupOptions,
): Promise<ChatChannel> {
  return (await lookupChatChannel(modelId, options)) ?? fallback;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
