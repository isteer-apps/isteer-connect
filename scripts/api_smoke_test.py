"""End-to-end smoke test of the iSteer API. Usage: python3 api_smoke_test.py http://localhost:8080 /tmp/api.log"""
import json, re, sys, time, urllib.request, urllib.error, uuid, io, datetime

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080"
LOG = sys.argv[2] if len(sys.argv) > 2 else "/tmp/api.log"
ok_count = 0

def call(method, path, body=None, token=None, expect=None, raw=None, ctype=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(BASE + path, data=data, method=method)
    if body is not None: req.add_header("Content-Type", "application/json")
    if ctype: req.add_header("Content-Type", ctype)
    if token: req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            status, text = r.status, r.read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        status, text = e.code, e.read().decode()
    if expect is not None and status != expect:
        raise AssertionError(f"{method} {path} -> {status} (expected {expect}): {text[:300]}")
    return status, (json.loads(text) if text and text.strip().startswith(("{", "[")) else text)

def check(name, cond):
    global ok_count
    if not cond: raise AssertionError("FAILED: " + name)
    ok_count += 1
    print("  ✓", name)

def otp_for(email):
    for _ in range(20):
        lines = open(LOG).read().splitlines()
        for line in reversed(lines):
            m = re.search(r"code for " + re.escape(email) + r": (\d{6})", line)
            if m: return m.group(1)
        time.sleep(0.3)
    raise AssertionError("no OTP in log for " + email)

def signup(email, username, name, designation="Engineer"):
    call("POST", "/api/auth/signup/start", {"email": email}, expect=204)
    code = otp_for(email)
    _, v = call("POST", "/api/auth/signup/verify", {"email": email, "code": code}, expect=200)
    _, a = call("POST", "/api/auth/signup/complete", {"signupToken": v["signupToken"], "username": username, "fullName": name,
                                                       "designation": designation, "password": "Passw0rd!x"}, expect=200)
    return a

def upload(token, filename, content, ctype, purpose="post"):
    boundary = uuid.uuid4().hex
    b = io.BytesIO()
    b.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"purpose\"\r\n\r\n{purpose}\r\n".encode())
    b.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\nContent-Type: {ctype}\r\n\r\n".encode())
    b.write(content); b.write(f"\r\n--{boundary}--\r\n".encode())
    return call("POST", "/api/media", token=token, raw=b.getvalue(), ctype="multipart/form-data; boundary=" + boundary)

PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000" "1f15c4890000000d49444154789c6360f8cf000000030101005d2b3f6b0000000049454e44ae426082")
suffix = uuid.uuid4().hex[:5]

print("Auth")
s, _ = call("POST", "/api/auth/signup/start", {"email": "someone@gmail.com"})
check("non-isteer email rejected", s == 400)
s, cfg = call("GET", "/api/config", expect=200)
check("public config has VAPID key", bool(cfg["vapidPublicKey"]))
admin = signup("murari@isteer.com", "murari", "Murari", "Software Engineer") if True else None
check("bootstrap admin gets ADMIN role", admin["user"]["role"] == "ADMIN")
A = admin["accessToken"]
priya = signup(f"priya.n{suffix}@isteer.com", f"priya{suffix}", "Priya Nair", "QA Lead"); P = priya["accessToken"]
karthik = signup(f"karthik.s{suffix}@isteer.com", f"karthik{suffix}", "Karthik S", "Integration Analyst"); K = karthik["accessToken"]
check("regular user role USER", priya["user"]["role"] == "USER")
s, _ = call("POST", "/api/auth/signup/start", {"email": f"priya.n{suffix}@isteer.com"})
check("duplicate signup rejected", s == 409)
s, l = call("POST", "/api/auth/login", {"login": f"priya{suffix}", "password": "Passw0rd!x"}, expect=200)
check("login by username", l["user"]["username"] == f"priya{suffix}")
s, _ = call("POST", "/api/auth/login", {"login": f"priya{suffix}", "password": "wrong"})
check("wrong password 401", s == 401)
s, r = call("POST", "/api/auth/refresh", {"refreshToken": l["refreshToken"]}, expect=200)
s, _ = call("POST", "/api/auth/refresh", {"refreshToken": l["refreshToken"]})
check("refresh token rotates (old one rejected)", s == 401)
s, _ = call("GET", "/api/me")
check("me requires auth", s == 401)

