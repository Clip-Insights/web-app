export const PASSWORD_HINT =
  'Use at least 8 characters, including a letter and a number. Avoid common passwords or your email/name.';
export const isValidPassword = (password) => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password);
