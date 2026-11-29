import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const run = (args, t = 60000) => spawnSync('node', args, { encoding: 'utf8', cwd: root, timeout: t })
// 1) AGENTS 体积门
let r = run(['scripts/check-agents-doc-size.mjs'])
console.log('AGENTS-SIZE-GATE status=', r.status)
console.log(((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => l.trim()).slice(-2).join(' | '))
// 2) 活文档对账(丢失检测)
r = run(['scripts/merge-live-doc.mjs', '--file', 'AGENTS.md'])
const od = ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => /丢失|lost|superseded|stale|可提交|✅|⚠️/.test(l))
console.log('LIVE-DOC status=', r.status)
console.log(od.slice(-3).join('\n'))
