// One entry per cockpit. The id is also its link: showcase/#long-wave
import { longWave } from '../src/cockpits/long-wave.js';
import { starSight } from '../src/cockpits/star-sight.js';
import { prism } from '../src/cockpits/prism.js';

export const exhibits = [
  { id: 'long-wave', title: 'Long Wave', make: longWave, notice: 'Notice: does turning the knob feel good with nothing else happening?' },
  { id: 'star-sight', title: 'Star Sight', make: starSight, notice: 'Notice: does lining up a star by hand feel like skill?' },
  { id: 'prism', title: 'Prism', make: prism, notice: 'Notice: does a lamp lighting as you cross a line feel like a discovery?' },
];
