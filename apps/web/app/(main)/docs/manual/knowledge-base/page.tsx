// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import {
  BookOpen,
  FileText,
  GraduationCap,
  BookMarked,
  Microscope,
  Scissors,
  Hash,
  Save,
  CheckCircle,
  AlertTriangle,
  Lightbulb,
} from 'lucide-react'
import { ManualNav, chapters } from '../_manual-nav'
import { ManualFigure } from '@/components/docs/manual-figure'

const SITE_URL = 'https://www.aizhs.top'

export const metadata: Metadata = {
  title: '第 4 章 知识库 — 智汇 AI 使用说明手册',
  description:
    '智汇 AI 使用说明手册第 4 章:新建知识库、上传文档、查看处理状态、检索测试、挂载到 Agent、删除编辑操作。',
  alternates: {
    canonical: '/docs/manual/knowledge-base',
    languages: {
      'x-default': '/docs/manual/knowledge-base',
    },
  },
  openGraph: {
    title: '第 4 章 知识库 — 智汇 AI',
    description: '上传文档、检索测试、挂载到 Agent,让 AI 懂你的业务。',
    url: `${SITE_URL}/docs/manual/knowledge-base`,
    type: 'article',
    images: [
      { url: '/images/logo.png?v=20261021', width: 1200, height: 630, alt: '智汇 AI 知识库' },
    ],
  },
}

