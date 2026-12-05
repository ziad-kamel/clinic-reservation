'use client';

import * as React from 'react';
import { ResponsiveContainer, Tooltip } from 'recharts';

import { cn } from '@/lib/utils';

// shadcn/ui chart, written by hand in the shadcn style (the registry was not reachable). Wraps recharts.
// Series colours come from the config and are exposed as --color-<key> CSS variables for the chart marks.
export type ChartConfig = Record<string, { label: string; color: string }>;

function ChartContainer({
  config,
  className,
  children,
}: {
  config: ChartConfig;
  className?: string;
  children: React.ReactElement;
}) {
  const style = Object.fromEntries(
    Object.entries(config).map(([key, item]) => [`--color-${key}`, item.color]),
  ) as React.CSSProperties;
  return (
    // Charts stay left to right in both locales: the axes and bars read the same way in Arabic.
    <div data-slot="chart" dir="ltr" className={cn('h-64 w-full text-xs', className)} style={style}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

type TooltipItem = {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
};

function ChartTooltipContent({
  active,
  payload,
  label,
  config,
  valueFormatter,
  details,
}: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string | number;
  config: ChartConfig;
  valueFormatter?: (value: number) => string;
  // Optional extra line under the values, built from the hovered row's data.
  details?: (row: Record<string, unknown>) => React.ReactNode;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="grid min-w-32 gap-1.5 rounded-xl border bg-card px-3 py-2 text-xs shadow-xl shadow-navy/10">
      {label !== undefined && label !== '' ? <p className="font-medium">{label}</p> : null}
      {payload.map((item) => {
        const key = String(item.dataKey ?? item.name);
        const entry = config[key];
        const value =
          typeof item.value === 'number' && valueFormatter
            ? valueFormatter(item.value)
            : item.value;
        return (
          <div key={key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              {entry?.label ?? item.name}
            </span>
            <span className="font-medium tabular-nums">{value}</span>
          </div>
        );
      })}
      {details && payload[0]?.payload ? (
        <div className="border-t pt-1.5 text-muted-foreground">{details(payload[0].payload)}</div>
      ) : null}
    </div>
  );
}

// Tooltip wired to the chart config: pass the config and an optional value formatter (for money or counts).
function ChartTooltip(props: React.ComponentProps<typeof Tooltip>) {
  return <Tooltip {...props} />;
}

export { ChartContainer, ChartTooltip, ChartTooltipContent };
