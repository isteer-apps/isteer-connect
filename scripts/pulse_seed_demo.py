#!/usr/bin/env python3
"""
Fills a DEV/TEST Pulse database with realistic sample data (people, 5 weeks of updates, groups, feedback).
Never run against production.

  python3 scripts/pulse_seed_demo.py --api http://localhost:8080 --log /tmp/api.log --db postgresql://isteer:isteer@localhost:5432/pulse_test
"""
import argparse, datetime as dt, random, re, subprocess, time
import requests

ap = argparse.ArgumentParser()
ap.add_argument("--api", default="http://localhost:8080")
ap.add_argument("--log", default="/tmp/api.log")
ap.add_argument("--db", required=True)
a = ap.parse_args()
random.seed(7)
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
TODAY = dt.datetime.now(IST).date()

def sql(q):
    subprocess.run(["psql", a.db, "-qtAc", q], check=True, capture_output=True, text=True)

def code_for(email):
    for _ in range(40):
        m = re.findall(r"LOGIN code for " + re.escape(email) + r": (\d{6})", open(a.log, errors="replace").read())
        if m: return m[-1]
        time.sleep(0.25)
    raise SystemExit("no code for " + email)

def login(email, name, app="user"):
    requests.post(a.api + "/api/auth/pulse/start", json={"email": email}).raise_for_status()
    r = requests.post(a.api + "/api/auth/pulse/verify", json={"email": email, "code": code_for(email), "app": app}).json()
    if r.get("newUser"):
        r = requests.post(a.api + "/api/auth/pulse/complete", json={"signupToken": r["signupToken"], "fullName": name, "app": app}).json()
    return r

PEOPLE = [  # name, email, reliability (chance of submitting a weekday), weekend worker
    ("Asha Rao", "asha.rao", .96, True), ("Ravi Kumar", "ravi.kumar", .62, False), ("Priya Nair", "priya.nair", .9, False),
    ("Karthik S", "karthik.s", .78, True), ("Meera Iyer", "meera.iyer", 1.0, False), ("Arjun Patel", "arjun.patel", .85, False),
    ("Sneha Reddy", "sneha.reddy", .7, False), ("Vikram Das", "vikram.das", .93, False),
]
ACT = [
    "- Built the {x} integration recipe in Workato\n- Reviewed pull requests for the {y} service",
    "- Client call with {c} about the {x} rollout\n- Updated the solution design document",
    "- Fixed {n} bugs in the {y} API\n- Wrote unit tests for the retry logic",
    "- Mapped fields between Salesforce and {x}\n- Paired with {p} on error handling",
    "- Prepared the sprint demo for {c}\n- Documented the deployment runbook",
    "- Migrated {n} recipes to the new connection\n- Monitored job failures and re-ran them",
    "- Explored agentic AI patterns for {x}\n- Built a small proof of concept",
]
PROG = ["{x} integration is 70% done", "All {n} test cases passing", "Design approved by {c}", "Moved {x} to UAT", "Unblocked the {y} deployment", ""]
OUTC = ["Demo-ready flow for {c}", "Recipe live in production", "Runbook shared with the team", "Nothing tangible yet – mostly research", "{n} tickets closed", ""]
CHAL = ["Need access to the {c} sandbox", "Waiting on API keys from the client", "Staging DB is slow, blocking tests", "", "", "", "", ""]
fill = lambda s: s.format(x=random.choice(["NetSuite", "SAP", "Jira", "HubSpot", "Snowflake"]), y=random.choice(["billing", "orders", "auth", "sync"]),
                          c=random.choice(["Acme", "Globex", "Initech", "Umbrella"]), n=random.randint(2, 9), p=random.choice(["Asha", "Ravi", "Priya"]))
q = lambda s: "NULL" if not s else "'" + s.replace("'", "''") + "'"

ids = {}
for name, local, *_ in PEOPLE:
    ids[local] = login(f"{local}@isteer.com", name)["user"]["id"]
