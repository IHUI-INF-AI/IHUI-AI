// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { ChevronRight, FileText } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Loading, Card, CardHeader, CardTitle, CardContent, Badge, Button, TapTarget } from '@ihui/ui-react'
import {
  type StudyPlan,
  PLAN_STATUS_VARIANTS,
  PLAN_STATUS_KEYS,
  PLAN_TYPE_KEYS,
  formatDateDisplay,
} from './types'

export function StudyPlanList({
  parentPlans,
  childPlansByParent,
  selectedPlan,
  plansLoading,
  onSelectPlan,
  onAutoSplit,
  onEditPlan,
}: {
  parentPlans: StudyPlan[]
  childPlansByParent: Map<string, StudyPlan[]>
  selectedPlan: StudyPlan | null
  plansLoading: boolean
  onSelectPlan: (plan: StudyPlan) => void
  onAutoSplit: (planId: string) => void
  onEditPlan: (plan: StudyPlan) => void
}) {
  const t = useTranslations('eduStudyPlan')

  return (
    <Card className="lg:col-span-1">
      <CardHeader className="pb-2">
        <CardTitle className="text-body font-medium">
          {t('planListTitle')}
          {parentPlans.length > 0 && (
            <span className="ml-2 text-label text-muted-foreground">({parentPlans.length})</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {plansLoading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : parentPlans.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <AlertCircle className="mb-2 h-8 w-8" />
            <p className="text-body">{t('noStudyPlans')}</p>
          </div>
        ) : (
          <div className="space-y-1">
            {parentPlans.map((plan) => {
              const children = childPlansByParent.get(plan.id) ?? []
              const isUnsplitted = plan.planType === 'monthly' && children.length === 0
              return (
                <div key={plan.id}>
                  <TapTarget
                    type="button"
                    className={cn(
                      'w-full px-4 py-3 text-left transition-colors hover:bg-accent/50',
                      selectedPlan?.id === plan.id && 'bg-accent',
                    )}
                    onClick={() => onSelectPlan(plan)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p
                            className={cn(
                              'text-body font-medium truncate',
                              plan.status === 'completed' && 'line-through text-muted-foreground',
                            )}
                          >
                            {plan.title}
                          </p>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
                          <Badge className={cn('px-1.5', PLAN_STATUS_VARIANTS[plan.status])}>
                            {t(PLAN_STATUS_KEYS[plan.status])}
                          </Badge>
                          <Badge variant="outline">{t(PLAN_TYPE_KEYS[plan.planType])}</Badge>
                          {isUnsplitted && (
                            <Badge
                              variant="outline"
                              className="text-amber-600"
                            >
                              {t('unsplitted')}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-label text-muted-foreground">
                          {formatDateDisplay(plan.startDate)} ~ {formatDateDisplay(plan.endDate)}
                        </p>
                      </div>
                      <ChevronRight
                        className={cn(
                          'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                          selectedPlan?.id === plan.id && 'rotate-90',
                        )}
                      />
                    </div>
                    {/* Action buttons in card */}
                    <div className="mt-2 flex items-center gap-2">
                      {isUnsplitted && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-label"
                          onClick={(e) => {
                            e.stopPropagation()
                            onAutoSplit(plan.id)
                          }}
                        >
                          <FileText className="mr-1 h-3 w-3" />
                          {t('split')}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-label"
                        onClick={(e) => {
                          e.stopPropagation()
                          onEditPlan(plan)
                        }}
                      >
                        {t('edit')}
                      </Button>
                    </div>
                  </TapTarget>
                  {/* Child plans rendered as sub-items */}
                  {children.length > 0 && (
                    <div className="bg-muted/20">
                      {children.map((child) => (
                        <TapTarget
                          key={child.id}
                          type="button"
                          className={cn(
                            'w-full flex items-center gap-2 px-6 py-2 text-left text-label transition-colors hover:bg-accent/50',
                            selectedPlan?.id === child.id && 'bg-accent',
                          )}
                          onClick={() => onSelectPlan(child)}
                        >
                          <ChevronRight className="h-3 w-3 text-muted-foreground" />
                          <span className="truncate font-medium">{child.title}</span>
                          <Badge
                            className={cn(
                              'px-1 text-size-badge',
                              PLAN_STATUS_VARIANTS[child.status],
                            )}
                          >
                            {t(PLAN_STATUS_KEYS[child.status])}
                          </Badge>
                          <span className="shrink-0 text-muted-foreground">
                            {formatDateDisplay(child.startDate)}~{formatDateDisplay(child.endDate)}
                          </span>
                        </TapTarget>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
