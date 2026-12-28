/**
 * Artifacts 页面 `mcp` 能力清单（2026-12-23 第 315 批，2026-12-26 第 547 批补 artifactServers/outputSchema）。
 *
 * 页面发布时声明 {"mcp":{"servers":[...],"artifactServers":[...]}}：
 * - 服务器总数 1..32，每个最多 128 个工具；名称 1..200 字符且不含控制字符；
 * - kind 省略时 servers 默认 connector、artifactServers 默认 artifact；
 * - kind=artifact 的条目可用 artifact 指定目标制品（省略取 server 本身），目标必须是合法制品 id；
 * - 制品服务器只暴露另一个本地制品的 endpoints，不允许 resources / prompts；
 * - 声明 resources: true 或 prompts: true 时 tools 可以为空；否则至少 1 个工具。
 * 校验与归一化只有这一份实现，发布校验、服务端接口、运行时指南共用。
 */
export const ARTIFACT_MCP_MAX_SERVERS = 32
export const ARTIFACT_MCP_MAX_TOOLS = 128
const TOOL_RE = /^[A-Za-z0-9_.-]{1,128}$/
const ARTIFACT_ID_RE = /^[a-z2-7]{26}$/

export interface ArtifactMcpServer {
  server: string
  kind?: 'connector' | 'artifact'
  artifact?: string
  tools: string[]
  resources?: boolean
  prompts?: boolean
}

export interface ArtifactMcpManifest {
  servers: ArtifactMcpServer[]
  artifactServers?: ArtifactMcpServer[]
}

function validServerName(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false
  if (Buffer.byteLength(value, 'utf8') > 200) return false
  return !/[\u0000-\u001f\u007f]/.test(value)
}

export function normalizeArtifactMcpManifest(value: unknown): ArtifactMcpManifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('mcp capability must be an object like {"servers":[...]}')
  }
  const rawObj = value as Record<string, unknown>
  const parseList = (raw: unknown, field: string): ArtifactMcpServer[] => {
    if (raw === undefined) return []
    if (!Array.isArray(raw)) throw new Error(`mcp.${field} must be a list of servers`)
    return raw.map((item, i) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(
          `mcp.${field}[${i}] must be {"server","tools","kind?","artifact?","resources?","prompts?"}`,
        )
      }
      const rec = item as Record<string, unknown>
      if (!validServerName(rec.server)) {
        throw new Error(
          `mcp.${field}[${i}].server must be 1 to 200 chars without control characters`,
        )
      }
      let kind: 'connector' | 'artifact' | undefined
      if (rec.kind !== undefined && rec.kind !== '') {
        if (rec.kind !== 'connector' && rec.kind !== 'artifact') {
          throw new Error(`mcp.${field}[${i}].kind must be connector or artifact`)
        }
        kind = rec.kind
      }
      if (rec.resources !== undefined && typeof rec.resources !== 'boolean') {
        throw new Error(`mcp.${field}[${i}].resources must be a boolean`)
      }
      if (rec.prompts !== undefined && typeof rec.prompts !== 'boolean') {
        throw new Error(`mcp.${field}[${i}].prompts must be a boolean`)
      }
      const resources = rec.resources === true
      const prompts = rec.prompts === true
      const server = rec.server
      const out: ArtifactMcpServer = { server: '', tools: [] }
      const effectiveKind = kind ?? (field === 'artifactServers' ? 'artifact' : undefined)
      if (effectiveKind === 'artifact') {
        const target = typeof rec.artifact === 'string' && rec.artifact ? rec.artifact : server
        if (!ARTIFACT_ID_RE.test(target)) {
          throw new Error(`mcp.${field}[${i}].artifact must be a valid artifact id`)
        }
        if (resources || prompts) {
          throw new Error(
            `mcp.${field}[${i}] is an artifact server: it has tools only, no resources or prompts`,
          )
        }
        out.kind = 'artifact'
        out.artifact = target
      } else if (kind === 'connector') {
        out.kind = 'connector'
      }
      out.server = server
      const hasMore = resources || prompts
      const toolsRaw = (rec.tools === undefined || rec.tools === null) && hasMore ? [] : rec.tools
      if (!Array.isArray(toolsRaw) || toolsRaw.length > ARTIFACT_MCP_MAX_TOOLS) {
        throw new Error(
          hasMore
            ? `mcp.${field}[${i}].tools must be a list of 0 to ${ARTIFACT_MCP_MAX_TOOLS} tools when resources or prompts is true`
            : `mcp.${field}[${i}].tools must be a list of 1 to ${ARTIFACT_MCP_MAX_TOOLS} tools (or [] with resources: true / prompts: true)`,
        )
      }
      if (!hasMore && toolsRaw.length < 1) {
        throw new Error(
          `mcp.${field}[${i}].tools must be a list of 1 to ${ARTIFACT_MCP_MAX_TOOLS} tools (or [] with resources: true / prompts: true)`,
        )
      }
      const seenTools = new Set<string>()
      const tools: string[] = []
      for (const t of toolsRaw) {
        const name = typeof t === 'string' ? t : ''
        if (!TOOL_RE.test(name)) {
          throw new Error(
            `mcp.${field}[${i}].tools entries must match [A-Za-z0-9_.-] and be 1 to 128 chars`,
          )
        }
        if (seenTools.has(name)) {
          throw new Error(`mcp.${field}[${i}].tools lists ${JSON.stringify(name)} twice`)
        }
        seenTools.add(name)
        tools.push(name)
      }
      out.tools = tools
      if (resources) out.resources = true
      if (prompts) out.prompts = true
      return out
    })
  }
  const servers = parseList(rawObj.servers, 'servers')
  const artifactServers = parseList(rawObj.artifactServers, 'artifactServers')
  const total = servers.length + artifactServers.length
  if (total < 1 || total > ARTIFACT_MCP_MAX_SERVERS) {
    throw new Error(`mcp.servers sums to a list of 1 to ${ARTIFACT_MCP_MAX_SERVERS} servers`)
  }
  const seen = new Set<string>()
  for (const s of [...servers, ...artifactServers]) {
    if (seen.has(s.server)) throw new Error(`mcp.servers lists ${JSON.stringify(s.server)} twice`)
    seen.add(s.server)
  }
  const out: ArtifactMcpManifest = { servers }
  if (artifactServers.length) out.artifactServers = artifactServers
  return out
}

export function artifactMcpAllServers(manifest: ArtifactMcpManifest): ArtifactMcpServer[] {
  return [...manifest.servers, ...(manifest.artifactServers ?? [])]
}

export function artifactMcpServerOf(
  manifest: ArtifactMcpManifest,
  server: string,
): ArtifactMcpServer | undefined {
  return artifactMcpAllServers(manifest).find((x) => x.server === server)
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
  const s = artifactMcpServerOf(manifest, server)
  return !!s && s.tools.includes(tool)
}

export function artifactMcpAllowsResources(manifest: ArtifactMcpManifest, server: string): boolean {
  const s = artifactMcpServerOf(manifest, server)
  return !!s && s.resources === true
}

export function artifactMcpAllowsPrompts(manifest: ArtifactMcpManifest, server: string): boolean {
  const s = artifactMcpServerOf(manifest, server)
  return !!s && s.prompts === true
}
