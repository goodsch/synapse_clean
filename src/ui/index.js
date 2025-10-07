/**
 * Synapse UI Library
 * Main entry point for all UI components, hooks, and utilities
 */

// Components
export * from './components';
import * as Components from './components';

// Hooks
export * from './hooks';
import * as Hooks from './hooks';

// Utils
export * from './utils';
import * as Utils from './utils';

// Main exports grouped by category
export {
  Components,
  Hooks,
  Utils
};

// Default export with everything
export default {
  Components,
  Hooks,
  Utils,
  
  // Direct component access
  ...Components,
  
  // Direct hook access
  ...Hooks,
  
  // Direct utility access
  ...Utils
};

// Version info
export const VERSION = '1.0.0';
export const LIBRARY_NAME = 'Synapse UI';