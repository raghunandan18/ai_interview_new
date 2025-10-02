import { toast } from 'sonner';

// Error types for better classification
export enum ErrorType {
  NETWORK = 'NETWORK',
  AUTHENTICATION = 'AUTHENTICATION',
  AUTHORIZATION = 'AUTHORIZATION',
  VALIDATION = 'VALIDATION',
  SERVER = 'SERVER',
  CLIENT = 'CLIENT',
  UNKNOWN = 'UNKNOWN'
}

// Custom error class with additional context
export class AppError extends Error {
  public readonly type: ErrorType;
  public readonly statusCode?: number;
  public readonly context?: Record<string, any>;
  public readonly timestamp: string;
  public readonly retryable: boolean;

  constructor(
    message: string,
    type: ErrorType = ErrorType.UNKNOWN,
    statusCode?: number,
    context?: Record<string, any>,
    retryable: boolean = false
  ) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.statusCode = statusCode;
    this.context = context;
    this.timestamp = new Date().toISOString();
    this.retryable = retryable;

    // Maintains proper stack trace for where our error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }
}

// Error classification helper
export const classifyError = (error: any): AppError => {
  // Already classified
  if (error instanceof AppError) {
    return error;
  }

  // Network errors
  if (error.name === 'NetworkError' || error.code === 'NETWORK_ERROR') {
    return new AppError(
      'Network connection failed. Please check your internet connection.',
      ErrorType.NETWORK,
      undefined,
      { originalError: error.message },
      true
    );
  }

  // Firebase Auth errors
  if (error.code?.startsWith('auth/')) {
    const authErrorMessages: Record<string, string> = {
      'auth/user-not-found': 'No account found with this email address.',
      'auth/wrong-password': 'Incorrect password. Please try again.',
      'auth/email-already-in-use': 'An account with this email already exists.',
      'auth/weak-password': 'Password should be at least 6 characters long.',
      'auth/invalid-email': 'Please enter a valid email address.',
      'auth/user-disabled': 'This account has been disabled.',
      'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
      'auth/network-request-failed': 'Network error. Please check your connection.',
    };

    return new AppError(
      authErrorMessages[error.code] || 'Authentication failed. Please try again.',
      ErrorType.AUTHENTICATION,
      401,
      { code: error.code },
      false
    );
  }

  // HTTP errors
  if (error.status || error.statusCode) {
    const status = error.status || error.statusCode;
    
    if (status === 401) {
      return new AppError(
        'You are not authenticated. Please sign in.',
        ErrorType.AUTHENTICATION,
        401,
        { originalError: error.message },
        false
      );
    }
    
    if (status === 403) {
      return new AppError(
        'You do not have permission to perform this action.',
        ErrorType.AUTHORIZATION,
        403,
        { originalError: error.message },
        false
      );
    }
    
    if (status >= 400 && status < 500) {
      return new AppError(
        'Invalid request. Please check your input and try again.',
        ErrorType.CLIENT,
        status,
        { originalError: error.message },
        false
      );
    }
    
    if (status >= 500) {
      return new AppError(
        'Server error. Please try again later.',
        ErrorType.SERVER,
        status,
        { originalError: error.message },
        true
      );
    }
  }

  // Validation errors
  if (error.name === 'ValidationError' || error.issues) {
    return new AppError(
      'Please check your input and try again.',
      ErrorType.VALIDATION,
      400,
      { originalError: error.message, issues: error.issues },
      false
    );
  }

  // Default classification
  return new AppError(
    error.message || 'An unexpected error occurred.',
    ErrorType.UNKNOWN,
    undefined,
    { originalError: error },
    false
  );
};

// Retry mechanism with exponential backoff
export const withRetry = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000,
  backoffFactor: number = 2
): Promise<T> => {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const classifiedError = classifyError(error);
      lastError = classifiedError;
      
      // Don't retry if error is not retryable or it's the last attempt
      if (!classifiedError.retryable || attempt === maxRetries) {
        throw classifiedError;
      }
      
      // Calculate delay with exponential backoff
      const delay = baseDelay * Math.pow(backoffFactor, attempt);
      
      console.warn(`Attempt ${attempt + 1} failed, retrying in ${delay}ms:`, classifiedError.message);
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
};

