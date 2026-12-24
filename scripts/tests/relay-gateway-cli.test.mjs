#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// relay-gateway-cli 单测（2026-12-21）：用本机临时 HTTP 桩验证各子命令的请求路径/载荷/输出与退出码。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = resolve(HERE, '..', 'relay-gateway-cli.mjs')

function runCli(args, env) {
  return new Promise((resolveRun) => {
    execFile(
      process.execPath,
      [SCRIPT, ...args],
      { env: { ...process.env, ...env }, timeout: 15000 },
      (error, stdout, stderr) => {
        resolveRun({
          code: error && typeof error.code === 'number' ? error.code : error ? 1 : 0,
          stdout,
          stderr,
        })
      },
    )
  })
}

async function withServer(handler, fn) {
  const calls = []
  const server = createServer(async (req, res) => {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : undefined
    calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body })
    const result = handler({
      method: req.method,
      url: req.url,
      body,
      auth: req.headers.authorization,
    })
    res.writeHead(result.status ?? 200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(result.body))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  try {
    await fn(`http://127.0.0.1:${port}`, calls)
  } finally {
    await new Promise((r) => server.close(r))
  }
}

function baseEnv(api, extra = {}) {
  return {
    IHUI_API_URL: api,
    IHUI_ADMIN_TOKEN: 'secret-token-abc',
    IHUI_SETTINGS_PATH: join(tmpdir(), `ihui-no-settings-${process.pid}.json`),
    IHUI_BACKUP_PASSPHRASE: '',
    ...extra,
  }
}

