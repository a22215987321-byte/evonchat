const nextJest = require("next/jest");

const createJestConfig = nextJest({ dir: "./" });

const customJestConfig = {
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.js"],
  // Isolated release/preview copies are not a second copy of the test suite.
  modulePathIgnorePatterns: ["<rootDir>/.tmp/"],
  testPathIgnorePatterns: ["/node_modules/", "<rootDir>/.tmp/"],
};

module.exports = createJestConfig(customJestConfig);
