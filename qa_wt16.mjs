import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
// 1) JSON 合法
let j = spawnSync('node', ['-e', `const j=JSON.parse(require('fs').readFileSync('scripts/data/gate-face-declarations.json','utf8'));console.log('json ok, entries=',Object.keys(j.entries).length,'has dev-banned=',!!j.entries['scripts/check-worktree-dev-banned.mjs'])`], { encoding: 'utf8', cwd: root })
console.log(j.stdout.trim(), j.stderr.trim())
// 2) 门号直跑
const r = spawnSync('node', ['scripts/guardian-runner.mjs', '--only=316'], { encoding: 'utf8', cwd: root, timeout: 120000 })
const out = ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => l.trim())
console.log('status=', r.status)
console.log(out.filter((l) => /316|dev-banned|通过|✅|🚧|合规|ok|FAIL|未判定|绿/i.test(l)).slice(0, 12).join('\n'))
