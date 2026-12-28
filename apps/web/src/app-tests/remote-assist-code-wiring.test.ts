import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 被控端协助码展示接线锁', () => {
  it('后端提供本人最新有效协助码查询，不跨账号', () => {
    const ws = read('apps/api/src/plugins/ws-remote.ts')
    expect(ws).toContain('export function getLatestActivePairCode')
    expect(ws).toContain('if (entry.userId !== userId) continue')
    const route = read('apps/api/src/routes/remote-devices.ts')
    expect(route).toContain("server.get('/remote/pair-code/active'")
    expect(route).toContain('getLatestActivePairCode(userId)')
  })

  it('桌面端页面展示协助码、倒计时与复制按钮', () => {
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('RemoteAssistCodeCard')
    expect(page).toContain('<RemoteAssistCodeCard show={desktop} tr={tr} />')
    const card = read('apps/web/app/(main)/remote/components/remote-assist-code-card.tsx')
    expect(card).toContain("fetchApi<ActivePairCode | null>('/remote/pair-code/active')")
    expect(card).toContain("tr('assistCodeExpires', { sec: remaining })")
    expect(card).toContain('navigator.clipboard.writeText(active.code)')
    expect(card).toContain("import { QRCodeSVG } from 'qrcode.react'")
    expect(card).toContain('value={active.code}')
  })

  it('五种语言均提供协助码文案键', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const raw = read(`packages/i18n/messages/web/${locale}.json`)
      for (const key of [
        'assistCodeTitle',
        'assistCodeDesc',
        'assistCodeCopy',
        'assistCodeCopied',
        'assistCodeExpires',
      ]) {
        expect(raw).toContain(`"${key}"`)
      }
    }
  })
})
