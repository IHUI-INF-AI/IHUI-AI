// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface FormDialogOpenOptions<TForm = unknown> {
  setEditing?: (value: null) => void
  setForm?: (value: TForm) => void
  form?: TForm
  setErr?: (value: null) => void
  setOpen: (open: boolean) => void
}

/** 打开新建/编辑弹层：清空编辑对象与错误、写入初始表单并打开。 */
/** 构造打开新建弹层的处理器：复用同一组选项，保持点击时调用 openFormDialog。 */
export function makeOpenFormHandler<TForm = unknown>(
  options: FormDialogOpenOptions<TForm>,
): () => void {
  return () => openFormDialog(options)
}

export function openFormDialog<TForm = unknown>(options: FormDialogOpenOptions<TForm>): void {
  options.setEditing?.(null)
  if (options.setForm) options.setForm(options.form as TForm)
  options.setErr?.(null)
  options.setOpen(true)
}

export interface FormDialogEditOpenOptions<TItem, TForm> {
  item: TItem
  toForm: (item: TItem) => TForm
  setEditing: (value: TItem) => void
  setForm: (value: TForm) => void
  setErr?: (value: null) => void
  setOpen: (open: boolean) => void
}

/** 打开编辑弹层：写入当前编辑对象、转换并写入表单、清空错误并打开。 */
export function openEditFormDialog<TItem, TForm>(
  options: FormDialogEditOpenOptions<TItem, TForm>,
): void {
  options.setEditing(options.item)
  options.setForm(options.toForm(options.item))
  options.setErr?.(null)
  options.setOpen(true)
}

/** 构造打开编辑弹层的处理器：按当前条目转换表单并复用同一组选项。 */
export function makeOpenEditFormHandler<TItem, TForm>(
  options: Omit<FormDialogEditOpenOptions<TItem, TForm>, 'item'>,
): (item: TItem) => void {
  return (item) => openEditFormDialog({ ...options, item })
}

/** 构造关闭表单弹层处理器：保存中不关闭，否则收起并清空编辑对象与错误。 */
export function makeCloseFormHandler(options: FormDialogCloseOptions): () => void {
  return () => closeFormDialog(options)
}

export interface FormDialogCloseOptions {
  pending?: boolean
  setOpen: (open: boolean) => void
  setEditing?: (value: null) => void
  setErr?: (value: null) => void
}

/** 关闭表单弹层：保存中不关闭，否则收起弹层并清空编辑对象与错误。 */
export function closeFormDialog(options: FormDialogCloseOptions): void {
  if (options.pending) return
  options.setOpen(false)
  options.setEditing?.(null)
  options.setErr?.(null)
}

export interface FormSubmitOptions {
  event: { preventDefault: () => void }
  setErr?: (value: string | null) => void
  requiredValue?: string
  requiredMessage?: string
  /** 自定义校验：返回错误文本即拦截提交；返回 null 表示通过。 */
  validate?: () => string | null
  onSubmit: () => void
}

/** 生成必填表单提交处理器，把页面内重复的提交包装收敛到共享工厂。 */
export function createRequiredFormSubmit(
  options: Omit<FormSubmitOptions, 'event'>,
): (event: FormSubmitOptions['event']) => void {
  return (event) => submitRequiredForm({ ...options, event })
}

/** 提交表单：阻止默认提交、清空错误、校验必填文本，通过后触发保存。 */
export function submitRequiredForm(options: FormSubmitOptions): void {
  options.event.preventDefault()
  options.setErr?.(null)
  if (options.requiredValue !== undefined && !options.requiredValue.trim()) {
    options.setErr?.(options.requiredMessage ?? '')
    return
  }
  const validationError = options.validate?.()
  if (validationError) {
    options.setErr?.(validationError)
    return
  }
  options.onSubmit()
}

export interface DialogDeleteOptions {
  onDelete?: () => Promise<unknown> | void
  onOpenChange: (open: boolean) => void
  setDeleting: (deleting: boolean) => void
}

/** 构造弹层删除处理器(保留原 runDialogDelete 语义)。 */
export function makeDialogDeleteHandler(options: DialogDeleteOptions): () => Promise<void> {
  return () => runDialogDelete(options)
}

/** 弹层内删除：有删除能力时进入忙碌态，执行后关闭弹层，结束恢复空闲。 */
export async function runDialogDelete(options: DialogDeleteOptions): Promise<void> {
  if (!options.onDelete) return
  options.setDeleting(true)
  try {
    await options.onDelete()
    options.onOpenChange(false)
  } finally {
    options.setDeleting(false)
  }
}

export interface PendingCloseDialogOptions {
  pending?: boolean
  onClose: () => void
  setErr?: (value: null) => void
}

/** 构造关闭弹层处理器：保存中不关闭，否则收起并清空错误。 */
export function makeCloseDialogHandler(options: PendingCloseDialogOptions): () => void {
  return () => {
    if (options.pending) return
    options.onClose()
    options.setErr?.(null)
  }
}
