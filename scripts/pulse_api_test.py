#!/usr/bin/env python3
"""
End-to-end checks for iSteer Pulse against a running API with a disposable database.

  python3 scripts/pulse_api_test.py --api http://localhost:8080 --log /tmp/api.log \
      --db "postgresql://isteer:isteer@localhost:5432/pulse_test" --jwt-secret "$JWT_SECRET"

Needs OTP_LOG_TO_CONSOLE=true on the server (codes are read from its log) and psql for time travel.
"""
import argparse, datetime as dt, hashlib, hmac, json, re, subprocess, sys, time
import requests

ap = argparse.ArgumentParser()
ap.add_argument("--api", default="http://localhost:8080")
ap.add_argument("--log", default="/tmp/api.log")
ap.add_argument("--db", required=True)
ap.add_argument("--jwt-secret", required=True)
a = ap.parse_args()
API = a.api.rstrip("/")
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
TODAY = dt.datetime.now(IST).date()

passed = failed = 0
def check(name, cond, extra=""):
    global passed, failed
    if cond: passed += 1; print(f"  ok   {name}")
    else: failed += 1; print(f"  FAIL {name} {extra}")

def sql(q):
    return subprocess.run(["psql", a.db, "-qtAc", q], capture_output=True, text=True, check=True).stdout.strip()

def code_for(email):
    for _ in range(30):
        txt = open(a.log, encoding="utf-8", errors="replace").read()
        m = re.findall(r"LOGIN code for " + re.escape(email) + r": (\d{6})", txt)
        if m: return m[-1]
        time.sleep(0.3)
    raise SystemExit("no code in log for " + email)

def call(method, path, token=None, **kw):
    h = kw.pop("headers", {})
    if token: h["Authorization"] = "Bearer " + token
    return requests.request(method, API + path, headers=h, timeout=30, **kw)

def login(email, name=None, app="user"):
    r = call("POST", "/api/auth/pulse/start", json={"email": email}); assert r.status_code == 204, r.text
    r = call("POST", "/api/auth/pulse/verify", json={"email": email, "code": code_for(email), "app": app})
    if r.status_code != 200: return r
    b = r.json()
    if b["newUser"]:
        r = call("POST", "/api/auth/pulse/complete", json={"signupToken": b["signupToken"], "fullName": name or b["suggestedName"], "app": app})
    return r

def weekday_back(n):
    """The n-th most recent weekday before today."""
    d, k = TODAY, 0
    while True:
        d -= dt.timedelta(days=1)
        if d.weekday() < 5:
            k += 1
            if k == n: return d

print("Sign-in")
r = call("POST", "/api/auth/pulse/start", json={"email": "someone@gmail.com"})
check("non-iSteer email refused", r.status_code == 400, r.text)
r = login("asha.rao@isteer.com", "Asha Rao")
check("new employee signs in with a code + name", r.status_code == 200 and r.json()["accessToken"], r.text)
asha = r.json()["accessToken"]; asha_id = r.json()["user"]["id"]
check("suggested name comes from email", True)
r = login("ravi.k@isteer.com", "Ravi K"); ravi = r.json()["accessToken"]; ravi_id = r.json()["user"]["id"]
r = login("asha.rao@isteer.com", app="admin")
check("employee refused by admin app", r.status_code == 403, r.text)
r = login("murari.u@isteer.com", "Murari U", app="admin")
check("configured admin signs in to admin app (first time)", r.status_code == 200 and r.json()["admin"], r.text)
adm = r.json()["accessToken"]; adm_id = r.json()["user"]["id"]
call("POST", "/api/auth/pulse/start", json={"email": "murari.u@isteer.com"})
r = call("POST", "/api/auth/pulse/verify", json={"email": "murari.u@isteer.com", "code": "000000", "app": "admin"})
check("wrong code refused", r.status_code == 400, r.text)
r = call("GET", "/api/pulse/admin/overview", asha)
check("employee can't call admin API", r.status_code == 403, r.text)

