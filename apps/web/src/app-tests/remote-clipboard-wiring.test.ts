import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 远程剪贴板安全边界接线锁', () => {
  it('Web 推送与接收均走共享大小边界，并展示超限提示', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('isRemoteClipboardTextTooLarge')
    expect(actions).toContain("tr('clipboardTooLarge')")
    const handler = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(handler).toContain('isRemoteClipboardTextAllowed')
    expect(handler).toContain("msg.error === 'too_large'")
  })

  it('被控端写入后记录 last 防止回声，并对超限/空内容返回明确错误', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('CLIP_TEXT_LIMIT = 256 * 1024')
    expect(host).toContain('clipboard_state["last"] = text')
    expect(host).toContain('"error": "too_large"')
    expect(host).toContain('"error": "empty"')
  })

  it('五种语言均提供剪贴板超限提示键', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const raw = read(`packages/i18n/messages/web/${locale}.json`)
      expect(raw).toContain('"clipboardTooLarge"')
    }
  })
})