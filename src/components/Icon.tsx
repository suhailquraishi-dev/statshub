import type { LucideIcon } from "lucide-react";

/**
 * ES icon rule: Lucide, stroke 2, currentColor. 20px by default, 16px in
 * compact spots. Decorative unless a label is given.
 */
export function Icon({ icon: I, size = "md", label }: { icon: LucideIcon; size?: "sm" | "md" | "lg"; label?: string }) {
  const px = size === "sm" ? 16 : size === "lg" ? 24 : 20;
  return <I width={px} height={px} strokeWidth={2} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined} focusable="false" className="fp-icon" />;
}
