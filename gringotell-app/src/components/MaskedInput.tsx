"use client";

import {
  formatBRLInput,
  formatPhoneBR,
  parseBRLInputToCents,
  parsePhoneBR,
} from "@/lib/format-input";
import {
  InputHTMLAttributes,
  useCallback,
  useState,
} from "react";

type MaskType = "phone" | "brl";

type MaskedInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "value" | "defaultValue" | "type"
> & {
  mask: MaskType;
  defaultValue?: string | number;
  onFormattedChange?: (formatted: string) => void;
};

function formatInitial(mask: MaskType, value: string | number | undefined): string {
  if (value === undefined || value === "") return "";
  if (mask === "phone") {
    return formatPhoneBR(String(value));
  }
  if (typeof value === "number") {
    return formatBRLInput(String(value));
  }
  return formatBRLInput(String(value));
}

function normalize(mask: MaskType, formatted: string): string {
  if (mask === "phone") return parsePhoneBR(formatted);
  return String(parseBRLInputToCents(formatted));
}

export function MaskedInput({
  mask,
  defaultValue,
  name,
  className,
  onFormattedChange,
  ...props
}: MaskedInputProps) {
  const [display, setDisplay] = useState(() =>
    formatInitial(mask, defaultValue),
  );
  const [seenDefault, setSeenDefault] = useState(defaultValue);
  const [seenMask, setSeenMask] = useState(mask);
  if (defaultValue !== seenDefault || mask !== seenMask) {
    setSeenDefault(defaultValue);
    setSeenMask(mask);
    setDisplay(formatInitial(mask, defaultValue));
  }

  const applyFormat = useCallback(
    (raw: string) => {
      const formatted = mask === "phone" ? formatPhoneBR(raw) : formatBRLInput(raw);
      setDisplay(formatted);
      onFormattedChange?.(formatted);
    },
    [mask, onFormattedChange],
  );

  return (
    <>
      <input
        {...props}
        type="text"
        inputMode={mask === "phone" ? "tel" : "decimal"}
        value={display}
        onChange={(e) => applyFormat(e.target.value)}
        className={className}
      />
      {name ? (
        <input type="hidden" name={name} value={normalize(mask, display)} />
      ) : null}
    </>
  );
}
