import type { ReactNode } from 'react'

import { SectionDocumentTitle } from '@/components/layout/SectionDocumentTitle'
import { STUDENT_SECTION_TITLE_RULES } from '@/lib/section-title-rules'

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SectionDocumentTitle rules={STUDENT_SECTION_TITLE_RULES} />
      {children}
    </>
  )
}
