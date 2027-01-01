// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// IHUI-AI WAL 归档守护（PITR 增量链）
// 职责：
//   1) 保证 pg_receivewal 常驻，把 PostgreSQL 运行中产生的 WAL 段持续落到 <DevEnvRoot>\pg_archives；
//   2) 把新完成的 WAL 段按 IHUIBAK1 格式（AES-256-CBC + PBKDF2-HMAC-SHA256 10 万次）加密后
//      同步到百度网盘同步目录同级 prod-wal（只增不删，密文落盘）。
// 用法：
//   node scripts/pg-wal-guard.mjs          常驻守护（单实例锁，每 20 秒巡检一次）
//   node scripts/pg-wal-guard.mjs --once   单次同步：确保接收进程在跑 + 补齐网盘 WAL 缺口后退出
// 环境变量（均有本机默认值）：IHUI_DEVENV_ROOT / IHUI_BACKUP_CLOUD_DIR / IHUI_PG_BIN_DIR /
//   IHUI_WAL_GUARD_INTERVAL_MS / IHUI_PG_PORT / IHUI_PG_SUPERUSER
import { spawn, spawnSync } from 'node:child_process'
import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'
import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
  writeSync,
} from 'node:fs'
import { dirname, join, parse as parsePath, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { pad2 as pad } from './lib/pad.mjs'

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const REPO_ROOT = resolve(dirname(SCRIPT_PATH), '..')
const MAGIC = 'IHUIBAK1'
const SLOT_NAME = 'ihui_wal_slot'
const PG_USER = process.env.IHUI_PG_SUPERUSER || 'ihui'
const LOOP_INTERVAL_MS = Math.max(5000, Number(process.env.IHUI_WAL_GUARD_INTERVAL_MS || 20000))
const LOCK_STALE_MS = 10 * 60 * 1000
const WAL_NAME_RE = /^[0-9A-F]{24}$/
const HISTORY_NAME_RE = /^[0-9A-F]{8}\.history$/

export function isCompletedWalName(name) {
  return WAL_NAME_RE.test(name) || HISTORY_NAME_RE.test(name)
}

export function expectedEncryptedLength(plainLength) {
  return 40 + plainLength + (16 - (plainLength % 16))
}

function keyFromHex(hex) {
  const clean = String(hex || '').trim()
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) throw new Error('备份加密密钥格式不对（应为 64 位十六进制）')
  return Buffer.from(clean, 'hex')
}

export function encryptBuffer(plain, keyHex) {
  const key = keyFromHex(keyHex)
  const salt = randomBytes(16)
  const iv = randomBytes(16)
  const derived = pbkdf2Sync(key, salt, 100000, 32, 'sha256')
  const cipher = createCipheriv('aes-256-cbc', derived, iv)
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([Buffer.from(MAGIC, 'ascii'), salt, iv, ciphertext])
}

export function decryptBuffer(packed, keyHex) {
  if (!Buffer.isBuffer(packed) || packed.length < 32) throw new Error('密文不完整')
  if (packed.subarray(0, 8).toString('ascii') !== MAGIC) throw new Error('密文魔数不符')
  const key = keyFromHex(keyHex)
  const salt = packed.subarray(8, 24)
  const iv = packed.subarray(24, 40)
  const derived = pbkdf2Sync(key, salt, 100000, 32, 'sha256')
  const decipher = createDecipheriv('aes-256-cbc', derived, iv)
  return Buffer.concat([decipher.update(packed.subarray(40)), decipher.final()])
}

function resolveDevEnvRoot() {
  if (process.env.IHUI_DEVENV_ROOT) return resolve(process.env.IHUI_DEVENV_ROOT)
  const driveRoot = parsePath(resolve(REPO_ROOT)).root
  return join(driveRoot, 'DevEnv')
}

function resolveCloudRoot(cloudDir) {
  const base = parsePath(resolve(cloudDir)).base
  if (base === 'prod-daily') return dirname(resolve(cloudDir))
  return resolve(cloudDir)
}

