import { FilePenLine } from "lucide-react";
import NavItem from "./NavItem";

export default function FormattingNavItem({ active, onClick, mobileTouch = false }) {
  return <NavItem icon={<FilePenLine size={20} color="#fff" />} iconBg="linear-gradient(135deg,#475569,#1e293b)"
    label="格式化" active={active} onClick={onClick} mobileTouch={mobileTouch} />;
}
