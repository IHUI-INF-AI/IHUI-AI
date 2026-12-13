// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Code2, Copy, Check, Eye, EyeOff } from 'lucide-react'
import { toast } from '@/components/common'

import { fetchApi } from '@/lib/api'
import { useClipboard } from '@/hooks/use-clipboard'
import { Card, CardContent, Tabs, TabsList, TabsTrigger, TabsContent, IconButton, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

interface ApiKey {
  key: string
}

async function fetchKeys(): Promise<ApiKey[]> {
  const r = await fetchApi<{ list: ApiKey[] }>('/api/developer/api-keys')
  if (!r.success) throw new Error(r.error)
  return r.data.list
}

type Lang = 'curl' | 'python' | 'node' | 'go' | 'java'

/** 代码示例标题的 i18n 键(非组件常量表不得调 hook,由渲染处取词) */
type ExampleTitleKey = 'exampleBasicOpenai' | 'exampleStreaming' | 'exampleAnthropic'

/** title 是不可译的字面包名(如 openai-sdk);中文标题一律走 titleKey 由渲染处 t() 取词 */
type CodeExample = { code: string } & ({ title: string } | { titleKey: ExampleTitleKey })

interface LangGroup {
  lang: Lang
  label: string
  examples: CodeExample[]
}

const TEMPLATES: LangGroup[] = [
  {
    lang: 'curl',
    label: 'curl',
    examples: [
      {
        titleKey: 'exampleBasicOpenai',
        code: `curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer {{API_KEY}}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
    "temperature": 0.7
  }'`,
      },
      {
        titleKey: 'exampleStreaming',
        code: `curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer {{API_KEY}}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "{{STORY_TEXT}}"}],
    "stream": true
  }'`,
      },
      {
        titleKey: 'exampleAnthropic',
        code: `curl https://api.ihui.ai/v1/anthropic/messages \\
  -H "x-api-key: {{API_KEY}}" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "claude-3-5-sonnet-20241022",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}]
  }'`,
      },
    ],
  },
  {
    lang: 'python',
    label: 'Python',
    examples: [
      {
        title: 'openai-sdk',
        code: `from openai import OpenAI

client = OpenAI(
    api_key="{{API_KEY}}",
    base_url="https://api.ihui.ai/v1"
)

resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
)
print(resp.choices[0].message.content)`,
      },
      {
        title: 'anthropic-sdk',
        code: `from anthropic import Anthropic

client = Anthropic(
    api_key="{{API_KEY}}",
    base_url="https://api.ihui.ai/v1/anthropic"
)

msg = client.messages.create(
    model="claude-3-5-sonnet-20241022",
    max_tokens=1024,
    messages=[{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
)
print(msg.content[0].text)`,
      },
      {
        title: 'requests',
        code: `import requests

resp = requests.post(
    "https://api.ihui.ai/v1/chat/completions",
    headers={
        "Authorization": "Bearer {{API_KEY}}",
        "Content-Type": "application/json",
    },
    json={
        "model": "gpt-4o-mini",
        "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
    },
)
print(resp.json())`,
      },
    ],
  },
  {
    lang: 'node',
    label: 'Node.js',
    examples: [
      {
        title: 'openai',
        code: `import OpenAI from "openai"

const client = new OpenAI({
  apiKey: "{{API_KEY}}",
  baseURL: "https://api.ihui.ai/v1",
})

const resp = await client.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [{ role: "user", content: "{{SAMPLE_TEXT}}" }],
})
console.log(resp.choices[0].message.content) {{PROD_NOTE}}`,
      },
      {
        title: '@anthropic-ai/sdk',
        code: `import Anthropic from "@anthropic-ai/sdk"

const client = new Anthropic({
  apiKey: "{{API_KEY}}",
  baseURL: "https://api.ihui.ai/v1/anthropic",
})

const msg = await client.messages.create({
  model: "claude-3-5-sonnet-20241022",
  max_tokens: 1024,
  messages: [{ role: "user", content: "{{SAMPLE_TEXT}}" }],
})
console.log(msg.content[0].text) {{PROD_NOTE}}`,
      },
      {
        title: '@ihui-ai/sdk',
        code: `import { createClient } from "@ihui-ai/sdk"

const client = createClient({
  apiKey: "{{API_KEY}}",
  baseUrl: "https://api.ihui.ai",
})

// 非流式对话
const resp = await client.ai.completions({
  model: "gpt-4o-mini",
  messages: [{ role: "user", content: "{{SAMPLE_TEXT}}" }],
})
console.log(resp.choices[0].message.content) {{PROD_NOTE}}

// 获取模型列表
const models = await client.ai.listModels()
console.log(models.data) {{PROD_NOTE}}`,
      },
      {
        title: 'fetch',
        code: `const resp = await fetch("https://api.ihui.ai/v1/chat/completions", {
  method: "POST",
  headers: {
    Authorization: "Bearer {{API_KEY}}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "{{SAMPLE_TEXT}}" }],
  }),
})
const data = await resp.json()
console.log(data.choices[0].message.content) {{PROD_NOTE}}`,
      },
    ],
  },
  {
    lang: 'go',
    label: 'Go',
    examples: [
      {
        title: 'net/http',
        code: `package main

import (
  "bytes"
  "encoding/json"
  "fmt"
  "io"
  "net/http"
)

func main() {
  body, _ := json.Marshal(map[string]interface{}{
    "model": "gpt-4o-mini",
    "messages": []map[string]string{{"role": "user", "content": "{{SAMPLE_TEXT}}"}},
  })
  req, _ := http.NewRequest("POST", "https://api.ihui.ai/v1/chat/completions", bytes.NewReader(body))
  req.Header.Set("Authorization", "Bearer {{API_KEY}}")
  req.Header.Set("Content-Type", "application/json")
  resp, _ := http.DefaultClient.Do(req)
  defer resp.Body.Close()
  data, _ := io.ReadAll(resp.Body)
  fmt.Println(string(data))
}`,
      },
    ],
  },
  {
    lang: 'java',
    label: 'Java',
    examples: [
      {
        title: 'OkHttp',
        code: `import okhttp3.*;

OkHttpClient client = new OkHttpClient();

String json = """
    {"model":"gpt-4o-mini","messages":[{"role":"user","content":"{{SAMPLE_TEXT}}"}]}
    """;

Request request = new Request.Builder()
    .url("https://api.ihui.ai/v1/chat/completions")
    .addHeader("Authorization", "Bearer {{API_KEY}}")
    .addHeader("Content-Type", "application/json")
    .post(RequestBody.create(json, MediaType.parse("application/json")))
    .build();

try (Response resp = client.newCall(request).execute()) {
  System.out.println(resp.body().string());
}`,
      },
    ],
  },
]

function maskKey(k: string): string {
  if (!k) return 'ihui_xxx'
  if (k.length <= 10) return k
  return k.slice(0, 6) + '...' + k.slice(-4)
}

export function SdkExamples(): React.JSX.Element {
  const t = useTranslations('apiDocs')
  const { copy } = useClipboard()
  const [reveal, setReveal] = React.useState(false)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)

  const { data: keys = [] } = useQuery({
    queryKey: ['developer', 'keys'],
    queryFn: () => fetchKeys().catch(() => [] as ApiKey[]),
  })

  const sampleText = t('sampleUserText')
  const storyText = t('sampleStoryText')
  const prodNote = t('sampleProdNote')

  const realKey = keys[0]?.key ?? ''
  const apiKey = reveal ? realKey || 'ihui_xxx' : maskKey(realKey)

  async function handleCopy(id: string, code: string) {
    const ok = await copy(code)
    if (ok) {
      setCopiedId(id)
      toast.success(t('codeCopied'))
      setTimeout(() => setCopiedId(null), 1500)
    } else {
      toast.error(t('copyFailed'))
    }
  }

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            <p className="text-body font-semibold">{t('sdkExamplesTitle')}</p>
          </div>
          <Button
            variant="bare"
            onClick={() => setReveal((v) => !v)}
            className="h-auto flex items-center gap-1 rounded-md px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {reveal ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {reveal ? t('hideKey') : t('showKey')}
          </Button>
        </div>
        <p className="text-label text-muted-foreground">
          {t('keyFilledHint', { state: reveal ? t('keyStatePlain') : t('keyStateMasked') })}
        </p>

        <Tabs defaultValue="curl">
          <TabsList className="h-8">
            {TEMPLATES.map((g) => (
              <TabsTrigger key={g.lang} value={g.lang} className="text-label">
                {g.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {TEMPLATES.map((g) => (
            <TabsContent key={g.lang} value={g.lang} className="space-y-3">
              {g.examples.map((ex, idx) => {
                const id = `${g.lang}-${idx}`
                const code = ex.code
                  .replace(/{{API_KEY}}/g, apiKey)
                  .replace(/{{SAMPLE_TEXT}}/g, sampleText)
                  .replace(/{{STORY_TEXT}}/g, storyText)
                  .replace(/{{PROD_NOTE}}/g, prodNote)
                const copied = copiedId === id
                return (
                  <div key={id} className="space-y-1.5">
                    <p className="text-label font-medium text-muted-foreground">
                      {'titleKey' in ex ? t(ex.titleKey) : ex.title}
                    </p>
                    <div className="relative">
                      <pre
                        className={cn(
                          // 2026-08-17 P3:dark 模式代码块用更深 zinc-950(与 markdown-stream 对齐),
                          // 原 bg-zinc-950 light + dark:bg-zinc-900 反向(light 比 dark 更深),已修正
                          'overflow-x-auto rounded-md bg-zinc-100 p-3 text-label leading-relaxed text-zinc-800',
                          'dark:bg-zinc-950 dark:text-zinc-100',
                        )}
                      >
                        <code className="font-mono">{code}</code>
                      </pre>
                      <IconButton
                        size="compact"
                        onClick={() => handleCopy(id, code)}
                        className="absolute right-2 top-2 bg-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100"
                        aria-label={t('copyCodeAriaLabel')}
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </IconButton>
                    </div>
                  </div>
                )
              })}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