function readPgPort(projectRoot, devEnvRoot) {
  if (process.env.IHUI_PG_PORT) return String(process.env.IHUI_PG_PORT).trim()
  for (const envFile of [join(projectRoot, '.env'), join(devEnvRoot, 'ihui-prod', '.env')]) {
    try {
      const text = readFileSync(envFile, 'utf8')
      const m = /^DB_PORT=(.+)$/m.exec(text)
      if (m && m[1].trim()) return m[1].trim()
    } catch {
      // .env 不在这个位置就继续试下一个
    }
  }
  return '8810'
}

function resolvePgBinDir(devEnvRoot) {
  const candidates = []
  if (process.env.IHUI_PG_BIN_DIR) candidates.push(process.env.IHUI_PG_BIN_DIR)
  candidates.push(join(devEnvRoot, 'runtimes', 'pgsql', 'bin'))
  const pf = process.env.ProgramFiles
  if (pf) {
    const pgRoot = join(pf, 'PostgreSQL')
    try {
      const dirs = readdirSync(pgRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort((a, b) => Number(b.replace(/\D/g, '') || 0) - Number(a.replace(/\D/g, '') || 0))
      for (const d of dirs) candidates.push(join(pgRoot, d, 'bin'))
    } catch {
      // Program Files\PostgreSQL 不存在时跳过
    }
  }
  for (const dir of candidates) {
    if (existsSync(join(dir, 'pg_receivewal.exe'))) return dir
  }
  throw new Error(`找不到 pg_receivewal.exe（已尝试：${candidates.join(' | ') || '(无候选)'}）`)
}

function resolveReceiverExe(devEnvRoot) {
  return join(resolvePgBinDir(devEnvRoot), 'pg_receivewal.exe')
}

function resolveCloudDirSetting() {
  if (process.env.IHUI_BACKUP_CLOUD_DIR) return process.env.IHUI_BACKUP_CLOUD_DIR
  const candidates = [
    join(homedir(), 'Documents', 'BaiduSyncdisk', 'IHUI-PG-BACKUP', 'prod-daily'),
    'C:\\Users\\admin\\Documents\\BaiduSyncdisk\\IHUI-PG-BACKUP\\prod-daily',
    'D:\\BaiduSyncdisk\\IHUI-PG-BACKUP\\prod-daily',
  ]
  for (const cand of candidates) {
    if (existsSync(dirname(resolveCloudRoot(cand)))) return cand
  }
  return candidates[1]
}

function setupPaths() {
  const devEnvRoot = resolveDevEnvRoot()
  const cloudDirSetting = resolveCloudDirSetting()
  const cloudRoot = resolveCloudRoot(cloudDirSetting)
  return {
    devEnvRoot,
    walDir: join(devEnvRoot, 'pg_archives'),
    stagingDir: join(devEnvRoot, 'backups', 'wal-staging'),
    logsDir: join(devEnvRoot, 'logs'),
    guardLog: join(devEnvRoot, 'logs', 'pg-wal-guard.log'),
    receiverLog: join(devEnvRoot, 'logs', 'pg-wal-receiver.log'),
    lockFile: join(devEnvRoot, 'logs', 'pg-wal-guard.lock'),
    keyFile: join(devEnvRoot, 'secrets', 'backup_encryption_key.txt'),
    pgPasswordFile: join(devEnvRoot, 'secrets', 'pg_password.txt'),
    stateFile: join(devEnvRoot, 'logs', 'pg-wal-guard.state.json'),
    cloudWalDir: join(cloudRoot, 'prod-wal'),
    port: readPgPort(REPO_ROOT, devEnvRoot),
  }
}

let PATHS = null
function paths() {
  if (!PATHS) PATHS = setupPaths()
  return PATHS
}

function formatLocalTime(date = new Date()) {
  const off = -date.getTimezoneOffset()
  const sign = off >= 0 ? '+' : '-'
  const abs = Math.abs(off)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

function appendLog(line) {
  try {
    const p = paths()
    mkdirSync(p.logsDir, { recursive: true })
    writeFileSync(p.guardLog, `[${formatLocalTime()}] ${line}\r\n`, { flag: 'a', encoding: 'utf8' })
  } catch {
    // 日志写不了不打断归档；下面 stderr 兜底（守护进程通常被重定向到空）
  }
}

function redact(text) {
  return String(text || '')
    .replace(/(password|token|secret)=[^\s]+/gi, '$1=[已脱敏]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

function readRequiredSecret(file, label) {
  if (!existsSync(file)) throw new Error(`缺少${label}文件：${file}`)
  const value = readFileSync(file, 'utf8').trim()
  if (!value) throw new Error(`${label}文件为空：${file}`)
  return value
}

/**
 * 列出所有 pg_receivewal.exe 的 PID（tasklist CSV 输出解析）。
 * 返回 { ok: true, pids: number[] }；tasklist 取不到（高负载下 15s 可能超时）⇒ { ok: false }。
 */
export function parseReceiverPids(output) {
  const pids = []
  for (const line of String(output || '').split(/\r?\n/)) {
    const m = /^"pg_receivewal\.exe","(\d+)"/i.exec(line.trim())
    if (m) pids.push(Number(m[1]))
  }
  return pids
}

/**
 * 纯判据：拿到进程表探针后该怎么处置接收进程。
 *   unknown = 查不到进程表 ⇒ 本轮不拉（下一轮再查；绝不靠猜再加一个）
 *   spawn   = 真的 0 个 ⇒ 拉一个
 *   none    = 正好 1 个 ⇒ 不动
 *   dedupe  = 多于 1 个 ⇒ 全清掉再拉一个
 * 立因（2027-01-02）：旧实现 tasklistHasReceiver() 把「tasklist 超时/失败」当「没有接收进程」⇒ 再拉一个；
 * 而 pg_receivewal 抢不到复制槽时不会退出，每 5 秒重连一次（"replication slot is active for PID …"）
 * ⇒ 实测堆到 23 个（只 1 个持槽，其余 22 个空转刷屏）+ pg-wal-receiver.log 158MB + 对 PG 持续建连。
 */
export function decideReceiverAction(probe) {
  if (!probe || !probe.ok) return 'unknown'
  const n = Array.isArray(probe.pids) ? probe.pids.length : 0
  if (n === 0) return 'spawn'
  if (n === 1) return 'none'
  return 'dedupe'
}

function listReceiverPids() {
  const tasklist = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tasklist.exe')
  const r = spawnSync(tasklist, ['/FI', 'IMAGENAME eq pg_receivewal.exe', '/FO', 'CSV', '/NH'], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
  })
  if (r.error || r.status !== 0) return { ok: false, pids: [] }
  return { ok: true, pids: parseReceiverPids(r.stdout) }
}

function killReceivers(pids) {
  const taskkill = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe')
  let killed = 0
  for (const pid of pids) {
    const r = spawnSync(taskkill, ['/F', '/PID', String(pid)], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
    if (r.status === 0) killed += 1
  }
  return killed
}

function readSlotState() {
  const p = paths()
  const password = readRequiredSecret(p.pgPasswordFile, '数据库超管口令')
  const psql = join(resolvePgBinDir(p.devEnvRoot), 'psql.exe')
  if (!existsSync(psql)) throw new Error(`找不到 psql.exe：${psql}`)
  const r = spawnSync(
    psql,
    [
      '-w', '-h', 'localhost', '-p', p.port, '-U', PG_USER, '-d', 'postgres', '-At',
      '-c', `SELECT coalesce(active::text,'') || '|' || coalesce(wal_status,'') FROM pg_replication_slots WHERE slot_name='${SLOT_NAME}';`,
    ],
    { env: { ...process.env, PGPASSWORD: password }, encoding: 'utf8', windowsHide: true, timeout: 15000 },
  )
  if (r.error || r.status !== 0) {
    throw new Error(`复制槽状态查询失败 exit=${r.status}：${redact(`${r.stdout || ''} ${r.stderr || ''}`)}`)
  }
  const out = String(r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || ''
  if (!out) throw new Error(`复制槽 ${SLOT_NAME} 不存在`)
  const [activeRaw, walStatus] = out.split('|')
  const active = activeRaw === 'true' ? 't' : activeRaw === 'false' ? 'f' : activeRaw
  if (active !== 't' || !walStatus || walStatus === 'lost') {
    throw new Error(`复制槽 ${SLOT_NAME} 不健康（active=${active || '?'}, wal_status=${walStatus || '?'}）`)
  }
  return { active, walStatus }
}

function sleepSync(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(1, ms))
  } catch {
    // SharedArrayBuffer 不可用时退化为忙等
    const until = Date.now() + ms
    while (Date.now() < until) {
      /* spin */
    }
  }
}

/**
 * 复制槽健康轮询(2027-01-01 立)。
 * 立因:ensureWalReceiver() 刚拉起的 pg_receivewal 需要一段时间才连上 PG 并把
 * 复制槽置为 active=t;旧实现拉起后立即 readSlotState() ⇒ 读到 active=f
 * 直接判「复制槽不健康」exit 1,备份环的「WAL 归档单次同步」随之整轮失败并寄出
 * 「数据库备份失败」告警(实测 2027-01-01 02:03/02:44 两轮:备份本身 1.6GB 成功,
 * 只因这个竞态被记成失败)。这里在超时内轮询,槽真激活才返回;超时仍不健康才抛错。
 */
export function pollHealthySlot(readSlot, { timeoutMs = 15000, intervalMs = 500, sleepMs = sleepSync, now = () => Date.now() } = {}) {
  const until = now() + timeoutMs
  let lastErr = null
  for (;;) {
    try {
      return readSlot()
    } catch (e) {
      lastErr = e
    }
    if (now() >= until) throw lastErr
    sleepMs(intervalMs)
  }
}

function writeState(patch) {
  const p = paths()
  const target = p.stateFile
  const staging = `${target}.${process.pid}.tmp`
  try {
    mkdirSync(p.logsDir, { recursive: true })
    writeFileSync(staging, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), ...patch }, null, 2))
    renameSync(staging, target)
  } catch {
    try {
      rmSync(staging, { force: true })
    } catch {
      // 忽略暂存清理失败
    }
  }
}