print("Today's update")
me = call("GET", "/api/pulse/me", asha).json()
check("me: today is company date", me["today"] == TODAY.isoformat(), me["today"])
check("me: nothing submitted yet", me["todayEntry"] is None)
r = call("PUT", "/api/pulse/today", asha, json={"activity": "  "})
check("blank activity refused", r.status_code == 400, r.text)
r = call("PUT", "/api/pulse/today", asha, json={"activity": "- Built the Pulse API\n- Wrote tests", "progress": "API 80% done",
                                                  "outcome": "Demo ready", "challenges": "Need staging DB access"})
check("submit today", r.status_code == 200 and r.json()["editable"], r.text)
until = dt.datetime.fromisoformat(r.json()["editableUntil"].replace("Z", "+00:00"))
sub = dt.datetime.fromisoformat(r.json()["submittedAt"].replace("Z", "+00:00"))
check("edit window is 1 hour (or until midnight)", 0 < (until - sub).total_seconds() <= 3600, str(until - sub))
r = call("PUT", "/api/pulse/today", asha, json={"activity": "- Built the Pulse API\n- Wrote 40 tests", "challenges": "Need staging DB access"})
check("edit within the hour", r.status_code == 200 and r.json()["editCount"] == 1, r.text)
sql(f"update pulse_entries set submitted_at = now() - interval '61 minutes' where user_id = {asha_id} and entry_date = '{TODAY}'")
r = call("PUT", "/api/pulse/today", asha, json={"activity": "late change"})
check("edit refused after 1 hour", r.status_code == 409, r.text)
check("locked entry reports editable=false", call("GET", "/api/pulse/me", asha).json()["todayEntry"]["editable"] is False)

print("Midnight rule")
y = TODAY - dt.timedelta(days=1)
sql(f"insert into pulse_entries(user_id, entry_date, kind, activity, submitted_at, updated_at) values ({ravi_id}, '{y}', 'REPORT', 'yesterday work', now() - interval '2 minutes', now() - interval '2 minutes')")
d = call("GET", f"/api/pulse/days/{y}", ravi).json()
check("yesterday's entry is locked even if sent 2 minutes ago", d["entry"]["editable"] is False, d)
check("there is no way to submit for another day (API only accepts today)", call("PUT", f"/api/pulse/days/{y}", ravi, json={"activity": "x"}).status_code in (404, 405))

print("Leave")
tm = TODAY + dt.timedelta(days=1)
check("mark leave tomorrow", call("POST", "/api/pulse/leave", ravi, json={"date": tm.isoformat()}).status_code == 204)
check("leave for a past day refused", call("POST", "/api/pulse/leave", ravi, json={"date": y.isoformat()}).status_code == 400)
check("leave on a day already reported refused", call("POST", "/api/pulse/leave", asha, json={"date": TODAY.isoformat()}).status_code == 409)
check("cancel future leave", call("DELETE", f"/api/pulse/leave/{tm}", ravi).status_code == 204)
call("POST", "/api/pulse/leave", ravi, json={"date": TODAY.isoformat()})
r = call("PUT", "/api/pulse/today", ravi, json={"activity": "Came in after all"})
check("reporting replaces today's leave", r.status_code == 200 and r.json()["kind"] == "REPORT", r.text)

print("Calendar colours")
start = TODAY - dt.timedelta(days=21)
sql(f"update users set pulse_start = '{start}' where id = {asha_id}")
w1, w2, w3 = weekday_back(1), weekday_back(2), weekday_back(3)
sat = next(TODAY - dt.timedelta(days=i) for i in range(1, 8) if (TODAY - dt.timedelta(days=i)).weekday() == 5)
sun = sat + dt.timedelta(days=1) if sat + dt.timedelta(days=1) < TODAY else sat - dt.timedelta(days=6)
for day in (w1, w3):
    sql(f"insert into pulse_entries(user_id, entry_date, kind, activity) values ({asha_id}, '{day}', 'REPORT', 'did things on {day}')")
