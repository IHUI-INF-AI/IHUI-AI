import { execFileSync } from 'node:child_process'

const root = 'D:/IHUI-AI'
const tests = [
  'scripts/tests/agent-worktree.test.mjs',
  'scripts/tests/agent-worktree-reap-policy.test.mjs',
]
let fail = 0
for (const t of tests) {
  try {
    const out = execFileSync('node', ['--test', t], { encoding: 'utf8', cwd: root })
    const m = out.match(/# (pass|fail) (\d+)/g)
    console.log(`OK  ${t} :: ${m ? m.join(' / ') : '(no summary)'}`)
  } catch (e) {
    fail++
    const out = `${e.stdout || ''}${e.stderr || ''}`
    const failing = out.split('\n').filter((l) => /not ok|✖|Error|锚|切不到|assert/.test(l))
    console.log(`FAIL ${t} exit=${e.status}`)
    for (const l of failing.slice(0, 20)) console.log('   ', l)
  }
}
console.log(fail === 0 ? 'WORKTREE_TESTS_ALL_PASS' : `WORKTREE_TESTS_FAILURES=${fail}`)
