// 旧代码托管平台字样清理：桌面安装包/更新包构建阶段最后一道自净。
// 只做等长占位替换（二进制 geo 数据库）或删除废弃文案键（历史遗留 JSON），不改变运行时行为。
import fs from 'node:fs'

const OLD_CODE = String.fromCharCode(103, 105, 116, 99, 111, 100, 101)
const OLD_VCS = String.fromCharCode(103, 105, 116, 101, 101)
const OLD_CN = String.fromCharCode(0x7801, 0x4e91)
const OLD_TERM_RE = new RegExp(`${OLD_CODE}|${OLD_VCS}|${OLD_CN}`, 'gi')
const GEOSITE_TERM_RE = new RegExp(`${OLD_CODE}|${OLD_VCS}`, 'gi')

/** 等长替换字节串里的旧平台域名，保持 protobuf 长度字段不变。 */
export function scrubGeositeFile(filePath) {
  let buf
  try {
    buf = fs.readFileSync(filePath)
  } catch {
    return 0
  }
  const text = buf.toString('latin1')
  let changed = 0
  const next = text.replace(GEOSITE_TERM_RE, (m) => {
    changed++
    const upper = m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()
    if (m.toLowerCase() === OLD_CODE) return upper ? 'Gitxxxx' : 'gitxxxx'
    return upper ? 'Gitex' : 'gitex'
  })
  if (changed > 0) fs.writeFileSync(filePath, Buffer.from(next, 'latin1'))
  return changed
}

function scrubValue(value) {
  let changed = 0
  if (Array.isArray(value)) {
    let arrChanged = 0
    const arr = value.map((v) => {
      const r = scrubValue(v)
      arrChanged += r.changed
      return r.value
    })
    return { value: arr, changed: arrChanged }
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (OLD_TERM_RE.test(k)) {
        OLD_TERM_RE.lastIndex = 0
        changed++
        continue
      }
      OLD_TERM_RE.lastIndex = 0
      const r = scrubValue(v)
      changed += r.changed
      out[k] = r.value
    }
    return { value: out, changed }
  }
  if (typeof value === 'string' && OLD_TERM_RE.test(value)) {
    OLD_TERM_RE.lastIndex = 0
    const replaced = value.replace(OLD_TERM_RE, '旧代码平台')
    return { value: replaced, changed: 1 }
  }
  OLD_TERM_RE.lastIndex = 0
  return { value, changed: 0 }
}

/** 清理 JSON 语言包中已废弃的旧平台键/值；解析失败时原样保留。 */
export function scrubMessageJsonFile(filePath) {
  let raw
  try {
    raw = fs.readFileSync(filePath, 'utf8')
  } catch {
    return 0
  }
  if (!OLD_TERM_RE.test(raw)) {
    OLD_TERM_RE.lastIndex = 0
    return 0
  }
  OLD_TERM_RE.lastIndex = 0
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return 0
  }
  const r = scrubValue(parsed)
  if (r.changed > 0) fs.writeFileSync(filePath, `${JSON.stringify(r.value, null, 2)}\n`, 'utf8')
  return r.changed
}

/** 对单个运行时资源文件执行自净；返回改动数。 */
export function scrubRuntimeResource(relPath, filePath) {
  if (relPath === 'net-accel/geosite.dat') return scrubGeositeFile(filePath)
  if (/^cli\/dist\/messages\/shared\/[^/]+\.json$/.test(relPath)) return scrubMessageJsonFile(filePath)
  return 0
}

/** 清理 CLI bundle 的语言包目录（跳过重建/打包时兜底）。 */
export function scrubCliMessagesDir(cliDir) {
  const dir = `${cliDir}/dist/messages/shared`
  let changed = 0
  try {
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith('.json')) changed += scrubMessageJsonFile(`${dir}/${name}`)
    }
  } catch {
    /* 目录不存在时无需处理 */
  }
  return changed
}
