/**
 * Core pure-function Taiwan 108 Curriculum Junior High Physics engines.
 * Every formula here follows Taiwan CAP (國中教育會考) conventions & units.
 */

// 1. Density (測量與密度): D = M / V
export function calcDensity(massG: number, volumeCm3: number): number {
  if (volumeCm3 <= 0) return 0;
  return massG / volumeCm3;
}

export function getBuoyancyState(objectDensity: number, liquidDensity: number): 'float' | 'suspend' | 'sink' {
  const eps = 0.03;
  if (Math.abs(objectDensity - liquidDensity) <= eps) return 'suspend';
  return objectDensity < liquidDensity ? 'float' : 'sink';
}

// 2. Waves & Sound (波動與聲音): v = f * lambda, v_air = 331 + 0.6 * T
export function calcWaveSpeed(frequencyHz: number, wavelengthM: number): number {
  return frequencyHz * wavelengthM;
}

export function calcAirSoundSpeed(tempC: number): number {
  return 331 + 0.6 * tempC;
}

export function calcEchoDistance(roundTripTimeSec: number, speedMs: number): number {
  return (speedMs * roundTripTimeSec) / 2;
}

// 3. Optics Thin Lens (光學與透鏡成像): 1/p + 1/q = 1/f
export interface LensResult {
  imageDistance: number | null; // null when parallel rays (no image at p = f for convex)
  magnification: number | null;
  isReal: boolean;
  isInverted: boolean;
  sizeRelation: 'smaller' | 'equal' | 'larger' | 'none';
  description: string;
}

export function calcThinLens(objectDist: number, focalLength: number, lensType: 'convex' | 'concave'): LensResult {
  const f = lensType === 'convex' ? Math.abs(focalLength) : -Math.abs(focalLength);
  const p = Math.max(0.5, objectDist);

  if (lensType === 'convex' && Math.abs(p - f) < 0.35) {
    return {
      imageDistance: null,
      magnification: null,
      isReal: false,
      isInverted: false,
      sizeRelation: 'none',
      description: '物體在焦點上（p = F）：折射光平行，不成像',
    };
  }

  const q = (p * f) / (p - f);
  const m = -q / p;
  const absM = Math.abs(m);
  const isReal = q > 0;
  const isInverted = m < 0;
  let sizeRelation: LensResult['sizeRelation'] = 'equal';
  if (Math.abs(absM - 1) < 0.06) {
    sizeRelation = 'equal';
  } else if (absM > 1) {
    sizeRelation = 'larger';
  } else {
    sizeRelation = 'smaller';
  }

  const invLabel = isInverted ? '倒立' : '正立';
  const sizeLabel = sizeRelation === 'larger' ? '放大' : sizeRelation === 'smaller' ? '縮小' : '等大';
  const typeLabel = isReal ? '實像' : '虛像';

  return {
    imageDistance: q,
    magnification: m,
    isReal,
    isInverted,
    sizeRelation,
    description: `${invLabel}${sizeLabel}${typeLabel}`,
  };
}

// 4. Heat & Temperature (溫度與熱): H = m * s * dT, thermal equilibrium
export function calcHeatCal(massG: number, specificHeat: number, deltaT: number): number {
  return massG * specificHeat * deltaT;
}

export function calcThermalEquilibrium(
  m1: number,
  s1: number,
  t1: number,
  m2: number,
  s2: number,
  t2: number
): number {
  const denom = m1 * s1 + m2 * s2;
  if (denom <= 0) return (t1 + t2) / 2;
  return (m1 * s1 * t1 + m2 * s2 * t2) / denom;
}

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

// 5. Force & Friction (力與摩擦力): Hooke's law F = k * dx; piecewise static/kinetic friction
export function calcSpringExtension(forceGw: number, springK: number, elasticLimitGw = 120): {
  extensionCm: number;
  exceededLimit: boolean;
} {
  const exceededLimit = forceGw > elasticLimitGw;
  if (!exceededLimit) {
    return { extensionCm: forceGw / springK, exceededLimit: false };
  }
  const baseExt = elasticLimitGw / springK;
  const extra = ((forceGw - elasticLimitGw) / springK) * 1.8;
  return { extensionCm: baseExt + extra, exceededLimit: true };
}

export interface FrictionResult {
  normalForce: number;
  maxStaticFriction: number;
  kineticFriction: number;
  actualFriction: number;
  netForce: number;
  state: 'static' | 'imminent' | 'moving';
}

export function calcFriction(
  appliedForce: number,
  normalForce: number,
  muStatic: number,
  muKinetic: number
): FrictionResult {
  const maxStatic = normalForce * muStatic;
  const kinetic = normalForce * muKinetic;

  if (appliedForce < maxStatic - 0.01) {
    return {
      normalForce,
      maxStaticFriction: maxStatic,
      kineticFriction: kinetic,
      actualFriction: appliedForce,
      netForce: 0,
      state: 'static',
    };
  }
  if (Math.abs(appliedForce - maxStatic) <= 0.05) {
    return {
      normalForce,
      maxStaticFriction: maxStatic,
      kineticFriction: kinetic,
      actualFriction: maxStatic,
      netForce: 0,
      state: 'imminent',
    };
  }
  return {
    normalForce,
    maxStaticFriction: maxStatic,
    kineticFriction: kinetic,
    actualFriction: kinetic,
    netForce: Math.max(0, appliedForce - kinetic),
    state: 'moving',
  };
}

// 6. Pressure & Buoyancy (壓力與浮力): P = h*d, Pascal F2 = F1 * (A2/A1), B = V_sub * D_liq
export function calcLiquidPressure(depthCm: number, liquidDensity: number): number {
  return depthCm * liquidDensity; // gw/cm^2
}

