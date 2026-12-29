import { useState } from 'preact/hooks';

const FACES = ['🤪', '😎', '🥳', '🤩', '👽', '🤖', '🐸', '🦄', '🙃', '💪'];
let last = '';

/** a silly face that rewards a right answer: another one every time */
export function Gek() {
  const [face] = useState(() => {
    const others = FACES.filter((f) => f !== last);
    return (last = others[Math.floor(Math.random() * others.length)]);
  });
  return <span class="gek" aria-hidden="true">{face}</span>;
}
