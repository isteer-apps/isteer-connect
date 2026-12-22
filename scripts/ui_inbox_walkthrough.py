"""Two-person browser test of the Instagram-style inbox. Needs API :8080 and vite preview :4173.
python3 scripts/ui_inbox_walkthrough.py <out-dir>"""
import asyncio, json, re, sys, time, urllib.request, uuid
from playwright.async_api import async_playwright

W = "http://127.0.0.1:4173"; API = "http://localhost:8080"; LOG = "/tmp/api.log"; OUT = sys.argv[1]
errors, results = [], []


def ok(name, cond):
    results.append((name, bool(cond))); print(("  ✓ " if cond else "  ✗ ") + name)


def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None, method=method)
    if body is not None: req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(req) as r:
        t = r.read().decode(); return json.loads(t) if t else None


def otp(email):
    for _ in range(40):
        for line in reversed(open(LOG).read().splitlines()):
            m = re.search(r"code for " + re.escape(email) + r": (\d{6})", line)
            if m: return m.group(1)
        time.sleep(0.25)


def signup(email, username, name):
    call("POST", "/api/auth/signup/start", {"email": email})
    v = call("POST", "/api/auth/signup/verify", {"email": email, "code": otp(email)})
    return call("POST", "/api/auth/signup/complete", {"signupToken": v["signupToken"], "username": username, "fullName": name, "designation": "Engineer", "password": "Passw0rd!x"})


async def login(page, who):
    await page.goto(W + "/login"); await page.wait_for_selector("#login")
    await page.fill("#login", who); await page.fill("#pw", "Passw0rd!x")
    await page.click("button:has-text('Sign in')"); await page.wait_for_url(W + "/", timeout=15000); await page.wait_for_timeout(600)


def watch(page):
    page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" and "WebSocket" not in m.text else None)
    page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))


async def main():
    sx = uuid.uuid4().hex[:5]
    a = signup(f"neha{sx}@isteer.com", f"neha{sx}", "Neha Sharma")
    b = signup(f"ravi{sx}@isteer.com", f"ravi{sx}", "Ravi Kumar")
    adm = call("POST", "/api/auth/login", {"login": "murari", "password": "Passw0rd!x"})
    c = call("POST", "/api/communities", {"name": f"Design Desk {sx}", "description": "", "color": "#A3245F", "memberIds": [b["user"]["id"]]}, a["accessToken"])
    call("POST", f"/api/admin/communities/{c['id']}/approve", None, adm["accessToken"])
    call("POST", f"/api/communities/{c['id']}/messages", {"body": "Standup moved to 11", "media": []}, a["accessToken"])

    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        init = "localStorage.setItem('isteer.splash', new Date().toDateString())"
        ca = await br.new_context(**phone); await ca.add_init_script(init); pa = await ca.new_page(); watch(pa)
        cb = await br.new_context(viewport={"width": 1440, "height": 900}); await cb.add_init_script(init); pb = await cb.new_page(); watch(pb)

        await login(pa, f"neha{sx}")
        ok("home has no side widgets", await pa.locator("text=Upcoming events").count() == 0 and await pa.locator("text=Your communities").count() == 0)
        ok("message icon next to the bell (phone)", await pa.locator(".topbar a.msg-icon").count() == 1)
        await pa.screenshot(path=f"{OUT}/i1-home-phone.png")
        await pa.click(".topbar a.msg-icon"); await pa.wait_for_url("**/messages"); await pa.wait_for_selector(".inbox-tabs")
        ok("inbox has Personal and Communities tabs", await pa.locator(".inbox-tabs button").count() == 2)
        # start a chat with Ravi via New message
        await pa.click("button[aria-label='New message']"); await pa.fill("#up", f"ravi{sx}"); await pa.wait_for_timeout(1200)
        await pa.click(f"button:has-text('Ravi Kumar')"); await pa.wait_for_url(f"**/dm/ravi{sx}")
        await pa.fill("#chatbox", "Hey Ravi, lunch at 1?"); await pa.click("button[aria-label='Send']"); await pa.wait_for_timeout(900)
        ok("my message shows a tick", await pa.locator(".dm-row.me .ticks").count() >= 1)
        ok("time under the message", await pa.locator(".dm-row.me .dm-meta").count() >= 1)
        await pa.screenshot(path=f"{OUT}/i2-chat-sent.png")

        await login(pb, f"ravi{sx}")
        badge = pb.locator(".desktop-topbar a.msg-icon .dot")
        ok("message icon shows unread badge (laptop)", await badge.count() == 1)
        await pb.click(".desktop-topbar a.msg-icon"); await pb.wait_for_url("**/messages"); await pb.wait_for_timeout(700)
        ok("blue dot on unread chat", await pb.locator(".inbox-row.new .blue-dot").count() >= 1)
        await pb.screenshot(path=f"{OUT}/i3-inbox-unread.png")
        await pb.click("button[role='tab']:has-text('Communities')"); await pb.wait_for_timeout(600)
        ok("communities tab lists the community chat", await pb.locator(f".inbox-row:has-text('Design Desk {sx}')").count() == 1)
        ok("community row shows last message", await pb.locator(f".inbox-row:has-text('Standup moved to 11')").count() == 1)
        await pb.screenshot(path=f"{OUT}/i4-inbox-communities.png")
        await pb.click("button[role='tab']:has-text('Personal')"); await pb.wait_for_timeout(300)
        await pb.click(".inbox-row.new"); await pb.wait_for_url(f"**/dm/neha{sx}"); await pb.wait_for_timeout(800)
        await pb.dblclick(".dm-bubble"); await pb.wait_for_timeout(800)
        ok("double-click likes the message", await pb.locator(".dm-heart").count() == 1)
        await pb.fill("#chatbox", "Sure, see you there"); await pb.click("button[aria-label='Send']"); await pb.wait_for_timeout(800)
        await pb.screenshot(path=f"{OUT}/i5-chat-laptop.png")

        await pa.wait_for_timeout(1500)
        live = await pa.locator(".ticks.seen").count() >= 1
        if not live:
            await pa.reload(); await pa.wait_for_timeout(1200)
        ok("sender sees blue ticks after it's read", await pa.locator(".ticks.seen").count() >= 1)
        ok("sender sees the heart", await pa.locator(".dm-heart").count() >= 1)
        ok("sender sees the reply", await pa.locator(".dm-row:not(.me) .dm-text:has-text('see you there')").count() == 1)
        await pa.screenshot(path=f"{OUT}/i6-chat-seen-phone.png")
        print("  (live update without reload:", live, ")")
        await br.close()

    print("\nConsole errors:", len(errors))
    for e in errors[:8]: print("   ", e)
    bad = [n for n, c in results if not c]
    print(f"{len(results) - len(bad)} passed, {len(bad)} failed")


asyncio.run(main())
