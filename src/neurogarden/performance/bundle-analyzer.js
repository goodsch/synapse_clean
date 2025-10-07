/**
 * Bundle Analysis Configuration for Performance Optimization
 * Analyzes bundle sizes, identifies optimization opportunities
 */

import { defineConfig } from 'vite'
import { BundleAnalyzerPlugin } from 'webpack-bundle-analyzer'

export const bundleAnalyzerConfig = defineConfig({
  plugins: [
    BundleAnalyzerPlugin({
      analyzerMode: 'static',
      openAnalyzer: false,
      reportFilename: 'bundle-report.html'
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Core Vue dependencies
          vue: ['vue', 'vue-router', 'pinia'],
          
          // UI components and styling
          ui: ['@headlessui/vue', '@heroicons/vue', 'vue-toastification'],
          
          // Data visualization
          d3: ['d3'],
          
          // HTTP and utilities
          utils: ['axios'],
          
          // Large third-party libraries
          vendor: []
        }
      }
    },
    
    // Performance optimizations
    target: 'es2015',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log']
      }
    },
    
    // Chunk size warnings
    chunkSizeWarningLimit: 600,
    
    // Source maps for debugging
    sourcemap: false // Disable in production
  }
})

// Performance budget configuration
export const performanceBudgets = {
  maxBundleSize: 1000, // KB
  maxChunkSize: 250,   // KB
  maxAssetSize: 500,   // KB
  maxInitialLoadTime: 3000, // ms
  targetMetrics: {
    firstContentfulPaint: 1500, // ms
    largestContentfulPaint: 2500, // ms
    cumulativeLayoutShift: 0.1,
    firstInputDelay: 100 // ms
  }
}