// 平台特有:依赖 DOM/window,负责把 AI 的界面动作转成全局光标事件。

/** 全局 AI 光标事件名:由 ui-action-registry 等执行面派发,AiCursorOverlay 消费。 */
export const AI_CURSOR_EVENT = 'ihui:ai-cursor'

export interface AiCursorEventDetail {
  action: string
  label: string
  x: number
  y: number
  click: boolean
}

const ACTION_LABELS: Record<string, string> = {
  navigate: '正在打开页面',
  back: '正在返回',
  forward: '正在前进',
  reload: '正在刷新',
  home: '正在打开主页',
  new_tab: '正在打开标签页',
  switch_tab: '正在切换标签页',
  click: '正在点击',
  type: '正在输入',
  fill: '正在输入',
  hover: '正在定位目标',
  scroll: '正在滚动页面',
  press_key: '正在按键',
  select_option: '正在选择',
  drag: '正在拖动内容',
  upload_file: '正在上传文件',
  fill_form: '正在填写表单',
  wait_for_element: '正在等待元素',
  wait_for: '正在等待页面',
  screenshot: '正在查看页面',
  extract_dom: '正在读取页面',
  read: '正在读取页面',
  describe: '正在识别界面',
  submit: '正在提交表单',
  invoke: '正在执行操作',
  handoff: '等待你接手',
  confirm: '等待你确认',
  resume: '正在收回控制',
  session: '正在处理登录态',
}

/** 动作名 → 页面展示文案(全部业务中文,未登记动作回落“正在操作”)。 */
export function aiCursorLabel(action: string): string {
  return ACTION_LABELS[String(action || '').trim()] ?? '正在操作'
}

function elementCenter(target: Element | null | undefined): { x: number; y: number } | null {
  if (!target || typeof target.getBoundingClientRect !== 'function') return null
  const rect = target.getBoundingClientRect()
  if (!rect || !(rect.width > 0 && rect.height > 0)) return null
  return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }
}

export interface ShowAiCursorInput {
  action: string
  target?: Element | null
  x?: number
  y?: number
  label?: string
  click?: boolean
}

/**
 * 让全局 AI 光标移动到目标元素中心并执行一次点击/输入动画。
 * 坐标取目标元素真实包围盒;没有可见目标时回落到视口中心,保证任何界面动作都有可见反馈。
 */
export function showAiCursor(input: ShowAiCursorInput): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return
  const action = String(input.action || '').trim() || 'operate'
  let x = typeof input.x === 'number' && Number.isFinite(input.x) ? input.x : undefined
  let y = typeof input.y === 'number' && Number.isFinite(input.y) ? input.y : undefined
  if (x === undefined || y === undefined) {
    const center = elementCenter(input.target)
    if (center) {
      x = center.x
      y = center.y
    }
  }
  if (x === undefined || y === undefined) {
    const width = window.innerWidth || 1280
    const height = window.innerHeight || 800
    x = Math.round(width * 0.5)
    y = Math.round(height * 0.42)
  }
  const detail: AiCursorEventDetail = {
    action,
    label: input.label || aiCursorLabel(action),
    x,
    y,
    click: input.click === true,
  }
  try {
    window.dispatchEvent(new CustomEvent<AiCursorEventDetail>(AI_CURSOR_EVENT, { detail }))
  } catch {
    // 事件派发失败不能影响 AI 动作本身
  }
}
