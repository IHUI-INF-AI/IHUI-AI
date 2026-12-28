/**
 * 官方价别名归一匹配巡检（人工/定时可跑）。
 *
 * 用法：
 *   pnpm --dir apps/api exec tsx scripts/audit-official-price-matches.ts
 *   pnpm --dir apps/api exec tsx scripts/audit-official-price-matches.ts --out pending.csv --json audit.json
 *   pnpm --dir apps/api exec tsx scripts/audit-official-price-matches.ts --file snapshot.json
 *
 * 输入默认取生产公开模型接口；输出状态分布与待核实清单（带官方目录候选型号），
 * 只做巡检提示，不改动任何售价、官方价目录或计费口径。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import {
  auditOfficialPriceMatches,
  formatOfficialPriceAuditSummary,
  type OfficialPriceAuditInput,
} from '../src/services/pricing/official-price-match-audit.js'

const DEFAULT_URL = 'https://www.aizhs.top/api/relay/models/public'

interface RawModel {
  modelId?: unknown
  providerCode?: unknown
  billingMode?: unknown
}

function argValue(argv: string[], flag: string): string | undefined {
  const index = argv.indexOf(flag)
  if (index < 0) return undefined
  return argv[index + 1]
}

function extractModels(payload: unknown): RawModel[] {
  const root = payload as { data?: { models?: unknown; items?: unknown }; models?: unknown }
  const models = root?.data?.models ?? root?.data?.items ?? root?.models
  if (!Array.isArray(models)) {
    throw new Error('输入内容缺少模型数组（期望 data.models、data.items 或 models）')
  }
  return models as RawModel[]
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

async function loadModels(file: string | undefined, url: string): Promise<RawModel[]> {
  if (file) {
    return extractModels(JSON.parse(readFileSync(resolve(file), 'utf8')))
  }
  const response = await fetch(url, { headers: { accept: 'application/json' } })
  if (!response.ok) {
    throw new Error(`拉取模型清单失败：HTTP ${response.status}`)
  }
  return extractModels(await response.json())
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2)
  const file = argValue(argv, '--file')
  const url = argValue(argv, '--url') ?? DEFAULT_URL
  const outPath = argValue(argv, '--out')
  const jsonPath = argValue(argv, '--json')
  const limit = Number(argValue(argv, '--limit') ?? 30)

  const rawModels = await loadModels(file, url)
  const inputs: OfficialPriceAuditInput[] = rawModels
    .map((item) => ({
      modelId: typeof item.modelId === 'string' ? item.modelId : '',
      providerCode: typeof item.providerCode === 'string' ? item.providerCode : null,
      billingMode: typeof item.billingMode === 'string' ? item.billingMode : null,
    }))
    .filter((item) => item.modelId.trim() !== '')

  const result = auditOfficialPriceMatches(inputs)
  console.log(formatOfficialPriceAuditSummary(result))

  if (result.pending.length > 0) {
    console.log(
      `\n待核实清单（前 ${Math.min(limit, result.pending.length)} / ${result.pending.length} 条）：`,
    )
    for (const item of result.pending.slice(0, limit)) {
      const suggestions = item.suggestedOfficialModels.length
        ? `；候选：${item.suggestedOfficialModels.join('、')}`
        : '；无候选，需人工核价'
      console.log(
        `- ${item.providerCode ? `${item.providerCode}/` : ''}${item.modelId}${suggestions}`,
      )
    }
  }

  if (outPath) {
    const header = ['模型标识', '渠道', '计费模式', '归一标识', '建议官方型号']
    const lines = [
      header.join(','),
      ...result.pending.map((item) =>
        [
          item.modelId,
          item.providerCode ?? '',
          item.billingMode ?? '',
          item.normalizedKey,
          item.suggestedOfficialModels.join(' | '),
        ]
          .map(csvCell)
          .join(','),
      ),
    ]
    const target = resolve(outPath)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, `${lines.join('\n')}\n`, 'utf8')
    console.log(`\n已写入待核实清单：${target}`)
  }

  if (jsonPath) {
    const target = resolve(jsonPath)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
    console.log(`已写入巡检结果：${target}`)
  }

  if (argv.includes('--fail-on-pending') && result.pendingCount > 0) {
    process.exitCode = 1
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
