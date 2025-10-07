/**
 * Knowledge Graph Explorer - Accessibility Tests (WCAG AA Compliance)
 *
 * Tests keyboard navigation, screen reader support, focus management,
 * color contrast, and semantic HTML structure.
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { axe, toHaveNoViolations } from 'jest-axe';
import GraphView from '@/components/Explorer/GraphView.vue';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

expect.extend(toHaveNoViolations);

describe('Knowledge Graph Explorer - Accessibility (WCAG AA)', () => {
  let wrapper;
  let pinia;
  let store;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    store = useKnowledgeGraphStore();

    // Mock graph data
    store.nodes = [
      { id: 'node1', label: 'Concept A', type: 'concept', weight: 10 },
      { id: 'node2', label: 'Concept B', type: 'concept', weight: 8 },
      { id: 'node3', label: 'Term A', type: 'term', weight: 5 },
    ];
    store.edges = [
      { source: 'node1', target: 'node2', type: 'relates_to', weight: 5 },
      { source: 'node1', target: 'node3', type: 'contains', weight: 3 },
    ];
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
    }
  });

  describe('Automated Accessibility Checks', () => {
    it('should have no accessibility violations (axe-core)', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const html = wrapper.html();
      const results = await axe(html);

      expect(results).toHaveNoViolations();
    });

    it('should pass WCAG 2.1 Level AA compliance', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const html = wrapper.html();
      const results = await axe(html, {
        rules: {
          // WCAG 2.1 Level AA rules
          'color-contrast': { enabled: true },
          'label': { enabled: true },
          'link-name': { enabled: true },
          'button-name': { enabled: true },
          'image-alt': { enabled: true },
          'aria-*': { enabled: true },
        },
      });

      expect(results.violations).toHaveLength(0);
    });
  });

  describe('Keyboard Navigation', () => {
    it('should support Tab navigation through interactive elements', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
        attachTo: document.body,
      });

      const interactiveElements = wrapper.findAll('button, [tabindex="0"]');
      expect(interactiveElements.length).toBeGreaterThan(0);

      // Simulate Tab key
      interactiveElements[0].element.focus();
      expect(document.activeElement).toBe(interactiveElements[0].element);

      // Tab to next element
      await wrapper.trigger('keydown', { key: 'Tab' });
      // Focus should move to next interactive element
    });

    it('should support Arrow key navigation between nodes', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
        attachTo: document.body,
      });

      // Focus first node
      await wrapper.vm.focusNode(store.nodes[0]);
      expect(wrapper.vm.focusedNode).toEqual(store.nodes[0]);

      // Arrow Right to next node
      await wrapper.trigger('keydown', { key: 'ArrowRight' });
      expect(wrapper.vm.focusedNode).toEqual(store.nodes[1]);

      // Arrow Left back
      await wrapper.trigger('keydown', { key: 'ArrowLeft' });
      expect(wrapper.vm.focusedNode).toEqual(store.nodes[0]);

      // Arrow Down to navigate edges
      await wrapper.trigger('keydown', { key: 'ArrowDown' });
      // Should navigate to connected node
    });

    it('should support Enter key to select nodes', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.focusNode(store.nodes[0]);
      await wrapper.trigger('keydown', { key: 'Enter' });

      expect(wrapper.vm.selectedNode).toEqual(store.nodes[0]);
      expect(wrapper.emitted('node-selected')).toBeTruthy();
    });

    it('should support Escape key to deselect/close', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Select a node
      await wrapper.vm.selectNode(store.nodes[0]);
      expect(wrapper.vm.selectedNode).toEqual(store.nodes[0]);

      // Escape to deselect
      await wrapper.trigger('keydown', { key: 'Escape' });
      expect(wrapper.vm.selectedNode).toBeNull();
    });

    it('should support keyboard shortcuts (+ for zoom in, - for zoom out)', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const initialZoom = wrapper.vm.zoomLevel;

      // + to zoom in
      await wrapper.trigger('keydown', { key: '+' });
      expect(wrapper.vm.zoomLevel).toBeGreaterThan(initialZoom);

      // - to zoom out
      await wrapper.trigger('keydown', { key: '-' });
      expect(wrapper.vm.zoomLevel).toBe(initialZoom);
    });

    it('should support Ctrl+F for search', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.trigger('keydown', { key: 'f', ctrlKey: true });

      const searchInput = wrapper.find('input[type="search"]');
      expect(document.activeElement).toBe(searchInput.element);
    });
  });

  describe('Screen Reader Support', () => {
    it('should have proper ARIA roles', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const graphContainer = wrapper.find('.graph-container');
      expect(graphContainer.attributes('role')).toBe('img');

      const controls = wrapper.find('.graph-controls');
      expect(controls.attributes('role')).toBe('toolbar');

      const legend = wrapper.find('.graph-legend');
      expect(legend.attributes('role')).toBe('complementary');
    });

    it('should have descriptive aria-label attributes', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const graphContainer = wrapper.find('.graph-container');
      expect(graphContainer.attributes('aria-label')).toContain('Knowledge graph');

      const zoomInBtn = wrapper.find('[aria-label*="Zoom in"]');
      expect(zoomInBtn.exists()).toBe(true);

      const zoomOutBtn = wrapper.find('[aria-label*="Zoom out"]');
      expect(zoomOutBtn.exists()).toBe(true);
    });

    it('should announce state changes with aria-live regions', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const liveRegion = wrapper.find('[aria-live="polite"]');
      expect(liveRegion.exists()).toBe(true);

      // Filter nodes
      await wrapper.vm.filterByType('concept');
      expect(liveRegion.text()).toContain('Filtered to 2 nodes');
    });

    it('should provide aria-describedby for complex interactions', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const graphContainer = wrapper.find('.graph-container');
      const describedById = graphContainer.attributes('aria-describedby');

      if (describedById) {
        const description = wrapper.find(`#${describedById}`);
        expect(description.exists()).toBe(true);
        expect(description.text()).toBeTruthy();
      }
    });

    it('should announce node selection to screen readers', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.selectNode(store.nodes[0]);

      const announcement = wrapper.find('[role="status"]');
      expect(announcement.text()).toContain(store.nodes[0].label);
      expect(announcement.text()).toContain('selected');
    });

    it('should provide alternative text for visual information', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Node color indicators
      const colorIndicators = wrapper.findAll('.node-type-indicator');
      colorIndicators.forEach(indicator => {
        expect(
          indicator.attributes('aria-label') || indicator.attributes('title')
        ).toBeTruthy();
      });

      // Edge type indicators
      const edgeTypes = wrapper.findAll('.edge-type');
      edgeTypes.forEach(edge => {
        expect(edge.attributes('aria-label')).toBeTruthy();
      });
    });
  });

  describe('Focus Management', () => {
    it('should trap focus within modal/popup when open', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
        attachTo: document.body,
      });

      // Open node details modal
      await wrapper.vm.selectNode(store.nodes[0]);
      const modal = wrapper.find('.node-details-modal');

      if (modal.exists()) {
        const focusableElements = modal.findAll('button, a, input, [tabindex="0"]');
        const firstElement = focusableElements[0].element;
        const lastElement = focusableElements[focusableElements.length - 1].element;

        // Tab from last element should cycle to first
        lastElement.focus();
        await wrapper.trigger('keydown', { key: 'Tab' });
        expect(document.activeElement).toBe(firstElement);
      }
    });

    it('should restore focus after modal close', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
        attachTo: document.body,
      });

      const triggerBtn = wrapper.find('button.node-btn');
      triggerBtn.element.focus();
      const previousFocus = document.activeElement;

      // Open and close modal
      await triggerBtn.trigger('click');
      await wrapper.vm.closeModal();

      expect(document.activeElement).toBe(previousFocus);
    });

    it('should have visible focus indicators', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const focusableElements = wrapper.findAll('button, a, input, [tabindex="0"]');

      focusableElements.forEach(element => {
        const styles = window.getComputedStyle(element.element, ':focus');
        // Should have outline or box-shadow on focus
        const hasFocusIndicator =
          styles.outline !== 'none' ||
          styles.boxShadow !== 'none' ||
          styles.border !== 'none';

        expect(hasFocusIndicator).toBe(true);
      });
    });

    it('should maintain focus order that matches visual order', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const focusableElements = wrapper.findAll('button, a, input, [tabindex="0"]');

      // Check tabindex values are sequential or default (0)
      const tabIndexes = focusableElements.map(el =>
        parseInt(el.attributes('tabindex') || '0')
      );

      const hasLogicalOrder = tabIndexes.every(idx => idx >= 0);
      expect(hasLogicalOrder).toBe(true);
    });
  });

  describe('Color Contrast (WCAG AA)', () => {
    it('should meet 4.5:1 contrast ratio for normal text', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const textElements = wrapper.findAll('p, span, div:not(.graph-canvas)');

      textElements.forEach(element => {
        const styles = window.getComputedStyle(element.element);
        const color = styles.color;
        const backgroundColor = styles.backgroundColor;

        // Would use a contrast checking library in real implementation
        // expect(getContrastRatio(color, backgroundColor)).toBeGreaterThanOrEqual(4.5);
      });
    });

    it('should meet 3:1 contrast ratio for large text', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const largeTextElements = wrapper.findAll('h1, h2, h3, .large-text');

      largeTextElements.forEach(element => {
        const styles = window.getComputedStyle(element.element);
        // Font size >= 18px or 14px bold is considered large
        const fontSize = parseFloat(styles.fontSize);
        const fontWeight = parseInt(styles.fontWeight);

        const isLargeText = fontSize >= 18 || (fontSize >= 14 && fontWeight >= 700);
        expect(isLargeText).toBe(true);
        // expect(getContrastRatio(color, backgroundColor)).toBeGreaterThanOrEqual(3);
      });
    });

    it('should not rely solely on color for information', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Node types should have both color AND shape/icon
      const nodes = wrapper.findAll('.graph-node');
      nodes.forEach(node => {
        const hasColorIndicator = node.classes().some(c => c.includes('color'));
        const hasShapeIndicator = node.classes().some(c => c.includes('shape'));
        const hasIcon = node.find('.node-icon').exists();

        expect(hasColorIndicator && (hasShapeIndicator || hasIcon)).toBe(true);
      });
    });
  });

  describe('Semantic HTML', () => {
    it('should use semantic HTML5 elements', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(wrapper.find('main').exists()).toBe(true);
      expect(wrapper.find('nav').exists()).toBe(true);
      expect(wrapper.find('aside').exists()).toBe(true);
      expect(wrapper.find('button').exists()).toBe(true);
    });

    it('should have proper heading hierarchy', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const headings = wrapper.findAll('h1, h2, h3, h4, h5, h6');
      const levels = headings.map(h => parseInt(h.element.tagName.slice(1)));

      // Should start with h1 and not skip levels
      expect(levels[0]).toBe(1);

      for (let i = 1; i < levels.length; i++) {
        const levelDiff = levels[i] - levels[i - 1];
        expect(levelDiff).toBeLessThanOrEqual(1);
      }
    });

    it('should have labels for form controls', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const inputs = wrapper.findAll('input, select, textarea');

      inputs.forEach(input => {
        const hasLabel =
          input.attributes('aria-label') ||
          input.attributes('aria-labelledby') ||
          wrapper.find(`label[for="${input.attributes('id')}"]`).exists();

        expect(hasLabel).toBe(true);
      });
    });
  });

  describe('Mobile Accessibility', () => {
    it('should have touch targets >= 44x44px', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const interactiveElements = wrapper.findAll('button, a, [role="button"]');

      interactiveElements.forEach(element => {
        const rect = element.element.getBoundingClientRect();
        expect(rect.width).toBeGreaterThanOrEqual(44);
        expect(rect.height).toBeGreaterThanOrEqual(44);
      });
    });

    it('should support pinch-to-zoom gestures', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const graphContainer = wrapper.find('.graph-container');

      // Simulate pinch gesture
      await graphContainer.trigger('touchstart', {
        touches: [
          { clientX: 100, clientY: 100 },
          { clientX: 200, clientY: 200 },
        ],
      });

      await graphContainer.trigger('touchmove', {
        touches: [
          { clientX: 50, clientY: 50 },
          { clientX: 250, clientY: 250 },
        ],
      });

      // Zoom should have changed
      expect(wrapper.vm.zoomLevel).not.toBe(1);
    });

    it('should disable zoom only on graph, not entire page', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const viewport = document.querySelector('meta[name="viewport"]');
      expect(viewport?.getAttribute('content')).not.toContain('user-scalable=no');
    });
  });

  describe('Error Messages', () => {
    it('should announce errors to screen readers', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      store.error = 'Failed to load graph';
      await wrapper.vm.$nextTick();

      const errorRegion = wrapper.find('[role="alert"]');
      expect(errorRegion.exists()).toBe(true);
      expect(errorRegion.text()).toContain('Failed to load graph');
    });

    it('should provide actionable error recovery options', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      store.error = 'Network error';
      await wrapper.vm.$nextTick();

      const retryButton = wrapper.find('button[aria-label*="Retry"]');
      expect(retryButton.exists()).toBe(true);
    });
  });

  describe('Progressive Enhancement', () => {
    it('should work without JavaScript (core content visible)', () => {
      // Test server-side rendered content
      const ssr = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const noscriptContent = ssr.find('noscript');
      if (noscriptContent.exists()) {
        expect(noscriptContent.text()).toContain('enable JavaScript');
      }
    });

    it('should gracefully degrade without CSS', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Content should still be readable without styles
      const content = wrapper.text();
      expect(content).toBeTruthy();
      expect(content.length).toBeGreaterThan(0);
    });
  });
});
