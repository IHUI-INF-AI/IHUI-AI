// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅登录/状态/保活 CLI。
 *
 * 用法:
 *   ihui official status [--json]
 *   ihui official keepalive [--json]
 *   ihui official login medical [--qr <png路径>] [--timeout <秒>] [--json]
 *   ihui official login medical --mode account [--account <账号>] [--json]
 *   ihui official login hrss|tax [--timeout <秒>] [--json]
 *   ihui official poll <登录会话编号> [--timeout <秒>] [--json]
 *
 * 医保支持官方二维码登录与扫码不可用时的国家医保账号密码登录，确认后自动入池并同步内置浏览器；
 * 人社/税务只在内置浏览器打开官方登录页并等待登录后入池，不新开独立浏览器窗口。
 */
import type { Command } from 'commander'
import chalk from 'chalk'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import inquirer from 'inquirer'

import {
  createApiRequest,
  extractData,
  handleError,
  printJson,
  resolveApiKeyAsync,
  resolveBaseUrl,
} from './http-utils.js'
import { missingTokenHint } from './token-manager.js'

const API_PREFIX = '/api/social-insurance'
const apiRequest = createApiRequest(API_PREFIX, 30_000)

interface GlobalOptions {
  apiUrl?: string
  apiKey?: string
}

interface MedicalQrStart {
  loginId: string
  imageDataUrl: string
  expiresAt: string
}

interface MedicalQrPoll {
  status: 'pending' | 'authorized' | 'expired' | 'failed'
  message?: string
  accountLabel?: string
  saved?: boolean
  syncedBrowser?: boolean
}

interface OfficialChannelSession {
  available: boolean
  loggedIn: boolean | null
  url: string | null
  title: string | null
  message: string
}

interface OfficialSessionData {
  channels?: Record<string, OfficialChannelSession>
  savedSessions?: Record<string, number>
  keepalive?: unknown
}

interface LoginOptions {
  qr?: string
  timeout?: string
  json?: boolean
  mode?: string
  account?: string
}

interface PollOptions {
  timeout?: string
  json?: boolean
}

function parseTimeoutSec(raw: string | undefined): number {
  const parsed = Number(raw ?? 180)
  if (!Number.isFinite(parsed) || parsed <= 0) return 180
  return Math.min(Math.max(Math.floor(parsed), 5), 600)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function wantsJson(program: Command, local: boolean | undefined): boolean {
  return Boolean(local) || Boolean((program.opts() as { json?: boolean }).json)
}

async function createClient(program: Command): Promise<{
  baseUrl: string
  apiKey: string
  request: (
    path: string,
    options?: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown },
  ) => Promise<unknown>
}> {
  const { apiUrl: cliApiUrl, apiKey: cliApiKey } = program.opts() as GlobalOptions
  const baseUrl = resolveBaseUrl(cliApiUrl)
  const apiKey = await resolveApiKeyAsync(cliApiKey, baseUrl)
  if (!apiKey) {
    throw new Error(`${missingTokenHint(baseUrl)}；请先执行 ihui login 登录智汇AI平台账号`)
  }
  return {
    baseUrl,
    apiKey,
    request: (path, options = {}) =>
      apiRequest(baseUrl, path, {
        method: options.method ?? 'GET',
        body: options.body,
        apiKey,
      }),
  }
}

function saveQrImage(imageDataUrl: string, explicitPath?: string): string {
  const base64 = imageDataUrl.replace(/^data:image\/png;base64,/i, '')
  const filePath = explicitPath?.trim()
    ? explicitPath.trim()
    : join(homedir(), '.ihui', 'official-login', `medical-qr-${Date.now()}.png`)
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, Buffer.from(base64, 'base64'))
  return filePath
}

function printMedicalLoginStart(start: MedicalQrStart, qrPath: string, json: boolean): void {
  if (json) {
    printJson({ loginId: start.loginId, expiresAt: start.expiresAt, qrPath })
    return
  }
  console.info(chalk.green('✓ 已获取吉林省医保官方登录二维码'))
  console.info(`  二维码图片：${qrPath}`)
  console.info(
    `  有效期至：${new Date(start.expiresAt).toLocaleString('zh-CN', { hour12: false })}`,
  )
  console.info(
    chalk.dim('  使用医保电子凭证扫码并在手机上确认；确认后会自动写入会话号池并同步内置浏览器。'),
  )
}

