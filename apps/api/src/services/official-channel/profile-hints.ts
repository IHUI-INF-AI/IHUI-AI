/**
 * 官方个人网厅页面文本解析(2026-12-19)。
 *
 * 只做纯文本规则解析,不连浏览器、不写库:把「人社/医保个人网厅」已登录页面里
 * 明确带字段名的参保信息识别出来,交给路由合并进参保档案。
 *
 * 安全边界:
 *   - 带星号脱敏的身份证号一律不收,绝不把脱敏串写进档案;
 *   - 参保类型只认带「参保类型/人员类别/参保身份」等字段名的值,菜单里出现
 *     「灵活就业人员暂停缴费」不算参保类型;
 *   - 险种状态只认养老/医疗关键字附近带「参保状态/缴费状态」字段名的值。
 */

export type OfficialInsuredType = 'unit' | 'flexible' | 'resident'
export type OfficialInsuranceStatus = 'active' | 'suspended' | 'none'

export interface OfficialProfileHints {
  insuredName?: string
  insuredIdCard?: string
  insuredPhone?: string
  insuredType?: OfficialInsuredType
  regionName?: string
  pensionStatus?: OfficialInsuranceStatus
  medicalStatus?: OfficialInsuranceStatus
  pensionBase?: string
  medicalBase?: string
  startMonth?: string
  /** 本次识别到的字段名(中文),供页面提示与审计留痕 */
  detectedFields: string[]
}

export interface OfficialPageInfo {
  url?: string
  title?: string
  text?: string
}

