// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 知识库 Wiki 页面（2026-12-29 新增，对齐飞书知识库）
 *
 * 左侧：知识库列表 + 页面树；右侧：页面标题/正文编辑与删除；支持新建知识库、新建页面、回收站恢复。
 * 取数全部走 @ihui/api-client 的 wiki 端点（与 RN 端共用同一份客户端）。
 */

import * as React from 'react'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Button, Loading, NativeSelect, Textarea } from '@ihui/ui-react'
import { confirmDialog } from '@/components/feedback'
import { Input } from '@/components/form'
import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  copyWikiPage,
  createWikiPage,
  createWikiSpace,
  deleteWikiPage,
  deleteWikiSpace,
  getWikiPage,
  getWikiPageVersion,
  emptyWikiTrash,
  getWikiSpaceOverview,
  listWikiPages,
  listWikiSpaces,
  listWikiPageVersions,
  listWikiTrash,
  moveWikiPage,
  restoreWikiPage,
  restoreWikiPageVersion,
  updateWikiPage,
  type WikiPageDTO,
  type WikiPageVersionDTO,
  type WikiPageVersionSummaryDTO,
  type WikiPageSummaryDTO,
  type WikiSpaceDTO,
  type WikiSpaceOverviewDTO,
  type WikiTreeNode,
  type WikiTrashItem,
} from '@ihui/api-client'

