import { useQuery } from '@apollo/client/react';
import { OrderFormOptionsDocument } from 'shared/web';

export type FormClient = {
  id: string;
  code: number;
  name: string;
  place: string;
};

export type FormProduct = {
  id: string;
  code: number;
  name: string;
  brandName: string;
  available: number;
};

export type OrderFormData = {
  clients: FormClient[];
  products: FormProduct[];
  loading: boolean;
};

/**
 * Clients and orderable products (active, with active brand) of the branch,
 * with the available quantity. The sync feature swaps the source when offline.
 */
export const useOnlineOrderFormData = (skip = false): OrderFormData => {
  const { data, loading } = useQuery(OrderFormOptionsDocument, {
    fetchPolicy: 'network-only',
    skip,
  });
  const available = new Map(
    (data?.stock ?? []).map((s) => [s.product.id, s.available]),
  );
  return {
    loading,
    clients: (data?.clients ?? []).map((c) => ({
      id: c.id,
      code: c.code,
      name: c.tradeName || c.legalName,
      place: [c.district, c.city].filter(Boolean).join(', '),
    })),
    products: (data?.products ?? [])
      .filter((p) => p.brand.active)
      .map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        brandName: p.brand.name,
        available: available.get(p.id) ?? 0,
      })),
  };
};

export const orderFormSource: { useData: (skip?: boolean) => OrderFormData } = {
  useData: useOnlineOrderFormData,
};
