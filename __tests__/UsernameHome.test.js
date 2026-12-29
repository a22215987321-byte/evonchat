import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import Home from '../pages/index';
import AuthScreen from '../components/AuthScreen';
import ProfileSetup from '../components/ProfileSetup';
import ChatRoom from '../components/ChatRoom';
import { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from '../lib/firebase';
import { getDoc, setDoc } from 'firebase/firestore';
import { consumePendingLoginEmail, saveAccount } from '../lib/accountSwitcher';
import { rememberAccountSession } from '../lib/accountSessions';
import { continueSavedAccount, signInWithGoogleAccount } from '../lib/savedAccountLogin';
import { isAdminEmail } from '../lib/admin';

jest.mock('next/router', () => ({ useRouter: () => ({ query: {}, push: jest.fn() }) }));
jest.mock('../lib/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: jest.fn() },
  db: {},
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signInAnonymously: jest.fn(),
}));
jest.mock('firebase/auth', () => ({ signOut: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  doc: (_, ...parts) => ({ parts }),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
  serverTimestamp: () => ({ serverTimestamp: true }),
}));
jest.mock('../lib/accountSwitcher', () => ({
  getSavedAccounts: jest.fn(() => []),
  consumePendingLoginEmail: jest.fn(() => ''),
  saveAccount: jest.fn(() => []),
}));
jest.mock('../lib/accountSessions', () => ({
  rememberAccountSession: jest.fn(),
  forgetAccountSession: jest.fn(),
}));
jest.mock('../lib/savedAccountLogin', () => ({
  continueSavedAccount: jest.fn(),
  signInWithGoogleAccount: jest.fn(),
}));
jest.mock('../lib/uploadToR2', () => ({ uploadToR2: jest.fn() }));
jest.mock('../lib/autoFriend', () => ({
  findOwner: jest.fn(async () => null),
  linkOwnerToNewUser: jest.fn(async () => {}),
}));
jest.mock('../lib/welcomeDocs', () => ({ sendWelcomeDocs: jest.fn(async () => {}) }));
jest.mock('../components/AuthScreen', () => ({
  __esModule: true,
  default: jest.fn(() => <div data-testid="auth-screen" />),
}));
jest.mock('../components/ProfileSetup', () => ({
  __esModule: true,
  default: jest.fn(() => <div data-testid="profile-setup" />),
}));
jest.mock('../components/ChatRoom', () => ({
  __esModule: true,
  default: jest.fn(({ user }) => <div data-testid="chat-room" data-uid={user?.uid} />),
}));
jest.mock('../components/GuestChatRoom', () => () => <div data-testid="guest-chat" />);
jest.mock('../components/LoadingState', () => () => <div data-testid="loading" />);
jest.mock('../components/InstallPrompt', () => () => null);

const ACCOUNT_EMAIL = 'account.teacher_123@login.evonchat.invalid';
let dom, root, container;

const authProps = () => AuthScreen.mock.calls.at(-1)[0];
const setupProps = () => ProfileSetup.mock.calls.at(-1)[0];
const firebaseUser = (email, providerId = 'password') => ({
  uid: 'firebase-member-uid', email, isAnonymous: false,
  displayName: '顯示暱稱', providerData: [{ providerId }],
});

async function emitAuthUser(user) {
  auth.currentUser = user;
  await auth.onAuthStateChanged.mock.calls[0][0](user);
}

async function renderHome() {
  await act(async () => root.render(<Home />));
}