export function isGuardStateFresh(state, nowMs, maxAgeMs = 15 * 60 * 1000) {
  if (!state || typeof state !== 'object') return false
  if (state.lastError) return false
  if (state.active !== 't' || !state.walStatus || state.walStatus === 'lost') return false
  const lastOk = Date.parse(state.lastSuccessAt || '')
  if (!Number.isFinite(lastOk)) return false
  return nowMs - lastOk <= maxAgeMs && lastOk <= nowMs + 60 * 1000
}

function readState() {
  const p = paths()
  try {
    return JSON.parse(readFileSync(p.stateFile, 'utf8'))
  } catch {
    return null
  }
}

function ensureWalReceiver() {
  const p = paths()
  const probe = listReceiverPids()
  const action = decideReceiverAction(probe)
  if (action === 'unknown') return { started: false, unknown: true }
  if (action === 'none') return { started: false }
  if (action === 'dedupe') {
    const killed = killReceivers(probe.pids)
    appendLog(`发现 ${probe.pids.length} 个重复 pg_receivewal(只有 1 个能持复制槽,其余只会每 5 秒重连刷屏)⇒ 已结束 ${killed} 个,重新拉起单个接收进程`)
  }
  const password = readRequiredSecret(p.pgPasswordFile, '数据库超管口令')
  const exe = resolveReceiverExe(p.devEnvRoot)
  mkdirSync(p.walDir, { recursive: true })
  mkdirSync(p.logsDir, { recursive: true })
  const env = { ...process.env, PGPASSWORD: password }
  const common = ['-D', p.walDir, '-S', SLOT_NAME, '-h', 'localhost', '-p', p.port, '-U', PG_USER, '-w']
  const create = spawnSync(exe, [...common, '--create-slot', '--if-not-exists'], {
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30000,
  })
  if (create.error || create.status !== 0) {
    throw new Error(`创建/确认复制槽失败 exit=${create.status}：${redact(`${create.stdout || ''} ${create.stderr || ''}`)}`)
  }
  const fdOut = openSync(p.receiverLog, 'a')
  const fdErr = openSync(p.receiverLog, 'a')
  let child
  try {
    child = spawn(exe, [...common, '--synchronous', '-s', '10', '--verbose'], {
      env,
      detached: true,
      windowsHide: true,
      stdio: ['ignore', fdOut, fdErr],
    })
  } finally {
    closeSync(fdOut)
    closeSync(fdErr)
  }
  child.unref()
  appendLog(`已拉起 WAL 接收进程 pg_receivewal pid=${child.pid}（目录 ${p.walDir}，复制槽 ${SLOT_NAME}）`)
  return { started: true, pid: child.pid }
}

