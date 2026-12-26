// Picture quiz drawings (spec Appendix B). Files live in public/pictures/<name>.svg.
// To use an artist's drawing, replace the file with one of the same name
// (SVG, WebP or PNG; update the extension below if it changes).
// The description is read aloud by screen readers so blind learners can answer.
export const PICTURE_ALT: Record<string, string> = {
  ark: 'A large wooden boat with a house on it, floating on the water in heavy rain.',
  bow: 'A rainbow over green land, with clouds in the sky.',
  bush: 'A bush in flames in a desert, but the bush is not burnt up.',
  sling: 'A shepherd’s sling made of leather straps, with five smooth stones.',
  fish: 'A very large fish swimming under the sea.',
  law: 'Two stone tablets with rounded tops, covered in lines of writing.',
  lunch: 'Five loaves of bread and two small fish in a basket.',
  ladder: 'A ladder reaching from the ground up to a bright heaven, with a man asleep below with his head on a stone.',
  basket: 'A baby in a basket floating among tall reeds by a river.',
  tomb: 'An empty tomb cut in the rock, with the round stone rolled away, at sunrise.',
  star: 'A bright star shining above a small town at night.',
  shield: 'A soldier’s shield.',
  flames: 'Small flames of fire above the heads of a group of people.',
  house: 'A house standing firm on a rock beside the water.',
};

export const pictureUrl = (name: string) => `pictures/${name}.svg`;
