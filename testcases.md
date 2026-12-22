# Kiểm tra cấu hình Z.AI

Chạy test tự động: `node --test tests/*.test.cjs`.

| Trường hợp | Kết quả mong đợi |
| --- | --- |
| Đổi Base URL Chat Completions, dịch tin nhắn | Gọi `/chat/completions` trên URL mới, dùng key/model đã lưu |
| URL Claude `/api/anthropic` | Gọi `/v1/messages`, gửi Bearer token và `anthropic-version`, chỉ lấy block `text` |
| Dán URL Claude kết thúc bằng `/v1` hoặc `/v1/messages/` | Gọi đúng `/v1/messages`, không lặp đường dẫn |
| Claude chỉ trả thinking | Báo không có nội dung dịch, không hiển thị reasoning |
| Claude trả bản dịch bị cắt (`max_tokens`) | Báo cần chia nhỏ tin nhắn |
| Dán URL đầy đủ kết thúc bằng `/chat/completions/` | Chuẩn hóa thành Base URL, không lặp đường dẫn |
| URL HTTP, chứa tài khoản/mật khẩu, query hoặc fragment | Báo URL không hợp lệ, không gửi key |
| Lấy model | GET `/models` với Chat Completions hoặc `/v1/models` với Claude, hiển thị mọi ID API trả về, bỏ ID trùng hoặc thiếu |
| Model dùng được nhưng API không liệt kê | Giữ ô nhập model thủ công, tải danh sách không tự đổi model |
| Chọn model từ danh sách | Điền vào ô model đang dùng và lưu cấu hình |
| Bấm Test dịch với các ô vừa nhập | Dùng đúng giá trị trên popup, lưu trước khi test |
| Test thành công | Hiện model, câu mẫu và bản dịch |
| Chưa nhập key | Hiện lỗi trước khi xin quyền hoặc gọi API |
| Từ chối quyền tên miền mới | Hiện lỗi quyền truy cập, không gửi key |
| Lỗi HTTP 429 / mã 1113 | Hiện HTTP status, mã lỗi và thông báo; không retry lỗi số dư |
| Giới hạn đồng thời / mã 1302 | Retry có giới hạn và trả kết quả nếu lần sau thành công |
| API trả HTML hoặc danh sách model sai cấu trúc | Hiện lỗi dễ xác định, không báo thành công giả |
| API không phản hồi | Dừng sau 20 giây, hiện lỗi timeout, mở lại các nút |
| Thao tác trong lúc request chưa xong | Khóa key, URL, model và các nút; mở lại khi xong |
| Model GLM-5.3 | Không gửi tham số tắt thinking mà model không hỗ trợ |
| Cài mới | URL mặc định `https://api.z.ai/api/anthropic`, model `glm-4.5-air` (bản cài cũ đang dùng `glm-5.3-flash` tự chuyển 1 lần) |
| Dịch OpenAI | Giữ endpoint và model mặc định trước đây |

## Kết quả kiểm chứng

- 27 test tự động pass.
- Kiểm tra trực tiếp qua background thực với cùng key và model `glm-5.3-flash`: Claude `/api/anthropic/v1/messages` dịch thành công “Chào buổi sáng.”; `/api/anthropic/v1/models` trả 11 model; Chat Completions `/api/paas/v4/chat/completions` trả HTTP 429 / mã 1113. Vì vậy lỗi này có thể do endpoint không dùng được tài nguyên hiện có, không chứng minh tài khoản đã hết quota.
- Sau khi reload extension, lần mở popup hoặc dịch tiếp theo tự chuyển URL Z.AI chính thức cũ `/api/paas/v4` sang `https://api.z.ai/api/anthropic` và model `glm-5.3-flash`, giữ key đang dùng. Chuyển đổi chỉ chạy một lần; giữ URL tùy chỉnh và các lựa chọn thủ công về sau.
- Kiểm tra popup HTML/JS trong Chrome, nối `runtime.sendMessage` tới background thực và API Z.AI thật: lấy 11 model, chọn model, dịch câu mẫu, hiện lỗi 1113, chuẩn hóa URL, hiện lỗi thiếu key; không có JavaScript page error.
- Trong kiểm tra Chrome trên, storage và permissions là adapter kiểm thử. Chưa kiểm tra hộp thoại xin quyền Chrome trên extension đã cài hoặc dịch trong phiên Chatwork của người dùng.
- Danh sách `/models` là danh sách API công bố, không đảm bảo mọi model đều được tài khoản sử dụng; `glm-4.5-flash` dịch thành công nhưng không nằm trong danh sách này ở thời điểm kiểm tra.
- Rà lần hai: bổ sung test giới hạn đồng thời, timeout, hồi quy OpenAI và thay đổi cấu hình khi request đang chạy. Khóa các ô cấu hình khi chờ để tránh kết quả cũ hiển thị dưới URL/model mới.
