// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Gamepad2 } from 'lucide-react'

interface RemoteGamePanelProps {
  padOn: boolean
  padInfo: string
  gameKeys: boolean
  onTogglePad: () => void
  onToggleGameKeys: () => void
  onClose: () => void
}

/** 游戏模式面板：手柄映射与游戏键位开关（对齐 UU 远程「游戏键位/手柄」）。 */
export function RemoteGamePanel({
  padOn,
  padInfo,
  gameKeys,
  onTogglePad,
  onToggleGameKeys,
  onClose,
}: RemoteGamePanelProps) {
  return (
    <div className="absolute bottom-3 left-3 z-40 w-64 rounded-lg border border-white/20 bg-black/85 p-3 text-label text-white/85 shadow-xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-medium text-white">
          <Gamepad2 className="h-4 w-4" />
          手柄与键位
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭手柄面板"
          className="rounded px-1 text-[10px] text-white/60 hover:bg-white/10 hover:text-white"
        >
          关闭
        </button>
      </div>
      <button
        type="button"
        onClick={onTogglePad}
        aria-pressed={padOn}
        className={
          'flex w-full items-center justify-between rounded-md border px-2 py-1.5 ' +
          (padOn
            ? 'border-transparent bg-cta text-cta-foreground'
            : 'border-white/25 text-white/85 hover:bg-white/10')
        }
      >
        <span>手柄映射</span>
        <span className="text-[10px]">{padOn ? '已开启' : '已关闭'}</span>
      </button>
      <div className="mt-1 min-h-4 text-[10px] text-white/60">
        {padInfo || '开启后按一下手柄任意键唤醒'}
      </div>
      <div className="mt-1 text-[10px] leading-5 text-white/55">
        左摇杆=光标 · A=左键 · B=右键 · X=中键 · LB/RB=滚轮 · Start=Esc · 十字键=方向键
      </div>
      <button
        type="button"
        onClick={onToggleGameKeys}
        aria-pressed={gameKeys}
        className={
          'mt-2 flex w-full items-center justify-between rounded-md border px-2 py-1.5 ' +
          (gameKeys
            ? 'border-transparent bg-cta text-cta-foreground'
            : 'border-white/25 text-white/85 hover:bg-white/10')
        }
      >
        <span>游戏键位</span>
        <span className="text-[10px]">{gameKeys ? 'WASD=方向键' : '已关闭'}</span>
      </button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
