export const tokens = {
  color: {
    ground: '#0b0a10', surface: '#14131c', surface2: '#1d1c28', line: '#2a2937',
    ink: '#f0f0ff', inkDim: '#a0a0b8', inkFaint: '#6a6a82',
    accent: '#f0008c', danger: '#ff4d4d',
    gel: { remote: '#a56bff', stage: '#2fd9b4', control: '#3b9bff', output: '#ffc233', api: '#ff7a59' },
    // The TV wall is near-neutral: a big screen makes the phone wall's violet read as a purple wash.
    tvWall: ['#060509', '#0d0c12', '#060509'],
    wallDeep: '#05020d', wallTeal: '#150b2b', wallSlate: '#0f0920', wallPlum: '#2a0a2e',
  },
  radius: { card: 24, panel: 28, pill: 999 },
} as const;
