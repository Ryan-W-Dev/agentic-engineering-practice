/**
 * @description Check whether a value has the shape of an email address (text, a single `@`, then a domain with a dot), without verifying that it exists.
 * @param {string} email - The value to check; non-strings are coerced to a string by `RegExp.prototype.test`.
 * @returns {boolean} `true` if the value matches the email pattern, otherwise `false`.
 */
function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * @description Check whether a value is a string with at least one non-whitespace character.
 * @param {*} val - The value to check; may be of any type.
 * @returns {boolean} `true` if `val` is a string that is not empty or whitespace-only, otherwise `false`.
 */
function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

module.exports = { validateEmail, isNonEmptyString };
