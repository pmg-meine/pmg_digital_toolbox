export type Scenario = {
  id: string;
  name: string;
  description: string;
  version: number;
  example: string;
  initialization: string;
};

import { schoolInitialization } from './school';

export const scenarios: Scenario[] = [{
  id: 'schule', name: 'Schuldatenbank', version: 2,
  description: 'Fiktive niedersächsische Schule im Schuljahr 2026/2027 (Stand: 07.12.2026).',
  example: "SELECT *\nFROM schueler\nWHERE klasse = '10a';",
  initialization: schoolInitialization,
}];
