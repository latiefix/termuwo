# Security Specification: TerMuWo: Termul vs. Terwo

## 1. Data Invariants
1. **Default-Deny Net:** All unmatched paths are explicitly denied (`allow read, write: if false;`).
2. **Verified Admin Gate (`isAdmin()`):** Destructive operations (`delete` on any leaderboard collection) and runtime configuration mutations (`/app_config/public_settings`) strictly require `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'latiefix@gmail.com'`.
3. **Zero PII in Public Documents:** Public leaderboard entries (`/leaderboard_v4/{userId}`) and public configuration (`/app_config/public_settings`) contain zero personal PII (`email`, passwords, or tokens are strictly forbidden).
4. **Guest Leaderboard Boundary & Temporal Integrity:** Creating/updating `/leaderboard_v4/{userId}` enforces strict ID regex (`^guest_[a-zA-Z0-9_\-]{4,64}$`), `uid == userId`, bounded `guardName` (`2..16` chars), monotonic `gamesPlayed`/`gamesWon`/`bestScore`/`bestWave`, `createdAt == request.time`, `updatedAt == request.time`, and `keys().hasOnly(...)` schema closure.
5. **Query Enforcer:** `allow list` on `/leaderboard_v4/{userId}` validates `resource.data.bestScore >= 0` (or `isAdmin()`) without calling `get()`/`exists()`.
6. **Public Config Single-Doc Lock:** Only `/app_config/public_settings` is publicly readable (`get` only, no public `list`). All mutations require `isAdmin()` and strict `isValidAppConfig()` schema checks.

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Delete Attempt:** Unauthenticated client attempts `delete` on `/leaderboard_v4/guest_budi_123456` -> Denied by `isAdmin()`.
2. **Non-Admin Email Config Tampering:** Signed-in user with `email: "attacker@gmail.com"` attempts to update `/app_config/public_settings` -> Denied by `isAdmin()`.
3. **Unverified Admin Email:** Signed-in user with `email: "latiefix@gmail.com"` and `email_verified: false` attempts delete -> Denied by `isAdmin()`.
4. **Shadow / Ghost Field Injection:** Client submits `/leaderboard_v4/guest_budi_123456` with extra key `isAdmin: true` -> Denied by `keys().hasOnly(...)`.
5. **ID Poisoning:** Client attempts `create` on `/leaderboard_v4/invalid$id!with*badchars` or arbitrary non-guest ID -> Denied by `isValidId()` & `isGuestLeaderboardId()`.
6. **Client Timestamp Forgery:** Client sets `createdAt` or `updatedAt` to a forged client timestamp instead of `request.time` -> Denied by `incoming().createdAt == request.time`.
7. **Immutable Field Tampering:** Client updates `/leaderboard_v4/guest_budi_123456` attempting to alter `uid` or `createdAt` -> Denied by `affectedKeys().hasOnly(...)` & `incoming().createdAt == existing().createdAt`.
8. **Score Overflow / Negative Score:** Client submits `bestScore: 999999999` or `lastScore: -10` -> Denied by integer bounds (`0..2000000`).
9. **Best-Score Regression / Counter Tampering:** Client tries to jump `gamesPlayed` by +10 or shrink `bestScore` on update -> Denied by `gamesPlayed == existing().gamesPlayed + 1` and `bestScore >= existing().bestScore`.
10. **Oversized Guard Name:** Client submits `guardName` with 1 character or 100 characters -> Denied by `size() >= 2 && size() <= 16`.
11. **Public Config Enumeration (`list`):** Unauthenticated client attempts `list` on `/app_config` -> Denied by `allow list: if isAdmin();`.
12. **Arbitrary Config Document Creation:** Admin or client attempts to write `/app_config/arbitrary_secret_doc` -> Denied by `configId == 'public_settings'`.
13. **Analytics Rollback / Invalid Counts:** Client attempts to revert `completedGame`/`startedGame`/`enteredName` to `false`, decrease `gamesWonCount`/`gamesLostCount`, or set `gamesWonCount + gamesLostCount > gamesPlayedCount` -> Denied by monotonic invariants on `/analytics_sessions/{sessionId}`.
14. **Array / Map Resource Exhaustion:** Admin config write submits non-string elements in `hiddenLeaderboardIds`/`forbiddenNames` or oversized `branding`/`ads`/`gameplay`/`tracking` maps -> Denied by Pillar 5 element guards and map `.size()` caps.
15. **Field Deletion on Leaderboard Update:** Guest update tries to remove existing `gamesLost` or `deviceType` fields -> Denied by presence-preservation checks.