function syncWalOnce() {
  const p = paths()
  mkdirSync(p.walDir, { recursive: true })
  mkdirSync(p.stagingDir, { recursive: true })
  mkdirSync(p.cloudWalDir, { recursive: true })
  const keyHex = readRequiredSecret(p.keyFile, '备份加密密钥')
  const names = readdirSync(p.walDir, { withFileTypes: true })
    .filter((d) => d.isFile() && isCompletedWalName(d.name))
    .map((d) => d.name)
    .sort()
  let uploaded = 0
  let skipped = 0
  for (const name of names) {
    const src = join(p.walDir, name)
    const dst = join(p.cloudWalDir, `${name}.enc`)
    let srcSize
    try {
      srcSize = statSync(src).size
    } catch {
      continue
    }
    if (srcSize <= 0) continue
    const wantLen = expectedEncryptedLength(srcSize)
    if (existsSync(dst)) {
      let dstSize = -1
      try {
        dstSize = statSync(dst).size
      } catch {
        dstSize = -1
      }
      if (dstSize === wantLen) {
        skipped += 1
        continue
      }
      // 网盘侧长度不对（残留/写坏）：删掉重传，不留假密文
      try {
        rmSync(dst, { force: true })
      } catch {
        // 被同步客户端短暂占用时，下一次巡检再试
        skipped += 1
        continue
      }
    }
    const plain = readFileSync(src)
    const packed = encryptBuffer(plain, keyHex)
    if (packed.length !== wantLen) throw new Error(`密文长度不对：${name} 期望 ${wantLen} 实得 ${packed.length}`)
    const staging = join(p.stagingDir, `${name}.${process.pid}.enc.staging`)
    const fd = openSync(staging, 'w')
    try {
      writeSync(fd, packed)
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
    if (existsSync(dst)) {
      rmSync(dst, { force: true })
    }
    try {
      renameSync(staging, dst)
    } catch (e) {
      if (e && e.code === 'EXDEV') {
        copyFileSync(staging, dst)
        rmSync(staging, { force: true })
      } else {
        rmSync(staging, { force: true })
        throw e
      }
    }
    if (!existsSync(dst) || statSync(dst).size !== wantLen) {
      throw new Error(`网盘 WAL 密文回读校验失败：${dst}`)
    }
    uploaded += 1
    appendLog(`WAL 已加密同步网盘：${name}（${srcSize} B → 密文 ${wantLen} B）`)
  }
  return { total: names.length, uploaded, skipped }
}

function acquireLock(lockFile) {
  mkdirSync(dirname(lockFile), { recursive: true })
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(lockFile, 'wx')
      try {
        writeSync(fd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }))
      } finally {
        closeSync(fd)
      }
      return {
        ok: true,
        heartbeat: () => {
          try {
            const now = new Date()
            utimesSync(lockFile, now, now)
          } catch {
            // 心跳失败不影响主循环
          }
        },
        release: () => {
          try {
            unlinkSync(lockFile)
          } catch {
            // 已被清掉也无妨
          }
        },
      }
    } catch (e) {
      if (!e || e.code !== 'EEXIST') throw e
      let stale = false
      try {
        const st = statSync(lockFile)
        if (Date.now() - st.mtimeMs > LOCK_STALE_MS) {
          stale = true
        } else {
          const info = JSON.parse(readFileSync(lockFile, 'utf8'))
          const pid = Number(info.pid)
          if (!Number.isInteger(pid) || pid <= 0) {
            stale = Date.now() - st.mtimeMs > 60000
          } else {
            try {
              process.kill(pid, 0)
              stale = false
            } catch (killErr) {
              // EPERM = 另一个用户的活进程（例如 SYSTEM），按存活处理
              stale = Boolean(killErr && killErr.code === 'ESRCH')
            }
          }
        }
      } catch {
        stale = true
      }
      if (!stale) return { ok: false }
      try {
        unlinkSync(lockFile)
      } catch {
        // 另一个进程刚清掉
      }
    }
  }
  return { ok: false }
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}

