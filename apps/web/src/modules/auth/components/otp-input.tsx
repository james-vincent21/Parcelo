"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { OTP, normalizeOtp } from "@parcelo/shared";
import { cn } from "@/lib/utils";

/**
 * One box per character of the code. Typing moves to the next box, Backspace
 * goes back, and pasting the whole code (from the email) fills every box.
 * Input is tidied to the code alphabet: lower case becomes upper case, and
 * characters a code can't contain are ignored.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  invalid,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Called once all boxes are filled. */
  onComplete?: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const chars = Array.from({ length: OTP.length }, (_, i) => value[i] ?? "");

  const focus = (index: number) => {
    const box = boxes.current[Math.max(0, Math.min(OTP.length - 1, index))];
    box?.focus();
    box?.select();
  };

  /** Writes `text` starting at box `index`, then moves focus on. */
  const fill = (index: number, text: string) => {
    const clean = normalizeOtp(text);
    if (!clean) return;
    const next = (value.slice(0, index) + clean).slice(0, OTP.length);
    onChange(next);
    focus(next.length);
    if (next.length === OTP.length) onComplete?.(next);
  };

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (chars[index]) onChange(value.slice(0, index));
      else if (index > 0) {
        onChange(value.slice(0, index - 1));
        focus(index - 1);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focus(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focus(index + 1);
    }
  };

  const onPaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    fill(index, event.clipboardData.getData("text"));
  };

  return (
    <div
      role="group"
      aria-label={`${OTP.length}-character code`}
      className={cn("flex justify-between gap-2 sm:gap-3", invalid && "motion-safe:animate-shake")}
    >
      {chars.map((char, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          value={char}
          onChange={(event) => fill(Math.min(i, value.length), event.target.value.slice(-1))}
          onKeyDown={(event) => onKeyDown(i, event)}
          onPaste={(event) => onPaste(i, event)}
          onFocus={(event) => event.target.select()}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={OTP.length}
          aria-label={`Character ${i + 1} of ${OTP.length}`}
          aria-invalid={invalid || undefined}
          className={cn(
            "aspect-[5/6] w-full min-w-0 rounded-2xl border bg-white text-center font-mono text-2xl font-bold text-navy-900 uppercase transition-[border-color,box-shadow,transform] outline-none sm:text-[1.7rem]",
            "focus:border-brand-600 focus:ring-4 focus:ring-brand-600/12",
            char ? "border-navy-900/25 bg-navy-50/40" : "border-navy-900/12",
            invalid && "border-brand-600 bg-brand-50/60",
            disabled && "opacity-60",
          )}
        />
      ))}
    </div>
  );
}
