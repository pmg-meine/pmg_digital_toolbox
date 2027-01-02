import { fireEvent, screen } from '@testing-library/react';

function toggle(menu: string, choices: string[]) {
  const button = screen.getByRole('button', { name: menu });
  fireEvent.click(button);
  for (const name of choices) fireEvent.click(screen.getByRole('checkbox', { name }));
  fireEvent.click(button);
}

export function togglePanes(...choices: ('Programm' | 'Simulation')[]) {
  toggle('Arbeitsbereich', choices);
}

export function toggleViews(...choices: ('2D' | '3D')[]) {
  toggle('Ansicht', choices);
}
