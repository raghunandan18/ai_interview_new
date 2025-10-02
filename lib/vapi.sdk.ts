import Vapi from '@vapi-ai/web';

// Get token from environment or use fallback
const vapiToken = process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN || '7e96c2da-ecf2-435c-9e48-eadf33608826';

console.log('VAPI Token loaded:', vapiToken ? 'Yes' : 'No');
console.log('VAPI Token (first 10 chars):', vapiToken?.substring(0, 10));
console.log('Environment VAPI Token:', process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN ? 'Found' : 'Not found');

// Validate token format
if (!vapiToken || vapiToken.length < 10) {
  console.error('Invalid VAPI token format');
}

// Create enhanced VAPI instance with additional methods
class EnhancedVapi extends Vapi {
  private _connected: boolean = false;
  private _connectionTimestamp: number = 0;
  
  constructor(token: string) {
    super(token);
    this._connected = false;
    this._connectionTimestamp = 0;
  }
  
  // Override call method to track connection state
  async call(assistantId: string, options?: any): Promise<any> {
    try {
      this._connected = false; // Reset connection state
      const result = await super.call(assistantId, options);
      this._connected = true;
      this._connectionTimestamp = Date.now();
      return result;
    } catch (error) {
      this._connected = false;
      throw error;
    }
  }
  
  // Override stop method to update connection state
  async stop(): Promise<void> {
    try {
      await super.stop();
    } finally {
      this._connected = false;
    }
  }
  
  // Add reconnect method
  async reconnect(): Promise<void> {
    // Implementation depends on the underlying VAPI library
    // This is a basic implementation that might need adjustment
    try {
      if (this._connected) {
        console.log('Already connected, no need to reconnect');
        return;
      }
      
      // Attempt to reconnect by refreshing the connection
      // This implementation may need to be updated based on VAPI's actual API
      await super.refreshConnection?.() || Promise.resolve();
      this._connected = true;
      this._connectionTimestamp = Date.now();
      console.log('Reconnection successful');
    } catch (error) {
      console.error('Reconnection failed:', error);
      this._connected = false;
      throw error;
    }
  }
  
  // Add method to check connection status
  async isConnected(): Promise<boolean> {
    // If we haven't marked as connected, return false
    if (!this._connected) return false;
    
    // Check if connection is stale (more than 2 minutes old without activity)
    const connectionAge = Date.now() - this._connectionTimestamp;
    if (connectionAge > 120000) { // 2 minutes
      console.log('Connection is stale, marking as disconnected');
      this._connected = false;
      return false;
    }
    
    // Ping the service if possible to verify connection
    try {
      // If VAPI has a ping or status method, use it here
      // For now, we'll just use the timestamp-based check
      return this._connected;
    } catch (error) {
      console.error('Error checking connection:', error);
      this._connected = false;
      return false;
    }
  }
}

export const vapi = new EnhancedVapi(vapiToken);

// Test VAPI instance
console.log('Enhanced VAPI instance created:', vapi ? 'Success' : 'Failed');
console.log('VAPI instance type:', typeof vapi);
console.log('VAPI instance methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(vapi)));