import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getThumbnail } from '@/features/projects/projectService.js';

/** Lazily loads the thumbnail blob from IndexedDB when scrolled into view. */
export default function ProjectThumbnail({ projectId, version, alt }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let objectUrl = null;
    let cancelled = false;
    getThumbnail(projectId).then((rec) => {
      if (cancelled) return;
      if (rec?.blob) {
        objectUrl = URL.createObjectURL(rec.blob);
        setUrl(objectUrl);
        setMissing(false);
      } else {
        setMissing(true);
      }
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [visible, projectId, version]);

  return (
    <div ref={ref} className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
      {url && <img src={url} alt={alt} className="h-full w-full object-cover" draggable={false} />}
      {missing && (
        <div className="flex h-full items-center justify-center text-zinc-300">
          <ImageOff size={24} strokeWidth={1.5} />
        </div>
      )}
      {!url && !missing && <div className="h-full w-full animate-pulse bg-zinc-100" />}
    </div>
  );
}
