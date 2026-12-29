/**
 * 上架草案预填：把变现面板生成的草案塞进上架页表单（sessionStorage，一次性）。
 * 本文件只保留 Web 的 sessionStorage 存取（只带这一份，不落盘，读完即清）并原样转出共享层函数。
 */
import {
  buildListingDraftPrefill,
  checkListingDraft as checkSharedListingDraft,
  type ListingDraftLike,
  type MonetizeDraftTranslate,
} from '@ihui/shared/master'

/** 检查清单；传根翻译器则按当前语言输出动态文案。 */
export function checkListingDraft(
  draft: ListingDraftLike,
  translate?: MonetizeDraftTranslate,
): ReturnType<typeof checkSharedListingDraft> {
  return checkSharedListingDraft(draft, translate)
}

export const LISTING_DRAFT_STORAGE_KEY = 'ihui.master.listing-draft-prefill'

/** 变现面板「去上架页」时写入本次会话（sessionStorage），只带这一份，不落盘。 */
export function saveListingDraftPrefill(
  draft: ListingDraftLike,
  translate?: MonetizeDraftTranslate,
): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(
      LISTING_DRAFT_STORAGE_KEY,
      JSON.stringify(buildListingDraftPrefill(draft, translate)),
    )
  } catch {
    // 浏览器不让存（隐私模式或配额满）就当没存：上架页仍可手填，不阻断主流程。
  }
}
