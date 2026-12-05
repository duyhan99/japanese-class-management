/**
 * Vietnamese UI strings (OD-26). All user-facing text comes from here, not
 * inline literals, so another language can be added later without refactoring.
 * No i18n library until a second language is approved.
 *
 * Add keys by domain. Keep values plain strings; use small functions for
 * strings with parameters.
 */
export const vi = {
  app: {
    name: 'Quản lý lớp tiếng Nhật',
    tagline: 'Lịch học, điểm danh và học phí ở một nơi.',
  },
  common: {
    loading: 'Đang tải…',
    save: 'Lưu',
    cancel: 'Hủy',
    back: 'Quay lại',
    genericError: 'Đã có lỗi xảy ra. Vui lòng thử lại.',
  },
  auth: {
    signIn: 'Đăng nhập',
    signOut: 'Đăng xuất',
    email: 'Email',
    password: 'Mật khẩu',
    signingIn: 'Đang đăng nhập…',
    invalidCredentials: 'Email hoặc mật khẩu không đúng.',
    invalidInput: 'Vui lòng nhập email hợp lệ và mật khẩu.',
    signedInAs: (email: string) => `Đã đăng nhập: ${email}`,
  },
  spike: {
    title: 'Kiểm tra triển khai (Phase 1)',
    description:
      'Trang tạm để đo độ trễ và kiểm tra đăng nhập, server action trên môi trường thật. Sẽ gỡ bỏ ở Phase 2.',
    serverTime: 'Giờ máy chủ (giờ Việt Nam)',
    dbRoundTrip: 'Thời gian gọi CSDL khi tải trang',
    runAction: 'Chạy server action',
    actionResult: (ms: number, at: string) => `Server action OK — CSDL ${ms} ms, lúc ${at}`,
    actionFailed: 'Server action thất bại.',
    ms: (ms: number) => `${ms} ms`,
  },
} as const;

export type Dictionary = typeof vi;