async function waitMedicalQrResult(
  client: Awaited<ReturnType<typeof createClient>>,
  loginId: string,
  timeoutSec: number,
  json: boolean,
): Promise<MedicalQrPoll> {
  const deadline = Date.now() + timeoutSec * 1000
  let lastMessage = ''
  while (Date.now() < deadline) {
    const resp = await client.request(
      `/unit/official/login/medical/qr/${encodeURIComponent(loginId)}`,
    )
    const result = extractData(resp) as MedicalQrPoll
    if (result.status === 'authorized') {
      if (json) {
        printJson(result)
      } else {
        console.info(chalk.green(`✓ ${result.message || '医保扫码登录成功'}`))
        if (result.accountLabel) console.info(`  账号：${result.accountLabel}`)
        console.info(
          `  已写入会话号池：${result.saved ? '是' : '否'}；已同步内置浏览器：${result.syncedBrowser ? '是' : '否'}`,
        )
      }
      return result
    }
    if (result.status === 'expired' || result.status === 'failed') {
      if (json) {
        printJson(result)
      } else {
        console.error(chalk.red(`✗ ${result.message || '医保扫码登录失败'}`))
      }
      process.exitCode = 1
      return result
    }
    if (!json && result.message && result.message !== lastMessage) {
      lastMessage = result.message
      console.info(chalk.dim(`  等待扫码：${result.message}`))
    }
    await sleep(2000)
  }
  const timeout: MedicalQrPoll = {
    status: 'expired',
    message: `等待扫码超时（${timeoutSec} 秒），请重新执行 ihui official login medical`,
  }
  if (json) {
    printJson(timeout)
  } else {
    console.error(chalk.red(`✗ ${timeout.message}`))
  }
  process.exitCode = 1
  return timeout
}

async function waitChannelLoggedIn(
  client: Awaited<ReturnType<typeof createClient>>,
  channel: 'hrss' | 'tax',
  timeoutSec: number,
  json: boolean,
): Promise<boolean> {
  const label = channel === 'hrss' ? '吉林省人社公共服务平台' : '吉林省电子税务局'
  const deadline = Date.now() + timeoutSec * 1000
  let lastMessage = ''
  while (Date.now() < deadline) {
    const resp = await client.request('/unit/official/session')
    const data = extractData(resp) as OfficialSessionData
    const state = data.channels?.[channel]
    if (state?.loggedIn === true) {
      await client.request('/unit/official/session/keepalive', { method: 'POST' }).catch(() => null)
      if (json) {
        printJson({ status: 'authorized', channel, url: state.url, title: state.title })
      } else {
        console.info(chalk.green(`✓ ${label}已登录并自动保存会话`))
        if (state.title) console.info(`  当前页面：${state.title}`)
      }
      return true
    }
    if (!json && state?.message && state.message !== lastMessage) {
      lastMessage = state.message
      console.info(chalk.dim(`  ${state.message}`))
    }
    await sleep(3000)
  }
  const message = `等待${label}登录超时（${timeoutSec} 秒）；可稍后重新执行 ihui official status 检查`
  if (json) printJson({ status: 'expired', channel, message })
  else console.error(chalk.red(`✗ ${message}`))
  process.exitCode = 1
  return false
}

async function readMedicalAccountCredentials(
  accountOption?: string,
): Promise<{ acct: string; password: string }> {
  let acct = (accountOption ?? '').trim()
  if (!acct) {
    const answer = await inquirer.prompt<{ acct: string }>([
      {
        type: 'input',
        name: 'acct',
        message: '请输入国家医保账号（手机号、证件号码或邮箱）：',
        validate: (value: string) =>
          value.trim().length >= 4 ? true : '请输入手机号、证件号码或邮箱',
      },
    ])
    acct = answer.acct.trim()
  }
  const passwordAnswer = await inquirer.prompt<{ password: string }>([
    {
      type: 'password',
      name: 'password',
      mask: '*',
      message: '请输入国家医保账号密码（输入不显示，不会保存）：',
      validate: (value: string) => (value ? true : '密码不能为空'),
    },
  ])
  return { acct, password: passwordAnswer.password }
}

