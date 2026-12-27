// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useState } from 'react'
import type { ComponentType } from 'react'
import Image from 'next/image'
import {
  Award,
  BookOpen,
  GraduationCap,
  Newspaper,
  Users,
  Video,
} from 'lucide-react'
import { Flame } from '@/components/icons/lucide-safe'
import { toMediaImageUrl } from '@/lib/media-proxy'

export type CoverTheme =
  'course' | 'recommend' | 'hot' | 'live' | 'news' | 'community' | 'knowledge'

type CoverIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>

interface CoverThemeConfig {
  icon: CoverIcon
  palettes: readonly string[]
  glow: string
  monogram: string
}

const COVER_THEMES: Record<CoverTheme, CoverThemeConfig> = {
  course: {
    icon: GraduationCap,
    palettes: [
      'from-slate-950 via-sky-950 to-cyan-800',
      'from-slate-950 via-blue-950 to-indigo-800',
      'from-slate-950 via-teal-950 to-emerald-800',
    ],
    glow: 'bg-sky-400/25',
    monogram: 'text-sky-100',
  },
  recommend: {
    icon: Award,
    palettes: [
      'from-slate-950 via-indigo-950 to-violet-800',
      'from-slate-950 via-purple-950 to-fuchsia-900',
      'from-slate-950 via-blue-950 to-sky-800',
    ],
    glow: 'bg-violet-400/25',
    monogram: 'text-violet-100',
  },
  hot: {
    icon: Flame,
    palettes: [
      'from-slate-950 via-rose-950 to-orange-900',
      'from-slate-950 via-orange-950 to-amber-900',
      'from-slate-950 via-red-950 to-rose-900',
    ],
    glow: 'bg-orange-400/25',
    monogram: 'text-amber-100',
  },
  live: {
    icon: Video,
    palettes: [
      'from-slate-950 via-purple-950 to-rose-900',
      'from-slate-950 via-rose-950 to-pink-900',
      'from-slate-950 via-fuchsia-950 to-purple-900',
    ],
    glow: 'bg-rose-400/25',
    monogram: 'text-rose-100',
  },
  news: {
    icon: Newspaper,
    palettes: [
      'from-slate-950 via-slate-800 to-sky-900',
      'from-slate-950 via-cyan-950 to-blue-900',
      'from-slate-950 via-slate-800 to-indigo-900',
    ],
    glow: 'bg-cyan-300/20',
    monogram: 'text-cyan-100',
  },
  community: {
    icon: Users,
    palettes: [
      'from-slate-950 via-emerald-950 to-teal-900',
      'from-slate-950 via-teal-950 to-cyan-900',
      'from-slate-950 via-green-950 to-emerald-900',
    ],
    glow: 'bg-emerald-400/25',
    monogram: 'text-emerald-100',
  },
  knowledge: {
    icon: BookOpen,
    palettes: [
      'from-slate-950 via-slate-800 to-blue-900',
      'from-slate-950 via-indigo-950 to-slate-800',
      'from-slate-950 via-blue-950 to-cyan-900',
    ],
    glow: 'bg-sky-300/20',
    monogram: 'text-sky-100',
  },
}

function hashTitle(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

function monogramOf(title: string): string {
  const tokens = title.match(/[A-Za-z0-9]+/g) ?? []
  const acronym = tokens.find((token) => /^[A-Z0-9]{2,4}$/.test(token))
  if (acronym) return acronym
  if (tokens.length >= 2) {
    const initials = tokens
      .filter((token) => /^[A-Z]/.test(token))
      .slice(0, 2)
      .map((token) => token[0])
      .join('')
    if (initials.length === 2) return initials
  }
  const firstToken = tokens.find((token) => token.length >= 2)
  if (firstToken) return firstToken.slice(0, 3).toUpperCase()
  const compact = title.replace(/[\s·:：,，。.()（）\-—_[\]【】《》「」『』]/g, '')
  return compact.slice(0, 2) || 'AI'
}

function GeneratedCover({ title, theme }: { title: string; theme: CoverTheme }) {
  const config = COVER_THEMES[theme]
  const hash = hashTitle(title)
  const palette = config.palettes[hash % config.palettes.length]
  const Icon = config.icon
  return (
    <div
      className={`flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${palette}`}
    >
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
        aria-hidden="true"
      />
      <div
        className={`absolute -right-8 -top-10 h-28 w-28 rotate-12 rounded-2xl blur-2xl ${config.glow}`}
        aria-hidden="true"
      />
      <div
        className={`absolute -bottom-10 -left-8 h-24 w-24 -rotate-12 rounded-2xl blur-2xl ${config.glow}`}
        aria-hidden="true"
      />
      <div
        className="absolute -right-7 bottom-[-34px] h-24 w-24 rotate-12 rounded-2xl border border-line-inverse"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-10 right-12 h-16 w-16 -rotate-12 rounded-2xl border border-line-inverse"
        aria-hidden="true"
      />
      <span
        className={`pointer-events-none absolute bottom-1 right-2.5 select-none text-4xl font-black leading-none tracking-tight opacity-20 ${config.monogram}`}
        aria-hidden="true"
      >
        {monogramOf(title)}
      </span>
      <span className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-white shadow-elevation-sm backdrop-blur-sm">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </div>
  )
}

function CoverBadge({ badge, live }: { badge: string; live?: boolean }) {
  return (
    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-slate-950/55 px-1.5 py-0.5 text-label font-medium leading-none text-white backdrop-blur-sm">
      {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />}
      {badge}
    </span>
  )
}

function CoverImage({
  title,
  cover,
  theme,
  badge,
  live,
}: {
  title: string
  cover: string
  theme: CoverTheme
  badge?: string
  live?: boolean
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div className="relative aspect-video overflow-hidden rounded-md bg-slate-900">
      <GeneratedCover title={title} theme={theme} />
      {!failed && (
        <Image
          src={toMediaImageUrl(cover)}
          alt={title}
          fill
          unoptimized
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
          sizes="(max-width: 560px) 45vw, 160px"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      )}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent"
        aria-hidden="true"
      />
      {badge && <CoverBadge badge={badge} live={live} />}
    </div>
  )
}

export function ModuleCover({
  title,
  cover,
  theme = 'course',
  badge,
  live,
}: {
  title: string
  cover?: string
  theme?: CoverTheme
  badge?: string
  live?: boolean
}) {
  if (cover) {
    return (
      <CoverImage key={cover} title={title} cover={cover} theme={theme} badge={badge} live={live} />
    )
  }

  return (
    <div className="relative aspect-video overflow-hidden rounded-md bg-slate-900">
      <GeneratedCover title={title} theme={theme} />
      {badge && <CoverBadge badge={badge} live={live} />}
    </div>
  )
}
