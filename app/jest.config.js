module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest/setup.js'],
  testPathIgnorePatterns: ['/node_modules/'],
  moduleNameMapper: {
    '^@expo/vector-icons$': '<rootDir>/jest/vector-icons.js',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
