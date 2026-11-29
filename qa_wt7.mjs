import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const gate = 'scripts/check-worktree-dev-banned.mjs'
const r = spawnSync('node', [gate, '--json'], { encoding: 'utf8', cwd: root })
console.log('status=', r.status)
console.log('--- stdout ---')
console.log(r.stdout)
console.log('--- stderr ---')
console.log(r.stderr)
