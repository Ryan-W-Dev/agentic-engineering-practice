/**
 * Check whether a value looks like an email address: non-whitespace text,
 * a single `@`, then a domain containing at least one dot. This is a shape
 * check only; it does not verify that the address exists.
 *
 * @param {string} email - The value to check. Non-strings are coerced to a
 *   string by `RegExp.prototype.test` (so `undefined` becomes `"undefined"`).
 * @returns {boolean} `true` if the value matches the email pattern, otherwise `false`.
 */
function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Check whether a value is a string with at least one non-whitespace character.
 *
 * @param {*} val - The value to check; may be of any type.
 * @returns {boolean} `true` if `val` is a string that is not empty or
 *   whitespace-only, otherwise `false`.
 */
function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

module.exports = { validateEmail, isNonEmptyString };
