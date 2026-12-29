// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..')
const read = (...parts: string[]) => readFileSync(join(ROOT, ...parts), 'utf8')
const UNIT_PANEL = read('src/components/social-insurance/unit-official-panel.tsx')
const PERSONAL_PANEL = read('src/components/social-insurance/personal-official-panel.tsx')
const SCRIPT_HOOK = read('src/components/social-insurance/official-script.ts')
const STOP_CONFIRM_DIALOG = read('src/components/social-insurance/stop-confirm-dialog.tsx')
const LOCALES = ['zh-CN', 'en', 'zh-TW', 'ja', 'ko']
const NEW_KEYS = [
  'unitPortalHrssLabel',
  'unitPortalMedicalLabel',
  'openPortal',
  'openBrowserFail',
  'autoOpened',
  'autoOpenFail',
  'readLoginFail',
  'precheckDone',
  'unitLoginPending',
]

describe('单位官方代办补齐：打开网厅 / 登录轮询 / 登录后自动续办 / 自动预检校准', () => {
  it('单位网厅入口用单位登录页：医保走 unitLogin，人社走平台首页，不混用个人登录页', () => {
    expect(UNIT_PANEL).toContain('https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin')
    expect(UNIT_PANEL).toContain('https://ggfw.jlsi.jl.gov.cn/#/index')
    expect(UNIT_PANEL).not.toContain('personLogin')
  })

  it('单位面板具备打开网厅按钮、登录态轮询与登录后续办', () => {
    expect(UNIT_PANEL).toContain('openPortal')
    expect(UNIT_PANEL).toContain('openEmbeddedBrowser')
    expect(UNIT_PANEL).toContain('areUnitPortalChannelsLoggedIn')
    expect(UNIT_PANEL).toContain('unitLoggedIn')
    expect(UNIT_PANEL).not.toContain('arePortalChannelsLoggedIn(')
    expect(UNIT_PANEL).toContain('isPreCommitLoginFailure')
    expect(UNIT_PANEL).toContain('queueLoginResume')
    expect(UNIT_PANEL).toContain('ensurePortalLogin')
    expect(UNIT_PANEL).toContain('autoResumed: true')
  })

  it('预检校准只有一份实现（useOfficialScript.ensureCalibrated），两个面板都委托它', () => {
    expect(SCRIPT_HOOK).toContain('const ensureCalibrated = async')
    expect(PERSONAL_PANEL).toContain('scriptController.ensureCalibrated(')
    expect(UNIT_PANEL).toContain('scriptController.ensureCalibrated(')
    expect(PERSONAL_PANEL).not.toContain('/preflight`')
    expect(UNIT_PANEL).not.toContain('/preflight`')
  })

  it('单位面板接入参保材料选择与上传，与个人面板共用同一份实现', () => {
    expect(UNIT_PANEL).toContain('checkOfficialMaterialFiles')
    expect(UNIT_PANEL).toContain('uploadOfficialJobMaterials')
    expect(UNIT_PANEL).toContain('materialsLabel')
    expect(PERSONAL_PANEL).toContain('uploadOfficialJobMaterials')
    expect(PERSONAL_PANEL).toContain('checkOfficialMaterialFiles')
    expect(PERSONAL_PANEL).not.toContain('/material`')
    expect(UNIT_PANEL).not.toContain('/material`')
  })

  it('停保原因下拉的选项值取自 /stop-options 的官方原因，不再写死转义字面量', () => {
    expect(UNIT_PANEL).toContain('reasonOptions')
    expect(UNIT_PANEL).toContain('item.options')
    expect(UNIT_PANEL).not.toMatch(/<option value="\\u[0-9a-fA-F]{4}/)
  })

  it('单位职工停保不默认个人原因：必须先选实际离职情形，单位辞退必须填写情况说明', () => {
    expect(UNIT_PANEL).not.toContain('FALLBACK_STOP_REASONS[0]')
    expect(UNIT_PANEL).not.toContain('setStopReason(preferred')
    expect(UNIT_PANEL).toContain('请选择实际离职情形')
    expect(UNIT_PANEL).toContain('单位辞退或单位提出解除劳动合同')
    expect(UNIT_PANEL).toContain('stopNote')
    expect(UNIT_PANEL).toContain('系统不会默认按“个人原因”提交')
    // 提交前必须弹出核对确认框并勾选确认，不能点按钮直接提交；单位/个人/历史待执行任务共用同一确认弹窗
    expect(STOP_CONFIRM_DIALOG).toContain('请确认停保信息')
    expect(STOP_CONFIRM_DIALOG).toContain('我已核对：以上实际停保情形属实')
    expect(STOP_CONFIRM_DIALOG).toContain('确认并提交')
    expect(STOP_CONFIRM_DIALOG).toContain('disabled={!acknowledged}')
    expect(UNIT_PANEL).toContain('StopConfirmDialog')
    expect(PERSONAL_PANEL).toContain('StopConfirmDialog')
    expect(UNIT_PANEL).toContain('confirmed: true')
    expect(PERSONAL_PANEL).toContain('confirmed: true')
    expect(UNIT_PANEL).toContain('pendingRunJob')
    expect(PERSONAL_PANEL).toContain('pendingConfirm')
    expect(PERSONAL_PANEL).not.toContain('item.defaultReason || item.options[0]')
    expect(PERSONAL_PANEL).toContain('请选择停保原因')
    // 失业保险金申领走统一确认弹窗，不直接提交
    expect(UNIT_PANEL).toContain('失业保险金申领')
    expect(UNIT_PANEL).toContain('unemployment_subsidy')
    expect(UNIT_PANEL).toContain('失业待遇事项')
    expect(UNIT_PANEL).toContain('请确认${selectedBenefit.title}')
  })

  it('用户自选材料不再被自动生成的材料挡住：两个面板共用 pendingOfficialMaterials 判断', () => {
    const MATERIALS = read('src/components/social-insurance/official-materials.ts')
    expect(MATERIALS).toContain('export function pendingOfficialMaterials')
    for (const panel of [UNIT_PANEL, PERSONAL_PANEL]) {
      expect(panel).toContain('pendingOfficialMaterials')
      expect(panel).not.toContain('!(created.job.materials?.length ?? 0)')
      expect(panel).not.toContain('!(job.materials?.length ?? 0)')
    }
  })

  it('新增文案五语齐全', () => {
    for (const locale of LOCALES) {
      const msgs = JSON.parse(
        read('..', '..', 'packages', 'i18n', 'messages', 'web', `${locale}.json`),
      ) as { socialInsuranceAssist?: Record<string, string> }
      for (const key of NEW_KEYS) {
        const value = msgs.socialInsuranceAssist?.[key]
        expect(typeof value, `${locale}.${key}`).toBe('string')
        expect(value?.length ?? 0, `${locale}.${key}`).toBeGreaterThan(0)
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
