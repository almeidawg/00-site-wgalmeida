import { useCallback, useState } from 'react';
// Load the renderer only when requested; avoid loading it on initial navigation.
const captureBoard = async (element) => {
  const { default: html2canvas } = await import('html2canvas');
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(images.map(async img => {
    if (!img.complete) await img.decode();
    if (!img.naturalWidth) throw new Error('Uma imagem não pôde ser carregada.');
    const source = new URL(img.currentSrc || img.src, window.location.href);
    if (source.origin !== window.location.origin && !['data:', 'blob:'].includes(source.protocol)) {
      // Check CORS before export; never report success with a tainted or silently omitted image.
      const probe = new Image();
      probe.crossOrigin = 'anonymous';
      probe.referrerPolicy = 'no-referrer';
      probe.src = source.href;
      await probe.decode();
    }
  }));
  return html2canvas(element, { scale:2, useCORS:true, allowTaint:false, backgroundColor:'#050506',
    onclone: doc => { const board = doc.getElementById(element.id); if (!board) return; board.style.height = 'auto'; board.style.overflow = 'visible'; board.querySelectorAll('.custom-scrollbar').forEach(node => { node.style.height = 'auto'; node.style.maxHeight = 'none'; node.style.overflow = 'visible'; }); board.querySelectorAll('[data-export-control]').forEach(node => { node.style.display = 'none'; }); board.querySelectorAll('button').forEach(node => { node.style.visibility = 'hidden'; }); }
  });
};

/**
 * Hook para exportar moodboard como imagem ou PDF
 * Usa API nativa de impressão para PDF (mais compatível)
 */
const useMoodboardExport = () => {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Exporta o moodboard como imagem PNG
   */
  const exportAsImage = useCallback(async (elementId = 'moodboard-canvas') => {
    setIsExporting(true);
    setError(null);

    try {
      const element = document.getElementById(elementId);
      if (!element) {
        throw new Error('Elemento do moodboard não encontrado');
      }

      const canvas = await captureBoard(element);

      // Cria link de download
      const link = document.createElement('a');
      link.download = `moodboard-wg-almeida-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      return true;
    } catch (err) {
      setError(err.message);
      console.error('Erro ao exportar imagem:', err);
      return false;
    } finally {
      setIsExporting(false);
    }
  }, []);

  /**
   * Exporta o moodboard como PDF usando a API de impressão nativa
   * Mais compatível e não requer bibliotecas externas problemáticas
   */
  const exportAsPDF = useCallback(async (elementId = 'moodboard-canvas') => {
    setIsExporting(true);
    setError(null);

    let printWindow;
    try {
      printWindow = window.open('', '_blank');
      if (!printWindow) throw new Error('O navegador bloqueou a janela de impressão.');
      printWindow.opener = null;
      const element = document.getElementById(elementId);
      if (!element) {
        throw new Error('Elemento do moodboard não encontrado');
      }

      const canvas = await captureBoard(element);

      // Abre janela de impressão com a imagem (usuário pode salvar como PDF)
      const imgData = canvas.toDataURL('image/png');

      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Moodboard - WG Almeida</title>
              <style>
                body { margin: 0; padding: 20px; display: flex; justify-content: center; }
                img { max-width: 100%; height: auto; }
                @media print {
                  body { padding: 0; }
                  img { max-width: 100%; page-break-inside: avoid; }
                }
              </style>
            </head>
            <body>
              <img src="${imgData}" alt="Moodboard WG Almeida" />
              <script>
                window.onload = function() {
                  setTimeout(function() {
                    window.print();
                  }, 500);
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }

      return true;
    } catch (err) {
      printWindow?.close();
      setError(err.message);
      console.error('Erro ao exportar PDF:', err);
      return false;
    } finally {
      setIsExporting(false);
    }
  }, []);

  /**
   * Gera URL compartilhável (base64)
   */
  const generateShareableUrl = useCallback(async (moodboardData) => {
    try {
      const encoded = btoa(encodeURIComponent(JSON.stringify(moodboardData)));
      const url = `${window.location.origin}/moodboard/share?data=${encoded}`;
      return url;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, []);

  /**
   * Copia imagem para clipboard
   */
  const copyToClipboard = useCallback(async (elementId = 'moodboard-canvas') => {
    setIsExporting(true);
    setError(null);

    try {
      const element = document.getElementById(elementId);
      if (!element) {
        throw new Error('Elemento do moodboard não encontrado');
      }

      const canvas = await captureBoard(element);

      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Não foi possível gerar a imagem.');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);

      return true;
    } catch (err) {
      setError(err.message);
      console.error('Erro ao copiar:', err);
      return false;
    } finally {
      setIsExporting(false);
    }
  }, []);

  return {
    exportAsImage,
    exportAsPDF,
    generateShareableUrl,
    copyToClipboard,
    isExporting,
    error,
  };
};

export default useMoodboardExport;
