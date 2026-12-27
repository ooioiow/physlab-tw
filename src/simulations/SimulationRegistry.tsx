import React from 'react';
import type { ChapterId, SimProps } from '../types/physics';
import { CircuitsSim } from './CircuitsSim';
import { DensitySim } from './DensitySim';
import { ElectromagnetismSim } from './ElectromagnetismSim';
import { ForceFrictionSim } from './ForceFrictionSim';
import { HeatSim } from './HeatSim';
import { KinematicsSim } from './KinematicsSim';
import { NewtonSim } from './NewtonSim';
import { OpticsSim } from './OpticsSim';
import { PowerHomeSim } from './PowerHomeSim';
import { PressureBuoyancySim } from './PressureBuoyancySim';
import { WavesSim } from './WavesSim';
import { WorkEnergySim } from './WorkEnergySim';

export const SIMULATION_MAP: Record<ChapterId, React.FC<SimProps>> = {
  density: DensitySim,
  waves: WavesSim,
  optics: OpticsSim,
  heat: HeatSim,
  'force-friction': ForceFrictionSim,
  'pressure-buoyancy': PressureBuoyancySim,
  kinematics: KinematicsSim,
  newton: NewtonSim,
  'work-energy': WorkEnergySim,
  circuits: CircuitsSim,
  'power-home': PowerHomeSim,
  electromagnetism: ElectromagnetismSim,
};
