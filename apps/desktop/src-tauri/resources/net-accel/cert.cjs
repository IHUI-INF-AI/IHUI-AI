// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use strict'

/**
 * 本机专属本地 CA + *.googlevideo.com 叶子证书生成（纯 Node 内置 crypto，零外部依赖）。
 *
 * 为什么不用随包固定证书：CA 私钥随安装包发给所有用户 = 任何拿到安装包的人都能伪造
 * 任意网站证书；产品化必须每台电脑首次启用时现场生成自己的一对密钥与证书，私钥只落在
 * 本机数据目录（%LOCALAPPDATA%\com.ihui.desktop\net-accel），只信任当前用户根证书库。
 *
 * 签发内容（X.509 v3，ECDSA P-256 / ecdsa-with-SHA256）：
 *   CA   : CN=IHUI Local 8K Accelerator CA，CA:TRUE、keyCertSign|cRLSign，有效期 10 年
 *   leaf : CN=*.googlevideo.com，SAN=*.googlevideo.com,googlevideo.com，
 *          digitalSignature + serverAuth，有效期 2 年
 */

const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

// ---------- 最小 DER 编码器（ASN.1） ----------
function derLen(n) {
  if (n < 0x80) return Buffer.from([n])
  const bytes = []
  let v = n
  while (v > 0) {
    bytes.unshift(v & 0xff)
    v = Math.floor(v / 256)
  }
  return Buffer.from([0x80 | bytes.length, ...bytes])
}
function tlv(tag, content) {
  return Buffer.concat([Buffer.from([tag]), derLen(content.length), content])
}
const seq = (...items) => tlv(0x30, Buffer.concat(items))
const setOf = (...items) => tlv(0x31, Buffer.concat(items))
const octetStr = (buf) => tlv(0x04, buf)
const utf8Str = (s) => tlv(0x0c, Buffer.from(s, 'utf8'))
const boolTrue = () => Buffer.from([0x01, 0x01, 0xff])
const bitStr = (buf, unused = 0) => tlv(0x03, Buffer.concat([Buffer.from([unused]), buf]))

function derInt(buf) {
  let b = Buffer.from(buf)
  while (b.length > 1 && b[0] === 0 && (b[1] & 0x80) === 0) b = b.subarray(1)
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b])
  return tlv(0x02, b)
}
function derOid(dotted) {
  const parts = dotted.split('.').map(Number)
  const out = [parts[0] * 40 + parts[1]]
  for (let i = 2; i < parts.length; i++) {
    let v = parts[i]
    const stack = [v & 0x7f]
    v = Math.floor(v / 128)
    while (v > 0) {
      stack.unshift((v & 0x7f) | 0x80)
      v = Math.floor(v / 128)
    }
    out.push(...stack)
  }
  return tlv(0x06, Buffer.from(out))
}
function derTime(date) {
  const p = (n, w = 2) => String(n).padStart(w, '0')
  const y = date.getUTCFullYear()
  const s = `${p(y, 4)}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`
  if (y >= 1950 && y < 2050) return tlv(0x17, Buffer.from(s.slice(2), 'ascii')) // UTCTime
  return tlv(0x18, Buffer.from(s, 'ascii')) // GeneralizedTime
}
function derName(cn) {
  return seq(setOf(seq(derOid('2.5.4.3'), utf8Str(cn))))
}
function derExt(oidStr, critical, valueDer) {
  const parts = [derOid(oidStr)]
  if (critical) parts.push(boolTrue())
  parts.push(octetStr(valueDer))
  return seq(...parts)
}
/** 从 SubjectPublicKeyInfo(DER) 里取出 BIT STRING 的密钥位（供 SKI 用） */
function spkiKeyBits(spkiDer) {
  // SEQUENCE { AlgorithmIdentifier, BIT STRING }
  let off = 1
  const lenByte = spkiDer[off++]
  if (lenByte & 0x80) off += lenByte & 0x7f
  // 跳过 AlgorithmIdentifier TLV
  off++ // tag 0x30
  let al = spkiDer[off++]
  if (al & 0x80) {
    const n = al & 0x7f
    al = 0
    for (let i = 0; i < n; i++) al = (al << 8) | spkiDer[off++]
  }
  off += al
  // BIT STRING
  off++ // tag 0x03
  let bl = spkiDer[off++]
  if (bl & 0x80) {
    const n = bl & 0x7f
    bl = 0
    for (let i = 0; i < n; i++) bl = (bl << 8) | spkiDer[off++]
  }
  return spkiDer.subarray(off + 1, off + bl) // 跳过 unused-bits 字节
}

