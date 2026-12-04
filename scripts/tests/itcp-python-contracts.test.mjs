// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// O22 的锁：Python 工具面的契约声明必须与真实工具面一一对应。
//
// 为什么需要这一层：`protocol/itcp-registry.json` 是 TS 与 Python 共读的唯一清单，
// 一旦声明与实现漂移（改了函数名没改契约、加了工具没登记），"工具清单"就会有两套说法。
// 导出器只能报"未声明"，报不了"声明了但档位写得不对"——档位由本测试钉住。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CONTRACTS = resolve(ROOT, 'apps/ai-service/app/tools/contracts.py')
const REGISTRY = resolve(ROOT, 'protocol/itcp-registry.json')
const EXPORT = resolve(ROOT, 'scripts/itcp-export.mjs')

/** 用 Python 解析 contracts.py，避免 JS 里再实现一遍字典语法 */
function readContracts() {
  const py = execFileSync(
    process.env.PYTHON ?? 'python',
    [
      '-c',
      [
        'import ast,json,sys',
        'src=open(sys.argv[1],encoding="utf-8").read()',
        't=ast.parse(src)',
        'ns={}',
        'exec(compile(t,sys.argv[1],"exec"),ns)',
        'print(json.dumps(ns["TOOL_CONTRACTS"],ensure_ascii=False))',
      ].join('\n'),
      CONTRACTS,
    ],
    { encoding: 'utf8' },
  )
  return JSON.parse(py)
}

const KNOWN_SCOPES = new Set(['none', 'workspace', 'network', 'system', 'repository', 'ask-user'])
const KNOWN_RISKS = new Set(['read', 'write', 'dangerous'])

test('契约声明文件存在且可解析', () => {
  assert.ok(existsSync(CONTRACTS), 'contracts.py 缺失')
  const c = readContracts()
  assert.ok(Object.keys(c).length >= 50, `条目太少：${Object.keys(c).length}`)
})

test('每条契约字段齐全且取值合法', () => {
  const c = readContracts()
  for (const [name, v] of Object.entries(c)) {
    for (const k of ['permissionKey', 'riskLevel', 'effectScope', 'requiresApproval', 'evidence']) {
      assert.ok(k in v, `${name} 缺字段 ${k}`)
    }
    assert.ok(KNOWN_RISKS.has(v.riskLevel), `${name} riskLevel 非法：${v.riskLevel}`)
    assert.ok(KNOWN_SCOPES.has(v.effectScope), `${name} effectScope 非法：${v.effectScope}`)
    assert.equal(typeof v.requiresApproval, 'boolean', `${name} requiresApproval 必须是布尔`)
    assert.ok(v.permissionKey.includes('.'), `${name} permissionKey 需为点分段：${v.permissionKey}`)
    assert.ok(String(v.evidence).length >= 8, `${name} evidence 太短，等于没写依据`)
  }
})

test('危险动作必须 alwaysAsk，写系统状态必须 requiresApproval', () => {
  const c = readContracts()
  for (const [name, v] of Object.entries(c)) {
    if (v.riskLevel === 'dangerous') {
      assert.equal(v.alwaysAsk, true, `${name} 属 dangerous 却未 alwaysAsk`)
      assert.equal(v.requiresApproval, true, `${name} 属 dangerous 却未 requiresApproval`)
    }
    if (v.effectScope === 'system' && v.riskLevel === 'write') {
      assert.equal(v.requiresApproval, true, `${name} 写系统状态却未 requiresApproval`)
    }
    if (v.riskLevel === 'read') {
      assert.equal(v.requiresApproval, false, `${name} 是只读却要求审批，会让读路径也被拦`)
    }
  }
})

test('registry 的 Python 面计数与声明面一致', () => {
  const reg = JSON.parse(readFileSync(REGISTRY, 'utf8'))
  const c = readContracts()
  assert.equal(reg.source.pythonTools, Object.keys(c).length, 'pythonTools 计数与声明的条目数不等')
  assert.equal(reg.source.pythonDeclaredTools, reg.source.pythonTools, '存在未声明的 Python 工具')
  assert.deepEqual(reg.source.pythonOrphanContracts, [], '存在孤儿声明（声明了但工具面没有）')
})

test('registry 里每条 Python 工具都带 permission', () => {
  const reg = JSON.parse(readFileSync(REGISTRY, 'utf8'))
  const pyTools = reg.tools.filter((t) => t.file.startsWith('apps/ai-service/'))
  assert.ok(pyTools.length > 0, 'registry 里没有 Python 面工具')
  for (const t of pyTools) {
    assert.ok(t.permission, `${t.name} 无 permission`)
    assert.ok(t.permission.permissionKey, `${t.name} permissionKey 为空`)
    assert.ok(KNOWN_RISKS.has(t.permission.riskLevel), `${t.name} riskLevel 非法`)
  }
})

test('导出器 --check 必须与工作树一致（幂等 + 不漂移）', () => {
  const out = execFileSync(process.execPath, [EXPORT, '--check'], { encoding: 'utf8' })
  assert.match(out, /一致/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
