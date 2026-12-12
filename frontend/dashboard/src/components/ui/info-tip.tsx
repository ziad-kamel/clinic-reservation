'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

const GAP = 8;

/**
 * A small (i) button that explains how a figure is worked out.
 * Computers: the text shows on hover and on keyboard focus, and a click keeps it open until a second click.
 * Phones and tablets: a tap opens the text, and a tap on the button again, a tap anywhere else, or a scroll closes it.
 * The text is drawn in a layer above the page (a portal), so a table cell or a scroll box never cuts it off.
 */
export function InfoTip({
  text,
  placement = 'top',
  className,
}: {
  text: string;
  /** Above the (i) button, or below it. */
  placement?: 'top' | 'bottom';
  className?: string;
}) {
  const t = useTranslations('tips');
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const lastPointer = useRef<string>('mouse');
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Places the text next to the button once it is drawn, and keeps it inside the screen edges.
  useLayoutEffect(() => {
    const anchor = buttonRef.current?.getBoundingClientRect();
    const tip = tipRef.current;
    if (!open || !anchor || !tip) {
      setPos(null);
      return;
    }
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const screen = document.documentElement.clientWidth;
    const center = anchor.left + anchor.width / 2;
    const left = Math.min(Math.max(center - width / 2, GAP), screen - GAP - width);
    const top = placement === 'top' ? anchor.top - GAP - height : anchor.bottom + GAP;
    setPos({ top, left });
  }, [open, placement]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideTap(event: PointerEvent) {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !tipRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    function close() {
      setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsideTap);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideTap);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span className={cn('inline-flex align-middle', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('button')}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onPointerDown={(event) => {
          lastPointer.current = event.pointerType;
        }}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setOpen(false);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={() => {
          // A mouse click keeps the text open (hover already opened it). A tap toggles it.
          if (lastPointer.current === 'mouse') setOpen(true);
          else setOpen((value) => !value);
        }}
        className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-navy focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        <Info className="size-4" aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <span
              ref={tipRef}
              id={id}
              role="tooltip"
              style={
                pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }
              }
              className="pointer-events-none fixed z-50 w-max max-w-[min(18rem,calc(100vw-1rem))] rounded-lg bg-navy px-3 py-2 text-start text-xs/5 font-normal whitespace-normal text-white shadow-lg"
            >
              {text}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
