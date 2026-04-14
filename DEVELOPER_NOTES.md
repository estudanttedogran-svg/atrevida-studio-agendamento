# Developer Notes — Atrevida Studio C&R SaaS

## Tenant Activation / Deactivation

Each tenant in the system has an `active` field in the `tenants` table.
Setting this field to `false` immediately blocks all access for that tenant.

### How to Find a Tenant

1. Open the Supabase Dashboard → Table Editor → `tenants` table
2. Use the search/filter to find the tenant by its `slug` field
   - Example: slug = `atrevida-studio`
3. Note the tenant's `id` (UUID) for reference

### How to Deactivate a Tenant

Set the `active` field to `false`:

```sql
UPDATE tenants
SET active = false
WHERE slug = 'atrevida-studio';
```

**Effect on admin panel:** The next API call from the admin panel will return a 403
error because the auth middleware checks `tenant.active`. The admin will see an
error state and cannot access any data.

**Effect on public booking page:** When a client visits `/book/atrevida-studio`,
the `/api/public/booking/atrevida-studio` endpoint returns the tenant object with
`active: false`. The `book.tsx` page detects this and shows the inactive message:

> "Este salão não está aceitando agendamentos no momento. Por favor, entre em contato diretamente."

No booking flow is shown. The page displays the salon name and a contact prompt.

### How to Reactivate a Tenant

```sql
UPDATE tenants
SET active = true
WHERE slug = 'atrevida-studio';
```

Access is restored immediately — no restart required.

---

## Tenant Settings (tenant_settings table)

Each tenant has one row in the `tenant_settings` table (auto-created on first access).

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `interval_minutes_default` | integer | 10 | Minutes of buffer between appointments |
| `max_booking_days_ahead` | integer | 30 | Max future days clients can book |
| `auto_confirm` | boolean | false | Skip manual confirmation for new bookings |

The public booking calendar enforces `max_booking_days_ahead` — dates beyond
the limit are disabled in the date picker.

---

## Seed Data Reference

- **Tenant ID:** `bde9f46e-812c-44e7-bd08-532518422e5e`
- **Tenant Slug:** `atrevida-studio`
- **Public Booking URL:** `/book/atrevida-studio`

---

## Personalization Contact

The personalization WhatsApp number is defined as a constant at the top of
`artifacts/salon-app/src/pages/settings.tsx`:

```typescript
const PERSONALIZATION_WHATSAPP = "5548991855348";
```

Update this to your own WhatsApp number before going to production.

---

## Database Performance Indexes

The following indexes exist for query performance:

| Index | Table | Columns |
|-------|-------|---------|
| `idx_appointments_tenant_date_status` | appointments | tenant_id, scheduled_at, status |
| `idx_reminders_tenant_scheduled_sent` | reminders | tenant_id, scheduled_for, sent |
| `idx_slot_reservations_tenant_expires` | slot_reservations | tenant_id, expires_at |
| `idx_tenant_settings_tenant_id` | tenant_settings | tenant_id |
