// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ai-ask-bridge 行为契约(2026-12-08)
// 目的:门 337/338 只判"有没有 AI 出口标记",这里补一层运行时语义 ——
// 未注册不出按钮、注册即生效、热更新注销不串销、订阅能唤醒首帧后注册的按钮。

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  AI_ASK_FALLBACK_LABEL,
  hasAiAskOpener,
  openAiAsk,
  registerAiAskOpener,
  subscribeAiAsk,
} from '../../packages/app/src/components/ai-ask-bridge.ts'

test('兜底文案是中文「问 AI」', () => {
  assert.equal(AI_ASK_FALLBACK_LABEL, '问 AI')
})

test('未注册时:没有 opener,openAiAsk 返回 false 而不抛', () => {
  assert.equal(hasAiAskOpener(), false)
  assert.equal(openAiAsk('任意提示词'), false)
})

test('注册后立即生效:prompt 原样传给宿主,返回值归调用方', () => {
  const seen = []
  const unregister = registerAiAskOpener((prompt) => {
    seen.push(prompt)
    return true
  })
  try {
    assert.equal(hasAiAskOpener(), true)
    assert.equal(openAiAsk('请假怎么发起'), true)
    assert.deepEqual(seen, ['请假怎么发起'])
  } finally {
    unregister()
  }
  assert.equal(hasAiAskOpener(), false)
})

test('宿主明确拒绝(false)不被当成成功', () => {
  const unregister = registerAiAskOpener(() => false)
  try {
    assert.equal(openAiAsk('x'), false)
  } finally {
    unregister()
  }
})

test('重复注册:后注册者接管,先注册者的注销函数不可误伤', () => {
  const first = registerAiAskOpener(() => true)
  const second = registerAiAskOpener(() => true)
  try {
    // 撤掉旧闭包不应影响新注册者(热更新场景)
    first()
    assert.equal(hasAiAskOpener(), true)
  } finally {
    second()
  }
  assert.equal(hasAiAskOpener(), false)
})

test('subscribe 在注册与注销时都被通知(供 useSyncExternalStore 唤醒)', () => {
  let calls = 0
  const off = subscribeAiAsk(() => {
    calls += 1
  })
  try {
    const unregister = registerAiAskOpener(() => true)
    assert.equal(calls, 1, '注册应通知一次')
    unregister()
    assert.equal(calls, 2, '注销应通知一次')
  } finally {
    off()
  }
  // 退订后不再收到通知
  const before = calls
  const unregister = registerAiAskOpener(() => true)
  unregister()
  assert.equal(calls, before, '退订的监听器不应再被调用')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
