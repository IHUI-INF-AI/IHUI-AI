// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * XUI-069:设备列表/分销订单列表并发请求,后到的旧响应覆盖新状态。
 * XUI-070:订阅下单/选图上传同 tick 连点会重复提交;卸载后仍 setState。
 * 本夹具用源码接线锁钉住每条链路都有「序号/ref 锁 + mounted 守卫」。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SCREENS = join(__dirname, '..')
const read = (name: string) => readFileSync(join(SCREENS, name), 'utf8')

// 2026-12-13 端内设备屏收成宿主壳,渲染与取数(含三条异步链路的序号守卫)全在共享屏
// @ihui/rn-app/features/devices/DevicesScreen ⇒ 判据跟着实现走,否则量到的是壳里根本不存在的三行。
const DEVICES = readFileSync(
  join(__dirname, '../../../../..', 'packages/app/src/features/devices/DevicesScreen.tsx'),
  'utf8',
)
const DIST = read('DistributionOrderListScreen.tsx')
const PURCHASE = read('PurchaseScreen.tsx')
const AIWORLD = read('AiWorldScreen.tsx')
const AIGC = read('AigcPublishScreen.tsx')

const count = (src: string, re: RegExp) => (src.match(re) ?? []).length

describe('XUI-069 请求竞态:过期响应必须丢弃', () => {
  it('DevicesScreen 三条异步链路(列表/委派会话/设备任务)都带序号守卫', () => {
    expect(count(DEVICES, /const seq = \(reqSeqRef\.current \+= 1\)/g)).toBe(3)
    expect(count(DEVICES, /if \(seq !== reqSeqRef\.current\) return/g)).toBe(6)
    expect(count(DEVICES, /if \(seq === reqSeqRef\.current\) set/g)).toBe(3)
  })

  it('DistributionOrderListScreen 翻页走 usePaginatedList(序号守卫在 hook 本体)', () => {
    // 2026-12-11 R23:本屏原来手写 reqSeqRef 做过期响应丢弃,现已收编到
    // @ihui/shared/hooks/use-paginated-list。断言从"本文件出现这三行"改成
    // "本屏确实用上那个带守卫的出口,且出口本体仍带守卫" —— 否则以后任何人重写这一屏
    // 都得把同样的三行抄回来,锁的是实现细节而不是防护本身。
    const HOOK = readFileSync(
      join(__dirname, '../../../../../packages/shared/src/hooks/use-paginated-list.ts'),
      'utf8',
    )
    expect(DIST).toContain("from '@ihui/shared/hooks/use-paginated-list'")
    expect(DIST).toContain('usePaginatedList<CommissionRecord>')
    expect(HOOK).toContain('const requestSeqRef = useRef(0)')
    expect(HOOK).toContain('const seq = ++requestSeqRef.current')
    // 成功分支与 catch 各一处:过期响应两条路都不许落地
    expect(count(HOOK, /if \(seq !== requestSeqRef\.current\) return/g)).toBe(2)
  })
})

describe('XUI-070 重复提交与卸载后回调', () => {
  it('PurchaseScreen 订阅下单用 ref 入口锁,finally 复位', () => {
    expect(PURCHASE).toContain('const subscribingRef = useRef(false)')
    expect(PURCHASE).toContain('if (subscribingRef.current) return')
    expect(PURCHASE).toContain('subscribingRef.current = true')
    expect(PURCHASE).toContain('subscribingRef.current = false')
  })

  it('AiWorldScreen 搜索结果按序号判新旧(守卫已下沉到 usePaginatedList)', () => {
    // 2026-12-11 R23:本屏原来手写 filterSeqRef 做过期响应丢弃,现已收编到
    // @ihui/shared/hooks/use-paginated-list。断言从"本文件出现那三行"改成
    // "本屏确实用上那个带守卫的出口,且出口本体仍带守卫" —— 锁的是防护本身,不是实现细节。
    const HOOK = readFileSync(
      join(__dirname, '../../../../../packages/shared/src/hooks/use-paginated-list.ts'),
      'utf8',
    )
    expect(AIWORLD).toContain("from '@ihui/shared/hooks/use-paginated-list'")
    expect(AIWORLD).toContain('usePaginatedList<AiWorldEntryDto>')
    // 搜索词必须先落到防抖后的 appliedSearch 再进 fetcher 身份,否则每敲一个字都打一次请求
    expect(AIWORLD).toContain('setAppliedSearch(search.trim())')
    expect(HOOK).toContain('const requestSeqRef = useRef(0)')
    expect(HOOK).toContain('const seq = ++requestSeqRef.current')
    expect(count(HOOK, /if \(seq !== requestSeqRef\.current\) return/g)).toBe(2)
  })

  it('AigcPublishScreen 选图用 ref 上锁,进度与收尾受 mountedRef 保护', () => {
    expect(AIGC).toContain('const uploadingRef = useRef(false)')
    expect(AIGC).toContain('const mountedRef = useRef(true)')
    expect(AIGC).toContain('if (uploadingRef.current) return')
    expect(AIGC).toContain('if (mountedRef.current) setUploadProgress(percent)')
    expect(AIGC).toContain('if (mountedRef.current) {')
    // 4 条复位 = 超限提前返回 + 用户取消 + 无 asset + finally;每条离开路径都复位,静态锁住数量即可
    expect(count(AIGC, /uploadingRef\.current = false/g)).toBe(4)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
