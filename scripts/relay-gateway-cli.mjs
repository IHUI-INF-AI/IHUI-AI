#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * relay-gateway-cli —— 网关管理命令行（2026-12-21，对标 Magpie CLI）。
 *
 * 覆盖本轮新增的路由组管理 / 上下文拆解 / 自动组隐藏 / 加密备份同步：
 *  - route list | show | plan | copy | delete
 *  - context [--json]
 *  - auto-groups list | hide | restore
 *  - backup status | export | import | upload | download | test
 *
 * 认证令牌依次取 --token / IHUI_ADMIN_TOKEN / ~/.ihui/settings.json 的 apiKey；
 * 网关地址依次取 --api / IHUI_API_URL / settings.json 的 apiUrl / http://127.0.0.1:8802。
 * 任何输出都不回显令牌；备份口令建议放 IHUI_BACKUP_PASSPHRASE，避免出现在命令历史。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'

const USAGE = `用法:
  node scripts/relay-gateway-cli.mjs [全局选项] <命令> [参数]
全局选项: --api <url> --token <管理员令牌> --json
  route list
  route show <slug>
  route plan <slug> --message <文本> [--agent <id>] [--effort <档位>] [--cwd <目录>] [--subagent]
  route copy <slug> <新slug> [--name <展示名>]
  route delete <slug>
  context
  auto-groups list
  auto-groups hide <slug>
  auto-groups restore <slug>
  backup status
  backup export --passphrase <口令> [--out <文件>]
  backup import <文件> --passphrase <口令> [--mode merge|replace]
  backup upload [--passphrase <口令>]
  backup download [--passphrase <口令>] [--mode merge|replace]
  backup test
  import presets
  import preview <magpie://import?... 或 https://…/import#...> [--key <密钥>]
  import add <导入链接> [--key <密钥>] --yes
  gateway-key list
  gateway-key admin <id> local|any|off
  gateway-key library <id> local|any|off
  model wires [provider] [model]
  model wire <provider/model 或 provider/*> <上游名> [--reset]
  artifacts [list]
  artifacts pin|unpin|archive|unarchive <id>
  artifacts rename <id> <标题>
  artifacts folder <id> [文件夹]
  artifacts duplicate <id>
  artifacts clear <id> db|assets
  artifacts share-site [地址] [--clear]
  artifacts types [类型]
  artifacts new <类型> [标题...]
  artifacts import <分享链接>
  artifacts share-access <id> [access|default-role|comments|invite-email|invite-visitor|deny|remove|approve|deny-request|invite-link|revoke-link ...]`

const VALUE_OPTS = new Set([
  '--api',
  '--token',
  '--out',
  '--passphrase',
  '--mode',
  '--name',
  '--message',
  '--agent',
  '--effort',
  '--cwd',
  '--key',
  '--link',
  '--max-uses',
  '--ttl-hours',
])
const FLAG_OPTS = new Set(['--json', '--subagent', '--yes', '--reset', '--clear'])

function parseArgv(argv) {
  const opts = {}
  const pos = []
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--help' || a === '-h') {
      opts.help = true
    } else if (FLAG_OPTS.has(a)) {
      opts[a.slice(2)] = true
    } else if (VALUE_OPTS.has(a)) {
      const v = argv[i + 1]
      if (v === undefined) throw new Error(`选项 ${a} 缺少值`)
      opts[a.slice(2)] = v
      i += 1
    } else if (a.startsWith('--')) {
      throw new Error(`未知选项: ${a}`)
    } else {
      pos.push(a)
    }
  }
  return { opts, pos }
}

function loadSettings() {
  const p = resolve(process.env.IHUI_SETTINGS_PATH || `${homedir()}/.ihui/settings.json`)
  if (!existsSync(p)) return {}
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch {
    return {}
  }
}

function resolveConnection(opts) {
  const settings = loadSettings()
  const api = String(
    opts.api || process.env.IHUI_API_URL || settings.apiUrl || 'http://127.0.0.1:8802',
  ).replace(/\/+$/, '')
  const token = String(opts.token || process.env.IHUI_ADMIN_TOKEN || settings.apiKey || '').trim()
  return { api, token }
}

