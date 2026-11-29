const DAYS_PER_SEASON = 5;
const SEASONS = Object.freeze([
  { id: 'spring', label: 'Primavera', temperatureOffset: 0, humidityOffset: 0 },
  { id: 'summer', label: 'Verano', temperatureOffset: 6, humidityOffset: -0.12 },
  { id: 'autumn', label: 'Otoño', temperatureOffset: -4, humidityOffset: 0.06 },
  { id: 'winter', label: 'Invierno', temperatureOffset: -12, humidityOffset: 0.04 },
].map(season => Object.freeze(season)));

function crop(id, { seasons, temperature, ...definition }) {
  return Object.freeze({ id, ...definition, seasons: Object.freeze(seasons), temperature: Object.freeze(temperature) });
}

export const CROPS = Object.freeze({
  grain: crop('grain', {
    label: 'Cereal', seed: 'seeds', item: 'grain', harvest: 3, returnedSeeds: 1,
    seasons: ['spring', 'summer', 'autumn'], temperature: { min: 5, idealMin: 14, idealMax: 25, max: 33 },
    growthRate: 0.009, humidityBonus: 0.004, waterBonus: 0.013,
    preferredHumidity: 0.25, irrigationThreshold: 0.18, waterDuration: 105,
  }),
  turnip: crop('turnip', {
    label: 'Nabo', seed: 'turnip_seed', item: 'turnip', harvest: 2, returnedSeeds: 1,
    seasons: ['spring', 'autumn'], temperature: { min: 3, idealMin: 9, idealMax: 20, max: 26 },
    growthRate: 0.0105, humidityBonus: 0.004, waterBonus: 0.009,
    preferredHumidity: 0.35, irrigationThreshold: 0.14, waterDuration: 135,
  }),
  bean: crop('bean', {
    label: 'Frijol', seed: 'bean_seed', item: 'beans', harvest: 4, returnedSeeds: 2,
    seasons: ['spring', 'summer'], temperature: { min: 15, idealMin: 19, idealMax: 29, max: 35 },
    growthRate: 0.0075, humidityBonus: 0.005, waterBonus: 0.017,
    preferredHumidity: 0.60, irrigationThreshold: 0.40, waterDuration: 78,
  }),
});

const finiteOr = (value, fallback) => Number.isFinite(value) ? value : fallback;
const fraction = (value, fallback = 0) => Math.max(0, Math.min(1, finiteOr(value, fallback)));
const cropOf = farm => Object.hasOwn(CROPS, farm?.crop) ? CROPS[farm.crop] : CROPS.grain;

export function seasonAt(day) {
  const daysElapsed = Math.max(0, Math.floor(finiteOr(day, 1)) - 1);
  return SEASONS[Math.floor(daysElapsed / DAYS_PER_SEASON) % SEASONS.length];
}

function limitationOf(crop, season, temperature) {
  if (!crop.seasons.includes(season.id)) return 'Fuera de temporada';
  if (temperature < crop.temperature.min) return 'Temperatura demasiado baja';
  if (temperature > crop.temperature.max) return 'Temperatura demasiado alta';
  return null;
}

export function cropStatus(farm, column, day) {
  const crop = cropOf(farm);
  const season = seasonAt(day);
  const temperature = finiteOr(column?.temperature, 18) + season.temperatureOffset;
  const humidity = fraction(finiteOr(column?.humidity, 0.5) + season.humidityOffset);
  const planted = Boolean(farm?.planted);
  const watered = fraction(farm?.watered);
  const growth = fraction(farm?.growth);
  const ready = planted && growth >= 1;
  const reason = ready ? null : limitationOf(crop, season, temperature);
  return {
    crop, season, temperature, humidity, planted, watered, growth, reason, ready,
    canSow: !planted && !reason,
    needsWater: planted && !ready && !reason && watered < crop.irrigationThreshold,
  };
}

function temperatureFactor(temperature, { min, idealMin, idealMax, max }) {
  if (temperature < idealMin) return 0.45 + 0.55 * (temperature - min) / (idealMin - min);
  if (temperature > idealMax) return 0.45 + 0.55 * (max - temperature) / (max - idealMax);
  return 1;
}

export function growCrop(farm, column, day, dt) {
  const status = cropStatus(farm, column, day);
  if (!status.planted || !Number.isFinite(dt) || dt <= 0) return status;
  const { crop, temperature, humidity, watered, growth, reason, ready } = status;
  farm.watered = Math.max(0, watered - dt / crop.waterDuration);
  farm.growth = growth;
  if (!ready && !reason) {
    const naturalMoisture = Math.min(1, humidity / crop.preferredHumidity);
    const dryRate = (crop.growthRate + humidity * crop.humidityBonus) * naturalMoisture;
    // Water drains linearly, so use its area over time until the plot runs dry.
    const wateredTime = Math.min(dt, watered * crop.waterDuration);
    const waterIntegral = (watered + farm.watered) / 2 * wateredTime;
    const development = temperatureFactor(temperature, crop.temperature) * (dryRate * dt + crop.waterBonus * waterIntegral);
    const nextGrowth = growth + development;
    farm.growth = nextGrowth >= 1 - 1e-12 ? 1 : nextGrowth;
  }
  return cropStatus(farm, column, day);
}

export function cropYield(farm) {
  const { item, seed, harvest, returnedSeeds } = cropOf(farm);
  return { [item]: harvest, [seed]: returnedSeeds };
}
