import { getTranslations } from 'next-intl/server';

export async function SiteFooter() {
  const t = await getTranslations('footer');

  return (
    <footer className="mt-auto border-t bg-muted/40">
      <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-6 text-sm text-muted-foreground">
        <p>{t('tagline')}</p>
        <p>
          © {new Date().getFullYear()} {t('rights')}
        </p>
      </div>
    </footer>
  );
}
