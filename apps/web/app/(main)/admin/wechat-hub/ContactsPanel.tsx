// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { formatWechatMonthDayTime } from './format-time'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Save, Search } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
  TapTarget,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Alert } from '@/components/feedback'
import type { WechatBackend, WechatContactView } from '@ihui/types'
import GroupMembersCard from './GroupMembersCard'
import ContactPlatformActions from './ContactPlatformActions'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'
import { useDebounce } from '@/hooks/use-debounce'

export default function ContactsPanel({
  accountId,
  backend,
  readOnly = false,
}: {
  accountId: string
  backend: WechatBackend
  readOnly?: boolean
}) {
  const t = useTranslations('admin.wechatContactsPanel')
  const [query, setQuery] = React.useState('')
  const debouncedQuery = useDebounce(query.trim(), 300)
  const [contactId, setContactId] = React.useState<string | null>(null)
  const [remark, setRemark] = React.useState('')
  const [tags, setTags] = React.useState('')
  const [blocked, setBlocked] = React.useState(false)

  const contactsQuery = useQuery({
    queryKey: ['wechat-hub', 'contacts', accountId, debouncedQuery],
    queryFn: () => wechatHubApi.contacts(accountId, debouncedQuery),
    refetchInterval: 30_000,
  })
  const saveMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.updateContact(accountId, contactId ?? '', {
        remark: remark.trim(),
        tags: tags
          .split(/[,，\s]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        blocked,
      }),
    onSuccess: () => void contactsQuery.refetch(),
  })

  const contacts = React.useMemo(() => contactsQuery.data ?? [], [contactsQuery.data])
  const selected: WechatContactView | undefined = contacts.find((item) => item.id === contactId)

  React.useEffect(() => {
    if (contacts.length === 0) {
      setContactId(null)
      return
    }
    if (!contactId || !contacts.some((item) => item.id === contactId)) {
      setContactId(contacts[0]?.id ?? null)
    }
  }, [contacts, contactId])

  React.useEffect(() => {
    if (!selected) return
    setRemark(selected.remark)
    setTags(selected.tags.join(', '))
    setBlocked(selected.blocked)
  }, [selected])

  return (
    <div className="grid grid-cols-1 gap-3 min-[1100px]:grid-cols-[340px_1fr]">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body">{t('title')}</CardTitle>
          <CardDescription>{t('desc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              wrapperClassName="min-w-0 flex-1"
            />
            <Button
              aria-label={t('refreshAria')}
              size="icon-sm"
              variant="outline"
              onClick={() => void contactsQuery.refetch()}
            >
              <Search className="h-3.5 w-3.5" />
            </Button>
          </div>
          {backend === 'ilink' || readOnly ? (
            <p className="font-[weight:inherit] rounded-md bg-muted px-3 py-2 text-label text-muted-foreground">
              {readOnly ? t('ocrOnly') : t('ilinkOnly')}
            </p>
          ) : (
            <ContactPlatformActions
              accountId={accountId}
              contactId={contactId}
              contactUserId={selected?.platformUserId}
              onChanged={() => void contactsQuery.refetch()}
            />
          )}
          {contactsQuery.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 py-4 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : contacts.length === 0 ? (
            <p className="font-[weight:inherit] py-4 text-body text-muted-foreground">
              {t('empty')}
            </p>
          ) : (
            <div className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
              {contacts.map((item) => (
                <TapTarget
                  key={item.id}
                  type="button"
                  onClick={() => setContactId(item.id)}
                  className={`w-full rounded-md px-2 py-2 text-left transition-colors ${
                    contactId === item.id ? 'bg-muted text-foreground' : 'hover:bg-muted/60'
                  }`}
                >
                  <span className="flex items-center gap-2 text-body font-medium">
                    <span className="truncate">
                      {item.remark || item.displayName || item.platformUserId}
                    </span>
                    {item.blocked ? (
                      <span className="ml-auto rounded-md bg-danger/10 px-1.5 py-0.5 text-size-badge text-danger">
                        {t('blocked')}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-[weight:inherit] mt-0.5 block truncate text-label text-muted-foreground">
                    {item.platformUserId} ·{' '}
                    {t('recent', { time: formatWechatMonthDayTime(item.lastSeenAt, t('never')) })}
                  </span>
                </TapTarget>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body">{t('detailTitle')}</CardTitle>
            <CardDescription>{t('detailDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!selected ? (
              <p className="font-[weight:inherit] text-body text-muted-foreground">
                {t('pickContact')}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="wechat-contact-remark">{t('remarkLabel')}</Label>
                    <Input
                      id="wechat-contact-remark"
                      value={remark}
                      onChange={(event) => setRemark(event.target.value)}
                      placeholder={t('remarkPlaceholder')}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="wechat-contact-tags">{t('tagsLabel')}</Label>
                    <Input
                      id="wechat-contact-tags"
                      value={tags}
                      onChange={(event) => setTags(event.target.value)}
                      placeholder={t('tagsPlaceholder')}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="wechat-contact-blocked"
                    checked={blocked}
                    onCheckedChange={setBlocked}
                    size="sm"
                  />
                  <Label htmlFor="wechat-contact-blocked">{t('blockLabel')}</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => saveMutation.mutate()}
                    disabled={saveMutation.isPending || !contactId}
                  >
                    {saveMutation.isPending ? (
                      <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
                    ) : (
                      <Save className="mr-1 h-4 w-4" />
                    )}
                    {t('save')}
                  </Button>
                  <span className="font-[weight:inherit] text-label text-muted-foreground">
                    {t('wechatId', { id: selected.platformUserId })}
                  </span>
                </div>
                {saveMutation.isError ? (
                  <ErrorState
                    message={t('saveFailed')}
                    hint={toFriendlyOr(saveMutation.error, t('unknownError'))}
                    dense
                  />
                ) : null}
                {saveMutation.isSuccess ? (
                  <Alert variant="success" title={t('saved')} description={t('savedDesc')} />
                ) : null}
              </>
            )}
          </CardContent>
        </Card>

        <GroupMembersCard accountId={accountId} />
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
