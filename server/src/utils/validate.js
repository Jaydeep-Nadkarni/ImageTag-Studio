// Tiny request validation helpers (no external dependency).
export class HttpError extends Error {
  constructor(status, message, code = 'bad_request') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function intParam(value, { name, min, max, fallback }) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `"${name}" must be an integer between ${min} and ${max}.`);
  }
  return n;
}

export function enumParam(value, { name, options, fallback }) {
  if (value === undefined || value === null || value === '') return fallback;
  if (!options.includes(value)) throw new HttpError(400, `"${name}" must be one of: ${options.join(', ')}.`);
  return value;
}
