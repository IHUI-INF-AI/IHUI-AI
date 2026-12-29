import { fileExtOf } from '@ihui/shared/utils/file-ext'

export type ProjectFileKind =
  | 'all'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'bitable'
  | 'mindnote'
  | 'board'
  | 'pdf'
  | 'image'
  | 'media'
  | 'archive'
  | 'other'

export const PROJECT_FILE_KINDS: readonly ProjectFileKind[] = [
  'all',
  'document',
  'spreadsheet',
  'presentation',
  'bitable',
  'mindnote',
  'board',
  'pdf',
  'image',
  'media',
  'archive',
  'other',
]

export type ProjectFileSort = 'newest' | 'name' | 'size'

export interface ProjectFileFilterOptions {
  query?: string
  kind?: ProjectFileKind
  projectId?: string
  sort?: ProjectFileSort
}

export interface FilterableProjectFile {
  name: string
  projectId: string
  projectName: string
  size: number
  createdAt?: string
}

const KIND_EXTENSIONS: Record<Exclude<ProjectFileKind, 'all' | 'other'>, readonly string[]> = {
  document: ['doc', 'docx', 'odt', 'rtf', 'md', 'txt'],
  spreadsheet: ['xls', 'xlsx', 'ods', 'csv', 'tsv'],
  presentation: ['ppt', 'pptx', 'odp'],
  bitable: ['ibase'],
  mindnote: ['imind'],
  board: ['iboard'],
  pdf: ['pdf'],
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'heic', 'avif'],
  media: ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'mp4', 'mov', 'webm', 'mkv', 'avi', 'flv'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'],
}

export function projectFileKindOf(name: string): ProjectFileKind {
  const ext = fileExtOf(name)
  if (!ext) return 'other'
  for (const kind of Object.keys(KIND_EXTENSIONS) as Array<Exclude<ProjectFileKind, 'all' | 'other'>>) {
    if (KIND_EXTENSIONS[kind].includes(ext)) return kind
  }
  return 'other'
}

/** 项目文件搜索、类型/工作区筛选与排序；空筛选返回原顺序的副本，不修改入参。 */
export function filterProjectFiles<T extends FilterableProjectFile>(
  files: readonly T[],
  options: ProjectFileFilterOptions = {},
): T[] {
  const query = options.query?.trim().toLowerCase() ?? ''
  const kind = options.kind && options.kind !== 'all' ? options.kind : undefined
  const projectId = options.projectId && options.projectId !== 'all' ? options.projectId : undefined
  const filtered = files.filter((file) => {
    if (projectId && file.projectId !== projectId) return false
    if (kind && projectFileKindOf(file.name) !== kind) return false
    if (!query) return true
    return (
      file.name.toLowerCase().includes(query) ||
      file.projectName.toLowerCase().includes(query)
    )
  })
  const sort = options.sort ?? 'newest'
  if (sort === 'newest') {
    filtered.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  } else if (sort === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  } else {
    filtered.sort((a, b) => b.size - a.size || a.name.localeCompare(b.name, 'zh-CN'))
  }
  return filtered
}