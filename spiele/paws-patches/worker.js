import { generate } from './generator.js';

self.onmessage = ({ data: { level, seed, version } }) => {
  const { board, solution, givens = [] } = generate(level, seed, version);
  self.postMessage({ board, solution, givens });
};
