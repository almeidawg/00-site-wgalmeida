import { supabase } from '@/lib/customSupabaseClient';
import { getShareClient } from './moodboardShareClient';

const generateShareId = () => {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, b => chars[b % chars.length]).join('');
};

const getVisitorFingerprint = () => {
  let id = localStorage.getItem('wg-visitor-id');
  if (!id) {
    id = crypto.randomUUID?.() ?? generateShareId();
    localStorage.setItem('wg-visitor-id', id);
  }
  return id;
};

// Link persistente curto (/moodboard/s/<codigo>). Ofertas da WG Store vao so pelo id ({o}).
// Se a tabela nao existir ou a rede falhar, quem chama usa o link por parametro (fallback).
export async function saveMoodboardShare({ projectName, clientName, colors, styles, offerIds = [], items = [] }) {
  const shareId = generateShareId();
  const images = [
    ...offerIds.slice(0, 12).map(o => ({ o })),
    ...items.slice(0, 12).filter(img => typeof img.u === 'string' && /^https:\/\//.test(img.u)).map(img => ({ u: img.u, t: String(img.t || '').slice(0, 120), ...(img.k ? { k: img.k } : {}), ...(img.c ? { c: img.c } : {}) })),
  ];
  const { error } = await getShareClient().from('moodboard_shares').insert({
    share_id: shareId,
    project_name: String(projectName || 'Meu Novo Refúgio').slice(0, 120),
    client_name: String(clientName || 'Visitante').slice(0, 120),
    colors: (colors || []).slice(0, 10),
    styles: (styles || []).slice(0, 3),
    images,
  });
  if (error) throw error;
  return { shareId, shareUrl: window.location.origin + '/moodboard/s/' + shareId };
}

export async function getMoodboardShare(shareId) {
  const { data, error } = await getShareClient().rpc('get_moodboard_share', { p_share_id: shareId });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('MOODBOARD_SHARE_NOT_FOUND');
  return row;
}

export async function incrementViews(shareId) {
  try {
    await getShareClient().rpc('increment_moodboard_views', { p_share_id: shareId });
  } catch {
    // contagem de visualizacao e opcional
  }
}

export async function toggleLike(shareId) {
  const fingerprint = getVisitorFingerprint();
  const likedKey = `wg-liked-${shareId}`;
  const alreadyLiked = localStorage.getItem(likedKey) === '1';

  const delta = alreadyLiked ? -1 : 1;

  const { data } = await supabase
    .from('moodboard_shares')
    .select('likes')
    .eq('share_id', shareId)
    .single();

  const currentLikes = data?.likes ?? 0;
  const newLikes = Math.max(0, currentLikes + delta);

  await supabase
    .from('moodboard_shares')
    .update({ likes: newLikes })
    .eq('share_id', shareId);

  if (alreadyLiked) {
    localStorage.removeItem(likedKey);
  } else {
    localStorage.setItem(likedKey, '1');
  }

  return { likes: newLikes, liked: !alreadyLiked };
}

export function isLikedByUser(shareId) {
  return localStorage.getItem(`wg-liked-${shareId}`) === '1';
}

export async function addComment(shareId, author, content) {
  const { data, error } = await supabase
    .from('moodboard_comments')
    .insert({ share_id: shareId, author: author.trim(), content: content.trim() })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function getComments(shareId) {
  const { data, error } = await supabase
    .from('moodboard_comments')
    .select('*')
    .eq('share_id', shareId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data || [];
}

export function subscribeToComments(shareId, callback) {
  return supabase
    .channel(`moodboard-comments-${shareId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'moodboard_comments',
      filter: `share_id=eq.${shareId}`,
    }, payload => callback(payload.new))
    .subscribe();
}
