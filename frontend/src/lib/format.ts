const MINSK_TZ = 'Europe/Minsk';

export function formatDateTime(iso: string | null | undefined, lang: 'RU' | 'EN'): string {
  if (!iso) return '—';
  const locale = lang === 'EN' ? 'en-GB' : 'ru-RU';
  return new Intl.DateTimeFormat(locale, {
    timeZone: MINSK_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatDate(iso: string | null | undefined, lang: 'RU' | 'EN'): string {
  if (!iso) return '—';
  const locale = lang === 'EN' ? 'en-GB' : 'ru-RU';
  return new Intl.DateTimeFormat(locale, {
    timeZone: MINSK_TZ,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatPrice(price: number | null | undefined, currency: string | null | undefined, lang: 'RU' | 'EN'): string {
  if (price === null || price === undefined) return '';
  if (Number(price) === 0) {
    return lang === 'EN' ? 'Free' : 'Бесплатно';
  }
  const locale = lang === 'EN' ? 'en-US' : 'ru-RU';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: Number.isInteger(Number(price)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(price));
  return `${formatted} ${currency || 'BYN'}`;
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('375')) {
    return `+375 (${digits.slice(3, 5)}) ${digits.slice(5, 8)}-${digits.slice(8, 10)}-${digits.slice(10, 12)}`;
  }
  return phone;
}

export function toMinskInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('sv-SE', { timeZone: MINSK_TZ }).replace(' ', 'T').slice(0, 16);
}

export function fromMinskInputValue(value: string | null | undefined): string | null {
  if (!value) return null;
  return `${value}:00+03:00`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseVideoEmbed(url: string): { embedUrl: string; provider: 'YouTube' | 'Vimeo' | 'Google Drive' } | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'youtu.be') {
      const id =
        host === 'youtu.be'
          ? parsed.pathname.slice(1).split('/')[0]
          : parsed.searchParams.get('v') || parsed.pathname.split('/').filter(Boolean).pop();
      if (id) {
        return { embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`, provider: 'YouTube' };
      }
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) {
        return { embedUrl: `https://player.vimeo.com/video/${id}`, provider: 'Vimeo' };
      }
    }
    if (host === 'drive.google.com') {
      const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      if (match) {
        return { embedUrl: `https://drive.google.com/file/d/${encodeURIComponent(match[1])}/preview`, provider: 'Google Drive' };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function downloadEventIcs(event: {
  id: number;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  location: string;
}): void {
  const fmt = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const end = event.endsAt || new Date(new Date(event.startsAt).getTime() + 2 * 3600 * 1000).toISOString();
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FindSport//Belarus//RU',
    'BEGIN:VEVENT',
    `UID:event-${event.id}@findsport.by`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(event.startsAt)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(event.title)}`,
    `DESCRIPTION:${esc(event.description.slice(0, 500))}`,
    `LOCATION:${esc(event.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `findsport-event-${event.id}.ics`;
  link.click();
  URL.revokeObjectURL(link.href);
}
