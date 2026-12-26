// 边缘匿名动态资产共享盘缓存：公开匿名页的 flight / flight-live 与 i18n 脚本按内容哈希命名，
// 落盘后 443 主源（IHUI-LOCAL-EDGE）与 8443 备源（IHUI-PUBLIC-EDGE）可互相读取；
// 既消除入口转发器竞速/故障切换时的跨实例 404，也让进程重启后浏览器/Service Worker
// 已缓存的旧 HTML 仍能取回对应哈希的脚本。登录态管理/教务外壳资产只留进程内存，禁止写入本目录。
import crypto from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { promises as fsp } from 'node:fs'
import { join } from 'node:path'

const KIND_RULES = {
  flight: { dir: 'flight', re: /^flight-[0-9a-f]{12}\.js$/, algo: 'sha1', hexLen: 12, maxBytes: 4 * 1024 * 1024 },
  'flight-live': { dir: 'flight-live', re: /^flight-[0-9a-f]{24}\.js$/, algo: 'sha256', hexLen: 24, maxBytes: 4 * 1024 * 1024 },
  i18n: { dir: 'i18n', re: /^i18n-[0-9a-f]{12}\.js$/, algo: 'sha256', hexLen: 12, maxBytes: 4 * 1024 * 1024 },
}
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024 * 1024

function contentHashMatches(kind, name, raw) {
  const rule = KIND_RULES[kind]
  if (!rule || !Buffer.isBuffer(raw) || !rule.re.test(name)) return false
  const expected = name.slice(name.indexOf('-') + 1, -3)
  const actual = crypto.createHash(rule.algo).update(raw).digest('hex').slice(0, rule.hexLen)
  return expected === actual
}

/**
 * @param {{ dir?: string, ttlMs?: number, maxBytes?: number, log?: (msg: string) => void }} [options]
 */
export function createSharedEdgeAssetStore(options = {}) {
  const dir = String(options.dir || '').trim()
  const ttlMs = Number.isFinite(Number(options.ttlMs)) && Number(options.ttlMs) > 0 ? Number(options.ttlMs) : DEFAULT_TTL_MS
  const maxBytes = Number.isFinite(Number(options.maxBytes)) && Number(options.maxBytes) > 0 ? Number(options.maxBytes) : DEFAULT_MAX_BYTES
  const log = typeof options.log === 'function' ? options.log : () => {}
  const enabled = Boolean(dir)

  function filePathOf(kind, name) {
    const rule = KIND_RULES[kind]
    if (!enabled || !rule || !rule.re.test(name)) return ''
    return join(dir, rule.dir, name)
  }

  // 同步原子落盘：调用发生在注册资产的位置，返回前文件已可见，保证另一实例立刻能读取。
  function persist(kind, name, raw) {
    const file = filePathOf(kind, name)
    if (!file || !contentHashMatches(kind, name, raw)) return false
    const kindDir = join(dir, KIND_RULES[kind].dir)
    let tmp = ''
    try {
      mkdirSync(kindDir, { recursive: true })
      try {
        const st = statSync(file)
        if (st.isFile() && st.size === raw.length) return true
      } catch {}
      tmp = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
      writeFileSync(tmp, raw, { mode: 0o600 })
      try {
        renameSync(tmp, file)
      } catch (err) {
        // Windows 上目标存在/被杀软瞬时占用时 rename 可能失败：同尺寸视为已写入，否则清掉坏文件后重命名。
        try {
          const st = statSync(file)
          if (st.isFile() && st.size === raw.length) return true
        } catch {}
        try { rmSync(file, { force: true }) } catch {}
        renameSync(tmp, file)
      }
      return true
    } catch (err) {
      log(`shared asset persist failed ${kind}/${name}: ${err && err.message ? err.message : err}`)
      return false
    } finally {
      if (tmp) { try { rmSync(tmp, { force: true }) } catch {} }
    }
  }

  function load(kind, name) {
    const file = filePathOf(kind, name)
    if (!file) return null
    let st
    try { st = statSync(file) } catch { return null }
    if (!st.isFile() || st.size <= 0 || st.size > KIND_RULES[kind].maxBytes) return null
    let raw
    try { raw = readFileSync(file) } catch { return null }
    if (!contentHashMatches(kind, name, raw)) {
      log(`shared asset hash mismatch, drop ${kind}/${name}`)
      try { rmSync(file, { force: true }) } catch {}
      return null
    }
    return raw
  }

  async function prune() {
    const summary = { removed: 0, bytesFreed: 0, kept: 0, bytes: 0 }
    if (!enabled) return summary
    try {
      const now = Date.now()
      const entries = []
      for (const rule of Object.values(KIND_RULES)) {
        const kindDir = join(dir, rule.dir)
        let names = []
        try { names = await fsp.readdir(kindDir) } catch { continue }
        for (const name of names) {
          if (!rule.re.test(name)) continue
          const file = join(kindDir, name)
          try {
            const st = await fsp.stat(file)
            if (!st.isFile() || st.size <= 0) continue
            entries.push({ file, size: st.size, mtimeMs: st.mtimeMs || 0 })
          } catch {}
        }
      }
      const alive = []
      for (const item of entries) {
        if (now - item.mtimeMs > ttlMs) {
          try { await fsp.unlink(item.file); summary.removed += 1; summary.bytesFreed += item.size } catch {}
        } else {
          alive.push(item)
          summary.kept += 1
          summary.bytes += item.size
        }
      }
      if (summary.bytes > maxBytes) {
        alive.sort((a, b) => a.mtimeMs - b.mtimeMs)
        const target = Math.floor(maxBytes * 0.9)
        for (const item of alive) {
          if (summary.bytes <= target) break
          try {
            await fsp.unlink(item.file)
            summary.removed += 1
            summary.bytesFreed += item.size
            summary.bytes -= item.size
            summary.kept = Math.max(0, summary.kept - 1)
          } catch {}
        }
      }
    } catch (err) {
      log(`shared asset prune failed: ${err && err.message ? err.message : err}`)
    }
    return summary
  }

  return { persist, load, prune, contentHashMatches, dir }
}

export { KIND_RULES, DEFAULT_TTL_MS, DEFAULT_MAX_BYTES }