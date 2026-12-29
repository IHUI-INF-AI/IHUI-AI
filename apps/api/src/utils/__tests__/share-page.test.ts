// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { renderShareLandingPage } from '../../lib/share-page'

describe('分享对外落地页', () => {
  it('正常页转义文件名并带下载链接', () => {
    const html = renderShareLandingPage({
      token: 't-1',
      fileName: '<script>alert(1)</script>.docx',
      size: 2048,
      expiresAt: null,
      hasPassword: false,
    })
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('/api/files/shared/t-1/download')
    expect(html).toContain('永久有效')
  })

  it('设密分享先出密码表单，错密码提示重试，正确密码拼进下载链接', () => {
    const form = renderShareLandingPage({ token: 't-2', hasPassword: true })
    expect(form).toContain('<form')
    expect(form).not.toContain('/download')
    const wrong = renderShareLandingPage({
      token: 't-2',
      hasPassword: true,
      error: 'wrongPassword',
    })
    expect(wrong).toContain('密码错误')
    const ok = renderShareLandingPage({ token: 't-2', hasPassword: true, pwd: 'abcd' })
    expect(ok).toContain('/api/files/shared/t-2/download?pwd=abcd')
  })

  it('失效分享显示不存在', () => {
    const html = renderShareLandingPage({ token: 't-3', error: 'notFound' })
    expect(html).toContain('分享不存在或已过期')
  })

  it('单记录链接展示字段行并保留下载入口', () => {
    const html = renderShareLandingPage({
      token: 't-4',
      fileName: '任务表.ibase',
      recordLines: [{ name: '任务名称', value: '<b>修</b>' }],
    })
    expect(html).toContain('&lt;b&gt;修&lt;/b&gt;')
    expect(html).toContain('/api/files/shared/t-4/download')
  })

  it('视图分享展示视图名与记录表并转义单元格内容', () => {
    const html = renderShareLandingPage({
      token: 't-5',
      fileName: '任务表.ibase',
      viewTable: {
        name: '进行中 <视图>',
        columns: ['任务', '负责人'],
        rows: [
          ['<b>修页面</b>', '张三'],
          ['写文档', ''],
        ],
      },
    })
    expect(html).toContain('class="wide"')
    expect(html).toContain('进行中 &lt;视图&gt;')
    expect(html).toContain('&lt;b&gt;修页面&lt;/b&gt;')
    expect(html).not.toContain('<b>修页面</b>')
    expect(html).toContain('负责人')
    expect(html).toContain('/api/files/shared/t-5/download')
  })

  it('仪表盘分享展示组件摘要并转义标题与文本内容', () => {
    const html = renderShareLandingPage({
      token: 't-6',
      fileName: '任务表.ibase',
      dashboard: {
        name: '仪表盘 <总览>',
        blocks: [
          { title: '指标卡', chart: 'kpi', value: 12, slices: [] },
          { title: '按状态', chart: 'bar', value: 0, slices: [{ key: '进行中', value: 8 }] },
          { title: '文本块', chart: 'text', value: 0, text: '<b>本周重点</b>', slices: [] },
        ],
      },
    })
    expect(html).toContain('class="wide"')
    expect(html).toContain('仪表盘 &lt;总览&gt;')
    expect(html).toContain('dash-value')
    expect(html).toContain('>12<')
    expect(html).toContain('&lt;b&gt;本周重点&lt;/b&gt;')
    expect(html).not.toContain('<b>本周重点</b>')
    expect(html).toContain('进行中')
  })
})
