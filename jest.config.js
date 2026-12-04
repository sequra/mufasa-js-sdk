module.exports = {
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.ts$': ['esbuild-jest', { sourcemap: true }],
  },
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.ts'],
};
