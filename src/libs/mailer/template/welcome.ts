export function welcomeTemplate(name: string) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h1>Xin chào ${name}! 👋</h1>
      <p>Cảm ơn bạn đã đăng ký tài khoản.</p>
      <p>Chúc bạn có trải nghiệm tuyệt vời!</p>
    </div>
  `
}