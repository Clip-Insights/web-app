// One password rule for every form that sets a password. The server also refuses
// passwords made only of digits, so a letter is required alongside the number.
export const PASSWORD_HINT = 'Use at least 8 characters, including a letter and a number.';
export const isValidPassword = password => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password);