admin = login("murari.u@isteer.com", "Murari U", app="admin")
start = TODAY - dt.timedelta(days=35)
sql(f"update users set pulse_start = '{start}' where id in ({','.join(map(str, ids.values()))})")
hol = next(start + dt.timedelta(days=i) for i in range(10, 20) if (start + dt.timedelta(days=i)).weekday() == 2)
sql(f"insert into pulse_holidays(day, name) values ('{hol}', 'Team offsite') on conflict do nothing")
sql(f"insert into pulse_holidays(day, name) values ('{TODAY.year}-12-25', 'Christmas') on conflict do nothing")

for name, local, rel, weekend in PEOPLE:
    uid = ids[local]
    d = start
    while d <= TODAY:
        wd = d.weekday() < 5
        if d == TODAY and local in ("ravi.kumar", "sneha.reddy", "arjun.patel"):  # still pending today
            d += dt.timedelta(days=1); continue
        if wd and d != hol and random.random() < .04:
            sql(f"insert into pulse_entries(user_id, entry_date, kind) values ({uid}, '{d}', 'LEAVE')")
        elif (wd and d != hol and random.random() < rel) or (not wd and weekend and random.random() < .35):
            at = dt.datetime.combine(d, dt.time(random.randint(16, 22), random.randint(0, 59)), IST)
            if d == TODAY: at = min(at, dt.datetime.now(IST) - dt.timedelta(minutes=random.randint(5, 50)))
            sql("insert into pulse_entries(user_id, entry_date, kind, activity, progress, outcome, challenges, submitted_at, updated_at) "
                f"values ({uid}, '{d}', 'REPORT', {q(fill(random.choice(ACT)))}, {q(fill(random.choice(PROG)))}, {q(fill(random.choice(OUTC)))}, "
                f"{q(fill(random.choice(CHAL)))}, '{at.isoformat()}', '{at.isoformat()}')")
        d += dt.timedelta(days=1)

# future leave
sql(f"insert into pulse_entries(user_id, entry_date, kind) values ({ids['priya.nair']}, '{TODAY + dt.timedelta(days=3)}', 'LEAVE') on conflict do nothing")

H = {"Authorization": "Bearer " + admin["accessToken"]}
def post(path, body): r = requests.post(a.api + path, json=body, headers=H); r.raise_for_status(); return r.json() if r.text else None
post("/api/pulse/admin/groups", {"name": "Workato team", "color": "#F6853C", "description": "Integration engineers",
                                  "memberIds": [ids[k] for k in ("asha.rao", "ravi.kumar", "karthik.s", "arjun.patel")]})
post("/api/pulse/admin/groups", {"name": "Freshers 2026", "color": "#7C3AED", "memberIds": [ids[k] for k in ("priya.nair", "sneha.reddy", "vikram.das")]})
post("/api/pulse/admin/groups", {"name": "Agentic AI", "color": "#16A34A", "memberIds": [ids[k] for k in ("meera.iyer", "asha.rao", "vikram.das")]})
yday = next(TODAY - dt.timedelta(days=i) for i in range(1, 6) if (TODAY - dt.timedelta(days=i)).weekday() < 5)
sql(f"insert into pulse_entries(user_id, entry_date, kind, activity, challenges) values ({ids['asha.rao']}, '{yday}', 'REPORT', '- Finished NetSuite sync\n- Helped Ravi with mapping', 'Need Acme sandbox access') on conflict do nothing")
post(f"/api/pulse/admin/people/{ids['asha.rao']}/comments", {"date": str(yday), "body": "Great progress on the NetSuite sync. I've asked IT for the Acme sandbox."})
user = login("asha.rao@isteer.com", "Asha Rao")
requests.post(a.api + "/api/pulse/comments", json={"date": str(yday), "body": "Thank you! Will finish testing once access comes."},
              headers={"Authorization": "Bearer " + user["accessToken"]}).raise_for_status()
ravi = login("ravi.kumar@isteer.com", "Ravi Kumar")
requests.post(a.api + "/api/pulse/comments", json={"body": "Hi, I couldn't submit on Tuesday because of a network issue at home. Sorry!"},
              headers={"Authorization": "Bearer " + ravi["accessToken"]}).raise_for_status()
print("seeded", len(ids), "people from", start, "to", TODAY)
