import { describe, expect, it } from 'vitest'
import { sanitizeSvg } from '../src/services/relay-magpie-artifacts-runtime.js'

function clean(svg: string): string {
  return sanitizeSvg(Buffer.from(svg, 'utf8')).toString('utf8')
}

describe('Magpie artifact SVG sanitizer (strict XML, upstream SanitizeSVG parity)', () => {
  it('keeps a well-formed SVG while dropping comments and re-escaping text', () => {
    const out = clean(
      '<?xml version="1.0"?><!-- note -->' +
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10">' +
        '<title>Tom &amp; Jerry</title><circle cx="5" cy="5" r="2" fill="red"/>' +
        '<use href="#dot"/></svg>',
    )
    expect(out).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(out).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"')
    expect(out).toContain('<title>Tom &amp; Jerry</title>')
    expect(out).toContain('<circle cx="5" cy="5" r="2" fill="red"/>')
    expect(out).toContain('<use href="#dot"/>')
    expect(out).not.toContain('<?xml')
    expect(out).not.toContain('note')
    expect(out).not.toContain('<![CDATA[')
  })

  it('drops obfuscated script URLs, event handlers, external use and data: styles', () => {
    const out = clean(
      '<svg xmlns="http://www.w3.org/2000/svg">' +
        '<a href="java&#x09;ascript:alert(1)" onclick="x" onload=\'y\'>a</a>' +
        '<a href="&#106;avascript&colon;alert(2)">b</a>' +
        '<a href="vbscript:msgbox(3)">c</a>' +
        '<rect style="fill:url(&quot;data:image/svg+xml,&lt;svg/&gt;&quot;)"/>' +
        '<use xlink:href="https://evil.example/x.svg"/>' +
        '<image href="data:image/png;base64,AAAA"/>' +
        '</svg>',
    )
    expect(out).not.toMatch(/javascript/i)
    expect(out).not.toMatch(/vbscript/i)
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('onload')
    expect(out).not.toContain('evil.example')
    expect(out).not.toContain('data:')
    expect(out).toContain('>a</a>')
    expect(out).toContain('>b</a>')
    expect(out).toContain('>c</a>')
  })

  it('removes dangerous elements together with their whole subtree', () => {
    const out = clean(
      '<svg xmlns="http://www.w3.org/2000/svg"><g>' +
        '<script><b>bad-script</b></script>' +
        '<foreignObject><div>bad-foreign</div></foreignObject>' +
        '<style>.x{fill:red}</style>' +
        '<animate attributeName="x" onbegin="alert(1)"/>' +
        '<svg:iframe>bad-iframe</svg:iframe>' +
        '<iframe src="https://evil.example">bad-iframe2</iframe>' +
        '<circle r="1"/>' +
        '</g></svg>',
    )
    expect(out).not.toContain('bad-script')
    expect(out).not.toContain('bad-foreign')
    expect(out).not.toContain('bad-iframe')
    expect(out).not.toContain('alert')
    expect(out).not.toContain('evil.example')
    expect(out).not.toMatch(/<(script|foreignObject|style|animate|iframe)/i)
    expect(out).toContain('<g>')
    expect(out).toContain('<circle r="1"/>')
  })

  it('escapes text and CDATA instead of passing markup through', () => {
    const out = clean(
      '<svg><text>a &lt; b &amp; c</text><text><![CDATA[<script>x</script>]]></text></svg>',
    )
    expect(out).toContain('a &lt; b &amp; c')
    expect(out).toContain('&lt;script&gt;x&lt;/script&gt;')
    expect(out).not.toContain('<script>')
  })

  it('rejects malformed XML, unclosed tags and multiple or non-svg roots', () => {
    expect(() => clean('<svg><script>alert(1)')).toThrow(/well-formed XML/)
    expect(() => clean('<svg><script>alert(1)</script>')).toThrow(/well-formed XML/)
    expect(() => clean('<svg><circle onclick=alert(1)/></svg>')).toThrow(/well-formed XML/)
    expect(() => clean('<svg><circle></rect></svg>')).toThrow(/well-formed XML/)
    expect(() => clean('<svg/><svg/>')).toThrow(/one <svg> document/)
    expect(() => clean('<html></html>')).toThrow(/one <svg> document/)
    expect(() => clean('not svg')).toThrow(/one <svg> document/)
  })
})
