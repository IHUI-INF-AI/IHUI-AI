'use client'

import * as React from 'react'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { fetchApi } from '@/lib/api'
import { Button } from '@ihui/ui-react'
import {
  FeatureCenterListPage,
  type FeatureCenterListItem,
} from '@/components/feature-center'

interface SdkItem extends FeatureCenterListItem {
  language: string
  version: string
  downloadUrl: string
  docsUrl?: string
}

async function fetchSdks(): Promise<SdkItem[]> {
  const res = await fetchApi<SdkItem[]>('/api/feature-center/sdks')
  if (!res.success) throw new Error(res.error)
  return res.data
}

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Java', 'Rust']

export default function SdksPage() {
  const t = useTranslations('featureCenter.sdks')

  return (
    <FeatureCenterListPage
      namespace="featureCenter.sdks"
      queryKey="feature-center-sdks"
      fetchItems={fetchSdks}
      categories={[
        { value: '全部', key: 'catAll' },
        ...LANGUAGES.map((language) => ({ value: language, label: language })),
      ]}
      filterValue={(item) => item.language}
      itemHeight={180}
      badge={(item) => `${item.language} v${item.version}`}
      footer={(item) => (
        <div className="flex items-center justify-between">
          {item.docsUrl && (
            <a
              href={item.docsUrl}
              target="_blank"
              rel="noreferrer"
              className="text-label text-primary hover:underline"
            >
              {t('viewDocs')}
            </a>
          )}
          <Button asChild variant="default" size="sm">
            <a href={item.downloadUrl} download>
              <Download className="mr-1 h-3.5 w-3.5" />
              {t('download')}
            </a>
          </Button>
        </div>
      )}
    />
  )
}
