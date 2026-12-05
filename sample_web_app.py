from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import sqlite3, threading, time, json

conn = sqlite3.connect("orders.db", check_same_thread=False)
db_lock = threading.Lock()
conn.execute("CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, item TEXT, amount REAL, status TEXT)")
conn.commit()
# level: "ok", "minor" (slow but up) or "major" (down, returns 500)
state = {"level": "ok", "fault": "None", "orders": 142}

FAULTS = {
    "/crash-db": ("minor", "DB Connection Pool Slowdown"),
    "/crash-timeout": ("minor", "Payment Gateway Lag"),
    "/crash-major": ("major", "Database Service Crash (500)"),
}

def log(item, status, amount=0.0):
    with db_lock:
        conn.execute("INSERT INTO orders (ts, item, amount, status) VALUES (time('now','localtime'), ?, ?, ?)", (item, amount, status))
        conn.commit()

def heal(source):
    # Only write an audit row when something was actually broken.
    if state["level"] != "ok":
        log(f"{source}: {state['fault']}", "RECOVERED")
        state.update(level="ok", fault="None")

class TrivoraMart(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, body, content_type="application/json"):
        try:
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.end_headers()
            self.wfile.write(body.encode())
        except ConnectionError:
            pass  # the client stopped waiting

    def do_GET(self):
        if self.path == "/recover":
            heal("Sentinel Auto-Heal")
            return self.reply(200, '{"recovered":true}')

        if self.path == "/health":
            level, fault = state["level"], state["fault"]
            if level == "major":
                return self.reply(500, json.dumps({"status": "critical", "error": fault}))
            if level == "minor":
                time.sleep(1.0)  # slow, but still answers within the agent's 1.5s timeout
                return self.reply(200, json.dumps({"status": "degraded", "error": fault}))
            return self.reply(200, '{"status":"healthy","db":"connected"}')

        if self.path != "/":
            return self.reply(404, '{"error":"not found"}')

        with db_lock:
            rows = conn.execute("SELECT ts, item, amount, status FROM orders ORDER BY id DESC LIMIT 5").fetchall()
        rows_html = "".join([f"<tr><td>{r[0]}</td><td>{r[1]}</td><td>${r[2]:.2f}</td><td><b>{r[3]}</b></td></tr>" for r in rows]) or "<tr><td colspan='4'>No recent transactions yet</td></tr>"
        color, text = {
            "ok": ("#16a34a", "OPERATIONAL (200 OK)"),
            "minor": ("#d97706", f"DEGRADED: {state['fault']}"),
            "major": ("#dc2626", f"CRITICAL OUTAGE: {state['fault']}"),
        }[state["level"]]
        button = "color:#fff;padding:10px 16px;border:none;border-radius:8px;cursor:pointer;font-weight:bold;"
        html = f"""
        <html><head><meta charset="utf-8"><title>TrivoraMart Live Storefront</title><meta http-equiv="refresh" content="2"></head>
        <body style="font-family:system-ui;background:#0b0b0c;color:#fff;max-width:900px;margin:30px auto;padding:20px;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #27272a;padding-bottom:18px;">
            <h1>TrivoraMart <span style="color:#c6f432;">Cloud Store</span></h1>
            <div><span style="background:{color};padding:6px 14px;border-radius:20px;font-weight:bold;">{text}</span></div>
          </div>
          <div style="margin-top:20px;padding:18px;background:#141417;border-radius:12px;border:1px dashed #3f3f46;display:flex;gap:12px;flex-wrap:wrap;">
            <form method="POST" action="/crash-db"><button style="background:#d97706;{button}">Minor: DB Pool Slowdown</button></form>
            <form method="POST" action="/crash-timeout"><button style="background:#ea580c;{button}">Minor: Gateway Lag</button></form>
            <form method="POST" action="/crash-major"><button style="background:#dc2626;{button}">MAJOR: Database Crash</button></form>
            <form method="POST" action="/manual-reset"><button style="background:#27272a;{button}">Local Reset</button></form>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:24px;">
            <div style="background:#18181b;padding:22px;border-radius:12px;border:1px solid #27272a;">
              <h3>Enterprise GPU Cluster</h3><p style="color:#a1a1aa;">High-availability compute instance</p>
              <h2>$499.00</h2>
              <form method="POST" action="/checkout"><button style="background:#c6f432;color:#000;font-weight:bold;padding:10px 18px;border:none;border-radius:8px;cursor:pointer;">Buy Now (Write to SQLite DB)</button></form>
            </div>
            <div style="background:#18181b;padding:22px;border-radius:12px;border:1px solid #27272a;">
              <h3>Live Backend & Database Status</h3>
              <p>Processed Orders: <b>{state['orders']}</b> | DB: <b>SQLite (orders.db)</b></p>
              <p>Active Incident: <b style="color:#f87171;">{state['fault']}</b></p>
              <p style="color:#71717a;font-size:12px;">Monitored by the Sentinel Telemetry Agent every 2s</p>
            </div>
          </div>
          <div style="margin-top:20px;background:#18181b;padding:20px;border-radius:12px;border:1px solid #27272a;">
            <h4>Live SQLite Transaction & Recovery Audit Table</h4>
            <table style="width:100%;text-align:left;border-collapse:collapse;color:#d4d4d8;">
              <tr style="border-bottom:1px solid #27272a;"><th>Time</th><th>Event / Item</th><th>Amount</th><th>Status</th></tr>
              {rows_html}
            </table>
          </div>
        </body></html>
        """
        self.reply(500 if state["level"] == "major" else 200, html, "text/html; charset=utf-8")

    def do_POST(self):
        if self.path == "/checkout" and state["level"] != "major":
            state["orders"] += 1
            log("Cloud GPU Node", "PAID", 499.0)
        elif self.path in FAULTS:
            level, fault = FAULTS[self.path]
            state.update(level=level, fault=fault)
            log(fault, "INJECTED " + level.upper())
        elif self.path == "/manual-reset":
            heal("Manual Reset")
        self.send_response(303)
        self.send_header("Location", "/")
        self.end_headers()

ThreadingHTTPServer(("127.0.0.1", 8000), TrivoraMart).serve_forever()
