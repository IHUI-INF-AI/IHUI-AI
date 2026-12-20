import { describe, expect, it } from 'vitest'
import { callerFromHeaders } from '../relay-caller-context.js'
import { runRequestMiddleware } from '../../services/relay-plugin-middleware.js'

describe('网关调用方身份 callerFromHeaders', () => {
  it('解析 x-ihui / x-magpie 调用方头，大小写不敏感，无头返回 undefined', () => {
    expect(callerFromHeaders({})).toBeUndefined()
    expect(callerFromHeaders({ 'user-agent': 'curl/8' })).toBeUndefined()
    expect(
      callerFromHeaders({
        'X-IHUI-Caller-Agent': 'claude-code',
        'x-ihui-caller-name': 'Claude Code',
        'x-magpie-caller-via': 'magpie, team-gateway',
      }),
    ).toEqual({ agent: 'claude-code', name: 'Claude Code', via: ['magpie', 'team-gateway'] })
    expect(
      callerFromHeaders({
        'x-magpie-caller-agent': 'codex',
        'x-ihui-caller-via': ' , ',
      }),
    ).toEqual({ agent: 'codex' })
  })

  it('caller 透传到 onRequest 双参数 ctx.caller', async () => {
    const seen: unknown[] = []
    const out = await runRequestMiddleware(
      {
        body: { model: 'm', messages: [] },
        model: 'm',
        endpoint: 'chat',
        stream: false,
        caller: { agent: 'claude-code', name: 'Claude Code', via: ['magpie'] },
      },
      [
        {
          name: 'caller-spy',
          onRequest(body, ctx) {
            seen.push(ctx['caller'])
            return body
          },
        },
      ],
    )
    expect(out.errors).toEqual([])
    expect(seen).toEqual([{ agent: 'claude-code', name: 'Claude Code', via: ['magpie'] }])
  })
})