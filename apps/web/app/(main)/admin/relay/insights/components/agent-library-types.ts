// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

interface LibrarySkill {
  name: string
  description: string
  source: string
  installedAt: string
  updatedAt?: string
  commit?: string
  hash?: string
  enabled?: boolean
  agents?: string[]
  hasSource?: boolean
}

export interface LibrarySubagent {
  name: string
  description: string
  prompt: string
  model?: string
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max'
  skills?: string[]
  mcp?: string[]
  enabled?: boolean
  agents?: string[]
}

interface LibraryAgentTarget {
  id: string
  label: string
  supports: string[]
  instructionFile: string
  mcpFile: string
  skillDir: string
  subagentDir?: string
  instructionFileExists: boolean
  hasManagedInstructions: boolean
  mcpFileExists: boolean
  applied: { mcpServers: string[]; skills: string[]; subagents?: Record<string, unknown> }
}

export interface LibraryStatus {
  home: string
  libraryDir: string
  configPath: string
  instructions: { shared: string; sets: LibraryInstructionSet[] }
  autoUpdateSkills?: boolean
  mcpHub?: boolean
  mcpNoTrack?: boolean
  skillCheckOff?: boolean
  hubBaseUrl?: string
  mcpServers: LibraryMcpServer[]
  skills: LibrarySkill[]
  subagents?: LibrarySubagent[]
  targets: LibraryAgentTarget[]
}

interface LibraryApplyAgentResult {
  agent: string
  label: string
  instructions: { file: string; action: string; managed?: boolean }
  mcp: { file: string; entries: { name: string; action: string }[] }
  skills: { dir: string; entries: { name: string; action: string }[] }
  subagents?: { dir: string; entries: { name: string; action: string }[] }
  notes: string[]
}

export interface LibraryApiKey {
  id: string
  label: string
  scope: 'local' | 'any'
  keyPrefix: string
  createdAt: string
  lastUsedAt: string | null
}

export interface LibraryMarketItem {
  id: string
  kind: 'instructions' | 'mcp' | 'skills' | 'subagents'
  name: string
  description: string
  tags?: string[]
  author?: string
  uses?: number
  likes?: number
  updatedAt?: string
  version?: string
  source?: 'market' | 'shared' | 'remote'
  registryUrl?: string
  payload?: Record<string, unknown>
}

export interface LibrarySkillCheckItem {
  name: string
  source: string
  status: 'update' | 'current' | 'edited-locally' | 'error'
  commit?: string
  remoteCommit?: string
  error?: string
}

type TFn = (key: string, values?: Record<string, string | number>) => string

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

export function parseKeyValueLines(text: string, t: TFn): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) throw new Error(t('kvFormatInvalid', { line: trimmed }))
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim()
    if (!key) throw new Error(t('kvFormatInvalid', { line: trimmed }))
    out[key] = value
  }
  return out
}

export function formatKeyValueLines(map?: Record<string, string>): string {
  return Object.entries(map ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
}

export function parseArgsLines(text: string, t: TFn): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown
    if (!Array.isArray(parsed) || parsed.some((v) => typeof v !== 'string')) {
      throw new Error(t('argsInvalid'))
    }
    return parsed as string[]
  }
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