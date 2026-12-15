import test from 'node:test'
import assert from 'node:assert/strict'

import { commitParagraphSubject } from '../lib/commit-message-subject.mjs'

test('折叠 CRLF 首段内的连续折行', () => {
  assert.equal(
    commitParagraphSubject('refactor(scripts): 收口\r\n登录脚本读取\r\n\r\n正文不进入摘要'),
    'refactor(scripts): 收口 登录脚本读取',
  )
})

test('跳过开头空行和注释行', () => {
  const message = '\n# 自动生成的注释\n\n实际标题\n第二行\n\n正文'
  assert.equal(commitParagraphSubject(message), '实际标题 第二行')
})

test('首段后的空行结束摘要，空消息返回空串', () => {
  assert.equal(commitParagraphSubject('标题\n\n正文第二行'), '标题')
  assert.equal(commitParagraphSubject(null), '')
  assert.equal(commitParagraphSubject(undefined), '')
})
