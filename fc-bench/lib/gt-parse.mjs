// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BFCL ground_truth 调用串解析（2026-12-12 单源抽出）。
 *
 * 旧实现把 `cd(folder='document')` 的 `folder='document'` 直接塞进 JSON.parse，
 * 生成 `{folder="document"}`；JSON 对象的键必须带引号，解析必然失败退回 `{}`。
 * 结果是 ground_truth 的每一步都以空参数执行，期望状态被系统性写坏（base_0 会把
 * `/workspace` 移成 `/workspace/workspace`），所有模型都被压低分。这不是模型读数，
 * 是评测口径错误；本模块把解析收成单一实现并自带自检。
 */

const POSITIONAL = {
  cd: ['folder'],
  mkdir: ['dir_name'],
  touch: ['file_name'],
  mv: ['source', 'destination'],
  cp: ['source', 'destination'],
  rm: ['file_name'],
  cat: ['file_name'],
  echo: ['content', 'file_name'],
  grep: ['file_name', 'pattern'],
  sort: ['file_name'],
  tail: ['file_name', 'lines'],
  diff: ['file_name1', 'file_name2'],
  find: ['name'],
  pwd: [],
  ls: ['a'],
}

/** 标量归一：布尔/整数/小数还原类型；其余保持字符串。 */
function coerceValue(raw) {
  const text = String(raw ?? '').trim()
  if (text === 'True' || text === 'true') return true
  if (text === 'False' || text === 'false') return false
  if (/^-?\d+$/.test(text)) return Number(text)
  if (/^-?\d+\.\d+$/.test(text)) return Number(text)
  return text
}

export function parseGtCall(call) {
  const m = String(call).match(/^([A-Za-z0-9_]+)\((.*)\)$/s)
  if (!m) return null
  const [, name, raw] = m
  const body = raw.trim()
  if (!body) return { name, args: {} }
  if (body.includes('=')) {
    const args = {}
    const re = /([A-Za-z_][A-Za-z0-9_]*)\s*=\s*('([^']*)'|"([^"]*)"|([^,]+))/g
    let hit
    while ((hit = re.exec(body))) {
      const value = (hit[3] ?? hit[4] ?? hit[5] ?? '').trim()
      args[hit[1]] = coerceValue(value.replace(/^['"]|['"]$/g, '').trim())
    }
    return { name, args }
  }
  const values = [...body.matchAll(/'([^']*)'|"([^"]*)"|([^,]+)/g)]
    .map((x) => (x[1] ?? x[2] ?? x[3] ?? '').trim())
    .filter((x) => x !== '')
  const keys = POSITIONAL[name] ?? []
  const args = {}
  values.forEach((v, i) => {
    if (keys[i]) args[keys[i]] = coerceValue(v)
  })
  return { name, args }
}

/** 解析必须真的产出参数；空参数会让期望状态静默损坏。 */
export function assertGtParser() {
  const cases = [
    ["cd(folder='document')", 'cd', 'folder', 'document'],
    ["mv(source='a.pdf', destination='temp')", 'mv', 'source', 'a.pdf'],
    ["echo(content='a, b', file_name='x.txt')", 'echo', 'content', 'a, b'],
    ["grep(file_name='a.pdf', pattern='budget analysis')", 'grep', 'pattern', 'budget analysis'],
    ["sort('a.pdf')", 'sort', 'file_name', 'a.pdf'],
    ["pwd()", 'pwd', '', ''],
  ]
  for (const [raw, name, key, want] of cases) {
    const got = parseGtCall(raw)
    if (!got || got.name !== name) {
      throw new Error(`GT parser self-check failed: ${raw} -> ${JSON.stringify(got)}`)
    }
    if (key && got.args[key] !== want) {
      throw new Error(`GT parser self-check failed: ${raw} -> ${JSON.stringify(got)}`)
    }
  }
  return true
}

assertGtParser()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
