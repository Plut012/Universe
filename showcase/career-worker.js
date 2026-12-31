// Flies the scripted pilot's trips off to one side, so that nothing on the page waits for them. Asked with { named, seed, day, trips }, it answers
// after every trip with { trip, kept }. It says { ready: true } first: what it imports takes a moment to load, and a message sent before then would be lost.
import { career } from './career.js';

onmessage = ({ data: { named, seed, day, trips } }) => {
  const fly = career(named, { seed, day });
  for (let trip = 1; trip <= trips; trip++) postMessage({ trip, kept: fly(), said: fly.said });
};
postMessage({ ready: true });
