// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-token-offer-card-20261222

import { Text, View } from 'react-native'
import { Bot, ChevronDown, ChevronRight, ExternalLink, Gift, RotateCcw } from 'lucide-react-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import type { FreeTokenOffer } from '@ihui/api-client'
import { Button, Loading, buttonForeground } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { NewsFreeTokensStyles } from './news-free-tokens-styles'
import type { TFunction } from '../../types'
import {
  FREE_TOKEN_LEVEL_LABEL_KEYS,
  formatFreeTokenDay,
  formatFreeTokenYuan,
} from './news-free-tokens-utils'

interface Props {
  t: TFunction
  offer: FreeTokenOffer
  tk: AppThemeTokens
  styles: NewsFreeTokensStyles
  expanded: boolean
  busy: boolean
  onToggleQuote: () => void
  onToggleClaim: () => void
  onOpenUrl: (url: string) => void
  onAgentClaim?: () => void
}

/** 单条免费额度羊毛：官方原话、核验状态、领取入口与个人账本标记（标记不代点厂商按钮）。 */
export function NewsFreeTokenOfferCard({
  t,
  offer,
  tk,
  styles,
  expanded,
  busy,
  onToggleQuote,
  onToggleClaim,
  onOpenUrl,
  onAgentClaim,
}: Props) {
  const ended = offer.status !== 'active'
  const verified = offer.verifyStatus === 'verified' && Boolean(offer.verifiedAt)
  const primaryLink = offer.deepLink || offer.claimUrl
  const claimVariant = offer.claimed ? 'secondary' : 'default'
  const claimInk = buttonForeground(tk, offer.claimed ? 'secondary' : 'primary')
  const agentInk = buttonForeground(tk, 'secondary')
  const agentAvailable =
    Boolean(offer.agentClaim?.available) && !offer.claimed && !ended && onAgentClaim
  return (
    <View
      style={[
        styles.offerCard,
        offer.claimed && styles.offerCardClaimed,
        ended && styles.offerCardEnded,
      ]}
    >
      <View style={styles.offerTop}>
        <View style={styles.offerTitleWrap}>
          <Text style={styles.offerProvider} numberOfLines={1}>
            {offer.provider}
          </Text>
          <Text style={[styles.offerTitle, ended && styles.offerTitleEnded]} numberOfLines={2}>
            {offer.title}
          </Text>
        </View>
        <View style={styles.offerAmountWrap}>
          <Text style={styles.offerAmount}>
            {offer.amountCents > 0
              ? t('aiNews.freeTokens.offer.approxYuan', {
                  amount: formatFreeTokenYuan(offer.amountCents),
                })
              : t('aiNews.freeTokens.offer.unpriced')}
          </Text>
          {offer.amountText ? (
            <Text style={styles.offerAmountText} numberOfLines={2}>
              {offer.amountText}
            </Text>
          ) : null}
        </View>
      </View>

      <Text style={styles.offerHowTo} numberOfLines={4}>
        <Text style={{ color: tk.text.primary }}>{t('aiNews.freeTokens.offer.howToLabel')}</Text>
        {offer.howToClaim}
      </Text>

      <View style={styles.tagRow}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{t(FREE_TOKEN_LEVEL_LABEL_KEYS[offer.cardLevel])}</Text>
        </View>
        {offer.threshold ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>
              {t('aiNews.freeTokens.offer.threshold', { value: offer.threshold })}
            </Text>
          </View>
        ) : null}
        {offer.deadline ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>
              {t('aiNews.freeTokens.offer.deadline', { date: formatFreeTokenDay(offer.deadline) })}
            </Text>
          </View>
        ) : null}
        {verified ? (
          <View style={styles.tag}>
            <Text style={[styles.tagText, styles.tagTextSuccess]}>
              {t('aiNews.freeTokens.offer.verified', {
                date: formatFreeTokenDay(offer.verifiedAt),
              })}
            </Text>
          </View>
        ) : (
          <View style={styles.tag}>
            <Text style={[styles.tagText, styles.tagTextWarn]}>
              {t('aiNews.freeTokens.offer.unverified')}
            </Text>
          </View>
        )}
      </View>

      {offer.quote ? (
        <>
          <Button
            variant="ghost"
            size="mini"
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={onToggleQuote}
            style={styles.quoteToggle}
          >
            <View style={styles.actionRow}>
              {expanded ? (
                <ChevronDown size={ICON_SIZES.sm} color={tk.text.medium} />
              ) : (
                <ChevronRight size={ICON_SIZES.sm} color={tk.text.medium} />
              )}
              <Text style={styles.meta}>{t('aiNews.freeTokens.offer.officialQuote')}</Text>
            </View>
          </Button>
          {expanded ? <Text style={styles.quoteText}>{offer.quote}</Text> : null}
        </>
      ) : null}

      <View style={styles.offerFooter}>
        <View style={styles.actionRow}>
          {primaryLink ? (
            <Button
              variant="ghost"
              size="mini"
              onPress={() => onOpenUrl(primaryLink)}
              accessibilityLabel={
                offer.deepLink
                  ? t('aiNews.freeTokens.offer.openClient')
                  : t('aiNews.freeTokens.offer.goClaim')
              }
            >
              <Text style={styles.linkText}>
                {offer.deepLink
                  ? t('aiNews.freeTokens.offer.openClient')
                  : t('aiNews.freeTokens.offer.goClaim')}
              </Text>
              <ExternalLink size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
            </Button>
          ) : null}
          {offer.deepLink && offer.downloadUrl ? (
            <Button
              variant="ghost"
              size="mini"
              onPress={() => onOpenUrl(offer.downloadUrl || '')}
              accessibilityLabel={t('aiNews.freeTokens.offer.downloadClient')}
            >
              <Text style={styles.linkText}>{t('aiNews.freeTokens.offer.downloadClient')}</Text>
            </Button>
          ) : null}
        </View>
        {!ended ? (
          <View style={styles.claimButtonRow}>
            {agentAvailable ? (
              <Button
                variant="secondary"
                size="mini"
                onPress={onAgentClaim}
                accessibilityLabel={t('aiNews.freeTokens.offer.agentClaim')}
              >
                <View style={styles.claimButtonRow}>
                  <Bot size={ICON_SIZES.sm} color={agentInk} />
                  <Text style={[styles.actionText, { color: agentInk }]}>
                    {t('aiNews.freeTokens.offer.agentClaim')}
                  </Text>
                </View>
              </Button>
            ) : null}
            <Button
              variant={claimVariant}
              size="mini"
              disabled={busy}
              onPress={onToggleClaim}
              accessibilityLabel={
                offer.claimed
                  ? t('aiNews.freeTokens.offer.revokeClaimLabel')
                  : t('aiNews.freeTokens.offer.markClaimedLabel')
              }
            >
              <View style={styles.claimButtonRow}>
                {busy ? (
                  <Loading size={ICON_SIZES.sm} color={claimInk} />
                ) : offer.claimed ? (
                  <RotateCcw size={ICON_SIZES.sm} color={claimInk} />
                ) : (
                  <Gift size={ICON_SIZES.sm} color={claimInk} />
                )}
                <Text style={[styles.actionText, { color: claimInk }]}>
                  {offer.claimed
                    ? t('aiNews.freeTokens.offer.revokeClaim')
                    : t('aiNews.freeTokens.offer.markClaimed')}
                </Text>
              </View>
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
