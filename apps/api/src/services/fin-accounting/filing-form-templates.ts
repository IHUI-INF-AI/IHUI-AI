// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报表 · 行次级表样(2026-12-08 立)。
 *
 * 立因:在此之前,生成的申报表只有"计税依据 / 应纳税额"两行,备注写着
 * "行次与明细口径请在复核时补充"——等于每张表都要人从头对着电子税务局抄行次。
 * 本文件把主表的行次骨架固化成数据,系统只往语义确定的锚点行填数
 * (计税依据、应纳税额),其余行留空并标 manual,复核时补。
 *
 * 边界(重要):
 *   · 行次以国家税务总局公布的申报表表样为准,表样年度在 version 里写明;
 *   · 只填"这个数一定属于这一行"的锚点;拿不准的行一律 null,不猜、不硬塞;
 *   · 分省电子税务局的界面行号可能有差异,导出前以当地表样复核。
 */

interface TemplateLine {
  /** 行次(表样上的序号) */
  lineNo: string
  /** 行名(表样原文) */
  name: string
  /** 该行取哪个数:base=计税依据;tax=应纳税额;surtax_*=附加税费分项;null=人工补录 */
  fill: 'base' | 'tax' | 'surtax_city' | 'surtax_edu' | 'surtax_local' | null
}

interface FormTemplate {
  code: string
  name: string
  /** 表样版本(按表样年度/公告) */
  version: string
  /** 表样依据 */
  source: string
  lines: TemplateLine[]
  /** 生成时附带的提示(告诉复核人这张表还缺什么) */
  note?: string
}

const VAT_GENERAL: FormTemplate = {
  code: 'vat_main',
  name: '增值税及附加税费申报表(一般纳税人适用)· 主表',
  version: '2021 年表样',
  source: '国家税务总局公告 2021 年第 20 号及后续修订',
  lines: [
    { lineNo: '1', name: '按适用税率计税销售额', fill: 'base' },
    { lineNo: '11', name: '销项税额', fill: null },
    { lineNo: '12', name: '进项税额', fill: null },
    { lineNo: '17', name: '应抵扣税额合计', fill: null },
    { lineNo: '18', name: '实际抵扣税额', fill: null },
    { lineNo: '19', name: '应纳税额', fill: 'tax' },
    { lineNo: '20', name: '期末留抵税额', fill: null },
    { lineNo: '24', name: '应纳税额合计', fill: 'tax' },
    { lineNo: '32', name: '期末未缴税额', fill: null },
    { lineNo: '34', name: '本期应补(退)税额', fill: 'tax' },
  ],
  note:
    '一般纳税人口径:第 1 行取计税销售额,第 19/24/34 行取本期应纳税额;' +
    '销项/进项/留抵等行次需按附表核对后人工补录,系统不代填。',
}

const VAT_2027: FormTemplate = {
  code: 'vat_2027',
  name: '增值税及附加税费申报表主表(2027 新版)',
  version: '2027-01-01 起施行(国家税务总局公告 2026 年第 24 号)',
  source: '国家税务总局公告 2026 年第 24 号附件 1',
  lines: [
    { lineNo: '0A00', name: '全部销售额', fill: 'base' },
    { lineNo: '0A00a', name: '其中:线上交易销售额', fill: null },
    { lineNo: '0B01', name: '销项税额', fill: 'tax' },
    { lineNo: '0B02', name: '进项税额', fill: null },
    { lineNo: '0B03', name: '上期留抵税额', fill: null },
    { lineNo: '0B04', name: '进项税额转出', fill: null },
    { lineNo: '0B05', name: '应抵扣税额合计(0B05=0B02+0B03-0B04)', fill: null },
    { lineNo: '0B06', name: '实际抵扣税额', fill: null },
    { lineNo: '0B07', name: '按一般计税方法计算的应纳税额(0B07=0B01-0B06)', fill: null },
    { lineNo: '0B08', name: '期末留抵税额(0B08=0B05-0B06)', fill: null },
    { lineNo: '0B09', name: '加计抵减额', fill: null },
    { lineNo: '0B10', name: '按简易计税方法计算的应纳税额', fill: null },
    { lineNo: '0B11', name: '应纳税额减征额', fill: null },
    { lineNo: '0B20', name: '应纳税额合计(0B20=0B07-0B09+0B10-0B11)', fill: 'tax' },
    { lineNo: '0C01', name: '本期抵减预缴税额(0C01≤0B20)', fill: null },
    { lineNo: '0C02', name: '本期应补(退)税额(0C02=0B20-0C01)', fill: 'tax' },
    { lineNo: '0D01', name: '城市维护建设税本期应补(退)税额', fill: 'surtax_city' },
    { lineNo: '0D02', name: '教育费附加本期应补(退)费额', fill: 'surtax_edu' },
    { lineNo: '0D03', name: '地方教育附加本期应补(退)费额', fill: 'surtax_local' },
  ],
  note:
    '2027 新版主表:0A00 取销售额,0B01/0B20/0C02 取本期应纳税额,' +
    '0D01-0D03 按增值税税额 7%/3%/2% 减半自动计算;' +
    '附列资料(一)(二)(三)与业务信息表按新版表样另行生成复核,不能只拿主表报。',
}

