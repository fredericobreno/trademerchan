import { useQuery } from '@apollo/client/react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ClientDocument } from 'shared/web';
import { ActiveBadge, PageHeader } from '@/components/common';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCep, formatCnpj } from '@/lib/format';
import { clientDetailSlots } from '../slots';

const Item = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="text-sm">{children || '—'}</dd>
  </div>
);

export const ClientDetailPage = () => {
  const { id = '' } = useParams();
  const { data } = useQuery(ClientDocument, { variables: { id } });
  const c = data?.client;
  if (!c) return null;
  const address = [
    [c.street, c.number].filter(Boolean).join(', '),
    c.complement,
    c.district,
    [c.city, c.state].filter(Boolean).join('/'),
    c.zipCode ? formatCep(c.zipCode) : null,
  ]
    .filter(Boolean)
    .join(' — ');

  return (
    <>
      <PageHeader
        title={c.tradeName || c.legalName}
        description={
          <Link to="/clientes" className="hover:underline">
            ← Clientes
          </Link>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_1.6fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Dados</CardTitle>
            <ActiveBadge active={c.active} />
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Item label="Código">{c.code}</Item>
              <Item label="CNPJ">{formatCnpj(c.cnpj)}</Item>
              <Item label="Razão social">{c.legalName}</Item>
              <Item label="Nome fantasia">{c.tradeName}</Item>
              <div className="sm:col-span-2">
                <Item label="Endereço">{address}</Item>
              </div>
              <Item label="Contato">{c.contactName}</Item>
              <Item label="Telefone">{c.phone}</Item>
              <Item label="E-mail">{c.email}</Item>
            </dl>
          </CardContent>
        </Card>
        {clientDetailSlots.map((Slot, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static list
          <Slot key={i} clientId={c.id} />
        ))}
      </div>
    </>
  );
};
