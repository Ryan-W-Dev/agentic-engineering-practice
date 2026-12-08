/**
 * @description Log each request's timestamp, method and URL to the console.
 * @param {import("express").Request} req - The incoming Express request.
 * @param {import("express").Response} res - The Express response.
 * @param {import("express").NextFunction} next - Passes control to the next middleware.
 * @returns {void} Nothing; always calls `next()`.
 */
function requestLogger(req, res, next) {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
}

module.exports = { requestLogger };
