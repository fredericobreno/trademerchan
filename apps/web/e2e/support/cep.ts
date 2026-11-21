import type { Page } from '@playwright/test';

/** Answers ViaCEP lookups locally, so tests never call the real service. */
export const mockCep = (page: Page) =>
  page.route('https://viacep.com.br/**', (route) =>
    route.fulfill({
      json: {
        cep: '63100-000',
        logradouro: 'Rua Dr. João Pessoa',
        bairro: 'Centro',
        localidade: 'Crato',
        uf: 'CE',
      },
    }),
  );
