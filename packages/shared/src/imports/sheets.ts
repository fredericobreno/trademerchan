/**
 * Sheets of the import template, in processing order. The template generator
 * and the parser both read this, so they never diverge.
 */
export type ColumnDef = {
  key: string;
  header: string;
  required: boolean;
  /** Fixed dropdown of the template. */
  list?: 'ROLE' | 'UF';
};

export type SheetDef = {
  key:
    | 'groups'
    | 'branches'
    | 'brands'
    | 'products'
    | 'stock'
    | 'clients'
    | 'users';
  name: string;
  columns: ColumnDef[];
  example: Record<string, string | number>;
};

const col = (
  key: string,
  header: string,
  required = false,
  list?: ColumnDef['list'],
): ColumnDef => ({
  key,
  header: required ? `${header}*` : header,
  required,
  ...(list ? { list } : {}),
});

const address = [
  col('zipCode', 'CEP'),
  col('street', 'Logradouro'),
  col('number', 'Número'),
  col('complement', 'Complemento'),
  col('district', 'Bairro'),
  col('city', 'Cidade'),
  col('state', 'UF', false, 'UF'),
];

export const IMPORT_SHEETS: SheetDef[] = [
  {
    key: 'groups',
    name: 'Grupos',
    columns: [col('code', 'Código', true), col('name', 'Nome', true)],
    example: { code: 1, name: 'Capital' },
  },
  {
    key: 'branches',
    name: 'Filiais',
    columns: [
      col('code', 'Código', true),
      col('name', 'Nome', true),
      col('group', 'Grupo'),
      col('cnpj', 'CNPJ'),
      ...address,
    ],
    example: {
      code: 1,
      name: 'Centro',
      group: 1,
      cnpj: '11.222.333/0001-81',
      zipCode: '60150-160',
      city: 'Fortaleza',
      state: 'CE',
    },
  },
  {
    key: 'brands',
    name: 'Marcas',
    columns: [
      col('code', 'Código', true),
      col('name', 'Nome', true),
      col('branch', 'Filial'),
    ],
    example: { code: 1, name: 'Aurora' },
  },
  {
    key: 'products',
    name: 'Produtos',
    columns: [
      col('code', 'Código', true),
      col('name', 'Nome', true),
      col('brand', 'Marca', true),
      col('branch', 'Filial'),
      col('description', 'Descrição'),
      col('dimensions', 'Dimensões'),
    ],
    example: {
      code: 101,
      name: 'Arroz branco tipo 1 — 5 kg',
      brand: 1,
      description: 'Fardo com 6 pacotes',
      dimensions: '40 x 30 x 25 cm',
    },
  },
  {
    key: 'stock',
    name: 'Estoque',
    columns: [
      col('branch', 'Filial', true),
      col('product', 'Produto', true),
      col('quantity', 'Quantidade', true),
      col('location', 'Endereço no estoque'),
      col('minimum', 'Estoque mínimo'),
    ],
    example: {
      branch: 1,
      product: 101,
      quantity: 120,
      location: 'A-01-1',
      minimum: 40,
    },
  },
  {
    key: 'clients',
    name: 'Clientes',
    columns: [
      col('code', 'Código', true),
      col('branch', 'Filial', true),
      col('cnpj', 'CNPJ', true),
      col('legalName', 'Razão social', true),
      col('tradeName', 'Nome fantasia'),
      ...address,
      col('contactName', 'Contato'),
      col('phone', 'Telefone'),
      col('email', 'E-mail'),
    ],
    example: {
      code: 1,
      branch: 1,
      cnpj: '23.456.789/0001-95',
      legalName: 'Mercadinho São José Ltda',
      tradeName: 'Mercadinho São José',
      city: 'Fortaleza',
      state: 'CE',
    },
  },
  {
    key: 'users',
    name: 'Usuários',
    columns: [
      col('code', 'Código', true),
      col('name', 'Nome', true),
      col('email', 'E-mail', true),
      col('cpf', 'CPF', true),
      col('branch', 'Filial', true),
      col('role', 'Papel', true, 'ROLE'),
    ],
    example: {
      code: 10,
      name: 'Maria Souza',
      email: 'maria@empresa.com.br',
      cpf: '529.982.247-25',
      branch: 1,
      role: 'OPERATOR',
    },
  },
];

export const IMPORT_ROLES = [
  'BRANCH_ADMIN',
  'BACK_OFFICE',
  'OPERATOR',
] as const;

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
