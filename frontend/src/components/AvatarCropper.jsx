import { useCallback, useState } from 'react';
import Cropper from 'react-easy-crop';
import Sheet from './Sheet';

async function cropToFile(src, area) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const size = Math.min(640, area.width);
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
  canvas.getContext('2d').drawImage(img, area.x, area.y, area.width, area.height, 0, 0, size, size);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
}

export default function AvatarCropper({ src, onCancel, onDone }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState(null);
  const onComplete = useCallback((_, px) => setArea(px), []);
  return (
    <Sheet title="Adjust photo" onClose={onCancel}>
      <div style={{ position: 'relative', height: 320, borderRadius: 14, overflow: 'hidden', background: '#0F2533' }}>
        <Cropper image={src} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onComplete} />
      </div>
      <label className="field" style={{ marginTop: 14 }}><span className="label">Zoom</span>
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn btn-secondary grow" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary grow" disabled={!area} onClick={async () => onDone(await cropToFile(src, area))}>Use photo</button>
      </div>
    </Sheet>
  );
}
