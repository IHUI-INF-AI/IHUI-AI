import { describe, expect, it } from 'vitest'
import { collectSpeakerNotesPayload } from '../pptx-speaker-notes'

describe('collectSpeakerNotesPayload', () => {
  it('取第一行作为标题，其余行去掉项目符号作为要点并去重', () => {
    const payload = collectSpeakerNotesPayload(3, [
      '三季度经营回顾\n• 销量同比增长 20%\n2. 重点市场仍有提升空间\n- 销量同比增长 20%',
      '补充说明',
    ])
    expect(payload).toEqual({
      slideNumber: 3,
      slideTitle: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间', '补充说明'],
    })
  })

  it('空文本或纯空白返回 null', () => {
    expect(collectSpeakerNotesPayload(1, [])).toBeNull()
    expect(collectSpeakerNotesPayload(1, ['  ', '\n\t'])).toBeNull()
  })

  it('标题、要点数量和长度按上限截断，避免超长请求', () => {
    const lines = Array.from({ length: 20 }, (_, index) => `- ${index + 1}${'要'.repeat(400)}`)
    const payload = collectSpeakerNotesPayload(2, [`标`.repeat(200), ...lines])
    expect(payload?.slideTitle).toBe('标'.repeat(120))
    expect(payload?.points).toHaveLength(12)
    expect(payload?.points[0]).toBe(`1${'要'.repeat(299)}`)
  })
})
