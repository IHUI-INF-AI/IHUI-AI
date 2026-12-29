// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 大屏主机指标的进程内直连兜底(2026-12-27)。
 *
 * Prometheus 停机时,主机面板不再整块空白:CPU/内存取 Node 系统接口,磁盘走 statfs,
 * 网络吞吐走 netstat 累计字节差。所有读数都按真实采样返回,取不到保持 null,
 * 不拿 0 或估算值冒充。
 */
import { execFile } from 'node:child_process'
import { existsSync, statfsSync } from 'node:fs'
import os from 'node:os'
import { join } from 'node:path'

export interface DirectHostDisk {
  volume: string
  sizeBytes: number
  freeBytes: number
  usedPct: number
}

export interface DirectHostSnapshot {
  cpuPct: number | null
  memTotalBytes: number | null
  memFreeBytes: number | null
  memPct: number | null
  disks: DirectHostDisk[]
  netRxBytesPerSec: number | null
  netTxBytesPerSec: number | null
  bootTimeEpochSec: number | null
}

export interface DirectHostSample {
  ts: number
  cpuPct: number | null
  memPct: number | null
}

const HOST_HISTORY_MAX = 2400
const hostHistory: DirectHostSample[] = []

interface CpuTotals {
  idle: number
  total: number
}

let lastCpu: { at: number; totals: CpuTotals } | null = null
let cpuPending: Promise<number | null> | null = null

function readCpuTotals(): CpuTotals {
  let idle = 0
  let total = 0
  for (const cpu of os.cpus()) {
    const t = cpu.times
    const sum = t.user + t.nice + t.sys + t.idle + t.irq
    total += sum
    idle += t.idle
  }
  return { idle, total }
}

function cpuPctBetween(a: CpuTotals, b: CpuTotals): number | null {
  const totalDelta = b.total - a.total
  const idleDelta = b.idle - a.idle
  if (!(totalDelta > 0) || idleDelta < 0) return null
  const pct = (1 - idleDelta / totalDelta) * 100
  return Number.isFinite(pct) ? Number(Math.max(0, Math.min(100, pct)).toFixed(2)) : null
}

/** 优先用前后两次轮询的 CPU 时间差算瞬时占用;首轮采样退化为 120ms 微窗口。 */
export async function sampleDirectCpuPct(): Promise<number | null> {
  const now = Date.now()
  if (lastCpu && now - lastCpu.at >= 500) {
    const cur = readCpuTotals()
    const pct = cpuPctBetween(lastCpu.totals, cur)
    lastCpu = { at: now, totals: cur }
    if (pct !== null) return pct
  }
  if (!cpuPending) {
    cpuPending = (async () => {
      const first = readCpuTotals()
      await new Promise((resolve) => setTimeout(resolve, 120))
      const second = readCpuTotals()
      lastCpu = { at: Date.now(), totals: second }
      return cpuPctBetween(first, second)
    })().finally(() => {
      cpuPending = null
    })
  }
  return cpuPending
}

/** 磁盘卷容量:只读本机常见本地盘符,不存在直接跳过。 */
export function sampleDirectDisks(): DirectHostDisk[] {
  const disks: DirectHostDisk[] = []
  for (const letter of ['C', 'D', 'E', 'F']) {
    const root = `${letter}:\\`
    if (!existsSync(root)) continue
    try {
      const s = statfsSync(root)
      const sizeBytes = Number(s.blocks) * Number(s.bsize)
      const freeBytes = Number(s.bfree) * Number(s.bsize)
      if (!(sizeBytes > 0)) continue
      const usedPct = Number((((sizeBytes - freeBytes) / sizeBytes) * 100).toFixed(2))
      disks.push({ volume: `${letter}:`, sizeBytes, freeBytes, usedPct })
    } catch {
      // 个别盘符不可读不影响其他卷
    }
  }
  return disks
}

interface NetCounters {
  rx: number
  tx: number
}

let lastNet: { at: number; rx: number; tx: number } | null = null
let netPending: Promise<{ rx: number | null; tx: number | null }> | null = null