function pemWrap(der, label) {
  const b64 = der.toString('base64')
  const lines = b64.match(/.{1,64}/g) || ['']
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`
}

function buildCert(opts) {
  const {
    subjectCN,
    issuerCN,
    subjectPublicKey,
    issuerPrivateKey,
    isCA,
    dnsNames = [],
    notBefore,
    notAfter,
    serialBytes,
    issuerSki = null,
  } = opts
  const spki = subjectPublicKey.export({ type: 'spki', format: 'der' })
  const ski = crypto.createHash('sha1').update(spkiKeyBits(spki)).digest()
  const algId = seq(derOid('1.2.840.10045.4.3.2')) // ecdsa-with-SHA256

  const exts = []
  if (isCA) {
    exts.push(derExt('2.5.29.19', true, seq(boolTrue()))) // basicConstraints CA:TRUE
    exts.push(derExt('2.5.29.15', true, bitStr(Buffer.from([0x06]), 1))) // keyCertSign | cRLSign
  } else {
    exts.push(derExt('2.5.29.19', true, seq())) // basicConstraints CA:FALSE
    exts.push(derExt('2.5.29.15', true, bitStr(Buffer.from([0x80]), 7))) // digitalSignature
    exts.push(derExt('2.5.29.37', false, seq(derOid('1.3.6.1.5.5.7.3.1')))) // extKeyUsage serverAuth
    exts.push(
      derExt('2.5.29.17', false, seq(...dnsNames.map((d) => tlv(0x82, Buffer.from(d, 'ascii'))))),
    )
  }
  exts.push(derExt('2.5.29.14', false, octetStr(ski))) // subjectKeyIdentifier
  if (issuerSki) {
    exts.push(derExt('2.5.29.35', false, seq(tlv(0x80, issuerSki)))) // authorityKeyIdentifier
  }

  const version = tlv(0xa0, derInt(Buffer.from([2]))) // v3
  const tbs = seq(
    version,
    derInt(serialBytes),
    algId,
    derName(issuerCN),
    seq(derTime(notBefore), derTime(notAfter)),
    derName(subjectCN),
    spki,
    tlv(0xa3, seq(...exts)), // [3] EXPLICIT extensions
  )
  const signer = issuerPrivateKey || opts.subjectPrivateKey
  const sig = crypto.sign('sha256', tbs, { key: signer, dsaEncoding: 'der' })
  const certDer = seq(tbs, algId, bitStr(sig, 0))
  return { pem: pemWrap(certDer, 'CERTIFICATE'), der: certDer, ski }
}

function randomSerial() {
  const b = crypto.randomBytes(16)
  b[0] &= 0x7f
  if (b[0] === 0) b[0] = 1
  return b
}

/** 生成本机专属 CA + 叶子证书并写到目录；返回 { thumbprint, caNotAfter, leafNotAfter } */
function generateLocalCerts(outDir) {
  fs.mkdirSync(outDir, { recursive: true })
  const ca = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const leaf = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const now = Date.now()
  const nb = new Date(now - 24 * 3600 * 1000)
  const caNa = new Date(now + 10 * 365 * 24 * 3600 * 1000)
  const leafNa = new Date(now + 2 * 365 * 24 * 3600 * 1000)

  const caCert = buildCert({
    subjectCN: 'IHUI Local 8K Accelerator CA',
    issuerCN: 'IHUI Local 8K Accelerator CA',
    subjectPublicKey: ca.publicKey,
    subjectPrivateKey: ca.privateKey,
    isCA: true,
    notBefore: nb,
    notAfter: caNa,
    serialBytes: randomSerial(),
  })
  const leafCert = buildCert({
    subjectCN: '*.googlevideo.com',
    issuerCN: 'IHUI Local 8K Accelerator CA',
    subjectPublicKey: leaf.publicKey,
    issuerPrivateKey: ca.privateKey,
    isCA: false,
    dnsNames: ['*.googlevideo.com', 'googlevideo.com'],
    notBefore: nb,
    notAfter: leafNa,
    serialBytes: randomSerial(),
    issuerSki: caCert.ski,
  })

  const caKeyPem = ca.privateKey.export({ type: 'pkcs8', format: 'pem' })
  const leafKeyPem = leaf.privateKey.export({ type: 'pkcs8', format: 'pem' })
  fs.writeFileSync(path.join(outDir, 'ca.key'), caKeyPem, { mode: 0o600 })
  fs.writeFileSync(path.join(outDir, 'ca.crt'), caCert.pem)
  fs.writeFileSync(path.join(outDir, 'leaf.key'), leafKeyPem, { mode: 0o600 })
  fs.writeFileSync(path.join(outDir, 'leaf.crt'), leafCert.pem)

  const thumb = crypto.createHash('sha1').update(caCert.der).digest('hex').toUpperCase()
  return {
    thumbprint: thumb,
    caNotAfter: caNa.toISOString(),
    leafNotAfter: leafNa.toISOString(),
  }
}

/** 校验证书链与 SAN（自检/单测用） */
function verifyLocalCerts(outDir) {
  const caPem = fs.readFileSync(path.join(outDir, 'ca.crt'), 'utf8')
  const leafPem = fs.readFileSync(path.join(outDir, 'leaf.crt'), 'utf8')
  const ca = new crypto.X509Certificate(caPem)
  const lf = new crypto.X509Certificate(leafPem)
  return {
    ok: ca.ca === true && lf.verify(ca.publicKey) === true && lf.checkIssued(ca) === true,
    caSubject: ca.subject,
    leafSubject: lf.subject,
    leafSan: lf.subjectAltName,
    thumbprint: ca.fingerprint.replace(/:/g, ''),
    keyType: lf.publicKey.asymmetricKeyType,
  }
}

module.exports = { generateLocalCerts, verifyLocalCerts, buildCert, _der: { tlv, seq, setOf, derOid, derInt, bitStr, octetStr, utf8Str, boolTrue } }

if (require.main === module) {
  const dir = process.argv[2]
  if (!dir) {
    console.error('用法: node cert.js <输出目录>')
    process.exit(2)
  }
  const info = generateLocalCerts(dir)
  console.log(JSON.stringify({ ok: true, ...info, verify: verifyLocalCerts(dir) }))
}