export { createUtilitiesRouter, getLatestRoomReadings } from './utilities.routes.js';
export {
  buildReadingEtag,
  buildUtilityMonthlySeries,
  computeConsumption,
  roundMeterValue,
  UTILITY_UNITS,
  validatePreviousReadingLink,
  validateReadingPurpose,
} from './utilities.domain.js';
