import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { fetchRetailProducts } from '@/services/retailService';

const MoodboardContext = createContext(null);

const STORAGE_KEY = 'wg-moodboard-v3'; // Versão incrementada para nova estrutura de preços
export const MAX_MOODBOARD_IMAGES = 12;
export const GUEST_ITEM_LIMIT = 10;
export const isStoreItem = item => item?.type === 'external';
export const mergeMoodboardImages = (existing, incoming) => {
  const images = [...existing];
  const seen = new Set(existing.map(item => item.url || item.thumb).filter(Boolean));
  let storeCount = existing.filter(isStoreItem).length;
  let added = 0, duplicate = 0, skipped = 0, limited = 0;
  for (const item of incoming) {
    const url = item?.url || item?.thumb;
    if (!url) { skipped++; continue; }
    if (seen.has(url)) { duplicate++; continue; }
    if (images.length >= MAX_MOODBOARD_IMAGES) { skipped++; continue; }
    if (isStoreItem(item) && storeCount >= GUEST_ITEM_LIMIT) { limited++; skipped++; continue; }
    images.push({ ...item, url }); seen.add(url); added++;
    if (isStoreItem(item)) storeCount++;
  }
  return { images, added, duplicate, skipped, limited };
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
    priceKind: image.priceKind,
    quantity: image.quantity,
    priceDate: image.priceDate,
    productUrl: /^https?:\/\//i.test(String(image.productUrl || '')) ? image.productUrl : undefined,
    description: String(image.description || '').slice(0, 200) || undefined,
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

// Use one origin-wide IndexedDB read/write transaction as a mutex for every
// localStorage mutation, including on HTTP LAN origins. No draft data in IDB.
export const withMoodboardLocalLock = (operation, factory = globalThis.indexedDB) => new Promise(resolve => {
  if (!factory) { resolve({ok:false,reason:'unavailable'}); return; }
  let request, db, tx, settled=false, result={ok:false,reason:'unavailable'};
  const finish = value => { if(settled)return; settled=true; clearTimeout(timer); db?.close(); resolve(value); };
  const timer = setTimeout(()=>{try{tx?.abort();}catch{/* already finished */}finish({ok:false,reason:'unavailable'});}, 5000);
  try {
    request=factory.open('wg-moodboard-coordination',1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('mutex'))request.result.createObjectStore('mutex');};
    request.onerror=()=>finish({ok:false,reason:'unavailable'});
    request.onblocked=()=>finish({ok:false,reason:'unavailable'});
    request.onsuccess=()=>{
      db=request.result;
      if(settled){db.close();return;}
      try{
        tx=db.transaction('mutex','readwrite');
        const gate=tx.objectStore('mutex').get('local-draft');
        gate.onsuccess=()=>{if(settled)return;try{result=operation();}catch{result={ok:false,reason:'unavailable'};}};
        tx.oncomplete=()=>finish(result);
        tx.onerror=tx.onabort=()=>finish({ok:false,reason:'unavailable'});
      }catch{finish({ok:false,reason:'unavailable'});}
    };
  }catch{finish({ok:false,reason:'unavailable'});}
});

