import {
  normalizeLoginAccount, loginAccountToEmail, getLoginAccount,
  getLoginLabel, resolveLoginEmail, loginProfileIdentity,
} from '../lib/usernameAuth';

test.each(['123', ' Teacher_One ', 'teacher-two'])('canonicalizes an ASCII username without interpreting it as a UID: %s', input => {
  const account = normalizeLoginAccount(input);
  expect(getLoginAccount(loginAccountToEmail(input))).toBe(account);
});

test.each(['', '12', 'a'.repeat(25), '../admin', 'owner@example.test', '_owner', '兩個字', 'KKK', 'ABC\nDEF', 'a.b', 'a+b'])('rejects invalid or confusable usernames: %s', value => {
  expect(() => loginAccountToEmail(value)).toThrow();
});

test('different valid usernames have distinct Firebase identifiers', () => {
  expect(loginAccountToEmail('abc-def')).not.toBe(loginAccountToEmail('abc_def'));
  expect(loginAccountToEmail('123')).not.toBe(loginAccountToEmail('0123'));
  expect(loginAccountToEmail('ABC')).toBe(loginAccountToEmail('abc'));
});

test.each(['account.123@login.evonchat.invalid.evil.test', 'account.123@evil-login.evonchat.invalid', '123@login.evonchat.invalid', 'account.KKK@login.evonchat.invalid', 'account.ABC@login.evonchat.invalid'])('never mistakes a lookalike or noncanonical address for an account: %s', email => {
  expect(getLoginAccount(email)).toBe('');
});

test('labels mask synthetic addresses, not real Email accounts', () => {
  expect(getLoginLabel(loginAccountToEmail('123'))).toBe('帳號 123');
  expect(getLoginLabel('person@example.test')).toBe('person@example.test');
});

test('routes account and ordinary email identities without migrating an existing account', () => {
  expect(resolveLoginEmail('email', ' person@example.test ', '123')).toBe('person@example.test');
  expect(resolveLoginEmail('account', 'person@example.test', '123')).toBe(loginAccountToEmail('123'));
  expect(() => resolveLoginEmail('admin', '', '123')).toThrow();
  expect(() => resolveLoginEmail('email', loginAccountToEmail('123'), '')).toThrow('帳號登入');
});

test('public profile identity does not publish a synthetic contact address or credentials', () => {
  expect(loginProfileIdentity(loginAccountToEmail('123'))).toEqual({ email: '', loginAccount: '123', accountType: 'username' });
  expect(loginProfileIdentity('person@example.test')).toEqual({ email: 'person@example.test' });
  expect(loginProfileIdentity('')).toEqual({ email: '' });
});
