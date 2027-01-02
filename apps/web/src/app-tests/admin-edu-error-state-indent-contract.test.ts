import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const root = path.join(repo, 'apps/web/app/(main)/admin/edu')
function walk(dir: string): string[] {
  const out: string[] = []
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) out.push(...walk(p))
    else if (ent.name.endsWith('.tsx')) out.push(p)
  }
  return out
}
describe('教育后台错误态重试文案缩进守护', () => {
  it('retryLabel 与同组 hint/onRetry 保持同一缩进', () => {
    for (const file of walk(root)) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      for (let i = 0; i < lines.length; i++) {
        if (!lines[i]!.includes('retryLabel=')) continue
        const indent = (lines[i]!.match(/^ */)?.[0] ?? '').length
        let ref = -1
        for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
          if (/^\s*(onRetry=|hint=|message=)/.test(lines[j]!)) {
            ref = (lines[j]!.match(/^ */)?.[0] ?? '').length
            break
          }
        }
        if (ref >= 0) expect(indent, file + ':' + (i + 1)).toBe(ref)
      }
    }
  })
})
