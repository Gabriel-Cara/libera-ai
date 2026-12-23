module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  watchman: false,
  setupFiles: ['<rootDir>/tests/support/env.js'],
  globalSetup: '<rootDir>/tests/support/globalSetup.js',
  maxWorkers: 1,
};
