// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  ERROR_CATALOG_NS,
  STREAM_ERRORS_NS,
  type AdmissionPhase,
  type StreamErrorAction,
  type StreamErrorLabelSet,
} from '@ihui/shared/chat'

/**
 * web 流错误呈现层 = **薄壳**(2026-12-15 收口)。
 *
 * 判据、文案键、动作档位、toast 计划、词表自证全部只有一份实现:
 * `@ihui/shared/chat` 的 `stream-error-view`。本文件只保留端内才有的那段能力 ——
 * 用 next-intl 取词(`useStreamErrorLabels`),其余纯转出。
 *
 * 立因:这里此前是一份 282 行的完整副本,与共享层逐字同逻辑;改一处必须记得改两处,
 * 漏一次就是 web 与 RN 的错误卡给出不同按钮。
 */
export {
  actionText,
  admissionPhaseText,
  assertLabelCoverage,
  buildStreamErrorView,
  emitPlannedStreamErrorToast,
  planStreamErrorToast,
  presentStreamError,
} from '@ihui/shared/chat'
export type {
  PlannedToastSink,
  StreamErrorLabelSet,
  StreamErrorPresentation,
  StreamErrorToastPlan,
  StreamErrorView,
} from '@ihui/shared/chat'

/**
 * 端内取词器。**15 个键逐条静态发射**是 C6 的接线形态(见文件头注),改这里必须保持静态。
 */
export function useStreamErrorLabels(): StreamErrorLabelSet {
  const t = useTranslations(STREAM_ERRORS_NS)
  const catalog = useTranslations(ERROR_CATALOG_NS)

  const actions: Record<StreamErrorAction, string> = {
    retry: t('action.retry'),
    waitAndRetry: t('action.waitAndRetry'),
    switchModel: t('action.switchModel'),
    checkQuota: t('action.checkQuota'),
    contactAdmin: t('action.contactAdmin'),
    relogin: t('action.relogin'),
    upgradeApp: t('action.upgradeApp'),
    trimContext: t('action.trimContext'),
    none: t('action.none'),
  }
  const admission: Record<AdmissionPhase, string> = {
    tentative: t('admission.tentative'),
    admitted: t('admission.admitted'),
    queued: t('admission.queued'),
    rejected: t('admission.rejected'),
    unconfirmed: t('admission.unconfirmed'),
  }
  return {
    actions,
    admission,
    nextStepLabel: t('nextStepLabel'),
    catalog: (key) => catalog(key as never),
  }
}

/** 端内自证出口(仅本仓测试用;共享层的 `__test__` 不进 web 打包面)。 */
export const __test__ = {
  STREAM_ERRORS_NS,
  ERROR_CATALOG_NS,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