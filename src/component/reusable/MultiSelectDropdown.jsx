import { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheck, FiChevronDown, FiSearch, FiX } from 'react-icons/fi';

const MAX_RENDERED_ITEMS = 200;

/**
 * Reusable searchable multi-select dropdown with Select All, Clear All,
 * compact selected chips, loading indicator, empty state, and invalid-selection warning support.
 */
const MultiSelectDropdown = ({
  label,
  placeholder = 'Any (Wildcard)',
  searchPlaceholder = 'Search...',
  options = [],
  selectedIds = [],
  onChange,
  fallbackLabels = {},
  invalidIds = [],
  loading = false,
  emptyMessage = 'No matching options found',
  helperText = '',
  errorText = '',
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const optionById = useMemo(() => {
    const map = new Map();
    if (Array.isArray(options)) {
      options.forEach((opt) => {
        if (opt?.id != null) {
          map.set(String(opt.id), opt);
        }
      });
    }
    return map;
  }, [options]);

  const invalidSet = useMemo(
    () => new Set((invalidIds || []).map((id) => String(id))),
    [invalidIds]
  );

  const normalizedSelected = useMemo(
    () => Array.from(new Set((selectedIds || []).filter(Boolean).map(String))),
    [selectedIds]
  );

  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = Array.isArray(options) ? options : [];
    if (!q) return list;
    return list.filter((opt) => {
      const name = String(opt?.name || opt?.courseName || opt?.label || '').toLowerCase();
      const code = String(opt?.code || opt?.courseCode || '').toLowerCase();
      return name.includes(q) || code.includes(q);
    });
  }, [options, searchTerm]);

  const visibleOptions = useMemo(
    () => filteredOptions.slice(0, MAX_RENDERED_ITEMS),
    [filteredOptions]
  );

  const toggleOption = (rawId) => {
    if (disabled) return;
    const id = String(rawId);
    const exists = normalizedSelected.includes(id);
    const next = exists
      ? normalizedSelected.filter((item) => item !== id)
      : [...normalizedSelected, id];
    onChange?.(next);
  };

  const handleSelectAllFiltered = () => {
    if (disabled || filteredOptions.length === 0) return;
    const merged = new Set(normalizedSelected);
    filteredOptions.forEach((opt) => {
      if (opt?.id != null) merged.add(String(opt.id));
    });
    onChange?.(Array.from(merged));
  };

  const handleClearAll = () => {
    if (disabled || normalizedSelected.length === 0) return;
    onChange?.([]);
  };

  const getDisplayLabel = (id) => {
    const opt = optionById.get(id);
    if (opt) return opt.name || opt.courseName || opt.label || id;
    if (fallbackLabels && fallbackLabels[id]) return fallbackLabels[id];
    return id;
  };

  const hasError = Boolean(errorText) || invalidSet.size > 0;

  return (
    <div className="flex flex-col gap-1 relative" ref={containerRef}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-gray-700">{label}</label>
        <div className="flex items-center gap-1.5 text-[11px]">
          {loading && <span className="text-blue-600 animate-pulse">Syncing...</span>}
          {normalizedSelected.length > 0 ? (
            <span className="px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
              {normalizedSelected.length} selected
            </span>
          ) : (
            <span className="text-gray-400">Any</span>
          )}
        </div>
      </div>

      {/* Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full px-3 py-2 text-xs text-left border rounded-lg bg-white flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          hasError
            ? 'border-rose-400 ring-1 ring-rose-200'
            : isOpen
              ? 'border-blue-500 ring-1 ring-blue-200'
              : 'border-gray-300 hover:border-gray-400'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-gray-50' : ''}`}
      >
        <span className={`truncate ${normalizedSelected.length === 0 ? 'text-gray-500' : 'text-gray-800 font-medium'}`}>
          {normalizedSelected.length === 0
            ? placeholder
            : normalizedSelected.length === 1
              ? getDisplayLabel(normalizedSelected[0])
              : `${getDisplayLabel(normalizedSelected[0])} +${normalizedSelected.length - 1} more`}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {normalizedSelected.length > 0 && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              title="Clear selections"
              onClick={(e) => {
                e.stopPropagation();
                handleClearAll();
              }}
              className="p-0.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700"
            >
              <FiX size={12} />
            </span>
          )}
          <FiChevronDown size={14} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Selected Chips */}
      {normalizedSelected.length > 0 && (
        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pt-0.5">
          {normalizedSelected.map((id) => {
            const isInvalid = invalidSet.has(id);
            const isMissingFromActive = !optionById.has(id);
            return (
              <span
                key={id}
                title={
                  isInvalid
                    ? 'Incompatible with current dependent filter selections'
                    : isMissingFromActive
                      ? 'Inactive or unlinked master value preserved from saved rule'
                      : undefined
                }
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  isInvalid
                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                    : isMissingFromActive
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                <span className="truncate max-w-[160px]">{getDisplayLabel(id)}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => toggleOption(id)}
                    className="hover:text-gray-900 font-bold leading-none cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {(errorText || helperText) && (
        <p className={`text-[11px] ${errorText ? 'text-rose-600' : 'text-gray-500'}`}>
          {errorText || helperText}
        </p>
      )}

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-gray-100 bg-gray-50/70 space-y-1.5">
            <div className="relative">
              <FiSearch size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-7 pr-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <span>
                {loading
                  ? 'Updating options...'
                  : `${filteredOptions.length} option(s)`}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  disabled={filteredOptions.length === 0 || loading}
                  className="text-blue-600 hover:underline font-medium disabled:opacity-40 cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={normalizedSelected.length === 0}
                  className="text-gray-600 hover:underline disabled:opacity-40 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-gray-100">
            {loading && options.length === 0 ? (
              <div className="p-3 text-center text-xs text-gray-500">Loading options...</div>
            ) : visibleOptions.length === 0 ? (
              <div className="p-3 text-center text-xs text-gray-400">{emptyMessage}</div>
            ) : (
              <>
                {visibleOptions.map((opt) => {
                  const id = String(opt.id);
                  const checked = normalizedSelected.includes(id);
                  const displayName = opt.name || opt.courseName || opt.label || id;
                  const code = opt.code || opt.courseCode || '';
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => toggleOption(id)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-blue-50/50 transition-colors cursor-pointer ${
                        checked ? 'bg-blue-50/70 font-medium text-blue-900' : 'text-gray-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {checked && <FiCheck size={11} />}
                        </span>
                        <span className="truncate">{displayName}</span>
                      </span>
                      {code && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 border border-gray-200 shrink-0">
                          {code}
                        </span>
                      )}
                    </button>
                  );
                })}
                {filteredOptions.length > MAX_RENDERED_ITEMS && (
                  <div className="px-3 py-2 text-[11px] text-center text-gray-500 bg-gray-50">
                    Showing first {MAX_RENDERED_ITEMS} of {filteredOptions.length}. Type above to narrow search.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiSelectDropdown;
