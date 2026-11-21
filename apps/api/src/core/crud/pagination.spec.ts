import { activeFilter, pageQuery, toPage } from './pagination.js';

describe('pagination', () => {
  it('fetches one extra row and caps the page size', () => {
    expect(pageQuery({ first: 10 }).take).toBe(11);
    expect(pageQuery({ first: 10_000 }).size).toBe(200);
    expect(pageQuery({ after: 'x' })).toMatchObject({
      cursor: { id: 'x' },
      skip: 1,
    });
  });

  it('builds the page info', () => {
    const rows = [{ id: 'c' }, { id: 'b' }, { id: 'a' }];
    expect(toPage(rows, 2)).toEqual({
      nodes: [{ id: 'c' }, { id: 'b' }],
      pageInfo: { hasNextPage: true, endCursor: 'b' },
    });
    expect(toPage(rows, 5).pageInfo.hasNextPage).toBe(false);
  });

  it('maps the active filter', () => {
    expect(activeFilter()).toBe(true);
    expect(activeFilter('INACTIVE')).toBe(false);
    expect(activeFilter('ALL')).toBeUndefined();
  });
});
