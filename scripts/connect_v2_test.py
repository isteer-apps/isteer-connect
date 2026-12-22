"""Checks for iSteer Connect v2.0.122126 features.

Run after api_smoke_test.py on the same database (it reuses the admin account it creates):
    python3 scripts/connect_v2_test.py http://localhost:8080 /tmp/api.log
"""
import json, re, sys, time, urllib.request, urllib.error, uuid, datetime

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080"
LOG = sys.argv[2] if len(sys.argv) > 2 else "/tmp/api.log"
passed = 0


def call(method, path, body=None, token=None, expect=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            status, text = r.status, r.read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        status, text = e.code, e.read().decode()
    if expect is not None and status != expect:
        raise AssertionError(f"{method} {path} -> {status} (expected {expect}): {text[:300]}")
    return status, (json.loads(text) if text and text.strip().startswith(("{", "[")) else text)


def check(name, cond):
    global passed
    if not cond:
        raise AssertionError("FAILED: " + name)
    passed += 1
    print("  ✓", name)


def otp_for(email):
    for _ in range(30):
        for line in reversed(open(LOG).read().splitlines()):
            m = re.search(r"code for " + re.escape(email) + r": (\d{6})", line)
            if m:
                return m.group(1)
        time.sleep(0.3)
    raise AssertionError("no OTP for " + email)


def signup(email, username, name):
    call("POST", "/api/auth/signup/start", {"email": email}, expect=204)
    _, v = call("POST", "/api/auth/signup/verify", {"email": email, "code": otp_for(email)}, expect=200)
    _, a = call("POST", "/api/auth/signup/complete", {"signupToken": v["signupToken"], "username": username, "fullName": name,
                                                       "designation": "Engineer", "password": "Passw0rd!x"}, expect=200)
    return a


sx = uuid.uuid4().hex[:5]
_, adm = call("POST", "/api/auth/login", {"login": "murari", "password": "Passw0rd!x"}, expect=200)
A = adm["accessToken"]
owner = signup(f"owner{sx}@isteer.com", f"owner{sx}", "Olivia Owner"); O = owner["accessToken"]
mem = signup(f"mem{sx}@isteer.com", f"mem{sx}", "Manoj Member"); M = mem["accessToken"]
third = signup(f"third{sx}@isteer.com", f"third{sx}", "Tara Third"); T = third["accessToken"]
oid, mid, tid = owner["user"]["id"], mem["user"]["id"], third["user"]["id"]

print("Sign-up session can be ended (app sends people to login)")
call("POST", "/api/auth/logout", {"refreshToken": owner["refreshToken"]}, token=O, expect=204)
s, _ = call("POST", "/api/auth/refresh", {"refreshToken": owner["refreshToken"]})
check("refresh token revoked after sign-up logout", s == 401)
_, again = call("POST", "/api/auth/login", {"login": f"owner{sx}", "password": "Passw0rd!x"}, expect=200)
O = again["accessToken"]

print("Community roles")
_, c = call("POST", "/api/communities", {"name": f"Release Crew {sx}", "description": "Ship it", "color": "#077BB1", "memberIds": []}, token=O, expect=200)
cid = c["id"]; slug = c["slug"]
call("POST", f"/api/admin/communities/{cid}/approve", token=A, expect=204)
call("POST", f"/api/communities/{cid}/join", token=M, expect=200)
_, reqs = call("GET", f"/api/communities/{cid}/requests", token=O, expect=200)
check("owner sees pending join requests", any(r["user"]["id"] == mid for r in reqs))
s, _ = call("GET", f"/api/communities/{cid}/requests", token=T)
check("non-member can't see requests", s == 403)
call("POST", f"/api/communities/{cid}/requests/{mid}/approve", token=O, expect=204)
_, members = call("GET", f"/api/communities/{cid}/members", token=O, expect=200)
check("owner approved a member", any(m["user"]["id"] == mid for m in members))
check("members carry joinedAt", all("joinedAt" in m for m in members))
_, d = call("GET", f"/api/communities/by-slug/{slug}", token=O, expect=200)
check("detail says owner can manage", d["canManage"] is True)
check("new joiners listed", any(n["user"]["id"] == mid for n in d["newMembers"]))
s, _ = call("PATCH", f"/api/communities/{cid}/members/{oid}", {"role": "MEMBER"}, token=M)
check("plain member can't change roles", s == 403)
_, lst = call("PATCH", f"/api/communities/{cid}/members/{mid}", {"role": "MODERATOR"}, token=O, expect=200)
check("owner makes someone admin", any(m["user"]["id"] == mid and m["role"] == "MODERATOR" for m in lst))
_, d2 = call("GET", f"/api/communities/by-slug/{slug}", token=M, expect=200)
check("new admin can manage", d2["canManage"] is True)
call("POST", f"/api/communities/{cid}/join", token=T, expect=200)
call("POST", f"/api/communities/{cid}/requests/{tid}/approve", token=M, expect=204)
check("community admin approves a join request", any(m["user"]["id"] == tid for m in call("GET", f"/api/communities/{cid}/members", token=M, expect=200)[1]))
s, _ = call("DELETE", f"/api/communities/{cid}/members/{oid}", token=M)
check("admin can't remove the owner", s == 403)
call("DELETE", f"/api/communities/{cid}/members/{tid}", token=M, expect=204)
s, _ = call("GET", f"/api/communities/{cid}/posts", token=T)
check("removed member loses access", s == 403)
s, _ = call("POST", f"/api/communities/{cid}/leave", token=O)
check("owner can't leave without handing over", s == 400)
_, lst = call("PATCH", f"/api/communities/{cid}/members/{mid}", {"role": "OWNER"}, token=O, expect=200)
roles = {m["user"]["id"]: m["role"] for m in lst}
check("ownership handed over", roles[mid] == "OWNER" and roles[oid] == "MODERATOR")
call("POST", f"/api/communities/{cid}/leave", token=O, expect=204)
s, _ = call("GET", f"/api/communities/{cid}/posts", token=O)
check("person who left loses access", s == 403)
s, _ = call("POST", "/api/communities/1/leave", token=M)
check("nobody can leave iSteer Global", s in (400, 404))

print("Hide and delete (iSteer admins)")
s, _ = call("PATCH", f"/api/admin/communities/{cid}", {"hidden": True}, token=M)
check("non-admin can't hide", s == 403)
call("PATCH", f"/api/admin/communities/{cid}", {"hidden": True}, token=A, expect=204)
_, mine = call("GET", "/api/communities?mine=true", token=M, expect=200)
check("hidden community gone from member's list", all(x["id"] != cid for x in mine))
s, _ = call("GET", f"/api/communities/{cid}/posts", token=M)
check("hidden community blocks members", s == 403)
_, allc = call("GET", "/api/admin/communities/all", token=A, expect=200)
check("admin still sees hidden community", any(x["id"] == cid and x["hidden"] for x in allc))
call("PATCH", f"/api/admin/communities/{cid}", {"hidden": False}, token=A, expect=204)
call("GET", f"/api/communities/{cid}/posts", token=M, expect=200)
check("unhide restores access", True)
_, glob = call("GET", "/api/communities/by-slug/global", token=A, expect=200)
s, _ = call("DELETE", f"/api/admin/communities/{glob['id']}", token=A)
check("iSteer Global can't be deleted", s == 400)
call("POST", f"/api/communities/{cid}/posts", {"kind": "TEXT", "body": "hello", "media": []}, token=M, expect=200)
call("DELETE", f"/api/admin/communities/{cid}", token=A, expect=204)
s, _ = call("GET", f"/api/communities/by-slug/{slug}", token=A)
check("deleted community is gone", s == 404)

print("Story likes")
_, st = call("POST", "/api/stories", {"mediaType": "TEXT", "text": "v2 test", "bgColor": "#077BB1"}, token=O, expect=200)
s, _ = call("POST", f"/api/stories/{st['id']}/like", token=O)
check("can't like your own story", s == 400)
call("POST", f"/api/stories/{st['id']}/like", token=M, expect=200)
call("POST", f"/api/stories/{st['id']}/like", token=M, expect=200)
_, feed = call("GET", "/api/stories", token=M, expect=200)
mine_story = next(x for g in feed["groups"] for x in g["stories"] if x["id"] == st["id"])
check("story shows liked for the liker", mine_story["liked"] is True)
_, viewers = call("GET", f"/api/stories/{st['id']}/viewers", token=O, expect=200)
check("owner sees who liked", any(v["user"]["id"] == mid and v["liked"] for v in viewers))
_, convo = call("GET", f"/api/dm/mem{sx}", token=O, expect=200)
msgs = convo["messages"] if isinstance(convo, dict) and "messages" in convo else convo
hearts = [m for m in (msgs or []) if "Liked your story" in (m.get("body") or "")]
check("owner told once about the like (no repeat)", len(hearts) == 1)
call("DELETE", f"/api/stories/{st['id']}/like", token=M, expect=200)
_, feed = call("GET", "/api/stories", token=M, expect=200)
check("unlike works", not next(x for g in feed["groups"] for x in g["stories"] if x["id"] == st["id"])["liked"])

print("Contact admin")
_, admins = call("GET", "/api/users/admins", token=M, expect=200)
check("admins list has the iSteer admin", any(a["username"] == "murari" for a in admins))

print("Notifications hide 24h after read")
_, n = call("GET", "/api/notifications", token=M, expect=200)
items = n if isinstance(n, list) else n.get("items", [])
check("member has notifications", len(items) > 0)
s, _ = call("POST", "/api/notifications/read-all", token=M)
_, n2 = call("GET", "/api/notifications", token=M, expect=200)
items2 = n2 if isinstance(n2, list) else n2.get("items", [])
check("just-read notifications still shown", len(items2) == len(items))

print("Genie")
_, g = call("POST", "/api/genie/understand", {"text": "schedule a meeting at 3:30 tomorrow about the demo"}, token=M, expect=200)
check("genie understands a meeting", g["draft"]["intent"] == "EVENT" and g["draft"]["time"].startswith("15:30"))
check("genie lists postable communities", isinstance(g["communities"], list))
s, _ = call("POST", "/api/genie/understand", {"text": ""}, token=M)
check("empty request rejected", s == 400)
s, _ = call("POST", "/api/genie/understand", {"text": "hi"})
check("genie needs sign-in", s == 401)

print(f"\nAll {passed} v2 checks passed.")