print("Admin sets tenure")
s, me = call("GET", "/api/me", token=P, expect=200)
s, u = call("PATCH", f"/api/admin/users/{me['id']}", {"joinedOn": "2021-03-01", "founder": False}, token=A, expect=200)
check("5 years -> SILVER stone", u["stone"] == {"tier": "SILVER", "years": 5})
s, u2 = call("PATCH", f"/api/admin/users/{karthik['user']['id']}", {"joinedOn": "2018-06-01", "founder": True}, token=A, expect=200)
check("8 years -> GOLD + founder", u2["stone"]["tier"] == "GOLD" and u2["founder"])
s, u3 = call("PATCH", f"/api/admin/users/{admin['user']['id']}", {"joinedOn": "2023-03-01"}, token=A, expect=200)
check("3 years -> BRONZE", u3["stone"] == {"tier": "BRONZE", "years": 3})
s, _ = call("PATCH", f"/api/admin/users/{me['id']}", {"joinedOn": "2020-01-01"}, token=P)
check("non-admin blocked from admin API", s == 403)

print("Communities")
s, lst = call("GET", "/api/communities", token=P, expect=200)
names = [c["name"] for c in lst]
check("seeded communities visible", all(n in names for n in ["iSteer Global", "Cricket", "Tennis", "Cultural", "SOIE"]))
cricket = next(c for c in lst if c["name"] == "Cricket")
s, c = call("POST", f"/api/communities/{cricket['id']}/join", token=P, expect=200)
check("join request pending", c["myStatus"] == "PENDING")
s, _ = call("GET", f"/api/communities/{cricket['id']}/posts", token=P)
check("pending member can't read posts", s == 403)
s, jr = call("GET", "/api/admin/join-requests", token=A, expect=200)
check("admin sees join request", any(r["user"]["id"] == me["id"] for r in jr))
call("POST", f"/api/admin/join-requests/{cricket['id']}/{me['id']}/approve", token=A, expect=204)
call("POST", f"/api/communities/{cricket['id']}/join", token=K, expect=200)
call("POST", f"/api/admin/join-requests/{cricket['id']}/{karthik['user']['id']}/approve", token=A, expect=204)
s, d = call("GET", "/api/communities/by-slug/cricket", token=P, expect=200)
check("approved member, count 2", d["myStatus"] == "APPROVED" and d["memberCount"] == 2)
s, newc = call("POST", "/api/communities", {"name": f"Badminton {suffix}", "description": "Smash!", "color": "#157A43", "memberIds": [karthik["user"]["id"]]}, token=P, expect=200)
check("new community pending", newc["status"] == "PENDING")
s, pend = call("GET", "/api/admin/communities?status=PENDING", token=A, expect=200)
check("admin sees pending community", any(x["id"] == newc["id"] for x in pend))
call("POST", f"/api/admin/communities/{newc['id']}/approve", token=A, expect=204)
s, bd = call("GET", f"/api/communities/by-slug/{newc['slug']}", token=K, expect=200)
check("approval makes creator + added members members", bd["status"] == "ACTIVE" and bd["memberCount"] == 2 and bd["myStatus"] == "APPROVED")

print("Posts, media, reactions, events, threads")
s, img = upload(P, "poster.png", PNG, "image/png")
check("image upload", s == 200 and img["mediaType"] == "IMAGE")
s, vid = upload(P, "clip.mp4", b"\x00\x00\x00\x18ftypmp42" + b"0" * 2000, "video/mp4")
check("video upload", s == 200 and vid["mediaType"] == "VIDEO")
s, bad = upload(P, "x.exe", b"MZ", "application/octet-stream")
check("unsupported file rejected", s == 400)
s, f = call("GET", img["url"])
check("uploaded file served", s == 200)
ev_at = (datetime.datetime.utcnow() + datetime.timedelta(days=3)).isoformat() + "Z"
s, post = call("POST", f"/api/communities/{cricket['id']}/posts", {"kind": "EVENT", "title": "Weekend match", "body": f"Blue vs Orange. @karthik{suffix} bring the bats",
          "media": [img, vid], "eventAt": ev_at, "eventPlace": "Office ground"}, token=P, expect=200)
