// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { toast } from '@/components/common'

import { Button, Card, CardContent, Textarea } from '@ihui/ui-react'
const MagicIcon = semanticIconComponent('aiMagic')

interface PlaygroundPrefill {
  model?: string
  messages?: Array<{ role: string; content: string }>
  temperature?: number
  max_tokens?: number
  stream?: boolean
}

const SAMPLE_CURL = `curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer ihui_xxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
    "temperature": 0.7,
    "max_tokens": 1024
  }'`

/** 将 curl 命令按引号与空白拆分为 token(支持单/双引号) */
function tokenizeCurl(s: string): string[] {
  const tokens: string[] = []
  let i = 0
  while (i < s.length) {
    while (i < s.length && /\s/.test(s.charAt(i))) i++
    if (i >= s.length) break
    const ch = s.charAt(i)
    if (ch === "'" || ch === '"') {
      const end = s.indexOf(ch, i + 1)
      if (end === -1) {
        tokens.push(s.slice(i + 1))
        break
      }
      tokens.push(s.slice(i + 1, end))
      i = end + 1
    } else {
      let j = i
      while (j < s.length && !/\s/.test(s.charAt(j))) j++
      tokens.push(s.slice(i, j))
      i = j
    }
  }
  return tokens
}

const VALUE_FLAGS = new Set(['-X', '-H', '-o', '-u', '--user', '--url', '-A', '--connect-timeout'])
const BODY_FLAGS = new Set(['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'])

/** 解析 curl 提取请求体中的模型/消息/采样参数,失败返回 null */
function parseCurl(input: string): PlaygroundPrefill | null {
  const cleaned = input.replace(/\\\s*\n/g, ' ').trim()
  if (!/^curl\b/i.test(cleaned)) return null
  const tokens = tokenizeCurl(cleaned)
  let body = ''
  for (let i = 1; i < tokens.length; i++) {
    const tk = tokens[i] ?? ''
    if (BODY_FLAGS.has(tk)) {
      if (i + 1 < tokens.length) body = tokens[i + 1] ?? ''
      i++
    } else if (VALUE_FLAGS.has(tk)) {
      i++
    }
  }
  if (!body) return null
  try {
    const obj = JSON.parse(body) as Record<string, unknown>
    const result: PlaygroundPrefill = {}
    if (typeof obj.model === 'string') result.model = obj.model
    if (Array.isArray(obj.messages)) {
      result.messages = obj.messages as Array<{ role: string; content: string }>
    }
    if (typeof obj.temperature === 'number') result.temperature = obj.temperature
    if (typeof obj.max_tokens === 'number') result.max_tokens = obj.max_tokens
    if (typeof obj.stream === 'boolean') result.stream = obj.stream
    return result
  } catch {
    return null
  }
}

/** UTF-8 安全的 base64 编码(浏览器端) */
function utf8ToBase64(str: string): string {
  return btoa(
    encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode(parseInt(p1, 16)),
    ),
  )
}

export function CurlPlayground(): React.JSX.Element {
  const t = useTranslations('apiDocs')
  const router = useRouter()
  const sampleCurl = SAMPLE_CURL.replace(/\{\{SAMPLE_TEXT\}\}/g, t('sampleUserText'))
  const [curl, setCurl] = React.useState(sampleCurl)

  function openInPlayground() {
    const parsed = parseCurl(curl)
    if (!parsed) {
      toast.error(t('parseFailed'))
      return
    }
    const json = JSON.stringify(parsed)
    router.push(`/playground?prefill=${utf8ToBase64(json)}`)
  }

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-center gap-2">
          <MagicIcon className="h-4 w-4 text-primary" />
          <p className="section-title-sm">{t('curlLinkTitle')}</p>
        </div>
        <p className="text-label text-muted-foreground">{t('curlLinkDesc')}</p>

        <Textarea
          value={curl}
          onChange={(e) => setCurl(e.target.value)}
          spellCheck={false}
          className="min-h-[140px] w-full resize-y rounded-md border border-stroke-default bg-background px-3 py-2 font-mono text-label leading-relaxed outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
          placeholder={t('curlPlaceholder')}
        />

        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setCurl(sampleCurl)}>
            {t('resetSample')}
          </Button>
          <Button size="sm" onClick={openInPlayground}>
            <Play className="h-3.5 w-3.5" />
            {t('openInPlayground')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