// Error handler with user-friendly notifications
export const handleError = (error: any, context?: string) => {
  const classifiedError = classifyError(error);
  
  // Log error for debugging
  console.error(`Error in ${context || 'application'}:`, {
    message: classifiedError.message,
    type: classifiedError.type,
    statusCode: classifiedError.statusCode,
    context: classifiedError.context,
    timestamp: classifiedError.timestamp,
    stack: classifiedError.stack
  });
  
  // Show user-friendly toast notification
  const toastOptions = {
    duration: classifiedError.type === ErrorType.NETWORK ? 5000 : 4000,
  };
  
  switch (classifiedError.type) {
    case ErrorType.NETWORK:
      toast.error('Connection failed. Please check your internet connection.', toastOptions);
      break;
    case ErrorType.AUTHENTICATION:
      toast.error(classifiedError.message, toastOptions);
      break;
    case ErrorType.AUTHORIZATION:
      toast.error('Access denied. You do not have permission for this action.', toastOptions);
      break;
    case ErrorType.VALIDATION:
      toast.error('Please check your input and try again.', toastOptions);
      break;
    case ErrorType.SERVER:
      toast.error('Server error. Please try again in a moment.', toastOptions);
      break;
    default:
      toast.error(classifiedError.message || 'Something went wrong. Please try again.', toastOptions);
  }
  
  return classifiedError;
};

// Async error boundary for handling promise rejections
export const asyncErrorHandler = <T extends any[], R>(
  fn: (...args: T) => Promise<R>
) => {
  return async (...args: T): Promise<R | undefined> => {
    try {
      return await fn(...args);
    } catch (error) {
      handleError(error, fn.name);
      return undefined;
    }
  };
};

// Safe async wrapper that doesn't throw
export const safeAsync = async <T>(
  operation: () => Promise<T>,
  fallback?: T
): Promise<{ data?: T; error?: AppError }> => {
  try {
    const data = await operation();
    return { data };
  } catch (error) {
    const classifiedError = classifyError(error);
    return { error: classifiedError, data: fallback };
  }
};

// Error recovery strategies
export const errorRecoveryStrategies = {
  // Retry with exponential backoff
  retry: withRetry,
  
  // Fallback to cached data
  fallbackToCache: async <T>(operation: () => Promise<T>, cacheKey: string): Promise<T> => {
    try {
      return await operation();
    } catch (error) {
      const classifiedError = classifyError(error);
      
      if (classifiedError.type === ErrorType.NETWORK && typeof window !== 'undefined') {
        const cached = localStorage.getItem(`cache_${cacheKey}`);
        if (cached) {
          try {
            const { data, expiry } = JSON.parse(cached);
            if (Date.now() < expiry) {
              console.warn('Using cached data due to network error');
              return data;
            }
          } catch (parseError) {
            console.warn('Failed to parse cached data');
          }
        }
      }
      
      throw classifiedError;
    }
  },
  
  // Circuit breaker pattern
  circuitBreaker: (() => {
    const failures = new Map<string, { count: number; lastFailure: number }>();
    const FAILURE_THRESHOLD = 5;
    const RECOVERY_TIMEOUT = 60000; // 1 minute
    
    return async <T>(operation: () => Promise<T>, operationId: string): Promise<T> => {
      const now = Date.now();
      const failure = failures.get(operationId);
      
      // Check if circuit is open
      if (failure && failure.count >= FAILURE_THRESHOLD) {
        if (now - failure.lastFailure < RECOVERY_TIMEOUT) {
          throw new AppError(
            'Service temporarily unavailable. Please try again later.',
            ErrorType.SERVER,
            503,
            { circuitOpen: true },
            false
          );
        } else {
          // Reset circuit
          failures.delete(operationId);
        }
      }
      
      try {
        const result = await operation();
        // Reset on success
        failures.delete(operationId);
        return result;
      } catch (error) {
        // Record failure
        const currentFailure = failures.get(operationId) || { count: 0, lastFailure: 0 };
        failures.set(operationId, {
          count: currentFailure.count + 1,
          lastFailure: now
        });
        
        throw error;
      }
    };
  })()
};

// Global error handler for unhandled promise rejections
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    handleError(event.reason, 'unhandledRejection');
    event.preventDefault();
  });
}