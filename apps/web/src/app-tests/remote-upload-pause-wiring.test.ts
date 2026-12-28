import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 上传暂停/继续/取消接线锁', () => {
  it('上传循环支持暂停等待、继续和取消，并通知被控端暂停/取消', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('while (control.paused && !control.cancelled)')
    expect(actions).toContain("sendJson({ type: 'file_pause', id: control.id, paused: true })")
    expect(actions).toContain("sendJson({ type: 'file_pause', id: control.id, paused: false })")
    expect(actions).toContain("sendJson({ type: 'file_cancel', id: control.id })")
    expect(actions).toContain('pauseUpload')
    expect(actions).toContain('resumeUpload')
    expect(actions).toContain('cancelUpload')
  })

  it('状态条在上传中显示暂停/继续和取消按钮', () => {
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('uploading={uploading}')
    expect(page).toContain('uploadPaused={uploadPaused}')
    expect(page).toContain('onPauseUpload={pauseUpload}')
    expect(page).toContain('onCancelUpload={cancelUpload}')
    const bar = read('apps/web/app/(main)/remote/components/remote-connection-status-bar.tsx')
    expect(bar).toContain("tr('uploadPause')")
    expect(bar).toContain("tr('uploadResume')")
    expect(bar).toContain("tr('uploadCancel')")
  })

  it('被控端暂停期间不按空闲超时清理临时文件，并支持 file_pause', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('if item.get("paused"):')
    expect(host).toContain('elif kind == "file_pause":')
    expect(host).toContain('item["paused"] = bool(event.get("paused", True))')
  })

  it('五种语言均提供上传暂停/继续/取消文案键', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const raw = read(`packages/i18n/messages/web/${locale}.json`)
      for (const key of ['uploadPaused', 'uploadPause', 'uploadResume', 'uploadCancel']) {
        expect(raw).toContain(`"${key}"`)
      }
    }
  })
})
