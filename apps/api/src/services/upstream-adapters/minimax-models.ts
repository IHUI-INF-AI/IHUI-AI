import { homedir } from 'node:os';
import { join } from 'node:path';
import { load as parseYaml } from 'js-yaml';


/** 默认配置路径;允许 env 覆盖(NSSM 服务 homedir 可能不是用户目录) */
export function minimaxConfigPath(home = homedir()): string {
  return process.env['IHUI_MINIMAX_CONFIG'] || join(home, '.minimax', 'config.yaml')
}

interface MinimaxModelTable {
  /** provider.minimax.models 的键(当前可用模型) */
  models: string[]
  /** provider.minimax.whitelist(CLI 允许全集) */
  whitelist: string[]
  /** defaultModel(如 minimax/MiniMax-M3.1-Flash) */
  defaultModel: string
}

/**
 * 解析 config.yaml 的 provider.minimax 模型面。纯函数、零 I/O,便于单测锁形状。
 * 取不到任何模型 id → null(如实未判定,不冒充空清单)。
 */
export function parseMinimaxConfigModels(body: string): MinimaxModelTable | null {
  let doc: unknown
  try {
    doc = parseYaml(body)
  } catch {
    return null
  }
  if (!doc || typeof doc !== 'object') return null
  const provider = (doc as Record<string, unknown>)['provider']
  if (!provider || typeof provider !== 'object') return null
  const mm = (provider as Record<string, unknown>)['minimax']
  if (!mm || typeof mm !== 'object') return null
  const m = mm as Record<string, unknown>
  const modelsObj = m['models']
  const models =
    modelsObj && typeof modelsObj === 'object' && !Array.isArray(modelsObj)
      ? Object.keys(modelsObj as Record<string, unknown>)
      : []
  const white = Array.isArray(m['whitelist'])
    ? (m['whitelist'] as unknown[]).filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    : []
  const def = typeof m['defaultModel'] === 'string' ? (m['defaultModel'] as string).trim() : ''
  const rootDef = typeof (doc as Record<string, unknown>)['defaultModel'] === 'string'
    ? ((doc as Record<string, unknown>)['defaultModel'] as string).trim()
    : ''
  if (models.length === 0 && white.length === 0) return null
  return { models, whitelist: white, defaultModel: def || rootDef }
}