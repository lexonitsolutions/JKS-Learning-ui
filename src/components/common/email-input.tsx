"use client";

import { useEffect, useId, useRef, useState } from "react";
import { emailProblem } from "@/lib/validation/email";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value"> & { value: string };

/**
 * An email field that explains a badly formed address under the box and stops
 * the form from being submitted until it is fixed.
 */
export function EmailInput({ value, className, onBlur, ...props }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [touched, setTouched] = useState(false);
  const problem = emailProblem(value);
  const shown = touched ? problem : null;

  useEffect(() => {
    ref.current?.setCustomValidity(problem ?? "");
  }, [problem]);

  return (
    <span className="block w-full">
      <input
        {...props}
        ref={ref}
        type="email"
        value={value}
        className={`${className ?? ""} ${shown ? "!border-rose-500" : ""}`}
        aria-invalid={shown ? true : undefined}
        aria-describedby={shown ? errorId : undefined}
        onBlur={(e) => {
          setTouched(true);
          onBlur?.(e);
        }}
        onInvalid={() => setTouched(true)}
      />
      {shown ? (
        <span id={errorId} role="alert" className="mt-1 block text-[11px] font-semibold normal-case tracking-normal text-rose-600 dark:text-rose-400">
          {shown}
        </span>
      ) : null}
    </span>
  );
}
