# SANFORA — Database Design Review (Final, pre-freeze)

Schema version reviewed: `schema.prisma` v1.0
Reviewer: architecture pass before implementation begins

---

## 1. Two fixes made during this final pass

These weren't in the earlier discussion — caught during this last read-through.

### 1.1 `User.email` was globally `@unique` — inconsistent with the multi-tenant-ready rule already agreed for `slug`

The same logic we applied to `Product.slug` (`@@unique([storeId, slug])`, not global) applies to email: a global unique would mean the same email could never be used by a customer — or an admin — in a second future tenant store. Fixed to `@@unique([storeId, email])`.

Practical effect today (single store): none — there's only one `storeId` in existence, so lookups behave identically. This is purely a forward-compatibility fix, done now because changing a unique constraint later means a real migration against live user data.

### 1.2 Removed unused `InventoryStatus` enum

Leftover from an earlier draft. `Inventory` actually tracks state via three counters (`availableQty` / `reservedQty` / `soldQty`), not a status field — the enum was dead code that referenced nothing. Removed per your own brief's "avoid unnecessary code" principle.

---

## 2. Cascade rules — every foreign key in the schema

| Relation | On delete of parent | Behavior | Why |
|---|---|---|---|
| `GeneralSettings/SeoSettings/ShippingSettings/WhatsappSettings.storeId → Store` | Store deleted | **Cascade** | Settings have no meaning without their store |
| `User.storeId → Store` | Store deleted | **Cascade** | Users belong to exactly one store |
| `Category.storeId → Store` | Store deleted | **Cascade** | Same |
| `Product.storeId → Store` | Store deleted | **Cascade** | Same |
| `Media.storeId → Store` | Store deleted | **Cascade** | Same |
| `Order.storeId → Store` | Store deleted | **Cascade** | Same — Store deletion is a nuclear, near-never-happens action; if it happens, everything under it legitimately goes |
| `Product.categoryId → Category` | Category deleted | **SetNull** | Deleting a category must not delete its products — they just become uncategorized |
| `Product.createdById / updatedById → User` | Admin user deleted | **SetNull** | Losing the audit trail author shouldn't delete the product they authored |
| `Variant.productId → Product` | Product deleted | **Cascade** | A variant cannot exist without its product |
| `VariantOption.variantId → Variant` | Variant deleted | **Cascade** | Pure dependent attribute row |
| `Inventory.variantId → Variant` | Variant deleted | **Cascade** | 1–1 dependent record |
| `ProductMedia.productId → Product` | Product deleted | **Cascade** | Junction row has no independent meaning |
| `ProductMedia.mediaId → Media` | Media deleted | **Cascade** | Same |
| `Order.customerId → User` | User deleted | **Restrict** | **Deliberately blocks hard-deleting a customer with order history.** To remove a customer, soft-delete (`deletedAt`) — the order stays intact and legible |
| `OrderItem.orderId → Order` | Order deleted | **Cascade** | Order items have no meaning without the order — but note Order itself is never actually deleted (see §1 of the schema header), only cancelled |
| `OrderItem.variantId → Variant` | Variant deleted | **SetNull** | The order line survives — `productNameSnap`/`variantNameSnap`/`unitPrice` are already snapshotted, so the row stays fully readable even with `variantId = null` |
| `OrderStatusHistory.orderId → Order` | Order deleted | **Cascade** | Same as OrderItem — dependent log entries |

**No relation silently cascades into financial history.** The only two paths that touch `Order`-family data are Restrict (blocks the delete) and Cascade-within-the-same-order (deleting the order deletes its own line items — which is fine, since Order itself is never deleted in practice).

---

## 3. Constraints

| Model | Constraint | Type |
|---|---|---|
| `Store.slug` | unique | global (Store is the tenant boundary itself) |
| `User.(storeId, email)` | unique | compound — fixed in §1.1 |
| `Category.(storeId, slug)` | unique | compound |
| `Product.(storeId, slug)` | unique | compound |
| `Product.sku` | unique | global, nullable (Postgres allows multiple NULLs in a unique index, so products without a parent SKU don't conflict with each other) |
| `Variant.sku` | unique | global, required |
| `Variant.barcode` | unique | global, nullable (same NULL behavior as Product.sku) |
| `Order.orderNumber` | unique | global |
| `Inventory.variantId` | unique | enforces the 1–1 with Variant |
| `*Settings.storeId` | unique | enforces the 1–1 with Store, on all four settings tables |
| `ProductMedia.(productId, mediaId)` | unique | prevents attaching the same image to the same product twice |

---

## 4. Indexes (beyond what unique constraints already provide for free)

| Model | Index | Serves |
|---|---|---|
| `User` | `(storeId, role)` | "list all admins/customers for this store" |
| `User` | `(phone)` | customer lookup by phone at checkout (upsert-by-phone flow) |
| `Product` | `(storeId, status)` | storefront: "published products for this store" |
| `Product` | `(storeId, featured)` | homepage featured section |
| `Variant` | `(productId)` | product detail page: load all variants |
| `Media` | `(storeId)` | Media Library listing |
| `ProductMedia` | `(productId, position)` | ordered gallery per product |
| `Order` | `(storeId, status)` | admin Orders list filtered by status |
| `Order` | `(customerId)` | Customers section: order history per customer |
| `Order` | `(storeId, createdAt)` | admin Orders list sorted by date; future analytics/revenue-over-time queries |
| `OrderItem` | `(orderId)` | load line items for an order |
| `OrderItem` | `(variantId)` | future: "how many of this variant have sold" |
| `OrderStatusHistory` | `(orderId, createdAt)` | render the timeline in order |
| `VariantOption` | `(variantId)` | load attributes for a variant |

Every column you listed explicitly (slug, email, status, createdAt, productId, orderId, customerId) is covered, either by an index above or by a unique constraint in §3 (unique constraints create an index automatically in Postgres — no separate index needed on top of `Product.(storeId, slug)`, for example).

---

## 5. Sign-off checklist

- [x] Cascade rules for every relation — reviewed in §2, no relation silently destroys financial data
- [x] Delete strategy (soft vs hard) — soft delete on catalog/identity/settings models; hard-never on Order-family, expressed via `status` instead
- [x] Required indexes — all present, table in §4
- [x] Decimal for all monetary values — confirmed, no `Float` anywhere in the schema
- [x] SKU strategy — `Product.sku` (parent/family code) + `Variant.sku` (sellable unit) + `Variant.barcode`
- [x] Media relationships — `Product → ProductMedia → Media`, generic and reusable
- [x] Inventory ownership — `Product → Variant → Inventory`, stock tracked per sellable variant
- [x] Unique constraints — table in §3, two fixed to compound scope for multi-tenant readiness (slug, email)
- [x] Audit fields consistency — `createdAt`/`updatedAt` everywhere; `deletedAt` everywhere except the two documented exceptions (Order-family, and pure junction/dependent rows)
- [x] Future extensibility — `storeId` on every model, `Address` extraction path noted for phase 2, `Analytics` deferred but `createdAt` indexes already in place to support it

**No further architectural concerns. Recommend freezing as v1.0.**
