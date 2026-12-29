// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

type ArtifactFilterChip = 'all' | 'pinned' | 'shared' | 'archived'

interface AdminArtifact {
  id: string
  title: string
  description?: string
  icon?: string
  pinned: boolean
  folder: string
  archived: boolean
  ownerUserId: string | null
  created: string
  updated: string
  shared?: string
  sharedVersion?: number
  versionCount: number
  latestVersion: number
  url: string
  versionsBytes: number
  dbDocs: number
  dbBytes: number
  assetFiles: number
  assetBytes: number
  totalBytes: number
}

interface ArtifactsAdminModel {
  folderNamesOf: (list: AdminArtifact[]) => string[]
  sortAdminArtifacts: (list: AdminArtifact[]) => AdminArtifact[]
  filterAdminArtifacts: (
    list: AdminArtifact[],
    chip: ArtifactFilterChip,
    folder: string,
    owner?: string,
  ) => AdminArtifact[]
  formatArtifactTime: (iso: string) => string
}

const componentDir = '../../web/app/(main)/admin/relay/insights/components/'
const modelPath = fileURLToPath(new URL(`${componentDir}artifacts-admin-model.ts`, import.meta.url))
const panelPath = fileURLToPath(
  new URL(`${componentDir}artifacts-admin-panel.tsx`, import.meta.url),
)
const actionsPath = fileURLToPath(
  new URL(`${componentDir}artifacts-admin-actions.tsx`, import.meta.url),
)
const pagePath = fileURLToPath(
  new URL('../../web/app/(main)/admin/relay/insights/page.tsx', import.meta.url),
)

function loadModel(): ArtifactsAdminModel {
  const source = readFileSync(modelPath, 'utf8')
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const mod = { exports: {} as Record<string, unknown> }
  const run = new Function('exports', 'module', 'require', js) as (
    exports: Record<string, unknown>,
    module: { exports: Record<string, unknown> },
    require: (id: string) => unknown,
  ) => void
  run(mod.exports, mod, (id) => {
    if (id === '@/components/artifacts/artifacts-unified-view') {
      return { formatBytes: () => '0 B' }
    }
    throw new Error(`unexpected require: ${id}`)
  })
  return mod.exports as unknown as ArtifactsAdminModel
}

function art(overrides: Partial<AdminArtifact> & { id: string }): AdminArtifact {
  return {
    title: overrides.id,
    pinned: false,
    folder: '',
    archived: false,
    ownerUserId: null,
    created: '2026-12-01T00:00:00.000Z',
    updated: '2026-12-01T00:00:00.000Z',
    versionCount: 1,
    latestVersion: 1,
    url: `/a/${overrides.id}/`,
    versionsBytes: 0,
    dbDocs: 0,
    dbBytes: 0,
    assetFiles: 0,
    assetBytes: 0,
    totalBytes: 0,
    ...overrides,
  }
}

describe('Artifacts 管理面板模型', () => {
  const mine = loadModel()

  it('置顶优先、同置顶按更新时间倒序，并提供筛选、文件夹药丸与归属筛选', () => {
    const list = [
      art({
        id: 'old',
        updated: '2026-12-01T00:00:00.000Z',
        folder: ' work ',
        ownerUserId: 'user-1',
      }),
      art({
        id: 'pinned-old',
        pinned: true,
        updated: '2026-12-02T00:00:00.000Z',
        folder: 'reports',
      }),
      art({ id: 'new', updated: '2026-12-03T00:00:00.000Z' }),
      art({
        id: 'pinned-new',
        pinned: true,
        updated: '2026-12-04T00:00:00.000Z',
        folder: 'work',
        ownerUserId: 'user-1',
      }),
      art({
        id: 'shared',
        shared: 'https://example.test/s/1',
        sharedVersion: 2,
        updated: '2026-12-02T12:00:00.000Z',
      }),
      art({ id: 'archived', archived: true, updated: '2026-12-05T00:00:00.000Z' }),
    ]

    expect(mine.sortAdminArtifacts(list).map((a) => a.id)).toEqual([
      'pinned-new',
      'pinned-old',
      'archived',
      'new',
      'shared',
      'old',
    ])
    expect(mine.folderNamesOf(list)).toEqual(['reports', 'work'])
    expect(mine.filterAdminArtifacts(list, 'pinned', '').map((a) => a.id)).toEqual([
      'pinned-new',
      'pinned-old',
    ])
    expect(mine.filterAdminArtifacts(list, 'shared', '').map((a) => a.id)).toEqual(['shared'])
    expect(mine.filterAdminArtifacts(list, 'archived', '').map((a) => a.id)).toEqual(['archived'])
    expect(mine.filterAdminArtifacts(list, 'all', 'work').map((a) => a.id)).toEqual([
      'pinned-new',
      'old',
    ])
    expect(mine.filterAdminArtifacts(list, 'all', 'missing')).toEqual([])
    expect(mine.filterAdminArtifacts(list, 'all', '', 'system').map((a) => a.id)).toEqual([
      'pinned-old',
      'archived',
      'new',
      'shared',
    ])
    expect(mine.filterAdminArtifacts(list, 'all', '', 'user-1').map((a) => a.id)).toEqual([
      'pinned-new',
      'old',
    ])
    expect(mine.filterAdminArtifacts(list, 'pinned', 'work', 'user-1').map((a) => a.id)).toEqual([
      'pinned-new',
    ])
  })

  it('非法时间安全回落为占位符，有效时间按本地格式显示', () => {
    expect(mine.formatArtifactTime('not-a-date')).toBe('—')
    expect(mine.formatArtifactTime('2026-12-24T10:00:00.000Z')).not.toBe('—')
  })

  it('字节占用格式化复用统一产物视图单一来源', () => {
    const modelSource = readFileSync(modelPath, 'utf8')
    expect(modelSource).toContain(
      "export { formatBytes as formatArtifactBytes } from '@/components/artifacts/artifacts-unified-view'",
    )
  })
})

