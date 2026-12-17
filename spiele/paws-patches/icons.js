const shapes = {
  lock: '<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5.5 9h3M5.5 13h3M15.5 9h3M15.5 13h3"/>',
  heart: '<path d="M12 21C9 18 2 14 2 8a5.4 5.4 0 0 1 10-2.7A5.4 5.4 0 0 1 22 8c0 6-7 10-10 13Z"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  shrink: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  settings: '<path d="m9.7 2-.6 2.4-2.2 1.3-2.4-.6-2.2 4 1.8 1.8v2.2L2.3 15l2.2 4 2.4-.6 2.2 1.2.6 2.4h4.6l.6-2.4 2.2-1.2 2.4.6 2.2-4-1.8-1.9v-2.2l1.8-1.8-2.2-4-2.4.6-2.2-1.3-.6-2.4Z"/><circle cx="12" cy="12" r="3.5"/>',
  people: '<circle cx="9" cy="7" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 4a3.5 3.5 0 0 1 0 6.5m2 3a6 6 0 0 1 4 6"/>',
  undo: '<path d="m9 5-6 6 6 6M4 11h10q7 0 7 8"/>',
  redo: '<path d="m15 5 6 6-6 6m5-6H10q-7 0-7 8"/>',
  restart: '<path d="M3 4v6h6M3.3 10a9 9 0 1 1 .8 7"/>',
  hint: '<path d="M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8ZM10 21h4m-2-5v-5m-2-2 2 2 2-2"/>',
  cycle: '<path d="m10 11 0-6a1.8 1.8 0 0 1 3.6 0V10l4.8 1.1q2.4.5 2 3L19 21h-9l-5-7q-.5-2 2-1l3 2zM5 8a7 7 0 0 1 14 0"/>',
  mark: '<path d="m5 5 14 14m0-14L5 19" stroke-width="3.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="M3 7h3c6 0 6 10 12 10h3m-3-3 3 3-3 3M3 17h3q2 0 3-2m6-6q1-2 3-2h3m-3-3 3 3-3 3"/>',
  code: '<path d="m10 4-4 16M18 4l-4 16M4 9h17M3 15h17"/>',
  bars: '<path stroke-width="3.5" d="M5 19v-4m7 4V9m7 10V4"/>',
  paw: '<g fill="currentColor" stroke="none"><ellipse cx="9" cy="5.5" rx="2.4" ry="3.5"/><ellipse cx="15" cy="5.5" rx="2.4" ry="3.5"/><ellipse transform="rotate(-20 4 10)" cx="4" cy="10" rx="2.3" ry="3.2"/><ellipse transform="rotate(20 20 10)" cx="20" cy="10" rx="2.3" ry="3.2"/><path d="M5 16q7-12 14 0c3 6-3 6-7 5s-10 2-7-5"/></g>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M4 15q-1 0-1-2V5q0-2 2-2h8q2 0 2 1"/>',
  eye: '<path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 0Q14 10 23 12 14 14 12 24 10 14 1 12 10 10 12 0"/>',
};
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + shapes[name] + '</svg>';
}
