import asyncio, re, time, sys
from playwright.async_api import async_playwright
W = "http://127.0.0.1:4173"; OUT = "/home/claude/isteer-app/screens"; LOG = "/tmp/api.log"
errors = []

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

async def shot(page, name, wait=900):
    await page.wait_for_timeout(wait); await page.screenshot(path=f"{OUT}/{name}.png"); print("shot", name)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                     user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36")
        ctx = await b.new_context(**phone)
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))

        # Splash: first open of the day
        await page.goto(W + "/"); await page.wait_for_timeout(1250); await page.screenshot(path=f"{OUT}/p00-splash.png"); print("shot splash")
        await page.wait_for_timeout(1400)
        assert await page.locator(".splash").count() == 0, "splash should be gone after 2s"
        await shot(page, "p01-login", 300)
        await page.reload(); await page.wait_for_timeout(600)
        assert await page.locator(".splash").count() == 0, "splash must not show twice in a day"
        print("splash once-per-day: ok")

        # Sign-up through the UI
        email = f"arjun.rao{int(time.time())%10000}@isteer.com"
        await page.goto(W + "/signup"); await page.fill("#email", email); await shot(page, "p02-signup-email", 300)
        await page.click("button:has-text('Send verification code')"); await page.wait_for_selector("input[aria-label='Digit 1']")
        code = otp(email)
        await page.keyboard.type(code[:5], delay=60)
        await shot(page, "p03-signup-otp", 200)
        await page.keyboard.type(code[5]); await page.wait_for_selector("#un", timeout=10000)
        await page.fill("#fn", "Arjun Rao"); await page.fill("#dg", "Software Engineer"); await page.fill("#np", "Welcome123")
        await shot(page, "p04-signup-profile", 300)
        await page.click("button:has-text('Create account')"); await page.wait_for_url(W + "/", timeout=15000)
        print("UI signup: ok")
        await ctx.close()

        # Main screens as Murari
        ctx = await b.new_context(**phone); page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        await page.add_init_script("localStorage.setItem('isteer.splash.lastShown', new Date().toLocaleDateString('en-CA')); localStorage.setItem('isteer.banner.dismissed', new Date().toLocaleDateString('en-CA'))")
        await login(page, "murari")
        await shot(page, "p10-home", 1500)
        await page.evaluate("window.scrollTo(0, 900)"); await shot(page, "p11-home-feed", 600); await page.evaluate("window.scrollTo(0,0)")
        await page.goto(W + "/communities"); await shot(page, "p12-communities")
        await page.goto(W + "/c/cricket"); await shot(page, "p13-community-posts", 1500)
        await page.goto(W + "/c/cricket/messages"); await shot(page, "p14-community-messages", 1500)
        await page.goto(W + "/c/cultural"); await page.wait_for_timeout(1200)
        await page.evaluate("window.scrollTo(0, 260)"); await shot(page, "p15-cultural-photos", 600)
        posts = await page.evaluate("fetch('/api/communities/by-slug/cricket',{headers:{}}).then(r=>r.status)")
        await page.goto(W + "/c/cricket"); await page.wait_for_timeout(1200)
        await page.locator("button:has-text('Reply ·')").first.click(); await page.wait_for_url(re.compile(".*/thread/.*")); await shot(page, "p16-thread", 1200)
        await page.goto(W + "/c/cricket"); await page.wait_for_timeout(1200)
        await page.locator("button[aria-label='React']").nth(1).click(); await shot(page, "p17-reaction-tray", 400)
        await page.goto(W + "/stories"); await shot(page, "p18-stories", 1500)
        await page.locator(".story-tile").first.click(); await page.wait_for_timeout(1800); await page.screenshot(path=f"{OUT}/p19-story-viewer.png"); print("shot viewer")
        await page.keyboard.press("Escape")
        await page.goto(W + "/stories/new"); await shot(page, "p20-story-create", 600)
        await page.click("button:has-text('Text')"); await page.keyboard.type("Ready for the weekend match!"); await shot(page, "p21-story-text", 300)
        await page.click("button:has-text('Share')"); await page.wait_for_url(W + "/stories"); print("story create: ok")
        await page.goto(W + "/u/murari"); await shot(page, "p22-profile-me", 1500)
        await page.evaluate("window.scrollTo(0, 700)"); await shot(page, "p23-profile-achievements", 600)
        await page.goto(W + "/u/karthik.s"); await shot(page, "p24-profile-founder", 1500)
        await page.goto(W + "/u/priya.nair"); await shot(page, "p25-profile-silver", 1500)
        await page.goto(W + "/compose?c=cricket"); await shot(page, "p26-compose", 1000)
        await page.locator("button:has-text('Poster')").click(); await page.fill("#pt", "Nets every Wednesday")
        await page.fill("#pb", "Starting next week: nets every Wednesday at 6:30 on the terrace. All levels welcome!")
        await page.locator("input[type=file][accept='image/*']").set_input_files("/home/claude/isteer-app/scripts/demo/story-nets.jpg")
        await page.wait_for_timeout(2500); await shot(page, "p27-compose-filled", 300)
        await page.locator("header button:has-text('Post')").click(); await page.wait_for_url(W + "/c/cricket", timeout=15000); print("post with photo via UI: ok")
        await shot(page, "p28-after-post", 1500)
        await page.goto(W + "/notifications"); await shot(page, "p29-notifications", 1200)
        await page.goto(W + "/c/global"); await shot(page, "p30-global", 1200)
        await page.goto(W + "/c/cricket/messages"); await page.wait_for_timeout(1200)
        await page.fill("#chatbox", "Live from the browser test 👋"); await page.click("button[aria-label='Send']"); await shot(page, "p31-chat-sent", 1200)
        await page.goto(W + "/communities/new"); await shot(page, "p32-create-community", 900)
        await page.goto(W + "/admin/approvals"); await shot(page, "p33-admin-phone", 1200)
        await ctx.close()

        # Laptop
        lap = dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
        ctx = await b.new_context(**lap); page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        await page.goto(W + "/"); await page.wait_for_timeout(1200); await page.screenshot(path=f"{OUT}/l00-splash.png"); await page.wait_for_timeout(1500)
        await shot(page, "l01-login", 300)
        await page.add_init_script("localStorage.setItem('isteer.banner.dismissed', new Date().toLocaleDateString('en-CA'))")
        await login(page, "murari")
        await shot(page, "l10-home", 1800)
        await page.goto(W + "/c/cricket"); await shot(page, "l11-community", 1600)
        await page.goto(W + "/c/cricket/messages"); await shot(page, "l12-messages", 1500)
        await page.goto(W + "/c/cultural"); await shot(page, "l13-cultural", 1500)
        await page.goto(W + "/stories"); await shot(page, "l14-stories", 1500)
        await page.goto(W + "/u/karthik.s"); await shot(page, "l15-profile", 1500)
        await page.goto(W + "/admin/overview"); await shot(page, "l16-admin-overview", 1200)
        await page.goto(W + "/admin/approvals"); await shot(page, "l17-admin-approvals", 1200)
        await page.locator("button:has-text('Approve')").first.click(); await page.wait_for_timeout(800); print("approve via UI: ok")
        await page.goto(W + "/admin/employees"); await shot(page, "l18-admin-employees", 1400)
        await page.goto(W + "/admin/announcements"); await shot(page, "l19-admin-announcements", 1200)
        await page.goto(W + "/compose?c=global"); await shot(page, "l20-compose-global", 1200)
        await ctx.close(); await b.close()
    print("\nConsole errors:", len(errors))
    for e in errors[:30]: print(" ", e)

asyncio.run(main())
