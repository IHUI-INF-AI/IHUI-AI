// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AiSkillsPage — AI 技能市场(2026-07-25 立)。
 * 数据源:listAiSkills() → GET /api/ai-skills(19 个 skill 元数据)。
 * 列表项:图标 + 名称 + 描述 + 分类徽章 + 标签,点击 chrome.tabs.create 跳 web 详情。
 * 注:AiSkillMeta 未暴露调用次数/评分字段,改用 category 徽章 + tags 替代展示。
 */
import { toFriendlyOr } from '@ihui/shared/utils'
import { useEffect, useMemo, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { semanticIconComponent } from '../../../src/lib/generated/semantic-icons'
import { listAiSkills, type AiSkillMeta } from '@ihui/api-client'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useI18n } from '../../../src/i18n'
import { openInWeb as openItemInWeb } from '../../../lib/open-in-web'

/** 技能项图标:语义单一真相源 packages/shared/src/icons/semantic-icons.ts */
const SkillIcon = semanticIconComponent('skill')

/**
 * 分类图标走真相源组件映射,与 web 端 ai-skills/PageClient 的 CATEGORY_ICON 对齐。
 * 注意:AiSkillMeta.icon 是后端返回的 kebab 字符串,绝不能当 ReactNode 直接渲染
 * (会把 "wand-sparkles" 显示成文本);分类语义按 category 取组件。
 */
const CATEGORY_ICON: Record<AiSkillMeta['category'], LucideIcon> = {
  code: semanticIconComponent('code'),
  media: semanticIconComponent('image'),
  'ai-top': SkillIcon,
}

const CATEGORY_LABEL: Record<AiSkillMeta['category'], string> = {
  code: 'Code',
  media: 'Media',
  'ai-top': 'AI Top',
}

export default function AiSkillsPage() {
  const { t } = useI18n()
  const [skills, setSkills] = useState<AiSkillMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [keyword, setKeyword] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await listAiSkills()
      if (res.success) setSkills(res.data)
      else setError(res.error || t('common.failed'))
    } catch (e) {
      setError(toFriendlyOr(e, t('common.failed')))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 挂载时加载一次,load 依赖 t/setState 但无需重跑
  }, [])

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return skills
    return skills.filter(
      (s) => s.name.toLowerCase().includes(kw) || (s.description || '').toLowerCase().includes(kw),
    )
  }, [skills, keyword])

  if (loading) {
    return (
      <div className="text-center text-muted-foreground py-8 px-4 text-sm">
        {t('common.loading')}
      </div>
    )
  }
  if (error) {
    return (
      <div className="m-2 flex flex-col items-center gap-2">
        <div className="bg-destructive/10 text-destructive px-2.5 py-2 rounded-md border border-line-danger text-xs text-center">
          {error}
        </div>
        <Button size="auto" variant="bare"
          type="button"
          onClick={() => void load()}
          className="gap-0 px-3 py-1.5 text-xs rounded-md border border-line-container bg-card text-foreground cursor-pointer hover:bg-muted/50 transition-colors"
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <div className="p-3 md:p-4 flex flex-col gap-2.5">
      <div className="flex items-center justify-between pb-2">
        <h3 className="m-0 text-sm font-semibold">{t('apps.aiSkills')}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{filtered.length}</span>
      </div>
      <SearchInput
        size="lg"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder={t('common.search')}
        aria-label={t('common.search')}
      />
      {filtered.length === 0 ? (
        <div className="text-center text-muted-foreground py-8 px-4 text-sm">
          {t('common.empty')}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((s) => (
            <Card
              key={s.id}
              className="rounded-lg border-line-container shadow-none cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => openItemInWeb(`/ai-skills/${encodeURIComponent(s.id)}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  openItemInWeb(`/ai-skills/${encodeURIComponent(s.id)}`)
                }
              }}
            >
              <CardHeader className="px-3 py-2 space-y-0">
                <div className="flex items-center gap-2">
                  <span className="text-base shrink-0" aria-hidden>
                    {(() => {
                      const Icon = CATEGORY_ICON[s.category] ?? SkillIcon
                      return <Icon size={16} className="shrink-0 text-current" />
                    })()}
                  </span>
                  <CardTitle className="text-sm leading-snug flex-1 min-w-0 truncate">
                    {s.name}
                  </CardTitle>
                  <span className="text-size-badge text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md shrink-0">
                    {CATEGORY_LABEL[s.category] || s.category}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="px-3 pb-2 -mt-1">
                <p className="m-0 text-xs text-muted-foreground line-clamp-2">
                  {s.description || '—'}
                </p>
                {s.tags.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {s.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-size-badge text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded-md"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
