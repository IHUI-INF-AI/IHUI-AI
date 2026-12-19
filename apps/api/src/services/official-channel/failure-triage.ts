// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 官方代办失败自动分类与安全重试判据。
 *
 * 目标：把原来直接甩给用户的原始报错，自动归成能看懂、能行动的一类；
 * 只有“进入提交步骤之前”的临时网络/页面波动才允许自动重试一次。
 * 一旦进入提交步骤，无论什么错都不自动重试，先让用户去官方网厅核实结果，杜绝重复申报。
 */

export type OfficialFailureKind =
  | 'committed'
  | 'session'
  | 'business'
  | 'transient'
  | 'calibration'
  | 'unknown'

export interface OfficialFailureContext {
  /** 失败时是否已经进入提交步骤 */
  committed?: boolean
  /** 是否已经自动重试过一次 */
  autoRetried?: boolean
}

export interface OfficialFailureTriage {
  kind: OfficialFailureKind
  label: string
  guidance: string
  /** 是否允许执行层自动重试（永远不包括已进入提交阶段的失败） */
  autoRetry: boolean
  /** 直接写入任务记录、展示给用户的一句话 */
  displayMessage: string
}

const COMMITTED_LABEL = '提交结果待核实'
const COMMITTED_GUIDANCE =
  '申请可能已经提交，请先到官方网厅核实办理结果；确认没有提交成功后再重试，避免重复申报'

const SESSION_RE =
  /没有已登录|未登录|登录状态|登录已过期|登录失效|请先.{0,12}登录|session_missing/i
const BUSINESS_RE =
  /欠费|已暂停|已停保|已终止|重复申报|请勿重复|已受理|不能办理|不符合|无参保|未参保|无有效参保|参保状态异常|缴费.{0,6}未到账|存在.{0,8}(欠缴|未缴|在途业务)|请先补缴|请先处理/
const TRANSIENT_RE =
  /超时|timeout|timed\s*out|websocket|cdp|socket|econn|etimedout|target\s*closed|session\s*closed|连接.{0,4}断开|网络|502|503|504|页面加载|加载失败|navigation|context.{0,8}(destroyed|lost)|no\s*target|执行上下文|脚本执行失败|evaluate failed/i
const CALIBRATION_RE =
  /等待的页面状态没有出现|等待的页面文字没有出现|页面没有出现|页面上找不到|找不到.{0,8}(按钮|控件|元素|选项|页面)|下拉框|没有匹配|未找到|没有可用的|取到的值不符合预期|官方页面没有返回|官方文件取回失败/

function buildDisplayMessage(label: string, raw: string, guidance: string): string {
  return `【${label}】${raw}${guidance ? `；${guidance}` : ''}`
}

export function triageOfficialFailure(
  rawMessage: string,
  context: OfficialFailureContext = {},
): OfficialFailureTriage {
  const raw = rawMessage.trim() || '代办执行失败'
  const committed = context.committed === true
  const autoRetried = context.autoRetried === true

  const make = (
    kind: OfficialFailureKind,
    label: string,
    guidance: string,
    autoRetry = false,
  ): OfficialFailureTriage => ({
    kind,
    label,
    guidance,
    autoRetry: autoRetry && !committed,
    displayMessage: buildDisplayMessage(label, raw, guidance),
  })

  if (committed) {
    return make('committed', COMMITTED_LABEL, COMMITTED_GUIDANCE, false)
  }
  if (SESSION_RE.test(raw)) {
    return make('session', '官方网厅登录失效', '请重新登录官方网厅后再办理')
  }
  if (BUSINESS_RE.test(raw)) {
    return make('business', '官方业务限制', '请按官方提示处理后重试，系统不会自动重复提交')
  }
  if (TRANSIENT_RE.test(raw)) {
    if (autoRetried) {
      return make(
        'transient',
        '官方页面响应超时',
        '已自动重试一次仍未成功，请稍后再试；系统不会重复提交',
      )
    }
    return make('transient', '官方页面响应超时', '系统会自动重试一次', true)
  }
  if (CALIBRATION_RE.test(raw)) {
    return make(
      'calibration',
      '页面步骤需要重新校准',
      '官方页面可能改版或未加载完整，请先点“预检并校准”核对步骤后再办理',
    )
  }
  return make('unknown', '办理异常', '请查看步骤日志后重试；如页面已出现受理结果，请先到官方网厅核实')
}