/** 判断官方页面是已登录、登录页还是看不出来;与登录态探测共用同一口径 */
export function classifyOfficialLogin(info: OfficialPageInfo): boolean | null {
  const url = info.url ?? ''
  const text = info.text ?? ''
  const urlLooksLogin = /(?:personLogin|unitLogin|\/login(?:[/?#]|$)|#\/login)/i.test(url)
  const hasLoginPrompt =
    /扫码登录|统一身份认证|请先登录|请登录后|立即登录|验证码登录|用户登录|账号登录|登录账号/.test(text)
  const hasLoggedInMarker =
    /退出登录|退出系统|我的办件|我要办|个人网厅|单位网厅|用户中心|个人中心|业务办理|参保信息/.test(text)
  if (urlLooksLogin || /扫码登录|统一身份认证/.test(text)) return false
  if (hasLoggedInMarker && !hasLoginPrompt) return true
  if (hasLoginPrompt) return false
  return null
}

function firstMatch(text: string, patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const matched = pattern.exec(text)
    const value = matched?.[1]?.trim()
    if (value) return value
  }
  return undefined
}

function classifyInsuredType(raw: string): OfficialInsuredType | undefined {
  if (/灵活就业/.test(raw)) return 'flexible'
  if (/城乡居民|城镇居民|居民医保|居民养老/.test(raw)) return 'resident'
  if (/单位职工|企业职工|机关事业|事业单位|职工/.test(raw)) return 'unit'
  return undefined
}

function mapInsuranceStatus(raw: string): OfficialInsuranceStatus | undefined {
  if (/未参保|未参加|无参保|未缴费/.test(raw)) return 'none'
  if (/暂停|停保|中断|终止|冻结|注销/.test(raw)) return 'suspended'
  if (/正常|参保缴费|在缴|正常缴费|缴费中|在职/.test(raw)) return 'active'
  return undefined
}

function detectStatus(text: string, keywordPattern: string): OfficialInsuranceStatus | undefined {
  const patterns = [
    new RegExp(
      `(?:${keywordPattern})[^。；;\\n]{0,40}?(?:参保状态|缴费状态|状态)\\s*[：:]?\\s*([\\u4e00-\\u9fa5]{2,10})`,
    ),
    new RegExp(
      `(?:${keywordPattern})[\\s\\S]{0,30}?(?:参保状态|缴费状态|状态)\\s*[：:]?\\s*([\\u4e00-\\u9fa5]{2,10})`,
    ),
  ]
  for (const pattern of patterns) {
    const matched = pattern.exec(text)
    const value = matched?.[1]
    if (!value) continue
    const status = mapInsuranceStatus(value)
    if (status) return status
  }
  return undefined
}

function normalizeMonth(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const matched = raw.match(/(\d{4})\s*[-/年.]\s*(\d{1,2})/)
  if (!matched) return undefined
  const year = Number(matched[1])
  const month = Number(matched[2])
  if (!Number.isInteger(year) || year < 1990 || year > 2100 || month < 1 || month > 12) return undefined
  return `${year}-${String(month).padStart(2, '0')}`
}

export function parseOfficialProfileHints(text: string): OfficialProfileHints {
  const detectedFields: string[] = []
  const hints: OfficialProfileHints = { detectedFields }

  const rawName = firstMatch(text, [
    /(?:参保人姓名|参保人员姓名|人员姓名|姓名)\s*[：:]\s*([\u4e00-\u9fa5·]{2,8}?)(?=\s|性别|民族|出生|证件|身份|手机|联系|参保|住址|$)/m,
    /(?:参保人姓名|参保人员姓名|人员姓名|姓名)\s*\n\s*([\u4e00-\u9fa5·]{2,8}?)(?=\s|性别|民族|出生|证件|身份|手机|联系|参保|住址|$)/m,
  ])
  if (rawName && !/^(?:参保|人员|姓名|身份|手机|个人|单位|信息)/.test(rawName)) {
    hints.insuredName = rawName
    detectedFields.push('姓名')
  }

  const rawIdCard = firstMatch(text, [
    /(?:身份证号码|身份证号|公民身份号码|证件号码|证件号)\s*[：:]\s*([0-9]{17}[0-9Xx]|[0-9]{15})(?![0-9Xx*])/,
  ])
  if (rawIdCard && /^(\d{15}|\d{17}[\dXx])$/.test(rawIdCard)) {
    hints.insuredIdCard = rawIdCard.toUpperCase()
    detectedFields.push('身份证号')
  }

  const rawPhone = firstMatch(text, [
    /(?:预留手机号|参保手机号|本人手机号|手机号码|手机号)\s*[：:]\s*(1[3-9]\d{9})(?!\d)/,
  ])
  if (rawPhone) {
    hints.insuredPhone = rawPhone
    detectedFields.push('手机号')
  }

  const rawType = firstMatch(text, [
    /(?:参保类型|人员类别|人员类型|参保身份|参保人群|身份类别)\s*[：:]\s*([^\n，,。；;]{2,30})/,
    /(?:参保类型|人员类别|人员类型|参保身份|参保人群|身份类别)\s*\n\s*([^\n，,。；;]{2,30})/,
  ])
  const insuredType = rawType ? classifyInsuredType(rawType) : undefined
  if (insuredType) {
    hints.insuredType = insuredType
    detectedFields.push('参保类型')
  }

  const regionName = firstMatch(text, [
    /(?:参保地|参保地区|参保所属地|所属统筹区|统筹区|参保所属经办机构|经办机构)\s*[：:]\s*([\u4e00-\u9fa5]{2,12}?(?:市|县|区|州|盟))/,
    /(?:参保地|参保地区|参保所属地|所属统筹区|统筹区)\s*\n\s*([\u4e00-\u9fa5]{2,12}?(?:市|县|区|州|盟))/,
  ])
  if (regionName) {
    hints.regionName = regionName
    detectedFields.push('参保地')
  }

  const pensionStatus = detectStatus(text, '养老保险|养老')
  if (pensionStatus) {
    hints.pensionStatus = pensionStatus
    detectedFields.push('养老参保状态')
  }
  const medicalStatus = detectStatus(text, '医疗保险|医疗|医保')
  if (medicalStatus) {
    hints.medicalStatus = medicalStatus
    detectedFields.push('医疗参保状态')
  }

  const pensionBase = firstMatch(text, [
    /(?:养老保险|养老)(?:月)?(?:缴费)?基数\s*[：:]\s*(\d+(?:\.\d{1,2})?)/,
    /养老基数\s*[：:]\s*(\d+(?:\.\d{1,2})?)/,
  ])
  if (pensionBase) {
    hints.pensionBase = pensionBase
    detectedFields.push('养老基数')
  }
  const medicalBase = firstMatch(text, [
    /(?:医疗保险|医疗)(?:月)?(?:缴费)?基数\s*[：:]\s*(\d+(?:\.\d{1,2})?)/,
    /医疗基数\s*[：:]\s*(\d+(?:\.\d{1,2})?)/,
  ])
  if (medicalBase) {
    hints.medicalBase = medicalBase
    detectedFields.push('医疗基数')
  }

  const rawStart = firstMatch(text, [
    /(?:起缴年月|起缴时间|开始缴费时间|参保时间|首次参保时间|参保年月)\s*[：:]\s*(\d{4}\s*[-/年.]\s*\d{1,2})/,
  ])
  const startMonth = normalizeMonth(rawStart)
  if (startMonth) {
    hints.startMonth = startMonth
    detectedFields.push('起缴月份')
  }

  return hints
}