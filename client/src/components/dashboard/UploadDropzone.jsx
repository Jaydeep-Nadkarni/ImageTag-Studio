import { useRef, useState } from 'react';
import { ImageUp } from 'lucide-react';
import Spinner from '@/components/common/Spinner.jsx';
import { ACCEPT_ATTR } from '@/features/image/imageLoader.js';

/** Drop zone + file picker for photos (and .itag files, which are routed to import). */
export default function UploadDropzone({ onFile, busy, compact }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);
  const depth = useRef(0);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
      onClick={() => !busy && inputRef.current?.click()}
      onDragEnter={(e) => {
        e.preventDefault();
        depth.current += 1;
        setOver(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        depth.current -= 1;
        if (depth.current <= 0) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        depth.current = 0;
        setOver(false);
        if (!busy) handleFiles(e.dataTransfer.files);
      }}
      className={`flex cursor-pointer items-center justify-center rounded-xl border border-dashed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${
        over ? 'border-accent bg-accent-soft' : 'border-zinc-300 bg-white hover:border-zinc-400 hover:bg-zinc-50'
      } ${compact ? 'gap-4 px-6 py-5' : 'flex-col gap-3 px-6 py-16'}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={`${ACCEPT_ATTR},.itag`}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div
        className={`flex shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 ${
          compact ? 'h-10 w-10' : 'h-12 w-12'
        }`}
      >
        {busy ? <Spinner /> : <ImageUp size={compact ? 18 : 22} strokeWidth={1.6} />}
      </div>
      <div className={compact ? 'text-left' : 'text-center'}>
        <p className="text-sm font-medium text-zinc-800">
          {busy ? 'Preparing image…' : over ? 'Drop to create a project' : 'Drop a photograph here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-zinc-500">JPG, PNG, WebP, GIF, BMP, AVIF or SVG · up to 200 MB · .itag files import a project</p>
      </div>
    </div>
  );
}