export function registerOfficialCommand(program: Command): void {
  const official = program
    .command('official')
    .description('吉林省医保/人社/税务官方网厅登录、状态与会话保活')

  official
    .command('status')
    .description('查看医保/人社/税务官方网厅登录状态与号池数量')
    .option('--json', '以 JSON 格式输出')
    .action(async (opts: { json?: boolean }) => {
      try {
        const client = await createClient(program)
        const resp = await client.request('/unit/official/session')
        const data = extractData(resp) as OfficialSessionData
        if (wantsJson(program, opts.json)) {
          printJson(data)
          return
        }
        const labels: Record<string, string> = { medical: '医保', hrss: '人社', tax: '税务' }
        for (const key of ['medical', 'hrss', 'tax']) {
          const state = data.channels?.[key]
          const count = data.savedSessions?.[key] ?? 0
          const loginText =
            state?.loggedIn === true
              ? '已登录'
              : state?.loggedIn === false
                ? '未登录'
                : '未检测到页面'
          console.info(`${labels[key] ?? key}：${loginText}；号池有效会话 ${count} 个`)
          if (state?.loggedIn === false && state.message)
            console.info(chalk.dim(`  ${state.message}`))
        }
      } catch (err) {
        handleError('official status', err)
      }
    })

  official
    .command('keepalive')
    .description('立即执行一次医保/人社官方网厅会话保活续期')
    .option('--json', '以 JSON 格式输出')
    .action(async (opts: { json?: boolean }) => {
      try {
        const client = await createClient(program)
        const resp = await client.request('/unit/official/session/keepalive', { method: 'POST' })
        const data = extractData(resp)
        if (wantsJson(program, opts.json)) {
          printJson(data)
          return
        }
        console.info(chalk.green('✓ 已执行官方会话保活检查'))
        printJson(data)
      } catch (err) {
        handleError('official keepalive', err)
      }
    })

  official
    .command('login <channel>')
    .description(
      '登录官方网厅：medical=医保（默认扫码，可用 --mode account 改用国家医保账号密码）；hrss/tax=内置浏览器打开登录页并等待入池',
    )
    .option('--mode <mode>', '医保登录方式：qr=扫码登录，account=国家医保账号密码登录', 'qr')
    .option('--account <account>', '国家医保账号（手机号、证件号码或邮箱，仅 account 模式）')
    .option('--qr <path>', '医保二维码图片保存路径（仅 qr 模式）')
    .option('--timeout <seconds>', '等待登录完成的最长秒数', '180')
    .option('--json', '以 JSON 格式输出')
    .action(async (channel: string, opts: LoginOptions) => {
      try {
        const client = await createClient(program)
        const timeoutSec = parseTimeoutSec(opts.timeout)
        const json = wantsJson(program, opts.json)
        const normalized = channel.trim().toLowerCase()
        if (normalized === 'medical') {
          const mode = (opts.mode ?? 'qr').trim().toLowerCase()
          if (mode === 'account' || opts.account) {
            const { acct, password } = await readMedicalAccountCredentials(opts.account)
            const pwdHash = createHash('sha256').update(password).digest('hex')
            const resp = await client.request('/unit/official/login/medical/account', {
              method: 'POST',
              body: { acct, pwdHash },
            })
            const result = extractData(resp) as MedicalQrPoll
            if (json) {
              printJson(result)
            } else if (result.status === 'authorized') {
              console.info(chalk.green(`✓ ${result.message || '医保账号登录成功'}`))
              if (result.accountLabel) console.info(`  账号：${result.accountLabel}`)
              console.info(
                `  已写入会话号池：${result.saved ? '是' : '否'}；已同步内置浏览器：${result.syncedBrowser ? '是' : '否'}`,
              )
            } else {
              console.error(chalk.red(`✗ ${result.message || '医保账号登录失败'}`))
              process.exitCode = 1
            }
            return
          }
          if (mode !== 'qr') {
            throw new Error(`不支持的医保登录方式：${opts.mode}（可选 qr / account）`)
          }
          const resp = await client.request('/unit/official/login/medical/qr', { method: 'POST' })
          const start = extractData(resp) as MedicalQrStart
          if (!start?.loginId || !start.imageDataUrl) {
            throw new Error('后端未返回医保登录二维码')
          }
          const qrPath = saveQrImage(start.imageDataUrl, opts.qr)
          printMedicalLoginStart(start, qrPath, json)
          await waitMedicalQrResult(client, start.loginId, timeoutSec, json)
          return
        }
        if (normalized === 'hrss' || normalized === 'tax') {
          const resp = await client.request(`/unit/official/login/${normalized}/open`, {
            method: 'POST',
          })
          const opened = extractData(resp) as { opened?: boolean; message?: string; url?: string }
          if (json) {
            printJson(opened)
          } else if (opened?.opened) {
            console.info(chalk.green(`✓ ${opened.message || '已打开官方登录页'}`))
          } else {
            console.error(chalk.red(`✗ ${opened?.message || '无法在内置浏览器打开官方登录页'}`))
          }
          if (!opened?.opened) {
            process.exitCode = 1
            return
          }
          await waitChannelLoggedIn(client, normalized, timeoutSec, json)
          return
        }
        throw new Error(`不支持的官方渠道：${channel}（可选 medical/hrss/tax）`)
      } catch (err) {
        handleError('official login', err)
      }
    })

  official
    .command('poll <loginId>')
    .description('继续轮询医保扫码登录结果（配合已获取的登录会话编号）')
    .option('--timeout <seconds>', '等待扫码完成的最长秒数', '180')
    .option('--json', '以 JSON 格式输出')
    .action(async (loginId: string, opts: PollOptions) => {
      try {
        const client = await createClient(program)
        await waitMedicalQrResult(
          client,
          loginId,
          parseTimeoutSec(opts.timeout),
          wantsJson(program, opts.json),
        )
      } catch (err) {
        handleError('official poll', err)
      }
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
