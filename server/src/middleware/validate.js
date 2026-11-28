import { ApiError } from '../utils/ApiError.js';

/** Validates `req[source]` against a zod schema and replaces it with the parsed value. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    return next(ApiError.badRequest('Invalid request', details));
  }
  try {
    req[source] = result.data;
  } catch {
    // Express 5 exposes req.query as a getter-only property — shadow it instead.
    Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true });
  }
  return next();
};
