# Kinh Nghiệm Kỹ Thuật Rút Ra Từ Hướng A (Particle Symphony) → Nâng Cấp Sang Hướng C

Trang prototype Hướng A nằm tại [`prototype-a.html`](../prototype-a.html) và [`src/prototype-a/main.ts`](../src/prototype-a/main.ts), chạy hoàn toàn bằng Three.js thuần để kiểm chứng hiệu ứng thị giác và hiệu năng trước khi xây hệ sinh thái nhiều trang của Hướng C.

## 1. Những điều Hướng A làm rất tốt (giữ nguyên mang sang Hướng C)
1. **GPU Dual-Buffer Morphing không cấp phát bộ nhớ lúc chạy:** Thay vì tính toán nội suy tọa độ hàng chục nghìn hạt trên CPU mỗi frame hoặc lưu 4–5 attribute `vec3` nặng băng thông vertex, chỉ cần 2 attribute (`position` và `aTargetPosition`) và sao chép mảng `Float32Array` đã lấy mẫu sẵn đúng 1 lần khi chuyển dịp lễ. Thêm hiệu ứng xoay xoáy (`transitionArch = sin(smoothMorph * PI)`) giúp quá trình Trái tim → Cây thông Noel có cảm giác đom đóm cuộn lên tự nhiên.
2. **Nhịp đập tim 2 pha (*Lub-Dub*) trên Vertex Shader:** Dùng hai xung Gaussian chồng lên nhau (đỉnh chính tại pha `0.14`, đỉnh phụ tại `0.30` với chu kỳ ~72 BPM) và tạo độ trễ nhỏ cho lớp hạt hào quang (`layer == 2`) tạo cảm giác sóng nhịp lan tỏa giống cảnh phim *Chiếc Bật Lửa Và Váy Công Chúa*.
3. **Hạt phát sáng bằng toán học Fragment Shader:** Không cần nạp texture alpha PNG/WebP cho hạt; tính `core + smoothstep halo` từ `gl_PointCoord` giúp giảm texture fetch và bật được `uFakeBloomBoost` khi phải tắt post-processing Bloom trên điện thoại yếu.
4. **Kẹp `devicePixelRatio` và phân tầng chất lượng:** Điện thoại màn hình Retina `3x` nếu để nguyên DPR sẽ khiến GPU tính gấp 9 lần số pixel. Kẹp `<= 1.5` trên mobile cùng 3 mức chất lượng (`low` / `medium` / `high`) giữ khung hình ổn định ngay từ đầu.

## 2. Những giới hạn của Hướng A bắt buộc phải giải quyết ở Hướng C
1. **Không thể raycast trực tiếp lên `THREE.Points` để làm Easter Egg:** Bắn tia raycast vào 15.000–28.000 hạt vừa nặng trên cảm ứng di động vừa dễ nhầm giữa thao tác **vuốt xoay camera** và **chạm mở bí mật**.
   - *Giải pháp ở Hướng C:* Dùng **Invisible Hit-Proxy Spheres** cho 10–25 điểm tương tác thật (khung Polaroid trên cây thông, hành tinh vệ tinh chuyển trang, hạt Easter Egg) và chỉ chạy raycast ở sự kiện `pointerup` khi khoảng cách kéo `< 8px` và thời gian chạm `< 250ms`.
2. **Thiếu chiều sâu kể chuyện và nội dung cá nhân hóa:** Hướng A đẹp khi xem 30 giây đầu, nhưng không có nơi lưu thư tình, dòng thời gian kỷ niệm hay cảm giác "website này được làm riêng cho hai đứa".
   - *Giải pháp ở Hướng C:* Giữ nguyên **Persistent Single WebGL Canvas** ở lớp nền, kết hợp router URL (`wouter`), camera choreography bằng GSAP (`uDisperse` giãn hạt làm phông nền sao khi đọc thư/timeline), và tách 100% nội dung cá nhân ra bộ file JSON trong `src/content/`.
3. **Vướng chính sách Autoplay âm thanh trên iOS Safari / Android Chrome:** Không thể tự phát nhạc nền ngay khi mở link.
   - *Giải pháp ở Hướng C:* Tạo màn hình **Entry Gate** mang tính nghi thức ("Chạm vào nhịp tim để mở món quà") để mở khóa `AudioContext` + `Howler.js` đúng chuẩn cử chỉ người dùng.
4. **Hiệu năng khi gắn ảnh kỷ niệm 3D lên Cây thông Noel:** Nếu gắn trực tiếp ảnh chụp điện thoại gốc 4000×3000px làm texture 3D sẽ tràn VRAM mobile ngay lập tức.
   - *Giải pháp ở Hướng C:* Khung Polaroid 3D chỉ nạp thumbnail nhẹ (tối đa `512px`) hoặc canvas artwork tối ưu, còn ảnh full-res chỉ tải lười (lazy-load) trong modal `PolaroidLightbox` khi người yêu bấm vào xem phóng to; đồng thời dùng `InstancedMesh` cho toàn bộ tuyết rơi.
