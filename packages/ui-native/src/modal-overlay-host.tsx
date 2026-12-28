// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 同窗口弹层宿主（2026-12-14，玻璃三面统一的第三步）。
 *
 * 为什么需要它：RN 的 `<Modal>` 在安卓上是**独立原生窗口**，玻璃取样模块
 * （expo-android-glass-view / AGSL）读的是「本窗口背后的像素缓冲」，跨窗口取不到 ⇒
 * 弹层永远只能染色 + 受光边，做不出顶栏/底栏那种折射。把弹层改成挂在根视图里的
 * 绝对层（同窗口覆盖层），取样才有源。
 *
 * 设计：一个进程内的小栈（push / update / remove），宿主挂在 App 根、
 * `pointerEvents="box-none"`，只渲染栈里的弹层；弹层自己负责遮罩与内容，本层不接管
 * 留白/动画 ⇒ 对既有弹层是零视觉变化，只是换了承载窗口。
 *
 * 只给需要真取样的玻璃弹层开（AppModal 的 sameWindow 档）；其余仍走原生 Modal ——
 * 把上百处弹层一次搬进同窗口，键盘避让/返回键/层级都要重验，风险远大于收益。
 * 安卓物理返回键由宿主接：只要栈非空就拦下并关掉栈顶（不让它退掉下面的页面）。
 */
import { useEffect, useState, type ReactNode } from 'react'
import { View, type ViewStyle } from './rn'

type Entry = { key: number; node: ReactNode; onClose: () => void }

let seq = 1
const stack: Entry[] = []
const listeners = new Set<(list: Entry[]) => void>()

function emit() {
  const snapshot = stack.slice()
  listeners.forEach((fn) => fn(snapshot))
}

/** 把一层弹层推进栈，返回句柄；同一句柄用 update 换内容（props 变了不必重挂） */
export function pushSameWindowModal(node: ReactNode, onClose: () => void): number {
  const key = seq++
  stack.push({ key, node, onClose })
  emit()
  return key
}

export function updateSameWindowModal(key: number, node: ReactNode) {
  const hit = stack.find((e) => e.key === key)
  if (!hit) return
  hit.node = node
  emit()
}

export function removeSameWindowModal(key: number) {
  const at = stack.findIndex((e) => e.key === key)
  if (at < 0) return
  stack.splice(at, 1)
  emit()
}

/** 栈里还有几层：给 App 根的返回键钩子判「要不要拦」 */
export function sameWindowModalCount(): number {
  return stack.length
}

/** 关掉栈顶一层；返回是否真的关了一层 */
export function closeTopSameWindowModal(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.onClose()
  return true
}

const OVERLAY: ViewStyle = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }

/** 挂在 App 根视图的最后一位；同窗口弹层都渲染在这里，天然压在导航树之上 */
export function SameWindowModalHost() {
  const [list, setList] = useState<Entry[]>(() => stack.slice())
  useEffect(() => {
    listeners.add(setList)
    setList(stack.slice())
    return () => {
      listeners.delete(setList)
    }
  }, [])
  if (list.length === 0) return null
  // 1001:必须高于 GlobalFloatBox 的 zIndex 1000,否则同窗弹层会被右下浮窗箭头压住并抢触摸
  return (
    <View pointerEvents="box-none" style={[OVERLAY, { zIndex: 1001 }]}>
      {list.map((e) => (
        <View key={e.key} pointerEvents="auto" style={OVERLAY}>
          {e.node}
        </View>
      ))}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