async function fillForm({ method = 'account', account = ' Teacher_123 ', email = '', password = ' original-password ', nickname = '測試暱稱', tab = 'register' } = {}) {
  await act(async () => {
    const props = authProps();
    props.onLoginMethodChange(method);
    props.setLoginAccount(account);
    props.setEmail(email);
    props.setPassword(password);
    props.setNickname(nickname);
    props.setTab(tab);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  dom = new JSDOM('<!doctype html><html><body><div id="test-root"></div></body></html>', { url: 'http://localhost/' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.localStorage = dom.window.localStorage;
  global.sessionStorage = dom.window.sessionStorage;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.getElementById('test-root');
  root = createRoot(container);
  auth.currentUser = null;
  auth.onAuthStateChanged.mockImplementation(callback => { callback(null); return () => {}; });
  consumePendingLoginEmail.mockReset().mockReturnValue('');
  getDoc.mockResolvedValue({ exists: () => false });
  setDoc.mockResolvedValue(undefined);
  rememberAccountSession.mockResolvedValue(undefined);
  continueSavedAccount.mockResolvedValue(false);
  signInWithGoogleAccount.mockResolvedValue({});
  signInWithEmailAndPassword.mockReset().mockResolvedValue({});
  createUserWithEmailAndPassword.mockReset().mockImplementation(async (_, email) => {
    const user = firebaseUser(email);
    await emitAuthUser(user);
    return { user };
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.localStorage;
  delete global.sessionStorage;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test('username registration passes the original password to Firebase and writes a member profile under its returned UID', async () => {
  await renderHome();
  await fillForm();
  await act(async () => authProps().onRegister());

  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(auth, ACCOUNT_EMAIL, ' original-password ');
  expect(setDoc).toHaveBeenCalledWith({ parts: ['users', 'firebase-member-uid'] }, expect.objectContaining({
    nickname: '測試暱稱', email: '', loginAccount: 'teacher_123', accountType: 'username',
    friends: [], pendingIn: [], pendingOut: [],
  }));
  const profile = setDoc.mock.calls[0][1];
  expect(profile).not.toHaveProperty('password');
  expect(profile).not.toHaveProperty('isAdmin');
  expect(profile).not.toHaveProperty('role');
  expect(isAdminEmail(auth.currentUser.email)).toBe(false);
  expect(saveAccount).toHaveBeenCalledWith(expect.objectContaining({ uid: 'firebase-member-uid', email: ACCOUNT_EMAIL, providerIds: ['password'] }));
  expect(rememberAccountSession).toHaveBeenCalledWith(auth.currentUser, []);
  expect(container.querySelector('[data-testid="chat-room"]').dataset.uid).toBe('firebase-member-uid');
  expect(container.querySelector('[data-testid="guest-chat"]')).toBeNull();
});

test('a three-character registration password is rejected before Firebase or profile writes', async () => {
  await renderHome();
  await fillForm({ account: '123', password: '123' });
  await act(async () => authProps().onRegister());

  expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  expect(setDoc).not.toHaveBeenCalled();
  expect(authProps().authError).toBe('密碼至少需要6位');
  expect(ChatRoom).not.toHaveBeenCalled();
});

test('username login maps the identity and keeps a failed Firebase authentication on the login screen', async () => {
  signInWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
  await renderHome();
  await fillForm({ tab: 'login', password: ' typed-password ' });
  await act(async () => authProps().onLogin());

  expect(signInWithEmailAndPassword).toHaveBeenCalledWith(auth, ACCOUNT_EMAIL, ' typed-password ');
  expect(authProps().authError).toBe('帳號或密碼錯誤');
  expect(authProps().busy).toBe(false);
  expect(container.querySelector('[data-testid="auth-screen"]')).not.toBeNull();
  expect(ChatRoom).not.toHaveBeenCalled();
  expect(setDoc).not.toHaveBeenCalled();
});

test('invalid account input never reaches Firebase authentication', async () => {
  await renderHome();
  await fillForm({ tab: 'login', account: 'KKK' });
  await act(async () => authProps().onLogin());

  expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
  expect(authProps().authError).toContain('3–24');
  expect(ChatRoom).not.toHaveBeenCalled();
});

test('ordinary Email registration does not infer a username identity from a matching nickname or account field', async () => {
  await renderHome();
  await fillForm({ method: 'email', email: ' member@example.test ', account: 'teacher_123', nickname: 'teacher_123' });
  await act(async () => authProps().onRegister());

  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(auth, 'member@example.test', ' original-password ');
  const profile = setDoc.mock.calls[0][1];
  expect(profile.email).toBe('member@example.test');
  expect(profile.nickname).toBe('teacher_123');
  expect(profile).not.toHaveProperty('loginAccount');
  expect(profile).not.toHaveProperty('accountType');
});

test('ordinary Email and Google login keep their existing authentication helpers', async () => {
  await renderHome();
  await fillForm({ method: 'email', email: ' member@example.test ', account: 'teacher_123', password: ' original-password ', tab: 'login' });
  await act(async () => authProps().onLogin());
  await act(async () => authProps().onGoogleLogin());

  expect(signInWithEmailAndPassword).toHaveBeenCalledWith(auth, 'member@example.test', ' original-password ');
  expect(signInWithGoogleAccount).toHaveBeenCalledWith('member@example.test');
  expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  expect(setDoc).not.toHaveBeenCalled();
});

test('an incomplete username profile is rebuilt from authenticated identity, independently of its display nickname', async () => {
  await renderHome();
  const user = firebaseUser(ACCOUNT_EMAIL);
  await act(async () => emitAuthUser(user));
  await act(async () => setupProps().setNickname('另一個顯示名稱'));
  await act(async () => setupProps().onSubmit(null, false));

  expect(setDoc).toHaveBeenCalledWith({ parts: ['users', user.uid] }, expect.objectContaining({
    nickname: '另一個顯示名稱', email: '', loginAccount: 'teacher_123', accountType: 'username',
  }));
  expect(container.querySelector('[data-testid="chat-room"]').dataset.uid).toBe(user.uid);
});

test.each([
  [ACCOUNT_EMAIL, 'account', 'teacher_123', ''],
  ['member@example.test', 'email', '', 'member@example.test'],
])('an expired saved account routes its authenticated email namespace correctly: %s', async (email, method, account, visibleEmail) => {
  await renderHome();
  await fillForm({ tab: 'login', password: 'must-be-cleared' });
  const saved = { uid: 'saved-uid', email, nickname: 'teacher_123', providerIds: ['password'] };
  await act(async () => authProps().onSavedAccount(saved));

  expect(continueSavedAccount).toHaveBeenCalledWith(saved);
  expect(authProps()).toEqual(expect.objectContaining({
    loginMethod: method, loginAccount: account, email: visibleEmail, password: '', tab: 'login',
  }));
  expect(authProps().authError).toContain(method === 'account' ? '帳號及密碼' : 'Email');
  expect(ChatRoom).not.toHaveBeenCalled();
  expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
});

test('a pending account-switch login selects the username form without publishing its synthetic email', async () => {
  consumePendingLoginEmail.mockReturnValueOnce(ACCOUNT_EMAIL);
  await renderHome();

  expect(authProps()).toEqual(expect.objectContaining({ loginMethod: 'account', loginAccount: 'teacher_123', email: '', password: '' }));
  expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
});
