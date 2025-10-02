# Testing Guide

This document outlines the testing strategy and setup for the AI Interview application.

## Testing Stack

- **Unit Testing**: Jest + React Testing Library
- **End-to-End Testing**: Playwright
- **Performance Testing**: Built-in Playwright performance utilities
- **Error Handling Testing**: Custom error boundary and handler tests

## Getting Started

### Install Dependencies

```bash
npm install
```

### Running Tests

#### Unit Tests

```bash
# Run all unit tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

#### End-to-End Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run E2E tests with UI mode
npm run test:e2e:ui

# Run E2E tests in headed mode (visible browser)
npm run test:e2e:headed
```

#### All Tests

```bash
# Run both unit and E2E tests
npm run test:all
```

## Test Structure

### Unit Tests (`__tests__/`)

- `components/` - Component unit tests
- `lib/` - Utility function tests
- `hooks/` - Custom hook tests (if any)

### E2E Tests (`e2e/`)

- `interview-flow.spec.ts` - Main user journey tests
- `auth-flow.spec.ts` - Authentication flow tests
- `performance.spec.ts` - Performance and load tests

## Testing Guidelines

### Unit Testing Best Practices

1. **Test Behavior, Not Implementation**
   ```typescript
   // Good: Test what the user sees
   expect(screen.getByText('Interview completed')).toBeInTheDocument();
   
   // Avoid: Testing internal state
   expect(component.state.isCompleted).toBe(true);
   ```

2. **Use Data Test IDs for Stable Selectors**
   ```typescript
   // Good: Stable selector
   await page.click('[data-testid="start-interview"]');
   
   // Avoid: Fragile selectors
   await page.click('.btn-primary');
   ```

3. **Mock External Dependencies**
   ```typescript
   // Mock VAPI SDK
   jest.mock('./lib/vapi.sdk', () => ({
     vapi: {
       start: jest.fn(),
       stop: jest.fn(),
     },
   }));
   ```

### E2E Testing Best Practices

1. **Test Critical User Paths**
   - Complete interview flow
   - Authentication
   - Error scenarios
   - Mobile responsiveness

2. **Use Page Object Model**
   ```typescript
   class InterviewPage {
     constructor(private page: Page) {}
     
     async startInterview() {
       await this.page.click('[data-testid="start-interview"]');
     }
   }
   ```

3. **Handle Async Operations**
   ```typescript
   // Wait for elements
   await expect(page.locator('[data-testid="feedback"]')).toBeVisible();
   
   // Wait for network
   await page.waitForLoadState('networkidle');
   ```

## Error Handling Tests

Our error handling system is thoroughly tested:

### Error Classification
- Network errors
- Timeout errors
- Validation errors
- Unknown errors

### Retry Mechanisms
- Exponential backoff
- Maximum retry attempts
- Circuit breaker pattern

### Recovery Strategies
- Cache fallback
- Graceful degradation
- User notification

## Performance Testing

### Metrics Tracked
- Page load time
- Time to interactive
- First contentful paint
- Largest contentful paint
- Cumulative layout shift

### Performance Thresholds
- Page load: < 3 seconds
- DOM content loaded: < 1 second
- API responses: < 500ms

### Running Performance Tests

```bash
# Build with performance optimizations
npm run build:performance

# Analyze bundle size
npm run analyze

# Run performance E2E tests
npm run test:e2e -- --grep "performance"
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
name: Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run test:coverage
      - run: npx playwright install
      - run: npm run test:e2e
```

## Coverage Goals

- **Unit Test Coverage**: > 80%
- **Critical Path Coverage**: 100%
- **Error Handling Coverage**: 100%

## Debugging Tests

### Unit Tests

```bash
# Debug specific test
npm run test -- --testNamePattern="ErrorBoundary"

# Run with verbose output
npm run test -- --verbose
```

### E2E Tests

```bash
# Debug with browser visible
npm run test:e2e:headed

# Debug with Playwright Inspector
npx playwright test --debug

# Generate test report
npx playwright show-report
```

## Test Data Management

### Fixtures
- Mock interview data
- User profiles
- Feedback samples

### Database Seeding
- Test user accounts
- Sample interviews
- Feedback records

## Common Issues and Solutions

### Issue: Tests timeout
**Solution**: Increase timeout or optimize async operations

```typescript
// Increase timeout for slow operations
test('slow operation', async () => {
  // ...
}, 10000); // 10 second timeout
```

### Issue: Flaky tests
**Solution**: Add proper waits and stable selectors

```typescript
// Wait for element to be stable
await expect(page.locator('[data-testid="result"]')).toBeVisible();
await page.waitForTimeout(100); // Small buffer
```

### Issue: Mock not working
**Solution**: Ensure mocks are properly hoisted

```typescript
// Hoist mocks to top of file
jest.mock('./module', () => ({
  // mock implementation
}));
```

## Contributing

When adding new features:

1. Write unit tests for new components/utilities
2. Add E2E tests for new user flows
3. Update this documentation
4. Ensure all tests pass before submitting PR

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [Playwright Documentation](https://playwright.dev/docs/intro)
- [Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)