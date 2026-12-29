import {
  HK_PUBLIC_HOLIDAYS_2026,
  HK_STATUTORY_HOLIDAYS_2026,
  HK_HOLIDAY_SOURCES,
  getHongKongHoliday,
} from '../lib/hongKongHolidays2026';

const weekday = date => new Date(`${date}T00:00:00.000Z`).getUTCDay();
const byName = (holidays, name) => holidays.find(holiday => holiday.name === name);

describe.each([
  ['public', HK_PUBLIC_HOLIDAYS_2026, 17],
  ['statutory', HK_STATUTORY_HOLIDAYS_2026, 15],
])('%s holiday data', (type, holidays, count) => {
  test('has the official count of unique, chronological 2026 dates', () => {
    expect(holidays).toHaveLength(count);
    const dates = holidays.map(holiday => holiday.date);
    expect(new Set(dates).size).toBe(count);
    expect(dates).toEqual([...dates].sort());
    holidays.forEach(holiday => {
      expect(holiday.date).toMatch(/^2026-\d{2}-\d{2}$/);
      expect(new Date(`${holiday.date}T00:00:00.000Z`).toISOString().slice(0, 10)).toBe(holiday.date);
      expect(typeof holiday.name).toBe('string');
      expect(holiday.name.trim()).not.toBe('');
    });
  });

  test('is read-only, including holiday records and optional choices', () => {
    expect(Object.isFrozen(holidays)).toBe(true);
    holidays.forEach(holiday => {
      expect(Object.isFrozen(holiday)).toBe(true);
      if (holiday.alternatives) {
        expect(Object.isFrozen(holiday.alternatives)).toBe(true);
        holiday.alternatives.forEach(choice => expect(Object.isFrozen(choice)).toBe(true));
      }
    });
  });
});

test('public-holiday weekdays match the gazetted sequence and exclude recurring Sundays', () => {
  // Sunday = 0. This independent sequence is from the government gazette table.
  expect(HK_PUBLIC_HOLIDAYS_2026.map(holiday => weekday(holiday.date)))
    .toEqual([4, 2, 3, 4, 5, 6, 1, 2, 5, 1, 5, 3, 6, 4, 1, 5, 6]);
  expect(HK_PUBLIC_HOLIDAYS_2026.every(holiday => weekday(holiday.date) !== 0)).toBe(true);
});

test('April public-holiday names follow the gazette, including the overlapping festivals', () => {
  expect(HK_PUBLIC_HOLIDAYS_2026.filter(holiday => holiday.date.startsWith('2026-04')).map(({ date, name }) => ({ date, name })))
    .toEqual([
      { date: '2026-04-03', name: '耶穌受難節' },
      { date: '2026-04-04', name: '耶穌受難節翌日' },
      { date: '2026-04-06', name: '清明節翌日' },
      { date: '2026-04-07', name: '復活節星期一翌日' },
    ]);
});

test('statutory holidays retain original Sunday festival dates rather than public replacement dates', () => {
  const festivalDates = [
    ['清明節', '2026-04-05'],
    ['佛誕', '2026-05-24'],
    ['重陽節', '2026-10-18'],
  ];
  for (const [name, date] of festivalDates) {
    expect(byName(HK_STATUTORY_HOLIDAYS_2026, name).date).toBe(date);
    expect(weekday(date)).toBe(0);
    expect(byName(HK_STATUTORY_HOLIDAYS_2026, name).note).toContain('個別休息日安排');
    expect(HK_PUBLIC_HOLIDAYS_2026.some(holiday => holiday.date === date)).toBe(false);
  }
  expect(HK_STATUTORY_HOLIDAYS_2026.some(holiday => ['2026-04-07', '2026-05-25', '2026-10-19'].includes(holiday.date))).toBe(false);
});

test('Easter Monday is included in 2026 statutory holidays but Good Friday and its following day are not yet included', () => {
  expect(byName(HK_STATUTORY_HOLIDAYS_2026, '復活節星期一').date).toBe('2026-04-06');
  expect(weekday(byName(HK_STATUTORY_HOLIDAYS_2026, '復活節星期一').date)).toBe(1);
  expect(byName(HK_STATUTORY_HOLIDAYS_2026, '耶穌受難節')).toBeUndefined();
  expect(byName(HK_STATUTORY_HOLIDAYS_2026, '耶穌受難節翌日')).toBeUndefined();
});

test('winter solstice or Christmas is one entitlement with two employer-selected dates', () => {
  const choices = HK_STATUTORY_HOLIDAYS_2026.filter(holiday => holiday.alternatives);
  expect(choices).toHaveLength(1);
  expect(choices[0].alternatives).toEqual([
    { date: '2026-12-22', name: '冬節' },
    { date: '2026-12-25', name: '聖誕節' },
  ]);
  expect(choices[0].date).toBe('2026-12-22');
  expect(choices[0].name).toContain('由僱主選擇');
  expect(choices[0].alternatives.map(choice => weekday(choice.date))).toEqual([2, 5]);
  expect(HK_STATUTORY_HOLIDAYS_2026.some(holiday => holiday.date === '2026-12-25')).toBe(false);
  expect(byName(HK_STATUTORY_HOLIDAYS_2026, '聖誕節後第一個周日').date).toBe('2026-12-26');
});

