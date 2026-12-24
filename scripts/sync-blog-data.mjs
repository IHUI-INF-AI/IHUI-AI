// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 由 docs/blog/*.md 生成三端共用的博客数据(单一真相源:Web / RN 同读一份)。
// 用法:node scripts/sync-blog-data.mjs
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fileToSlug } from './lib/blog-file-match.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const blogDir = path.join(root, 'docs', 'blog')

function parseFrontmatter(raw) {
  // 文件头带版权注释块与水印行,frontmatter 从首个 --- 块起算。
  const cleaned = raw.replace(/^\uFEFF/, '')
  const match = /(?:^|\r?\n)---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(cleaned)
  if (!match || !match[1] || !match[2]) return { data: {}, content: cleaned }
  const data = {}
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^([a-zA-Z_-]+):\s*(.*)$/.exec(line)
    if (!m || !m[1] || m[2] === undefined) continue
    const key = m[1]
    const rawValue = m[2].trim()
    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      data[key] = rawValue
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
    } else {
      data[key] = rawValue.replace(/^["']|["']$/g, '')
    }
  }
  return { data, content: stripProvenanceFooter(match[2]) }
}

/**
 * 去掉 Markdown 文件自带的水印尾注(含零宽字符的 HTML 注释)。这些尾注若嵌进生成的 TS
 * 字符串常量，会让 watermark.mjs 的 cleanText 把整行 content 当成水印行删掉，导致博客正文丢失。
 */
function stripProvenanceFooter(content) {
  return content
    .split(/\r?\n/)
    .filter((line) => {
      if (/^\s*<!--[\s\S]*-->\s*$/.test(line) && /[\u200b-\u200f\u2060-\u2064\ufeff]/.test(line)) {
        return false
      }
      if (/^[\u200b-\u200f\u2060-\u2064\ufeff]+$/.test(line.trim())) return false
      if (line.includes('[IHUI-AI-PROVENANCE]')) return false
      return true
    })
    .join('\n')
}

function estimateReadMinutes(content) {
  const cjkChars = (content.match(/[\u4e00-\u9fff]/g) ?? []).length
  const englishWords = (content.match(/[A-Za-z]+/g) ?? []).length
  return Math.max(1, Math.round(Math.max(cjkChars / 350, englishWords / 200)))
}

const posts = fs
  .readdirSync(blogDir)
  .filter((f) => f.endsWith('.md'))
  .map((file) => {
    const raw = fs.readFileSync(path.join(blogDir, file), 'utf8')
    const { data, content } = parseFrontmatter(raw)
    const slug = fileToSlug(file)
    return {
      slug,
      title: data.title ?? slug,
      date: data.date ?? '1970-01-01',
      tags: data.tags ?? [],
      category: data.category ?? '',
      description: data.description ?? '',
      readMinutes: estimateReadMinutes(content),
      charCount: content.length,
      content,
    }
  })
  .sort((a, b) => (a.date < b.date ? 1 : -1))

// 生成物完整性校验：正文缺失、内容为空或夹带零宽水印字符会直接中止生成。
// 2026-12-25 曾因 Markdown 尾注水印被嵌进 content 字符串，post-commit 水印自愈把整行正文删掉，
// 导致博客详情页 SSR 报错；这里同时校验内存 payload 与落盘文件，防止同类回归再次进入构建。
const ZERO_WIDTH_CHARS_RE = /[\u200b-\u200f\u2060-\u2064\ufeff]/
function assertBlogPostsComplete(list, stage) {
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error(`[sync-blog-data] ${stage}: 没有生成任何博客文章`)
  }
  const seen = new Set()
  for (const post of list) {
    const slug = String(post && post.slug || '')
    if (!slug) throw new Error(`[sync-blog-data] ${stage}: 存在空 slug 的文章`)
    if (seen.has(slug)) throw new Error(`[sync-blog-data] ${stage}: slug 重复 ${slug}`)
    seen.add(slug)
    const content = post.content
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new Error(`[sync-blog-data] ${stage}: 文章 ${slug} 正文为空或缺失`)
    }
    if (post.charCount !== content.length) {
      throw new Error(`[sync-blog-data] ${stage}: 文章 ${slug} charCount 与正文长度不一致`)
    }
    if (ZERO_WIDTH_CHARS_RE.test(content) || content.includes('[IHUI-AI-PROVENANCE]')) {
      throw new Error(`[sync-blog-data] ${stage}: 文章 ${slug} 正文夹带水印/零宽字符，拒绝生成`)
    }
  }
}
assertBlogPostsComplete(posts, '内存生成')

const outDir = path.join(root, 'packages', 'shared', 'src', 'data', 'blog')
fs.mkdirSync(outDir, { recursive: true })
const outFile = path.join(outDir, 'index.ts')
const header = `// 本文件由 scripts/sync-blog-data.mjs 从 docs/blog/*.md 自动生成，请勿手改。
// 内容改动请编辑 docs/blog 下的 Markdown 后重新运行生成脚本（Web 与 RN 共用这一份）。

export interface BlogPostMeta {
  slug: string
  title: string
  date: string
  tags: string[]
  category: string
  description: string
  readMinutes: number
  charCount: number
}

export interface BlogPost extends BlogPostMeta {
  content: string
}

export const BLOG_POSTS: BlogPost[] = ${JSON.stringify(posts, null, 2)} as BlogPost[]

const POST_BY_SLUG = new Map(BLOG_POSTS.map((post) => [post.slug, post]))

export function listBlogPosts(): BlogPostMeta[] {
  return BLOG_POSTS.map(({ content: _content, ...meta }) => meta)
}

export function getBlogPost(slug: string): BlogPost | null {
  return POST_BY_SLUG.get(slug) ?? null
}
`
fs.writeFileSync(outFile, header, 'utf8')
// 落盘后再从文件内容反解 JSON 复核一次，确保序列化过程没有截断或丢字段。
const written = fs.readFileSync(outFile, 'utf8')
const payloadMatch = /export const BLOG_POSTS: BlogPost\[\] = ([\s\S]*?) as BlogPost\[\]/.exec(written)
if (!payloadMatch || !payloadMatch[1]) {
  throw new Error('[sync-blog-data] 落盘校验: 找不到 BLOG_POSTS 数组')
}
const writtenPosts = JSON.parse(payloadMatch[1])
assertBlogPostsComplete(writtenPosts, '落盘校验')
if (writtenPosts.length !== posts.length) {
  throw new Error(`[sync-blog-data] 落盘校验: 文章数量不一致 ${writtenPosts.length} != ${posts.length}`)
}
console.log(`generated ${outFile} (${posts.length} posts, ${posts.reduce((sum, p) => sum + p.content.length, 0)} content chars)`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
