function list(items) {
  if (items.length < 2) return items[0];
  return items.slice(0, -1).join(', ') + ' und ' + items.at(-1);
}

export function explain(hint, board, animal, colors = []) {
  const { technique, focus, targets, kind } = hint;
  const n = board.length;
  const position = i => `Z${Math.floor(i / n) + 1}/S${i % n + 1}`;
  const region = letter => {
    const color = colors[letter.charCodeAt(0) - 65];
    return color ? `${color} (${letter})` : `Gebiet ${letter}`;
  };
  const unit = ({ kind, id }) => kind === 'region' ? region(id)
    : (kind === 'row' ? 'Zeile ' : 'Spalte ') + (id + 1);
  const article = animal === 'Katze' || animal === 'Eule' ? 'Eine' : 'Ein';
  const subject = article + ' ' + animal;
  const here = position(targets[0]);
  const strike = targets.length === 1 ? `Streiche ${here}.` : 'Streiche die markierten Felder.';
  const forced = hint.forced?.map(step => `${position(step.cell)} für ${unit(step)}`).join(', dann ');
  if (technique === 'mistake') {
    if (hint.peer !== undefined) {
      const peer = position(hint.peer);
      const conflict = hint.shared ? `In ${unit(hint.shared)} steht auf ${peer} schon ein Tier.`
        : `${here} und ${peer} berühren sich über Eck.`;
      return {
        title: 'Zwei Tiere im Konflikt',
        text: `${conflict} ${subject} auf ${here} verhindert die Lösung. Entferne das Tier auf ${here}.`,
      };
    }
    const move = hint.animal ? `${subject} auf ${here}` : `Das X auf ${here}`;
    const reason = forced ? `${move} erzwingt ${forced}. Damit bleibt für ${unit(hint)} kein Platz.`
      : kind ? `${move} lässt für ${unit(hint)} keinen Platz.` : `${move} passt in keine vollständige Lösung.`;
    const correction = hint.animal ? 'Entferne das Tier.' : `Entferne das X. ${subject} braucht dieses Feld.`;
    return {
      title: 'Markierung prüfen',
      text: reason + ' ' + correction,
    };
  }
  if (technique === 'neighbors') {
    return {
      title: 'Abstand halten',
      text: `${subject} steht auf ${position(focus[0])}. Damit sind Zeile, Spalte und Gebiet belegt. Auch direkt diagonal daneben darf kein Tier stehen. ${strike}`,
    };
  }
  if (technique === 'single-region' && focus.length === 1) {
    return {
      title: unit(hint) + ' hat nur ein Feld',
      text: `Diese Farbe kommt nur auf ${here} vor. Jedes Farbgebiet braucht ein Tier. ${subject} muss also dort stehen.`,
    };
  }
  if (technique.startsWith('single-')) {
    return {
      title: 'Nur ein Feld bleibt',
      text: `Für ${unit(hint)} kommt nur noch ${here} infrage. ${subject} muss dort stehen.`,
    };
  }
  if (hint.regions) {
    const many = hint.regions.length > 1;
    const noun = kind === 'row' ? (many ? 'Zeilen' : 'Zeile') : (many ? 'Spalten' : 'Spalte');
    const lines = noun + ' ' + list(hint.lines.map(i => i + 1));
    const names = list(hint.regions.map(region));
    const reason = many
      ? `Für ${names} bleiben nur ${lines}. Pro Gebiet muss dort ${article.toLowerCase()} ${animal} stehen.`
      : `${subject} in ${names} kann nur in ${lines} stehen.`;
    return {
      title: lines + ' reserviert',
      text: `${reason} Für andere Gebiete ist dort kein Platz. ${strike}`,
    };
  }
  if (technique === 'contradiction') {
    const place = targets.length === 1 ? here : 'einem der markierten Felder';
    return {
      title: unit(hint) + ' braucht Platz',
      text: `${subject} auf ${place} würde alle übrigen Plätze für ${unit(hint)} blockieren. ${strike}`,
    };
  }
  if (technique === 'chain') {
    return {
      title: 'Ein Widerspruch',
      text: `${subject} auf ${here} erzwingt ${forced}. So bliebe für ${unit(hint)} kein Feld mehr. ${strike}`,
    };
  }
  return {
    title: 'Alle Möglichkeiten prüfen',
    text: `Für ${unit(hint)} sind ${focus.length} Felder offen. Prüft man jede Möglichkeit Zeile für Zeile, führt nur ${here} zu einer Lösung. ${subject} muss dort stehen.`,
  };
}
