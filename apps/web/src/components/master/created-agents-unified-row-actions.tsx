// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import {
  Copy,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { ExternalLink, Eye } from '@/components/icons/lucide-safe'

import { Button, Loading } from '@ihui/ui-react'
import {
  MASTER_BUTTON_PADDING_CLASSES,
  MasterButton,
  MasterDeleteButton,
  masterButtonVariants,
} from './master-button'
import { MasterDispatchButton } from './master-dispatch-composer'
import { CreatedAgentsRowMenu, type RowMenuItem } from './created-agents-row-menu'
import type { CreatedAgentsCtx } from './created-agents-data'
import type { UnifiedAgentItem } from './master-types'

type RowT = (key: string, values?: Record<string, string | number>) => string
type Reg = NonNullable<ReturnType<CreatedAgentsCtx['defById']['get']>>

/** 「管理」菜单条目（2026-12-18 主次收口）：动作本体仍是 ctx 上同一套回调，不另写一份。 */
export function buildUnifiedRowMoreItems({
  reg,
  isMaster,
  ctx,
  t,
}: {
  reg: Reg | undefined
  isMaster: boolean
  ctx: CreatedAgentsCtx
  t: RowT
}): RowMenuItem[] {
  const moreItems: RowMenuItem[] = []
  if (!reg) return moreItems
  if (reg.isBuiltin) {
    moreItems.push({
      key: 'view',
      label: t('view'),
      testId: 'row-more-view',
      icon: Eye,
      onSelect: () => ctx.setViewingId(reg.id),
    })
  } else {
    moreItems.push({
      key: 'edit',
      label: t('edit'),
      testId: 'row-more-edit',
      icon: Pencil,
      onSelect: () => ctx.setEditingId(reg.id),
    })
  }
  moreItems.push({
    key: 'copy',
    label: t('copy'),
    testId: 'row-more-copy',
    icon: Copy,
    onSelect: () => void ctx.copyDefinition(reg),
    disabled: ctx.copyingId === reg.id,
  })
  if (!isMaster) {
    moreItems.push({
      key: 'toggle',
      label: reg.status === 'active' ? t('disable') : t('enable'),
      testId: 'row-more-toggle',
      icon: reg.status === 'active' ? PauseCircle : PlayCircle,
      onSelect: () => void ctx.toggleDefinition(reg),
      disabled: ctx.busyId === reg.id,
    })
  }
  if (!reg.isBuiltin) {
    moreItems.push({
      key: 'delete',
      label: t('delete'),
      testId: 'row-more-delete',
      icon: Trash2,
      onSelect: () => ctx.openDelete(reg),
      disabled: ctx.busyId === reg.id,
      tone: 'danger',
    })
  }
  return moreItems
}

/**
 * 统一清单行的操作区（2026-12-19 拆分自 created-agents-unified-row）：
 * 注册表行（派活 / 对话 / 管理菜单）、工作台行（接调度 / 去工作台 / 编辑提示词 / 删除）、
 * 子智能体角色行（编辑角色 / 删除）与详情缺失时的重试出口。
 */
