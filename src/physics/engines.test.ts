import { describe, expect, it } from 'vitest';
import {
  analyzeTwoBulbCircuit,
  calcAcceleration,
  calcAirSoundSpeed,
  calcBuoyancyForce,
  calcCentripetalForce,
  calcDensity,
  calcEchoDistance,
  calcElectromagnetStrength,
  calcFriction,
  calcHeatCal,
  calcHouseholdCircuit,
  calcInducedEmf,
  calcKinematicsAt,
  calcLeverEffort,
  calcLiquidPressure,
  calcMechanicalEnergy,
  calcPascalOutputForce,
  calcSpringExtension,
  calcThermalEquilibrium,
  calcThinLens,
  calcWaveSpeed,
  calcWork,
  celsiusToFahrenheit,
  getBuoyancyState,
} from './engines';

describe('Taiwan 108 Curriculum Physics Engines', () => {
  it('1. Density & buoyancy state', () => {
    expect(calcDensity(54, 20)).toBeCloseTo(2.7, 4);
    expect(calcDensity(10, 0)).toBe(0);
    expect(getBuoyancyState(0.92, 1.0)).toBe('float');
    expect(getBuoyancyState(1.25, 1.25)).toBe('suspend');
    expect(getBuoyancyState(7.9, 1.0)).toBe('sink');
    expect(getBuoyancyState(7.9, 13.6)).toBe('float'); // Iron floats in mercury!
  });

  it('2. Waves & sound', () => {
    expect(calcWaveSpeed(3, 40)).toBe(120);
    expect(calcAirSoundSpeed(15)).toBe(340);
    expect(calcEchoDistance(2, 340)).toBe(340);
  });

  it('3. Thin lens optics (convex 5 cases + concave)', () => {
    // p > 2F -> real, inverted, smaller
    const r1 = calcThinLens(30, 10, 'convex');
    expect(r1.isReal).toBe(true);
    expect(r1.isInverted).toBe(true);
    expect(r1.sizeRelation).toBe('smaller');
    expect(r1.imageDistance).toBeCloseTo(15, 2);

    // p = 2F -> real, inverted, equal
    const r2 = calcThinLens(20, 10, 'convex');
    expect(r2.isReal).toBe(true);
    expect(r2.sizeRelation).toBe('equal');
    expect(r2.imageDistance).toBeCloseTo(20, 2);

    // p = F -> no image
    const r3 = calcThinLens(10, 10, 'convex');
    expect(r3.imageDistance).toBeNull();
    expect(r3.sizeRelation).toBe('none');

    // p < F -> virtual, upright, larger
    const r4 = calcThinLens(5, 10, 'convex');
    expect(r4.isReal).toBe(false);
    expect(r4.isInverted).toBe(false);
    expect(r4.sizeRelation).toBe('larger');
    expect(r4.magnification).toBeCloseTo(2, 2);

    // Concave -> always virtual, upright, smaller
    const r5 = calcThinLens(15, 10, 'concave');
    expect(r5.isReal).toBe(false);
    expect(r5.isInverted).toBe(false);
    expect(r5.sizeRelation).toBe('smaller');
  });

  it('4. Heat & thermal equilibrium', () => {
    expect(calcHeatCal(100, 1, 10)).toBe(1000);
    expect(calcThermalEquilibrium(200, 1, 20, 100, 1, 80)).toBeCloseTo(40, 4);
    expect(celsiusToFahrenheit(0)).toBe(32);
    expect(celsiusToFahrenheit(100)).toBe(212);
  });

  it('5. Hooke law & piecewise friction', () => {
    const s = calcSpringExtension(80, 10);
    expect(s.extensionCm).toBe(8);
    expect(s.exceededLimit).toBe(false);

    // Static friction equals applied force when below max static
    const fStatic = calcFriction(30, 100, 0.5, 0.35);
    expect(fStatic.state).toBe('static');
    expect(fStatic.actualFriction).toBe(30);
    expect(fStatic.netForce).toBe(0);

    // Moving drops to kinetic friction
    const fMove = calcFriction(60, 100, 0.5, 0.35);
    expect(fMove.state).toBe('moving');
    expect(fMove.actualFriction).toBe(35);
    expect(fMove.netForce).toBe(25);
  });

  it('6. Pressure, Pascal & Archimedes buoyancy', () => {
    expect(calcLiquidPressure(20, 1.0)).toBe(20);
    expect(calcPascalOutputForce(100, 10, 100)).toBe(1000);
    expect(calcBuoyancyForce(80, 1.0)).toBe(80);
  });

  it('7. Kinematics with turnaround', () => {
    const k = calcKinematicsAt(12, -4, 6);
    expect(k.position).toBeCloseTo(0, 4);
    expect(k.velocity).toBeCloseTo(-12, 4);
    expect(k.distanceTraveled).toBeCloseTo(36, 4); // 18m out + 18m back
  });

  it('8. Newton laws & centripetal force', () => {
    expect(calcAcceleration(12, 4)).toBe(3);
    expect(calcCentripetalForce(2, 4, 2)).toBe(16);
  });

  it('9. Work, energy & lever', () => {
    expect(calcWork(50, 10, 90)).toBe(0);
    expect(calcWork(20, 5, 0)).toBe(100);
    const e = calcMechanicalEnergy(2, 5, 0, 10);
    expect(e.potential).toBe(100);
    expect(e.total).toBe(100);
    expect(calcLeverEffort(60, 2, 4)).toBe(30);
  });

  it('10 & 11. Series vs parallel circuits & household breaker', () => {
    // Series: R1=2, R2=6, V=12 -> R2 has larger power (P = I^2 R)
    const ser = analyzeTwoBulbCircuit(12, 2, 6, 'series');
    expect(ser.totalCurrent).toBeCloseTo(1.5, 4);
    expect(ser.p2).toBeGreaterThan(ser.p1);

    // Parallel: R1=2, R2=6, V=12 -> R1 has larger power (P = V^2 / R)
    const par = analyzeTwoBulbCircuit(12, 2, 6, 'parallel');
    expect(par.i1).toBe(6);
    expect(par.i2).toBe(2);
    expect(par.p1).toBeGreaterThan(par.p2);

    // Household breaker trip check
    const safeHome = calcHouseholdCircuit([1000, 500], 110, 15);
    expect(safeHome.isTripped).toBe(false);
    expect(safeHome.monthlyKwh(1, 30)).toBeCloseTo(45, 4);

    const trippedHome = calcHouseholdCircuit([1000, 1100], 110, 15);
    expect(trippedHome.isTripped).toBe(true);
  });

  it('12. Electromagnetism & Faraday induction', () => {
    expect(calcElectromagnetStrength(3, 40, true)).toBeGreaterThan(calcElectromagnetStrength(3, 40, false));
    expect(calcInducedEmf(0, 50, 1)).toBe(0); // Stationary magnet -> 0 induced current!
    expect(Math.abs(calcInducedEmf(5, 50, 1))).toBeGreaterThan(0);
  });
});
