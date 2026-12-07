export function scenarioFromSearch(search: string, ids: string[]): string {
  const requested = new URLSearchParams(search).get('scenario');
  return requested && ids.includes(requested) ? requested : ids[0];
}

export function scenarioUrl(href: string, scenarioId: string): string {
  const url = new URL(href);
  url.searchParams.set('scenario', scenarioId);
  return url.toString();
}
