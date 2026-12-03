export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requireConsent(body) {
  if (body?.consent !== true) throw new HttpError(400, 'Confirm that you agree to send this information to Gemini.');
}
