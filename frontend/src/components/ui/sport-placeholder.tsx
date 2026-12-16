import { Activity, Award, Bike, Building2, Dumbbell, Flame, Footprints, Trophy, UserCheck, Waves } from 'lucide-react';
import { cn } from '@/lib/utils';

const PALETTES = [
  'from-slate-900 via-slate-800 to-emerald-950 text-emerald-300',
  'from-emerald-900 via-teal-900 to-slate-900 text-teal-200',
  'from-sky-950 via-slate-900 to-emerald-950 text-sky-200',
  'from-slate-900 via-zinc-800 to-teal-950 text-emerald-200',
];

function pickIcon(sportName?: string, objectType?: string) {
  if (objectType === 'ORGANIZATION') return Building2;
  if (objectType === 'TRAINER') return UserCheck;
  const s = (sportName || '').toLowerCase();
  if (s.includes('бег') || s.includes('run') || s.includes('атлет')) return Footprints;
  if (s.includes('плав') || s.includes('swim')) return Waves;
  if (s.includes('вело') || s.includes('cycl')) return Bike;
  if (s.includes('фит') || s.includes('fit') || s.includes('йог') || s.includes('yog')) return Dumbbell;
  if (s.includes('едино') || s.includes('martial') || s.includes('хок')) return Flame;
  if (s.includes('фут') || s.includes('баск') || s.includes('вол') || s.includes('тен')) return Trophy;
  if (s.includes('лыж') || s.includes('ski')) return Award;
  return Activity;
}

export function SportCover({
  imageUrl,
  title,
  sportName,
  objectType,
  seed = 0,
  className,
}: {
  imageUrl?: string | null;
  title: string;
  sportName?: string;
  objectType?: string;
  seed?: number;
  className?: string;
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={title}
        loading="lazy"
        className={cn('h-full w-full object-cover', className)}
      />
    );
  }
  const Icon = pickIcon(sportName, objectType);
  const palette = PALETTES[Math.abs(seed) % PALETTES.length];
  return (
    <div
      className={cn(
        'relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br p-4',
        palette,
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/5"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-10 -left-8 h-36 w-36 rounded-full bg-emerald-400/10"
        aria-hidden="true"
      />
      <Icon className="h-9 w-9 opacity-90" strokeWidth={1.75} aria-hidden="true" />
      {sportName && (
        <span className="mt-2 max-w-full truncate text-[11px] font-semibold uppercase tracking-widest text-white/75">
          {sportName}
        </span>
      )}
    </div>
  );
}
