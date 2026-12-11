# Security Specification — Smart Streetlight Firestore Rules

## 1. Data Invariants
1. A citizen profile `/users/{userId}` can only be read or written by the authenticated user whose `request.auth.uid == userId`, or read by a verified administrator. Users cannot assign themselves an admin role.
2. Only the bootstrapped primary administrator (`adminiadmin@gmail.com` with verified UID `W3mzb19Mw7YuuMUFl5JtgnhWpuN2`) has `isAdmin()` privileges.
3. A complaint `/complaints/{complaintId}` cannot be created with another user's `userId`, an elevated status (`IN PROGRESS` or `RESOLVED`), pre-populated `adminRemarks`, or forged timestamps (`createdAt == request.time && updatedAt == request.time`).
4. Citizens can list/get ONLY their own complaints (`resource.data.userId == request.auth.uid`). Only the verified administrator can list all complaints, change `status` / `priority` / `slaHours` / `adminRemarks`, or delete complaints.
5. Complaint photo attachments `/complaints/{complaintId}/attachments/{attachmentId}` inherit ownership from the parent `/complaints/{complaintId}` document via `getAfter()` (create) / `get()` (read) and enforce a strict 450,000-character data URL ceiling.
6. `/publicStats/summary` contains zero PII and is readable on the home page; signed-in citizens can only increment `total` and `pending` by `+1` atomically alongside a new complaint write (`existsAfter`), while the administrator can synchronize counts after updates or deletions.
7. `/poleIndex/{poleKey}` contains zero PII and only exposes active ticket presence to signed-in users.
8. `/notifications/{notificationId}` stores deletion notifications strictly scoped to the complaint's original submitter (`resource.data.userId == request.auth.uid`). Only the administrator can create notifications (`isRead == false`, server timestamp), and only the recipient citizen (or admin) can read them or update `isRead`. Other citizens cannot read or list notifications belonging to another citizen.
9. `/deletionHistory/{historyId}` is an append-only audit log readable and creatable exclusively by the administrator (`isAdmin()`).
10. `/deletedComplaints/{complaintId}` stores zero PII (`complaintId`, `status == 'DELETED'`, `deletedAt` only). `allow list` is disabled (`false`) to prevent enumeration; signed-in users may only perform exact-ID `get` lookups, and only the administrator can create entries alongside complaint deletion.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read of `/users/{userId}`** -> `PERMISSION_DENIED` (Master Gate requires signed-in owner or admin).
2. **Cross-user profile read/write (`/users/otherUid` by user A)** -> `PERMISSION_DENIED`.
3. **Self-promotion write to `/admins/{myUid}` by non-bootstrapped citizen** -> `PERMISSION_DENIED`.
4. **Spoofed email admin claim (`email: n80912806@gmail.com`, `email_verified: false`)** -> `PERMISSION_DENIED` (`email_verified == true` enforced).
5. **Complaint creation with forged `userId` (`userId != request.auth.uid`)** -> `PERMISSION_DENIED`.
6. **Complaint creation with shadow field (`isVerified: true`)** -> `PERMISSION_DENIED` (`keys().hasOnly(...)` rejects ghost keys).
7. **Complaint creation bypassing initial workflow (`status: "RESOLVED"`)** -> `PERMISSION_DENIED` (create requires `status == 'PENDING'`).
8. **Complaint creation with client-forged timestamp (`createdAt != request.time`)** -> `PERMISSION_DENIED`.
9. **Citizen attempting to update their own complaint's `status` or `adminRemarks`** -> `PERMISSION_DENIED` (update restricted to `isAdmin()`).
10. **Admin status update mutating immutable `userId` or `createdAt`** -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(...)` + immutability checks).
11. **Oversized ID poisoning (`complaintId` length > 128 or containing `/` / `$`)** -> `PERMISSION_DENIED` (`isValidId` regex + size guard).
12. **Blanket list query on `/complaints` without `where('userId', '==', uid)` by a non-admin** -> `PERMISSION_DENIED` (`allow list` checks `resource.data.userId == request.auth.uid || isAdmin()`).
