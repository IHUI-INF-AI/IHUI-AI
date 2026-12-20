// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 隐私脱敏内置上下文模型（2026-12-20，对标 Magpie 本地隐私模型权重内置）。
 *
 * 不依赖外部进程或下载：把权重表直接内嵌在代码里（零磁盘、零网络、零费用），
 * 出站脱敏时在规则版之后补充识别人名 / 住址 / 密码 / 工号等上下文敏感隐私。
 *
 * 模型形态：候选片段抽取 + 线性打分（cue / 字符构成 / 长度 / 否定词特征加权求和）。
 * 输出仍走与外部本机模型完全相同的 `PrivacyLocalEntity[]` 契约与 `maskMinedEntities`
 * 占位符还原链路，不新增第二套脱敏实现。
 *
 * 配置：
 * - `RELAY_PRIVACY_BUILTIN_MODEL=0|false|off|no` 可关闭内置模型（默认开启）
 * - 仍可同时配置 `RELAY_PRIVACY_LOCAL_MODEL_URL` 调用更强的外部本机模型；
 *   内置模型只做补充，不改变外部模型配置错误时的 fail-closed 口径。
 */
import type { LocalPrivacyEntityKind, PrivacyLocalEntity } from './relay-privacy-local-model.js'

export interface BuiltinPrivacyModelWeights {
  version: string
  threshold: number
  /** 类别基础分：候选由该类的上下文/结构抽取器产出时给的基础置信 */
  baseByKind: Record<LocalPrivacyEntityKind, number>
  /** 类别 cue 特征权重（每个命中累加；负分用于常见误报词） */
  features: Record<LocalPrivacyEntityKind, Record<string, number>>
}

/** 内嵌权重表（唯一真相源；调整识别口味只改这里）。 */
export const BUILTIN_PRIVACY_MODEL_WEIGHTS: BuiltinPrivacyModelWeights = {
  version: 'builtin-privacy-context-1.0.0',
  threshold: 1.2,
  baseByKind: { password: 1.4, address: 1.2, person: 1.3, other: 1.5 },
  features: {
    password: {
      hasDigit: 0.8,
      hasAsciiLetter: 0.6,
      mixedAlnum: 0.5,
      lenGe6: 0.4,
      lenGe10: 0.3,
      onlyCjk: -1.2,
      stopword: -3.0,
      placeholder: -5.0,
    },
    address: {
      placeSuffix: 1.5,
      multiPlaceSuffix: 0.6,
      hasNumber: 0.6,
      lenGe6: 0.4,
      lenGe12: 0.3,
      stopword: -3.0,
      placeholder: -5.0,
    },
    person: {
      validSurname: 1.4,
      len2or3: 0.6,
      cueBefore: 1.2,
      personalFollow: 1.2,
      stopword: -3.5,
      commonWord: -2.5,
      placeholder: -5.0,
    },
    other: {
      hasDigit: 0.8,
      hasAsciiLetter: 0.5,
      mixedAlnum: 0.5,
      lenGe5: 0.5,
      lenGe8: 0.3,
      stopword: -3.0,
      placeholder: -5.0,
    },
  },
}

const COMMON_SURNAMES =
  '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章云苏潘葛奚范彭郎鲁韦昌马苗凤花方俞任袁柳酆鲍史唐费廉岑薛雷贺倪汤滕殷罗毕郝邬安常乐于时傅皮卞齐康伍余元卜顾孟平黄和穆萧尹姚邵湛汪祁毛禹狄米贝明臧计伏成戴谈宋茅庞熊纪舒屈项祝董梁杜阮蓝闵席季麻强贾路娄危江童颜郭梅盛林刁钟徐邱骆高夏蔡田樊胡凌霍虞万支柯昝管卢莫经房裘缪干解应宗丁宣贲邓郁单杭洪包诸左石崔吉钮龚程嵇邢滑裴陆荣翁荀羊於惠甄曲家封芮羿储靳汲邴糜松井段富巫乌焦巴弓牧隗山谷车侯宓蓬全郗班仰秋仲伊宫宁仇栾暴甘钭厉戎祖武符刘景詹束龙叶幸司韶郜黎蓟薄印宿白怀蒲邰从鄂索咸籍赖卓蔺屠蒙池乔阴郁胥能苍双闻莘党翟谭贡劳逄姬申扶堵冉宰郦雍却璩桑桂濮牛寿通边扈燕冀郏浦尚农温别庄晏柴瞿阎充慕连茹习宦艾鱼容向古易慎戈廖庾终暨居衡步都耿满弘匡国文寇广禄阙东欧殳沃利蔚越夔隆师巩厍聂晁勾敖融冷訾辛阚那简饶空曾毋沙乜养鞠须丰巢关蒯相查后荆红游竺权逯盖益桓公'

