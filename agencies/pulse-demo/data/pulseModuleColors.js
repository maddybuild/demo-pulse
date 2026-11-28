// Synthetic fixture agency: neutral module colors (a plain blue-gray family) so the PULSE cards render.
// Every module needs all five tones; a real agency derives its own set from its own assets.
const family = (fillLight, fillDark, textLight, border, accent) => ({ fillLight, fillDark, textLight, border, accent })
export const PULSE_MODULES = ['protocols', 'updates', 'logistics', 'support', 'education'].map((id) => ({
  id,
  ...family('#E3E7EE', '#2E3A52', '#1F2937', '#4B5A78', '#B6C4DD'),
}))
