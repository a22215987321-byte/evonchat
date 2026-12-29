// Usernames are a presentation layer over Firebase's existing password
// provider. The namespace never grants identity: Firebase still verifies the
// original password and issues the UID/token used by the existing data rules.
// .invalid is deliberately not a contact address or an email-recovery route.
const LOGIN_DOMAIN = 'login.evonchat.invalid';
const LOGIN_PREFIX = 'account.';
const ACCOUNT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

export function normalizeLoginAccount(value) {
  const account = typeof value === 'string' ? value.trim() : '';
  // Validate before case folding: some Unicode characters fold to ASCII.
  if (!ACCOUNT_PATTERN.test(account)) {
    const error = new Error('帳號需為 3–24 個英文字母、數字、底線或連字號，並以英文字母或數字開頭。');
    error.code = 'auth/invalid-login-account';
    throw error;
  }
  return account.toLowerCase();
}

export function loginAccountToEmail(account) {
  return `${LOGIN_PREFIX}${normalizeLoginAccount(account)}@${LOGIN_DOMAIN}`;
}

export function getLoginAccount(email) {
  if (typeof email !== 'string') return '';
  const address = email.trim();
  const suffix = `@${LOGIN_DOMAIN}`;
  if (!address.endsWith(suffix) || !address.startsWith(LOGIN_PREFIX)) return '';
  const account = address.slice(LOGIN_PREFIX.length, -suffix.length);
  try {
    // Recognize only this exact canonical namespace, never a lookalike suffix.
    return loginAccountToEmail(account) === address ? account : '';
  } catch { return ''; }
}

export function getLoginLabel(email) {
  const account = getLoginAccount(email);
  return account ? `帳號 ${account}` : (email || '');
}

export function resolveLoginEmail(method, email, account) {
  if (method === 'account') return loginAccountToEmail(account);
  if (method !== 'email') throw new Error('不支援的登入方式');
  const address = typeof email === 'string' ? email.trim() : '';
  // Prevent the ordinary Email form from treating our synthetic identifier as
  // a contact address. This is a UX boundary, not an authorization mechanism.
  if (getLoginAccount(address)) {
    const error = new Error('請使用「帳號登入」入口登入這個帳號。');
    error.code = 'auth/use-account-login';
    throw error;
  }
  return address;
}

export function loginProfileIdentity(authEmail) {
  const loginAccount = getLoginAccount(authEmail);
  return loginAccount
    ? { email: '', loginAccount, accountType: 'username' }
    : { email: authEmail || '' };
}

