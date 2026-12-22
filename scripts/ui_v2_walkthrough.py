"""Browser walkthrough of the v2.0.122126 screens. Needs the API on :8080 and `vite preview` on :4173.
python3 scripts/ui_v2_walkthrough.py <member-username> <out-dir>"""
import asyncio, re, sys, time, uuid
from playwright.async_api import async_playwright

W = "http://127.0.0.1:4173"; LOG = "/tmp/api.log"
MEMBER = sys.argv[1]; OUT = sys.argv[2]
errors, results = [], []


def ok(name, cond):
    results.append((name, bool(cond)))
    print(("  ✓ " if cond else "  ✗ ") + name)


def otp(email):
    for _ in range(40):
        for line in reversed(open(LOG).read().splitlines()):
            m = re.search(r"code for " + re.escape(email) + r": (\d{6})", line)
            if m: return m.group(1)
        time.sleep(0.25)


async def login(page, who):
    await page.goto(W + "/login"); await page.wait_for_selector("#login")
    await page.fill("#login", who); await page.fill("#pw", "Passw0rd!x")
    await page.click("button:has-text('Sign in')"); await page.wait_for_url(W + "/", timeout=15000)
    await page.wait_for_timeout(700)


def watch(page):
    page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" and "favicon" not in m.text else None)
    page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

        # ---------- Laptop ----------
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        await ctx.add_init_script("localStorage.setItem('isteer.splash', new Date().toDateString())")
        page = await ctx.new_page(); watch(page)
        await page.goto(W + "/login"); await page.wait_for_timeout(2200)
        await page.screenshot(path=f"{OUT}/d1-login.png")
        ok("login art panel has the map pins", await page.locator(".auth-art .pin").count() == 3)
        ok("login art has the moving network", await page.locator(".auth-art canvas.net").count() == 1)
        await login(page, "murari")
        ok("search bar on Home", await page.locator(".desktop-topbar .search-pill").count() == 1)
        await page.goto(W + "/people"); await page.wait_for_timeout(500)
        ok("no top search bar on other tabs", await page.locator(".desktop-topbar .search-pill").count() == 0)
        ok("no extra Settings gear in sidebar", await page.locator(".sidebar a[aria-label='Settings']").count() == 0)
        await page.click(".side-toggle"); await page.wait_for_timeout(400)
        ok("sidebar collapses", await page.locator(".sidebar.collapsed").count() == 1)
        await page.screenshot(path=f"{OUT}/d2-sidebar-collapsed.png")
        await page.reload(); await page.wait_for_timeout(800)
        ok("collapsed sidebar is remembered", await page.locator(".sidebar.collapsed").count() == 1)
        await page.click(".side-toggle"); await page.wait_for_timeout(300)
        await page.goto(W + "/u/murari"); await page.wait_for_timeout(900)
        ok("version and credit on own profile", "2.0.122126" in (await page.locator(".app-credit").inner_text()) and "Murari" in (await page.locator(".app-credit").inner_text()))
        await page.screenshot(path=f"{OUT}/d3-profile.png", full_page=True)
        await page.goto(W + "/admin/communities"); await page.wait_for_timeout(900)
        ok("admin communities tab lists communities", await page.locator(".admin-row").count() > 0)
        await page.screenshot(path=f"{OUT}/d4-admin-communities.png")
        await page.goto(W + "/"); await page.wait_for_timeout(500)
        await page.click(".side-genie"); await page.wait_for_selector(".genie-input textarea")
        await page.fill(".genie-input textarea", "schedule a meeting at 3:30 tomorrow about the quarterly demo")
        await page.click("button:has-text('Make a draft')"); await page.wait_for_selector("#gb", timeout=8000)
        ok("genie fills the meeting time", "15:30" in await page.input_value("#ga"))
        ok("genie writes a title", "demo" in (await page.input_value("#gt")).lower())
        await page.screenshot(path=f"{OUT}/d5-genie-draft.png")
        await ctx.close()

        # ---------- Phone ----------
        phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        ctx = await b.new_context(**phone)
        await ctx.add_init_script("localStorage.setItem('isteer.splash', new Date().toDateString())")
        page = await ctx.new_page(); watch(page)
        sx = uuid.uuid4().hex[:5]; email = f"ui.new{sx}@isteer.com"
        await page.goto(W + "/signup"); await page.wait_for_selector("#email")
        await page.fill("#email", email); await page.click("button:has-text('Send verification code')")
        await page.wait_for_selector("input[autocomplete='one-time-code'], .otp input", timeout=10000)
        code = otp(email)
        await page.keyboard.type(code); await page.wait_for_selector("#np", timeout=10000)
        await page.fill("#fn", "Uma Newjoiner"); await page.fill("#un", f"uma{sx}"); await page.fill("#np", "Passw0rd!x")
        ok("password eye on sign-up", await page.locator("button[aria-label='Show password']").count() == 1)
        await page.click("button[aria-label='Show password']")
        ok("eye shows the password", await page.get_attribute("#np", "type") == "text")
        await page.screenshot(path=f"{OUT}/m1-signup-password.png")
        await page.click("button:has-text('Create account')"); await page.wait_for_url(W + "/login", timeout=15000)
        ok("sign-up ends on the login page", page.url.endswith("/login"))
        ok("login is prefilled", await page.input_value("#login") == f"uma{sx}")
        await page.screenshot(path=f"{OUT}/m2-after-signup.png")

        await login(page, MEMBER)
        await page.goto(W + "/stories"); await page.wait_for_timeout(900)
        tiles = page.locator(".story-tile, .story-ring, button:has(.avatar-ring)")
        opened = False
        for sel in [".story-tile", "button.story"]:
            if await page.locator(sel).count():
                await page.locator(sel).first.click(); opened = True; break
        if opened:
            await page.wait_for_selector(".sv", timeout=5000)
            like = page.locator(".sv-like")
            if await like.count():
                await like.click(); await page.wait_for_timeout(400)
                ok("story like turns red", "on" in (await like.get_attribute("class")))
                await page.screenshot(path=f"{OUT}/m3-story-liked.png")
            ok("story blocks text selection", await page.locator(".sv.no-select").count() == 1)
            await page.keyboard.press("Escape")
        else:
            print("  (no story tile to open)")
        await page.goto(W + "/stories/new"); await page.wait_for_timeout(500)
        await ctx.close()
        await b.close()

    print("\nConsole errors:", len(errors))
    for e in errors[:10]: print("   ", e)
    bad = [n for n, c in results if not c]
    print(f"{len(results) - len(bad)} passed, {len(bad)} failed")


asyncio.run(main())
