// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-token-claim-status-20261222

import { Text, View } from 'react-native'
import { AlertTriangle, CheckCircle2, LogIn, ShieldQuestion } from 'lucide-react-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import type { FreeTokenClaimRun, FreeTokenClaimRunStatus } from '@ihui/api-client'
import { Loading } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { NewsFreeTokenClaimStyles } from './news-free-token-claim-styles'

interface Props {
  tk: AppThemeTokens
  styles: NewsFreeTokenClaimStyles
  serverError: string
  starting: boolean
  status: FreeTokenClaimRunStatus
  run: FreeTokenClaimRun | null
}

/** 代领面板的状态正文：停着等人用琥珀色，不摆红叉；失败时告诉人怎么手动兜底。 */
export function NewsFreeTokenClaimStatus({
  tk,
  styles,
  serverError,
  starting,
  status,
  run,
}: Props) {
  if (serverError) {
    return (
      <View style={styles.statusTitleRow}>
        <AlertTriangle size={ICON_SIZES.sm} color={tk.danger.deepText} />
        <Text style={[styles.statusTitle, styles.statusDangerText]}>{serverError}</Text>
      </View>
    )
  }
  if (starting || status === 'queued') {
    return (
      <View style={styles.statusTitleRow}>
        <Loading size={ICON_SIZES.xl} color={tk.text.medium} />
        <Text style={styles.statusDesc}>正在打开官方页…</Text>
      </View>
    )
  }
  if (status === 'running') {
    return (
      <View style={styles.statusTitleRow}>
        <Loading size={ICON_SIZES.xl} color={tk.brandAccent.deep} />
        <Text style={styles.statusTitle}>{run?.stepLabel || '正在替你点…'}</Text>
      </View>
    )
  }
  if (status === 'needs_login') {
    return (
      <>
        <View style={styles.statusTitleRow}>
          <LogIn size={ICON_SIZES.sm} color={tk.warning.amberText} />
          <Text style={[styles.statusTitle, styles.statusWarnText]}>需要你先登录</Text>
        </View>
        <Text style={[styles.statusDesc, styles.statusWarnText]}>
          {run?.needsHumanReason ||
            run?.loginHint ||
            '在弹出的窗口里扫码或验证码登录，登录完它会自己往下走。'}
        </Text>
      </>
    )
  }
  if (status === 'needs_human') {
    return (
      <>
        <View style={styles.statusTitleRow}>
          <ShieldQuestion size={ICON_SIZES.sm} color={tk.warning.amberText} />
          <Text style={[styles.statusTitle, styles.statusWarnText]}>需要你亲自做一步</Text>
        </View>
        <Text style={[styles.statusDesc, styles.statusWarnText]}>
          {run?.needsHumanReason || '验证码、实名、绑卡这类只能你来做，做完点下面的「继续」。'}
        </Text>
      </>
    )
  }
  if (status === 'succeeded') {
    return (
      <>
        <View style={styles.statusTitleRow}>
          <CheckCircle2 size={ICON_SIZES.sm} color={tk.success.deepText} />
          <Text style={[styles.statusTitle, styles.statusSuccessText]}>领好了，已记进你的卡册</Text>
        </View>
        {run?.successHint ? (
          <Text style={[styles.statusDesc, styles.statusSuccessText]}>{run.successHint}</Text>
        ) : null}
      </>
    )
  }
  return (
    <>
      <View style={styles.statusTitleRow}>
        <AlertTriangle size={ICON_SIZES.sm} color={tk.danger.deepText} />
        <Text style={[styles.statusTitle, styles.statusDangerText]}>这次没走完</Text>
      </View>
      <Text style={[styles.statusDesc, styles.statusDangerText]}>
        {run?.error || '窗口可能被关掉了，或页面改版后配方失效。点下面「改为手动去领」自己领一次。'}
      </Text>
    </>
  )
}
