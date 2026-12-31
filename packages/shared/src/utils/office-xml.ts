// 轻量无 DOM XML 节点模型：供 Web / RN 共享办公逻辑在纯 JS 环境解析与写回 OOXML。
// 仅实现 PPTX 修订层实际使用的 DOM 子集，不依赖 DOMParser / XMLSerializer。

interface XAttr {
  name: string
  localName: string
  namespaceURI: string | null
  value: string
}

const decodeXml = (raw: string): string =>
  raw.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_m, entity: string) => {
    if (entity === 'amp') return '&'
    if (entity === 'lt') return '<'
    if (entity === 'gt') return '>'
    if (entity === 'quot') return '"'
    if (entity === 'apos') return "'"
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16))
    return String.fromCodePoint(Number.parseInt(entity.slice(1), 10))
  })

const encodeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

class XText {
  readonly nodeType = 3
  parentNode: XElement | null = null
  constructor(public data: string) {}
  get textContent(): string {
    return this.data
  }
  set textContent(value: string) {
    this.data = value
  }
  get nextSibling(): XNode | null {
    const siblings = this.parentNode?.childNodes ?? []
    const index = siblings.indexOf(this)
    return index >= 0 && index + 1 < siblings.length ? siblings[index + 1]! : null
  }
}

class XElement {
  readonly nodeType = 1
  readonly tagName: string
  readonly localName: string
  readonly namespaceURI: string | null
  readonly attrs: XAttr[] = []
  readonly childNodes: XNode[] = []
  parentNode: XElement | null = null

  constructor(tagName: string, namespaceURI: string | null) {
    this.tagName = tagName
    const colon = tagName.indexOf(':')
    this.localName = colon > 0 ? tagName.slice(colon + 1) : tagName
    this.namespaceURI = namespaceURI
  }

  get attributes(): readonly XAttr[] {
    return this.attrs
  }
  get parentElement(): XElement | null {
    return this.parentNode
  }
  get children(): XElement[] {
    return this.childNodes.filter((node): node is XElement => node instanceof XElement)
  }
  get firstChild(): XNode | null {
    return this.childNodes[0] ?? null
  }
  get nextSibling(): XNode | null {
    const siblings = this.parentNode?.childNodes ?? []
    const index = siblings.indexOf(this)
    return index >= 0 && index + 1 < siblings.length ? siblings[index + 1]! : null
  }
  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join('')
  }
  set textContent(value: string) {
    for (const node of this.childNodes) node.parentNode = null
    this.childNodes.length = 0
    if (value) this.appendChild(new XText(value))
  }

  appendChild<T extends XNode>(child: T): T {
    if (child.parentNode) child.parentNode.removeChild(child)
    child.parentNode = this
    this.childNodes.push(child)
    return child
  }
  insertBefore<T extends XNode>(child: T, reference: XNode | null): T {
    if (!reference) return this.appendChild(child)
    if (child.parentNode) child.parentNode.removeChild(child)
    const index = this.childNodes.indexOf(reference)
    child.parentNode = this
    if (index < 0) this.childNodes.push(child)
    else this.childNodes.splice(index, 0, child)
    return child
  }
  removeChild<T extends XNode>(child: T): T {
    const index = this.childNodes.indexOf(child)
    if (index >= 0) {
      this.childNodes.splice(index, 1)
      child.parentNode = null
    }
    return child
  }
  cloneNode(deep = false): XElement {
    const copy = new XElement(this.tagName, this.namespaceURI)
    for (const attr of this.attrs) copy.attrs.push({ ...attr })
    if (deep) {
      for (const node of this.childNodes) {
        if (node instanceof XElement) copy.appendChild(node.cloneNode(true))
        else copy.appendChild(new XText(node.data))
      }
    }
    return copy
  }
  getAttribute(name: string): string | null {
    return this.attrs.find((attr) => attr.name === name)?.value ?? null
  }
  getAttributeNS(namespaceURI: string, localName: string): string | null {
    return (
      this.attrs.find((attr) => attr.namespaceURI === namespaceURI && attr.localName === localName)
        ?.value ?? null
    )
  }
  setAttribute(name: string, value: string): void {
    this.setAttributeNS(null, name, value)
  }
  setAttributeNS(namespaceURI: string | null, qualifiedName: string, value: string): void {
    const colon = qualifiedName.indexOf(':')
    const localName = colon > 0 ? qualifiedName.slice(colon + 1) : qualifiedName
    const existing = namespaceURI
      ? this.attrs.find((attr) => attr.namespaceURI === namespaceURI && attr.localName === localName)
      : this.attrs.find((attr) => attr.name === qualifiedName)
    if (existing) {
      existing.name = qualifiedName
      existing.localName = localName
      existing.namespaceURI = namespaceURI
      existing.value = value
    } else {
      this.attrs.push({ name: qualifiedName, localName, namespaceURI, value })
    }
  }
  removeAttribute(name: string): void {
    const index = this.attrs.findIndex((attr) => attr.name === name)
    if (index >= 0) this.attrs.splice(index, 1)
  }
  getElementsByTagName(name: string): XElement[] {
    const out: XElement[] = []
    const walk = (node: XElement): void => {
      for (const child of node.children) {
        if (name === '*' || child.tagName === name || child.localName === name) out.push(child)
        walk(child)
      }
    }
    walk(this)
    return out
  }
}

