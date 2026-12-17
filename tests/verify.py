"""Run from the repository root with python -B tests/verify.py."""
import os
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
sys.path.insert(0, str(ROOT))
import algorithms


def run(*cmd, origin=None):
    env = os.environ.copy()
    env.pop("CIPHERLAB_URL", None)
    if origin:
        env["CIPHERLAB_URL"] = origin
    print("\n>", *cmd, flush=True)
    subprocess.run(cmd, env=env, check=True, timeout=360)


def browsers(origin=None):
    print("\nBrowser /", origin or "file:// offline", flush=True)
    for name in ("browser", "core", "identity", "forensics", "modes"):
        run("node", f"tests/{name}.cjs", origin=origin)


if __name__ == "__main__":
    run(sys.executable, "-B", "build_browser.py", "--check")
    run(sys.executable, "-B", "-m", "unittest", "discover", "-s", "tests", "-v")
    run("node", "tests/digests.cjs")
    browsers()
    try:
        server = algorithms.make_server(8000)
    except OSError:
        server = algorithms.make_server(0)
    with server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            browsers(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
    print("\nPASS", flush=True)
