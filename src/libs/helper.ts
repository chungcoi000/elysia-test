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