check("event post with photo + video", post["kind"] == "EVENT" and len(post["media"]) == 2 and post["event"]["place"] == "Office ground")
s, rp = call("POST", f"/api/posts/{post['id']}/reactions", {"type": "LOVE"}, token=K, expect=200)
check("reaction counted", rp["reactions"].get("LOVE") == 1 and rp["myReaction"] == "LOVE")
s, rp = call("POST", f"/api/posts/{post['id']}/reactions", {"type": "LOVE"}, token=K, expect=200)
check("same reaction toggles off", rp["reactions"].get("LOVE", 0) == 0 and rp["myReaction"] is None)
s, rv = call("POST", f"/api/posts/{post['id']}/rsvp", {"going": True}, token=K, expect=200)
check("RSVP going", rv["event"]["going"] == 1 and rv["event"]["myRsvp"] is True)
s, rep = call("POST", f"/api/posts/{post['id']}/thread", {"body": "Count me in!"}, token=K, expect=200)
check("thread reply", rep["threadPostId"] == post["id"])
s, th = call("GET", f"/api/posts/{post['id']}/thread", token=P, expect=200)
check("thread lists reply", len(th["replies"]) == 1 and th["post"]["replyCount"] == 1)
s, ths = call("GET", f"/api/communities/{cricket['id']}/threads", token=P, expect=200)
check("thread appears in Messages tab", ths and ths[0]["replyCount"] == 1)
s, msg = call("POST", f"/api/communities/{cricket['id']}/messages", {"body": "Nets at 6:30?"}, token=P, expect=200)
s, chat = call("GET", f"/api/communities/{cricket['id']}/messages", token=K, expect=200)
check("chat message listed, not thread replies", len(chat) == 1 and chat[0]["body"] == "Nets at 6:30?")
s, feed = call("GET", "/api/feed", token=K, expect=200)
check("feed includes community post", any(p["id"] == post["id"] for p in feed))
s, pin = call("POST", f"/api/posts/{post['id']}/pin", {"pinned": True}, token=K)
check("non-moderator can't pin", s == 403)
s, pin = call("POST", f"/api/posts/{post['id']}/pin", {"pinned": True}, token=A, expect=200)
check("admin can pin", pin["pinned"])
s, n = call("GET", "/api/notifications", token=P, expect=200)
check("author notified of thread reply", any(x["type"] == "REPLY" for x in n))
s, nk = call("GET", "/api/notifications", token=K, expect=200)
check("mention creates notification", any(x["type"] == "MENTION" for x in nk))

print("Global channel")
s, _ = call("POST", f"/api/communities/{lst[0]['id'] if lst[0]['type']=='GLOBAL' else next(c['id'] for c in lst if c['type']=='GLOBAL')}/posts", {"body": "hi all"}, token=P)
check("non-admin can't post to Global", s == 403)
gid = next(c["id"] for c in lst if c["type"] == "GLOBAL")
s, g = call("POST", f"/api/communities/{gid}/posts", {"title": "Happy New Year, iSteer!", "body": "Here's to 2027."}, token=A, expect=200)
check("admin posts announcement", g["kind"] == "ANNOUNCEMENT")
s, hl = call("GET", "/api/home/highlights", token=K, expect=200)
check("home shows latest announcement", hl["latestAnnouncement"]["id"] == g["id"])
check("home shows upcoming event", any(e["id"] == post["id"] for e in hl["events"]))
soon = (datetime.datetime.utcnow() + datetime.timedelta(seconds=40)).isoformat() + "Z"
s, sch = call("POST", f"/api/communities/{gid}/posts", {"title": "Scheduled hello", "body": "Later", "publishAt": soon}, token=A, expect=200)
check("scheduled post not yet published", sch["scheduled"])
s, schl = call("GET", "/api/admin/scheduled", token=A, expect=200)
check("admin sees scheduled list", any(x["id"] == sch["id"] for x in schl))
s, gp = call("GET", f"/api/communities/{gid}/posts", token=K, expect=200)
check("scheduled post hidden from others", all(x["id"] != sch["id"] for x in gp))

