export const CACHE_TTL = 60

// src/libs/errors/error-codes.ts
export const ERROR_STATUS = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
  TOO_MANY_REQUESTS: 429,
} as const;

export const ERROR_MESSAGE = {
  USER_NOT_FOUND: 'Không tìm thấy người dùng',
  USER_ALREADY_EXISTS: 'Người dùng đã tồn tại',
  USER_INVALID_PASSWORD: 'Mật khẩu không hợp lệ',
  UNAUTHORIZED: 'Chưa xác thực',
  FORBIDDEN: 'Không có quyền truy cập',
  TOKEN_EXPIRED: 'Token đã hết hạn',
  TOKEN_INVALID: 'Token không hợp lệ',
  INTERNAL_ERROR: 'Lỗi hệ thống',
  VALIDATION_ERROR: 'Dữ liệu không hợp lệ',
  NOT_FOUND: 'Không tìm thấy dữ liệu',
  BAD_REQUEST: 'Yêu cầu không hợp lệ',
  TOO_MANY_REQUESTS: 'Quá giới hạn request, vui lòng thử lại sau',
  EMAIL_ALREADY_EXISTS: 'Email này đã tồn tại',
  INVALID_STATE: 'Trạng thái không tồn tại',
  OTP_INVALID: 'Mã OTP không hợp lệ hoặc đã hết hạn',
  OTP_SENT: 'Mã OTP đã được gửi tới email mới',
  OTP_SENT_SMS: 'Mã OTP đã được gửi tới số điện thoại mới',
  PHONE_ALREADY_EXISTS: 'Số điện thoại này đã tồn tại',
  SMS_SEND_FAILED: 'Gửi SMS thất bại',
} as const;
