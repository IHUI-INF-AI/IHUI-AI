// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 真出图基准（第六十三轮）：不打桩，走真实网络，验证"多张 + seed 不同 + 真落盘"。
// 用法：pnpm -C apps/cli exec tsx C:/IHUI-AI/fc-bench/image-real-bench.ts
import fs from 'node:fs'
import path from 'node:path'
import { image_generate, parseSize } from '../apps/cli/src/tools/image-tools.js'

const OUT_DIR = 'C:/IHUI-AI/.tmp/img-bench'
const READING_FILE = 'C:/IHUI-AI/fc-bench/image-real-pollinations-1796139892047.json'

async function main() {
  const checks: Array<{ name: string; ok: boolean; note: string }> = []
  const t0 = Date.now()

  const r = await image_generate.execute(
    {
      prompt: 'a red apple on a clean white table, studio lighting, product photo',
      n: 2,
      size: '768x768',
      vendor: 'pollinations',
    },
    { workspacePath: OUT_DIR, cwd: 'C:/IHUI-AI' } as never,
  )

  const files = r.output
    .split('\n')
    .map((l) => /file: (.+?) \(/.exec(l))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => m[1].trim())

  checks.push({ name: '工具返回 success', ok: r.success, note: r.success ? 'ok' : String(r.error).slice(0, 100) })
  checks.push({ name: 'n=2 出满 2 张', ok: files.length === 2, note: `files=${files.length}` })
  checks.push({
    name: '两张都不是空文件',
    ok: files.every((f) => fs.existsSync(f) && fs.statSync(f).size > 1024),
    note: files.map((f) => `${f.split('\\').pop()}=${fs.existsSync(f) ? fs.statSync(f).size : 0}B`).join(' '),
  })
  checks.push({
    name: '两张内容不同（seed 起了作用）',
    ok:
      files.length === 2 &&
      fs.existsSync(files[0]) &&
      fs.existsSync(files[1]) &&
      fs.readFileSync(files[0]).length !== fs.readFileSync(files[1]).length,
    note: files.length === 2 ? `${fs.statSync(files[0]).size} vs ${fs.statSync(files[1]).size}` : 'n/a',
  })
  checks.push({
    name: 'default size 解析为 1024x1024',
    ok: JSON.stringify(parseSize(undefined)) === JSON.stringify({ width: 1024, height: 1024 }),
    note: JSON.stringify(parseSize(undefined)),
  })

  const passed = checks.filter((c) => c.ok).length
  const reading = {
    bench: 'image-real-pollinations',
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - t0,
    passed,
    total: checks.length,
    checks,
    files: files.map((f) => ({ path: f, bytes: fs.existsSync(f) ? fs.statSync(f).size : 0 })),
    scope:
      '真网络直连 Pollinations 免费通道；验证的是 image_generate 的 pollinations 分支能否真的落盘出图，' +
      '不含本仓 /v1/images/generations 那条需要 API Key 的路径（那条在本环境缺凭据，未验）。',
  }

  fs.mkdirSync(path.dirname(READING_FILE), { recursive: true })
  fs.writeFileSync(READING_FILE, JSON.stringify(reading, null, 2), 'utf8')
  fs.mkdirSync(OUT_DIR, { recursive: true })

  console.log(`${passed}/${checks.length} · ${Date.now() - t0}ms`)
  for (const c of checks) console.log(`  ${c.ok ? 'OK  ' : 'FAIL'} ${c.name} — ${c.note}`)
  console.log('reading:', READING_FILE)
  if (passed !== checks.length) process.exit(1)
}

main().catch((e) => {
  console.error('FATAL', e)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
