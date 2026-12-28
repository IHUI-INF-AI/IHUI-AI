// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mobile-rn AsyncStorage PersistTransport 适配器
 *
 * 用途:把 @react-native-async-storage/async-storage 包装为
 *       @ihui/shared/stores 定义的 PersistTransport 接口,
 *       供 createAuthStore 的 userTransport 参数使用。
 *
 * 设计要点:
 * - **不存 token**:token/refreshToken/expiresIn 仍由本端 tokenStore(SecureStore 优先,
 *   AsyncStorage fallback)管理,这里只负责 user 资料的非敏感持久化(登录态不入库,G-456)。
 *   遵循 web 端 2026-07-21 安全审计结论,token 一律不落 AsyncStorage。
 * - **零运行时开销**:createAsyncStorageTransport() 调用一次,
 *   后续 set/get 直接 await AsyncStorage,无中间序列化层。
 *   user 序列化由 zustand persist 中间件的 createJSONStorage 负责。
 * - **测试友好**:vitest/jsdom 环境可能没有原生 AsyncStorage,
 *   调用方需自行 mock `@react-native-async-storage/async-storage`。
 *   本文件不主动探测环境(避免动态 import 噪音),保持同步导出语义。
 *
 * 与 createAsyncTransport(shared/stores/transport)的关系:
 * - 本工厂 = createAsyncTransport(AsyncStorageAdapter) 的便捷封装,
 *   把 AsyncStorage 静态绑定为 adapter,各端使用更简洁。
 *
 * 接入示例(见 auth-store.ts 顶部):
 * ```ts
 * import { createAuthStore } from '@ihui/shared/stores'
 * import { createAsyncStorageTransport } from './storage-adapter'
 * import { tokenStore } from '../lib/token'
 *
 * const rnAuthStore = createAuthStore({
 *   tokenStore,
 *   userTransport: createAsyncStorageTransport(),
 * })
 * ```
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { PersistTransport } from '@ihui/shared/stores'

/**
 * 创建 AsyncStorage 持久化 transport
 *
 * @returns 符合 PersistTransport 契约的 transport 实例(异步 get/set/remove)
 *
 * @example
 * ```ts
 * const transport = createAsyncStorageTransport()
 * await transport.setItem('foo', 'bar')
 * const value = await transport.getItem('foo') // 'bar'
 * await transport.removeItem('foo')
 * ```
 */
/**
 * 在途写盘登记(2026-12-13 立,真机「切浅色重启又变深色」第一根因)。
 *
 * zustand persist 的 setItem 是**异步**的,而切主题收口要在同一拍里 `RNRestart.restart` ——
 * 进程常在这一笔 setItem 落盘前被杀,重启后 hydrate 读回旧档,用户视角就是
 * "选了浅色、重启仍是深色"(Redmi 2411DRN47C / Android 16 实测,1.32.5)。
 * 调用方 ThemeContext.persistThemeThenRestart 在重启前 await flushPersistWrites()。
 *
 * 只在 mobile-rn 侧登记,不改 @ihui/shared 的工厂:动共享层会波及 web/miniapp 的写盘时序。
 */
const inflightWrites = new Set<Promise<void>>()

/**
 * 登记一笔写盘，但**原样返回**调用方的 promise（2026-12-13 修正）。
 *
 * 早先写法是 `trackWrite(p.catch(() => undefined))`，把 reject 吞掉再返回 ——
 * 踩了 stores/storage-adapter.test.ts 钉的契约：setItem/removeItem 失败必须透传，
 * 否则写盘失败会被静默当成功。现在改成只登记一个"永不 reject 的副本"给 flush 等，
 * 真正的 promise 原封不动交回调用方。
 */
function trackWrite<T>(p: Promise<T>): Promise<T> {
  const settled = p.then(
    () => undefined,
    () => undefined,
  )
  inflightWrites.add(settled)
  void settled.then(() => inflightWrites.delete(settled))
  return p
}

export function createAsyncStorageTransport(): PersistTransport {
  return {
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => trackWrite(AsyncStorage.setItem(key, value)),
    removeItem: (key) => trackWrite(AsyncStorage.removeItem(key)),
  }
}

/**
 * 等所有已发起的持久化写入落地(封顶 timeoutMs,避免慢盘把重启拖成"点了没反应")。
 *
 * `settled=false` 表示超时仍有未落地的写:调用方仍应继续重启 ——
 * 卡住不动的代价比"下次冷启动回到旧档"更大,且超时这一笔已在失败面被记账。
 *
 * 注意**不能**直接 `await Promise.all(inflight)`:那一等就是等到全部落地,
 * 预算形同虚设(真机上就是"点了切主题,转半天没反应")。必须 race 一个计时器。
 */
async function waitInflightOnce(ms: number): Promise<boolean> {
  if (inflightWrites.size === 0) return true
  let timer: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms)
  })
  const landed = Promise.all(Array.from(inflightWrites)).then(
    () => true,
    () => true,
  )
  const ok = await Promise.race([landed, timeout])
  if (timer) clearTimeout(timer)
  return ok
}

export async function flushPersistWrites(
  timeoutMs = 2500,
): Promise<{ settled: boolean; remaining: number }> {
  const deadline = Date.now() + timeoutMs
  while (inflightWrites.size > 0) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    if (!(await waitInflightOnce(remaining))) break
  }
  return { settled: inflightWrites.size === 0, remaining: inflightWrites.size }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
