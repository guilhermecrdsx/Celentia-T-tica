# Security Specification — Runa Tática Online PvP & Profiles

## 1. Data Invariants & Relationships (Master Source of Truth)
1. **PII Isolation (Split Collection)**: `/users/{userId}` holds private email PII and is strictly readable/writable only by `request.auth.uid == userId` (`allow list: if false`). Public data lives exclusively in `/profiles/{userId}` with zero email/phone/address fields.
2. **Profile Integrity**: A player can only create/update their own `/profiles/{userId}`. Initial profile creation must start at `elo: 1000`, `wins: 0`, `losses: 0`, `matchesPlayed: 0`, `isPublic: true`. Stat updates are strictly bounded to `+1` match, `+0..1` win/loss, and `[-50, +50]` ELO delta per write.
3. **Match History Master Gate**: `/profiles/{userId}/matches/{matchId}` requires the parent `/profiles/{userId}` document to exist, `userId == request.auth.uid`, and match records are immutable once created (`allow update, delete: if false`).
4. **Online PvP Room Lifecycle**:
   - Document ID `{roomId}` must be a 6-character uppercase alphanumeric code (`^[A-Z0-9]{6}$`) matching `roomCode`.
   - Creating a room requires an existing `/profiles/{uid}` document, `hostUid == request.auth.uid`, `guestUid == ""`, `status == "waiting"`, `round == 1`, `hostHp == 100`, `guestHp == 100`.
   - Only a non-host verified user with a profile can join a `waiting` room, transitioning it atomically to `prep` with `guestUid == request.auth.uid`.
   - Once `status == "finished"`, the room is terminally locked against all further updates.
   - During `prep`, only the host can edit `hostBoard`/`hostLevel`/`hostReady` and only the guest can edit `guestBoard`/`guestLevel`/`guestReady`.
   - All timestamps (`createdAt`, `updatedAt`) are strictly validated against `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **PII Read Leak**: User B attempts `get(/users/userA)` -> DENIED (owner-only).
2. **PII List Scrape**: User A attempts `list(/users)` -> DENIED (`allow list: if false`).
3. **Identity Spoofing on Profile**: User A creates `/profiles/userA` with `{ uid: "userB", ... }` -> DENIED (`uid == request.auth.uid`).
4. **Shadow / Ghost Field Injection**: User A updates `/profiles/userA` adding `{ isAdmin: true }` -> DENIED (`hasOnly` + `affectedKeys().hasOnly`).
5. **ELO Manipulation / Value Poisoning**: User A updates `/profiles/userA` jumping `elo` from `1000` to `9999` -> DENIED (bounded delta `<= 50` and `matchesPlayed == existing + 1`).
6. **Orphaned Match Record**: User without `/profiles/{uid}` creates `/profiles/{uid}/matches/m1` -> DENIED (`exists(parent)` Master Gate).
7. **Room ID Poisoning**: User creates `/pvp_rooms/../../evil_1500byte_id` -> DENIED (`isValidRoomCode`).
8. **Self-Join PvP Room**: Host tries to join their own waiting room (`guestUid == hostUid`) -> DENIED (`request.auth.uid != existing().hostUid`).
9. **Board Array Flooding**: Host submits `hostBoard` with 50 units (> 18 limit) -> DENIED (`hostBoard.size() <= 18`).
10. **Opponent Board Tampering**: Guest attempts to modify `hostBoard` or `hostHp` during `prep` -> DENIED (`affectedKeys().hasOnly`).
11. **Terminal State Resurrection**: Host attempts to change a `finished` room back to `prep` -> DENIED (`existing().status != 'finished'`).
12. **Client Timestamp Forgery / Unverified User**: Unverified user (`email_verified == false`) or forged `createdAt` != `request.time` attempts write -> DENIED (`isVerifiedUser()` & `request.time` check).
