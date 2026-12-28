// What the Long Wave dial can receive. Numbers come from the catalogue; only the words live here.
export const BANDS = [
  { name: 'near', from: 4, to: 28, stations: {
    'Alpha Centauri': 'Two suns circling each other, with a faint third star keeping its distance.',
    "Barnard's Star": 'It crosses our sky faster than any other star: a Moon’s width in about 180 years.',
    'Wolf 359': 'One of our nearest neighbours, and far too faint to see without a telescope.',
    'Lalande 21185': 'The brightest red dwarf in the northern sky, and still too faint for the eye.',
    Sirius: 'The brightest star in the night sky. A white dwarf the size of Earth circles it.',
    'Epsilon Eridani': 'A young star, still ringed by dust left over from making planets.',
    Procyon: 'It rises a little before Sirius. The name is Greek for “before the dog”.',
    Altair: 'It turns once in about nine hours, so fast that it bulges at the middle.',
    Achird: 'A sun much like ours, with a smaller orange star for company.',
    Vega: 'Our north star around 12,000 BC. The slow wobble of the Earth will bring it back.',
  } },
  { name: 'middle', from: 30, to: 150, stations: {
    Pollux: 'The nearest giant star. It has already used up the hydrogen in its core.',
    Arcturus: 'Only passing through. It is almost as near to us now as it will ever get.',
    Capella: 'It looks like one star. It is two yellow giants, circling every 104 days.',
    Castor: 'One point of light to the eye. Six stars in truth, paired off in twos.',
    Aldebaran: 'It seems to belong to the Hyades cluster, but is less than half as far away.',
    Regulus: 'It spins so fast that it is squashed. A little faster and it would fly apart.',
    Algol: 'Every three days or so a dimmer star slides in front, and it fades for some hours.',
    Alkaid: 'The tip of the Plough’s handle. Most of the Plough travels together; it does not.',
    Dubhe: 'With Merak it makes the pair that points the way to the north star.',
    Achernar: 'The end of the river Eridanus. It never rises anywhere in Europe.',
  } },
  { name: 'far', from: 200, to: 2000, stations: {
    Spica: 'Two hot stars, so close together that they pull each other out of round.',
    Canopus: 'The second brightest star in the night sky. Spacecraft have steered by it.',
    Alcyone: 'The brightest of the Pleiades, a family of stars that were born together.',
    Polaris: 'It stands almost exactly over the North Pole, so it hardly moves all night.',
    Betelgeuse: 'Put it where the Sun is, and it would swallow the Earth and Mars.',
    Antares: 'The name means “rival of Mars”. Look at the colour and you can see why.',
    Alnitak: 'The left-hand star of Orion’s belt. The Horsehead Nebula lies just beside it.',
    Rigel: 'Orion’s foot. It pours out more light than a hundred thousand suns.',
    Deneb: 'So far off that its distance is still uncertain by hundreds of light-years.',
    Wezen: 'It looks like a neighbour of Sirius. It is nearly 190 times as far away.',
    Alnilam: 'The middle star of Orion’s belt, and much the farthest of the three.',
  } },
];

/** Where a distance falls along a band's log scale, 0..1, and back. */
export const alongBand = (band, ly) => Math.log(ly / band.from) / Math.log(band.to / band.from);
export const distanceAt = (band, t) => band.from * (band.to / band.from) ** t;

/** The Sun's brightness in words, by magnitude. */
export function sunInWords(magnitude) {
  if (magnitude > 6.5) return 'too faint to see';
  if (magnitude > 4) return 'a faint speck';
  if (magnitude > 1.5) return 'an ordinary star';
  return 'one of the brightest stars';
}
