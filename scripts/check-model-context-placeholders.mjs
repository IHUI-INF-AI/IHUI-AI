#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型上下文占位值零容忍门(2026-12-15 立)。
 *
 * 病根:ai_model_config_models.context_length 曾有 DEFAULT 32000,上游 /v1/models
 * 不返回窗口时同步腿也写 32000。GLM-5.4 官方 1M 因此被显示成 32K。
 * 该门只做一件事:禁止生产代码/新迁移再把 32000 当默认值或兜底值写回去。
 *
 * 不扫测试与历史迁移:测试里 32000 是反例样本,历史迁移是已执行的历史事实。
 */

import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { selectFace } from './lib/face-reader.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DRIZZLE_DIR = path.join(ROOT, 'packages/database/drizzle')
const HISTORICAL_DEFAULT_MIGRATION = '20260722180000_llm_config_models_and_groups.sql'

const RULES = [
  {
    file: 'packages/database/src/schema/ai-config.ts',
    label: 'schema 不得给 context_length 设 32000 默认值',
    test: /contextLength:\s*integer\(\s*['"]context_length['"]\s*\)\.default\(\s*32000\s*\)/,
  },
  {
    file: 'apps/ai-service/app/services/model_sync.py',
    label: '同步腿不得 return 32000 冒充未知窗口',
    test: /^\s+return\s+32000\s*$/,
  },
  {
    file: 'apps/ai-service/app/routers/llm.py',
    label: '目录不得用 4096 / 32000 兜底 context_length',
    test: /(setdefault\(\s*['"]context_length['"]\s*,\s*(?:4096|32000)\s*\))|(get\(\s*['"]context_length['"]\s*\)\s*or\s*4096)/,
  },
  {
    file: 'apps/api/src/routes/chat-model-catalog.ts',
    label: 'API 目录不得把 32000 直接透出',
    test: /\?\?\s*32000|\|\|\s*32000/,
  },
  {
    file: 'apps/api/src/services/model-context-index.ts',
    label: '上下文窗口索引不得把 32000 当真实窗口',
    test: /return\s+32000|\?\?\s*32000|\|\|\s*32000/,
  },
  {
    file: 'apps/api/src/services/model-context-index-core.ts',
    label: '上下文窗口聚合不得把 32000 当真实窗口',
    test: /return\s+32000|\?\?\s*32000|\|\|\s*32000/,
  },
  {
    file: 'packages/api-client/src/model-context-capacity.ts',
    label: '官方精确表不得把 32000 占位值登记成真实窗口',
    test: /['"][^'"]+['"]\s*:\s*32_000\b/,
  },
  {
    file: 'apps/api/src/routes/admin/relay-discovery.ts',
    label: '审批入库不得用 32000 补空',
    test: /contextLength:\s*discovery\.contextLength\s*\?\?\s*32000/,
  },
  {
    file: 'scripts/sync-trae-models-from-client.py',
    label: 'Trae 同步入库不得写 32000',
    test: /true,\s*true,\s*32000/,
  },
  {
    file: 'scripts/ops/promote-missing-models.py',
    label: '补录脚本不得回落到 32000',
    test: /^\s+return\s+32000\s*$/,
  },
]

export function scanText(file, text) {
  const hits = []
  const lines = text.split(/\r?\n/)
  for (const rule of RULES) {
    if (rule.file !== file) continue
    lines.forEach((line, index) => {
      if (rule.test.test(line)) hits.push({ file, line: index + 1, label: rule.label })
    })
  }
  return hits
}

function scanMigrations() {
  const hits = []
  for (const name of readdirSync(DRIZZLE_DIR)) {
    if (!name.endsWith('.sql') || name === HISTORICAL_DEFAULT_MIGRATION) continue
    const full = path.join(DRIZZLE_DIR, name)
    const lines = readFileSync(full, 'utf8').split(/\r?\n/)
    lines.forEach((line, index) => {
      if (/context_length[^\n]*DEFAULT\s+32000/i.test(line)) {
        hits.push({
          file: `packages/database/drizzle/${name}`,
          line: index + 1,
          label: '新迁移不得恢复 context_length 的 32000 默认值',
        })
      }
    })
  }
  return hits
}

function runSelfTest() {
  const badSchema = scanText(
    'packages/database/src/schema/ai-config.ts',
    "contextLength: integer('context_length').default(32000),",
  )
  const goodSchema = scanText(
    'packages/database/src/schema/ai-config.ts',
    "contextLength: integer('context_length'),",
  )
  const badSync = scanText('apps/ai-service/app/services/model_sync.py', '        return 32000')
  const goodSync = scanText('apps/ai-service/app/services/model_sync.py', '        return None')
  const badIndex = scanText('apps/api/src/services/model-context-index.ts', '    return 32000')
  const goodIndex = scanText(
    'apps/api/src/services/model-context-index.ts',
    '    return buildContextIndex(rows, knownVendorCodes)',
  )
  const badExact = scanText(
    'packages/api-client/src/model-context-capacity.ts',
    "  'unknown-32k': 32_000,",
  )
  const goodExact = scanText(
    'packages/api-client/src/model-context-capacity.ts',
    "  'unknown-32k': 32_768,",
  )
  if (
    badSchema.length !== 1 ||
    goodSchema.length !== 0 ||
    badSync.length !== 1 ||
    goodSync.length !== 0 ||
    badIndex.length !== 1 ||
    goodIndex.length !== 0 ||
    badExact.length !== 1 ||
    goodExact.length !== 0
  ) {
    console.error('[model-context] self-test 失败:占位值扫描器漏判或误判')
    process.exit(1)
  }
  console.log('[model-context] self-test OK')
}

const args = new Set(process.argv.slice(2))
if (args.has('--self-test')) {
  runSelfTest()
  process.exit(0)
}

// 判面统一走 face-reader 的入口(守门 312 R1):本门判的是磁盘上的生产源码与迁移文件,
// 声明面 = worktree(src 内的 readFileSync 就是工作区内容);手写判定会绕过门体同代自检。
{
  const { error } = selectFace({ staged: false, worktree: true, def: 'worktree' })
  if (error) {
    console.error(`[model-context] 未判定:${error}`)
    process.exit(2)
  }
}

const hits = []
for (const rule of RULES) {
  const full = path.join(ROOT, rule.file)
  hits.push(...scanText(rule.file, readFileSync(full, 'utf8')))
}
hits.push(...scanMigrations())

if (hits.length > 0) {
  console.error(`[model-context] 发现 ${hits.length} 处上下文占位值回潮:`)
  for (const hit of hits) console.error(`  ${hit.file}:${hit.line}  ${hit.label}`)
  console.error('[model-context] 未知窗口请留空/None,不要写 32000 或 4096。')
  process.exit(1)
}

console.log(`[model-context] OK: ${RULES.length} 个生产文件 + 新迁移均未把 32000 当真实窗口`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
