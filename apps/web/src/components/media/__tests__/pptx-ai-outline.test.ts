import { describe, expect, it } from 'vitest'
import { buildAiOutlineBlankSlides, outlineBodyText } from '../pptx-ai-outline'

describe('pptx-ai-outline 演示大纲纯函数', () => {
  it('把要点转成带圆点的正文行，并去掉空项与首尾空白', () => {
    expect(outlineBodyText(['  要点一  ', '', '要点二'])).toBe('• 要点一\n• 要点二')
    expect(outlineBodyText([])).toBe('')
  })

  it('为大纲生成唯一空白页键、标题与正文行数', () => {
    const slides = buildAiOutlineBlankSlides(
      [
        { title: ' 季度复盘 ', points: ['完成目标', '待改进项'] },
        { title: '', points: ['应被跳过'] },
        { title: '下季度计划', points: [] },
      ],
      { sessionId: 'abc123', startKey: 4 },
    )

    expect(slides).toEqual([
      {
        key: 'ai-abc123-4',
        title: '季度复盘',
        body: '• 完成目标\n• 待改进项',
        lineCount: 2,
      },
      {
        key: 'ai-abc123-5',
        title: '下季度计划',
        body: '',
        lineCount: 1,
      },
    ])
  })
})