export function calcPascalOutputForce(inputForce: number, area1: number, area2: number): number {
  if (area1 <= 0) return 0;
  return inputForce * (area2 / area1);
}

export function calcBuoyancyForce(submergedVolumeCm3: number, liquidDensity: number): number {
  return Math.max(0, submergedVolumeCm3) * Math.max(0, liquidDensity); // gw
}

// 7. Kinematics (直線運動): v = v0 + a*t, x = v0*t + 0.5*a*t^2
export function calcKinematicsAt(v0: number, a: number, t: number): {
  position: number;
  velocity: number;
  distanceTraveled: number;
} {
  const velocity = v0 + a * t;
  const position = v0 * t + 0.5 * a * t * t;

  // Check if turning point occurs inside [0, t]
  let distanceTraveled = Math.abs(position);
  if (a !== 0) {
    const tTurn = -v0 / a;
    if (tTurn > 0 && tTurn < t) {
      const xTurn = v0 * tTurn + 0.5 * a * tTurn * tTurn;
      distanceTraveled = Math.abs(xTurn) + Math.abs(position - xTurn);
    }
  }
  return { position, velocity, distanceTraveled };
}

// 8. Newton's Laws (牛頓三大運動定律): a = F_net / m, Fc = m*v^2/r
export function calcAcceleration(netForceN: number, massKg: number): number {
  if (massKg <= 0) return 0;
  return netForceN / massKg;
}

export function calcCentripetalForce(massKg: number, speedMs: number, radiusM: number): number {
  if (radiusM <= 0) return 0;
  return (massKg * speedMs * speedMs) / radiusM;
}

// 9. Work, Energy & Simple Machines (功、能與簡單機械)
export function calcWork(forceN: number, displacementM: number, angleDeg: number): number {
  const rad = (angleDeg * Math.PI) / 180;
  const val = forceN * displacementM * Math.cos(rad);
  return Math.abs(val) < 1e-9 ? 0 : val;
}

export function calcMechanicalEnergy(massKg: number, heightM: number, speedMs: number, g = 9.8): {
  potential: number;
  kinetic: number;
  total: number;
} {
  const potential = massKg * g * Math.max(0, heightM);
  const kinetic = 0.5 * massKg * speedMs * speedMs;
  return { potential, kinetic, total: potential + kinetic };
}

export function calcLeverEffort(loadN: number, loadArm: number, effortArm: number): number {
  if (effortArm <= 0) return Infinity;
  return (loadN * loadArm) / effortArm;
}

// 10 & 11. Circuits & Electrical Power (基本電路與電功率)
export interface CircuitAnalysis {
  totalResistance: number;
  totalCurrent: number;
  i1: number;
  i2: number;
  v1: number;
  v2: number;
  p1: number;
  p2: number;
  totalPower: number;
}

export function analyzeTwoBulbCircuit(
  voltageV: number,
  r1: number,
  r2: number,
  topology: 'series' | 'parallel',
  bulb1Connected = true,
  bulb2Connected = true
): CircuitAnalysis {
  if (topology === 'series') {
    if (!bulb1Connected || !bulb2Connected) {
      return { totalResistance: Infinity, totalCurrent: 0, i1: 0, i2: 0, v1: 0, v2: 0, p1: 0, p2: 0, totalPower: 0 };
    }
    const rTot = r1 + r2;
    const iTot = rTot > 0 ? voltageV / rTot : 0;
    const v1 = iTot * r1;
    const v2 = iTot * r2;
    const p1 = iTot * v1;
    const p2 = iTot * v2;
    return {
      totalResistance: rTot,
      totalCurrent: iTot,
      i1: iTot,
      i2: iTot,
      v1,
      v2,
      p1,
      p2,
      totalPower: p1 + p2,
    };
  }

  // Parallel topology
  const i1 = bulb1Connected && r1 > 0 ? voltageV / r1 : 0;
  const i2 = bulb2Connected && r2 > 0 ? voltageV / r2 : 0;
  const iTot = i1 + i2;
  const rTot = iTot > 0 ? voltageV / iTot : Infinity;
  const v1 = bulb1Connected ? voltageV : 0;
  const v2 = bulb2Connected ? voltageV : 0;
  const p1 = i1 * v1;
  const p2 = i2 * v2;
  return {
    totalResistance: rTot,
    totalCurrent: iTot,
    i1,
    i2,
    v1,
    v2,
    p1,
    p2,
    totalPower: p1 + p2,
  };
}

export function calcHouseholdCircuit(
  appliancesWatts: number[],
  voltageV = 110,
  breakerLimitA = 15
): {
  totalWatts: number;
  totalCurrentA: number;
  isTripped: boolean;
  monthlyKwh: (hoursPerDay: number, days?: number) => number;
} {
  const totalWatts = appliancesWatts.reduce((sum, w) => sum + w, 0);
  const totalCurrentA = totalWatts / voltageV;
  const isTripped = totalCurrentA > breakerLimitA;
  return {
    totalWatts,
    totalCurrentA,
    isTripped,
    monthlyKwh: (hoursPerDay: number, days = 30) => (totalWatts / 1000) * hoursPerDay * days,
  };
}

// 12. Electromagnetism (電流磁效應與電磁感應)
export function calcElectromagnetStrength(currentA: number, coilTurns: number, hasIronCore: boolean): number {
  const coreMultiplier = hasIronCore ? 3.2 : 1.0;
  return currentA * coilTurns * coreMultiplier;
}

export function calcInducedEmf(magnetSpeed: number, coilTurns: number, magnetPolarity: 1 | -1): number {
  // Faraday's law proportional model: emf ~ -N * dPhi/dt
  if (magnetSpeed === 0) return 0;
  return -magnetPolarity * coilTurns * magnetSpeed * 0.08;
}
