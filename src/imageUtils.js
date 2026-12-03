// Resizes an image File to a small square JPEG data URL (small enough for a Firestore document).
export function resizeImageToDataUrl(file, maxSize = 256, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read the image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That file isn't a valid image."));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const canvas = document.createElement("canvas");
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, maxSize, maxSize);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Draws any image/video frame onto a canvas, scaled to fit maxDim (keeps aspect ratio),
// and returns a JPEG data URL. Lowers quality until it's small enough (~250 KB) for Firestore.
function drawToJpeg(source, width, height, maxDim, quality) {
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  let q = quality;
  let out = canvas.toDataURL("image/jpeg", q);
  while (out.length > 340000 && q > 0.35) {
    q -= 0.1;
    out = canvas.toDataURL("image/jpeg", q);
  }
  return out;
}

// For ID photos picked/taken with the file input
export function resizeToJpegDataUrl(file, maxDim = 1000, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read the image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That file isn't a valid image."));
      img.onload = () => resolve(drawToJpeg(img, img.width, img.height, maxDim, quality));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// For a frame grabbed from a live <video> (selfie)
export function videoFrameToJpegDataUrl(video, maxDim = 720, quality = 0.8) {
  return drawToJpeg(video, video.videoWidth, video.videoHeight, maxDim, quality);
}
