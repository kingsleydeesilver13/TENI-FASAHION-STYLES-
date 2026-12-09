# Teni Fashion Styles (TFS) — Firestore Security Specification

## 1. Data Invariants
1. **Admin Authority**: Only the two verified Google accounts (`kingsleydeesilver@gmail.com` and `ajibolaislamiyyah91@gmail.com`, both requiring `email_verified == true`) may create, edit, or delete catalog items (`collections`, `products`), publish or delete `deviceNotifications`, read PII collections (`orders`, `newsletterSubscribers`, `emailSubscribers`, `affiliateApplications`, `partnerInquiries`, `contactMessages`), or moderate comments/testimonials/affiliates/partners.
2. **PII Isolation**: Customer phone numbers, delivery addresses, emails, and inquiries in `orders`, `newsletterSubscribers`, `affiliateApplications`, `partnerInquiries`, and `contactMessages` are strictly write-once by visitors on creation and readable ONLY by admins. `emailSubscribers` allows a signed-in Google customer to read/update only their own document (`uid == request.auth.uid`) while listing all subscribers remains strictly admin-only. `deviceNotifications` carry strictly non-PII announcement text.
3. **Catalog & Reaction Integrity**: Unauthenticated shoppers can read `collections` and `products` and increment exactly one reaction counter (`fire`, `love`, `drip`, `clean`) by `+1` on an existing product without modifying `price`, `stockCount`, `images`, `videos`, or `createdAt`.
4. **Orphan & Timestamp Integrity**: `comments` must reference an existing product (`exists(/databases/$(database)/documents/products/$(incoming().productId))`), and every newly created document across all collections must carry `createdAt == request.time`, which remains immutable on updates.
5. **Order Fee & Initial State Lock**: Newly created orders must begin with `shippingStatus == 'Processing'` and `paymentStatus in ['Pending', 'Awaiting Transfer']`, enforce exact Naira delivery fees (`0` pickup, `1500` Ibadan, `4000` outside Ibadan), and satisfy `total == subtotal + deliveryFee`.
6. **Path ID & Asset Hardening**: All document IDs in single-document operations must match `^[a-zA-Z0-9_\-]+$` with length `1..128`. Safe asset URLs allow `/assets/`, `/api/uploads/`, `tfs://studio/`, and `https?://`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Order**: Submitting an order with `isPaid: true` or `adminOverride: true` -> Rejected by `hasOnly(...)`.
2. **Price/Fee Tampering on Order**: Submitting `deliveryOption: "delivery_outside_ibadan"` with `deliveryFee: 0` or `total: 100` -> Rejected by delivery-fee and `total == subtotal + deliveryFee` invariants.
3. **Initial Paid Status Spoof**: Creating an order with `paymentStatus: "Paid"` or `shippingStatus: "Delivered"` -> Rejected by initial-state lock.
4. **PII Order Scrape (`list` / `get`)**: Unauthenticated or non-admin user attempting `getDocs(collection(db, 'orders'))` -> Rejected (`allow get, list: if isAdmin()`).
5. **Catalog Price Manipulation via Reaction Update**: Updating `products/{id}` changing both `reactions.fire` and `price: 1` -> Rejected by `affectedKeys().hasOnly(['reactions'])`.
6. **Reaction Inflation (+999)**: Updating `products/{id}` setting `reactions.fire` to `existing + 500` -> Rejected by strict `+1` delta enforcement.
7. **Orphaned Comment Creation**: Creating a comment with `productId: "non-existent-prod"` -> Rejected by `exists(/databases/.../products/...)`.
8. **Hidden Comment Scrape**: Unauthenticated user querying `comments` without `where('status', '==', 'approved')` -> Rejected by `allow list: if resource.data.status == 'approved' || isAdmin()`.
9. **Unverified Email Admin Spoof**: Authenticated user with `email == "kingsleydeesilver@gmail.com"` and `email_verified == false` -> Rejected by `request.auth.token.email_verified == true`.
10. **Self-Promotion to `/admins/{uid}`**: Signed-in user attempting `setDoc(doc(db, 'admins', uid), ...)` -> Rejected (`allow write: if false`).
11. **Document ID Poisoning**: Creating `/orders/../../../etc/passwd` or 500-char junk ID -> Rejected by `isValidId()`.
12. **Client Timestamp Backdating / Mutation**: Creating a record with fake `createdAt` (`2020-01-01`) or mutating `createdAt` during an order update -> Rejected by `incoming().createdAt == request.time` and `incoming().createdAt == existing().createdAt`.
