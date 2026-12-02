import { ICONS, ICON_SIZES, type IconName, type IconSize } from "./icons";

/**
 * The only way to draw an icon. Ask by meaning (`name`), never import from lucide-react in a page.
 * Lucide outline, currentColor, round caps. Sizes are tokens (see ICON_SIZES); the larger sizes use a
 * lighter stroke so they do not look heavier than the text beside them.
 * Decorative (hidden from screen readers) unless `label` is given. An icon-only button needs a label.
 */
export function Icon({ name, size = "md", label, className }: { name: IconName; size?: IconSize; label?: string; className?: string }) {
  const I = ICONS[name];
  const s = ICON_SIZES[size];
  return (
    <I
      width={s.px}
      height={s.px}
      strokeWidth={s.stroke}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable="false"
      data-icon={name}
      className={`fp-icon fp-icon--${size}${className ? ` ${className}` : ""}`}
    />
  );
}

export type { IconName, IconSize };
