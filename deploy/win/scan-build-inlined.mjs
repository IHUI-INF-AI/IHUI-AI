#!/usr/bin/env node
// 2026-12-31: 一次遍历产物 JS，替代切流前 3 次独立全量 Select-String 扫描（实测 ~9s）。
// 输入: JSON 文件路径，格式 { root: string, values: string[] }；输出 JSON { ok, files, hits:{value:boolean}, error? }。
import { readFileSync, readdirSync, promises as fsp } from 'node:fs'
import { join } from 'node:path'

function walk(dir, out) {
  let entries = []
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    const full = join(dir, ent.name)
    if (ent.isDirectory()) walk(full, out)
    else if (ent.isFile() && ent.name.endsWith('.js')) out.push(full)
  }
}

async function main() {
  const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  const values = [...new Set((spec.values || []).map((v) => String(v || '').trim()).filter(Boolean))]
  const hits = Object.fromEntries(values.map((v) => [v, false]))
  const needles = values.map((v) => [v, Buffer.from(v, 'utf8')])
  const files = []
  walk(spec.root, files)
  let cursor = 0
  const worker = async () => {
    while (true) {
      const i = cursor++
      if (i >= files.length) return
      let buf
      try {
        buf = await fsp.readFile(files[i])
      } catch {
        continue
      }
      for (const [v, needle] of needles) {
        if (!hits[v] && buf.includes(needle)) hits[v] = true
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(16, Math.max(1, files.length)) }, () => worker()))
  console.log(JSON.stringify({ ok: true, files: files.length, hits }))
}

main().catch((err) => {
  console.log(JSON.stringify({ ok: false, error: err && err.message ? err.message : String(err) }))
})
