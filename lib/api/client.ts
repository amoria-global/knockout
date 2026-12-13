/**
 * Enhanced API Client
 * Professional HTTP client with timeout, retry, rate limiting, and interceptors
 */

import type {
  RequestOptions,
  ApiResponse,
  BackendResponse,
  RequestInterceptor,
  ResponseInterceptor,
  ErrorInterceptor,
  HttpMethod,
} from './types';
import { API_CONFIG, HTTP_STATUS } from './config';
import { logger } from './logger';
import { createTimeoutController, combineAbortSignals, isTimeoutError, isAbortError } from './utils/timeout';
import { withRetry } from './utils/retry';
import { getRateLimiterForEndpoint, isRateLimitError } from './utils/rate-limiter';
import { setAuthCookies, clearAuthCookies } from '../utils/cookies';

/**
 * Generate unique request ID for tracing
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Token storage key
 */
const AUTH_TOKEN_KEY = 'authToken';
const REFRESH_TOKEN_KEY = 'refreshToken';

/**
 * Get authentication token from storage
 */
function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

/**
 * Set authentication token in storage
 */
function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  setAuthCookies(token);
}

/**
 * Remove authentication token from storage
 */
function removeAuthToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  clearAuthCookies();
}

/**
 * Get refresh token from storage
 */
function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/**
 * Set refresh token in storage
 */
function setRefreshToken(token: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(REFRESH_TOKEN_KEY, token);
  setAuthCookies(undefined, token);
}

/**
 * Remove refresh token from storage
 */
function removeRefreshToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  clearAuthCookies();
}

/**
 * Check if user is authenticated
 */
function isAuthenticated(): boolean {
  return getAuthToken() !== null;
}

/**
 * API Client class with interceptors and advanced features
 */
class ApiClient {
  private requestInterceptors: RequestInterceptor[] = [];
  private responseInterceptors: ResponseInterceptor[] = [];
  private errorInterceptors: ErrorInterceptor[] = [];
  private pendingRequests: Map<string, Promise<ApiResponse>> = new Map();

  /**
   * Add a request interceptor
   */
  addRequestInterceptor(interceptor: RequestInterceptor): () => void {
    this.requestInterceptors.push(interceptor);
    return () => {
      const index = this.requestInterceptors.indexOf(interceptor);
      if (index > -1) {
        this.requestInterceptors.splice(index, 1);
      }
    };
  }

  /**
   * Add a response interceptor
   */
  addResponseInterceptor(interceptor: ResponseInterceptor): () => void {
    this.responseInterceptors.push(interceptor);
    return () => {
      const index = this.responseInterceptors.indexOf(interceptor);
      if (index > -1) {
        this.responseInterceptors.splice(index, 1);
      }
    };
  }

  /**
   * Add an error interceptor
   */
  addErrorInterceptor(interceptor: ErrorInterceptor): () => void {
    this.errorInterceptors.push(interceptor);
    return () => {
      const index = this.errorInterceptors.indexOf(interceptor);
      if (index > -1) {
        this.errorInterceptors.splice(index, 1);
      }
    };
  }

  /**
   * Run request through interceptors
   */
  private async runRequestInterceptors(options: RequestOptions): Promise<RequestOptions> {
    let result = options;
    for (const interceptor of this.requestInterceptors) {
      result = await interceptor(result);
    }
    return result;
  }

  /**
   * Run response through interceptors
   */
  private async runResponseInterceptors<T>(
    response: ApiResponse<T>,
    options: RequestOptions
  ): Promise<ApiResponse<T>> {
    let result = response;
    for (const interceptor of this.responseInterceptors) {
      result = await interceptor(result, options) as ApiResponse<T>;
    }
    return result;
  }

  /**
   * Run error through interceptors
   */
  private async runErrorInterceptors(error: Error, options: RequestOptions): Promise<void> {
    for (const interceptor of this.errorInterceptors) {
      await interceptor(error, options);
    }
  }

