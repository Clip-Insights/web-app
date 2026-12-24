export const PASSWORD_HINT = 'Use at least 8 characters, including a letter and a number.';
export const isValidPassword = password => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password);
