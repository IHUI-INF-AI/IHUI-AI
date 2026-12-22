import { describe, expect, it } from 'vitest'
import { eduToolsFor } from '../tool-config'

const IMG = '![作业](/uploads/abc.png)'

describe('eduToolsFor 作业批改条件携带', () => {
  it('带作业图 + 批改意图时携带 ai_tutor', () => {
    expect(eduToolsFor(`${IMG}\n帮我批改这份作业`)).toContain('ai_tutor')
    expect(eduToolsFor(`${IMG}\n检查一下对错，看看错哪了`)).toContain('ai_tutor')
  })

  it('只有图片没有批改意图时不携带，避免普通识图也进工具循环', () => {
    expect(eduToolsFor(`${IMG}\n帮我看看这张图是什么`)).not.toContain('ai_tutor')
  })

  it('只有批改关键词没有图片时不携带，普通问答不误触', () => {
    expect(eduToolsFor('怎么在 AI 输入框里批改作业？')).not.toContain('ai_tutor')
  })
})
