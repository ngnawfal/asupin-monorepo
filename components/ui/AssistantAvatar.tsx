import { LogoMark } from "@/components/ds/LogoMark";

export type AssistantState = "idle" | "thinking";
export type AssistantSize = "sm" | "md" | "lg";

const BOX: Record<AssistantSize, string> = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-20 w-20",
};

const MARK_PX: Record<AssistantSize, number> = {
  sm: 24,
  md: 32,
  lg: 54,
};

/**
 * The Asupin assistant's face: the brand symbol on a mint disc.
 * - `idle`: a slow float.
 * - `thinking`: a gentle sway with three pulsing dots while the answer is being prepared.
 * Both animations are switched off for people who prefer reduced motion.
 */
export function AssistantAvatar({
  state = "idle",
  size = "sm",
  className = "",
}: {
  state?: AssistantState;
  size?: AssistantSize;
  className?: string;
}) {
  const thinking = state === "thinking";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-mint-soft ring-brand/15 ${
        size === "lg" ? "p-1 shadow-card ring-2" : "ring-1"
      } ${BOX[size]} ${className}`}
      aria-hidden="true"
    >
      <LogoMark size={MARK_PX[size]} className={thinking ? "assistant-think" : "assistant-bob"} />
      {thinking && (
        <span className="absolute -right-1 -top-1 flex items-center gap-0.5 rounded-full bg-white px-1.5 py-1 shadow-card ring-1 ring-brand/15">
          <span className="assistant-dot h-1 w-1 rounded-full bg-brand" />
          <span className="assistant-dot h-1 w-1 rounded-full bg-brand [animation-delay:0.2s]" />
          <span className="assistant-dot h-1 w-1 rounded-full bg-brand [animation-delay:0.4s]" />
        </span>
      )}
    </div>
  );
}