const COMMON_NON_NAME_WORDS = new Set([
  '我们', '你们', '他们', '她们', '咱们', '自己', '大家', '别人', '有人', '没人',
  '什么', '怎么', '怎样', '为什么', '哪里', '哪个', '哪些', '这里', '那里', '这个', '那个',
  '这些', '那些', '这样', '那样', '多少', '几个', '一下', '一些', '一个', '没有', '不是',
  '可以', '不能', '不会', '不要', '需要', '应该', '已经', '现在', '今天', '明天', '昨天',
  '时间', '时候', '问题', '方法', '情况', '内容', '信息', '公司', '系统', '用户', '客户',
  '地址', '电话', '邮箱', '密码', '账号', '住址', '姓名', '名字', '联系', '联系人', '负责',
  '工作', '生活', '学习', '项目', '任务', '结果', '原因', '数据', '文件', '资料', '消息',
  '谢谢', '你好', '您好', '请问', '麻烦', '帮忙', '管理员', '默认', '测试', '示例',
])

const PASSWORD_STOPWORDS = new Set([
  '多少', '什么', '哪里', '几位', '忘了', '忘记', '错误', '不正确', '不对', '是什么',
  '是多少', '未知', '空', '无', '一样', '不同', '正确', '错误了', '提示', '输入', '重置',
])

const OTHER_STOPWORDS = new Set(['多少', '什么', '哪里', '未知', '无', '空', '忘了', '忘记', '错误', '不对', '待定'])

const ADDRESS_SUFFIXES = ['省', '自治区', '市', '区', '县', '镇', '乡', '村', '屯', '街道', '街', '路', '道', '巷', '弄', '号', '院', '栋', '幢', '单元', '室', '楼', '层', '小区', '大厦', '广场', '花园', '公寓', '社区', '开发区', '新区']

const PERSONAL_FOLLOW_RE = /^(?:的(?:住址|地址|电话|手机号?|邮箱|公司|账号|帐号|密码|工号|身份证|家|车|订单|合同|快递|收货|妻子|丈夫|孩子|父母)|先生|女士|老师|经理|医生|律师)/

interface Candidate {
  kind: LocalPrivacyEntityKind
  text: string
  start: number
  end: number
  score: number
}

function envFlagOff(env: Record<string, string | undefined>): boolean {
  const v = String(env.RELAY_PRIVACY_BUILTIN_MODEL ?? '').trim().toLowerCase()
  return v === '0' || v === 'false' || v === 'off' || v === 'no'
}

export function isBuiltinPrivacyModelEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return !envFlagOff(env)
}

function countMatches(text: string, re: RegExp): number {
  const m = text.match(re)
  return m ? m.length : 0
}

function isPlaceholderLike(text: string): boolean {
  return /\{\{[A-Z0-9_]+_\d+\}\}/.test(text) || text.includes('{{') || text.includes('}}')
}

function hasStopword(words: ReadonlySet<string>, text: string): boolean {
  if (words.has(text)) return true
  for (const w of words) {
    if (w.length >= 2 && text.includes(w)) return true
  }
  return false
}

/** 线性打分（导出供单测钉死权重行为）。 */
export function scoreBuiltinCandidate(
  kind: LocalPrivacyEntityKind,
  text: string,
  ctx: { cueBefore?: boolean; personalFollow?: boolean } = {},
  weights: BuiltinPrivacyModelWeights = BUILTIN_PRIVACY_MODEL_WEIGHTS,
): number {
  const w = weights.features[kind]
  let score = weights.baseByKind[kind]
  const add = (key: string, cond: boolean) => {
    if (cond) score += w[key] ?? 0
  }
  const len = [...text].length
  const digits = countMatches(text, /\d/g)
  const asciiLetters = countMatches(text, /[A-Za-z]/g)
  const cjk = countMatches(text, /[\u4e00-\u9fa5]/g)
  const placeSuffixCount = ADDRESS_SUFFIXES.reduce((acc, s) => acc + (text.includes(s) ? 1 : 0), 0)

  if (kind === 'password') {
    add('hasDigit', digits > 0)
    add('hasAsciiLetter', asciiLetters > 0)
    add('mixedAlnum', digits > 0 && asciiLetters > 0)
    add('lenGe6', len >= 6)
    add('lenGe10', len >= 10)
    add('onlyCjk', cjk === len && len > 0)
    add('stopword', hasStopword(PASSWORD_STOPWORDS, text))
  } else if (kind === 'address') {
    add('placeSuffix', placeSuffixCount >= 1)
    add('multiPlaceSuffix', placeSuffixCount >= 2)
    add('hasNumber', digits > 0)
    add('lenGe6', len >= 6)
    add('lenGe12', len >= 12)
    add('stopword', hasStopword(new Set(['什么', '哪里', '多少', '怎么', '这里', '那里', '上面', '下面']), text))
  } else if (kind === 'person') {
    const surname = text.length >= 2 ? text[0] : ''
    add('validSurname', COMMON_SURNAMES.includes(surname))
    add('len2or3', len === 2 || len === 3)
    add('cueBefore', Boolean(ctx.cueBefore))
    add('personalFollow', Boolean(ctx.personalFollow))
    add('stopword', hasStopword(COMMON_NON_NAME_WORDS, text))
    add('commonWord', COMMON_NON_NAME_WORDS.has(text))
  } else {
    add('hasDigit', digits > 0)
    add('hasAsciiLetter', asciiLetters > 0)
    add('mixedAlnum', digits > 0 && asciiLetters > 0)
    add('lenGe5', len >= 5)
    add('lenGe8', len >= 8)
    add('stopword', hasStopword(OTHER_STOPWORDS, text))
  }
  add('placeholder', isPlaceholderLike(text))
  return Math.round(score * 1000) / 1000
}