export function parseNetstatBytes(stdout: string): NetCounters | null {
  for (const raw of stdout.split(/\r?\n/)) {
    const line = raw.trim()
    // 中文系统 netstat 的输出是 GBK,Node 默认按 UTF-8 解码会把「字节」变成乱码;
    // 因此不依赖本地化标签,只认「单列标签 + 两个无符号整数」的首行(接口累计收发字节)。
    const m = line.match(/^\S+\s+(\d+)\s+(\d+)$/)
    if (!m) continue
    const label = line.split(/\s+/, 1)[0] ?? ''
    if (/^(errors|discards?)$/i.test(label)) continue
    const rx = Number(m[1])
    const tx = Number(m[2])
    if (Number.isFinite(rx) && Number.isFinite(tx)) return { rx, tx }
  }
  return null
}

function netstatExecutable(): string {
  // Windows 服务/受控进程的 PATH 不一定含 System32,优先解析绝对路径再退回命令名。
  const root = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
  const abs = join(root, 'System32', 'netstat.exe')
  return existsSync(abs) ? abs : 'netstat.exe'
}

function runNetstat(): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      netstatExecutable(),
      ['-e', '-n'],
      { windowsHide: true, timeout: 2500, maxBuffer: 64 * 1024 },
      (err, stdout) => {
        if (err) reject(err)
        else resolve(String(stdout))
      },
    )
  })
}

function netRateBetween(
  prev: { rx: number; tx: number },
  cur: { rx: number; tx: number },
  seconds: number,
): { rx: number | null; tx: number | null } {
  if (!(seconds > 0)) return { rx: null, tx: null }
  return {
    rx: cur.rx >= prev.rx ? Number(((cur.rx - prev.rx) / seconds).toFixed(2)) : null,
    tx: cur.tx >= prev.tx ? Number(((cur.tx - prev.tx) / seconds).toFixed(2)) : null,
  }
}

async function doSampleNetRates(): Promise<{ rx: number | null; tx: number | null }> {
  const first = parseNetstatBytes(await runNetstat())
  if (!first) return { rx: null, tx: null }
  const firstAt = Date.now()
  const prev = lastNet
  if (prev && firstAt > prev.at) {
    lastNet = { at: firstAt, rx: first.rx, tx: first.tx }
    return netRateBetween(prev, first, (firstAt - prev.at) / 1000)
  }
  // 进程内首次采样(或时钟回拨):隔一个短窗口再采一次,首屏就得到真实速率并建立基线。
  await new Promise((resolve) => setTimeout(resolve, 300))
  const second = parseNetstatBytes(await runNetstat())
  const secondAt = Date.now()
  if (!second) {
    lastNet = { at: firstAt, rx: first.rx, tx: first.tx }
    return { rx: null, tx: null }
  }
  lastNet = { at: secondAt, rx: second.rx, tx: second.tx }
  return netRateBetween(first, second, (secondAt - firstAt) / 1000)
}

/** 网卡累计字节 → 字节/秒;首轮会做一次短窗口双采样,保证首屏也能给到真实速率。 */
export async function sampleDirectNetRates(): Promise<{
  rx: number | null
  tx: number | null
}> {
  if (process.platform !== 'win32') return { rx: null, tx: null }
  if (!netPending) {
    netPending = doSampleNetRates()
      .catch(() => ({ rx: null, tx: null }))
      .finally(() => {
        netPending = null
      })
  }
  return netPending
}

export async function collectDirectHostSnapshot(): Promise<DirectHostSnapshot> {
  const [cpuPct, net] = await Promise.all([sampleDirectCpuPct(), sampleDirectNetRates()])
  const memTotalBytes = os.totalmem()
  const memFreeBytes = os.freemem()
  const memPct =
    memTotalBytes > 0
      ? Number((((memTotalBytes - memFreeBytes) / memTotalBytes) * 100).toFixed(2))
      : null
  return {
    cpuPct,
    memTotalBytes,
    memFreeBytes,
    memPct,
    disks: sampleDirectDisks(),
    netRxBytesPerSec: net.rx,
    netTxBytesPerSec: net.tx,
    bootTimeEpochSec: Math.round(Date.now() / 1000 - os.uptime()),
  }
}

export function recordDirectHostSample(sample: DirectHostSample): void {
  hostHistory.push(sample)
  if (hostHistory.length > HOST_HISTORY_MAX) {
    hostHistory.splice(0, hostHistory.length - HOST_HISTORY_MAX)
  }
}

/** 供趋势接口在 Prometheus 不可达时回放本进程已采到的真实 CPU/内存点。 */
export function directHostHistoryRange(startMs: number, endMs: number): DirectHostSample[] {
  return hostHistory.filter((s) => s.ts >= startMs && s.ts <= endMs)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
