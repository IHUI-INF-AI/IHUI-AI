// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 本机捕获子系统:Trae / Qoder / WorkBuddy / MiniMax 的扫描、勾选、入库与
// WorkBuddy 网页登录闭环。状态、IPC 与副作用全部内聚,签到页只消费返回值。

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { createCheckinAccount } from '@ihui/api-client'
import { useTauriIpcReady } from '@/hooks/use-desktop'
import {
  checkinCaptureJwts,
  checkinCaptureQoder,
  checkinCaptureWorkbuddy,
  checkinCaptureMinimax,
  openExternalUrl,
  openEmbeddedBrowser,
  closeEmbeddedBrowser,
  WB_WEB_LOGIN_URL,
  checkinWorkbuddyWebLoginProbe,
  checkinWorkbuddyWebLoginProbeCookie,
  checkinWorkbuddyWebImport,
  checkinDetectTraeDir,
  type CapturedQoderSession,
  type CapturedTraeAccount,
  type CapturedWorkbuddySession,
  type WorkbuddyWebImportFailure,
  type WorkbuddyWebImportResult,
} from '@/lib/tauri-bridge'
import {
  minimaxDeviceMap,
  qoderDeviceMap,
  qoderKey,
  traeDeviceMap,
  wbDeviceMap,
  wbKey,
} from './checkin-capture-maps'

interface UseCheckinCaptureOptions {
  ready: boolean
  allow: boolean
  groupFilter: string
  loadAll: () => Promise<void>
  setBatchNotice: (message: string | null) => void
  setActionError: (message: string | null) => void
}

