// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import {
  buildImportLink,
  deriveImportId,
  listImportPresets,
  maskImportKey,
  previewImportLink,
} from '../lib/relay-import-link.mjs'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = resolve(HERE, '..', 'relay-gateway-cli.mjs')

test('magpie://import 预设链接：填充预设端点、掩码密钥、预览不含明文 key', () => {
  const preview = previewImportLink('magpie://import?preset=deepseek&key=sk-deepseek-secret-123456')
  assert.equal(preview.source, 'magpie://import')
  assert.equal(preview.preset, 'deepseek')
  assert.equal(preview.name, 'DeepSeek')
  assert.equal(preview.id, 'deepseek')
  assert.equal(preview.primary.endpoint, 'chat')
  assert.equal(preview.primary.baseUrl, 'https://api.deepseek.com/v1')
  assert.equal(preview.primary.apiFormat, 'openai_chat')
  assert.equal(preview.endpoints.anthropic, 'https://api.deepseek.com/anthropic')
  assert.equal(preview.hasKey, true)
  assert.equal(preview.needsKey, false)
  assert.equal(preview.keyMasked, 'sk-d***3456')
  assert.equal('key' in preview, false)
  assert.equal(JSON.stringify(preview).includes('deepseek-secret-123456'), false)
  assert.ok(preview.warnings.some((w) => w.includes('models')))
})

