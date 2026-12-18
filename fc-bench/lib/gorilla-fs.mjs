// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BFCL multi-turn 的最小状态机（2026-12-03）。
 *
 * 只实现 GorillaFileSystem 的常用动作，让工具返回真实输出（pwd/cd/ls/cat/grep…），
 * 从而能按「回合结束后的文件系统状态」评分，而不是只比字符串调用集合。
 * 未实现的工具一律 no-op 并返回 ok，避免把「没模拟」误判成模型错。
 */

const norm = (parts) => {
  const out = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return '/' + out.join('/')
}

const split = (p) => p.split('/').filter(Boolean)

export function createState(initialConfig) {
  const root = initialConfig?.GorillaFileSystem?.root ?? {}
  const dirs = new Set(['/'])
  const files = new Map()
  const walk = (node, prefix) => {
    if (!node || typeof node !== 'object') return
    for (const [name, child] of Object.entries(node)) {
      const path = norm([...prefix, name])
      if (child?.type === 'directory') {
        dirs.add(path)
        walk(child.contents ?? {}, [...prefix, name])
      } else if (child?.type === 'file') {
        files.set(path, String(child.content ?? ''))
      }
    }
  }
  walk(root, [])
  // BFCL 的 GorillaFileSystem 默认工作目录是 /workspace（root 下第一个目录）。
  const workspace = [...dirs].find((d) => d.split('/').filter(Boolean).length === 1)
  return { cwd: workspace ?? '/', dirs, files }
}

export function cloneState(state) {
  return { cwd: state.cwd, dirs: new Set(state.dirs), files: new Map(state.files) }
}

const abs = (state, p) => {
  const raw = String(p ?? '')
  return raw.startsWith('/') ? norm(split(raw)) : norm([...split(state.cwd), ...split(raw)])
}

const exists = (state, p) => state.dirs.has(p) || state.files.has(p)
const parentOf = (p) => norm(split(p).slice(0, -1))
const baseOf = (p) => split(p).slice(-1)[0] ?? ''

function listDir(state, dir) {
  const names = new Set()
  const prefix = dir === '/' ? '/' : dir + '/'
  for (const p of [...state.dirs, ...state.files.keys()]) {
    if (p === dir || !p.startsWith(prefix)) continue
    const rest = p.slice(prefix.length)
    if (!rest) continue
    names.add(rest.split('/')[0])
  }
  return [...names].sort()
}

function removeTree(state, p) {
  state.files.delete(p)
  for (const d of [...state.dirs]) {
    if (d === p || d.startsWith(p + '/')) state.dirs.delete(d)
  }
  for (const f of [...state.files.keys()]) {
    if (f.startsWith(p + '/')) state.files.delete(f)
  }
}

function moveTree(state, src, dst) {
  if (state.files.has(src)) {
    const content = state.files.get(src)
    state.files.delete(src)
    state.files.set(dst, content)
    return
  }
  const dirs = [...state.dirs].filter((d) => d === src || d.startsWith(src + '/'))
  for (const d of dirs) {
    state.dirs.delete(d)
    state.dirs.add(dst + d.slice(src.length))
  }
  const files = [...state.files.entries()].filter(([f]) => f.startsWith(src + '/'))
  for (const [f, content] of files) {
    state.files.delete(f)
    state.files.set(dst + f.slice(src.length), content)
  }
}

const ok = (output = 'ok') => ({ ok: true, output: String(output) })

function readFile(state, name) {
  const p = abs(state, name)
  if (!state.files.has(p)) return null
  return state.files.get(p)
}

