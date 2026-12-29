import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

// Static style contracts complement the interaction tests, not browser QA.
const source = fs.readFileSync(path.join(process.cwd(), 'components/ChatThreadSurface.module.css'), 'utf8');
const sheet = postcss.parse(source);
const footer = '.coastal:not(.details) > :global(.cr-input-bar)';
const incoming = ".coastal:not(.details) :global(.cr-message-body):not([data-unframed='true'])";
const outgoing = ".coastal:not(.details) :global(.cr-message-body)[data-message-direction='outgoing']:not([data-unframed='true'])";
const findRules = (container, selector) => container.nodes.filter(node => node.type === 'rule' && node.selectors.includes(selector));
const get = (rule, property) => rule.nodes.filter(node => node.type === 'decl' && node.prop === property).at(-1);
const baseFooter = findRules(sheet, footer)[0];

test('the conversation composer has no outer rectangle or blur', () => {
  for (const property of ['background', 'backdrop-filter', '-webkit-backdrop-filter']) {
    expect(get(baseFooter, property).value).toBe(property === 'background' ? 'transparent' : 'none');
    expect(get(baseFooter, property).important).toBe(true);
  }
  expect(get(baseFooter, 'background-image').value).toBe('none');
  expect(get(baseFooter, 'border').value).toBe('0');
  expect(get(baseFooter, 'border').important).toBe(true);
  expect(get(baseFooter, 'box-shadow').value).toBe('none');
  expect(get(baseFooter, 'min-height').value).toBe('0');
  expect(get(baseFooter, 'padding').value).toBe('8px 14px');
});

test.each([
  ['supports', 'not (backdrop-filter: blur(1px))'],
  ['media', '(prefers-reduced-transparency: reduce)'],
])('%s fallback cannot restore an opaque composer background', (name, params) => {
  const fallbacks = sheet.nodes.filter(node => node.type === 'atrule' && node.name === name && node.params === params);
  const declarations = fallbacks.flatMap(container => findRules(container, footer)).map(rule => get(rule, 'background'));
  expect(declarations.length).toBeGreaterThan(0);
  for (const declaration of declarations) {
    expect(declaration.value).toBe('transparent');
    expect(declaration.important).toBe(true);
  }
});

test.each([incoming, outgoing])('%s has four identical corners, excluding unframed cards', selector => {
  const declaration = get(findRules(sheet, selector)[0], 'border-radius');
  expect(declaration.value).toBe('20px');
  expect(declaration.important).toBe(true);
});

test('mobile conversation footer replaces the removed nav reservation with only its own safe area', () => {
  const mobile = sheet.nodes.find(node => node.type === 'atrule' && node.name === 'media' && node.params === '(max-width: 767px)');
  const fallbackIndex = mobile.nodes.findIndex(node => node.selector === '.root:not(.details)');
  const conversationIndex = mobile.nodes.findIndex(node => node.selector === '.coastal:not(.details)');
  expect(conversationIndex).toBeGreaterThan(fallbackIndex);
  expect(get(mobile.nodes[conversationIndex], '--thread-nav-height').value).toBe('0px');
  const padding = get(findRules(mobile, footer)[0], 'padding-bottom');
  expect(padding.value).toBe('calc(8px + env(safe-area-inset-bottom))');
  expect(padding.important).toBe(true);
  const scroller = findRules(mobile, '.root:not(.details) > :global(.cr-chat-panel)')[0];
  expect(get(scroller, 'padding-bottom').value).toContain('var(--thread-footer-height)');
  expect(get(scroller, 'padding-bottom').value).not.toContain('env(');
});

test('an open mobile keyboard uses only the visible viewport and does not reserve the home-indicator twice', () => {
  const mobile = sheet.nodes.find(node => node.type === 'atrule' && node.name === 'media' && node.params === '(max-width: 767px)');
  const shell = findRules(mobile, ":global(.cr-shell[data-chat-keyboard='true']):has(.coastal:not(.details))")[0];
  expect(get(shell, 'position').value).toBe('fixed');
  expect(get(shell, 'height').value).toBe('var(--chat-viewport-height)');
  expect(get(shell, 'top').value).toBe('var(--chat-viewport-top, 0px)');
  const keyboardFooter = findRules(mobile, ":global(.cr-shell[data-chat-keyboard='true']) .coastal:not(.details) > :global(.cr-input-bar)")[0];
  expect(get(keyboardFooter, 'padding-bottom').value).toBe('8px');
  expect(get(keyboardFooter, 'padding-bottom').important).toBe(true);
});

test('the separate input pill and existing colors remain intact', () => {
  const input = findRules(sheet, ".coastal:not(.details) > :global(.cr-input-bar) > :first-child > input:not([type='file'])")[0];
  expect(get(input, 'background').value).toBe('#ffffff24');
  expect(get(input, 'border-radius').value).toBe('999px');
  expect(get(findRules(sheet, incoming)[0], 'background').value).toBe('#263f49');
  expect(get(findRules(sheet, outgoing)[0], 'background').value).toBe('#005c56');
  expect(source).not.toContain('#503e46');
});

test('transparent conversation composers cannot cover scrolling messages', () => {
  const selector = '.coastal:not(.details) > :global(.cr-chat-panel)';
  const panel = findRules(sheet, selector)[0];
  expect(get(panel, 'bottom').value).toBe('calc(var(--thread-footer-height) + var(--thread-nav-height, 0px))');
  expect(get(panel, 'padding-bottom').value).toBe('20px');
  const mobile = sheet.nodes.find(node => node.type === 'atrule' && node.name === 'media' && node.params === '(max-width: 767px)');
  const mobilePanel = findRules(mobile, selector)[0];
  expect(get(mobilePanel, 'padding-bottom').value).toBe('20px');
  expect(get(mobilePanel, 'scroll-padding-bottom').value).toBe('20px');
});
