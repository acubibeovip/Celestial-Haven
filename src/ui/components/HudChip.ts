export function createHudChip(testId: string, status = false) {
  const chip = document.createElement('p');
  chip.dataset.testid = testId;
  chip.className = 'hud-chip';
  if (status) chip.setAttribute('role', 'status');
  return chip;
}
