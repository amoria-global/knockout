import type { Box } from './camera';
import data from './spots.json';
import type { Device } from './tours';

type Spots = Record<string, Record<Device, Record<string, Record<string, number[] | null>>>>;
/** Where a button stands on its picture. The pictures and this list are made together, see docs/USER_GUIDE.md. */
export const boxOf = (scene: string, device: Device, locale: string, spot: string): Box | null => (data as unknown as Spots)[scene]?.[device]?.[locale]?.[spot] ?? null;
