/**
 * Search-Knowledge Graph Accessibility Tests
 *
 * Tests WCAG 2.1 AA compliance for integrated search and graph features:
 * - Screen reader compatibility
 * - Keyboard navigation
 * - Focus management
 * - ARIA attributes
 * - Color contrast
 * - Alternative text
 *
 * Framework: Jest + jest-axe
 * SYNAP-57 & SYNAP-58 Integration
 */

import { describe, it, expect, beforeEach, vi } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import { axe, toHaveNoViolations } from 'jest-axe';
import SearchView from '@/views/SearchView.vue';
import KnowledgeGraphView from '@/views/KnowledgeGraphView.vue';

expect.extend(toHaveNoViolations);

// Mock API
vi.mock('@/services/api');

describe('Search-Graph Accessibility Integration', () => {
  let pinia;
  let router;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);

    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/search', component: SearchView },
        { path: '/knowledge-graph', component: KnowledgeGraphView }
      ]
    });
  });

  describe('WCAG 2.1 AA Compliance', () => {
    it('Search view should have no accessibility violations', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const results = await axe(wrapper.element);
      expect(results).toHaveNoViolations();
    });

    it('Knowledge graph view should have no accessibility violations', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const results = await axe(wrapper.element);
      expect(results).toHaveNoViolations();
    });

    it('Integrated search-graph view should have no violations', async () => {
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const results = await axe(wrapper.element);
      expect(results).toHaveNoViolations();
    });
  });

  describe('Screen Reader Compatibility', () => {
    it('Search results should have proper ARIA labels', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Search results container
      const resultsContainer = wrapper.find('[data-testid="search-results"]');
      expect(resultsContainer.attributes('role')).toBe('list');
      expect(resultsContainer.attributes('aria-label')).toBe('Search results');

      // Individual results
      const results = wrapper.findAll('[data-testid="search-result-item"]');
      results.forEach(result => {
        expect(result.attributes('role')).toBe('listitem');
        expect(result.attributes('aria-labelledby')).toBeTruthy();
      });
    });

    it('Graph navigation should announce state changes', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Live region for announcements
      const liveRegion = wrapper.find('[aria-live="polite"]');
      expect(liveRegion.exists()).toBe(true);
      expect(liveRegion.attributes('aria-atomic')).toBe('true');

      // Simulate node selection
      await wrapper.vm.selectNode({ id: 'node-1', label: 'Test Node' });
      await wrapper.vm.$nextTick();

      expect(liveRegion.text()).toContain('Selected node: Test Node');
    });

    it('Navigation between search and graph should be announced', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // ARIA live region for route changes
      const navAnnouncement = wrapper.find('[data-testid="nav-announcement"]');
      expect(navAnnouncement.attributes('aria-live')).toBe('assertive');

      // Navigate to graph
      await router.push('/knowledge-graph');
      await wrapper.vm.$nextTick();

      expect(navAnnouncement.text()).toContain('Navigated to knowledge graph');
    });

    it('Search-to-graph context should be communicated to screen readers', async () => {
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'neural networks' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Context banner
      const contextBanner = wrapper.find('[data-testid="context-banner"]');
      expect(contextBanner.attributes('role')).toBe('region');
      expect(contextBanner.attributes('aria-label')).toContain('From search: neural networks');
    });
  });

  describe('Keyboard Navigation', () => {
    it('Should navigate from search to graph using keyboard', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      // Tab to "View in Graph" button
      const graphButton = wrapper.find('[data-testid="view-graph-button"]');
      graphButton.element.focus();

      expect(document.activeElement).toBe(graphButton.element);

      // Press Enter to navigate
      await graphButton.trigger('keydown.enter');

      // Should navigate
      expect(router.currentRoute.value.path).toBe('/knowledge-graph');

      wrapper.unmount();
    });

    it('Should support keyboard shortcuts across features', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      // Ctrl+G to view graph
      await wrapper.trigger('keydown', {
        key: 'g',
        ctrlKey: true
      });

      expect(router.currentRoute.value.path).toBe('/knowledge-graph');

      // Ctrl+S to return to search
      await wrapper.trigger('keydown', {
        key: 's',
        ctrlKey: true
      });

      expect(router.currentRoute.value.path).toBe('/search');

      wrapper.unmount();
    });

    it('Tab order should be logical when navigating between features', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      // Get all focusable elements
      const focusable = wrapper.findAll('[tabindex]:not([tabindex="-1"]), button, a, input, select, textarea');

      // Verify tab order
      const tabIndices = focusable.map(el => parseInt(el.attributes('tabindex') || '0'));
      const sortedIndices = [...tabIndices].sort((a, b) => a - b);

      expect(tabIndices).toEqual(sortedIndices);

      wrapper.unmount();
    });

    it('Focus should be managed when returning from graph to search', async () => {
      await router.push('/search?q=test');
      await router.isReady();

      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      // Store focused element
      const searchInput = wrapper.find('[data-testid="search-input"]');
      searchInput.element.focus();

      // Navigate to graph
      await router.push('/knowledge-graph');
      await router.isReady();

      // Navigate back
      await router.push('/search?q=test');
      await router.isReady();
      await wrapper.vm.$nextTick();

      // Focus should be restored to search input
      expect(document.activeElement).toBe(searchInput.element);

      wrapper.unmount();
    });

    it('Skip links should be available for keyboard users', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Skip to main content link
      const skipLink = wrapper.find('[data-testid="skip-to-content"]');
      expect(skipLink.exists()).toBe(true);
      expect(skipLink.attributes('href')).toBe('#main-content');

      // Skip to graph link
      const skipToGraph = wrapper.find('[data-testid="skip-to-graph"]');
      expect(skipToGraph.exists()).toBe(true);
      expect(skipToGraph.attributes('href')).toContain('/knowledge-graph');
    });
  });

  describe('Focus Management', () => {
    it('Focus trap should work in graph modal from search', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      // Open graph preview modal
      await wrapper.find('[data-testid="graph-preview-button"]').trigger('click');
      await wrapper.vm.$nextTick();

      const modal = wrapper.find('[data-testid="graph-modal"]');
      expect(modal.exists()).toBe(true);

      // Get first and last focusable elements in modal
      const focusable = modal.findAll('button, [tabindex]:not([tabindex="-1"])');
      const firstElement = focusable[0].element;
      const lastElement = focusable[focusable.length - 1].element;

      // Tab from last element should cycle to first
      lastElement.focus();
      await wrapper.trigger('keydown.tab');

      expect(document.activeElement).toBe(firstElement);

      wrapper.unmount();
    });

    it('Focus should move to first result when search completes', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      // Perform search
      await wrapper.vm.performSearch('test');
      await wrapper.vm.$nextTick();

      // Focus should be on first result
      const firstResult = wrapper.find('[data-testid="search-result-item"]');
      expect(document.activeElement).toBe(firstResult.element);

      wrapper.unmount();
    });

    it('Focus should return to trigger when closing graph from search', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        },
        attachTo: document.body
      });

      const graphButton = wrapper.find('[data-testid="view-graph-button"]');
      graphButton.element.focus();

      // Open graph
      await graphButton.trigger('click');
      await wrapper.vm.$nextTick();

      // Close graph (simulate back button)
      await router.push('/search');
      await wrapper.vm.$nextTick();

      // Focus should return to trigger
      expect(document.activeElement).toBe(graphButton.element);

      wrapper.unmount();
    });
  });

  describe('ARIA Attributes', () => {
    it('Search results should have proper ARIA relationships', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const result = wrapper.find('[data-testid="search-result-item"]');

      // Title should be labeled by heading
      const title = result.find('[data-testid="result-title"]');
      expect(title.attributes('role')).toBe('heading');
      expect(title.attributes('aria-level')).toBe('2');

      // Snippet should be described by
      const snippet = result.find('[data-testid="result-snippet"]');
      expect(result.attributes('aria-describedby')).toContain(snippet.attributes('id'));

      // Graph button should describe relationship
      const graphButton = result.find('[data-testid="view-in-graph-button"]');
      expect(graphButton.attributes('aria-label')).toContain('View in knowledge graph');
    });

    it('Graph nodes should have ARIA labels describing connections', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const node = wrapper.find('[data-testid="graph-node"]');
      expect(node.attributes('role')).toBe('button');
      expect(node.attributes('aria-label')).toMatch(/node.*\d+ connections/i);

      // Selected state should be indicated
      await node.trigger('click');
      await wrapper.vm.$nextTick();

      expect(node.attributes('aria-selected')).toBe('true');
    });

    it('Breadcrumb navigation should use proper ARIA', async () => {
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const breadcrumbs = wrapper.find('[data-testid="breadcrumbs"]');
      expect(breadcrumbs.attributes('aria-label')).toBe('Breadcrumb navigation');

      // Current page should be aria-current
      const currentItem = breadcrumbs.find('[aria-current="page"]');
      expect(currentItem.exists()).toBe(true);
      expect(currentItem.text()).toContain('Knowledge Graph');
    });
  });

  describe('Color Contrast', () => {
    it('Search result highlights should meet contrast requirements', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const highlight = wrapper.find('[data-testid="search-highlight"]');
      const styles = window.getComputedStyle(highlight.element);

      // Extract colors
      const backgroundColor = styles.backgroundColor;
      const color = styles.color;

      // Calculate contrast ratio (simplified)
      const contrastRatio = calculateContrastRatio(color, backgroundColor);

      // Should meet WCAG AA for normal text (4.5:1)
      expect(contrastRatio).toBeGreaterThanOrEqual(4.5);
    });

    it('Graph node colors should have sufficient contrast', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const node = wrapper.find('[data-testid="graph-node"]');
      const styles = window.getComputedStyle(node.element);

      const fillColor = styles.fill;
      const strokeColor = styles.stroke;

      const contrastRatio = calculateContrastRatio(fillColor, strokeColor);

      // Should meet WCAG AA for UI components (3:1)
      expect(contrastRatio).toBeGreaterThanOrEqual(3);
    });

    it('Link colors should be distinguishable without color alone', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const link = wrapper.find('[data-testid="view-graph-button"]');

      // Should have underline or other visual indicator
      const styles = window.getComputedStyle(link.element);
      const hasUnderline = styles.textDecoration.includes('underline');
      const hasBorder = styles.borderWidth !== '0px';

      expect(hasUnderline || hasBorder).toBe(true);
    });
  });

  describe('Alternative Text', () => {
    it('Graph visualizations should have text alternatives', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Graph canvas should have aria-label
      const canvas = wrapper.find('[data-testid="graph-canvas"]');
      expect(canvas.attributes('aria-label')).toBeTruthy();
      expect(canvas.attributes('aria-label')).toContain('Knowledge graph visualization');

      // Text alternative for screen readers
      const textAlt = wrapper.find('[data-testid="graph-text-alternative"]');
      expect(textAlt.exists()).toBe(true);
      expect(textAlt.attributes('class')).toContain('sr-only');
    });

    it('Search result icons should have alt text', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const icon = wrapper.find('[data-testid="result-type-icon"]');
      expect(icon.attributes('aria-label')).toBeTruthy();
      expect(icon.attributes('role')).toBe('img');
    });
  });

  describe('Mobile Accessibility', () => {
    it('Touch targets should meet minimum size (44x44px)', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const buttons = wrapper.findAll('button');
      buttons.forEach(button => {
        const rect = button.element.getBoundingClientRect();
        expect(rect.width).toBeGreaterThanOrEqual(44);
        expect(rect.height).toBeGreaterThanOrEqual(44);
      });
    });

    it('Swipe gestures should have keyboard equivalents', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Swipe to navigate should have button alternative
      const backButton = wrapper.find('[data-testid="back-button"]');
      expect(backButton.exists()).toBe(true);
      expect(backButton.attributes('aria-label')).toContain('Back to search');
    });
  });
});

// Helper function for contrast ratio calculation
function calculateContrastRatio(color1, color2) {
  // Simplified calculation - in production, use a proper library
  const l1 = getRelativeLuminance(color1);
  const l2 = getRelativeLuminance(color2);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  return (lighter + 0.05) / (darker + 0.05);
}

function getRelativeLuminance(color) {
  // Parse RGB values and calculate luminance
  const rgb = color.match(/\d+/g).map(Number);
  const [r, g, b] = rgb.map(c => {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
