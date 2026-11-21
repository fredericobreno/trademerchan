export type CepAddress = {
  street: string;
  district: string;
  city: string;
  state: string;
};

/** Looks up a CEP on ViaCEP. Returns null when it does not exist. */
export const lookupCep = async (cep: string): Promise<CepAddress | null> => {
  const digits = cep.replace(/\D/g, '');
  if (digits.length !== 8) return null;
  const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
  if (!res.ok) throw new Error('Não foi possível consultar o CEP.');
  const data = (await res.json()) as {
    erro?: boolean | string;
    logradouro?: string;
    bairro?: string;
    localidade?: string;
    uf?: string;
  };
  if (data.erro) return null;
  return {
    street: data.logradouro ?? '',
    district: data.bairro ?? '',
    city: data.localidade ?? '',
    state: data.uf ?? '',
  };
};