/** 执行一次工具调用；返回 {ok, output}。未实现/参数不全 → ok，避免误判。 */
export function applyCall(state, name, args = {}) {
  const fn = String(name ?? '')
  const a = args && typeof args === 'object' ? args : {}
  switch (fn) {
    case 'pwd':
      return ok(state.cwd)
    case 'cd': {
      const p = abs(state, a.folder ?? a.path ?? a.dir ?? '')
      if (!state.dirs.has(p)) return ok(`cd: no such directory: ${p}`)
      state.cwd = p
      return ok(p)
    }
    case 'ls': {
      const p = a.a === true || a.a === 'true' ? state.cwd : state.cwd
      return ok(listDir(state, p).join('\n') || '(empty)')
    }
    case 'mkdir': {
      const p = abs(state, a.dir_name ?? a.path ?? a.folder ?? '')
      state.dirs.add(p)
      return ok(`created ${p}`)
    }
    case 'touch': {
      const p = abs(state, a.file_name ?? a.path ?? a.name ?? '')
      if (!state.files.has(p)) state.files.set(p, '')
      return ok(`touched ${p}`)
    }
    case 'mv':
    case 'move': {
      const src = abs(state, a.source ?? a.src ?? '')
      let dst = abs(state, a.destination ?? a.dst ?? '')
      if (state.dirs.has(dst)) dst = norm([...split(dst), baseOf(src)])
      if (!exists(state, src)) return ok(`mv: missing ${src}`)
      moveTree(state, src, dst)
      return ok(`moved ${src} -> ${dst}`)
    }
    case 'cp':
    case 'copy': {
      const src = abs(state, a.source ?? a.src ?? '')
      let dst = abs(state, a.destination ?? a.dst ?? '')
      if (state.dirs.has(dst)) dst = norm([...split(dst), baseOf(src)])
      if (state.files.has(src)) {
        state.files.set(dst, state.files.get(src))
      } else {
        for (const d of [...state.dirs].filter((d) => d === src || d.startsWith(src + '/'))) {
          state.dirs.add(dst + d.slice(src.length))
        }
        for (const [f, c] of [...state.files.entries()].filter(([f]) => f.startsWith(src + '/'))) {
          state.files.set(dst + f.slice(src.length), c)
        }
      }
      return ok(`copied ${src} -> ${dst}`)
    }
    case 'rm':
    case 'delete': {
      const p = abs(state, a.file_name ?? a.path ?? a.name ?? '')
      removeTree(state, p)
      return ok(`removed ${p}`)
    }
    case 'rmdir': {
      const p = abs(state, a.dir_name ?? a.path ?? a.folder ?? '')
      if (!state.dirs.has(p)) return ok(`rmdir: no such directory: ${p}`)
      if (p === '/') return { ok: false, error: 'rmdir: refusing to remove root' }
      const nonEmpty =
        [...state.dirs].some((d) => d.startsWith(p + '/')) ||
        [...state.files.keys()].some((f) => f.startsWith(p + '/'))
      if (nonEmpty) return { ok: false, error: `rmdir: directory not empty: ${p}` }
      state.dirs.delete(p)
      if (state.cwd === p || state.cwd.startsWith(p + '/')) state.cwd = parentOf(p)
      return ok(`removed directory ${p}`)
    }
    case 'cat': {
      const content = readFile(state, a.file_name ?? a.path ?? a.name)
      return ok(content ?? 'cat: file not found')
    }
    case 'echo': {
      const p = abs(state, a.file_name ?? a.path ?? a.name ?? '')
      state.files.set(p, String(a.content ?? ''))
      return ok(`wrote ${p}`)
    }
    case 'grep': {
      const content = readFile(state, a.file_name ?? a.file ?? a.path)
      if (content === null) return ok('grep: file not found')
      const pattern = String(a.pattern ?? '')
      let re
      try {
        re = new RegExp(pattern, 'i')
      } catch {
        re = null
      }
      const hits = content
        .split('\n')
        .filter((line) => (re ? re.test(line) : line.includes(pattern)))
      return ok(hits.join('\n') || '(no matches)')
    }
    case 'sort': {
      const content = readFile(state, a.file_name ?? a.file ?? a.path)
      if (content === null) return ok('sort: file not found')
      return ok(content.split('\n').sort().join('\n'))
    }
    case 'tail': {
      const content = readFile(state, a.file_name ?? a.file ?? a.path)
      if (content === null) return ok('tail: file not found')
      const n = Number(a.lines ?? a.n ?? 10) || 10
      return ok(content.split('\n').slice(-n).join('\n'))
    }
    case 'diff': {
      const left = readFile(state, a.file_name1 ?? a.file1 ?? a.source)
      const right = readFile(state, a.file_name2 ?? a.file2 ?? a.destination)
      if (left === null || right === null) return ok('diff: file not found')
      if (left === right) return ok('(no differences)')
      const l = left.split('\n')
      const r = right.split('\n')
      const max = Math.max(l.length, r.length)
      const lines = []
      for (let i = 0; i < max; i += 1) {
        if (l[i] !== r[i]) lines.push(`- ${l[i] ?? ''}\n+ ${r[i] ?? ''}`)
      }
      return ok(lines.join('\n'))
    }
    case 'wc': {
      const content = readFile(state, a.file_name ?? a.file ?? a.path)
      if (content === null) return ok('wc: file not found')
      const mode = String(a.mode ?? 'l').trim().toLowerCase()
      let count
      let label
      if (['l', 'line', 'lines'].includes(mode)) {
        count = content ? content.split('\n').length : 0
        label = 'lines'
      } else if (['w', 'word', 'words'].includes(mode)) {
        count = content.trim() ? content.trim().split(/\s+/).length : 0
        label = 'words'
      } else {
        count = Buffer.byteLength(content, 'utf8')
        label = 'characters'
      }
      return ok(`${count} ${label}`)
    }
    case 'du': {
      const root = state.cwd.replace(/\/+$/, '') || '/'
      let total = 0
      for (const [p, content] of state.files.entries()) {
        if (p === root || p.startsWith(`${root}/`)) total += Buffer.byteLength(content, 'utf8')
      }
      let text
      if (a.human_readable) {
        if (total < 1024) text = `${total}B`
        else if (total < 1024 * 1024) text = `${(total / 1024).toFixed(1)}K`
        else text = `${(total / (1024 * 1024)).toFixed(1)}M`
      } else {
        text = `${total} bytes`
      }
      return ok(text)
    }
    case 'find': {
      const needle = String(a.name ?? a.pattern ?? '')
      const hits = [...state.files.keys()].filter((p) => p.includes(needle))
      return ok(hits.join('\n') || '(not found)')
    }
    default:
      return ok('ok')
  }
}

export function snapshot(state) {
  return {
    cwd: state.cwd,
    dirs: [...state.dirs].sort(),
    files: [...state.files.entries()].sort(([a], [b]) => a.localeCompare(b)),
  }
}

export function statesEqual(a, b) {
  return JSON.stringify(snapshot(a)) === JSON.stringify(snapshot(b))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
