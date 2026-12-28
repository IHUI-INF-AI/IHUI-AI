// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物统一模型（2026-12-27 产物统一 P5 第 1 批）。
 *
 * 侧边栏「产物」唯一入口把两类产物放在同一张表里：
 *  - `g3`：G3 AI 交付物（html_report / slides / sheet / doc / video_ref）；
 *  - `magpie`：Magpie 网页制品（docs / slides / motion / design / sheets / data / whiteboard / 3d 或自定义 HTML）。
 *
 * 本文件是来源映射、筛选/排序、动作能力表、URL/分享规则和五语文案的唯一真相源。
 * Web / RN / 小程序 / API 只能消费这里导出的函数与常量，禁止各端再写第二份判断。
 */
import type { DeliverableKind } from './types'

export const UNIFIED_ARTIFACT_SOURCES = ['g3', 'magpie'] as const
export type UnifiedArtifactSource = (typeof UNIFIED_ARTIFACT_SOURCES)[number]

export const UNIFIED_ARTIFACT_KINDS = [
  'html_report',
  'slides',
  'sheet',
  'doc',
  'video_ref',
  'web',
] as const
export type UnifiedArtifactKind = (typeof UNIFIED_ARTIFACT_KINDS)[number]

export const UNIFIED_ARTIFACT_STATUSES = ['draft', 'final', 'active'] as const
export type UnifiedArtifactStatus = (typeof UNIFIED_ARTIFACT_STATUSES)[number]

export const UNIFIED_ARTIFACT_ACTIONS = [
  'open',
  'preview',
  'download',
  'view_session',
  'share',
  'copy_share_link',
  'unshare',
  'rename',
  'move_folder',
  'pin',
  'unpin',
  'archive',
  'unarchive',
  'duplicate',
  'clear_storage',
] as const
export type UnifiedArtifactAction = (typeof UNIFIED_ARTIFACT_ACTIONS)[number]

/** 统一列表 DTO：后端 GET /api/artifacts 与三端消费同一形状。 */
export interface UnifiedArtifactItem {
  id: string
  source: UnifiedArtifactSource
  kind: UnifiedArtifactKind
  /** Magpie 的内置类型 id（docs/slides/...）；G3 为空。 */
  artifactType?: string
  title: string
  /** 兼容旧 G3 字段：旧客户端读 `name` 仍能拿到标题。 */
  name: string
  description?: string
  icon?: string
  version: number
  created_at: string
  updated_at?: string
  status: UnifiedArtifactStatus
  pinned: boolean
  archived: boolean
  folder: string
  /** 仅 G3：来源会话与签名预览指针。 */
  session_id?: string
  payload_ref?: string
  /** G3 payload 字节数；Magpie 为 0（占用看 storage_bytes）。 */
  size_bytes: number
  /** 总存储占用（G3 取 payload 大小；Magpie 取 versions+db+assets）。 */
  storage_bytes: number
  /** Magpie 最新版本号等同于 version；G3 没有历史版本计数时也是 version。 */
  version_count: number
  shared_url?: string
  shared_version?: number
  /** 可直接打开的原站地址（Magpie /a/<id>/）；G3 为空。 */
  open_url?: string
  /** 预览入口（G3 html_report 走签名 token；Magpie 即 open_url）。 */
  preview_url?: string
  /** 导出下载 URL（G3 /api/artifacts/:id/download）；Magpie 为空（用 open_url 打开）。 */
  download_url?: string
  /** 服务端按同一份动作能力表计算，客户端只渲染，不得另判。 */
  actions: UnifiedArtifactAction[]
}

export interface UnifiedArtifactListData {
  /** 兼容旧分页字段：list/total/page/pageSize。 */
  list: UnifiedArtifactItem[]
  total: number
  page: number
  pageSize: number
  /** 当前筛选条件过滤前的来源计数（用于来源切换标签）。 */
  counts: { all: number; g3: number; magpie: number }
  /** 当前用户可用的 Magpie 文件夹名（排序去重）。 */
  folders: string[]
}

export type UnifiedSourceFilter = 'all' | UnifiedArtifactSource
export type UnifiedStatusFilter = 'all' | 'pinned' | 'archived' | 'draft' | 'final' | 'active'
export type UnifiedArtifactSort =
  'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc'

