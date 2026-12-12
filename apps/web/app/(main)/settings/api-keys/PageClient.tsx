// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

/**
 * API 密钥页的 Web 承载器 —— 渲染只有一个源：`packages/app/src/features/api-keys/ApiKeysScreen`。
 *
 * 收编前的现状是两套：Web 自己五个文件（page 120 + ApiKeyListCard 253 + CreateKeyDialog 91 +
 * SecretDisplayDialog 84 + PermissionSelector 118 = 666 行），RN 与小程序的共享屏 653 行，
 * 而且连文案命名都是两套（Web 用 `apiKeysPage.*`，共享屏用 `apiKeys.*`）。
 *
 * 本承载器只做 Web 该做的事，一样不多：
 *   - 取数（react-query + helpers 里的 /api/developer/* 端点）
 *   - 平台件注入（剪贴板 → navigator.clipboard + toast；二次确认 → useConfirm）
 *   - 权限点本地化（协议字面值不改写，只把 web 语言包键翻成人话）
 *
 * 共享屏内部零端分支，能力探测式：`onLoadUsage` / `onCopy` / `onConfirm` 不传就不出对应按钮。
 */

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { ApiKeysScreen } from '@ihui/rn-app/features/api-keys/ApiKeysScreen'
import { API_KEY_PERMISSIONS, type ApiKeyPermission } from '@ihui/types'

import { AuthGatePrompt, BackButton } from '@/components/common'
import { Container } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'

import {
  createApiKey,
  deleteApiKey,
  fetchApiKeyUsage,
  fetchApiKeys,
  rotateApiKeySecret,
} from './helpers'

/**
 * 权限点 → web 语言包键（从旧 PermissionSelector 原样搬来，随该组件一起收编）。
 *
 * 对象**键**是 `@ihui/types` 的权限点枚举值，与 /v1/* 路由、后端鉴权中间件、
 * api_keys.permissions 持久化字段做字面比对 —— 协议字面值，不得改写、不得翻译。
 * 对象**值**是 `apiKeyPerms.*` 的**全路径字面量**（存全路径，死键扫描器才看得见引用）。
 */
const PERM_LABELS: Record<ApiKeyPermission, string> = {
  'agents:read': 'apiKeyPerms.agentsRead',
  'agents:call': 'apiKeyPerms.agentsCall',
  'chat:read': 'apiKeyPerms.chatRead',
  'chat:write': 'apiKeyPerms.chatWrite',
  'models:read': 'apiKeyPerms.modelsRead',
  'models:write': 'apiKeyPerms.modelsWrite',
  'embeddings:write': 'apiKeyPerms.embeddingsWrite',
  'files:read': 'apiKeyPerms.filesRead',
  'files:write': 'apiKeyPerms.filesWrite',
  'audio:read': 'apiKeyPerms.audioRead',
  'audio:write': 'apiKeyPerms.audioWrite',
  'voice:stt': 'apiKeyPerms.voiceStt',
  'voice:tts': 'apiKeyPerms.voiceTts',
  'images:write': 'apiKeyPerms.imagesWrite',
  'videos:write': 'apiKeyPerms.videosWrite',
  'videos:read': 'apiKeyPerms.videosRead',
  'threed:write': 'apiKeyPerms.threedWrite',
  'generation:write': 'apiKeyPerms.generationWrite',
  'knowledge:read': 'apiKeyPerms.knowledgeRead',
  'knowledge:write': 'apiKeyPerms.knowledgeWrite',
  'tools:read': 'apiKeyPerms.toolsRead',
  'tools:call': 'apiKeyPerms.toolsCall',
  'memory:read': 'apiKeyPerms.memoryRead',
  'memory:write': 'apiKeyPerms.memoryWrite',
  'messages:read': 'apiKeyPerms.messagesRead',
  'messages:write': 'apiKeyPerms.messagesWrite',
  'user:read': 'apiKeyPerms.userRead',
  'workspace:read': 'apiKeyPerms.workspaceRead',
  'workflows:read': 'apiKeyPerms.workflowsRead',
  'workflows:write': 'apiKeyPerms.workflowsWrite',
  'stats:read': 'apiKeyPerms.statsRead',
  'assistants:read': 'apiKeyPerms.assistantsRead',
  'assistants:write': 'apiKeyPerms.assistantsWrite',
  'threads:read': 'apiKeyPerms.threadsRead',
  'threads:write': 'apiKeyPerms.threadsWrite',
  'runs:read': 'apiKeyPerms.runsRead',
  'runs:write': 'apiKeyPerms.runsWrite',
  'batches:read': 'apiKeyPerms.batchesRead',
  'batches:write': 'apiKeyPerms.batchesWrite',
  'responses:write': 'apiKeyPerms.responsesWrite',
  'realtime:connect': 'apiKeyPerms.realtimeConnect',
  'rerank:write': 'apiKeyPerms.rerankWrite',
  'moderation:write': 'apiKeyPerms.moderationWrite',
  'codebase:read': 'apiKeyPerms.codebaseRead',
  'codebase:write': 'apiKeyPerms.codebaseWrite',
  'diff:apply': 'apiKeyPerms.diffApply',
  'sandbox:run': 'apiKeyPerms.sandboxRun',
  'browser:operate': 'apiKeyPerms.browserOperate',
  'computer:operate': 'apiKeyPerms.computerOperate',
  'web:fetch': 'apiKeyPerms.webFetch',
  'search:web': 'apiKeyPerms.searchWeb',
  'webhooks:manage': 'apiKeyPerms.webhooksManage',
  'connectors:read': 'apiKeyPerms.connectorsRead',
  'connectors:write': 'apiKeyPerms.connectorsWrite',
  'skills:read': 'apiKeyPerms.skillsRead',
  'skills:write': 'apiKeyPerms.skillsWrite',
  'edu:read': 'apiKeyPerms.eduRead',
  'edu:write': 'apiKeyPerms.eduWrite',
  'im:send': 'apiKeyPerms.imSend',
  'publish:operate': 'apiKeyPerms.publishOperate',
  'billing:read': 'apiKeyPerms.billingRead',
  'oauth:manage': 'apiKeyPerms.oauthManage',
  'mcp:connect': 'apiKeyPerms.mcpConnect',
  'publish:submit': 'apiKeyPerms.publishSubmit',
  'ops:execute': 'apiKeyPerms.opsExecute',
}

