# ROAR DOS 4.0 — Test Report (`4.0.0-alpha.3-stable`)

**Ngày kiểm thử:** `2026-12-20`  
**Môi trường:** Node.js `v22.24.0`, Bun `1.4.5`, SQLite single-file (`data/roar_coffee.db` cloned sang thư mục tạm cho E2E)

## 1. Tổng hợp cổng kiểm thử (Verification Gates)

| Hạng mục | Lệnh thực thi | Kết quả thực tế |
|---|---|---|
| Native SQLite trên Node 22 | `node -e "import('better-sqlite3')..."` | **PASS** (`better-sqlite3 Node v22.24.0 OK`) |
| Kiểm tra cấu trúc DB (read-only) | `bun run db:inspect` | **PASS** (`214` bảng, `1,688` dòng, `3,604,480` bytes) |
| Kiểm tra toàn vẹn DB (read-only) | `bun run db:validate` | **PASS** (`integrity: ok`, `0` FK violations, `0` duplicate SKUs) |
| Đối soát nghiệp vụ (read-only) | `bun run db:reconcile` | **PASS** (`0` negative stock, `0` negative wallet, `0` negative points, `0` orphan items) |
| Automated Tests (Unit + Integration + E2E API) | `bun run test` | **PASS (`23/23`, 0 fail)** |
| Firestore Security Rules Lint | `bunx eslint firestore.rules` | **PASS (0 errors)** |
| Dependency Audit (honest report) | `bun audit` | **WARNINGS** (`14` total: `1` critical Windows-only transitive, `7` high, `5` moderate, `1` low; **`xlsx@0.18.5` removed!**) |
| Node 22 Start-Path Module Imports | `node -e "Promise.all([import('./server/auth.ts'), ...])"` | **PASS** (`Node 22 start-path imports OK`) |
| TypeScript Typecheck | `bun run lint` (`tsc --noEmit`) | Cập nhật ngay sau bước docs (xem trạng thái trong chat & `roar-v4-status.json`) |
| Production Vite Build | `bun run build` (`vite build`) | Cập nhật ngay sau bước docs (xem trạng thái trong chat & `roar-v4-status.json`) |

## 2. Chi tiết kiểm thử E2E 12 bước qua Real Express HTTP API + DB SQLite cô lập

File kiểm thử: `tests/roar-v4-alpha3-stable.test.ts`

1. Đăng ký/xác thực mật khẩu với `scrypt` (`hashPassword` / `verifyPassword`) — **PASS**
2. Đọc sản phẩm thực & tính báo giá từ server (`POST /api/pricing/calculate`), xác nhận `cogsStatus: 'unknown_not_inferred'` — **PASS**
3. Giỏ hàng & kiểm tra tồn kho khả dụng — **PASS**
4. Tạo đơn hàng + chặn tạo trùng qua `roar_order_idempotency` — **PASS**
5. ERP tiếp nhận đơn hàng; chặn unauthenticated (`401`), customer (`403`), và admin thiếu quyền `'orders'` (`403`) — **PASS**
6. Quản lý xác nhận đơn (`action: 'confirm'` → `'Confirmed'`) — **PASS**
7. Giữ hàng (`reserve_stock`) & xuất kho (`issue_stock`); chặn xuất kho trùng — **PASS**
8. Ghi nhận thanh toán (`record_payment`); chặn thanh toán trùng qua `roar_payment_ledger.idempotency_key` — **PASS**
9. Đối soát doanh thu (`GET /api/erp/reconciliation/live`) — **PASS**
10. Hoàn tất đơn (`complete`) & cộng điểm thành viên đúng 1 lần qua `roar_loyalty_order_guards` — **PASS**
11. Đồng bộ Master Data 19 nhóm & báo cáo nhất quán (`ok: true`) — **PASS**
12. Hoàn hàng (`Returned`) tự động hoàn tồn kho về mức ban đầu, thu hồi điểm đã cộng, và ghi nhận hoàn tiền — **PASS**

## 3. Lỗi thực tế được phát hiện & sửa ngay trong vòng kiểm thử

- **`server/services/registerAlpha3StableRoutes.ts`**: Ban đầu gọi `requireAdmin('overview')` như factory trong khi `server/auth.ts` định nghĩa `requireAdmin` là middleware `(req, res, next)`. Đã sửa bằng middleware `requireAdminPermission(permission)` kiểm tra cả đăng nhập (`401`), vai trò `admin` (`403`), và quyền chi tiết least-privilege (`403`).
- **`tests/roar-v4-alpha2.test.ts`**: Test `AC25` khóa cứng `'4.0.0-alpha.2'`. Đã cập nhật thành kiểm tra đồng bộ động giữa `APP_VERSION` và `package.json`.
- **`README.md`**: Phát hiện mật khẩu demo plaintext ở dòng 36–37. Đã loại bỏ hoàn toàn (`0` matches còn lại).
- **`server.ts`**: Sửa `roar_order_idempotency` dùng đúng `created.order.orderNumber` / `created.order.total` và trả JSON replay nhất quán.
- **`.github/workflows/roar-dos-ci.yml`**: Loại bỏ `cache: 'npm'` và `npm ci` (gây lỗi tại bước Setup Node.js 22 do repo chỉ có `bun.lock`), chuyển sang `oven-sh/setup-bun@v2` + `bun install --frozen-lockfile`.

## 4. Báo cáo dependency advisories trung thực (`bun audit`)

- **Đã loại bỏ trực tiếp:** `xlsx@0.18.5` (2 lỗi HIGH: Prototype Pollution & ReDoS).
- **Còn tồn tại bắc cầu (chưa chạy `--force` để tránh breaking change):**
  - `1 critical` (`cross-spawn@7.0.6` — lỗi Windows-only trong `eslint`, `vite-plugin-pwa`, `exceljs > archiver`).
  - `7 high` (`cross-spawn` x2 Windows-only, `websocket-driver@0.8.1` trong `firebase`, `@grpc/grpc-js@1.9.16` trong `firebase`, `unzipper@0.10.14` trong `exceljs` — lưu ý app chỉ dùng in-memory `xlsx.load(arrayBuf)`, không giải nén ZIP ra ổ đĩa).
  - `5 moderate` (`glob`, `minimatch`, `uuid@8.3.2` trong `exceljs`).
  - `1 low` (`@grpc/grpc-js`).
