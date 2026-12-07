import sys, os, json
sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
os.environ["TOKEN_JOURNAL_DIR"] = r"C:\Users\Administrator\.ihui\token-journal"
from app.services import token_journal as tj
print("dir", tj.journal_dir())
print("paths12", tj._paths("minimax:row:12"))
print("pending", tj.pending_results())
print("orphan", tj.orphan_intents())
k = "minimax:row:12"
print("load", bool(tj.load_result(k)))
tj.mark_applied(k)
print("exists after", os.path.exists(tj._paths(k)[1]), os.path.exists(tj._paths(k)[0]))
