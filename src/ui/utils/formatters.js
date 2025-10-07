/**
 * formatters.js - Utility functions for data formatting and display
 * Provides consistent formatting across UI components
 */

// Time and date formatting
export const formatDate = (date, options = {}) => {
  if (!date) return '-';
  
  const d = new Date(date);
  const now = new Date();
  const diffMs = now - d;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  const defaultOptions = {
    showRelative: true,
    showTime: true,
    locale: 'en-US'
  };
  
  const opts = { ...defaultOptions, ...options };
  
  // Show relative time for recent dates
  if (opts.showRelative) {
    if (diffMs < 60000) { // Less than 1 minute
      return 'Just now';
    } else if (diffMs < 3600000) { // Less than 1 hour
      const minutes = Math.floor(diffMs / 60000);
      return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
    } else if (diffMs < 86400000) { // Less than 1 day
      const hours = Math.floor(diffMs / 3600000);
      return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    } else if (diffDays < 7) { // Less than 1 week
      return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
    }
  }
  
  // Format absolute date
  const formatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  };
  
  if (opts.showTime) {
    formatOptions.hour = '2-digit';
    formatOptions.minute = '2-digit';
  }
  
  return d.toLocaleDateString(opts.locale, formatOptions);
};

export const formatDuration = (milliseconds) => {
  if (!milliseconds || milliseconds < 0) return '0ms';
  
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) {
    return `${days}d ${hours % 24}h`;
  } else if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else if (seconds > 0) {
    return `${seconds}s`;
  } else {
    return `${milliseconds}ms`;
  }
};

export const formatTime = (date, options = {}) => {
  if (!date) return '-';
  
  const d = new Date(date);
  const defaultOptions = {
    hour: '2-digit',
    minute: '2-digit',
    second: options.showSeconds ? '2-digit' : undefined,
    hour12: options.hour12 !== false
  };
  
  return d.toLocaleTimeString(options.locale || 'en-US', defaultOptions);
};

// Number formatting
export const formatNumber = (num, options = {}) => {
  if (num === null || num === undefined || isNaN(num)) return '0';
  
  const defaultOptions = {
    notation: 'standard',
    maximumFractionDigits: 2
  };
  
  const opts = { ...defaultOptions, ...options };
  
  // Use compact notation for large numbers
  if (Math.abs(num) >= 1000000 && opts.notation === 'standard') {
    opts.notation = 'compact';
  }
  
  return new Intl.NumberFormat('en-US', opts).format(num);
};

export const formatBytes = (bytes, decimals = 2) => {
  if (!bytes || bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];
  
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

export const formatPercentage = (value, total = 1, decimals = 1) => {
  if (!value || !total) return '0%';
  
  const percentage = (value / total) * 100;
  return `${percentage.toFixed(decimals)}%`;
};

export const formatCurrency = (amount, currency = 'USD', options = {}) => {
  if (amount === null || amount === undefined || isNaN(amount)) return '$0.00';
  
  const defaultOptions = {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  };
  
  const opts = { ...defaultOptions, ...options };
  
  return new Intl.NumberFormat('en-US', opts).format(amount);
};

// Text formatting
export const truncateText = (text, maxLength = 100, suffix = '...') => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  
  return text.substring(0, maxLength - suffix.length) + suffix;
};

export const capitalizeFirst = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

export const formatTitle = (str) => {
  if (!str) return '';
  
  return str
    .split(/[\s_-]+/)
    .map(word => capitalizeFirst(word))
    .join(' ');
};

export const formatSlug = (str) => {
  if (!str) return '';
  
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

// Status and UI formatting
export const getStageColor = (status) => {
  const colors = {
    pending: '#f59e0b',
    active: '#10b981',
    running: '#10b981',
    completed: '#059669',
    failed: '#ef4444',
    cancelled: '#8b5cf6',
    idle: '#6b7280'
  };
  
  return colors[status] || colors.idle;
};

export const getStatusIcon = (status) => {
  const icons = {
    pending: '⏳',
    active: '▶️',
    running: '▶️',
    completed: '✅',
    failed: '❌',
    cancelled: '⏹️',
    idle: '⭕',
    healthy: '✅',
    degraded: '⚠️',
    unhealthy: '❌'
  };
  
  return icons[status] || icons.idle;
};

export const formatConnectionStatus = (status) => {
  const statusMap = {
    connected: 'Connected',
    connecting: 'Connecting...',
    disconnected: 'Disconnected',
    error: 'Connection Error',
    reconnecting: 'Reconnecting...'
  };
  
  return statusMap[status] || 'Unknown';
};

// Data structure formatting
export const formatObjectAsTable = (obj, options = {}) => {
  if (!obj || typeof obj !== 'object') return [];
  
  const { exclude = [], include = null, formatKeys = true } = options;
  
  return Object.entries(obj)
    .filter(([key]) => {
      if (exclude.includes(key)) return false;
      if (include && !include.includes(key)) return false;
      return true;
    })
    .map(([key, value]) => ({
      key: formatKeys ? formatTitle(key) : key,
      value: formatValue(value),
      rawKey: key,
      rawValue: value
    }));
};

export const formatValue = (value, type = null) => {
  if (value === null || value === undefined) return '-';
  
  // Auto-detect type if not provided
  if (!type) {
    if (typeof value === 'number') {
      type = value % 1 === 0 ? 'integer' : 'number';
    } else if (typeof value === 'boolean') {
      type = 'boolean';
    } else if (value instanceof Date) {
      type = 'date';
    } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      type = 'date';
    } else {
      type = 'string';
    }
  }
  
  switch (type) {
    case 'number':
      return formatNumber(value);
    case 'integer':
      return formatNumber(value, { maximumFractionDigits: 0 });
    case 'percentage':
      return formatPercentage(value);
    case 'bytes':
      return formatBytes(value);
    case 'currency':
      return formatCurrency(value);
    case 'date':
      return formatDate(value);
    case 'time':
      return formatTime(value);
    case 'duration':
      return formatDuration(value);
    case 'boolean':
      return value ? 'Yes' : 'No';
    case 'string':
    default:
      return String(value);
  }
};

// Array formatting
export const formatList = (items, options = {}) => {
  if (!Array.isArray(items) || items.length === 0) return 'None';
  
  const {
    maxItems = 3,
    separator = ', ',
    finalSeparator = ' and ',
    moreText = 'more'
  } = options;
  
  if (items.length <= maxItems) {
    if (items.length === 1) return items[0];
    if (items.length === 2) return items.join(finalSeparator);
    return items.slice(0, -1).join(separator) + finalSeparator + items.slice(-1);
  }
  
  const displayed = items.slice(0, maxItems);
  const remaining = items.length - maxItems;
  return displayed.join(separator) + ` and ${remaining} ${moreText}`;
};

// Validation helpers
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const isValidUrl = (url) => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

// Utility exports
export default {
  // Time & Date
  formatDate,
  formatDuration,
  formatTime,
  
  // Numbers
  formatNumber,
  formatBytes,
  formatPercentage,
  formatCurrency,
  
  // Text
  truncateText,
  capitalizeFirst,
  formatTitle,
  formatSlug,
  
  // Status
  getStageColor,
  getStatusIcon,
  formatConnectionStatus,
  
  // Structures
  formatObjectAsTable,
  formatValue,
  formatList,
  
  // Validation
  isValidEmail,
  isValidUrl
};