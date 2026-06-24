type ErrorConfig = {
  statusCode: number;
  message: string;
};

export const throwError = (
  errorConfig: ErrorConfig,
  customMessage?: string,
) => {
  throw Object.assign(new Error(customMessage ?? errorConfig.message), {
    statusCode: errorConfig.statusCode,
  });
};

export const normalizeEmail = (email: string) => email.toLowerCase().trim()

export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[đĐ]/g, (c) => c === 'đ' ? 'd' : 'D')
    .toLowerCase()
}