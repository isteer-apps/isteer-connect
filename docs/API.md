# API reference

All endpoints are under `/api`. Send `Authorization: Bearer <accessToken>` except where marked public. Errors return `{"status": 400, "message": "…"}` with a human-readable message.

Real-time: STOMP over WebSocket at `/ws` (send the same `Authorization` header in CONNECT).
- `/topic/community.{id}` → `message`, `thread_reply`, `post`, `post_updated`, `typing` (members only)
- `/user/queue/events` → `notification`, `dm`
- send `/app/community.{id}.typing` to show "is typing…"

## Admin

| Method | Path | Handler |
|---|---|---|
| GET | `/api/admin/overview` | overview |
| GET | `/api/admin/communities` | pending |
| POST | `/api/admin/communities/{id}/approve` | approve |
| POST | `/api/admin/communities/{id}/reject` | reject |
| GET | `/api/admin/join-requests` | joinRequests |
| POST | `/api/admin/join-requests/{communityId}/{userId}/approve` | approveJoin |
| POST | `/api/admin/join-requests/{communityId}/{userId}/reject` | rejectJoin |
| GET | `/api/admin/users` | users |
| PATCH | `/api/admin/users/{id}` | update |
| GET | `/api/admin/scheduled` | scheduled |
| GET | `/api/admin/reports` | reports |
| POST | `/api/admin/reports/{id}/resolve` | resolve |

## Auth

| Method | Path | Handler |
|---|---|---|
| GET | `/api/config` (public) | config |
| POST | `/api/auth/signup/start` (public) | start |
| POST | `/api/auth/signup/verify` (public) | verify |
| POST | `/api/auth/signup/complete` (public) | complete |
| POST | `/api/auth/login` (public) | login |
| POST | `/api/auth/refresh` (public) | refresh |
| POST | `/api/auth/logout` (public) | logout |
| POST | `/api/auth/password/forgot` (public) | forgot |
| POST | `/api/auth/password/reset` (public) | reset |

## Community

| Method | Path | Handler |
|---|---|---|
| GET | `/api/communities` | list |
| GET | `/api/communities/by-slug/{slug}` | detail |
| POST | `/api/communities` | create |
| POST | `/api/communities/{id}/join` | join |
| GET | `/api/communities/{id}/members` | members |
| POST | `/api/communities/{id}/members` | addMembers |
| POST | `/api/communities/{id}/mute` | mute |
| POST | `/api/communities/{id}/read` | read |
| GET | `/api/communities/{id}/posts` | posts |
| POST | `/api/communities/{id}/posts` | createPost |
| GET | `/api/communities/{id}/messages` | messages |
| POST | `/api/communities/{id}/messages` | send |
| GET | `/api/communities/{id}/threads` | threads |

## Inbox

| Method | Path | Handler |
|---|---|---|
| GET | `/api/notifications` | list |
| GET | `/api/notifications/unread` | unread |
| POST | `/api/notifications/read-all` | readAll |
| POST | `/api/push/subscriptions` | subscribe |
| DELETE | `/api/push/subscriptions` | unsubscribe |
| GET | `/api/dm` | conversations |
| GET | `/api/dm/{username}` | conversation |
| POST | `/api/dm/{username}` | send |

## Me

| Method | Path | Handler |
|---|---|---|
| GET | `/api/me` | me |
| PATCH | `/api/me` | update |
| PUT | `/api/me/avatar` | avatar |
| POST | `/api/me/password` | password |
| GET | `/api/users` | search |
| GET | `/api/users/{username}` | profile |
| GET | `/api/users/{username}/stories` | userStories |
| GET | `/api/users/{username}/achievements` | achievements |
| POST | `/api/media` | upload |

## Post

| Method | Path | Handler |
|---|---|---|
| GET | `/api/feed` | feed |
| GET | `/api/home/highlights` | highlights |
| POST | `/api/posts/{id}/reactions` | react |
| POST | `/api/posts/{id}/rsvp` | rsvp |
| POST | `/api/posts/{id}/pin` | pin |
| DELETE | `/api/posts/{id}` | delete |
| POST | `/api/posts/{id}/report` | report |
| GET | `/api/posts/{id}/thread` | thread |
| POST | `/api/posts/{id}/thread` | reply |

## Story

| Method | Path | Handler |
|---|---|---|
| GET | `/api/stories` | all |
| POST | `/api/stories` | create |
| POST | `/api/stories/{id}/view` | view |
| GET | `/api/stories/{id}/viewers` | viewers |
| POST | `/api/stories/{id}/reply` | reply |
| DELETE | `/api/stories/{id}` | delete |
