'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import type { OfficeCollabPeer } from '@/hooks/use-office-collab'

export interface OfficeCollabPresenceProps {
  active: boolean
  connected: boolean
  peers: OfficeCollabPeer[]
  /** 测试定位用前缀,默认 office-collab */
  testIdPrefix?: string
}

/**
 * 办公编辑器顶栏在线协作者头像条(2026-12-25 立)。
 * 表格 / Word / 演示文稿三个编辑面板共用同一份展示,不再各写一套。
 */
export function OfficeCollabPresence({
  active,
  connected,
  peers,
  testIdPrefix = 'office-collab',
}: OfficeCollabPresenceProps) {
  const t = useTranslations('officeCollab')
  if (!active || !connected || peers.length === 0) return null
  return (
    <div
      className="mr-1 flex items-center gap-1.5"
      data-testid={`${testIdPrefix}-presence`}
      data-collab-count={peers.length}
      title={t('connected')}
    >
      <div className="flex -space-x-1.5">
        {peers.slice(0, 5).map((peer) => (
          <span
            key={peer.peerId}
            data-testid={`${testIdPrefix}-peer`}
            title={peer.isSelf ? `${peer.name} · ${t('self')}` : peer.name}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-background text-[10px] font-semibold text-white"
            style={{ backgroundColor: peer.color }}
          >
            {Array.from(peer.name.trim())[0] ?? '协'}
          </span>
        ))}
        {peers.length > 5 ? (
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-background bg-muted px-1 text-[10px] font-semibold text-muted-foreground">
            +{peers.length - 5}
          </span>
        ) : null}
      </div>
      <span className="text-label text-muted-foreground">
        {t('online', { count: peers.length })}
      </span>
    </div>
  )
}