test('route list / plan 调用真实管理接口且不回显令牌', async () => {
  await withServer(
    ({ method, url, body }) => {
      if (method === 'GET' && url === '/api/admin/relay/routing-groups') {
        return {
          body: {
            success: true,
            data: {
              list: [
                {
                  id: 'id-1',
                  slug: 'daily',
                  displayName: '日常',
                  strategy: 'order',
                  members: [{ model: 'a' }],
                  enabled: true,
                },
              ],
            },
          },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/routing-groups/daily/plan') {
        return {
          body: {
            success: true,
            data: {
              plan: { attempts: [{ model: 'a' }] },
              decision: { trace: '规则命中' },
              echo: body,
            },
          },
        }
      }
      return { status: 404, body: { success: false, error: 'not found' } }
    },
    async (api, calls) => {
      const list = await runCli(['route', 'list', '--json'], baseEnv(api))
      assert.equal(list.code, 0, list.stderr)
      assert.match(list.stdout, /"slug": "daily"/)
      assert.equal(calls[0].auth, 'Bearer secret-token-abc')
      assert.ok(!list.stdout.includes('secret-token-abc'))

      const plan = await runCli(
        [
          'route',
          'plan',
          'daily',
          '--message',
          '你好',
          '--agent',
          'claude',
          '--effort',
          'high',
          '--cwd',
          '/w',
          '--subagent',
          '--json',
        ],
        baseEnv(api),
      )
      assert.equal(plan.code, 0, plan.stderr)
      const payload = calls[1].body
      assert.deepEqual(payload.messages, [{ role: 'user', content: '你好' }])
      assert.equal(payload.agent, 'claude')
      assert.equal(payload.reasoningEffort, 'high')
      assert.equal(payload.cwd, '/w')
      assert.equal(payload.isSubagent, true)
      assert.match(plan.stdout, /规则命中/)
    },
  )
})

test('context / auto-groups hide / restore 走对端点', async () => {
  await withServer(
    ({ method, url }) => {
      if (method === 'GET' && url === '/api/admin/relay/context-breakdown') {
        return {
          body: {
            success: true,
            data: { entries: [{ model: 'm', totalTokens: 1200, score: 88 }], byAgent: [] },
          },
        }
      }
      if (method === 'GET' && url === '/api/admin/relay/auto-groups') {
        return { body: { success: true, data: { available: ['a'], hidden: ['b'] } } }
      }
      if (method === 'POST' && url === '/api/admin/relay/auto-groups/hide')
        return { body: { success: true, data: { slug: 'x' } } }
      if (method === 'POST' && url === '/api/admin/relay/auto-groups/restore')
        return { body: { success: true, data: { slug: 'x' } } }
      return { status: 404, body: { success: false, error: 'not found' } }
    },
    async (api, calls) => {
      const ctx = await runCli(['context'], baseEnv(api))
      assert.equal(ctx.code, 0, ctx.stderr)
      assert.match(ctx.stdout, /最近请求：1 条/)

      const list = await runCli(['auto-groups', 'list', '--json'], baseEnv(api))
      assert.equal(list.code, 0, list.stderr)
      assert.match(list.stdout, /"hidden"/)

      const hide = await runCli(['auto-groups', 'hide', 'x'], baseEnv(api))
      assert.equal(hide.code, 0, hide.stderr)
      assert.deepEqual(calls.at(-1).body, { slug: 'x' })
      const restore = await runCli(['auto-groups', 'restore', 'x'], baseEnv(api))
      assert.equal(restore.code, 0, restore.stderr)
      assert.equal(calls.at(-1).url, '/api/admin/relay/auto-groups/restore')
    },
  )
})

test('backup export / import / status 完成文件与请求闭环', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-cli-test-'))
  try {
    await withServer(
      ({ method, url, body }) => {
        if (method === 'GET' && url === '/api/admin/relay/backup/settings') {
          return {
            body: {
              success: true,
              data: { provider: 'webdav', autoBackup: true, intervalMinutes: 1440 },
            },
          }
        }
        if (method === 'POST' && url === '/api/admin/relay/backup/export') {
          assert.equal(body.passphrase, 'pass123')
          return {
            body: {
              success: true,
              data: {
                filename: 'b.json',
                checksum: 'abc',
                envelope: { format: 'ihui-relay-backup', version: 1 },
              },
            },
          }
        }
        if (method === 'POST' && url === '/api/admin/relay/backup/import') {
          return {
            body: {
              success: true,
              data: { mode: body.mode, routingGroups: { created: 1, updated: 2, skipped: 0 } },
            },
          }
        }
        return { status: 404, body: { success: false, error: 'not found' } }
      },
      async (api, calls) => {
        const status = await runCli(['backup', 'status'], baseEnv(api))
        assert.equal(status.code, 0, status.stderr)
        assert.match(status.stdout, /webdav/)

        const out = join(dir, 'backup.json')
        const exp = await runCli(
          ['backup', 'export', '--out', out],
          baseEnv(api, { IHUI_BACKUP_PASSPHRASE: 'pass123' }),
        )
        assert.equal(exp.code, 0, exp.stderr)
        assert.match(exp.stdout, /已导出加密备份/)
        assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')), {
          format: 'ihui-relay-backup',
          version: 1,
        })

        const imp = await runCli(
          ['backup', 'import', out, '--passphrase', 'pass123', '--mode', 'replace'],
          baseEnv(api),
        )
        assert.equal(imp.code, 0, imp.stderr)
        assert.deepEqual(calls.at(-1).body, {
          envelope: { format: 'ihui-relay-backup', version: 1 },
          passphrase: 'pass123',
          mode: 'replace',
        })
        assert.match(imp.stdout, /新建 1 个、更新 2 个/)
      },
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('model wires / model wire 调用模型映射管理接口并支持重置', async () => {
  await withServer(
    ({ method, url, body }) => {
      if (method === 'PUT' && url === '/api/admin/relay/model-wire/provider') {
        return { body: { success: true, data: { provider: body.provider, target: body.target } } }
      }
      if (method === 'PUT' && url === '/api/admin/relay/model-wire/model') {
        return { body: { success: true, data: { model: body.model, target: body.target } } }
      }
      if (
        method === 'GET' &&
        url === '/api/admin/relay/model-wire?provider=relay-b&model=relay-b%2Fmodel-2'
      ) {
        return {
          body: {
            success: true,
            data: {
              config: {
                version: 1,
                providers: { 'relay-b': 'vendor-c/*' },
                models: { 'relay-b/model-2': 'vendor-c/model-2-preview' },
              },
              resolution: { model: 'vendor-c/model-2-preview', source: 'model' },
            },
          },
        }
      }
      return { status: 404, body: { success: false, error: 'not found' } }
    },
    async (api, calls) => {
      const env = baseEnv(api)
      const prov = await runCli(['model', 'wire', 'relay-b/*', 'vendor-c/*'], env)
      assert.equal(prov.code, 0, prov.stderr)
      assert.deepEqual(calls.at(-1).body, { provider: 'relay-b', target: 'vendor-c/*' })

      const model = await runCli(
        ['model', 'wire', 'relay-b/model-2', 'vendor-c/model-2-preview'],
        env,
      )
      assert.equal(model.code, 0, model.stderr)
      assert.deepEqual(calls.at(-1).body, {
        model: 'relay-b/model-2',
        target: 'vendor-c/model-2-preview',
      })

      const reset = await runCli(['model', 'wire', 'relay-b/model-2', '--reset'], env)
      assert.equal(reset.code, 0, reset.stderr)
      assert.deepEqual(calls.at(-1).body, { model: 'relay-b/model-2', target: null })
      assert.match(reset.stdout, /已重置模型映射/)

      const list = await runCli(['model', 'wires', 'relay-b', 'relay-b/model-2'], env)
      assert.equal(list.code, 0, list.stderr)
      assert.match(list.stdout, /vendor-c\/model-2-preview/)
      assert.match(list.stdout, /来源 model/)
    },
  )
})

test('artifacts 列表与 pin/rename/folder/archive/duplicate/clear 对齐管理接口', async () => {
  await withServer(
    ({ method, url, body }) => {
      if (method === 'GET' && url === '/api/admin/relay/artifacts') {
        return {
          body: {
            success: true,
            data: {
              artifacts: [
                {
                  id: 'a1',
                  title: 'Alpha',
                  pinned: true,
                  archived: false,
                  folder: 'work',
                  shared: 'https://example.test/s/1',
                  sharedVersion: 2,
                  latestVersion: 3,
                  totalBytes: 2048,
                },
              ],
              broken: [],
            },
          },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/meta') {
        return {
          body: {
            success: true,
            data: {
              id: body.id,
              title: body.title ?? 'Alpha',
              pinned: body.pinned ?? false,
              archived: body.archived ?? false,
              folder: body.folder ?? '',
            },
          },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/duplicate') {
        return {
          body: {
            success: true,
            data: { id: 'a1-copy', title: 'Alpha (copy)', url: 'http://x/a/a1-copy/' },
          },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/clear') {
        return { body: { success: true, data: { cleared: 2, stats: { totalBytes: 0 } } } }
      }
      return { status: 404, body: { success: false, error: 'not found' } }
    },
    async (api, calls) => {
      const env = baseEnv(api)
      const list = await runCli(['artifacts'], env)
      assert.equal(list.code, 0, list.stderr)
      assert.match(list.stdout, /Alpha/)
      assert.match(list.stdout, /置顶/)
      assert.match(list.stdout, /已分享\(v2\)/)
      assert.match(list.stdout, /文件夹=work/)
      assert.match(list.stdout, /2\.0 KB/)

      const json = await runCli(['artifacts', 'list', '--json'], env)
      assert.equal(json.code, 0, json.stderr)
      assert.match(json.stdout, /"sharedVersion": 2/)

      const pin = await runCli(['artifacts', 'pin', 'a1'], env)
      assert.equal(pin.code, 0, pin.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', pinned: true })

      const unpin = await runCli(['artifacts', 'unpin', 'a1'], env)
      assert.equal(unpin.code, 0, unpin.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', pinned: false })

      const archive = await runCli(['artifacts', 'archive', 'a1'], env)
      assert.equal(archive.code, 0, archive.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', archived: true })

      const unarchive = await runCli(['artifacts', 'unarchive', 'a1'], env)
      assert.equal(unarchive.code, 0, unarchive.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', archived: false })

      const rename = await runCli(['artifacts', 'rename', 'a1', 'New', 'Name'], env)
      assert.equal(rename.code, 0, rename.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', title: 'New Name' })

      const folder = await runCli(['artifacts', 'folder', 'a1', 'reports'], env)
      assert.equal(folder.code, 0, folder.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', folder: 'reports' })

      const root = await runCli(['artifacts', 'folder', 'a1'], env)
      assert.equal(root.code, 0, root.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', folder: '' })

      const dup = await runCli(['artifacts', 'duplicate', 'a1'], env)
      assert.equal(dup.code, 0, dup.stderr)
      assert.match(dup.stdout, /a1-copy/)

      const clearDb = await runCli(['artifacts', 'clear', 'a1', 'db'], env)
      assert.equal(clearDb.code, 0, clearDb.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', what: 'db' })
      assert.match(clearDb.stdout, /数据文档 2 项/)

      const clearAssets = await runCli(['artifacts', 'clear', 'a1', 'assets'], env)
      assert.equal(clearAssets.code, 0, clearAssets.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', what: 'assets' })
      assert.match(clearAssets.stdout, /上传资产 2 项/)

      const bad = await runCli(['artifacts', 'clear', 'a1', 'all'], env)
      assert.equal(bad.code, 1)
      assert.match(bad.stderr, /用法: artifacts clear/)
    },
  )
})

test('artifacts share-site / types / new / import 对齐管理接口', async () => {
  await withServer(
    ({ method, url, body }) => {
      if (method === 'GET' && url === '/api/admin/relay/artifacts/share-site') {
        return {
          body: {
            success: true,
            data: {
              site: 'https://share.example.com',
              configured: 'https://share.example.com',
              envOverride: false,
            },
          },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/share-site') {
        const saved = body.site
        return {
          body: {
            success: true,
            data: {
              site: saved || 'http://127.0.0.1:8802',
              configured: saved,
              envOverride: false,
            },
          },
        }
      }
      if (method === 'GET' && url === '/api/admin/relay/artifacts/types') {
        return {
          body: {
            success: true,
            data: { types: [{ id: 'docs' }, { id: 'slides' }], guide: 'docs - Document\n' },
          },
        }
      }
      if (method === 'GET' && url === '/api/admin/relay/artifacts/types?type=docs') {
        return {
          body: { success: true, data: { types: [{ id: 'docs' }], guide: 'docs only\n' } },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/new') {
        return {
          body: {
            success: true,
            data: {
              id: 'n1',
              title: body.title || 'Document',
              version: 1,
              url: 'http://x/a/n1/',
            },
          },
        }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/import') {
        return {
          body: {
            success: true,
            data: {
              imported: true,
              id: 'i1',
              title: 'Imported',
              version: 3,
              url: 'http://x/a/i1/',
            },
          },
        }
      }
      return { status: 404, body: { success: false, error: 'not found' } }
    },
    async (api, calls) => {
      const env = baseEnv(api)
      const site = await runCli(['artifacts', 'share-site'], env)
      assert.equal(site.code, 0, site.stderr)
      assert.match(site.stdout, /分享站点：https:\/\/share\.example\.com/)

      const setSite = await runCli(['artifacts', 'share-site', 'https://share.example.com/'], env)
      assert.equal(setSite.code, 0, setSite.stderr)
      assert.deepEqual(calls.at(-1).body, { site: 'https://share.example.com/' })
      assert.match(setSite.stdout, /已保存分享站点/)

      const clearSite = await runCli(['artifacts', 'share-site', '--clear'], env)
      assert.equal(clearSite.code, 0, clearSite.stderr)
      assert.deepEqual(calls.at(-1).body, { site: '' })
      assert.match(clearSite.stdout, /已清除保存的分享站点/)

      const types = await runCli(['artifacts', 'types'], env)
      assert.equal(types.code, 0, types.stderr)
      assert.match(types.stdout, /docs - Document/)

      const typesJson = await runCli(['artifacts', 'types', 'docs', '--json'], env)
      assert.equal(typesJson.code, 0, typesJson.stderr)
      assert.match(typesJson.stdout, /"guide": "docs only/)
      assert.equal(calls.at(-1).url, '/api/admin/relay/artifacts/types?type=docs')

      const created = await runCli(['artifacts', 'new', 'docs', 'My', 'Doc'], env)
      assert.equal(created.code, 0, created.stderr)
      assert.deepEqual(calls.at(-1).body, { type: 'docs', title: 'My Doc' })
      assert.match(created.stdout, /已创建制品 n1：My Doc/)

      const imported = await runCli(
        ['artifacts', 'import', 'https://share.example.com/s/abcdefghijklmnop'],
        env,
      )
      assert.equal(imported.code, 0, imported.stderr)
      assert.deepEqual(calls.at(-1).body, {
        url: 'https://share.example.com/s/abcdefghijklmnop',
      })
      assert.match(imported.stdout, /已导入制品 i1：Imported  v3/)

      const missingNew = await runCli(['artifacts', 'new'], env)
      assert.equal(missingNew.code, 1)
      assert.match(missingNew.stderr, /用法: artifacts new/)

      const missingImport = await runCli(['artifacts', 'import'], env)
      assert.equal(missingImport.code, 1)
      assert.match(missingImport.stderr, /用法: artifacts import/)
    },
  )
})

test('artifacts share-access 查询、ACL 更新、邀请链接创建与撤销', async () => {
  const state = {
    id: 'a1',
    access: 'invited',
    defaultRole: 'comment',
    comments: true,
    acl: [{ subject: 'friend@example.com', role: 'edit', label: 'friend@example.com' }],
    requests: [
      {
        id: 'req1',
        visitor: 'visitor1234567890abcd',
        name: '访客甲',
        note: '请给我编辑',
        status: 'pending',
      },
    ],
    links: [
      {
        id: 'link1',
        token: 'tok',
        url: 'https://share.example.com/s/abcdefghijklmnop?invite=tok',
        role: 'view',
        maxUses: 2,
        uses: 0,
        exp: 0,
      },
    ],
  }
  await withServer(
    ({ method, url, body }) => {
      if (method === 'GET' && url === '/api/admin/relay/artifacts/share-access?id=a1') {
        return { body: { success: true, data: state } }
      }
      if (method === 'POST' && url === '/api/admin/relay/artifacts/share-access') {
        if (body.action === 'invite') {
          return {
            body: {
              success: true,
              data: {
                id: 'link2',
                artifactId: 'a1',
                url: 'https://share.example.com/s/abcdefghijklmnop?invite=newtok',
                role: body.role,
                maxUses: body.maxUses,
                uses: 0,
                exp: 0,
              },
            },
          }
        }
        if (body.action === 'revoke') {
          return {
            body: { success: true, data: { id: 'a1', revoked: body.linkId === 'link2' } },
          }
        }
        return {
          body: {
            success: true,
            data: {
              ...state,
              access: body.access ?? state.access,
              defaultRole: body.defaultRole ?? state.defaultRole,
              comments: body.comments ?? state.comments,
            },
          },
        }
      }
      return { status: 404, body: { success: false, error: 'not found' } }
    },
    async (api, calls) => {
      const env = baseEnv(api)
      const shown = await runCli(['artifacts', 'share-access', 'a1'], env)
      assert.equal(shown.code, 0, shown.stderr)
      assert.match(shown.stdout, /分享访问 a1：invited \/ 默认角色 comment \/ 评论 开启/)
      assert.match(shown.stdout, /friend@example\.com  edit/)
      assert.match(shown.stdout, /待审批申请（1）/)
      assert.match(shown.stdout, /访客甲/)

      const json = await runCli(['artifacts', 'share-access', 'a1', '--json'], env)
      assert.equal(json.code, 0, json.stderr)
      assert.match(json.stdout, /"defaultRole": "comment"/)

      const set = await runCli(
        ['artifacts', 'share-access', 'a1', 'invite-email', 'new@example.com', 'view'],
        env,
      )
      assert.equal(set.code, 0, set.stderr)
      assert.deepEqual(calls.at(-1).body, {
        id: 'a1',
        inviteEmail: 'new@example.com',
        inviteRole: 'view',
      })

      const comments = await runCli(['artifacts', 'share-access', 'a1', 'comments', 'off'], env)
      assert.equal(comments.code, 0, comments.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', comments: false })

      const approve = await runCli(
        ['artifacts', 'share-access', 'a1', 'approve', 'req1', 'edit'],
        env,
      )
      assert.equal(approve.code, 0, approve.stderr)
      assert.deepEqual(calls.at(-1).body, {
        id: 'a1',
        decideRequestId: 'req1',
        decision: 'approve',
        inviteRole: 'edit',
      })

      const invite = await runCli(
        [
          'artifacts',
          'share-access',
          'a1',
          'invite-link',
          'view',
          '--max-uses',
          '3',
          '--ttl-hours',
          '24',
        ],
        env,
      )
      assert.equal(invite.code, 0, invite.stderr)
      assert.deepEqual(calls.at(-1).body, {
        id: 'a1',
        action: 'invite',
        role: 'view',
        maxUses: 3,
        ttlHours: 24,
      })
      assert.match(invite.stdout, /已创建邀请链接 link2/)
      assert.match(invite.stdout, /可用 0\/3 次/)

      const revoke = await runCli(['artifacts', 'share-access', 'a1', 'revoke-link', 'link2'], env)
      assert.equal(revoke.code, 0, revoke.stderr)
      assert.deepEqual(calls.at(-1).body, { id: 'a1', action: 'revoke', linkId: 'link2' })
      assert.match(revoke.stdout, /已撤销邀请链接 link2/)

      const missing = await runCli(['artifacts', 'share-access'], env)
      assert.equal(missing.code, 1)
      assert.match(missing.stderr, /用法: artifacts share-access/)

      const badSub = await runCli(['artifacts', 'share-access', 'a1', 'nope'], env)
      assert.equal(badSub.code, 1)
      assert.match(badSub.stderr, /未知 share-access 子命令/)
    },
  )
})

test('缺失令牌退出码 2，网关错误透传中文提示且不含令牌', async () => {
  await withServer(
    () => ({ status: 403, body: { success: false, error: '仅管理员可访问' } }),
    async (api) => {
      const env = baseEnv(api)
      const noToken = await runCli(['route', 'list'], { ...env, IHUI_ADMIN_TOKEN: '' })
      assert.equal(noToken.code, 2)
      assert.match(noToken.stderr, /未找到管理员令牌/)

      const denied = await runCli(['route', 'list'], env)
      assert.equal(denied.code, 1)
      assert.match(denied.stderr, /仅管理员可访问/)
      assert.ok(!denied.stderr.includes('secret-token-abc'))
    },
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
