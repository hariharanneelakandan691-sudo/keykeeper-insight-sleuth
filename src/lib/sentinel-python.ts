export const pythonScript = `import os
import time
import threading
from urllib.parse import urlsplit, urlunsplit
import psutil
import requests

POLL_SECONDS = 2
WEBHOOK_URL = os.environ["SENTINEL_WEBHOOK_URL"]
WEBHOOK_TOKEN = os.environ["SENTINEL_WEBHOOK_TOKEN"]
HEALTH_URL = os.environ["SENTINEL_HEALTH_URL"]
# Only this operator-controlled loopback endpoint can execute recovery.
LOCAL_RECOVERY_URL = os.environ.get("SENTINEL_RECOVER_URL", "http://localhost:8000/recover")
local = urlsplit(LOCAL_RECOVERY_URL)
if local.scheme != "http" or local.hostname not in ("127.0.0.1", "localhost", "::1") or local.username or local.password:
    raise ValueError("Recovery must use an explicit HTTP loopback endpoint")
remote = urlsplit(WEBHOOK_URL)
RECOVERY_URL = urlunsplit((remote.scheme, remote.netloc, "/api/public/recovery", "", ""))
HEADERS = {"Authorization": f"Bearer {WEBHOOK_TOKEN}"}
stop = threading.Event()
delivery_slots = threading.BoundedSemaphore(2)

def send_telemetry(sample):
    try:
        response = requests.post(WEBHOOK_URL, headers=HEADERS, json=sample, timeout=100)
        print("Telemetry HTTP status:", response.status_code)
    except requests.RequestException:
        print("Telemetry delivery failed; retrying next cycle.")
    finally:
        delivery_slots.release()

def wait_cycle(start):
    stop.wait(max(0, POLL_SECONDS - (time.monotonic() - start)))

def telemetry_loop():
    # At most two deliveries: AI may hold one while later samples stay fast.
    while not stop.is_set():
        start = time.monotonic()
        cpu = psutil.cpu_percent(interval=None)
        memory = psutil.virtual_memory().percent
        health_start = time.perf_counter()
        try:
            health = requests.get(HEALTH_URL, timeout=1.5, allow_redirects=False)
            errors = 0 if health.ok else 100
        except requests.RequestException:
            errors = 100
        latency = (time.perf_counter() - health_start) * 1000
        if delivery_slots.acquire(blocking=False):
            sample = {"cpu": cpu, "memory": memory, "latency_ms": latency, "error_rate": errors}
            threading.Thread(target=send_telemetry, args=(sample,), daemon=True).start()
        wait_cycle(start)

def recovery_loop():
    # Independent from telemetry and AI latency. Never replay a local action.
    pending_report = None
    while not stop.is_set():
        start = time.monotonic()
        try:
            if pending_report is not None:
                report = requests.post(RECOVERY_URL, headers=HEADERS, json=pending_report, timeout=1.5)
                if report.ok or report.status_code == 409:
                    pending_report = None
            else:
                command = requests.get(RECOVERY_URL, headers=HEADERS, timeout=1.5)
                command.raise_for_status()
                payload = command.json()
                if payload.get("pending_recovery") is True:
                    success = False
                    try:
                        # Never send the workspace bearer token to the local app.
                        action = requests.get(LOCAL_RECOVERY_URL,
                            timeout=10, allow_redirects=False)
                        success = 200 <= action.status_code < 300
                    except requests.RequestException:
                        print("Local recovery failed or timed out; inspect host before retrying.")
                    pending_report = {"incident_id": payload["incident_id"], "success": success}
        except (requests.RequestException, ValueError, KeyError):
            print("Recovery poll/report failed; no local action will be replayed.")
        wait_cycle(start)

if __name__ == "__main__":
    threads = [threading.Thread(target=telemetry_loop), threading.Thread(target=recovery_loop)]
    for thread in threads:
        thread.start()
    try:
        while not stop.wait(1):
            pass
    except KeyboardInterrupt:
        stop.set()
    for thread in threads:
        thread.join()
`;