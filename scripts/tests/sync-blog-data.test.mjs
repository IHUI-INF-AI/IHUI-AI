// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 博客生成物完整性回归锁：正文缺失或夹带零宽水印字符会让详情页 SSR 报错。
// 2026-12-25 曾因 Markdown 尾注水印被嵌进 content 字符串，post-commit 水印自愈把整行正文删掉，
// 导致博客详情页正文为空并触发 `Cannot read properties of undefined (reading 'replace')`。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SOURCE = readFileSync(join(ROOT, 'packages/shared/src/data/blog/index.ts'), 'utf8')
const ZERO_WIDTH_RE = /[\u200b-\u200f\u2060-\u2064\ufeff]/

function parsePosts() {
  const match = /export const BLOG_POSTS: BlogPost\[\] = ([\s\S]*?) as BlogPost\[\]/.exec(SOURCE)
  assert.ok(match && match[1], '生成文件必须包含完整 BLOG_POSTS 数组')
  return JSON.parse(match[1])
}

test('回归锁：博客生成数据每篇都有完整正文、无零宽水印且 charCount 一致', () => {
  const posts = parsePosts()
  assert.ok(Array.isArray(posts) && posts.length > 0, '至少应有一篇博客')
  for (const post of posts) {
    assert.ok(post.slug && post.title, `文章 ${post.slug || '(空)'} 元数据完整`)
    assert.equal(typeof post.content, 'string', `文章 ${post.slug} 必须有字符串正文`)
    assert.ok(post.content.trim().length > 100, `文章 ${post.slug} 正文不能为空或过短`)
    assert.equal(post.charCount, post.content.length, `文章 ${post.slug} charCount 必须等于正文长度`)
    assert.equal(ZERO_WIDTH_RE.test(post.content), false, `文章 ${post.slug} 正文不能夹带零宽水印字符`)
    assert.equal(post.content.includes('[IHUI-AI-PROVENANCE]'), false, `文章 ${post.slug} 正文不能夹带水印标记`)
  }
})

test('回归锁：同步脚本在水印自愈后仍能重新生成完整正文', () => {
  const generator = readFileSync(join(ROOT, 'scripts/sync-blog-data.mjs'), 'utf8')
  assert.ok(generator.includes('assertBlogPostsComplete(writtenPosts'), '生成脚本落盘后必须复核文章正文完整性')
  assert.ok(generator.includes('content.trim().length === 0'), '生成脚本必须拒绝空正文')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
