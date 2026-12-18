import { useCallback, useState } from 'react';
import html2canvas from 'html2canvas';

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

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
      });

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
    try {
      const element = document.getElementById(elementId);
      if (!element) throw new Error('Elemento do moodboard não encontrado');
      const canvas = await html2canvas(element, { scale: 2, useCORS: true, allowTaint: false, backgroundColor: '#050506' });
      if (!canvas.width || !canvas.height) throw new Error('Canvas vazio');
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const margin = 10, width = 190, maxHeight = 277;
      const pagePixels = Math.max(1, Math.floor(maxHeight * canvas.width / width));
      for (let y = 0, page = 0; y < canvas.height; y += pagePixels, page++) {
        const height = Math.min(pagePixels, canvas.height - y);
        const slice = document.createElement('canvas');
        slice.width = canvas.width; slice.height = height;
        const ctx = slice.getContext('2d');
        if (!ctx) throw new Error('Canvas indisponível');
        ctx.drawImage(canvas, 0, y, canvas.width, height, 0, 0, canvas.width, height);
        if (page) pdf.addPage();
        pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, width, height * width / canvas.width);
      }
      const blob = pdf.output('blob');
      if (blob.size < 100 || await blob.slice(0, 5).text() !== '%PDF-') throw new Error('PDF inválido');
      const url = URL.createObjectURL(blob);
      try {
        const link = document.createElement('a');
        link.href = url; link.download = 'moodboard-wg-almeida-' + Date.now() + '.pdf';
        document.body.appendChild(link); link.click(); link.remove();
      } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally { setIsExporting(false); }
  }, []);

  /**
   * Gera URL compartilhável (base64)
   */
  const generateShareableUrl = useCallback(async (moodboardData) => {
    try {
      const encoded = btoa(JSON.stringify(moodboardData));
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

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
      });

      canvas.toBlob(async (blob) => {
        if (blob) {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
        }
      });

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