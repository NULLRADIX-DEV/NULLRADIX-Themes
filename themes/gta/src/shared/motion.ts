/** True when the system asks for reduced motion; false without matchMedia (tests, old browsers) */
export function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
