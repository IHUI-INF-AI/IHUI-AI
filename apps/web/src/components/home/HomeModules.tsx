// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  GraduationCap,
  Video,
  FileCheck,
  Newspaper,
  MessageCircle,
  Users,
  BookOpen,
} from 'lucide-react'
import { ModuleSection } from './ModuleSection'
import { unwrapApiResultValue as unwrap } from '@/lib/api'
import {
  getLearnCourses,
  getLiveList,
  getExams,
  getNews,
  getAsks,
  getCircles,
  getKnowledgeList,
} from '@ihui/api-client'

/** 知识库历史 E2E 种子标题前缀只在展示层剥离，不改库内真实标题 */
const E2E_SEED_PREFIX = /^E2E\s*种子\s*[·:：\-—]\s*/i

function displayKnowledgeTitle(title: string): string {
  return title.replace(E2E_SEED_PREFIX, '').trim()
}

export function HomeModules() {
  const t = useTranslations('home.modules')
  const tUnits = useTranslations('home.units')
  return (
    <div className="grid items-start gap-4 min-[1800px]:grid-cols-2">
      <ModuleSection
        title={t('courses')}
        englishTitle={t('coursesEn')}
        icon={GraduationCap}
        href="/learn"
        queryKey={['home', 'courses']}
        coverTheme="course"
        queryFn={async () => {
          const d = unwrap(await getLearnCourses({ page: 1, pageSize: 4 }))
          return d.list.map((c) => ({
            id: c.id,
            title: c.title,
            cover: c.coverImage ?? undefined,
            meta: c.lecturerName || c.teacherName || c.categoryName || undefined,
            href: `/learn/${c.id}`,
          }))
        }}
      />
      <ModuleSection
        title={t('live')}
        englishTitle={t('liveEn')}
        icon={Video}
        href="/live"
        queryKey={['home', 'live']}
        coverTheme="live"
        queryFn={async () => {
          const d = unwrap(await getLiveList({ page: 1, pageSize: 4 }))
          return d.list.map((l) => ({
            id: l.id,
            title: l.title,
            cover: l.coverImage ?? undefined,
            meta: l.lecturerName ?? undefined,
            badge: l.isLive ? t('live') : undefined,
            live: l.isLive,
            href: `/live/${l.id}`,
          }))
        }}
      />
      <ModuleSection
        title={t('exam')}
        englishTitle={t('examEn')}
        icon={FileCheck}
        href="/exam"
        variant="list"
        queryKey={['home', 'exams']}
        queryFn={async () => {
          const d = unwrap(await getExams({ page: 1, pageSize: 5 }))
          return d.list.map((e) => ({
            id: e.id,
            title: e.title,
            meta: tUnits('questions', { count: e.questionCount }),
            href: `/exam/${e.id}`,
          }))
        }}
      />
      <ModuleSection
        title={t('news')}
        englishTitle={t('newsEn')}
        icon={Newspaper}
        href="/news"
        queryKey={['home', 'news']}
        coverTheme="news"
        queryFn={async () => {
          const d = unwrap(await getNews({ page: 1, pageSize: 4 }))
          return d.list.map((n) => ({
            id: n.id,
            title: n.title,
            cover: n.coverImage ?? undefined,
            meta: n.authorName ?? undefined,
            href: `/news/${n.id}`,
          }))
        }}
      />
      <ModuleSection
        title={t('ask')}
        englishTitle={t('askEn')}
        icon={MessageCircle}
        href="/community/asks"
        variant="list"
        queryKey={['home', 'asks']}
        queryFn={async () => {
          const d = unwrap(await getAsks({ page: 1, pageSize: 5 }))
          return d.list.map((a) => ({
            id: a.id,
            title: a.title,
            meta: tUnits('answers', { count: a.answerCount }),
            href: `/community/asks/${a.id}`,
          }))
        }}
      />
      <ModuleSection
        title={t('community')}
        englishTitle={t('communityEn')}
        icon={Users}
        href="/community/circles"
        queryKey={['home', 'circles']}
        coverTheme="community"
        queryFn={async () => {
          const d = unwrap(await getCircles({ page: 1, pageSize: 4 }))
          return d.list.map((c) => ({
            id: c.id,
            title: c.name,
            cover: c.coverImage ?? undefined,
            meta: tUnits('members', { count: c.memberCount }),
            href: `/community/circles/${c.id}`,
          }))
        }}
      />
      <ModuleSection
        title={t('knowledge')}
        englishTitle={t('knowledgeEn')}
        icon={BookOpen}
        href="/resources"
        queryKey={['home', 'knowledge']}
        coverTheme="knowledge"
        queryFn={async () => {
          const d = unwrap(await getKnowledgeList({ page: 1, pageSize: 50 }))
          // 历史 E2E 种子同一主题会重复写入两遍：展示层按清洗后的标题去重后取前 4 条。
          const seen = new Set<string>()
          return d.list
            .flatMap((k) => {
              const title = displayKnowledgeTitle(k.title)
              if (!title || seen.has(title)) return []
              seen.add(title)
              return [
                {
                  id: k.id,
                  title,
                  cover: (k.coverImage as string | null | undefined) ?? undefined,
                  meta: k.summary?.trim() || k.category?.trim() || undefined,
                  href: `/resources/${k.id}`,
                },
              ]
            })
            .slice(0, 4)
        }}
      />
    </div>
  )
}
