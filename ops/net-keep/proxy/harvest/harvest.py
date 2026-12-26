#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""IHUI-FreeHarvest —— 自动抓取全网公开免费节点，实测可用后自动补充到节点池
流程：抓取 sources.txt 里的所有免费订阅源 → 解析(vless/vmess/trojan/ss/hysteria2, 支持 base64 链接列表和 Clash YAML)
      → 和历史去重 → TCP 可达性探测 → 起临时 sing-box 实例做真实出网验证(204) → 测吞吐 → 达标者替换池里最差的节点
      → 重启 sing-box → 触发 NodeRace 重新择优。 日志 harvest.log / 状态 harvest-state.json
"""
import base64, json, os, re, socket, ssl, subprocess, sys, time, urllib.parse, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime

BASE = r'C:\ProgramData\ihui-net-proxy'
WORK = os.path.join(BASE, 'harvest')
CFG = os.path.join(BASE, 'config.json')
SB = os.path.join(BASE, 'sing-box.exe')
CURL = r'C:\Windows\System32\curl.exe'
LOG = os.path.join(WORK, 'harvest.log')
SEEN = os.path.join(WORK, 'seen.json')
LOCK = os.path.join(WORK, 'harvest.lock')
STATE = os.path.join(WORK, 'harvest-state.json')
SOURCES = os.path.join(WORK, 'sources.txt')
TMP = os.path.join(WORK, 'tmp')
NODERACE_STATE = os.path.join(BASE, 'node-race-state.json')

MAX_EGRESS = 1500       # 每轮最多对多少个 TCP 可达的新节点做真实出网验证
EGRESS_WORKERS = 16
SPEED_URL = 'https://ash-speed.hetzner.com/100MB.bin'
SPEED_RANGE = '0-10485759'   # 10MB
SPEED_MAXTIME = '5'
MIN_SPEED = 3           # 进入节点池的最低吞吐 Mbps
MAX_ADDS = 5            # 每轮最多补充几个节点
PENDING = os.path.join(WORK, 'pending.json')
NO_WINDOW = 0x08000000
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
SLOW_BUDGET = 900       # 并发抓不到的源改为逐个慢速补抓的总时间预算（秒）：到点就放弃剩余源，绝不让补抓把 60 分钟任务上限撑爆
SLOW_TIMEOUT = 12       # 慢速补抓单次请求超时（秒）


def log(m):
    try:
        line = '[' + datetime.now().strftime('%Y-%m-%d %H:%M:%S') + '] ' + str(m)
        with open(LOG, 'a', encoding='utf-8') as f:
            f.write(line + '\n')
        print(line, flush=True)
    except Exception:
        pass


# ---------------- 解析 ----------------

def b64d(s):
    s = s.strip().replace('-', '+').replace('_', '/')
    s += '=' * (-len(s) % 4)
    try:
        return base64.b64decode(s).decode('utf-8', 'ignore')
    except Exception:
        return ''


def parse_vmess(link):
    try:
        body = link[8:]
        if '#' in body and '?' not in body and '=' not in body:
            body = body.split('#', 1)[0]
        j = json.loads(b64d(body) or '{}')
        host = str(j.get('add', '')).strip()
        port = int(str(j.get('port', '0')).strip() or 0)
        if not host or not (1 <= port <= 65535):
            return None
        return {'proto': 'vmess', 'server': host, 'port': port, 'uuid': j.get('id', ''),
                'alterId': int(j.get('aid', 0) or 0), 'cipher': j.get('scy', 'auto') or 'auto',
                'tls': 'tls' if str(j.get('tls', '')).lower() in ('tls', '1', 'true') else '',
                'sni': j.get('sni', '') or j.get('host', '') or '', 'host': j.get('host', '') or '',
                'path': j.get('path', '') or '', 'net': j.get('net', 'tcp') or 'tcp', 'name': j.get('ps', '') or ''}
    except Exception:
        return None


def parse_vless(link):
    try:
        u = urllib.parse.urlsplit(link)
        q = urllib.parse.parse_qs(u.query)
        if not u.hostname or not u.port:
            return None
        sec = q.get('security', [''])[0] or ''
        return {'proto': 'vless', 'server': u.hostname, 'port': int(u.port), 'uuid': u.username or '',
                'flow': q.get('flow', [''])[0] or '', 'tls': 'tls' if sec in ('tls', 'reality') else '',
                'sni': q.get('sni', [''])[0] or '', 'net': q.get('type', ['tcp'])[0],
                'host': q.get('host', [''])[0] or '', 'path': q.get('path', [''])[0] or '',
                'fp': q.get('fp', [''])[0] or '', 'pbk': q.get('pbk', [''])[0] or '',
                'sid': q.get('sid', [''])[0] or '', 'security': sec,
                'name': urllib.parse.unquote(u.fragment or '')}
    except Exception:
        return None


def parse_trojan(link):
    try:
        u = urllib.parse.urlsplit(link)
        if not u.hostname or not u.port:
            return None
        q = urllib.parse.parse_qs(u.query)
        return {'proto': 'trojan', 'server': u.hostname, 'port': int(u.port), 'password': u.username or '',
                'sni': q.get('sni', [''])[0] or '', 'net': q.get('type', ['tcp'])[0],
                'host': q.get('host', [''])[0] or '', 'path': q.get('path', [''])[0] or '',
                'fp': q.get('fp', [''])[0] or '', 'name': urllib.parse.unquote(u.fragment or '')}
    except Exception:
        return None


def parse_ss(link):
    try:
        body = link[5:]
        frag = ''
        if '#' in body:
            body, frag = body.split('#', 1)
            frag = urllib.parse.unquote(frag)
        q = ''
        if '?' in body:
            body, q = body.split('?', 1)
            if 'plugin=' in q:
                return None  # 带 plugin 的不支持
        if '@' not in body:
            return None
        userinfo, hostport = body.rsplit('@', 1)
        ui = urllib.parse.unquote(userinfo)
        if ':' in ui:
            method, pwd = ui.split(':', 1)
        else:
            dec = b64d(ui)
            if ':' not in dec:
                return None
            method, pwd = dec.split(':', 1)
        if hostport.startswith('['):
            host, _, rest = hostport.partition(']')
            host = host[1:]
            port = rest.lstrip(':')
        else:
            host, _, port = hostport.rpartition(':')
        port = int(port)
        if not host or not (1 <= port <= 65535):
            return None
        return {'proto': 'ss', 'server': host, 'port': port, 'method': method, 'password': pwd, 'name': frag}
    except Exception:
        return None


def parse_hy2(link):
    try:
        u = urllib.parse.urlsplit(link)
        if not u.hostname or not u.port:
            return None
        q = urllib.parse.parse_qs(u.query)
        return {'proto': 'hysteria2', 'server': u.hostname, 'port': int(u.port),
                'password': urllib.parse.unquote(u.username or ''), 'sni': q.get('sni', [''])[0] or '',
                'name': urllib.parse.unquote(u.fragment or '')}
    except Exception:
        return None


VALID_SS = {'aes-128-gcm', 'aes-192-gcm', 'aes-256-gcm', 'chacha20-ietf-poly1305', 'xchacha20-ietf-poly1305',
            '2022-blake3-aes-128-gcm', '2022-blake3-aes-256-gcm', '2022-blake3-chacha20-poly1305', 'none'}
BAD_NET = ('kcp', 'quic', 'httpupgrade', 'xhttp', 'splithttp')


def tls_obj(sni, fp='', reality=None, insecure=False):
    t = {'enabled': True, 'server_name': sni or '', 'insecure': insecure}
    if fp in ('chrome', 'firefox', 'safari', 'ios', 'android', 'edge', '360', 'qq', 'random', 'randomized'):
        t['utls'] = {'enabled': True, 'fingerprint': fp}
    if reality:
        t['reality'] = {'enabled': True, 'public_key': reality['pbk'], 'short_id': reality.get('sid', '')}
    return t


def transport_obj(net, host, path):
    net = (net or 'tcp').lower()
    if net == 'ws':
        tr = {'type': 'ws', 'path': path or '/'}
        if host:
            tr['headers'] = {'Host': host}
        return tr
    if net == 'grpc':
        return {'type': 'grpc', 'service_name': path or ''}
    if net in ('h2', 'http'):
        tr = {'type': 'http', 'path': path or '/'}
        if host:
            tr['host'] = [host]
        return tr
    if net == 'tcp':
        if host or (path and path not in ('', '/')):
            tr = {'type': 'http', 'path': path or '/'}
            if host:
                tr['host'] = [host]
            return tr
        return None
    return None


def to_outbound(n):
    p = n.get('proto'); s = str(n.get('server', '')).strip('[]'); port = int(n.get('port') or 0)
    if not s or not (1 <= port <= 65535):
        return None
    try:
        if p == 'ss':
            if n.get('method') not in VALID_SS or not n.get('password'):
                return None
            return {'type': 'shadowsocks', 'tag': 'proxy', 'server': s, 'server_port': port,
                    'method': n['method'], 'password': n['password']}
        if p == 'vmess':
            u = n.get('uuid', '')
            uuid.UUID(u)
            if (n.get('net') or 'tcp').lower() in BAD_NET:
                return None
            o = {'type': 'vmess', 'tag': 'proxy', 'server': s, 'server_port': port, 'uuid': u,
                 'security': n.get('cipher') or 'auto', 'alter_id': int(n.get('alterId', 0) or 0)}
            if n.get('tls'):
                o['tls'] = tls_obj(n.get('sni') or n.get('host') or s)
            tr = transport_obj(n.get('net'), n.get('host'), n.get('path'))
            if tr:
                o['transport'] = tr
            return o
        if p == 'vless':
            u = n.get('uuid', '')
            uuid.UUID(u)
            if (n.get('net') or 'tcp').lower() in BAD_NET:
                return None
            o = {'type': 'vless', 'tag': 'proxy', 'server': s, 'server_port': port, 'uuid': u}
            if n.get('flow'):
                o['flow'] = n['flow']
            sec = n.get('security') or ''
            if sec in ('tls', 'reality') or n.get('tls'):
                if sec == 'reality':
                    if not n.get('pbk'):
                        return None
                    o['tls'] = tls_obj(n.get('sni') or s, n.get('fp') or 'chrome', reality={'pbk': n['pbk'], 'sid': n.get('sid', '')})
                else:
                    o['tls'] = tls_obj(n.get('sni') or n.get('host') or s, n.get('fp') or '')
            tr = transport_obj(n.get('net'), n.get('host'), n.get('path'))
            if tr:
                o['transport'] = tr
            return o
        if p == 'trojan':
            if not n.get('password'):
                return None
            if (n.get('net') or 'tcp').lower() in BAD_NET:
                return None
            o = {'type': 'trojan', 'tag': 'proxy', 'server': s, 'server_port': port, 'password': n['password'],
                 'tls': tls_obj(n.get('sni') or s, n.get('fp') or '')}
            tr = transport_obj(n.get('net'), n.get('host'), n.get('path'))
            if tr:
                o['transport'] = tr
            return o
        if p == 'hysteria2':
            return {'type': 'hysteria2', 'tag': 'proxy', 'server': s, 'server_port': port,
                    'password': n.get('password', ''), 'tls': tls_obj(n.get('sni') or s, '', None, True)}
    except Exception:
        return None
    return None


def conv_clash(p, src=''):
    t = str(p.get('type', '')).lower()
    host = str(p.get('server', '')).strip('[]'); port = int(p.get('port', 0) or 0)
    if not host or not (1 <= port <= 65535):
        return None
    base = {'server': host, 'port': port, 'name': str(p.get('name', ''))}
    net = (p.get('network') or 'tcp')
    ws = p.get('ws-opts') or {}
    path = ws.get('path') or p.get('path') or ''
    whost = ''
    if isinstance(ws.get('headers'), dict):
        whost = ws['headers'].get('Host') or ws['headers'].get('host') or ''
    if net == 'grpc':
        path = (p.get('grpc-opts') or {}).get('grpc-service-name', path)
    try:
        if t == 'vmess':
            return {**base, 'proto': 'vmess', 'uuid': p.get('uuid', ''), 'alterId': int(p.get('alterId', 0) or 0),
                    'cipher': p.get('cipher', 'auto'), 'tls': 'tls' if p.get('tls') else '',
                    'sni': p.get('servername', '') or '', 'host': whost, 'path': path, 'net': net}
        if t == 'vless':
            return {**base, 'proto': 'vless', 'uuid': p.get('uuid', ''), 'flow': p.get('flow', '') or '',
                    'tls': 'tls' if p.get('tls') else '', 'sni': p.get('servername', '') or '', 'net': net,
                    'host': whost, 'path': path, 'fp': p.get('client-fingerprint', '') or '',
                    'pbk': (p.get('reality-opts') or {}).get('public-key', '') or '',
                    'sid': (p.get('reality-opts') or {}).get('short-id', '') or '',
                    'security': 'reality' if p.get('reality-opts') else ('tls' if p.get('tls') else '')}
        if t == 'trojan':
            return {**base, 'proto': 'trojan', 'password': p.get('password', ''), 'sni': p.get('sni', '') or '',
                    'net': net, 'host': whost, 'path': path, 'fp': p.get('client-fingerprint', '') or ''}
        if t == 'ss':
            if p.get('plugin'):
                return None
            return {**base, 'proto': 'ss', 'method': p.get('cipher', ''), 'password': str(p.get('password', ''))}
        if t == 'hysteria2':
            return {**base, 'proto': 'hysteria2', 'password': str(p.get('password', '')),
                    'sni': p.get('sni', '') or ''}
    except Exception:
        return None
    return None


LINK_RE = re.compile(r'(?:vless|vmess|trojan|ss|hysteria2|hy2)://[^\s"\'<>\\]+')


def parse_text(text):
    """把一份订阅文本解析成节点列表；自动识别 Clash YAML / base64 订阅 / 明文链接"""
    nodes = []
    if not text:
        return nodes
    if 'proxies:' in text and ('\n' in text):
        try:
            import yaml
            doc = yaml.safe_load(text)
        except Exception:
            doc = None
        if isinstance(doc, dict) and isinstance(doc.get('proxies'), list):
            for p in doc['proxies']:
                if isinstance(p, dict):
                    n = conv_clash(p)
                    if n:
                        nodes.append(n)
            return nodes
    t = text
    if '://' not in t[:8000]:
        flat = ''.join(t.split())
        dec = b64d(flat)
        if '://' in dec:
            t = dec
    for link in LINK_RE.findall(t):
        proto = link.split('://', 1)[0].lower()
        if proto == 'vmess':
            n = parse_vmess(link)
        elif proto == 'vless':
            n = parse_vless(link)
        elif proto == 'trojan':
            n = parse_trojan(link)
        elif proto == 'ss':
            n = parse_ss(link)
        elif proto in ('hysteria2', 'hy2'):
            n = parse_hy2(link)
        else:
            n = None
        if n:
            nodes.append(n)
    return nodes


# ---------------- 抓取 ----------------

def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
        data = r.read(30 * 1024 * 1024)
    return data.decode('utf-8', 'ignore')


def load_sources():
    out = []
    with open(SOURCES, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            if '|' in line:
                name, url = line.split('|', 1)
            else:
                name, url = line[-40:], line
            out.append((name.strip(), url.strip()))
    return out


# ---------------- 探测 ----------------

def probe_node(idx, ob):
    """起临时 sing-box 实例：先验证能否出网(204)，通就顺带测 10MB 吞吐"""
    port = 15000 + (idx % 800)
    cfgp = os.path.join(TMP, 'h_%d_%d.json' % (os.getpid(), idx))
    cfg = {'log': {'level': 'error'},
           'inbounds': [{'type': 'mixed', 'tag': 'in', 'listen': '127.0.0.1', 'listen_port': port}],
           'outbounds': [ob, {'type': 'direct', 'tag': 'direct'}],
           'route': {'final': ob['tag']}}
    try:
        with open(cfgp, 'w', encoding='utf-8') as f:
            json.dump(cfg, f)
        proc = subprocess.Popen([SB, 'run', '-c', cfgp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                creationflags=NO_WINDOW)
    except Exception:
        return None
    try:
        ok = False
        t0 = time.time()
        while time.time() - t0 < 1.5:
            try:
                with socket.create_connection(('127.0.0.1', port), 0.2):
                    ok = True
                    break
            except Exception:
                time.sleep(0.03)
        if not ok:
            return None
        r = subprocess.run([CURL, '-s', '-o', 'NUL', '-w', '%{http_code} %{time_total}', '--max-time', '6',
                            '-x', 'http://127.0.0.1:%d' % port, 'https://www.gstatic.com/generate_204'],
                           capture_output=True, text=True, creationflags=NO_WINDOW)
        p = (r.stdout or '').strip().split()
        if len(p) < 2 or p[0] != '204':
            return None
        try:
            lat = float(p[1])
        except Exception:
            lat = 0
        r2 = subprocess.run([CURL, '-s', '-o', 'NUL', '-w', '%{http_code} %{size_download} %{time_total}',
                             '--max-time', SPEED_MAXTIME, '--range', SPEED_RANGE, '-x', 'http://127.0.0.1:%d' % port,
                             SPEED_URL], capture_output=True, text=True, creationflags=NO_WINDOW)
        q = (r2.stdout or '').strip().split()
        mbps = 0.0
        if len(q) >= 3 and q[0] in ('200', '206'):
            try:
                size = float(q[1]); tt = float(q[2])
                if tt > 0 and size > 200000:
                    mbps = round(size * 8 / tt / 1e6, 1)
            except Exception:
                pass
        return {'lat': lat, 'mbps': mbps}
    except Exception:
        return None
    finally:
        try:
            proc.kill(); proc.wait(timeout=3)
        except Exception:
            pass
        try:
            os.remove(cfgp)
        except Exception:
            pass


# ---------------- 合并进节点池 ----------------

def restart_singbox():
    subprocess.run(['taskkill', '/F', '/IM', 'sing-box.exe'], capture_output=True, creationflags=NO_WINDOW)
    time.sleep(1.2)
    subprocess.run(['schtasks', '/run', '/tn', 'NetKeep-Proxy'], capture_output=True, creationflags=NO_WINDOW)
    for _ in range(25):
        time.sleep(1)
        r = subprocess.run([CURL, '-s', '--max-time', '3', 'http://127.0.0.1:9090/proxies/auto'],
                           capture_output=True, text=True, creationflags=NO_WINDOW)
        if r.stdout and '"now"' in r.stdout:
            return True
    return False


def do_merge(cands):
    with open(CFG, encoding='utf-8') as f:
        cfg_text = f.read()
    cfg = json.loads(cfg_text)
    obs = cfg['outbounds']
    tags = [o['tag'] for o in obs if re.match(r'^n\d+$', str(o.get('tag', '')))]
    if not tags:
        return []
    scores = {}
    try:
        st = json.load(open(NODERACE_STATE, encoding='utf-8'))
        scores = {k: float(v) for k, v in (st.get('scores') or {}).items()}
    except Exception:
        pass
    added = []
    for c in cands[:MAX_ADDS]:
        worst = min(tags, key=lambda t: scores.get(t, 0.0))
        if scores.get(worst, 0.0) >= c['mbps']:
            continue    # 最差的槽位都比这个候选快，就不换
        i = next(k for k, o in enumerate(obs) if o.get('tag') == worst)
        ob = dict(c['outbound']); ob['tag'] = worst
        obs[i] = ob
        scores[worst] = round(c['mbps'], 1)
        added.append((worst, c['mbps'], c['name']))
    try:
        with open(CFG, 'w', encoding='utf-8') as f:
            f.write(json.dumps(cfg, ensure_ascii=False, indent=1))
        if restart_singbox():
            return added
        log('sing-box 重启后管理接口没起来，回滚配置')
    except Exception as e:
        log('写入/重启异常: %s' % e)
    try:
        with open(CFG, 'w', encoding='utf-8') as f:
            f.write(cfg_text)
        restart_singbox()
    except Exception:
        pass
    return []


# ---------------- 主流程 ----------------

def _pid_alive(pid):
    """判断 pid 是否还活着（Windows 下不能用 os.kill(pid, 0)：它实际会 TerminateProcess 把进程杀掉）"""
    if pid <= 0:
        return False
    try:
        if os.name == 'nt':
            r = subprocess.run(['tasklist', '/FI', 'PID eq %d' % pid, '/NH'], capture_output=True, text=True, creationflags=NO_WINDOW, timeout=15)
            return str(pid) in (r.stdout or '')
        os.kill(pid, 0)
        return True
    except Exception:
        return True   # 查不清就当还在跑，宁可保守


def main():
    os.makedirs(TMP, exist_ok=True)
    if os.path.exists(LOCK):
        try:
            age = time.time() - os.path.getmtime(LOCK)
            pid = 0
            try:
                pid = int((open(LOCK).read() or '0').strip() or 0)
            except Exception:
                pid = 0
            if age < 3600 and _pid_alive(pid):
                log('已有抓取在运行（pid=%d，锁未过期），退出' % pid)
                return
            # 锁还在但写锁的进程已经不在了（多半是抓取被 60 分钟任务上限杀掉、没来得及删锁）→ 清掉残留锁继续；
            # 否则下一小时整轮抓取会因「锁文件未过期」被直接跳过（2026-12-26 21:44 那轮超时后就是这个局面）
            log('发现残留的 harvest.lock（pid=%s 已不在运行，锁龄 %d 分钟），清理后继续' % (pid or '?', int(age // 60)))
            os.remove(LOCK)
        except Exception:
            pass
    with open(LOCK, 'w') as f:
        f.write(str(os.getpid()))
    t_start = time.time()
    stats = {'ts': datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
    try:
        # 已见集合（含当前 config 里的 15 个节点）
        seen = set()
        try:
            seen = set(json.load(open(SEEN, encoding='utf-8')))
        except Exception:
            seen = set()
        try:
            cur = json.load(open(CFG, encoding='utf-8'))
            for o in cur.get('outbounds', []):
                if o.get('server') and o.get('server_port'):
                    seen.add('%s|%s|%s' % (o.get('type'), str(o['server']).lower(), o['server_port']))
        except Exception:
            pass

        # 1) 抓取
        srcs = load_sources()
        fetched = {}

        def _f(item):
            name, url = item
            for attempt in range(2):
                try:
                    return name, fetch(url)
                except Exception:
                    time.sleep(1.2)
            return name, ''

        def _fetch_all():
            got = {}
            with ThreadPoolExecutor(max_workers=8) as ex:
                futs = [ex.submit(_f, it) for it in srcs]
                for fu in as_completed(futs):
                    try:
                        name, txt = fu.result()
                        if txt:
                            got[name] = txt
                    except Exception:
                        pass
            return got

        fetched = _fetch_all()
        if not fetched:
            log('全部源抓取失败（疑似网络瞬断），15 秒后整体重试一次')
            time.sleep(15)
            fetched = _fetch_all()
        # GitHub 原始链接并发抓时经常回 503 max_conn reached：没抓到的源改为逐个慢速补抓一轮
        # 但必须限时：56 个源 × 30 秒超时 × 3 次串行最坏能拖 88 分钟，会把抓取的 60 分钟任务上限撑爆
        # （2026-12-26 21:48 实况：补抓跑了 50 多分钟没收尾，被上限杀掉还会留下过期锁、连带各守护 45 分钟不敢动）→ 总预算 SLOW_BUDGET 秒
        missing = [it for it in srcs if it[0] not in fetched]
        if missing and fetched:
            log('并发未抓到 %d 个源，改为逐个慢速补抓（总预算 %d 秒，单次超时 %d 秒）' % (len(missing), SLOW_BUDGET, SLOW_TIMEOUT))
            slow_t0 = time.time()
            slow_done = 0
            slow_left = 0
            for idx, it in enumerate(missing):
                if time.time() - slow_t0 > SLOW_BUDGET:
                    slow_left = len(missing) - idx
                    break
                nm, txt = it[0], ''
                for attempt in range(2):
                    try:
                        txt = fetch(it[1], timeout=SLOW_TIMEOUT)
                        break
                    except Exception:
                        time.sleep(1.0 + attempt)
                if txt:
                    fetched[nm] = txt
                    slow_done += 1
                time.sleep(0.5)
                try:
                    os.utime(LOCK, None)   # 每补一个源就刷新锁时间：本轮确实还在跑，别让别的守护按「锁龄 ≥45 分钟」误判过期来抢带宽
                except Exception:
                    pass
            if slow_left:
                log('慢速补抓到 %d 秒预算上限：已补到 %d 个，放弃剩余 %d 个源' % (SLOW_BUDGET, slow_done, slow_left))
            else:
                log('慢速补抓结束：补到 %d / %d 个源' % (slow_done, len(missing)))
        stats['sources'] = len(srcs); stats['sources_ok'] = len(fetched)
        log('抓取完成: 源 %d 个，成功 %d 个' % (len(srcs), len(fetched)))
        failed_names = [n for n, _ in srcs if n not in fetched]
        if failed_names:
            stats['failed_sources'] = failed_names
            log('抓取失败源(%d): %s' % (len(failed_names), ','.join(failed_names)))

        # 2) 解析 + 去重
        new_nodes = []
        n_keys = set()
        per_src = []
        for name, txt in fetched.items():
            cnt = 0
            for n in parse_text(txt):
                ob = to_outbound(n)
                if not ob:
                    continue
                key = '%s|%s|%s' % (ob['type'], str(n['server']).lower(), n['port'])
                if key in seen or key in n_keys:
                    continue
                n_keys.add(key)
                n['_ob'] = ob
                n['_key'] = key
                new_nodes.append(n)
                cnt += 1
            per_src.append((name, cnt))
        per_src.sort(key=lambda x: -x[1])
        stats['per_source_new'] = per_src[:12]
        log('各源新增 Top: ' + ', '.join('%s=%d' % (a, b) for a, b in per_src[:12] if b))
        stats['parsed_new'] = len(new_nodes)
        log('解析出新节点(历史未见过): %d 个' % len(new_nodes))

        # 3) TCP 可达探测
        def _tcp(n):
            try:
                t0 = time.time()
                s = socket.create_connection((n['server'], n['port']), timeout=2.5)
                s.close()
                n['_tcp'] = round((time.time() - t0) * 1000, 1)
                return n
            except Exception:
                return None

        alive = []
        with ThreadPoolExecutor(max_workers=500) as ex:
            for r in ex.map(_tcp, new_nodes, chunksize=20):
                if r:
                    alive.append(r)
        stats['tcp_alive'] = len(alive)
        log('TCP 可达: %d / %d' % (len(alive), len(new_nodes)))

        # 4) 真实出网验证 + 测速：先测上次遗留的 pending 队列，再测新节点；每轮最多 MAX_EGRESS 个
        alive.sort(key=lambda x: x.get('_tcp', 9999))
        now_ts = time.time()
        try:
            pend = json.load(open(PENDING, encoding='utf-8'))
        except Exception:
            pend = []
        pend = [p for p in pend if now_ts - float(p.get('_ts', 0)) < 86400 and p.get('outbound')]
        pend.sort(key=lambda x: x.get('_tcp', 9999))
        budget = MAX_EGRESS
        todo = []
        for p in pend:
            if budget <= 0:
                break
            todo.append(p); budget -= 1
        todo_keys = set(p.get('_key') for p in todo)
        alive_by_key = {n['_key']: n for n in alive}
        for n in alive:
            if budget <= 0:
                break
            if n['_key'] in todo_keys:
                continue
            todo.append({'name': n.get('name', ''), 'outbound': n['_ob'], 'key': n['_key'], '_key': n['_key'],
                         '_tcp': n.get('_tcp', 9999), '_ts': now_ts})
            todo_keys.add(n['_key']); budget -= 1
        # 本轮没轮到的（pending 余下 + 新存活没测的）留给下一轮
        leftover = []
        seen_left = set(todo_keys)
        for p in pend:
            if p.get('_key') not in seen_left:
                leftover.append(p); seen_left.add(p.get('_key'))
        for n in alive:
            if n['_key'] in seen_left:
                continue
            leftover.append({'name': n.get('name', ''), 'outbound': n['_ob'], 'key': n['_key'], '_key': n['_key'],
                             '_tcp': n.get('_tcp', 9999), '_ts': now_ts})
            seen_left.add(n['_key'])
        leftover.sort(key=lambda x: x.get('_tcp', 9999))
        try:
            json.dump(leftover[:30000], open(PENDING, 'w', encoding='utf-8'))
        except Exception:
            pass
        stats['pending_left'] = len(leftover)
        cands = []
        nok = 0
        speeds = []

        def _probe(pair):
            i, n = pair
            r = probe_node(i, n['outbound'])
            return n, r

        with ThreadPoolExecutor(max_workers=EGRESS_WORKERS) as ex:
            futs = [ex.submit(_probe, (i, n)) for i, n in enumerate(todo)]
            for fu in as_completed(futs):
                try:
                    n, r = fu.result()
                except Exception:
                    continue
                if r:
                    nok += 1
                    speeds.append(r['mbps'])
                    if r['mbps'] >= MIN_SPEED:
                        cands.append({'name': n.get('name', ''), 'mbps': r['mbps'], 'lat': r['lat'],
                                      'outbound': n['outbound'], 'key': n['key']})
        speeds.sort(reverse=True)
        stats['egress_ok'] = nok
        stats['candidates'] = len(cands)
        stats['top_speeds'] = speeds[:8]
        hist = [sum(1 for s in speeds if s >= t) for t in (1, 2, 3, 5, 8, 15)]
        stats['speed_hist'] = hist
        log('出网验证通过: %d / %d，速度分布(>=1/2/3/5/8/15 Mbps)=%s，最快=%s，队列还剩 %d' % (
            nok, len(todo), '/'.join(str(x) for x in hist), speeds[:5], len(leftover)))

        # 5) 达标者补进池子
        added = []
        if cands:
            cands.sort(key=lambda x: -x['mbps'])
            added = do_merge(cands)
        stats['added'] = [{'tag': t, 'mbps': m, 'name': nm} for t, m, nm in added]
        log('本轮补充节点: %s' % (added if added else '无'))

        seen |= n_keys
        json.dump(sorted(seen), open(SEEN, 'w', encoding='utf-8'))
    except Exception as e:
        log('harvest 异常: %r' % e)
        stats['error'] = str(e)
    finally:
        stats['elapsed'] = round(time.time() - t_start, 1)
        try:
            json.dump(stats, open(STATE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        except Exception:
            pass
        try:
            os.remove(LOCK)
        except Exception:
            pass
        # 锁释放之后再触发节点测速，否则 node-race 会看到锁文件存在而跳过本周期
        if stats.get('added'):
            try:
                subprocess.run(['schtasks', '/run', '/tn', 'NetKeep-NodeRace'], capture_output=True, creationflags=NO_WINDOW)
            except Exception:
                pass
        log('结束，用时 %.0f 秒' % stats.get('elapsed', 0))


if __name__ == '__main__':
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
