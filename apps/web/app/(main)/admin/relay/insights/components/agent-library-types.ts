import { apiFailureToError } from '@ihui/shared/utils'
import { fetchApi } from '@/lib/api'

export const LIBRARY_QUERY_KEY = ['admin', 'relay', 'library'] as const

export interface LibraryInstructionSet {
  id: string
  name: string
  text: string
  enabled?: boolean
  agents?: string[]
}

export interface LibraryMcpServer {
  name: string
  transport?: 'stdio' | 'http'
  command?: string
  args?: string[]
  env?: Record<string, string>
  url?: string
  headers?: Record<string, string>
  enabled?: boolean
  agents?: string[]
}

export interface LibrarySkill {
  name: string
  description: string
  source: string
  installedAt: string
  enabled?: boolean
  agents?: string[]
  hasSource?: boolean
}

export interface LibraryAgentTarget {
  id: string
  label: string
  supports: string[]
  instructionFile: string
  mcpFile: string
  skillDir: string
  instructionFileExists: boolean
  hasManagedInstructions: boolean
  mcpFileExists: boolean
  applied: { mcpServers: string[]; skills: string[] }
}

export interface LibraryStatus {
  home: string
  libraryDir: string
  configPath: string
  instructions: { shared: string; sets: LibraryInstructionSet[] }
  mcpServers: LibraryMcpServer[]
  skills: LibrarySkill[]
  targets: LibraryAgentTarget[]
}

export interface LibraryApplyAgentResult {
  agent: string
  label: string
  instructions: { file: string; action: string; managed?: boolean }
  mcp: { file: string; entries: { name: string; action: string }[] }
  skills: { dir: string; entries: { name: string; action: string }[] }
  notes: string[]
}

export interface LibraryApplyResult {
  dryRun: boolean
  changed: number
  agents: LibraryApplyAgentResult[]
}

export async function libraryRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetchApi<T>(path, init)
  if (!r.success) throw apiFailureToError(r)
  return r.data
}

export function parseKeyValueLines(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) throw new Error(`键值格式应为 KEY=VALUE：${trimmed}`)
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim()
    if (!key) throw new Error(`键值格式应为 KEY=VALUE：${trimmed}`)
    out[key] = value
  }
  return out
}

export function formatKeyValueLines(map?: Record<string, string>): string {
  return Object.entries(map ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
}

export function parseArgsLines(text: string): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown
    if (!Array.isArray(parsed) || parsed.some((v) => typeof v !== 'string')) {
      throw new Error('args 必须是字符串数组或每行一个参数')
    }
    return parsed as string[]
  }
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}
