// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ModelsPage — AI 模型广场(2026-07-25 立)。
 *
 * 数据源:listLlmModels() → GET /api/llm/models(统一模型目录，与 Web/RN 模型广场同源)。
 * 列表项:模型名 + 厂商 + 描述 + 用途分类标签,点击 chrome.tabs.create 跳 web 详情。
 */
import { toFriendlyOr } from '@ihui/shared/utils'
import { useEffect, useState } from 'react'
import { listLlmModels, type LlmModel } from '@ihui/api-client'
import { normalizeCategory } from '@ihui/shared/constants/model-catalog'
import { categoryLabel } from '../../../src/lib/model-catalog'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { useI18n } from '../../../src/i18n'
import { openInWeb as openItemInWeb } from '../../../lib/open-in-web'
import { ModelBrandIcon, publicModelLabel } from '../../../src/lib/model-brand'
import { useAuthStore } from '../../../src/stores/auth-store'

interface CatalogCard {
  id: string
  name: string
  provider: string
  description: string
  typeLabel: string
}

export default function ModelsPage() {
  const { t, locale } = useI18n()
  // 平台名只给管理员看；普通用户只看统一模型名 + 厂商纯图标。
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const [items, setItems] = useState<CatalogCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await listLlmModels<{ models: LlmModel[] }>()
      if (!res.success) {
        setItems([])
        setError(res.error || t('common.failed'))
        return
      }
      setItems(
        (res.data?.models ?? []).map((m) => {
          const raw = m as unknown as Record<string, unknown>
          return {
            id: m.id,
            name: m.name,
            provider: m.provider,
            description: typeof raw.bare_model === 'string' ? raw.bare_model : '',
            typeLabel: categoryLabel(normalizeCategory(m.category), locale),
          }
        }),
      )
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
        <div className="bg-destructive-soft text-destructive px-2.5 py-2 rounded-md border border-line-danger text-xs text-center">
          {error}
        </div>
        <Button size="xs" variant="outline"
          type="button"
          onClick={() => void load()}
          
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <div className="p-3 md:p-4 flex flex-col gap-2.5">
      <div className="flex items-center justify-between pb-2">
        <h3 className="m-0 text-sm font-semibold">{t('apps.models')}</h3>
      </div>
      {items.length === 0 ? (
        <div className="text-center text-muted-foreground py-8 px-4 text-sm">
          {t('common.empty')}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((m) => (
            <Card
              key={m.id}
              className="rounded-lg border-line-container shadow-none cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => openItemInWeb('/models')}
            >
              <CardHeader className="px-3 py-2">
                <CardTitle className="flex items-center gap-1.5 text-sm leading-snug">
                  <ModelBrandIcon id={m.id} name={m.name} provider={m.provider} />
                  <span className="min-w-0 truncate">{publicModelLabel(m.name)}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-2 -mt-1">
                <div className="flex items-center justify-between gap-2">
                  {isAdmin ? (
                    <span className="text-xs text-muted-foreground truncate">{m.provider}</span>
                  ) : (
                    <span />
                  )}
                  {m.typeLabel ? (
                    <span className="text-size-badge text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md shrink-0">
                      {m.typeLabel}
                    </span>
                  ) : null}
                </div>
                {m.description ? (
                  <p className="m-0 mt-1 text-xs text-muted-foreground line-clamp-2">
                    {m.description}
                  </p>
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
