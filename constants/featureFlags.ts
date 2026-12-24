// Product commerce is excluded from this release. Enable only after end-to-end validation.
export const STORE_ENABLED: boolean = false;

// Only the internal TestFlight workflow opts into local profile previews.
export const BOOKING_DEMO = process.env.EXPO_PUBLIC_BOOKING_DEMO === '1';
