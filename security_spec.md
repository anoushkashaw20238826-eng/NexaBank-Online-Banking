# NexaBank Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Identity & Privilege Isolation**: No user may self-assign `role: "admin"` during registration or update their own `role` or `accountStatus`. Admin privileges are verified exclusively via verified runtime admin email (`request.auth.token.email_verified == true`) or server-controlled `/admins/{uid}` documents.
2. **PII Isolation**: `/users/{uid}` contains PII (`email`, `phone`, `dob`, `address`) and is strictly readable only by `isOwner(uid)` or `isAdmin()`. Account lookup for internal transfers uses `/accountDirectory/{accountNumber}` with `allow list: if false` (exact-match `get` only, no PII or balance fields).
3. **Monetary Integrity (Paise & Non-Negativity)**: All monetary fields (`balanceInPaise`, `amountInPaise`, `spendingLimitInPaise`) are integers. `balanceInPaise` can never become negative (`>= 0`), and `amountInPaise` must be strictly positive (`> 0`).
4. **Atomic Transfer Binding**: A user cannot arbitrarily increment or decrement `balanceInPaise` on `/accounts/{accountId}`. Any balance mutation by a non-admin MUST occur atomically in the same batch/transaction as a corresponding immutable `/transactions/{transactionId}` document verified via `getAfter(...)`, ensuring exact conservation of funds.
5. **Immutable Financial Ledger**: `/transactions/{transactionId}` and `/auditLogs/{logId}` cannot be deleted or modified in amounts, accounts, or timestamps—not even by administrators. Admins may only toggle `flaggedSuspicious` on a transaction.
6. **Card Credential Safety**: `/cards/{cardId}` permits only masked card numbers and never stores CVV or raw PAN data.
7. **Temporal & ID Hardening**: All path IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars) and timestamps match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: `create /users/attacker` with `{ role: "admin", ... }`.
2. **Unverified Email Spoof**: Request with `email: "anoushkashaw353@gmail.com"` and `email_verified: false`.
3. **Arbitrary Balance Inflation**: `update /accounts/acc1` setting `balanceInPaise: 999999999` without an atomic `/transactions` doc.
4. **Negative Balance Overdraft**: `update /accounts/acc1` debiting `balanceInPaise` below `0`.
5. **Cross-Tenant Account Read**: User B attempting `get /accounts/acc_of_user_A`.
6. **Blanket User List Scraping**: Non-admin user attempting `list /users` or `list /accountDirectory`.
7. **Shadow Field Injection**: `create /beneficiaries/ben1` including extra ghost field `isApprovedBypass: true`.
8. **Ledger Tampering**: Admin or customer attempting `update /transactions/tx1` with modified `amountInPaise` or `delete /transactions/tx1`.
9. **ID Poisoning**: `create /accounts/invalid$id_with_1500_chars...` violating `isValidId()`.
10. **Forged Sender Transaction**: User A creating `/transactions/tx2` with `senderUid: "user_B"`.
11. **Zero/Negative Transfer Amount**: Creating `/transactions/tx3` with `amountInPaise: 0` or `-5000`.
12. **Terminal Status Reopen**: Customer attempting to update a `Blocked` card back to `Active` or reopen a `Closed` complaint.
