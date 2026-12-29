import { Layers } from "lucide-react";
import NavItem from "./NavItem";

export default function PhotoCraftNavItem(props) {
  return <NavItem icon={<Layers size={20} color="#fff" aria-hidden="true" />} iconBg="#355b92"
    label="PhotoCraft" sublabel="圖層影像編輯" {...props} />;
}
