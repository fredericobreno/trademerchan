import { useMutation } from '@apollo/client/react';
import { useEffect, useState } from 'react';
import { HEX_COLOR } from 'shared/schemas';
import { UpdateBrandingDocument } from 'shared/web';
import { toast } from 'sonner';
import { PageHeader, RuleNote } from '@/components/common';
import { ImageUpload } from '@/components/image-upload';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { darkCss, fgCss } from '@/lib/color';
import { type FieldErrors, fieldErrors } from '@/lib/graphql-errors';
import { useBranding } from '../branding-provider';

const BrandPreview = ({
  appName,
  primary,
  secondary,
  dark,
}: {
  appName: string;
  primary: string;
  secondary: string;
  dark: boolean;
}) => {
  const p = dark ? darkCss(primary) : primary;
  const s = dark ? darkCss(secondary) : secondary;
  return (
    <div
      className="flex flex-col gap-3 rounded-xl border p-4"
      style={{
        background: dark ? 'oklch(0.18 0 0)' : 'oklch(1 0 0)',
        color: dark ? 'oklch(0.97 0 0)' : 'oklch(0.2 0 0)',
      }}
    >
      <div className="flex items-center gap-2">
        <div
          className="flex size-8 items-center justify-center rounded-lg font-semibold"
          style={{ background: p, color: fgCss(p) }}
        >
          {appName.slice(0, 1)}
        </div>
        <span className="font-semibold">{appName}</span>
        <span className="ml-auto text-xs opacity-60">
          {dark ? 'Modo escuro' : 'Modo claro'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <span
          className="rounded-md px-3 py-1.5 text-sm font-medium"
          style={{ background: p, color: fgCss(p) }}
        >
          Botão primário
        </span>
        <span
          className="rounded-md px-3 py-1.5 text-sm font-medium"
          style={{ background: s, color: fgCss(s) }}
        >
          Secundário
        </span>
        <span className="rounded-md px-3 py-1.5 text-sm" style={{ color: p }}>
          Link
        </span>
      </div>
    </div>
  );
};

const ColorField = ({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (v: string) => void;
}) => (
  <Field data-invalid={error ? true : undefined}>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <div className="flex gap-2">
      <Input
        aria-label={`${label} (seletor)`}
        type="color"
        className="w-14 p-1"
        value={HEX_COLOR.test(value) ? value : '#000000'}
        onChange={(e) => onChange(e.target.value)}
      />
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
    {error ? <FieldError>{error}</FieldError> : null}
  </Field>
);

type Images = Record<
  'logo' | 'favicon' | 'pwaIcon',
  { key: string | null; url: string | null }
>;

export const WhiteLabelPage = () => {
  const branding = useBranding();
  const [update, { loading }] = useMutation(UpdateBrandingDocument);
  const [appName, setAppName] = useState('');
  const [primary, setPrimary] = useState('#000000');
  const [secondary, setSecondary] = useState('#000000');
  const [images, setImages] = useState<Images>({
    logo: { key: null, url: null },
    favicon: { key: null, url: null },
    pwaIcon: { key: null, url: null },
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!branding) return;
    setAppName(branding.appName);
    setPrimary(branding.primaryColor);
    setSecondary(branding.secondaryColor);
    setImages({
      logo: { key: branding.logoKey ?? null, url: branding.logoUrl ?? null },
      favicon: {
        key: branding.faviconKey ?? null,
        url: branding.faviconUrl ?? null,
      },
      pwaIcon: {
        key: branding.pwaIconKey ?? null,
        url: branding.pwaIconUrl ?? null,
      },
    });
  }, [branding]);

  const imageFields = [
    ['logo', 'Logo', 'PNG ou JPG, até 4 MB.', 'TENANT_LOGO'],
    ['favicon', 'Favicon', 'Ícone da aba do navegador.', 'TENANT_FAVICON'],
    [
      'pwaIcon',
      'Ícone do app (PWA)',
      'Aparece na tela de início do celular.',
      'TENANT_PWA_ICON',
    ],
  ] as const;

  return (
    <>
      <PageHeader
        title="White-label"
        description="Personalize como o app aparece para todos os usuários da empresa."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Identidade</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={errors.appName ? true : undefined}>
                <FieldLabel htmlFor="app">Nome do app</FieldLabel>
                <Input
                  id="app"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                />
                {errors.appName ? (
                  <FieldError>{errors.appName}</FieldError>
                ) : null}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <ColorField
                  id="primary"
                  label="Cor primária"
                  value={primary}
                  error={errors.primaryColor}
                  onChange={setPrimary}
                />
                <ColorField
                  id="secondary"
                  label="Cor secundária"
                  value={secondary}
                  error={errors.secondaryColor}
                  onChange={setSecondary}
                />
              </div>
              {imageFields.map(([key, label, hint, kind]) => (
                <Field key={key}>
                  <FieldLabel>{label}</FieldLabel>
                  <ImageUpload
                    kind={kind}
                    label={label}
                    value={images[key].url}
                    onChange={(img) =>
                      setImages((all) => ({
                        ...all,
                        [key]: { key: img?.key ?? null, url: img?.url ?? null },
                      }))
                    }
                  />
                  <FieldDescription>{hint}</FieldDescription>
                </Field>
              ))}
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Button
              disabled={loading}
              onClick={async () => {
                setErrors({});
                try {
                  await update({
                    variables: {
                      input: {
                        appName,
                        primaryColor: primary,
                        secondaryColor: secondary,
                        logoKey: images.logo.key,
                        faviconKey: images.favicon.key,
                        pwaIconKey: images.pwaIcon.key,
                      },
                    },
                    // The provider re-applies the theme from the new data.
                    update: (cache, { data }) => {
                      if (data)
                        cache.modify({
                          fields: { tenantBranding: () => data.updateBranding },
                        });
                    },
                  });
                  toast.success('White-label aplicado.');
                } catch (err) {
                  setErrors(fieldErrors(err));
                }
              }}
            >
              Salvar e aplicar
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Prévia</CardTitle>
            <CardDescription>
              As cores do modo escuro e a cor do texto sobre cada cor são
              geradas automaticamente.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {HEX_COLOR.test(primary) && HEX_COLOR.test(secondary) ? (
              <>
                <BrandPreview
                  appName={appName || 'App'}
                  primary={primary}
                  secondary={secondary}
                  dark={false}
                />
                <BrandPreview
                  appName={appName || 'App'}
                  primary={primary}
                  secondary={secondary}
                  dark
                />
              </>
            ) : null}
            <RuleNote>
              Os e-mails de primeiro acesso e recuperação de senha também saem
              com o logo e o nome do app.
            </RuleNote>
          </CardContent>
        </Card>
      </div>
    </>
  );
};
