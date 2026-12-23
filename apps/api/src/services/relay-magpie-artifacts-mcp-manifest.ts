/**
 * Artifacts 页面 `mcp` 能力清单（2026-12-23 第 315 批）。
 *
 * 页面发布时声明 {"mcp":{"servers":[{"server","tools"}]}}：
 * 1..32 个服务器，每个 1..128 个工具；名称只允许 [A-Za-z0-9_.:-]。
 * 校验与归一化只有这一份实现，发布校验、服务端接口、运行时指南共用。
 */
export const ARTIFACT_MCP_MAX_SERVERS = 32
export const ARTIFACT_MCP_MAX_TOOLS = 128
const NAME_RE = /^[A-Za-z0-9_.:-]{1,128}$/
const TOOL_RE = /^[A-Za-z0-9_.-]{1,128}$/

export interface ArtifactMcpServer {
  server: string
  tools: string[]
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
      throw new Error(`mcp.servers[${i}] must be {"server","tools"}`)
    }
    const rec = item as Record<string, unknown>
    const server = typeof rec.server === 'string' ? rec.server : ''
    if (!NAME_RE.test(server)) {
      throw new Error(`mcp.servers[${i}].server must match [A-Za-z0-9_.:-] and be 1 to 128 chars`)
    }
    if (seenServers.has(server))
      throw new Error(`mcp.servers lists ${JSON.stringify(server)} twice`)
    seenServers.add(server)
    const toolsRaw = rec.tools
    if (
      !Array.isArray(toolsRaw) ||
      toolsRaw.length < 1 ||
      toolsRaw.length > ARTIFACT_MCP_MAX_TOOLS
    ) {
      throw new Error(
        `mcp.servers[${i}].tools must be a list of 1 to ${ARTIFACT_MCP_MAX_TOOLS} tools`,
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
    return { server, tools }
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
