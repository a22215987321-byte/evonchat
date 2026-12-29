import { useCallback, useId, useRef } from "react";
import { BookOpen, Check } from "lucide-react";
import PortalPopover from "./PortalPopover";
import { AI_SKILLS } from "../lib/aiSkills";
import styles from "./AiSkillsMenu.module.css";

export default function AiSkillsMenu({ selectedSkillId, onSelect, open, onOpenChange, disabled = false }) {
  const triggerRef = useRef(null);
  const menuId = useId();
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  const selected = AI_SKILLS.find(skill => skill.id === selectedSkillId);
  return <>
    <button ref={triggerRef} type="button" className={styles.trigger}
      data-ai-skills-trigger aria-label="Skills" title={selected ? `Skills · ${selected.name}` : "Skills"}
      aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} aria-pressed={Boolean(selected)}
      disabled={disabled} onPointerDown={event => event.stopPropagation()}
      onClick={() => onOpenChange(!open)}>Skill</button>
    <PortalPopover anchorRef={triggerRef} open={open && !disabled} onClose={close} constrainToViewport>
      <div id={menuId} className={styles.menu} role="menu" aria-label="Skills" data-ai-skills-menu
        onKeyDown={event => {
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const items = [...event.currentTarget.querySelectorAll('[role="menuitemcheckbox"]')];
            const current = items.indexOf(document.activeElement);
            const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
              : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }
        }} onBlur={event => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== triggerRef.current) close();
        }}>
        <div className={styles.heading} role="presentation"><BookOpen size={18} aria-hidden="true" />Skills</div>
        {AI_SKILLS.map(skill => {
          const applied = selectedSkillId === skill.id;
          return <button type="button" key={skill.id} role="menuitemcheckbox" aria-label={skill.name}
            aria-checked={applied} data-ai-skill={skill.id} className={styles.item}
            onClick={() => onSelect(applied ? null : skill.id)}>
            <span className={styles.content}><strong>{skill.name}</strong><span className={styles.description}>{skill.description}</span></span>
            <span className={styles.state} aria-hidden="true">{applied && <Check size={16} />}<span>{applied ? "已套用" : "套用"}</span></span>
          </button>;
        })}
      </div>
    </PortalPopover>
  </>;
}
