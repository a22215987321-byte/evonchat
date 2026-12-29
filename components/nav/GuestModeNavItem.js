import { MessagesSquare } from "lucide-react";
import NavItem from "./NavItem";

export default function GuestModeNavItem({ active, onClick, mobileTouch = false }) {
  return <NavItem icon={<MessagesSquare size={20} color="#fff" />} iconBg="linear-gradient(135deg,#64748b,#334155)"
    label="訪客模式" active={active} onClick={onClick} mobileTouch={mobileTouch} />;
}
