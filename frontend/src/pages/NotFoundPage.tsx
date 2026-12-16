import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass, Home, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Fallback screen rendered when navigating to an unknown route. */
export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24 text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <SearchX className="h-8 w-8" aria-hidden="true" />
      </div>
      <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">404</p>
      <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
        {t('notFound.title')}
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-slate-500">{t('notFound.subtitle')}</p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link to="/">
            <Home className="h-4 w-4" />
            {t('nav.home')}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/catalog">
            <Compass className="h-4 w-4 text-emerald-600" />
            {t('nav.catalog')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
