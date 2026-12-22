# worktrans

Extension Chrome thêm nút **Dịch** và **Tóm tắt** vào từng tin nhắn trên Chatwork, và dịch tin bạn đang soạn.

> Khi mới cài, tự động dịch đang **bật** và công cụ dịch là Google Translate. Mở Chatwork là tin nhắn trong phòng được gửi tới Google để dịch. Xem [Quyền riêng tư](#quyền-riêng-tư) trước khi dùng.

## Cài đặt

1. Tải `worktrans-vX.Y.Z.zip` ở trang [Releases](https://github.com/xtieume/worktrans/releases/latest).
2. Giải nén vào một thư mục cố định, ví dụ `worktrans`. Đừng xóa hay di chuyển thư mục này sau khi cài.
3. Mở `chrome://extensions`, bật **Developer mode**.
4. Bấm **Load unpacked**, chọn thư mục có file `manifest.json`.
5. Tải lại trang Chatwork.

Muốn tắt tự động dịch trước khi mở Chatwork: bấm biểu tượng worktrans, bỏ chọn **Tự động dịch tất cả tin nhắn**.

## Cập nhật mà giữ cài đặt

1. Tải bản mới, thay toàn bộ file trong **đúng thư mục cũ** bằng file mới.
2. Ở `chrome://extensions`, bấm nút tải lại của worktrans, rồi tải lại trang Chatwork.

Đừng bấm **Remove** và đừng nạp từ thư mục khác: Chrome sẽ coi là extension mới và mất cài đặt.

## Chọn công cụ dịch

Bấm biểu tượng worktrans để đổi. Cài đặt được lưu ngay.

| Công cụ | Khóa API | Dịch | Tóm tắt |
| --- | --- | --- | --- |
| Google Translate (mặc định) | Không cần | Có | Không |
| Gemini | [Lấy khóa](https://aistudio.google.com/apikey) | Có | Có |
| OpenAI | [Lấy khóa](https://platform.openai.com/api-keys) | Có | Có |
| Z.AI (GLM) | [Lấy khóa](https://z.ai/manage-apikey/apikey-list) | Có | Có |

- Dùng khóa API có thể mất phí theo nhà cung cấp.
- Chọn Gemini hoặc OpenAI mà chưa nhập khóa thì tin vẫn được dịch bằng Google Translate.
- Z.AI cho đổi URL API, lấy danh sách model và có nút **Test dịch**. Dùng URL ở tên miền khác thì Chrome sẽ hỏi quyền truy cập.
- Ngôn ngữ hỗ trợ: Việt, Anh, Nhật, Trung (giản thể), Hàn, Pháp, Thái.

## Cách dùng

- **Dịch**: hiện bản dịch thay cho chữ gốc, giữ nguyên ảnh và tệp. Bấm **Xem bản gốc** để quay lại.
- **Tóm tắt**: hiện tóm tắt ngay dưới tin, kèm ảnh trong tin. Bấm lần nữa để ẩn.
- **Dịch ô soạn**: gõ trong ô chat, bản dịch hiện phía trên cùng bản dịch ngược để kiểm tra ý. Mặc định dịch sang tiếng Nhật; đổi ngôn ngữ hoặc tắt trong popup.
- **Gửi bản dịch**: thay nội dung đang gõ bằng bản dịch rồi **gửi ngay**, giữ thẻ trả lời, trích dẫn và To.
- **Dịch nhanh**: mở khung dịch riêng, không đụng tới ô chat.

Phần trích dẫn trong tin không được dịch hay tóm tắt.

## Quyền riêng tư

Extension gửi nội dung thẳng tới công cụ dịch bạn chọn, không qua máy chủ của dự án này. Nơi nhận xử lý dữ liệu theo chính sách của họ. Nội dung được gửi gồm:

- **Tự động dịch đang bật**: nội dung các tin đang tải trong phòng bạn mở và tin mới tới, không cần bấm nút.
- **Bấm Dịch hoặc Tóm tắt**: nội dung tin đó.
- **Ô soạn và Dịch nhanh**: nội dung đang gõ, kể cả khi chưa gửi. Với ô soạn, bản dịch cũng được gửi lại để dịch ngược.
- **Bối cảnh, chỉ với Gemini, OpenAI và Z.AI**: phần trích dẫn trong tin cần dịch và tin mà nó trả lời, nếu đang hiện trên trang. Với ô soạn là tin đang trả lời hoặc trích dẫn; nếu không có thì là tối đa 3 tin cuối trong phòng.

Extension không gửi file ảnh hay tệp đính kèm tới công cụ dịch.

Khóa API và cài đặt lưu trong `chrome.storage.sync`, nên có thể đồng bộ qua tài khoản Google nếu Chrome đang bật đồng bộ.

Nếu phòng có thông tin mật, hãy tắt tự động dịch và đặt **Dịch ô soạn tin sang** thành **Tắt**.

## Chạy test

Cần Node.js, Google Chrome, `zip` và `unzip`.

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## Phát hành

Mỗi lần merge vào `main`, GitHub Actions chạy test rồi tạo tag, GitHub Release và file zip. Test lỗi thì không phát hành.

- Mặc định tăng số cuối từ tag mới nhất, ví dụ `v1.0.0` thành `v1.0.1`.
- Muốn chọn số khác: sửa `version` trong `manifest.json` thành số lớn hơn tag mới nhất, ví dụ `1.1.0`.
- Số phiên bản chỉ được ghi vào file zip, không commit ngược lên `main`.
