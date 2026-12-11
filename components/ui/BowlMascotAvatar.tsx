"use client";

import React from "react";

export type MascotState = "idle" | "thinking";
export type MascotSize = "sm" | "md" | "lg";

const SIZE_MAP: Record<MascotSize, string> = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-20 w-20",
};

/**
 * Cute animated food-bowl mascot ("Mangkok Asupin") with arms and legs.
 * - `idle`: calm friendly bowl with gentle breathing bob.
 * - `thinking`: sways, taps feet, searches with eyes + magnifying glass,
 *   and shows floating thought dots while the AI is thinking/searching.
 */
export function BowlMascotAvatar({
  state = "idle",
  size = "sm",
  className = "",
}: {
  state?: MascotState;
  size?: MascotSize;
  className?: string;
}) {
  const isThinking = state === "thinking";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${
        size === "lg"
          ? "bg-mint-soft ring-2 ring-brand/15 shadow-card p-1"
          : "bg-mint-soft ring-1 ring-brand/15"
      } ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft ground shadow */}
        <ellipse
          cx="50"
          cy="91"
          rx={isThinking ? "20" : "22"}
          ry="4"
          fill="#0f2a1d"
          fillOpacity="0.12"
        />

        {/* Floating thought / search sparkles when thinking */}
        {isThinking && (
          <g>
            <circle
              cx="80"
              cy="20"
              r="3"
              fill="#d4f36a"
              stroke="#1b7a56"
              strokeWidth="1.5"
              className="mascot-thought-1"
            />
            <circle
              cx="88"
              cy="12"
              r="4"
              fill="#d4f36a"
              stroke="#1b7a56"
              strokeWidth="1.5"
              className="mascot-thought-2"
            />
            <circle
              cx="72"
              cy="12"
              r="2.2"
              fill="#1b7a56"
              className="mascot-thought-3"
            />
          </g>
        )}

        {/* Steam wisps */}
        <path
          d="M39 27 C37 22, 41 19, 39 14"
          stroke="#1b7a56"
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="mascot-steam-1"
        />
        <path
          d="M55 25 C53 20, 57 17, 55 12"
          stroke="#2a9d92"
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="mascot-steam-2"
        />

        {/* Main character group */}
        <g className={isThinking ? "mascot-think-body" : "mascot-idle-body"}>
          {/* Left Leg & Foot */}
          <g className={isThinking ? "mascot-foot-l" : ""}>
            <path
              d="M40 75 L38 86"
              stroke="#0f2a1d"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <ellipse cx="35.5" cy="87.5" rx="5.5" ry="3.2" fill="#1b7a56" />
          </g>

          {/* Right Leg & Foot */}
          <g className={isThinking ? "mascot-foot-r" : ""}>
            <path
              d="M60 75 L62 86"
              stroke="#0f2a1d"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <ellipse cx="64.5" cy="87.5" rx="5.5" ry="3.2" fill="#1b7a56" />
          </g>

          {/* Left Arm */}
          {isThinking ? (
            /* Left hand raised toward chin in thinking pose */
            <g className="mascot-arm-think">
              <path
                d="M23 53 C14 55, 16 64, 28 60"
                stroke="#0f2a1d"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <circle cx="29" cy="60" r="3.6" fill="#d4f36a" stroke="#0f2a1d" strokeWidth="1.8" />
            </g>
          ) : (
            <g>
              <path
                d="M22 52 C14 56, 13 62, 17 65"
                stroke="#0f2a1d"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <circle cx="17.5" cy="65.5" r="3.4" fill="#d4f36a" stroke="#0f2a1d" strokeWidth="1.8" />
            </g>
          )}

          {/* Right Arm */}
          {isThinking ? (
            /* Right hand holding a mini magnifying glass */
            <g className="mascot-arm-search">
              <path
                d="M78 52 C86 50, 89 43, 85 38"
                stroke="#0f2a1d"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <circle cx="84.5" cy="38" r="3.4" fill="#d4f36a" stroke="#0f2a1d" strokeWidth="1.8" />
              {/* Magnifying glass */}
              <line
                x1="84"
                y1="37"
                x2="89"
                y2="31"
                stroke="#0f2a1d"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle
                cx="91.5"
                cy="27.5"
                r="6.2"
                fill="#ffffff"
                fillOpacity="0.9"
                stroke="#1b7a56"
                strokeWidth="2.4"
              />
            </g>
          ) : (
            <g>
              <path
                d="M78 52 C86 48, 88 42, 85 38"
                stroke="#0f2a1d"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <circle cx="84.5" cy="37.5" r="3.4" fill="#d4f36a" stroke="#0f2a1d" strokeWidth="1.8" />
            </g>
          )}

          {/* Food mound inside the bowl (rice + veggies + garnish) */}
          <path
            d="M25 43 C27 31, 39 28, 50 29 C61 28, 73 31, 75 43 Z"
            fill="#ffffff"
            stroke="#0f2a1d"
            strokeWidth="2"
          />
          {/* Broccoli / green leaf garnish */}
          <circle cx="38" cy="36" r="5" fill="#1b7a56" />
          <circle cx="43" cy="34" r="4.5" fill="#2a9d92" />
          {/* Warm egg / carrot bite */}
          <circle cx="60" cy="36" r="4.8" fill="#d4f36a" stroke="#1b7a56" strokeWidth="1.2" />
          <circle cx="60" cy="36" r="2" fill="#ef7656" />

          {/* Bowl Body */}
          <path
            d="M21 43 L79 43 C79 65, 67 77, 50 77 C33 77, 21 65, 21 43 Z"
            fill="#ffffff"
            stroke="#0f2a1d"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Green Rim & Accent Band */}
          <rect
            x="19"
            y="41"
            width="62"
            height="6.5"
            rx="3.25"
            fill="#1b7a56"
            stroke="#0f2a1d"
            strokeWidth="2"
          />

          {/* Bowl base foot-ring */}
          <path
            d="M39 76.5 L61 76.5"
            stroke="#1b7a56"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Face on the bowl */}
          <g className={isThinking ? "mascot-eyes-search" : ""}>
            {/* Eyes */}
            <circle cx="41" cy="57" r="2.8" fill="#0f2a1d" />
            <circle cx="40.2" cy="56" r="0.9" fill="#ffffff" />

            <circle cx="59" cy="57" r="2.8" fill="#0f2a1d" />
            <circle cx="58.2" cy="56" r="0.9" fill="#ffffff" />

            {/* Subtle eyebrows when thinking */}
            {isThinking && (
              <>
                <path
                  d="M37.5 52.2 L43.5 53.2"
                  stroke="#0f2a1d"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M56.5 53.2 L62.5 52"
                  stroke="#0f2a1d"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </>
            )}
          </g>

          {/* Rosy cheeks */}
          <ellipse cx="34.5" cy="61" rx="3" ry="1.8" fill="#ef7656" fillOpacity="0.45" />
          <ellipse cx="65.5" cy="61" rx="3" ry="1.8" fill="#ef7656" fillOpacity="0.45" />

          {/* Mouth */}
          {isThinking ? (
            /* Cute "hmm" mouth */
            <circle cx="50" cy="63" r="2.1" fill="#0f2a1d" />
          ) : (
            /* Happy smile */
            <path
              d="M45.5 61.5 C47.5 64.5, 52.5 64.5, 54.5 61.5"
              stroke="#0f2a1d"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>
    </div>
  );
}
