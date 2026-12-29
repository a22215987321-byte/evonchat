import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export default function SpanishStudyBackButton({ onBack, backHref, className }) {
  const icon = <ChevronLeft size={24} aria-hidden="true" />;
  if (backHref) return <Link href={backHref} className={className} aria-label="返回 EVONCHAT" data-study-back>{icon}</Link>;
  if (onBack) return <button type="button" className={className} onClick={onBack} aria-label="返回" data-study-back>{icon}</button>;
  return null;
}
