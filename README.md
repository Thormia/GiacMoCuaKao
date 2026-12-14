# Giấc mơ của pé I

Game cốt truyện kinh dị, chọn lựa nhánh, dựa trên một giấc mơ. Bạn cùng hội bạn ra đảo, ghé một ngôi đền lạ và đi đường tắt qua trại cá. Trong những hồ nước sâu không thấy đáy, có thứ gì đó đang bơi.

Bản gốc từng đăng tại `hehe00052.github.io/dream1` (tài khoản GitHub sinh viên, nay đã bị thu hồi). Commit đầu tiên của repo này là bản gốc lấy về nguyên vẹn.

## Chạy game

Mở `index.html` bằng trình duyệt (Chrome, Edge, Firefox). Không cần cài đặt hay máy chủ. Giữ thư mục `js/` cạnh `index.html`. Game tự lưu trong trình duyệt.

## Điều khiển

| Thao tác | Tác dụng |
| --- | --- |
| Bấm nút lựa chọn, hoặc phím `1` `2` | Chọn |
| Bấm vào đoạn văn, hoặc `Space` / `Enter` | Hiện hết đoạn văn ngay |
| `M` hoặc nút loa góc phải | Bật / tắt âm thanh |

## Nội dung

- 23 cảnh, 5 kết cục: Open Ending, Bad Ending: Sói đội lốt cừu, The One Mermaid, Bad Ending: Hoang tưởng, TRUE ENDING.
- Sổ kết cục ở màn hình chính: xem kết cục đã mở và đọc lại.
- Tự lưu cảnh đang đọc; thoát ra rồi vào lại có nút "Tiếp tục giấc mơ".
- Sau khi đạt TRUE ENDING, nút chơi lại đổi từ "Sống lại lần nữa" thành "Mơ lại lần nữa" (giữ nguyên ý của bản gốc, nay được nhớ cả khi tắt trình duyệt).
- Nền nước động vẽ bằng canvas, đổi màu theo không khí từng cảnh; âm thanh nước, tiếng trầm, nhịp tim, tiếng hù tạo bằng Web Audio. Không dùng file ảnh hay nhạc ngoài.

## Những gì đã thay đổi so với bản gốc

Nội dung truyện giữ nguyên. Các thay đổi:

- **Tiêu đề kết cục**: bản gốc đặt tiêu đề ở cảnh ngay trước kết cục, còn khi tới kết cục thì tiêu đề trống. Nay tiêu đề hiện ở khung kết cục. "Opening Ending" đổi thành "Open Ending".
- **Ảnh nền**: bản gốc lấy ảnh trực tiếp từ Adobe Stock (ảnh xem thử, có thể có watermark và không được phép dùng lại). Đã thay bằng nền vẽ bằng code.
- **Sửa chính tả**: "nhọn hoắc" → "nhọn hoắt"; "lên chùa", "ngôi chùa" → "đền" cho khớp với phần còn lại; "thờ ai (có) nhưng cột cờ" → "thờ ai, chỉ có những cột cờ"; "bắt ngờ" → "bất ngờ"; "Rầm rầm Một" → "Rầm rầm! Một"; "Các hồ ở giữa đổ đi" → "Từ các hồ ở giữa trở đi"; "sốc lại tin thần" → "xốc lại tinh thần"; "cười sởi lởi" → "cười xởi lởi". Muốn hoàn tác chỗ nào thì sửa trong `js/story.js`.
- Đoạn văn hiện dần từng đoạn, lời thoại in nghiêng; giao diện dùng được trên điện thoại.

## Cấu trúc

| File | Nội dung |
| --- | --- |
| `index.html` | Khung trang |
| `style.css` | Giao diện |
| `js/story.js` | Toàn bộ cốt truyện (`STORY`): cảnh, lựa chọn, kết cục |
| `js/game.js` | Hiển thị cảnh, lưu game, sổ kết cục, không khí từng cảnh (`SCENE_MOOD`) |
| `js/fx.js` | Nền canvas và âm thanh |

### Thêm cảnh mới

Trong `js/story.js`, thêm một mục:

```js
"context_5": {
    "description": "Đoạn 1<br>Đoạn 2",
    "choices": [
        {"id": "context_5A", "text": "Lựa chọn A"},
        {"id": "ending_moi", "text": "Lựa chọn B"}
    ]
},
"ending_moi": {
    "title": "Bad Ending: Tên kết cục",
    "description": "...",
    "is_ending": true
}
```

`<br>` tách đoạn. Kết cục mới cần thêm id vào `ENDING_ORDER` trong `js/game.js` để hiện trong sổ kết cục, và nên thêm không khí cho cảnh mới vào `SCENE_MOOD` (`calm`, `uneasy`, `horror`, `ending`, `dawn`).
