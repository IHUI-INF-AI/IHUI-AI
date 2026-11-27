import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const run = (a, t = 90000) => spawnSync('node', a, { encoding: 'utf8', cwd: root, timeout: t })
// 镜像 3 个 CLI 用例失败原因
let r = run(['--test', 'scripts/tests/check-worktree-dev-banned.test.mjs'])
console.log('=== MIRROR fails ===')
console.log(((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => /✖|AssertionError|actual|expected|Error:/.test(l)).slice(0, 12).join('\n'))
// 门体 import 是否在位
r = run(['-e', `const s=require('fs').readFileSync('scripts/check-worktree-dev-banned.mjs','utf8');console.log('has face-reader import:', s.includes("./lib/face-reader.mjs"));console.log('has selectFace:', s.includes('selectFace'))`])
console.log('=== gate body imports ===')
console.log((r.stdout + r.stderr).trim())
