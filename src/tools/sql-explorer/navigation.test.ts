import { describe, expect, it } from 'vitest';
import { scenarioFromSearch, scenarioUrl } from './navigation';

describe('scenario links', () => {
  const ids = ['school', 'library'];

  it('selects a registered scenario and falls back for missing or unknown identifiers', () => {
    expect(scenarioFromSearch('?scenario=library', ids)).toBe('library');
    expect(scenarioFromSearch('?scenario=unknown', ids)).toBe('school');
    expect(scenarioFromSearch('', ids)).toBe('school');
  });

  it('preserves the deployment path, other parameters, and hash route', () => {
    const link = scenarioUrl('https://example.org/preview/?other=1#/tool/sql-explorer', 'library');
    const url = new URL(link);
    expect(url.pathname).toBe('/preview/');
    expect(url.searchParams.get('scenario')).toBe('library');
    expect(url.searchParams.get('other')).toBe('1');
    expect(url.hash).toBe('#/tool/sql-explorer');
  });
});
