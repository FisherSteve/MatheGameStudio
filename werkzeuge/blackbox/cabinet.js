// Dieselbe geschlossene Front für alle Regeln. Die Ansicht erhält nur öffentliche Werte.
export function cabinet() {
  const vents = Array.from({length: 9}, (_,i) =>
    `<rect x="${247 + i * 18}" y="307" width="9" height="22" rx="4" fill="#192637" stroke="#567085" stroke-width="2"/>`).join('');
  const screws = [[145,93],[495,93],[145,318],[495,318]].map(([x,y]) =>
    `<circle cx="${x}" cy="${y}" r="8" fill="url(#chrome)" stroke="#21334a" stroke-width="3"/>
     <path d="M${x-3} ${y+3}l6 -6" stroke="#30455b" stroke-width="2.5"/>`).join('');
  return `<svg viewBox="0 0 640 410" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="chrome" x2="0" y2="1">
        <stop stop-color="#f8ffff"/><stop offset=".23" stop-color="#a1b6c8"/><stop offset=".54" stop-color="#638195"/><stop offset=".83" stop-color="#3c5269"/><stop offset="1" stop-color="#9ab3c1"/>
      </linearGradient>
      <linearGradient id="body" x2=".28" y2="1">
        <stop stop-color="#7791a1"/><stop offset=".28" stop-color="#435c73"/><stop offset="1" stop-color="#243449"/>
      </linearGradient>
      <linearGradient id="brass" x2="0" y2="1">
        <stop stop-color="#fff5bf"/><stop offset=".14" stop-color="#ffd169"/><stop offset=".52" stop-color="#ffac3e"/><stop offset="1" stop-color="#b45722"/>
      </linearGradient>
      <linearGradient id="glass" x2="1" y2="1">
        <stop stop-color="#12363d"/><stop offset=".7" stop-color="#061a26"/><stop offset="1" stop-color="#143745"/>
      </linearGradient>
      <radialGradient id="shadow"><stop stop-color="#020810" stop-opacity=".85"/><stop offset="1" stop-color="#020810" stop-opacity="0"/></radialGradient>
      <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#69ffdf" opacity=".14"/></pattern>
      <pattern id="warning" width="24" height="20" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)"><rect width="12" height="20" fill="#202c39"/></pattern>
    </defs>
    <ellipse cx="320" cy="368" rx="313" ry="33" fill="url(#shadow)"/>
    <g stroke="#101c2a" stroke-width="5">
      <path d="M210 78V46Q210 28 228 28H412Q430 28 430 46V78" fill="none" stroke-width="28"/>
      <path d="M210 78V46Q210 28 228 28H412Q430 28 430 46V78" fill="none" stroke="#8098a9" stroke-width="18"/>
      <rect x="239" y="12" width="162" height="32" rx="9" fill="url(#brass)"/>
      ${[false,true].map(flip=>`<g transform="${flip?'translate(640 0) scale(-1 1)':''}">
        <rect x="131" y="327" width="102" height="42" rx="12" fill="#25364b"/>
        <rect x="144" y="338" width="76" height="17" rx="6" fill="url(#chrome)"/>
        <path d="M112 144H80Q42 144 42 182V253Q42 290 80 290H131" fill="none" stroke-width="36"/>
        <path d="M112 144H80Q42 144 42 182V253Q42 290 80 290H131" fill="none" stroke="#698295" stroke-width="26"/>
        <path d="M112 137H80Q35 137 35 182V253" fill="none" stroke="#adc1cf" stroke-width="6"/>
        <rect x="83" y="115" width="63" height="59" rx="9" fill="url(#brass)"/>
        <rect x="83" y="259" width="63" height="59" rx="9" fill="url(#brass)"/>
        <rect x="18" y="181" width="49" height="65" rx="9" fill="url(#body)"/>
        <rect x="21" y="201" width="43" height="21" rx="4" fill="url(#brass)"/>
      </g>`).join('')}
      <rect x="106" y="57" width="428" height="295" rx="42" fill="#1e3348"/>
      <rect x="108" y="52" width="424" height="289" rx="38" fill="url(#body)" stroke="#8ba7b9" stroke-width="3"/>
      <rect x="124" y="70" width="392" height="259" rx="24" fill="none" stroke="#142838" stroke-width="3"/>
      <rect x="175" y="81" width="290" height="20" rx="7" fill="#192839"/>
      <rect x="187" y="85" width="266" height="12" rx="4" fill="#ffb752" stroke="none"/>
      <rect x="187" y="85" width="266" height="12" rx="4" fill="url(#warning)" stroke="none"/>
      <rect x="144" y="116" width="352" height="174" rx="26" fill="url(#chrome)"/>
      <rect x="157" y="129" width="326" height="148" rx="17" fill="url(#glass)" stroke="#0c1c2a" stroke-width="8"/>
    </g>
    <rect x="160" y="132" width="320" height="142" rx="11" fill="url(#dots)"/>
    <path d="M161 145Q161 133 175 133H360L296 274H173Q161 274 161 261Z" fill="#d0ffff" opacity=".045"/>
    <g text-anchor="middle" fill="#a4cdd4" font-family="system-ui,sans-serif" font-weight="650" font-size="17">
      <text x="225" y="167">Eingabe</text><text x="415" y="167">Ausgabe</text>
      <g fill="#89ffdb" font-size="79" font-weight="750">
        <text id="input-digit" x="225" y="248">?</text><text id="output-digit" x="415" y="248">?</text>
      </g>
    </g>
    <path id="pulse" d="M297 220h44m-15-16 16 16-16 16" stroke="#ffbf5b" stroke-linecap="round" stroke-linejoin="round" stroke-width="7" fill="none"/>
    ${vents}${screws}
    <circle cx="202" cy="317" r="12" fill="#101d2c" stroke="#536f88" stroke-width="2"/>
    <circle cx="202" cy="317" r="7" fill="#61f7ce"/>
    <circle cx="438" cy="317" r="12" fill="#101d2c" stroke="#536f88" stroke-width="2"/>
    <circle cx="438" cy="317" r="7" fill="#ffc361"/>
  </svg>`;
}
