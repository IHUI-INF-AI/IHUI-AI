// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * SAG2 词法检索扩展名预设(唯一声明处)。
 *
 * 全局检索面板(Ctrl/Cmd+K)与 /sag2 工作台共用同一套分组;任何一处
 * 新增或调整预设只改这里,页面不得再抄第二份 EXT_PRESETS。
 */
export type SearchExtFilter = 'all' | 'text' | 'office'

export const SEARCH_EXT_PRESETS: Record<SearchExtFilter, string[] | undefined> = {
  all: undefined,
  text: ['.md', '.txt', '.rst', '.log'],
  office: ['.pdf', '.docx', '.xlsx', '.epub', '.html'],
}
