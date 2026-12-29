import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

// This is a static CSS contract, not a substitute for real-browser layout QA.
const readSheet = name => postcss.parse(fs.readFileSync(path.join(process.cwd(), 'components', name), 'utf8'));
const calendar = readSheet('CalendarMemo.module.css');
const popover = readSheet('CalendarDayPopover.module.css');

function declaration(sheet, selector, property) {
  let value;
  for (const rule of sheet.nodes) {
    if (rule.type !== 'rule' || !rule.selectors.includes(selector)) continue;
    for (const node of rule.nodes) if (node.type === 'decl' && node.prop === property) value = node.value;
  }
  return value;
}
function tokens(sheet, selector) {
  const result = {};
  for (const rule of sheet.nodes) {
    if (rule.type !== 'rule' || !rule.selectors.includes(selector)) continue;
    for (const node of rule.nodes) if (node.type === 'decl' && node.prop.startsWith('--')) result[node.prop] = node.value;
  }
  return result;
}
const calendarTokens = tokens(calendar, '.calendar');
const popoverTokens = tokens(popover, '.popover');
function resolve(value, variables = calendarTokens) {
  return value.replace(/var\((--[\w-]+)\)/g, (_, name) => {
    if (!variables[name]) throw new Error(`Missing color token ${name}`);
    return variables[name];
  });
}
function rgb(hex) {
  let value = hex.replace('#', '');
  if (value.length === 3) value = value.split('').map(part => part + part).join('');
  if (!/^[\da-f]{6}$/i.test(value)) throw new Error(`Expected opaque RGB color, got ${hex}`);
  return [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16));
}
function luminance(color) {
  const [r, g, b] = (typeof color === 'string' ? rgb(color) : color).map(channel => {
    const s = channel / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}
function contrast(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + .05) / (values[1] + .05);
}
function gradientSamples(fill, variables = calendarTokens) {
  const stops = resolve(fill, variables).match(/#[\da-f]{6}\b/gi)?.map(rgb);
  if (!stops || stops.length < 2) throw new Error(`Expected a gradient with at least two color stops: ${fill}`);
  const samples = [];
  for (let stop = 1; stop < stops.length; stop++) {
    for (let step = 0; step <= 100; step++) {
      samples.push(stops[stop - 1].map((channel, index) => channel + (stops[stop][index] - channel) * step / 100));
    }
  }
  return samples;
}
function expectContrast(ink, fill, minimum = 4.5, variables = calendarTokens) {
  const lowest = Math.min(...gradientSamples(fill, variables).map(background => contrast(resolve(ink, variables), background)));
  expect(lowest).toBeGreaterThanOrEqual(minimum);
}
const fillLayer = (sheet, selector) => declaration(sheet, selector, 'background').split(' padding-box')[0];

test('calendar and date sheet retain white outer surfaces and no appearance selector is reintroduced', () => {
  expect(calendarTokens['--calendar-bg']).toBe('#fff');
  expect(declaration(calendar, '.calendar', 'background')).toBe('var(--calendar-bg)');
  expect(popoverTokens['--popover-bg']).toBe('#fff');
  expect(declaration(popover, '.popover', 'background')).toBe('var(--popover-bg)');
  expect(declaration(popover, '.sheet', 'background')).toBeUndefined();
  expect(declaration(popover, '.sheet', 'height')).toBe('75%');
  expect(calendar.toString()).not.toMatch(/data-calendar-skin/);
});

test.each(['task', 'leave'])('%s uses the same gradient and readable inks in the agenda and body-portal date sheet', type => {
  for (const suffix of ['fill', 'edge', 'ink', 'muted']) {
    expect(popoverTokens[`--${type}-${suffix}`]).toBe(calendarTokens[`--${type}-${suffix}`]);
  }
  const fill = calendarTokens[`--${type}-fill`];
  expect(fill).toContain('linear-gradient(');
  expect(calendarTokens[`--${type}-edge`]).toContain('linear-gradient(');
  expectContrast(calendarTokens[`--${type}-ink`], fill);
  expectContrast(calendarTokens[`--${type}-muted`], fill);
  expect(Math.min(...gradientSamples(fill).map(luminance))).toBeGreaterThan(.7);
});

test.each([
  ['leave', '.leaveType'], ['task', '.taskType'], ['leave', '.leaveDay'], ['task', '.taskDay'],
  ['leave', '.leaveEvent'], ['task', '.taskEvent'],
])('%s surface %s uses separate gradient fill and gradient border', (type, selector) => {
  expect(declaration(calendar, selector, 'background')).toBe(`var(--${type}-fill) padding-box, var(--${type}-edge) border-box`);
  if (!selector.endsWith('Day')) expect(declaration(calendar, selector, 'border-color')).toBe('transparent');
});

test.each(['leave', 'task'])('the %s date-sheet card retains its gradient border and semantic text tokens', type => {
  expect(declaration(popover, `.${type}`, 'background')).toBe(`var(--${type}-fill) padding-box, var(--${type}-edge) border-box`);
  expect(declaration(popover, `.${type}`, 'border-color')).toBe('transparent');
  expect(declaration(popover, `.${type}`, '--item-ink')).toBe(`var(--${type}-ink)`);
  expect(declaration(popover, `.${type}`, '--item-muted')).toBe(`var(--${type}-muted)`);
});

test('agenda and sheet text/actions no longer inherit the previous white-on-dark card palette', () => {
  for (const selector of ['.event .eventMain', '.event .eventTitle', '.event .eventActions .smallButton', '.event .eventActions .smallButton:hover:not(:disabled)']) {
    expect(declaration(calendar, selector, 'color')).toContain('var(--event-ink');
  }
  expect(declaration(calendar, '.event .eventMeta', 'color')).toContain('var(--event-muted');
  expect(declaration(popover, '.item strong', 'color')).toContain('var(--item-ink');
  expect(declaration(popover, '.type', 'color')).toContain('var(--item-muted');
  expect(declaration(popover, '.time', 'color')).toContain('var(--item-muted');
});

test.each([
  ['.leaveType[aria-pressed=\'true\']', 'leave'], ['.taskType[aria-pressed=\'true\']', 'task'],
  ['.selectedDay.leaveDay', 'leave'], ['.selectedDay.taskDay', 'task'],
  ['.saveButton', 'task'], ['.leaveEditor .saveButton', 'leave'],
])('selected/control state %s keeps readable text and a gradient border', (selector, type) => {
  expect(declaration(calendar, selector, 'background')).toContain(`var(--${type}-edge) border-box`);
  expectContrast(calendarTokens[`--${type}-ink`], fillLayer(calendar, selector));
});

test('ordinary dates are unfilled, today has a black circle and selected-date chips retain readable gradients', () => {
  expect(declaration(calendar, '.day', 'background')).toBe('none');
  expect(declaration(calendar, '.day', 'box-shadow')).toBe('none');
  expect(declaration(calendar, '.day', 'border')).toBe('1px solid transparent');
  expect(contrast(declaration(calendar, '.day', 'color'), '#fff')).toBeGreaterThanOrEqual(4.5);
  expect(declaration(calendar, '.selectedDay', 'box-shadow')).toBe('none');
  expect(declaration(calendar, '.day.browseSelected', 'background')).toBeUndefined();
  expect(declaration(calendar, '.day.browseSelected', 'color')).toBeUndefined();
  expect(declaration(calendar, '.day.browseSelected', 'box-shadow')).toBe('none');
  expect(declaration(calendar, '.day.neutralTrial', 'background')).toBe('none');
  expect(declaration(calendar, '.today', 'text-decoration')).toBe('none');
  expect(declaration(calendar, '.today .dayNumber', 'width')).toBe('34px');
  expect(declaration(calendar, '.today .dayNumber', 'height')).toBe('34px');
  expect(declaration(calendar, '.today .dayNumber', 'border')).toBe('2px solid #111');
  expect(declaration(calendar, '.today .dayNumber', 'border-radius')).toBe('50%');
  expect(declaration(calendar, '.today .dayNumber', 'background')).toBe('transparent');
  const chip = '.selectedDates button';
  expect(declaration(calendar, chip, 'background')).toContain('padding-box');
  expect(declaration(calendar, chip, 'background')).toContain('border-box');
  expectContrast(declaration(calendar, chip, 'color'), fillLayer(calendar, chip));
  const holiday = '.day[data-calendar-holiday]';
  expect(declaration(calendar, holiday, 'background')).toContain('linear-gradient(135deg, #fff1f3, #ffdae2) padding-box');
  expect(declaration(calendar, holiday, 'background')).toContain('linear-gradient(135deg, #f2bbc6, #e9a3b4) border-box');
  expectContrast(declaration(calendar, '.day .holidayNumber', 'color'), fillLayer(calendar, holiday));
  expect(calendar.toString().indexOf(holiday)).toBeGreaterThan(calendar.toString().indexOf('.selectedDay.taskDay'));
  expect(calendar.toString().indexOf(holiday)).toBeGreaterThan(calendar.toString().indexOf('.day.neutralTrial'));
});

test('date backgrounds do not stretch to the height of a neighboring holiday label', () => {
  expect(declaration(calendar, '.day', 'align-self')).toBe('start');
  expect(declaration(calendar, '.day', 'height')).toBe('auto');
  expect(parseInt(declaration(calendar, '.day', 'min-height'), 10)).toBeGreaterThanOrEqual(44);
  expect(declaration(calendar, '.day[data-calendar-holiday=\'statutory\']', 'min-height')).toBe('66px');
  expect(declaration(calendar, '.holidayName', '-webkit-line-clamp')).toBe('2');
  expect(declaration(calendar, '.today .dayNumber', 'height')).toBe('34px');
  expect(declaration(calendar, '.day.mixedDay', 'background')).toContain('linear-gradient(to bottom right,');
});

test.each(['.selectedDay.taskDay', '.selectedDay.leaveDay'])('%s has a clearly distinguishable selection outline', selector => {
  const stroke = declaration(calendar, selector, 'box-shadow').match(/#[\da-f]{6}\b/i)?.[0];
  expect(stroke).toBeTruthy();
  expectContrast(stroke, fillLayer(calendar, selector), 3);
});

test('editor gradients retain readable labels, summaries and semantic gradient borders', () => {
  for (const type of ['task', 'leave']) {
    const selector = `.${type}Editor`;
    expect(declaration(calendar, selector, 'background')).toContain(`var(--${type}-edge) border-box`);
    expect(declaration(calendar, selector, 'border-color')).toBe('transparent');
    expectContrast(calendarTokens['--text'], fillLayer(calendar, selector));
    expectContrast(calendarTokens['--text-muted'], fillLayer(calendar, selector));
  }
});

test('hovering ordinary dates keeps them frameless while save controls retain their gradient border', () => {
  const dayHover = '.day:hover:not(:disabled)';
  expect(declaration(calendar, dayHover, 'border-color')).toBeUndefined();
  expect(declaration(calendar, dayHover, 'background')).toBeUndefined();
  expect(declaration(calendar, dayHover, 'box-shadow')).toBe('none');
  for (const selector of ['.saveButton:hover:not(:disabled)', '.leaveEditor .saveButton:hover:not(:disabled)']) {
    expect(declaration(calendar, selector, 'border-color')).toBeUndefined();
    expect(declaration(calendar, selector, 'background')).toBeUndefined();
    expect(declaration(calendar, selector, 'box-shadow')).toContain('inset');
  }
});

test('keyboard focus remains clearly visible on the light gradients', () => {
  expect(declaration(calendar, '.calendar button:focus-visible', 'outline')).toBe('2px solid var(--focus-ring)');
  for (const token of ['--task-fill', '--leave-fill', '--date-fill']) expectContrast(calendarTokens['--focus-ring'], calendarTokens[token], 3);
  expect(declaration(calendar, '.event .eventMain:focus-visible', 'outline-color')).toContain('var(--event-ink');
  expect(declaration(calendar, '.event .eventActions .smallButton:focus-visible', 'outline-color')).toContain('var(--event-ink');
  expect(contrast(popoverTokens['--popover-accent'], '#fff')).toBeGreaterThanOrEqual(3);
});

test.each(['task', 'leave'])('%s edit/delete actions remain readable through translucent default and hover backgrounds', type => {
  const ink = calendarTokens[`--${type}-ink`];
  const samples = gradientSamples(calendarTokens[`--${type}-fill`]);
  for (const selector of ['.event .eventActions .smallButton', '.event .eventActions .smallButton:hover:not(:disabled)']) {
    const background = declaration(calendar, selector, 'background');
    expect(background).toMatch(/^#ffffff[\da-f]{2}$/i);
    const alpha = parseInt(background.slice(-2), 16) / 255;
    const lowest = Math.min(...samples.map(base => contrast(ink, base.map(channel => 255 * alpha + channel * (1 - alpha)))));
    expect(lowest).toBeGreaterThanOrEqual(4.5);
  }
});
