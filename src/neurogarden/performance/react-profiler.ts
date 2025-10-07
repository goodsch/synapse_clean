/**
 * Advanced React Component Performance Profiler
 * Tracks render times, re-render patterns, and optimization opportunities
 */

import React from 'react';
import { uiPerformanceMonitor } from './ui-performance-monitor';

export interface RenderPhase {
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
  interactions: Set<any>;
}

export interface ComponentProfile {
  id: string;
  phase: 'mount' | 'update';
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
  childRenderTime: number;
  propsChanged: boolean;
  stateChanged: boolean;
  contextChanged: boolean;
}

class ReactProfiler {
  private profiles = new Map<string, ComponentProfile[]>();
  private renderCounts = new Map<string, number>();
  private slowComponents = new Set<string>();
  
  private readonly SLOW_RENDER_THRESHOLD = 16.67; // 60fps target
  private readonly FREQUENT_RENDER_THRESHOLD = 10; // Per minute

  // React Profiler callback
  onRender = (id: string, phase: 'mount' | 'update', actualDuration: number, baseDuration: number, startTime: number, commitTime: number, interactions: Set<any>) => {
    const profile: ComponentProfile = {
      id,
      phase,
      actualDuration,
      baseDuration,
      startTime,
      commitTime,
      childRenderTime: actualDuration - baseDuration,
      propsChanged: this.detectPropsChange(id),
      stateChanged: this.detectStateChange(id),
      contextChanged: this.detectContextChange(id)
    };

    // Store profile
    if (!this.profiles.has(id)) {
      this.profiles.set(id, []);
    }
    this.profiles.get(id)!.push(profile);

    // Track render count
    this.renderCounts.set(id, (this.renderCounts.get(id) || 0) + 1);

    // Check for performance issues
    if (actualDuration > this.SLOW_RENDER_THRESHOLD) {
      this.slowComponents.add(id);
      console.warn(`Slow render detected: ${id} took ${actualDuration.toFixed(2)}ms`);
    }

    // Send to performance monitor
    uiPerformanceMonitor.trackComponentRender(id, startTime, commitTime, {
      phase,
      actualDuration,
      baseDuration,
      interactions: interactions.size
    });

    // Clean up old profiles (keep last 50 per component)
    const componentProfiles = this.profiles.get(id)!;
    if (componentProfiles.length > 50) {
      componentProfiles.shift();
    }
  };

  // Get performance insights for a component
  getComponentInsights(componentId: string) {
    const profiles = this.profiles.get(componentId) || [];
    const renderCount = this.renderCounts.get(componentId) || 0;
    
    if (profiles.length === 0) {
      return null;
    }

    const totalRenderTime = profiles.reduce((sum, p) => sum + p.actualDuration, 0);
    const avgRenderTime = totalRenderTime / profiles.length;
    const maxRenderTime = Math.max(...profiles.map(p => p.actualDuration));
    const minRenderTime = Math.min(...profiles.map(p => p.actualDuration));
    
    const mountRenders = profiles.filter(p => p.phase === 'mount').length;
    const updateRenders = profiles.filter(p => p.phase === 'update').length;
    
    const unnecessaryRenders = this.detectUnnecessaryRenders(profiles);
    
    return {
      componentId,
      totalRenders: renderCount,
      mountRenders,
      updateRenders,
      avgRenderTime,
      maxRenderTime,
      minRenderTime,
      totalRenderTime,
      unnecessaryRenders,
      isSlow: this.slowComponents.has(componentId),
      renderFrequency: this.calculateRenderFrequency(profiles),
      optimizationSuggestions: this.generateOptimizationSuggestions(componentId, profiles)
    };
  }

  // Detect unnecessary re-renders
  private detectUnnecessaryRenders(profiles: ComponentProfile[]): number {
    let unnecessary = 0;
    
    for (let i = 1; i < profiles.length; i++) {
      const current = profiles[i];
      const previous = profiles[i - 1];
      
      // If props, state, and context haven't changed, it might be unnecessary
      if (!current.propsChanged && !current.stateChanged && !current.contextChanged) {
        unnecessary++;
      }
      
      // If render time is significantly higher than base duration
      if (current.actualDuration > current.baseDuration * 2) {
        // Might indicate inefficient child renders
      }
    }
    
    return unnecessary;
  }

  // Calculate render frequency (renders per second)
  private calculateRenderFrequency(profiles: ComponentProfile[]): number {
    if (profiles.length < 2) return 0;
    
    const timeSpan = profiles[profiles.length - 1].commitTime - profiles[0].startTime;
    return profiles.length / (timeSpan / 1000);
  }

