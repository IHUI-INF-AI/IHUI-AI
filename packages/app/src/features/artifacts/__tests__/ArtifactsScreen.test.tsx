// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ArtifactsScreen, type ArtifactItem } from '../ArtifactsScreen'

const TEST_COLOR_SCHEME = 'light' as const

const t = (key: string, values?: Record<string, unknown>) => {
  if (!values) return key
  return Object.entries(values).reduce((acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)), key)
}

const g3Item: ArtifactItem = {
  id: 'g3-1',
  source: 'g3',
  kind: 'html_report',
  name: '季度报告',
  title: '季度报告',
  version: 2,
  created_at: '2026-12-26T08:00:00.000Z',
  session_id: 's-1',
}

const magpieItem: ArtifactItem = {
  id: 'm-1',
  source: 'magpie',
  kind: 'web',
  artifactType: 'site',
  name: '官网活动页',
  title: '官网活动页',
  version: 1,
  created_at: '2026-12-26T09:00:00.000Z',
  actions: ['open', 'rename', 'clear_storage'],
  shared_url: '/a/m-1@1/',
}

afterEach(cleanup)

describe('ArtifactsScreen 统一产物屏', () => {
  it('同一屏展示 G3 与 Magpie 产物并保留 G3 下载动作', () => {
    const onDownload = vi.fn()
    render(
      <ArtifactsScreen
        colorScheme={TEST_COLOR_SCHEME}
        t={t}
        onBack={() => {}}
        items={[g3Item, magpieItem]}
        total={2}
        onDownload={onDownload}
        onMagpieAction={() => {}}
      />,
    )
    expect(screen.getByText('季度报告')).toBeTruthy()
    expect(screen.getByText('官网活动页')).toBeTruthy()
    fireEvent.click(screen.getByTestId('download-artifact-g3-1'))
    expect(onDownload).toHaveBeenCalledWith(g3Item)
  })

  it('Magpie 动作用服务端下发清单并触发薄壳回调', () => {
    const onMagpieAction = vi.fn()
    render(
      <ArtifactsScreen
        colorScheme={TEST_COLOR_SCHEME}
        t={t}
        onBack={() => {}}
        items={[magpieItem]}
        onMagpieAction={onMagpieAction}
      />,
    )
    fireEvent.click(screen.getByTestId('magpie-action-open-m-1'))
    expect(onMagpieAction).toHaveBeenCalledWith(magpieItem, 'open')
    fireEvent.click(screen.getByTestId('magpie-action-clear_storage-m-1'))
    const submit = screen.getByTestId('artifacts-editor-submit')
    expect(submit).toBeTruthy()
    fireEvent.click(submit)
    expect(onMagpieAction).toHaveBeenCalledWith(magpieItem, 'clear_storage', { what: 'db' })
  })

  it('搜索框提交统一筛选补丁', () => {
    const onFilterChange = vi.fn()
    const onMagpieAction = vi.fn()
    render(
      <ArtifactsScreen
        colorScheme={TEST_COLOR_SCHEME}
        t={t}
        onBack={() => {}}
        items={[]}
        onFilterChange={onFilterChange}
        onMagpieAction={onMagpieAction}
      />,
    )
    const input = screen.getByTestId('artifacts-search-input')
    fireEvent.change(input, { target: { value: '活动' } })
    fireEvent.click(screen.getByTestId('artifacts-search-submit'))
    expect(onFilterChange).toHaveBeenCalledWith({ q: '活动' })
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
