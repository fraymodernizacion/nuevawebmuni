import mediaAliases from '../../data/media-aliases.json';

const guide = '/turismo/';

export function tourismUrl(path = '/'): string {
  return guide + path.replace(/^\//, '');
}

export function tourismMedia(url: string): string;
export function tourismMedia(url: string | undefined): string | undefined;
export function tourismMedia(url: string | undefined): string | undefined {
  if (!url || url.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(url) ||
      url.startsWith(guide) || url.startsWith(import.meta.env.BASE_URL)) {
    return url;
  }

  const alias = (mediaAliases as Record<string, string>)[url];
  const media = (alias ?? url).replace(/^\.?\//, '');
  return media.startsWith('uploads/') ? tourismUrl(media) : import.meta.env.BASE_URL + media;
}

export function isTourismRoute(route: string): boolean {
  const path = tourismUrl(route);
  const { pathname, hash, search } = window.location;
  const params = new URLSearchParams(search);

  return pathname === path || pathname.startsWith(path + '/') ||
    hash === '#/' + route || hash === '#' + route || params.get('route') === route ||
    (route === 'gps-test' && params.get('view') === route);
}

export function csrfToken(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

export function tourismFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  if (options.method && !['GET', 'HEAD'].includes(options.method.toUpperCase())) {
    headers.set('X-CSRF-TOKEN', csrfToken());
  }

  return fetch(url, { ...options, headers, credentials: 'same-origin' });
}