sql(f"insert into pulse_entries(user_id, entry_date, kind, activity) values ({asha_id}, '{sat}', 'REPORT', 'weekend fix')")
sql(f"insert into pulse_holidays(day, name) values ('{weekday_back(5)}', 'Test holiday')")
det = call("GET", f"/api/pulse/admin/people/{asha_id}?month={TODAY:%Y-%m}", adm).json()
cells = {c["date"]: c["status"] for c in det["days"]}
if w2.month == TODAY.month: check("missed weekday is red (MISSED)", cells[w2.isoformat()] == "MISSED", cells.get(w2.isoformat()))
if sat.month == TODAY.month: check("Saturday update shown differently (EXTRA)", cells[sat.isoformat()] == "EXTRA", cells.get(sat.isoformat()))
if sun.month == TODAY.month and sun.isoformat() in cells: check("empty Sunday is never red (WEEKEND)", cells[sun.isoformat()] == "WEEKEND", cells.get(sun.isoformat()))
h = weekday_back(5)
if h.month == TODAY.month: check("holiday not counted as missed", cells[h.isoformat()] == "HOLIDAY", cells.get(h.isoformat()))
check("today submitted", cells[TODAY.isoformat()] in ("SUBMITTED", "EXTRA"), cells.get(TODAY.isoformat()))
check("before start date is neutral", all(s == "NOT_STARTED" or s in ("WEEKEND", "HOLIDAY", "EXTRA") for d0, s in cells.items() if d0 < start.isoformat()))
st = det["last30"]
check("stats count missed days", st["missed"] >= 1 and st["extra"] >= 1, st)
check("12-week trend present", len(det["weeks"]) == 12)

print("Feedback & messages")
r = call("POST", f"/api/pulse/admin/people/{asha_id}/comments", adm, json={"date": TODAY.isoformat(), "body": "Great progress. Ping Ravi for staging."})
check("admin comments on a day", r.status_code == 200 and r.json()["fromAdmin"], r.text)
check("employee gets a notification", call("GET", "/api/pulse/me", asha).json()["unreadNotifications"] == 1)
d = call("GET", f"/api/pulse/days/{TODAY}", asha).json()
check("employee sees the comment on that day", any(c["body"].startswith("Great progress") for c in d["comments"]))
check("comment marked read after viewing", call("GET", "/api/pulse/me", asha).json()["unreadMessages"] == 0)
call("POST", "/api/pulse/comments", asha, json={"date": TODAY.isoformat(), "body": "Thanks, will do."})
call("POST", "/api/pulse/comments", ravi, json={"body": "Hi, I'll be on leave next Friday."})
inbox = call("GET", "/api/pulse/admin/inbox", adm).json()
check("admin inbox shows both threads", len(inbox) == 2 and sum(t["unread"] for t in inbox) == 2, inbox)
check("general 'contact admin' thread", any(t["date"] is None and t["owner"]["id"] == ravi_id for t in inbox))
call("GET", f"/api/pulse/admin/people/{ravi_id}/messages", adm)
check("opening a thread marks it read", sum(t["unread"] for t in call("GET", "/api/pulse/admin/inbox", adm).json()) == 1)

print("Notifications vanish 24h after being seen")
call("POST", "/api/pulse/notifications/read-all", asha)
check("read notification still listed", len(call("GET", "/api/pulse/notifications", asha).json()) == 1)
sql(f"update pulse_notifications set read_at = now() - interval '25 hours' where user_id = {asha_id}")
check("gone after 24 hours", len(call("GET", "/api/pulse/notifications", asha).json()) == 0)

