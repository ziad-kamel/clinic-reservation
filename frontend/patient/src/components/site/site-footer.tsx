import { getLocale, getTranslations } from 'next-intl/server';
import { getClinicContact } from '@/lib/clinic-contact';

export async function SiteFooter() {
  const t = await getTranslations('footer');
  const c = await getTranslations('contact');
  const contact = getClinicContact(await getLocale());
  const hasContact = Boolean(contact.whatsappUrl || contact.facebookUrl || contact.telUrl);
  const linkClass = 'text-primary underline-offset-4 hover:underline';

  return (
    <footer className="mt-auto border-t bg-muted/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-muted-foreground">
        {hasContact && (
          <div className="mb-2 flex flex-col gap-1">
            <p className="font-semibold text-foreground">{c('heading')}</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {contact.whatsappUrl && (
                <li>
                  <a href={contact.whatsappUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    {c('whatsapp')}
                  </a>
                </li>
              )}
              {contact.facebookUrl && (
                <li>
                  <a href={contact.facebookUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    {c('facebook')}
                  </a>
                </li>
              )}
              {contact.telUrl && contact.phone && (
                <li>
                  <a href={contact.telUrl} className={linkClass} dir="ltr">
                    {c('phone')}: {contact.phone}
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
        <p>{t('tagline')}</p>
        <p>
          © {new Date().getFullYear()} {t('rights')}
        </p>
      </div>
    </footer>
  );
}