export function UnifiedRowActions({
  item,
  reg,
  title,
  isMaster,
  linkedDefinition,
  moreItems,
  ctx,
  t,
}: {
  item: UnifiedAgentItem
  reg: Reg | undefined
  title: string
  isMaster: boolean
  linkedDefinition: Reg | undefined
  moreItems: RowMenuItem[]
  ctx: CreatedAgentsCtx
  t: RowT
}) {
  if (item.source === 'registry' && reg) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {/* 派活＝就地弹一个小输入框，写完「要它做什么」回车直接交给总管派发（2026-12-16），
            与「在用的」卡片、空态清单、履历抽屉同一条出口；停用或总管本人不能派，不给点不动的入口。 */}
        {reg.status === 'active' && !isMaster ? <MasterDispatchButton agentName={title} /> : null}
        <MasterButton onClick={() => ctx.setChatTarget(reg)} disabled={reg.status !== 'active'}>
          <MessageCircle className="h-3.5 w-3.5" />
          {t('chat')}
        </MasterButton>
        {/* 主次收口（2026-12-18）：卡面只常驻「派活 / 对话」两个主操作，查看/编辑、复制、
            停用/启用、删除全收进「管理」菜单 —— 一屏 10 张卡不再铺出 50 枚同款按钮。 */}
        <CreatedAgentsRowMenu items={moreItems} />
        {isMaster ? (
          <span
            data-testid="master-permanent"
            className="inline-flex items-center gap-1 rounded-md bg-master-gold-soft px-2 py-1 text-size-caption text-master-gold"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {t('neverStop')}
          </span>
        ) : null}
      </div>
    )
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-faint">
      {item.source === 'workspace' ? (
        /* 2026-12-16 收口：这一组的操作原先是一半文字链一半按钮（且大小不一），
           与注册表行并排看像两种东西。现在统一成同组 MasterButton 按钮：
           派活（新弹层）/ 对话 / 接进调度 / 去工作台 / 编辑提示词与模型 / 删除。 */
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {item.dispatchable ? (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-master-green-soft px-1.5 py-0.5 text-size-caption text-master-green"
              data-testid={`workspace-dispatchable-${item.id}`}
            >
              <Sparkles className="h-3 w-3" />
              {t('attached')}
            </span>
          ) : (
            <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-caption text-master-ink-subtle">
              {t('notAttached')}
            </span>
          )}
          {item.dispatchable && linkedDefinition?.status === 'active' && (
            <>
              <MasterDispatchButton agentName={title} />
              <MasterButton onClick={() => ctx.setChatTarget(linkedDefinition)}>
                <MessageCircle className="h-3.5 w-3.5" />
                {t('chat')}
              </MasterButton>
            </>
          )}
          {/* 未接调度时给一条真出口：服务端幂等建 personal 定义，接上后本行会变成「已接调度」。 */}
          {!item.dispatchable && (
            <MasterButton
              onClick={() => void ctx.linkWorkspace(item)}
              disabled={ctx.busyId === item.id}
            >
              {ctx.busyId === item.id ? (
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {t('attach')}
            </MasterButton>
          )}
          <Link
            href={`/agents/${item.id}`}
            className={`${masterButtonVariants({ tone: 'neutral', size: 'caption' })} ${MASTER_BUTTON_PADDING_CLASSES.caption}`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('openWorkspace')}
          </Link>
          {/* 这里原指去市场资料编辑页（改不到提示词）；提示词/模型归 agent_definitions，由 MasterAgentEditor 管。 */}
          {item.definitionId ? (
            <MasterButton onClick={() => ctx.setWorkspaceEditingId(item.definitionId ?? '')}>
              <Pencil className="h-3.5 w-3.5" />
              {t('editPrompt')}
            </MasterButton>
          ) : null}
          <MasterDeleteButton
            onClick={() => {
              ctx.setWorkspaceDeleteTarget(item)
              ctx.setWorkspaceDeleteError('')
            }}
          >
            {t('delete')}
          </MasterDeleteButton>
        </span>
      ) : item.source === 'subagent-role' ? (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {/* 原来的「去子智能体页管理角色」指向 /subagents（那是派单页、不是角色管理），
              文案与去处对不上；角色能改什么就地给弹层：显示名、提示词、能力、擅长任务。 */}
          <MasterButton
            onClick={() => {
              ctx.setRoleEditTarget(item)
              ctx.setNotice('')
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t('editRole')}
          </MasterButton>
          <MasterDeleteButton
            onClick={() => {
              ctx.setRoleDeleteTarget(item)
              ctx.setRoleDeleteError('')
              ctx.setNotice('')
            }}
          >
            {t('deleteRole')}
          </MasterDeleteButton>
        </span>
      ) : (
        /* 明细没取到时不罗列「可做」——给一个真能重试的入口，取到后本行自动换成操作按钮。 */
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {t('detailMissing')}
          <Button variant="ghost" size="auto"
            type="button"
            onClick={() => void ctx.loadUnified(false)}
            className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal underline underline-offset-2 transition hover:text-master-ink"
          >
            {t('retry')}
          </Button>
        </span>
      )}
    </div>
  )
}
