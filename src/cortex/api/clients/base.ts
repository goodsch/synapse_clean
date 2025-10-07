/**
 * Base API client with interceptors, error handling, and caching
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { ApiResponse, ApiError, NetworkError, CacheEntry } from '../types';

export interface BaseClientConfig {
  baseURL: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableCache?: boolean;
  cacheTimeout?: number;
}

export class BaseApiClient {
  protected client: AxiosInstance;
  private cache = new Map<string, CacheEntry>();
  private requestQueue = new Map<string, Promise<any>>();
  
  constructor(private config: BaseClientConfig) {
    this.client = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout || 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add request ID for tracking
        config.headers['X-Request-ID'] = this.generateRequestId();
        
        // Add timestamp
        config.headers['X-Request-Time'] = new Date().toISOString();
        
        return config;
      },
      (error) => {
        return Promise.reject(new NetworkError('Request setup failed', error));
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response: AxiosResponse<ApiResponse>) => {
        // Cache successful responses if enabled
        if (this.config.enableCache && response.config.method === 'get') {
          this.cacheResponse(response.config, response.data);
        }
        
        return response;
      },
      async (error) => {
        // Handle network errors
        if (!error.response) {
          throw new NetworkError('Network connection failed', error);
        }

        // Handle API errors
        const { status, data } = error.response;
        const apiError = new ApiError(
          data?.error?.message || 'API request failed',
          data?.error?.code || 'UNKNOWN_ERROR',
          status,
          data?.error?.details
        );

        // Retry logic for specific errors
        if (this.shouldRetry(status) && this.canRetry(error.config)) {
          return this.retryRequest(error.config);
        }

        throw apiError;
      }
    );
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private shouldRetry(status: number): boolean {
    return [408, 429, 500, 502, 503, 504].includes(status);
  }

  private canRetry(config: AxiosRequestConfig & { __retryCount?: number }): boolean {
    const maxRetries = this.config.retryAttempts || 3;
    return (config.__retryCount || 0) < maxRetries;
  }

  private async retryRequest(config: AxiosRequestConfig & { __retryCount?: number }) {
    config.__retryCount = (config.__retryCount || 0) + 1;
    const delay = (this.config.retryDelay || 1000) * Math.pow(2, config.__retryCount - 1);
    
    await this.sleep(delay);
    return this.client.request(config);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private getCacheKey(config: AxiosRequestConfig): string {
    return `${config.method}_${config.url}_${JSON.stringify(config.params || {})}`;
  }

  private cacheResponse(config: AxiosRequestConfig, data: any): void {
    if (!this.config.enableCache) return;

    const key = this.getCacheKey(config);
    const ttl = this.config.cacheTimeout || 300000; // 5 minutes default
    
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
    });

    // Clean expired entries
    this.cleanExpiredCache();
  }

  private getCachedResponse(config: AxiosRequestConfig): any | null {
    if (!this.config.enableCache) return null;

    const key = this.getCacheKey(config);
    const entry = this.cache.get(key);
    
    if (!entry) return null;
    
    const isExpired = Date.now() - entry.timestamp > entry.ttl;
    if (isExpired) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data;
  }

  private cleanExpiredCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
      }
    }
  }

  // Request deduplication
  private async deduplicateRequest<T>(key: string, requestFn: () => Promise<T>): Promise<T> {
    if (this.requestQueue.has(key)) {
      return this.requestQueue.get(key)!;
    }

    const promise = requestFn().finally(() => {
      this.requestQueue.delete(key);
    });

    this.requestQueue.set(key, promise);
    return promise;
  }

  // Public methods for making requests
  protected async get<T = any>(
    url: string, 
    params?: Record<string, any>, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    const requestConfig = { ...config, params };
    
    // Check cache first
    const cached = this.getCachedResponse({ method: 'get', url, ...requestConfig });
    if (cached) {
      return cached;
    }

    // Deduplicate identical requests
    const dedupeKey = this.getCacheKey({ method: 'get', url, params });
    
    return this.deduplicateRequest(dedupeKey, async () => {
      const response = await this.client.get<ApiResponse<T>>(url, requestConfig);
      
      if (!response.data.success) {
        throw new ApiError(
          response.data.error?.message || 'Request failed',
          response.data.error?.code || 'REQUEST_FAILED'
        );
      }
      
      return response.data.data as T;
    });
  }

  protected async post<T = any>(
    url: string, 
    data?: any, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.post<ApiResponse<T>>(url, data, config);
    
    if (!response.data.success) {
      throw new ApiError(
        response.data.error?.message || 'Request failed',
        response.data.error?.code || 'REQUEST_FAILED'
      );
    }
    
    return response.data.data as T;
  }

  protected async put<T = any>(
    url: string, 
    data?: any, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.put<ApiResponse<T>>(url, data, config);
    
    if (!response.data.success) {
      throw new ApiError(
        response.data.error?.message || 'Request failed',
        response.data.error?.code || 'REQUEST_FAILED'
      );
    }
    
    return response.data.data as T;
  }

  protected async patch<T = any>(
    url: string, 
    data?: any, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.patch<ApiResponse<T>>(url, data, config);
    
    if (!response.data.success) {
      throw new ApiError(
        response.data.error?.message || 'Request failed',
        response.data.error?.code || 'REQUEST_FAILED'
      );
    }
    
    return response.data.data as T;
  }

  protected async delete<T = any>(
    url: string, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.delete<ApiResponse<T>>(url, config);
    
    if (!response.data.success) {
      throw new ApiError(
        response.data.error?.message || 'Request failed',
        response.data.error?.code || 'REQUEST_FAILED'
      );
    }
    
    return response.data.data as T;
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.get('/health', { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  // Clear cache
  clearCache(): void {
    this.cache.clear();
  }

  // Get cache stats
  getCacheStats() {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.entries()).map(([key, entry]) => ({
        key,
        timestamp: entry.timestamp,
        ttl: entry.ttl,
        age: Date.now() - entry.timestamp,
      })),
    };
  }
}