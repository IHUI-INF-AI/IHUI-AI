import { spawnSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const gr = (args) => spawnSync('git', args, { encoding: 'utf8', cwd: root })
// 工作树副本 vs HEAD blob
const wt = spawnSync('node', ['-e', `const s=require('fs').readFileSync('scripts/guardian-runner.mjs','utf8');console.log('WT dev-banned:',s.includes('check-worktree-dev-banned'));console.log('WT id316:',s.includes("id: '316'"));const lines=s.split('\\n');console.log('WT lines:',lines.length)`], { encoding: 'utf8', cwd: root })
console.log(wt.stdout.trim())
// HEAD blob
const hb = gr(['show', 'HEAD:scripts/guardian-runner.mjs']).stdout
console.log('HEAD dev-banned:', hb.includes('check-worktree-dev-banned'))
console.log('HEAD id316:', hb.includes("id: '316'"))
console.log('HEAD lines:', hb.split('\n').length)
// diff 摘要
const d = gr(['diff', '--stat', '--', 'scripts/guardian-runner.mjs']).stdout
console.log('diff --stat:', d.trim())
