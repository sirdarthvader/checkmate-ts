module.exports = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  transform: {
    // Jest runs CommonJS, so override the bundler-only settings Vite needs.
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          target: 'ES2022',
          module: 'CommonJS',
          moduleResolution: 'Node10',
          jsx: 'react-jsx',
          esModuleInterop: true,
          strict: true,
        },
      },
    ],
  },
};
