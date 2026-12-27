/** Wide enough to recognise a face in, small enough for a slow phone line. */
const MOST = 1600;

/**
 * The chosen photo as an upright JPEG of a reasonable size. The face search reads JPEG and PNG only: a WebP or iPhone photo used to come
 * back as "no photo matched". Null when this browser cannot open the picture at all.
 */
export async function asJpeg(file: File): Promise<File | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const by = Math.min(1, MOST / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * by);
    canvas.height = Math.round(bitmap.height * by);
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('no canvas');
    // JPEG has no transparency; without this it turns black.
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
    if (!blob) throw new Error('no picture');
    return new File([blob], 'selfie.jpg', { type: 'image/jpeg' });
  } catch {
    return /^image\/(jpeg|png)$/.test(file.type) ? file : null;
  }
}
