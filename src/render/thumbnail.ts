// The save list's thumbnail of the view (split from index.ts, P8 Slice 3 part 4).
import Phaser from 'phaser';

const THUMB = { width: 112, height: 80 };

// The renderer's snapshot, cropped to fill a small frame. A failure or a slow snapshot gives no
// picture rather than holding up the save.
export function thumbnailOf(game: Phaser.Game): Promise<string> {
  return new Promise((resolve) => {
    const late = setTimeout(() => resolve(''), 1000);
    const finish = (url: string) => {
      clearTimeout(late);
      resolve(url);
    };
    const draw = (image: HTMLImageElement) => {
      const canvas = document.createElement('canvas');
      canvas.width = THUMB.width;
      canvas.height = THUMB.height;
      const g = canvas.getContext('2d');
      if (!g || !image.width || !image.height) return finish('');
      const scale = Math.max(THUMB.width / image.width, THUMB.height / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      g.drawImage(image, (THUMB.width - w) / 2, (THUMB.height - h) / 2, w, h);
      finish(canvas.toDataURL('image/jpeg', 0.7));
    };
    try {
      game.renderer.snapshot((image) => {
        if (!(image instanceof HTMLImageElement)) return finish('');
        if (image.complete) draw(image);
        else image.onload = () => draw(image);
      });
    } catch {
      finish('');
    }
  });
}
