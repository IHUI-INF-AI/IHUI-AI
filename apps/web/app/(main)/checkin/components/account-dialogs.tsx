// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@ihui/ui-react'

export interface JwtDialogState {
  open: boolean
  text: string
  submitting: boolean
  error: string | null
  onTextChange: (value: string) => void
  onClose: () => void
  onSubmit: () => void
}

export interface GroupDialogState {
  open: boolean
  value: string
  submitting: boolean
  error: string | null
  onValueChange: (value: string) => void
  onClose: () => void
  onSubmit: () => void
}

export interface DeviceMapDialogState {
  open: boolean
  platform?: string
  text: string
  submitting: boolean
  error: string | null
  onTextChange: (value: string) => void
  onClose: () => void
  onSubmit: () => void
}

export interface DeleteDialogState {
  open: boolean
  name: string
  deleting: boolean
  onClose: () => void
  onConfirm: () => void
}

interface AccountDialogsProps {
  jwt: JwtDialogState
  group: GroupDialogState
  deviceMap: DeviceMapDialogState
  remove: DeleteDialogState
}

export function AccountDialogs({ jwt, group, deviceMap, remove }: AccountDialogsProps) {
  const t = useTranslations('checkinAssistant')

  return (
    <>
      <Dialog open={jwt.open} onOpenChange={(open) => !open && jwt.onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editJwtTitle')}</DialogTitle>
            <DialogDescription>{t('editJwtDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="checkin-jwt-update">{t('jwt')}</Label>
              <textarea
                id="checkin-jwt-update"
                value={jwt.text}
                onChange={(e) => jwt.onTextChange(e.target.value)}
                rows={4}
                placeholder={t('jwtPlaceholder')}
                className="w-full resize-y rounded-md border bg-background p-2 text-label outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
              />
            </div>
            {jwt.error && (
              <p role="alert" className="text-body text-destructive">
                {jwt.error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={jwt.onClose} disabled={jwt.submitting}>
              {t('cancel')}
            </Button>
            <Button onClick={jwt.onSubmit} disabled={jwt.submitting || !jwt.text.trim()}>
              {jwt.submitting && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {jwt.submitting ? t('submitting') : t('submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={group.open} onOpenChange={(open) => !open && group.onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editGroupTitle')}</DialogTitle>
            <DialogDescription>{t('editGroupDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="checkin-group-update">{t('colGroup')}</Label>
              <Input
                id="checkin-group-update"
                value={group.value}
                onChange={(e) => group.onValueChange(e.target.value)}
                placeholder={t('groupPlaceholder')}
                maxLength={50}
              />
            </div>
            {group.error && (
              <p role="alert" className="text-body text-destructive">
                {group.error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={group.onClose} disabled={group.submitting}>
              {t('cancel')}
            </Button>
            <Button onClick={group.onSubmit} disabled={group.submitting}>
              {group.submitting && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {group.submitting ? t('submitting') : t('submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deviceMap.open} onOpenChange={(open) => !open && deviceMap.onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editDeviceMapTitle')}</DialogTitle>
            <DialogDescription>
              {t('editDeviceMapDescription', { platform: deviceMap.platform ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-label text-muted-foreground">{t('deviceMapProxyHint')}</p>
            <div className="space-y-1.5">
              <Label htmlFor="checkin-device-map-update">{t('deviceMap')}</Label>
              <textarea
                id="checkin-device-map-update"
                value={deviceMap.text}
                onChange={(e) => deviceMap.onTextChange(e.target.value)}
                rows={10}
                className="w-full resize-y rounded-md border bg-background p-2 font-mono text-label outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
              />
            </div>
            {deviceMap.error && (
              <p role="alert" className="text-body text-destructive">
                {deviceMap.error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={deviceMap.onClose} disabled={deviceMap.submitting}>
              {t('cancel')}
            </Button>
            <Button onClick={deviceMap.onSubmit} disabled={deviceMap.submitting}>
              {deviceMap.submitting && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {deviceMap.submitting ? t('submitting') : t('submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={remove.open} onOpenChange={(open) => !open && remove.onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteTitle')}</DialogTitle>
            <DialogDescription>
              {t('deleteDescription', { name: remove.name })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={remove.onClose} disabled={remove.deleting}>
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={remove.onConfirm}
              disabled={remove.deleting}
            >
              {remove.deleting && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {t('confirmDelete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
