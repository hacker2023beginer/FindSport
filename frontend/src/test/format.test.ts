import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatPhone,
  formatPrice,
  fromMinskInputValue,
  parseVideoEmbed,
  toMinskInputValue,
} from '@/lib/format';

describe('format helpers', () => {
  it('formats prices in RU and EN including free events', () => {
    expect(formatPrice(0, 'BYN', 'RU')).toBe('Бесплатно');
    expect(formatPrice(0, 'BYN', 'EN')).toBe('Free');
    expect(formatPrice(25, 'BYN', 'EN')).toBe('25 BYN');
    expect(formatPrice(25.5, 'BYN', 'EN')).toBe('25.50 BYN');
  });

  it('formats Belarus phone numbers cleanly', () => {
    expect(formatPhone('+375291234567')).toBe('+375 (29) 123-45-67');
    expect(formatPhone('12345')).toBe('12345');
  });

  it('converts Minsk input values round-trip', () => {
    const iso = fromMinskInputValue('2026-07-15T14:30');
    expect(iso).toBe('2026-07-15T14:30:00+03:00');
    expect(toMinskInputValue(iso)).toBe('2026-07-15T14:30');
  });

  it('parses YouTube, Vimeo and Google Drive video embeds safely', () => {
    expect(parseVideoEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ')?.embedUrl).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(parseVideoEmbed('https://youtu.be/abc123')?.provider).toBe('YouTube');
    expect(parseVideoEmbed('https://vimeo.com/123456789')?.embedUrl).toBe(
      'https://player.vimeo.com/video/123456789',
    );
    expect(parseVideoEmbed('https://drive.google.com/file/d/FILE_ID/view')?.embedUrl).toBe(
      'https://drive.google.com/file/d/FILE_ID/preview',
    );
    expect(parseVideoEmbed('https://evil.example.com/video')).toBeNull();
  });

  it('formats byte sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});
