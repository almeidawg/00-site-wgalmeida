import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { Plus, X, Upload, Link as LinkIcon, Pipette } from 'lucide-react';
import ColorEyedropper from './ColorEyedropper';

const ColorSwatch = ({ color, onRemove }) => (
  <div className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 p-1">
    <span className="h-9 w-9 rounded-full border-2 border-white/10" style={{backgroundColor:color}} title={color} aria-label={color}/>
    <button type="button" aria-label={`Remover cor ${color}`} title={`Remover cor ${color}`}
      onClick={() => onRemove(color)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:text-red-400 focus-visible:ring-2 focus-visible:ring-wg-orange">
      <X size={16}/>
    </button>
  </div>
);

const ColorPicker = ({
  selectedColors,
  onColorsChange,
  maxColors = 10
}) => {
  const [customColor, setCustomColor] = useState('#000000');

  // States para o Extrator de Cores
  const [extractorImage, setExtractorImage] = useState(null);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [imageError, setImageError] = useState('');
  const fileInputRef = useRef(null);

  const handleColorSelect = (color) => {
    if (selectedColors.includes(color)) {
      onColorsChange(selectedColors.filter((c) => c !== color));
    } else if (selectedColors.length < maxColors) {
      onColorsChange([...selectedColors, color]);
    }
  };

  const handleRemoveColor = (color) => {
    onColorsChange(selectedColors.filter((c) => c !== color));
  };

  const normalizedColor = /^#[0-9a-f]{6}$/i.test(customColor.trim()) ? customColor.trim().toUpperCase() : null;
  const handleAddCustomColor = () => {
    if (normalizedColor && !selectedColors.some(c => c.toUpperCase() === normalizedColor) && selectedColors.length < maxColors) {
      onColorsChange([...selectedColors, normalizedColor]);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) || file.size > 8 * 1024 * 1024) { setImageError('Selecione uma imagem JPG, PNG, WebP ou GIF de até 8 MB.'); return; }
      setImageError('');
      const reader = new FileReader();
      reader.onload = (event) => setExtractorImage(event.target?.result);
      reader.onerror = () => setImageError('Não foi possível ler a imagem.');
      reader.readAsDataURL(file);
    }
  };

  const handleUrlSubmit = () => {
    try {
      const url = new URL(urlInput.trim());
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error('invalid');
      setImageError(''); setExtractorImage(url.href); setShowUrlInput(false);
    } catch { setImageError('Informe um link HTTPS válido, sem credenciais.'); }
  };

  return (
    <div className="space-y-3 text-slate-200">
      {/* 1. Sua Seleção Atual */}
      <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/50">
        <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
          Sua Seleção ({selectedColors.length}/{maxColors})
        </h2>
        <div className="flex flex-wrap items-center gap-2 min-h-[50px]">
          {selectedColors.length === 0 ? (
            <p className="text-slate-600 text-[10px] uppercase font-bold italic py-2">Selecione estilos ou use o conta-gotas</p>
          ) : (
            selectedColors.map((color) => (
              <ColorSwatch
                key={color}
                color={color}
                onRemove={handleRemoveColor}
              />
            ))
          )}
        </div>
      </div>

      <section className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-3 space-y-3" aria-label="Ferramentas de cores">
        <h2 className="flex items-center gap-2 text-sm font-light text-slate-300"><Pipette size={16} className="text-wg-orange"/> Adicionar cores</h2>
        <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2">
          <button type="button" onClick={()=>fileInputRef.current?.click()} aria-label="Upload" title="Identificar cores de imagem" className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 text-xs hover:text-wg-orange focus-visible:ring-2 focus-visible:ring-wg-orange"><Upload size={16}/><span className="hidden sm:inline">Upload</span><span className="sr-only sm:hidden" aria-hidden="true">Upload</span></button>
          <button type="button" onClick={()=>setShowUrlInput(v=>!v)} aria-label="Link / URL" aria-expanded={showUrlInput} className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 text-xs hover:text-wg-orange focus-visible:ring-2 focus-visible:ring-wg-orange"><LinkIcon size={16}/><span className="hidden sm:inline">Link / URL</span><span className="sr-only sm:hidden" aria-hidden="true">Link / URL</span></button>
          <div className="flex min-w-0 items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-1">
            <input type="color" aria-label="Selecionar cor personalizada" value={normalizedColor || '#000000'} onChange={e=>setCustomColor(e.target.value)} className="h-11 w-8 shrink-0 cursor-pointer bg-transparent"/>
            <input type="text" aria-label="Código hexadecimal da cor personalizada" value={customColor} onChange={e=>setCustomColor(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')handleAddCustomColor();}} className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none" placeholder="#000000"/>
            <button type="button" aria-label="Adicionar cor personalizada" title="Adicionar cor personalizada" onClick={handleAddCustomColor} disabled={!normalizedColor || selectedColors.length>=maxColors || selectedColors.some(c=>c.toUpperCase()===normalizedColor)} className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg bg-wg-orange text-white disabled:opacity-30"><Plus size={16}/></button>
          </div>
        </div>
        <input type="file" aria-label="Enviar imagem para identificar cores" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/jpeg,image/png,image/webp,image/gif"/>
        {imageError && <p role="alert" className="text-xs text-red-400">{imageError}</p>}
        <AnimatePresence>{showUrlInput && <motion.div className="flex gap-2"><input type="text" aria-label="Link da imagem para identificar cores" placeholder="Cole o link da imagem..." value={urlInput} onChange={e=>setUrlInput(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-950 px-3 text-xs"/><button type="button" onClick={handleUrlSubmit} className="min-h-[44px] rounded-lg bg-wg-orange px-3 text-xs text-white">OK</button></motion.div>}</AnimatePresence>
        {extractorImage && <ColorEyedropper imageUrl={extractorImage} onColorPick={handleColorSelect} onClose={()=>setExtractorImage(null)}/>}
      </section>

      <section className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-3 space-y-2" aria-label="Referências oficiais de tinta">
        <p className="text-xs text-slate-400">Catálogos ainda não sincronizados com o WG Store. Consulte as paletas oficiais dos fabricantes:</p>
        <div className="flex flex-wrap gap-2">
          <a href="https://www.suvinil.com.br/paleta-de-cores" target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center rounded-lg border border-slate-800 px-3 text-xs text-slate-300 hover:text-white">Paleta Suvinil</a>
          <a href="https://www.coral.com.br/pt/paletas-de-cor" target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center rounded-lg border border-slate-800 px-3 text-xs text-slate-300 hover:text-white">Paleta Coral</a>
        </div>
      </section>
    </div>
  );
};

export default ColorPicker;
