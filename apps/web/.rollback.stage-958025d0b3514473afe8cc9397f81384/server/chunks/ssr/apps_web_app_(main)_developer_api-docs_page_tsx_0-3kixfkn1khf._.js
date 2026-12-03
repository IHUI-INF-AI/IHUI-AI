module.exports=[231679,a=>{"use strict";var b=a.i(765099),c=a.i(79182),d=a.i(536179),e=a.i(533969),f=a.i(79028),g=a.i(227775),h=a.i(196056),i=a.i(237598),j=a.i(744060),k=a.i(432336),l=a.i(877083),m=a.i(699950),n=a.i(663635),o=a.i(695011),p=a.i(242711),q=a.i(220468);a.i(118715);var r=a.i(577627);a.i(781031);var s=a.i(120442),t=a.i(279075),u=a.i(458912),v=a.i(968003),w=a.i(968569),x=a.i(192850);a.i(14977);var y=a.i(743628),z=a.i(660381),A=a.i(983058);async function B(){let a=await (0,o._)("/api/developer/api-keys");if(!a.success)throw Error(a.error);return a.data.list}let C=[{lang:"curl",label:"curl",examples:[{titleKey:"exampleBasicOpenai",code:`curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer {{API_KEY}}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
    "temperature": 0.7
  }'`},{titleKey:"exampleStreaming",code:`curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer {{API_KEY}}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "{{STORY_TEXT}}"}],
    "stream": true
  }'`},{titleKey:"exampleAnthropic",code:`curl https://api.ihui.ai/v1/anthropic/messages \\
  -H "x-api-key: {{API_KEY}}" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "claude-3-5-sonnet-20241022",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}]
  }'`}]},{lang:"python",label:"Python",examples:[{title:"openai-sdk",code:`from openai import OpenAI

client = OpenAI(
    api_key="{{API_KEY}}",
    base_url="https://api.ihui.ai/v1"
)

resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
)
print(resp.choices[0].message.content)`},{title:"anthropic-sdk",code:`from anthropic import Anthropic

client = Anthropic(
    api_key="{{API_KEY}}",
    base_url="https://api.ihui.ai/v1/anthropic"
)

msg = client.messages.create(
    model="claude-3-5-sonnet-20241022",
    max_tokens=1024,
    messages=[{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
)
print(msg.content[0].text)`},{title:"requests",code:`import requests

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
print(resp.json())`}]},{lang:"node",label:"Node.js",examples:[{title:"openai",code:`import OpenAI from "openai"

const client = new OpenAI({
  apiKey: "{{API_KEY}}",
  baseURL: "https://api.ihui.ai/v1",
})

const resp = await client.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [{ role: "user", content: "{{SAMPLE_TEXT}}" }],
})
console.log(resp.choices[0].message.content) {{PROD_NOTE}}`},{title:"@anthropic-ai/sdk",code:`import Anthropic from "@anthropic-ai/sdk"

const client = new Anthropic({
  apiKey: "{{API_KEY}}",
  baseURL: "https://api.ihui.ai/v1/anthropic",
})

const msg = await client.messages.create({
  model: "claude-3-5-sonnet-20241022",
  max_tokens: 1024,
  messages: [{ role: "user", content: "{{SAMPLE_TEXT}}" }],
})
console.log(msg.content[0].text) {{PROD_NOTE}}`},{title:"@ihui-ai/sdk",code:`import { createClient } from "@ihui-ai/sdk"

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
console.log(models.data) {{PROD_NOTE}}`},{title:"fetch",code:`const resp = await fetch("https://api.ihui.ai/v1/chat/completions", {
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
console.log(data.choices[0].message.content) {{PROD_NOTE}}`}]},{lang:"go",label:"Go",examples:[{title:"net/http",code:`package main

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
}`}]},{lang:"java",label:"Java",examples:[{title:"OkHttp",code:`import okhttp3.*;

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
}`}]}];function D(){let a=(0,e.f)("apiDocs"),{copy:f}=(0,z.f)(),[g,h]=c.useState(!1),[j,k]=c.useState(null),{data:l=[]}=(0,d.f)({queryKey:["developer","keys"],queryFn:()=>B().catch(()=>[])}),m=a("sampleUserText"),n=a("sampleStoryText"),o=a("sampleProdNote"),q=l[0]?.key??"",r=g?q||"ihui_xxx":q?q.length<=10?q:q.slice(0,6)+"..."+q.slice(-4):"ihui_xxx";async function t(b,c){await f(c)?(k(b),y.toast.success(a("codeCopied")),setTimeout(()=>k(null),1500)):y.toast.error(a("copyFailed"))}return(0,b.jsx)(p.N,{children:(0,b.jsxs)(p.O,{className:"min-[640px]:p-3 space-y-3 p-3",children:[(0,b.jsxs)("div",{className:"flex items-center justify-between gap-2",children:[(0,b.jsxs)("div",{className:"flex items-center gap-2",children:[(0,b.jsx)(u.f,{className:"h-4 w-4 text-primary"}),(0,b.jsx)("p",{className:"text-body font-semibold",children:a("sdkExamplesTitle")})]}),(0,b.jsxs)("button",{onClick:()=>h(a=>!a),className:"flex items-center gap-1 rounded-md px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",children:[g?(0,b.jsx)(x.f,{className:"h-3.5 w-3.5"}):(0,b.jsx)(w.f,{className:"h-3.5 w-3.5"}),g?a("hideKey"):a("showKey")]})]}),(0,b.jsx)("p",{className:"text-label text-muted-foreground",children:a("keyFilledHint",{state:g?a("keyStatePlain"):a("keyStateMasked")})}),(0,b.jsxs)(A.i,{defaultValue:"curl",children:[(0,b.jsx)(A.U,{className:"h-8",children:C.map(a=>(0,b.jsx)(A.k,{value:a.lang,className:"text-label",children:a.label},a.lang))}),C.map(c=>(0,b.jsx)(A.S,{value:c.lang,className:"space-y-3",children:c.examples.map((d,e)=>{let f=`${c.lang}-${e}`,g=d.code.replace(/{{API_KEY}}/g,r).replace(/{{SAMPLE_TEXT}}/g,m).replace(/{{STORY_TEXT}}/g,n).replace(/{{PROD_NOTE}}/g,o),h=j===f;return(0,b.jsxs)("div",{className:"space-y-1.5",children:[(0,b.jsx)("p",{className:"text-label font-medium text-muted-foreground",children:"titleKey"in d?a(d.titleKey):d.title}),(0,b.jsxs)("div",{className:"relative",children:[(0,b.jsx)("pre",{className:(0,s.f)("overflow-x-auto rounded-md bg-zinc-100 p-3 text-label leading-relaxed text-zinc-800","dark:bg-zinc-950 dark:text-zinc-100"),children:(0,b.jsx)("code",{className:"font-mono",children:g})}),(0,b.jsx)("button",{onClick:()=>t(f,g),className:"absolute right-2 top-2 rounded-md bg-zinc-800 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-zinc-100","aria-label":a("copyCodeAriaLabel"),children:h?(0,b.jsx)(v.f,{className:"h-3.5 w-3.5 text-emerald-400"}):(0,b.jsx)(i.f,{className:"h-3.5 w-3.5"})})]})]},f)})},c.lang))]})]})})}var E=a.i(270953),F=a.i(442036),G=a.i(304117),H=a.i(264193);let I=`curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer ihui_xxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "{{SAMPLE_TEXT}}"}],
    "temperature": 0.7,
    "max_tokens": 1024
  }'`,J=new Set(["-X","-H","-o","-u","--user","--url","-A","--connect-timeout"]),K=new Set(["-d","--data","--data-raw","--data-binary","--data-ascii"]);function L(){let a=(0,e.f)("apiDocs"),d=(0,E.useRouter)(),f=I.replace(/\{\{SAMPLE_TEXT\}\}/g,a("sampleUserText")),[g,h]=c.useState(f);return(0,b.jsx)(p.N,{children:(0,b.jsxs)(p.O,{className:"min-[640px]:p-3 space-y-3 p-3",children:[(0,b.jsxs)("div",{className:"flex items-center gap-2",children:[(0,b.jsx)(G.f,{className:"h-4 w-4 text-primary"}),(0,b.jsx)("p",{className:"text-body font-semibold",children:a("curlLinkTitle")})]}),(0,b.jsx)("p",{className:"text-label text-muted-foreground",children:a("curlLinkDesc")}),(0,b.jsx)("textarea",{value:g,onChange:a=>h(a.target.value),spellCheck:!1,className:"min-h-[140px] w-full resize-y rounded-md border bg-background px-3 py-2 font-mono text-label leading-relaxed outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus",placeholder:a("curlPlaceholder")}),(0,b.jsxs)("div",{className:"flex items-center justify-end gap-2",children:[(0,b.jsx)(H.f,{size:"sm",variant:"outline",onClick:()=>h(f),children:a("resetSample")}),(0,b.jsxs)(H.f,{size:"sm",onClick:function(){let b=function(a){let b=a.replace(/\\\s*\n/g," ").trim();if(!/^curl\b/i.test(b))return null;let c=function(a){let b=[],c=0;for(;c<a.length;){for(;c<a.length&&/\s/.test(a.charAt(c));)c++;if(c>=a.length)break;let d=a.charAt(c);if("'"===d||'"'===d){let e=a.indexOf(d,c+1);if(-1===e){b.push(a.slice(c+1));break}b.push(a.slice(c+1,e)),c=e+1}else{let d=c;for(;d<a.length&&!/\s/.test(a.charAt(d));)d++;b.push(a.slice(c,d)),c=d}}return b}(b),d="";for(let a=1;a<c.length;a++){let b=c[a]??"";K.has(b)?(a+1<c.length&&(d=c[a+1]??""),a++):J.has(b)&&a++}if(!d)return null;try{let a=JSON.parse(d),b={};return"string"==typeof a.model&&(b.model=a.model),Array.isArray(a.messages)&&(b.messages=a.messages),"number"==typeof a.temperature&&(b.temperature=a.temperature),"number"==typeof a.max_tokens&&(b.max_tokens=a.max_tokens),"boolean"==typeof a.stream&&(b.stream=a.stream),b}catch{return null}}(g);if(!b)return void y.toast.error(a("parseFailed"));let c=JSON.stringify(b);d.push(`/playground?prefill=${btoa(encodeURIComponent(c).replace(/%([0-9A-F]{2})/g,(a,b)=>String.fromCharCode(parseInt(b,16))))}`)},children:[(0,b.jsx)(F.f,{className:"h-3.5 w-3.5"}),a("openInPlayground")]})]})]})})}var M=a.i(431067);let N={GET:"bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",POST:"bg-amber-500/10 text-amber-600 dark:text-amber-400",PUT:"bg-purple-500/10 text-purple-600 dark:text-purple-400",DELETE:"bg-rose-500/10 text-rose-600 dark:text-rose-400",PATCH:"bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"},O=[{method:"POST",path:"/v1/chat/completions",descKey:"endpoints.chatCompletions"},{method:"POST",path:"/v1/anthropic/messages",descKey:"endpoints.anthropicMessages"},{method:"GET",path:"/v1/models",descKey:"endpoints.listModels"},{method:"POST",path:"/v1/rerank",descKey:"endpoints.rerank"},{method:"POST",path:"/v1/moderations",descKey:"endpoints.moderations"},{method:"GET",path:"/v1/realtime",descKey:"endpoints.realtime"},{method:"POST",path:"/v1/midjourney/imagine",descKey:"endpoints.midjourneyImagine"},{method:"POST",path:"/v1/mcp/tools/call",descKey:"endpoints.mcpToolsCall"},{method:"POST",path:"/v1/responses",descKey:"endpoints.responses"},{method:"POST",path:"/v1/batch",descKey:"endpoints.batch"},{method:"POST",path:"/v1/assistants",descKey:"endpoints.assistants"},{method:"POST",path:"/v1/audio/translations",descKey:"endpoints.audioTranslations"},{method:"POST",path:"/v1/fine_tuning/jobs",descKey:"endpoints.fineTuningJobs"},{method:"GET",path:"/v1/files",descKey:"endpoints.files"},{method:"GET",path:"/api/public/status/overview",descKey:"endpoints.statusOverview"},{method:"GET",path:"/api/public/status/models",descKey:"endpoints.statusModels"},{method:"GET",path:"/api/public/status/incidents",descKey:"endpoints.statusIncidents"},{method:"POST",path:"/api/developer/api-keys/:id/shares",descKey:"endpoints.apiKeyShares"},{method:"GET",path:"/api/admin/export/orders.csv",descKey:"endpoints.exportOrdersCsv"},{method:"GET",path:"/api/admin/export/relay-logs.csv",descKey:"endpoints.exportRelayLogsCsv"},{method:"GET",path:"/api/developer/conversations",descKey:"endpoints.developerConversations"}];function P({icon:a,title:c,children:d}){return(0,b.jsx)(p.N,{children:(0,b.jsxs)(p.O,{className:"min-[640px]:p-3 space-y-3 p-3",children:[(0,b.jsxs)("div",{className:"flex items-center gap-2",children:[(0,b.jsx)(a,{className:"h-4 w-4 text-primary"}),(0,b.jsx)("p",{className:"text-body font-semibold",children:c})]}),d]})})}a.s(["default",0,function(){let a=(0,e.f)("developerApiDocsPage"),[p,u]=c.useState(""),[v,w]=c.useState(null),{data:x=[],isLoading:y,error:z}=(0,d.f)({queryKey:["developer","api-docs"],queryFn:()=>(0,o.Y)("/api/developer/docs").catch(()=>[])}),A=c.useMemo(()=>{if(!p.trim())return x;let a=p.toLowerCase();return x.map(b=>({...b,endpoints:b.endpoints.filter(b=>b.path.toLowerCase().includes(a)||b.summary.toLowerCase().includes(a)||b.category.toLowerCase().includes(a))})).filter(a=>a.endpoints.length>0)},[x,p]),B=A.flatMap(a=>a.endpoints),C=B.find(a=>a.id===v)??B[0]??null;return c.useEffect(()=>{!v&&B.length>0&&w(B[0]?.id??null)},[B,v]),(0,b.jsxs)("div",{className:"px-4 py-4 space-y-4",children:[(0,b.jsx)(M.BackButton,{}),(0,b.jsxs)("div",{children:[(0,b.jsxs)("h1",{className:"flex items-center gap-2 text-heading font-bold tracking-tight",children:[(0,b.jsx)(f.f,{className:"h-5 w-5 text-primary"}),a("title")]}),(0,b.jsx)("p",{className:"mt-0.5 text-body text-muted-foreground",children:a("subtitle")})]}),z&&(0,b.jsx)(r.Alert,{variant:"danger",description:z.message}),(0,b.jsxs)(P,{icon:j.f,title:a("sections.quickStart"),children:[(0,b.jsxs)("ol",{className:"space-y-1 text-label text-muted-foreground",children:[(0,b.jsxs)("li",{children:[(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("steps.step1Title")})," ",a("steps.step1Desc")]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("steps.step2Title")})," ",a("steps.step2Desc")]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("steps.step3Title")})," ",a("steps.step3Desc")]})]}),(0,b.jsx)("pre",{className:"overflow-x-auto rounded-md bg-zinc-100 p-3 text-label text-zinc-800 dark:bg-zinc-950 dark:text-zinc-100",children:(0,b.jsx)("code",{className:"font-mono",children:`curl https://api.ihui.ai/v1/chat/completions \\
  -H "Authorization: Bearer ihui_xxx" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}'`})})]}),(0,b.jsxs)(P,{icon:k.f,title:a("sections.auth"),children:[(0,b.jsxs)("p",{className:"text-label text-muted-foreground",children:[a("auth.descPrefix"),(0,b.jsx)("code",{className:"mx-1 rounded bg-muted px-1 py-0.5 font-mono",children:"Authorization: Bearer ihui_xxx"}),a("auth.descMid"),(0,b.jsx)("code",{className:"mx-1 rounded bg-muted px-1 py-0.5 font-mono",children:"x-api-key"}),a("auth.descSuffix")]}),(0,b.jsx)("ul",{className:"space-y-1 text-label",children:O.map(c=>(0,b.jsxs)("li",{className:"flex items-center gap-2",children:[(0,b.jsx)("span",{className:(0,s.f)("rounded px-1.5 py-0.5 font-mono text-label font-bold",N[c.method]),children:c.method}),(0,b.jsx)("code",{className:"font-mono",children:c.path}),(0,b.jsxs)("span",{className:"text-muted-foreground",children:["— ",a(c.descKey)]})]},c.path))})]}),(0,b.jsxs)(P,{icon:f.f,title:a("sections.endpointList"),children:[(0,b.jsxs)("div",{className:"relative",children:[(0,b.jsx)(h.f,{className:"absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"}),(0,b.jsx)(q.f,{value:p,onChange:a=>u(a.target.value),placeholder:a("searchPlaceholder"),className:"pl-9"})]}),y?(0,b.jsxs)("div",{className:"flex items-center justify-center py-6 text-muted-foreground",children:[(0,b.jsx)(g.f,{className:"mr-2 h-4 w-4 animate-spin"}),a("loading")]}):0===A.length?(0,b.jsx)("p",{className:"py-6 text-center text-body text-muted-foreground",children:a("noDocs")}):(0,b.jsxs)("div",{className:"grid grid-cols-1 gap-3 min-[1024px]:grid-cols-[240px_1fr]",children:[(0,b.jsx)("aside",{className:"space-y-2 min-[1024px]:max-h-[60vh] min-[1024px]:overflow-y-auto min-[1024px]:pr-1",children:A.map(a=>(0,b.jsxs)("div",{children:[(0,b.jsx)("p",{className:"mb-1 px-1 text-label font-semibold uppercase text-muted-foreground",children:a.category}),(0,b.jsx)("div",{className:"space-y-0.5",children:a.endpoints.map(a=>(0,b.jsxs)("button",{onClick:()=>w(a.id),className:(0,s.f)("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label transition-colors",C?.id===a.id?"bg-primary/10 text-primary":"hover:bg-accent hover:text-accent-foreground"),children:[(0,b.jsx)("span",{className:(0,s.f)("shrink-0 rounded px-1 py-0.5 text-label font-bold",N[a.method]),children:a.method}),(0,b.jsx)("span",{className:"truncate",children:a.path})]},a.id))})]},a.category))}),C&&(0,b.jsxs)("div",{className:"space-y-3",children:[(0,b.jsxs)("div",{className:"flex items-center gap-2",children:[(0,b.jsx)("span",{className:(0,s.f)("rounded px-1.5 py-0.5 text-label font-bold",N[C.method]),children:C.method}),(0,b.jsx)("code",{className:"flex-1 min-w-0 text-body font-medium",children:C.path}),(0,b.jsx)("button",{onClick:()=>{var b;return b=C.path,void navigator.clipboard?.writeText(b).then(()=>n.toast.success(a("toastCopied")),()=>n.toast.error(a("toastCopyFailed")))},className:"rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",children:(0,b.jsx)(i.f,{className:"h-3.5 w-3.5"})})]}),(0,b.jsx)("p",{className:"text-body text-muted-foreground",children:C.summary}),C.params&&C.params.length>0&&(0,b.jsxs)("div",{className:"space-y-1.5",children:[(0,b.jsx)("p",{className:"text-body font-semibold",children:a("requestParams")}),C.params.map(c=>(0,b.jsxs)("div",{className:"flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label",children:[(0,b.jsx)("code",{className:"font-mono font-medium",children:c.name}),(0,b.jsx)("span",{className:"text-muted-foreground",children:c.type}),(0,b.jsx)("span",{className:c.required?"text-rose-600 dark:text-rose-400":"text-muted-foreground",children:c.required?a("yes"):a("no")}),(0,b.jsx)("span",{className:"text-muted-foreground",children:c.description??"-"})]},c.name))]}),C.responseExample&&(0,b.jsxs)("div",{children:[(0,b.jsx)("p",{className:"mb-1.5 text-body font-semibold",children:a("responseExample")}),(0,b.jsx)("pre",{className:"overflow-x-auto rounded-md bg-muted/50 p-3 text-label",children:(0,b.jsx)("code",{children:C.responseExample})})]})]})]})]}),(0,b.jsx)(t.f,{}),(0,b.jsx)(D,{}),(0,b.jsx)(L,{}),(0,b.jsx)(P,{icon:l.f,title:a("sections.rateLimit"),children:(0,b.jsxs)("ul",{className:"space-y-1 text-label",children:[(0,b.jsx)("li",{children:a("rateLimit.tiers")}),(0,b.jsxs)("li",{className:"text-muted-foreground",children:[a("rateLimit.overLimitPrefix")," ",(0,b.jsx)("code",{className:"font-mono",children:"1004"}),a("rateLimit.overLimitSuffix")]})]})}),(0,b.jsx)(P,{icon:m.f,title:a("sections.billing"),children:(0,b.jsxs)("ul",{className:"space-y-1 text-label text-muted-foreground",children:[(0,b.jsxs)("li",{children:["· ",(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("billing.promptCacheTerm")}),a("billing.promptCacheDesc")]}),(0,b.jsxs)("li",{children:["· ",(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("billing.responseCacheTerm")}),a("billing.responseCacheDesc1")," ",(0,b.jsx)("code",{className:"font-mono",children:"X-Cache: HIT"}),a("billing.responseCacheDesc2")," ",(0,b.jsx)("code",{className:"font-mono",children:"X-Cache-Bypass: true"})," ",a("billing.responseCacheDesc3")]}),(0,b.jsxs)("li",{children:["· ",(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("billing.tieredTerm")}),a("billing.tieredDesc")]}),(0,b.jsxs)("li",{children:["· ",(0,b.jsx)("span",{className:"font-medium text-foreground",children:a("billing.groupRateTerm")}),a("billing.groupRateDesc")]}),(0,b.jsxs)("li",{children:["· ",(0,b.jsx)("span",{className:"font-medium text-foreground",children:"rerank/moderations"}),a("billing.rerankDesc")]}),(0,b.jsxs)("li",{children:["· ",a("billing.unit")," ",(0,b.jsx)("code",{className:"font-mono",children:"1005"}),a("billing.unitSuffix")]})]})})]})}],231679)}];