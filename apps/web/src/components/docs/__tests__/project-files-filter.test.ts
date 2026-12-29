import { describe, expect, it } from 'vitest'
import { filterProjectFiles, projectFileKindOf } from '../project-files-filter'

const files = [
  {
    id: 'a',
    name: '周报.docx',
    projectId: 'p1',
    projectName: '办公验收',
    size: 9_500,
    createdAt: '2026-12-28T10:00:00Z',
  },
  {
    id: 'b',
    name: '预算表.xlsx',
    projectId: 'p1',
    projectName: '办公验收',
    size: 7_100,
    createdAt: '2026-12-27T10:00:00Z',
  },
  {
    id: 'c',
    name: '项目路演.pptx',
    projectId: 'p2',
    projectName: '演示工作区',
    size: 67_400,
    createdAt: '2026-12-28T11:00:00Z',
  },
  {
    id: 'd',
    name: '任务台账.ibase',
    projectId: 'p2',
    projectName: '演示工作区',
    size: 5_200,
    createdAt: '2026-12-26T10:00:00Z',
  },
  {
    id: 'e',
    name: '会议录音.mp4',
    projectId: 'p3',
    projectName: '归档区',
    size: 120_000,
    createdAt: '2026-12-25T10:00:00Z',
  },
]

describe('project-files-filter', () => {
  it('按扩展名识别项目文件类型', () => {
    expect(projectFileKindOf('周报.DOCX')).toBe('document')
    expect(projectFileKindOf('预算表.xlsx')).toBe('spreadsheet')
    expect(projectFileKindOf('项目路演.pptx')).toBe('presentation')
    expect(projectFileKindOf('任务台账.ibase')).toBe('bitable')
    expect(projectFileKindOf('合同.pdf')).toBe('pdf')
    expect(projectFileKindOf('截图.png')).toBe('image')
    expect(projectFileKindOf('会议录音.mp4')).toBe('media')
    expect(projectFileKindOf('资料包.7z')).toBe('archive')
    expect(projectFileKindOf('readme')).toBe('other')
    expect(projectFileKindOf('未知.xyz')).toBe('other')
  })

  it('按关键词、类型与工作区组合筛选并保持不修改原数组', () => {
    const original = files.map((file) => file.id)
    expect(filterProjectFiles(files, { query: '预算' }).map((file) => file.id)).toEqual(['b'])
    expect(filterProjectFiles(files, { query: '演示工作区' }).map((file) => file.id)).toEqual([
      'c',
      'd',
    ])
    expect(filterProjectFiles(files, { kind: 'bitable' }).map((file) => file.id)).toEqual(['d'])
    expect(
      filterProjectFiles(files, { projectId: 'p1', kind: 'spreadsheet' }).map((file) => file.id),
    ).toEqual(['b'])
    expect(
      filterProjectFiles(files, { query: '不存在', kind: 'all' }).length,
    ).toBe(0)
    expect(files.map((file) => file.id)).toEqual(original)
  })

  it('支持最新优先、名称与大小排序', () => {
    expect(filterProjectFiles(files, { sort: 'newest' }).map((file) => file.id)).toEqual([
      'c',
      'a',
      'b',
      'd',
      'e',
    ])
    expect(filterProjectFiles(files, { sort: 'size' }).map((file) => file.id)).toEqual([
      'e',
      'c',
      'a',
      'b',
      'd',
    ])
    const names = filterProjectFiles(files, { sort: 'name' }).map((file) => file.name)
    expect([...names].sort((a, b) => a.localeCompare(b, 'zh-CN'))).toEqual(names)
  })
})