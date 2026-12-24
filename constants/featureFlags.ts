// Studio uses separate, server-priced checkout. Legacy payment routes stay retired.
export const STORE_ENABLED: boolean = true;

// Only the internal TestFlight workflow opts into local profile previews.
export const BOOKING_DEMO = process.env.EXPO_PUBLIC_BOOKING_DEMO === '1';
