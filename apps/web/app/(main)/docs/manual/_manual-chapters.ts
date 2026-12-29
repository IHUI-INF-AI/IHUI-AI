/** 使用说明手册章节单一真相源：页尾翻页(ManualNav)与章首目录条共用 */
export const MANUAL_CHAPTERS = [
  { href: '/docs/manual/getting-started', num: '01', title: '开始使用' },
  { href: '/docs/manual/ai-chat', num: '02', title: 'AI 对话' },
  { href: '/docs/manual/agent', num: '03', title: '使用 Agent' },
  { href: '/docs/manual/knowledge-base', num: '04', title: '知识库' },
  { href: '/docs/manual/billing', num: '05', title: '智汇值与订阅' },
  { href: '/docs/manual/account', num: '06', title: '账户设置' },
  { href: '/docs/manual/faq', num: '07', title: '常见问题' },
  { href: '/docs/manual/developer-access', num: '08', title: '开发者接入' },
] as const

export interface ManualChapter {
  href: string
  num: string
  title: string
}

/** 章节页按路径取当前章；手册总览(/docs/manual)不渲染目录条 */
export function manualChapterOf(pathname: string): ManualChapter | undefined {
  const clean = pathname.replace(/\/+$/, '')
  return MANUAL_CHAPTERS.find((ch) => ch.href === clean)
}

export function manualTitleKey(ch: ManualChapter): string {
  return `manual.${ch.href.split('/').pop()}.title`
}

/** 手册总览结构化数据条目：与章节目录同源，避免新增章节只改页面漏改 JSON-LD */
export function manualItemListJsonLd(origin: string) {
  return MANUAL_CHAPTERS.map((ch, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: ch.title,
    url: origin + ch.href,
  }))
}
