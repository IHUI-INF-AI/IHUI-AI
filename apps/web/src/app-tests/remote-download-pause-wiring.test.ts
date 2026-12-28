import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 下载暂停/继续接线锁', () => {
  it('被控端 send_file 支持暂停事件，暂停时不再读取下一块', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('download_pauses: dict[str, asyncio.Event]')
    expect(host).toContain('download_pauses[file_id] = pause')
    expect(host).toContain('while pause.is_set() and not cancel.is_set():')
    expect(host).toContain('pause_event = download_pauses.get(pause_id)')
  })

  it('Web 暂停/继续下载发送 file_pause，并在状态条提供按钮', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('const pauseDownload = React.useCallback')
    expect(actions).toContain("sendJson({ type: 'file_pause', id: control.id, paused: true })")
    expect(actions).toContain("sendJson({ type: 'file_pause', id: control.id, paused: false })")
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('downloadPaused={downloadPaused}')
    expect(page).toContain('onPauseDownload={pauseDownload}')
    expect(page).toContain('onResumeDownload={resumeDownload}')
    const bar = read('apps/web/app/(main)/remote/components/remote-connection-status-bar.tsx')
    expect(bar).toContain("tr('downloadPause')")
    expect(bar).toContain("tr('downloadResume')")
  })

  it('五种语言在 remoteUi 命名空间提供下载暂停/继续文案', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const j = JSON.parse(read(`packages/i18n/messages/web/${locale}.json`))
      for (const key of ['downloadPaused', 'downloadPause', 'downloadResume']) {
        expect(typeof j.remoteUi[key]).toBe('string')
      }
    }
  })
})
