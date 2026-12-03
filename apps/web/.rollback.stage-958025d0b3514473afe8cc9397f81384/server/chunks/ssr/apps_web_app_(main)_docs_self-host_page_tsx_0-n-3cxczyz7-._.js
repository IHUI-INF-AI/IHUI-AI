module.exports=[506525,a=>{"use strict";var b=a.i(617804),c=a.i(822383),d=a.i(398327),e=a.i(541210),f=a.i(352609),g=a.i(419925),h=a.i(141942);let i={"@context":"https://schema.org","@graph":[{"@type":"TechArticle","@id":"https://aizhs.top/docs/self-host#article",headline:"智汇 AI 自托管部署指南",description:"Docker Compose 单机版 + Kubernetes Helm Chart 多节点版完整部署指南,含环境要求、配置、监控、备份、升级。",author:{"@id":"https://aizhs.top/#organization"},publisher:{"@id":"https://aizhs.top/#organization"},datePublished:"2024-01-01",dateModified:"2026-08-01",proficiencyLevel:"Expert",dependencies:["Docker 24+","Kubernetes 1.28+","PostgreSQL 18+","Redis 7+"]},{"@type":"BreadcrumbList","@id":"https://aizhs.top/docs/self-host#breadcrumb",itemListElement:[{"@type":"ListItem",position:1,name:"首页",item:"https://aizhs.top"},{"@type":"ListItem",position:2,name:"文档",item:"https://aizhs.top/docs"},{"@type":"ListItem",position:3,name:"自托管部署",item:"https://aizhs.top/docs/self-host"}]}]};async function j(){let a=await (0,c.f)("docs");return{title:a("meta.self-host.title"),description:a("meta.self-host.description"),alternates:{canonical:"/docs/self-host",languages:{"x-default":"/docs/self-host"}},openGraph:{title:a("meta.self-host.title"),description:a("meta.self-host.description"),url:"https://aizhs.top/docs/self-host",type:"article"}}}a.s(["default",0,function(){return(0,b.jsxs)("main",{className:"px-4 mx-auto w-full max-w-5xl py-4",children:[(0,b.jsx)("script",{type:"application/ld+json",dangerouslySetInnerHTML:{__html:(0,h.f)(i)}}),(0,b.jsxs)("header",{className:"space-y-4 text-center",children:[(0,b.jsxs)("div",{className:"inline-flex items-center gap-2 rounded border bg-card px-3 py-1 text-label font-medium text-muted-foreground",children:[(0,b.jsx)(d.f,{className:"h-3.5 w-3.5"}),"自托管部署"]}),(0,b.jsx)("h1",{className:"text-display min-[768px]:text-4xl min-[1024px]:text-5xl font-bold tracking-tight",children:"自托管部署智汇 AI"}),(0,b.jsx)("p",{className:"mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg",children:"从单机 Docker Compose 到 Kubernetes 多节点高可用,完整覆盖企业级私有化部署。 Apache 2.0 开源,数据 100% 在你的基础设施。"})]}),(0,b.jsxs)("section",{id:"docker-compose",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"方式一:Docker Compose 单机版(5 分钟)"}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3 space-y-4",children:[(0,b.jsx)("p",{className:"font-[weight:inherit] text-body text-muted-foreground",children:"适合个人开发者、小团队、PoC 验证。一台服务器即可运行全部服务。"}),(0,b.jsx)("h3",{className:"text-lg font-semibold",children:"环境要求"}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"CPU"}),":2 核(推荐 4 核)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"内存"}),":4 GB RAM(推荐 8 GB)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"磁盘"}),":20 GB SSD(推荐 50 GB)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"系统"}),":Linux / macOS / Windows WSL2"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"软件"}),":Docker 24+ / Docker Compose v2+"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"GPU"}),":不需要(默认走云端 API,本地模型可接 Ollama)"]})]}),(0,b.jsx)("h3",{className:"text-lg font-semibold",children:"部署步骤"}),(0,b.jsx)(g.CodeBlock,{language:"bash",code:`# 1. 克隆仓库
git clone https://github.com/ihui-ai/ihui-ai.git
cd ihui-ai

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env,必填项:
# - DATABASE_URL=postgresql://ihui:ihui@postgres:5432/ihui
# - REDIS_URL=redis://redis:6379
# - JWT_SECRET=<随机 32 字符串>
# - OPENAI_API_KEY=sk-...(可选,不填则用统一积分)

# 3. 一键启动
docker compose up -d

# 4. 查看日志
docker compose logs -f web api ai-service

# 5. 访问
open http://localhost:8801
# 管理员:admin(口令由部署环境注入,首次登录后立即改密)`}),(0,b.jsxs)("div",{className:"font-[weight:inherit] rounded-lg border bg-background p-3 text-body",children:[(0,b.jsx)("p",{className:"font-semibold",children:"服务端口"}),(0,b.jsxs)("ul",{className:"ml-4 mt-2 list-disc space-y-1 text-muted-foreground",children:[(0,b.jsxs)("li",{children:[(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"8801"})," — Web 前端(Next.js 16)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"3001"})," — API 后端(Fastify 5)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"8000"})," — AI Service(FastAPI)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"5432"})," — PostgreSQL 18"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"6379"})," — Redis 7"]})]})]})]})]}),(0,b.jsxs)("section",{id:"kubernetes",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"方式二:Kubernetes Helm Chart(高可用)"}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3 space-y-4",children:[(0,b.jsx)("p",{className:"font-[weight:inherit] text-body text-muted-foreground",children:"适合企业生产环境,支持水平扩展、滚动升级、自动备份、监控告警。"}),(0,b.jsx)("h3",{className:"text-lg font-semibold",children:"集群要求"}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsx)("li",{children:"Kubernetes 1.28+"}),(0,b.jsx)("li",{children:"至少 3 节点(控制面 + 2 工作节点)"}),(0,b.jsx)("li",{children:"每节点 4 核 / 8 GB RAM"}),(0,b.jsx)("li",{children:"StorageClass(默认提供 local-path,生产建议用云盘)"}),(0,b.jsx)("li",{children:"Ingress Controller(Nginx / Traefik / ALB)"}),(0,b.jsx)("li",{children:" cert-manager(自动 HTTPS)"})]}),(0,b.jsx)("h3",{className:"text-lg font-semibold",children:"Helm 部署"}),(0,b.jsx)(g.CodeBlock,{language:"bash",code:`# 1. 添加 Helm 仓库
helm repo add ihui https://charts.ihui.ai
helm repo update

# 2. 创建命名空间
kubectl create namespace ihui

# 3. 配置 values.yaml
cat > values.yaml <<EOF
image:
  registry: registry.cn-shenzhen.aliyuncs.com
  repository: ihui/ihui-ai
  tag: latest

ingress:
  enabled: true
  hostname: ihui.example.com
  tls: true

postgres:
  enabled: true
  persistence:
    size: 50Gi

redis:
  enabled: true
  persistence:
    size: 10Gi

# 生产环境必填
secrets:
  jwtSecret: "<随机 32 字符串>"
  openaiApiKey: "sk-..."

# 水平扩展
web:
  replicas: 2
api:
  replicas: 3
aiService:
  replicas: 2
EOF

# 4. 安装
helm install ihui ihui/ihui-ai \\
  -n ihui \\
  -f values.yaml

# 5. 查看
kubectl get pods -n ihui
kubectl get ingress -n ihui`})]})]}),(0,b.jsxs)("section",{id:"config",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"核心配置项"}),(0,b.jsxs)("div",{className:"space-y-2",children:[(0,b.jsxs)("div",{className:"grid grid-cols-2 gap-2 rounded bg-muted/60 p-3 text-label font-semibold min-[768px]:grid-cols-3",children:[(0,b.jsx)("div",{children:"环境变量"}),(0,b.jsx)("div",{children:"必填"}),(0,b.jsx)("div",{className:"col-span-2 min-[768px]:col-span-1",children:"说明"})]}),[["DATABASE_URL","是","PostgreSQL 连接串"],["REDIS_URL","是","Redis 连接串(缓存 + 队列)"],["JWT_SECRET","是","JWT 签名密钥(≥ 32 字符)"],["OPENAI_API_KEY","否","OpenAI 密钥,不填则用统一积分"],["AI_SERVICE_URL","是","AI Service 内部地址"],["S3_ENDPOINT","否","对象存储(不填用本地磁盘)"]].map(([a,c,d],e)=>(0,b.jsxs)("div",{className:`font-[weight:inherit] grid grid-cols-2 gap-2 rounded p-3 text-body min-[768px]:grid-cols-3 ${e%2==0?"bg-card":"bg-muted/40"}`,children:[(0,b.jsx)("div",{className:"font-[weight:inherit] font-mono text-label",children:a}),(0,b.jsx)("div",{className:"text-muted-foreground",children:c}),(0,b.jsx)("div",{className:"col-span-2 text-muted-foreground min-[768px]:col-span-1",children:d})]},a))]})]}),(0,b.jsxs)("section",{id:"ops",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"运维与监控"}),(0,b.jsxs)("div",{className:"grid gap-4 min-[768px]:grid-cols-2",children:[(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3",children:[(0,b.jsxs)("h3",{className:"flex items-center text-lg font-semibold",children:[(0,b.jsx)(e.f,{className:"mr-1.5 inline h-5 w-5"}),"监控"]}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:["内置 Prometheus metrics(",(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"/metrics"}),")"]}),(0,b.jsxs)("li",{children:["Grafana Dashboard 模板(",(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"/deploy/grafana"}),")"]}),(0,b.jsxs)("li",{children:["健康检查:",(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"/api/health"})]}),(0,b.jsx)("li",{children:"日志:JSON 格式,对接 ELK / Loki"})]})]}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3",children:[(0,b.jsxs)("h3",{className:"flex items-center text-lg font-semibold",children:[(0,b.jsx)(f.f,{className:"mr-1.5 inline h-5 w-5"}),"备份"]}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:["PostgreSQL:",(0,b.jsx)("code",{className:"rounded bg-muted px-1",children:"pg_dump"})," 每日全量"]}),(0,b.jsx)("li",{children:"Redis:RDB 快照 + AOF"}),(0,b.jsx)("li",{children:"对象存储:S3 跨区复制"}),(0,b.jsx)("li",{children:"恢复演练:每月 1 次"})]})]})]})]}),(0,b.jsxs)("section",{className:"mt-16 rounded-lg border bg-gradient-to-br from-primary/5 to-primary/10 p-3 text-center",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"下一步"}),(0,b.jsxs)("div",{className:"mt-6 flex flex-wrap items-center justify-center gap-3",children:[(0,b.jsx)("a",{href:"/docs/api",className:"rounded-lg bg-cta px-4 py-2 text-body font-medium text-cta-foreground hover:bg-cta/90",children:"API 参考"}),(0,b.jsx)("a",{href:"/docs/team",className:"rounded-lg border bg-card px-4 py-2 text-body font-medium hover:bg-accent",children:"团队协作"}),(0,b.jsx)("a",{href:"/docs/quickstart",className:"rounded-lg border bg-card px-4 py-2 text-body font-medium hover:bg-accent",children:"返回快速开始"})]})]})]})},"generateMetadata",0,j])},315553,function(a){a.n(a.i(506525))}];