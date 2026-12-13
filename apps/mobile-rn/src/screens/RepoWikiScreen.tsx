// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Repo Wiki 文档浏览屏(mobile-rn 宿主壳)。
 *
 * 展示层全部来自共享屏 `@ihui/rn-app/features/repo-wiki/RepoWikiScreen`
 * (与 Web 端 /repo-wiki 同一份实现)。本文件只保留平台专属:
 * - 取数:`listRepoWiki` / `getRepoWikiDoc` / `deleteRepoWikiDoc`(失败 throw,
 *   共享屏内部已 try/catch 并落行内错误,宿主只管把错往上抛)
 * - 仓库名落 AsyncStorage,冷启回填(对齐 Web localStorage 口径)
 * - 日期格式化走 `@ihui/shared/utils/date-utils`(不依赖 Intl,Hermes 各版本一致)
 * - 危险动作二次确认走原生 `appAlert`
 * - 导航壳 `NavChrome` + `NavBar`
 *
 * `generateRepoWiki` 需要整个仓库目录的 files[](浏览器 File System Access API),
 * RN 无等价能力 —— 不传 `renderGenerator`,共享屏只渲染说明文字,不做假接通。
 */
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  RepoWikiScreen as SharedRepoWikiScreen,
  type RepoWikiConfirmOptions,
  type RepoWikiDocView,
  type RepoWikiKind,
} from '@ihui/rn-app/features/repo-wiki/RepoWikiScreen'
import {
  deleteRepoWikiDoc,
  getRepoWikiDoc,
  listRepoWiki,
  type RepoWikiDocSummary,
} from '@ihui/api-client/endpoints/repo-wiki'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'
import { appAlert } from '../components/BottomPops'
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'

const REPO_NAME_KEY = 'ihui:repo-wiki:repoName'

/** ISO → `YYYY-MM-DD HH:mm`(与 Web 端展示同格式) */
function formatStamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return formatDateByTemplate(d, 'YYYY-MM-DD HH:mm')
}

function toView(doc: RepoWikiDocSummary): RepoWikiDocView {
  return {
    id: doc.id,
    title: doc.title,
    kind: doc.kind as RepoWikiKind,
    modulePath: doc.modulePath,
    model: doc.model,
    fileCount: doc.fileCount,
    generatedAt: doc.generatedAt,
  }
}

export function RepoWikiScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [repoName, setRepoName] = useState('')
  const [docs, setDocs] = useState<RepoWikiDocSummary[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    void (async () => {
      const saved = await AsyncStorage.getItem(REPO_NAME_KEY)
      if (saved) setRepoName(saved)
    })()
  }, [])

  /** 拉列表;空仓库名由共享屏先行拦下,这里只兜底。失败直接抛给共享屏。 */
  const onLoad = useCallback(async () => {
    const name = repoName.trim()
    if (!name) return
    void AsyncStorage.setItem(REPO_NAME_KEY, name).catch(() => {})
    setLoading(true)
    try {
      setDocs(await listRepoWiki(name))
    } finally {
      setLoading(false)
    }
  }, [repoName])

  const onLoadDoc = useCallback(async (id: string) => {
    const full = await getRepoWikiDoc(id)
    return full.content
  }, [])

  const onDelete = useCallback(async (id: string) => {
    await deleteRepoWikiDoc(id)
    setDocs((prev) => prev.filter((d) => d.id !== id))
  }, [])

  /** 共享屏只负责问,弹窗形态由宿主决定 —— 原生用 appAlert。 */
  const onConfirm = useCallback(
    (options: RepoWikiConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        appAlert(options.title, options.message, [
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
          {
            text: t('common.confirm'),
            style: options.destructive ? 'destructive' : 'default',
            onPress: () => resolve(true),
          },
        ])
      }),
    [t],
  )

  return (
    <View className={`flex-1 ${resolvedTheme === 'dark' ? 'bg-neutral-950' : 'bg-neutral-50'}`}>
      <NavChrome>
        <NavBar title={t('repoWiki.title')} />
      </NavChrome>

      <SharedRepoWikiScreen
        t={t}
        colorScheme={resolvedTheme}
        repoName={repoName}
        onChangeRepoName={setRepoName}
        docs={docs.map(toView)}
        loading={loading}
        formatDate={formatStamp}
        onLoad={onLoad}
        onLoadDoc={onLoadDoc}
        onDelete={onDelete}
        onConfirm={onConfirm}
      />
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
