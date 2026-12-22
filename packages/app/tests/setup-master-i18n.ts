import fs from 'node:fs'
import path from 'node:path'
import { registerMasterT } from '../src/features/master/master-i18n'

const zh = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../i18n/messages/shared/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

registerMasterT((key, params) => {
  let value: unknown = zh
  for (const seg of key.split('.')) {
    if (value === null || typeof value !== 'object') {
      value = undefined
      break
    }
    value = (value as Record<string, unknown>)[seg]
  }
  const text = typeof value === 'string' ? value : key
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''))
})
