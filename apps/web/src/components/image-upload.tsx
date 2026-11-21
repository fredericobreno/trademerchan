import { useMutation } from '@apollo/client/react';
import { ImageIcon, UploadIcon, XIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { CreateUploadUrlDocument, type UploadKind } from 'shared/web';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { MAX_IMAGE_BYTES, resizeImage, validateImage } from '@/lib/image';

export type UploadedImage = { key: string; url: string };

/**
 * Picks an image, resizes it to fit 1680x1050, uploads it straight to S3 with
 * a presigned POST and reports the object key.
 */
export const ImageUpload = ({
  kind,
  value,
  onChange,
  label = 'Imagem',
}: {
  kind: UploadKind;
  value: string | null;
  onChange: (image: UploadedImage | null) => void;
  label?: string;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [createUpload] = useMutation(CreateUploadUrlDocument);

  const pick = async (file: File) => {
    const invalid = validateImage(file);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    setBusy(true);
    try {
      const blob = await resizeImage(file);
      if (blob.size > MAX_IMAGE_BYTES) {
        toast.error('A imagem precisa ter no máximo 4 MB.');
        return;
      }
      const { data } = await createUpload({
        variables: { kind, contentType: file.type },
      });
      const ticket = data?.createUploadUrl;
      if (!ticket) return;
      const form = new FormData();
      for (const field of ticket.fields) form.append(field.name, field.value);
      form.append('file', blob);
      const res = await fetch(ticket.url, { method: 'POST', body: form });
      if (!res.ok) throw new Error('Falha no envio da imagem.');
      onChange({ key: ticket.key, url: ticket.publicUrl });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Falha no envio da imagem.',
      );
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
        {value ? (
          <img src={value} alt={label} className="size-full object-cover" />
        ) : (
          <ImageIcon className="size-6 text-muted-foreground" />
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void pick(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <UploadIcon data-icon="inline-start" />
        {busy ? 'Enviando…' : value ? 'Trocar' : 'Enviar'}
      </Button>
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Remover imagem"
          onClick={() => onChange(null)}
        >
          <XIcon />
        </Button>
      ) : null}
    </div>
  );
};
