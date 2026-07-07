export const CACHE_KEYS = {
  auth: {
    blacklist: (token: string) => `auth:blacklist:${token}`,
    refreshSession: (userId: string, sessionId: string) => `auth:refresh:${userId}:${sessionId}`,
    refreshSessionPattern: (userId: string) => `auth:refresh:${userId}:*`,
    otpEmailChange: (userId: string) => `auth:otp:email-change:${userId}`,
    otpPhoneChange: (userId: string) => `auth:otp:phone-change:${userId}`,
  },
  users: {
    all: 'users:all',
    byId: (id: number) => `users:${id}`,
    byEmail: (email: string) => `users:email:${email}`,
    paginated: (params: object) => `users:paginated:${JSON.stringify(params)}`,
    paginatedPattern: 'users:paginated:*',
  },
  orders: {
    all: 'orders:all',
    byId: (id: number) => `orders:${id}`,
  },
  rateLimit: {
    byIp: (ip: string) => `rate_limit:${ip}`,
    byUser: (userId: string) => `rate_limit:user:${userId}`,
  }
}
