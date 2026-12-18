// Visualizador de ambientes: exige sessao local, mas /login agora redireciona ao WGEasy,
// que nao cria sessao no site. Fica oculto ate a migracao do login (decisao do owner,
// 18/12/2026, opcao B). Para religar: VITE_ROOM_VISUALIZER_ENABLED=true no build.
export const ROOM_VISUALIZER_ENABLED =
  String(import.meta.env?.VITE_ROOM_VISUALIZER_ENABLED ?? '').trim().toLowerCase() === 'true';
