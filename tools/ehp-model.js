// Player defenses only. Enemy armor uses a different curve and cap (Update 36).
// Keep the damage fractions unrounded so very high mitigation stays finite.
window.ehpModel = (() => {
  'use strict';
  const maxStat = 1e9;
  const maxSources = 8;
  const targets = ['both', 'health', 'shields'];
  const validStat = value => Number.isFinite(value) && value >= 0 && value <= maxStat;
  const validPercent = value => Number.isFinite(value) && value >= 0 && value < 100;

  function calculate({health, armor, shields, overguard, sources = [], redirections = []}, bypass = false) {
    if (![health, armor, shields, overguard].every(validStat) ||
        !Array.isArray(redirections) || redirections.length > maxSources ||
        !Array.isArray(sources) || sources.length > maxSources) return null;

    let healthTaken = 300 / (300 + armor);
    let shieldTaken = 0.5;
    for (const source of sources) {
      if (!source || !targets.includes(source.target) || !validPercent(source.percent)) return null;
      const remaining = (100 - source.percent) / 100;
      if (source.target !== 'shields') healthTaken *= remaining;
      if (source.target !== 'health') shieldTaken *= remaining;
    }

    // Each redirection passes on a fraction of the remaining hit. Only
    // redirection protects Overguard, before layer-specific mitigation.
    let passed = 1;
    for (const source of redirections) {
      if (!source || !validPercent(source.percent)) return null;
      passed *= (100 - source.percent) / 100;
    }
    healthTaken *= passed;
    shieldTaken *= passed;
    const guardEhp = overguard / passed;
    const shieldEhp = bypass ? 0 : shields / shieldTaken;
    const healthEhp = health / healthTaken;
    const total = healthEhp + shieldEhp + guardEhp;
    return {
      health: healthEhp, shields: shieldEhp, overguard: guardEhp, total,
      redirected: total * (1 - passed),
      healthTaken, shieldTaken, guardTaken: passed,
      armorReduction: armor / (armor + 300)
    };
  }

  return {calculate, validStat, validPercent, maxStat, maxSources, targets};
})();
