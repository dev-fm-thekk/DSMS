import { Camera } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from './ui';
import { toast } from '@/lib/toast';

/** Shrink a photo in the browser: longest side 1600 px, JPEG. This also drops the picture's hidden data (location, device). */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', quality),
  );
}

/**
 * A button that opens the phone camera (or a file chooser on a computer). The picture is shrunk, then handed to
 * `onPicked`. PDFs are passed through as they are.
 */
export function CameraCapture({
  label = 'Take a photo',
  onPicked,
  busy,
  accept = 'image/*,application/pdf',
}: {
  label?: string;
  onPicked: (file: Blob) => void;
  busy?: boolean;
  accept?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);
  async function chosen(file: File | undefined) {
    if (!file) return;
    setWorking(true);
    try {
      onPicked(file.type === 'application/pdf' ? file : await compressImage(file));
    } catch {
      toast.fail('That picture could not be read. Try another.');
    } finally {
      setWorking(false);
      if (input.current) input.current.value = '';
    }
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        capture="environment"
        className="sr-only"
        aria-label={label}
        onChange={(e) => void chosen(e.target.files?.[0])}
      />
      <Button variant="secondary" loading={busy || working} onClick={() => input.current?.click()}>
        <Camera className="size-4" aria-hidden /> {label}
      </Button>
    </>
  );
}
