// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { importChromeFromCdp, importCookiesManually, launchChromeForImport } from '@ihui/api-client'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import type { useToast } from '@/hooks/use-toast'

const TIMEOUT_MS = 5 * 60 * 1000
const TIMEOUT_SECONDS = 300
type ImportPhase = 'idle' | 'chrome-import' | 'success'

interface UseScanLoginImportsArgs {
  platform: string
  t: (key: string) => string
  toast: ReturnType<typeof useToast>
  startTimeRef: { current: number }
  setElapsedSeconds: React.Dispatch<React.SetStateAction<number>>
  setCountdownSeconds: React.Dispatch<React.SetStateAction<number>>
  setPhase: (phase: ImportPhase) => void
  setErrorMsg: (msg: string) => void
  failTask: (msg: string) => void
  onSuccess?: () => void
  cookiesInput: string
  importing: boolean
  setImporting: React.Dispatch<React.SetStateAction<boolean>>
  setImportError: React.Dispatch<React.SetStateAction<string>>
}

export function useScanLoginImports({
  platform,
  t,
  toast,
  startTimeRef,
  setElapsedSeconds,
  setCountdownSeconds,
  setPhase,
  setErrorMsg,
  failTask,
  onSuccess,
  cookiesInput,
  importing,
  setImporting,
  setImportError,
}: UseScanLoginImportsArgs) {
  /** 手动导入 cookies(2026-09-16):系统默认浏览器登录闭环的最后一步。 */
  async function handleImportCookies() {
    if (!cookiesInput.trim() || importing) return
    setImporting(true)
    setImportError('')
    try {
      const r = await importCookiesManually(platform, cookiesInput)
      if (!r.success) throw apiFailureToError(r, '导入失败')
      if (!r.data?.account_id) throw new Error('导入失败')
      setPhase('success')
      toast.success(`${t('accounts.importCookiesSuccess')} (${r.data.cookies_count} cookies)`)
      onSuccess?.()
    } catch (e) {
      setImportError(toUserFriendlyMessage(e))
    } finally {
      setImporting(false)
    }
  }

  // ===========================================================================
  // 「从我的 Chrome 导入」模式(2026-09-30 新增,chrome_import 消费端闭环)
  //
  // 与"手动粘贴"互补:后端用临时 profile 拉起一个带 CDP 调试端口的 Chrome/Edge
  // (规避 Chrome 136+ 默认 profile 禁 CDP 的限制),用户在**那个独立窗口**里正常
  // 登录,前端每 3s 轮询 import-chrome → 后端经 CDP 提 cookie/检测/自动入库,
  // 全程无需粘贴 Cookie。
  // ===========================================================================
  const [chromeLaunching, setChromeLaunching] = React.useState<boolean>(false)
  /** 本轮导入用的 CDP 端口与平台(handleChromeImport 成功时盖章,轮询闭包读 ref 不读 state) */
  const chromePortRef = React.useRef<number>(0)
  const chromePlatformRef = React.useRef<string>('')
  /** 轮询活动开关:返回/取消/成功/超时都要先翻 false,再清计时器,闭包自然停摆 */
  const chromeActiveRef = React.useRef<boolean>(false)
  const chromeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const chromeStartRef = React.useRef<number>(0)
  /** Chrome 导入模式的轮询间隔:登录动作发生在用户那边,3s 足够跟手且不压后端 */
  const CHROME_POLL_INTERVAL_MS = 3000

  function stopChromePolling() {
    if (chromeTimerRef.current) {
      clearTimeout(chromeTimerRef.current)
      chromeTimerRef.current = null
    }
  }

  async function handleChromeImport() {
    if (!platform || chromeLaunching) return
    setChromeLaunching(true)
    setErrorMsg('')
    try {
      const r = await launchChromeForImport(platform)
      if (!r.success) throw apiFailureToError(r, t('accounts.chromeImportFailed'))
      const d = r.data
      if (!d?.launched || !d.port) throw new Error(d?.error || t('accounts.chromeImportFailed'))
      chromePortRef.current = d.port
      chromePlatformRef.current = platform
      chromeStartRef.current = Date.now()
      startTimeRef.current = Date.now()
      setElapsedSeconds(0)
      setCountdownSeconds(TIMEOUT_SECONDS)
      setPhase('chrome-import')
      chromeActiveRef.current = true
      startChromePolling()
    } catch (e) {
      const msg = toUserFriendlyMessage(e)
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setChromeLaunching(false)
    }
  }

  function cancelChromeImport() {
    chromeActiveRef.current = false
    stopChromePolling()
    chromePortRef.current = 0
    setPhase('idle')
  }

  function startChromePolling() {
    stopChromePolling()
    const tick = async () => {
      chromeTimerRef.current = null
      if (!chromeActiveRef.current || !chromePortRef.current) return
      const plat = chromePlatformRef.current
      if (Date.now() - chromeStartRef.current > TIMEOUT_MS) {
        chromeActiveRef.current = false
        failTask(t('accounts.scanLoginTimeout'))
        return
      }
      try {
        const r = await importChromeFromCdp(chromePortRef.current, plat)
        if (!chromeActiveRef.current) return
        if (r.success && r.data?.detected) {
          chromeActiveRef.current = false
          setPhase('success')
          toast.success(
            `${t('accounts.scanLoginSuccess')}${r.data.cookies_count ? ` (${r.data.cookies_count})` : ''}`,
          )
          onSuccess?.()
          return
        }
        // detected=false(error=null 未登录 / error 非空 端口未就绪等)都继续轮询,
        // 由总超时兜底——用户登录动作耗时不可控,不该把一次探测失败当成失败。
        chromeTimerRef.current = setTimeout(() => void tick(), CHROME_POLL_INTERVAL_MS)
      } catch {
        // 网络层异常同样只重试,不提前终止(与扫码轮询口径一致)
        if (!chromeActiveRef.current) return
        chromeTimerRef.current = setTimeout(() => void tick(), CHROME_POLL_INTERVAL_MS)
      }
    }
    chromeTimerRef.current = setTimeout(() => void tick(), 0)
  }

  return {
    chromeLaunching,
    handleChromeImport,
    cancelChromeImport,
    stopChromePolling,
    chromeActiveRef,
    handleImportCookies,
  }
}