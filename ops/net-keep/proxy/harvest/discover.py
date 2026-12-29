#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""IHUI-FreeSourceDiscover —— 每天从公开聚合页自动发现新的免费订阅源地址，去重后追加进 sources.txt
harvest.py 每轮都会重新读取 sources.txt，所以新发现的源下一轮自动生效。日志 discover.log
"""
import json
import os
import re
import urllib.request
from datetime import datetime

WORK = r'C:\ProgramData\ihui-net-proxy\harvest'
SRC = os.path.join(WORK, 'sources.txt')
LOG = os.path.join(WORK, 'discover.log')
STATE = os.path.join(WORK, 'discover-state.json')
PAGES = ['https://jiedianleida.com/']
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
OK_HOSTS = ('https://raw.githubusercontent.com/', 'https://gitlab.com/', 'https://cdn.jsdelivr.net/')
BAD_EXT = ('.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.zip', '.tar', '.gz', '.md', '.py', '.sh', '.js', '.css', '.html')


def log(m):
    try:
        line = '[' + datetime.now().strftime('%Y-%m-%d %H:%M:%S') + '] ' + str(m)
        with open(LOG, 'a', encoding='utf-8') as f:
            f.write(line + '\n')
        print(line, flush=True)
    except Exception:
        pass


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'text/html,*/*'})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read().decode('utf-8', 'ignore')


def canon(u):
    """把链接归一化后比较：忽略协议、大小写，以及 raw 链接里 HEAD/main/master 这类分支段"""
    u = u.strip().split('?')[0].rstrip('/')
    u = re.sub(r'^https?://', '', u, flags=re.I).lower()
    parts = u.split('/')
    out = []
    for i, p in enumerate(parts):
        if i >= 2 and p in ('head', 'main', 'master'):
            continue
        if i >= 3 and re.fullmatch(r'[0-9a-f]{7,40}', p):
            continue
        out.append(p)
    return '/'.join(out)


def main():
    existing = set()
    try:
        for l in open(SRC, encoding='utf-8').read().splitlines():
            if '|' in l and not l.lstrip().startswith('#'):
                existing.add(canon(l.split('|', 1)[1].strip()))
    except Exception:
        pass
    new = []
    for pg in PAGES:
        try:
            html = fetch(pg)
        except Exception as e:
            log('抓取 %s 失败: %r' % (pg, e))
            continue
        for u in re.findall(r'https?://[^\s"\'<>\\`]+', html):
            u = u.strip(').,;')
            if not u.startswith(OK_HOSTS):
                continue
            if canon(u) in existing:
                continue
            path = u.split('?')[0].lower()
            if any(path.endswith(e) for e in BAD_EXT):
                continue
            parts = [p for p in u.split('?')[0].rstrip('/').split('/') if p]
            stem = parts[-2] if len(parts) >= 2 else 'src'
            leaf = parts[-1].split('.')[0] if parts else 'sub'
            name = re.sub(r'[^A-Za-z0-9_]', '_', 'auto_%s_%s' % (stem, leaf))[:48]
            while name in existing:
                name = name + '_'
            new.append((name, u))
            existing.add(canon(u))
    if new:
        with open(SRC, 'a', encoding='utf-8') as f:
            f.write('\n# --- 自动发现 %s ---\n' % datetime.now().strftime('%Y-%m-%d'))
            for n, u in new:
                f.write('%s|%s\n' % (n, u))
        log('发现新源 %d 个: %s' % (len(new), ', '.join(n for n, _ in new)))
    else:
        log('未发现新源（现有 %d 个源已覆盖）' % len(existing))
    try:
        json.dump({'ts': datetime.now().strftime('%Y-%m-%d %H:%M:%S'), 'found': len(new), 'new': [u for _, u in new]},
                  open(STATE, 'w', encoding='utf-8'), ensure_ascii=False)
    except Exception:
        pass


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        log('discover 异常: %r' % e)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
