"""Fills a fresh local database with realistic demo content. Usage: python3 seed_demo.py http://localhost:8080 /tmp/api.log"""
import json, re, sys, time, urllib.request, urllib.error, uuid, io, datetime, os
B = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080"
LOG = sys.argv[2] if len(sys.argv) > 2 else "/tmp/api.log"
HERE = os.path.dirname(os.path.abspath(__file__))

def call(m, p, b=None, t=None, raw=None, ct=None):
    r = urllib.request.Request(B + p, data=raw if raw is not None else (json.dumps(b).encode() if b is not None else None), method=m)
    if b is not None: r.add_header("Content-Type", "application/json")
    if ct: r.add_header("Content-Type", ct)
    if t: r.add_header("Authorization", "Bearer " + t)
    try:
        with urllib.request.urlopen(r) as x: d = x.read().decode(errors="replace"); return json.loads(d) if d.strip().startswith(("{", "[")) else None
    except urllib.error.HTTPError as e: raise SystemExit(f"{m} {p} -> {e.code} {e.read().decode()[:200]}")

def otp(email):
    for _ in range(30):
        for line in reversed(open(LOG).read().splitlines()):
            mm = re.search(r"code for " + re.escape(email) + r": (\d{6})", line)
            if mm: return mm.group(1)
        time.sleep(0.3)

def signup(email, user, name, desig, team):
    call("POST", "/api/auth/signup/start", {"email": email}); time.sleep(0.2)
    v = call("POST", "/api/auth/signup/verify", {"email": email, "code": otp(email)})
    a = call("POST", "/api/auth/signup/complete", {"signupToken": v["signupToken"], "username": user, "fullName": name, "designation": desig, "password": "Passw0rd!x"})
    call("PATCH", "/api/me", {"fullName": name, "designation": desig, "team": team}, t=a["accessToken"])
    return a["accessToken"], a["user"]

def up(t, path, ctype="image/jpeg", purpose="post"):
    bd = uuid.uuid4().hex; buf = io.BytesIO()
    buf.write(f"--{bd}\r\nContent-Disposition: form-data; name=\"purpose\"\r\n\r\n{purpose}\r\n".encode())
    buf.write(f"--{bd}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{os.path.basename(path)}\"\r\nContent-Type: {ctype}\r\n\r\n".encode())
    buf.write(open(path, "rb").read()); buf.write(f"\r\n--{bd}--\r\n".encode())
    return call("POST", "/api/media", t=t, raw=buf.getvalue(), ct="multipart/form-data; boundary=" + bd)

D = lambda n: os.path.join(HERE, "demo", n)
A, admin = signup("murari@isteer.com", "murari", "Murari", "Software Engineer", "Integrations")
P, priya = signup("priya.nair@isteer.com", "priya.nair", "Priya Nair", "QA Lead", "Quality")
K, karthik = signup("karthik.s@isteer.com", "karthik.s", "Karthik Srinivas", "Integration Architect", "Integrations")
S, sneha = signup("sneha.k@isteer.com", "sneha.k", "Sneha Kulkarni", "Integration Analyst", "Delivery")
R, rahul = signup("rahul.m@isteer.com", "rahul.m", "Rahul Menon", "Workato Developer", "Integrations")
N, neha = signup("neha.p@isteer.com", "neha.p", "Neha Patil", "HR Business Partner", "People")
today = datetime.date.today()
for u, joined, founder in [(admin, "2023-03-06", False), (priya, f"{today.year-5}-02-10", False), (karthik, "2017-04-03", True), (sneha, "2025-07-14", False), (rahul, "2022-01-17", False), (neha, "2016-08-01", True)]:
    call("PATCH", f"/api/admin/users/{u['id']}", {"joinedOn": joined, "founder": founder}, t=A)
call("PATCH", f"/api/admin/users/{neha['id']}", {"role": "ADMIN"}, t=A)

cs = {c["name"]: c for c in call("GET", "/api/communities", t=A)}
membership = {"Cricket": [P, K, S, R, A], "Cultural": [P, S, N, A, K], "SOIE": [R, K, A], "Tennis": [S, N]}
tok_user = {P: priya, K: karthik, S: sneha, R: rahul, N: neha, A: admin}
for cname, toks in membership.items():
    c = cs[cname]
    for t in toks:
        call("POST", f"/api/communities/{c['id']}/join", t=t)
        call("POST", f"/api/admin/join-requests/{c['id']}/{tok_user[t]['id']}/approve", t=A)

# Badminton: created by Sneha, waiting for approval (shows in admin)
call("POST", "/api/communities", {"name": "Badminton Club", "description": "Friday evening doubles near the office.", "color": "#157A43", "memberIds": [neha["id"], priya["id"]]}, t=S)
call("POST", "/api/communities", {"name": "Book Club", "description": "One book a month, coffee included.", "color": "#5A2FB0", "memberIds": []}, t=R)
call("POST", f"/api/communities/{cs['Tennis']['id']}/join", t=R)

