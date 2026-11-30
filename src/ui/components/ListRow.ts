export function createListRow(label: string) {
  const element = document.createElement('li');
  const title = document.createElement('h3');
  title.textContent = label;
  element.append(title);
  return element;
}
