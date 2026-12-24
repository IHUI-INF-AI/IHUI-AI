import { ManualChapterBar } from './_manual-chapter-bar'

export default function ManualLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ManualChapterBar />
      {children}
    </>
  )
}