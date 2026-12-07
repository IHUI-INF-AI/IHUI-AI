import sqlite3
p = r"C:\Users\Administrator\AppData\Local\Google\Chrome\User Data\Default\Network\Cookies"
con = sqlite3.connect(f"file:{p}?mode=ro&immutable=1", uri=True)
rows = con.execute("select host_key, name, length(encrypted_value), expires_utc from cookies where host_key like '%minimax%' or host_key like '%hailuo%' or host_key like '%minimaxi%' order by host_key, name").fetchall()
print(len(rows))
for r in rows: print(r[0], r[1], r[2], r[3])
