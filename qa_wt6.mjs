import { execFileSync } from 'node:child_process'
const root = 'D:/IHUI-AI'
const gate = 'scripts/check-worktree-dev-banned.mjs'
try {
  const out = execFileSync('node', [gate, '--json'], { encoding: 'utf8', cwd: root })
  // 全部输出应为合法 JSON
  const j = JSON.parse(out)
  for (const [k, v] of Object.entries(j)) {
    console.log(`JSON ${k}: ok=${v.ok} findings=${v.findings.length}`)
  }
  console.log('JSON_MODE_OK')
} catch (e) {
  console.log('JSON FAIL exit=', e.status)
  const out = `${e.stdout || ''}${e.stderr || ''}`
  for (const l of out.split('\n').slice(0, 12)) console.log('  ', l)
}
