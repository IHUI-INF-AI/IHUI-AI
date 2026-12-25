/**
 * Artifacts 页面 `mcp` 能力清单（2026-12-23 第 315 批，2026-12-26 第 546 批补齐资源/提示声明）。
 *
 * 页面发布时声明 {"mcp":{"servers":[{"server","tools","resources?","prompts?"}]}}：
 * 1..32 个服务器，每个最多 128 个工具；名称只允许 [A-Za-z0-9_.:-]，工具只允许 [A-Za-z0-9_.-]。
 * 声明 resources: true 或 prompts: true 时，tools 可以为空；未声明时至少列出 1 个工具。
 * 校验与归一化只有这一份实现，发布校验、服务端接口、运行时指南共用。
 */
export const ARTIFACT_MCP_MAX_SERVERS = 32
export const ARTIFACT_MCP_MAX_TOOLS = 128
const NAME_RE = /^[A-Za-z0-9_.:-]{1,128}$/
const TOOL_RE = /^[A-Za-z0-9_.-]{1,128}$/

export interface ArtifactMcpServer {
  server: string
  tools: string[]
  resources?: boolean
  prompts?: boolean
}

export interface ArtifactMcpManifest {
  servers: ArtifactMcpServer[]
}

export function normalizeArtifactMcpManifest(value: unknown): ArtifactMcpManifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('mcp capability must be an object like {"servers":[...]}')
  }
  const raw = (value as Record<string, unknown>).servers
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > ARTIFACT_MCP_MAX_SERVERS) {
    throw new Error(`mcp.servers must be a list of 1 to ${ARTIFACT_MCP_MAX_SERVERS} servers`)
  }
  const seenServers = new Set<string>()
  const servers: ArtifactMcpServer[] = raw.map((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`mcp.servers[${i}] must be {"server","tools","resources?","prompts?"}`)
    }
    const rec = item as Record<string, unknown>
    const server = typeof rec.server === 'string' ? rec.server : ''
    if (!NAME_RE.test(server)) {
      throw new Error(`mcp.servers[${i}].server must match [A-Za-z0-9_.:-] and be 1 to 128 chars`)
    }
    if (seenServers.has(server))
      throw new Error(`mcp.servers lists ${JSON.stringify(server)} twice`)
    seenServers.add(server)
    if (rec.resources !== undefined && typeof rec.resources !== 'boolean') {
      throw new Error(`mcp.servers[${i}].resources must be a boolean`)
    }
    if (rec.prompts !== undefined && typeof rec.prompts !== 'boolean') {
      throw new Error(`mcp.servers[${i}].prompts must be a boolean`)
    }
    const resources = rec.resources === true
    const prompts = rec.prompts === true
    const hasMore = resources || prompts
    const toolsRaw = rec.tools === undefined && hasMore ? [] : rec.tools
    if (!Array.isArray(toolsRaw) || toolsRaw.length > ARTIFACT_MCP_MAX_TOOLS) {
      throw new Error(
        hasMore
          ? `mcp.servers[${i}].tools must be a list of 0 to ${ARTIFACT_MCP_MAX_TOOLS} tools when resources or prompts is true`
          : `mcp.servers[${i}].tools must be a list of 1 to ${ARTIFACT_MCP_MAX_TOOLS} tools (or [] with resources: true / prompts: true)`,
      )
    }
    if (!hasMore && toolsRaw.length < 1) {
      throw new Error(
        `mcp.servers[${i}].tools must be a list of 1 to ${ARTIFACT_MCP_MAX_TOOLS} tools (or [] with resources: true / prompts: true)`,
      )
    }
    const seenTools = new Set<string>()
    const tools: string[] = []
    for (const t of toolsRaw) {
      const name = typeof t === 'string' ? t : ''
      if (!TOOL_RE.test(name)) {
        throw new Error(
          `mcp.servers[${i}].tools entries must match [A-Za-z0-9_.-] and be 1 to 128 chars`,
        )
      }
      if (seenTools.has(name)) {
        throw new Error(`mcp.servers[${i}].tools lists ${JSON.stringify(name)} twice`)
      }
      seenTools.add(name)
      tools.push(name)
    }
    const out: ArtifactMcpServer = { server, tools }
    if (resources) out.resources = true
    if (prompts) out.prompts = true
    return out
  })
  return { servers }
}

export function readArtifactMcpManifest(
  capabilities: Record<string, Record<string, unknown>> | undefined,
): ArtifactMcpManifest | undefined {
  if (!capabilities || !Object.prototype.hasOwnProperty.call(capabilities, 'mcp')) return undefined
  try {
    return normalizeArtifactMcpManifest(capabilities.mcp)
  } catch {
    return undefined
  }
}

export function artifactMcpAllows(
  manifest: ArtifactMcpManifest,
  server: string,
  tool: string,
): boolean {
  const s = manifest.servers.find((x) => x.server === server)
  return !!s && s.tools.includes(tool)
}

export function artifactMcpAllowsResources(manifest: ArtifactMcpManifest, server: string): boolean {
  const s = manifest.servers.find((x) => x.server === server)
  return !!s && s.resources === true
}

export function artifactMcpAllowsPrompts(manifest: ArtifactMcpManifest, server: string): boolean {
  const s = manifest.servers.find((x) => x.server === server)
  return !!s && s.prompts === true
}
