"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface DarkSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
}

export default function DarkSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih opsi...",
  size = "md",
  className = "",
  disabled = false,
}: DarkSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const triggerPadding =
    size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm";

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-md border bg-canvas text-left transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${triggerPadding} ${
          open
            ? "border-fg-secondary text-fg"
            : "border-line text-fg hover:border-line-strong"
        }`}
      >
        <span className={`truncate ${selected ? "text-fg" : "text-fg-muted"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-fg-muted transition-transform duration-150 ${
            open ? "rotate-180 text-fg" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-md border border-line-strong bg-surface-elevated p-1 shadow-2xl"
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-fg-muted">
              Tidak ada pilihan
            </div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left transition-colors ${
                    size === "sm" ? "text-xs" : "text-sm"
                  } ${
                    isSelected
                      ? "bg-surface-hover font-medium text-fg"
                      : "text-fg-secondary hover:bg-surface-hover/70 hover:text-fg"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{opt.label}</p>
                    {opt.description && (
                      <p className="truncate text-[11px] font-normal text-fg-muted">
                        {opt.description}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-fg" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
