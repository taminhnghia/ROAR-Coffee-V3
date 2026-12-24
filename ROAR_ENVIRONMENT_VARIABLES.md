# ROAR Environment Variables Reference

All private keys MUST live server-side only (Vercel Environment Variables). **Never** add a `VITE_` prefix to database, payment, webhook, or email secrets.

| Variable | Scope | Default | Description |
|---|---|---|---|
| `SUPABASE_URL` | Server | `""` | Supabase project REST URL |
| `SUPABASE_ANON_KEY` | Server | `""` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server (Secret) | `""` | Supabase service role key (never expose to client) |
| `SUPABASE_DB_URL` | Server (Secret) | `""` | PostgreSQL connection string (pooler recommended) |
| `SUPABASE_STORAGE_BUCKET` | Server | `roar-production` | Private Storage bucket name |
| `ROAR_PRIMARY_DB` | Server | `sqlite_dev_only` | `sqlite_dev_only` or `postgresql` |
| `PAYOS_CLIENT_ID` | Server (Secret) | `""` | payOS Client ID |
| `PAYOS_API_KEY` | Server (Secret) | `""` | payOS API Key |
| `PAYOS_CHECKSUM_KEY` | Server (Secret) | `""` | payOS HMAC-SHA256 Checksum Key |
| `PAYOS_RETURN_URL` | Server | `https://roarcoffee.vn/order-lookup` | Return URL (never marks Paid) |
| `PAYOS_CANCEL_URL` | Server | `https://roarcoffee.vn/order-lookup` | Cancel URL |
| `RESEND_API_KEY` | Server (Secret) | `""` | Resend API key |
| `RESEND_WEBHOOK_SECRET` | Server (Secret) | `""` | Resend Svix webhook secret (`whsec_...`) |
| `EMAIL_FROM` | Server | `ROAR COFFEE <orders@mail.roarcoffee.vn>` | Verified sender identity |
| `EMAIL_REPLY_TO` | Server | `support@roarcoffee.vn` | Reply-to mailbox |
| `EMAIL_SENDING_DOMAIN` | Server | `mail.roarcoffee.vn` | Outbound subdomain |
| `EMAIL_INBOUND_DOMAIN` | Server | `inbox.roarcoffee.vn` | Inbound subdomain |
| `AUTH_SECRET` | Server (Secret) | *(required >=32 chars)* | Session signing secret |
| `COMMERCIAL_TRANSACTIONS_ENABLED` | Flag | `false` | Master commercial lock |
| `PAYMENT_ENABLED` | Flag | `false` | Live payOS link creation lock |
| `EMAIL_ENABLED` | Flag | `false` | Outbound Resend dispatch lock |
| `EMAIL_INBOUND_ENABLED` | Flag | `false` | Inbound Resend webhook lock |
| `ROAR_EMAIL_DNS_VERIFIED` | Gate | `false` | Set `true` after DNS green in Resend |
| `ROAR_BACKUP_RESTORE_VERIFIED` | Gate | `false` | Set `true` after PG restore drill |
| `PAYOS_WEBHOOK_VERIFIED` | Gate | `false` | Set `true` after webhook delivery test |
| `ROAR_OWNER_PRODUCTION_APPROVED` | Gate | `false` | Explicit owner approval flag |
