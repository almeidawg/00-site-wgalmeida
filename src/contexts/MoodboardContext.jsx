import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useReducer, useRef } from 'react';
import { filterCatalog, readMoodboardCatalog, offerToAsset } from '@/services/moodboardCatalog';
import { encodeSharePayload, encodeDraftFile, decodeDraftFile, safeShareImage } from '@/utils/moodboardSharePayload';
import { styleCatalog } from '@/utils/styleCatalog';
import { MATERIAL_DATA } from '@/lib/moodboard-constants';

const MoodboardContext = createContext(null);

const STORAGE_KEY = 'wg-moodboard-v3'; // Versão incrementada para nova estrutura de preços
export const MAX_MOODBOARD_IMAGES = 12;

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
    offerId: image.kind === 'wg-store-offer' ? image.offerId : undefined,
    sku: image.kind === 'wg-store-offer' ? image.sku : undefined,
    kind: image.kind === 'wg-store-offer' ? image.kind : undefined,
    category: image.kind === 'wg-store-offer' ? image.category : undefined,
    source: image.source,
    type: image.type,
    url: isEmbedded ? '' : url,
    thumb: isEmbedded ? '' : thumb,
  };
};

const normalizeMoodboardForStorage = (data) => ({
  ...data,
  styles: (data.styles || []).map(stripStyleForStorage),
});

export const persistMoodboardData = (data, storage, expectedRaw) => {
  try {
    const target = storage ?? globalThis.localStorage;
    // Outra aba gravou depois da ultima leitura desta: nao sobrescrever o trabalho dela.
    if (expectedRaw !== undefined && target.getItem(STORAGE_KEY) !== expectedRaw) return {ok:false, reason:'conflict'};
    const storageData = normalizeMoodboardForStorage(data);
    storageData.customImages = (data.customImages || []).map(({price, priceMinor, offerUrl, ...image}) => image);
    const payload = JSON.stringify(storageData);
    target.setItem(STORAGE_KEY, payload);
    if (target.getItem(STORAGE_KEY) !== payload) return {ok:false, reason:'unverified'};
    return {ok:true, updatedAt:data.updatedAt, ...(expectedRaw !== undefined ? {serialized:payload} : {})};
  } catch (error) {
    // Never overwrite the last good draft with a stripped or empty draft on quota failure.
    return {ok:false, reason:isQuotaExceededError(error) ? 'quota' : 'unavailable'};
  }
};

const emptyBoard = () => ({ colors:[], styles:[], customImages:[], selectedMaterials:[], projectName:'Meu Novo Refúgio' });
const HISTORY_LIMIT = 20;
const sameBoard = (a,b) => a === b || (a.projectName === b.projectName && ['colors','styles','customImages','selectedMaterials'].every(key => a[key].length === b[key].length && a[key].every((value,index)=>value===b[key][index])));
function boardFromRaw(saved) {
  const present = emptyBoard();
  const data = JSON.parse(saved);
  return {
    colors: Array.isArray(data.colors) ? data.colors.slice(0,10) : [],
    styles: Array.isArray(data.styles) ? data.styles.slice(0,3) : [],
    customImages: Array.isArray(data.customImages) ? data.customImages.filter(Boolean).map(({price,priceMinor,offerUrl,...image})=>image).slice(0,MAX_MOODBOARD_IMAGES) : [],
    selectedMaterials: Array.isArray(data.selectedMaterials) ? data.selectedMaterials : [],
    projectName: typeof data.projectName === 'string' && data.projectName.trim() ? data.projectName.slice(0,120) : present.projectName,
  };
}
function initializeBoard() {
  let present = emptyBoard();
  let initialStatus = 'idle';
  let initialRaw = null;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    initialRaw = saved;
    if (saved) {
      const data = JSON.parse(saved);
      present = {
        colors: Array.isArray(data.colors) ? data.colors.slice(0,10) : [],
        styles: Array.isArray(data.styles) ? data.styles.slice(0,3) : [],
        customImages: Array.isArray(data.customImages) ? data.customImages.filter(Boolean).map(({price,priceMinor,offerUrl,...image})=>image).slice(0,MAX_MOODBOARD_IMAGES) : [],
        selectedMaterials: Array.isArray(data.selectedMaterials) ? data.selectedMaterials : [],
        projectName: typeof data.projectName === 'string' && data.projectName.trim() ? data.projectName.slice(0,120) : present.projectName,
      };
      initialStatus = 'saved';
    }
  } catch { initialStatus = 'unavailable'; }
  return {present,past:[],future:[],initialStatus,initialRaw};
}

