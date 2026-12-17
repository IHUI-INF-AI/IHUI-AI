// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 上架草案 → 上架页预填 + 上架前检查清单（2026-12-17，一人公司路线收尾）。
 *
 * 纯映射与检查清单已上收 `@ihui/shared/master`（Web 与 RN 共用同一份）；
 * 本文件只保留 Web 的 sessionStorage 存取（只带这一份，不落盘，读完即清）并原样转出共享层函数。
 */
import {
  buildListingDraftPrefill,
  type ListingDraftLike,
  type ListingDraftPrefill,
} from '@ihui/shared/master'

export {
  buildListingDraftPrefill,
  checkListingDraft,
  draftPriceRangeText,
  type DraftCheckItem,
  type ListingDraftLike,
  type ListingDraftPrefill,
} from '@ihui/shared/master'

export const LISTING_DRAFT_STORAGE_KEY = 'ihui.master.listing-draft-prefill'

/** 变现面板「去上架页」时写入本次会话（sessionStorage），只带这一份，不落盘。 */
export function saveListingDraftPrefill(draft: ListingDraftLike): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(
      LISTING_DRAFT_STORAGE_KEY,
      JSON.stringify(buildListingDraftPrefill(draft)),
    )
  } catch {
    // 浏览器不让存（隐私模式或配额满）就当没存：上架页仍可手填，不阻断主流程。
  }
}

/** 上架页读取预填；形状不对或名称为空就当没有，绝不把脏数据填进表单。 */
export function readListingDraftPrefill(): ListingDraftPrefill | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(LISTING_DRAFT_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const row = parsed as Record<string, unknown>
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    if (!name) return null
    const price = typeof row.price === 'string' && /^\d+(\.\d+)?$/.test(row.price) ? row.price : '0'
    return {
      name: name.slice(0, 100),
      description: typeof row.description === 'string' ? row.description.slice(0, 2000) : '',
      price,
      isFree: row.isFree === true,
      remark: typeof row.remark === 'string' ? row.remark.slice(0, 4000) : '',
      tags: Array.isArray(row.tags)
        ? row.tags.filter((tag): tag is string => typeof tag === 'string').slice(0, 6)
        : [],
    }
  } catch {
    return null
  }
}

/** 上架页读完立即清掉，避免下次新建时又被旧草案覆盖。 */
export function clearListingDraftPrefill(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(LISTING_DRAFT_STORAGE_KEY)
  } catch {
    // 清不掉不影响使用
  }
}
