import { DownloadIcon, FileSpreadsheetIcon, UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { MAX_IMPORT_BYTES } from 'shared';
import { toast } from 'sonner';
import { PageHeader, RuleNote } from '@/components/common';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getFreshAccessToken } from '@/lib/access-token';

type Issue = { sheet: string; row: number; column: string; message: string };
type Summary = { sheet: string; created: number; updated: number };
type Result = { ok: true; summary: Summary[] } | { ok: false; errors: Issue[] };

const upload = async (file: File): Promise<Result> => {
  const token = await getFreshAccessToken();
  const body = new FormData();
  body.append('file', file);
  const res = await fetch('/imports', {
    method: 'POST',
    credentials: 'same-origin',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body,
  });
  const json = (await res.json().catch(() => ({}))) as Partial<Result> & {
    message?: string;
  };
  if (res.status === 413) throw new Error('O arquivo tem mais de 5 MB.');
  if (!res.ok) throw new Error(json.message ?? 'Não foi possível importar.');
  return json as Result;
};

export const ImportPage = () => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const pick = async (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) {
      toast.error('O arquivo tem mais de 5 MB.');
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      setResult(await upload(file));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível importar.',
      );
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <>
      <PageHeader
        title="Importação"
        description="Traga os dados atuais da empresa a partir da planilha Excel (.xlsx)."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader>
            <CardTitle>1. Baixe o template</CardTitle>
            <CardDescription>
              Abas: Grupos, Filiais, Marcas, Produtos, Estoque, Clientes e
              Usuários. Campos com * são obrigatórios.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button asChild variant="outline" className="self-start">
              <a href="/templates/importacao.xlsx" download>
                <DownloadIcon data-icon="inline-start" />
                Baixar template
              </a>
            </Button>
            <RuleNote>
              As referências entre abas usam o código. Filial vazia significa
              cadastro da empresa. Linha com código existente atualiza o
              cadastro; nada é excluído. Imagens são enviadas depois, no app.
            </RuleNote>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>2. Envie a planilha preenchida</CardTitle>
            <CardDescription>
              Até 5 MB. Tudo ou nada: com qualquer erro, nada é gravado.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <input
              ref={input}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              aria-label="Planilha"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void pick(file);
              }}
            />
            <Button
              className="self-start"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <UploadIcon data-icon="inline-start" />
              {busy ? 'Importando…' : 'Escolher arquivo'}
            </Button>
            {result?.ok ? (
              <Alert>
                <FileSpreadsheetIcon />
                <AlertTitle>Importação concluída</AlertTitle>
                <AlertDescription>
                  <ul className="mt-1">
                    {result.summary.map((s) => (
                      <li key={s.sheet}>
                        {s.sheet}: {s.created} novo(s), {s.updated}{' '}
                        atualizado(s)
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}
            {result && !result.ok ? (
              <>
                <Alert variant="destructive">
                  <AlertTitle>
                    {result.errors.length} erro(s): nada foi gravado
                  </AlertTitle>
                  <AlertDescription>
                    Corrija a planilha e envie de novo.
                  </AlertDescription>
                </Alert>
                <div className="max-h-96 overflow-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Aba</TableHead>
                        <TableHead className="text-right">Linha</TableHead>
                        <TableHead>Coluna</TableHead>
                        <TableHead>Motivo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.errors.map((e) => (
                        <TableRow
                          key={`${e.sheet}-${e.row}-${e.column}-${e.message}`}
                        >
                          <TableCell>{e.sheet}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {e.row}
                          </TableCell>
                          <TableCell>{e.column}</TableCell>
                          <TableCell>{e.message}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </>
  );
};
