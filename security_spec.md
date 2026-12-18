# UC Canteen — Firestore Security Specification

## 1. Data Invariants
1. **No Personal Information (Zero PII)**: Orders never store names, nicknames, emails, phone numbers, or addresses. Every order is identified strictly by an automatic 5-digit `queueNumber` (`^[0-9]{5}$`).
2. **Document ID Matches Queue Number**: For `/orders/{orderId}`, `orderId` must match `incoming().queueNumber` (5 numeric digits).
3. **Initial State Lock**: Every newly created order MUST start with `status == 'Preparing'` and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
4. **Staff-Only State Transitions**: Only verified staff (`isAdmin()`, bootstrapped to `tokitoyui@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) may update order status (`Preparing` → `Ready` → `Completed`) or delete orders.
5. **Immutable Order Details**: After creation, `queueNumber`, `itemSummary`, `itemCount`, `totalAmount`, `pickupTime`, `paymentOption`, `note`, and `createdAt` can never be changed.
6. **Terminal State Lock**: Once an order reaches `status == 'Completed'`, no further updates are allowed unless performed by a verified admin correction.
7. **Strict Schema & Bounds**: Exact key allowlisting (`hasAll` + `hasOnly`) and size/range checks on every string and number prevent shadow fields and resource exhaustion.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection** (`create` with extra field `isPaid: true`) → **DENIED** by `hasOnly(...)`.
2. **Fake Pre-Completed Status** (`create` with `status: 'Completed'`) → **DENIED** by `incoming().status == 'Preparing'`.
3. **Fake Client Timestamp** (`create` with `createdAt: '2020-01-01'`) → **DENIED** by `incoming().createdAt == request.time`.
4. **Mismatched ID / Queue Number** (`create /orders/12345` with `queueNumber: '99999'`) → **DENIED** by `orderId == incoming().queueNumber`.
5. **Invalid Queue Format / Poison ID** (`create /orders/abc-1500chars`) → **DENIED** by `isValidId()` and `^[0-9]{5}$`.
6. **Negative or Zero Price** (`create` with `totalAmount: -100`) → **DENIED** by `totalAmount >= 1 && totalAmount <= 50000`.
7. **Oversized Note / Item Summary** (`create` with 1MB `note` or `itemSummary`) → **DENIED** by `.size()` caps (`80` / `500`).
8. **Invalid Payment Option Enum** (`create` with `paymentOption: 'Free'`) → **DENIED** by enum check.
9. **Unauthorized Status Update** (unauthenticated or student updates `status: 'Ready'`) → **DENIED** by `isAdmin()`.
10. **Spoofed Unverified Email** (`email: 'tokitoyui@gmail.com'`, `email_verified: false`) → **DENIED** by `request.auth.token.email_verified == true`.
11. **Value Poisoning on Update** (update `status: true` or `totalAmount: 1`) → **DENIED** by `isValidOrder()` and `affectedKeys().hasOnly(['status', 'updatedAt'])`.
12. **Self-Assigned Admin Role** (`create /admins/{uid}` with `role: 'staff'`) → **DENIED** by `allow write: if false`.
