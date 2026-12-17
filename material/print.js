export function readPrintOptions({ orientation, copies, title, nameLine }) {
  if (orientation !== 'portrait' && orientation !== 'landscape') throw new Error('Wähle Hochformat oder Querformat.');
  if (!Number.isInteger(copies) || copies < 1 || copies > 10) throw new Error('Die Stückzahl muss eine ganze Zahl von 1 bis 10 sein.');
  if (title.length > 80) throw new Error('Der Titel darf höchstens 80 Zeichen enthalten.');
  return { orientation, copies, title: title.trim(), nameLine };
}

export function createPage(options, heading, body, { solution = false } = {}) {
  const page = document.createElement('article');
  page.className = 'print-page';
  page.dataset.orientation = options.orientation;
  const header = document.createElement('header');
  header.className = 'print-page-header';
  const title = document.createElement('h2');
  title.textContent = options.title || heading;
  if (options.title && options.title !== heading) {
    const subheading = document.createElement('p');
    subheading.textContent = heading;
    header.append(title, subheading);
  } else {
    header.append(title);
  }
  if (options.nameLine && !solution) {
    const name = document.createElement('p');
    name.className = 'print-name';
    const line = document.createElement('span');
    name.append('Name', line);
    header.append(name);
  }
  if (solution) page.classList.add('print-solution');
  page.append(header, body);
  return page;
}

export function setPrintFormat(style, orientation) {
  style.textContent = `@page { size: A4 ${orientation}; margin: 12mm; }`;
}
