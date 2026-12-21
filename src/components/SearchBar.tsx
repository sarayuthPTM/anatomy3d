import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, X, ChevronRight, Loader2 } from 'lucide-react';
import { AnatomicalPart, BodySystem } from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';
import {
  loadOrganSearchIndex,
  SearchableOrganEntry,
  searchOrganEntries,
} from '../data/organSearchIndex';

interface SearchBarProps {
  onSelectPart: (part: AnatomicalPart) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({ onSelectPart }) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [organIndex, setOrganIndex] = useState<SearchableOrganEntry[] | null>(null);
  const [isLoadingIndex, setIsLoadingIndex] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Lazy-load the full 3,000+ Z-Anatomy/NIH index only once when user focuses/types
  const ensureIndexLoaded = () => {
    if (organIndex || isLoadingIndex) return;
    setIsLoadingIndex(true);
    loadOrganSearchIndex()
      .then((entries) => setOrganIndex(entries))
      .finally(() => setIsLoadingIndex(false));
  };

  const trimmed = query.trim().toLowerCase();

  // 1. Curated Thai medical cards (exact core topics incl. ไส้ติ่ง, กระดูกสะบ้า, หัวใจ, ฯลฯ)
  const curatedParts = useMemo(() => {
    if (!trimmed) return [];
    return anatomicalParts.filter(
      (p) =>
        p.nameTh.toLowerCase().includes(trimmed) ||
        p.nameEn.toLowerCase().includes(trimmed) ||
        (p.ta2Latin && p.ta2Latin.toLowerCase().includes(trimmed)) ||
        p.categoryTh.toLowerCase().includes(trimmed)
    );
  }, [trimmed]);

  // 2. Full 3,000+ individual sub-structures (ribs, clavicle, patella, appendix, muscles, vessels, nerves)
  const subOrgans = useMemo(() => {
    if (!trimmed || !organIndex) return [];
    return searchOrganEntries(organIndex, trimmed, 35);
  }, [trimmed, organIndex]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getSystemBadge = (sys: BodySystem) => {
    switch (sys) {
      case 'skeletal':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 whitespace-nowrap">กระดูก</span>;
      case 'internal':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 whitespace-nowrap">อวัยวะ</span>;
      case 'muscular':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-red-500/20 text-red-300 border border-red-500/30 whitespace-nowrap">กล้ามเนื้อ</span>;
      case 'circulatory':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-red-600/20 text-red-400 border border-red-600/30 whitespace-nowrap">หลอดเลือด</span>;
      case 'nervous':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 whitespace-nowrap">ประสาท</span>;
      default:
        return null;
    }
  };

  const handlePickSubOrgan = (entry: SearchableOrganEntry) => {
    const baseCard =
      anatomicalParts.find((p) => p.id === entry.partId) ||
      anatomicalParts.find((p) => p.system === entry.system) ||
      anatomicalParts[0];

    const richPart: AnatomicalPart = {
      ...baseCard,
      nameTh: entry.thaiHint || baseCard.nameTh,
      specificNameEn: entry.nameEn,
      ta2Latin: entry.ta2Latin || baseCard.ta2Latin,
      hierarchyPath: entry.path,
      system: entry.system,
      gender: entry.gender || baseCard.gender,
      meshFile: entry.meshFile,
      nodeName: entry.node,
    };

    onSelectPart(richPart);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 absolute left-3.5 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            ensureIndexLoaded();
          }}
          onFocus={() => {
            setIsOpen(true);
            ensureIndexLoaded();
          }}
          placeholder="ค้นหาอวัยวะ เช่น ไส้ติ่ง, สะบ้า, ไหปลาร้า, rib..."
          className="w-full pl-9 pr-8 py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 focus:border-sky-500 focus:outline-none text-xs text-white placeholder-slate-400 transition-all shadow-lg"
        />
        {query && (
          <button
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            className="absolute right-2.5 text-slate-400 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Autocomplete Dropdown */}
      {isOpen && trimmed && (
        <div className="absolute top-full mt-1.5 left-0 right-0 sm:min-w-[340px] glass-panel rounded-2xl border border-slate-700 shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
          {curatedParts.length > 0 && (
            <div className="p-1.5 space-y-0.5 border-b border-slate-800/80">
              <div className="px-2 py-1 text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                หัวข้อหลัก (การ์ดความรู้ภาษาไทย)
              </div>
              {curatedParts.map((part) => (
                <button
                  key={part.id}
                  onClick={() => {
                    onSelectPart(part);
                    setIsOpen(false);
                    setQuery('');
                  }}
                  className="w-full p-2 rounded-xl hover:bg-slate-800 text-left flex items-center justify-between gap-2 transition-colors group cursor-pointer"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-white group-hover:text-sky-300 truncate">
                      {part.nameTh}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono truncate">
                      {part.nameEn}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {getSystemBadge(part.system)}
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Individual sub-structures from the full Z-Anatomy / NIH manifest */}
          <div className="p-1.5 space-y-0.5">
            <div className="px-2 py-1 text-[10px] font-bold text-amber-300 flex items-center justify-between">
              <span>โครงสร้างย่อยทั้งหมด ({organIndex ? `${organIndex.length.toLocaleString()} ชิ้น` : 'กำลังโหลด...'})</span>
              {isLoadingIndex && <Loader2 className="w-3 h-3 animate-spin text-sky-400" />}
            </div>

            {subOrgans.map((entry) => (
              <button
                key={`${entry.meshFile}|${entry.node}`}
                onClick={() => handlePickSubOrgan(entry)}
                className="w-full p-2 rounded-xl hover:bg-slate-800 text-left flex items-center justify-between gap-2 transition-colors group cursor-pointer"
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-white group-hover:text-cyan-300 truncate">
                    {entry.nameEn}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate">
                    {entry.thaiHint && <span className="text-sky-300 mr-1.5">{entry.thaiHint}</span>}
                    {entry.ta2Latin && <span className="font-serif italic text-amber-200/80">{entry.ta2Latin}</span>}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {getSystemBadge(entry.system)}
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400" />
                </div>
              </button>
            ))}

            {!isLoadingIndex && curatedParts.length === 0 && subOrgans.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-400">
                ไม่พบโครงสร้างที่ตรงกับ "{query}"
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
