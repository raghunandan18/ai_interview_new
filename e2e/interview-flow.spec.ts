import { test, expect } from '@playwright/test';

test.describe('Interview Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Mock authentication
    await page.goto('/');
  });

  test('should complete full interview flow', async ({ page }) => {
    // Navigate to interview setup
    await page.click('[data-testid="start-interview"]');
    
    // Fill interview form
    await page.fill('[data-testid="interview-type"]', 'Technical');
    await page.fill('[data-testid="interview-role"]', 'Frontend Developer');
    await page.selectOption('[data-testid="tech-stack"]', 'React');
    
    // Start interview
    await page.click('[data-testid="start-interview-btn"]');
    
    // Wait for AI interviewer to load
    await expect(page.locator('[data-testid="ai-interviewer"]')).toBeVisible();
    await expect(page.locator('.card-interviewer h3')).toContainText('AI Interviewer');
    
    // Check connection status
    await expect(page.locator('[data-testid="connection-status"]')).toContainText('Ready to start');
    
    // Simulate interview start (in real scenario, this would involve VAPI)
    await page.click('[data-testid="start-call-btn"]');
    
    // Wait for interview to be active
    await expect(page.locator('[data-testid="connection-status"]')).toContainText('Interview in progress');
    
    // Simulate interview completion
    await page.click('[data-testid="end-call-btn"]');
    
    // Wait for feedback generation
    await expect(page.locator('[data-testid="connection-status"]')).toContainText('Generating feedback...');
    
    // Should show feedback modal popup
    await expect(page.locator('[data-testid="feedback-modal"]')).toBeVisible();
    
    // Check feedback display in modal
    await expect(page.locator('[data-testid="feedback-content"]')).toBeVisible();
  });

  test('should handle connection errors gracefully', async ({ page }) => {
    // Mock network failure
    await page.route('**/api/**', route => route.abort());
    
    await page.click('[data-testid="start-interview"]');
    await page.fill('[data-testid="interview-type"]', 'Technical');
    await page.click('[data-testid="start-interview-btn"]');
    
    // Try to start call (should fail)
    await page.click('[data-testid="start-call-btn"]');
    
    // Should show error message
    await expect(page.locator('[data-testid="connection-error"]')).toBeVisible();
    await expect(page.locator('[data-testid="connection-error"]')).toContainText('Connection Issue');
    
    // Should have retry button
    await expect(page.locator('[data-testid="retry-connection"]')).toBeVisible();
  });

  test('should display interview history correctly', async ({ page }) => {
    // Navigate to history page
    await page.click('[data-testid="interview-history"]');
    
    // Wait for history to load
    await expect(page.locator('[data-testid="interview-history-container"]')).toBeVisible();
    
    // Check filters
    await expect(page.locator('[data-testid="type-filter"]')).toBeVisible();
    await expect(page.locator('[data-testid="role-filter"]')).toBeVisible();
    await expect(page.locator('[data-testid="tech-filter"]')).toBeVisible();
    
    // Test filtering
    await page.selectOption('[data-testid="type-filter"]', 'Technical');
    
    // Check that interview setup is available
    await expect(page.locator('[data-testid="start-interview"]')).toBeVisible();
  });

  test('should handle feedback modal errors', async ({ page }) => {
    // Start interview and simulate error during feedback generation
    await page.click('[data-testid="start-interview"]');
    
    // Should show error state
    await expect(page.locator('[data-testid="feedback-error"]')).toBeVisible();
    await expect(page.locator('[data-testid="feedback-error"]')).toContainText('Unable to load feedback');
    
    // Should have retry option
    await expect(page.locator('[data-testid="retry-feedback"]')).toBeVisible();
  });

  test('should be responsive on mobile devices', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    await page.goto('/');
    
    // Check mobile layout
    await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();
    
    // Navigate to interview
    await page.click('[data-testid="start-interview"]');
    
    // Check mobile interview layout
    await expect(page.locator('.call-view')).toBeVisible();
    
    // Cards should stack vertically on mobile
    const interviewerCard = page.locator('.card-interviewer');
    const userCard = page.locator('.card-border');
    
    const interviewerBox = await interviewerCard.boundingBox();
    const userBox = await userCard.boundingBox();
    
    // On mobile, cards should be stacked (user card below interviewer card)
    expect(userBox?.y).toBeGreaterThan(interviewerBox?.y || 0);
  });

  test('should handle authentication flow', async ({ page }) => {
    // Start from unauthenticated state
    await page.goto('/login');
    
    // Fill login form
    await page.fill('[data-testid="email-input"]', 'test@example.com');
    await page.fill('[data-testid="password-input"]', 'password123');
    
    // Submit login
    await page.click('[data-testid="login-submit"]');
    
    // Should redirect to dashboard
    await expect(page).toHaveURL('/');
    
    // Should show authenticated user interface
    await expect(page.locator('[data-testid="user-profile"]')).toBeVisible();
    
    // Test logout
    await page.click('[data-testid="user-profile"]');
    await page.click('[data-testid="logout-btn"]');
    
    // Should redirect to login
    await expect(page).toHaveURL('/login');
  });

  test('should perform well under load', async ({ page }) => {
    // Navigate to history with many interviews
    await page.goto('/history');
    
    // Measure page load time
    const startTime = Date.now();
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;
    
    // Should load within reasonable time (3 seconds)
    expect(loadTime).toBeLessThan(3000);
    
    // Check for performance issues
    const performanceEntries = await page.evaluate(() => {
      return JSON.stringify(performance.getEntriesByType('navigation'));
    });
    
    const navigation = JSON.parse(performanceEntries)[0];
    
    // DOM content should load quickly
    expect(navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart).toBeLessThan(1000);
    
    // Test scroll performance with many items
    for (let i = 0; i < 10; i++) {
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(100);
    }
    
    // Should remain responsive
    await expect(page.locator('[data-testid="interview-history-container"]')).toBeVisible();
  });
});