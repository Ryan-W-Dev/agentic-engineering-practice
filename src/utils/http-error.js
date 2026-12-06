/**
 * Build an Error carrying an HTTP status code. Services throw it for expected
 * failures; the central error handler turns it into a `{ error: message }`
 * response with that status.
 *
 * @param {number} status - HTTP status code for the response (e.g. 400, 404, 409).
 * @param {string} message - Error message sent to the client as `error`.
 * @returns {Error & { status: number }} An Error whose `message` is `message`
 *   and whose `status` property is `status`.
 */
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

module.exports = { httpError };