describe('Work › Artifacts 管理面板接线', () => {
  it('筛选 chips、动态文件夹、置顶排序、对话框、归属治理与引导入口齐备', () => {
    const panel = readFileSync(panelPath, 'utf8')
    for (const token of [
      'data-testid="artifacts-admin-panel"',
      "const CHIP_IDS: ArtifactFilterChip[] = ['all', 'pinned', 'shared', 'archived']",
      'CHIP_LABEL_KEYS',
      'data-testid={`artifacts-filter-${c}`}',
      'data-testid={`artifacts-folder-${name}`}',
      'filterAdminArtifacts(all, chip, folder, ownerFilter)',
      'data-testid="artifacts-owner-filter"',
      'data-testid="artifacts-owner-system"',
      'data-testid="artifacts-guide-toggle"',
      'aria-expanded={guideOpen}',
      'GUIDE_STORAGE_KEY',
      'data-testid="artifacts-rename-dialog"',
      'data-testid="artifacts-folder-dialog"',
      'data-testid="artifacts-owner-dialog"',
      'data-testid="artifacts-owner-input"',
      'data-testid="artifacts-owner-save"',
      'data-testid={`artifacts-owner-btn-${item.id}`}',
      'data-testid="artifacts-storage-dialog"',
      "'/api/admin/relay/artifacts'",
      "'/api/admin/relay/artifacts/meta'",
      "'/api/admin/relay/artifacts/owner'",
      "'/api/admin/relay/artifacts/duplicate'",
      "'/api/admin/relay/artifacts/clear'",
      "t('whatDb')",
      "t('clearDb')",
      "t('clearAssets')",
      '<ConfirmDialogRenderer />',
    ]) {
      expect(panel, token).toContain(token)
    }
    expect(panel).not.toContain("from 'react-native")
    expect(panel).not.toContain('@ihui/rn-app')
  })

  it('分享站点、模板新建与导入对话框接入管理员接口', () => {
    const panel = readFileSync(panelPath, 'utf8')
    for (const token of [
      'data-testid="artifacts-share-site-open"',
      'data-testid="artifacts-new-open"',
      'data-testid="artifacts-import-open"',
      '<ArtifactsShareSiteDialog onClose={closeShareSite} />',
      '<ArtifactsNewDialog onClose={closeNew} />',
      '<ArtifactsImportDialog onClose={closeImport} />',
    ]) {
      expect(panel, token).toContain(token)
    }

    const actions = readFileSync(actionsPath, 'utf8')
    for (const token of [
      'data-testid="artifacts-share-site-dialog"',
      'data-testid="artifacts-share-site-save"',
      'data-testid="artifacts-share-site-clear"',
      "'/api/admin/relay/artifacts/share-site'",
      "'/api/admin/relay/artifacts/types'",
      "'/api/admin/relay/artifacts/new'",
      "'/api/admin/relay/artifacts/import'",
      'data-testid="artifacts-new-dialog"',
      'data-testid={`artifact-new-type-${t.id}`}',
      'data-testid="artifacts-import-dialog"',
      'ARTIFACTS_SHARE_SITE_QUERY_KEY',
      'ARTIFACTS_TYPES_QUERY_KEY',
      'ARTIFACTS_ADMIN_QUERY_KEY',
    ]) {
      expect(actions, token).toContain(token)
    }
    expect(actions).not.toContain("from 'react-native")
    expect(actions).not.toContain('@ihui/rn-app')
  })

  it('运营洞察页挂载面板，复用既有管理页入口', () => {
    const page = readFileSync(pagePath, 'utf8')
    expect(page).toContain(
      "import { ArtifactsAdminPanel } from './components/artifacts-admin-panel'",
    )
    expect(page).toContain('<ArtifactsAdminPanel />')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
