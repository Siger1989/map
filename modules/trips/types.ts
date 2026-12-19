export type TripCategory = 'flight' | 'hsr' | 'classic';

export type TripFilter = 'all' | 'flight' | 'rail';

export type TripUrgency = 'nearest' | 'soon' | 'later' | 'past';

export type TripPhase = 'upcoming' | 'active' | 'arrived';

export type TripSource = 'calendar' | 'share' | 'paste' | 'demo';

export type TripPlace = {
  name: string;
  short: string;
  code?: string;
  terminal?: string;
  coordinates: [number, number]; // [lng, lat]
};

export type TripRecord = {
  id: string;
  category: TripCategory;
  code: string;
  from: TripPlace;
  to: TripPlace;
  waypoints?: TripPlace[];
  departAt: number; // epoch ms
  arriveAt?: number; // epoch ms
  /** Optional manual calibration in minutes (positive = delayed, negative = early). */
  delayMinutes?: number;
  extra?: string;
  source: TripSource;
  visible: boolean;
  createdAt: number;
};

export type CalendarEventInput = {
  id?: string;
  title: string;
  description?: string;
  location?: string;
  startAt: number;
  endAt?: number;
};

export type TripDisplayMeta = {
  urgency: TripUrgency;
  phase: TripPhase;
  /** Curved time-estimated route progress in [0, 1]. Never represents real GPS. */
  progress: number;
  /** Raw elapsed time fraction in [0, 1]. */
  linearProgress: number;
  phaseLabel: string;
  estimatedKmDone: number;
  remainingMinutes: number;
  effectiveDepartAt: number;
  effectiveArriveAt: number;
  delayMinutes: number;
  isNearestUpcoming: boolean;
  distanceKm: number;
  durationText: string;
  countdownText: string;
  shortTimeCue: string;
  departLabel: string;
  departTimeText: string;
  arriveTimeText: string;
  timeRangeText: string;
  modeLabel: string;
  sourceLabel: string;
  color: string;
};
