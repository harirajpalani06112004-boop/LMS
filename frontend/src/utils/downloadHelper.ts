import { getBaseURL } from '../services/api';
import toast from 'react-hot-toast';

/**
 * Robust universal direct file downloader.
 * Triggers an immediate browser file download directly to disk,
 * preventing files (PDFs, PPTs, ZIPs, certificates, submissions, deliverables)
 * from opening or previewing in a new tab, and preventing CORS / 403 / insecure blob errors.
 */
export async function downloadFileDirectly(fileUrl: string, customFileName?: string) {
  if (!fileUrl || typeof fileUrl !== 'string') {
    toast.error('Download link not available.');
    return;
  }

  const trimmed = fileUrl.trim();
  const apiBase = getBaseURL().replace(/\/+$/, '');

  // If already a local data: or blob: URL, download directly
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    const link = document.createElement('a');
    link.href = trimmed;
    link.download = customFileName || 'download_file';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        document.body.removeChild(link);
      } catch {}
    }, 1000);
    return;
  }

  // Extract or preserve real file name and extension
  const urlParts = trimmed.split('?')[0].split('/');
  const lastUrlPart = urlParts[urlParts.length - 1] || '';
  const extMatch = lastUrlPart.match(/\.([a-zA-Z0-9]+)$/);
  const actualExt = extMatch ? `.${extMatch[1]}` : '';

  let filename = (customFileName || '').trim();
  if (!filename) {
    filename = lastUrlPart || 'download_file.pdf';
  } else if (actualExt) {
    // If customFileName has a generic .pdf but the real file is .zip / .winmd / .rar / etc., adapt extension
    if (filename.toLowerCase().endsWith('.pdf') && actualExt.toLowerCase() !== '.pdf') {
      filename = filename.replace(/\.pdf$/i, actualExt);
    } else if (!filename.includes('.')) {
      filename += actualExt;
    }
  }

  const toastId = toast.loading(`Starting download for ${filename}...`);

  try {
    // Resolve relative media paths to backend origin
    let effectiveUrl = trimmed;
    if (trimmed.startsWith('/media/')) {
      const backendOrigin = apiBase.replace(/\/api\/?$/, '');
      effectiveUrl = `${backendOrigin}${trimmed}`;
    }

    const absoluteTarget = effectiveUrl.startsWith('http')
      ? effectiveUrl
      : `${window.location.origin}${effectiveUrl.startsWith('/') ? '' : '/'}${effectiveUrl}`;

    // Universal backend proxy URL served with Content-Disposition: attachment
    const proxyDownloadUrl = `${apiBase}/core/download/?url=${encodeURIComponent(absoluteTarget)}&name=${encodeURIComponent(filename)}`;

    // Trigger download via hidden anchor
    // Browsers treat Content-Disposition: attachment as an immediate download
    // without navigating away from the current page and without CORS or blob restrictions
    const link = document.createElement('a');
    link.href = proxyDownloadUrl;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      try {
        document.body.removeChild(link);
      } catch {}
    }, 2000);

    toast.success('Download started.', { id: toastId });
  } catch (err) {
    console.error('Direct download error:', err);
    toast.error('Download failed.', { id: toastId });
  }
}
