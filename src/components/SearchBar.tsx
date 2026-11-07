import React, { useState, useRef, useEffect } from 'react';
import { Search, X, ChevronRight, Activity, Bone, HeartPulse, Zap, Dumbbell, User } from 'lucide-react';
import { AnatomicalPart, BodySystem } from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';

interface SearchBarProps {
  onSelectPart: (part: AnatomicalPart) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({ onSelectPart }) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filteredParts = query.trim()
    ? anatomicalParts.filter(
        (p) =>
          p.nameTh.toLowerCase().includes(query.toLowerCase()) ||
          p.nameEn.toLowerCase().includes(query.toLowerCase()) ||
          p.categoryTh.toLowerCase().includes(query.toLowerCase())
      )
    : [];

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
        return <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">กระดูก</span>;
      case 'internal':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30">อวัยวะ</span>;
      case 'muscular':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-red-500/20 text-red-300 border border-red-500/30">กล้ามเนื้อ</span>;
      case 'circulatory':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-red-600/20 text-red-400 border border-red-600/30">หลอดเลือด</span>;
      case 'nervous':
        return <span className="px-2 py-0.5 rounded text-[10px] bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">ประสาท</span>;
      default:
        return null;
    }
  };

  return (
    <div ref={containerRef} className="relative w-72 sm:w-80">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 absolute left-3.5 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="ค้นหาอวัยวะ, กระดูก, กล้ามเนื้อ..."
          className="w-full pl-9 pr-8 py-2 rounded-2xl bg-slate-900/80 backdrop-blur-md border border-slate-700/80 focus:border-sky-500 focus:outline-none text-xs text-white placeholder-slate-400 transition-all shadow-lg"
        />
        {query && (
          <button
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            className="absolute right-2.5 text-slate-400 hover:text-white p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Autocomplete Dropdown */}
      {isOpen && query.trim() && (
        <div className="absolute top-full mt-1.5 left-0 right-0 glass-panel rounded-2xl border border-slate-700 shadow-2xl overflow-hidden z-50 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
          {filteredParts.length > 0 ? (
            <div className="p-1 space-y-0.5">
              {filteredParts.map((part) => (
                <button
                  key={part.id}
                  onClick={() => {
                    onSelectPart(part);
                    setIsOpen(false);
                    setQuery('');
                  }}
                  className="w-full p-2.5 rounded-xl hover:bg-slate-800 text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white group-hover:text-sky-300">
                      {part.nameTh}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {part.nameEn}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {getSystemBadge(part.system)}
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-slate-400">
              ไม่พบอวัยวะที่ตรงกับ "{query}"
            </div>
          )}
        </div>
      )}
    </div>
  );
};