print("Stories")
s, st = call("POST", "/api/stories", {"mediaType": "TEXT", "text": "Diwali night!", "bgColor": "#5A2FB0"}, token=P, expect=200)
s, st2 = call("POST", "/api/stories", {"mediaType": "IMAGE", "mediaUrl": img["url"], "communityId": cricket["id"], "text": "Nets"}, token=P, expect=200)
s, all_ = call("GET", "/api/stories", token=K, expect=200)
kinds = {g["kind"] for g in all_["groups"]}
check("stories grouped by person and community", kinds == {"USER", "COMMUNITY"})
check("unseen for viewer", not all_["groups"][0]["allSeen"])
call("POST", f"/api/stories/{st['id']}/view", token=K, expect=204)
s, vw = call("GET", f"/api/stories/{st['id']}/viewers", token=P, expect=200)
check("author sees viewer", len(vw) == 1 and vw[0]["user"]["id"] == karthik["user"]["id"])
s, _ = call("GET", f"/api/stories/{st['id']}/viewers", token=K)
check("non-author can't see viewers", s == 403)
s, prof = call("GET", f"/api/users/priya{suffix}", token=K, expect=200)
check("profile shows active story ring + silver stone", prof["hasActiveStory"] and prof["stone"]["tier"] == "SILVER")
s, kprof = call("GET", f"/api/users/karthik{suffix}", token=P, expect=200)
check("founder flag on profile", kprof["founder"])
s, dm = call("POST", f"/api/stories/{st['id']}/reply", {"body": "Lovely!"}, token=K, expect=200)
s, un = call("GET", "/api/notifications/unread", token=P, expect=200)
check("story reply is an unread DM", un["dms"] >= 1)
s, conv = call("GET", f"/api/dm/karthik{suffix}", token=P, expect=200)
check("conversation shows story reply", conv["messages"][-1]["storyId"] == st["id"])
s, un2 = call("GET", "/api/notifications/unread", token=P, expect=200)
check("opening conversation marks read", un2["dms"] == 0)

print("Reports, alumni")
s, _ = call("POST", f"/api/posts/{post['id']}/report", {"reason": "Testing the report flow"}, token=K)
s, reps = call("GET", "/api/admin/reports", token=A, expect=200)
check("admin sees report", any(r["post"]["id"] == post["id"] for r in reps))
call("POST", f"/api/admin/reports/{reps[0]['id']}/resolve", {"action": "DISMISS"}, token=A, expect=204)
s, ov = call("GET", "/api/admin/overview", token=A, expect=200)
check("overview counts", ov["activeUsers"] >= 3)

print("Waiting for scheduler to publish scheduled post…")
deadline = time.time() + 90
published = False
while time.time() < deadline:
    s, gp = call("GET", f"/api/communities/{gid}/posts", token=K, expect=200)
    if any(x["id"] == sch["id"] for x in gp): published = True; break
    time.sleep(5)
check("scheduled post published automatically", published)

s, u = call("PATCH", f"/api/admin/users/{karthik['user']['id']}", {"status": "ALUMNI"}, token=A, expect=200)
s, kl = call("GET", "/api/communities?mine=true", token=K, expect=200)
check("alumni moved to iSteer Alumni only", {c["name"] for c in kl if c["type"] != "GLOBAL"} == {"iSteer Alumni"})
s, _ = call("PATCH", f"/api/admin/users/{admin['user']['id']}", {"role": "USER"}, token=A)
check("admin can't demote self", s == 400)

print(f"\nAll {ok_count} checks passed.")
