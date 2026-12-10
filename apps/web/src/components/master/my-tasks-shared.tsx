// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」共享件桶：常量/类型/文案/格式/接口都在这里再导出，头像组件留在本文件（2026-12-10 O76 拆分，口径不变） */
'use client'

import { rnRadius } from '@ihui/design-tokens'
import { stringHash, AVATAR_ACCENTS } from './my-tasks-labels'

export * from './my-tasks-types'
export * from './my-tasks-labels'
export * from './my-tasks-format'
export * from './my-tasks-api'

/**
 * 小方系线性头像：同一名字稳定出同一个随机脸，不同 subagent 有不同天线/眼睛/嘴型。
 * 纯 SVG，不依赖外部图片；轮廓用品牌蓝，变化色只做少量点缀。
 */
export function SubAgentAvatar({
  name,
  seed,
  className = 'h-5 w-5',
}: {
  name?: string
  seed?: string
  className?: string
}) {
  const hash = stringHash(seed ?? name ?? 'agent')
  const accent = AVATAR_ACCENTS[hash % AVATAR_ACCENTS.length]
  const variant = hash % 4

  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      {/* 小方：圆角方头 + 细线轮廓 */}
      <rect
        x="7.5"
        y="10"
        width="17"
        height="14"
        rx={rnRadius.md}
        fill="#f8fbff"
        stroke={accent}
        strokeWidth="1.5"
      />
      <path d="M7.5 15h-2M24.5 15h2" stroke={accent} strokeWidth="1.2" opacity="0.7" />
      {variant === 0 && (
        <>
          <path d="M12 10V7" stroke={accent} strokeWidth="1.4" />
          <circle cx="12" cy="6.5" r="1.2" fill={accent} />
        </>
      )}
      {variant === 1 && (
        <>
          <path d="M20 10V7" stroke={accent} strokeWidth="1.4" />
          <circle cx="20" cy="6.5" r="1.2" fill={accent} />
        </>
      )}
      {variant === 2 && (
        <>
          <path d="M11 10V7.5M21 10V7.5" stroke={accent} strokeWidth="1.2" />
          <path d="M9.5 6.8h3M19.5 6.8h3" stroke={accent} strokeWidth="1.2" />
        </>
      )}
      {variant === 3 && <path d="M16 10V6.5" stroke={accent} strokeWidth="1.4" />}
      {variant === 1 ? (
        <>
          <path d="M11.5 16h2M18.5 16h2" stroke={accent} strokeWidth="1.5" />
          <path d="M12.5 19.5c1.5 1 5.5 1 7 0" stroke={accent} strokeWidth="1.2" />
        </>
      ) : (
        <>
          <circle cx="12.5" cy="16" r="1.5" fill={accent} opacity="0.9" />
          <circle cx="19.5" cy="16" r="1.5" fill={accent} opacity="0.9" />
          {variant === 2 ? (
            <path d="M12.2 16h7.6" stroke={accent} strokeWidth="1" opacity="0.7" />
          ) : (
            <path d="M12.5 20c1.7 1.3 5.3 1.3 7 0" stroke={accent} strokeWidth="1.2" />
          )}
        </>
      )}
    </svg>
  )
}
