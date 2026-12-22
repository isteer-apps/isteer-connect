# Changelog

## v2.0.122126 — 22 Dec 2026

### Layout
- Search bar shows only on Home (laptop top bar and phone header).
- Laptop sidebar can be collapsed to an icon rail; the choice is remembered.
- Instagram-style media: one photo/video keeps its shape between 4:5 and 1.91:1; grids use square tiles; posts max 560 px wide on laptop.
- Removed the duplicate Settings gear (sidebar and profile). "Edit profile" stays.
- Own profile shows the app version and "Built with ❤️ by Murari".

### Stories
- No blue highlight or copy/save menu on long-press; images can't be dragged; videos have no download button.
- Like is saved (`POST/DELETE /api/stories/{id}/like`), turns red, and the author gets one ❤️ message on the first like only. Story owners see hearts in the viewer list.
- Bigger caption box on phone (grows as you type, 16 px text).
- Tapping a profile photo asks "See story" or "View profile picture".

### Sign-up and login
- After sign-up the app ends the session and opens Login with the username filled in.
- Show/hide password eye on sign-up.
- New login panel: animated logo + "iSteer Connect", moving network lines, world map with India, Singapore and USA pins.

### Communities
- Leave a community (`POST /api/communities/{id}/leave`). The owner must hand over ownership first.
- Community owner/admins: make admin, remove admin, hand over ownership (`PATCH /api/communities/{id}/members/{userId}`), remove members (`DELETE …`).
- Community owner/admins approve join requests themselves (`GET /api/communities/{id}/requests`, `POST …/requests/{userId}/approve|reject`). iSteer admins still can.
- "New joiners" (last 14 days) on the community page; "New" badge in the member list.
- iSteer admins can hide/unhide and delete communities (Admin → Communities). iSteer Global and Alumni are protected. Hidden communities disappear from lists, feeds, stories and profiles for everyone except iSteer admins.

### Messages and notifications
- "Contact admin" in Settings and Messages (`GET /api/users/admins`).
- Up to 10 attachments per message; paste files; more document types (rtf, odt, ods, odp, md).
- Read notifications disappear 24 hours after they're read; unread ones stay. A nightly job deletes read ones older than 2 days.

### Genie (free assistant)
- Type or speak (browser speech-to-text, en-IN). `POST /api/genie/understand` reads community, date, time, place and topic with a rule-based parser (no paid AI, no outside calls).
- Shows an editable draft; only "Send" posts it as a community event or chat message, so normal notifications fire. iSteer Global is never chosen automatically.

### Under the hood
- Migration `V3__connect_v2.sql` (adds `communities.hidden`, `story_views.liked/liked_at`). Safe on existing data.
- Shared `useDebounce` (300 ms), cancelled stale searches, sidebar community list loads once.
- Tests: `GenieParserTest` (9), `scripts/connect_v2_test.py` (36), `scripts/ui_v2_walkthrough.py` (17), plus the existing 59 Connect and 65 Pulse checks.
