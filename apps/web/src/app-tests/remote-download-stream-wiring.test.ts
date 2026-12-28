import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web 下载流式落盘接线锁', () => {
  it('支持文件系统直写时在点击手势内选位置并边收边写', () => {
    const actions = read('apps/web/app/(main)/remote/use-remote-actions.ts')
    expect(actions).toContain('showSaveFilePicker')
    expect(actions).toContain('createWritable()')
    expect(actions).toContain("name === 'AbortError'")
    const handler = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(handler).toContain('sink.writable.write(chunk)')
    expect(handler).toContain('await cur.sink.writable.close()')
    expect(handler).toContain('cur.sink.writable.abort()')
    expect(handler).toContain("tr('savedToDisk')")
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('downloadSinkRef = React.useRef<RemoteDownloadSink | null>(null)')
    expect(page).toContain('downloadSinkRef,')
  })

  it('不支持直写接口时保留浏览器 Blob 回退路径', () => {
    const handler = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(handler).toContain('const blob = new Blob(cur.parts')
    expect(handler).toContain("tr('savedBrowser')")
  })
})
