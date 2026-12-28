// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { htmlToMarkdown, markdownToHtml } from '../src/lib/publish-markdown'

describe('发布页 Markdown ⇄ 富文本 HTML', () => {
  it('引号块先解析引用语法再转义，不再产出裸 &gt; 文本', () => {
    const html = markdownToHtml('> 引用一\n>\n> 引用二')
    expect(html).toBe('<blockquote><p>引用一</p><p>引用二</p></blockquote>')
    expect(html).not.toContain('&gt;')
  })

  it('列表、表格、代码块与行内格式从 Markdown 进入富文本结构', () => {
    const html = markdownToHtml(
      [
        '## 小标题',
        '',
        '正文 **加粗**、*斜体*、~~删除~~ 与 `代码`。',
        '',
        '- 项目一',
        '- 项目二',
        '',
        '| 列一 | 列二 |',
        '| --- | --- |',
        '| A | B |',
        '',
        '```js',
        'const x = 1',
        '```',
      ].join('\n'),
    )
    expect(html).toContain('<h2>小标题</h2>')
    expect(html).toContain('<strong>加粗</strong>')
    expect(html).toContain('<em>斜体</em>')
    expect(html).toContain('<s>删除</s>')
    expect(html).toContain('<code>代码</code>')
    expect(html).toContain('<ul><li><p>项目一</p></li><li><p>项目二</p></li></ul>')
    expect(html).toContain('<th>列一</th><th>列二</th>')
    expect(html).toContain('<td>A</td><td>B</td>')
    expect(html).toContain('<pre><code class="language-js">const x = 1</code></pre>')
  })

  it('Tiptap 输出的标题/强调/引用/列表/表格/代码块完整转回 Markdown', () => {
    const html = [
      '<h2>小标题</h2>',
      '<p><strong>加粗</strong>和<em>斜体</em>，<s>删除</s>，<u>下划线</u>，<code>const a = 1</code></p>',
      '<blockquote><p>引用一</p><p>引用二</p></blockquote>',
      '<ul><li><p>项目一</p></li><li><p>项目二</p></li></ul>',
      '<ol><li><p>步骤一</p></li><li><p>步骤二</p></li></ol>',
      '<table><tbody><tr><th><p>列一</p></th><th><p>列二</p></th></tr><tr><td><p>A</p></td><td><p>B</p></td></tr></tbody></table>',
      '<pre><code class="language-js">const x = 1</code></pre>',
    ].join('')
    expect(htmlToMarkdown(html)).toBe(
      [
        '## 小标题',
        '',
        '**加粗**和*斜体*，~~删除~~，下划线，`const a = 1`',
        '',
        '> 引用一',
        '>',
        '> 引用二',
        '',
        '- 项目一',
        '- 项目二',
        '',
        '1. 步骤一',
        '2. 步骤二',
        '',
        '| 列一 | 列二 |',
        '| --- | --- |',
        '| A | B |',
        '',
        '```js',
        'const x = 1',
        '```',
      ].join('\n'),
    )
  })

  it('源码 ⇄ 富文本往返不丢格式', () => {
    const md = [
      '# 标题',
      '',
      '正文 **加粗** 与 *斜体*，`代码`，[链接](https://aizhs.top)。',
      '',
      '- 第一项',
      '- 第二项',
      '',
      '1. 步骤一',
      '2. 步骤二',
      '',
      '> 引用一',
      '>',
      '> 引用二',
      '',
      '| 列一 | 列二 |',
      '| --- | --- |',
      '| A | B |',
      '',
      '```js',
      'const x = 1',
      '```',
    ].join('\n')
    expect(htmlToMarkdown(markdownToHtml(md))).toBe(md)
  })

  it('普通正文里的 Markdown 特殊字符与危险链接不被当成语法执行', () => {
    const html =
      '<p>1. 不是列表</p><p>2 * 3 = 6</p><p><a href="javascript:alert(1)">危险链接</a></p><script>alert(1)</script>'
    const md = htmlToMarkdown(html)
    expect(md).toContain('1\\. 不是列表')
    expect(md).toContain('2 \\* 3 = 6')
    expect(md).toContain('危险链接')
    expect(md).not.toContain('javascript:')
    expect(md).not.toContain('<script')
  })

  it('普通文字里的 &、尖括号与乘号往返不变成实体文本', () => {
    const plain = 'A & B < C > D，2 * 3 = 6'
    const md = htmlToMarkdown(
      `<p>${plain.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`,
    )
    expect(md).toBe('A & B \\< C \\> D，2 \\* 3 = 6')
    expect(htmlToMarkdown(markdownToHtml(md))).toBe(md)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
