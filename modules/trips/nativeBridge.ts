import type { CalendarEventInput } from './types';

type NativeTripLinkageBridge = {
  isAvailable?: () => boolean;
  hasCalendarPermission?: () => boolean;
  requestCalendarPermission?: () => boolean;
  readUpcomingCalendarEvents?: (daysAhead: number) => string;
  takePendingIncomingText?: () => string;
};

declare global {
  interface Window {
    ShantuTripLinkage?: NativeTripLinkageBridge;
  }
}

export const TRIP_INCOMING_EVENT = 'shantu:trip-incoming';
export const TRIP_CALENDAR_PERMISSION_EVENT = 'shantu:trip-calendar-permission';

function getBridge(): NativeTripLinkageBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = window.ShantuTripLinkage;
  if (!bridge) return null;
  if (typeof bridge.isAvailable === 'function') {
    try {
      if (!bridge.isAvailable()) return null;
    } catch {
      return null;
    }
  }
  return bridge;
}

export function hasNativeTripBridge(): boolean {
  return getBridge() !== null;
}

export function hasNativeCalendarPermission(): boolean {
  const bridge = getBridge();
  if (!bridge?.hasCalendarPermission) return false;
  try {
    return Boolean(bridge.hasCalendarPermission());
  } catch {
    return false;
  }
}

export function requestNativeCalendarPermission(): boolean {
  const bridge = getBridge();
  if (!bridge?.requestCalendarPermission) return false;
  try {
    return Boolean(bridge.requestCalendarPermission());
  } catch {
    return false;
  }
}

export function readNativeUpcomingCalendarEvents(daysAhead = 60): CalendarEventInput[] {
  const bridge = getBridge();
  if (!bridge?.readUpcomingCalendarEvents) return [];
  try {
    const raw = bridge.readUpcomingCalendarEvents(daysAhead);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CalendarEventInput =>
        item &&
        typeof item === 'object' &&
        typeof item.title === 'string' &&
        typeof item.startAt === 'number' &&
        Number.isFinite(item.startAt),
    );
  } catch {
    return [];
  }
}

export function takePendingNativeTripText(): string | null {
  const bridge = getBridge();
  if (!bridge?.takePendingIncomingText) return null;
  try {
    const text = bridge.takePendingIncomingText();
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}
