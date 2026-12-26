// Default environment values for the test runner.
// Tests that need specific values still override them with their own setup.
process.env.NODE_ENV ||= 'test';
process.env.PORT ||= '3000';
process.env.DATABASE_URL ||= 'postgres://test:test@localhost:5432/test';
process.env.DATABASE_HOST ||= 'localhost';
process.env.DATABASE_PORT ||= '5432';
process.env.DATABASE_USERNAME ||= 'test';
process.env.DATABASE_PASSWORD ||= 'test';
process.env.DATABASE_NAME ||= 'test';
process.env.JWT_SECRET ||= 'test_secret_long_string_at_least_32_chars';
process.env.HASH_PEPPER ||= 'test_pepper_at_least_16_chars';
