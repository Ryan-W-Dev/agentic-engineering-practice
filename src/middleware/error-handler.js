/**
 * @description Log an error's stack trace and send it as a JSON `{ error }` response with the error's status, or 500.
 * @param {Error} err - The error passed to `next(err)`; its optional `status` property sets the response code.
 * @param {import("express").Request} req - The incoming Express request.
 * @param {import("express").Response} res - The Express response.
 * @param {import("express").NextFunction} next - Unused, but required so Express treats this as error-handling middleware.
 * @returns {void} Nothing; the response is sent.
 */
function errorHandler(err, req, res, next) {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
}

module.exports = { errorHandler };
