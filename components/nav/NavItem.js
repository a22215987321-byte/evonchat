// 依圖示色系對應圖 3 風格的 Card Lift / Elevation 與 1px 斜向漸變邊框（左上白色 → 右下淺色 → 深色）
const HOVER_PALETTES = {
  blue: {
    border: "linear-gradient(135deg, #ffffff 0%, #93c5fd 55%, #1d4ed8 100%)",
    shadow: "0 8px 20px -6px rgba(37, 99, 235, 0.24), 0 2px 6px -1px rgba(15, 23, 42, 0.06)",
    tint: "linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(239, 246, 255, 0.92) 100%)",
  },
  cyan: {
    border: "linear-gradient(135deg, #ffffff 0%, #67e8f9 55%, #0e7490 100%)",
    shadow: "0 8px 20px -6px rgba(8, 145, 178, 0.24), 0 2px 6px -1px rgba(15, 23, 42, 0.06)",
    tint: "linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(236, 254, 255, 0.92) 100%)",
  },
  purple: {
    border: "linear-gradient(135deg, #ffffff 0%, #d8b4fe 55%, #6d28d9 100%)",
    shadow: "0 8px 20px -6px rgba(124, 58, 237, 0.24), 0 2px 6px -1px rgba(15, 23, 42, 0.06)",
    tint: "linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(245, 243, 255, 0.92) 100%)",
  },
  orange: {
    border: "linear-gradient(135deg, #ffffff 0%, #fdba74 55%, #ea580c 100%)",
    shadow: "0 8px 20px -6px rgba(234, 88, 12, 0.24), 0 2px 6px -1px rgba(15, 23, 42, 0.06)",
    tint: "linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 247, 237, 0.92) 100%)",
  },
  green: {
    border: "linear-gradient(135deg, #ffffff 0%, #86efac 55%, #15803d 100%)",
    shadow: "0 8px 20px -6px rgba(22, 163, 74, 0.22), 0 2px 6px -1px rgba(15, 23, 42, 0.06)",
    tint: "linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(240, 253, 244, 0.92) 100%)",
  },
  red: {
    border: "linear-gradient(135deg, #ffffff 0%, #fda4af 55%, #be123c 100%)",
    shadow: "0 8px 20px -6px rgba(220, 38, 38, 0.22), 0 2px 6px -1px rgba(15, 23, 42, 0.06)",
    tint: "linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 241, 242, 0.92) 100%)",
  },
};

function resolveHoverPalette(hoverAccent, iconBg) {
  if (hoverAccent && HOVER_PALETTES[hoverAccent]) return HOVER_PALETTES[hoverAccent];
  const bg = String(iconBg || "").toLowerCase();
  if (/#f59e0b|#fbbf24|#d97706|#ea580c|#f97316/.test(bg)) return HOVER_PALETTES.orange;
  if (/#dc2626|#b91c1c|#7c1d1d|#db2777|#ec4899|#d86f9d|#f3b7ce/.test(bg)) return HOVER_PALETTES.red;
  if (/#10b981|#16a34a|#166534|#065f46|#14532d|#277966/.test(bg)) return HOVER_PALETTES.green;
  if (/#0891b2|#0e7490|#0d9488|#19565d/.test(bg)) return HOVER_PALETTES.cyan;
  if (/#7c3aed|#8b5cf6|#a855f7|#9333ea|#4f46e5|#6366f1|#8d7be9|#6550bf|accent-2/.test(bg)) return HOVER_PALETTES.purple;
  return HOVER_PALETTES.blue;
}

export default function NavItem({
  icon,
  iconImg,
  iconImgFull = false,
  iconBg,
  hoverAccent,
  label,
  sublabel,
  active,
  onClick,
  compact,
  mobileTouch,
  href,
  target,
}) {
  const Element = href ? "a" : "button";
  const elementProps = href ? { href, target, draggable: false, rel: target === "_blank" ? "noopener noreferrer" : undefined } : { type: "button" };
  const palette = resolveHoverPalette(hoverAccent, iconBg);

  return (
    <Element
      {...elementProps}
      onClick={onClick}
      className={`fb nav-item-card ${active ? "act" : ""}`}
      style={{
        "--nav-lift-border": palette.border,
        "--nav-lift-shadow": palette.shadow,
        "--nav-lift-tint": palette.tint,
        width: "100%", display: "flex", alignItems: "center", gap: 10, position: "relative",
        padding: compact ? "8px 10px" : "9px 10px", boxSizing: "border-box",
        minHeight: `var(--navcard-height, ${mobileTouch ? "44px" : "auto"})`,
        borderRadius: "var(--navcard-radius, var(--radius-md))",
        border: active ? "1px solid var(--accent-active-border, transparent)" : "1px solid var(--navcard-border, transparent)",
        borderLeft: `var(--navcard-indicator-w, 1px) solid ${active ? "var(--accent-active-border, transparent)" : "var(--navcard-border, transparent)"}`,
        background: active ? "var(--accent-active)" : "var(--navcard-bg, transparent)",
        boxShadow: active ? "var(--navcard-active-glow, none)" : "none",
        color: "var(--text)", cursor: "pointer", textAlign: "left", textDecoration: "none",
      }}
    >
      <div style={{
        width: `var(--navcard-icon-size, ${compact ? "32px" : "34px"})`, height: `var(--navcard-icon-size, ${compact ? "32px" : "34px"})`,
        borderRadius: "var(--navcard-icon-radius, var(--radius-md))",
        background: iconImgFull ? "transparent" : iconBg,
        overflow: iconImgFull ? "hidden" : undefined,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: compact ? 16 : 18, flexShrink: 0,
      }}>
        {iconImg ? (
          <img
            src={iconImg}
            alt=""
            style={iconImgFull
              ? { width: "100%", height: "100%", objectFit: "cover", display: "block" }
              : { width: "58%", height: "58%", objectFit: "contain" }}
          />
        ) : icon}
      </div>
      <div style={{ minWidth: 0, overflow: "hidden" }}>
        <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</div>
        {sublabel && <div style={{ fontSize: 11, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sublabel}</div>}
      </div>
    </Element>
  );
}