test('source links identify the official public and statutory 2026 lists', () => {
  expect(HK_HOLIDAY_SOURCES).toHaveLength(2);
  expect(HK_HOLIDAY_SOURCES.map(source => new URL(source.url).hostname))
    .toEqual(['www.info.gov.hk', 'www.labour.gov.hk']);
  expect(HK_HOLIDAY_SOURCES[0].url).toContain('P2025051300354.htm');
  expect(HK_HOLIDAY_SOURCES[1].url).toContain('latest_holidays2026.htm');
  expect(Object.isFrozen(HK_HOLIDAY_SOURCES)).toBe(true);
  HK_HOLIDAY_SOURCES.forEach(source => {
    expect(source.label.trim()).not.toBe('');
    expect(Object.isFrozen(source)).toBe(true);
  });
});

describe('calendar holiday marks', () => {
  test('defaults to public holidays and preserves the verified holiday names', () => {
    expect(getHongKongHoliday('2026-01-01')).toEqual({
      date: '2026-01-01', name: '一月一日', kind: 'public', conditional: false,
    });
    expect(getHongKongHoliday('2026-01-02')).toBeNull();
    for (const holiday of HK_PUBLIC_HOLIDAYS_2026) {
      const mark = getHongKongHoliday(holiday.date, 'public');
      expect(mark.name).toBe(holiday.name);
      expect(mark.conditional).toBe(false);
      expect(Object.isFrozen(mark)).toBe(true);
    }
  });

  test('includes every 2026 Sunday as a public holiday but not an automatic statutory holiday', () => {
    let sundayCount = 0;
    for (let month = 0; month < 12; month += 1) {
      for (let day = 1; day <= 31; day += 1) {
        const localDate = new Date(2026, month, day);
        if (localDate.getMonth() !== month || localDate.getDay() !== 0) continue;
        const date = `2026-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const mark = getHongKongHoliday(date, 'public');
        expect(mark).toEqual({ date, name: '星期日', kind: 'public', conditional: false, recurring: true });
        expect(Object.isFrozen(mark)).toBe(true);
        sundayCount += 1;
      }
    }
    expect(sundayCount).toBe(52);
    expect(getHongKongHoliday('2026-01-04', 'statutory')).toBeNull();
  });

  test('switching modes distinguishes festival dates and replacement public holidays', () => {
    expect(getHongKongHoliday('2026-04-05', 'public').name).toBe('星期日');
    expect(getHongKongHoliday('2026-04-05', 'statutory').name).toBe('清明節');
    expect(getHongKongHoliday('2026-04-06', 'public').name).toBe('清明節翌日');
    expect(getHongKongHoliday('2026-04-06', 'statutory').name).toBe('復活節星期一');
    expect(getHongKongHoliday('2026-04-07', 'public').name).toBe('復活節星期一翌日');
    expect(getHongKongHoliday('2026-04-07', 'statutory')).toBeNull();
    expect(getHongKongHoliday('2026-05-24', 'public').name).toBe('星期日');
    expect(getHongKongHoliday('2026-05-24', 'statutory').name).toBe('佛誕');
    expect(getHongKongHoliday('2026-05-25', 'statutory')).toBeNull();
    expect(getHongKongHoliday('2026-10-18', 'public').name).toBe('星期日');
    expect(getHongKongHoliday('2026-10-18', 'statutory').name).toBe('重陽節');
    expect(getHongKongHoliday('2026-10-19', 'public').name).toBe('重陽節翌日');
    expect(getHongKongHoliday('2026-10-19', 'statutory')).toBeNull();
  });

  test('winter solstice and Christmas are conditional alternatives, not two confirmed statutory entitlements', () => {
    for (const [date, name] of [['2026-12-22', '冬節'], ['2026-12-25', '聖誕節']]) {
      const mark = getHongKongHoliday(date, 'statutory');
      expect(mark).toMatchObject({ date, name, kind: 'statutory', conditional: true });
      expect(mark.note).toContain('由僱主選擇其中一天');
      expect(mark.alternatives).toEqual([
        { date: '2026-12-22', name: '冬節' },
        { date: '2026-12-25', name: '聖誕節' },
      ]);
      expect(Object.isFrozen(mark)).toBe(true);
      expect(Object.isFrozen(mark.alternatives)).toBe(true);
    }
    expect(getHongKongHoliday('2026-12-22', 'public')).toBeNull();
    expect(getHongKongHoliday('2026-12-25', 'public').conditional).toBe(false);
    expect(HK_STATUTORY_HOLIDAYS_2026).toHaveLength(15);
  });

  test.each([
    '2026-02-29', '2026-04-31', '2026-00-01', '2026-13-01', '2026-01-00', '2026-01-32',
    '2026-1-01', '2026-01-1', '2026-01-01T00:00:00Z', ' 2026-01-01',
    '2025-12-28', '2027-01-03', '', null, undefined, 20260101, new Date(2026, 0, 1),
  ])('does not mark invalid dates, date-times or unverified years: %p', date => {
    expect(getHongKongHoliday(date, 'public')).toBeNull();
    expect(getHongKongHoliday(date, 'statutory')).toBeNull();
  });

  test.each(['invalid', '', null, false])('does not silently fall back for an unsupported mode: %p', kind => {
    expect(getHongKongHoliday('2026-01-01', kind)).toBeNull();
  });
});
