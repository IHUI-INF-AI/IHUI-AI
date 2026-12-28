// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅数据接口清单(2026-12-20)。
 *
 * 这里登记的是**可被后端直接传参调用**的官方只读数据接口:
 * 每个接口明确声明路径、请求方式、参数名、参数含义、默认值与自动补全来源。
 * 个人身份类参数(psnNo / 姓名 / 证件号 / 参保关系 / 单位编号等)不要求调用方填写,
 * 后端会先从当前已登录的官方页面自动解析,再按接口要求填入。
 */
import type { OfficialChannel } from './official-domains.js'
import { invokeOfficialApiRaw, type OfficialApiCallResult } from './official-api-bridge.js'

/** 官方数据接口的预期失败(参数错误/未登录/官方页面超时),路由据此返回明确状态码与中文提示 */
export class OfficialDataApiError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(message: string, statusCode = 502, code = 'OFFICIAL_API_FAILED') {
    super(message)
    this.name = 'OfficialDataApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

type OfficialAutoField =
  | 'psnNo'
  | 'name'
  | 'certNo'
  | 'certType'
  | 'admDvsCode'
  | 'poolareaNo'
  | 'psnInsuRltsId'
  | 'insutype'
  | 'empNo'
  | 'ptcp'
  | 'mob'
  | 'insuAdmdvs'

interface OfficialApiParamDef {
  name: string
  label: string
  type: 'string' | 'number'
  required?: boolean
  auto?: OfficialAutoField
  defaultValue?: string | number
  /** 动态日期默认值:相对今天(北京时间)的天数偏移,0 表示今天,-365 表示一年前 */
  defaultDaysOffset?: number
  description?: string
}

export interface OfficialDataApiDef {
  key: string
  channel: OfficialChannel
  title: string
  description: string
  method: 'GET' | 'POST'
  path: string
  readOnly: boolean
  params: OfficialApiParamDef[]
  staticPayload?: Record<string, unknown>
  /** 返回结果中业务数据的提取路径,缺省取响应体 data 字段 */
  dataPath?: string[]
}

export interface OfficialMedicalDataContext {
  psnNo?: string
  name?: string
  certNo?: string
  certType: string
  admDvsCode?: string
  insuAdmdvs?: string
  poolareaNo?: string
  psnInsuRltsId?: string
  insutype?: string
  empNo?: string
  ptcp?: string
  mob?: string
}

const PAGE_PARAMS: OfficialApiParamDef[] = [
  { name: 'pageNum', label: '页码', type: 'number', defaultValue: 1, description: '从 1 开始' },
  { name: 'pageSize', label: '每页条数', type: 'number', defaultValue: 10, description: '建议不超过 50' },
]

const DATE_RANGE_PARAMS: OfficialApiParamDef[] = [
  { name: 'begndate', label: '开始日期', type: 'string', description: '可按 YYYY-MM-DD 传入,留空查全部' },
  { name: 'enddate', label: '结束日期', type: 'string', description: '可按 YYYY-MM-DD 传入,留空查全部' },
]

const AUTO_PSN: OfficialApiParamDef = {
  name: 'psnNo',
  label: '个人参保编号',
  type: 'string',
  auto: 'psnNo',
  description: '自动从当前登录人的参保基础信息中获取,无需手填',
}

const MEDICAL_PATHS = {
  profile: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
  insurance: '/hsa-pss-pw/web/pw/queryInsPsnList',
  contribution: '/hsa-pss-pw/web/pw/terms/queryPsnClctDetl',
  account: '/hsa-pss-pw/web/pw/terms/getAcctDetlsInfo',
  settlement: '/hsa-pss-pw/web/pw/terms/querySetlInfo',
  visits: '/hsa-pss-pw/web/pw/terms/queryMdtrtInfo',
  treatment: '/hsa-pss-pw/web/pw/terms/getPerMedTreatInfo',
  spid: '/hsa-pss-pw/web/pw/queryPsnSpidet',
  block: '/hsa-pss-pw/web/pw/terms/queryPsnTrtPausPage',
  specialDrug: '/hsa-pss-pw/web/pw/terms/querySpdrugApprFilEvt',
  referral: '/hsa-pss-pw/web/pw/terms/queryReflAppyEvt',
  maternity: '/hsa-pss-pw/web/pw/terms/matnTrtRegQuery',
  transfer: '/hsa-pss-pw/web/pw/transfer/queryTrafApplyInfoList',
  offsiteApply: '/hsa-pss-pw/web/pw/ptck/queryPageGf',
  offsiteReg: '/hsa-pss-pw/web/pw/queryOffsitePlacementRegis',
  serviceRecords: '/hsa-pss-pw/web/pw/index/queryServInfoByPage',
  employer: '/hsa-pss-pw/api/web/tax/queryTaxMgtEmpInfo',
  messages: '/hsa-pss-pw/web/pw/msg/getPwWbstCont',
  treatTypes: '/hsa-pss-pw/web/pw/terms/queryPsnTrtMedTypeList',
  collectStatus: '/hsa-pss-pw/web/pw/queryPsnClctSt',
  treatmentPage: '/hsa-pss-pw/web/pw/index/getPsnTrtInfoByPage',
  filingRecords: '/hsa-pss-pw/web/pw/index/queryPsnFilSumInfoForPage',
  treatmentParams: '/hsa-pss-pw/web/pw/index/queryPsnTrtParaAndCumList',
  indexContribution: '/hsa-pss-pw/web/pw/index/queryIndexPsnClctDetl',
  accountReturn: '/hsa-pss-pw/web/pw/terms/queryPsnAccRetnInfo',
  opspRegistration: '/hsa-pss-pw/web/pw/terms/queryOpspRegEvtPage',
} as const

export const OFFICIAL_DATA_APIS: readonly OfficialDataApiDef[] = [
  {
    key: 'medical.profile',
    channel: 'medical',
    title: '医保个人基础信息',
    description: '当前登录人的姓名、证件、参保编号、联系方式等基础信息',
    method: 'POST',
    path: MEDICAL_PATHS.profile,
    readOnly: true,
    params: [],
    staticPayload: { data: {} },
  },
  {
    key: 'medical.insurance',
    channel: 'medical',
    title: '医保参保信息列表',
    description: '当前登录人的全部医保参保关系(险种、参保状态、参保区划、单位编号等)',
    method: 'POST',
    path: MEDICAL_PATHS.insurance,
    readOnly: true,
    params: [AUTO_PSN],
  },
  {
    key: 'medical.contribution-detail',
    channel: 'medical',
    title: '医保参保缴费信息',
    description: '按页查询医保参保缴费明细',
    method: 'POST',
    path: MEDICAL_PATHS.contribution,
    readOnly: true,
    params: [
      { name: 'pageNo', label: '页码', type: 'number', defaultValue: 1 },
      { name: 'pageNum', label: '扩展页码', type: 'string', defaultValue: '' },
      { name: 'pageSize', label: '每页条数', type: 'number', defaultValue: 10 },
      { name: 'insutype', label: '险种类型', type: 'string', auto: 'insutype', defaultValue: '' },
      { name: 'name', label: '姓名', type: 'string', auto: 'name' },
      { name: 'certType', label: '证件类型', type: 'string', auto: 'certType', defaultValue: '01' },
      { name: 'certNo', label: '证件号码', type: 'string', auto: 'certNo' },
      { name: 'admDvsCode', label: '参保区划', type: 'string', auto: 'admDvsCode' },
      AUTO_PSN,
    ],
  },
  {
    key: 'medical.account-detail',
    channel: 'medical',
    title: '医保个人账户明细',
    description: '按日期范围分页查询医保个人账户收支明细',
    method: 'POST',
    path: MEDICAL_PATHS.account,
    readOnly: true,
    params: [
      { name: 'beginDate', label: '开始日期', type: 'string', defaultDaysOffset: -365 },
      { name: 'endDate', label: '结束日期', type: 'string', defaultDaysOffset: 0 },
      ...PAGE_PARAMS,
      { name: 'valiFlag', label: '有效标志', type: 'string', defaultValue: '1' },
      AUTO_PSN,
    ],
  },
  {
    key: 'medical.settlement',
    channel: 'medical',
    title: '就医购药报销信息',
    description: '按日期范围分页查询医保结算与报销记录',
    method: 'POST',
    path: MEDICAL_PATHS.settlement,
    readOnly: true,
    params: [
      { name: 'begndate', label: '开始日期', type: 'string', defaultValue: '' },
      { name: 'enddate', label: '结束日期', type: 'string', defaultValue: '' },
      AUTO_PSN,
      { name: 'valiFlag', label: '有效标志', type: 'string', defaultValue: '1' },
      { name: 'poolareaNo', label: '统筹区编号', type: 'string', auto: 'poolareaNo', defaultValue: '' },
      ...PAGE_PARAMS,
      { name: 'medType', label: '医疗类别', type: 'string', defaultValue: '' },
    ],
  },
  {
    key: 'medical.visits',
    channel: 'medical',
    title: '就医记录信息',
    description: '按时间范围分页查询门诊、住院等就医记录',
    method: 'POST',
    path: MEDICAL_PATHS.visits,
    readOnly: true,
    params: [
      { name: 'begntime', label: '开始时间', type: 'string', defaultValue: '' },
      { name: 'endtime', label: '结束时间', type: 'string', defaultValue: '' },
      AUTO_PSN,
      { name: 'valiFlag', label: '有效标志', type: 'string', defaultValue: '1' },
      { name: 'poolareaNo', label: '统筹区编号', type: 'string', auto: 'poolareaNo', defaultValue: '' },
      ...PAGE_PARAMS,
    ],
  },
  {
    key: 'medical.treatment-info',
    channel: 'medical',
    title: '医保个人账户余额',
    description: '查询当前登录人年度医保个人账户余额、本金、利息与计入年月',
    method: 'POST',
    path: MEDICAL_PATHS.treatment,
    readOnly: true,
    params: [
      { name: 'year', label: '年度', type: 'number', defaultValue: new Date().getFullYear() },
      AUTO_PSN,
      { name: 'psnInsuRltsId', label: '参保关系编号', type: 'string', auto: 'psnInsuRltsId' },
      { name: 'insuAdmdvs', label: '参保区划', type: 'string', auto: 'insuAdmdvs' },
      { name: 'valiFlag', label: '有效标志', type: 'number', defaultValue: 1 },
      { name: 'poolareaNo', label: '统筹区编号', type: 'string', auto: 'poolareaNo' },
    ],
  },
  {
    key: 'medical.treatment-account',
    channel: 'medical',
    title: '医保待遇账户信息',
    description: '查询当前登录人的医保待遇账户汇总信息',
    method: 'POST',
    path: '/hsa-pss-pw/web/pw/index/queryPsnTrtAcct',
    readOnly: true,
    params: [AUTO_PSN],
  },
  {
    key: 'medical.spid',
    channel: 'medical',
    title: '个人参保权益信息',
    description: '查询当前登录人的个人参保权益信息',
    method: 'POST',
    path: MEDICAL_PATHS.spid,
    readOnly: true,
    params: [AUTO_PSN],
  },
  {
    key: 'medical.block-info',
    channel: 'medical',
    title: '个人封锁信息',
    description: '查询医保待遇封锁、暂停等限制信息',
    method: 'POST',
    path: MEDICAL_PATHS.block,
    readOnly: true,
    params: [AUTO_PSN, ...DATE_RANGE_PARAMS, ...PAGE_PARAMS],
  },
  {
    key: 'medical.special-drug',
    channel: 'medical',
    title: '特药备案信息',
    description: '查询特药备案记录',
    method: 'POST',
    path: MEDICAL_PATHS.specialDrug,
    readOnly: true,
    params: [AUTO_PSN, ...DATE_RANGE_PARAMS, ...PAGE_PARAMS],
  },
  {
    key: 'medical.referral',
    channel: 'medical',
    title: '转诊转院备案信息',
    description: '查询转诊转院备案记录',
    method: 'POST',
    path: MEDICAL_PATHS.referral,
    readOnly: true,
    params: [AUTO_PSN, ...DATE_RANGE_PARAMS, ...PAGE_PARAMS],
  },
  {
    key: 'medical.maternity',
    channel: 'medical',
    title: '生育备案信息',
    description: '查询生育备案记录',
    method: 'POST',
    path: MEDICAL_PATHS.maternity,
    readOnly: true,
    params: [AUTO_PSN, ...DATE_RANGE_PARAMS, ...PAGE_PARAMS],
  },
  {
    key: 'medical.transfer',
    channel: 'medical',
    title: '跨省转移接续申请',
    description: '查询医保跨省转移接续申请记录',
    method: 'POST',
    path: MEDICAL_PATHS.transfer,
    readOnly: true,
    params: [
      { name: 'fnsStas', label: '办结状态', type: 'string', defaultValue: '' },
      { name: 'certno', label: '证件号码', type: 'string', auto: 'certNo' },
      { name: 'psnCertType', label: '证件类型', type: 'string', auto: 'certType', defaultValue: '01' },
    ],
  },
  {
    key: 'medical.offsite-apply',
    channel: 'medical',
    title: '异地申报信息',
    description: '查询异地就医申报记录',
    method: 'POST',
    path: MEDICAL_PATHS.offsiteApply,
    readOnly: true,
    params: [
      AUTO_PSN,
      ...PAGE_PARAMS,
      { name: 'valiFlag', label: '有效标志', type: 'string', defaultValue: '' },
      { name: 'rchkFlag', label: '审核标志', type: 'string', defaultValue: '' },
    ],
  },
  {
    key: 'medical.offsite-registration',
    channel: 'medical',
    title: '异地备案信息',
    description: '查询异地就医备案信息',
    method: 'POST',
    path: MEDICAL_PATHS.offsiteReg,
    readOnly: true,
    params: [
      AUTO_PSN,
      { name: 'valiFlag', label: '有效标志', type: 'string', defaultValue: '1' },
    ],
  },
  {
    key: 'medical.service-records',
    channel: 'medical',
    title: '医保办件信息',
    description: '分页查询医保网厅办件记录',
    method: 'POST',
    path: MEDICAL_PATHS.serviceRecords,
    readOnly: true,
    params: [
      { name: 'ptcp', label: '办理人证件号', type: 'string', auto: 'ptcp' },
      ...PAGE_PARAMS,
    ],
  },
  {
    key: 'medical.employer',
    channel: 'medical',
    title: '单位医保管理信息',
    description: '按单位编号查询单位医保管理信息',
    method: 'POST',
    path: MEDICAL_PATHS.employer,
    readOnly: true,
    params: [
      { name: 'empNo', label: '单位编号', type: 'string', auto: 'empNo' },
    ],
  },
  {
    key: 'medical.messages',
    channel: 'medical',
    title: '医保站内信数量',
    description: '查询医保个人网厅未读站内信数量',
    method: 'POST',
    path: MEDICAL_PATHS.messages,
    readOnly: true,
    params: [],
  },
  {
    key: 'medical.treat-types',
    channel: 'medical',
    title: '就医医疗类别字典',
    description: '按参保区划查询可用的就医医疗类别字典',
    method: 'POST',
    path: MEDICAL_PATHS.treatTypes,
    readOnly: true,
    params: [
      { name: 'insuAdmdvs', label: '参保区划', type: 'string', auto: 'insuAdmdvs' },
    ],
  },
  {
    key: 'medical.collect-status',
    channel: 'medical',
    title: '医保缴费状态',
    description: '查询当前登录人的医保缴费状态',
    method: 'POST',
    path: MEDICAL_PATHS.collectStatus,
    readOnly: true,
    params: [
      AUTO_PSN,
      { name: 'restrictEmp', label: '限制单位范围', type: 'string', defaultValue: 'false' },
    ],
  },
  {
    key: 'medical.treatment-page',
    channel: 'medical',
    title: '医保待遇信息（分页）',
    description: '按年度分页查询当前登录人的医保待遇信息',
    method: 'POST',
    path: MEDICAL_PATHS.treatmentPage,
    readOnly: true,
    params: [
      AUTO_PSN,
      {
        name: 'year',
        label: '年度',
        type: 'string',
        defaultValue: String(new Date().getFullYear()),
      },
      ...PAGE_PARAMS,
    ],
  },
  {
    key: 'medical.filing-records',
    channel: 'medical',
    title: '医保备案申报信息',
    description: '分页查询慢特病等医保备案申报记录与办理进度',
    method: 'POST',
    path: MEDICAL_PATHS.filingRecords,
    readOnly: true,
    params: [
      { name: 'certNo', label: '证件号码', type: 'string', auto: 'certNo' },
      AUTO_PSN,
      ...PAGE_PARAMS,
    ],
  },
  {
    key: 'medical.treatment-params',
    channel: 'medical',
    title: '医保待遇参数与累计信息',
    description: '查询当前参保人的待遇类型、年度最高限额、起付线、报销比例与年度累计',
    method: 'POST',
    path: MEDICAL_PATHS.treatmentParams,
    readOnly: true,
    params: [
      AUTO_PSN,
      { name: 'insutype', label: '险种类型', type: 'string', auto: 'insutype' },
      { name: 'insuAdmdvs', label: '参保区划', type: 'string', auto: 'insuAdmdvs' },
      { name: 'begntime', label: '查询日期', type: 'string', defaultDaysOffset: 0 },
    ],
  },
  {
    key: 'medical.index-contribution',
    channel: 'medical',
    title: '首页参保缴费信息',
    description: '查询首页展示的参保险种、参保状态、待遇判断、缴费基数、缴费总额与划入金额',
    method: 'POST',
    path: MEDICAL_PATHS.indexContribution,
    readOnly: true,
    params: [
      { name: 'admDvsCode', label: '参保区划', type: 'string', auto: 'admDvsCode' },
      AUTO_PSN,
      { name: 'empNo', label: '单位编号', type: 'string', auto: 'empNo' },
      { name: 'insutype', label: '险种类型', type: 'string', auto: 'insutype' },
      { name: 'pageNo', label: '页码', type: 'number', defaultValue: 1 },
      { name: 'pageSize', label: '每页条数', type: 'number', defaultValue: 10 },
    ],
  },
  {
    key: 'medical.account-return',
    channel: 'medical',
    title: '个人账户返还信息',
    description: '按年度分页查询医保个人账户返还信息',
    method: 'POST',
    path: MEDICAL_PATHS.accountReturn,
    readOnly: true,
    params: [
      { name: 'year', label: '年度', type: 'string', defaultValue: '' },
      { name: 'valiFlag', label: '有效标志', type: 'string', defaultValue: '1' },
      ...PAGE_PARAMS,
      AUTO_PSN,
    ],
  },
  {
    key: 'medical.opsp-registration',
    channel: 'medical',
    title: '门诊慢特病备案信息',
    description: '分页查询门诊慢特病备案记录',
    method: 'POST',
    path: MEDICAL_PATHS.opspRegistration,
    readOnly: true,
    params: [
      AUTO_PSN,
      { name: 'starTime', label: '开始时间', type: 'string', defaultValue: '' },
      { name: 'endTime', label: '结束时间', type: 'string', defaultValue: '' },
      ...PAGE_PARAMS,
    ],
  },
  {
    key: 'hrss.profile',
    channel: 'hrss',
    title: '人社个人登录信息',
    description: '当前登录人的姓名、证件、参保编号等基础信息，由服务端按官方国密协议直接获取',
    method: 'POST',
    path: '/api/user/getUserInfo.do',
    readOnly: true,
    params: [],
    staticPayload: {},
  },
  {
    key: 'tax.tax-profiles',
    channel: 'tax',
    title: '税局税种核定信息',
    description: '当前登录企业的税种核定与征收项目认定明细，由服务端复用税局号池直接获取',
    method: 'POST',
    path: '/xxbg/api/ztxxbg/ysbsfzxxbg/v1/initView',
    readOnly: true,
    params: [],
    staticPayload: {},
  },
  {
    key: 'tax.filing-history',
    channel: 'tax',
    title: '税局申报历史',
    description: '按所属期范围查询当前登录企业的已申报信息，只读不代申报',
    method: 'POST',
    path: '/sbzx/api/ggsfsb/gzsb/v1/listSbxx',
    readOnly: true,
    params: [
      { name: 'fromYmd', label: '开始日期', type: 'string', defaultDaysOffset: -365, description: '按 YYYY-MM-DD 传入，默认一年前' },
      { name: 'toYmd', label: '结束日期', type: 'string', defaultDaysOffset: 0, description: '按 YYYY-MM-DD 传入，默认今天' },
    ],
    staticPayload: {},
  },
]

export function findOfficialDataApiDef(key: string): OfficialDataApiDef | null {
  return OFFICIAL_DATA_APIS.find((item) => item.key === key) ?? null
}

function autoValueOf(
  field: OfficialAutoField,
  ctx: OfficialMedicalDataContext,
): string | undefined {
  const value = ctx[field]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** 北京时间今天加减指定天数,返回 YYYY-MM-DD */
function shanghaiDate(offsetDays: number): string {
  const date = new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000)
  return date.toISOString().slice(0, 10)
}

/**
 * 按接口声明把「自动解析的身份参数 + 默认值 + 调用方覆盖值」组装成最终请求体。
 * 纯函数,便于单测;不依赖浏览器,也不写任何凭据。
 */
export function buildOfficialApiPayload(
  def: OfficialDataApiDef,
  params: Record<string, unknown> | null | undefined,
  ctx: OfficialMedicalDataContext,
): Record<string, unknown> {
  const incoming = params && typeof params === 'object' ? params : {}
  const payload: Record<string, unknown> = { ...(def.staticPayload ?? {}) }
  for (const param of def.params) {
    const raw = incoming[param.name]
    let value: unknown = raw
    if (value === undefined || value === null || value === '') {
      if (param.auto) value = autoValueOf(param.auto, ctx)
      if (value === undefined || value === null || value === '') value = param.defaultValue
      if (
        (value === undefined || value === null || value === '') &&
        typeof param.defaultDaysOffset === 'number'
      ) {
        value = shanghaiDate(param.defaultDaysOffset)
      }
    }
    if (value === undefined || value === null) {
      if (param.required) {
        throw new OfficialDataApiError(
          `缺少必填参数：${param.label || param.name}`,
          400,
          'OFFICIAL_API_PARAM_INVALID',
        )
      }
      continue
    }
    if (param.type === 'number') {
      const numeric = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(numeric)) {
        throw new OfficialDataApiError(
          `参数「${param.label || param.name}」必须是数字`,
          400,
          'OFFICIAL_API_PARAM_INVALID',
        )
      }
      payload[param.name] = numeric
    } else {
      payload[param.name] = String(value)
    }
  }
  for (const [key, value] of Object.entries(incoming)) {
    if (value === undefined) continue
    if (Object.prototype.hasOwnProperty.call(payload, key)) continue
    if (def.params.some((param) => param.name === key)) continue
    payload[key] = value
  }
  return payload
}

