import { subdomainOf } from './tenancy.middleware.js';

describe('subdomainOf', () => {
  it.each([
    ['aurora.localhost:5173', 'aurora'],
    ['aurora.localhost', 'aurora'],
    ['ADMIN.localhost', 'admin'],
    ['localhost:3000', null],
    ['a.b.localhost', null],
    ['evil.com', null],
    [undefined, null],
  ])('%s → %s', (host, expected) => {
    expect(subdomainOf(host, 'localhost')).toBe(expected);
  });

  it('works with a production base domain', () => {
    expect(subdomainOf('aurora.app.example.com', 'app.example.com')).toBe(
      'aurora',
    );
  });
});
