export const APP_NAME = 'MIGO';

/** Spatial reference ID for WGS 84, used by every geography column. */
export const SRID = 4326;

/**
 * How long a resident's report stays open after their last message. Messages
 * within it fill in the same report; later ones start a new one.
 */
export const OPEN_REPORT_MINUTES = 30;
