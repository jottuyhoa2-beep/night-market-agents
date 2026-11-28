import React from 'react';
import { Lozenge, Text, Inline, Box, xcss } from '@forge/react';

export const STATUS_LABEL = {
  open: 'Open',
  late: 'Late',
  kept: 'Kept',
  kept_late: 'Kept late',
  renegotiated: 'Renegotiated',
  released: 'Released',
};

const APPEARANCE = {
  open: 'inprogress',
  late: 'removed',
  kept: 'success',
  kept_late: 'moved',
  renegotiated: 'new',
  released: 'default',
};

export const StatusLozenge = ({ status }) => (
  <Lozenge appearance={APPEARANCE[status] || 'default'} isBold={status === 'late'}>
    {STATUS_LABEL[status] || status}
  </Lozenge>
);

const DAY = 86400000;
export function relative(dueAt, now = Date.now()) {
  const diff = dueAt - now;
  const abs = Math.abs(diff);
  const h = Math.round(abs / 3600000);
  const d = Math.round(abs / DAY);
  const span = h < 1 ? '<1h' : h < 36 ? `${h}h` : `${d}d`;
  return diff >= 0 ? `due in ${span}` : `${span} overdue`;
}

export function shortDate(ms) {
  return new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export const isActive = (p) => p.status === 'open' || p.status === 'late';

const tileStyle = xcss({
  padding: 'space.150',
  borderRadius: 'border.radius.200',
  backgroundColor: 'color.background.neutral',
  minWidth: '110px',
});

export const StatTile = ({ label, value, tone }) => (
  <Box xcss={tileStyle}>
    <Text size="small" color="color.text.subtle">{label}</Text>
    <Text size="large" weight="bold" color={tone || 'color.text'}>{value}</Text>
  </Box>
);

export const Row = ({ children }) => (
  <Inline space="space.100" alignBlock="center" shouldWrap>
    {children}
  </Inline>
);