const VAT_SMALL: FormTemplate = {
  code: 'vat_small',
  name: '增值税及附加税费申报表(小规模纳税人适用)',
  version: '2021 年表样(2026-02-01 调整后)',
  source: '国家税务总局公告 2021 年第 20 号、2026 年第 6 号及后续修订',
  lines: [
    { lineNo: '1', name: '应征增值税不含税销售额(3% 征收率)', fill: 'base' },
    { lineNo: '2', name: '增值税专用发票不含税销售额', fill: null },
    { lineNo: '3', name: '其他增值税发票不含税销售额', fill: null },
    { lineNo: '4', name: '应征增值税不含税销售额(5% 征收率)', fill: null },
    { lineNo: '5', name: '增值税专用发票不含税销售额(5%)', fill: null },
    { lineNo: '6', name: '其他增值税发票不含税销售额(5%)', fill: null },
    { lineNo: '7', name: '销售使用过的固定资产不含税销售额(7≥8)', fill: null },
    { lineNo: '8', name: '其中:其他增值税发票不含税销售额', fill: null },
    { lineNo: '9', name: '免税销售额(9=10+11+12)', fill: null },
    { lineNo: '10', name: '其中:小微企业免税销售额', fill: null },
    { lineNo: '11', name: '未达起征点销售额', fill: null },
    { lineNo: '12', name: '其他免税销售额', fill: null },
    { lineNo: '13', name: '出口免税销售额(13≥14)', fill: null },
    { lineNo: '14', name: '其中:其他增值税发票不含税销售额', fill: null },
    { lineNo: '15', name: '本期应纳税额', fill: 'tax' },
    { lineNo: '16', name: '本期应纳税额减征额', fill: null },
    { lineNo: '17', name: '本期免税额', fill: null },
    { lineNo: '18', name: '其中:小微企业免税额', fill: null },
    { lineNo: '19', name: '未达起征点免税额', fill: null },
    { lineNo: '20', name: '应纳税额合计(20=15-16)', fill: 'tax' },
    { lineNo: '21', name: '本期预缴税额', fill: null },
    { lineNo: '22', name: '本期应补(退)税额(22=20-21)', fill: 'tax' },
    { lineNo: '23', name: '城市维护建设税本期应补(退)税额', fill: 'surtax_city' },
    { lineNo: '24', name: '教育费附加本期应补(退)费额', fill: 'surtax_edu' },
    { lineNo: '25', name: '地方教育附加本期应补(退)费额', fill: 'surtax_local' },
  ],
  note:
    '小规模口径:第 1 行取不含税销售额,第 15/20/22 行取本期应纳税额;' +
    '附加税费第 23/24/25 行按增值税税额的 7%/3%/2% 减半(六税两费)自动计算;' +
    '免税销售额、减征额、预缴额等行次须按票表人工复核。',
}

const SURTAX: FormTemplate = {
  code: 'surtax_main',
  name: '增值税及附加税费申报表 · 附列资料(附加税费)',
  version: '2021 年表样',
  source: '国家税务总局公告 2021 年第 20 号',
  lines: [
    { lineNo: '1', name: '计税(费)依据(增值税税额 + 消费税税额)', fill: 'base' },
    { lineNo: '2', name: '城市维护建设税', fill: null },
    { lineNo: '3', name: '教育费附加', fill: null },
    { lineNo: '4', name: '地方教育附加', fill: null },
    { lineNo: '5', name: '合计', fill: 'tax' },
  ],
  note: '附加税费合计取应纳税额;城建税/教育费附加/地方教育附加按当地税率分项补录。',
}

const CIT_A: FormTemplate = {
  code: 'cit_a',
  name: '企业所得税月(季)度预缴纳税申报表(A 类)',
  version: '2021 年版',
  source: '国家税务总局公告 2021 年第 3 号及后续修订',
  lines: [
    { lineNo: '1', name: '营业收入', fill: null },
    { lineNo: '2', name: '营业成本', fill: null },
    { lineNo: '3', name: '利润总额', fill: null },
    { lineNo: '4', name: '加:特定业务计算的应纳税所得额', fill: null },
    { lineNo: '5', name: '减:不征税收入', fill: null },
    { lineNo: '6', name: '减:资产加速折旧、摊销(扣除)调减额', fill: null },
    { lineNo: '7', name: '减:免税收入、减计收入、加计扣除', fill: null },
    { lineNo: '8', name: '减:所得减免', fill: null },
    { lineNo: '9', name: '减:弥补以前年度亏损', fill: null },
    { lineNo: '10', name: '实际利润额', fill: null },
    { lineNo: '11', name: '税率(25%)', fill: null },
    { lineNo: '12', name: '应纳所得税额', fill: null },
    { lineNo: '13', name: '减:减免所得税额', fill: null },
    { lineNo: '14', name: '减:实际已缴纳所得税额', fill: null },
    { lineNo: '15', name: '本期应补(退)所得税额', fill: 'tax' },
  ],
  note: '利润总额及以下行次必须按账/表人工补录;系统只把本期应补(退)落在第 15 行。',
}

