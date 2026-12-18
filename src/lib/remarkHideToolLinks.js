import { ROOM_VISUALIZER_ENABLED, isHiddenVisualizerDestination } from '../data/featureFlags.js';

// Plugin do remark: roda sobre a arvore ja interpretada, entao cobre todas as formas de link
// (inline, URL pelada do GFM, autolink <...>, referencia [x][r], [r][] e [r] com definicao).
// Regras, iguais para todas as formas:
//  - paragrafo cujo unico conteudo e o link (ate dentro de negrito/italico): remove o paragrafo,
//    e com ele o item de lista vazio, a lista vazia e o blockquote vazio;
//  - link no meio da frase: mantem o texto e a frase (URL pelada some, pois o texto e a propria URL);
//  - definicoes [r]: url que apontam para o visualizador sao removidas.
const WRAPPERS = new Set(['strong', 'emphasis', 'delete']);
const CONTAINERS = new Set(['list', 'listItem', 'blockquote']);
const stripProtocol = (value) => String(value ?? '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
const isBlank = (node) => node.type === 'text' && !String(node.value ?? '').trim();

export default function remarkHideToolLinks({ enabled = ROOM_VISUALIZER_ENABLED } = {}) {
  return (tree) => {
    if (enabled) return;

    const hiddenRefs = new Set();
    const collect = (node) => {
      if (node.type === 'definition' && isHiddenVisualizerDestination(node.url)) hiddenRefs.add(node.identifier);
      (node.children || []).forEach(collect);
    };
    collect(tree);

    const isHiddenLink = (node) =>
      (node.type === 'link' && isHiddenVisualizerDestination(node.url)) ||
      (node.type === 'linkReference' && hiddenRefs.has(node.identifier));

    const isBareUrl = (node) =>
      node.type === 'link' &&
      node.children?.length === 1 &&
      node.children[0].type === 'text' &&
      stripProtocol(node.children[0].value) === stripProtocol(node.url);

    const isSoleHiddenLink = (node) => {
      if (isHiddenLink(node)) return true;
      if (!WRAPPERS.has(node.type)) return false;
      const meaningful = (node.children || []).filter((child) => !isBlank(child));
      return meaningful.length === 1 && isSoleHiddenLink(meaningful[0]);
    };

    const clean = (children) => {
      const next = [];
      for (const child of children) {
        if (child.type === 'definition' && hiddenRefs.has(child.identifier)) continue;
        if (child.type === 'paragraph') {
          const meaningful = (child.children || []).filter((item) => !isBlank(item));
          if (meaningful.length === 1 && isSoleHiddenLink(meaningful[0])) continue;
        }
        if (isHiddenLink(child)) {
          if (!isBareUrl(child)) next.push(...clean(child.children || []));
          continue;
        }
        if (child.children) {
          child.children = clean(child.children);
          const empty = child.children.length === 0 || child.children.every(isBlank);
          if (empty && (child.type === 'paragraph' || CONTAINERS.has(child.type))) continue;
        }
        next.push(child);
      }
      return next;
    };

    tree.children = clean(tree.children || []);
  };
}
