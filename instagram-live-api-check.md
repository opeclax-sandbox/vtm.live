
## Làm rõ mô hình người dùng yêu cầu

Mô hình yêu cầu là: dùng tài khoản Instagram của chủ VITAMIN.LIVE làm nguồn; lấy tự động các video/livestream mà Instagram đang đề xuất hoặc đang thịnh hành trong feed của tài khoản đó; đưa các video về VITAMIN.LIVE để người xem xem công khai mà không cần đăng nhập Instagram.

Mô hình này **không thể triển khai bằng Instagram Graph API chính thức** vì:

- API không cung cấp feed cá nhân hóa của tài khoản, danh sách nội dung Instagram đang đề xuất cho tài khoản, hoặc danh sách video trong mục Explore/Reels theo sở thích của tài khoản.
- Quyền API chủ yếu cho phép truy cập dữ liệu do chính Instagram professional account đã cấp quyền tạo/quản lý; dữ liệu của tài khoản khác chỉ được phép trong một số endpoint công khai và phạm vi giới hạn.
- Instagram Live API trả metadata và `live_url` của broadcast đủ điều kiện, không trả luồng video CDN để tải xuống rồi phát lại trên player riêng.
- Tự động đăng nhập/scrape feed bằng cookie hoặc dùng private endpoint để tải hàng loạt video là không phải tích hợp API chính thức, dễ vi phạm điều khoản Instagram, quyền riêng tư, bản quyền và có thể làm tài khoản bị hạn chế.

## Phương án đúng luật có thể làm

1. **Kho nội dung do chủ sở hữu cấp quyền**: chủ VITAMIN.LIVE tải video trực tiếp lên object storage hoặc kết nối các tài khoản Instagram professional mà chủ sở hữu quản lý; chỉ import media do các account đó sở hữu/quản lý và lưu bằng chứng quyền sử dụng.
2. **Nguồn được cấp phép/creator submission**: creator gửi video hoặc cấp phép cho VITAMIN.LIVE; hệ thống kiểm duyệt rồi mới đưa vào feed công khai.
3. **Multistream live**: người phát gửi encoder vào VITAMIN.LIVE; media plane lưu/phát HLS hoặc WebRTC cho người xem không cần đăng nhập, đồng thời đẩy một nhánh RTMPS sang Instagram. Đây là hướng multistream thực tế, khác với việc lấy feed đề xuất Instagram làm nguồn.

Kết luận: có thể làm người xem VITAMIN.LIVE không cần đăng nhập, nhưng nguồn tự động “video Instagram đề xuất/hot” không thể lấy bằng API chính thức. Cần thay bằng nguồn do chủ sở hữu/các creator cấp quyền hoặc do VITAMIN.LIVE tự thu thập qua upload và hệ thống đề xuất riêng.