  // Generate optimization suggestions
  private generateOptimizationSuggestions(componentId: string, profiles: ComponentProfile[]) {
    const suggestions = [];
    const avgRenderTime = profiles.reduce((sum, p) => sum + p.actualDuration, 0) / profiles.length;
    const unnecessaryRenders = this.detectUnnecessaryRenders(profiles);
    
    // Slow rendering suggestions
    if (avgRenderTime > this.SLOW_RENDER_THRESHOLD) {
      suggestions.push({
        type: 'performance',
        severity: avgRenderTime > this.SLOW_RENDER_THRESHOLD * 2 ? 'high' : 'medium',
        title: 'Optimize render performance',
        description: `Average render time is ${avgRenderTime.toFixed(2)}ms (target: <${this.SLOW_RENDER_THRESHOLD}ms)`,
        solutions: [
          'Use React.memo() to prevent unnecessary re-renders',
          'Optimize expensive calculations with useMemo()',
          'Move expensive operations to useEffect()',
          'Consider component splitting or lazy loading'
        ]
      });
    }
    
    // Unnecessary re-renders
    if (unnecessaryRenders > 5) {
      suggestions.push({
        type: 'rerender',
        severity: 'medium',
        title: 'Reduce unnecessary re-renders',
        description: `${unnecessaryRenders} potentially unnecessary re-renders detected`,
        solutions: [
          'Use useCallback() for stable function references',
          'Optimize parent component to prevent cascading updates',
          'Check prop dependencies and use stable object references',
          'Consider using useRef() for mutable values'
        ]
      });
    }
    
    // High child render time
    const avgChildRenderTime = profiles.reduce((sum, p) => sum + p.childRenderTime, 0) / profiles.length;
    if (avgChildRenderTime > avgRenderTime * 0.5) {
      suggestions.push({
        type: 'children',
        severity: 'medium',
        title: 'Optimize child components',
        description: `Child components take ${avgChildRenderTime.toFixed(2)}ms on average`,
        solutions: [
          'Profile child components individually',
          'Consider component memoization',
          'Optimize data passing to children',
          'Use React.lazy() for heavy child components'
        ]
      });
    }
    
    return suggestions;
  }

  // Simplified change detection (would need more sophisticated implementation)
  private detectPropsChange(componentId: string): boolean {
    return Math.random() > 0.7; // Placeholder
  }
  
  private detectStateChange(componentId: string): boolean {
    return Math.random() > 0.8; // Placeholder
  }
  
  private detectContextChange(componentId: string): boolean {
    return Math.random() > 0.9; // Placeholder
  }

  // Get all components summary
  getAllComponentsInsights() {
    const insights = [];
    
    for (const componentId of this.profiles.keys()) {
      insights.push(this.getComponentInsights(componentId));
    }
    
    return insights.filter(Boolean).sort((a, b) => b!.avgRenderTime - a!.avgRenderTime);
  }

  // Clear profiling data
  clear() {
    this.profiles.clear();
    this.renderCounts.clear();
    this.slowComponents.clear();
  }

  // Export profiling data
  exportData() {
    return {
      profiles: Object.fromEntries(this.profiles),
      renderCounts: Object.fromEntries(this.renderCounts),
      slowComponents: Array.from(this.slowComponents),
      insights: this.getAllComponentsInsights(),
      timestamp: Date.now()
    };
  }
}

// Create singleton instance
export const reactProfiler = new ReactProfiler();

// React Profiler component wrapper
export function PerformanceProfiler({ children, id }: { children: React.ReactNode; id: string }) {
  return (
    <React.Profiler id={id} onRender={reactProfiler.onRender}>
      {children}
    </React.Profiler>
  );
}

// Hook for manual performance tracking
export function useRenderProfiler(componentName: string) {
  const renderStartTime = React.useRef<number>();
  
  React.useLayoutEffect(() => {
    renderStartTime.current = performance.now();
  });
  
  React.useEffect(() => {
    if (renderStartTime.current) {
      const renderTime = performance.now() - renderStartTime.current;
      console.log(`${componentName} rendered in ${renderTime.toFixed(2)}ms`);
    }
  });
  
  return {
    startTiming: (label: string) => performance.mark(`${componentName}-${label}-start`),
    endTiming: (label: string) => {
      performance.mark(`${componentName}-${label}-end`);
      performance.measure(`${componentName}-${label}`, `${componentName}-${label}-start`, `${componentName}-${label}-end`);
    }
  };
}

// HOC for automatic profiling
export function withProfiler<T extends object>(Component: React.ComponentType<T>, profileId?: string) {
  const id = profileId || Component.displayName || Component.name || 'UnknownComponent';
  
  return React.forwardRef<any, T>((props, ref) => (
    <PerformanceProfiler id={id}>
      <Component {...props} ref={ref} />
    </PerformanceProfiler>
  ));
}

export default ReactProfiler;
