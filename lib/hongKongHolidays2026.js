// Official Hong Kong 2026 holiday lists, checked on 19 October 2026.
// Public holidays below exclude the recurring Sunday holiday. Statutory
// holidays retain the festival dates; an employee's replacement day depends
// on their rest-day arrangements and must not be inferred from this list.
const freezeHolidays = holidays => Object.freeze(holidays.map(holiday => Object.freeze({
  ...holiday,
  ...(holiday.alternatives ? {
    alternatives: Object.freeze(holiday.alternatives.map(alternative => Object.freeze(alternative))),
  } : {}),
})));

export const HK_PUBLIC_HOLIDAYS_2026 = freezeHolidays([
  { date: '2026-01-01', name: '一月一日' },
  { date: '2026-02-17', name: '農曆年初一' },
  { date: '2026-02-18', name: '農曆年初二' },
  { date: '2026-02-19', name: '農曆年初三' },
  { date: '2026-04-03', name: '耶穌受難節' },
  { date: '2026-04-04', name: '耶穌受難節翌日' },
  { date: '2026-04-06', name: '清明節翌日', note: '清明節適逢星期日，翌日補假。' },
  { date: '2026-04-07', name: '復活節星期一翌日', note: '清明節翌日與復活節星期一重疊，增補公眾假期。' },
  { date: '2026-05-01', name: '勞動節' },
  { date: '2026-05-25', name: '佛誕翌日', note: '佛誕適逢星期日，翌日補假。' },
  { date: '2026-06-19', name: '端午節' },
  { date: '2026-07-01', name: '香港特別行政區成立紀念日' },
  { date: '2026-09-26', name: '中秋節翌日' },
  { date: '2026-10-01', name: '國慶日' },
  { date: '2026-10-19', name: '重陽節翌日', note: '重陽節適逢星期日，翌日補假。' },
  { date: '2026-12-25', name: '聖誕節' },
  { date: '2026-12-26', name: '聖誕節後第一個周日' },
]);

export const HK_STATUTORY_HOLIDAYS_2026 = freezeHolidays([
  { date: '2026-01-01', name: '一月一日' },
  { date: '2026-02-17', name: '農曆年初一' },
  { date: '2026-02-18', name: '農曆年初二' },
  { date: '2026-02-19', name: '農曆年初三' },
  { date: '2026-04-05', name: '清明節', note: '適逢星期日；若同為僱員休息日，補假須按個別休息日安排。' },
  { date: '2026-04-06', name: '復活節星期一', note: '由 2026 年起新增為法定假日。' },
  { date: '2026-05-01', name: '勞動節' },
  { date: '2026-05-24', name: '佛誕', note: '適逢星期日；若同為僱員休息日，補假須按個別休息日安排。' },
  { date: '2026-06-19', name: '端午節' },
  { date: '2026-07-01', name: '香港特別行政區成立紀念日' },
  { date: '2026-09-26', name: '中秋節翌日' },
  { date: '2026-10-01', name: '國慶日' },
  { date: '2026-10-18', name: '重陽節', note: '適逢星期日；若同為僱員休息日，補假須按個別休息日安排。' },
  {
    date: '2026-12-22',
    name: '冬節或聖誕節（由僱主選擇）',
    note: '12 月 22 日或 12 月 25 日，由僱主選擇其中一天，並非兩天皆為法定假日。',
    alternatives: [
      { date: '2026-12-22', name: '冬節' },
      { date: '2026-12-25', name: '聖誕節' },
    ],
  },
  { date: '2026-12-26', name: '聖誕節後第一個周日' },
]);

// Calendar marks are restricted to this verified year. Parse a bare local date
// explicitly: Date's YYYY-MM-DD parser uses UTC and can shift the weekday in
// time zones west of UTC. Invalid/normalised dates must not acquire a mark.
const readLocalHolidayDate = value => {
  if (typeof value !== 'string') return null;
  const match = /^2026-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  const date = new Date(2026, month - 1, day);
  return date.getFullYear() === 2026 && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
};

/**
 * Return a calendar mark, or null for an unlisted date/unsupported year or mode.
 * `conditional` means the employer selects ONE of the winter/Christmas dates;
 * consumers should expose the note instead of presenting both as entitlements.
 */
export function getHongKongHoliday(date, kind = 'public') {
  if (kind !== 'public' && kind !== 'statutory') return null;
  const localDate = readLocalHolidayDate(date);
  if (!localDate) return null;

  const holidays = kind === 'statutory' ? HK_STATUTORY_HOLIDAYS_2026 : HK_PUBLIC_HOLIDAYS_2026;
  for (const holiday of holidays) {
    if (holiday.alternatives) {
      const choice = holiday.alternatives.find(alternative => alternative.date === date);
      if (choice) {
        return Object.freeze({
          date,
          name: choice.name,
          kind,
          conditional: true,
          note: holiday.note,
          alternatives: holiday.alternatives,
        });
      }
    } else if (holiday.date === date) {
      return Object.freeze({ ...holiday, kind, conditional: false });
    }
  }

  return kind === 'public' && localDate.getDay() === 0
    ? Object.freeze({ date, name: '星期日', kind, conditional: false, recurring: true })
    : null;
}

export const HK_HOLIDAY_SOURCES = Object.freeze([
  Object.freeze({
    url: 'https://www.info.gov.hk/gia/general/202505/16/P2025051300354.htm',
    label: '香港政府：二○二六年公眾假期',
  }),
  Object.freeze({
    url: 'https://www.labour.gov.hk/tc/news/latest_holidays2026.htm',
    label: '勞工處：2026 年的法定假日',
  }),
]);
