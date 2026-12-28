import { regexLiteralEnd } from './js-regex.mjs'

const REGEX_ALLOWED_AFTER = new Set([
  '(',
  ',',
  '=',
  ':',
  '[',
  '!',
  '&',
  '|',
  '?',
  '{',
  '}',
  ';',
  '+',
  '-',
  '*',
  '%',
  '~',
  '^',
  '<',
  '>',
])
const REGEX_KEYWORDS = new Set([
  'return',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'do',
  'else',
  'case',
  'yield',
  'await',
])

/** 跳过注释，返回结束下标（行注释到换行前，块注释跨到 * / 之后）。 */
export function skipComment(text, i) {
  if (text[i + 1] === '/') {
    const nl = text.indexOf('\n', i)
    return nl === -1 ? text.length : nl
  }
  const end = text.indexOf('*/', i + 2)
  return end === -1 ? text.length : end + 1
}

export function skipQuotedLiteral(text, i) {
  const q = text[i]
  for (let j = i + 1; j < text.length; j++) {
    const c = text[j]
    if (c === '\\') {
      j++
      continue
    }
    if (q === '`' && c === '$' && text[j + 1] === '{') {
      j = skipTemplateSubstitution(text, j + 1)
      continue
    }
    if (c === q) return j
  }
  return text.length - 1
}

function skipTemplateSubstitution(text, i) {
  let depth = 0
  let prevSig = '{'
  let prevWord = ''
  for (let j = i; j < text.length; j++) {
    const c = text[j]
    if (c === '\\') {
      j++
      prevSig = '@'
      prevWord = ''
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      j = skipQuotedLiteral(text, j)
      prevSig = c
      prevWord = ''
      continue
    }
    if (c === '/' && (text[j + 1] === '/' || text[j + 1] === '*')) {
      j = skipComment(text, j)
      continue
    }
    if (c === '/' && (REGEX_KEYWORDS.has(prevWord) || REGEX_ALLOWED_AFTER.has(prevSig))) {
      const end = regexLiteralEnd(text, j)
      if (end !== -1) {
        j = end
        prevSig = '/'
        prevWord = ''
        continue
      }
    }
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v') continue
    if (/[A-Za-z0-9_$]/.test(c)) {
      prevWord += c
      prevSig = '@'
      continue
    }
    prevWord = ''
    prevSig = c
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) return j
    }
  }
  return text.length - 1
}
