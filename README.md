<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Biểu tượng Worktrans">

# Worktrans

Dịch, tóm tắt tin nhắn Chatwork và trò chuyện AI ngay trong thanh bên Chrome.

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Tiếng Việt** · [English](README.en.md) · [日本語](README.ja.md)

<a href="https://cdn.jsdelivr.net/gh/xtieume/worktrans@5fc5a59d7078ae9c77ac488f2d959a7a5baf3662/docs/worktrans-demo-vi.mp4"><img src="docs/worktrans-demo-vi.gif" width="800" alt="Video giới thiệu Worktrans: dịch và tóm tắt Chatwork, Dịch nhanh, popup sáng tối, 9 công cụ và chat AI ở thanh bên"></a>

[Xem video có âm thanh (32 giây)](https://cdn.jsdelivr.net/gh/xtieume/worktrans@5fc5a59d7078ae9c77ac488f2d959a7a5baf3662/docs/worktrans-demo-vi.mp4)

</div>

> [!IMPORTANT]
> Worktrans hỏi bạn trước khi tự động gửi bất cứ nội dung nào. Khi bạn chưa bật tự động dịch, nội dung chỉ được gửi lúc bạn bấm. Xem [Quyền riêng tư](#quyền-riêng-tư) trước khi dùng.

## Tính năng

- **Dịch tin nhắn Chatwork.** Dịch từng tin bằng một nút, hoặc tự động dịch mọi tin. Link, ảnh và tệp đính kèm giữ nguyên.
- **Tóm tắt tin nhắn.** Hiện tóm tắt ngắn ngay dưới tin, kèm ảnh đính kèm.
- **Gợi ý trả lời (tắt sẵn, cần công cụ AI).** Đề xuất các câu trả lời ngắn theo ngôn ngữ ở ô **Dịch bản nháp sang**, kèm nghĩa bằng ngôn ngữ của bạn.
- **Soạn tin bằng ngôn ngữ của bạn.** Xem bản dịch ngay khi gõ (hoặc khi bấm, nếu chưa bật tự động dịch), kèm bản dịch ngược để đối chiếu ý.
- **Dịch nhanh.** Dịch đoạn chữ bất kỳ trong khung riêng, chọn ngôn ngữ đích ngay trên khung, không đụng tới ô chat.
- **Tải lại là có ngay.** Bản dịch, tóm tắt và gợi ý đã có được lưu trên máy tối đa 7 ngày, nên mở lại phòng chat không phải chờ hay tốn thêm lượt gọi. Muốn làm lại, giữ Shift rồi bấm **Xem bản gốc** hoặc **Tóm tắt**.
- **Thông báo gọn.** Khi có việc cần chú ý, Worktrans hiện thông báo nhỏ ở góc trang, không chặn thao tác.
- **Chat AI ở thanh bên (Chrome Side Panel).** Dùng trên mọi trang web với công cụ AI bạn đã chọn; đính kèm **Đoạn đã chọn** hoặc **Trang hiện tại** khi cần, mặc định `Enter` xuống dòng và `Shift+Enter` gửi (có ô tích **Enter để gửi** ngay trên khung nhập), lịch sử tự xóa khi đóng Chrome.
- **Linh hoạt công cụ AI.** Chọn giữa **Trực tuyến & API** (Google Translate, Gemini, OpenAI, Anthropic API, OpenCode Go, OpenAI tùy chỉnh) hoặc **Tài khoản trên máy** (Claude Code, Codex, Cursor) với tùy chọn **Tự chuyển khi hết hạn mức** và **Mức suy luận**.
- **Giao diện sáng/tối & 7 ngôn ngữ dịch.** Dịch Việt, Anh, Nhật, Trung (giản thể), Hàn, Pháp và Thái. Giao diện hỗ trợ Tiếng Việt, English và 日本語.

<p align="center">
  <img src="docs/demo-vi.png" width="640" alt="Worktrans dịch và tóm tắt tin nhắn trên Chatwork">
</p>

<p align="center">
  <img src="docs/quick-vi.png" width="640" alt="Khung Dịch nhanh với menu chọn ngôn ngữ đích">
</p>

## Cài đặt

1. Tải `worktrans-vX.Y.Z.zip` ở [bản phát hành mới nhất](https://github.com/xtieume/worktrans/releases/latest).
2. Giải nén vào một thư mục cố định. Chrome nạp extension từ thư mục này nên đừng di chuyển hay xóa.
3. Mở `chrome://extensions`, bật **Developer mode** (Chế độ dành cho nhà phát triển).
4. Bấm **Load unpacked** (Tải tiện ích đã giải nén), chọn thư mục chứa `manifest.json`.
5. Tải lại tab Chatwork. Worktrans sẽ hỏi bạn muốn tự động dịch hay chỉ dịch khi bấm. Bạn có thể đổi lại trong popup.

**Khi cập nhật:** chép đè toàn bộ file bản mới vào **đúng thư mục cũ**, bấm nút tải lại ở thẻ Worktrans trong `chrome://extensions`, rồi tải lại Chatwork. Nếu dùng tài khoản trên máy, chạy lại `node native/install.mjs` trong thư mục đó. Không bấm **Remove** hay nạp từ thư mục khác để tránh mất cài đặt.

## Cấu hình

Bấm biểu tượng Worktrans trên thanh công cụ Chrome (hoặc nút **Cài đặt** ngay trong Side Panel). Mọi thay đổi được lưu ngay.

<p align="center">
  <img src="docs/popup-vi.png" width="32%" alt="Popup nền sáng">
  <img src="docs/popup-dark-vi.png" width="32%" alt="Popup nền tối">
  <img src="docs/tools-vi.png" width="32%" alt="Trang Công cụ với tài khoản trên máy và các API">
</p>

Khi chưa chọn thủ công, hai ô ngôn ngữ tự đi theo ngôn ngữ giao diện: Tiếng Việt dịch sang Việt và nháp sang Nhật; English dịch sang Anh và nháp sang Nhật; 日本語 dịch sang Nhật và nháp sang Việt.

### Trực tuyến & API

| Công cụ | API key | Model mặc định | Tóm tắt, gợi ý & Chat |
| --- | --- | --- | :---: |
| Google Translate | Không cần | – | Không |
| Gemini | [Lấy key](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | Có |
| OpenAI | [Lấy key](https://platform.openai.com/api-keys) | `gpt-6-luna` | Có |
| Anthropic API: Z.AI (GLM) | [Lấy key](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | Có |
| Anthropic API: Anthropic (Claude) | [Lấy key](https://platform.claude.com/settings/keys) | `claude-haiku-5-5` | Có |
| OpenCode Go | [Lấy key](https://opencode.ai/console) | `glm-5.3-flash` | Có |
| OpenAI tùy chỉnh / Base URL riêng | Từ nhà cung cấp | – | Có |

- Nhà cung cấp API có thể tính phí theo mức sử dụng.
- Gemini và OpenAI khi chưa nhập key vẫn dịch bằng Google Translate.
- Chrome sẽ hỏi quyền truy cập trước khi kết nối tới tên miền ngoài danh sách mặc định.
- Bấm **Dịch thử** sau khi cấu hình để kiểm tra kết nối.

### Tài khoản trên máy

Dùng trực tiếp tài khoản đã đăng nhập sẵn trên máy (**Claude Code**, **Codex**, **Cursor**), không cần API key. Có thể bật **Tự chuyển khi hết hạn mức** và chỉ định rõ các tài khoản khác có được phép nhận nội dung thay thế hay không.

1. Cài [Node.js](https://nodejs.org) 22 trở lên.
2. Cài ít nhất một công cụ rồi đăng nhập trong Terminal (macOS) hoặc PowerShell / Command Prompt (Windows):

   | Công cụ | Cài đặt | Đăng nhập |
   |---|---|---|
   | Claude Code | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
   | Codex | `npm install -g @openai/codex` | `codex login` |
   | Cursor (Cursor CLI) | macOS: `curl https://cursor.com/install -fsS \| bash`<br>Windows (PowerShell): `irm 'https://cursor.com/install?win32=true' \| iex` | `agent login` |

3. Chuẩn bị thư mục `native`. Thư mục này có trong file ZIP ở [bản phát hành mới nhất](https://github.com/xtieume/worktrans/releases/latest), nên nếu bạn cài Worktrans từ Chrome Web Store, hãy tải ZIP đó và giải nén vào một thư mục cố định.
4. Mở Terminal tại thư mục vừa giải nén, chạy lệnh hiện trong popup ở mục **Tài khoản trên máy**. Lệnh đã có sẵn ID extension của bạn:

   ```sh
   node native/install.mjs --extension-id <ID>
   ```

5. Mở popup Worktrans, bấm vào công cụ đang dùng, chọn tài khoản ở mục **Tài khoản trên máy** rồi bấm **Dịch thử**.

Lệnh này chỉ cấp quyền cho ID bạn nhập và bản Worktrans trên Chrome Web Store, đồng thời giữ các ID đã thêm trước đó. Nếu chuyển thư mục sang chỗ khác, hãy chạy lại bước 4.

> [!WARNING]
> **Cursor:** nếu tài khoản Cursor có bật plugin, hook hoặc MCP, chúng có thể đọc được nội dung bạn gửi. Hãy tắt chúng hoặc chọn tài khoản khác trước khi dùng với nội dung riêng tư.

> [!NOTE]
> Tính năng **Tài khoản trên máy** hiện hỗ trợ **macOS** (đã kiểm thử trực tiếp) và **Windows** (được kiểm tra tự động qua CI, chưa kiểm thử trực tiếp trên máy thật); **Linux** chưa được hỗ trợ.

## Cách dùng

| Thao tác | Tác dụng |
| --- | --- |
| **Dịch** | Thay tin nhắn bằng bản dịch. Bấm **Xem bản gốc** để quay lại. |
| **Tóm tắt** | Hiện hoặc ẩn tóm tắt ngay dưới tin nhắn. |
| **Một câu gợi ý** | Chèn câu gợi ý vào sau bản nháp trong ô chat, không tự gửi. Bạn tự điền chỗ `＿＿`. |
| **Gửi bản dịch** | Thay bản nháp bằng bản dịch và **gửi đi ngay**. Khi chưa bật tự động dịch, lần bấm đầu hiện bản dịch để bạn xem, lần bấm sau mới gửi. |
| **Dịch nhanh** | Mở khung dịch tự do. Bấm tên ngôn ngữ trên khung để đổi ngôn ngữ đích. |
| **Mở chat** | Mở Chrome Side Panel để hỏi đáp, tóm tắt trang hoặc giải thích đoạn đang bôi đen. |

<p align="center">
  <img src="docs/sidepanel-vi.png" width="40%" alt="Side Panel tóm tắt trang và trả lời câu hỏi">
  <img src="docs/sidepanel-dark-vi.png" width="40%" alt="Side Panel nền tối với menu chọn ngôn ngữ">
</p>

- Trong popup, bỏ tích **Có tóm tắt** để ẩn nút **Tóm tắt**, bỏ tích **Dùng bối cảnh hội thoại** để không gửi kèm tin liên quan khi dịch và gợi ý.
- Phần trích dẫn trong tin Chatwork không bị dịch hay tóm tắt lại.
- Tên riêng (người, công ty, nhóm) và mã hiệu được giữ nguyên theo nguyên bản.

## Quyền riêng tư

Worktrans không có máy chủ trung gian. Trình duyệt gửi trực tiếp nội dung tới công cụ bạn chọn theo điều khoản của nhà cung cấp đó.

- **Không tự động gửi gì khi bạn chưa đồng ý.** Lần đầu mở Chatwork hoặc popup, Worktrans cho biết nội dung nào sẽ được gửi, gửi tới công cụ nào, rồi để bạn chọn. Đóng câu hỏi không có nghĩa là đồng ý.
- **Nếu bạn bật tự động dịch:** mọi tin đã tải trong phòng Chatwork đang mở được gửi đi tự động.
- **Bản nháp khi đó cũng được gửi trong lúc bạn gõ** (kể cả khi chưa bấm gửi) nếu bật **Dịch bản nháp sang**.
- **Gợi ý trả lời** gửi thêm tin của người khác trên màn hình, chỉ khi bạn đã cho phép tự động gửi và bật mục này.
- **Nếu bạn chọn "Chỉ dịch khi tôi bấm":** nội dung chỉ được gửi khi bạn bấm **Dịch**, **Tóm tắt**, **Gửi bản dịch**, hoặc nhập vào khung Dịch nhanh hay Side Panel.
- **Side Panel chat:** chỉ gửi nội dung bạn nhập; chỉ gửi thêm nội dung trang web hoặc đoạn văn bản khi bạn bấm đính kèm (hiển thị chip rõ ràng và gỡ được trước khi gửi). Lịch sử chat chỉ lưu trong phiên Chrome hiện tại (`chrome.storage.session`).
- **Ảnh và tệp đính kèm không được gửi đi.**
- **Kết quả đã dịch, tóm tắt và gợi ý** lưu trên máy bạn (`chrome.storage.local`), tối đa 500 mục và 7 ngày. Chữ bạn gõ trong ô chat, Dịch nhanh và mọi thứ trong cửa sổ ẩn danh không được lưu.
- **Cursor CLI** tự ghi phiên chạy ra một thư mục tạm; Worktrans xóa thư mục đó ngay sau mỗi lượt.
- **API key và cài đặt** lưu trong `chrome.storage.sync`; mỗi key chỉ gửi đúng tới nhà cung cấp tương ứng.
- Để ngừng mọi gửi tự động trên Chatwork, mở popup, bấm **Đổi** ở dòng ghi nội dung tự động gửi rồi chọn **Chỉ dịch khi tôi bấm**.

## Phát triển

Extension viết bằng JavaScript thuần, không cần bước build: clone repo rồi dùng **Load unpacked** với thư mục gốc. Chạy test tự động:

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## Giấy phép

Phát hành theo [Giấy phép MIT](LICENSE).

---

<sub>Worktrans là dự án độc lập, không phải sản phẩm chính thức của Chatwork.</sub>
