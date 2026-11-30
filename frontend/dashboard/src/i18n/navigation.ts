import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

// Link, router and pathname helpers that keep the current locale in the URL.
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
