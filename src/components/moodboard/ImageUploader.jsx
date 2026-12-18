import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from '@/lib/motion-lite';
import { Upload, Image as ImageIcon, Link as LinkIcon, Loader2 } from 'lucide-react';

let imageIdSequence = 0;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const createImageId = () => {
  const randomId = globalThis.crypto?.randomUUID?.();
  if (randomId) return `img-${randomId}`;

  imageIdSequence += 1;
  return `img-${Date.now()}-${imageIdSequence}`;
};

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.addEventListener('load', () => resolve(reader.result), { once: true });
  reader.addEventListener('error', () => reject(reader.error || new Error('Falha ao ler imagem')), { once: true });
  reader.readAsDataURL(file);
});

const buildLocalImage = async (file) => ({
  id: createImageId(),
  url: await readFileAsDataUrl(file),
  name: file.name,
  type: 'local',
});

const ImageUploader = ({ onImagesAdd, maxImages = 6, currentCount = 0 }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [error, setError] = useState('');

  const remainingSlots = maxImages - currentCount;

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const processFiles = useCallback(async (files) => {
    if (remainingSlots <= 0) {
      setError(`Limite de ${maxImages} imagens atingido`);
      return;
    }

    setIsLoading(true);
    setError('');

    const selectedFiles = Array.from(files);
    const validFiles = selectedFiles
      .filter((file) => ALLOWED_UPLOAD_TYPES.has(file.type) && file.size <= MAX_UPLOAD_BYTES)
      .slice(0, remainingSlots);

    if (validFiles.length === 0) {
      const hasOversizedFile = selectedFiles.some((file) => file.size > MAX_UPLOAD_BYTES);
      setError(hasOversizedFile
        ? 'Cada imagem deve ter no máximo 8 MB'
        : 'Use apenas imagens JPG, PNG, WEBP ou GIF');
      setIsLoading(false);
      return;
    }

    if (validFiles.length < selectedFiles.length) {
      setError('Alguns arquivos foram ignorados por tipo, tamanho ou limite do projeto');
    }

    try {
      const images = await Promise.all(validFiles.map(buildLocalImage));
      onImagesAdd(images);
    } catch (error) {
      console.error('[Moodboard] Falha ao processar imagens:', error);
      setError('Erro ao processar imagens');
    } finally {
      setIsLoading(false);
    }
  }, [maxImages, onImagesAdd, remainingSlots]);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      processFiles(e.dataTransfer.files);
    },
    [processFiles]
  );

  const handleFileSelect = (e) => {
    if (e.target.files) {
      processFiles(e.target.files);
    }
  };

  const handleUrlAdd = () => {
    if (!urlInput.trim()) {
      setError('Por favor, insira uma URL válida');
      return;
    }

    if (remainingSlots <= 0) {
      setError(`Limite de ${maxImages} imagens atingido`);
      return;
    }

    const normalizedUrl = urlInput.trim();
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const allowedDataImage = /^data:image\/(jpeg|png|webp|gif);base64,/i.test(normalizedUrl);
    let isImageUrl = false;

    if (!allowedDataImage) {
      try {
        const parsedUrl = new URL(normalizedUrl);
        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
          setError('Use uma URL HTTP(S) de imagem');
          return;
        }
      } catch {
        setError('Por favor, insira uma URL válida');
        return;
      }
    }
    isImageUrl = imageExtensions.some((ext) =>
      urlInput.toLowerCase().includes(ext)
    ) || urlInput.includes('unsplash.com') || urlInput.includes('cloudinary.com');

    if (!isImageUrl && !urlInput.startsWith('data:image')) {
      setError('URL não parece ser uma imagem válida');
      return;
    }

    const newImage = {
      id: createImageId(),
      url: urlInput,
      name: 'Imagem da URL',
      type: 'url',
    };

    onImagesAdd([newImage]);
    setUrlInput('');
    setShowUrlInput(false);
    setError('');
  };

  return (
    <div className="space-y-6 text-slate-200">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
          <ImageIcon className="w-3.5 h-3.5" />
          Biblioteca de Ativos
        </h3>
        <span className="text-[9px] font-mono text-slate-600">
          {currentCount}/{maxImages}
        </span>
      </div>

      {/* Drop Zone */}
      <motion.div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        animate={{
          borderColor: isDragging ? '#F25C26' : 'rgba(242, 92, 38, 0.2)',
          backgroundColor: isDragging ? 'rgba(242, 92, 38, 0.05)' : 'rgba(0, 0, 0, 0.2)',
        }}
        className={`relative border-2 border-dashed rounded-2xl p-10 text-center transition-colors ${
          remainingSlots <= 0 ? 'opacity-30 pointer-events-none' : 'cursor-pointer border-wg-orange/25 hover:border-wg-orange/60'
        }`}
      >
        <input
          type="file"
          aria-label="Enviar imagens de referência"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={handleFileSelect}
          disabled={remainingSlots <= 0 || isLoading}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />

        {isLoading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-wg-orange animate-spin" />
            <p className="text-[10px] uppercase font-bold text-slate-500">Processando...</p>
          </div>
        ) : (
          <>
            <Upload className="w-8 h-8 text-wg-orange/70 mx-auto mb-3" />
            <p className="text-slate-400 text-xs font-medium">
              Arraste arquivos ou clique para selecionar
            </p>
            <p className="text-[9px] text-slate-600 uppercase font-bold mt-2">
              PNG, JPG, WEBP &bull; Max: {remainingSlots}
            </p>
          </>
        )}
      </motion.div>

      {/* URL Input Toggle */}
      <div>
        <button
          type="button"
          onClick={() => setShowUrlInput(!showUrlInput)}
          className="flex min-h-11 items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-wg-orange transition-colors"
        >
          <LinkIcon className="w-3.5 h-3.5" />
          Importar por URL externa
        </button>
      </div>

      {/* URL Input */}
      <AnimatePresence>
        {showUrlInput && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex gap-2"
          >
            <input
              type="url"
              aria-label="URL externa da imagem"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://exemplo.com/imagem.jpg"
              className="min-h-11 min-w-0 flex-1 px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-400 focus:ring-1 focus:ring-wg-orange outline-none transition-all placeholder:text-slate-800"
            />
            <button
              type="button"
              onClick={handleUrlAdd}
              className="min-h-11 min-w-11 shrink-0 px-4 py-2 bg-wg-orange text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-wg-orange/90 transition-colors"
            >
              Add
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-[10px] font-bold uppercase text-red-500/80 tracking-tight"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ImageUploader;