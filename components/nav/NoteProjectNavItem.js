import { BookOpen, NotebookPen } from "lucide-react";
import NavItem from "./NavItem";

const PROJECTS = {
  zettlr: {
    label: "Zettlr",
    sublabel: "Markdown 寫作",
    icon: <NotebookPen size={20} color="#fff" />,
    iconBg: "#277966",
  },
  joplin: {
    label: "Joplin",
    sublabel: "網頁筆記",
    href: "https://app.joplincloud.com/",
    target: "_blank",
    icon: <BookOpen size={20} color="#fff" />,
    iconBg: "#295aa8",
  },
};

export default function NoteProjectNavItem({ project, compact, mobileTouch, active, onClick }) {
  return <NavItem {...PROJECTS[project]} compact={compact} mobileTouch={mobileTouch} active={active} onClick={onClick} />;
}
