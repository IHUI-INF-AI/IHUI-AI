#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/* eslint-disable no-console */
/**
 * raccoon-invite.mjs — 小浣熊邀请注册 CLI。
 * 支持 --status / --dry-run / 注册(手机号+验证码),手机号/密码按站点 AES-128-CFB 口径加密。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { encryptCredential } from './lib/raccoon-crypto.mjs'

function parseArgs(argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') out.json = true
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--status') out.status = true
    else if (a.startsWith('--')) {
      const k = a.slice(2)
      const v = argv[++i]
      out[k] = v
    } else out._.push(a)
  }
  return out
}
const args = parseArgs(process.argv.slice(2))
const base = String(args.base || 'https://xiaohuanxiong.com').replace(/\/+$/, '')
const home = args.home ? path.resolve(args.home) : os.homedir()
const authPath = path.join(home, '.office-raccoon', 'agent', 'config', 'auth.json')
class ExitSignal extends Error {}
function emit(obj, code) {
  if (args.json) console.log(JSON.stringify(obj))
  else console.log(obj.error ? '错误: ' + obj.error : JSON.stringify(obj, null, 2))
  process.exitCode = code
  throw new ExitSignal()
}
function readAuth() {
  let txt
  try { txt = fs.readFileSync(authPath, 'utf8') } catch (e) {
    emit({ ok: false, error: `登录态缺失: 读不到 ${authPath}(${e?.code || e?.message || e})` }, 2)
  }
  let j
  try { j = JSON.parse(txt) } catch { emit({ ok: false, error: `登录态损坏: ${authPath} 不是合法 JSON` }, 2) }
  const token = j?.access_token
  if (!token) emit({ ok: false, error: `登录态缺失: ${authPath} 中没有 access_token` }, 2)
  return { token, raw: j }
}
async function api(method, p, { token, body } = {}) {
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(base + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch (e) {
    return { transportError: String(e?.message || e), status: 0, json: null, text: '' }
  }
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  return { status: res.status, json, text }
}
function normInvite(raw) {
  const inv = raw?.invite || {}
  const registered = Number(inv.registered_invitee_count ?? 0)
  const remaining = Number(inv.remaining_reward_invitees ?? 0)
  return {
    code: inv.invite_code ?? null,
    registerRewardPoints: Number(inv.register_reward_points ?? 0),
    grantedPoints: Number(inv.granted_points ?? 0),
    registeredInvitees: registered,
    remainingRewardInvitees: remaining,
    cap: registered + remaining,
    marketingText: inv.marketing_text ?? '',
    raw: inv,
  }
}
async function fetchTasks(token) {
  const r = await api('GET', '/api/web/points/v1/tasks', { token })
  if (r.transportError) emit({ ok: false, error: `取邀请态失败: ${r.transportError}` }, 2)
  if (r.status !== 200 || !r.json || (r.json.code !== undefined && r.json.code !== 0)) {
    emit({ ok: false, error: `取邀请态失败: HTTP ${r.status} ${r.json?.message || r.text.slice(0, 160)}`, response: r.json }, 2)
  }
  return normInvite(r.json.data)
}
function makePassword() {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%^&*-_=+']
  const all = sets.join('')
  const chars = sets.map((s) => s[crypto.randomInt(s.length)])
  while (chars.length < 16) chars.push(all[crypto.randomInt(all.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}
async function main() {
  if (args.phone !== undefined && !/^1[3-9]\d{9}$/.test(String(args.phone))) {
    emit({ ok: false, error: `手机号格式非法: ${args.phone}` }, 2)
  }
  const auth = readAuth()
  const before = await fetchTasks(auth.token)
  if (args.status) {
    emit({ ok: true, invite: { ...before } }, 0)
  }
  if (args.dryRun) {
    const inviteCode = args.invite || before.code || null
    emit({ ok: true, dryRun: true, preview: { invite_code: inviteCode, nation_code: '86', phone: args.phone, invite: { ...before } }, invite: { ...before } }, 3)
  }
  if (!args.phone) emit({ ok: false, error: '缺少手机号 --phone' }, 2)
  if (!args.code) emit({ ok: false, error: '缺少验证码 --code' }, 2)
  const inviteCode = args.invite || before.code || null
  const password = args.password || makePassword()
  const body = {
    phone: encryptCredential(String(args.phone)),
    password: encryptCredential(String(password)),
    code: String(args.code),
    nation_code: '86',
    invite_code: inviteCode,
    registration_attribution: { registration_source: 'web', ...(inviteCode ? { invite_code: inviteCode } : {}) },
  }
  const reg = await api('POST', '/api/web/auth/v1/register', { body })
  if (reg.transportError) emit({ ok: false, error: `注册请求失败: ${reg.transportError}`, register: { code: null } }, 1)
  if (reg.status !== 200 || !reg.json || (reg.json.code !== undefined && reg.json.code !== 0)) {
    const code = reg.json?.code ?? null
    const msg = reg.json?.message || `HTTP ${reg.status}`
    emit({ ok: false, error: `注册被拒: ${msg}`, register: { code, message: msg, details: reg.json?.details ?? null } }, 1)
  }
  const accessToken = reg.json?.data?.access_token
  if (!accessToken) emit({ ok: false, error: '注册响应缺少 access_token', register: reg.json }, 1)
  const ui = await api('GET', '/api/web/auth/v1/user_info', { token: accessToken })
  if (ui.transportError || ui.status !== 200 || !ui.json || (ui.json.code !== undefined && ui.json.code !== 0)) {
    emit({ ok: false, error: `注册成功但归属核对取不到用户信息: ${ui.transportError || ui.json?.message || 'HTTP ' + ui.status}`, register: reg.json }, 1)
  }
  const attrRaw = ui.json?.data?.registration_attribution || {}
  const gotInvite = attrRaw.invite_code ?? null
  const attributionJudge = { ok: Boolean(inviteCode) && gotInvite === inviteCode, via: gotInvite !== null ? 'invite_code' : 'none' }
  const after = await fetchTasks(auth.token)
  emit({
    ok: true,
    token: accessToken,
    register: { code: 0, id: reg.json?.data?.id ?? null },
    attributionJudge,
    attribution: { registrationSource: attrRaw.registration_source ?? null, inviteCode: gotInvite },
    invite: { ...after },
    inviteAfter: { ...after },
    inviteDelta: { registered: after.registeredInvitees - before.registeredInvitees, granted: after.grantedPoints - before.grantedPoints },
  }, 0)
}
main().catch((e) => {
  if (e instanceof ExitSignal) return
  process.exitCode = 1
  console.log(JSON.stringify({ ok: false, error: String(e?.stack || e) }))
})
