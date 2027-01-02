// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ArticleDetailScreen } from '../ArticleDetailScreen'
import type { ArticleDetailScreenProps } from '../../../types'

afterEach(cleanup)

const t = ((key: string) => key) as unknown as ArticleDetailScreenProps['t']
const lightScheme: 'light' = 'light'

describe('ArticleDetailScreen 正文渲染', () => {
  it('不把原始 HTML/隐藏注释直接显示，按段落显示清洗后的正文', () => {
    render(
      <ArticleDetailScreen
        colorScheme={lightScheme}
        t={t}
        loading={false}
        error=""
        onBack={() => {}}
        item={{
          id: 'a1',
          title: '测试资讯',
          author: '作者',
          views: 1,
          likes: 0,
          publishedAt: '2027-01-02',
          content:
            '<!-- data-ihui-news-source:"aihot" --><article data-aihot-id="x"><h2>## 延伸阅读</h2><p>第一段 <strong>重点</strong></p><p>第二段 &amp; 结尾</p></article>',
        }}
      />,
    )
    expect(screen.getByText('第一段 重点')).toBeTruthy()
    expect(screen.getByText('第二段 & 结尾')).toBeTruthy()
    expect(screen.getByText('延伸阅读')).toBeTruthy()
    expect(screen.queryByText(/<article|<p>|<!--/i)).toBeNull()
  })
})
