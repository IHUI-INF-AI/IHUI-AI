// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管开口示例的角色偏好（2027-01-01 Y1-Q3-03）。
 *
 * 角色存在本机 localStorage，同页多处示例（驾驶舱首屏 / 侧栏欢迎 / 智能体空态）
 * 靠同一个事件即时同步；未知值与读不到存储都回落到共享层默认角色开发者，
 * 不让坏值把开口示例弄成空白。角色文案与选项清单全部来自 @ihui/shared，
 * 不在这里再写一套角色枚举。
 */
import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  MASTER_STARTER_ROLE_LABEL_KEYS,
  MASTER_STARTER_ROLES,
  normalizeMasterStarterRole,
  type MasterStarterRole,
} from '@ihui/shared'
import { Button } from '@ihui/ui-react'

import { MASTER_FOCUS_RING } from './master-form-fields'

export const MASTER_STARTER_ROLE_STORAGE_KEY = 'master:starter-role'
export const MASTER_STARTER_ROLE_CHANGED_EVENT = 'master:starter-role-changed'

function readStoredRole(): MasterStarterRole {
  try {
    const stored = window.localStorage.getItem(MASTER_STARTER_ROLE_STORAGE_KEY)
    return normalizeMasterStarterRole(stored)
  } catch {
    return normalizeMasterStarterRole(null)
  }
}

export function useMasterStarterRole(): readonly [
  MasterStarterRole,
  (next: MasterStarterRole) => void,
] {
  const [role, setRole] = useState<MasterStarterRole>(() => normalizeMasterStarterRole(null))

  useEffect(() => {
    setRole(readStoredRole())
    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail
      setRole(normalizeMasterStarterRole(detail))
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key !== MASTER_STARTER_ROLE_STORAGE_KEY) return
      setRole(normalizeMasterStarterRole(event.newValue))
    }
    window.addEventListener(MASTER_STARTER_ROLE_CHANGED_EVENT, onCustom)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(MASTER_STARTER_ROLE_CHANGED_EVENT, onCustom)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const change = useCallback((next: MasterStarterRole) => {
    const normalized = normalizeMasterStarterRole(next)
    setRole(normalized)
    try {
      window.localStorage.setItem(MASTER_STARTER_ROLE_STORAGE_KEY, normalized)
    } catch {
      // 私密模式等场景写不了存储：本页照常按新角色渲染，不阻断点击。
    }
    window.dispatchEvent(
      new CustomEvent<MasterStarterRole>(MASTER_STARTER_ROLE_CHANGED_EVENT, {
        detail: normalized,
      }),
    )
  }, [])

  return [role, change] as const
}

export function MasterStarterRoleTabs({
  role,
  onChange,
  className = '',
}: {
  role: MasterStarterRole
  onChange: (next: MasterStarterRole) => void
  className?: string
}) {
  const t = useTranslations()
  return (
    <div
      role="group"
      aria-label={t('master.starters.roleAria')}
      data-testid="master-starter-roles"
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
    >
      <span className="text-size-caption text-master-ink-faint">
        {t('master.starters.roleLabel')}
      </span>
      <div className="inline-flex rounded-md bg-master-soft-2 p-0.5">
        {MASTER_STARTER_ROLES.map((option) => {
          const active = option === role
          return (
            <Button variant="ghost" size="auto" padX="2" padY="0.5"
              key={option}
              type="button"
              data-testid={`master-starter-role-${option}`}
              aria-pressed={active}
              onClick={() => onChange(option)}
              className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (`rounded-md text-size-caption transition ${MASTER_FOCUS_RING} ${ active ? 'bg-master-soft-3 text-master-ink' : 'text-master-ink-muted hover:text-master-ink' }`)}
            >
              {t(MASTER_STARTER_ROLE_LABEL_KEYS[option])}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
