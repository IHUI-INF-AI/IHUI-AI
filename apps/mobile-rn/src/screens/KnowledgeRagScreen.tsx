// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { useCallback, useEffect, useState } from 'react'
import { FlatList, Text, View } from 'react-native'
import { Button, KeyboardAware, Tappable, Refreshable } from '@ihui/ui-native'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  deleteKnowledgeDoc,
  getKnowledgeDoc,
  getKnowledgeDocChunks,
  listKnowledgeDocs,
  searchKnowledge,
  type KnowledgeChunkPreview,
  type KnowledgeDocDetail,
  type KnowledgeDocSummary,
  type KnowledgeSearchHit,
} from '@ihui/api-client'
import { useI18n } from '../i18n'
import { useUiTextField } from '../lib/use-ui-text-field'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { BrandHero, PageShell, SearchInput } from '@ihui/rn-app'
import Loading from '../components/common/Loading'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * RAG 知识库(Web /knowledge-rag 的移动端原生增强屏)
 * 平台特有:依赖 react-native(TextInput/FlatList/RefreshControl),仅移动端可复用。
 * 功能:文档列表/删除 + 语义搜索 + 文档详情与切片展开。
 * 数据源:@ihui/api-client 的 listKnowledgeDocs / searchKnowledge /
 *        getKnowledgeDoc / getKnowledgeDocChunks / deleteKnowledgeDoc。
 */

/** 当前视图:docs 文档列表 | search 搜索结果 | detail 文档详情 */
type ViewMode = 'docs' | 'search' | 'detail'

/** 语义检索命中量上限(与 web 端默认一致) */
const SEARCH_TOP_K = 10
/** 详情页切片拉取上限 */
const CHUNK_LIMIT = 50
/** 切片收起时预览行数 */
const CHUNK_PREVIEW_LINES = 3

