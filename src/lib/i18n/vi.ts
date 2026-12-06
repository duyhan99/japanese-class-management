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
    welcomeJa: 'ようこそ',
  },
  common: {
    loading: 'Đang tải…',
    save: 'Lưu',
    cancel: 'Hủy',
    back: 'Quay lại',
    copy: 'Sao chép',
    copied: 'Đã sao chép',
    genericError: 'Đã có lỗi xảy ra. Vui lòng thử lại.',
    comingSoon: 'Sẽ có ở các giai đoạn tiếp theo.',
    showPassword: 'Hiện mật khẩu',
    hidePassword: 'Ẩn mật khẩu',
  },
  errorPage: {
    title: 'Không tải được trang',
    body: 'Máy chủ gặp lỗi khi tải trang này. Hãy thử lại; nếu vẫn lỗi, báo cho người quản trị kèm mã lỗi bên dưới.',
    retry: 'Thử lại',
    home: 'Về trang chủ',
    code: (digest: string) => `Mã lỗi: ${digest}`,
  },
  status: {
    active: 'Đang hoạt động',
    inactive: 'Đã khóa',
    mustChangePassword: 'Chờ đổi mật khẩu',
    noAccount: 'Chưa có tài khoản',
  },
  auth: {
    signIn: 'Đăng nhập',
    signOut: 'Đăng xuất',
    email: 'Email',
    password: 'Mật khẩu',
    signingIn: 'Đang đăng nhập…',
    invalidCredentials: 'Email hoặc mật khẩu không đúng.',
    invalidInput: 'Vui lòng nhập email hợp lệ và mật khẩu.',
    accountInactive: 'Tài khoản đã bị khóa. Hãy liên hệ cô giáo.',
    forgotPassword: 'Quên mật khẩu? Hãy nhắn cô giáo để được đặt lại.',
  },
  changePassword: {
    title: 'Đặt mật khẩu mới',
    greeting: (name: string) => `Chào ${name}, hãy đặt mật khẩu mới`,
    intro: 'Mật khẩu cô giáo đưa chỉ dùng cho lần đầu. Đặt mật khẩu riêng để tiếp tục.',
    newPassword: 'Mật khẩu mới',
    confirmPassword: 'Nhập lại mật khẩu mới',
    ruleLength: 'Ít nhất 10 ký tự',
    ruleMatch: 'Hai lần nhập trùng nhau',
    submit: 'Lưu và tiếp tục',
    saving: 'Đang lưu…',
    tooShort: 'Mật khẩu cần ít nhất 10 ký tự.',
    tooLong: 'Mật khẩu tối đa 72 ký tự.',
    mismatch: 'Hai lần nhập chưa trùng nhau.',
    samePassword: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
    weakPassword: 'Mật khẩu quá dễ đoán. Hãy chọn mật khẩu khác.',
    reauthRequired: 'Phiên đăng nhập đã cũ. Hãy đăng xuất, đăng nhập lại rồi đổi mật khẩu.',
    footnote: 'Không chia sẻ mật khẩu với ai. Nếu quên, cô giáo sẽ đặt lại cho bạn.',
  },
  teacher: {
    nav: {
      label: 'Menu giáo viên',
      dashboard: 'Tổng quan',
      students: 'Học viên',
      changePassword: 'Đổi mật khẩu',
    },
    brand: 'Lớp tiếng Nhật',
    dashboard: {
      title: 'Tổng quan',
      greeting: (name: string) => `Chào ${name}`,
      upcoming:
        'Lịch học, điểm danh và học phí sẽ xuất hiện ở đây khi các giai đoạn tiếp theo hoàn thành.',
      manageStudents: 'Quản lý tài khoản học viên',
    },
  },
  accounts: {
    title: 'Học viên',
    intro:
      'Tạo tài khoản cho học viên với mật khẩu tạm. Đưa mật khẩu tạm trực tiếp cho học viên; lần đầu đăng nhập, học viên phải đặt mật khẩu mới.',
    create: {
      heading: 'Tạo tài khoản học viên',
      fullName: 'Họ và tên',
      email: 'Email đăng nhập',
      submit: 'Tạo tài khoản',
      submitting: 'Đang tạo…',
      invalidName: 'Họ và tên cần từ 1 đến 100 ký tự.',
      invalidEmail: 'Email không hợp lệ.',
      emailTaken: 'Email này đã có tài khoản.',
      success: (name: string) => `Đã tạo tài khoản cho ${name}.`,
    },
    tempPassword: {
      label: 'Mật khẩu tạm',
      note: 'Chỉ hiển thị một lần. Hãy gửi cho học viên ngay, rồi đóng thông báo này.',
    },
    list: {
      heading: 'Danh sách tài khoản',
      empty: 'Chưa có học viên nào.',
      name: 'Họ và tên',
      email: 'Email',
      status: 'Trạng thái',
      actions: 'Thao tác',
    },
    actions: {
      resetPassword: 'Đặt lại mật khẩu',
      resetDone: (name: string) => `Đã đặt lại mật khẩu cho ${name}.`,
      deactivate: 'Khóa tài khoản',
      deactivated: (name: string) => `Đã khóa tài khoản của ${name}.`,
      reactivate: 'Mở khóa',
      reactivated: (name: string) => `Đã mở khóa tài khoản của ${name}.`,
      notAllowed: 'Bạn không có quyền thực hiện thao tác này.',
    },
  },
  student: {
    nav: {
      label: 'Điều hướng chính',
      home: 'Trang chủ',
      account: 'Tôi',
    },
    home: {
      greeting: (name: string) => `Chào ${name}`,
      nextSessionTitle: 'Buổi học tiếp theo',
      nextSessionEmpty: 'Lịch học sẽ hiển thị ở đây khi cô giáo xếp lớp cho bạn.',
    },
    account: {
      title: 'Tài khoản',
      name: 'Họ và tên',
      email: 'Email',
      changePassword: 'Đổi mật khẩu',
    },
  },
} as const;

export type Dictionary = typeof vi;
