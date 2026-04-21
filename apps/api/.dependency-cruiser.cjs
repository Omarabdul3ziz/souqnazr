/** Hexagonal boundary rules for apps/api. See docs/adr/0001-hexagonal-architecture.md */
module.exports = {
  forbidden: [
    {
      name: 'domain-no-nestjs',
      comment: 'domain/ must not depend on any NestJS package',
      severity: 'error',
      from: { path: '^src/domain' },
      to: { path: '/@nestjs/' },
    },
    {
      name: 'domain-no-prisma',
      comment: 'domain/ must not depend on Prisma',
      severity: 'error',
      from: { path: '^src/domain' },
      to: { path: '/@prisma/|/node_modules/prisma/' },
    },
    {
      name: 'domain-no-adapters',
      comment: 'domain/ must not depend on adapters/',
      severity: 'error',
      from: { path: '^src/domain' },
      to: { path: '^src/adapters' },
    },
    {
      name: 'application-no-prisma',
      comment: 'application/ must not depend on Prisma',
      severity: 'error',
      from: { path: '^src/application' },
      to: { path: '/@prisma/|/node_modules/prisma/' },
    },
    {
      name: 'application-no-adapters',
      comment: 'application/ must not depend on adapters/',
      severity: 'error',
      from: { path: '^src/application' },
      to: { path: '^src/adapters' },
    },
    {
      name: 'no-circular',
      comment: 'circular dependencies are forbidden',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    exclude: {
      path: '\\.spec\\.ts$|/__testing__/|^node_modules/',
    },
  },
};
