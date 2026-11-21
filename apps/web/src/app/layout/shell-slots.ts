import type { ComponentType } from 'react';

/**
 * Extension points of the shell. Features register components here at
 * startup (e.g. the notification bell, the offline banner), so the shell does
 * not import them.
 */
export const shellSlots: {
  headerEnd: ComponentType[];
  banner: ComponentType[];
  logoUrl?: () => string | null;
  appName?: () => string | null;
} = { headerEnd: [], banner: [] };
