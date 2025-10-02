// Simple in-memory cache with TTL (Time To Live)
// This module works in both client and server environments
class MemoryCache {
  private cache = new Map<string, { data: any; expiry: number }>();
  private defaultTTL = 5 * 60 * 1000; // 5 minutes default

  set(key: string, data: any, ttl?: number): void {
    try {
      if (!key) {
        console.warn('Cache: Attempted to set item with empty key');
        return;
      }
      
      const expiry = Date.now() + (ttl || this.defaultTTL);
      this.cache.set(key, { data, expiry });
    } catch (error) {
      console.error('Cache: Error setting item', error);
    }
  }

  get(key: string): any | null {
    try {
      if (!key) {
        console.warn('Cache: Attempted to get item with empty key');
        return null;
      }
      
      const item = this.cache.get(key);
      
      if (!item) {
        return null;
      }

      if (Date.now() > item.expiry) {
        this.cache.delete(key);
        return null;
      }

      return item.data;
    } catch (error) {
      console.error('Cache: Error retrieving item', error);
      return null;
    }
  }

  delete(key: string): void {
    try {
      if (!key) {
        console.warn('Cache: Attempted to delete item with empty key');
        return;
      }
      this.cache.delete(key);
    } catch (error) {
      console.error('Cache: Error deleting item', error);
    }
  }

  clear(): void {
    try {
      this.cache.clear();
    } catch (error) {
      console.error('Cache: Error clearing cache', error);
    }
  }

  // Clean up expired entries
  cleanup(): void {
    try {
      const now = Date.now();
      for (const [key, item] of this.cache.entries()) {
        if (now > item.expiry) {
          this.cache.delete(key);
        }
      }
    } catch (error) {
      console.error('Cache: Error during cleanup', error);
    }
  }

  // Get cache statistics
  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}

// Global cache instance
export const cache = new MemoryCache();

// Cache key generators
export const cacheKeys = {
  userInterviews: (userId: string) => `user_interviews_${userId}`,
  latestInterviews: (userId: string) => `latest_interviews_${userId}`,
  interview: (interviewId: string) => `interview_${interviewId}`,
  feedback: (interviewId: string, userId: string) => `feedback_${interviewId}_${userId}`,
  userProfile: (userId: string) => `user_profile_${userId}`,
};

// Cache TTL configurations (in milliseconds)
export const cacheTTL = {
  userInterviews: 10 * 60 * 1000, // 10 minutes
  latestInterviews: 5 * 60 * 1000, // 5 minutes
  interview: 30 * 60 * 1000, // 30 minutes
  feedback: 60 * 60 * 1000, // 1 hour
  userProfile: 15 * 60 * 1000, // 15 minutes
};

// Utility function to wrap async functions with caching
export function withCache<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  keyGenerator: (...args: T) => string,
  ttl?: number
) {
  return async (...args: T): Promise<R> => {
    const key = keyGenerator(...args);
    
    // Try to get from cache first
    const cached = cache.get(key);
    if (cached !== null) {
      return cached;
    }

    // If not in cache, fetch data
    try {
      const result = await fn(...args);
      
      // Store in cache
      cache.set(key, result, ttl);
      
      return result;
    } catch (error) {
      // Don't cache errors
      throw error;
    }
  };
}

// Cache invalidation helpers
export const invalidateCache = {
  userInterviews: (userId: string) => {
    cache.delete(cacheKeys.userInterviews(userId));
    cache.delete(cacheKeys.latestInterviews(userId));
  },
  
  interview: (interviewId: string, userId?: string) => {
    cache.delete(cacheKeys.interview(interviewId));
    if (userId) {
      cache.delete(cacheKeys.feedback(interviewId, userId));
      cache.delete(cacheKeys.userInterviews(userId));
      cache.delete(cacheKeys.latestInterviews(userId));
    }
  },
  
  feedback: (interviewId: string, userId: string) => {
    cache.delete(cacheKeys.feedback(interviewId, userId));
  },
  
  all: () => {
    cache.clear();
  }
};

// Periodic cleanup (run every 10 minutes)
if (typeof window !== 'undefined') {
  setInterval(() => {
    cache.cleanup();
  }, 10 * 60 * 1000);
}

// Browser storage fallback for persistence
export const persistentCache = {
  set: (key: string, data: any, ttl?: number) => {
    if (typeof window === 'undefined') return;
    
    try {
      const item = {
        data,
        expiry: Date.now() + (ttl || 5 * 60 * 1000)
      };
      localStorage.setItem(`cache_${key}`, JSON.stringify(item));
    } catch (error) {
      console.warn('Failed to save to localStorage:', error);
    }
  },
  
  get: (key: string) => {
    if (typeof window === 'undefined') return null;
    
    try {
      const item = localStorage.getItem(`cache_${key}`);
      if (!item) return null;
      
      const parsed = JSON.parse(item);
      if (Date.now() > parsed.expiry) {
        localStorage.removeItem(`cache_${key}`);
        return null;
      }
      
      return parsed.data;
    } catch (error) {
      console.warn('Failed to read from localStorage:', error);
      return null;
    }
  },
  
  delete: (key: string) => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(`cache_${key}`);
  }
};

export default cache;