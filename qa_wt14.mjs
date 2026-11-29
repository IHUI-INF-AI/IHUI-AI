import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const run = (args) => {
  const r = spawnSync('node', args, { encoding: 'utf8', cwd: root, timeout: 120000 })
  return { status: r.status, out: ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => l.trim()) }
}
// 1) gate-wiring 自检
let r = run(['scripts/check-gate-wiring.mjs', '--self-test'])
console.log('gate-wiring self-test status=', r.status)
console.log(r.out.slice(-6).join('\n'))
// 2) 单门直跑(走 guardian-runner --only,验证登记可被调度)
r = run(['scripts/guardian-runner.mjs', '--only=check-worktree-dev-banned'])
console.log('runner --only status=', r.status)
console.log(r.out.filter((l) => /dev-banned|316|worktree|通过|✅|🚧|合规/.test(l)).slice(0, 8).join('\n'))
