import { Bookmark } from "lucide-react";
import NavItem from "./NavItem";

export default function FavoritesNavItem({ active, onClick, mobileTouch = false }) {
  return <NavItem icon={<Bookmark size={20} color="#fff" />} iconBg="linear-gradient(135deg,#4f46e5,#7c3aed)"
    label="收藏" sublabel="AI 回答・文件整理" active={active} onClick={onClick} mobileTouch={mobileTouch} />;
}
