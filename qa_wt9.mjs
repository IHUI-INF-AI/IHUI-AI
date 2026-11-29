import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const t = 'scripts/tests/check-worktree-dev-banned.test.mjs'
const r = spawnSync('node', ['--test', '--reporter=spec', t], { encoding: 'utf8', cwd: root })
const out = r.stdout + r.stderr
const lines = out.split('\n')
console.log(lines.filter((l) => /✔|✖|pass|fail|tests|suites|^ℹ/.test(l)).join('\n'))
console.log('status=', r.status)
