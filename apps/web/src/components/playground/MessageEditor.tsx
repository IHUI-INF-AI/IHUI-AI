// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 消息构造器:多轮消息列表编辑(role + content + 增删 + 上下移动)。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'
import type { PlaygroundMessage, PlaygroundRole } from './PlaygroundTypes'

interface MessageEditorProps {
  messages: PlaygroundMessage[]
  onChange: (messages: PlaygroundMessage[]) => void
  disabled?: boolean
}

const ROLES: PlaygroundRole[] = ['system', 'user', 'assistant']

function genId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function createMessage(role: PlaygroundRole = 'user'): PlaygroundMessage {
  return { id: genId(), role, content: '' }
}

export function MessageEditor({ messages, onChange, disabled }: MessageEditorProps) {
  const t = useTranslations('playground')
  const updateMessage = React.useCallback(
    (id: string, patch: Partial<PlaygroundMessage>) => {
      onChange(messages.map((m) => (m.id === id ? { ...m, ...patch } : m)))
    },
    [messages, onChange],
  )

  const addMessage = React.useCallback(() => {
    onChange([...messages, createMessage('user')])
  }, [messages, onChange])

  const removeMessage = React.useCallback(
    (id: string) => {
      onChange(messages.filter((m) => m.id !== id))
    },
    [messages, onChange],
  )

  const moveMessage = React.useCallback(
    (index: number, direction: 'up' | 'down') => {
      const target = direction === 'up' ? index - 1 : index + 1
      if (target < 0 || target >= messages.length) return
      const next = [...messages]
      const a = next[index]
      const b = next[target]
      if (a && b) {
        next[index] = b
        next[target] = a
        onChange(next)
      }
    },
    [messages, onChange],
  )

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-center justify-between">
          <Label className="text-body font-medium">{t('messageList')}</Label>
          <span className="text-label text-muted-foreground">
            {t('messageCount', { n: messages.length })}
          </span>
        </div>

        {messages.map((msg, index) => (
          <div
            key={msg.id}
            className="space-y-2 rounded-lg border border-stroke-default bg-card p-3"
          >
            <div className="flex items-center gap-2">
              <Select
                value={msg.role}
                onValueChange={(v) => updateMessage(msg.id, { role: v as PlaygroundRole })}
                disabled={disabled}
              >
                <SelectTrigger className="h-8 w-28 text-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r} className="text-label">
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="ml-auto flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => moveMessage(index, 'up')}
                  disabled={disabled || index === 0}
                  aria-label={t('moveUp')}
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => moveMessage(index, 'down')}
                  disabled={disabled || index === messages.length - 1}
                  aria-label={t('moveDown')}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => removeMessage(msg.id)}
                  disabled={disabled}
                  aria-label={t('deleteMessage')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <Textarea
              value={msg.content}
              onChange={(e) => updateMessage(msg.id, { content: e.target.value })}
              disabled={disabled}
              rows={msg.role === 'system' ? 2 : 3}
              placeholder={t('inputRoleContent', { role: msg.role })}
              className="w-full resize-y rounded-md border border-stroke-field bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        ))}

        <Button
          variant="outline"
          size="sm"
          onClick={addMessage}
          disabled={disabled}
          className="w-full"
        >
          <Plus className="h-4 w-4" />
          {t('addMessage')}
        </Button>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