export interface UnifiedArtifactFilter {
  source: UnifiedSourceFilter
  kind: 'all' | UnifiedArtifactKind
  status: UnifiedStatusFilter
  folder: string
  q: string
}

export const DEFAULT_UNIFIED_ARTIFACT_FILTER: UnifiedArtifactFilter = {
  source: 'all',
  kind: 'all',
  status: 'all',
  folder: '',
  q: '',
}

export const DEFAULT_UNIFIED_ARTIFACT_SORT: UnifiedArtifactSort = 'updated_desc'

/** 解析 URL 查询参数（Web 页面与分享链接复用同一解析，非法值回退默认值）。 */
export function parseUnifiedArtifactQuery(
  params: Record<string, string | string[] | undefined> | URLSearchParams,
): {
  filter: UnifiedArtifactFilter
  sort: UnifiedArtifactSort
  page: number
} {
  const get = (key: string): string => {
    if (params instanceof URLSearchParams) return String(params.get(key) ?? '').trim()
    const raw = params[key]
    if (Array.isArray(raw)) return String(raw[0] ?? '').trim()
    return String(raw ?? '').trim()
  }
  const sourceRaw = get('source')
  const source: UnifiedSourceFilter = (UNIFIED_ARTIFACT_SOURCES as readonly string[]).includes(
    sourceRaw,
  )
    ? (sourceRaw as UnifiedArtifactSource)
    : 'all'
  const kindRaw = get('kind')
  const kind: UnifiedArtifactFilter['kind'] = (
    UNIFIED_ARTIFACT_KINDS as readonly string[]
  ).includes(kindRaw)
    ? (kindRaw as UnifiedArtifactKind)
    : 'all'
  const statusRaw = get('status')
  const status: UnifiedStatusFilter = (
    ['all', 'pinned', 'archived', 'draft', 'final', 'active'] as const
  ).includes(statusRaw as UnifiedStatusFilter)
    ? (statusRaw as UnifiedStatusFilter)
    : 'all'
  const sortRaw = get('sort')
  const sort: UnifiedArtifactSort = (
    ['updated_desc', 'updated_asc', 'created_desc', 'created_asc', 'title_asc'] as const
  ).includes(sortRaw as UnifiedArtifactSort)
    ? (sortRaw as UnifiedArtifactSort)
    : DEFAULT_UNIFIED_ARTIFACT_SORT
  const pageRaw = Number(get('page'))
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1
  return {
    filter: {
      source,
      kind,
      status,
      folder: get('folder'),
      q: get('q').slice(0, 120),
    },
    sort,
    page,
  }
}

