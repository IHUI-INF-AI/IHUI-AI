// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { ArrowLeft, ListChecks, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { MasterChatPanel } from '@/components/master/MasterChatPanel'

const SESSION_KEY = 'ihui.master.mobile.session'

export default function MobileMasterPage() {
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SESSION_KEY)
      if (saved) setSessionId(saved)
    } catch {
      // localStorage 被禁用时仍可使用新会话，不阻塞页面。
    }
    setReady(true)
  }, [])

  // 2026-12-04:放宽到 string | null —— 面板里的「新对话」要把会话清掉,
  // 只接受 string 的话那条路只能传空串,存进 localStorage 后下次打开又是一个假会话。
  const handleSessionIdChange = useCallback((next: string | null) => {
    setSessionId(next ?? undefined)
    try {
      if (next) window.localStorage.setItem(SESSION_KEY, next)
      else window.localStorage.removeItem(SESSION_KEY)
    } catch {
      // 存不下也不影响当前会话继续。
    }
  }, [])

  return (
    <div className="flex h-[100dvh] flex-col bg-[#f7f4ee]">
      <header className="flex shrink-0 items-center gap-2 border-b border-stroke-subtle bg-[#fbf9f4] px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link
          href="/"
          aria-label="返回首页"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4a443c] hover:bg-black/5"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold text-[#2b2721]">AI 总管</p>
          <p className="truncate text-size-caption text-[#8a8175]">派活、查任务、收交付物</p>
        </div>
        <Link
          href="/master/agents"
          aria-label="我的智能体"
          className="font-[weight:inherit] inline-flex h-9 items-center gap-1 rounded-md px-2 text-label text-[#4a443c] hover:bg-black/5"
        >
          <Users className="h-4 w-4" />
          智能体
        </Link>
        <Link
          href="/master/tasks"
          className="font-[weight:inherit] inline-flex h-9 items-center gap-1 rounded-md px-2 text-label text-[#4a443c] hover:bg-black/5"
        >
          <ListChecks className="h-4 w-4" />
          我的任务
        </Link>
      </header>
      <main className="min-h-0 flex-1">
        {ready ? (
          <MasterChatPanel initialSessionId={sessionId} onSessionIdChange={handleSessionIdChange} />
        ) : null}
      </main>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
