import { z } from 'zod';
import { zName } from '../core/zod.js';

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const zColor = () =>
  z
    .string()
    .regex(HEX_COLOR, 'Use uma cor no formato #RRGGBB.')
    .transform((v) => v.toLowerCase());

export const updateBrandingSchema = z.object({
  appName: zName().max(40, 'Use até 40 caracteres.'),
  primaryColor: zColor(),
  secondaryColor: zColor(),
  logoKey: z.string().nullish(),
  faviconKey: z.string().nullish(),
  pwaIconKey: z.string().nullish(),
});
