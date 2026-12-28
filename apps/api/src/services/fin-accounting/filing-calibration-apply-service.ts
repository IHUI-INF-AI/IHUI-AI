// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 三类电子税务局脚本「预检通过才保存」入口。
 * 复用现有预检与保存函数,不新增第二套校验;预检失败时保存动作不会被调用,
 * 已存档脚本保持原样;预检成功后才写入并返回预检与保存两份回执。
 */
import { applyOfficialCalibrationAfterPreflight } from '../official-channel/calibration-apply.js'
import {
  preflightFilingReturnOfficial,
  saveFilingOfficialScriptForReturn,
} from './filing-official-service.js'
import {
  preflightFilingTaskPaymentOfficial,
  saveFilingTaskPaymentOfficialScript,
} from './filing-payment-service.js'
import {
  preflightFilingTaskCertificate,
  saveFilingTaskCertificateOfficialScript,
} from './filing-certificate-service.js'

export interface CalibrationApplyOptions {
  steps: unknown
  note?: string | null
  userId?: string | null
}

/** 申报:真实页面预检停在最终提交前,通过后才把候选步骤保存为已校准申报脚本 */
export async function applyFilingReturnOfficialCalibration(
  returnId: string,
  input: CalibrationApplyOptions,
) {
  const userId = input.userId ?? null
  return applyOfficialCalibrationAfterPreflight({
    runPreflight: () => preflightFilingReturnOfficial(returnId, userId, input.steps),
    save: () =>
      saveFilingOfficialScriptForReturn(returnId, {
        steps: input.steps,
        note: input.note,
        operatorId: userId,
      }),
    rejectCode: 'FILING_OFFICIAL_CALIBRATION_REJECTED',
  })
}

/** 缴款:真实页面预检停在最终缴款按钮前,通过后才保存为已校准缴款脚本 */
export async function applyFilingTaskPaymentCalibration(
  taskId: string,
  input: CalibrationApplyOptions,
) {
  const userId = input.userId ?? null
  return applyOfficialCalibrationAfterPreflight({
    runPreflight: () => preflightFilingTaskPaymentOfficial(taskId, userId, input.steps),
    save: () =>
      saveFilingTaskPaymentOfficialScript(taskId, {
        steps: input.steps,
        note: input.note,
        operatorId: userId,
      }),
    rejectCode: 'FILING_PAYMENT_CALIBRATION_REJECTED',
  })
}

/** 完税凭证:真实下载到内存并通过官方证据闸门,通过后才保存为已校准下载脚本(不落盘) */
export async function applyFilingTaskCertificateCalibration(
  taskId: string,
  input: CalibrationApplyOptions,
) {
  const userId = input.userId ?? null
  return applyOfficialCalibrationAfterPreflight({
    runPreflight: () => preflightFilingTaskCertificate(taskId, userId, input.steps),
    save: () =>
      saveFilingTaskCertificateOfficialScript(taskId, {
        steps: input.steps,
        note: input.note,
        operatorId: userId,
      }),
    rejectCode: 'FILING_CERTIFICATE_CALIBRATION_REJECTED',
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
