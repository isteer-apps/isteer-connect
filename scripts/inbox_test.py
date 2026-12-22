"""Checks for the v2.1 Instagram-style inbox: ticks (sent/delivered/seen), message likes, community chats list.
Run after api_smoke_test.py on the same database:  python3 scripts/inbox_test.py http://localhost:8080 /tmp/api.log"""
import json, re, sys, time, urllib.request, urllib.error, uuid

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080"
LOG = sys.argv[2] if len(sys.argv) > 2 else "/tmp/api.log"
passed = 0


def call(method, path, body=None, token=None, expect=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    if body is not None: req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r: status, text = r.status, r.read().decode()
    except urllib.error.HTTPError as e: status, text = e.code, e.read().decode()
    if expect is not None and status != expect:
        raise AssertionError(f"{method} {path} -> {status} (expected {expect}): {text[:300]}")
    return status, (json.loads(text) if text and text.strip()[:1] in "{[" else text)


def check(name, cond):
    global passed
    if not cond: raise AssertionError("FAILED: " + name)
    passed += 1; print("  ✓", name)


def otp_for(email):
    for _ in range(30):
        for line in reversed(open(LOG).read().splitlines()):
            m = re.search(r"code for " + re.escape(email) + r": (\d{6})", line)
            if m: return m.group(1)
        time.sleep(0.3)
    raise AssertionError("no OTP")


def signup(email, username, name):
    call("POST", "/api/auth/signup/start", {"email": email}, expect=204)
    _, v = call("POST", "/api/auth/signup/verify", {"email": email, "code": otp_for(email)}, expect=200)
    _, a = call("POST", "/api/auth/signup/complete", {"signupToken": v["signupToken"], "username": username, "fullName": name,
                                                       "designation": "Engineer", "password": "Passw0rd!x"}, expect=200)
    return a


sx = uuid.uuid4().hex[:5]
a = signup(f"asha{sx}@isteer.com", f"asha{sx}", "Asha Rao"); A = a["accessToken"]
b = signup(f"bala{sx}@isteer.com", f"bala{sx}", "Bala K"); B = b["accessToken"]
_, adm = call("POST", "/api/auth/login", {"login": "murari", "password": "Passw0rd!x"}, expect=200); ADM = adm["accessToken"]

print("Ticks")
_, m1 = call("POST", f"/api/dm/bala{sx}", {"body": "hi Bala", "media": []}, token=A, expect=200)
check("new message is only 'sent'", m1["deliveredAt"] is None and m1["readAt"] is None and m1["likedBy"] == [])
_, u = call("GET", "/api/notifications/unread", token=B, expect=200)
check("unread has dms and chats counts", u["dms"] == 1 and "chats" in u)
_, conv = call("GET", "/api/dm", token=A, expect=200)
last = next(c for c in conv if c["user"]["username"] == f"bala{sx}")["lastMessage"]
check("opening the app marks it delivered (✓✓)", last["deliveredAt"] is not None and last["readAt"] is None)
_, lst = call("GET", "/api/dm", token=B, expect=200)
check("receiver's list shows 1 unread (blue dot)", next(c for c in lst if c["user"]["username"] == f"asha{sx}")["unread"] == 1)
call("GET", f"/api/dm/asha{sx}", token=B, expect=200)
_, conv = call("GET", "/api/dm", token=A, expect=200)
last = next(c for c in conv if c["user"]["username"] == f"bala{sx}")["lastMessage"]
check("opening the chat marks it seen (blue ✓✓)", last["readAt"] is not None)
_, lst = call("GET", "/api/dm", token=B, expect=200)
check("blue dot gone after reading", next(c for c in lst if c["user"]["username"] == f"asha{sx}")["unread"] == 0)
_, m2 = call("POST", f"/api/dm/bala{sx}", {"body": "you there?", "media": []}, token=A, expect=200)
call("POST", f"/api/dm/asha{sx}/read", token=B, expect=204)
_, d = call("GET", f"/api/dm/bala{sx}", token=A, expect=200)
check("read endpoint marks a live message seen", next(x for x in d["messages"] if x["id"] == m2["id"])["readAt"] is not None)

print("Likes")
_, l = call("POST", f"/api/dm/messages/{m1['id']}/like", token=B, expect=200)
check("receiver can like a message", l["likedBy"] == [b["user"]["id"]])
call("POST", f"/api/dm/messages/{m1['id']}/like", token=B, expect=200)
_, l = call("POST", f"/api/dm/messages/{m1['id']}/like", token=A, expect=200)
check("both people can like, no double likes", sorted(l["likedBy"]) == sorted([a["user"]["id"], b["user"]["id"]]))
_, d = call("GET", f"/api/dm/bala{sx}", token=A, expect=200)
check("likes come back in the chat", len(next(x for x in d["messages"] if x["id"] == m1["id"])["likedBy"]) == 2)
_, l = call("DELETE", f"/api/dm/messages/{m1['id']}/like", token=B, expect=200)
check("unlike works", l["likedBy"] == [a["user"]["id"]])
s, _ = call("POST", f"/api/dm/messages/{m1['id']}/like", token=ADM)
check("outsider can't like someone else's chat", s == 404)

print("Community chats tab")
_, c = call("POST", "/api/communities", {"name": f"Chat Club {sx}", "description": "", "color": "#077BB1", "memberIds": [b["user"]["id"]]}, token=A, expect=200)
call("POST", f"/api/admin/communities/{c['id']}/approve", token=ADM, expect=204)
_, chats = call("GET", "/api/inbox/communities", token=B, expect=200)
row = next(x for x in chats if x["community"]["id"] == c["id"])
check("new community listed with no messages", row["lastMessage"] is None and row["unread"] == 0)
call("POST", f"/api/communities/{c['id']}/messages", {"body": "Welcome all!", "media": []}, token=A, expect=200)
_, chats = call("GET", "/api/inbox/communities", token=B, expect=200)
row = next(x for x in chats if x["community"]["id"] == c["id"])
check("last message and unread shown", row["lastMessage"]["body"] == "Welcome all!" and row["unread"] == 1)
check("newest chat is first", chats[0]["community"]["id"] == c["id"])
_, u = call("GET", "/api/notifications/unread", token=B, expect=200)
check("message icon counts community chats", u["chats"] >= 1)
call("POST", f"/api/communities/{c['id']}/read", token=B, expect=204)
_, chats = call("GET", "/api/inbox/communities", token=B, expect=200)
check("opening the chat clears its unread", next(x for x in chats if x["community"]["id"] == c["id"])["unread"] == 0)
_, chatsA = call("GET", "/api/inbox/communities", token=A, expect=200)
check("my own message isn't unread for me", next(x for x in chatsA if x["community"]["id"] == c["id"])["unread"] == 0)
check("iSteer Global is not in the chats tab", all(x["community"]["slug"] != "global" for x in chatsA))

print(f"\nAll {passed} inbox checks passed.")