export function KnowledgeRagScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()

  // 文档列表状态
  const [items, setItems] = useState<KnowledgeDocSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [listError, setListError] = useState('')
  const [deleting, setDeleting] = useState(false)

  // 搜索状态
  const [query, setQuery] = useState('')
  useUiTextField({ label: t('common.searchPlaceholder'), value: query, setValue: setQuery })
  const [hits, setHits] = useState<KnowledgeSearchHit[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')

  // 视图 + 详情状态
  const [view, setView] = useState<ViewMode>('docs')
  const [detailBack, setDetailBack] = useState<ViewMode>('docs')
  const [detailDocId, setDetailDocId] = useState<number | null>(null)
  const [doc, setDoc] = useState<KnowledgeDocDetail | null>(null)
  const [chunks, setChunks] = useState<KnowledgeChunkPreview[]>([])
  const [docLoading, setDocLoading] = useState(false)
  const [docError, setDocError] = useState('')
  // 展开的切片 id 集合(不可变更新以触发渲染)
  const [expandedChunkIds, setExpandedChunkIds] = useState<ReadonlySet<number>>(new Set())

  const loadDocs = useCallback(async () => {
    setListError('')
    try {
      const list = await listKnowledgeDocs()
      setItems(list)
    } catch {
      setListError(t('knowledgeBase.loadFailed'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => {
    void loadDocs()
  }, [loadDocs])

  const onDelete = (docItem: KnowledgeDocSummary) => {
    appAlert(t('knowledgeBase.deleteTitle'), t('knowledgeBase.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true)
          try {
            await deleteKnowledgeDoc(docItem.id)
            void loadDocs()
          } catch {
            appAlert(t('knowledgeBase.deleteFailed'))
          } finally {
            setDeleting(false)
          }
        },
      },
    ])
  }

  const onSearch = useCallback(async () => {
    const q = query.trim()
    if (!q) {
      // 空查询回到文档列表
      setView('docs')
      setSearchError('')
      return
    }
    setView('search')
    setSearching(true)
    setSearchError('')
    try {
      const result = await searchKnowledge({ query: q, topK: SEARCH_TOP_K })
      setHits(result)
    } catch {
      setHits([])
      setSearchError(t('knowledgeRag.searchFailed'))
    } finally {
      setSearching(false)
    }
  }, [query, t])

  const openDetail = useCallback(
    async (docId: number, back: ViewMode) => {
      setDetailDocId(docId)
      setDetailBack(back)
      setView('detail')
      setDocLoading(true)
      setDocError('')
      setExpandedChunkIds(new Set())
      try {
        const detail = await getKnowledgeDoc(docId)
        setDoc(detail)
        try {
          setChunks(await getKnowledgeDocChunks(docId, CHUNK_LIMIT))
        } catch {
          setChunks([])
        }
      } catch {
        setDoc(null)
        setDocError(t('knowledgeDoc.loadFailed'))
      } finally {
        setDocLoading(false)
      }
    },
    [t],
  )

  const toggleChunk = (chunkId: number) => {
    setExpandedChunkIds((prev) => {
      const next = new Set(prev)
      if (next.has(chunkId)) {
        next.delete(chunkId)
      } else {
        next.add(chunkId)
      }
      return next
    })
  }

  const cardCls = 'border-stroke-default bg-card'
  const titleCls = 'text-foreground'
  const metaCls = 'text-muted-foreground'
  const bodyCls = 'text-foreground'

  const renderSearchBar = () => (
    <View className="flex-row items-center pb-3">
      {/* G-978007:TextInput → 共享 TextField(聚焦墨档描边,亮纯黑/暗纯白);聚焦只换色不改描边
          宽度——固定高度框内 1→2 会压缩内容区把文字顶起(同型位移 2026-10-20 在登录框真机实测) */}
      <View style={{ flex: 1 }}>
        <SearchInput
          colorScheme={resolvedTheme}
          value={query}
          onChangeText={setQuery}
          placeholder={t('common.searchPlaceholder')}
          onSubmit={() => {
            void onSearch()
          }}
        />
      </View>
      <Button
        size="sm"
        className="ml-2"
        onPress={() => {
          void onSearch()
        }}
        disabled={searching}
      >
        {t('common.search')}
      </Button>
    </View>
  )

  const renderError = (msg: string, onRetry: () => void) => (
    <View className="flex-1 items-center justify-center">
      <Text className="mb-3 text-center text-sm text-muted-foreground">{msg}</Text>
      <Button variant="tertiary" size="regular" onPress={onRetry}>
        <Text className="text-sm">{t('knowledgeBase.retry')}</Text>
      </Button>
    </View>
  )

  // ---- 文档详情视图(详情 + 切片,切片可展开/收起) ----
  if (view === 'detail') {
    return (
      <PageShell
        style={{ flex: 1 }}
        title={doc?.title ?? t('knowledgeDoc.title')}
        onBack={() => setView(detailBack)}
        backLabel={t('common.back')}
        colorScheme={resolvedTheme}
      >
        {docLoading ? (
          <View className="flex-1">
            <Loading variant="skeleton" skeleton="list" skeletonCount={3} />
          </View>
        ) : docError ? (
          renderError(docError, () => {
            if (detailDocId !== null) void openDetail(detailDocId, detailBack)
          })
        ) : doc ? (
          <FlatList
            data={chunks}
            keyExtractor={(c) => String(c.id)}
            ListHeaderComponent={
              <>
                <BrandHero
                  colorScheme={resolvedTheme}
                  eyebrow="IHUI AI"
                  title={doc?.title ?? t('knowledgeDoc.title')}
                  style={{ marginBottom: rnSpacing.sm }}
                />
                <View className="mb-3">
                  <Text className={`text-xs ${metaCls}`}>
                    {doc.chunkCount} {t('knowledgeDoc.chunksTotal')}
                    {doc.createdAt ? ` · ${String(doc.createdAt).slice(0, 10)}` : ''}
                  </Text>
                  <Text className={`mt-1 text-xs ${metaCls}`}>
                    {t('knowledgeDoc.source')}: {doc.sourceType}
                  </Text>
                  <Text className={`mb-2 mt-5 text-sm font-medium text-foreground`}>
                    {t('knowledgeDoc.preview')}
                  </Text>
                </View>
              </>
            }
            ListEmptyComponent={
              <View className="items-center py-10">
                <Text className="text-sm text-muted-foreground">{t('knowledgeDoc.noChunks')}</Text>
              </View>
            }
            contentContainerStyle={{
              paddingTop: rnSpacingFor.pagePadTop,
              paddingBottom: rnSpacingFor.pageBottom,
            }}
            renderItem={({ item }) => {
              const expanded = expandedChunkIds.has(item.id)
              return (
                <Tappable
                  onPress={() => toggleChunk(item.id)}
                  className={`mb-3 rounded-lg border border-stroke-default p-3 ${cardCls}`}
                >
                  <Text className={`text-xs ${metaCls}`}>#{item.chunkIndex + 1}</Text>
                  <Text
                    className={`mt-1 text-sm leading-6 ${bodyCls}`}
                    numberOfLines={expanded ? undefined : CHUNK_PREVIEW_LINES}
                  >
                    {item.content}
                  </Text>
                  <Text className={`mt-1 text-xs ${metaCls}`}>
                    {expanded ? t('knowledgeRag.chunks.showLess') : t('knowledgeRag.expand')}
                  </Text>
                </Tappable>
              )
            }}
          />
        ) : null}
      </PageShell>
    )
  }

  // ---- 文档列表 / 搜索结果视图 ----
  return (
    <PageShell
      style={{ flex: 1 }}
      title={t('knowledgeRag.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <KeyboardAware style={{ flex: 1 }}>
        {renderSearchBar()}

        {view === 'docs' ? (
          loading ? (
            <View className="flex-1">
              <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
            </View>
          ) : listError ? (
            renderError(listError, () => {
              setLoading(true)
              void loadDocs()
            })
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => String(item.id)}
              ListHeaderComponent={
                <BrandHero
                  colorScheme={resolvedTheme}
                  eyebrow="IHUI AI"
                  title={t('knowledgeRag.title')}
                  style={{ marginBottom: rnSpacing.sm }}
                />
              }
              refreshControl={
                <Refreshable
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true)
                    void loadDocs()
                  }}
                />
              }
              ListEmptyComponent={
                <View className="items-center py-16">
                  <Text className="text-sm text-muted-foreground">{t('knowledgeBase.empty')}</Text>
                  <Text className="mt-1 text-xs text-muted-foreground">
                    {t('knowledgeBase.emptyHint')}
                  </Text>
                </View>
              }
              contentContainerStyle={{
                paddingTop: rnSpacingFor.pagePadTop,
                paddingBottom: rnSpacingFor.pageBottom,
              }}
              renderItem={({ item }) => (
                <View
                  className={`mb-3 ui-card rounded-lg border border-stroke-default p-4 ${cardCls}`}
                >
                  <Tappable onPress={() => void openDetail(item.id, 'docs')}>
                    <Text className={`text-base font-medium ${titleCls}`} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text className={`mt-1 text-xs ${metaCls}`}>
                      {item.chunkCount} {t('knowledgeBase.chunks')}
                      {item.createdAt ? ` · ${String(item.createdAt).slice(0, 10)}` : ''}
                    </Text>
                  </Tappable>
                  <Tappable
                    onPress={() => onDelete(item)}
                    disabled={deleting}
                    className="mt-2 self-start rounded-md border border-stroke-danger-soft px-2 py-1"
                  >
                    {/* error-presentation-exempt: 删除单条知识库内容的破坏性操作危险色文案，不是错误提示 */}
                    <Text className="text-xs text-danger-text">
                      {t('knowledgeRag.manage.singleDelete')}
                    </Text>
                  </Tappable>
                </View>
              )}
            />
          )
        ) : searching ? (
          <View className="flex-1 items-center justify-center">
            <Text className="text-muted-foreground">{t('common.loading')}</Text>
          </View>
        ) : searchError ? (
          renderError(searchError, () => void onSearch())
        ) : (
          <FlatList
            data={hits}
            keyExtractor={(hit) => String(hit.id)}
            ListHeaderComponent={
              <BrandHero
                colorScheme={resolvedTheme}
                eyebrow="IHUI AI"
                title={t('knowledgeRag.title')}
                style={{ marginBottom: rnSpacing.sm }}
              />
            }
            ListEmptyComponent={
              <View className="items-center py-16">
                <Text className="text-sm text-muted-foreground">
                  {t('knowledgeRag.searchEmpty')}
                </Text>
              </View>
            }
            contentContainerStyle={{
              paddingTop: rnSpacingFor.pagePadTop,
              paddingBottom: rnSpacingFor.pageBottom,
            }}
            renderItem={({ item }) => (
              <Tappable
                onPress={() => void openDetail(item.docId, 'search')}
                className={`mb-3 ui-card rounded-lg border border-stroke-default p-4 ${cardCls}`}
              >
                <Text className={`text-sm leading-6 ${bodyCls}`} numberOfLines={3}>
                  {item.content}
                </Text>
                <Text className={`mt-2 text-xs ${metaCls}`}>
                  #{item.chunkIndex + 1} · {t('knowledgeRag.score')} {item.score.toFixed(2)}
                </Text>
              </Tappable>
            )}
          />
        )}
      </KeyboardAware>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