async function runLoop() {
  const p = paths()
  const lock = acquireLock(p.lockFile)
  if (!lock.ok) return 0
  let lastError = ''
  let lastErrorAt = 0
  const onSignal = () => {
    lock.release()
    process.exit(0)
  }
  process.on('SIGTERM', onSignal)
  process.on('SIGINT', onSignal)
  process.on('exit', () => lock.release())
  appendLog(`WAL 守护进程启动 pid=${process.pid}，巡检间隔 ${LOOP_INTERVAL_MS}ms，网盘目录 ${p.cloudWalDir}`)
  let lastSuccessAt = null
  for (;;) {
    let slot = null
    try {
      ensureWalReceiver()
      slot = pollHealthySlot(readSlotState)
      const r = syncWalOnce()
      if (r.uploaded > 0) appendLog(`本轮同步 WAL ${r.uploaded} 份，已到位 ${r.skipped} 份，本地完成段 ${r.total} 份`)
      lastSuccessAt = new Date().toISOString()
      writeState({ lastSuccessAt, active: slot.active, walStatus: slot.walStatus })
      lastError = ''
    } catch (e) {
      const msg = redact(e && e.message ? e.message : String(e))
      const now = Date.now()
      if (msg !== lastError || now - lastErrorAt > 5 * 60 * 1000) {
        appendLog(`[ERROR] WAL 守护本轮异常：${msg}`)
        lastError = msg
        lastErrorAt = now
      }
      writeState({
        lastSuccessAt,
        active: slot ? slot.active : null,
        walStatus: slot ? slot.walStatus : null,
        lastError: msg,
      })
    }
    lock.heartbeat()
    await sleep(LOOP_INTERVAL_MS)
  }
}

