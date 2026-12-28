import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 下载取消接线锁', () => {
  it('被控端 send_file 支持取消事件并在分块间立即停止', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('download_cancels: dict[str, asyncio.Event]')
    expect(host).toContain('download_cancels[file_id] = cancel')
    expect(host).toContain('if cancel.is_set():')
    expect(host).toContain('cancel_event = download_cancels.get(cancel_id)')
  })

  it('Web 取消下载发送 file_cancel、清空下载引用并中止写入流', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('const cancelDownload = React.useCallback')
    expect(actions).toContain("sendJson({ type: 'file_cancel', id: control.id })")
    expect(actions).toContain('downloadRef.current = null')
    expect(actions).toContain('downloadSinkRef.current.writable.abort()')
    const bar = read('apps/web/app/(main)/remote/components/remote-connection-status-bar.tsx')
    expect(bar).toContain("tr('downloadCancel')")
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('onCancelDownload={cancelDownload}')
    expect(page).toContain('downloading={downloading}')
  })

  it('五种语言在 remoteUi 命名空间提供下载取消文案', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const j = JSON.parse(read(`packages/i18n/messages/web/${locale}.json`))
      expect(typeof j.remoteUi.downloadCancel).toBe('string')
    }
  })
})
