import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Sheet({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 720 } : undefined}>
        <div className="sheet-grip" />
        {title && (
          <div className="sheet-head">
            <h2 className="grow">{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={22} /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
