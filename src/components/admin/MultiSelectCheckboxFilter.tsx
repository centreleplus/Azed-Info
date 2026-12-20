import React, { useState, useRef, useEffect } from "react";
import { Check, ChevronDown, RotateCcw } from "lucide-react";

export interface MultiSelectOption {
  value: string;
  label: string;
  count?: number;
  accentClassName?: string;
}

export interface MultiSelectCheckboxFilterProps {
  label: string;
  icon?: React.ReactNode;
  placeholder: string;
  options: MultiSelectOption[];
  selectedValues: string[];
  onChange: (nextValues: string[]) => void;
  id?: string;
}

export const MultiSelectCheckboxFilter: React.FC<MultiSelectCheckboxFilterProps> = ({
  label,
  icon,
  placeholder,
  options,
  selectedValues,
  onChange,
  id
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectedSet = new Set(selectedValues);
  const selectedCount = selectedValues.length;
  const allSelected = options.length > 0 && selectedCount === options.length;

  const toggleOption = (value: string) => {
    if (selectedSet.has(value)) {
      onChange(selectedValues.filter((v) => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  const handleSelectAll = () => {
    onChange(options.map((opt) => opt.value));
  };

  const handleReset = () => {
    onChange([]);
  };

  const selectedLabels = options
    .filter((opt) => selectedSet.has(opt.value))
    .map((opt) => opt.label);

  const summaryText =
    selectedCount === 0
      ? placeholder
      : selectedCount === 1
      ? selectedLabels[0] || selectedValues[0]
      : `${label} (${selectedCount})`;

  return (
    <div ref={containerRef} className="relative space-y-1">
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide !leading-tight"
      >
        {icon && <span className="shrink-0">{icon}</span>}
        <span>{label}</span>
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full h-9 px-2.5 bg-white dark:bg-slate-800 border rounded-lg text-xs flex items-center justify-between gap-2 transition-all cursor-pointer text-left !leading-tight ${
          isOpen
            ? "border-emerald-500 ring-2 ring-emerald-500/20 text-slate-900 dark:text-white"
            : selectedCount > 0
            ? "border-emerald-400 dark:border-emerald-600/80 text-slate-900 dark:text-white bg-emerald-50/30 dark:bg-emerald-950/20"
            : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600"
        }`}
      >
        <span className="truncate font-medium flex items-center gap-1.5 min-w-0">
          <span className="truncate">{summaryText}</span>
          {selectedCount > 0 && (
            <span className="shrink-0 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold !leading-none">
              {selectedCount}
            </span>
          )}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-slate-400 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-emerald-600" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-multiselectable="true"
          aria-label={label}
          className="absolute left-0 right-0 sm:min-w-[260px] mt-1.5 z-50 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden"
        >
          {/* Quick Actions Header */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSelectAll}
              disabled={allSelected || options.length === 0}
              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer !leading-tight"
            >
              Tout sélectionner
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={selectedCount === 0}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer !leading-tight"
            >
              <RotateCcw size={11} />
              <span>Réinitialiser</span>
            </button>
          </div>

          {/* Options List */}
          <div className="max-h-[320px] overflow-y-auto p-1.5 space-y-0.5">
            {options.length === 0 ? (
              <div className="px-2.5 py-3 text-[11px] text-slate-400 text-center italic">
                Aucune option disponible
              </div>
            ) : (
              options.map((opt) => {
                const isChecked = selectedSet.has(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer select-none transition-colors !leading-tight ${
                      isChecked
                        ? "bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleOption(opt.value)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600"
                        }`}
                      >
                        {isChecked && <Check size={11} strokeWidth={3} />}
                      </span>
                      {opt.accentClassName && (
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full shrink-0 ${opt.accentClassName}`}
                        />
                      )}
                      <span className="text-xs font-medium truncate">{opt.label}</span>
                    </span>

                    {typeof opt.count === "number" && (
                      <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {opt.count}
                      </span>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiSelectCheckboxFilter;
