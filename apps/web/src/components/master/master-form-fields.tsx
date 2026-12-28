// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体编辑面 · 共用表单字段（2026-12-06 抽取）。
 *
 * 背景：编辑抽屉（MasterAgentEditor）早就有了工具多选、字段标签与统一输入样式，
 * 而「新建智能体」还是一只手写 input（工具靠逗号分隔、团队 ID 靠手抄 UUID）。
 * 同一件事两套控件，新建那套还更弱。这里把字段原语抽成单一真相源，新建与编辑
 * 共用同一份外观与交互，后续改样式只改这一处。
 */
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button, Input } from '@ihui/ui-react'
import { Plus, X } from 'lucide-react'

/**
 * 总管表单控件键盘焦点环的唯一写法（2026-12-18）：
 * 原先各输入框有的只换边框色、有的 outline-none，键盘 Tab 过来看不出焦点在哪。
 * 统一成 2px stroke-focus 外轮廓，亮暗主题都由描边角色令牌接管。
 */
export const MASTER_FOCUS_RING =
  'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

export const inputClass = `w-full rounded-md border border-line-container bg-master-canvas px-2.5 py-2 text-size-label text-master-ink placeholder:text-master-ink-faint disabled:cursor-not-allowed disabled:bg-master-soft-2 disabled:text-master-ink-muted ${MASTER_FOCUS_RING}`

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-size-caption font-medium text-master-ink-muted">
        {label}
      </span>
      {children}
    </label>
  )
}

/**
 * 多值字段（工具 / 技能）：已有值用可删 chip 展示，新增走「输入 + 回车」，
 * 候选来自当前账号已有定义的并集（datalist），不写死一份会漂移的清单。
 */
export function TokenListField({
  label,
  hint,
  value,
  options,
  disabled = false,
  onChange,
}: {
  label: string
  hint: string
  value: string[]
  options: string[]
  disabled?: boolean
  onChange: (next: string[]) => void
}) {
  const t = useTranslations('masterAgentForm')
  const [draft, setDraft] = React.useState('')
  const listId = `token-options-${label}`

  const add = () => {
    const name = draft.trim()
    if (!name || value.includes(name)) {
      setDraft('')
      return
    }
    onChange([...value, name])
    setDraft('')
  }

  return (
    <div>
      <span className="mb-1 block text-size-caption font-medium text-master-ink-muted">
        {label}
      </span>
      {value.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {value.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 rounded-md bg-master-soft-3 px-2 py-1 text-size-caption text-master-ink-muted"
            >
              {name}
              {/* 只读态不画叉:叉号即使置灰,也会让人以为"这里能改" —— 查看模式只做展示。 */}
              {!disabled && (
                <Button
                  variant="icon-muted"
                  size="icon-3xs"
                  type="button"
                  aria-label={t('removeItem', { name })}
                  onClick={() => onChange(value.filter((item) => item !== name))}
                  className="text-master-ink-faint transition hover:text-master-red"
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </span>
          ))}
        </div>
      )}
      {/* 只读态收掉输入框与添加键:抽屉是"看配置",不是"填表单"。 */}
      {disabled ? (
        value.length === 0 ? (
          <p className="text-size-caption text-master-ink-faint">{t('none')}</p>
        ) : null
      ) : (
        <div className="flex gap-1.5">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                add()
              }
            }}
            list={listId}
            aria-label={t('tokenAria', { label })}
            placeholder={t('tokenPlaceholder')}
            className={`${inputClass} h-auto`}
          />
          <datalist id={listId}>
            {options.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <Button
            size="icon-lg"
            variant="outline"
            type="button"
            onClick={add}
            aria-label={t('tokenAddAria', { label })}
            className="shrink-0 text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
      <p className="mt-1 text-size-badge text-master-ink-faint">{hint}</p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
