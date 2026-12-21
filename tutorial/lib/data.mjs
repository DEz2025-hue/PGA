// The made-up organization, election and voters used in every video.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const TUTORIAL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_DIR = path.resolve(TUTORIAL_DIR, '..');

export const accounts = JSON.parse(readFileSync(path.join(TUTORIAL_DIR, 'fixtures', 'accounts.json'), 'utf8'));

export const org = { name: 'Harbor Teachers Association', slug: 'harbor-teachers' };

/** Holds the platform admin's role. Role assignments always need an organization. */
export const platformOrg = { name: 'PGA Platform Operations', slug: 'pga-platform' };

export const election = {
  name: '2027 Executive Committee Election',
  announcement: 'Results certified by the Harbor Teachers Association election committee.',
};

export const positions = [
  { title: 'President', seats: 1, maxChoices: 1 },
  { title: 'Treasurer', seats: 1, maxChoices: 1 },
  { title: 'Executive Members', seats: 3, maxChoices: 3 },
];

export const candidates = [
  { position: 'President', name: 'Victoria Nyumah', statement: 'Fourteen years teaching science in Buchanan. Will push for fair pay reviews every year.', photo: true },
  { position: 'President', name: 'Augustine Kerkula', statement: 'Former school principal. Wants a mentoring scheme for every new teacher.' },
  { position: 'Treasurer', name: 'Felicia Wreh', statement: 'Accountant and maths teacher. Will publish the accounts every quarter.' },
  { position: 'Treasurer', name: 'Daniel Sumo', statement: 'Ran the welfare fund for six years.' },
  { position: 'Executive Members', name: 'Rebecca Zinnah', statement: 'Rural schools representative.' },
  { position: 'Executive Members', name: 'Thomas Gaye', statement: 'Focus on classroom resources.' },
  { position: 'Executive Members', name: 'Ruth Mulbah', statement: 'Early-years teaching.' },
  { position: 'Executive Members', name: 'Peter Saah', statement: 'Teacher training and certification.' },
  { position: 'Executive Members', name: 'Esther Dolo', statement: 'Health and safety in schools.' },
];

export const votersCsvPath = path.join(TUTORIAL_DIR, 'fixtures', 'voters.csv');

/** The voter shown on camera in video 3, and what they choose. Treasurer is left blank on purpose. */
export const cameraVoter = {
  memberId: 'HTA-1001',
  choices: { President: ['Victoria Nyumah'], 'Executive Members': ['Rebecca Zinnah', 'Thomas Gaye', 'Esther Dolo'] },
};

/** Ballots cast off camera so the results have numbers. No tie at the last Executive seat. */
export const backgroundVoters = [
  { memberId: 'HTA-1002', choices: { President: ['Victoria Nyumah'], Treasurer: ['Felicia Wreh'], 'Executive Members': ['Rebecca Zinnah', 'Ruth Mulbah', 'Peter Saah'] } },
  { memberId: 'HTA-1003', choices: { President: ['Augustine Kerkula'], Treasurer: ['Felicia Wreh'], 'Executive Members': ['Thomas Gaye', 'Rebecca Zinnah', 'Esther Dolo'] } },
  { memberId: 'HTA-1004', choices: { President: ['Victoria Nyumah'], Treasurer: ['Daniel Sumo'], 'Executive Members': ['Rebecca Zinnah', 'Thomas Gaye', 'Ruth Mulbah'] } },
  { memberId: 'HTA-1005', choices: { President: ['Victoria Nyumah'], Treasurer: ['Felicia Wreh'], 'Executive Members': ['Esther Dolo', 'Thomas Gaye', 'Peter Saah'] } },
  { memberId: 'HTA-1006', choices: { President: ['Augustine Kerkula'], Treasurer: ['Daniel Sumo'], 'Executive Members': ['Rebecca Zinnah', 'Thomas Gaye'] } },
];
