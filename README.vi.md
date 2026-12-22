<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="worktrans icon">

# worktrans

Dịch và tóm tắt tin nhắn Chatwork ngay trong cuộc trò chuyện.

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[English](README.md) · **Tiếng Việt**

<img src="docs/demo-vi.png" width="640" alt="Extension chạy trên trang mẫu, với tin nhắn giả và kết quả dịch soạn sẵn.">

<sub>Extension chạy trên trang mẫu, với tin nhắn giả và kết quả dịch soạn sẵn.</sub>

</div>

> [!IMPORTANT]
> Tự động dịch **bật** sẵn và dùng Google Translate. Sau khi cài, chỉ cần mở một phòng Chatwork là các tin đang tải trong phòng được gửi tới Google. Hãy đọc [Quyền riêng tư](#quyền-riêng-tư) trước khi dùng.

## Mục lục

- [Tính năng](#tính-năng)
- [Cài đặt](#cài-đặt)
- [Cập nhật](#cập-nhật)
- [Cấu hình](#cấu-hình)
- [Cách dùng](#cách-dùng)
- [Quyền riêng tư](#quyền-riêng-tư)
- [Phát triển](#phát-triển)
- [Phát hành](#phát-hành)
- [Đóng góp](#đóng-góp)
- [Giấy phép](#giấy-phép)

## Tính năng

- **Dịch tin nhắn.** Dịch từng tin bằng một nút, hoặc tự động dịch mọi tin. Link, ảnh và tệp đính kèm giữ nguyên.
- **Tóm tắt.** Hiện tóm tắt ngắn ngay dưới tin, kèm ảnh trong tin.
- **Soạn tin bằng ngôn ngữ của bạn.** Xem bản dịch trong lúc gõ, kèm bản dịch ngược để kiểm tra ý.
- **Dịch nhanh.** Dịch đoạn chữ bất kỳ trong khung riêng, không đụng tới ô chat.
- **Tự chọn công cụ dịch.** Google Translate, Gemini, OpenAI hoặc Z.AI.
- **Bảy ngôn ngữ.** Việt, Anh, Nhật, Trung (giản thể), Hàn, Pháp và Thái.

## Cài đặt

1. Tải `worktrans-vX.Y.Z.zip` ở [bản phát hành mới nhất](https://github.com/xtieume/worktrans/releases/latest).
2. Giải nén vào một thư mục cố định, ví dụ `worktrans`. Chrome nạp extension từ thư mục này nên đừng di chuyển hay xóa.
3. Mở `chrome://extensions`, bật **Developer mode** (Chế độ dành cho nhà phát triển).
4. Bấm **Load unpacked** (Tải tiện ích đã giải nén), chọn thư mục có file `manifest.json`.
5. Tải lại các tab Chatwork đang mở.

Muốn tắt tự động dịch trước, bấm biểu tượng worktrans và bỏ chọn **Tự động dịch tất cả tin nhắn** trước khi mở Chatwork.

## Cập nhật

1. Tải bản mới, thay toàn bộ file trong **đúng thư mục cũ**.
2. Mở `chrome://extensions`, bấm nút tải lại ở thẻ worktrans, rồi tải lại Chatwork.

> [!WARNING]
> Đừng bấm **Remove** (Xóa) và đừng nạp bản mới từ thư mục khác. Chrome sẽ coi đó là extension mới và bạn mất cài đặt.

## Cấu hình

Bấm biểu tượng worktrans trên thanh công cụ Chrome. Thay đổi được lưu ngay.

<img src="docs/popup.png" width="344" alt="Popup cài đặt worktrans với giá trị mặc định">

| Cài đặt | Ý nghĩa | Mặc định |
| --- | --- | --- |
| **Ngôn ngữ dịch mặc định** | Ngôn ngữ bạn đọc | Tiếng Việt |
| **Tự động dịch tất cả tin nhắn** | Dịch mọi tin mà không cần bấm nút | Bật |
| **Dịch ô soạn tin sang** | Ngôn ngữ đích cho tin đang soạn, hoặc **Tắt** | Tiếng Nhật |
| **Công cụ dịch** | Nơi thực hiện bản dịch | Google Translate |

### Công cụ dịch và khóa API

| Công cụ | Khóa API | Model mặc định | Dịch | Tóm tắt |
| --- | --- | --- | :---: | :---: |
| Google Translate | Không cần | – | Có | Không |
| Gemini | [Lấy khóa](https://aistudio.google.com/apikey) | `gemini-2.5-flash-lite` | Có | Có |
| OpenAI | [Lấy khóa](https://platform.openai.com/api-keys) | `gpt-4o-mini` | Có | Có |
| Z.AI (GLM) | [Lấy khóa](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | Có | Có |

- Nhà cung cấp có thể tính phí khi dùng API.
- Chọn Gemini hoặc OpenAI mà chưa nhập khóa thì tin được dịch bằng Google Translate.
- Với Z.AI, bạn có thể đổi URL API, lấy danh sách model và dịch thử. Chrome sẽ hỏi quyền khi URL dùng tên miền mới.

## Cách dùng

| Nút | Tác dụng |
| --- | --- |
| **Dịch** | Hiện bản dịch thay cho chữ gốc. Bấm **Xem bản gốc** để quay lại. |
| **Tóm tắt** | Hiện tóm tắt dưới tin. Bấm lần nữa để ẩn. |
| **Gửi bản dịch** | Thay nội dung đang soạn bằng bản dịch và **gửi ngay**. Thẻ trả lời, trích dẫn và To được giữ lại. |
| **Dịch nhanh** | Mở khung dịch riêng. |

Khi bạn gõ trong ô chat, bản dịch hiện phía trên kèm nút **Copy**. Dòng **Dịch ngược** dịch kết quả trở lại ngôn ngữ bạn đọc.

Phần trích dẫn trong tin không được dịch hay tóm tắt.

## Quyền riêng tư

worktrans không có máy chủ riêng. Extension gửi chữ thẳng từ trình duyệt tới công cụ dịch bạn chọn, theo điều khoản của nhà cung cấp đó. Nội dung được gửi gồm:

- **Khi bật tự động dịch:** chữ trong các tin đang tải ở phòng bạn mở và trong tin mới tới. Bạn không cần bấm gì.
- **Khi bấm Dịch hoặc Tóm tắt:** chữ trong tin đó.
- **Khi gõ trong ô chat hoặc khung Dịch nhanh:** nội dung đang gõ, kể cả khi bạn không gửi. Với ô chat, bản dịch cũng được gửi lại để dịch ngược.
- **Làm bối cảnh, chỉ với Gemini, OpenAI và Z.AI:** phần trích dẫn và tin đang được trả lời, nếu tin đó có trên trang. Tin đang soạn không trả lời hay trích dẫn ai thì dùng tối đa ba tin mới nhất trong phòng.

Ảnh và tệp đính kèm không được gửi tới công cụ dịch.

Khóa API và cài đặt lưu trong `chrome.storage.sync`. Chrome có thể đồng bộ chúng qua tài khoản Google nếu bạn bật đồng bộ.

Với phòng có thông tin mật, hãy tắt tự động dịch và đặt **Dịch ô soạn tin sang** thành **Tắt**.

## Phát triển

Extension viết bằng JavaScript thuần, không có bước build. Để sửa mã, clone repo rồi dùng **Load unpacked** với thư mục gốc.

| Đường dẫn | Vai trò |
| --- | --- |
| `manifest.json` | Manifest của extension |
| `content.js`, `content.css` | Nút bấm, đọc tin nhắn và công cụ soạn tin trên trang Chatwork |
| `background.js` | Gửi yêu cầu tới công cụ dịch |
| `api.js` | Giá trị mặc định của Z.AI và kiểm tra URL, dùng chung |
| `popup.html`, `popup.js` | Popup cài đặt |
| `tests/` | Test tự động |
| `.github/` | Workflow test và phát hành, script đóng gói |

Chạy test cần Node.js, Google Chrome, `zip` và `unzip`:

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## Phát hành

Mỗi lần push vào `main`, kể cả khi merge pull request, GitHub Actions chạy test. Test đạt thì tạo tag và GitHub Release kèm file extension đã đóng gói.

- Mặc định, số cuối của tag mới nhất tăng thêm một, ví dụ từ `v1.0.0` lên `v1.0.1`.
- Muốn chọn phiên bản, đặt `version` trong `manifest.json` thành số lớn hơn tag mới nhất.
- Phiên bản chỉ được ghi vào manifest trong file đóng gói. Không có gì được commit ngược lên `main`.

## Đóng góp

Bạn có thể báo lỗi và góp ý ở [Issues](https://github.com/xtieume/worktrans/issues). Khi sửa mã:

1. Tạo branch và giữ thay đổi gọn, đúng một việc.
2. Thêm hoặc cập nhật test, rồi chạy toàn bộ test.
3. Mở pull request vào `main`.

Đừng đưa khóa API, tên người thật hay tin nhắn Chatwork thật vào issue, test hoặc ảnh chụp.

## Giấy phép

Phát hành theo [Giấy phép MIT](LICENSE).

---

<sub>worktrans là dự án độc lập, không phải sản phẩm chính thức của Chatwork.</sub>
