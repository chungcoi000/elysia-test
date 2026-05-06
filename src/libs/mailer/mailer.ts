import nodemailer from 'nodemailer'
import { env } from '@config/env'
import { logger } from '@libs/logger'

export const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: false,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
})

export async function sendMail({ to, subject, html }: {
  to: string
  subject: string
  html: string
}) {
  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject,
    html,
  })
  logger.log(`Email sent to ${to}`, 'Mailer')
}