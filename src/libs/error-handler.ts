import type { Elysia } from 'elysia'

export function errorHandler(app: Elysia) {
  return app.onError(({ error, code }: any) => {
    if (error?.statusCode) {
      return Response.json({ success: false, message: error.message }, { status: error.statusCode })
    }

    const errorMap: Record<string, { status: number; message: string }> = {
      NOT_FOUND: { status: 404, message: 'Not found' },
      VALIDATION: { status: 400, message: error.message },
      PARSE: { status: 400, message: 'Invalid request body' },
      UNAUTHORIZED: { status: 401, message: 'Unauthorized' },
      FORBIDDEN: { status: 403, message: 'Forbidden' },
    }

    const matched = errorMap[code]
    const status = matched?.status ?? 500
    const message = matched?.message ?? error.message

    return Response.json({ success: false, message }, { status })
  })
}