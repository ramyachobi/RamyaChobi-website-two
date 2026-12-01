type DownloadHeaders = { authorization?: string; 'x-google-drive-token'?: string };

export async function authorizeDriveDownload(headers: DownloadHeaders, galleryId: unknown, fileIds: string[]) {
  const driveToken = String(headers['x-google-drive-token'] || '').trim();
  if (!galleryId) return { allowed: Boolean(driveToken), driveToken };
  if (typeof galleryId !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(galleryId)) return { allowed: false };

  const authorization = String(headers.authorization || '');
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!authorization.startsWith('Bearer ') || !url || !key) return { allowed: false };

  async function rows(table: string, params: Record<string,string>) {
    const response = await fetch(new URL('/rest/v1/' + table + '?' + new URLSearchParams(params), url), {
      headers: { apikey: key!, Authorization: authorization },
      cache: 'no-store',
    });
    return response.ok ? await response.json() : [];
  }

  const [gallery] = await rows('galleries', {
    id: 'eq.' + galleryId,
    select: 'allow_downloads,allow_original_downloads,watermark_enabled,status,selection_deadline',
    limit: '1',
  });
  if (!gallery?.allow_downloads || gallery.status !== 'submitted' ||
      (gallery.watermark_enabled && !gallery.allow_original_downloads)) return { allowed: false };

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Dhaka' }).format(new Date());
  if (gallery.selection_deadline && gallery.selection_deadline < today) return { allowed: false };

  const ids = [...new Set(fileIds)];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100);
    const selected = await rows('selections', {
      gallery_id: 'eq.' + galleryId,
      selected: 'eq.true',
      drive_file_id: 'in.(' + batch.join(',') + ')',
      select: 'drive_file_id',
    });
    const matched = new Set(selected.map((row: {drive_file_id: string}) => row.drive_file_id));
    if (batch.some(id => !matched.has(id))) return { allowed: false };
  }

  return { allowed: true, driveToken: driveToken || process.env.GOOGLE_DRIVE_ACCESS_TOKEN || '' };
}