async function callApi(ctx, method, path, body) {
  if (!ctx.token)
    throw Object.assign(
      new Error('未找到管理员令牌：请传 --token、设置 IHUI_ADMIN_TOKEN 或先完成 ihui login'),
      { exitCode: 2 },
    )
  let res
  try {
    res = await fetch(`${ctx.api}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${ctx.token}`,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
  } catch (e) {
    throw new Error(`请求网关失败（${ctx.api}）：${e instanceof Error ? e.message : String(e)}`)
  }
  let payload = null
  try {
    payload = await res.json()
  } catch {
    payload = null
  }
  if (!res.ok || !payload || payload.success === false) {
    const msg = (payload && (payload.error || payload.message)) || `HTTP ${res.status}`
    throw new Error(
      `网关返回错误（${res.status}）：${typeof msg === 'string' ? msg : JSON.stringify(msg)}`,
    )
  }
  return payload.data
}

function printJson(data) {
  process.stdout.write(`${JSON.stringify(data, null, 2)}\n`)
}

function formatSize(n) {
  const bytes = Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

function printShareAccess(state) {
  const id = state?.id || ''
  const acl = Array.isArray(state?.acl) ? state.acl : []
  const links = Array.isArray(state?.links) ? state.links : []
  const requests = Array.isArray(state?.requests) ? state.requests : []
  process.stdout.write(
    `分享访问 ${id}：${state?.access || ''} / 默认角色 ${state?.defaultRole || ''} / 评论 ${state?.comments ? '开启' : '关闭'}\n`,
  )
  process.stdout.write(acl.length ? `ACL 名单（${acl.length}）:\n` : 'ACL 名单：空\n')
  for (const entry of acl) {
    process.stdout.write(
      `  ${entry.subject}  ${entry.role}${entry.label && entry.label !== entry.subject ? `  (${entry.label})` : ''}\n`,
    )
  }
  process.stdout.write(links.length ? `邀请链接（${links.length}）:\n` : '邀请链接：无\n')
  for (const link of links) {
    const exp = link.exp ? new Date(link.exp).toISOString() : '永久'
    process.stdout.write(
      `  ${link.id || ''}  ${link.role}  已用 ${link.uses ?? 0}/${link.maxUses ?? 1}  到期 ${exp}  ${link.url || ''}\n`,
    )
  }
  const pending = requests.filter((req) => req.status === 'pending')
  process.stdout.write(pending.length ? `待审批申请（${pending.length}）:\n` : '待审批申请：无\n')
  for (const req of pending) {
    process.stdout.write(
      `  ${req.id}  ${req.name || ''}  ${req.visitor}${req.note ? `  ${req.note}` : ''}\n`,
    )
  }
}

function printRouteList(list) {
  if (!list.length) {
    process.stdout.write('暂无路由组\n')
    return
  }
  for (const g of list) {
    const members = Array.isArray(g.members) ? g.members.length : 0
    process.stdout.write(
      `group/${g.slug}  ${g.displayName || ''}  策略=${g.strategy}  成员=${members}  ${g.enabled === false ? '已停用' : '启用'}\n`,
    )
  }
}

function printImportPreview(p) {
  const endpoints = p?.endpoints && typeof p.endpoints === 'object' ? p.endpoints : {}
  const models = Array.isArray(p?.models) ? p.models : []
  const warnings = Array.isArray(p?.warnings) ? p.warnings : []
  process.stdout.write(`将添加 provider：${p?.name || ''}（id=${p?.id || ''}）\n`)
  process.stdout.write(
    `主端点：${p?.primary?.endpoint || '-'} ${p?.primary?.baseUrl || ''}（${p?.primary?.apiFormat || ''}）\n`,
  )
  const otherEndpoints = Object.entries(endpoints)
    .filter(([kind]) => kind !== p?.primary?.endpoint)
    .map(([kind, url]) => `${kind}=${url}`)
  if (otherEndpoints.length) process.stdout.write(`其他端点：${otherEndpoints.join('  ')}\n`)
  process.stdout.write(
    `模型（${models.length}）：${models.length ? models.join(', ') : '（未指定）'}\n`,
  )
  process.stdout.write(
    p?.hasKey
      ? `API Key：已提供（${p?.keyMasked || '***'}）\n`
      : 'API Key：未提供（添加时需要粘贴）\n',
  )
  if (p?.website) process.stdout.write(`网站：${p.website}\n`)
  if (p?.keys) process.stdout.write(`Key 页面：${p.keys}\n`)
  if (p?.icon) process.stdout.write(`图标：确认后保存 ${p.icon}\n`)
  if (p?.balance)
    process.stdout.write(
      `余额读取：${p.balance.method || 'GET'} ${p.balance.url}${p.balance.path ? `  取值=${p.balance.path}` : ''}\n`,
    )
  for (const w of warnings) process.stdout.write(`警告：${w}\n`)
  process.stdout.write('以上仅为预览，尚未保存；确认无误后用 import add <链接> --yes 添加\n')
}

function passphraseOf(opts) {
  return opts.passphrase || process.env.IHUI_BACKUP_PASSPHRASE || ''
}

async function run(ctx, opts, pos) {
  const [cmd, sub, ...rest] = pos
  if (cmd === 'artifacts') {
    const action = sub || 'list'
    if (action === 'list') {
      const data = await callApi(ctx, 'GET', '/api/admin/relay/artifacts')
      const list = Array.isArray(data?.artifacts) ? data.artifacts : []
      if (opts.json) return printJson(list)
      if (!list.length) {
        process.stdout.write('暂无制品\n')
        return
      }
      for (const a of list) {
        const flags = []
        if (a.pinned) flags.push('置顶')
        if (a.archived) flags.push('已归档')
        if (a.shared) flags.push(a.sharedVersion ? `已分享(v${a.sharedVersion})` : '已分享')
        const folder = a.folder ? `  文件夹=${a.folder}` : ''
        process.stdout.write(
          `${a.id}  ${a.title || ''}${flags.length ? `  [${flags.join(',')}]` : ''}${folder}  v${a.latestVersion ?? 0}  ${formatSize(a.totalBytes)}\n`,
        )
      }
      const broken = Array.isArray(data?.broken) ? data.broken : []
      if (broken.length) process.stdout.write(`另有 ${broken.length} 个损坏目录未列出\n`)
      return
    }
    if (['pin', 'unpin', 'archive', 'unarchive'].includes(action)) {
      const id = rest[0]
      if (!id) throw new Error(`用法: artifacts ${action} <id>`)
      const field = action === 'pin' || action === 'unpin' ? 'pinned' : 'archived'
      const value = action === 'pin' || action === 'archive'
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/meta', {
        id,
        [field]: value,
      })
      if (opts.json) return printJson(out)
      const verb =
        action === 'pin'
          ? '已置顶'
          : action === 'unpin'
            ? '已取消置顶'
            : action === 'archive'
              ? '已归档'
              : '已取消归档'
      process.stdout.write(`${verb}制品 ${out?.id || id}：${out?.title || ''}\n`)
      return
    }
    if (action === 'rename') {
      const id = rest[0]
      const title = rest.slice(1).join(' ').trim()
      if (!id || !title) throw new Error('用法: artifacts rename <id> <标题>')
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/meta', { id, title })
      if (opts.json) return printJson(out)
      process.stdout.write(`已重命名制品 ${out?.id || id}：${out?.title || title}\n`)
      return
    }
    if (action === 'folder') {
      const id = rest[0]
      if (!id) throw new Error('用法: artifacts folder <id> [文件夹]')
      const folder = rest.slice(1).join(' ').trim()
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/meta', { id, folder })
      if (opts.json) return printJson(out)
      process.stdout.write(
        `已将制品 ${out?.id || id} 移动到${folder ? `文件夹 ${folder}` : '根目录'}\n`,
      )
      return
    }
    if (action === 'duplicate') {
      const id = rest[0]
      if (!id) throw new Error('用法: artifacts duplicate <id>')
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/duplicate', { id })
      if (opts.json) return printJson(out)
      process.stdout.write(`已复制制品：${out?.id || ''}  ${out?.title || ''}  ${out?.url || ''}\n`)
      return
    }
    if (action === 'clear') {
      const id = rest[0]
      const what = String(rest[1] || '').toLowerCase()
      if (!id || !['db', 'assets'].includes(what)) {
        throw new Error('用法: artifacts clear <id> db|assets')
      }
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/clear', { id, what })
      if (opts.json) return printJson(out)
      process.stdout.write(
        `已清空制品 ${id} 的${what === 'db' ? '数据文档' : '上传资产'} ${out?.cleared ?? 0} 项，当前占用 ${formatSize(out?.stats?.totalBytes)}\n`,
      )
      return
    }
    if (action === 'share-site') {
      const url = rest.join(' ').trim()
      const out =
        opts.clear || url
          ? await callApi(ctx, 'POST', '/api/admin/relay/artifacts/share-site', {
              site: opts.clear ? '' : url,
            })
          : await callApi(ctx, 'GET', '/api/admin/relay/artifacts/share-site')
      if (opts.json) return printJson(out)
      const suffix = out?.envOverride ? '（当前由 MAGPIE_SHARE_SITE 环境变量覆盖）' : ''
      if (opts.clear) {
        process.stdout.write(`已清除保存的分享站点；当前生效地址：${out?.site || ''}${suffix}\n`)
      } else if (url) {
        process.stdout.write(
          `已保存分享站点：${out?.configured || ''}；当前生效地址：${out?.site || ''}${suffix}\n`,
        )
      } else {
        process.stdout.write(
          `分享站点：${out?.site || ''}（保存值：${out?.configured || '未设置'}）${suffix}\n`,
        )
      }
      return
    }
    if (action === 'types') {
      const type = rest[0] || ''
      const path = `/api/admin/relay/artifacts/types${type ? `?type=${encodeURIComponent(type)}` : ''}`
      const out = await callApi(ctx, 'GET', path)
      if (opts.json) return printJson(out)
      const guide = String(out?.guide || '')
      process.stdout.write(guide.endsWith('\n') ? guide : `${guide}\n`)
      return
    }
    if (action === 'new') {
      const type = rest[0]
      if (!type) throw new Error('用法: artifacts new <类型> [标题...]')
      const title = rest.slice(1).join(' ').trim()
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/new', {
        type,
        ...(title ? { title } : {}),
      })
      if (opts.json) return printJson(out)
      process.stdout.write(
        `已创建制品 ${out?.id || ''}：${out?.title || ''}  v${out?.version ?? 1}  ${out?.url || ''}\n`,
      )
      return
    }
    if (action === 'import') {
      const url = rest.join(' ').trim()
      if (!url) throw new Error('用法: artifacts import <分享链接>')
      const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/import', { url })
      if (opts.json) return printJson(out)
      process.stdout.write(
        `已导入制品 ${out?.id || ''}：${out?.title || ''}  v${out?.version ?? 1}  ${out?.url || ''}\n`,
      )
      return
    }
    if (action === 'share-access') {
      const id = rest[0]
      if (!id) {
        throw new Error(
          '用法: artifacts share-access <id> [access|default-role|comments|invite-email|invite-visitor|deny|remove|approve|deny-request|invite-link|revoke-link ...]',
        )
      }
      const sub = rest[1] || ''
      const args = rest.slice(2)
      if (sub === 'invite-link' || sub === 'invite') {
        const role = args[0] || ''
        const body = { id, action: 'invite' }
        if (role) body.role = role
        if (opts['max-uses'] !== undefined) body.maxUses = Number(opts['max-uses'])
        if (opts['ttl-hours'] !== undefined) body.ttlHours = Number(opts['ttl-hours'])
        const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/share-access', body)
        if (opts.json) return printJson(out)
        process.stdout.write(
          `已创建邀请链接 ${out?.id || ''}（角色 ${out?.role || role || 'interact'}，可用 ${out?.uses ?? 0}/${out?.maxUses ?? 1} 次）：${out?.url || ''}\n`,
        )
        return
      }
      if (sub === 'revoke-link' || sub === 'revoke') {
        const linkId = args[0]
        if (!linkId) throw new Error('用法: artifacts share-access <id> revoke-link <链接ID或令牌>')
        const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/share-access', {
          id,
          action: 'revoke',
          linkId,
        })
        if (opts.json) return printJson(out)
        process.stdout.write(
          out?.revoked ? `已撤销邀请链接 ${linkId}\n` : `未找到可撤销的邀请链接 ${linkId}\n`,
        )
        return
      }
      if (sub) {
        const body = { id }
        if (sub === 'access') {
          if (!args[0]) throw new Error('用法: artifacts share-access <id> access anyone|invited')
          body.access = args[0]
        } else if (sub === 'default-role' || sub === 'role') {
          if (!args[0]) throw new Error('用法: artifacts share-access <id> default-role <角色>')
          body.defaultRole = args[0]
        } else if (sub === 'comments') {
          const raw = String(args[0] || '').toLowerCase()
          if (!['on', 'off', 'true', 'false'].includes(raw)) {
            throw new Error('用法: artifacts share-access <id> comments on|off')
          }
          body.comments = raw === 'on' || raw === 'true'
        } else if (sub === 'invite-email' || sub === 'invite-visitor') {
          if (!args[0]) {
            throw new Error(`用法: artifacts share-access <id> ${sub} <对象> [角色]`)
          }
          if (sub === 'invite-email') body.inviteEmail = args[0]
          else body.inviteVisitor = args[0]
          if (args[1]) body.inviteRole = args[1]
        } else if (sub === 'deny' || sub === 'deny-visitor') {
          if (!args[0]) throw new Error('用法: artifacts share-access <id> deny <访客ID>')
          body.denyVisitor = args[0]
        } else if (sub === 'remove') {
          if (!args[0]) throw new Error('用法: artifacts share-access <id> remove <邮箱或访客ID>')
          body.remove = args[0]
        } else if (sub === 'approve' || sub === 'deny-request') {
          if (!args[0]) {
            throw new Error(`用法: artifacts share-access <id> ${sub} <申请ID> [角色]`)
          }
          body.decideRequestId = args[0]
          body.decision = sub === 'approve' ? 'approve' : 'deny'
          if (sub === 'approve' && args[1]) body.inviteRole = args[1]
        } else if (sub !== 'get' && sub !== 'show') {
          throw new Error(`未知 share-access 子命令: ${sub}`)
        }
        const out = await callApi(ctx, 'POST', '/api/admin/relay/artifacts/share-access', body)
        if (opts.json) return printJson(out)
        printShareAccess(out)
        return
      }
      const out = await callApi(
        ctx,
        'GET',
        `/api/admin/relay/artifacts/share-access?id=${encodeURIComponent(id)}`,
      )
      if (opts.json) return printJson(out)
      printShareAccess(out)
      return
    }
    throw new Error(`未知 artifacts 子命令: ${sub || ''}`)
  }
  if (cmd === 'route') {
    if (sub === 'list') {
      const data = await callApi(ctx, 'GET', '/api/admin/relay/routing-groups')
      const list = Array.isArray(data?.list) ? data.list : []
      if (opts.json) return printJson(list)
      return printRouteList(list)
    }
    if (sub === 'show') {
      const slug = rest[0]
      if (!slug) throw new Error('用法: route show <slug>')
      const data = await callApi(ctx, 'GET', '/api/admin/relay/routing-groups')
      const list = Array.isArray(data?.list) ? data.list : []
      const hit = list.find((g) => g.slug === slug || `group/${g.slug}` === slug)
      if (!hit) throw new Error(`未找到路由组: ${slug}`)
      if (opts.json) return printJson(hit)
      return printJson(hit)
    }
    if (sub === 'plan') {
      const slug = rest[0]
      if (!slug || !opts.message) throw new Error('用法: route plan <slug> --message <文本>')
      const body = {
        messages: [{ role: 'user', content: opts.message }],
        ...(opts.agent ? { agent: opts.agent } : {}),
        ...(opts.effort ? { reasoningEffort: opts.effort } : {}),
        ...(opts.cwd ? { cwd: opts.cwd } : {}),
        ...(opts.subagent ? { isSubagent: true } : {}),
      }
      const data = await callApi(
        ctx,
        'POST',
        `/api/admin/relay/routing-groups/${encodeURIComponent(slug)}/plan`,
        body,
      )
      if (opts.json) return printJson(data)
      const order = Array.isArray(data?.plan?.attempts)
        ? data.plan.attempts.map((a) => a.model || a.ref || '').join(' → ')
        : ''
      const trace = data?.decision?.trace || data?.trace || ''
      process.stdout.write(
        `路由组 ${slug} 计划：${data?.model || order || data?.decision?.model || '（无成员）'}\n`,
      )
      if (order) process.stdout.write(`尝试顺序：${order}\n`)
      if (trace)
        process.stdout.write(
          `意图来源：${typeof trace === 'string' ? trace : JSON.stringify(trace)}\n`,
        )
      return
    }
    if (sub === 'copy') {
      const [slug, newSlug] = rest
      if (!slug || !newSlug) throw new Error('用法: route copy <slug> <新slug> [--name <展示名>]')
      const body = { slug: newSlug, ...(opts.name ? { displayName: opts.name } : {}) }
      const data = await callApi(
        ctx,
        'POST',
        `/api/admin/relay/routing-groups/${encodeURIComponent(slug)}/copy`,
        body,
      )
      if (opts.json) return printJson(data)
      process.stdout.write(`已复制为 group/${data?.slug || newSlug}\n`)
      return
    }
    if (sub === 'delete') {
      const slug = rest[0]
      if (!slug) throw new Error('用法: route delete <slug>')
      const data = await callApi(ctx, 'GET', '/api/admin/relay/routing-groups')
      const list = Array.isArray(data?.list) ? data.list : []
      const hit = list.find((g) => g.slug === slug || `group/${g.slug}` === slug)
      if (!hit) throw new Error(`未找到路由组: ${slug}`)
      const del = await callApi(
        ctx,
        'DELETE',
        `/api/admin/relay/routing-groups/${encodeURIComponent(hit.id)}`,
      )
      if (opts.json) return printJson(del)
      process.stdout.write(`已删除路由组 ${hit.slug}\n`)
      return
    }
    throw new Error(`未知 route 子命令: ${sub || ''}`)
  }

  if (cmd === 'gateway-key') {
    if (sub === 'list') {
      const data = await callApi(ctx, 'GET', '/api/admin/relay/api-keys?page=1&pageSize=100')
      const list = Array.isArray(data?.list) ? data.list : []
      if (opts.json) return printJson(list)
      if (!list.length) {
        process.stdout.write('暂无网关 Key\n')
        return
      }
      for (const k of list) {
        const perms = Array.isArray(k.permissions) ? k.permissions : []
        const admin = perms.includes('magpie:admin:any')
          ? 'any'
          : perms.includes('magpie:admin:local')
            ? 'local'
            : 'off'
        const library = perms.includes('magpie:library:any')
          ? 'any'
          : perms.includes('magpie:library:local')
            ? 'local'
            : 'off'
        process.stdout.write(
          `${k.id}  ${k.name || ''}  ${k.key || ''}  状态=${k.status || 'active'}  admin=${admin}  library=${library}\n`,
        )
      }
      return
    }
    const kind = sub === 'admin' || sub === 'library' ? sub : ''
    const [id, level] = rest
    if (!kind || !id || !['local', 'any', 'off'].includes(String(level || ''))) {
      throw new Error('用法: gateway-key admin|library <id> local|any|off')
    }
    const baseUrl = `/api/admin/relay/api-keys/${encodeURIComponent(id)}`
    const row = await callApi(ctx, 'GET', baseUrl)
    const current = Array.isArray(row?.permissions) ? row.permissions.map(String) : []
    const prefix = kind === 'admin' ? 'magpie:admin:' : 'magpie:library:'
    const next = current.filter((p) => !p.startsWith(prefix))
    if (level !== 'off') next.push(`${prefix}${level}`)
    const updated = await callApi(ctx, 'PATCH', baseUrl, { permissions: next })
    if (opts.json) return printJson(updated)
    process.stdout.write(
      `已更新网关 Key ${id}：${kind}=${level === 'off' ? 'off（已关闭）' : level}\n`,
    )
    return
  }

  if (cmd === 'model') {
    if (sub === 'wires') {
      const qs = new URLSearchParams()
      if (rest[0]) qs.set('provider', rest[0])
      if (rest[1]) qs.set('model', rest[1])
      const suffix = qs.toString() ? `?${qs.toString()}` : ''
      const data = await callApi(ctx, 'GET', `/api/admin/relay/model-wire${suffix}`)
      if (opts.json) return printJson(data)
      const config = data?.config || {}
      const providers = Object.entries(config.providers || {})
      const models = Object.entries(config.models || {})
      if (!providers.length && !models.length) {
        process.stdout.write('暂无模型上游名映射\n')
      } else {
        for (const [p, target] of providers) process.stdout.write(`provider/${p}  →  ${target}\n`)
        for (const [m, target] of models) process.stdout.write(`${m}  →  ${target}\n`)
      }
      if (data?.resolution) {
        process.stdout.write(
          `解析 ${data.resolution.model}（来源 ${data.resolution.source}${data.resolution.providerRule ? `，规则 ${data.resolution.providerRule}` : ''}）\n`,
        )
      }
      return
    }
    if (sub === 'wire') {
      const [source, targetArg] = rest
      if (!source)
        throw new Error('用法: model wire <provider/model 或 provider/*> <上游名> [--reset]')
      const reset = Boolean(opts.reset) || targetArg === '--reset'
      const target = reset ? '' : targetArg
      if (!reset && !target) throw new Error('缺少上游名（重置请加 --reset）')
      const isProviderRule = source.includes('/') && source.endsWith('/*')
      const isModelRule = source.includes('/') && !isProviderRule
      const data = isModelRule
        ? await callApi(ctx, 'PUT', '/api/admin/relay/model-wire/model', {
            model: source,
            target: reset ? null : target,
          })
        : await callApi(ctx, 'PUT', '/api/admin/relay/model-wire/provider', {
            provider: isProviderRule ? source.slice(0, -2) : source,
            target: reset ? null : target,
          })
      if (opts.json) return printJson(data)
      if (isModelRule) {
        process.stdout.write(
          reset ? `已重置模型映射 ${source}\n` : `已设置模型映射 ${source} → ${target}\n`,
        )
      } else {
        const provider = isProviderRule ? source.slice(0, -2) : source
        process.stdout.write(
          reset
            ? `已重置 Provider 映射 ${provider}\n`
            : `已设置 Provider 映射 ${provider} → ${target}\n`,
        )
      }
      return
    }
    throw new Error(`未知 model 子命令: ${sub || ''}`)
  }

  if (cmd === 'import') {
    const link = rest[0] || opts.link
    if (sub === 'presets') {
      const data = await callApi(ctx, 'GET', '/api/admin/relay/import/presets')
      const presets = Array.isArray(data?.presets) ? data.presets : []
      if (opts.json) return printJson(presets)
      for (const p of presets) {
        const regions =
          Array.isArray(p.regions) && p.regions.length ? `  区域=${p.regions.join('/')}` : ''
        process.stdout.write(`${p.id}  ${p.name}${regions}\n`)
      }
      return
    }
    if (sub === 'preview') {
      if (!link) throw new Error('用法: import preview <导入链接> [--key <密钥>]')
      const data = await callApi(ctx, 'POST', '/api/admin/relay/import/preview', {
        link,
        ...(opts.key ? { key: opts.key } : {}),
      })
      if (opts.json) return printJson(data)
      return printImportPreview(data)
    }
    if (sub === 'add') {
      if (!link) throw new Error('用法: import add <导入链接> [--key <密钥>] --yes')
      if (!opts.yes)
        throw new Error(
          '添加 provider 前请加 --yes 明确确认（先运行 import preview 查看将添加的内容）',
        )
      const data = await callApi(ctx, 'POST', '/api/admin/relay/import/commit', {
        link,
        confirm: true,
        ...(opts.key ? { key: opts.key } : {}),
      })
      if (opts.json) return printJson(data)
      process.stdout.write(
        `已添加 provider：${data?.provider?.name || ''}（id=${data?.provider?.code || ''}），主端点 ${data?.provider?.apiFormat || ''} ${data?.provider?.baseUrl || ''}\n`,
      )
      if (data?.keyPool?.keyPrefix)
        process.stdout.write(`已保存 Key 到 Key 池：${data.keyPool.keyPrefix}\n`)
      process.stdout.write(
        `模型：请求 ${data?.models?.requested ?? 0} 个，登记 ${data?.models?.inserted ?? 0} 个\n`,
      )
      if (data?.models?.publishRequired)
        process.stdout.write('提示：模型已登记为未公开上架，补齐价格后在网关模型中上架即可调用\n')
      if (data?.icon)
        process.stdout.write(
          data.icon.saved
            ? `图标已保存：${data.icon.path}\n`
            : `图标未保存：${data.icon.error || '未知原因'}\n`,
        )
      for (const w of data?.warnings || []) process.stdout.write(`警告：${w}\n`)
      return
    }
    throw new Error(`未知 import 子命令: ${sub || ''}`)
  }

  if (cmd === 'context') {
    const data = await callApi(ctx, 'GET', '/api/admin/relay/context-breakdown')
    if (opts.json) return printJson(data)
    const entries = Array.isArray(data?.entries) ? data.entries : []
    const agents = Array.isArray(data?.byAgent) ? data.byAgent : []
    process.stdout.write(`最近请求：${entries.length} 条；按智能体：${agents.length} 个\n`)
    for (const e of entries.slice(0, 5)) {
      const total = e.totalTokens ?? e.total ?? 0
      const score = e.score ?? e.efficiency ?? '-'
      process.stdout.write(
        `  ${e.model || e.endpoint || '请求'}  约 ${total} token  评分 ${score}\n`,
      )
    }
    return
  }

  if (cmd === 'auto-groups') {
    if (sub === 'list') {
      const data = await callApi(ctx, 'GET', '/api/admin/relay/auto-groups')
      if (opts.json) return printJson(data)
      const available = Array.isArray(data?.available) ? data.available : []
      const hidden = Array.isArray(data?.hidden) ? data.hidden : []
      process.stdout.write(`自动组可用 ${available.length} 个，已隐藏 ${hidden.length} 个\n`)
      if (hidden.length) process.stdout.write(`已隐藏：${hidden.join(', ')}\n`)
      return
    }
    if (sub === 'hide' || sub === 'restore') {
      const slug = rest[0]
      if (!slug) throw new Error(`用法: auto-groups ${sub} <slug>`)
      const data = await callApi(ctx, 'POST', `/api/admin/relay/auto-groups/${sub}`, { slug })
      if (opts.json) return printJson(data)
      process.stdout.write(sub === 'hide' ? `已隐藏自动组 ${slug}\n` : `已恢复自动组 ${slug}\n`)
      return
    }
    throw new Error(`未知 auto-groups 子命令: ${sub || ''}`)
  }

  if (cmd === 'backup') {
    if (sub === 'status') {
      const data = await callApi(ctx, 'GET', '/api/admin/relay/backup/settings')
      if (opts.json) return printJson(data)
      process.stdout.write(
        `远端类型：${data?.provider || 'none'}；自动备份：${data?.autoBackup ? '开启' : '关闭'}；周期：${data?.intervalMinutes ?? '-'} 分钟\n`,
      )
      if (data?.lastSyncAt)
        process.stdout.write(
          `最近同步：${data.lastSyncAt} ${data.lastSyncStatus || ''} ${data.lastSyncMessage || ''}\n`,
        )
      return
    }
    if (sub === 'export') {
      const passphrase = passphraseOf(opts)
      if (!passphrase)
        throw new Error('备份口令缺失：请传 --passphrase 或设置 IHUI_BACKUP_PASSPHRASE')
      const data = await callApi(ctx, 'POST', '/api/admin/relay/backup/export', { passphrase })
      const out = opts.out || data.filename || 'ihui-relay-backup.json'
      writeFileSync(resolve(out), JSON.stringify(data.envelope, null, 2), 'utf8')
      if (opts.json) return printJson({ out, filename: data.filename, checksum: data.checksum })
      process.stdout.write(`已导出加密备份：${out}（校验和 ${data.checksum}）\n`)
      return
    }
    if (sub === 'import') {
      const file = rest[0]
      const passphrase = passphraseOf(opts)
      if (!file || !passphrase)
        throw new Error('用法: backup import <文件> --passphrase <口令> [--mode merge|replace]')
      if (!existsSync(resolve(file))) throw new Error(`文件不存在: ${file}`)
      const envelope = JSON.parse(readFileSync(resolve(file), 'utf8'))
      const mode = opts.mode === 'replace' ? 'replace' : 'merge'
      const data = await callApi(ctx, 'POST', '/api/admin/relay/backup/import', {
        envelope,
        passphrase,
        mode,
      })
      if (opts.json) return printJson(data)
      process.stdout.write(
        `已导入（${mode}）：新建 ${data?.routingGroups?.created ?? 0} 个、更新 ${data?.routingGroups?.updated ?? 0} 个、跳过 ${data?.routingGroups?.skipped ?? 0} 个路由组\n`,
      )
      return
    }
    if (sub === 'upload') {
      const passphrase = passphraseOf(opts)
      const data = await callApi(
        ctx,
        'POST',
        '/api/admin/relay/backup/upload',
        passphrase ? { passphrase } : {},
      )
      if (opts.json) return printJson(data)
      process.stdout.write(
        `已上传 ${data?.provider}：${data?.groups ?? 0} 个路由组 / ${data?.hiddenAutoGroups ?? 0} 个隐藏组（${data?.bytes ?? 0} 字节）\n`,
      )
      return
    }
    if (sub === 'download') {
      const passphrase = passphraseOf(opts)
      const mode = opts.mode === 'replace' ? 'replace' : 'merge'
      const data = await callApi(ctx, 'POST', '/api/admin/relay/backup/download', {
        ...(passphrase ? { passphrase } : {}),
        mode,
      })
      if (opts.json) return printJson(data)
      if (data?.remoteEmpty) return process.stdout.write('远端还没有备份文件\n')
      process.stdout.write(
        `已从 ${data?.provider || '远端'} 还原（${mode}），路由组 ${data?.restore?.routingGroups?.created ?? 0} 新建 / ${data?.restore?.routingGroups?.updated ?? 0} 更新\n`,
      )
      return
    }
    if (sub === 'test') {
      const data = await callApi(ctx, 'POST', '/api/admin/relay/backup/test', {})
      if (opts.json) return printJson(data)
      process.stdout.write(
        `远端 ${data?.provider || ''} ${data?.reachable ? '可达' : '不可达'}，${data?.hasBackup ? '已有备份' : '尚无备份'}\n`,
      )
      return
    }
    throw new Error(`未知 backup 子命令: ${sub || ''}`)
  }

  throw new Error(`未知命令: ${cmd || ''}`)
}

async function main() {
  let parsed
  try {
    parsed = parseArgv(process.argv.slice(2))
  } catch (e) {
    process.stderr.write(`${e.message}\n${USAGE}\n`)
    process.exit(2)
  }
  if (parsed.opts.help || parsed.pos.length === 0) {
    process.stdout.write(`${USAGE}\n`)
    process.exit(0)
  }
  const ctx = resolveConnection(parsed.opts)
  try {
    await run(ctx, parsed.opts, parsed.pos)
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`)
    process.exit(e && e.exitCode ? e.exitCode : 1)
  }
}

await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
