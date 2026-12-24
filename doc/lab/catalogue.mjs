// Every lab, in the families of the roadmap and in the order they are listed.
// The pages that move between labs and the lists of them follow this.

export const FAMILIES = [
  { name: 'Diffusion', labs: [['heat', 'Heat equation'], ['heat-plate', 'Heat on a plate'], ['fokker-planck', 'Fokker-Planck equation'], ['black-scholes', 'Black-Scholes equation'], ['american-options', 'American options'], ['stefan', 'Stefan problem']] },
  {
    name: 'Waves',
    labs: [['wave', 'Wave equation'], ['membrane', 'Vibrating membrane'], ['telegraph', 'Telegraph equation'], ['klein-gordon', 'Klein-Gordon equation']],
  },
  { name: 'Transport', labs: [['advection', 'Advection equation'], ['continuity', 'Continuity equation'], ['tracer', 'Tracer in a flow']] },
  {
    name: 'Nonlinear waves and fronts',
    labs: [
      ['burgers', 'Burgers equation'],
      ['kdv', 'Korteweg-de Vries equation'],
      ['sine-gordon', 'Sine-Gordon equation'],
      ['eikonal', 'Eikonal equation'],
      ['hamilton-jacobi', 'Hamilton-Jacobi equation'], ['kuramoto-sivashinsky', 'Kuramoto-Sivashinsky equation'],
    ],
  },
  {
    name: 'Reaction and diffusion',
    labs: [['fisher', 'Fisher-KPP equation'], ['allen-cahn', 'Allen-Cahn equation'], ['gray-scott', 'Gray-Scott equations'], ['cahn-hilliard', 'Cahn-Hilliard equation']],
  },
  {
    name: 'Equilibrium',
    labs: [
      ['laplace', "Laplace's equation"],
      ['poisson', "Poisson's equation"],
      ['domains', 'Poisson on other domains'],
      ['helmholtz', 'Helmholtz equation'],
      ['biharmonic', 'Biharmonic equation'],
      ['monge-ampere', 'Monge-Ampère equation'],
    ],
  },
  {
    name: 'Capstones',
    labs: [
      ['shallow-water', 'Shallow water equations'], ['gas-dynamics', 'Gas dynamics'], ['kelvin-helmholtz', 'Kelvin-Helmholtz instability'],
      ['navier-stokes', 'Navier-Stokes and Euler equations'],
      ['lattice-flow', 'Lattice Boltzmann flow'],
      ['maxwell', "Maxwell's equations"],
      ['schrodinger', 'Schrödinger equation'],
      ['dirac', 'Dirac equation'],
      ['elasticity', 'Elasticity'],
      ['geodesics', 'Geodesics'], ['neural-network', 'Physics-informed network'],
      ['gaussian', 'One Gaussian, many equations'],
    ],
  },
  {
    name: 'Inverse problems',
    labs: [['heat-backwards', 'Heat backwards'], ['hidden-source', 'Hidden sources'], ['conductivity', 'Unknown materials']],
  },
];
