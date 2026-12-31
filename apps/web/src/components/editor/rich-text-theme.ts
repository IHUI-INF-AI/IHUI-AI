// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 富文本编辑器唯一视觉真源。
 *
 * 编辑器外壳、工具栏、正文排版、加载骨架全部只从这里取类名，调用方只选 variant，
 * 不允许在业务页面再写 `[&_.tiptap]` 或自作一套圆角/描边/背景。
 */

export type RichTextEditorVariant = 'form' | 'document' | 'embedded'

/** 工具栏/模式栏共用一条背景、内距与间距。 */
export const RICH_TEXT_TOOLBAR_CLASS = 'flex flex-wrap items-center gap-1.5 bg-muted-soft p-1.5'

/** 外壳：form 表单字段 / document 文档编辑 / embedded 嵌在输入壳内。 */
export const RICH_TEXT_FRAME_CLASS: Record<RichTextEditorVariant, string> = {
  form: 'rounded-md border border-line-container bg-transparent shadow-elevation-sm transition-colors focus-within:outline-solid focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-line-focus',
  document:
    'rounded-md border border-line-container bg-card shadow-elevation-sm transition-colors focus-within:outline-solid focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-line-focus',
  embedded: 'rounded-none border-0 bg-transparent',
}

/** 正文排版（图片、表格、代码等）：编辑区与预览区共用，保证所见即所得。 */
export const RICH_TEXT_PROSE_CLASS =
  "prose prose-sm max-w-none [&_img]:max-w-full [&_img]:rounded-md [&_.tableWrapper]:my-4 [&_.tableWrapper]:overflow-x-auto [&_table]:w-full [&_table]:border-collapse [&_table]:text-body [&_th]:border [&_th]:border-line-container [&_th]:bg-muted/60 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-line-container [&_td]:px-2 [&_td]:py-1 [&_.column-resize-handle]:pointer-events-none [&_.column-resize-handle]:absolute [&_.column-resize-handle]:bottom-2 [&_.column-resize-handle]:right-0 [&_.column-resize-handle]:top-2 [&_.column-resize-handle]:w-0.5 [&_.column-resize-handle]:bg-primary/40 [&_.selectedCell]:relative [&_.selectedCell]:after:absolute [&_.selectedCell]:after:inset-0 [&_.selectedCell]:after:bg-primary/15 [&_.selectedCell]:after:content-['']"

/** 正文区域：只描述尺寸与内距，排版统一由 RICH_TEXT_PROSE_CLASS 承担。 */
export const RICH_TEXT_BODY_CLASS: Record<RichTextEditorVariant, string> = {
  form: '[&_.tiptap]:min-h-[200px] [&_.tiptap]:p-3 [&_.tiptap]:text-sm [&_.tiptap]:leading-6 [&_.tiptap]:outline-none',
  document:
    '[&_.tiptap]:min-h-[480px] [&_.tiptap]:p-4 [&_.tiptap]:text-base [&_.tiptap]:leading-7 [&_.tiptap]:outline-none',
  embedded:
    '[&_.tiptap]:min-h-[240px] [&_.tiptap]:p-3 [&_.tiptap]:text-body [&_.tiptap]:leading-relaxed [&_.tiptap]:outline-none',
}

/** 加载骨架正文高度：与最终正文 min-height 对齐，避免加载完成跳动。 */
export const RICH_TEXT_SKELETON_BODY_CLASS: Record<RichTextEditorVariant, string> = {
  form: 'flex min-h-[200px] items-center justify-center px-3',
  document: 'flex min-h-[480px] items-center justify-center px-4',
  embedded: 'flex min-h-[240px] items-center justify-center px-3',
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
