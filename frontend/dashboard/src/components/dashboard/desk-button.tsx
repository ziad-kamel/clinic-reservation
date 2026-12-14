'use client';

import type { ComponentProps } from 'react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';

// A desk button with motion (V1.1-7): it lifts on hover and springs down on press. Disabled buttons do not react.
export function DeskButton(props: ComponentProps<typeof Button>) {
  return (
    <motion.span
      className="inline-flex"
      whileHover={props.disabled ? undefined : { y: -3, scale: 1.04 }}
      whileTap={props.disabled ? undefined : { scale: 0.92 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
    >
      <Button {...props} />
    </motion.span>
  );
}
