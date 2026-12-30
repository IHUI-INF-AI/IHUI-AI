import { describe, expect, it } from 'vitest'
import {
  buildPromptPresetPoolAccountsUrl,
  desktopInvokeErrorText,
  parseRelayPoolLoginResult,
  pickPromptPresetPoolAccounts,
  resolvePromptPresetPoolClient,
} from '../prompt-preset-pool-login'

describe('prompt-preset-pool-login', () => {
  it('把弹窗客户端映射到号池平台,并明确拦住 WorkBuddy 本机写回', () => {
    expect(resolvePromptPresetPoolClient('qoder')?.provider).toBe('qoder')
    expect(resolvePromptPresetPoolClient('qoder-cn')?.provider).toBe('qoder')
    expect(resolvePromptPresetPoolClient('minimax-code')?.provider).toBe('minimax')
    expect(resolvePromptPresetPoolClient('codex')?.provider).toBe('codex')
    expect(resolvePromptPresetPoolClient('opencode')?.provider).toBe('opencode')
    expect(resolvePromptPresetPoolClient('zcode')?.provider).toBe('zcode')
    expect(resolvePromptPresetPoolClient('workbuddy')?.localLoginSupported).toBe(false)
    expect(resolvePromptPresetPoolClient('workbuddy-ai')?.localLoginSupported).toBe(false)
    expect(resolvePromptPresetPoolClient('desktop')).toBeNull()
    expect(resolvePromptPresetPoolClient('claude-code')).toBeNull()
  })

  it('号池账号查询参数走 owner=all 与 category=relay', () => {
    const url = buildPromptPresetPoolAccountsUrl('qoder')
    expect(url).toContain('/api/admin/relay/accounts?')
    expect(url).toContain('owner=all')
    expect(url).toContain('category=relay')
    expect(url).toContain('provider=qoder')
    expect(url).toContain('pageSize=100')
  })

  it('过滤掉无 uid 或平台不匹配的行,并给缺失名称回落 uid', () => {
    const rows = pickPromptPresetPoolAccounts(
      {
        list: [
          { id: '1', uid: 'u1', name: '', providerCode: 'qoder', isEnabled: true },
          { id: '2', uid: ' ', name: '空号', providerCode: 'qoder' },
          { id: '3', uid: 'u3', name: '别的平台', providerCode: 'zcode' },
        ],
      },
      'qoder',
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: '1', uid: 'u1', name: 'u1' })
  })

  it('解析带 dotenv 横幅与 pretty JSON 的切号输出', () => {
    const stdout = [
      '◇ injected env (126) from .env',
      JSON.stringify({ ok: true, provider: 'qoder', uid: 'u1', notes: ['已写入'], wroteBack: true }, null, 1),
    ].join('\n')
    expect(parseRelayPoolLoginResult({ exit_code: 0, stdout, stderr: '' })).toEqual({
      ok: true,
      message: '已写入',
    })
    const failed = parseRelayPoolLoginResult({
      exit_code: 1,
      stdout: JSON.stringify({ ok: false, notes: ['备份失败'] }),
      stderr: '',
    })
    expect(failed).toEqual({ ok: false, message: '备份失败' })
  })

  it('没有 JSON 时用退出码和 stderr 末行兜底', () => {
    expect(
      parseRelayPoolLoginResult({ exit_code: 0, stdout: 'done', stderr: '' }),
    ).toEqual({ ok: true, message: 'done' })
    expect(
      parseRelayPoolLoginResult({
        exit_code: 2,
        stdout: '',
        stderr: '第一行\n启动失败 [ENOENT]',
      }),
    ).toEqual({ ok: false, message: '启动失败 [ENOENT]' })
  })

  it('把 Tauri 的 IpcError 字符串或对象统一成可读文案', () => {
    expect(
      desktopInvokeErrorText(JSON.stringify({ code: 'permission', message: '用户已取消' }), '兜底'),
    ).toBe('用户已取消')
    expect(desktopInvokeErrorText({ code: 'permission', message: '未找到仓库' }, '兜底')).toBe(
      '未找到仓库',
    )
    expect(desktopInvokeErrorText('unknown command', '兜底')).toBe('unknown command')
    expect(desktopInvokeErrorText(null, '兜底')).toBe('兜底')
  })
})