export function buildOfficialApiQuery(
  def: OfficialDataApiDef,
  params: Record<string, unknown> | null | undefined,
  ctx: OfficialMedicalDataContext,
): Record<string, string> {
  if (def.method !== 'GET') return {}
  const payload = buildOfficialApiPayload(def, params, ctx)
  return Object.fromEntries(Object.entries(payload).map(([key, value]) => [key, String(value)]))
}

let medicalContextCache: { at: number; ctx: OfficialMedicalDataContext } | null = null
const MEDICAL_CONTEXT_TTL_MS = 5 * 60_000

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function pickString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return undefined
}

function medicalBusinessPayload(result: OfficialApiCallResult): unknown {
  return result.data
}

/** 解析当前医保登录人的参数上下文:个人编号、姓名、证件、参保关系、单位编号等 */
async function resolveMedicalDataContext(options?: {
  force?: boolean
  insutype?: string
}): Promise<OfficialMedicalDataContext> {
  if (
    !options?.force &&
    !options?.insutype &&
    medicalContextCache &&
    Date.now() - medicalContextCache.at < MEDICAL_CONTEXT_TTL_MS
  ) {
    return medicalContextCache.ctx
  }
  const profileResult = await invokeOfficialApiRaw({
    channel: 'medical',
    path: MEDICAL_PATHS.profile,
    method: 'POST',
    payload: { data: {} },
  })
  if (!profileResult.ok) {
    throw new OfficialDataApiError(
      profileResult.message || '读取医保个人基础信息失败,请确认已登录医保个人网厅',
      502,
      'OFFICIAL_API_UNAVAILABLE',
    )
  }
  const profilePayload = asRecord(medicalBusinessPayload(profileResult)) ?? {}
  const base = asRecord(profilePayload.psnBasInfoDTO) ?? profilePayload
  const psnNo = pickString(base.psnNo)
  if (!psnNo) {
    const message =
      (profileResult.body as { message?: string } | undefined)?.message ||
      '官方返回中没有个人参保编号'
    throw new OfficialDataApiError(message, 502, 'OFFICIAL_API_UNAVAILABLE')
  }
  const certType = pickString(base.psnCertType) || '01'
  const ctx: OfficialMedicalDataContext = {
    psnNo,
    name: pickString(base.psnName),
    certNo: pickString(base.certno),
    certType,
    admDvsCode: pickString(base.admdut, base.resdLocAdmdvs),
    insuAdmdvs: pickString(base.admdut, base.resdLocAdmdvs),
    poolareaNo: pickString(base.admdut, base.resdLocAdmdvs),
    ptcp: pickString(base.certno),
    mob: pickString(base.mob, base.tel),
  }
  const insurance = await invokeOfficialApiRaw({
    channel: 'medical',
    path: MEDICAL_PATHS.insurance,
    method: 'POST',
    payload: { psnNo },
  }).catch(() => null)
  if (insurance?.ok) {
    const list = Array.isArray(insurance.data)
      ? (insurance.data as unknown[])
      : Array.isArray(asRecord(insurance.data)?.records)
        ? (asRecord(insurance.data)?.records as unknown[])
        : []
    const records = list.map(asRecord).filter((item): item is Record<string, unknown> => Boolean(item))
    const chosen =
      (options?.insutype
        ? records.find((item) => pickString(item.insutype) === options.insutype)
        : undefined) ?? records[0]
    if (chosen) {
      ctx.psnInsuRltsId = pickString(chosen.psnInsuRltsId)
      ctx.insutype = pickString(chosen.insutype)
      // 查询缴费信息时页面按所选险种传空,这里保留参保列表值供待遇查询等接口使用
      ctx.empNo = pickString(chosen.empNo)
      ctx.insuAdmdvs = pickString(chosen.insuAdmdvs) ?? ctx.insuAdmdvs
      ctx.admDvsCode = pickString(chosen.insuAdmdvs) ?? ctx.admDvsCode
      ctx.poolareaNo = pickString(chosen.poolareaNo) ?? ctx.insuAdmdvs ?? ctx.poolareaNo
    }
  }
  if (!options?.insutype) {
    medicalContextCache = { at: Date.now(), ctx }
  }
  return ctx
}

