/**
 * 自有 MCP 服务清单（/v1/magpie/mcp，2026-12-23 第 298 批）。
 *
 * 对标 Magpie internal/gateway/own_mcp.go 的 OwnMCPPath：
 * - 给「读 library.json 的外部应用」列出网关自己提供的 MCP 服务及工具名；
 * - 条目名称/标题/路径/工具名全部复用各服务自描述卡片，不维护第二份名单；
 * - 不返回任何 Key、账号、登录态等凭据；插件工具为 0 时不列出，读取失败时列出但工具为空。
 */
import { buildMagpieMcpServerCard, type MagpieMcpServerKind } from '../utils/magpie-tools-mcp.js'
import { buildPluginToolsServerCard } from './relay-plugin-tools-service.js'
import {
  buildMagpieSessionsMcpServerCard,
  MAGPIE_SESSIONS_ENDPOINT,
} from './relay-magpie-sessions-mcp.js'
import {
  buildMagpieSettingsMcpServerCard,
  MAGPIE_SETTINGS_ENDPOINT,
} from './relay-magpie-settings-mcp.js'
import type { PluginToolListResult } from './relay-plugin-tools-service.js'
import {
  buildMagpieMailboxMcpServerCard,
  MAGPIE_MAILBOX_ENDPOINT,
} from './relay-magpie-mailbox-mcp.js'
import { buildMagpieMemoryMcpServerCard, MEMORY_MCP_ENDPOINT } from './relay-magpie-memory-mcp.js'
import {
  buildMagpieArtifactsMcpServerCard,
  ARTIFACTS_MCP_ENDPOINT,
} from './relay-magpie-artifacts-mcp.js'

export const MAGPIE_OWN_MCP_ENDPOINT = '/v1/magpie/mcp'

export interface MagpieOwnMcpServer {
  name: string
  title: string
  path: string
  tools: string[]
}

interface ServerCardLike {
  name?: unknown
  title?: unknown
  transport?: { endpoint?: unknown }
  tools?: Array<{ name?: unknown }>
}

function toOwnServer(card: Record<string, unknown>, fallbackPath?: string): MagpieOwnMcpServer {
  const c = card as ServerCardLike
  const path =
    typeof c.transport?.endpoint === 'string' && c.transport.endpoint
      ? c.transport.endpoint
      : (fallbackPath ?? '')
  const tools = Array.isArray(c.tools)
    ? c.tools
        .map((t) => (typeof t?.name === 'string' ? t.name : ''))
        .filter((name): name is string => name.length > 0)
    : []
  return {
    name: typeof c.name === 'string' ? c.name : '',
    title: typeof c.title === 'string' ? c.title : '',
    path,
    tools,
  }
}

export interface ListOwnMcpOptions {
  /** 注入插件工具清单读取（测试用）；默认复用 listPluginTools。 */
  loadPluginTools?: () => Promise<PluginToolListResult>
}

/**
 * 列出当前开启的自有 MCP 服务（顺序与上游一致：搜索、图像、会话、设置、插件工具）。
 * 本仓搜索服务同时承载 web_search/web_fetch，图像服务同时承载识图与视频，因此不另拆三台。
 */
export async function listMagpieOwnMcpServers(
  opts: ListOwnMcpOptions = {},
): Promise<MagpieOwnMcpServer[]> {
  const servers: MagpieOwnMcpServer[] = []
  const kinds: MagpieMcpServerKind[] = ['search', 'image']
  for (const kind of kinds) {
    servers.push(toOwnServer(buildMagpieMcpServerCard(kind)))
  }
  servers.push(toOwnServer(buildMagpieMemoryMcpServerCard(), MEMORY_MCP_ENDPOINT))
  servers.push(toOwnServer(buildMagpieSessionsMcpServerCard(), MAGPIE_SESSIONS_ENDPOINT))
  servers.push(toOwnServer(buildMagpieSettingsMcpServerCard(), MAGPIE_SETTINGS_ENDPOINT))
  servers.push(toOwnServer(buildMagpieMailboxMcpServerCard(), MAGPIE_MAILBOX_ENDPOINT))
  servers.push(toOwnServer(buildMagpieArtifactsMcpServerCard(), ARTIFACTS_MCP_ENDPOINT))

  const loader =
    opts.loadPluginTools ??
    (async () => {
      const mod = await import('./relay-plugin-tools-service.js')
      return mod.listPluginTools()
    })
  try {
    const list = await loader()
    if (list.tools.length > 0) {
      servers.push(toOwnServer(buildPluginToolsServerCard(list)))
    }
  } catch {
    // 插件目录读取异常时仍列出服务本身，tools/list 会向调用方解释；不伪造工具名。
    servers.push(
      toOwnServer(
        buildPluginToolsServerCard({ tools: [], runtimes: new Map(), plugins: [] }),
        '/mcp/magpie/tools',
      ),
    )
  }
  return servers
}

export function buildMagpieOwnMcpResponse(servers: MagpieOwnMcpServer[]): {
  servers: MagpieOwnMcpServer[]
} {
  return { servers }
}
