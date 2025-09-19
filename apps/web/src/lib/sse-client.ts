/**
 * SSE Client for Real-time Incident Updates
 * Connects to the API's Server-Sent Events endpoint for live updates
 */

export interface IncidentUpdate {
  incident: {
    id: string;
    name: string;
    summary: string;
    status: {
      name: string;
      category: string;
    };
    severity: {
      name: string;
      rank: number;
    };
    slaNextCommsAt?: string;
    slaBreached: boolean;
    createdAt: string;
    updatedAt: string;
  };
  eventType: 'created' | 'updated' | 'status_changed';
}

export interface SSEEventData {
  type: 'incident_updated' | 'incident_created' | 'incident_status_changed' | 'heartbeat';
  data: any;
  timestamp: string;
  eventId: string;
}

export type SSEEventHandler = (event: SSEEventData) => void;

export class SSEClient {
  private eventSource: EventSource | null = null;
  private readonly apiUrl: string;
  private readonly handlers = new Map<string, SSEEventHandler[]>();
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 5;
  private readonly reconnectDelay = 1000; // Start with 1 second
  private isConnected = false;
  private shouldReconnect = true;

  constructor(apiUrl: string = 'http://localhost:8787') {
    this.apiUrl = apiUrl;
  }

  /**
   * Connect to the SSE endpoint
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.log('🔗 Connecting to SSE endpoint:', `${this.apiUrl}/api/events`);
        
        this.eventSource = new EventSource(`${this.apiUrl}/api/events`);
        
        this.eventSource.onopen = () => {
          console.log('✅ SSE connection established');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          resolve();
        };

        this.eventSource.onerror = (error) => {
          console.error('❌ SSE connection error:', error);
          this.isConnected = false;
          
          if (this.shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.handleReconnect();
          } else if (this.reconnectAttempts === 0) {
            // First connection attempt failed
            reject(new Error('Failed to establish SSE connection'));
          }
        };

        // Handle different event types
        this.eventSource.addEventListener('incident_updated', (event) => {
          this.handleSSEEvent('incident_updated', event);
        });

        this.eventSource.addEventListener('incident_created', (event) => {
          this.handleSSEEvent('incident_created', event);
        });

        this.eventSource.addEventListener('incident_status_changed', (event) => {
          this.handleSSEEvent('incident_status_changed', event);
        });

        this.eventSource.addEventListener('heartbeat', (event) => {
          this.handleSSEEvent('heartbeat', event);
        });

        // Handle generic messages
        this.eventSource.onmessage = (event) => {
          console.log('📨 Received SSE message:', event.data);
          try {
            const eventData = JSON.parse(event.data);
            this.handleSSEEvent('message', { data: JSON.stringify(eventData) } as MessageEvent);
          } catch (error) {
            console.warn('Failed to parse SSE message:', error);
          }
        };

      } catch (error) {
        console.error('Failed to create SSE connection:', error);
        reject(error);
      }
    });
  }

  /**
   * Handle incoming SSE events
   */
  private handleSSEEvent(type: string, event: MessageEvent): void {
    try {
      const eventData: SSEEventData = {
        type: type as any,
        data: JSON.parse(event.data),
        timestamp: new Date().toISOString(),
        eventId: event.lastEventId || `${Date.now()}`,
      };

      console.log(`📡 SSE Event [${type}]:`, eventData);

      // Call registered handlers
      const handlers = this.handlers.get(type) || [];
      const globalHandlers = this.handlers.get('*') || [];
      
      [...handlers, ...globalHandlers].forEach(handler => {
        try {
          handler(eventData);
        } catch (error) {
          console.error('Error in SSE event handler:', error);
        }
      });

    } catch (error) {
      console.error('Failed to handle SSE event:', error);
    }
  }

  /**
   * Handle reconnection logic
   */
  private handleReconnect(): void {
    if (!this.shouldReconnect) return;

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1); // Exponential backoff
    
    console.log(`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms`);
    
    setTimeout(() => {
      if (this.shouldReconnect) {
        this.disconnect();
        this.connect().catch(error => {
          console.error('Reconnection failed:', error);
        });
      }
    }, delay);
  }

  /**
   * Register event handler
   */
  on(eventType: string, handler: SSEEventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  /**
   * Register incident update handler (convenience method)
   */
  onIncidentUpdate(handler: (update: IncidentUpdate) => void): void {
    const wrappedHandler = (event: SSEEventData) => {
      if (event.type.startsWith('incident_') && event.data.incident) {
        handler(event.data as IncidentUpdate);
      }
    };

    this.on('incident_updated', wrappedHandler);
    this.on('incident_created', wrappedHandler);
    this.on('incident_status_changed', wrappedHandler);
  }

  /**
   * Register heartbeat handler
   */
  onHeartbeat(handler: (data: any) => void): void {
    this.on('heartbeat', (event) => {
      handler(event.data);
    });
  }

  /**
   * Remove event handler
   */
  off(eventType: string, handler: SSEEventHandler): void {
    const handlers = this.handlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  /**
   * Disconnect from SSE
   */
  disconnect(): void {
    this.shouldReconnect = false;
    
    if (this.eventSource) {
      console.log('🔌 Disconnecting SSE connection');
      this.eventSource.close();
      this.eventSource = null;
    }
    
    this.isConnected = false;
    this.handlers.clear();
  }

  /**
   * Get connection status
   */
  getStatus(): {
    connected: boolean;
    readyState?: number;
    reconnectAttempts: number;
  } {
    return {
      connected: this.isConnected,
      readyState: this.eventSource?.readyState,
      reconnectAttempts: this.reconnectAttempts,
    };
  }

  /**
   * Send test request to trigger SSE event (for development)
   */
  async triggerTestEvent(): Promise<void> {
    try {
      const response = await fetch(`${this.apiUrl}/api/events/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      
      if (!response.ok) {
        throw new Error(`Test event failed: ${response.statusText}`);
      }
      
      const result = await response.json();
      console.log('✅ Test event triggered:', result);
    } catch (error) {
      console.error('❌ Failed to trigger test event:', error);
      throw error;
    }
  }
}

// Create singleton instance
let sseClient: SSEClient | null = null;

export function getSSEClient(apiUrl?: string): SSEClient {
  if (!sseClient) {
    sseClient = new SSEClient(apiUrl);
  }
  return sseClient;
}

// Clean up on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (sseClient) {
      sseClient.disconnect();
    }
  });
}
