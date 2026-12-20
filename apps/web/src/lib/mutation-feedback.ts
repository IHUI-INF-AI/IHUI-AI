export interface MutationSaveFeedbackOptions {
  invalidate: () => void
  close: () => void
  edited: boolean
  toast: { success: (message: string) => void }
  updatedText: string
  createdText: string
}

/** 保存成功后刷新列表、关闭弹层并提示更新或创建结果。 */
export function finishMutationSave(options: MutationSaveFeedbackOptions): void {
  options.invalidate()
  options.close()
  options.toast.success(options.edited ? options.updatedText : options.createdText)
}
