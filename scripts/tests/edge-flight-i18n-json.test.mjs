// 回归：边缘首屏词库把 initialMessages:null 拼回 RSC flight 时，译文里的 $' / $& / $$ 不能被 String.replace 当成特殊替换模式，
// 否则会截断字符串并生成非法 JSON，导致 /models/pricing 等公开页直接进入「应用发生严重错误」错误边界。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import os from 'node:os'
import vm from 'node:vm'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

test('边缘首屏词库拼装保持含 $ 转义文案的 flight JSON 合法', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  const line = edge.split('\n').find((l) => l.includes('var F=self.__next_f=self.__next_f||[]') && l.includes('__IHUI_I18N_ADD__'))
  assert.ok(line, '未定位到边缘首屏词库脚本模板')
  assert.ok(!line.includes('.replace('), '词库拼装不得调用 String.replace 字符串替换')

  const codeNode = "console.log(`本次消耗:$'{'usage.total_tokens'}' tokens`)"
  const coreJson = JSON.stringify({ demo: { codeNode } })
  const tpl = line.match(/const body = `([\s\S]*)`\s*$/)
  assert.ok(tpl, '未解析到边缘首屏词库 body 模板')
  const bodySource = tpl[1].replace('${JSON.stringify(coreJson)}', () => JSON.stringify(coreJson)).replace(/\\n$/, '')

  const ctx = { self: {} }
  ctx.self.self = ctx.self
  vm.createContext(ctx)
  vm.runInContext(bodySource, ctx)
  ctx.self.__next_f.push([1, '1:{"ok":true,"initialMessages":null,"tail":"x"}\n'])

  const flight = ctx.self.__next_f[0][1]
  const parsed = JSON.parse(flight.trim().replace(/^1:/, ''))
  assert.equal(parsed.ok, true)
  assert.equal(parsed.initialMessages.demo.codeNode, codeNode)
  assert.equal(parsed.tail, 'x')
})

test('边缘首屏词库优先读活跃色构建内快照，构建切换时同步清核心键缓存', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  const fn = edge.match(/function edgeI18nSourceDirs\(\) \{[\s\S]*?\n\}/)
  assert.ok(fn, '未定位到边缘词库源目录解析函数')
  const tmp = mkdtempSync(join(os.tmpdir(), 'ihui-edge-i18n-'))
  try {
    mkdirSync(join(tmp, '.next-blue', 'ihui-i18n-source', 'messages', 'web'), { recursive: true })
    writeFileSync(join(tmp, '.next-blue', 'ihui-i18n-source', 'messages', 'web', 'en.json'), '{}')
    const ctx = { activeWebColor: 'blue', ACTIVE_WEB_DIR: tmp, HERE: join(tmp, 'deploy', 'win'), existsSync, join }
    vm.runInNewContext(`${fn[0]}; result = edgeI18nSourceDirs()`, ctx)
    assert.equal(ctx.result.messages, join(tmp, '.next-blue', 'ihui-i18n-source', 'messages'))
    assert.equal(ctx.result.webI18n, join(tmp, '.next-blue', 'ihui-i18n-source', 'web-i18n'))
    ctx.activeWebColor = 'green'
    vm.runInNewContext(`${fn[0]}; result = edgeI18nSourceDirs()`, ctx)
    assert.equal(ctx.result.messages, join(tmp, 'packages', 'i18n', 'messages'))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  assert.match(edge, /flightI18nCoreByLocale\.clear\(\); flightI18nCoreKeys = null/)
  assert.match(edge, /flightI18nAssetCache\.clear\(\); flightI18nCoreByLocale\.clear\(\); flightI18nCoreKeys = null/)
  const deploy = readFileSync(join(ROOT, 'deploy/win/ihui-deploy.ps1'), 'utf8')
  assert.ok(deploy.includes('ihui-i18n-source'), '部署脚本未打包词库快照')
  assert.ok(deploy.includes('tagsview-titles'), '部署词库快照漏掉独立标签词片')
  assert.ok(deploy.includes('shell-ns.json') && deploy.includes('route-messages.ts'), '部署词库快照漏掉边缘核心键来源')
})