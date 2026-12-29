import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('远程体验无障碍接线锁', () => {
  it('远程新增交互组件提供可访问名称与键盘焦点样式', () => {
    const guide = read('apps/web/app/(main)/remote/components/remote-connect-guide.tsx')
    expect(guide).toContain('aria-label={tr(\'connectGuideTitle\')}')
    expect(guide).toContain('focus-visible:ring-2')
    const card = read('apps/web/app/(main)/remote/components/remote-assist-code-card.tsx')
    expect(card).toContain('role="img"')
    expect(card).toContain('aria-live="polite"')
    expect(card).toContain('focus-visible:ring-2')
    const bar = read('apps/web/app/(main)/remote/components/remote-connection-status-bar.tsx')
    expect(bar).toContain('role="status"')
    expect(bar).toContain('aria-live="polite"')
    expect(bar).toContain('focus-visible:ring-2')
  })

  it('RN 扫码屏提供取消按钮可访问名称与相机权限说明', () => {
    const screen = read('apps/mobile-rn/src/screens/RemoteAssistScanScreen.tsx')
    expect(screen).toContain('accessibilityLabel="取消扫码"')
    expect(screen).toContain('去系统设置开启')
    expect(screen).toContain('允许使用相机')
  })

  it('远程五语文案键位于 remoteUi 命名空间', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const j = JSON.parse(read(`packages/i18n/messages/web/${locale}.json`))
      for (const key of [
        'connectGuideTitle',
        'assistCodeTitle',
        'uploadPause',
        'uploadResume',
        'uploadCancel',
        'downloadPause',
        'downloadResume',
        'downloadCancel',
      ]) {
        expect(typeof j.remoteUi[key]).toBe('string')
      }
    }
  })
})