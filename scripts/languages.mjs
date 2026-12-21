// Shared by the locale compiler and the public URL allowlist. Keep the
// Worker independent of the build-only VM and translation dictionaries.
export const languages='ar es pt fr ru de it pl zh ja ko tr uk th zh-Hant'.split(' ');
export const locales=['en',...languages];
