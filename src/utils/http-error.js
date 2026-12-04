// Build an Error that the central error handler turns into
// a `{ error: message }` response with the given status code.
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

module.exports = { httpError };
