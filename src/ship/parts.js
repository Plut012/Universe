// Parts, as data. `multiplies` changes a tuning.ship number for the ship that carries the part.
// None can be earned yet. These numbers are a first guess and have not been balanced in play.
export const PARTS = {
  'drive-coil': { slot: 'drive', name: 'Drive coil', multiplies: { maxJumpLy: 12 / 9, chargeDraw: 1.15 } },
  fins: { slot: 'fins', name: 'Cooling fins', multiplies: { coolingPower: 1.5 } },
  gyro: { slot: 'gyro', name: 'Gyro', multiplies: { steadying: 1.25, stabiliserDraw: 0.8 } },
};
