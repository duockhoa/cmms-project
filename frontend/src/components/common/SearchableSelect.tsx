import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function removeVietnameseTones(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export interface SearchableOption {
  value: string;
  label: string;
  subLabel?: string;
  tag?: string;
  tagColor?: string;
  disabled?: boolean;
  raw?: any;
}

export interface SearchableSelectProps {
  options: SearchableOption[];
  value: string;
  onChange: (value: string, option?: SearchableOption) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  clearable?: boolean;
  required?: boolean;
  renderOption?: (option: SearchableOption) => React.ReactNode;
  emptyText?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Tìm kiếm hoặc chọn...',
  disabled = false,
  className = '',
  compact = false,
  clearable = true,
  required = false,
  renderOption,
  emptyText,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  useEffect(() => {
    if (!isTyping) {
      setInputText(selectedOption ? selectedOption.label : '');
    }
  }, [selectedOption, isTyping]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsTyping(false);
        setInputText(selectedOption ? selectedOption.label : '');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedOption]);

  const filteredOptions = useMemo(() => {
    if (!isTyping || !inputText.trim()) return options;
    const cleanQuery = removeVietnameseTones(inputText.trim());

    return options.filter((opt) => {
      const matchLabel = removeVietnameseTones(opt.label).includes(cleanQuery);
      const matchSub = opt.subLabel ? removeVietnameseTones(opt.subLabel).includes(cleanQuery) : false;
      const matchTag = opt.tag ? removeVietnameseTones(opt.tag).includes(cleanQuery) : false;
      return matchLabel || matchSub || matchTag;
    });
  }, [options, inputText, isTyping]);

  const handleInputFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    setIsTyping(true);
    inputRef.current?.select();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    setIsTyping(true);
    if (!isOpen) setIsOpen(true);
  };

  const handleSelect = (option: SearchableOption) => {
    if (option.disabled) return;
    onChange(option.value, option);
    setInputText(option.label);
    setIsTyping(false);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('', undefined);
    setInputText('');
    setIsTyping(false);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={cn('searchable-select-container relative w-full', className)}>
      <div className="relative flex w-full items-center">
        <Search size={14} className="pointer-events-none absolute left-3 text-muted-foreground" />

        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={inputText}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={placeholder}
          className={cn(
            'flex w-full rounded-md border border-input bg-card pl-8 text-base md:text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
            compact ? 'h-8 text-xs' : 'h-9',
            clearable && selectedOption ? 'pr-12' : 'pr-8',
            selectedOption && !isTyping && 'font-semibold',
          )}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
              setIsTyping(false);
              setInputText(selectedOption ? selectedOption.label : '');
            }
            if (e.key === 'Enter' && isOpen && filteredOptions.length > 0) {
              e.preventDefault();
              handleSelect(filteredOptions[0]);
            }
            if (e.key === 'ArrowDown' && !isOpen) {
              setIsOpen(true);
            }
          }}
        />

        <div className="absolute right-2 flex items-center gap-1">
          {clearable && selectedOption && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer border-0 bg-transparent"
              title="Xóa lựa chọn"
            >
              <X size={14} />
            </button>
          )}

          <ChevronDown
            size={14}
            onClick={() => {
              if (!disabled) {
                if (isOpen) setIsOpen(false);
                else inputRef.current?.focus();
              }
            }}
            className={cn(
              'cursor-pointer text-muted-foreground transition-transform duration-150',
              isOpen && 'rotate-180',
            )}
          />
        </div>
      </div>

      {required && (
        <input
          type="text"
          value={value}
          required
          onChange={() => {}}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
        />
      )}

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-[1060] flex max-h-64 w-full flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl">
          <div className="flex items-center justify-between border-b border-border bg-muted/50 px-3 py-1.5 text-[11.5px] text-muted-foreground">
            <span>
              {filteredOptions.length > 0
                ? `${filteredOptions.length} kết quả`
                : 'Không có kết quả'}
            </span>
            {isTyping && inputText && <span className="italic truncate max-w-[140px]">"{inputText}"</span>}
          </div>

          <div className="flex-1 overflow-y-auto p-1 max-h-52">
            {filteredOptions.length === 0 ? (
              <div className="px-4 py-5 text-center text-xs text-muted-foreground">
                {emptyText || 'Không tìm thấy kết quả phù hợp'}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <div
                    key={opt.value}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(opt);
                    }}
                    className={cn(
                      'flex items-center justify-between rounded-md px-2.5 py-2 text-xs transition-colors',
                      opt.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-accent hover:text-accent-foreground',
                      isSelected && 'bg-accent/70 font-semibold',
                    )}
                  >
                    {renderOption ? (
                      renderOption(opt)
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={cn('text-foreground', isSelected ? 'font-bold' : 'font-medium')}>
                            {opt.label}
                          </span>
                          {opt.tag && (
                            <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                              {opt.tag}
                            </span>
                          )}
                        </div>
                        {opt.subLabel && (
                          <div className="mt-0.5 text-[11px] text-muted-foreground truncate">
                            {opt.subLabel}
                          </div>
                        )}
                      </div>
                    )}
                    {isSelected && <Check size={14} className="ml-2 shrink-0 text-blue-600" />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
