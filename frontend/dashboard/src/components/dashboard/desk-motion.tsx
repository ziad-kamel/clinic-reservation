'use client';

import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { TableRow } from '@/components/ui/table';

// Motion versions of the desk's buttons and rows (V1.1-7). motion respects reduced motion through MotionConfig.
// A button lifts on hover and presses in on click. Disabled buttons do not react.
export const DeskButton = motion.create(Button);

// A row that fades in as it appears, and flashes green once when its action finishes.
export const DeskRow = motion.create(TableRow);
