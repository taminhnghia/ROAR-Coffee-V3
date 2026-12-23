# ROAR DOS 4.0 RC2 — Master Data Audit (`data/roar_coffee.db`)

- **Tổng số sản phẩm thực tế**: `96` SKU (kiểm tra `readonly` từ `data/roar_coffee.db`)
- **Trùng SKU / Thiếu SKU / Giá = 0**: `0` / `0` / `0`
- **Toàn vẹn SQLite (`db:validate`)**: `integrity: ok`, `foreignKeyViolations: 0`, `duplicateSkus: 0`
- **Đối soát (`db:reconcile`)**: `negativeStock: 0`, `negativeWallet: 0`, `negativePoints: 0`, `orphanItems: 0`
- **Phân bổ danh mục**: `green_bean: 27`, `nuts_snacks_cacao: 22`, `roasted: 14`, `gift_voucher: 10`, `roasted_beans: 9`, `pepper: 6`, `instant: 5`, `drip_bag: 3`
- **Phân tách 5 chiều trạng thái PIM**: `productActiveStatus`, `inventoryAvailability`, `commercialAvailability`, `displayAvailability`, `dataVerificationStatus` — đã loại bỏ toàn bộ fallback sai lệch (`250g`, `1 kg`, xuất xứ mặc định, `100% cà phê nguyên chất`, hạn dùng `12 tháng`, tự sinh SKU, tự gán `unclassified -> dam`, tự gán `missing_status -> active`).
- **Tài sản số (`public/assets`)**: `206` file thực tế (`aistudio: 159`, `journal: 12`, `green-beans: 9`, `roasted-ground: 7`, `vouchers: 7`, `roasted-beans: 6`, `pepper: 4`, `instant: 2`) — tất cả đánh dấu `approvalStatus: pending_review` & `usageRights: needs_rights_verification` cho tới khi chủ dự án duyệt.
