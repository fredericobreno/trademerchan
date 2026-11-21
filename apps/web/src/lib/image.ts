export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_WIDTH = 1680;
export const MAX_IMAGE_HEIGHT = 1050;
export const IMAGE_TYPES = ['image/jpeg', 'image/png'];

/** Scale that fits `width x height` inside the maximum dimensions. */
export const fitScale = (width: number, height: number) =>
  Math.min(1, MAX_IMAGE_WIDTH / width, MAX_IMAGE_HEIGHT / height);

/** Resizes images larger than 1680x1050, keeping the aspect ratio and type. */
export const resizeImage = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  const scale = fitScale(bitmap.width, bitmap.height);
  if (scale === 1) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error('Falha ao redimensionar.')),
      file.type,
      0.9,
    ),
  );
};

/** Error message for an invalid file, or null. Checked before upload. */
export const validateImage = (file: File) => {
  if (!IMAGE_TYPES.includes(file.type)) return 'Use imagens JPG ou PNG.';
  return null;
};
