import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { fetchRetailProducts } from '@/services/retailService';

const MoodboardContext = createContext(null);

const STORAGE_KEY = 'wg-moodboard-v3'; // Versão incrementada para nova estrutura de preços
export const MAX_MOODBOARD_IMAGES = 12;
export const mergeMoodboardImages = (existing, incoming) => {
  const images = [...existing];
  const seen = new Set(existing.map(item => item.url || item.thumb).filter(Boolean));
  let added = 0, duplicate = 0, skipped = 0;
  for (const item of incoming) {
    const url = item?.url || item?.thumb;
    if (!url) { skipped++; continue; }
    if (seen.has(url)) { duplicate++; continue; }
    if (images.length >= MAX_MOODBOARD_IMAGES) { skipped++; continue; }
    images.push({ ...item, url }); seen.add(url); added++;
  }
  return { images, added, duplicate, skipped };
};

export const MAX_SHARE_URL_LENGTH = 7500;
export const isShareImageUrl = value => {
  if (typeof value !== 'string' || !value) return false;
  if (/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)) return true;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch { return false; }
};
export const createMoodboardShareUrl = (origin, data) => {
  try {
    if (data.images.length > MAX_MOODBOARD_IMAGES || data.images.some(item => !isShareImageUrl(item.url || item.thumb))) return '';
    const payload = btoa(encodeURIComponent(JSON.stringify({
      p: String(data.projectName || '').slice(0,120),
      n: 'Visitante', c: data.colors, s: data.styles.map(s => s.slug || s.id),
      m: data.materials,
      i: data.images.map(img => ({ u: img.url || img.thumb, t: img.name || img.title || '',
        p: img.price, q: img.quantity, k: img.priceKind, g: img.category, src: img.source }))
    })));
    const url = new URL('/moodboard/share', origin);
    url.searchParams.set('v',payload);
    return url.href.length <= MAX_SHARE_URL_LENGTH ? url.href : '';
  } catch { return ''; }
};
export const decodeMoodboardShare = encoded => {
  if (!encoded || encoded.length > MAX_SHARE_URL_LENGTH) return null;
  try {
    const d = JSON.parse(decodeURIComponent(atob(encoded)));
    if (!d || typeof d !== 'object' || !Array.isArray(d.i) || d.i.length > MAX_MOODBOARD_IMAGES ||
      !Array.isArray(d.c) || d.c.length > 10 || d.c.some(c => typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) ||
      !Array.isArray(d.s) || d.s.length > 3 || d.s.some(s => typeof s !== 'string') ||
      d.i.some(img => !img || !isShareImageUrl(img.u))) return null;
    return { ...d, p: String(d.p || '').slice(0,120), n: String(d.n || 'Visitante').slice(0,120),
      m: Array.isArray(d.m) ? d.m.filter(x => typeof x === 'string').slice(0,30) : [] };
  } catch { return null; }
};

