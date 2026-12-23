import asyncio, json, re, sys
from collections import defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import agentloop_bfcl_single_bench as B

SYS = '''You are a strict tool-call relevance reviewer. A previous assistant produced proposed tool call(s) for the user's request. Decide whether the proposed call(s) are genuinely required and directly supported by the user's request and the provided tool schemas. Be skeptical: assistants often call a tool merely because of keyword or domain overlap. If the request asks for an operation that none of the provided functions actually performs, or the request is casual conversation / opinion / unsupported / unrelated, answer NO_CALL. If at least one proposed call is valid and should be executed, answer CALL. Reply with JSON only: {"decision":"CALL" or "NO_CALL","reason":"short"}'''

def load_items(cat):
    rows = [json.loads(l) for l in (B.DATA_DIR / f'BFCL_v4_{cat}.json').read_text(encoding='utf-8').splitlines() if l.strip()]
    return {r['id']: r for r in rows}

def user_text(item):
    return ' '.join(m['content'] for m in B._prompt_messages(item) if m.get('role') == 'user')[:4000]

def tool_desc(calls, item):
    fns = {f.get('name'): f for f in item.get('function') or []}
    out = []
    for call in calls:
        for name, args in call.items():
            fn = fns.get(name, {})
            out.append({'proposed_call': {name: args}, 'function': {'name': name, 'description': fn.get('description', ''), 'parameters': fn.get('parameters', {})}})
    return out

async def main():
    key = ''
    for line in Path('apps/ai-service/.env').read_text(encoding='utf-8').splitlines():
        m = re.match(r'^\s*ACCOUNT_POOL_RELAY_API_KEY\s*=(.*)$', line)
        if m:
            key = m.group(1).strip().strip('"').strip("'")
            break
    llm = B.SingleTurnLLM('doubao/person-glm-5-4', 'http://127.0.0.1:8805/v1', key, timeout=120.0)
    cache = Path('fc-bench/bfcl-data/.llm-cache-relevance-gate-20261223')
    cached = B.DiskCachedLLM(llm, cache, cache_mode='readwrite')

    merged = json.loads(Path('fc-bench/bfcl-data/single-all13-full-20261223.json').read_text(encoding='utf-8'))
    all_rows = merged['runs'][0]['results']
    grouped = defaultdict(list)
    for r in all_rows:
        grouped[r['category']].append(r)

    tasks = []
    def add(cat, rows):
        items = load_items(cat)
        for r in rows:
            tasks.append((cat, r, items[r['id']]))
    add('irrelevance', [r for r in grouped['irrelevance'] if r.get('calls')])
    add('live_irrelevance', [r for r in grouped['live_irrelevance'] if r.get('calls')])
    add('live_simple', [r for r in grouped['live_simple'] if r.get('calls')])
    add('live_relevance', [r for r in grouped['live_relevance'] if r.get('calls')])
    for cat in ('live_parallel', 'live_parallel_multiple'):
        add(cat, [r for r in grouped[cat] if r.get('calls')])
    add('live_multiple', [r for r in grouped['live_multiple'] if r.get('calls') and r.get('valid')][:30])

    sem = asyncio.Semaphore(3)
    async def one(cat, row, item):
        async with sem:
            msgs = [
                {'role': 'system', 'content': SYS},
                {'role': 'user', 'content': json.dumps({'user_request': user_text(item), 'available_tool_count': len(item.get('function') or []), 'proposed_calls': tool_desc(row['calls'], item)}, ensure_ascii=False)},
            ]
            try:
                res = await cached(msgs, [], tool_choice=None)
                text = str(res.get('content') or '')
                m = re.search(r'\b(NO_CALL|CALL)\b', text.upper())
                dec = m.group(1) if m else 'UNPARSED'
            except Exception as e:
                dec = 'ERROR'
                text = repr(e)
            return {'category': cat, 'id': row['id'], 'base_valid': bool(row.get('valid')), 'decision': dec, 'raw': text[:300]}

    results = await asyncio.gather(*[one(*t) for t in tasks])
    stat = {}
    for cat in sorted(set(r['category'] for r in results)):
        rows = [r for r in results if r['category'] == cat]
        valid = [r for r in rows if r['base_valid']]
        stat[cat] = {
            'tested': len(rows),
            'CALL': sum(1 for r in rows if r['decision'] == 'CALL'),
            'NO_CALL': sum(1 for r in rows if r['decision'] == 'NO_CALL'),
            'UNPARSED': sum(1 for r in rows if r['decision'] not in {'CALL', 'NO_CALL'}),
            'valid_tested': len(valid),
            'valid_dropped': sum(1 for r in valid if r['decision'] == 'NO_CALL'),
        }
    out = {
        'model': 'doubao/person-glm-5-4',
        'verifierPrompt': SYS,
        'stat': stat,
        'results': results,
    }
    out_path = Path('fc-bench/bfcl-data/relevance-gate-confirm-20261223.json')
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(stat, ensure_ascii=False), flush=True)

asyncio.run(main())