type XNode = XElement | XText

class XDocument {
  readonly documentElement: XElement
  getElementsByTagName(name: string): XElement[] {
    const out: XElement[] = []
    if (name === '*' || this.documentElement.tagName === name || this.documentElement.localName === name) {
      out.push(this.documentElement)
    }
    out.push(...this.documentElement.getElementsByTagName(name))
    return out
  }
  createElementNS(namespaceURI: string | null, qualifiedName: string): XElement {
    return new XElement(qualifiedName, namespaceURI)
  }
  createElement(qualifiedName: string): XElement {
    return new XElement(qualifiedName, null)
  }
  createTextNode(text: string): XText {
    return new XText(text)
  }
  importNode<T extends XNode>(node: T, deep = false): T {
    return (node instanceof XElement ? node.cloneNode(deep) : new XText(node.data)) as T
  }
  constructor(root: XElement) {
    this.documentElement = root
  }
}

export function parseOfficeXml(xml: string): Document | null {
  const cleaned = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
  const stack: { node: XElement; scope: Map<string, string> }[] = []
  const baseScope = new Map<string, string>([['xml', 'http://www.w3.org/XML/1998/namespace']])
  let root: XElement | null = null
  let cursor = 0
  while (cursor < cleaned.length) {
    const lt = cleaned.indexOf('<', cursor)
    if (lt < 0) {
      const tail = cleaned.slice(cursor)
      if (tail && stack.length > 0) stack[stack.length - 1]!.node.appendChild(new XText(decodeXml(tail)))
      break
    }
    if (lt > cursor && stack.length > 0) {
      stack[stack.length - 1]!.node.appendChild(new XText(decodeXml(cleaned.slice(cursor, lt))))
    }
    if (cleaned.startsWith('<![CDATA[', lt)) {
      const end = cleaned.indexOf(']]>', lt + 9)
      if (end < 0) return null
      stack[stack.length - 1]?.node.appendChild(new XText(cleaned.slice(lt + 9, end)))
      cursor = end + 3
      continue
    }
    let pos = lt + 1
    let quote: string | null = null
    while (pos < cleaned.length) {
      const ch = cleaned[pos]!
      if (quote) {
        if (ch === quote) quote = null
      } else if (ch === '"' || ch === "'") {
        quote = ch
      } else if (ch === '>') {
        break
      }
      pos += 1
    }
    if (pos >= cleaned.length) return null
    const rawTag = cleaned.slice(lt + 1, pos).trim()
    cursor = pos + 1
    if (rawTag.startsWith('/')) {
      if (stack.length === 0) return null
      stack.pop()
      continue
    }
    const selfClosing = rawTag.endsWith('/')
    const tagBody = selfClosing ? rawTag.slice(0, -1).trim() : rawTag
    const nameMatch = /^([^\s/>]+)/.exec(tagBody)
    if (!nameMatch) return null
    const tagName = nameMatch[1]!
    const attrText = tagBody.slice(nameMatch[0].length)
    const rawAttrs: { name: string; value: string }[] = []
    for (const match of attrText.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      rawAttrs.push({ name: match[1]!, value: decodeXml(match[2] ?? match[3] ?? '') })
    }
    const parentEntry = stack[stack.length - 1]
    const scope = new Map(parentEntry?.scope ?? baseScope)
    for (const attr of rawAttrs) {
      if (attr.name === 'xmlns') scope.set('', attr.value)
      else if (attr.name.startsWith('xmlns:')) scope.set(attr.name.slice(6), attr.value)
    }
    const colon = tagName.indexOf(':')
    const prefix = colon > 0 ? tagName.slice(0, colon) : ''
    const el = new XElement(tagName, prefix ? scope.get(prefix) ?? null : scope.get('') ?? null)
    for (const attr of rawAttrs) {
      const attrColon = attr.name.indexOf(':')
      const attrPrefix = attrColon > 0 ? attr.name.slice(0, attrColon) : ''
      const attrLocal = attrColon > 0 ? attr.name.slice(attrColon + 1) : attr.name
      const ns =
        attr.name === 'xmlns' || attrPrefix === 'xmlns'
          ? 'http://www.w3.org/2000/xmlns/'
          : attrPrefix
            ? scope.get(attrPrefix) ?? null
            : null
      el.attrs.push({ name: attr.name, localName: attrLocal, namespaceURI: ns, value: attr.value })
    }
    if (parentEntry) parentEntry.node.appendChild(el)
    if (!root) root = el
    if (!selfClosing) stack.push({ node: el, scope })
  }
  if (!root || stack.length > 0) return null
  return new XDocument(root) as unknown as Document
}

function serializeNode(node: XNode): string {
  if (node instanceof XText) return encodeXml(node.data)
  const attrs = node.attrs.map((attr) => ` ${attr.name}="${encodeXml(attr.value)}"`).join('')
  if (node.childNodes.length === 0) return `<${node.tagName}${attrs}/>`
  return `<${node.tagName}${attrs}>${node.childNodes.map(serializeNode).join('')}</${node.tagName}>`
}

export function serializeOfficeXml(doc: Document): string {
  const internal = doc as unknown as XDocument
  return serializeNode(internal.documentElement)
}
