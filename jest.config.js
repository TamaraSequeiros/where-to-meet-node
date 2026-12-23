module.exports = {
    // Runs before the test framework is installed, so it's the right place
    // for plain env vars (as opposed to nock/afterEach-based setup, which
    // needs Jest globals and lives alongside the tests that use it instead
    // -- see test/setup/nock_setup.js).
    setupFiles: ['<rootDir>/test/setup/env.js'],
    // Skip git worktrees nested in this checkout. Anchored to <rootDir> so
    // tests still run from inside a worktree.
    testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/']
};
