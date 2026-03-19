import React, { useState, useRef, useEffect } from 'react';

interface Option {
    value: string;
    label: string;
}

interface CustomSelectProps {
    value: string;
    onChange: (value: string) => void;
    options: Option[];
    placeholder?: string;
    disabled?: boolean;
    className?: string;
    leftIcon?: React.ReactNode;
    searchable?: boolean;
    numericSearchOnly?: boolean;
}

const CustomSelect: React.FC<CustomSelectProps> = ({ value, onChange, options, placeholder = 'Select...', disabled = false, className = '', leftIcon, searchable = false, numericSearchOnly = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setSearchTerm('');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen && searchable && searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [isOpen, searchable]);

    const selectedLabel = options.find(o => o.value === value)?.label || placeholder;
    
    const filteredOptions = searchable 
        ? options.filter(o => o.label.toLowerCase().includes(searchTerm.toLowerCase()))
        : options;

    return (
        <div className={`relative ${className}`} ref={containerRef}>
            <button
                type="button"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`w-full py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[10px] font-bold text-white outline-none flex items-center justify-between transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-slate-600'} ${leftIcon ? 'pl-8 pr-2' : 'px-2'}`}
            >
                {leftIcon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">{leftIcon}</div>}
                <span className="truncate mr-2">{selectedLabel}</span>
                <i className={`fa-solid fa-chevron-down text-[10px] text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}></i>
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 w-full mt-1 bg-[#0f172a] border border-slate-700 rounded-lg shadow-xl z-50 max-h-60 flex flex-col overflow-hidden">
                    {searchable && (
                        <div className="p-2 border-b border-slate-700 bg-[#0f172a] shrink-0">
                            <input
                                ref={searchInputRef}
                                type={numericSearchOnly ? "tel" : "text"}
                                inputMode={numericSearchOnly ? "numeric" : "text"}
                                pattern={numericSearchOnly ? "[0-9]*" : undefined}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-blue-500"
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    )}
                    <div className="overflow-y-auto custom-scrollbar flex-1">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map(option => (
                                <div
                                    key={option.value}
                                    onClick={() => {
                                        onChange(option.value);
                                        setIsOpen(false);
                                        setSearchTerm('');
                                    }}
                                    className={`px-3 py-2 text-xs font-bold cursor-pointer transition-colors border-b border-slate-800/50 last:border-0 ${option.value === value ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                                >
                                    {option.label}
                                </div>
                            ))
                        ) : (
                            <div className="px-3 py-2 text-xs text-slate-500 italic">No options</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomSelect;
