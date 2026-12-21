import { getCatalogFixtureDetail, getCatalogFixtures } from './catalog-fixtures';

describe('catalog fixtures', () => {
  it('provides a complete four-capsule development catalog', () => {
    expect(getCatalogFixtures()).toHaveLength(16);
  });

  it('supports the same audience and search filters as the API facade', () => {
    const products = getCatalogFixtures({ audience: 'women', search: 'knit' });
    expect(products.length).toBeGreaterThan(0);
    expect(
      products.every((product) => product.audience === 'women' || product.audience === 'unisex'),
    ).toBe(true);
  });

  it('finds fixture details by id or slug', () => {
    expect(getCatalogFixtureDetail(1)?.slug).toBe('studio-blazer');
    expect(getCatalogFixtureDetail('studio-blazer')?.id).toBe(1);
  });
});