const STAMP: FormTemplate = {
  code: 'stamp_main',
  name: '财产和行为税纳税申报表 · 印花税税源明细',
  version: '2021 年合并申报表样',
  source: '国家税务总局公告 2021 年第 9 号',
  lines: [
    { lineNo: '1', name: '计税依据(应税凭证金额)', fill: 'base' },
    { lineNo: '2', name: '税率', fill: null },
    { lineNo: '3', name: '应纳税额', fill: 'tax' },
  ],
  note: '按应税凭证类别分行时,本表只保留合计口径;明细行人工按税目拆分。',
}

const CIT_ANNUAL: FormTemplate = {
  code: 'cit_annual',
  name: '企业所得税年度纳税申报表(A 类)',
  version: '2021 年版',
  source: '国家税务总局公告 2021 年第 3 号及后续修订',
  lines: [
    { lineNo: '1', name: '营业收入', fill: null },
    { lineNo: '2', name: '营业成本', fill: null },
    { lineNo: '3', name: '利润总额', fill: null },
    { lineNo: '4', name: '纳税调整增加额', fill: null },
    { lineNo: '5', name: '纳税调整减少额', fill: null },
    { lineNo: '6', name: '免税收入、减计收入及加计扣除', fill: null },
    { lineNo: '7', name: '所得减免', fill: null },
    { lineNo: '8', name: '弥补以前年度亏损', fill: null },
    { lineNo: '9', name: '应纳税所得额', fill: 'base' },
    { lineNo: '10', name: '税率(25%)', fill: null },
    { lineNo: '11', name: '应纳所得税额', fill: null },
    { lineNo: '12', name: '减免所得税额', fill: null },
    { lineNo: '13', name: '实际已缴纳所得税额', fill: null },
    { lineNo: '14', name: '本期应补(退)所得税额', fill: 'tax' },
  ],
  note:
    '年度汇算:第 9 行取应纳税所得额,第 14 行取本期应补(退);纳税调整/亏损弥补等行次须按账表人工复核。',
}

const TEMPLATES: readonly FormTemplate[] = [
  VAT_GENERAL,
  VAT_SMALL,
  VAT_2027,
  SURTAX,
  CIT_A,
  CIT_ANNUAL,
  STAMP,
]

/** 按表代号取表样;没有表样返回 null(调用方保持最小两行口径,不硬套) */
export function templateFor(formCode: string): FormTemplate | null {
  const code = formCode.trim().toLowerCase()
  if (code === 'vat_small') return VAT_SMALL
  return TEMPLATES.find((t) => t.code === code) ?? null
}

interface MaterializedLine {
  code: string
  lineNo: string
  name: string
  amount: number | null
  /** task=系统取数;manual=待人工补录 */
  source: 'task' | 'manual'
  /** 锚点口径:base/tax 为硬口径;surtax_* 为按 7%/3%/2% 估算、可按当地税率调整 */
  anchor: TemplateLine['fill']
}

/** 把任务数落到表样锚点行;非锚点行 amount=null 且 source=manual */
export function materializeLines(
  template: FormTemplate,
  amounts: { base: number | null; tax: number | null },
): MaterializedLine[] {
  const round2 = (n: number) => Math.round(n * 100) / 100
  return template.lines.map((line) => {
    const anchor = (amount: number | null): MaterializedLine => ({
      code: `line_${line.lineNo}`,
      lineNo: line.lineNo,
      name: line.name,
      amount,
      source: 'task' as const,
      anchor: line.fill,
    })
    if (line.fill === 'base') return anchor(amounts.base)
    if (line.fill === 'tax') return anchor(amounts.tax)
    if (line.fill === 'surtax_city') {
      return anchor(amounts.tax === null ? null : round2(amounts.tax * 0.07 * 0.5))
    }
    if (line.fill === 'surtax_edu') {
      return anchor(amounts.tax === null ? null : round2(amounts.tax * 0.03 * 0.5))
    }
    if (line.fill === 'surtax_local') {
      return anchor(amounts.tax === null ? null : round2(amounts.tax * 0.02 * 0.5))
    }
    return {
      code: `line_${line.lineNo}`,
      lineNo: line.lineNo,
      name: line.name,
      amount: null,
      source: 'manual' as const,
      anchor: null,
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