// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AskUserQuestion 阻塞式问答 —— web 编排层 + 传输。
//
// 2026-12-14:判据与类型此前在本文件与 `@ihui/shared/chat/question-response` 各有一份,
// 多题批那次改动只在 web 这份里加了 `answers` ⇒ 两份漂移。按 §6 单一真相源上收:
// 类型(QuestionSubAnswer / QuestionAnswerPayload / …)、判据(interpretQuestionResponse)、
// 勾选语义(toggleOptionSelection)、旧链路文本(buildLegacyAnswerText)一律转出 shared,
// 本文件只留"用 web 的 fetchAiServiceJson 发一次请求"这一步。
//
// 「blocking 之后怎么落 store、legacy 怎么退回旧链路」仍由 send-answer.ts 的编排层负责。

import type { PendingQuestion } from '@/stores/chat'
import { fetchAiServiceJson } from '@/lib/api'
import {
  buildLegacyAnswerText as buildLegacyAnswerTextFromShared,
  interpretQuestionResponse,
  questionResponsePath,
  type QuestionAnswerPayload,
  type QuestionResponseData,
  type QuestionResponseOutcome,
} from '@ihui/shared/chat/question-response'

export { interpretQuestionResponse, questionResponsePath, toggleOptionSelection } from '@ihui/shared/chat/question-response'
export type { QuestionResponseAction, QuestionResponseStatus, QuestionSubAnswer } from '@ihui/shared/chat/question-response'
export type { QuestionAnswerPayload, QuestionResponseData, QuestionResponseOutcome }

/** 旧链路的答复文本(多题批按子题顺序拼,判据在 shared,本处只做类型窄化) */
export function buildLegacyAnswerText(
  question: Pick<PendingQuestion, 'options' | 'questions'>,
  response: QuestionAnswerPayload,
): string {
  return buildLegacyAnswerTextFromShared(question, response)
}

/** 发阻塞式答复。调用方负责判 404/失败后的回退(本函数不改 store、不发消息)。 */
export async function postQuestionResponse(
  sessionId: string,
  response: QuestionAnswerPayload,
): Promise<QuestionResponseOutcome> {
  const result = await fetchAiServiceJson<QuestionResponseData>(questionResponsePath(sessionId), {
    method: 'POST',
    body: JSON.stringify({
      questionId: response.questionId,
      action: response.action,
      selectedOptionIds: response.selectedOptionIds,
      ...(response.customText ? { customText: response.customText } : {}),
      ...(response.answers?.length ? { answers: response.answers } : {}),
    }),
  })
  if (!result.success) {
    if (result.status === 404) return { kind: 'legacy' }
    return { kind: 'failed', message: result.error || 'question-response failed' }
  }
  return interpretQuestionResponse(result.status, result.data)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
