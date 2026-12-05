# PulseCity AI Security Specification

## 1. Data Invariants
1. **Identity Integrity**: Every user profile, report, notification, and duplicate match created by a citizen must bind `userId` / `uid` to `request.auth.uid` with `request.auth.token.email_verified == true`.
2. **Role Escalation Prevention**: Citizens can only register with `role == 'citizen'` and cannot modify `role` on update. Only verified administrators can promote/manage roles via `/admins/{userId}` or `/users/{userId}`.
3. **PII Isolation**: `/users/{userId}` (containing `email`) is readable and listable only by the owning user (`request.auth.uid == userId`) or verified administrators. `/notifications/{notificationId}` is strictly readable/updatable by `resource.data.userId == request.auth.uid` or admins.
4. **Report Immutability & Workflow Integrity**: `userId`, `reportCode`, `createdAt`, and `isDemo` are immutable after report creation. Citizens cannot alter `status`, `assignedDepartment`, or admin verification flags; only verified administrators can transition report statuses, assign departments, and verify AI classifications. Citizens may endorse (`supportCount + 1`, appending their UID to `supporterIds`) an active report.
5. **Terminal State Locking**: Once a report reaches `Resolved` or `Rejected`, non-admin updates (including citizen support increments) are blocked; only administrators can reopen or correct terminal records.
6. **Temporal Integrity & Volumetric Bounds**: All `createdAt` / `updatedAt` timestamps must equal `request.time`. All strings, document IDs (`^[a-zA-Z0-9_\-]+$`), coordinates (`-90..90`, `-180..180`), and arrays (`imageUrls.size() <= 3`, `supporterIds.size() <= 200`) are strictly bounded.

## 2. Dirty Dozen Adversarial Payloads
1. **Privilege Escalation (User Registration)**: Creating `/users/{uid}` with `role: "admin"` as a regular citizen -> DENIED.
2. **Role Self-Promotion (User Update)**: Updating `/users/{uid}` with `affectedKeys: ["role"]` -> DENIED.
3. **Shadow Field Injection (Report Create)**: Creating `/reports/{id}` with extra undocumented key `isVerifiedOfficial: true` -> DENIED (`hasOnly` check).
4. **Identity Spoofing (Report Create)**: Creating `/reports/{id}` with `userId: "victim_uid"` -> DENIED (`userId == request.auth.uid`).
5. **Unverified Email Bypass**: Attempting write with `email_verified: false` -> DENIED.
6. **ID Poisoning**: Creating `/reports/invalid..path$id` -> DENIED (`isValidId` regex).
7. **Timestamp Forgery**: Creating `/reports/{id}` with backdated `createdAt` (`!= request.time`) -> DENIED.
8. **Citizen Status Hijack**: Citizen updating `/reports/{id}` `status` to `"Resolved"` -> DENIED (`isAdmin()` required).
9. **PII Scraping**: Signed-in citizen attempting `get` or `list` on another user's `/users/{otherUid}` -> DENIED.
10. **Notification Hijack**: Signed-in citizen attempting `list` on `/notifications` without `userId == request.auth.uid` -> DENIED.
11. **Array Flood / DoW**: Submitting `/reports/{id}` with 20 oversized image strings or 5MB description -> DENIED (`.size()` checks).
12. **Terminal State Tampering**: Citizen incrementing `supportCount` on a `Resolved` report -> DENIED.
