import { ChartCandlestick } from "lucide-react";
import NavItem from "./NavItem";

export default function StockTableNavItem(props) {
  return <NavItem icon={<ChartCandlestick size={20} color="#fff" aria-hidden="true" />} iconBg="#19565d"
    label="麻雀股票" {...props} />;
}
