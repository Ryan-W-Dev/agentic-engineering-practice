// TODO: replace with real JWT validation

/**
 * @description Let the request through only if its `x-api-key` header matches `API_KEY` (default `dev-key`), otherwise respond 401.
 * @param {import("express").Request} req - The incoming Express request.
 * @param {import("express").Response} res - The Express response.
 * @param {import("express").NextFunction} next - Passes control to the next middleware.
 * @returns {void} Nothing; either calls `next()` or sends a 401 `{ error: "Unauthorized" }` response.
 */
function authenticate(req, res, next) {
  const apiKey = req.headers['x-api-key'];
  if (apiKey === (process.env.API_KEY || 'dev-key')) {
    return next();
  }
  res.status(401).json({ error: 'Unauthorized' });
}

module.exports = { authenticate };
