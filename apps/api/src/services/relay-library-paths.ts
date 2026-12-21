import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Relay Library 配置文件路径（唯一真相源）。 */
export function libraryConfigPath(): string {
  if (process.env.RELAY_LIBRARY_CONFIG) return process.env.RELAY_LIBRARY_CONFIG
  if (process.env.RELAY_LIBRARY_DIR) return join(process.env.RELAY_LIBRARY_DIR, 'library.json')
  return join(homedir(), '.ihui-relay', 'library', 'library.json')
}

function relayLibraryCliCandidates(): string[] {
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [join(process.cwd(), 'scripts', 'relay-library-cli.mjs')]
  let dir = here
  for (let i = 0; i < 8; i++) {
    candidates.push(join(dir, 'scripts', 'relay-library-cli.mjs'))
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return [...new Set(candidates)]
}

/** 定位 scripts/relay-library-cli.mjs；后台任务允许回落到首个候选路径。 */
export function resolveRelayLibraryCliPath(options: { fallbackToFirst?: boolean } = {}): string {
  const candidates = relayLibraryCliCandidates()
  const found = candidates.find((p) => existsSync(p))
  if (found) return found
  if (options.fallbackToFirst) return candidates[0]!
  throw new Error('找不到 scripts/relay-library-cli.mjs')
}