export default function ManualKnowledgeBasePage() {
  return (
    <main className="px-4 mx-auto w-full max-w-3xl py-4">
      {/* Hero */}
      <header className="space-y-3">
        <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
          第 04 章 · 使用说明手册
        </div>
        <h1 className="text-display min-[768px]:text-3xl font-bold tracking-tight">知识库</h1>
        <p className="font-[weight:inherit] text-body text-muted-foreground min-[768px]:text-base">
          把你的文档(PDF / Word / Excel / 网页 等)上传到知识库,Agent 对话时自动检索相关片段,
          回答带引用来源,告别 AI 幻觉。
        </p>
      </header>

      {/* 什么是知识库 */}
      <section id="what-is-kb" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">4.1 什么是知识库?</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-2 text-body text-muted-foreground">
          <p>
            <strong>知识库 = 你上传的文档 + AI 检索系统</strong>。Agent 对话时,先从知识库找相关内容,
            再基于找到的内容回答,每个回答都附引用编号 [1] [2] [3]。
          </p>
          <p>适用场景:</p>
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-label">
            <li>
              <BookOpen className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
              产品手册 + FAQ → 智能客服 Agent
            </li>
            <li>
              <FileText className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
              公司制度 + 流程 → HR 助手 Agent
            </li>
            <li>
              <GraduationCap className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
              课件 + 教材 → 课程答疑 Agent
            </li>
            <li>
              <BookMarked className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
              合同模板 + 法规 → 法务 Agent
            </li>
            <li>
              <Microscope className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
              论文 + 实验数据 → 研究助手 Agent
            </li>
          </ul>
        </div>
      </section>

      {/* 新建知识库 */}
      <section id="create-kb" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">4.2 新建知识库</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body text-muted-foreground">
          <ol className="ml-4 list-decimal space-y-1">
            <li>左侧栏点击"知识库" → 右上角"+ 新建知识库"</li>
            <li>
              填写信息:
              <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 mt-1 text-label">
                <li>
                  <strong>名称</strong>:例如"产品手册库"
                </li>
                <li>
                  <strong>描述</strong>:可选,方便管理
                </li>
                <li>
                  <strong>嵌入模型</strong>:默认 bge-m3(中文友好,免费),也可选 OpenAI
                  text-embedding-3-large(更准但收费)
                </li>
                <li>
                  <strong>切块策略</strong>:段落 / 标题 / 问答对(默认段落)
                </li>
              </ul>
            </li>
            <li>点击"创建",跳转到知识库详情页</li>
          </ol>
        </div>
        <ManualFigure
          src="/images/docs/manual/knowledge-base-list.png"
          alt="智汇 AI 知识库列表页实拍:最左是主导航(新建任务、插件市场、自动化、产物中心、任务列表、首页、热门、生态市场、AI 智能体、AI 教育、内容、交易、个人),其右一列为空工作区并提示「请先登录」,主体标题「知识库」下写明「浏览、搜索与管理知识库文章」,再往下是「全部分类 0」下拉与「搜索知识库文章…」输入框,正文区只有「请先登录」图标与按钮"
          caption="实拍 aizhs.top 知识库列表页(/knowledge-base),2026-11-06 无头浏览器 1440×900 抓取,界面状态为未登录游客态:页面骨架、分类下拉与搜索框已渲染,分类计数为 0、正文区要求登录,知识库卡片与右上角「+ 新建知识库」按钮要登录后才出现。本节第 1 步说的「左侧栏知识库」入口就是图中主体标题这一页。"
        />
      </section>

      {/* 上传文档 */}
      <section id="upload-docs" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">4.3 上传文档</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body text-muted-foreground">
          <ol className="ml-4 list-decimal space-y-1">
            <li>知识库详情页点击"上传文档"或拖拽文件到上传区</li>
            <li>
              选择文件(可批量),支持:PDF / Word / Excel / PPT / TXT / Markdown / HTML / EPUB /
              图片(OCR)
            </li>
            <li>
              点击"开始上传",系统自动:
              <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 mt-1 text-label">
                <li>
                  <FileText className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
                  <strong>解析</strong>:提取文字、表格、图片(扫描件自动 OCR)
                </li>
                <li>
                  <Scissors className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
                  <strong>切块</strong>:按段落切成 500 字左右的片段
                </li>
                <li>
                  <Hash className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
                  <strong>向量化</strong>:把片段转成 1024 维向量
                </li>
                <li>
                  <Save className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
                  <strong>入库</strong>:存到 PostgreSQL + pgvector
                </li>
              </ul>
            </li>
            <li>处理进度实时显示,1MB 文档约 10 秒</li>
            <li>
              状态变为"
              <CheckCircle
                className="mr-1 inline h-3.5 w-3.5 align-text-bottom text-green-600"
                aria-hidden
              />
              已就绪"后即可使用
            </li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <AlertTriangle className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>大小限制</strong>:单文件 100MB,单个知识库总容量 1GB(免费)/ 10GB(Pro)/
            100GB(团队)。
          </p>
        </div>
        <ManualFigure
          src="/images/docs/manual/knowledge-base-edit.png"
          alt="智汇 AI 新建知识库文章页实拍:最左是主导航(新建任务、插件市场、自动化、产物中心、任务列表、首页、热门、生态市场、AI 智能体、AI 教育、内容、交易、个人),其右一列为空工作区并提示「请先登录」,主体标题「新建知识库文章」下写明「撰写新的知识库文章并发布」并有「返回列表」链接,表单区「文章信息」依次是标题、摘要、分类下拉、标签输入框加「添加」按钮、正文(Markdown)多行文本域,右下角为「取消」与「发布」两枚按钮"
          caption="实拍 aizhs.top 新建知识库文章页(/knowledge-base/edit,顶栏页签「编辑知识」),2026-11-06 无头浏览器 1440×900 抓取,界面状态为未登录游客态:表单字段完整可见,「发布」需登录后才生效。这是与 4.3 上传文件并列的第二条入库路径(手写 Markdown 正文);上传区与处理进度在知识库详情页,须登录后才出。"
        />
      </section>

      {/* 检索测试 */}
      <section id="test-search" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">4.4 检索测试(验证效果)</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-2 text-body text-muted-foreground">
          <ol className="ml-4 list-decimal space-y-1">
            <li>知识库详情页 → "检索测试"标签</li>
            <li>
              输入测试问题,例如:
              <code className="font-[weight:inherit] rounded bg-muted px-1 text-label">
                产品 X 的保修期是多久?
              </code>
            </li>
            <li>点击"测试检索",系统返回 Top-5 相关片段</li>
            <li>
              查看片段是否准确,若不准可调整:
              <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 mt-1 text-label">
                <li>切块策略(段落 → 问答对)</li>
                <li>嵌入模型(bge-m3 → OpenAI text-embedding-3-large)</li>
                <li>文档质量(删除扫描件 / 拆分大文档)</li>
              </ul>
            </li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>验证标准</strong>:Top-5 中包含正确答案片段 ≥ 90% 即可挂载到 Agent。
          </p>
        </div>
      </section>

      {/* 挂载到 Agent */}
      <section id="attach-agent" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">4.5 挂载到 Agent</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body text-muted-foreground">
          <ol className="ml-4 list-decimal space-y-1">
            <li>左侧栏"我的 Agent" → 编辑目标 Agent</li>
            <li>左侧"知识库"区域 → "+ 添加知识库"</li>
            <li>选择刚创建的知识库(可挂多个)</li>
            <li>
              设置检索参数:
              <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 mt-1 text-label">
                <li>
                  <strong>Top-K</strong>:检索片段数(默认 5,范围 1-20)
                </li>
                <li>
                  <strong>相似度阈值</strong>:0-1,低于阈值的片段丢弃(默认 0.5)
                </li>
                <li>
                  <strong>Rerank</strong>:开启后用 Cross-Encoder 重排,质量更高(消耗积分)
                </li>
              </ul>
            </li>
            <li>保存,Agent 对话时自动检索知识库</li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>验证 Agent 已挂载</strong>:对话时提问知识库内容,回答应附引用 [1]
            [2],点击引用可跳转原文。
          </p>
        </div>
      </section>

      {/* 管理文档 */}
      <section id="manage-docs" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">4.6 管理文档</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-2 text-body text-muted-foreground">
          <ul className="ml-4 list-disc space-y-1">
            <li>
              <strong>查看</strong>:知识库详情页 → 文档列表
            </li>
            <li>
              <strong>重新处理</strong>:文档右键 → 重新解析(更新文档内容后)
            </li>
            <li>
              <strong>删除</strong>:文档右键 → 删除(从知识库移除,原文件不动)
            </li>
            <li>
              <strong>下载</strong>:文档右键 → 下载原文件
            </li>
            <li>
              <strong>查看切片</strong>:文档右键 → 查看切片(检查切块效果)
            </li>
            <li>
              <strong>批量操作</strong>:勾选多个文档 → 批量删除 / 重新处理
            </li>
          </ul>
        </div>
      </section>

      <ManualNav prev={chapters['03']} next={chapters['05']} />
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
