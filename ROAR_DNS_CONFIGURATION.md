# ROAR DNS Configuration Guide (`roarcoffee.vn`)

> **CRITICAL:** Do NOT modify or delete existing root `roarcoffee.vn` MX records (e.g., Google Workspace Gmail). Use dedicated subdomains below.

## 1. Sending Subdomain — `mail.roarcoffee.vn` (Resend Outbound)
| Type | Host / Name | Value | Purpose |
|---|---|---|---|
| TXT | `resend._domainkey.mail` | *(Provided by Resend dashboard)* | DKIM signing |
| MX | `send.mail` | `feedback-smtp.<region>.amazonses.com` (Priority 10) | Bounce/return-path |
| TXT | `send.mail` | `v=spf1 include:amazonses.com ~all` | SPF authorization |
| TXT | `_dmarc.mail` | `v=DMARC1; p=quarantine; rua=mailto:postmaster@roarcoffee.vn; pct=100` | DMARC policy |

## 2. Receiving Subdomain — `inbox.roarcoffee.vn` (Resend Inbound)
| Type | Host / Name | Value | Purpose |
|---|---|---|---|
| MX | `inbox` | `inbound-smtp.<region>.amazonaws.com` (Priority 10, from Resend Inbound) | Receives replies/tickets |

## 3. Reply-To Routing
- Set `EMAIL_FROM="ROAR COFFEE <orders@mail.roarcoffee.vn>"`
- Set `EMAIL_REPLY_TO="support@inbox.roarcoffee.vn"` (once inbound MX verified) or `"support@roarcoffee.vn"` (existing inbox).

## 4. Verification
After DNS propagation, confirm green status in Resend dashboard and set `ROAR_EMAIL_DNS_VERIFIED="true"` in Vercel.
