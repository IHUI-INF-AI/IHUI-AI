/**
 * 证据链 JSONL 路径解析的唯一实现。
 * evidence-anchor 与 evidence-audit 共用:环境变量优先,否则优先 v2,回退 v1。
 */
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function evidenceChainPathOf(stateDir, env = process.env) {
  if (env.IHUI_EVIDENCE_CHAIN_PATH) return resolve(env.IHUI_EVIDENCE_CHAIN_PATH)
  const v2 = join(stateDir, 'evidence-chain.v2.jsonl')
  const v1 = join(stateDir, 'evidence-chain.jsonl')
  return existsSync(v2) ? v2 : v1
}