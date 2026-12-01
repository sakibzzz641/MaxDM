import { browser } from 'wxt/browser';
import type { Resource, Settings } from './types';

export function exportCurl(resource: Resource, _settings: Settings): string {
  const headers = resource.headers ?? {};
  const referer = headers.referer || headers.Referer;
  const cookie = headers.cookie || headers.Cookie;
  const lines = ['curl -L -O -J'];
  if (referer) lines.push(`  -H "Referer: ${referer}"`);
  if (cookie) lines.push(`  -H "Cookie: ${cookie}"`);
  lines.push(`  "${resource.url}"`);
  return lines.join('\\\n');
}

export function exportAria2c(resource: Resource, _settings: Settings): string {
  const headers = resource.headers ?? {};
  const referer = headers.referer || headers.Referer;
  const cookie = headers.cookie || headers.Cookie;
  let cmd = 'aria2c -x 16 -s 16 --auto-renaming=true';
  if (referer) cmd += ` --header="Referer: ${referer}"`;
  if (cookie) cmd += ` --header="Cookie: ${cookie}"`;
  cmd += ` "${resource.url}"`;
  return cmd;
}

export function exportIdm(resource: Resource, settings: Settings): string {
  if (!settings.idmPath) return resource.url;
  return `"${settings.idmPath}" -o "${resource.filename}" "${resource.url}"`;
}

export function exportOnedM(resource: Resource, settings: Settings): string {
  const payload = encodeURIComponent(JSON.stringify({
    url: resource.url,
    filename: resource.filename,
    headers: resource.headers,
  }));
  return `${settings.onedMScheme}://maxdm/import?data=${payload}`;
}

export async function downloadNow(resource: Resource): Promise<number | undefined> {
  return await browser.downloads.download({
    url: resource.url,
    filename: resource.filename,
    conflictAction: 'uniquify',
    headers: resource.headers ? Object.entries(resource.headers).map(([name, value]) => ({ name, value })) : undefined,
  });
}

export async function copyDirectUrl(resource: Resource): Promise<void> {
  await navigator.clipboard.writeText(resource.url);
}