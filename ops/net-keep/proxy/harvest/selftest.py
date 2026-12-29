# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import sys, base64, json
sys.path.insert(0, r'C:\ProgramData\ihui-net-proxy\harvest')
import harvest as h

s = h.b64d('dmxlc3M6Ly9hYmNkZWYtMTIzNC00NTY3LTg5YWItY2RlZmdoaWprbG0yMzRAMTAuMC4wLjE6NDQzP3NlY3VyaXR5PXRscyZ0eXBlPXdzJnNuaT1leGFtcGxlLmNvbSZob3N0PWV4YW1wbGUuY29tJnBhdGg9L3dzI2hp')
print('decoded has vless:', 'vless://' in s)
s2 = 'vless://11111111-2222-3333-4444-555555555555@10.0.0.1:443?security=tls&type=ws&sni=example.com&host=example.com&path=/ws#hi'
ns = h.parse_text(s2)
print('parsed:', ns[0]['proto'], ns[0]['server'], ns[0]['port'], ns[0]['sni'], ns[0]['net'])
ob = h.to_outbound(ns[0])
print('outbound:', ob['type'], ob['server'], ob.get('tls', {}).get('server_name'), ob.get('transport'))

vm = 'vmess://' + base64.b64encode(json.dumps({'add': '1.2.3.4', 'port': '443', 'id': '11111111-2222-3333-4444-555555555555', 'aid': '0', 'net': 'ws', 'tls': 'tls', 'sni': 'a.com', 'host': 'a.com', 'path': '/x'}).encode()).decode()
n2 = h.parse_vmess(vm)
print('vmess:', n2['server'], n2['port'], n2['net'], n2['tls'], n2['sni'])

ss = 'ss://' + base64.b64encode(b'aes-256-gcm:pwd123').decode() + '@1.2.3.4:8388#test'
n3 = h.parse_ss(ss)
print('ss:', n3 and (n3['method'], n3['password'], n3['server'], n3['port']))

tr = 'trojan://pass123@example.com:443?sni=example.com&type=tcp#tt'
n4 = h.parse_trojan(tr)
print('trojan:', n4['server'], n4['port'], n4['password'])

hy = 'hysteria2://pwd@1.2.3.4:443?sni=a.com#h'
n5 = h.parse_hy2(hy)
print('hy2:', n5['server'], n5['password'])

yaml_txt = '''proxies:
  - name: "n1"
    type: ss
    server: 1.2.3.4
    port: 8388
    cipher: aes-256-gcm
    password: abc
  - name: v1
    type: vless
    server: 5.6.7.8
    port: 443
    uuid: 11111111-2222-3333-4444-555555555555
    tls: true
    servername: ex.com
    network: ws
    ws-opts:
      path: /abc
      headers:
        Host: ex.com
'''
ny = h.parse_text(yaml_txt)
print('yaml parsed:', [(x['proto'], x['server']) for x in ny])
print('yaml outbound:', [h.to_outbound(x)['type'] for x in ny])
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
