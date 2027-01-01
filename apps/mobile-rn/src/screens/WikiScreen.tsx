// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库 Wiki 屏（mobile-rn 原生屏，2026-12-29 新增，对齐 Web 端 /wiki 页面）。
 *
 * 能力：知识库列表/新建/删除、页面树、页面标题/正文编辑保存、删除页面、回收站恢复。
 * 取数全部走 @ihui/api-client/endpoints/wiki（与 Web 端共用同一份客户端）。
 */

import { useCallback, useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import {
  copyWikiPage,
  createWikiPage,
  createWikiSpace,
  deleteWikiPage,
  deleteWikiSpace,
  getWikiPage,
  getWikiPageVersion,
  getWikiSpaceOverview,
  listWikiPages,
  listWikiPageVersions,
  listWikiSpaces,
  moveWikiPage,
  emptyWikiTrash,
  listWikiTrash,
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
} from '@ihui/api-client/endpoints/wiki'
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'

/** Wiki 正文多行编辑区最小高度：给足阅读与写作空间。 */
const WIKI_EDITOR_MIN_HEIGHT = 160
import { EmptyState, TextField } from '@ihui/rn-app'
import { Loading, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'

function flattenTree(
  nodes: WikiTreeNode[],
  depth = 0,
): Array<{ node: WikiTreeNode; depth: number }> {
  const out: Array<{ node: WikiTreeNode; depth: number }> = []
  for (const node of nodes) {
    out.push({ node, depth })
    out.push(...flattenTree(node.children ?? [], depth + 1))
  }
  return out
}

export function WikiScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [spaces, setSpaces] = useState<WikiSpaceDTO[]>([])
  const [spaceId, setSpaceId] = useState<string | null>(null)
  const [tree, setTree] = useState<WikiTreeNode[]>([])
  const [pagesFlat, setPagesFlat] = useState<WikiPageSummaryDTO[]>([])
  const [page, setPage] = useState<WikiPageDTO | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [visibility, setVisibility] = useState<'inherit' | 'private' | 'public'>('inherit')
  const [newSpaceName, setNewSpaceName] = useState('')
  const [newSpaceTemplate, setNewSpaceTemplate] = useState<'blank' | 'team' | 'project'>('blank')
  const [newPageTitle, setNewPageTitle] = useState('')
  const [trash, setTrash] = useState<WikiTrashItem[] | null>(null)
  const [overview, setOverview] = useState<WikiSpaceOverviewDTO | null>(null)
  const [versions, setVersions] = useState<WikiPageVersionSummaryDTO[] | null>(null)
  const [versionPreview, setVersionPreview] = useState<WikiPageVersionDTO | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadSpaces = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await listWikiSpaces()
      setSpaces(list)
      setSpaceId((prev) => prev ?? list[0]?.id ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadTree = useCallback(async (id: string) => {
    try {
      const data = await listWikiPages(id)
      setTree(data.tree)
      setPagesFlat(data.pages)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  const loadPage = useCallback(async (id: string) => {
    try {
      const data = await getWikiPage(id)
      setPage(data.page)
      setVersions(null)
      setVersionPreview(null)
      setTitle(data.page.title)
      setContent(data.page.content ?? '')
      setVisibility(data.page.visibility ?? 'inherit')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    void loadSpaces()
  }, [loadSpaces])

  useEffect(() => {
    if (!spaceId) return
    setPage(null)
    setTree([])
    setTrash(null)
    setOverview(null)
    void loadTree(spaceId)
  }, [spaceId, loadTree])

  const handleCreateSpace = useCallback(async () => {
    const name = newSpaceName.trim()
    if (!name) return
    setSaving(true)
    try {
      const space = await createWikiSpace({ name, template: newSpaceTemplate })
      setNewSpaceName('')
      setSpaces((prev) => [space, ...prev])
      setSpaceId(space.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }, [newSpaceName, newSpaceTemplate])

  const handleCreatePage = useCallback(async () => {
    if (!spaceId) return
    const titleText = newPageTitle.trim()
    if (!titleText) return
    setSaving(true)
    try {
      const created = await createWikiPage(spaceId, {
        title: titleText,
        parentId: page?.id ?? null,
      })
      setNewPageTitle('')
      await loadTree(spaceId)
      await loadPage(created.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }, [spaceId, newPageTitle, page?.id, loadTree, loadPage])

  const handleSavePage = useCallback(async () => {
    if (!page) return
    setSaving(true)
    try {
      const updated = await updateWikiPage(page.id, { title: title.trim(), content })
      setPage(updated)
      if (spaceId) await loadTree(spaceId)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }, [page, title, content, spaceId, loadTree])

  const handleReorder = useCallback(
    async (delta: number) => {
      if (!page || !spaceId) return
      const siblings = pagesFlat
        .filter((item) => (item.parentId ?? null) === (page.parentId ?? null))
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title))
      const index = siblings.findIndex((item) => item.id === page.id)
      const next = index + delta
      if (index < 0 || next < 0 || next >= siblings.length) return
      try {
        await moveWikiPage(page.id, { parentId: page.parentId ?? null, sortOrder: next })
        await loadTree(spaceId)
        await loadPage(page.id)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [page, spaceId, pagesFlat, loadTree, loadPage],
  )

  const handleMoveToRoot = useCallback(async () => {
    if (!page || !spaceId) return
    try {
      await moveWikiPage(page.id, { parentId: null })
      await loadTree(spaceId)
      await loadPage(page.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [page, spaceId, loadTree, loadPage])

  const confirm = useCallback(
    (message: string) =>
      new Promise<boolean>((resolve) => {
        appAlert(message, undefined, [
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
          { text: t('common.confirm'), style: 'destructive', onPress: () => resolve(true) },
        ])
      }),
    [t],
  )

  const handleToggleVersions = useCallback(async () => {
    if (!page) return
    if (versions !== null) {
      setVersions(null)
      setVersionPreview(null)
      return
    }
    try {
      setVersions(await listWikiPageVersions(page.id))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [page, versions])

  const handlePreviewVersion = useCallback(
    async (versionId: string) => {
      if (!page) return
      try {
        setVersionPreview(await getWikiPageVersion(page.id, versionId))
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [page],
  )

  const handleRestoreVersion = useCallback(
    async (versionId: string) => {
      if (!page || !spaceId) return
      if (!(await confirm('回滚到所选历史版本？'))) return
      try {
        const restored = await restoreWikiPageVersion(page.id, versionId)
        setPage(restored)
        setTitle(restored.title)
        setContent(restored.content ?? '')
        setVersionPreview(null)
        setVersions(await listWikiPageVersions(page.id))
        await loadTree(spaceId)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [page, spaceId, confirm, loadTree],
  )

  const handleDeletePage = useCallback(async () => {
    if (!page || !spaceId) return
    if (!(await confirm('确认删除这个页面？'))) return
    try {
      await deleteWikiPage(page.id)
      setPage(null)
      setTitle('')
      setContent('')
      await loadTree(spaceId)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [page, spaceId, confirm, loadTree])

  const handleCopyPage = useCallback(async () => {
    if (!page || !spaceId) return
    setSaving(true)
    try {
      const copied = await copyWikiPage(page.id)
      await loadTree(spaceId)
      await loadPage(copied.page.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }, [page, spaceId, loadTree, loadPage])

  const handleToggleTrash = useCallback(async () => {
    if (!spaceId) return
    if (trash !== null) {
      setTrash(null)
      return
    }
    try {
      setTrash(await listWikiTrash(spaceId))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [spaceId, trash])

  const handleToggleOverview = useCallback(async () => {
    if (!spaceId) return
    if (overview !== null) {
      setOverview(null)
      return
    }
    try {
      setOverview(await getWikiSpaceOverview(spaceId))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [spaceId, overview])

  const handleRestore = useCallback(
    async (id: string) => {
      if (!spaceId) return
      try {
        await restoreWikiPage(id)
        setTrash(await listWikiTrash(spaceId))
        await loadTree(spaceId)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [spaceId, loadTree],
  )

  const handleEmptyTrash = useCallback(async () => {
    if (!spaceId) return
    if (!(await confirm('确认清空回收站？清空后不可恢复。'))) return
    try {
      await emptyWikiTrash(spaceId)
      setTrash(await listWikiTrash(spaceId))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [spaceId])

  const handleDeleteSpace = useCallback(async () => {
    if (!spaceId) return
    if (!(await confirm('确认删除这个知识库？'))) return
    try {
      await deleteWikiSpace(spaceId)
      const rest = spaces.filter((s) => s.id !== spaceId)
      setSpaces(rest)
      setSpaceId(rest[0]?.id ?? null)
      setPage(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [spaceId, spaces, confirm])

  return (
    <View className="flex-1 bg-background">
      <NavChrome>
        <NavBar title="知识库" />
      </NavChrome>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
          paddingHorizontal: rnSpacingFor.pagePadX,
          gap: rnSpacing.md,
        }}
      >
        {error ? <Text className="text-sm text-destructive">{error}</Text> : null}

        <View className="flex-row gap-2">
          <TextField
            className="flex-1"
            value={newSpaceName}
            onChangeText={setNewSpaceName}
            placeholder="新建知识库名称"
            colorScheme={resolvedTheme}
          />
          <Tappable
            className="rounded-md bg-primary px-3 py-2"
            onPress={() => void handleCreateSpace()}
            disabled={saving}
          >
            <Text className="text-sm text-primary-foreground">新建</Text>
          </Tappable>
        </View>

        <View className="flex-row gap-2">
          {(
            [
              ['blank', '空白知识库'],
              ['team', '团队协作模板'],
              ['project', '项目文档模板'],
            ] as const
          ).map(([key, label]) => (
            <Tappable
              key={key}
              className={`rounded-md px-2 py-1 ${
                newSpaceTemplate === key ? 'bg-muted-soft' : 'bg-muted-soft'
              }`}
              onPress={() => setNewSpaceTemplate(key)}
            >
              <Text className="text-xs text-foreground">{label}</Text>
            </Tappable>
          ))}
        </View>

        {loading && spaces.length === 0 ? <Loading size={ICON_SIZES.xl} /> : null}

        {spaces.map((space) => (
          <Tappable
            key={space.id}
            className={`rounded-md px-3 py-2 ${
              spaceId === space.id ? 'bg-muted-soft' : 'bg-muted-soft'
            }`}
            onPress={() => setSpaceId(space.id)}
          >
            <Text className="text-sm text-foreground">{space.name}</Text>
          </Tappable>
        ))}
        {!loading && spaces.length === 0 ? (
          <EmptyState
            dense
            title="还没有知识库，先新建一个吧"
            aiPrompt="我还没创建知识库，请告诉我知识库适合放什么、怎样新建第一个知识库。"
            colorScheme={resolvedTheme}
          />
        ) : null}

        {spaceId ? (
          <>
            <View className="flex-row gap-2">
              <TextField
                className="flex-1"
                value={newPageTitle}
                onChangeText={setNewPageTitle}
                placeholder={page ? '新建子页面标题' : '新建页面标题'}
                colorScheme={resolvedTheme}
              />
              <Tappable
                className="rounded-md bg-primary px-3 py-2"
                onPress={() => void handleCreatePage()}
                disabled={saving}
              >
                <Text className="text-sm text-primary-foreground">新建</Text>
              </Tappable>
            </View>

            {flattenTree(tree).map(({ node, depth }) => (
              <Tappable
                key={node.id}
                className={`rounded-md py-2 pr-2 ${
                  page?.id === node.id ? 'bg-muted-soft' : 'bg-muted-soft'
                }`}
                style={{ paddingLeft: rnSpacing.sm + depth * rnSpacing.lg }}
                onPress={() => void loadPage(node.id)}
              >
                <Text className="text-sm text-foreground" numberOfLines={1}>
                  {node.title}
                </Text>
              </Tappable>
            ))}
            {tree.length === 0 ? (
              <EmptyState
                dense
                title="这个知识库还没有页面"
                aiPrompt="这个知识库还没有页面，请告诉我怎样新建页面或导入现有文档。"
                colorScheme={resolvedTheme}
              />
            ) : null}

            {page ? (
              <View className="gap-2 rounded-md border border-line-container p-3">
                <TextField
                  style={{
                    fontSize: rnType.title.size,
                    lineHeight: rnType.title.lineHeight,
                    fontWeight: FONT_WEIGHTS.semibold,
                  }}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="页面标题"
                  colorScheme={resolvedTheme}
                />
                <TextField
                  style={{ minHeight: WIKI_EDITOR_MIN_HEIGHT }}
                  value={content}
                  onChangeText={setContent}
                  placeholder="在这里写正文…"
                  colorScheme={resolvedTheme}
                  multiline
                  textAlignVertical="top"
                />
                <View className="flex-row gap-2">
                  {(
                    [
                      ['inherit', '权限随知识库'],
                      ['private', '仅创建者可见'],
                      ['public', '登录用户可见'],
                    ] as const
                  ).map(([key, label]) => (
                    <Tappable
                      key={key}
                      className={`rounded-md px-2 py-1 ${
                        visibility === key ? 'bg-muted-soft' : 'bg-muted-soft'
                      }`}
                      onPress={() => setVisibility(key)}
                    >
                      <Text className="text-xs text-foreground">{label}</Text>
                    </Tappable>
                  ))}
                </View>
                <View className="flex-row gap-2">
                  <Tappable
                    className="rounded-md border border-line-container px-3 py-2"
                    onPress={() => void handleReorder(-1)}
                  >
                    <Text className="text-sm text-foreground">上移</Text>
                  </Tappable>
                  <Tappable
                    className="rounded-md border border-line-container px-3 py-2"
                    onPress={() => void handleReorder(1)}
                  >
                    <Text className="text-sm text-foreground">下移</Text>
                  </Tappable>
                  {page.parentId ? (
                    <Tappable
                      className="rounded-md border border-line-container px-3 py-2"
                      onPress={() => void handleMoveToRoot()}
                    >
                      <Text className="text-sm text-foreground">移到根目录</Text>
                    </Tappable>
                  ) : null}
                </View>
                <View className="flex-row gap-2">
                  <Tappable
                    className="rounded-md bg-primary px-3 py-2"
                    onPress={() => void handleSavePage()}
                    disabled={saving || !title.trim()}
                  >
                    <Text className="text-sm text-primary-foreground">
                      {saving ? '保存中…' : '保存'}
                    </Text>
                  </Tappable>
                  <Tappable
                    className="rounded-md border border-line-container px-3 py-2"
                    onPress={() => void handleCopyPage()}
                    disabled={saving}
                  >
                    <Text className="text-sm text-foreground">复制页面</Text>
                  </Tappable>
                  <Tappable
                    className="rounded-md px-3 py-2"
                    onPress={() => void handleDeletePage()}
                  >
                    <Text className="text-sm text-destructive">删除页面</Text>
                  </Tappable>
                </View>
                <View className="mt-2 gap-2 border-t border-line-container pt-2">
                  <Tappable
                    className="rounded-md px-3 py-2"
                    onPress={() => void handleToggleVersions()}
                  >
                    <Text className="text-sm text-foreground">
                      {versions !== null ? '收起历史版本' : '历史版本'}
                    </Text>
                  </Tappable>
                  {versions !== null ? (
                    versions.length === 0 ? (
                      <EmptyState
                        dense
                        title="暂无历史版本"
                        aiPrompt="这个页面暂无历史版本，请告诉我知识库页面在什么情况下会保存历史版本。"
                        colorScheme={resolvedTheme}
                      />
                    ) : (
                      versions.map((v) => (
                        <View key={v.id} className="gap-1 rounded-md bg-muted-soft px-3 py-2">
                          <View className="flex-row items-center justify-between">
                            <Tappable
                              className="flex-1"
                              onPress={() => void handlePreviewVersion(v.id)}
                            >
                              <Text className="text-sm text-foreground" numberOfLines={1}>
                                {v.title} · {v.createdAt.slice(0, 16).replace('T', ' ')}
                              </Text>
                            </Tappable>
                            <Tappable onPress={() => void handleRestoreVersion(v.id)}>
                              <Text className="text-sm text-primary">回滚</Text>
                            </Tappable>
                          </View>
                          {versionPreview?.id === v.id ? (
                            <Text className="text-xs text-muted-foreground">
                              {versionPreview.content}
                            </Text>
                          ) : null}
                        </View>
                      ))
                    )
                  ) : null}
                </View>
              </View>
            ) : (
              <Text className="text-sm text-muted-foreground">
                点击上方页面查看和编辑内容，或先新建页面。
              </Text>
            )}

            <View className="flex-row gap-2">
              <Tappable className="rounded-md px-3 py-2" onPress={() => void handleToggleTrash()}>
                <Text className="text-sm text-foreground">
                  {trash !== null ? '收起回收站' : '回收站'}
                </Text>
              </Tappable>
              <Tappable
                className="rounded-md px-3 py-2"
                onPress={() => void handleToggleOverview()}
              >
                <Text className="text-sm text-foreground">
                  {overview !== null ? '收起数据概览' : '数据概览'}
                </Text>
              </Tappable>
              <Tappable className="rounded-md px-3 py-2" onPress={() => void handleDeleteSpace()}>
                <Text className="text-sm text-destructive">删除知识库</Text>
              </Tappable>
            </View>

            {overview !== null ? (
              <View className="gap-1 rounded-md bg-muted-soft px-3 py-2">
                <Text className="text-sm text-foreground">
                  页面总数：{overview.pageCount} 篇 · 根页面：{overview.rootCount} 个
                </Text>
                <Text className="text-sm text-foreground">
                  最大层级：{overview.maxDepth} 层 · 正文总字数：{overview.totalChars} 字
                </Text>
              </View>
            ) : null}

            {trash !== null ? (
              trash.length === 0 ? (
                <Text className="text-sm text-muted-foreground">回收站是空的</Text>
              ) : (
                <View className="gap-2">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-sm text-muted-foreground">
                      回收站共 {trash.length} 篇
                    </Text>
                    <Tappable onPress={() => void handleEmptyTrash()}>
                      <Text className="text-sm text-destructive">清空回收站</Text>
                    </Tappable>
                  </View>
                  {trash.map((item) => (
                    <View
                      key={item.id}
                      className="flex-row items-center justify-between rounded-md bg-muted-soft px-3 py-2"
                    >
                      <Text className="flex-1 text-sm text-foreground" numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Tappable onPress={() => void handleRestore(item.id)}>
                        <Text className="text-sm text-primary">恢复</Text>
                      </Tappable>
                    </View>
                  ))}
                </View>
              )
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  )
}
