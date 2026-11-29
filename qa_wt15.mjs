import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const run = (args) => {
  const r = spawnSync('node', args, { encoding: 'utf8', cwd: root, timeout: 120000 })
  return { status: r.status, out: ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => l.trim()) }
}
// 门号直跑
let r = run(['scripts/guardian-runner.mjs', '--only=316'])
console.log('runner --only=316 status=', r.status)
console.log(r.out.filter((l) => /316|dev-banned|worktree|通过|✅|🚧|合规|ok|fail/i.test(l)).slice(0, 10).join('\n'))
console.log('--- 若 --only 不认编号,直接跑 gate 本体确认判绿 ---')
r = run(['scripts/check-worktree-dev-banned.mjs'])
console.log('gate body status=', r.status, r.out.slice(-1).join(' '))
