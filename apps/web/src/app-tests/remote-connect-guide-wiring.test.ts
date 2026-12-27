import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 远程新手连接引导接线锁', () => {
  it('无设备空闲/异常时展示三步引导与刷新按钮', () => {
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('RemoteConnectGuide')
    expect(page).toContain("(phase === 'idle' || phase === 'error') && devices.length === 0")
    const guide = read('apps/web/app/(main)/remote/components/remote-connect-guide.tsx')
    expect(guide).toContain("tr('connectGuideTitle')")
    expect(guide).toContain("tr('connectGuideStep1')")
    expect(guide).toContain("tr('refreshDevicesLabel')")
  })

  it('五种语言均提供连接引导文案键', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const raw = read(`packages/i18n/messages/web/${locale}.json`)
      for (const key of [
        'connectGuideTitle',
        'connectGuideStep1',
        'connectGuideStep2',
        'connectGuideStep3',
      ]) {
        expect(raw).toContain(`"${key}"`)
      }
    }
  })
})
