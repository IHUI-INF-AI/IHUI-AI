// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 机器自治数据一致性测试（2026-12-16 立）。
 *
 * 锁的是 deploy/machine 下四份机器自治底座数据之间的不变量——它们是 install-machine.ps1 -Apply
 * 与空机重建的唯一依据，漂了不会编译报警，只会在换机当天静默装错/漏装：
 *  ① asset-disposition.json：每条都是 [桶, 原因]，桶必须在四档内、原因不许空；
 *  ② install-map.json 的键集必须与分类表里 copy-from-repo ∪ rebuild 完全一致（大小写不敏感）——
 *     install-machine.ps1 -Apply 的硬闸就是这条，这里在提交前先拦；
 *  ③ install-map 每条 source 必须在仓库里真实存在（否则 -Apply 会落到 missing-source），
 *     bucket 必须与分类表一致，dest 必须带 <repo>/<devenv> 前缀（不许写死盘符）；
 *  ④ vendor.lock.json：每条 https 官方源 + 64 位 sha256 + size>0 + target 不写死盘符，
 *     name 不重复——空壳锁文件 = 换机时下载不回来或校验不了；
 *  ⑤ drop 桶的旧机路径不得再被 deploy/win/autonomy-manifest.json 引用（清单已收敛，防回潮）；
 *  ⑥ 清单审计脚本在任意平台都必须把仓库内存在的引用判成 ok-repo（相对路径按 \ 切段后平台化 join，
 *     否则 Linux 上的脚本测试/CI 会把 75 条存在的引用全误报成 missing-repo）。
 *
 * 不钉任何计数（§0.1 凡数字现读）：只断言结构关系与闭合，增删条目不需要改测试。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))

const disposition = readJson('deploy/machine/asset-disposition.json')
const installMap = readJson('deploy/machine/install-map.json')
const vendorLock = readJson('deploy/machine/vendor.lock.json')
const manifest = readJson('deploy/win/autonomy-manifest.json')