export function useCheckinCapture({
  ready,
  allow,
  groupFilter,
  loadAll,
  setBatchNotice,
  setActionError,
}: UseCheckinCaptureOptions) {
  const t = useTranslations('checkinAssistant')

  // 本机捕获(桌面端专属,WP-C):useTauriIpcReady 抗 IPC 异步注入竞态 + 免水合不一致
  const desktop = useTauriIpcReady()
  const [captureOpen, setCaptureOpen] = React.useState(false)
  const [capturing, setCapturing] = React.useState(false)
  const [captured, setCaptured] = React.useState<CapturedTraeAccount[]>([])
  const [capturedSelected, setCapturedSelected] = React.useState<Set<string>>(new Set())
  const [captureError, setCaptureError] = React.useState<string | null>(null)
  const [importing, setImporting] = React.useState(false)
  const [traeDir, setTraeDir] = React.useState<string | null>(null)

  // Qoder 本机捕获(2026-10-10 平台化):复用 capturing/importing/captureError,
  // 对话框与 TRAE 捕获互斥(同一时间只开一个)
  const [qoderCaptureOpen, setQoderCaptureOpen] = React.useState(false)
  const [qoderCaptured, setQoderCaptured] = React.useState<CapturedQoderSession[]>([])
  const [qoderCapturedSelected, setQoderCapturedSelected] = React.useState<Set<string>>(new Set())

  // WorkBuddy 本机捕获(2026-10-12 第三平台):复用 capturing/importing/captureError。
  // 5.8+ 登录态加密 ⇒ encrypted 行 token 为空,wbTokenDrafts 保存每行的手动粘贴值。
  const [wbCaptureOpen, setWbCaptureOpen] = React.useState(false)
  const [wbCaptured, setWbCaptured] = React.useState<CapturedWorkbuddySession[]>([])
  const [wbCapturedSelected, setWbCapturedSelected] = React.useState<Set<string>>(new Set())
  const [wbTokenDrafts, setWbTokenDrafts] = React.useState<Record<string, string>>({})

  // WorkBuddy 网页登录(2026-10-18 自动闭环版,李总口径「登录后要自动获取授权与
  // 信息并跳回我们程序」):默认浏览器登录后应用读不到它的 cookie jar(浏览器安全
  // 隔离),流程只能停在「用户手动粘 Cookie」,既拿不到账号信息也回不来 —— 那是
  // 2026-10-17 旧版的形态。本版主入口改走**项目内嵌浏览器**(WebView2 cookie jar
  // 归我们):开登录页 → 主窗轮询 probe(有 IPC,2.5s 同拍)→ 服务端
  // /console/accounts 验登录态取 uid/昵称 → 自动关登录窗 + 入库(记录好账号)
  // → 回到签到页。默认浏览器那条路保留下级入口(需手动粘 Cookie,粘贴时同样先
  // 探测账号再入库,账号信息不缺位)。
  // 嵌入模式(签到页跑在内嵌浏览器内容页里)不受影响:无 IPC,仍走哨兵导航 +
  // Rust 看护 cookie jar 自动回填(startWbWebLoginEmbed),自动导入能力保留。
  const [wbWebLoginState, setWbWebLoginState] = React.useState<
    'idle' | 'waiting' | 'importing' | 'done' | 'closed'
  >('idle')
  const [wbWebLoginMsg, setWbWebLoginMsg] = React.useState('')
  /** 用户粘贴的登录 Cookie(waiting 态展示输入框) */
  const [wbPasteDraft, setWbPasteDraft] = React.useState('')

  // 取消网页登录(改主意时的出口):清空粘贴草稿 + 复位状态 + 关掉可能开着的
  // 内嵌登录窗(主窗模式;嵌入页无 IPC,close 静默失败不影响复位)。
  const cancelWbWebLogin = React.useCallback(() => {
    setWbPasteDraft('')
    setWbWebLoginState('closed')
    setWbWebLoginMsg(t('captureWbWebCancelled'))
    void closeEmbeddedBrowser()
  }, [t])

  // 内嵌浏览器内容页检测(2026-10-17):内嵌浏览器的工具条注入脚本(BAR_JS)只
  // 注入内容 webview,它定义的 window.__ihuiNav 是「本页跑在内嵌浏览器里」的
  // 权威判据 —— 主窗/普通浏览器都没有它。不能用 desktop 区分:Tauri 会给内容
  // webview 注入 __TAURI_INTERNALS__(只是 capability 未放行,invoke 全被拒),
  // useTauriIpcReady 在嵌入页里可能仍为 true。注入脚本是 document-start 执行,
  // 早于本组件水合,effect 里判一次即为终值。
  const [embedBrowser, setEmbedBrowser] = React.useState(false)
  React.useEffect(() => {
    if (typeof (window as unknown as { __ihuiNav?: unknown }).__ihuiNav === 'function') {
      setEmbedBrowser(true)
    }
  }, [])


  // ================== 本机捕获(桌面端专属,WP-C) ==================

  const openCapture = async () => {
    setCaptureOpen(true)
    setCaptureError(null)
    setCaptured([])
    setCapturedSelected(new Set())
    try {
      setTraeDir(await checkinDetectTraeDir())
    } catch (e) {
      setCaptureError(toUserFriendlyMessage(e))
    }
  }

  const runCapture = async () => {
    setCapturing(true)
    setCaptureError(null)
    try {
      const found = await checkinCaptureJwts()
      setCaptured(found)
      // 2026-10-15:Trae 新版 Cloud-IDE-JWT 不再落盘,本机捕获可能只回收 opaque uid
      // (jwt 空,source 带「需网页登录换发」注记)。服务端录入要求 jwt 可解析,
      // 空 jwt 账号只展示不可导入 ⇒ 仅预选带 jwt 的账号。
      setCapturedSelected(new Set(found.filter((a) => a.jwt).map((a) => a.user_id)))
      if (found.length === 0) setCaptureError(t('captureEmpty'))
      else if (found.every((a) => !a.jwt)) setCaptureError(t('captureOpaqueOnly'))
    } catch (e) {
      setCaptureError(toUserFriendlyMessage(e))
    } finally {
      setCapturing(false)
    }
  }

  // 逐个入库:勾选账号同步为服务端账号;group 沿用当前筛选(非 all 时)
  const importCaptured = async () => {
    const picked = captured.filter((a) => capturedSelected.has(a.user_id))
    if (picked.length === 0) return
    setImporting(true)
    setCaptureError(null)
    let okCount = 0
    const failures: string[] = []
    for (const item of picked) {
      try {
        await createCheckinAccount({
          name: item.nickname || item.user_id,
          jwt: item.jwt,
          // account 原始 profile 落库(含 phone/email/username):服务端按
          // 「手机>邮箱>账号>用户名」重取名用;无则空对象(tc 通道才有)
          device_map: traeDeviceMap(item),
          group: groupFilter !== 'all' ? groupFilter : '',
        })
        okCount += 1
      } catch (e) {
        failures.push(`${item.user_id}: ${toUserFriendlyMessage(e)}`)
      }
    }
    setImporting(false)
    if (failures.length > 0) {
      setCaptureError(failures.join('；'))
    } else {
      setCaptureOpen(false)
      setBatchNotice(t('captureImported', { count: okCount }))
      await loadAll()
    }
  }

  // ================== Qoder 本机捕获(桌面端专属,2026-10-10) ==================

  const openQoderCapture = () => {
    setQoderCaptureOpen(true)
    setCaptureError(null)
    setQoderCaptured([])
    setQoderCapturedSelected(new Set())
  }

  const runQoderCapture = async () => {
    setCapturing(true)
    setCaptureError(null)
    try {
      const found = await checkinCaptureQoder()
      setQoderCaptured(found)
      setQoderCapturedSelected(new Set(found.map(qoderKey)))
      if (found.length === 0) setCaptureError(t('captureQoderEmpty'))
    } catch (e) {
      setCaptureError(toUserFriendlyMessage(e))
    } finally {
      setCapturing(false)
    }
  }

  // 逐个入库:platform='qoder',jwt 字段=accessToken,refresh_token 进 device_map
  const importQoderCaptured = async () => {
    const picked = qoderCaptured.filter((s) => qoderCapturedSelected.has(qoderKey(s)))
    if (picked.length === 0) return
    setImporting(true)
    setCaptureError(null)
    let okCount = 0
    const failures: string[] = []
    for (const item of picked) {
      try {
        await createCheckinAccount({
          name: item.nickname || item.uid || item.app_dir,
          jwt: item.access_token,
          device_map: qoderDeviceMap(item),
          group: groupFilter !== 'all' ? groupFilter : '',
          platform: 'qoder',
        })
        okCount += 1
      } catch (e) {
        failures.push(`${item.uid || item.app_dir}: ${toUserFriendlyMessage(e)}`)
      }
    }
    setImporting(false)
    if (failures.length > 0) {
      setCaptureError(failures.join('；'))
    } else {
      setQoderCaptureOpen(false)
      setBatchNotice(t('captureImported', { count: okCount }))
      await loadAll()
    }
  }

  // ================== WorkBuddy 本机捕获(桌面端专属,2026-10-12) ==================

  // ================== MiniMax Code 本机捕获(2026-10-17 补齐下拉入口)==================
  // 与「添加账号」智能扫描(runSmartScan)同一条 IPC 通道、同一份 device_map 契约,只换入口。
  // 这里刻意**不开对话框**:第四平台的本机登录态是单账号单文件形态
  // (~/.minimax/auth/prod/<region>/<client>/auth.json + %APPDATA%\MiniMax\*.json 的
  // sharedUser),既没有多账号可选,也不需要勾选,点一下捕获即入库(傻瓜式零选择);
  // Qoder/WorkBuddy 那套「列表 + 勾选 + 导入」对它纯属多余一次点击。
  // 未登录不另兜文案:MiniMax 命令在捕获为空时直接抛 not_found(带中文原因),照原样上屏。
  // 直采没有对话框 ⇒ 失败必须落页面级出口(actionError/batchNotice),captureError 只在
  // 三个捕获对话框内渲染,用它等于静默吞掉失败原因。
  const runMinimaxCapture = async () => {
    setImporting(true)
    setActionError(null)
    setBatchNotice(null)
    try {
      const found = await checkinCaptureMinimax()
      const usable = found.filter((m) => m.access_token)
      if (usable.length === 0) {
        setActionError(t('captureMinimaxNoToken'))
        return
      }
      let okCount = 0
      const failures: string[] = []
      for (const item of usable) {
        try {
          await createCheckinAccount({
            name: item.nickname || item.uid || item.auth_file,
            jwt: item.access_token,
            device_map: minimaxDeviceMap(item),
            group: groupFilter !== 'all' ? groupFilter : '',
            platform: 'minimax',
          })
          okCount += 1
        } catch (e) {
          // 重复导入同名账号由服务端唯一约束 409 兜住(账号名已存在),这里逐条照实报
          failures.push(`${item.nickname || item.uid || item.auth_file}: ${toUserFriendlyMessage(e)}`)
        }
      }
      if (failures.length > 0) {
        setActionError(failures.join('；'))
      } else {
        setBatchNotice(t('captureImported', { count: okCount }))
      }
      await loadAll()
    } catch (e) {
      setActionError(toUserFriendlyMessage(e))
    } finally {
      setImporting(false)
    }
  }

  const openWbCapture = () => {
    setWbCaptureOpen(true)
    setCaptureError(null)
    setWbCaptured([])
    setWbCapturedSelected(new Set())
    setWbTokenDrafts({})
    setWbWebLoginState('idle')
    setWbWebLoginMsg('')
  }

  const runWbCapture = async () => {
    setCapturing(true)
    setCaptureError(null)
    try {
      const found = await checkinCaptureWorkbuddy()
      setWbCaptured(found)
      setWbCapturedSelected(new Set(found.map(wbKey)))
      // 加密行 token 为空,预填空草稿等用户粘贴
      const drafts: Record<string, string> = {}
      for (const s of found) if (s.encrypted) drafts[wbKey(s)] = ''
      setWbTokenDrafts(drafts)
      if (found.length === 0) setCaptureError(t('captureWbEmpty'))
    } catch (e) {
      setCaptureError(toUserFriendlyMessage(e))
    } finally {
      setCapturing(false)
    }
  }

  // 逐个入库:platform='workbuddy',jwt 字段=token(加密行取用户粘贴的草稿)
  const importWbCaptured = async () => {
    const picked = wbCaptured.filter((s) => wbCapturedSelected.has(wbKey(s)))
    if (picked.length === 0) return
    setImporting(true)
    setCaptureError(null)
    let okCount = 0
    const failures: string[] = []
    for (const item of picked) {
      const token = item.access_token || (wbTokenDrafts[wbKey(item)] || '').trim()
      if (!token) {
        failures.push(`${item.nickname || item.uid}: ${t('captureWbTokenRequired')}`)
        continue
      }
      try {
        await createCheckinAccount({
          name: item.nickname || item.uid || item.auth_file,
          jwt: token,
          device_map: wbDeviceMap(item),
          group: groupFilter !== 'all' ? groupFilter : '',
          platform: 'workbuddy',
        })
        okCount += 1
      } catch (e) {
        failures.push(`${item.nickname || item.uid || item.auth_file}: ${toUserFriendlyMessage(e)}`)
      }
    }
    setImporting(false)
    if (failures.length > 0) {
      setCaptureError(failures.join('；'))
    } else {
      setWbCaptureOpen(false)
      setBatchNotice(t('captureImported', { count: okCount }))
      await loadAll()
    }
  }

  // WorkBuddy 直投/粘贴导入共用收尾(2026-12-22 第 241 批 F-060 收口):
  // 凭据不再经 JS 流转 —— 内嵌窗路径由 Rust `checkin_workbuddy_web_import` 直读 jar
  // 直投并回摘要 `{imported, failed, cookie_checkin_ok}`;粘贴路径由本页用用户输入
  // 的 cookie 直接入库。两种路径统一在这里落状态/批注/刷新。
  const reportWbImport = async (
    imported: number,
    failures: string[],
    cookieCheckinOk?: boolean,
  ) => {
    if (failures.length > 0) {
      setWbWebLoginState('closed')
      setWbWebLoginMsg(
        imported > 0 ? `已导入 ${imported} 个；${failures.join('；')}` : failures.join('；'),
      )
      if (imported > 0) {
        setBatchNotice(t('captureWbWebDone', { count: imported }))
        await loadAll()
      }
      return false
    }
    setWbWebLoginState('done')
    setWbWebLoginMsg('')
    setBatchNotice(
      cookieCheckinOk === false
        ? `${t('captureWbWebDone', { count: imported })} ${t('captureWbWebCheckinUncertain')}`
        : t('captureWbWebDone', { count: imported }),
    )
    await loadAll()
    return true
  }

  // Rust 直投摘要落地(主窗轮询 / 嵌入模式 #wb_import= 共用)。
  const importWbSummary = async (summary: {
    imported: number
    failed: WorkbuddyWebImportFailure[]
    cookie_checkin_ok?: boolean
  }) => {
    setWbWebLoginState('importing')
    setWbWebLoginMsg(t('captureWbWebImporting'))
    return reportWbImport(
      summary.imported,
      summary.failed.map((f) => `${f.name}: ${f.message}`),
      summary.cookie_checkin_ok,
    )
  }

  // 粘贴 Cookie 路径:探测拿到账号列表后,用用户粘贴的 cookie 逐条入库。
  const importWbCookieAccounts = async (
    cookie: string,
    accounts: { uid: string; nickname: string }[],
    cookieCheckinOk?: boolean,
  ) => {
    setWbWebLoginState('importing')
    setWbWebLoginMsg(t('captureWbWebImporting'))
    const failures: string[] = []
    let okCount = 0
    for (const acc of accounts) {
      try {
        await createCheckinAccount({
          name: acc.nickname || acc.uid.slice(0, 8),
          jwt: cookie,
          device_map: { login_type: 'web', uid: acc.uid, nickname: acc.nickname },
          group: groupFilter !== 'all' ? groupFilter : '',
          platform: 'workbuddy',
        })
        okCount += 1
      } catch (e) {
        failures.push(`${acc.nickname || acc.uid}: ${toUserFriendlyMessage(e)}`)
      }
    }
    return reportWbImport(okCount, failures, cookieCheckinOk)
  }

  // WorkBuddy 网页登录(2026-10-18 自动闭环版,李总口径「登录后要自动获取授权与
  // 信息并跳回我们程序」):默认浏览器登录后应用读不到它的 cookie jar(浏览器安全
  // 隔离),流程只能停在「用户手动粘 Cookie」,既拿不到账号信息也回不来 —— 那是
  // 2026-10-17 旧版的形态。本版主入口改走**项目内嵌浏览器**(WebView2 cookie jar
  // 归我们):开登录页 → 主窗轮询 probe(有 IPC,2.5s 同拍)→ 服务端
  // /console/accounts 验登录态取 uid/昵称 → 自动关登录窗 + 入库(记录好账号)
  // → 回到签到页。默认浏览器那条路保留下级入口(需手动粘 Cookie,粘贴时同样先
  // 探测账号再入库,账号信息不缺位)。
  const startWbWebLogin = async () => {
    setCaptureError(null)
    setWbWebLoginState('waiting')
    setWbWebLoginMsg(t('captureWbWebWaiting'))
    const err = await openEmbeddedBrowser(WB_WEB_LOGIN_URL, 'WorkBuddy 网页登录')
    if (err) {
      setWbWebLoginState('closed')
      setWbWebLoginMsg(err)
    }
  }

  // 主窗内嵌浏览器登录看护(2026-10-18):waiting 态下轮询内嵌窗 cookie jar,
  // 登录成功即自动关窗 + 入库;用户关窗(no_window)即结束等待,不无限转圈。
  // 嵌入模式(签到页本身在内嵌浏览器里)没有 IPC,不走本 effect,由 Rust 看护 +
  // 哨兵导航那条链路闭环(见 embedded_browser.rs)。
  // importWbSummary / groupFilter 走 ref 取最新:它们是每次渲染的新闭包,直接进
  // 依赖会让 effect 随每次渲染重建、轮询 timer 反复清零(铁律:禁引用依赖进 effect)。
  const importWbSummaryRef = React.useRef(importWbSummary)
  const groupFilterRef = React.useRef(groupFilter)
  React.useEffect(() => {
    importWbSummaryRef.current = importWbSummary
    groupFilterRef.current = groupFilter
  })
  React.useEffect(() => {
    if (!desktop || embedBrowser || wbWebLoginState !== 'waiting') return
    let stopped = false
    const poll = async () => {
      if (stopped) return
      try {
        const probe = await checkinWorkbuddyWebLoginProbe()
        if (stopped) return
        if (probe.status === 'ok') {
          stopped = true
          // 2026-12-22 第 241 批(F-060 收口):先让 Rust 读 jar 直投(probe 只回账号,
          // 凭据不出 Rust),再关登录窗;顺序反了 jar 没了会直投失败。
          let result: WorkbuddyWebImportResult
          try {
            const group = groupFilterRef.current
            result = await checkinWorkbuddyWebImport(group !== 'all' ? group : '')
          } finally {
            await closeEmbeddedBrowser().catch(() => undefined)
          }
          if (result.status === 'ok') {
            const ok = await importWbSummaryRef.current({
              imported: result.imported,
              failed: result.failed,
              cookie_checkin_ok: result.cookie_checkin_ok,
            })
            if (ok) setWbCaptureOpen(false)
          } else {
            setWbWebLoginState('closed')
            setWbWebLoginMsg(
              result.status === 'not_logged_in' || result.status === 'error'
                ? result.message || t('captureWbWebPasteInvalid')
                : result.status === 'no_window'
                  ? t('captureWbWebCancelled')
                  : t('captureWbWebPasteInvalid'),
            )
          }
        } else if (probe.status === 'no_window') {
          stopped = true
          setWbWebLoginState('closed')
          setWbWebLoginMsg(t('captureWbWebCancelled'))
        }
      } catch {
        // 瞬态(窗口未建好/网络抖动):下一轮再试
      }
    }
    const timer = setInterval(() => void poll(), 2500)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [desktop, embedBrowser, wbWebLoginState, t])

  // 系统默认浏览器打开登录页(下级入口,2026-10-18):浏览器安全隔离 ⇒ 应用读不到
  // 它的 cookie,登录完成后由用户把 Cookie 粘贴进下方输入框导入(importWbPastedCookie)。
  const startWbWebLoginSystemBrowser = async () => {
    setCaptureError(null)
    setWbWebLoginMsg(t('captureWbWebWaiting'))
    const opened = await openExternalUrl(WB_WEB_LOGIN_URL)
    if (!opened) {
      setWbWebLoginState('closed')
      setWbWebLoginMsg(t('captureWbWebOpenFailed'))
      return
    }
    setWbWebLoginState('waiting')
  }

  // 粘贴 Cookie 导入(2026-10-18:默认浏览器下级入口的收尾一步,李总口径
  // 「记录好账号」):宽容清洗(去「Cookie:」前缀)后,先用该 Cookie 走服务端
  // /console/accounts 探测 uid/昵称 —— 探测得到 ⇒ 按账号逐条入库(name=昵称、
  // device_map 带 uid/nickname);探测不到账号(未登录/已过期)⇒ 如实拒绝入库,
  // 不落无名账号;IPC 不可用(非桌面/嵌入页)⇒ 回落单条入库并明说账号未记录。
  const importWbPastedCookie = async () => {
    const cookie = wbPasteDraft
      .trim()
      .replace(/^cookie\s*:\s*/i, '')
      .trim()
    if (!cookie) {
      setWbWebLoginMsg(t('captureWbWebPasteRequired'))
      return
    }
    setWbWebLoginState('importing')
    setWbWebLoginMsg(t('captureWbWebImporting'))
    if (desktop) {
      try {
        const probe = await checkinWorkbuddyWebLoginProbeCookie(cookie)
        if (probe.status === 'ok' && probe.accounts.length > 0) {
          // 2026-12-22 第 241 批(F-060 收口):probe 不再回传 cookie,这里用用户
          // 自己粘贴的 `cookie` 直接入库(与探测用同一串,先清洗过)。
          const ok = await importWbCookieAccounts(cookie, probe.accounts, probe.cookie_checkin_ok)
          if (ok) {
            setWbPasteDraft('')
            setWbCaptureOpen(false)
          }
          return
        }
        // 探测不到账号:Cookie 无效/过期/服务端结构变化,拒绝落无名账号
        setWbWebLoginState('closed')
        const reason =
          probe.status === 'not_logged_in' || probe.status === 'error' ? probe.message : ''
        setWbWebLoginMsg(
          reason ? `${t('captureWbWebPasteInvalid')}(${reason})` : t('captureWbWebPasteInvalid'),
        )
        return
      } catch {
        // IPC 异常:回落单条入库(账号信息缺位,明说)
      }
    }
    try {
      await createCheckinAccount({
        name: t('captureWbPasteName'),
        jwt: cookie,
        device_map: { login_type: 'web' },
        group: groupFilter !== 'all' ? groupFilter : '',
        platform: 'workbuddy',
      })
      setWbWebLoginState('done')
      setWbWebLoginMsg('')
      setWbPasteDraft('')
      setBatchNotice(`${t('captureWbWebDone', { count: 1 })} ${t('captureWbWebAccountMissing')}`)
      await loadAll()
      setWbCaptureOpen(false)
    } catch (e) {
      setWbWebLoginState('closed')
      setWbWebLoginMsg(toUserFriendlyMessage(e))
    }
  }

  // 嵌入模式启动(2026-10-17):签到页跑在内嵌浏览器内容 webview 里,没有 IPC,
  // 走哨兵导航把「浏览器登录 WorkBuddy」的意图带给 Rust —— 由 Rust 建登录页
  // 标签 + 轮询 cookie jar,登录成功后把登录标签导航回本页(#wb_import=<json>),
  // 由下方 hash 导入收尾。waiting 态不提供「取消」:取消命令也是 IPC(嵌入页调
  // 不动),且 Rust 看护已在跑、本地复位是假象(登录成功后结果照样送回来)。
  const startWbWebLoginEmbed = () => {
    setCaptureError(null)
    setWbWebLoginState('waiting')
    setWbWebLoginMsg(t('captureWbWebWaiting'))
    const nav = (
      window as unknown as {
        __ihuiNav?: (action: string, params?: string) => void
      }
    ).__ihuiNav
    // 2026-12-22 第 241 批:导入改 Rust 直投后分组要随哨兵带去,否则嵌入模式
    // 导入的账号会丢分组。
    const group = groupFilter !== 'all' ? groupFilter : ''
    if (group) nav?.('wb-checkin-login', `group=${encodeURIComponent(group)}`)
    else nav?.('wb-checkin-login')
  }

  // 嵌入模式等待超时:Rust 看护 6 分钟静默放弃且无法通知本页(无 IPC),
  // 页面等 6.5 分钟仍无下文就复位按钮态,避免永远卡在「等待登录」。
  React.useEffect(() => {
    if (!embedBrowser || wbWebLoginState !== 'waiting') return
    const timer = setTimeout(() => {
      setWbWebLoginState('closed')
      setWbWebLoginMsg(t('captureWbWebSlowHint'))
    }, 390_000)
    return () => clearTimeout(timer)
  }, [embedBrowser, wbWebLoginState, t])

  // 工具栏「网页登录」下拉的 WorkBuddy 项入口(2026-10-18 四平台收口):
  // 桌面主窗 = 开捕获对话框 + 唤起默认浏览器登录页;嵌入模式 = 走哨兵导航
  // (无 IPC),把流程归到一处,免得两个入口各写一份分支。
  const openWbWebLoginEntry = () => {
    if (embedBrowser) {
      startWbWebLoginEmbed()
      return
    }
    openWbCapture()
    void startWbWebLogin()
  }

  // 嵌入模式结果接收(2026-10-17):Rust 登录成功后把登录标签导航到
  // /checkin#wb_import=<percent-encoded JSON>(fragment 不发往服务端,纯页面内
  // 消费),这里解析后走共用导入体入库,再清 hash 防刷新重导。
  // ready/allow 门:导入走 Web 会话鉴权,压到登录态确定之后,别撞 bootstrap 空窗。
  React.useEffect(() => {
    if (!ready || !allow) return
    const importFromHash = async () => {
      const raw = window.location.hash
      if (!raw.startsWith('#wb_import=')) return
      const clearHash = () =>
        history.replaceState(null, '', window.location.pathname + window.location.search)
      let parsed: unknown
      try {
        parsed = JSON.parse(safeDecodeURIComponent(raw.slice('#wb_import='.length)))
      } catch {
        clearHash()
        return
      }
      // 先清 hash 再入库:导入中途再触发(importing 重渲染等)不会重复导入
      clearHash()
      // 2026-12-22 第 241 批(F-060 收口):Rust 直投后 hash 只带导入摘要
      // `{imported,failed,cookie_checkin_ok}`,不再包含 cookie/jwt。旧版载荷或
      // 伪造摘要一律丢弃。
      if (typeof parsed !== 'object' || parsed === null) return
      const obj = parsed as {
        imported?: unknown
        failed?: unknown
        cookie_checkin_ok?: unknown
      }
      if (typeof obj.imported !== 'number' || !Array.isArray(obj.failed)) return
      const failed = obj.failed.filter(
        (f): f is WorkbuddyWebImportFailure =>
          typeof f === 'object' &&
          f !== null &&
          typeof (f as { name?: unknown }).name === 'string' &&
          typeof (f as { message?: unknown }).message === 'string',
      )
      await importWbSummaryRef.current({
        imported: obj.imported,
        failed,
        cookie_checkin_ok:
          typeof obj.cookie_checkin_ok === 'boolean' ? obj.cookie_checkin_ok : undefined,
      })
    }
    void importFromHash()
    window.addEventListener('hashchange', importFromHash)
    return () => window.removeEventListener('hashchange', importFromHash)
    // importFromHash 闭包随渲染取最新的 importWbSummary(走 ref,禁引用依赖
    // 进 effect 数组:它是每次渲染的新闭包,会让本 effect 反复重建);hash 即清 ⇒
    // 重复执行空转,其余依赖从宽不致错。
  }, [ready, allow, t, groupFilter, loadAll])


  return {
    desktop,
    embedBrowser,
    captureOpen,
    setCaptureOpen,
    capturing,
    captured,
    capturedSelected,
    setCapturedSelected,
    captureError,
    importing,
    traeDir,
    qoderCaptureOpen,
    setQoderCaptureOpen,
    qoderCaptured,
    qoderCapturedSelected,
    setQoderCapturedSelected,
    wbCaptureOpen,
    setWbCaptureOpen,
    wbCaptured,
    wbCapturedSelected,
    setWbCapturedSelected,
    wbTokenDrafts,
    setWbTokenDrafts,
    wbWebLoginState,
    wbWebLoginMsg,
    wbPasteDraft,
    setWbPasteDraft,
    cancelWbWebLogin,
    startWbWebLogin,
    startWbWebLoginSystemBrowser,
    importWbPastedCookie,
    openCapture,
    runCapture,
    importCaptured,
    openQoderCapture,
    runQoderCapture,
    importQoderCaptured,
    runMinimaxCapture,
    openWbCapture,
    runWbCapture,
    importWbCaptured,
    openWbWebLoginEntry,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
