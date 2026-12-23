# ROAR DOS 4.0 — Vercel Stable Checklist (`4.0.0-rc.5-vercel-candidate`)

Trạng thái hiện tại: **RC5 Candidate** (CHƯA công bố Vercel Stable vì chưa xác minh GitHub CI và live Vercel deployment theo điều kiện E05).

- [x] `tsc --noEmit` đạt 0 lỗi
- [x] `vite build` thành công
- [x] `npm test` đạt **37 / 37** (kèm test privacy Gift Card, Brand Master, PIM SQLite thật, Cafe profit separation)
- [x] `npm run smoke:vercel` đạt (`11 <= 12` Hobby API files)
- [x] Không còn fallback thông tin sản phẩm sai lệch trong `roarPim.ts`
- [x] Đã vá rò rỉ tên người gửi/nhận/lời nhắn trên Gift Card khi thiếu `accessToken`
- [x] Không ghi giao dịch thương mại thật vào storage tạm (`commercialTransactionsAllowed: false`)
- [x] `productionReady: false` & Production Activation vẫn khóa chỉ-đọc
- [ ] Xác minh GitHub CI (`.github/workflows/roar-dos-ci.yml`) — bị chặn trong sandbox do không có `.git`
- [ ] Xác minh Vercel build/deploy thực tế & tên miền `roarcoffee.vn`
- [ ] Chạy UAT trình duyệt Desktop/Tablet/Mobile (screenshots + console logs)
- [ ] Chủ dự án duyệt swatch HEX bao bì (Đậm/Espresso/Espresso Gold), 12 SKU `unclassified`, nhãnQA và quyền sử dụng 206 file `public/assets`
