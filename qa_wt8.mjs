import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const t = 'scripts/tests/check-worktree-dev-banned.test.mjs'
const r = spawnSync('node', ['--test', t], { encoding: 'utf8', cwd: root })
const out = r.stdout + r.stderr
const lines = out.split('\n')
const summary = lines.filter((l) => /^# (tests|pass|fail|suites)/.test(l))
const fails = lines.filter((l) => /not ok|✖|Error|失败/.test(l))
console.log('status=', r.status)
console.log(summary.join('\n'))
if (r.status !== 0) {
  console.log('--- fails ---')
  for (const l of fails.slice(0, 15)) console.log(l)
}