function pushCandidate(
  out: Candidate[],
  kind: LocalPrivacyEntityKind,
  rawText: string,
  start: number,
  ctx: { cueBefore?: boolean; personalFollow?: boolean } = {},
): void {
  const text = rawText.trim()
  if (!text || text.length < 2 || text.length > 100) return
  const offset = rawText.indexOf(text)
  const realStart = start + (offset >= 0 ? offset : 0)
  const score = scoreBuiltinCandidate(kind, text, ctx)
  if (score < BUILTIN_PRIVACY_MODEL_WEIGHTS.threshold) return
  out.push({ kind, text, start: realStart, end: realStart + text.length, score })
}

function collectPasswordCandidates(text: string, out: Candidate[]): void {
  const patterns: Array<{ re: RegExp; group: number }> = [
    { re: /["'“”]?(?:密码|口令|通行码|passwd|password|pwd|pin\s*码|解锁码|登录密码|支付密码)["'“”]?\s*(?:是|为|:|：|=|＝)\s*["'“”]?([^\s"'“”，,。；;]{4,64})/gi, group: 1 },
    { re: /(?:密码|口令|passwd|password|pwd)\s+["'“”]?([A-Za-z0-9!@#$%^&*_.\-]{4,64})/gi, group: 1 },
  ]
  for (const { re, group } of patterns) {
    for (const m of text.matchAll(re)) {
      const value = m[group]
      if (!value) continue
      const start = (m.index ?? 0) + m[0].lastIndexOf(value)
      pushCandidate(out, 'password', value, start, { cueBefore: true })
    }
  }
}

function collectAddressCandidates(text: string, out: Candidate[]): void {
  const structured: RegExp[] = [
    /[^\s，。；,;的住址]{2,4}市[\u4e00-\u9fa5]{1,6}(?:区|县)[\u4e00-\u9fa5A-Za-z0-9]{1,14}(?:路|街|道|巷|弄|大道)[A-Za-z0-9\-]{0,8}\d+号(?:[\u4e00-\u9fa5A-Za-z0-9\-]{0,12}(?:栋|幢|单元|楼|层|室))*?/g,
    /[^\s，。；,;的住址]{2,8}(?:省|自治区)[\u4e00-\u9fa5]{1,8}市[\u4e00-\u9fa5]{1,8}(?:区|县)[\u4e00-\u9fa5A-Za-z0-9]{1,16}(?:路|街|道|巷|弄|大道)[A-Za-z0-9\-]{0,8}\d+号(?:[\u4e00-\u9fa5A-Za-z0-9\-]{0,12}(?:栋|幢|单元|楼|层|室))*?/g,
    /[^\s，。；,;的住址]{2,8}(?:省|自治区)[\u4e00-\u9fa5]{1,8}市[\u4e00-\u9fa5]{1,8}(?:区|县)[\u4e00-\u9fa50-9A-Za-z]{2,18}(?:小区|花园|大厦|广场|公寓|社区|村|屯)(?:[\u4e00-\u9fa50-9A-Za-z\-]{0,16}(?:栋|幢|单元|楼|室))*?/g,
  ]
  for (const re of structured) {
    for (const m of text.matchAll(re)) {
      pushCandidate(out, 'address', m[0], m.index ?? 0, { cueBefore: false })
    }
  }
  const cueRe = /(?:地址|住址|家住|住在|位于|坐落于|收货地址|户籍地|籍贯|寄到|送到|发到)\s*(?:是|为|在|:|：)?\s*([^\s，。；,;！!？?]{4,60}?)(?=发给|发送|寄给|联系|电话|手机|邮箱|密码|收件|的|$|[\s，。；,;！!？?])/g
  for (const m of text.matchAll(cueRe)) {
    const value = m[1]
    if (!value) continue
    const start = (m.index ?? 0) + m[0].lastIndexOf(value)
    pushCandidate(out, 'address', value, start, { cueBefore: true })
  }
}

function collectPersonCandidates(text: string, out: Candidate[]): void {
  const cuePatterns: RegExp[] = [
    /(?:我叫|名字叫?|姓名是|姓名[:：]|联系人[:：]?|收件人[:：]?|寄件人[:：]?|负责人[:：]?|经办人[:：]?|申请人[:：]?|患者[:：]?|同事|朋友)\s*([\u4e00-\u9fa5]{2,4})/g,
    /(?:联系|通知|找|发给|抄送|问一下|请教|麻烦)\s*([\u4e00-\u9fa5]{2,4})(?=$|[\s，。,.!?！？、；;来去处理确认一下帮忙])/g,
    /([\u4e00-\u9fa5]{2,4})(?=的(?:住址|地址|电话|手机号?|邮箱|公司|账号|帐号|密码|工号|身份证|家|车|订单|合同|快递|收货|妻子|丈夫|孩子|父母)|先生|女士|老师|经理|医生|律师)/g,
  ]
  for (const re of cuePatterns) {
    for (const m of text.matchAll(re)) {
      const raw = m[1]
      if (!raw) continue
      const start = (m.index ?? 0) + m[0].lastIndexOf(raw)
      const following = text.slice(start + raw.length, start + raw.length + 8)
      const cueBefore = start > 0 && /(?:我叫|名字叫?|姓名|联系人|收件人|寄件人|负责人|经办人|申请人|患者|同事|朋友|联系|通知|找|发给|抄送|问一下|请教|麻烦)/.test(text.slice(Math.max(0, start - 6), start))
      pushCandidate(out, 'person', raw, start, {
        cueBefore,
        personalFollow: PERSONAL_FOLLOW_RE.test(following),
      })
    }
  }
}

function collectOtherCandidates(text: string, out: Candidate[]): void {
  const patterns: RegExp[] = [
    /(?:工号|员工号|客户号|会员号|账号|帐号|订单号|合同号|项目编号|编号|序列号|设备号|车牌号|护照号|社保号|医保号|学号)\s*(?:是|为|:|：|=|＝)?\s*["'“”]?([A-Za-z0-9][A-Za-z0-9_\-]{2,32})/g,
    /(?:车牌号?|车牌)\s*(?:是|为|:|：)?\s*([\u4e00-\u9fa5][A-Z][A-Z0-9]{4,6})/g,
  ]
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      const value = m[1]
      if (!value) continue
      const start = (m.index ?? 0) + m[0].lastIndexOf(value)
      pushCandidate(out, 'other', value, start, { cueBefore: true })
    }
  }
}

function overlaps(a: Candidate, b: Candidate): boolean {
  return a.start < b.end && b.start < a.end
}

/**
 * 内置上下文模型：从文本中抽取规则漏掉的人名/住址/密码/其它敏感实体。
 * 纯函数、确定性、零 I/O；同一类别重复片段去重并保留首次出现位置。
 */
export function minePrivacyWithBuiltinModel(
  text: string,
  options: { env?: Record<string, string | undefined> } = {},
): PrivacyLocalEntity[] {
  const env = options.env ?? process.env
  if (!text.trim() || !isBuiltinPrivacyModelEnabled(env)) return []
  const rawCandidates: Candidate[] = []
  collectPasswordCandidates(text, rawCandidates)
  collectAddressCandidates(text, rawCandidates)
  collectPersonCandidates(text, rawCandidates)
  collectOtherCandidates(text, rawCandidates)

  const priority: Record<LocalPrivacyEntityKind, number> = { password: 4, address: 3, person: 2, other: 1 }
  rawCandidates.sort((a, b) => b.score - a.score || priority[b.kind] - priority[a.kind] || a.start - b.start)
  const accepted: Candidate[] = []
  for (const c of rawCandidates) {
    if (accepted.some((a) => overlaps(a, c))) continue
    if (accepted.some((a) => a.kind === c.kind && a.text === c.text)) continue
    accepted.push(c)
  }
  accepted.sort((a, b) => a.start - b.start)
  return accepted.map((c) => ({ kind: c.kind, text: c.text }))
}