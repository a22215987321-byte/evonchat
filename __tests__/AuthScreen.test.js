import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import AuthScreen from '../components/AuthScreen';
import AccountLoginPreview, { getServerSideProps } from '../pages/account-login-preview';
import { getLoginLabel, loginAccountToEmail } from '../lib/usernameAuth';

const props = {
  tab: 'login', email: '', password: '', nickname: '', avatar: '😊', color: '#8b5cf6',
  busy: false, guestBusy: false, authError: '',
};
const inputMarkup = (html, id) => (html.match(/<input\b[^>]*>/g) || []).find(input => input.includes(`id="${id}"`)) || '';

describe('login presentation contract', () => {
  test('places the logo before the brand name without the removed subtitle', () => {
    for (const tab of ['login', 'register']) {
      const html = renderToStaticMarkup(<AuthScreen {...props} tab={tab} />);
      expect(html).not.toContain('聊天社交平台');
      expect(html.indexOf('/logo.png')).toBeLessThan(html.indexOf('EVONCHAT'));
      expect(html.indexOf('EVONCHAT')).toBeLessThan(html.indexOf('與重要的人，保持聯繫'));
      expect(html.indexOf('與重要的人，保持聯繫')).toBeLessThan(html.indexOf('<section'));
      expect(html.match(/與重要的人，保持聯繫/g)).toHaveLength(1);
    }
  });

  test('keeps all login options without a theme selector', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} />);
    expect(html).toContain('使用 Google 繼續');
    expect(html).toContain('以訪客身分進入');
    expect(html).toContain('立即註冊');
    expect(html).toContain('使用 Email 登入');
    expect(html).toContain('使用帳號登入');
    expect(html).not.toContain('as-password');
    expect(html).not.toContain('Apple');
    expect(html).not.toContain('theme-toggle');
    expect(html).not.toContain('幽影深窗');
  });

  test.each(['busy', 'guestBusy'])('disables every login control during %s', key => {
    const html = renderToStaticMarkup(<AuthScreen {...props} {...{ [key]: true }} />);
    const controls = html.match(/<(?:input|button)\b[^>]*>/g);
    expect(controls.length).toBeGreaterThanOrEqual(4);
    controls.forEach(control => expect(control).toContain('disabled=""'));
    expect(html).toContain('aria-busy="true"');
  });

  test('preserves registration fields, avatar choices and Google login', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} tab="register" />);
    expect(html).toContain('id="as-nickname"');
    expect(html).toContain('autoComplete="new-password"');
    expect(html.match(/aria-label="頭像 /g)).toHaveLength(12);
    expect(html.match(/aria-label="底色 /g)).toHaveLength(8);
    expect(html).toContain('使用 Google 繼續');
  });

  test('renders errors accessibly and escapes their text', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} authError="<error>" />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('&lt;error&gt;');
  });

  test('a remembered email does not assume a password account or expand a password form', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} email="person@example.test" />);
    expect(html).not.toContain('as-password');
    expect(html).toContain('使用 Google 繼續');
    expect(html).toContain('使用 Email 登入');
  });

  test('remembered accounts have distinct restore and forget controls', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} savedAccounts={[{ uid: 'one', nickname: 'One', email: 'one@example.test' }]} />);
    expect(html).toContain('已儲存的帳號');
    expect(html).toContain('從此裝置移除 One');
  });

  test('an account login opens its form and accepts a numeric username', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} loginMethod="account" loginAccount="123" />);
    const accountInput = inputMarkup(html, 'as-account');
    expect(html).toContain('使用帳號登入');
    expect(accountInput).toContain('type="text"');
    expect(accountInput).toContain('value="123"');
    expect(html).toContain('autoComplete="username"');
    expect(html).toContain('pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,23}"');
    expect(html).toContain('3–24 個英文字母、數字、底線或連字號');
    expect(html).toContain('可使用純數字帳號');
    expect(html).toContain('id="as-password"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('placeholder="至少 6 個字元"');
    expect(html).toContain('minLength="6"');
    expect(html).not.toContain('id="as-email"');
    expect(html).toContain('帳號不綁定 Email，無法使用郵件找回密碼');
    expect(html).toContain('其他登入方式');
    expect(html).toContain('建立帳號');
  });

  test('account registration keeps nickname and avatar controls', () => {
    const html = renderToStaticMarkup(<AuthScreen {...props} tab="register" loginMethod="account" />);
    expect(html).toContain('建立帳號');
    expect(html).toContain('id="as-account"');
    expect(html).toContain('id="as-nickname"');
    expect(html).not.toContain('id="as-email"');
    expect(html).toContain('autoComplete="new-password"');
    expect(html.match(/aria-label="頭像 /g)).toHaveLength(12);
    expect(html.match(/aria-label="底色 /g)).toHaveLength(8);
    expect(html).toContain('其他登入方式');
  });

  test.each(['busy', 'guestBusy'])('disables all account registration controls during %s', key => {
    const html = renderToStaticMarkup(<AuthScreen {...props} tab="register" loginMethod="account" {...{ [key]: true }} />);
    const controls = html.match(/<(?:input|button)\b[^>]*>/g);
    expect(controls.length).toBeGreaterThan(20);
    controls.forEach(control => expect(control).toContain('disabled=""'));
    expect(html).toContain('aria-busy="true"');
  });

  test('saved account labels do not expose their internal email alias', () => {
    const alias = loginAccountToEmail('123');
    const html = renderToStaticMarkup(<AuthScreen {...props} savedAccounts={[{ uid: 'synthetic-account', email: alias }]} />);
    expect(html).toContain(getLoginLabel(alias));
    expect(html).not.toContain(alias);
  });

  test('the local preview uses synthetic account data with an empty password', () => {
    const html = renderToStaticMarkup(<AccountLoginPreview initialLoginMethod="account" />);
    const accountInput = inputMarkup(html, 'as-account');
    const passwordInput = inputMarkup(html, 'as-password');
    expect(html).toContain('本機 UI 預覽');
    expect(html).toContain('合成帳號資料');
    expect(accountInput).toContain('type="text"');
    expect(accountInput).toContain('value="123"');
    expect(passwordInput).toContain('type="password"');
    expect(passwordInput).toContain('value=""');
  });

  test('the preview only resolves in development and sanitizes its query', async () => {
    const original = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'development';
      await expect(getServerSideProps({ query: { mode: 'account', tab: 'register' } })).resolves.toEqual({ props: { initialLoginMethod: 'account', initialTab: 'register' } });
      await expect(getServerSideProps({ query: { mode: 'invalid', tab: 'invalid' } })).resolves.toEqual({ props: { initialLoginMethod: 'email', initialTab: 'login' } });
      process.env.NODE_ENV = 'production';
      await expect(getServerSideProps({ query: { mode: 'account' } })).resolves.toEqual({ notFound: true });
    } finally {
      process.env.NODE_ENV = original;
    }
  });
});

describe('account login interactions', () => {
  let dom, root, host;
  beforeEach(() => {
    dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
    global.window = dom.window;
    global.document = dom.window.document;
    global.IS_REACT_ACT_ENVIRONMENT = true;
    host = document.getElementById('root');
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    dom.window.close();
    delete global.window;
    delete global.document;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  });
  const button = label => [...host.querySelectorAll('button')].find(control => control.textContent.trim() === label);
  const click = async label => {
    const control = button(label);
    expect(control).toBeDefined();
    await act(async () => control.click());
  };

  test('the preview switches between account login, account registration and the existing methods', async () => {
    await act(async () => root.render(<AccountLoginPreview />));
    expect(host.querySelector('#as-account')).toBeNull();
    await click('使用帳號登入');
    expect(host.querySelector('#as-account').value).toBe('123');
    expect(host.querySelector('#as-password').value).toBe('');
    await click('登入');
    expect(host.querySelector('[role="alert"]').textContent).toContain('本機預覽');
    await click('建立帳號');
    expect(host.querySelector('h2').textContent).toBe('建立帳號');
    expect(host.querySelector('#as-nickname')).not.toBeNull();
    expect(host.querySelector('[role="alert"]')).toBeNull();
    await click('其他登入方式');
    expect(host.querySelector('#as-account')).toBeNull();
    expect(host.querySelector('#as-password')).toBeNull();
    expect(button('使用 Email 登入')).toBeDefined();
    expect(button('使用 Google 繼續')).toBeDefined();
    expect(button('以訪客身分進入')).toBeDefined();
    await click('使用 Email 登入');
    expect(host.querySelector('#as-email')).not.toBeNull();
  });

  test('the account entry forwards its mode and clears the previous error', async () => {
    const onLoginMethodChange = jest.fn();
    const setAuthError = jest.fn();
    await act(async () => root.render(<AuthScreen {...props} onLoginMethodChange={onLoginMethodChange} setAuthError={setAuthError} />));
    await click('使用帳號登入');
    expect(onLoginMethodChange).toHaveBeenCalledWith('account');
    expect(setAuthError).toHaveBeenCalledWith('');
  });

  test.each(['busy', 'guestBusy'])('blocks mode and tab switching during %s', async key => {
    const onLoginMethodChange = jest.fn();
    const setAuthError = jest.fn();
    const setTab = jest.fn();
    await act(async () => root.render(<AuthScreen {...props} loginMethod="account" {...{ [key]: true }}
      onLoginMethodChange={onLoginMethodChange} setAuthError={setAuthError} setTab={setTab} />));
    await click('其他登入方式');
    await click('建立帳號');
    expect(onLoginMethodChange).not.toHaveBeenCalled();
    expect(setTab).not.toHaveBeenCalled();
    expect(setAuthError).not.toHaveBeenCalled();
  });

  test('Enter preserves submission while an IME composition does not submit', async () => {
    const onLogin = jest.fn();
    await act(async () => root.render(<AuthScreen {...props} loginMethod="account" onLogin={onLogin} />));
    const passwordInput = host.querySelector('#as-password');
    await act(async () => Simulate.keyDown(passwordInput, { key: 'Enter', keyCode: 13, nativeEvent: { isComposing: true } }));
    expect(onLogin).not.toHaveBeenCalled();
    await act(async () => Simulate.keyDown(passwordInput, { key: 'Enter', keyCode: 229, nativeEvent: { isComposing: false } }));
    expect(onLogin).not.toHaveBeenCalled();
    await act(async () => Simulate.keyDown(passwordInput, { key: 'Enter', keyCode: 13, nativeEvent: { isComposing: false } }));
    expect(onLogin).toHaveBeenCalledTimes(1);
  });
});