/** 筛选 + 排序（纯函数；三端与后端列表聚合共用）。 */
export function filterAndSortUnifiedArtifacts(
  list: readonly UnifiedArtifactItem[],
  filter: UnifiedArtifactFilter = DEFAULT_UNIFIED_ARTIFACT_FILTER,
  sort: UnifiedArtifactSort = DEFAULT_UNIFIED_ARTIFACT_SORT,
): UnifiedArtifactItem[] {
  const q = filter.q.trim().toLowerCase()
  const folder = filter.folder.trim()
  const filtered = list.filter((item) => {
    if (filter.source !== 'all' && item.source !== filter.source) return false
    if (filter.kind !== 'all' && item.kind !== filter.kind) return false
    if (filter.status === 'pinned' && !item.pinned) return false
    if (filter.status === 'archived' && !item.archived) return false
    if (
      filter.status !== 'all' &&
      filter.status !== 'pinned' &&
      filter.status !== 'archived' &&
      item.status !== filter.status
    ) {
      return false
    }
    if (folder && item.folder !== folder) return false
    if (q) {
      const hay =
        `${item.title} ${item.description ?? ''} ${item.folder} ${item.kind}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
  const timeOf = (iso: string | undefined): number => {
    const ms = iso ? Date.parse(iso) : NaN
    return Number.isNaN(ms) ? 0 : ms
  }
  return [...filtered].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    switch (sort) {
      case 'updated_asc':
        return timeOf(a.updated_at ?? a.created_at) - timeOf(b.updated_at ?? b.created_at)
      case 'created_desc':
        return timeOf(b.created_at) - timeOf(a.created_at)
      case 'created_asc':
        return timeOf(a.created_at) - timeOf(b.created_at)
      case 'title_asc':
        return a.title.localeCompare(b.title, 'zh-CN')
      case 'updated_desc':
      default:
        return (
          timeOf(b.updated_at ?? b.created_at) - timeOf(a.updated_at ?? a.created_at) ||
          a.id.localeCompare(b.id)
        )
    }
  })
}

/** 动作能力表：按来源/类型/状态计算可用动作；后端与客户端只调用这一份。 */
export function unifiedArtifactActions(input: {
  source: UnifiedArtifactSource
  kind: UnifiedArtifactKind
  archived?: boolean
  pinned?: boolean
  shared_url?: string
  hasSession?: boolean
}): UnifiedArtifactAction[] {
  if (input.source === 'g3') {
    const actions: UnifiedArtifactAction[] = []
    if (input.kind === 'html_report') actions.push('preview')
    if (input.kind !== 'video_ref') actions.push('download')
    if (input.hasSession) actions.push('view_session')
    return actions
  }
  const actions: UnifiedArtifactAction[] = ['open']
  actions.push('rename', 'move_folder')
  actions.push(input.pinned ? 'unpin' : 'pin')
  actions.push(input.archived ? 'unarchive' : 'archive')
  actions.push('duplicate', 'clear_storage')
  actions.push('share')
  if (input.shared_url) actions.push('copy_share_link', 'unshare')
  return actions
}

/** 只允许站内 `/a/...` 或 `/api/...` 相对地址，拒绝 `javascript:` 与跨站绝对地址。 */
export function safeArtifactHref(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const value = raw.trim()
  if (!value) return undefined
  if (value.startsWith('/') && !value.startsWith('//')) return value
  return undefined
}

/** 分享链接规则：站内相对地址原样返回，绝对地址仅允许 http/https。 */
export function artifactShareHref(
  item: Pick<UnifiedArtifactItem, 'shared_url'>,
): string | undefined {
  const raw = item.shared_url?.trim()
  if (!raw) return undefined
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}

// ---------------------------------------------------------------- 五语文案 ----

export const UNIFIED_ARTIFACT_LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
export type UnifiedArtifactLocale = (typeof UNIFIED_ARTIFACT_LOCALES)[number]

const COPY = {
  'zh-CN': {
    title: '产物',
    desc: '统一管理 AI 交付物与网页制品。',
    sourceAll: '全部来源',
    sourceG3: 'AI 交付物',
    sourceMagpie: '网页制品',
    kindAll: '全部类型',
    kindHtmlReport: 'HTML 报告',
    kindSlides: '演示稿',
    kindSheet: '表格',
    kindDoc: '文档',
    kindVideoRef: '视频引用',
    kindWeb: '网页制品',
    statusAll: '全部状态',
    statusPinned: '已置顶',
    statusArchived: '已归档',
    statusDraft: '草稿',
    statusFinal: '定稿',
    statusActive: '正常',
    filterFolder: '全部文件夹',
    searchPlaceholder: '搜索标题或描述',
    sortUpdatedDesc: '最近更新',
    sortCreatedDesc: '最近创建',
    sortCreatedAsc: '最早创建',
    sortTitleAsc: '按标题',
    loading: '加载中…',
    empty: '暂无产物',
    loadFailed: '加载失败',
    retry: '重试',
    refresh: '刷新',
    loadMore: '加载更多',
    countSummary: '已加载 {loaded} / {total}',
    open: '打开',
    preview: '预览',
    download: '下载',
    viewSession: '查看会话',
    share: '分享',
    copyShareLink: '复制分享链接',
    unshare: '取消分享',
    rename: '重命名',
    moveFolder: '移动到文件夹',
    pin: '置顶',
    unpin: '取消置顶',
    archive: '归档',
    unarchive: '取消归档',
    duplicate: '复制制品',
    clearStorage: '清理存储',
    clearStorageHint: '清理数据库文档或上传资产不可恢复，请确认后再继续。',
    newArtifact: '新建制品',
    importArtifact: '导入分享',
    typesGuide: '使用指南',
    nameLabel: '标题',
    folderLabel: '文件夹',
    save: '保存',
    cancel: '取消',
    confirm: '确认',
    close: '关闭',
    copied: '已复制',
    actionFailed: '操作失败',
    updatedToast: '已更新',
    duplicatedToast: '已复制制品',
    createdToast: '已创建制品',
    importedToast: '已导入分享制品',
    clearedToast: '已清理',
    shareUrlLabel: '分享链接',
    typeLabel: '类型',
    createTitle: '新建网页制品',
    createDesc: '选择模板并填写标题，创建后可在同一页管理。',
    importTitle: '导入分享制品',
    importDesc: '粘贴分享链接，可附带邀请码（如有）。',
    urlLabel: '分享链接',
    inviteLabel: '邀请码（可选）',
    guideTitle: '网页制品使用指南',
    moveTitle: '移动到文件夹',
    renameTitle: '重命名制品',
    clearTitle: '清理存储',
    clearDb: '清理数据库文档',
    clearAssets: '清理上传资产',
    confirmClear: '确认清理',
    manageLink: '治理后台',
    storageLabel: '占用',
    versionLabel: '版本',
    updatedLabel: '更新',
    actionsLabel: '操作',
    filterLabel: '筛选',
    ownerFilterPlaceholder: '按归属用户 ID 筛选',
    ownerSystem: '系统无主',
    currentOwner: '当前归属：{owner}',
    ownerBadge: '归属 {owner}',
    ownerTransfer: '转移归属',
    ownerDialogTitle: '转移制品归属',
    ownerClose: '关闭归属对话框',
    ownerLabel: '归属用户 ID',
    ownerPlaceholder: '填写用户 ID；留空或填 system 表示回收为系统无主',
    ownerHint: '转移由管理员执行并写入审计记录；普通用户只能看到归属自己的制品。',
    ownerSaved: '已归属给 {owner}',
    ownerRecycled: '已回收为系统无主',
    ownerFailed: '转移归属失败',
    allFolders: '全部文件夹',
  },
  'zh-TW': {
    title: '產物',
    desc: '統一管理 AI 交付物與網頁製品。',
    sourceAll: '全部來源',
    sourceG3: 'AI 交付物',
    sourceMagpie: '網頁製品',
    kindAll: '全部類型',
    kindHtmlReport: 'HTML 報告',
    kindSlides: '簡報',
    kindSheet: '試算表',
    kindDoc: '文件',
    kindVideoRef: '影片引用',
    kindWeb: '網頁製品',
    statusAll: '全部狀態',
    statusPinned: '已置頂',
    statusArchived: '已封存',
    statusDraft: '草稿',
    statusFinal: '定稿',
    statusActive: '正常',
    filterFolder: '全部資料夾',
    searchPlaceholder: '搜尋標題或描述',
    sortUpdatedDesc: '最近更新',
    sortCreatedDesc: '最近建立',
    sortCreatedAsc: '最早建立',
    sortTitleAsc: '依標題',
    loading: '載入中…',
    empty: '暫無產物',
    loadFailed: '載入失敗',
    retry: '重試',
    refresh: '重新整理',
    loadMore: '載入更多',
    countSummary: '已載入 {loaded} / {total}',
    open: '開啟',
    preview: '預覽',
    download: '下載',
    viewSession: '查看工作階段',
    share: '分享',
    copyShareLink: '複製分享連結',
    unshare: '取消分享',
    rename: '重新命名',
    moveFolder: '移至資料夾',
    pin: '置頂',
    unpin: '取消置頂',
    archive: '封存',
    unarchive: '取消封存',
    duplicate: '複製製品',
    clearStorage: '清理儲存',
    clearStorageHint: '清除資料庫文件或上傳資產後無法復原，請確認後再繼續。',
    newArtifact: '新建製品',
    importArtifact: '匯入分享',
    typesGuide: '使用指南',
    nameLabel: '標題',
    folderLabel: '資料夾',
    save: '儲存',
    cancel: '取消',
    confirm: '確認',
    close: '關閉',
    copied: '已複製',
    actionFailed: '操作失敗',
    updatedToast: '已更新',
    duplicatedToast: '已複製製品',
    createdToast: '已建立製品',
    importedToast: '已匯入分享製品',
    clearedToast: '已清理',
    shareUrlLabel: '分享連結',
    typeLabel: '類型',
    createTitle: '新建網頁製品',
    createDesc: '選擇範本並填寫標題，建立後可在同一頁管理。',
    importTitle: '匯入分享製品',
    importDesc: '貼上分享連結，可附帶邀請碼（如有）。',
    urlLabel: '分享連結',
    inviteLabel: '邀請碼（可選）',
    guideTitle: '網頁製品使用指南',
    moveTitle: '移至資料夾',
    renameTitle: '重新命名製品',
    clearTitle: '清理儲存',
    clearDb: '清理資料庫文件',
    clearAssets: '清理上傳資產',
    confirmClear: '確認清理',
    manageLink: '治理後台',
    storageLabel: '佔用',
    versionLabel: '版本',
    updatedLabel: '更新',
    actionsLabel: '操作',
    filterLabel: '篩選',
    ownerFilterPlaceholder: '依歸屬使用者 ID 篩選',
    ownerSystem: '系統無主',
    currentOwner: '目前歸屬：{owner}',
    ownerBadge: '歸屬 {owner}',
    ownerTransfer: '轉移歸屬',
    ownerDialogTitle: '轉移製品歸屬',
    ownerClose: '關閉歸屬對話框',
    ownerLabel: '歸屬使用者 ID',
    ownerPlaceholder: '填寫使用者 ID；留空或填 system 表示回收為系統無主',
    ownerHint: '轉移由管理員執行並寫入稽核記錄；一般使用者只能看到歸屬自己的製品。',
    ownerSaved: '已歸屬給 {owner}',
    ownerRecycled: '已回收為系統無主',
    ownerFailed: '轉移歸屬失敗',
    allFolders: '全部資料夾',
  },
  en: {
    title: 'Artifacts',
    desc: 'Manage AI deliverables and web artifacts in one place.',
    sourceAll: 'All sources',
    sourceG3: 'AI deliverables',
    sourceMagpie: 'Web artifacts',
    kindAll: 'All types',
    kindHtmlReport: 'HTML report',
    kindSlides: 'Slides',
    kindSheet: 'Spreadsheet',
    kindDoc: 'Document',
    kindVideoRef: 'Video reference',
    kindWeb: 'Web artifact',
    statusAll: 'All statuses',
    statusPinned: 'Pinned',
    statusArchived: 'Archived',
    statusDraft: 'Draft',
    statusFinal: 'Final',
    statusActive: 'Active',
    filterFolder: 'All folders',
    searchPlaceholder: 'Search title or description',
    sortUpdatedDesc: 'Recently updated',
    sortCreatedDesc: 'Recently created',
    sortCreatedAsc: 'Oldest created',
    sortTitleAsc: 'Title A-Z',
    loading: 'Loading…',
    empty: 'No artifacts yet',
    loadFailed: 'Failed to load',
    retry: 'Retry',
    refresh: 'Refresh',
    loadMore: 'Load more',
    countSummary: 'Loaded {loaded} / {total}',
    open: 'Open',
    preview: 'Preview',
    download: 'Download',
    viewSession: 'View session',
    share: 'Share',
    copyShareLink: 'Copy share link',
    unshare: 'Stop sharing',
    rename: 'Rename',
    moveFolder: 'Move to folder',
    pin: 'Pin',
    unpin: 'Unpin',
    archive: 'Archive',
    unarchive: 'Unarchive',
    duplicate: 'Duplicate',
    clearStorage: 'Clear storage',
    clearStorageHint:
      'Clearing database docs or uploaded assets cannot be undone. Confirm to continue.',
    newArtifact: 'New artifact',
    importArtifact: 'Import share',
    typesGuide: 'Guide',
    nameLabel: 'Title',
    folderLabel: 'Folder',
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    copied: 'Copied',
    actionFailed: 'Action failed',
    updatedToast: 'Updated',
    duplicatedToast: 'Artifact duplicated',
    createdToast: 'Artifact created',
    importedToast: 'Shared artifact imported',
    clearedToast: 'Cleared',
    shareUrlLabel: 'Share URL',
    typeLabel: 'Type',
    createTitle: 'New web artifact',
    createDesc: 'Pick a template and enter a title. It will show up on this page.',
    importTitle: 'Import shared artifact',
    importDesc: 'Paste a share link and optional invite code.',
    urlLabel: 'Share link',
    inviteLabel: 'Invite code (optional)',
    guideTitle: 'Web artifact guide',
    moveTitle: 'Move to folder',
    renameTitle: 'Rename artifact',
    clearTitle: 'Clear storage',
    clearDb: 'Clear database docs',
    clearAssets: 'Clear uploaded assets',
    confirmClear: 'Confirm clear',
    manageLink: 'Admin console',
    storageLabel: 'Storage',
    versionLabel: 'Version',
    updatedLabel: 'Updated',
    actionsLabel: 'Actions',
    filterLabel: 'Filters',
    ownerFilterPlaceholder: 'Filter by owner user ID',
    ownerSystem: 'System (unowned)',
    currentOwner: 'Current owner: {owner}',
    ownerBadge: 'Owner {owner}',
    ownerTransfer: 'Transfer ownership',
    ownerDialogTitle: 'Transfer artifact ownership',
    ownerClose: 'Close ownership dialog',
    ownerLabel: 'Owner user ID',
    ownerPlaceholder: 'Enter user ID; blank or system recycles to system-owned',
    ownerHint:
      'Transfers are admin-only and audit-logged. Regular users only see artifacts they own.',
    ownerSaved: 'Owned by {owner}',
    ownerRecycled: 'Recycled to system-owned',
    ownerFailed: 'Failed to transfer ownership',
    allFolders: 'All folders',
  },
  ja: {
    title: '成果物',
    desc: 'AI 成果物と Web 成果物をまとめて管理します。',
    sourceAll: 'すべてのソース',
    sourceG3: 'AI 成果物',
    sourceMagpie: 'Web 成果物',
    kindAll: 'すべての種類',
    kindHtmlReport: 'HTML レポート',
    kindSlides: 'スライド',
    kindSheet: 'スプレッドシート',
    kindDoc: 'ドキュメント',
    kindVideoRef: '動画参照',
    kindWeb: 'Web 成果物',
    statusAll: 'すべての状態',
    statusPinned: 'ピン留め',
    statusArchived: 'アーカイブ済み',
    statusDraft: '下書き',
    statusFinal: '確定',
    statusActive: '有効',
    filterFolder: 'すべてのフォルダー',
    searchPlaceholder: 'タイトルまたは説明を検索',
    sortUpdatedDesc: '更新が新しい順',
    sortCreatedDesc: '作成が新しい順',
    sortCreatedAsc: '作成が古い順',
    sortTitleAsc: 'タイトル順',
    loading: '読み込み中…',
    empty: '成果物はまだありません',
    loadFailed: '読み込みに失敗しました',
    retry: '再試行',
    refresh: '更新',
    loadMore: 'さらに読み込む',
    countSummary: '{total} 件中 {loaded} 件を表示',
    open: '開く',
    preview: 'プレビュー',
    download: 'ダウンロード',
    viewSession: 'セッションを表示',
    share: '共有',
    copyShareLink: '共有リンクをコピー',
    unshare: '共有を停止',
    rename: '名前を変更',
    moveFolder: 'フォルダーへ移動',
    pin: 'ピン留め',
    unpin: 'ピン留め解除',
    archive: 'アーカイブ',
    unarchive: 'アーカイブ解除',
    duplicate: '複製',
    clearStorage: 'ストレージを整理',
    clearStorageHint:
      'データベース文書やアップロード資産の削除は元に戻せません。確認してから続行してください。',
    newArtifact: '新規成果物',
    importArtifact: '共有をインポート',
    typesGuide: 'ガイド',
    nameLabel: 'タイトル',
    folderLabel: 'フォルダー',
    save: '保存',
    cancel: 'キャンセル',
    confirm: '確認',
    close: '閉じる',
    copied: 'コピーしました',
    actionFailed: '操作に失敗しました',
    updatedToast: '更新しました',
    duplicatedToast: '成果物を複製しました',
    createdToast: '成果物を作成しました',
    importedToast: '共有成果物をインポートしました',
    clearedToast: '整理しました',
    shareUrlLabel: '共有リンク',
    typeLabel: '種類',
    createTitle: 'Web 成果物を新規作成',
    createDesc: 'テンプレートを選びタイトルを入力すると、このページで管理できます。',
    importTitle: '共有成果物をインポート',
    importDesc: '共有リンクを貼り付け、必要なら招待コードを入力します。',
    urlLabel: '共有リンク',
    inviteLabel: '招待コード（任意）',
    guideTitle: 'Web 成果物ガイド',
    moveTitle: 'フォルダーへ移動',
    renameTitle: '成果物の名前を変更',
    clearTitle: 'ストレージを整理',
    clearDb: 'データベース文書を整理',
    clearAssets: 'アップロード資産を整理',
    confirmClear: '整理を実行',
    manageLink: '管理画面',
    storageLabel: '使用量',
    versionLabel: 'バージョン',
    updatedLabel: '更新',
    actionsLabel: '操作',
    filterLabel: '絞り込み',
    ownerFilterPlaceholder: '所有者ユーザー ID で絞り込み',
    ownerSystem: 'システム（所有者なし）',
    currentOwner: '現在の所有者：{owner}',
    ownerBadge: '所有者 {owner}',
    ownerTransfer: '所有権を移転',
    ownerDialogTitle: 'アーティファクトの所有権を移転',
    ownerClose: '所有権ダイアログを閉じる',
    ownerLabel: '所有者ユーザー ID',
    ownerPlaceholder: 'ユーザー ID を入力。空欄または system はシステム所有に戻します',
    ownerHint:
      '移転は管理者のみ実行でき、監査ログに記録されます。一般ユーザーは自分の所有物のみ表示できます。',
    ownerSaved: '{owner} の所有になりました',
    ownerRecycled: 'システム所有に戻しました',
    ownerFailed: '所有権の移転に失敗しました',
    allFolders: 'すべてのフォルダー',
  },
  ko: {
    title: '결과물',
    desc: 'AI 결과물과 웹 결과물을 한곳에서 관리합니다.',
    sourceAll: '모든 출처',
    sourceG3: 'AI 결과물',
    sourceMagpie: '웹 결과물',
    kindAll: '모든 유형',
    kindHtmlReport: 'HTML 보고서',
    kindSlides: '슬라이드',
    kindSheet: '스프레드시트',
    kindDoc: '문서',
    kindVideoRef: '비디오 참조',
    kindWeb: '웹 결과물',
    statusAll: '모든 상태',
    statusPinned: '고정됨',
    statusArchived: '보관됨',
    statusDraft: '초안',
    statusFinal: '최종',
    statusActive: '정상',
    filterFolder: '모든 폴더',
    searchPlaceholder: '제목 또는 설명 검색',
    sortUpdatedDesc: '최근 수정순',
    sortCreatedDesc: '최근 생성순',
    sortCreatedAsc: '오래된 생성순',
    sortTitleAsc: '제목순',
    loading: '불러오는 중…',
    empty: '결과물이 없습니다',
    loadFailed: '불러오지 못했습니다',
    retry: '다시 시도',
    refresh: '새로고침',
    loadMore: '더 불러오기',
    countSummary: '{total}개 중 {loaded}개 표시',
    open: '열기',
    preview: '미리보기',
    download: '다운로드',
    viewSession: '세션 보기',
    share: '공유',
    copyShareLink: '공유 링크 복사',
    unshare: '공유 해제',
    rename: '이름 변경',
    moveFolder: '폴더로 이동',
    pin: '고정',
    unpin: '고정 해제',
    archive: '보관',
    unarchive: '보관 해제',
    duplicate: '복제',
    clearStorage: '저장소 정리',
    clearStorageHint:
      '데이터베이스 문서나 업로드 자산을 지우면 되돌릴 수 없습니다. 확인 후 계속하세요.',
    newArtifact: '새 결과물',
    importArtifact: '공유 가져오기',
    typesGuide: '가이드',
    nameLabel: '제목',
    folderLabel: '폴더',
    save: '저장',
    cancel: '취소',
    confirm: '확인',
    close: '닫기',
    copied: '복사됨',
    actionFailed: '작업 실패',
    updatedToast: '업데이트됨',
    duplicatedToast: '결과물이 복제됨',
    createdToast: '결과물이 생성됨',
    importedToast: '공유 결과물을 가져왔습니다',
    clearedToast: '정리됨',
    shareUrlLabel: '공유 링크',
    typeLabel: '유형',
    createTitle: '새 웹 결과물',
    createDesc: '템플릿을 고르고 제목을 입력하면 이 페이지에서 관리할 수 있습니다.',
    importTitle: '공유 결과물 가져오기',
    importDesc: '공유 링크를 붙여넣고 필요하면 초대 코드를 입력하세요.',
    urlLabel: '공유 링크',
    inviteLabel: '초대 코드(선택)',
    guideTitle: '웹 결과물 가이드',
    moveTitle: '폴더로 이동',
    renameTitle: '결과물 이름 변경',
    clearTitle: '저장소 정리',
    clearDb: '데이터베이스 문서 정리',
    clearAssets: '업로드 자산 정리',
    confirmClear: '정리 확인',
    manageLink: '관리 콘솔',
    storageLabel: '사용량',
    versionLabel: '버전',
    updatedLabel: '수정',
    actionsLabel: '작업',
    filterLabel: '필터',
    ownerFilterPlaceholder: '소유자 사용자 ID로 필터',
    ownerSystem: '시스템(무소유)',
    currentOwner: '현재 소유자: {owner}',
    ownerBadge: '소유자 {owner}',
    ownerTransfer: '소유권 이전',
    ownerDialogTitle: '아티팩트 소유권 이전',
    ownerClose: '소유권 대화상자 닫기',
    ownerLabel: '소유자 사용자 ID',
    ownerPlaceholder: '사용자 ID 입력, 비우거나 system 입력 시 시스템 소유로 회수',
    ownerHint:
      '이전은 관리자만 실행하며 감사 로그에 기록됩니다. 일반 사용자는 자신의 아티팩트만 볼 수 있습니다.',
    ownerSaved: '{owner} 소유로 설정됨',
    ownerRecycled: '시스템 소유로 회수됨',
    ownerFailed: '소유권 이전 실패',
    allFolders: '모든 폴더',
  },
} as const

export type UnifiedArtifactCopyKey = keyof (typeof COPY)['zh-CN']

/** 归一化 locale（zh / zh-TW / en-US / ja-JP / ko-KR → 五语键）。 */
export function normalizeArtifactLocale(locale: string | undefined): UnifiedArtifactLocale {
  const raw = String(locale ?? '')
    .trim()
    .toLowerCase()
  if (raw.startsWith('zh-tw') || raw.startsWith('zh-hk') || raw.startsWith('zh-hant'))
    return 'zh-TW'
  if (raw.startsWith('en')) return 'en'
  if (raw.startsWith('ja')) return 'ja'
  if (raw.startsWith('ko')) return 'ko'
  return 'zh-CN'
}

/** 取统一五语文案，`{name}` 占位符按 values 替换；未知键回落中文。 */
export function unifiedArtifactText(
  locale: string | undefined,
  key: UnifiedArtifactCopyKey,
  values?: Record<string, string | number>,
): string {
  const lang = normalizeArtifactLocale(locale)
  const table = COPY[lang] as Record<string, string>
  let text = table[key] ?? (COPY['zh-CN'] as Record<string, string>)[key] ?? key
  if (values) {
    for (const [k, v] of Object.entries(values)) text = text.replaceAll(`{${k}}`, String(v))
  }
  return text
}

/** 统一类型/来源文案键。 */
export function unifiedKindLabelKey(kind: UnifiedArtifactKind): UnifiedArtifactCopyKey {
  switch (kind) {
    case 'html_report':
      return 'kindHtmlReport'
    case 'slides':
      return 'kindSlides'
    case 'sheet':
      return 'kindSheet'
    case 'doc':
      return 'kindDoc'
    case 'video_ref':
      return 'kindVideoRef'
    case 'web':
      return 'kindWeb'
  }
}

export function unifiedSourceLabelKey(source: UnifiedArtifactSource): UnifiedArtifactCopyKey {
  return source === 'g3' ? 'sourceG3' : 'sourceMagpie'
}

export function isUnifiedArtifactKind(value: string): value is UnifiedArtifactKind {
  return (UNIFIED_ARTIFACT_KINDS as readonly string[]).includes(value)
}

/** 兼容旧 G3 DeliverableKind 判定（供旧接口/旧数据分型复用）。 */
export function isDeliverableKind(value: string): value is DeliverableKind {
  return (
    value === 'html_report' ||
    value === 'slides' ||
    value === 'sheet' ||
    value === 'doc' ||
    value === 'video_ref'
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