export const persistMoodboardData = (data, storage, expectedRaw) => {
  try {
    storage = storage ?? globalThis.localStorage;
    if (expectedRaw !== undefined && storage.getItem(STORAGE_KEY) !== expectedRaw) return { ok: false, reason: 'conflict' };
    const serialized = JSON.stringify(normalizeMoodboardForStorage(data));
    storage.setItem(STORAGE_KEY, serialized);
    if (storage.getItem(STORAGE_KEY) !== serialized) {
      return { ok: false, reason: 'verification' };
    }
    return { ok: true, updatedAt: data.updatedAt, ...(expectedRaw !== undefined ? { serialized } : {}) };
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
  const [localUnsafe,setLocalUnsafe]=useState(false);
  const [isAutoComposing, setIsAutoComposing] = useState(false);

  // --- INTELIGÊNCIA FINANCEIRA: Cálculo de Orçamento ---
  const budget = useMemo(() => estimateMoodboardBudget(customImages), [customImages]);
  const totalBudget = budget.total;
  const budgetTier = null; // A subtotal of references is not a project investment tier.

  // --- PERSISTÊNCIA ---
  const persistedRaw = useRef(undefined);
  const localEpoch=useRef(0), mounted=useRef(false), modeRef=useRef(false), editVersion=useRef(0), dirtyRef=useRef(false);
  const markDirty=useCallback(()=>{editVersion.current++;dirtyRef.current=true;setIsModified(true);if(!modeRef.current)setLocalUnsafe(true);},[]);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;localEpoch.current++;};},[]);

  const loadLocal = useCallback((raw) => {
    const data = raw ? JSON.parse(raw) : {};
    localEpoch.current++; composeGeneration.current++;
    setColors(Array.isArray(data.colors) ? data.colors : []);
    setStyles(Array.isArray(data.styles) ? data.styles : []);
    replaceImages(Array.isArray(data.customImages) ? data.customImages.slice(0, MAX_MOODBOARD_IMAGES) : []);
    setSelectedMaterials(Array.isArray(data.selectedMaterials) ? data.selectedMaterials : []);
    setProjectName(data.projectName || 'Meu Novo Refúgio');
    persistedRaw.current = raw; dirtyRef.current=false;setIsModified(false); setPersistenceError(null);setLocalUnsafe(false);
  }, [replaceImages]);
  const writeLocal = useCallback(async (data, cancelled=()=>false) => {
    const epoch=localEpoch.current,version=editVersion.current;
    const valid=()=>!cancelled()&&mounted.current&&!modeRef.current&&epoch===localEpoch.current&&version===editVersion.current;
    let result=await withMoodboardLocalLock(()=>{
      if(!valid())return {ok:false,reason:'cancelled'};
      if(persistedRaw.current===undefined)return {ok:false,reason:'unavailable'};
      const result=persistMoodboardData(data,undefined,persistedRaw.current);
      if(result.ok)persistedRaw.current=result.serialized;
      return result;
    });
    if(!valid())return {ok:false,reason:'cancelled'};
    if(result.ok){try{if(localStorage.getItem(STORAGE_KEY)!==persistedRaw.current)result={ok:false,reason:'conflict'};}catch{result={ok:false,reason:'unavailable'};}}
    if(result.reason!=='cancelled'){setPersistenceError(result.ok?null:result.reason);setLocalUnsafe(!result.ok);if(result.ok){dirtyRef.current=false;setIsModified(false);}}
    return result;
  }, []);
  const reloadLatestLocal=useCallback(()=>{
    if(modeRef.current)return false;
    try{loadLocal(localStorage.getItem(STORAGE_KEY));return true;}catch{setPersistenceError('unavailable');return false;}
  },[loadLocal]);
  useEffect(() => {
    try { loadLocal(localStorage.getItem(STORAGE_KEY)); } catch { setPersistenceError('unavailable'); }
  }, [loadLocal]);
  useEffect(() => {
    const onStorage = event => {
      if (modeRef.current || (event.key !== STORAGE_KEY && event.key !== null)) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw === persistedRaw.current) return;
        if (dirtyRef.current || composingRef.current) { setPersistenceError('conflict');setLocalUnsafe(true);return; }
        loadLocal(raw);
      } catch { setPersistenceError('unavailable'); }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [loadLocal]);

  useEffect(() => {
    if (isModified && !connectedMode) {
      const data = {
        colors, styles, customImages, selectedMaterials, projectName,
        updatedAt: new Date().toISOString()
      };
      let cancelled=false;
      void writeLocal(data,()=>cancelled);
      return ()=>{cancelled=true;};
    }
  }, [colors, styles, customImages, selectedMaterials, projectName, isModified, connectedMode, writeLocal]);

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
        replaceImages(merged.images); markDirty();
      }
      const partial = merged.added < 4;
      return { status: merged.added ? (partial ? 'partial' : 'success') : 'empty', added: merged.added };
    } catch {
      return { status: 'error', added: 0 };
    } finally {
      composingRef.current = false;
      setIsAutoComposing(false);
    }
  }, [replaceImages,markDirty]);

  // --- HANDLERS ---
  const updateColors = useCallback((newColors) => {
    setColors(Array.isArray(newColors) ? newColors : []);
    markDirty();
  }, [markDirty]);

  const updateMaterials = useCallback((newMaterials) => {
    setSelectedMaterials(Array.isArray(newMaterials) ? newMaterials : []);
    markDirty();
  }, [markDirty]);

  const updateStyles = useCallback((newStyles) => {
    const safeStyles = Array.isArray(newStyles) ? newStyles : [];
    composeGeneration.current++;
    setStyles(safeStyles);
    markDirty();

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
  }, [markDirty]);

  const addCustomImages = useCallback((images) => {
    if (!images) return;
    const imagesArray = Array.isArray(images) ? images : [images];
    const merged = mergeMoodboardImages(imagesRef.current, imagesArray);
    if (merged.added) { replaceImages(merged.images); markDirty(); }
  }, [replaceImages,markDirty]);

  const updateImageQuantity = useCallback((id, quantity) => {
    replaceImages(imagesRef.current.map(item => item.id === id ? { ...item, quantity } : item));
    markDirty();
  }, [replaceImages,markDirty]);

  const removeCustomImage = useCallback((image) => {
    replaceImages(imagesRef.current.filter(img => img.id !== image.id));
    markDirty();
  }, [replaceImages,markDirty]);

  const updateProjectName = useCallback((name) => {
    setProjectName(String(name || '').slice(0, 120));
    markDirty();
  }, [markDirty]);

  const clearMoodboard = useCallback(async () => {
    const epoch=++localEpoch.current, version=editVersion.current;
    if (!connectedMode) {
      const result=await withMoodboardLocalLock(()=>{
        if(!mounted.current||modeRef.current||epoch!==localEpoch.current||version!==editVersion.current)return {ok:false,reason:'cancelled'};
        if(persistedRaw.current===undefined||localStorage.getItem(STORAGE_KEY)!==persistedRaw.current)return {ok:false,reason:'conflict'};
        localStorage.removeItem(STORAGE_KEY);
        if(localStorage.getItem(STORAGE_KEY)!==null)return {ok:false,reason:'verification'};
        persistedRaw.current=null;return {ok:true};
      });
      if(!result.ok){if(result.reason!=='cancelled'&&mounted.current){setPersistenceError(result.reason);setLocalUnsafe(true);}return result;}
    }
    if(!mounted.current||epoch!==localEpoch.current||version!==editVersion.current)return {ok:false,reason:'cancelled'};
    composeGeneration.current++;
    setColors([]);setStyles([]);replaceImages([]);setSelectedMaterials([]);setProjectName('Meu Novo Refúgio');
    setPersistenceError(null);dirtyRef.current=connectedMode;setIsModified(connectedMode);setLocalUnsafe(false);return {ok:true};
  }, [replaceImages,connectedMode]);

  const enterConnected = useCallback((data, dirty = false) => {
    localEpoch.current++; modeRef.current=true; composeGeneration.current++; setConnectedMode(true); setProjectName(data.projectName); setColors(data.colors || []); setStyles(data.styles || []); replaceImages(data.customImages || []); setSelectedMaterials(data.selectedMaterials || []); dirtyRef.current=dirty;setIsModified(dirty); setPersistenceError(null);setLocalUnsafe(false);
  }, [replaceImages]);
  const leaveConnected = useCallback(() => {
    if (!connectedMode) return;
    localEpoch.current++; modeRef.current=false; composeGeneration.current++; setConnectedMode(false);
    try { loadLocal(localStorage.getItem(STORAGE_KEY)); } catch { persistedRaw.current = undefined; setColors([]); setStyles([]); replaceImages([]); setSelectedMaterials([]); setProjectName('Meu Novo Refúgio'); dirtyRef.current=false;setIsModified(false); setPersistenceError('unavailable');setLocalUnsafe(false); }
  }, [connectedMode, loadLocal, replaceImages]);

  const saveMoodboard = useCallback(async () => {
    if (connectedMode) return { ok: false, reason: 'connected' };
    const updatedAt = new Date().toISOString();
    const version=editVersion.current;
    const result = await writeLocal({ colors, styles, customImages, selectedMaterials, projectName, updatedAt });
    if(result.ok&&version===editVersion.current&&!modeRef.current){dirtyRef.current=false;setIsModified(false);}
    return result.ok&&version!==editVersion.current?{ok:false,reason:'pending'}:result;
  }, [colors, styles, customImages, selectedMaterials, projectName, connectedMode, writeLocal]);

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
    isModified, isAutoComposing, persistenceError, localUnsafe, connectedMode, enterConnected, leaveConnected,
    setProjectName: updateProjectName, updateProjectName, updateColors, updateStyles,
    updateMaterials, addCustomImages, removeCustomImage, updateImageQuantity,
    clearMoodboard, saveMoodboard, reloadLatestLocal, autoComposeMoodboard,
    getMoodboardData, buildShareUrl,
  }), [
    colors, styles, customImages, selectedMaterials, projectName,
    totalBudget, budgetTier, budget, hasContent, isModified, isAutoComposing, persistenceError, localUnsafe, connectedMode, enterConnected, leaveConnected,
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