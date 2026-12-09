/**
 * Fetches a media URL as a Blob while streaming byte progress.
 *
 * @param {string} url - Resource URL to download
 * @param {Object} [options]
 * @param {AbortSignal} [options.signal] - Optional abort signal
 * @param {Function} [options.fetchImpl] - Custom fetch implementation (e.g. authenticatedFetch)
 * @param {Object} [options.fetchOptions] - Extra options passed to fetch
 * @param {Function} [options.onProgress] - Callback ({ percent, loaded, total }) => void
 * @returns {Promise<{ blob: Blob, totalBytes: number }>}
 */
export const fetchBlobWithProgress = async (
  url,
  { signal, fetchImpl = fetch, fetchOptions = {}, onProgress } = {}
) => {
  const response = await fetchImpl(url, { ...fetchOptions, signal });

  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
  const contentType = response.headers.get('content-type') || undefined;

  if (!response.body || typeof response.body.getReader !== 'function') {
    const blob = await response.blob();
    onProgress?.({ percent: 100, loaded: blob.size, total: blob.size });
    return { blob, totalBytes: blob.size };
  }

  const reader = response.body.getReader();
  const chunks = [];
  let receivedBytes = 0;
  let lastReportedPercent = -1;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    chunks.push(value);
    receivedBytes += value.byteLength;

    if (totalBytes > 0) {
      const percent = Math.min(100, Math.round((receivedBytes / totalBytes) * 100));
      if (percent !== lastReportedPercent) {
        lastReportedPercent = percent;
        onProgress?.({ percent, loaded: receivedBytes, total: totalBytes });
      }
    } else {
      onProgress?.({ percent: null, loaded: receivedBytes, total: 0 });
    }
  }

  const finalTotal = totalBytes > 0 ? totalBytes : receivedBytes;
  onProgress?.({ percent: 100, loaded: receivedBytes, total: finalTotal });

  const blob = new Blob(chunks, contentType ? { type: contentType } : undefined);
  return { blob, totalBytes: finalTotal };
};
