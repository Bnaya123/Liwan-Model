import type { LiwanConfig, ParametricDerivedSpecs } from '../types/liwan';

/**
 * Pure architectural parametric rules engine grounded in Levantine stone masonry proportions
 * and Ragette (1974) / Abuarkub & Rawashdeh (2022) Liwan typologies.
 *
 * When dimensions are stretched, structural bays, arches (2 -> 3 -> 5 vaults), flanking rooms,
 * Corinthian portico columns, balcony corbels, interior dividing arches, and roof domes
 * adapt organically instead of distorting geometry.
 */
export function deriveParametricSpecs(config: LiwanConfig): ParametricDerivedSpecs {
  const liwanWidth = config.width * config.liwanWidthRatio;
  const wingWidth = (config.width - liwanWidth) / 2;
  const totalHeight = config.stories * config.floorHeight;

  // Flanking rooms per wing: auto-subdivides roughly every ~4.1m of depth when autoParametric is on
  let effectiveRoomsPerWing: 2 | 3 | 4 = config.roomsPerWing;
  if (config.autoParametric) {
    if (config.depth >= 15.6) effectiveRoomsPerWing = 4;
    else if (config.depth >= 12.2) effectiveRoomsPerWing = 3;
    else effectiveRoomsPerWing = 2;
  }

  // Front wing window bays scale with actual stone wing width (~2.15m per masonry bay)
  let leftFrontWindows: number;
  let rightFrontWindows: number;
  if (config.asymmetricWindows) {
    leftFrontWindows = Math.max(1, Math.min(3, Math.floor(wingWidth / 3.4)));
    rightFrontWindows = Math.max(2, Math.min(4, Math.floor(wingWidth / 2.0)));
  } else {
    const standardWingWins = Math.max(1, Math.min(4, Math.floor((wingWidth + 0.35) / 2.25)));
    leftFrontWindows = standardWingWins;
    rightFrontWindows = standardWingWins;
  }

  // Side wall windows follow the flanking room count (1 centered window per flanking room)
  const sideWallWindows = effectiveRoomsPerWing;

  // Central hall aperture arches adapt to Liwan span (including Ragette's 5-vault grand hall!)
  let centralArchCount = 3;
  if (config.openingStyle === 'jerusalem-door') {
    centralArchCount = 1;
  } else if (config.openingStyle === 'double-arch') {
    centralArchCount = config.autoParametric && liwanWidth >= 6.4 ? 4 : 2;
  } else {
    // triple-arch or open-portico
    if (config.autoParametric) {
      if (liwanWidth < 3.65) centralArchCount = 2;
      else if (liwanWidth >= 6.5) centralArchCount = 5; // Ragette p. 22: Five-vaulted grand central hall!
      else centralArchCount = 3;
    } else {
      centralArchCount = 3;
    }
  }

  // Portico columns along front loggia (always even for central entry clearance: 4 or 6)
  const porticoColumnCount = liwanWidth + 1.4 >= 7.4 ? 6 : 4;

  // Cantilevered balcony stone corbel brackets (~1.45m structural spacing)
  const balconyCorbelCount = Math.max(3, Math.min(8, Math.round((liwanWidth + 0.9) / 1.45)));

  // Transverse dividing stone arches inside long Liwan halls (Haifa Fig. 3 pattern)
  const innerLiwanArches = config.depth >= 15.4 ? 2 : config.depth >= 11.8 ? 1 : 0;

  // Hanging brass Liwan lanterns down the central axis
  const lanternCount = config.depth >= 14.8 ? 3 : config.depth >= 11.2 ? 2 : 1;

  // Dome rows over each flanking wing (Jerusalem vaulted roof)
  const wingDomeRows = effectiveRoomsPerWing;

  return {
    liwanWidth,
    wingWidth,
    effectiveRoomsPerWing,
    leftFrontWindows,
    rightFrontWindows,
    sideWallWindows,
    centralArchCount,
    porticoColumnCount,
    balconyCorbelCount,
    innerLiwanArches,
    lanternCount,
    wingDomeRows,
    totalHeight,
  };
}
