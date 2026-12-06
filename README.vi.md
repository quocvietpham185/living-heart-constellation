<p align="right">
  <a href="./README.md">English</a> | <strong>Tiếng Việt</strong>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/hero-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./docs/assets/hero-light.svg">
    <img alt="Living Heart Constellation — Vũ trụ quà tặng 3D mã nguồn mở" src="./docs/assets/hero-dark.svg" width="880">
  </picture>
</p>

<h1 align="center">Living Heart Constellation</h1>

<p align="center">
  <strong>Website quà tặng 3D mã nguồn mở xây dựng bằng Three.js, Custom GLSL Shaders, React và Studio tùy biến không cần code ngay trên trình duyệt.</strong><br>
  Trái tim hạt 3D đập theo nhịp sinh học, Cây thông Noel treo ảnh Polaroid, Cảnh 3D điêu khắc Tết Nguyên Đán, Dòng thời gian kể chuyện động, Thư tình khóa mật mã và tối ưu 60 FPS cho điện thoại.
</p>

---

## Điểm khác biệt so với các mẫu repo quà tặng 3D thông thường

1. **Không cần viết code qua `/studio`:** Người không rành lập trình có thể mở thẳng trang **`/studio`** trên trình duyệt để sửa tên, ngày kỷ niệm, màu sắc, tải ảnh lên (tự động nén sang WebP + thumbnail `512px` cho cây thông 3D), viết thư tình, chỉnh Bao Lì Xì Tết — sau đó tạo **Link chia sẻ nén (`#gift=...`) + Thẻ QR in thiệp**, hoặc tải gói `.zip` thả vào host miễn phí.
2. **8 mẫu 3D & 5 phong cách hiển thị (giữ trọn Neon + mở rộng phong cách tinh xảo):** Mặc định giữ **Neon Hạt Sáng (`particles`)** kinh điển, kèm **Neon Khối 3D (`hologram`)**, **Điêu Khắc (`sculpture` — gốm sứ, gỗ & vàng champagne IBL)**, **Pha Lê (`crystal`)** và **Giấy Gấp (`origami`)** cho cả 8 mẫu: Trái Tim, Giáng Sinh, Tết Nguyên Đán, Sinh Nhật, Kỷ Niệm (dải băng Möbius đôi), Hoa Hồng Guilloché, Cổng Trăng Anh Đào & Hạc Giấy, Hộp Nhạc Cơ Khí Orrery (`?theme=...&style=...`).
3. **Cảnh 3D Tết & Giáng Sinh có chiều sâu tương tác:** Giáng Sinh treo **10 khung ảnh Polaroid bấm mở được** quanh tán thông; Tết sở hữu Cây Mai Vàng thân uốn 3D, đèn lồng lụa, Câu Đối, Bánh Chưng Xanh và **8 Bao Lì Xì Đỏ** kèm nhạc ngũ cung đàn tranh.
4. **Chế độ Sáng / Tối đồng bộ 3D & UI:** Tự đổi hòa trộn màu shader (`AdditiveBlending` ban đêm ↔ màu đá quý đậm `NormalBlending` trên nền pastel ban ngày) và cường độ ánh nắng Mùng 1 / đèn lồng đêm Giao Thừa ở cảnh Tết.
5. **Tối ưu mượt trên điện thoại:** Kẹp `devicePixelRatio` (`<= 1.5`), tự hạ cấp FPS khi máy yếu, nạp lười (lazy-load) `postprocessing` Bloom / Cây thông / Cảnh Tết, mở khóa Web Audio chuẩn iOS/Android tại cổng chào `EntryGate`, và dùng fallback tranh Canvas + hộp nhạc Web Audio để không bao giờ lỗi 404.

---

## Triển khai miễn phí chỉ với 1 chạm

> **Lưu ý khi làm quà tặng cá nhân:** Hãy bấm nút **"Use this template"** trên GitHub (thay vì **Fork**) để tạo repo mới sạch lịch sử và không gửi nhầm Pull Request chứa ảnh/thư cá nhân về repo gốc.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fquocvietpham185%2Fliving-heart-constellation)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/quocvietpham185/living-heart-constellation)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/quocvietpham185/living-heart-constellation)

GitHub Pages cũng đã cấu hình sẵn tại [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml).

---

## Cài đặt nhanh bằng dòng lệnh (CLI Wizard)

```bash
git clone https://github.com/quocvietpham185/living-heart-constellation.git
cd living-heart-constellation
npm ci
npm run setup     # Trình hướng dẫn tương tác chọn ngôn ngữ, tên, ngày kỷ niệm, mật mã SHA-256
npm run dev       # Chạy thử tại http://localhost:5173
```

---

## Tùy biến nội dung cá nhân trong `src/content/`

- [`src/content/themes.json`](./src/content/themes.json): Tên vũ trụ, ngôn ngữ mặc định, lịch tự đổi dịp lễ, bảng màu, câu thì thầm, chữ Câu Đối & Bao Lì Xì Tết.
- [`src/content/memories.json`](./src/content/memories.json): Các chương ký ức, ảnh/video, lời nhắn giọng nói và cờ treo lên Cây thông Noel.
- [`src/content/letters.json`](./src/content/letters.json): Thư tình và quy tắc mở khóa (mở sẵn, theo ngày tương lai, theo từ khóa bí mật hỗ trợ băm `sha256:`, hoặc theo số Easter Egg đã tìm).
- [`src/content/tetWishes.json`](./src/content/tetWishes.json): 8 Bao Lì Xì Đỏ thư pháp & phiếu quà tặng năm mới.
- Thả ảnh, clip ngắn hoặc nhạc `.mp3` thật vào `public/media/` theo hướng dẫn trong [`public/media/README.md`](./public/media/README.md) (thư mục media cá nhân đã được `.gitignore` bảo vệ).

---

## Lệnh kiểm tra dự án

```bash
npm run validate-content  # Kiểm tra tính hợp lệ của toàn bộ JSON nội dung
npm run typecheck         # Kiểm tra chặt chẽ TypeScript
npm test                  # Chạy Vitest unit tests
npm run build             # Đóng gói bản production vào dist/
```

Nếu dự án này giúp bạn tạo được một món quà ưng ý hoặc học thêm kỹ thuật Three.js tối ưu mobile, hãy tặng repo một **⭐ Star** trên GitHub nhé!
