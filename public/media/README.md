# Thư Mục Media Cá Nhân

Khi đã sẵn sàng thay ảnh, video và nhạc thật của hai người, đặt các file theo cấu trúc gợi ý dưới đây rồi cập nhật đường dẫn trong `src/content/`:

- `public/media/photos/`: ảnh kỷ niệm nén dạng `.webp` (khuyên dùng rộng `1200–1600px` cho bản xem phóng to, và tạo thêm bản thumbnail `512px` gán vào `thumbnailUrl` trong `src/content/memories.json` để treo lên Cây thông Noel 3D mượt trên điện thoại).
- `public/media/videos/`: clip ngắn nén `.mp4` (H.264, < 10–15MB/clip) gán vào `videoUrl` trong `src/content/memories.json`.
- `public/media/audio/`: nhạc nền `.mp3` cho từng dịp lễ (`default`, `christmas`, `birthday`, `anniversary`) gán vào `audioTrackUrl` trong `src/content/themes.json`, hoặc đoạn ghi âm giọng nói gán vào `voiceNoteUrl` trong `src/content/letters.json`.

> Khi các trường URL vẫn để `null`, hệ thống tự động dùng tranh minh họa Polaroid dựng bằng Canvas và hộp nhạc Web Audio để bản demo chạy hoàn chỉnh không lỗi tải tài nguyên.
