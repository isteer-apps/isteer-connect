#!/usr/bin/env python3
"""Clicks through both Pulse apps on phone and laptop sizes and saves screenshots (dev/test only)."""
import argparse, re, time, os
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--user", default="http://localhost:4174")
ap.add_argument("--admin", default="http://localhost:4175")
ap.add_argument("--log", default="/tmp/api.log")
ap.add_argument("--out", default="/home/claude/shots")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
errors = []

def code_for(email, after):
    for _ in range(60):
        txt = open(a.log, errors="replace").read()[after:]
        m = re.findall(r"LOGIN code for " + re.escape(email) + r": (\d{6})", txt)
        if m: return m[-1]
        time.sleep(0.25)
    raise SystemExit("no code for " + email)

def shot(page, name, full=False):
    page.wait_for_timeout(500)
    page.screenshot(path=f"{a.out}/{name}.png", full_page=full)

def login(page, base, email, name=None):
    page.goto(base + "/")
    page.wait_for_selector("#email")
    page.fill("#email", email)
    pos = os.path.getsize(a.log)
    page.click("button:has-text('Continue')")
    page.wait_for_selector("input[aria-label='Digit 1']")
    code = code_for(email, pos)
    page.fill("input[aria-label='Digit 1']", code)  # the boxes accept a full pasted code
    if name:
        page.wait_for_selector("#name")
        page.fill("#name", name)
        page.click("button:has-text('Get started')")

def watch(page, tag):
    page.on("console", lambda m: m.type == "error" and errors.append(f"[{tag}] {m.text}"))
    page.on("pageerror", lambda e: errors.append(f"[{tag}] {e}"))

