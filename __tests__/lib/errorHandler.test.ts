import {
  ErrorType,
  AppError,
  classifyError,
  withRetry,
  handleError,
  asyncErrorHandler,
  safeAsync,
  errorRecoveryStrategies
} from '@/lib/errorHandler';

// Mock toast
jest.mock('sonner', () => ({
  toast: {
    error: jest.fn(),
    success: jest.fn(),
    loading: jest.fn(),
  },
}));

describe('ErrorHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('AppError', () => {
    it('creates an AppError with correct properties', () => {
      const error = new AppError('Test error', ErrorType.VALIDATION, 'TEST_CODE');
      
      expect(error.message).toBe('Test error');
      expect(error.type).toBe(ErrorType.VALIDATION);
      expect(error.code).toBe('TEST_CODE');
      expect(error.name).toBe('AppError');
    });
  });

  describe('classifyError', () => {
    it('classifies network errors correctly', () => {
      const networkError = new Error('fetch failed');
      expect(classifyError(networkError)).toBe(ErrorType.NETWORK);
    });

    it('classifies timeout errors correctly', () => {
      const timeoutError = new Error('timeout exceeded');
      expect(classifyError(timeoutError)).toBe(ErrorType.TIMEOUT);
    });

    it('classifies validation errors correctly', () => {
      const validationError = new Error('invalid input');
      expect(classifyError(validationError)).toBe(ErrorType.VALIDATION);
    });

    it('defaults to unknown for unrecognized errors', () => {
      const unknownError = new Error('some random error');
      expect(classifyError(unknownError)).toBe(ErrorType.UNKNOWN);
    });
  });

  describe('withRetry', () => {
    it('succeeds on first attempt', async () => {
      const successFn = jest.fn().mockResolvedValue('success');
      
      const result = await withRetry(successFn, { maxAttempts: 3 });
      
      expect(result).toBe('success');
      expect(successFn).toHaveBeenCalledTimes(1);
    });

    it('retries on failure and eventually succeeds', async () => {
      const retryFn = jest.fn()
        .mockRejectedValueOnce(new Error('fail 1'))
        .mockRejectedValueOnce(new Error('fail 2'))
        .mockResolvedValue('success');
      
      const result = await withRetry(retryFn, { maxAttempts: 3, delay: 10 });
      
      expect(result).toBe('success');
      expect(retryFn).toHaveBeenCalledTimes(3);
    });

    it('throws after max attempts', async () => {
      const failFn = jest.fn().mockRejectedValue(new Error('always fails'));
      
      await expect(withRetry(failFn, { maxAttempts: 2, delay: 10 }))
        .rejects.toThrow('always fails');
      
      expect(failFn).toHaveBeenCalledTimes(2);
    });

    it('calls onRetry callback', async () => {
      const onRetry = jest.fn();
      const retryFn = jest.fn()
        .mockRejectedValueOnce(new Error('fail'))
        .mockResolvedValue('success');
      
      await withRetry(retryFn, { maxAttempts: 2, delay: 10, onRetry });
      
      expect(onRetry).toHaveBeenCalledWith(expect.any(Error), 1);
    });
  });

  describe('asyncErrorHandler', () => {
    it('wraps async function and handles errors', async () => {
      const asyncFn = jest.fn().mockRejectedValue(new Error('async error'));
      const wrappedFn = asyncErrorHandler(asyncFn);
      
      const result = await wrappedFn();
      
      expect(result).toBeUndefined();
      expect(console.error).toHaveBeenCalled();
    });

    it('returns result on success', async () => {
      const asyncFn = jest.fn().mockResolvedValue('success');
      const wrappedFn = asyncErrorHandler(asyncFn);
      
      const result = await wrappedFn();
      
      expect(result).toBe('success');
    });
  });

  describe('safeAsync', () => {
    it('returns success result', async () => {
      const asyncFn = jest.fn().mockResolvedValue('success');
      
      const result = await safeAsync(asyncFn);
      
      expect(result).toEqual({ success: true, data: 'success', error: null });
    });

    it('returns error result', async () => {
      const error = new Error('test error');
      const asyncFn = jest.fn().mockRejectedValue(error);
      
      const result = await safeAsync(asyncFn);
      
      expect(result).toEqual({ success: false, data: null, error });
    });
  });

  describe('errorRecoveryStrategies', () => {
    describe('fallbackToCache', () => {
      it('returns cached data when available', async () => {
        const cacheKey = 'test-key';
        const cachedData = { cached: true };
        
        // Mock localStorage
        const getItemSpy = jest.spyOn(Storage.prototype, 'getItem')
          .mockReturnValue(JSON.stringify(cachedData));
        
        const result = await errorRecoveryStrategies.fallbackToCache(cacheKey);
        
        expect(result).toEqual(cachedData);
        expect(getItemSpy).toHaveBeenCalledWith(`cache_${cacheKey}`);
        
        getItemSpy.mockRestore();
      });

      it('returns null when no cache available', async () => {
        const cacheKey = 'test-key';
        
        const getItemSpy = jest.spyOn(Storage.prototype, 'getItem')
          .mockReturnValue(null);
        
        const result = await errorRecoveryStrategies.fallbackToCache(cacheKey);
        
        expect(result).toBeNull();
        
        getItemSpy.mockRestore();
      });
    });

    describe('circuitBreaker', () => {
      it('allows requests when circuit is closed', async () => {
        const successFn = jest.fn().mockResolvedValue('success');
        const breaker = errorRecoveryStrategies.circuitBreaker('test', { threshold: 3 });
        
        const result = await breaker(successFn);
        
        expect(result).toBe('success');
        expect(successFn).toHaveBeenCalled();
      });

      it('opens circuit after threshold failures', async () => {
        const failFn = jest.fn().mockRejectedValue(new Error('fail'));
        const breaker = errorRecoveryStrategies.circuitBreaker('test2', { threshold: 2 });
        
        // First two failures should execute
        await expect(breaker(failFn)).rejects.toThrow('fail');
        await expect(breaker(failFn)).rejects.toThrow('fail');
        
        // Third call should be blocked by circuit breaker
        await expect(breaker(failFn)).rejects.toThrow('Circuit breaker is open');
        
        expect(failFn).toHaveBeenCalledTimes(2);
      });
    });
  });
});