import NavItem from './NavItem';

export default function ScheduleNavItem({ active, onClick, mobileTouch = false }) {
  return <NavItem icon="📅" iconImg="/icons/calendar.png"
    iconBg="linear-gradient(135deg,#0891b2,#0e7490)"
    label="排程" sublabel="行事曆・休假" mobileTouch={mobileTouch}
    active={active} onClick={onClick} />;
}