export function moodboardHistoryReducer(history, action) {
  const {present,past,future} = history;
  if (action.type === 'undo') {
    if (!past.length) return history;
    return {...history,present:past.at(-1),past:past.slice(0,-1),future:[present,...future].slice(0,HISTORY_LIMIT)};
  }
  if (action.type === 'redo') {
    if (!future.length) return history;
    return {...history,present:future[0],past:[...past,present].slice(-HISTORY_LIMIT),future:future.slice(1)};
  }
  if (action.type === 'replace') return {...history,present:action.board,past:[],future:[]};
  if (action.type !== 'edit') return history;
  const next = action.apply(present);
  if (sameBoard(present,next)) return history;
  return {...history,present:next,past:[...past,present].slice(-HISTORY_LIMIT),future:[]};
}

export const MoodboardProvider = ({ children }) => {
  const [history, dispatch] = useReducer(moodboardHistoryReducer, undefined, initializeBoard);
  const {colors,styles,customImages,selectedMaterials,projectName} = history.present;
  const [isModified, setIsModified] = useState(false);
  const [isAutoComposing, setIsAutoComposing] = useState(false);
  const [storageStatus, setStorageStatus] = useState(history.initialStatus);
  const persistedRaw = useRef(history.initialRaw);
  const currentBoard = useRef(history.present);
  currentBoard.current = history.present;
  const composePending = useRef(false);
  const edit = useCallback(apply => {dispatch({type:'edit',apply});setIsModified(true);}, []);
  const undo = useCallback(() => {if(history.past.length){dispatch({type:'undo'});setIsModified(true);return true;}return false;}, [history.past.length]);
  const redo = useCallback(() => {if(history.future.length){dispatch({type:'redo'});setIsModified(true);return true;}return false;}, [history.future.length]);
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  // --- INTELIGÊNCIA FINANCEIRA: Cálculo de Orçamento ---
  const totalBudget = useMemo(() => {
    if (!customImages || customImages.length === 0) return 0;

    // The public Store contract has no quantity/unit or freshness information.
    // Never present a sum of catalog reference prices as a project budget.
    return 0;
  }, [customImages]);

  const budgetTier = useMemo(() => {
    if (totalBudget === 0) return null;
    if (totalBudget < 5000) return { label: 'Essential', color: '#10b981', desc: 'Soluções otimizadas de alto impacto visual.' };
    if (totalBudget < 25000) return { label: 'Premium', color: '#3b82f6', desc: 'Materiais nobres e curadoria de design assinado.' };
    return { label: 'Luxury', color: '#8b5e3c', desc: 'Exclusividade absoluta e acabamentos de alto padrão.' };
  }, [totalBudget]);

  // --- PERSISTÊNCIA ---
  useEffect(() => {
    if (isModified) {
      const data = {
        colors, styles, customImages, selectedMaterials, projectName,
        updatedAt: new Date().toISOString()
      };
      const result = persistMoodboardData(data, undefined, persistedRaw.current);
      if (result.ok) persistedRaw.current = result.serialized;
      setStorageStatus(result.ok ? 'saved' : result.reason);
    }
  }, [colors, styles, customImages, selectedMaterials, projectName, isModified]);

  // --- SINCRONIA ENTRE ABAS ---
  // Sem edicao local: acompanha a outra aba. Com edicao local: preserva e avisa conflito.
  const isModifiedRef = useRef(false);
  isModifiedRef.current = isModified;
  useEffect(() => {
    const onStorage = event => {
      if (event.storageArea !== globalThis.localStorage || (event.key !== STORAGE_KEY && event.key !== null)) return;
      let raw = null;
      try { raw = localStorage.getItem(STORAGE_KEY); } catch { return; }
      if (raw === persistedRaw.current) return;
      if (isModifiedRef.current) { setStorageStatus('conflict'); return; }
      try {
        persistedRaw.current = raw;
        dispatch({type:'replace', board: raw ? boardFromRaw(raw) : emptyBoard()});
        setStorageStatus(raw ? 'saved' : 'idle');
      } catch { setStorageStatus('unavailable'); }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // --- AUTOMATION: Auto-Compose ---
  const autoComposeMoodboard = useCallback(async (styleEntry) => {
    if (!styleEntry) return {status:'no-style',added:0};
    if (composePending.current) return {status:'busy',added:0};
    composePending.current = true;
    const start = currentBoard.current;
    setIsAutoComposing(true);
    try {
      const catalog = await readMoodboardCatalog();
      if (catalog.status !== 'ready') return {status:catalog.status,added:0};
      if (currentBoard.current !== start) return {status:'changed',added:0};
      const query = styleEntry.name || styleEntry.title || '';
      const candidates = ['finishes','decor'].flatMap(mode =>
        filterCatalog(catalog.products,{mode,query}).slice(0,2).map(offerToAsset));
      const seen = new Set(start.customImages.map(item=>item.id));
      const additions = candidates.filter(item=>!seen.has(item.id)&&seen.add(item.id)).slice(0,Math.max(0,MAX_MOODBOARD_IMAGES-start.customImages.length));
      if (!additions.length) return {status:'empty',added:0};
      edit(board=>board===start ? {...board,customImages:[...board.customImages,...additions]} : board);
      return {status:'ready',added:additions.length};
    } catch {return {status:'unavailable',added:0};}
    finally {composePending.current=false;setIsAutoComposing(false);}
  }, [edit]);

  const updateColors = useCallback(newColors => edit(board=>({...board,colors:Array.isArray(newColors)?newColors.slice(0,10):[]})),[edit]);
  const updateMaterials = useCallback(newMaterials => edit(board=>({...board,selectedMaterials:Array.isArray(newMaterials)?newMaterials:[]})),[edit]);
  const updateStyles = useCallback(newStyles => {
    const styles = Array.isArray(newStyles)?newStyles.filter(Boolean).slice(0,3):[];
    const colors = [...new Set(styles.flatMap(s=>Array.isArray(s.colors)&&s.colors.length?s.colors:['#F5F5F5','#1A1A1A','#D9D9D9']))].slice(0,8);
    edit(board=>({...board,styles,colors}));
  }, [edit]);
  const addCustomImages = useCallback(images=>{
    if (!images) return;
    const items = Array.isArray(images)?images:[images];
    edit(board=>{
      const seen = new Set(board.customImages.map(item=>item.id));
      return {...board,customImages:[...board.customImages,...items.filter(item=>item&&item.id&&!seen.has(item.id)&&seen.add(item.id))].slice(0,MAX_MOODBOARD_IMAGES)};
    });
  },[edit]);
  const updateCustomImage = useCallback((id,patch)=>edit(board=>({...board,customImages:board.customImages.map(img=>img.id===id&&img.kind!=='wg-store-offer'?{...img,name:patch.name,inventory:patch.inventory,updatedAt:new Date().toISOString()}:img)})),[edit]);
  const removeCustomImage = useCallback(image=>edit(board=>({...board,customImages:board.customImages.filter(img=>img.id!==image.id)})),[edit]);
  const updateProjectName = useCallback(name=>edit(board=>({...board,projectName:String(name||'').trim().slice(0,120)||board.projectName})),[edit]);
  const clearMoodboard = useCallback(()=>edit(()=>emptyBoard()),[edit]);

  const saveMoodboard = useCallback(() => {
    const updatedAt = new Date().toISOString();
    const result = persistMoodboardData({ colors, styles, customImages, selectedMaterials, projectName, updatedAt }, undefined, persistedRaw.current);
    if (result.ok) persistedRaw.current = result.serialized;
    setStorageStatus(result.ok ? 'saved' : result.reason);
    if (result.ok) setIsModified(false);
    return result;
  }, [colors, styles, customImages, selectedMaterials, projectName]);

  const getMoodboardData = useCallback(() => ({
    projectName,
    colors,
    styles,
    customImages: customImages.slice(0, 8),
    totalBudget,
    budgetTier,
  }), [projectName, colors, styles, customImages, totalBudget, budgetTier]);

  const exportDraftFile = useCallback(() => encodeDraftFile(currentBoard.current,styleCatalog,Object.keys(MATERIAL_DATA)), []);
  const importDraftFile = useCallback(text => {
    const board=decodeDraftFile(text,styleCatalog,Object.keys(MATERIAL_DATA));
    edit(()=>board);
    return board.projectName;
  }, [edit]);

  // Link publico leva so o que pode ser publico: fotos proprias, da camera e itens que o
  // cliente ja possui ficam de fora (privacidade). Se passar do limite, corta do fim.
  const shareableImages = useMemo(() => customImages.filter(img =>
    img.inventory?.origem !== 'cliente_tem' && img.captureSource !== 'camera' && safeShareImage(img.url || img.thumb)), [customImages]);
  const shareExcludedCount = customImages.length - shareableImages.length;

  const buildShareUrl = useCallback(({ clientName, maxLength = Infinity } = {}) => {
    // Oferta da WG Store vai so pelo id (link curto); o resto leva imagem e nome.
    const isOffer = img => img.kind === 'wg-store-offer' && typeof img.offerId === 'string';
    const toItem = img => ({u:img.url || img.thumb || '',t:img.name || img.title || '',k:img.kind === 'wg-store-offer' ? img.catalogMode : undefined,c:img.kind === 'wg-store-offer' ? img.category : undefined});
    for (let count = shareableImages.length; count >= 0; count--) {
      const payload = encodeSharePayload({ p:projectName, n:clientName || 'Visitante', c:colors, s:styles.map(s => s.slug || s.id), o:shareableImages.slice(0, count).filter(isOffer).map(img => img.offerId), i:shareableImages.slice(0, count).filter(img => !isOffer(img)).map(toItem) });
      const url = payload ? window.location.origin + '/moodboard/share?v=' + encodeURIComponent(payload) : null;
      if (url && url.length <= maxLength) return url;
    }
    return null;
  }, [projectName, colors, styles, shareableImages]);

  // Conteudo publico do moodboard (sem fotos proprias): base do link persistente.
  const getShareSnapshot = useCallback(({ clientName } = {}) => ({
    projectName, clientName: clientName || 'Visitante', colors, styles: styles.map(s => s.slug || s.id),
    offerIds: shareableImages.filter(img => img.kind === 'wg-store-offer' && typeof img.offerId === 'string').map(img => img.offerId),
    items: shareableImages.filter(img => !(img.kind === 'wg-store-offer' && typeof img.offerId === 'string')).map(img => ({ u: img.url || img.thumb || '', t: img.name || img.title || '', k: img.kind === 'wg-store-offer' ? img.catalogMode : undefined, c: img.kind === 'wg-store-offer' ? img.category : undefined })),
  }), [projectName, colors, styles, shareableImages]);

  const hasContent = useMemo(
    () => colors.length > 0 || styles.length > 0 || customImages.length > 0,
    [colors.length, styles.length, customImages.length]
  );

  const value = useMemo(() => ({
    colors, styles, customImages, selectedMaterials, projectName,
    totalBudget, budgetTier, hasContent,
    isModified, isAutoComposing, storageStatus, canUndo, canRedo, undo, redo,
    setProjectName: updateProjectName, updateProjectName, updateColors, updateStyles,
    updateMaterials, addCustomImages, updateCustomImage, removeCustomImage,
    clearMoodboard, saveMoodboard, autoComposeMoodboard,
    getMoodboardData, buildShareUrl, getShareSnapshot, shareExcludedCount, exportDraftFile, importDraftFile,
  }), [
    colors, styles, customImages, selectedMaterials, projectName,
    totalBudget, budgetTier, hasContent, isModified, isAutoComposing, storageStatus, canUndo, canRedo, undo, redo,
    updateProjectName, updateColors, updateStyles, updateMaterials,
    addCustomImages, updateCustomImage, removeCustomImage, clearMoodboard, saveMoodboard,
    autoComposeMoodboard, getMoodboardData, buildShareUrl, getShareSnapshot, shareExcludedCount, exportDraftFile, importDraftFile,
  ]);

  return <MoodboardContext.Provider value={value}>{children}</MoodboardContext.Provider>;
};

export const useMoodboard = () => {
  const context = useContext(MoodboardContext);
  if (!context) throw new Error('useMoodboard deve ser usado dentro de MoodboardProvider');
  return context;
};

export default MoodboardContext;
