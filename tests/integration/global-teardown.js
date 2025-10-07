/**
 * Global Teardown for Integration Tests
 *
 * Runs once after all test suites complete.
 * Cleans up test data, closes connections.
 */

module.exports = async () => {
  console.log('\n🧹 Starting global test teardown...\n');

  try {
    // Cleanup test data (if any)
    console.log('Cleaning up test data...');

    // Additional cleanup steps can be added here

    console.log('✅ Global teardown complete\n');
  } catch (error) {
    console.error('❌ Global teardown failed:', error);
    // Don't throw - allow tests to complete
  }
};
