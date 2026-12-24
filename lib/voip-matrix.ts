export const UNITS_PER_BASE_MINUTE = 10_000;
export const BASE_WHOLESALE_PER_MIN_USD = 0.08; // $0.08 * 1.25 = $0.10 retail -> 50 base min per $5.00
export const MARKUP_MULTIPLIER = 1.25;
export const GRACE_SECONDS = 5;

export type ZoneId = "ZONE_1" | "ZONE_2" | "ZONE_3" | "ZONE_4";

export interface VoipZoneDefinition {
  id: ZoneId;
  label: string;
  wholesalePerMinUSD: number;
  retailPerMinUSD: number;
  unitsPerMinute: number;
  samplePrefixes: string[];
}

export const VOIP_ZONES: Record<ZoneId, VoipZoneDefinition> = {
  ZONE_1: {
    id: "ZONE_1",
    label: "Zone 1 — Standard Global",
    wholesalePerMinUSD: 0.08,
    retailPerMinUSD: 0.1,
    unitsPerMinute: 10_000,
    samplePrefixes: ["+1", "+44", "+46", "+49"]
  },
  ZONE_2: {
    id: "ZONE_2",
    label: "Zone 2 — Extended Regional",
    wholesalePerMinUSD: 0.16,
    retailPerMinUSD: 0.2,
    unitsPerMinute: 20_000,
    samplePrefixes: ["+27", "+233", "+234"]
  },
  ZONE_3: {
    id: "ZONE_3",
    label: "Zone 3 — East Africa Core",
    wholesalePerMinUSD: 0.24,
    retailPerMinUSD: 0.3,
    unitsPerMinute: 30_000,
    samplePrefixes: ["+254", "+255", "+256"]
  },
  ZONE_4: {
    id: "ZONE_4",
    label: "Zone 4 — High-Cost Routes",
    wholesalePerMinUSD: 0.35,
    retailPerMinUSD: 0.4375,
    unitsPerMinute: 43_750,
    samplePrefixes: ["+211", "+243", "+250"]
  }
};

export const BUNDLE_PRICES_USD = [5, 10] as const;

export function resolveZone(zoneInput?: string | null): VoipZoneDefinition {
  const key = String(zoneInput || "ZONE_3").toUpperCase().trim() as ZoneId;
  return VOIP_ZONES[key] || VOIP_ZONES.ZONE_3;
}

export function resolveZoneByDialNumber(phoneNumber: string): VoipZoneDefinition {
  const clean = phoneNumber.replace(/[^\d+]/g, "");
  const ordered = Object.values(VOIP_ZONES);
  for (const zone of ordered) {
    if (zone.samplePrefixes.some((prefix) => clean.startsWith(prefix))) {
      return zone;
    }
  }
  return VOIP_ZONES.ZONE_3;
}

export function voucherUsdToUnits(voucherUSD: number): number {
  const wholesaleBudgetUSD = Math.max(0, voucherUSD) / MARKUP_MULTIPLIER;
  const baseMinutes = wholesaleBudgetUSD / BASE_WHOLESALE_PER_MIN_USD;
  return Math.floor(baseMinutes * UNITS_PER_BASE_MINUTE);
}

export function unitsToMinutes(units: number, zone: VoipZoneDefinition): number {
  return Number((Math.max(0, units) / zone.unitsPerMinute).toFixed(2));
}

export function calculateCallUnitsBurn(params: {
  answeredSeconds: number;
  zone: VoipZoneDefinition;
  graceSeconds?: number;
}) {
  const answered = Math.max(0, Math.floor(params.answeredSeconds || 0));
  const grace = Math.max(0, Math.floor(params.graceSeconds ?? GRACE_SECONDS));
  const unitsPerMin = params.zone.unitsPerMinute;
  const firstHalfUnits = Math.floor(unitsPerMin / 2);
  const secondHalfUnits = unitsPerMin - firstHalfUnits;

  if (answered < grace) {
    return {
      billedHalfBlocks: 0,
      unitsBurned: 0,
      billedMinutes: 0
    };
  }

  const fullMinutes = Math.floor((answered - 1) / 60);
  const secInMinute = answered - fullMinutes * 60;
  const normalizedTick = Math.round((secInMinute / 60) * 1000);
  const blocksInCurrentMin = normalizedTick >= 500 ? 2 : 1;

  const currentMinUnits =
    blocksInCurrentMin === 2 ? firstHalfUnits + secondHalfUnits : firstHalfUnits;
  const unitsBurned = fullMinutes * unitsPerMin + currentMinUnits;

  return {
    billedHalfBlocks: fullMinutes * 2 + blocksInCurrentMin,
    unitsBurned,
    billedMinutes: Number((unitsBurned / unitsPerMin).toFixed(2))
  };
}
