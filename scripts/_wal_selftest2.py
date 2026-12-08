import sys, os
sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
os.environ["TOKEN_JOURNAL_DIR"] = r"C:\Users\Administrator\.ihui\token-journal"
from pathlib import Path
p = Path(r"C:\Users\Administrator\.ihui\token-journal\minimax_row_22.intent.json")
print("exists", p.exists())
try:
    p.unlink()
    print("unlinked ok")
except BaseException as e:
    print("ERR", type(e).__name__, e)
print("exists2", p.exists())
from app.services import token_journal as tj
q = tj._paths("minimax:row:12")[1]
print("q", q, q.exists())
try:
    q.unlink()
    print("q unlinked")
except BaseException as e:
    print("QERR", type(e).__name__, e)
print("q exists2", q.exists())
