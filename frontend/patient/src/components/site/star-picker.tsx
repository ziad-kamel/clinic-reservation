'use client';

import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';

const STARS = [1, 2, 3, 4, 5];

/** A row of 1 to 5 stars to pick from (FR-P11). Shared by the visit popup and the doctor rating dialog. */
export function StarPicker({
  value,
  onChange,
  label,
}: {
  value: number | null;
  onChange: (stars: number) => void;
  label: string;
}) {
  const t = useTranslations('rating');
  return (
    <div className="flex justify-center gap-2" role="radiogroup" aria-label={label}>
      {STARS.map((count) => {
        const selected = value !== null && count <= value;
        return (
          <button
            key={count}
            type="button"
            role="radio"
            aria-checked={value === count}
            aria-label={t('starsLabel', { count })}
            onClick={() => onChange(count)}
            className="rounded p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Star
              className={
                selected ? 'size-9 fill-amber-400 text-amber-400' : 'size-9 text-muted-foreground'
              }
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}
