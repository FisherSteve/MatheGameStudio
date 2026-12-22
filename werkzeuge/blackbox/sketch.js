import { rules } from './model.js';

// Orthogonale Ansicht mit separaten Fächern. Jeder farbige Stein kommt genau einmal vor.
export function sketch({ x, stations, step }, numbers) {
  function block(cx, bottom, fill, start = false, added = false) {
    return `<rect x="${cx-19}" y="${bottom-39}" width="38" height="38" rx="6"
      fill="${fill}" stroke="#14283b" stroke-width="1.5"/>
      <rect x="${cx-15}" y="${bottom-35}" width="30" height="29" rx="4"
      stroke="#ffffff70" stroke-width="2" fill="${start?'url(#hatch)':'none'}"/>
      ${added?`<path d="M${cx-10} ${bottom-20}h20m-10 -10v20" stroke="#14283b" stroke-width="4"/>` :''}`;
  }
  const towers = stations.map(({key,shaft},i) => {
    const {start,gain} = rules[key];
    const center = i ? 440 : 160;
    const sign = i ? 1 : -1;
    const color = i ? '#ffb452' : '#50e6c6';
    const blocks = Array.from({length:shaft}, (_,j) => block(center,398-j*40,color,j<start,step > 0 && step <= 4 && j >= shaft-gain));
    for (let hub = 4; hub >= 9-step; hub--) {
      const row = 120+(hub-2)*84;
      const left = center+sign*86;
      blocks.push(`<rect x="${left-49}" y="${row-46}" width="98" height="53" rx="8" fill="#192a3a" stroke="#718494" stroke-width="3"/>
        <text x="${left}" y="${row-53}" font-size="20" fill="currentColor">Schritt ${hub}</text>`);
      for (let n=0;n<gain;n++) blocks.push(block(left+(n-(gain-1)/2)*40,row,color));
    }
    const ticks = Array.from({length:10}, (_,j) => {
      const y=398-j*40, side=center-sign*36;
      return `<path d="M${side} ${y} h${-sign*13}" stroke="currentColor" stroke-width="2"/>
        ${numbers?`<text x="${side-sign*30}" y="${y+8}" font-size="23" fill="currentColor">${j}</text>`:''}`;
    });
    return `<path d="M${center-25} 28v370h50V28" stroke="#73899c" fill="#6693a32b" stroke-width="5"/>
      <rect x="${center-48}" y="400" width="96" height="17" rx="6" fill="${color}"/>
      <text x="${center}" y="446" fill="currentColor" font-size="25">${key}</text>
      ${ticks.join('')}${blocks.join('')}`;
  });
  return `<svg viewBox="0 0 600 460" text-anchor="middle" font-weight="650">
    <defs><pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="4" height="10" fill="#112639" opacity=".8"/></pattern></defs>
    ${towers.join('')}
    ${x>=1 ? '<path d="M124 278H476" stroke="currentColor" stroke-width="3" stroke-dasharray="9 5"/><text x="300" y="266" font-size="21" fill="currentColor">Schritt 1</text>' : ''}
  </svg>`;
}
