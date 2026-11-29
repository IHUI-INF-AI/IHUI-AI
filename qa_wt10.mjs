import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const t = 'scripts/tests/check-worktree-dev-banned.test.mjs'
const r = spawnSync('node', ['--test', t], { encoding: 'utf8', cwd: root })
console.log('status=', r.status)
console.log('=== last 30 lines ===')
console.log((r.stdout + r.stderr).split('\n').filter((l) => l.trim()).slice(-30).join('\n'))
