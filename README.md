<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="worktrans icon">

# worktrans

Dịch và tóm tắt tin nhắn Chatwork ngay trong cuộc trò chuyện.

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Tiếng Việt** · [English](README.en.md) · [日本語](README.ja.md)

<img src="docs/demo-vi.png" width="640" alt="Extension chạy trên trang mẫu, với tin nhắn giả và kết quả soạn sẵn.">

<sub>Extension chạy trên trang mẫu, với tin nhắn giả và kết quả soạn sẵn.</sub>

</div>

> [!IMPORTANT]
> Tự động dịch **bật** sẵn và dùng Google Translate. Sau khi cài, chỉ cần mở một phòng Chatwork là các tin đang tải trong phòng được gửi tới Google. Hãy đọc [Quyền riêng tư](#quyền-riêng-tư) trước khi dùng.

## Tính năng

- **Dịch tin nhắn.** Dịch từng tin bằng một nút, hoặc tự động dịch mọi tin. Link, ảnh và tệp đính kèm giữ nguyên.
- **Tóm tắt.** Hiện tóm tắt ngắn ngay dưới tin, kèm ảnh trong tin.
- **Gợi ý trả lời (tắt sẵn, cần công cụ AI).** Các câu trả lời ngắn theo ngôn ngữ ở ô **Dịch bản nháp sang**, kèm nghĩa bằng ngôn ngữ của bạn, hiện ngay dưới tin của người khác.
- **Soạn tin bằng ngôn ngữ của bạn.** Xem bản dịch trong lúc gõ, kèm bản dịch ngược để kiểm tra ý.
- **Dịch nhanh.** Dịch đoạn chữ bất kỳ trong khung riêng, không đụng tới ô chat.
- **Tự chọn công cụ dịch.** Google Translate, Gemini, OpenAI, hoặc dịch vụ hỗ trợ định dạng API của Anthropic hay OpenAI.
- **Dịch bảy ngôn ngữ.** Việt, Anh, Nhật, Trung (giản thể), Hàn, Pháp và Thái. Giao diện có tiếng Việt, Anh và Nhật.

## Cài đặt

1. Tải `worktrans-vX.Y.Z.zip` ở [bản phát hành mới nhất](https://github.com/xtieume/worktrans/releases/latest).
2. Giải nén vào một thư mục cố định. Chrome nạp extension từ thư mục này nên đừng di chuyển hay xóa.
3. Mở `chrome://extensions`, bật **Developer mode** (Chế độ dành cho nhà phát triển).
4. Bấm **Load unpacked** (Tải tiện ích đã giải nén), chọn thư mục có file `manifest.json`.
5. Nếu không muốn tự động dịch, bấm biểu tượng worktrans và tắt ngay lúc này. Sau đó tải lại các tab Chatwork đang mở.

**Khi cập nhật,** chép đè toàn bộ file của bản mới vào **đúng thư mục cũ**, bấm nút tải lại ở thẻ worktrans trong `chrome://extensions`, rồi tải lại Chatwork. Đừng bấm **Remove** (Xóa) hay nạp từ thư mục khác, nếu không bạn sẽ mất cài đặt.

## Cấu hình

Bấm biểu tượng worktrans trên thanh công cụ Chrome. Thay đổi được lưu ngay.

<img src="docs/popup-vi.png" width="520" alt="Popup cài đặt worktrans với giá trị mặc định">

Khi bạn chưa chọn, hai ô ngôn ngữ đi theo ngôn ngữ giao diện: giao diện tiếng Việt thì tin dịch sang tiếng Việt và bản nháp sang tiếng Nhật, tiếng Anh thì Anh và Nhật, tiếng Nhật thì Nhật và Việt. Nếu cần ngôn ngữ khác, hãy đổi **Dịch và tóm tắt sang** và **Dịch bản nháp sang**. Ai dùng từ trước bản 1.0.8 vẫn giữ nguyên ngôn ngữ cũ.

| Công cụ | API key | Model mặc định | Tóm tắt và bối cảnh |
| --- | --- | --- | :---: |
| Google Translate | Không cần | – | Không |
| Gemini | [Lấy key](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | Có |
| OpenAI | [Lấy key](https://platform.openai.com/api-keys) | `gpt-6-luna` | Có |
| Tương thích Anthropic: Z.AI (GLM) | [Lấy key](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | Có |
| Tương thích Anthropic: Anthropic (Claude) | [Lấy key](https://platform.claude.com/settings/keys) | `claude-haiku-5-5` | Có |
| Tương thích Anthropic hoặc OpenAI: Base URL của bạn | Từ nhà cung cấp | – | Có |

- Nhà cung cấp có thể tính phí khi dùng API.
- Gemini và OpenAI chưa có key thì vẫn dịch bằng Google Translate.
- Chrome hỏi quyền trước khi extension kết nối tới địa chỉ ngoài danh sách có sẵn, kể cả Anthropic.
- Trong các công cụ AI, mới chỉ Z.AI được thử với dịch vụ thật, ở phiên bản trước. Các công cụ khác mới được kiểm tra với phản hồi giả lập, nên hãy bấm **Dịch thử** ở mục nào có nút này.

## Cách dùng

| Nút | Tác dụng |
| --- | --- |
| **Dịch** | Thay nội dung bằng bản dịch. Bấm **Xem bản gốc** để quay lại. |
| **Tóm tắt** | Hiện hoặc ẩn tóm tắt dưới tin nhắn. |
| **Một câu gợi ý** | Thêm câu đó vào sau bản nháp trong ô chat, không bao giờ tự gửi. Bạn tự điền chỗ ＿＿. |
| **Gửi bản dịch** | Thay bản nháp bằng bản dịch và **gửi đi ngay**. |
| **Dịch nhanh** | Mở khung dịch riêng. |

- Dịch nhanh dịch sang ngôn ngữ ở ô **Dịch và tóm tắt sang**. Đoạn đã ở ngôn ngữ đó thì được dịch sang ngôn ngữ ở ô **Dịch bản nháp sang**.
- Phần trích dẫn trong tin không được dịch hay tóm tắt.

## Quyền riêng tư

worktrans không có máy chủ riêng. Trình duyệt gửi thẳng nội dung tới công cụ bạn chọn, và điều khoản của nhà cung cấp đó được áp dụng.

- **Tự động dịch bật sẵn.** Mọi tin đã tải trong phòng bạn mở đều được gửi đi mà không cần bấm nút.
- **Bản nháp được gửi trong lúc bạn gõ,** kể cả khi bạn không gửi tin. Điều này áp dụng cho ô chat và khung dịch nhanh.
- **Gợi ý trả lời tự gửi tin của người khác** khi tin dừng trên màn hình, sau khi bạn bật tính năng này.
- **Công cụ AI nhận thêm bối cảnh:** phần trích dẫn và tin được trả lời. Bản nháp không có hai phần này thì dùng tối đa ba tin gần nhất trong phòng.
- **Ảnh và tệp không được gửi đi.**
- **API key và cài đặt nằm trong `chrome.storage.sync`,** Chrome có thể đồng bộ qua tài khoản Google của bạn. Mỗi key chỉ được gửi tới nhà cung cấp mà bạn đã nhập key đó.
- **Để ngừng gửi tự động,** tắt **Tự động dịch** và **Gợi ý trả lời**, rồi đặt **Dịch bản nháp sang** thành **Tắt**.

## Phát triển

Extension viết bằng JavaScript thuần, không có bước build: clone repo rồi dùng **Load unpacked** với thư mục gốc. Chạy test cần Node.js, Google Chrome, `zip` và `unzip`:

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## Giấy phép

Phát hành theo [Giấy phép MIT](LICENSE).

---

<sub>worktrans là dự án độc lập, không phải sản phẩm chính thức của Chatwork.</sub>