interface InvokeOfficialDataApiInput {
  key: string
  params?: Record<string, unknown>
  timeoutMs?: number
}

/** 按清单键执行一次官方数据接口调用:自动补齐身份参数并直接返回官方业务数据 */
export async function invokeOfficialDataApi(
  input: InvokeOfficialDataApiInput,
): Promise<OfficialApiCallResult & { key: string; paramsSent: Record<string, unknown> }> {
  const def = findOfficialDataApiDef(input.key)
  if (!def) {
    throw new OfficialDataApiError(
      `未知的官方数据接口:${input.key}`,
      404,
      'OFFICIAL_API_NOT_FOUND',
    )
  }
  let ctx: OfficialMedicalDataContext = { certType: '01' }
  if (def.channel === 'medical') {
    const wantedInsutype =
      typeof input.params?.insutype === 'string' ? input.params.insutype : undefined
    ctx = await resolveMedicalDataContext({ insutype: wantedInsutype })
  }
  const payload = buildOfficialApiPayload(def, input.params, ctx)
  const result = await invokeOfficialApiRaw({
    channel: def.channel,
    path: def.path,
    method: def.method,
    payload,
    query: def.method === 'GET' ? buildOfficialApiQuery(def, input.params, ctx) : undefined,
    timeoutMs: input.timeoutMs,
  })
  return { ...result, key: def.key, paramsSent: payload }
}

/** 只返回接口清单与参数说明,不包含任何个人身份值或票据 */
export function listOfficialDataApiCatalog(): {
  key: string
  channel: OfficialChannel
  title: string
  description: string
  method: string
  path: string
  readOnly: boolean
  params: OfficialApiParamDef[]
}[] {
  return OFFICIAL_DATA_APIS.map((def) => ({
    key: def.key,
    channel: def.channel,
    title: def.title,
    description: def.description,
    method: def.method,
    path: def.path,
    readOnly: def.readOnly,
    params: def.params.map((param) => ({ ...param })),
  }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