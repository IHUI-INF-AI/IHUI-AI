import type { ReactNode } from 'react'

import { SectionDocumentTitle } from '@/components/layout/SectionDocumentTitle'
import { LEARN_SECTION_TITLE_RULES } from '@/lib/section-title-rules'

export default function LearnLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SectionDocumentTitle rules={LEARN_SECTION_TITLE_RULES} />
      {children}
    </>
  )
}
