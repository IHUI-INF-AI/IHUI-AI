// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AI 总管附件文案（五语，RN 本地随包，2026-12-23）。
 *
 * 不写进共享 messages：并发会话正在占用多语 JSON，本文件独立承载附件专属键，
 * 按 `useI18n().locale` 取值；缺语言回落中文，保证界面不出现原始 key。
 */
import type { Locale } from '@ihui/i18n/types'

export type MasterAttachmentTextKey =
  | 'pick'
  | 'uploading'
  | 'failed'
  | 'retry'
  | 'remove'
  | 'maxFiles'
  | 'tooLarge'
  | 'unsupported'
  | 'uploadFailed'
  | 'imageUnreadable'
  | 'parseFailed'
  | 'readFailed'
  | 'failures'
  | 'disclaimer'

const DICT: Record<Locale, Record<MasterAttachmentTextKey, string>> = {
  'zh-CN': {
    pick: '添加附件',
    uploading: '上传中…',
    failed: '上传失败',
    retry: '重试',
    remove: '移除',
    maxFiles: '最多添加 {max} 个附件',
    tooLarge: '文件不能超过 {size}MB',
    unsupported: '不支持这种文件类型',
    uploadFailed: '附件上传失败，请重试',
    imageUnreadable: '图片暂时读不到内容,请用文字描述,或把图片放到工作区后告诉我路径',
    parseFailed: '没能读成正文',
    readFailed: '读取失败',
    failures: '有些附件没能读成正文:\n{failures}',
    disclaimer: '内容由AI生成，请核实重要信息',
  },
  'zh-TW': {
    pick: '新增附件',
    uploading: '上傳中…',
    failed: '上傳失敗',
    retry: '重試',
    remove: '移除',
    maxFiles: '最多新增 {max} 個附件',
    tooLarge: '檔案不能超過 {size}MB',
    unsupported: '不支援這種檔案類型',
    uploadFailed: '附件上傳失敗，請重試',
    imageUnreadable: '圖片暫時讀不到內容，請用文字描述，或把圖片放到工作區後告訴我路徑',
    parseFailed: '沒能讀成正文',
    readFailed: '讀取失敗',
    failures: '有些附件沒能讀成正文:\n{failures}',
    disclaimer: '內容由 AI 生成，請核實重要資訊',
  },
  en: {
    pick: 'Add attachment',
    uploading: 'Uploading…',
    failed: 'Upload failed',
    retry: 'Retry',
    remove: 'Remove',
    maxFiles: 'You can add up to {max} attachments',
    tooLarge: 'File cannot exceed {size}MB',
    unsupported: 'This file type is not supported',
    uploadFailed: 'Attachment upload failed. Please retry.',
    imageUnreadable: 'Images cannot be read right now. Describe it in text or place it in the workspace and share its path',
    parseFailed: 'Could not convert to text',
    readFailed: 'Could not read',
    failures: 'Some attachments could not be read as text:\n{failures}',
    disclaimer: 'AI-generated content. Please verify important information.',
  },
  ja: {
    pick: '添付を追加',
    uploading: 'アップロード中…',
    failed: 'アップロード失敗',
    retry: '再試行',
    remove: '削除',
    maxFiles: '添付は最大 {max} 個まで',
    tooLarge: 'ファイルは {size}MB 以下にしてください',
    unsupported: 'このファイル形式には対応していません',
    uploadFailed: '添付のアップロードに失敗しました。再試行してください',
    imageUnreadable: '画像の内容は現在読み取れません。文章で説明するか、ワークスペースに置いてパスを教えてください',
    parseFailed: '本文に変換できませんでした',
    readFailed: '読み取りに失敗しました',
    failures: '一部の添付を本文として読み取れませんでした:\n{failures}',
    disclaimer: 'AI が生成した内容です。重要な情報は確認してください。',
  },
  ko: {
    pick: '첨부 추가',
    uploading: '업로드 중…',
    failed: '업로드 실패',
    retry: '다시 시도',
    remove: '삭제',
    maxFiles: '첨부는 최대 {max}개까지',
    tooLarge: '파일은 {size}MB를 초과할 수 없습니다',
    unsupported: '지원하지 않는 파일 형식입니다',
    uploadFailed: '첨부 파일 업로드에 실패했습니다. 다시 시도해 주세요.',
    imageUnreadable: '이미지 내용을 지금 읽을 수 없습니다. 글로 설명하거나 작업 공간에 두고 경로를 알려 주세요',
    parseFailed: '본문으로 변환하지 못했습니다',
    readFailed: '읽기 실패',
    failures: '일부 첨부를 본문으로 읽지 못했습니다:\n{failures}',
    disclaimer: 'AI가 생성한 내용입니다. 중요한 정보는 확인해 주세요.',
  },
}

export function masterAttachmentText(
  locale: Locale,
  key: MasterAttachmentTextKey,
  params?: Record<string, string | number>,
): string {
  let text = DICT[locale]?.[key] ?? DICT['zh-CN'][key]
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.split(`{${name}}`).join(String(value))
    }
  }
  return text
}