# ROAR Email Operating Manual

## Daily Mail Center Workflow
1. Open **ERP → Trao đổi nội bộ → ROAR Mail Center (Resend)**.
2. Process **Inbox** by department (`support`, `sales`, `b2b`, `finance`, `procurement`).
3. Replies are threaded automatically using `Message-ID` / `In-Reply-To` / `References`.
4. Link threads to ERP entities (Customer, Lead, Sales Order, Quotation, PO, Supplier, Payment, Ticket).
5. Monitor **Outbox** and **Failed** queues — failed dispatches retry with exponential backoff (up to 5 attempts).

## Safety Rules
- Remote images & tracking pixels are **blocked by default** on inbound emails.
- Unsafe HTML (`<script>`, `<iframe>`, `on*`, `javascript:`) is stripped server-side.
- Executable/macro/HTML/SVG attachments are automatically blocked (`blocked_extension` / `blocked_mime`).
- Auto-reply headers (`Auto-Submitted`, `Precedence: bulk|auto_reply`) are ignored to prevent mail loops.
- Marketing templates (`EM015`+) require explicit customer consent before dispatch.
