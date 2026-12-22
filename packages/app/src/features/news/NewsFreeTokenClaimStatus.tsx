// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-token-claim-status-20261222

import { ActivityIndicator, Text, View } from 'react-native'
import { AlertTriangle, CheckCircle2, LogIn, ShieldQuestion } from 'lucide-react-native'
import type { FreeTokenClaimRun, FreeTokenClaimRunStatus } from '@ihui/api-client'
import type { TFunction } from '../../types'
import type { AppThemeTokens } from '../../theme/tokens'
import type { NewsFreeTokenClaimStyles } from './news-free-token-claim-styles'

interface Props {
  t: TFunction
  tk: AppThemeTokens
  styles: NewsFreeTokenClaimStyles
  serverError: string
  starting: boolean
  status: FreeTokenClaimRunStatus
  run: FreeTokenClaimRun | null
}

/** 代领面板的状态正文：停着等人用琥珀色，不摆红叉；失败时告诉人怎么手动兜底。 */
export function NewsFreeTokenClaimStatus({
  t,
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
        <AlertTriangle size={14} color={tk.danger.deepText} />
        <Text style={[styles.statusTitle, styles.statusErrorText]}>{serverError}</Text>
      </View>
    )
  }
  if (starting || status === 'queued') {
    return (
      <View style={styles.statusTitleRow}>
        <ActivityIndicator size="small" color={tk.text.medium} />
        <Text style={styles.statusDesc}>{t('aiNews.freeTokens.claimStatus.opening')}</Text>
      </View>
    )
  }
  if (status === 'running') {
    return (
      <View style={styles.statusTitleRow}>
        <ActivityIndicator size="small" color={tk.brandAccent.deep} />
        <Text style={styles.statusTitle}>{run?.stepLabel || t('aiNews.freeTokens.claimStatus.runningFallback')}</Text>
      </View>
    )
  }
  if (status === 'needs_login') {
    return (
      <>
        <View style={styles.statusTitleRow}>
          <LogIn size={14} color={tk.warning.amberText} />
          <Text style={[styles.statusTitle, styles.statusWarnText]}>{t('aiNews.freeTokens.claimStatus.needsLogin')}</Text>
        </View>
        <Text style={[styles.statusDesc, styles.statusWarnText]}>
          {run?.needsHumanReason ||
            run?.loginHint ||
            t('aiNews.freeTokens.claimStatus.loginHint')}
        </Text>
      </>
    )
  }
  if (status === 'needs_human') {
    return (
      <>
        <View style={styles.statusTitleRow}>
          <ShieldQuestion size={14} color={tk.warning.amberText} />
          <Text style={[styles.statusTitle, styles.statusWarnText]}>{t('aiNews.freeTokens.claimStatus.needsHuman')}</Text>
        </View>
        <Text style={[styles.statusDesc, styles.statusWarnText]}>
          {run?.needsHumanReason || t('aiNews.freeTokens.claimStatus.humanHint')}
        </Text>
      </>
    )
  }
  if (status === 'succeeded') {
    return (
      <>
        <View style={styles.statusTitleRow}>
          <CheckCircle2 size={14} color={tk.success.deepText} />
          <Text style={[styles.statusTitle, styles.statusSuccessText]}>{t('aiNews.freeTokens.claimStatus.succeeded')}</Text>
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
        <AlertTriangle size={14} color={tk.danger.deepText} />
        <Text style={[styles.statusTitle, styles.statusErrorText]}>{t('aiNews.freeTokens.claimStatus.failed')}</Text>
      </View>
      <Text style={[styles.statusDesc, styles.statusErrorText]}>
        {run?.error || t('aiNews.freeTokens.claimStatus.failedHint')}
      </Text>
    </>
  )
}
