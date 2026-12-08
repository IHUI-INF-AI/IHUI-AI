// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 票据收件箱守护(2026-12-08):把「票源落盘」这一段的自动化补齐。
 *
 * 背景:数电票/流水要「全自动入库」,缺的从来不是解析,而是票怎么进来。
 * 邮箱 IMAP 直连需要新增客户端依赖(本机 pnpm store 锁在 C:\IHUI-PNPM-STORE,
 * 装不了新包,也不值得为收票把依赖面扩大);改用**文件落地 + 服务内轮询**:
 *
 *   邮箱/票夹自动下载(邮箱客户端规则、票夹批量下载)→ 指定目录 → 本 worker → 入库
 *
 * 目录约定(全部相对 FIN_INVOICE_INBOX_DIR):
 *   input/*.xml  进项票(收到的)
 *   output/*.xml 销项票(开出的)
 *   bank/*.csv|*.txt 银行流水(需 FIN_INVOICE_INBOX_BANK_ACCOUNT_ID)
 *   done/<类别>/ 处理完成归档
 *   failed/<类别>/ 解析不出/重试耗尽,旁边写 .reason.txt
 *
 * 铁律:
 * - 没配 FIN_INVOICE_INBOX_DIR / FIN_INVOICE_INBOX_LEDGER_ID 就整段不启,静默 no-op。
 * - 同一文件连续失败 3 次才移 failed,避免瞬时 DB 抖动就丢票。
 * - 入库走既有 importInvoices / importStatements,幂等(同日同方向同票号)由服务层保证,
 *   重复投放不会造重复账。
 * - 解析 0 张票(全被跳过)不算成功:进 failed 并点名原因,绝不静默吞。
 */
import fs from 'node:fs'
import path from 'node:path'
import type { FastifyBaseLogger } from 'fastify'
import { parseEInvoiceXmlBatch } from '../services/fin-accounting/invoice-xml-parser.js'
import { parseBankStatementText } from '../services/fin-accounting/bank-statement-parser.js'
import { importInvoices } from '../services/fin-accounting/invoice-service.js'
import { importStatements } from '../services/fin-accounting/bank-service.js'

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000
const MAX_ATTEMPTS = 3

type Category = 'input' | 'output' | 'bank'

export interface InboxConfig {
  dir: string
  ledgerId: string
  bankAccountId: string | null
  intervalMs: number
}

const attempts = new Map<string, number>()
let timer: NodeJS.Timeout | null = null
let running = false

function readConfig(): InboxConfig | null {
  const dir = (process.env.FIN_INVOICE_INBOX_DIR ?? '').trim()
  const ledgerId = (process.env.FIN_INVOICE_INBOX_LEDGER_ID ?? '').trim()
  if (!dir || !ledgerId) return null
  const rawMs = Number(process.env.FIN_INVOICE_INBOX_INTERVAL_MS ?? '')
  const intervalMs = Number.isFinite(rawMs) && rawMs >= 60_000 ? rawMs : DEFAULT_INTERVAL_MS
  return {
    dir,
    ledgerId,
    bankAccountId: (process.env.FIN_INVOICE_INBOX_BANK_ACCOUNT_ID ?? '').trim() || null,
    intervalMs,
  }
}

function ensureDirs(dir: string) {
  for (const sub of ['input', 'output', 'bank', 'done/input', 'done/output', 'done/bank', 'failed']) {
    fs.mkdirSync(path.join(dir, sub), { recursive: true })
  }
}

function listFiles(sub: string, exts: string[]): string[] {
  const target = path.join(sub)
  if (!fs.existsSync(target)) return []
  return fs
    .readdirSync(target, { withFileTypes: true })
    .filter((e) => e.isFile() && exts.includes(path.extname(e.name).toLowerCase()))
    .map((e) => path.join(target, e.name))
}

