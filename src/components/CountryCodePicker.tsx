import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { COUNTRY_DIAL_CODES, type CountryDialCode } from '../data/countryDialCodes';
import type { Language } from '../types';

interface CountryCodePickerProps {
  value: string;
  onChange: (dial: string) => void;
  lang: Language;
  className?: string;
  buttonClassName?: string;
  ariaLabel?: string;
}

export function NewSyriaFlagSvg({ className = 'w-5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 30 20"
      className={`${className} rounded-[2px] shrink-0 border border-white/15`}
      aria-label="Syria Flag"
    >
      {/* Green top stripe */}
      <rect x="0" y="0" width="30" height="6.67" fill="#007A3D" />
      {/* White middle stripe */}
      <rect x="0" y="6.67" width="30" height="6.66" fill="#FFFFFF" />
      {/* Black bottom stripe */}
      <rect x="0" y="13.33" width="30" height="6.67" fill="#000000" />
      {/* Three 5-pointed red stars */}
      <polygon
        points="7.5,7.9 8.05,9.45 9.65,9.45 8.38,10.38 8.85,11.95 7.5,11 6.15,11.95 6.62,10.38 5.35,9.45 6.95,9.45"
        fill="#CE1126"
      />
      <polygon
        points="15,7.9 15.55,9.45 17.15,9.45 15.88,10.38 16.35,11.95 15,11 13.65,11.95 14.12,10.38 12.85,9.45 14.45,9.45"
        fill="#CE1126"
      />
      <polygon
        points="22.5,7.9 23.05,9.45 24.65,9.45 23.38,10.38 23.85,11.95 22.5,11 21.15,11.95 21.62,10.38 20.35,9.45 21.95,9.45"
        fill="#CE1126"
      />
    </svg>
  );
}

export function CountryFlagIcon({ country }: { country: CountryDialCode }) {
  if (country.code === 'SY') {
    return <NewSyriaFlagSvg className="w-5 h-3.5" />;
  }
  return (
    <span className="text-base leading-none shrink-0 select-none" aria-hidden="true">
      {country.flag}
    </span>
  );
}

export function CountryCodePicker({
  value,
  onChange,
  lang,
  className = '',
  buttonClassName = '',
  ariaLabel,
}: CountryCodePickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIso, setSelectedIso] = useState<string>('AE');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const isAr = lang === 'ar';

  const selectedCountry = useMemo(() => {
    const byIso = COUNTRY_DIAL_CODES.find((c) => c.code === selectedIso && c.dial === value);
    if (byIso) return byIso;
    return COUNTRY_DIAL_CODES.find((c) => c.dial === value) || COUNTRY_DIAL_CODES[0];
  }, [selectedIso, value]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    const t = setTimeout(() => searchRef.current?.focus(), 20);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_DIAL_CODES;
    return COUNTRY_DIAL_CODES.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.dial.toLowerCase().includes(q) ||
        c.dial.replace('+', '').includes(q.replace('+', '')) ||
        c.code.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div ref={rootRef} className={`relative shrink-0 ${className}`} dir="ltr">
      <button
        type="button"
        aria-label={ariaLabel || (isAr ? 'كود الدولة' : 'Country Dial Code')}
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setSearch('');
        }}
        className={`h-full flex items-center justify-between gap-1.5 bg-[#090807] border border-[#2D261E] hover:border-[#D4AF6A]/65 rounded-lg px-2.5 py-2.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] transition-colors ${buttonClassName}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <CountryFlagIcon country={selectedCountry} />
          <span className="font-bold">{selectedCountry.dial}</span>
          <span className="text-[10px] text-[#A89D8D] hidden sm:inline">{selectedCountry.code}</span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-[90] w-[min(320px,calc(100vw-2rem))] rounded-xl bg-[#14110E] border border-[#D4AF6A]/45 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-[#29231B] bg-[#0D0B09]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#A89D8D] absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                dir={isAr ? 'rtl' : 'ltr'}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isAr ? 'ابحث باسم الدولة أو الكود (+971, سوريا)...' : 'Search country or code...'
                }
                className="w-full bg-[#191612] border border-[#2D261E] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-[#29231B]/60">
            {filteredCountries.length === 0 ? (
              <div className="py-5 px-3 text-center text-xs text-[#A89D8D]">
                {isAr ? 'لا توجد دولة مطابقة للبحث' : 'No matching country'}
              </div>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = c.code === selectedCountry.code && c.dial === selectedCountry.dial;
                return (
                  <button
                    key={`${c.code}_${c.dial}`}
                    type="button"
                    onClick={() => {
                      setSelectedIso(c.code);
                      onChange(c.dial);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#D4AF6A]/18 text-[#F5EFE6]'
                        : 'text-[#E6DCCB] hover:bg-[#1C1813]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 text-start">
                      <CountryFlagIcon country={c} />
                      <span className="truncate font-medium" dir={isAr ? 'rtl' : 'ltr'}>
                        {isAr ? c.nameAr : c.nameEn}
                      </span>
                    </span>
                    <span className="font-mono-tabular text-[11px] font-bold text-[#D4AF6A] shrink-0">
                      {c.dial}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