test('https /import# 自定义链接：全部参数、规范生成与预览剥离 key', () => {
  const params = {
    name: 'Acme Relay',
    chat: 'https://api.acme.example/v1/',
    responses: 'https://api.acme.example/v1',
    anthropic: 'https://api.acme.example',
    models: ['gpt-5.5', 'claude-sonnet-5', 'gpt-5.5'],
    website: 'https://acme.example',
    keys: 'https://acme.example/keys',
    icon: 'https://acme.example/logo.svg',
    balance: 'https://api.acme.example/balance?key={key}',
    balance_path: '$ data.balance / 100; data.resetsAt@',
    balance_method: 'post',
    catalog: 'acme',
    key: 'sk-acme-very-secret-9876',
  }
  const link = buildImportLink(params, { scheme: 'https', base: 'https://aizhs.top/import' })
  assert.match(link, /^https:\/\/aizhs\.top\/import#/)
  const preview = previewImportLink(link)
  assert.equal(preview.source, 'https://aizhs.top/import#')
  assert.equal(preview.id, 'acme-relay')
  assert.equal(preview.name, 'Acme Relay')
  assert.deepEqual(preview.models, ['gpt-5.5', 'claude-sonnet-5'])
  assert.equal(preview.primary.endpoint, 'chat')
  assert.equal(preview.endpoints.chat, 'https://api.acme.example/v1')
  assert.equal(preview.endpoints.anthropic, 'https://api.acme.example')
  assert.equal(preview.icon, 'https://acme.example/logo.svg')
  assert.deepEqual(preview.balance, {
    url: 'https://api.acme.example/balance?key={key}',
    method: 'POST',
    path: '$ data.balance / 100;data.resetsAt@',
  })
  assert.equal(preview.catalog, 'acme')
  assert.equal(preview.keyMasked, 'sk-a***9876')
  assert.equal(JSON.stringify(preview).includes('very-secret-9876'), false)
  assert.ok(preview.warnings.some((w) => w.includes('多个 API 端点')))

  const overridePreview = previewImportLink(
    'magpie://import?name=NoKey&chat=https://api.no.example/v1&models=m1',
    { key: 'sk-override-00001111' },
  )
  assert.equal(overridePreview.hasKey, true)
  assert.equal(overridePreview.keyMasked, 'sk-o***1111')
  assert.equal(JSON.stringify(overridePreview).includes('override-00001111'), false)
  assert.equal(overridePreview.needsKey, false)
})

test('仅 responses/anthropic/gemini 端点映射到正确 apiFormat，局域网 http 放行、公网 http 拒绝', () => {
  const r = previewImportLink(
    'magpie://import?name=Local%20Box&responses=http://192.168.1.20:8080/v1&models=m',
  )
  assert.equal(r.primary.endpoint, 'responses')
  assert.equal(r.primary.apiFormat, 'openai_responses')
  assert.equal(r.endpoints.responses, 'http://192.168.1.20:8080/v1')

  const a = previewImportLink('magpie://import?name=A&anthropic=https://api.a.example')
  assert.equal(a.primary.apiFormat, 'anthropic_messages')
  const g = previewImportLink('magpie://import?name=G&gemini=https://g.example/v1beta')
  assert.equal(g.primary.apiFormat, 'gemini_native')

  assert.throws(
    () => previewImportLink('magpie://import?name=Bad&chat=http://api.public.example/v1'),
    /必须使用 https/,
  )
  assert.throws(
    () => previewImportLink('magpie://import?name=Bad&chat=http://8.8.8.8/v1'),
    /必须使用 https/,
  )
  const local = previewImportLink('magpie://import?name=L&chat=http://localhost:8000/v1')
  assert.equal(local.endpoints.chat, 'http://localhost:8000/v1')
})

test('预设区域、预设黑名单与参数校验边界', () => {
  const intl = previewImportLink('magpie://import?preset=dashscope&region=intl&key=sk-123456789')
  assert.equal(intl.region, 'intl')
  assert.equal(intl.endpoints.chat, 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1')

  const presets = listImportPresets()
  assert.ok(presets.some((p) => p.id === 'deepseek'))
  assert.ok(presets.find((p) => p.id === 'dashscope')?.regions.includes('intl'))

  assert.throws(
    () => previewImportLink('magpie://import?preset=google-vertex&key=abc123456'),
    /google-vertex/,
  )
  assert.throws(() => previewImportLink('magpie://import?preset=nope'), /未知预设/)
  assert.throws(() => previewImportLink('magpie://import?preset=openai&region=cn'), /没有 region/)
  assert.throws(
    () => previewImportLink('magpie://import?chat=https://a.example/v1'),
    /缺少 provider 名称/,
  )
  assert.throws(
    () => previewImportLink('magpie://import?name=No&chat=https://a.example/v1&secret=1'),
    /不支持/,
  )
  assert.throws(
    () => previewImportLink('magpie://import?name=No&chat=https://a.example/v1&models=a%20b'),
    /不能包含空白/,
  )
  assert.throws(
    () => previewImportLink('magpie://import?name=No&id=Bad%20Id&chat=https://a.example/v1'),
    /id 只能/,
  )
  assert.throws(
    () =>
      previewImportLink(
        'magpie://import?name=No&chat=https://a.example/v1&balance=https://other.example/balance',
      ),
    /同一主机/,
  )
  assert.throws(
    () =>
      previewImportLink(
        'magpie://import?name=No&chat=https://a.example/v1&balance=https://a.example/b&balance_method=PUT',
      ),
    /只支持 GET 或 POST/,
  )
  assert.throws(
    () => previewImportLink('magpie://import?name=No&chat=https://a.example/v1&balance_path=x'),
    /需要同时提供 balance/,
  )
  assert.throws(
    () =>
      previewImportLink(
        'magpie://import?name=I&chat=https://a.example/v1&icon=https://a.example/logo.txt',
      ),
    /icon 只支持/,
  )
  assert.throws(() => previewImportLink('https://aizhs.top/not-import#name=x'), /\/import/)
  assert.throws(() => previewImportLink('magpie://other?preset=deepseek'), /magpie:\/\/import/)
  assert.equal(deriveImportId('Acme Relay 中文'), 'acme-relay')
  assert.equal(maskImportKey('short'), '***')
  assert.equal(maskImportKey(''), '')
})

test('CLI import preview/add：调用管理接口、--yes 确认门与非交互输出不回显明文密钥', async () => {
  const calls = []
  const previewPayload = {
    name: 'Acme Relay',
    id: 'acme-relay',
    primary: {
      endpoint: 'chat',
      baseUrl: 'https://api.acme.example/v1',
      apiFormat: 'openai_chat',
    },
    endpoints: { chat: 'https://api.acme.example/v1' },
    models: ['gpt-5.5'],
    hasKey: true,
    keyMasked: 'sk-a***4321',
    warnings: [],
  }
  const server = createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : null
      calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body })
      res.setHeader('content-type', 'application/json')
      if (req.url === '/api/admin/relay/import/preview') {
        res.end(JSON.stringify({ success: true, data: previewPayload }))
        return
      }
      if (req.url === '/api/admin/relay/import/commit') {
        res.end(
          JSON.stringify({
            success: true,
            data: {
              provider: {
                id: 7,
                code: 'acme-relay',
                name: 'Acme Relay',
                baseUrl: 'https://api.acme.example/v1',
                apiFormat: 'openai_chat',
              },
              keyPool: { id: 'kp-1', keyPrefix: 'sk-a***4321' },
              models: { requested: 1, inserted: 1, ids: [11], publishRequired: true },
              warnings: [],
            },
          }),
        )
        return
      }
      res.statusCode = 404
      res.end(JSON.stringify({ success: false, error: 'not found' }))
    })
  })
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  const address = server.address()
  const api = `http://127.0.0.1:${address.port}`
  const link =
    'magpie://import?name=Acme%20Relay&chat=https://api.acme.example/v1&models=gpt-5.5&key=sk-acme-plain-secret-4321'
  try {
    const previewOut = await execFileAsync(process.execPath, [
      CLI,
      '--api',
      api,
      '--token',
      'tok-test',
      'import',
      'preview',
      link,
      '--key',
      'sk-override-plain-9999',
      '--json',
    ])
    assert.equal(calls[0].auth, 'Bearer tok-test')
    assert.equal(calls[0].body.link, link)
    assert.equal(calls[0].body.key, 'sk-override-plain-9999')
    assert.equal(previewOut.stdout.includes('plain-secret'), false)
    assert.equal(JSON.parse(previewOut.stdout).id, 'acme-relay')

    await assert.rejects(
      execFileAsync(process.execPath, [
        CLI,
        '--api',
        api,
        '--token',
        'tok-test',
        'import',
        'add',
        link,
      ]),
      (err) => {
        assert.match(err.stderr, /--yes/)
        assert.equal(calls.length, 1)
        return true
      },
    )

    const addOut = await execFileAsync(process.execPath, [
      CLI,
      '--api',
      api,
      '--token',
      'tok-test',
      'import',
      'add',
      link,
      '--yes',
    ])
    assert.equal(calls[1].url, '/api/admin/relay/import/commit')
    assert.equal(calls[1].body.confirm, true)
    assert.equal(calls[1].body.link, link)
    assert.match(addOut.stdout, /已添加 provider：Acme Relay/)
    assert.match(addOut.stdout, /未公开上架/)
    assert.equal(addOut.stdout.includes('plain-secret'), false)
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose))
  }
})
