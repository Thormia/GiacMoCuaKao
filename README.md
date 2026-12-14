# Giấc mơ của pé I

Game phiêu lưu hành động màn ngang 2D, kinh dị, có cốt truyện rẽ nhánh, dựa trên một giấc mơ. Bạn cùng hội bạn ra đảo Mộng Châu, ghé một ngôi đền lạ rồi đi đường tắt qua trại cá. Trong những hồ nước sâu không thấy đáy, có thứ gì đó đang bơi.

Bản gốc là game đọc truyện chọn lựa, từng đăng tại `hehe00052.github.io/dream1` (tài khoản GitHub sinh viên, nay đã bị thu hồi). Commit đầu tiên của repo là bản gốc lấy về nguyên vẹn.

## Chạy game

Mở `index.html` bằng trình duyệt (Chrome, Edge, Firefox). Không cần cài đặt hay máy chủ. Giữ thư mục `js/` cạnh `index.html`. Game tự lưu trong trình duyệt.

## Điều khiển

| Phím | Tác dụng |
| --- | --- |
| ← → hoặc A D | Đi |
| Space, W hoặc ↑ | Nhảy (giữ lâu nhảy cao hơn) |
| E | Nói chuyện, xem xét, nhặt mảnh ký ức; giữ để kéo bạn lên bờ |
| J hoặc X | Đâm bằng dao (từ chương 4) |
| Shift hoặc K | Chạy nhanh, nhảy xa hơn (tốn thể lực) |
| Esc | Tạm dừng |
| M | Bật / tắt âm thanh |
| 1, 2 | Chọn trong cảnh truyện |
| Space / Enter / bấm chuột | Qua thoại, hiện hết đoạn văn |

Trên điện thoại có nút cảm ứng.

## Cấu trúc trò chơi

Các cảnh truyện và 5 kết cục của bản gốc giữ nguyên. Các màn chơi chen vào giữa các cảnh:

| Màn | Đến từ lựa chọn | Sau màn là | Lối chơi |
| --- | --- | --- | --- |
| Giấc mơ | Ngủ thêm 30p | Tỉnh dậy (1A) | Đi trong hành lang nước tối, gặp nhân ngư |
| 1 · Mộng Châu | Thức dậy / đi theo | Đến đảo (2) | Dạo bến đảo, nói chuyện, được tặng máy ảnh |
| 2 · Ngôi đền | Lên đền rồi ăn / sau khi ăn mì | 2A / 2B | Khám phá đền, người giữ đền |
| 3 · Con dốc | Bắt đầu đi | Nhân ngư tấn công (3) | Xe tự chạy xuống dốc, nhảy né đá và ổ gà |
| Bờ hồ | Rút dao cứu bạn | Open Ending | Đâm nhân ngư đang bám, giữ E kéo ba người bạn lên |
| 4 · Những cái hồ | Bỏ chạy | Gặp "mỹ nam mỹ nữ" (3B) | Nhảy qua dãy hồ, nhân ngư lao lên vồ |
| 5 · Hồ cuối | Chạy lướt qua | Con búp bê (4) | Kiệt sức; đứng yên gần hồ là bị vồ |
| 6 · Bến tàu | Kéo cô gái rời đi | TRUE ENDING | Kéo cô gái ra cổng, người có vảy đuổi theo |

Mới so với bản gốc:

- **Máy ảnh cũ**: ông lão ở bến đảo tặng. Nó nháy đỏ hai cái khi có thứ đội lốt người ở gần (nối với chi tiết máy ảnh trong TRUE ENDING).
- **7 mảnh ký ức** giấu trong các màn (biểu tượng tờ giấy phát sáng, bấm E): bảng tin tìm người, bưu thiếp, bia đá, hình chạm, sổ tay người nuôi cá, thẻ du khách, tấm ảnh. Xem lại trong Sổ kết cục.
- Người giữ đền nói khác nhau tùy bạn đã ăn mì cá hay chưa.
- Chết thì chơi lại từ điểm hồi sinh gần nhất, không mất tiến trình truyện.

Toàn bộ hình vẽ pixel bằng code, nhạc và tiếng động tạo bằng Web Audio. Không dùng file ảnh hay nhạc ngoài.

Lời thoại trong các màn chơi và 7 mảnh ký ức là phần viết thêm; phần truyện gốc nằm nguyên trong `js/story.js`.

## Những gì đã sửa trong truyện gốc

- **Tiêu đề kết cục** chuyển sang hiện ở khung kết cục (bản gốc đặt ở cảnh ngay trước nên lúc tới kết cục thì trống). "Opening Ending" đổi thành "Open Ending".
- **Ảnh nền** bản gốc lấy thẳng từ Adobe Stock (ảnh xem thử, không được phép dùng lại), đã thay bằng hình vẽ bằng code.
- **Chính tả**: "nhọn hoắc" → "nhọn hoắt"; "lên chùa", "ngôi chùa" → "đền"; "thờ ai (có) nhưng cột cờ" → "thờ ai, chỉ có những cột cờ"; "bắt ngờ" → "bất ngờ"; "Rầm rầm Một" → "Rầm rầm! Một"; "Các hồ ở giữa đổ đi" → "Từ các hồ ở giữa trở đi"; "sốc lại tin thần" → "xốc lại tinh thần"; "cười sởi lởi" → "cười xởi lởi".

## Cấu trúc mã

| File | Nội dung |
| --- | --- |
| `index.html` | Khung trang, menu, hộp thoại, nút cảm ứng |
| `style.css` | Giao diện |
| `js/story.js` | Cảnh truyện và kết cục (`STORY`) |
| `js/levels.js` | Các màn chơi (`LEVELS`) và mảnh ký ức (`NOTES`) |
| `js/sprites.js` | Hình pixel: người, nhân ngư, đồ vật |
| `js/audio.js` | Nhạc nền theo màn và hiệu ứng âm thanh |
| `js/engine.js` | Vật lý, kẻ địch, vẽ cảnh, HUD |
| `js/main.js` | Điều phối menu, cảnh truyện, màn chơi, lưu game |

### Sửa màn chơi

Bản đồ mỗi màn là một chuỗi trong `js/levels.js`, mỗi ký tự là một cột rộng 16px:

| Ký tự | Nghĩa |
| --- | --- |
| `=` `-` `^` `#` | Mặt đất, cao dần từng bậc 16px |
| `~` | Hồ nước sâu (rơi xuống mất 1 tim). Không nên rộng quá 3 ô, 4 ô thì phải chạy nhanh mới qua |
| `_` | Nước nông, đi được |
| `D` | Cầu tàu gỗ |
| `B` | Thùng hoặc đá chắn đường |
| `R` | Đá nhọn trên đường xe |

Vật thể (`ents`) đặt theo số cột: `trigger` (đi tới là hiện thoại), `npc`, `note`, `deco`, `checkpoint`, `exit` (đi tới là xong màn, sang cảnh ghi ở `next`). Trong `story.js`, lựa chọn có id bắt đầu bằng `lv_` sẽ dẫn vào màn chơi.
