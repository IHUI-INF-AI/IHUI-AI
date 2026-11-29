import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const r = spawnSync('node', ['scripts/check-worktree-dev-banned.mjs', '--self-test'], { encoding: 'utf8', cwd: root })
console.log((r.stdout + r.stderr).split('\n').filter((l) => /失败|Error|at runSelfTest|self-test/.test(l)).slice(0, 6).join('\n'))