const BUCKETS = new Set(['copy-from-repo', 'rebuild', 'reinstall', 'drop'])
const INSTALLABLE = new Set(['copy-from-repo', 'rebuild'])
const lower = (s) => String(s).toLowerCase()
const norm = (s) => String(s).replace(/\//g, '\\').toLowerCase()

test('资产分类表：每条都是 [桶, 原因]，桶合法且原因非空', () => {
  const items = Object.entries(disposition.items || {})
  assert.ok(items.length > 0, 'asset-disposition.items 不能为空')
  for (const [key, value] of items) {
    assert.ok(Array.isArray(value) && value.length >= 2, `${key} 必须是 [桶, 原因]`)
    assert.ok(BUCKETS.has(value[0]), `${key} 的桶非法: ${value[0]}`)
    assert.ok(String(value[1]).trim().length >= 4, `${key} 缺原因说明`)
  }
})

test('装机映射表键集 == 分类表的 copy-from-repo ∪ rebuild（大小写不敏感）', () => {
  const want = Object.entries(disposition.items || {})
    .filter(([, value]) => INSTALLABLE.has(value[0]))
    .map(([key]) => lower(key))
    .sort()
  const got = Object.keys(installMap.items || {})
    .map(lower)
    .sort()
  assert.deepEqual(got, want, 'install-map.json 与 asset-disposition.json 的 copy-from-repo/rebuild 键集必须逐条一致')
})

test('装机映射表：source 在仓库内存在，bucket 与分类表一致，dest 用 <repo>/<devenv> 前缀', () => {
  assert.ok(Object.keys(installMap.items || {}).length > 0, 'install-map.items 不能为空')
  for (const [key, spec] of Object.entries(installMap.items || {})) {
    const bucket = disposition.items?.[key]?.[0]
    assert.equal(spec.bucket, bucket, `${key} 的 bucket 与分类表不一致`)
    assert.ok(typeof spec.source === 'string' && spec.source.length > 0, `${key} 缺 source`)
    assert.ok(existsSync(join(ROOT, spec.source.replace(/\\/g, '/'))), `${key} 的仓库源不存在: ${spec.source}`)
    assert.match(String(spec.dest), /^<(repo|devenv)>[\\/]/, `${key} 的 dest 必须带 <repo>/<devenv> 前缀`)
  }
})

test('第三方锁文件：每条都有 https 官方源、64 位 sha256、size>0（无空壳）', () => {
  const vendors = vendorLock.vendors || []
  assert.ok(vendors.length > 0, 'vendor.lock.vendors 不能为空')
  const names = new Set()
  for (const v of vendors) {
    assert.ok(v.name && !names.has(v.name), `vendor 名字缺失或重复: ${v.name}`)
    names.add(v.name)
    assert.match(String(v.url), /^https:\/\//, `${v.name} 的下载源必须是 https`)
    assert.match(String(v.sha256), /^[0-9a-f]{64}$/i, `${v.name} 缺 64 位 sha256`)
    assert.ok(Number(v.size) > 0, `${v.name} 缺 size`)
    assert.ok(v.target && !/[A-Za-z]:/.test(v.target), `${v.name} 的 target 不得写死盘符`)
  }
})

test('drop 桶的旧机路径不得再被 autonomy-manifest 引用（清单已收敛，防回潮）', () => {
  const strings = []
  const walk = (node) => {
    if (typeof node === 'string') strings.push(node)
    else if (Array.isArray(node)) node.forEach(walk)
    else if (node && typeof node === 'object') Object.values(node).forEach(walk)
  }
  walk(manifest)
  const joints = strings.map(norm).join('\n')
  const dropped = Object.entries(disposition.items || {})
    .filter(([, value]) => value[0] === 'drop')
    .map(([key]) => key)
  for (const key of dropped) {
    assert.ok(!joints.includes(norm(key)), `drop 资产仍被 manifest 引用: ${key}`)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

test('装机映射目标 == 清单引用按盘符无关规则映射后的落点（装完就在清单要求的位置）', () => {
  const refs = []
  const re = /[A-Za-z]:[\\/][^"'\s;|<>]+?\.(?:ps1|psm1|mjs|cjs|js|bat|cmd|exe|vbs|yml|yaml|conf|cfg|json|sql|txt)\b/g
  const scan = (text) => {
    let m
    while ((m = re.exec(String(text || '')))) refs.push(m[0].replace(/\//g, '\\'))
    re.lastIndex = 0
  }
  for (const s of manifest.services || []) scan([s.application, s.appParameters, s.appDirectory].filter(Boolean).join(' '))
  for (const t of manifest.tasks || []) scan(t.xml)
  const byKey = new Map(Object.entries(installMap.items || {}).map(([k, v]) => [lower(k), v]))
  const expectedDest = (raw) => {
    const l = lower(raw)
    if (l.startsWith('d:\\devenv\\ihui-prod\\')) return '<repo>\\' + raw.slice(20)
    if (l.startsWith('d:\\ihui-ai\\')) return '<repo>\\' + raw.slice(11)
    if (l.startsWith('c:\\ihui-ai\\')) return '<repo>\\' + raw.slice(11)
    if (l.startsWith('d:\\devenv\\')) return '<devenv>\\' + raw.slice(10)
    return null
  }
  let checked = 0
  for (const raw of refs) {
    const spec = byKey.get(lower(raw))
    if (!spec) continue
    const want = expectedDest(raw)
    // 非旧机盘符路径（如 C:\ProgramData\...）不在"盘符无关映射"范围：由清单改写到仓库脚本解决，这里不钉
    if (!want) continue
    assert.equal(norm(spec.dest), norm(want), `装机映射目标与清单引用不一致: ${raw}`)
    checked++
  }
  assert.ok(checked > 0, '清单里至少要有一条由 install-map 承接的引用')
})

test('清单审计脚本：跨平台可跑，仓库内存在的引用必须判 ok-repo（路径分隔符已平台化）', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/ops/audit-machine-manifest.mjs'), '--json'], {
    encoding: 'utf8',
    timeout: 60_000,
  })
  assert.equal(r.status, 0, r.stderr || 'audit exited non-zero')
  const out = JSON.parse(r.stdout)
  assert.ok(out.summary?.byStatus, '缺 byStatus 汇总')
  assert.ok((out.summary.byStatus['ok-repo'] || 0) > 0, '仓库内存在的引用必须被识别为 ok-repo')
})
