// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = 'D:/IHUI-AI'
const scripts = ['scripts/agent-worktree.mjs', 'scripts/worktree-isolate.mjs']

let fail = 0

for (const rel of scripts) {
  try {
    execFileSync('node', ['--check', join(root, rel)], { encoding: 'utf8' })
    console.log(`PASS syntax: ${rel}`)
  } catch (e) {
    fail++
    console.log(`FAIL syntax: ${rel}\n${e.stdout || ''}${e.stderr || ''}`)
  }
}

// 拒绝出口必须真的拒绝创建 (期望 exit code 1 / EXIT_REFUSED)
const createChecks = [
  { cmd: ['scripts/agent-worktree.mjs', '--create', 'qa-blocked-probe'], expectRefuse: true },
  { cmd: ['scripts/worktree-isolate.mjs', 'new', 'qa-blocked-probe', '--dest', 'D:/tmp/qa-probe', '--branch', 'qa/probe'], expectRefuse: true },
  { cmd: ['scripts/agent-worktree.mjs', '--list', '--json'], expectRefuse: false },
]

for (const { cmd, expectRefuse } of createChecks) {
  try {
    const out = execFileSync('node', cmd, { encoding: 'utf8', cwd: root })
    const refused = /拒绝创建|已停用/.test(out)
    if (expectRefuse) {
      fail++
      console.log(`FAIL (should refuse, exited 0): ${cmd.join(' ')}\n${out.slice(0, 300)}`)
    } else {
      console.log(`PASS exit0: ${cmd.join(' ')} -> refused=${refused}`)
    }
  } catch (e) {
    const code = e.status
    const out = `${e.stdout || ''}${e.stderr || ''}`
    const mentions = /拒绝创建|已停用/.test(out)
    if (expectRefuse) {
      if (code === 1 && mentions) {
        console.log(`PASS refuse: ${cmd.join(' ')} exit=${code} mentions-decision=${mentions}`)
      } else {
        fail++
        console.log(`FAIL refuse: ${cmd.join(' ')} exit=${code} mentions=${mentions}\n${out.slice(0, 300)}`)
      }
    } else {
      fail++
      console.log(`FAIL (list should exit0): ${cmd.join(' ')} exit=${code}\n${out.slice(0, 300)}`)
    }
  }
}

console.log(fail === 0 ? 'ALL PASS' : `FAILURES=${fail}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
