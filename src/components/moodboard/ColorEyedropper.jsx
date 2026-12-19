import React, { useRef, useEffect, useState } from 'react';
import { Pipette, X } from 'lucide-react';

const ColorEyedropper = ({ imageUrl, onColorPick, onClose }) => {
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [previewColor, setPreviewColor] = useState(null);
  const [position, setPosition] = useState(null);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setPreviewColor(null);
    setPosition(null);
    const canvas = canvasRef.current;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const fail = () => { if (active) setStatus('error'); };
    const timer = setTimeout(fail, 12000);
    img.onload = () => {
      clearTimeout(timer);
      if (!active) return;
      try {
        if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 24000000) throw Error('size');
        const ratio = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        if (!ctx) throw Error('canvas');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.getImageData(0, 0, 1, 1);
        setStatus('ready');
      } catch { fail(); }
    };
    img.onerror = () => { clearTimeout(timer); fail(); };
    img.src = imageUrl;
    return () => { active = false; clearTimeout(timer); img.onload = null; img.onerror = null; };
  }, [imageUrl]);

  const sample = (x, y) => {
    if (status !== 'ready') return null;
    const canvas = canvasRef.current;
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(x)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(y)));
    try {
      const pixel = canvas.getContext('2d').getImageData(px, py, 1, 1).data;
      if (pixel[3] === 0) return null;
      const hex = '#' + Array.from(pixel.slice(0, 3)).map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase();
      setPosition({x:px,y:py});
      setPreviewColor(hex);
      return hex;
    } catch { setStatus('error'); return null; }
  };
  const samplePointer = event => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return sample((event.clientX - rect.left) * canvas.width / rect.width,
      (event.clientY - rect.top) * canvas.height / rect.height);
  };
  const handleKey = event => {
    if (status !== 'ready') return;
    const canvas = canvasRef.current;
    const current = position || {x:canvas.width / 2,y:canvas.height / 2};
    const moves = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (moves[event.key]) {
      event.preventDefault();
      const [dx,dy] = moves[event.key];
      sample(current.x + dx, current.y + dy);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const color = sample(current.x,current.y);
      if (color) onColorPick(color);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><Pipette className="w-3.5 h-3.5 text-wg-orange" /><span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Extrator de Cores</span></div>
        <button type="button" aria-label="Fechar extrator de cores" onClick={onClose} className="flex min-h-[44px] min-w-[44px] items-center justify-center text-slate-500 hover:text-white"><X size={16}/></button>
      </div>
      {status === 'loading' && <p role="status" className="text-xs text-slate-400">Carregando imagem...</p>}
      {status === 'error' && <p role="alert" className="text-xs text-red-400">Não foi possível ler as cores da imagem. Use um arquivo local ou uma URL HTTPS que permita leitura de pixels (CORS).</p>}
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black/40">
        <canvas ref={canvasRef} role="button" tabIndex={status === 'ready' ? 0 : -1} aria-label="Selecionar cor na imagem" aria-disabled={status !== 'ready'}
          onPointerMove={event=>{if(event.pointerType==='mouse'){setHover(true);samplePointer(event);}}}
          onPointerLeave={()=>setHover(false)}
          onClick={event=>{const color=samplePointer(event);if(color)onColorPick(color);}}
          onKeyDown={handleKey} className="w-full h-auto block cursor-crosshair focus-visible:ring-2 focus-visible:ring-wg-orange" />
        {position && (hover || status === 'ready') && <span aria-hidden="true" className="absolute w-4 h-4 border-2 border-white rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2" style={{left:(position.x+.5)/canvasRef.current.width*100+'%',top:(position.y+.5)/canvasRef.current.height*100+'%',backgroundColor:previewColor}}/>}
      </div>
      <p className="text-xs text-slate-400">Toque ou clique na imagem. Pelo teclado, use as setas e Enter.</p>
      {previewColor && <p aria-live="polite" className="text-xs text-slate-200">Cor: {previewColor}</p>}
    </div>
  );
};

export default ColorEyedropper;
