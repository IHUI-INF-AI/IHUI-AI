// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 历史/加载/对比端点的 URL 与 body 形状闸(2026-12-06)。
// 真源 = apps/web/src/components/ai/spec-panel/useSpecHandlers.ts:
// 历史/加载用 query，参数名必须是 workspacePath/scopeType/scopePath/version；
// 对比用 POST body `{ scope, workspacePath }`。移动端复用同一路由，不能各写一套。
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../client.js', () => ({ fetchApi: vi.fn() }))

import { fetchApi } from '../client.js'
import { diffSpec, listSpecHistory, loadSpecVersion } from './spec'

const mockedFetchApi = vi.mocked(fetchApi)

beforeEach(() => {
  mockedFetchApi.mockReset()
})

describe('Spec 历史/加载/对比端点', () => {
  it('历史查询带 workspacePath/scopeType/scopePath', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: { history: [] } })
    const query = new URLSearchParams({
      workspacePath: '/srv/workspaces/u1',
      scopeType: 'dir',
      scopePath: 'apps/web',
    }).toString()

    await listSpecHistory({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'dir', path: 'apps/web' },
    })

    expect(mockedFetchApi).toHaveBeenCalledWith(`/api/spec/history?${query}`)
  })

  it('整个工作区不带空的 scopePath', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: { history: [] } })

    await listSpecHistory({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace' },
    })

    expect(mockedFetchApi).toHaveBeenCalledWith(
      '/api/spec/history?workspacePath=%2Fsrv%2Fworkspaces%2Fu1&scopeType=workspace',
    )
  })

  it('加载指定版本时 version 单独编码，latest 也原样传', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: { spec: '# x', filePath: 'spec.md' } })
    const base = new URLSearchParams({
      workspacePath: '/srv/workspaces/u1',
      scopeType: 'file',
      scopePath: 'src/a b.ts',
    }).toString()

    await loadSpecVersion({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'file', path: 'src/a b.ts' },
      version: '2026-12-06T13:00:00.000Z',
    })

    expect(mockedFetchApi).toHaveBeenCalledWith(
      `/api/spec/load?${base}&version=${encodeURIComponent('2026-12-06T13:00:00.000Z')}`,
    )
  })

  it('对比 POST body 与 Web 同形', async () => {
    mockedFetchApi.mockResolvedValue({
      success: true,
      data: {
        oldSpec: '',
        newSpec: '# x',
        diff: '',
        addedLines: 0,
        removedLines: 0,
        changedFiles: [],
      },
    })

    await diffSpec({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'dir', path: 'apps/web' },
    })

    expect(mockedFetchApi).toHaveBeenCalledWith('/api/spec/diff', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope: { type: 'dir', path: 'apps/web' },
      }),
    })
  })
})
