'use client'

import { useTranslations } from 'next-intl'

import { ErrorState } from '@/components/common/ErrorState'
import { Loading, Card, CardContent } from '@ihui/ui-react'

export function ParentLoadingCard({ label }: { label: string }) {
  return (
    <Card>
      <CardContent className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {label}
      </CardContent>
    </Card>
  )
}

export function ParentErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const tc = useTranslations('common')
  return <ErrorState message={message} onRetry={onRetry} retryLabel={tc('retry')} />
}