function TreeItem({
  node,
  depth,
  activeId,
  onSelect,
}: {
  node: WikiTreeNode
  depth: number
  activeId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div>
      <Button
        type="button"
        onClick={() => onSelect(node.id)}
        className={`font-[weight:inherit] w-full truncate rounded-md px-2 py-1 text-left text-body ${
          activeId === node.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
        }`}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {node.title}
      </Button>
      {node.children.map((child) => (
        <TreeItem
          key={child.id}
          node={child}
          depth={depth + 1}
          activeId={activeId}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

export default function WikiPage() {
  const [spaces, setSpaces] = React.useState<WikiSpaceDTO[]>([])
  const [activeSpaceId, setActiveSpaceId] = React.useState<string | null>(null)
  const [tree, setTree] = React.useState<WikiTreeNode[]>([])
  const [pagesFlat, setPagesFlat] = React.useState<WikiPageSummaryDTO[]>([])
  const [activePage, setActivePage] = React.useState<WikiPageDTO | null>(null)
  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [visibility, setVisibility] = React.useState<'inherit' | 'private' | 'public'>('inherit')
  const [newSpaceName, setNewSpaceName] = React.useState('')
  const [newSpaceTemplate, setNewSpaceTemplate] = React.useState<'blank' | 'team' | 'project'>(
    'blank',
  )
  const [newPageTitle, setNewPageTitle] = React.useState('')
  const [trash, setTrash] = React.useState<WikiTrashItem[] | null>(null)
  const [overview, setOverview] = React.useState<WikiSpaceOverviewDTO | null>(null)
  const [versions, setVersions] = React.useState<WikiPageVersionSummaryDTO[] | null>(null)
  const [versionPreview, setVersionPreview] = React.useState<WikiPageVersionDTO | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const loadSpaces = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await listWikiSpaces()
      setSpaces(list)
      setActiveSpaceId((prev) => prev ?? list[0]?.id ?? null)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadTree = React.useCallback(async (spaceId: string) => {
    try {
      const data = await listWikiPages(spaceId)
      setTree(data.tree)
      setPagesFlat(data.pages)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }, [])

  const loadPage = React.useCallback(async (pageId: string) => {
    try {
      const data = await getWikiPage(pageId)
      setActivePage(data.page)
      setTitle(data.page.title)
      setContent(data.page.content ?? '')
      setVisibility(data.page.visibility ?? 'inherit')
      setVersions(null)
      setVersionPreview(null)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }, [])

  React.useEffect(() => {
    void loadSpaces()
  }, [loadSpaces])

  React.useEffect(() => {
    if (!activeSpaceId) return
    setActivePage(null)
    setTree([])
    setTrash(null)
    setOverview(null)
    void loadTree(activeSpaceId)
  }, [activeSpaceId, loadTree])

  const handleCreateSpace = async () => {
    const name = newSpaceName.trim()
    if (!name) return
    setSaving(true)
    setError(null)
    try {
      const space = await createWikiSpace({ name, template: newSpaceTemplate })
      setNewSpaceName('')
      setSpaces((prev) => [space, ...prev])
      setActiveSpaceId(space.id)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteSpace = async () => {
    if (!activeSpaceId) return
    const ok = await confirmDialog({ title: '确认删除这个知识库？', variant: 'danger' })
    if (!ok) return
    try {
      await deleteWikiSpace(activeSpaceId)
      const rest = spaces.filter((s) => s.id !== activeSpaceId)
      setSpaces(rest)
      setActiveSpaceId(rest[0]?.id ?? null)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleCreatePage = async () => {
    if (!activeSpaceId) return
    const t = newPageTitle.trim()
    if (!t) return
    setSaving(true)
    try {
      const page = await createWikiPage(activeSpaceId, {
        title: t,
        parentId: activePage?.id ?? null,
      })
      setNewPageTitle('')
      await loadTree(activeSpaceId)
      await loadPage(page.id)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const handleSavePage = async () => {
    if (!activePage) return
    setSaving(true)
    try {
      const updated = await updateWikiPage(activePage.id, { title: title.trim(), content })
      setActivePage(updated)
      if (activeSpaceId) await loadTree(activeSpaceId)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const handleDeletePage = async () => {
    if (!activePage || !activeSpaceId) return
    const ok = await confirmDialog({ title: '确认删除这个页面？', variant: 'danger' })
    if (!ok) return
    try {
      await deleteWikiPage(activePage.id)
      setActivePage(null)
      setTitle('')
      setContent('')
      await loadTree(activeSpaceId)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleCopyPage = async () => {
    if (!activePage || !activeSpaceId) return
    setSaving(true)
    setError(null)
    try {
      const copied = await copyWikiPage(activePage.id)
      await loadTree(activeSpaceId)
      await loadPage(copied.page.id)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const moveOptions = React.useMemo(() => {
    if (!activePage) return []
    const childrenOf = new Map<string, string[]>()
    for (const item of pagesFlat) {
      if (!item.parentId) continue
      const list = childrenOf.get(item.parentId) ?? []
      list.push(item.id)
      childrenOf.set(item.parentId, list)
    }
    const blocked = new Set<string>([activePage.id])
    const stack = [...(childrenOf.get(activePage.id) ?? [])]
    while (stack.length > 0) {
      const id = stack.pop() as string
      if (blocked.has(id)) continue
      blocked.add(id)
      for (const child of childrenOf.get(id) ?? []) stack.push(child)
    }
    return pagesFlat.filter((item) => !blocked.has(item.id))
  }, [pagesFlat, activePage])

  const handleMove = async (value: string) => {
    if (!activePage || !activeSpaceId) return
    try {
      await moveWikiPage(activePage.id, { parentId: value || null })
      await loadTree(activeSpaceId)
      await loadPage(activePage.id)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleReorder = async (delta: number) => {
    if (!activePage || !activeSpaceId) return
    const siblings = pagesFlat
      .filter((item) => (item.parentId ?? null) === (activePage.parentId ?? null))
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title))
    const index = siblings.findIndex((item) => item.id === activePage.id)
    const next = index + delta
    if (index < 0 || next < 0 || next >= siblings.length) return
    try {
      await moveWikiPage(activePage.id, {
        parentId: activePage.parentId ?? null,
        sortOrder: next,
      })
      await loadTree(activeSpaceId)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleToggleVersions = async () => {
    if (!activePage) return
    if (versions !== null) {
      setVersions(null)
      setVersionPreview(null)
      return
    }
    try {
      setVersions(await listWikiPageVersions(activePage.id))
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handlePreviewVersion = async (versionId: string) => {
    if (!activePage) return
    try {
      setVersionPreview(await getWikiPageVersion(activePage.id, versionId))
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleRestoreVersion = async (versionId: string) => {
    if (!activePage || !activeSpaceId) return
    const ok = await confirmDialog({ title: '回滚到所选历史版本？', variant: 'danger' })
    if (!ok) return
    try {
      const restored = await restoreWikiPageVersion(activePage.id, versionId)
      setActivePage(restored)
      setTitle(restored.title)
      setContent(restored.content ?? '')
      setVersionPreview(null)
      setVersions(await listWikiPageVersions(activePage.id))
      await loadTree(activeSpaceId)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleToggleTrash = async () => {
    if (!activeSpaceId) return
    if (trash !== null) {
      setTrash(null)
      return
    }
    try {
      setTrash(await listWikiTrash(activeSpaceId))
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleToggleOverview = async () => {
    if (!activeSpaceId) return
    if (overview !== null) {
      setOverview(null)
      return
    }
    try {
      setOverview(await getWikiSpaceOverview(activeSpaceId))
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleRestore = async (pageId: string) => {
    if (!activeSpaceId) return
    try {
      await restoreWikiPage(pageId)
      setTrash(await listWikiTrash(activeSpaceId))
      await loadTree(activeSpaceId)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  const handleEmptyTrash = async () => {
    if (!activeSpaceId) return
    const ok = await confirmDialog({
      title: '确认清空回收站？',
      description: '清空后回收站中的页面及历史版本将被永久删除，无法恢复。',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await emptyWikiTrash(activeSpaceId)
      setTrash(await listWikiTrash(activeSpaceId))
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    }
  }

  return (
    <PageShell className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">知识库</h1>
        <Button variant="outline" size="sm" onClick={() => void loadSpaces()} disabled={loading}>
          <RefreshCw className="mr-1 h-4 w-4" />
          刷新
        </Button>
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.wiki.error' }}
          variant="danger"
          description={error}
          className="items-start"
        />
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[260px_1fr]">
        <aside className="flex flex-col gap-3 rounded-lg border border-border p-3">
          <div className="flex gap-2">
            <Input
              value={newSpaceName}
              onChange={(e) => setNewSpaceName(e.target.value)}
              placeholder="新建知识库名称"
            />
            <Button
              size="sm"
              aria-label="新建知识库"
              onClick={() => void handleCreateSpace()}
              disabled={saving}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <NativeSelect
            aria-label="知识库模板"
            className="font-[weight:inherit] h-8 rounded-md border border-border bg-background px-2 text-body"
            value={newSpaceTemplate}
            onChange={(e) => setNewSpaceTemplate(e.target.value as 'blank' | 'team' | 'project')}
          >
            <option value="blank">空白知识库</option>
            <option value="team">团队协作模板</option>
            <option value="project">项目文档模板</option>
          </NativeSelect>

          {loading && spaces.length === 0 ? (
            <Loading />
          ) : (
            <ul className="flex flex-col gap-1">
              {spaces.map((space) => (
                <li key={space.id}>
                  <Button
                    type="button"
                    onClick={() => setActiveSpaceId(space.id)}
                    className={`font-[weight:inherit] w-full truncate rounded-md px-2 py-1 text-left text-body ${
                      activeSpaceId === space.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                    }`}
                  >
                    {space.name}
                  </Button>
                </li>
              ))}
              {spaces.length === 0 && (
                <li className="font-[weight:inherit] text-body text-muted-foreground">
                  还没有知识库，先新建一个吧
                </li>
              )}
            </ul>
          )}

          {activeSpaceId && (
            <>
              <div className="mt-2 flex gap-2">
                <Input
                  value={newPageTitle}
                  onChange={(e) => setNewPageTitle(e.target.value)}
                  placeholder={activePage ? '新建子页面标题' : '新建页面标题'}
                />
                <Button
                  size="sm"
                  aria-label="新建页面"
                  onClick={() => void handleCreatePage()}
                  disabled={saving}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex max-h-80 flex-col gap-1 overflow-auto">
                {tree.map((node) => (
                  <TreeItem
                    key={node.id}
                    node={node}
                    depth={0}
                    activeId={activePage?.id ?? null}
                    onSelect={(id) => void loadPage(id)}
                  />
                ))}
                {tree.length === 0 && (
                  <p className="font-[weight:inherit] text-body text-muted-foreground">
                    这个知识库还没有页面
                  </p>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                <span className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => void handleToggleTrash()}>
                    <Trash2 className="mr-1 h-4 w-4" />
                    {trash !== null ? '收起回收站' : '回收站'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleToggleOverview()}
                    data-testid="wiki-toggle-overview"
                  >
                    {overview !== null ? '收起数据概览' : '数据概览'}
                  </Button>
                </span>
                <Button variant="ghost" size="sm" onClick={() => void handleDeleteSpace()}>
                  删除知识库
                </Button>
              </div>
              {overview !== null && (
                <dl
                  className="font-[weight:inherit] grid grid-cols-2 gap-1 rounded-md border border-border bg-muted/30 p-2 text-body"
                  data-testid="wiki-overview"
                >
                  <dt className="text-muted-foreground">页面总数</dt>
                  <dd>{overview.pageCount} 篇</dd>
                  <dt className="text-muted-foreground">根页面</dt>
                  <dd>{overview.rootCount} 个</dd>
                  <dt className="text-muted-foreground">最大层级</dt>
                  <dd>{overview.maxDepth} 层</dd>
                  <dt className="text-muted-foreground">正文总字数</dt>
                  <dd>{overview.totalChars} 字</dd>
                </dl>
              )}
              {trash !== null && (
                <>
                  {trash.length > 0 && (
                    <div className="font-[weight:inherit] flex items-center justify-between text-label text-muted-foreground">
                      <span>回收站共 {trash.length} 篇</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        data-testid="wiki-empty-trash"
                        onClick={() => void handleEmptyTrash()}
                      >
                        清空回收站
                      </Button>
                    </div>
                  )}
                  <ul className="font-[weight:inherit] flex flex-col gap-1 text-body">
                    {trash.length === 0 && <li className="text-muted-foreground">回收站是空的</li>}
                    {trash.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">{item.title}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleRestore(item.id)}
                        >
                          恢复
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </aside>

        <section className="flex flex-col gap-3 rounded-lg border border-border p-4">
          {activePage ? (
            <>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="页面标题"
                className="text-base font-semibold"
              />
              <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-body">
                <NativeSelect
                  className="h-8 rounded-md border border-border bg-background px-2"
                  value={activePage.parentId ?? ''}
                  onChange={(e) => void handleMove(e.target.value)}
                  aria-label="移动到"
                >
                  <option value="">根目录</option>
                  {moveOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </NativeSelect>
                <Button variant="outline" size="sm" onClick={() => void handleReorder(-1)}>
                  上移
                </Button>
                <Button variant="outline" size="sm" onClick={() => void handleReorder(1)}>
                  下移
                </Button>
              </div>
              <NativeSelect
                aria-label="页面权限"
                className="font-[weight:inherit] h-8 rounded-md border border-border bg-background px-2 text-body"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'inherit' | 'private' | 'public')}
              >
                <option value="inherit">权限随知识库</option>
                <option value="private">仅创建者可见</option>
                <option value="public">登录用户可见</option>
              </NativeSelect>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="在这里写正文…"
                rows={16}
                className="font-[weight:inherit] w-full resize-y text-body"
              />
              <div className="flex items-center gap-2">
                <Button onClick={() => void handleSavePage()} disabled={saving || !title.trim()}>
                  {saving ? '保存中…' : '保存'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void handleCopyPage()}
                  disabled={saving}
                  data-testid="wiki-copy-page"
                >
                  复制页面
                </Button>
                <Button variant="ghost" onClick={() => void handleDeletePage()}>
                  删除页面
                </Button>
              </div>
              <div className="mt-2 border-t border-border pt-2">
                <Button variant="ghost" size="sm" onClick={() => void handleToggleVersions()}>
                  {versions !== null ? '收起历史版本' : '历史版本'}
                </Button>
                {versions !== null && (
                  <div className="mt-2 flex flex-col gap-2">
                    {versions.length === 0 && (
                      <p className="font-[weight:inherit] text-body text-muted-foreground">
                        暂无历史版本
                      </p>
                    )}
                    <ul className="font-[weight:inherit] flex max-h-40 flex-col gap-1 overflow-auto text-body">
                      {versions.map((v) => (
                        <li key={v.id} className="flex items-center justify-between gap-2">
                          <Button
                            type="button"
                            className="truncate text-left underline-offset-2 hover:underline"
                            onClick={() => void handlePreviewVersion(v.id)}
                          >
                            {new Date(v.createdAt).toLocaleString()} · {v.title}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleRestoreVersion(v.id)}
                          >
                            回滚
                          </Button>
                        </li>
                      ))}
                    </ul>
                    {versionPreview && (
                      <div className="font-[weight:inherit] rounded-md border border-border bg-muted/30 p-2 text-body">
                        <p className="mb-1 font-medium">{versionPreview.title}</p>
                        <pre className="font-[weight:inherit] whitespace-pre-wrap text-body">
                          {versionPreview.content}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              选择左侧页面查看和编辑内容，或在左侧新建页面。
            </p>
          )}
        </section>
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
