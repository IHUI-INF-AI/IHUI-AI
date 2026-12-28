#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门：模型行展示名单一源（2026-12-15 立）。
 *
 * 为什么要有这道门：模型选择器曾长期把上游内部代号（`dmodel` / `jmodel` /
 * `kmodel_latest`）、路由档位（`auto` / `balanced-model`）和平台前缀包装
 * （`sn-glm-5-3` / `person-qwen4-max`）原样甩给用户，看起来像半成品。
 * 单测只能钉住当前实现，钉不住"有人哪天把调用改回 m.id"。这里判的是结构：
 * 只要那条链被拆掉、或共享层三个出口被删，提交当场红。
 *
 * 判据（全部命中才绿）：
 *  R1 选择器里展示名按 route 计算，且必须把通道（provider）传进去
 *  R2 探活判死（down）的路由必须被跳过（"测试失败默认隐藏"）
 *  R3 共享层三个出口齐全：modelRowLabelOf / internalCodenameLabelOf / routeModeLabelOf
 *  R4 web 侧 formatModelDisplayLabel 保留 provider 形参，并复用共享出口
 *
 * 用法：node scripts/check-model-row-display-name.mjs [--root <repo>] [--self-test]
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

const RULES = [
  {
    file: 'apps/web/src/components/chat/model-selector.tsx',
    checks: [
      { id: 'R1a', label: '展示名按 route 计算', re: /formatModelDisplayLabel\(/ },
      { id: 'R1b', label: '展示名带通道信息', re: /route\.provider\s*\|\|\s*m\.provider/ },
      { id: 'R2', label: '判死路由跳过', re: /===\s*'down'\)\s*continue/ },
    ],
  },
  {
    file: 'packages/shared/src/model-vendor.ts',
    checks: [
      { id: 'R3a', label: 'modelRowLabelOf 出口', re: /export function modelRowLabelOf\s*\(/ },
      {
        id: 'R3b',
        label: 'internalCodenameLabelOf 出口',
        re: /export function internalCodenameLabelOf\s*\(/,
      },
      { id: 'R3c', label: 'routeModeLabelOf 出口', re: /export function routeModeLabelOf\s*\(/ },
      {
        id: 'R3d',
        label: 'providerDisplayLabelOf 出口',
        re: /export function providerDisplayLabelOf\s*\(/,
      },
    ],
  },
  {
    file: 'apps/web/src/components/chat/model-tier-utils.ts',
    checks: [
      { id: 'R4a', label: 'formatModelDisplayLabel 保留 provider 形参', re: /provider\?:\s*string/ },
      { id: 'R4b', label: '复用共享代号出口', re: /internalCodenameLabelOf\(/ },
      { id: 'R4c', label: '复用共享档位出口', re: /routeModeLabelOf\(/ },
    ],
  },
]

function evaluate(root) {
  const failed = []
  for (const rule of RULES) {
    let source = ''
    try {
      source = readFileSync(path.join(root, rule.file), 'utf8')
    } catch {
      failed.push({ id: 'MISSING', file: rule.file, label: '文件不存在（未判定=失败）' })
      continue
    }
    for (const check of rule.checks) {
      if (!check.re.test(source)) failed.push({ id: check.id, file: rule.file, label: check.label })
    }
  }
  return failed
}

function selfTest() {
  const cases = [
    {
      name: '判据命中 down 跳过',
      ok: /===\s*'down'\)\s*continue/.test("if (route.health_status === 'down') continue"),
    },
    {
      name: '判据识别不传通道的旧写法',
      ok: !/route\.provider\s*\|\|\s*m\.provider/.test('formatModelDisplayLabel(m.name, m.id)'),
    },
    {
      name: '判据识别传了通道的新写法',
      ok: /route\.provider\s*\|\|\s*m\.provider/.test('route.provider || m.provider || undefined'),
    },
  ]
  const bad = cases.filter((c) => !c.ok)
  for (const c of cases) console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name}`)
  return bad.length === 0
}

const args = process.argv.slice(2)
if (args.includes('--self-test')) {
  process.exit(selfTest() ? 0 : 1)
}
const rootIndex = args.indexOf('--root')
const root = rootIndex >= 0 && args[rootIndex + 1] ? args[rootIndex + 1] : process.cwd()
const failed = evaluate(root)
if (failed.length === 0) {
  console.log('模型行展示名单一源：通过（3 文件 / 9 判据）')
  process.exit(0)
}
for (const f of failed) console.error(`红 [${f.id}] ${f.file} —— ${f.label}`)
console.error(`模型行展示名单一源：${failed.length} 条判据未通过`)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