  /**
   * Build full URL from endpoint
   */
  private buildUrl(endpoint: string): string {
    const base = API_CONFIG.baseUrl.replace(/\/$/, '');
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${base}${path}`;
  }

  /**
   * Build request headers
   */
  private buildHeaders(options: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    // Add auth token if not skipped
    if (!options.skipAuth) {
      const token = getAuthToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return headers;
  }

  /**
   * Generate deduplication key for request
   */
  private getDeduplicationKey(options: RequestOptions): string {
    return `${options.method}:${options.endpoint}:${JSON.stringify(options.body || {})}`;
  }

  /**
   * Extract error message from various backend response formats
   */
  private extractErrorMessage(data: Record<string, unknown>): string {
    // Try multiple possible error message fields (ordered by priority)
    const errorFields = ['message', 'error', 'errorMessage', 'msg', 'description', 'detail', 'reason'];

    for (const field of errorFields) {
      const value = data[field];
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }

    // Check nested error object
    if (data.error && typeof data.error === 'object') {
      const errorObj = data.error as Record<string, unknown>;
      for (const field of errorFields) {
        const value = errorObj[field];
        if (typeof value === 'string' && value.trim()) {
          return value.trim();
        }
      }
    }

    // Check errors array
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const firstError = data.errors[0];
      if (typeof firstError === 'string') {
        return firstError;
      }
      if (typeof firstError === 'object' && firstError) {
        const errorItem = firstError as Record<string, unknown>;
        if (typeof errorItem.message === 'string') return errorItem.message;
        if (typeof errorItem.msg === 'string') return errorItem.msg;
      }
    }

    return 'Operation failed';
  }

  /**
   * Parse backend response into standardized format
   */
  private parseResponse<T>(
    data: BackendResponse<T>,
    statusCode: number,
    requestId: string
  ): ApiResponse<T> {
    // Check backend action field (0 = failure, 1 = success)
    if (typeof data.action === 'number' && data.action === 0) {
      // For action: 0, pass the full response as data since backend may return
      // important info like customerId, otpVerified, etc. at the root level
      return {
        success: false,
        error: this.extractErrorMessage(data as unknown as Record<string, unknown>),
        data: data.data !== undefined ? data.data : (data as unknown as T),
        statusCode,
        requestId,
      };
    }

    // Merge root-level fields (like hasPurchasedAccess) into the data object
    // so they're accessible alongside the unwrapped data.data
    let result = data.data !== undefined ? data.data : (data as unknown as T);
    if (data.data !== undefined && typeof result === 'object' && result !== null) {
      const { action: _a, message: _m, data: _d, ...rootExtras } = data;
      if (Object.keys(rootExtras).length > 0) {
        result = { ...result, ...rootExtras };
      }
    }
    return {
      success: true,
      data: result,
      message: data.message,
      statusCode,
      requestId,
    };
  }

  /**
   * Execute HTTP request
   */
  private async executeRequest<T>(options: RequestOptions): Promise<ApiResponse<T>> {
    const requestId = options.requestId || generateRequestId();
    const timeout = options.timeout || API_CONFIG.timeout;
    const url = this.buildUrl(options.endpoint);
    const headers = this.buildHeaders(options);

    // Create timeout controller
    const { controller: timeoutController, cleanup } = createTimeoutController(
      timeout,
      options.endpoint,
      requestId
    );

    // Combine with external signal if provided
    const combinedController = options.signal
      ? combineAbortSignals(timeoutController.signal, options.signal)
      : timeoutController;

    // Build fetch options
    const fetchOptions: RequestInit = {
      method: options.method,
      headers,
      signal: combinedController.signal,
      mode: 'cors',
      // Default to 'include' so the amoria_auth HttpOnly session cookie
      // round-trips on every cross-origin API call. Backend's CORS allow-
      // list is strict (only connekyt.com/amoria subdomains), so credentials
      // never travel to untrusted origins. Endpoints that explicitly pass
      // 'omit' (e.g. truly public endpoints) still win.
      credentials: options.credentials || 'include',
    };

    // Add body for non-GET requests
    if (options.body && options.method !== 'GET') {
      if (options.body instanceof FormData) {
        // Remove Content-Type for FormData (browser sets it with boundary)
        delete (fetchOptions.headers as Record<string, string>)['Content-Type'];
        fetchOptions.body = options.body;
      } else {
        fetchOptions.body = JSON.stringify(options.body);
      }
    }

    const startTime = Date.now();
    logger.request(options.method, options.endpoint, requestId);

    try {
      const response = await fetch(url, fetchOptions);
      const duration = Date.now() - startTime;

      logger.response(options.method, options.endpoint, response.status, duration, requestId);

      // Parse response body
      let data: BackendResponse<T>;
      try {
        data = await response.json();
        // Log raw response in development for debugging
        if (API_CONFIG.debug) {
          logger.debug(`Raw API response from ${options.endpoint}:`, {
            requestId,
            status: response.status,
            data
          });
        }
      } catch {
        // Non-JSON response
        if (!response.ok) {
          return {
            success: false,
            error: `HTTP ${response.status}: ${response.statusText}`,
            statusCode: response.status,
            requestId,
          };
        }
        return {
          success: true,
          data: undefined,
          statusCode: response.status,
          requestId,
        };
      }

      // Handle HTTP errors
      if (!response.ok) {
        const errorMessage = this.extractErrorMessage(data as unknown as Record<string, unknown>);
        return {
          success: false,
          error: errorMessage !== 'Operation failed' ? errorMessage : `HTTP ${response.status}: ${response.statusText}`,
          errors: data.errors,
          // Keep the whole body, as an action: 0 answer already does. It carries errorCode, code, canUnlock,
          // alreadyPurchased and retryAfterSeconds, which callers need to tell "refused" from "unknown".
          data: (data && typeof data === 'object' ? data : undefined) as unknown as T,
          statusCode: response.status,
          requestId,
        };
      }

      return this.parseResponse<T>(data, response.status, requestId);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));

      // Handle specific error types
      if (isTimeoutError(err)) {
        return {
          success: false,
          error: `Request timed out after ${timeout}ms. Please try again.`,
          statusCode: HTTP_STATUS.TIMEOUT,
          requestId,
        };
      }

      if (isAbortError(err)) {
        return {
          success: false,
          error: 'Request was cancelled.',
          requestId,
        };
      }

      // Network errors
      if (err instanceof TypeError) {
        return {
          success: false,
          error: 'Unable to connect to server. Please check your internet connection.',
          requestId,
        };
      }

      logger.apiError(options.method, options.endpoint, err, requestId);

      return {
        success: false,
        error: err.message || 'An unexpected error occurred.',
        requestId,
      };
    } finally {
      cleanup();
    }
  }

  /**
   * Make an API request with all features enabled
   */
  async request<T = unknown>(options: RequestOptions): Promise<ApiResponse<T>> {
    const requestId = options.requestId || generateRequestId();
    const optionsWithId = { ...options, requestId };

    try {
      // Run request interceptors
      const processedOptions = await this.runRequestInterceptors(optionsWithId);

      // Check rate limit
      const rateLimiter = getRateLimiterForEndpoint(processedOptions.endpoint);
      rateLimiter.checkOrThrow(processedOptions.endpoint);

      // Handle request deduplication for GET requests
      const shouldDeduplicate =
        processedOptions.deduplicate !== false && processedOptions.method === 'GET';

      if (shouldDeduplicate) {
        const key = this.getDeduplicationKey(processedOptions);
        const pending = this.pendingRequests.get(key);

        if (pending) {
          logger.debug(`Deduplicating request: ${processedOptions.endpoint}`, { requestId });
          return pending as Promise<ApiResponse<T>>;
        }
      }

      // Create request promise with retry
      // Store the last response to preserve data even on failure
      let lastResponse: ApiResponse<T> | null = null;

      const requestPromise = withRetry<ApiResponse<T>>(
        async () => {
          const response = await this.executeRequest<T>(processedOptions);
          lastResponse = response; // Store for potential use in catch

          // Throw error for retry mechanism if request failed with retryable status
          // Only retry on server errors (5xx), not on business logic failures (action: 0)
          if (!response.success && response.statusCode && response.statusCode >= 500) {
            const error = new Error(response.error) as Error & { statusCode: number };
            error.statusCode = response.statusCode;
            throw error;
          }

          return response;
        },
        {
          ...API_CONFIG.retry,
          maxRetries: processedOptions.retries ?? API_CONFIG.retry.maxRetries,
        },
        requestId
      ).catch(async (error): Promise<ApiResponse<T>> => {
        // If we have a last response, return it (preserves data from backend)
        if (lastResponse) {
          return lastResponse;
        }
        // If retry exhausted without any response, return error
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Request failed after retries',
          requestId,
        };
      });

      // Store for deduplication
      if (shouldDeduplicate) {
        const key = this.getDeduplicationKey(processedOptions);
        this.pendingRequests.set(key, requestPromise as Promise<ApiResponse>);
        requestPromise.finally(() => {
          this.pendingRequests.delete(key);
        });
      }

      // Execute and run response interceptors
      const response = await requestPromise;
      return await this.runResponseInterceptors(response, processedOptions);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));

      // Handle rate limit errors specially
      if (isRateLimitError(err)) {
        return {
          success: false,
          error: err.message,
          statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
          requestId,
        };
      }

      // Run error interceptors
      await this.runErrorInterceptors(err, optionsWithId);

      return {
        success: false,
        error: err.message || 'An unexpected error occurred.',
        requestId,
      };
    }
  }

  /**
   * Convenience method for GET requests
   */
  get<T = unknown>(endpoint: string, options?: Partial<RequestOptions>): Promise<ApiResponse<T>> {
    return this.request<T>({ method: 'GET', endpoint, ...options });
  }

  /**
   * Convenience method for POST requests
   */
  post<T = unknown>(
    endpoint: string,
    body?: unknown,
    options?: Partial<RequestOptions>
  ): Promise<ApiResponse<T>> {
    return this.request<T>({ method: 'POST', endpoint, body, ...options });
  }

  /**
   * Convenience method for PUT requests
   */
  put<T = unknown>(
    endpoint: string,
    body?: unknown,
    options?: Partial<RequestOptions>
  ): Promise<ApiResponse<T>> {
    return this.request<T>({ method: 'PUT', endpoint, body, ...options });
  }

  /**
   * Convenience method for PATCH requests
   */
  patch<T = unknown>(
    endpoint: string,
    body?: unknown,
    options?: Partial<RequestOptions>
  ): Promise<ApiResponse<T>> {
    return this.request<T>({ method: 'PATCH', endpoint, body, ...options });
  }

  /**
   * Convenience method for DELETE requests
   */
  delete<T = unknown>(
    endpoint: string,
    options?: Partial<RequestOptions>
  ): Promise<ApiResponse<T>> {
    return this.request<T>({ method: 'DELETE', endpoint, ...options });
  }
}

/**
 * Singleton API client instance
 */
export const apiClient = new ApiClient();

/**
 * Flag to prevent multiple simultaneous token refreshes
 */
let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

/**
 * Attempt to refresh the auth token
 */
async function attemptTokenRefresh(): Promise<boolean> {
  // If already refreshing, return the existing promise
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;

  refreshPromise = (async () => {
    try {
      const storedRefreshToken = getRefreshToken();
      if (!storedRefreshToken) return false;

      const response = await fetch(
        `${API_CONFIG.baseUrl.replace(/\/$/, '')}/api/remote/auth/refresh-token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refreshToken: storedRefreshToken }),
          credentials: 'include',
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.token) {
          setAuthToken(data.token);
          if (data.refreshToken) {
            setRefreshToken(data.refreshToken);
          }
          logger.info('Token refreshed successfully');
          return true;
        }
      }

      return false;
    } catch (error) {
      logger.warn('Token refresh failed', { error: String(error) });
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Redirect to login page
 */
function redirectToLogin(): void {
  if (typeof window !== 'undefined') {
    // Clear auth data
    removeAuthToken();
    removeRefreshToken();
    localStorage.removeItem('authUser');

    // Dispatch event so pages with inline auth modals can intercept
    const event = new CustomEvent('auth:session-expired', { cancelable: true });
    const handled = !window.dispatchEvent(event);

    // If no listener called preventDefault(), fall back to redirect
    if (!handled) {
      window.location.href = '/user/auth/login';
    }
  }
}

/**
 * Add 401 response interceptor for automatic token refresh
 */
apiClient.addResponseInterceptor(async (response, options) => {
  // Handle 401 Unauthorized responses
  if (response.statusCode === HTTP_STATUS.UNAUTHORIZED) {
    // Skip refresh for auth endpoints to avoid loops
    if (options.endpoint.includes('/auth/login') ||
        options.endpoint.includes('/auth/signup') ||
        options.endpoint.includes('/refresh-token')) {
      return response;
    }

    // Only attempt refresh / redirect if the user had a token.
    // Public API calls (navbar, public events, stream video) legitimately
    // receive 401 for unauthenticated requests - never redirect those.
    const hadToken = !!getAuthToken();
    if (!hadToken) {
      return response;
    }

    logger.info('Received 401, attempting token refresh...');

    // Try to refresh the token
    const refreshed = await attemptTokenRefresh();

    if (refreshed) {
      // Token refreshed, retry the original request
      logger.info('Retrying request after token refresh');
      return apiClient.request({
        ...options,
        retries: 0, // Don't retry again to avoid loops
      });
    } else {
      // Refresh failed, redirect to login
      logger.warn('Token refresh failed, redirecting to login');
      redirectToLogin();
    }
  }

  return response;
});

/**
 * Export auth token utilities for backward compatibility
 */
export { getAuthToken, setAuthToken, removeAuthToken, getRefreshToken, setRefreshToken, removeRefreshToken, isAuthenticated };

/**
 * Export client class for custom instances
 */
export { ApiClient };

export default apiClient;