poster = up(K, D("poster-cricket.jpg"))
ev = (datetime.datetime.now(datetime.UTC) + datetime.timedelta(days=4)).replace(hour=1, minute=30, second=0, microsecond=0).isoformat().replace("+00:00", "Z")
cricket = cs["Cricket"]["id"]
call("POST", f"/api/communities/{cricket}/posts", {"kind": "CIRCULAR", "title": "Inter-team tournament rules", "body": "Rules for the January cup are below. Teams of 8, T10 format, tennis ball. Please read before signing up."}, t=P)
pst = call("POST", f"/api/communities/{cricket}/posts", {"kind": "EVENT", "title": "Weekend match: Blue vs Orange", "body": "Weekend match is on! RSVP so we can split the teams. Bring water, we'll sort the snacks. 🏏", "media": [poster], "eventAt": ev, "eventPlace": "Office ground"}, t=K)
call("POST", f"/api/posts/{pst['id']}/pin", {"pinned": True}, t=A)
for t, rt in [(P, "LIKE"), (S, "LOVE"), (R, "CELEBRATE"), (A, "LIKE")]: call("POST", f"/api/posts/{pst['id']}/reactions", {"type": rt}, t=t)
for t in [P, S, R, A]: call("POST", f"/api/posts/{pst['id']}/rsvp", {"going": True}, t=t)
call("POST", f"/api/posts/{pst['id']}/thread", {"body": "Count me in for Orange. Can someone bring an extra bat?"}, t=S)
call("POST", f"/api/posts/{pst['id']}/thread", {"body": "I have two, will bring both."}, t=A)
call("POST", f"/api/posts/{pst['id']}/thread", {"body": "Umpiring this time, my knee says no 😄"}, t=R)
for t, body in [(P, "Nets practice tomorrow after office? Terrace at 6:30."), (K, "I'm in. Booking the terrace with Facilities."), (S, "Same! Bringing the new tennis balls."), (A, "Yes! See you there @karthik.s")]:
    call("POST", f"/api/communities/{cricket}/messages", {"body": body}, t=t); time.sleep(0.1)

cultural = cs["Cultural"]["id"]
imgs = [up(N, D(f"diwali-{i}.jpg")) for i in (1, 2, 3)]
dp = call("POST", f"/api/communities/{cultural}/posts", {"kind": "TEXT", "body": "What a night! Thank you all for the rangoli, the lights and far too many sweets. More photos in the album. ✨", "media": imgs}, t=N)
for t, rt in [(P, "LOVE"), (S, "LOVE"), (K, "CLAP"), (A, "LOVE")]: call("POST", f"/api/posts/{dp['id']}/reactions", {"type": rt}, t=t)
call("POST", f"/api/posts/{dp['id']}/thread", {"body": "The rangoli competition was so close this year!"}, t=P)
call("POST", f"/api/communities/{cultural}/posts", {"kind": "NOTICE", "title": "Christmas & New Year party", "body": "Save the date: Friday 26 December, 6 PM onwards at the office cafeteria. Secret Santa sign-ups close on the 20th."}, t=N)

soie = cs["SOIE"]["id"]
call("POST", f"/api/communities/{soie}/posts", {"kind": "NOTICE", "title": "Workato recipe review: Thursday 4 PM", "body": "Bring one recipe you're proud of and one you'd rewrite. @rahul.m is presenting error-handling patterns."}, t=K)

g = cs["iSteer Global"]["id"]
call("POST", f"/api/communities/{g}/posts", {"title": "Office closed on 25 December", "body": "Merry Christmas in advance, iSteer! The office will be closed on Thursday, 25 December. Support on-call schedules are in the HR portal."}, t=A)
newyear = (datetime.datetime(today.year + 1, 1, 1, 0, 0) - datetime.timedelta(hours=5, minutes=30)).isoformat() + "Z"
call("POST", f"/api/communities/{g}/posts", {"title": "Happy New Year, iSteer! 🎉", "body": "Thank you for an amazing year. Here's to linking more expertise and leading more success together.", "publishAt": newyear}, t=A)

so = up(P, D("story-offsite.jpg"), purpose="story")
call("POST", "/api/stories", {"mediaType": "IMAGE", "mediaUrl": so["url"], "text": "Team offsite sunsets 🌅"}, t=P)
call("POST", "/api/stories", {"mediaType": "TEXT", "text": "Rangoli round 2 tomorrow at 4!", "bgColor": "#A3245F", "communityId": cultural}, t=N)
sn = up(K, D("story-nets.jpg"), purpose="story")
call("POST", "/api/stories", {"mediaType": "IMAGE", "mediaUrl": sn["url"], "text": "Nets tonight, 6:30", "communityId": cricket}, t=K)
call("POST", "/api/stories", {"mediaType": "TEXT", "text": "Shipped the SAP ↔ Salesforce sync today 🚀", "bgColor": "#077BB1"}, t=R)
call("POST", "/api/stories", {"mediaType": "TEXT", "text": "First week done. Thank you for the warm welcome!", "bgColor": "#157A43"}, t=S)
print("seeded")