function runOnce() {
  const p = paths()
  const lock = acquireLock(p.lockFile)
  if (!lock.ok) {
    const state = readState()
    if (isGuardStateFresh(state, Date.now())) {
      appendLog(`已有 WAL 守护进程在运行且健康（最近成功 ${state.lastSuccessAt}，槽 ${state.active}|${state.walStatus}），本轮跳过`)
      return 0
    }
    appendLog(
      `[ERROR] 守护进程持有锁但健康状态不新鲜（最近成功 ${state?.lastSuccessAt || '无'}，错误 ${state?.lastError || '无'}），需人工看 ${p.guardLog}`,
    )
    return 1
  }
  const prevState = readState()
  try {
    const st = ensureWalReceiver()
    const slot = pollHealthySlot(readSlotState)
    const r = syncWalOnce()
    const nowIso = new Date().toISOString()
    writeState({ lastSuccessAt: nowIso, active: slot.active, walStatus: slot.walStatus })
    appendLog(`单次同步完成：${st.started ? '已拉起接收进程' : '接收进程已在运行'}，槽 ${slot.active}|${slot.walStatus}，新上传 ${r.uploaded} 份，已到位 ${r.skipped} 份，本地完成段 ${r.total} 份`)
    return 0
  } catch (e) {
    const msg = redact(e && e.message ? e.message : String(e))
    appendLog(`[ERROR] 单次同步失败：${msg}`)
    writeState({ lastSuccessAt: prevState?.lastSuccessAt || null, active: null, walStatus: null, lastError: msg })
    return 1
  } finally {
    lock.release()
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(SCRIPT_PATH)
if (isMain) {
  if (process.platform !== 'win32') {
    console.error('pg-wal-guard 仅支持 Windows（依赖 tasklist 与 pg_receivewal.exe）')
    process.exit(2)
  }
  if (process.argv.includes('--once')) {
    process.exit(runOnce())
  }
  runLoop()
    .then((code) => process.exit(code))
    .catch((e) => {
      appendLog(`[ERROR] 守护进程异常退出：${redact(e && e.message ? e.message : String(e))}`)
      process.exit(1)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
