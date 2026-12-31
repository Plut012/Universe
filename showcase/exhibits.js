// One entry per cockpit. The id is also its link: showcase/#long-wave
import { longWave } from '../src/cockpits/long-wave.js';
import { starSight } from '../src/cockpits/star-sight.js';
import { prism } from '../src/cockpits/prism.js';
import { spaceBench } from './space-exhibit.js';
import { cabinExhibit, chartExhibit, shipExhibit } from './cabin-exhibit.js';
import { flyExhibit } from './fly-exhibit.js';
import { passExhibit } from './pass-exhibit.js';
import { powerExhibit } from './power-exhibit.js';
import { handExhibit } from './hand-exhibit.js';
import { hologramExhibit } from './hologram-exhibit.js';
import { weightExhibit } from './weight-exhibit.js';

export const exhibits = [
  { id: 'long-wave', title: 'Long Wave', make: longWave, notice: 'Notice: does turning the knob feel good with nothing else happening?' },
  { id: 'star-sight', title: 'Star Sight', make: starSight, notice: 'Notice: does lining up a star by hand feel like skill?' },
  { id: 'prism', title: 'Prism', make: prism, notice: 'Notice: does a lamp lighting as you cross a line feel like a discovery?' },
  { id: 'space', title: 'Space', make: spaceBench, notice: 'Notice: could you ever mistake Barnard’s Star for Sirius? Scrub the distance, set off a flare, jump.' },
  { id: 'cabin', title: 'The cabin', make: cabinExhibit, notice: 'Notice: is it mostly window? Glancing down, can you tell fuel, heat and hull without reading a word? Q and E look left and right.' },
  { id: 'chart', title: 'The tablet', make: chartExhibit, notice: 'Notice: is it faint enough to forget and plain enough to read? Which stars can you reach, at 5 light-years and at 16?' },
  { id: 'ship', title: 'The ship outside', make: shipExhibit, notice: 'Notice: the cabin with the painted outside behind the glass. Does the star light the cabin from where it truly is?' },
  { id: 'hand', title: 'The hand', make: handExhibit, notice: 'Notice: which habit do you stop thinking about? Hold the mouse, bring five stars into the ring, then change habit and do it again. Try Tab as well.' },
  { id: 'weight', title: 'Her weight', make: weightExhibit, notice: 'Notice: with Sound on and your eyes half shut, press The turn. Do you know that something heavy started, carried, and had to be stopped? Take one of the four away and press it again.' },
  { id: 'fly', title: 'Flying', make: flyExhibit, notice: 'Notice: is the fall long enough to choose in? Keep the nose a ring’s width off the star’s edge: does she swing round it like something heavy?' },
  { id: 'pass', title: 'The pass', make: passExhibit, notice: 'Notice: do you want to go round again? At Saturn, stay wide of the rings over the poles, or go between them and the clouds. Would you know each world without its name?' },
  { id: 'power', title: 'The star’s power', make: powerExhibit, notice: 'Notice: turn the sound on, cover the dash with a hand and drag the depth. Could you say how deep she is? Is the quiet far out a relief? Then let it hurt her. Try Jupiter and Mars after a star.' },
  { id: 'hologram', title: 'The hologram', make: hologramExhibit, notice: 'Notice: is it beautiful enough to raise for no reason? Drag the trips from the first day to fifty. Point, press, drag, wheel; twist its rim, and stretch it until it stands all round you. Which way is home?' },
];