export const parseReferencePrice = (price) => {
  if (typeof price === 'number') return Number.isFinite(price) && price >= 0 ? { cents: Math.round(price * 100), unit: 'un' } : null;
  const match = String(price || '').trim().match(/^(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?(?:\s*\/\s*(m²|m2|m³|m3|m|un|unidade|kg|l))?$/i);
  if (!match) return null;
  const cents = Number(match[1].replace(/\./g, '')) * 100 + Number(match[2] || 0);
  const unit = (match[3] || 'un').toLowerCase().replace('m2','m²').replace('m3','m³').replace('unidade','un');
  return Number.isSafeInteger(cents) ? { cents, unit } : null;
};
export const estimateMoodboardBudget = (items = []) => {
  let cents = 0, included = 0, pending = 0, reference = 0;
  for (const item of items) {
    if (!item || item.price == null || item.price === '') continue;
    const parsed = parseReferencePrice(item.price);
    const quantity = item.quantity == null || item.quantity === '' ? NaN : Number(item.quantity);
    if (!parsed || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000 || (parsed.unit === 'un' && !Number.isInteger(quantity))) { pending++; continue; }
    const line = Math.round(parsed.cents * quantity);
    if (!Number.isSafeInteger(line) || !Number.isSafeInteger(cents + line)) { pending++; continue; }
    cents += line; included++; if (item.priceKind !== 'verified') reference++;
  }
  return { total: cents / 100, included, pending, reference };
};

const isQuotaExceededError = (error) =>
  error?.name === 'QuotaExceededError' ||
  error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
  error?.code === 22 ||
  error?.code === 1014;

export const stripStyleForStorage = (style = {}) => ({
  slug: style.slug,
  id: style.id,
  title: style.title,
  name: style.name,
  excerpt: style.excerpt,
  description: style.description,
  image: style.image,
  quote: style.quote,
  author: style.author,
  featured: style.featured,
  tags: Array.isArray(style.tags) ? style.tags : [],
  colors: Array.isArray(style.colors) ? style.colors : [],
  category: style.category,
});

export const stripImageForStorage = (image = {}) => {
  const url = String(image.url || '');
  const thumb = String(image.thumb || '');
  const isEmbedded = url.startsWith('data:') || thumb.startsWith('data:') || url.startsWith('blob:') || thumb.startsWith('blob:');

  return {
    id: image.id,
    name: image.name || image.title || 'Referência',
    price: image.price,
    source: image.source,
    type: image.type,
    category: image.category,
    url: isEmbedded ? '' : url,
    thumb: isEmbedded ? '' : thumb,
  };
};

const normalizeMoodboardForStorage = (data) => ({
  ...data,
  styles: (data.styles || []).map(stripStyleForStorage),
});

export const persistMoodboardData = (data, storage) => {
  try {
    storage = storage ?? globalThis.localStorage;
    const serialized = JSON.stringify(normalizeMoodboardForStorage(data));
    storage.setItem(STORAGE_KEY, serialized);
    if (storage.getItem(STORAGE_KEY) !== serialized) {
      return { ok: false, reason: 'verification' };
    }
    return { ok: true, updatedAt: data.updatedAt };
  } catch (error) {
    return { ok: false, reason: isQuotaExceededError(error) ? 'quota' : 'unavailable' };
  }
};

export const MoodboardProvider = ({ children }) => {
  const [colors, setColors] = useState([]);
  const [styles, setStyles] = useState([]);
  const [customImages, setCustomImages] = useState([]);
  const imagesRef = useRef([]);
  const composeGeneration = useRef(0);
  const composingRef = useRef(false);
  const replaceImages = useCallback((next) => {
    imagesRef.current = next;
    setCustomImages(next);
  }, []);
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [projectName, setProjectName] = useState('Meu Novo Refúgio');
  const [isModified, setIsModified] = useState(false);
  const [connectedMode, setConnectedMode] = useState(false);
  const [persistenceError, setPersistenceError] = useState(null);
  const [isAutoComposing, setIsAutoComposing] = useState(false);

  // --- INTELIGÊNCIA FINANCEIRA: Cálculo de Orçamento ---
  const budget = useMemo(() => estimateMoodboardBudget(customImages), [customImages]);
  const totalBudget = budget.total;
  const budgetTier = null; // A subtotal of references is not a project investment tier.

  // --- PERSISTÊNCIA ---
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const data = JSON.parse(saved);
      setColors(Array.isArray(data.colors) ? data.colors : []);
      setStyles(Array.isArray(data.styles) ? data.styles : []);
      replaceImages(Array.isArray(data.customImages) ? data.customImages.slice(0, MAX_MOODBOARD_IMAGES) : []);
      setSelectedMaterials(Array.isArray(data.selectedMaterials) ? data.selectedMaterials : []);
      if (data.projectName) setProjectName(data.projectName);
    } catch {
      setPersistenceError('unavailable');
    }
  }, [replaceImages]);

  useEffect(() => {
    if (isModified && !connectedMode) {
      const data = {
        colors, styles, customImages, selectedMaterials, projectName,
        updatedAt: new Date().toISOString()
      };
      const result = persistMoodboardData(data);
      setPersistenceError(result.ok ? null : result.reason);
    }
  }, [colors, styles, customImages, selectedMaterials, projectName, isModified, connectedMode]);

  // --- AUTOMATION: Auto-Compose ---
  const autoComposeMoodboard = useCallback(async (styleEntry) => {
    if (!styleEntry || composingRef.current) return { status: 'busy', added: 0 };
    if (imagesRef.current.length >= MAX_MOODBOARD_IMAGES) return { status: 'full', added: 0 };
    composingRef.current = true;
    setIsAutoComposing(true);
    const generation = ++composeGeneration.current;
    try {
      const categories = ['finishes', 'decor'];
      const outcomes = await Promise.allSettled(categories.map(category =>
        fetchRetailProducts({ style: styleEntry.title || styleEntry.name, category })));
      if (generation !== composeGeneration.current) return { status: 'cancelled', added: 0 };
      const candidates = outcomes.flatMap((result, index) =>
        result.status === 'fulfilled' && Array.isArray(result.value)
          ? result.value.filter(item => item?.url || item?.thumb).map((item, idx) => ({
              id: `auto-${categories[index]}-${item.id || idx}-${generation}`,
              url: item.url || item.thumb, thumb: item.thumb, name: item.title,
              price: item.price, priceKind: item.priceKind, source: item.source || 'shopping',
              type: 'external', category: categories[index]
            })) : []);
      const seen = new Set(imagesRef.current.map(item => item.url || item.thumb));
      const selected = [];
      for (const category of categories) {
        let n = 0;
        for (const item of candidates.filter(item => item.category === category)) {
          if (n >= 2) break;
          if (seen.has(item.url)) continue;
          seen.add(item.url); selected.push(item); n++;
        }
      }
      const merged = mergeMoodboardImages(imagesRef.current, selected);
      if (merged.added) {
        replaceImages(merged.images); setIsModified(true);
      }
      const partial = merged.added < 4;
      return { status: merged.added ? (partial ? 'partial' : 'success') : 'empty', added: merged.added };
    } catch {
      return { status: 'error', added: 0 };
    } finally {
      composingRef.current = false;
      setIsAutoComposing(false);
    }
  }, [replaceImages]);

  // --- HANDLERS ---
  const updateColors = useCallback((newColors) => {
    setColors(Array.isArray(newColors) ? newColors : []);
    setIsModified(true);
  }, []);

  const updateMaterials = useCallback((newMaterials) => {
    setSelectedMaterials(Array.isArray(newMaterials) ? newMaterials : []);
    setIsModified(true);
  }, []);

  const updateStyles = useCallback((newStyles) => {
    const safeStyles = Array.isArray(newStyles) ? newStyles : [];
    composeGeneration.current++;
    setStyles(safeStyles);
    setIsModified(true);

    if (safeStyles.length > 0) {
      // Tenta pegar cores do objeto style, senão usa fallback técnico de luxo
      const allColors = safeStyles.reduce((acc, s) => {
        const styleColors = Array.isArray(s.colors) && s.colors.length > 0
          ? s.colors
          : ['#F5F5F5', '#1A1A1A', '#D9D9D9']; // Fallback neutro técnico
        return [...acc, ...styleColors];
      }, []);

      const uniqueColors = Array.from(new Set(allColors)).slice(0, 8);
      setColors(uniqueColors);
    } else {
      setColors([]);
    }
  }, []);

  const addCustomImages = useCallback((images) => {
    if (!images) return;
    const imagesArray = Array.isArray(images) ? images : [images];
    const merged = mergeMoodboardImages(imagesRef.current, imagesArray);
    if (merged.added) { replaceImages(merged.images); setIsModified(true); }
  }, [replaceImages]);

  const updateImageQuantity = useCallback((id, quantity) => {
    replaceImages(imagesRef.current.map(item => item.id === id ? { ...item, quantity } : item));
    setIsModified(true);
  }, [replaceImages]);

  const removeCustomImage = useCallback((image) => {
    replaceImages(imagesRef.current.filter(img => img.id !== image.id));
    setIsModified(true);
  }, [replaceImages]);

  const updateProjectName = useCallback((name) => {
    setProjectName(String(name || '').slice(0, 120));
    setIsModified(true);
  }, []);

  const clearMoodboard = useCallback(() => {
    composeGeneration.current++;
    setColors([]); setStyles([]); replaceImages([]); setSelectedMaterials([]);
    setProjectName('Meu Novo Refúgio');
    if (!connectedMode) localStorage.removeItem(STORAGE_KEY);
    setPersistenceError(null);
    setIsModified(connectedMode);
  }, [replaceImages, connectedMode]);

  const enterConnected = useCallback((data, dirty = false) => {
    composeGeneration.current++; setConnectedMode(true); setProjectName(data.projectName); setColors(data.colors || []); setStyles(data.styles || []); replaceImages(data.customImages || []); setSelectedMaterials(data.selectedMaterials || []); setIsModified(dirty); setPersistenceError(null);
  }, [replaceImages]);
  const leaveConnected = useCallback(() => {
    if (!connectedMode) return;
    composeGeneration.current++; let data = {}; try { data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { setPersistenceError('unavailable'); }
    setConnectedMode(false); setColors(data.colors || []); setStyles(data.styles || []); replaceImages(data.customImages || []); setSelectedMaterials(data.selectedMaterials || []); setProjectName(data.projectName || 'Meu Novo Refúgio'); setIsModified(false);
  }, [connectedMode, replaceImages]);

  const saveMoodboard = useCallback(() => {
    if (connectedMode) return { ok: false, reason: 'connected' };
    const updatedAt = new Date().toISOString();
    const result = persistMoodboardData({ colors, styles, customImages, selectedMaterials, projectName, updatedAt });
    setPersistenceError(result.ok ? null : result.reason);
    if (result.ok) setIsModified(false);
    return result;
  }, [colors, styles, customImages, selectedMaterials, projectName, connectedMode]);

  const getMoodboardData = useCallback(() => ({
    projectName,
    colors,
    styles,
    customImages: customImages.slice(0, MAX_MOODBOARD_IMAGES),
    totalBudget,
    budgetTier,
    budget,
  }), [projectName, colors, styles, customImages, totalBudget, budgetTier, budget]);

  const buildShareUrl = useCallback(() => connectedMode ? '' : createMoodboardShareUrl(window.location.origin, {
    projectName, colors, styles, materials: selectedMaterials, images: customImages
  }), [projectName, colors, styles, selectedMaterials, customImages, connectedMode]);

  const hasContent = useMemo(
    () => colors.length > 0 || styles.length > 0 || customImages.length > 0,
    [colors.length, styles.length, customImages.length]
  );

  const value = useMemo(() => ({
    colors, styles, customImages, selectedMaterials, projectName,
    totalBudget, budgetTier, budget, hasContent,
    isModified, isAutoComposing, persistenceError, connectedMode, enterConnected, leaveConnected,
    setProjectName: updateProjectName, updateProjectName, updateColors, updateStyles,
    updateMaterials, addCustomImages, removeCustomImage, updateImageQuantity,
    clearMoodboard, saveMoodboard, autoComposeMoodboard,
    getMoodboardData, buildShareUrl,
  }), [
    colors, styles, customImages, selectedMaterials, projectName,
    totalBudget, budgetTier, budget, hasContent, isModified, isAutoComposing, persistenceError, connectedMode, enterConnected, leaveConnected,
    updateProjectName, updateColors, updateStyles, updateMaterials,
    addCustomImages, removeCustomImage, updateImageQuantity, clearMoodboard, saveMoodboard,
    autoComposeMoodboard, getMoodboardData, buildShareUrl,
  ]);

  return <MoodboardContext.Provider value={value}>{children}</MoodboardContext.Provider>;
};

export const useMoodboard = () => {
  const context = useContext(MoodboardContext);
  if (!context) throw new Error('useMoodboard deve ser usado dentro de MoodboardProvider');
  return context;
};

export default MoodboardContext;