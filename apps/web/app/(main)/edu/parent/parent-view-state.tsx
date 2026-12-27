'use client'

import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ErrorState } from '@/components/common/ErrorState'
import { Card, CardContent } from '@ihui/ui-react'

export function ParentLoadingCard({ label }: { label: string }) {
  return (
    <Card>
      <CardContent className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {label}
      </CardContent>
    </Card>
  )
}

export function ParentErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const tc = useTranslations('common')
  return <ErrorState message={message} onRetry={onRetry} retryLabel={tc('retry')} />
}
