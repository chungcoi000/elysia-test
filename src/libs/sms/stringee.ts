import jwt from 'jsonwebtoken'
import axios from 'axios'
import { env } from '@config/env'
import { logger } from '@libs/logger'
import { throwError } from '@libs/helper'
import { ERROR_MESSAGE, ERROR_STATUS } from 'src/constant'

const STRINGEE_SMS_URL = 'https://api.stringee.com/v1/sms'
const JWT_TTL_SECONDS = 60

interface StringeeSmsResponse {
  smsSent: number
  result: Array<{ r: number; msg: string }>
}

/**
 * Sinh JWT ngắn hạn để xác thực với Stringee REST API theo API Key SID/Secret.
 * @returns Chuỗi JWT dùng cho header `X-STRINGEE-AUTH`.
 */
function createStringeeJwt(): string {
  const now = Math.floor(Date.now() / 1000)
  return jwt.sign(
    {
      jti: `${env.STRINGEE_API_KEY_SID}-${now}`,
      iss: env.STRINGEE_API_KEY_SID,
      exp: now + JWT_TTL_SECONDS,
      rest_api: true,
    },
    env.STRINGEE_API_KEY_SECRET,
    { algorithm: 'HS256', header: { alg: 'HS256', cty: 'stringee-api;v=1' } },
  )
}

/**
 * Gửi tin nhắn SMS brandname tới một số điện thoại thông qua Stringee SMS REST API.
 * Stringee chỉ đóng vai trò gửi SMS thô, không tự sinh/xác thực OTP.
 * @param to Số điện thoại nhận, kèm mã quốc gia (ví dụ "84...").
 * @param text Nội dung tin nhắn.
 * @returns Promise không trả về giá trị, ném lỗi nếu Stringee từ chối yêu cầu.
 */
export async function sendSms(to: string, text: string): Promise<void> {
  const { data } = await axios.post<StringeeSmsResponse>(
    STRINGEE_SMS_URL,
    {
      sms: [{ from: env.STRINGEE_BRANDNAME, to, text }],
    },
    { headers: { 'X-STRINGEE-AUTH': createStringeeJwt() } },
  )

  if (data.smsSent < 1 || data.result[0]?.r !== 0) throwError(
    { statusCode: ERROR_STATUS.INTERNAL_ERROR, message: ERROR_MESSAGE.SMS_SEND_FAILED },
    `Stringee từ chối gửi SMS tới ${to}: ${data.result[0]?.msg}`,
  )

  logger.log(`SMS sent to ${to}`, 'Stringee')
}