export default function ApiKeysSettingsPageClient() {
  const t = useTranslations()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const { allow } = useAuthGate()

  // 一次性 secret：创建或轮换成功后才有，关掉即毁（共享屏另有 2 秒防误触冷却）
  const [secret, setSecret] = React.useState<{
    value: string
    source: 'create' | 'rotate'
  } | null>(null)

  const keysQuery = useQuery({ queryKey: ['user-api-keys'], queryFn: fetchApiKeys, enabled: allow })
  const list = keysQuery.data ?? []

  const createMut = useMutation({
    mutationFn: (input: { name: string; permissions: ApiKeyPermission[]; rateLimit: number }) =>
      createApiKey(input),
    onSuccess: (res) => {
      toast.success(t('apiKeys.secretTitle'))
      void qc.invalidateQueries({ queryKey: ['user-api-keys'] })
      setSecret({ value: res.secret, source: 'create' })
    },
    onError: (e: Error) => toast.error(t('apiKeys.createTitle'), { description: e.message }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteApiKey(id),
    onSuccess: () => {
      toast.success(t('apiKeys.delete'))
      void qc.invalidateQueries({ queryKey: ['user-api-keys'] })
    },
    onError: (e: Error) => toast.error(t('apiKeys.deleteTitle'), { description: e.message }),
  })

  const rotateMut = useMutation({
    mutationFn: (id: string) => rotateApiKeySecret(id),
    onSuccess: (res) => {
      toast.success(t('apiKeys.rotateSecretTitle'))
      void qc.invalidateQueries({ queryKey: ['user-api-keys'] })
      setSecret({ value: res.secret, source: 'rotate' })
    },
    onError: (e: Error) => toast.error(t('apiKeys.rotateTitle'), { description: e.message }),
  })

  // 权限选项：只在语言切换时重算，避免每次渲染都翻译 64 条
  const permissionOptions = React.useMemo(
    () =>
      API_KEY_PERMISSIONS.map((value) => ({
        value,
        label: t(PERM_LABELS[value] ?? value),
      })),
    [t],
  )

  if (!allow) {
    return (
      <Container maxWidth="full" className="px-4 py-4">
        <BackButton />
        <AuthGatePrompt message={t('apiKeys.subtitle')} />
      </Container>
    )
  }

  return (
    <Container maxWidth="full" padding={false} className="px-4 py-4">
      <BackButton />
      <ApiKeysScreen
        t={t}
        list={list}
        loading={keysQuery.isLoading}
        error={(keysQuery.error as Error | null)?.message ?? null}
        onReload={() => void keysQuery.refetch()}
        permissionOptions={permissionOptions}
        defaultPermissions={[]}
        onCreate={(input) => createMut.mutateAsync(input).then(() => undefined)}
        creating={createMut.isPending}
        createError={(createMut.error as Error | null)?.message ?? null}
        secret={secret}
        onCloseSecret={() => setSecret(null)}
        onRotate={(id) => rotateMut.mutateAsync(id).then(() => undefined)}
        onDelete={(id) => deleteMut.mutateAsync(id).then(() => undefined)}
        rotatingId={rotateMut.isPending ? (rotateMut.variables ?? null) : null}
        deletingId={deleteMut.isPending ? (deleteMut.variables ?? null) : null}
        onLoadUsage={fetchApiKeyUsage}
        onCopy={(text) => {
          void navigator.clipboard
            ?.writeText(text)
            .then(() => toast.success(t('apiKeys.copySecret')))
            .catch(() => toast.error(t('apiKeys.copySecret')))
        }}
        onConfirm={({ title, message, destructive }) =>
          confirm({
            title,
            description: message,
            variant: destructive ? 'destructive' : 'default',
          })
        }
      />
      <ConfirmDialogRenderer />
    </Container>
  )
}