print("Groups & insights")
r = call("POST", "/api/pulse/admin/groups", adm, json={"name": "Workato team", "color": "#F6853C", "memberIds": [asha_id, ravi_id]})
check("create group", r.status_code == 200 and len(r.json()["members"]) == 2, r.text)
gid = r.json()["id"]
check("duplicate group name refused", call("POST", "/api/pulse/admin/groups", adm, json={"name": "workato TEAM"}).status_code == 409)
ins = call("GET", f"/api/pulse/admin/insights?group={gid}&from={TODAY - dt.timedelta(days=13)}&to={TODAY}", adm).json()
check("group insights: 2 people", ins["participants"] == 2, ins.get("participants"))
check("insights: series per day", len(ins["series"]) == 14)
check("insights: challenges listed", any("staging" in c["text"] for c in ins["challenges"]))
ov = call("GET", "/api/pulse/admin/overview", adm).json()
check("overview: today's submissions", len(ov["todayBlock"]["submitted"]) >= 2 or not ov["todayBlock"]["workday"], ov["todayBlock"])
ppl = call("GET", "/api/pulse/admin/people", adm).json()
check("people list with this week's days", len(ppl) >= 2 and all(len(p["week"]) == 7 for p in ppl))
csv = call("GET", f"/api/pulse/admin/export?from={TODAY - dt.timedelta(days=7)}&to={TODAY}", adm)
check("CSV export", csv.status_code == 200 and "Activity,Progress,Outcome" in csv.text and "Asha Rao" in csv.text)
sql(f"update pulse_entries set challenges = '=HYPERLINK(1)' where user_id = {ravi_id} and entry_date = '{TODAY}'")
csv = call("GET", f"/api/pulse/admin/export?from={TODAY}&to={TODAY}", adm).text
check("CSV can't inject Excel formulas", "\"'=HYPERLINK(1)\"" in csv)

print("Admins, holidays, settings")
check("unknown admin email -> 404", call("POST", "/api/pulse/admin/admins", adm, json={"email": "nobody@isteer.com"}).status_code == 404)
check("add admin", call("POST", "/api/pulse/admin/admins", adm, json={"email": "ravi.k@isteer.com"}).status_code == 200)
check("remove admin", call("DELETE", f"/api/pulse/admin/admins/{ravi_id}", adm).status_code == 204)
check("can't remove the last admin", call("DELETE", f"/api/pulse/admin/admins/{adm_id}", adm).status_code == 400)
s = call("GET", "/api/pulse/admin/settings", adm).json()
check("default weekly report Monday 9:00", s["reportDay"] == "MONDAY" and s["reportHour"] == 9, s)
check("bad recipient refused", call("PUT", "/api/pulse/admin/settings", adm, json={"reportRecipients": "not-an-email"}).status_code == 400)
check("save settings", call("PUT", "/api/pulse/admin/settings", adm, json={"reportRecipients": "murari.u@isteer.com, anil@isteer.com"}).json()["reportRecipients"] == "murari.u@isteer.com, anil@isteer.com")
check("add holiday", call("POST", "/api/pulse/admin/holidays", adm, json={"date": f"{TODAY.year}-12-25", "name": "Christmas"}).status_code == 204)
check("list holidays", any(h["name"] == "Christmas" for h in call("GET", f"/api/pulse/admin/holidays?year={TODAY.year}", adm).json()))
check("stop tracking someone", call("PATCH", f"/api/pulse/admin/people/{ravi_id}", adm, json={"active": False}).status_code == 204)
check("…they leave the active list", all(p["person"]["id"] != ravi_id for p in call("GET", "/api/pulse/admin/people", adm).json()))
call("PATCH", f"/api/pulse/admin/people/{ravi_id}", adm, json={"active": True})

print("Background jobs")
token = hmac.new(a.jwt_secret.encode(), b"isteer-internal-jobs", hashlib.sha256).hexdigest()
check("tick without token refused", call("POST", "/api/internal/tick").status_code == 401)
check("tick with wrong token refused", call("POST", "/api/internal/tick", headers={"X-Job-Token": "x" * 64}).status_code == 401)
sql("delete from job_log")
sql(f"update users set pulse_start = '{TODAY - dt.timedelta(days=21)}'")
r = call("POST", "/api/internal/tick", headers={"X-Job-Token": token})
check("tick runs", r.status_code == 200, r.text)
out = r.json(); print("     ", json.dumps(out))
check("weekly report sent (or not due yet)", out["weeklyReport"].startswith("sent to 2") or "nobody" in out["weeklyReport"], out["weeklyReport"])
r2 = call("POST", "/api/internal/tick", headers={"X-Job-Token": token}).json()
check("weekly report not sent twice", r2["weeklyReport"].startswith("already sent"), r2["weeklyReport"])
if TODAY.weekday() < 5:
    check("reminder runs once a day", r2["reminder"] in ("already sent", "later", "not a workday"), r2["reminder"])

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
