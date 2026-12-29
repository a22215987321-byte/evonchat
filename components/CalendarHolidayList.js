import { useId, useState } from 'react';
import { HK_PUBLIC_HOLIDAYS_2026, HK_STATUTORY_HOLIDAYS_2026, HK_HOLIDAY_SOURCES } from '../lib/hongKongHolidays2026';
import styles from './CalendarHolidayList.module.css';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
function shortDate(value) {
  const [, month, day] = value.split('-').map(Number);
  return `${month}月${day}日`;
}
function weekday(value) {
  const [year, month, day] = value.split('-').map(Number);
  return `星期${WEEKDAYS[new Date(year, month - 1, day).getDay()]}`;
}

export default function CalendarHolidayList() {
  const [kind, setKind] = useState('public');
  const id = useId();
  const statutory = kind === 'statutory';
  const holidays = statutory ? HK_STATUTORY_HOLIDAYS_2026 : HK_PUBLIC_HOLIDAYS_2026;
  const source = HK_HOLIDAY_SOURCES.find(item => statutory ? item.url.includes('labour.gov.hk') : item.url.includes('gov.hk/tc/about')) || HK_HOLIDAY_SOURCES[statutory ? 1 : 0];

  return <section className={styles.panel} data-calendar-holidays data-calendar-sheet-gesture-ignore aria-label="2026 香港假期">
    <div className={styles.heading}>
      <h3>2026 香港</h3>
      <select aria-label="假期類別" value={kind} onChange={event => setKind(event.target.value)}>
        <option value="public">公眾假期</option>
        <option value="statutory">法定假日</option>
      </select>
    </div>
    <p id={`${id}-note`} className={styles.note}>{statutory ? '15 天 · 休息日重疊時，補假按個人休息日安排。' : '17 天 · 另包括每個星期日。'}</p>
    <ol className={styles.list} tabIndex={0} aria-label={statutory ? '2026 香港法定假日清單' : '2026 香港公眾假期清單'} aria-describedby={`${id}-note`}>
      {holidays.map(item => <li key={item.date} className={styles.holiday} data-holiday-date={item.date}>
        <div className={styles.date}>
          {item.alternatives?.length ? <span>{item.alternatives.map(option => shortDate(option.date)).join(' 或 ')}</span> : <><time dateTime={item.date}>{shortDate(item.date)}</time><span className={styles.weekday}>{weekday(item.date)}</span></>}
        </div>
        <div className={styles.description}><strong>{item.name}</strong>{item.note && <span>{item.note}</span>}</div>
      </li>)}
    </ol>
    {source && <a className={styles.source} href={source.url} target="_blank" rel="noopener noreferrer">政府資料來源 ↗</a>}
  </section>;
}