function archive(file: string, dir: string, category: Category, outcome: 'done' | 'failed', reason?: string) {
  const destDir = path.join(dir, outcome === 'done' ? `done/${category}` : 'failed')
  fs.mkdirSync(destDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const base = `${stamp}__${path.basename(file)}`
  const dest = path.join(destDir, base)
  try {
    fs.renameSync(file, dest)
  } catch {
    fs.copyFileSync(file, dest)
    fs.rmSync(file, { force: true })
  }
  if (outcome === 'failed' && reason) {
    fs.writeFileSync(`${dest}.reason.txt`, reason, 'utf8')
  }
  attempts.delete(file)
}

function trackedAttempts(file: string): number {
  return attempts.get(file) ?? 0
}

async function processInvoices(
  config: InboxConfig,
  log: FastifyBaseLogger,
  category: 'input' | 'output',
  files: string[],
) {
  if (files.length === 0) return
  const items: Array<{ name: string; xml: string }> = []
  for (const file of files) {
    try {
      items.push({ name: path.basename(file), xml: fs.readFileSync(file, 'utf8') })
    } catch (err) {
      log.warn({ file, err }, 'fin inbox: 读取票据 XML 失败')
      archive(file, config.dir, category, 'failed', `读取失败:${(err as Error).message}`)
    }
  }
  if (items.length === 0) return

  const report = parseEInvoiceXmlBatch(items, { direction: category })
  for (const skip of report.skipped) {
    const file = files.find((f) => path.basename(f) === skip.name)
    if (file) archive(file, config.dir, category, 'failed', `解析跳过:${skip.reason}`)
  }
  for (const warning of report.warnings) log.warn({ warning }, 'fin inbox: 票据解析告警')

  if (report.invoices.length > 0) {
    try {
      const imported = await importInvoices(config.ledgerId, report.invoices, null)
      log.info(
        { ledgerId: config.ledgerId, direction: category, imported },
        'fin inbox: 票据已入库',
      )
      // 被 skipped 的文件已在上面单独归档到 failed;这里剩下的都是本次成功解析并入库的。
      for (const file of files) {
        if (fs.existsSync(file)) archive(file, config.dir, category, 'done')
      }
    } catch (err) {
      for (const file of files) {
        if (!fs.existsSync(file)) continue
        const n = trackedAttempts(file) + 1
        attempts.set(file, n)
        if (n >= MAX_ATTEMPTS) {
          archive(file, config.dir, category, 'failed', `入库失败(${n} 次):${(err as Error).message}`)
        }
      }
      log.error({ err, ledgerId: config.ledgerId }, 'fin inbox: 票据入库失败')
    }
  }
}

async function processBank(config: InboxConfig, log: FastifyBaseLogger) {
  if (!config.bankAccountId) return
  const files = listFiles(path.join(config.dir, 'bank'), ['.csv', '.txt', '.tsv'])
  if (files.length === 0) return
  for (const file of files) {
    try {
      const text = fs.readFileSync(file, 'utf8')
      if (text.includes('\uFFFD')) {
        log.warn({ file }, 'fin inbox: 流水疑似 GBK 未转码,将按乱码处理')
      }
      const report = parseBankStatementText(text, { sourceRef: path.basename(file) })
      if (report.rows.length === 0) {
        const reason = [
          ...report.skipped.map((s) => `${s.line}:${s.reason}`),
          ...report.warnings,
        ].join('; ')
        archive(file, config.dir, 'bank', 'failed', `无有效流水:${reason || '未知'}`)
        continue
      }
      const imported = await importStatements(config.ledgerId, config.bankAccountId, report.rows)
      log.info({ file, imported }, 'fin inbox: 流水已入库')
      archive(file, config.dir, 'bank', 'done')
    } catch (err) {
      const n = trackedAttempts(file) + 1
      attempts.set(file, n)
      if (n >= MAX_ATTEMPTS) {
        archive(file, config.dir, 'bank', 'failed', `解析/入库失败(${n} 次):${(err as Error).message}`)
      }
      log.error({ file, err }, 'fin inbox: 流水处理失败')
    }
  }
}

async function tick(config: InboxConfig, log: FastifyBaseLogger) {
  if (running) return
  running = true
  try {
    ensureDirs(config.dir)
    await processInvoices(config, log, 'input', listFiles(path.join(config.dir, 'input'), ['.xml']))
    await processInvoices(config, log, 'output', listFiles(path.join(config.dir, 'output'), ['.xml']))
    await processBank(config, log)
  } catch (err) {
    log.error({ err }, 'fin inbox: 轮询异常')
  } finally {
    running = false
  }
}

/** 单次扫描(测试与手工补跑用):不做定时,不读 env,直接按给定目录跑一轮。 */
export async function runFinInvoiceInboxOnce(
  config: InboxConfig,
  log: FastifyBaseLogger,
): Promise<void> {
  await tick(config, log)
}

/** 启动票据收件箱守护;未配置即 no-op,返回 false 供启动日志标注。 */
export function startFinInvoiceInboxWorker(log: FastifyBaseLogger): boolean {
  const config = readConfig()
  if (!config) return false
  if (timer) return true
  ensureDirs(config.dir)
  const run = () => {
    void tick(config, log)
  }
  run()
  timer = setInterval(run, config.intervalMs)
  timer.unref?.()
  log.info(
    { dir: config.dir, ledgerId: config.ledgerId, intervalMs: config.intervalMs, bank: Boolean(config.bankAccountId) },
    'fin inbox: 票据收件箱守护已启动',
  )
  return true
}

export function stopFinInvoiceInboxWorker(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
