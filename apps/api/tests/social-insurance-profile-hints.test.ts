import { describe, expect, it } from 'vitest'

import {
  classifyOfficialLogin,
  parseOfficialProfileHints,
} from '../src/services/official-channel/profile-hints.js'

describe('官方个人网厅参保信息解析', () => {
  it('识别带字段名的实名信息、参保类型、参保地、状态、基数与起缴月份', () => {
    const text = [
      '个人网厅 参保信息',
      '姓名：李春川 性别：男 证件号码：220102199001010413',
      '手机号码：18643389808',
      '参保类型：灵活就业人员',
      '参保地：长春市',
      '养老保险 参保状态：暂停参保',
      '医疗保险 参保状态：正常参保',
      '养老保险缴费基数：4307.1',
      '医疗保险缴费基数：5200.00',
      '参保时间：2024年3月',
    ].join('\n')
    const hints = parseOfficialProfileHints(text)
    expect(hints.insuredName).toBe('李春川')
    expect(hints.insuredIdCard).toBe('220102199001010413')
    expect(hints.insuredPhone).toBe('18643389808')
    expect(hints.insuredType).toBe('flexible')
    expect(hints.regionName).toBe('长春市')
    expect(hints.pensionStatus).toBe('suspended')
    expect(hints.medicalStatus).toBe('active')
    expect(hints.pensionBase).toBe('4307.1')
    expect(hints.medicalBase).toBe('5200.00')
    expect(hints.startMonth).toBe('2024-03')
    expect(hints.detectedFields).toContain('参保类型')
    expect(hints.detectedFields).toContain('养老参保状态')
  })

  it('脱敏身份证号不收、菜单里的灵活就业字样不当成参保类型', () => {
    const text = [
      '我要办 灵活就业人员暂停缴费 城乡居民停保登记',
      '姓名：李春川 证件号码：2201**********0413',
      '手机号：186****9808',
    ].join('\n')
    const hints = parseOfficialProfileHints(text)
    expect(hints.insuredIdCard).toBeUndefined()
    expect(hints.insuredPhone).toBeUndefined()
    expect(hints.insuredType).toBeUndefined()
    expect(hints.regionName).toBeUndefined()
  })

  it('参保类型按字段值区分单位职工与城乡居民', () => {
    expect(parseOfficialProfileHints('人员类别：企业职工').insuredType).toBe('unit')
    expect(parseOfficialProfileHints('参保类型：城乡居民基本医疗保险').insuredType).toBe('resident')
    expect(parseOfficialProfileHints('参保身份：灵活就业人员').insuredType).toBe('flexible')
  })

  it('支持表单标签与值分行读取，以及未参保状态', () => {
    const text = ['姓名', '李春川', '参保类型', '灵活就业', '养老保险', '参保状态', '未参保'].join('\n')
    const hints = parseOfficialProfileHints(text)
    expect(hints.insuredName).toBe('李春川')
    expect(hints.insuredType).toBe('flexible')
    expect(hints.pensionStatus).toBe('none')
  })

  it('登录态判定与原有口径一致', () => {
    expect(
      classifyOfficialLogin({
        url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin',
        text: '个人网厅登录 扫码登录',
      }),
    ).toBe(false)
    expect(
      classifyOfficialLogin({
        url: 'https://ggfw.jlsi.jl.gov.cn/#/index',
        text: '退出登录 个人网厅 我要办 参保信息',
      }),
    ).toBe(true)
    expect(classifyOfficialLogin({ url: 'https://ggfw.jlsi.jl.gov.cn/', text: '' })).toBeNull()
  })
})