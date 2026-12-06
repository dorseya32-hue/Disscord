# Disscord Security Specification (Phase 0)

## 1. Data Invariants
1. A `Profile` document at `/profiles/{userId}` must have `uid == request.auth.uid == userId` and must never store PII (`email`, `phone`, `address`).
2. A `Server` cannot exist without an `ownerId` matching the creating authenticated user (`request.auth.uid`) and a valid `inviteCode`.
3. A `ServerMember` record can only be created with `role: 'owner'` when atomically paired with server creation by `ownerId`, or with `role: 'member'` when the target server is public (`isPublic == true`) or the supplied `inviteCode` matches the server's `inviteCode`.
4. `Channel` creation requires active server membership (or atomic creation by the server owner).
5. `Message` documents in channels or DM threads must have `authorId == request.auth.uid` and `createdAt == request.time`. Only the author can edit `content` or delete the message (or the server owner for server channels). Reactions updates may only mutate `reactions`.
6. `VoiceParticipant` presence records can only be created, updated, or deleted by the matching `userId == request.auth.uid`.
7. `DmThread` documents and their subcollections (`messages`, `voiceParticipants`) are strictly restricted to `participantA` and `participantB`.

## 2. Dirty Dozen Attack Payloads
1. **Shadow Field on Profile**: `{ uid, displayName: "A", username: "aa", avatarUrl: "", status: "online", bio: "", updatedAt: NOW, isAdmin: true }` -> Rejected (`hasOnly` check).
2. **Identity Spoof on Profile**: Creating `/profiles/otherUser` with `uid: "otherUser"` while signed in as `userA` -> Rejected (`uid == request.auth.uid`).
3. **Oversized Message Poisoning**: `{ id: "m1", authorId: "u1", authorName: "A", authorAvatar: "", content: "<2001 chars>", reactions: {}, createdAt: NOW }` -> Rejected (`content.size() <= 2000`).
4. **Unverified Email Bypass**: Any write when `request.auth.token.email_verified == false` -> Rejected (`isVerifiedUser()`).
5. **Privilege Escalation on Join**: Creating `/servers/s1/members/u2` with `role: "owner"` on someone else's server -> Rejected.
6. **Unauthorized Invite Join**: Joining a private server with wrong `inviteCode` -> Rejected (`inviteCode` mismatch).
7. **Message Impersonation**: Creating a message with `authorId: "victimUid"` -> Rejected (`authorId == request.auth.uid`).
8. **Message Content Tampering via Reaction Action**: Updating `content` alongside `reactions` on another user's message -> Rejected (`affectedKeys().hasOnly(['reactions'])`).
9. **DM Thread Snooping**: Reading `/dmThreads/uid1_uid2/messages/m1` as `uid3` -> Rejected (`isDmParticipant`).
10. **DM List Scraping**: Listing `/dmThreads` without filtering to `request.auth.uid in participantIds` -> Rejected (`allow list` enforces `request.auth.uid in existing().participantIds`).
11. **Voice State Hijacking**: Updating `/voiceParticipants/otherUid` with `isMuted: true` -> Rejected (`userId == request.auth.uid`).
12. **Client Timestamp Forgery**: Creating a message with backdated `createdAt` -> Rejected (`incoming().createdAt == request.time`).
