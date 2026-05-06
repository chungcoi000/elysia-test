export function otpEmailChangeTemplate(otp: string) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Xác nhận đổi email</h2>
      <p>Mã OTP của bạn là:</p>
      <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; text-align: center; padding: 16px; background: #f4f4f4; border-radius: 8px;">
        ${otp}
      </div>
      <p>Mã này có hiệu lực trong <strong>10 phút</strong>.</p>
      <p>Nếu bạn không yêu cầu đổi email, hãy bỏ qua email này.</p>
    </div>
  `
}