with sync_playwright() as p:
    b = p.chromium.launch()
    phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    laptop = dict(viewport={"width": 1440, "height": 900})

    # ---- employee, phone: new user signs up and submits ----
    c = b.new_context(**phone); pg = c.new_page(); watch(pg, "user-phone")
    pg.goto(a.user + "/"); pg.wait_for_selector("#email"); shot(pg, "u01-login-phone")
    login(pg, a.user, "neha.joshi@isteer.com")
    pg.wait_for_selector("#name"); shot(pg, "u02-name-phone")
    pg.fill("#name", "Neha Joshi"); pg.click("button:has-text('Get started')")
    pg.wait_for_selector("#activity"); shot(pg, "u03-today-empty-phone")
    pg.click("#activity"); pg.keyboard.type("Set up the Pulse demo"); pg.keyboard.press("Enter"); pg.keyboard.type("Reviewed the APO form with HR")
    pg.click("#progress"); pg.keyboard.type("Demo environment ready")
    pg.click("#outcome"); pg.keyboard.type("Walkthrough recorded for the team")
    pg.click("#challenges"); pg.keyboard.type("Need a shared test account")
    pg.click("body", position={"x": 5, "y": 300})
    shot(pg, "u04-today-filled-phone", full=True)
    pg.click("button:has-text('Submit update')")
    pg.wait_for_selector("text=Today's update is in"); shot(pg, "u05-today-done-phone", full=True)
    pg.click("a.btab:has-text('Calendar')"); pg.wait_for_selector(".cal-grid"); shot(pg, "u06-calendar-phone", full=True)
    pg.click("a.btab:has-text('Profile')"); pg.wait_for_selector("text=Built with"); shot(pg, "u07-profile-phone", full=True)
    pg.click("a.btab:has-text('Messages')"); pg.wait_for_selector("text=Contact admin")
    pg.fill(".composer textarea", "Hi! When is the weekly report sent?"); pg.click("button[aria-label='Send']")
    pg.wait_for_selector(".bubble.me"); shot(pg, "u08-messages-phone")
    c.close()

    # ---- employee, laptop: Asha with history and feedback ----
    c = b.new_context(**laptop); pg = c.new_page(); watch(pg, "user-laptop")
    pg.goto(a.user + "/"); pg.wait_for_selector("#email"); pg.wait_for_timeout(2200); shot(pg, "u10-login-laptop")
    login(pg, a.user, "asha.rao@isteer.com")
    pg.wait_for_selector("text=Today's update is in"); shot(pg, "u11-today-laptop", full=True)
    pg.click("a.toptab:has-text('Calendar')"); pg.wait_for_selector(".cal-grid"); shot(pg, "u12-calendar-laptop", full=True)
    pg.click("a[aria-label='Notifications']"); pg.wait_for_selector("text=Notifications"); shot(pg, "u13-notifications-laptop")
    pg.click(".list-item"); pg.wait_for_selector("text=Feedback"); shot(pg, "u14-day-feedback-laptop", full=True)
    c.close()

    # ---- admin, laptop ----
    c = b.new_context(**laptop); pg = c.new_page(); watch(pg, "admin-laptop")
    pg.goto(a.admin + "/"); pg.wait_for_selector("#email"); pg.wait_for_timeout(2200); shot(pg, "a01-login-laptop")
    login(pg, a.admin, "murari.u@isteer.com")
    pg.wait_for_selector("text=Daily submission rate"); pg.wait_for_timeout(900); shot(pg, "a02-dashboard", full=True)
    pg.click("a.side-link:has-text('People')"); pg.wait_for_selector("table.table"); shot(pg, "a03-people", full=True)
    pg.click("tr.click:has-text('Ravi Kumar')"); pg.wait_for_selector(".big-cal"); pg.wait_for_timeout(900); shot(pg, "a04-person", full=True)
    missed = pg.locator(".cal-day.MISSED").first
    if missed.count(): missed.click(); pg.wait_for_timeout(700); shot(pg, "a05-person-missed-day")
    pg.goto(a.admin + "/people"); pg.click("tr.click:has-text('Asha Rao')"); pg.wait_for_selector(".big-cal"); pg.wait_for_timeout(600)
    pg.locator(".cal-day.EXTRA").first.click() if pg.locator(".cal-day.EXTRA").count() else None
    pg.wait_for_timeout(700); shot(pg, "a06-person-weekend", full=True)
    pg.click("a.side-link:has-text('Insights')"); pg.wait_for_selector("text=What the team worked on"); pg.wait_for_timeout(900); shot(pg, "a07-insights", full=True)
    pg.click("a.side-link:has-text('Groups')"); pg.wait_for_selector(".gcards"); shot(pg, "a08-groups")
    pg.click("button:has-text('New group')"); pg.wait_for_selector("text=People"); pg.wait_for_timeout(500); shot(pg, "a09-group-editor"); pg.keyboard.press("Escape")
    pg.click("a.side-link:has-text('Inbox')"); pg.wait_for_selector(".inbox-item"); pg.click(".inbox-item"); pg.wait_for_timeout(700); shot(pg, "a10-inbox")
    pg.click("a.side-link:has-text('Settings')"); pg.wait_for_selector("text=Weekly report"); shot(pg, "a11-settings", full=True)
    pg.click("button[title='Collapse sidebar']"); pg.click("a.side-link[title='Dashboard']"); pg.wait_for_selector("text=Daily submission rate"); pg.wait_for_timeout(800); shot(pg, "a12-collapsed")
    c.close()

    # ---- admin, phone ----
    c = b.new_context(**phone); pg = c.new_page(); watch(pg, "admin-phone")
    login(pg, a.admin, "murari.u@isteer.com")
    pg.wait_for_selector("text=Daily submission rate"); pg.wait_for_timeout(800); shot(pg, "a20-dashboard-phone", full=True)
    pg.click("button[aria-label='Open menu']"); pg.wait_for_timeout(400); shot(pg, "a21-menu-phone")
    pg.click("a.side-link:has-text('People')"); pg.wait_for_selector(".mcard"); shot(pg, "a22-people-phone", full=True)
    pg.click(".mcard >> nth=1"); pg.wait_for_selector(".big-cal"); pg.wait_for_timeout(800); shot(pg, "a23-person-phone", full=True)
    c.close()
    b.close()

real = [e for e in errors if "401" not in e and "Failed to load resource" not in e]
print("console errors:", len(real))
for e in real[:20]: print("  ", e)
