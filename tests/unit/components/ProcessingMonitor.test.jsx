/**
 * ProcessingMonitor Component Tests
 * Tests real-time processing status monitoring and system health display
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ProcessingMonitor } from '../../../src/ui/components/ProcessingMonitor';
import { useProcessingStatus } from '../../../src/ui/hooks/useProcessingStatus';
import { useSystemHealth } from '../../../src/ui/hooks/useSystemHealth';
import { useWebSocket } from '../../../src/ui/hooks/useWebSocket';
import testData from '../../fixtures/testData';

// Mock hooks
jest.mock('../../../src/ui/hooks/useProcessingStatus');
jest.mock('../../../src/ui/hooks/useSystemHealth');
jest.mock('../../../src/ui/hooks/useWebSocket');

describe('ProcessingMonitor Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Default mock implementations
    useProcessingStatus.mockReturnValue({
      processingTasks: [testData.processingResults.success],
      activeTasks: [testData.processingResults.processing],
      queuedTasks: [],
      completedTasks: [testData.processingResults.success],
      failedTasks: [],
      totalProcessed: 10,
      averageProcessingTime: 15000,
      loading: false,
      error: null
    });

    useSystemHealth.mockReturnValue({
      systemHealth: { status: 'healthy' },
      cpuUsage: 0.35,
      memoryUsage: 0.60,
      diskUsage: 0.45,
      networkStats: { inbound: 1000, outbound: 500 },
      databaseStatus: {
        postgres: 'connected',
        neo4j: 'connected',
        qdrant: 'connected',
        redis: 'connected'
      }
    });

    useWebSocket.mockReturnValue({
      messages: [],
      connectionStatus: 'connected'
    });
  });

  describe('Rendering', () => {
    test('renders component without crashing', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByText(/processing monitor/i)).toBeInTheDocument();
    });

    test('displays active tasks count', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByText(/active:/i)).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    test('displays system health status', () => {
      render(<ProcessingMonitor showSystemHealth={true} />);
      expect(screen.getByText(/healthy/i)).toBeInTheDocument();
    });

    test('hides system health when disabled', () => {
      render(<ProcessingMonitor showSystemHealth={false} />);
      expect(screen.queryByText(/cpu usage/i)).not.toBeInTheDocument();
    });

    test('renders in compact mode', () => {
      const { container } = render(<ProcessingMonitor compact={true} />);
      expect(container.firstChild).toHaveClass('compact');
    });

    test('applies custom className', () => {
      const { container } = render(<ProcessingMonitor className="custom-class" />);
      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('Processing Status', () => {
    test('displays processing tasks', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByText(/doc-001/i)).toBeInTheDocument();
    });

    test('shows progress for active tasks', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByText(/45%/i)).toBeInTheDocument();
    });

    test('displays completed tasks count', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByText(/completed:/i)).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    test('shows error state for failed tasks', () => {
      useProcessingStatus.mockReturnValue({
        processingTasks: [],
        activeTasks: [],
        queuedTasks: [],
        completedTasks: [],
        failedTasks: [testData.processingResults.error],
        totalProcessed: 10,
        averageProcessingTime: 15000,
        loading: false,
        error: null
      });

      render(<ProcessingMonitor />);
      expect(screen.getByText(/failed:/i)).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    test('displays average processing time', () => {
      render(<ProcessingMonitor showMetrics={true} />);
      expect(screen.getByText(/average time:/i)).toBeInTheDocument();
      expect(screen.getByText(/15\.0s/i)).toBeInTheDocument();
    });
  });

  describe('System Health', () => {
    test('displays CPU usage', () => {
      render(<ProcessingMonitor showSystemHealth={true} />);
      expect(screen.getByText(/cpu:/i)).toBeInTheDocument();
      expect(screen.getByText(/35%/i)).toBeInTheDocument();
    });

    test('displays memory usage', () => {
      render(<ProcessingMonitor showSystemHealth={true} />);
      expect(screen.getByText(/memory:/i)).toBeInTheDocument();
      expect(screen.getByText(/60%/i)).toBeInTheDocument();
    });

    test('displays database status', () => {
      render(<ProcessingMonitor showSystemHealth={true} />);
      expect(screen.getByText(/postgres/i)).toBeInTheDocument();
      expect(screen.getByText(/connected/i)).toBeInTheDocument();
    });

    test('shows unhealthy status with warning', () => {
      useSystemHealth.mockReturnValue({
        systemHealth: { status: 'unhealthy' },
        cpuUsage: 0.95,
        memoryUsage: 0.90,
        diskUsage: 0.85,
        networkStats: { inbound: 1000, outbound: 500 },
        databaseStatus: {
          postgres: 'disconnected',
          neo4j: 'connected',
          qdrant: 'connected',
          redis: 'connected'
        }
      });

      render(<ProcessingMonitor showSystemHealth={true} />);
      expect(screen.getByText(/unhealthy/i)).toBeInTheDocument();
    });
  });

  describe('Real-time Updates', () => {
    test('updates when WebSocket message received', async () => {
      const { rerender } = render(<ProcessingMonitor />);

      useWebSocket.mockReturnValue({
        messages: [testData.websocketEvents.processingProgress],
        connectionStatus: 'connected'
      });

      rerender(<ProcessingMonitor />);

      await waitFor(() => {
        expect(screen.getByText(/50%/i)).toBeInTheDocument();
      });
    });

    test('shows connection status', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByText(/connected/i)).toBeInTheDocument();
    });

    test('displays disconnected status', () => {
      useWebSocket.mockReturnValue({
        messages: [],
        connectionStatus: 'disconnected'
      });

      render(<ProcessingMonitor />);
      expect(screen.getByText(/disconnected/i)).toBeInTheDocument();
    });
  });

  describe('User Interactions', () => {
    test('toggles section expansion', () => {
      render(<ProcessingMonitor />);

      const expandBtn = screen.getByRole('button', { name: /expand/i });
      fireEvent.click(expandBtn);

      expect(screen.queryByText(/details/i)).toBeInTheDocument();
    });

    test('filters tasks by status', () => {
      render(<ProcessingMonitor />);

      const filterSelect = screen.getByLabelText(/filter/i);
      fireEvent.change(filterSelect, { target: { value: 'completed' } });

      expect(filterSelect.value).toBe('completed');
    });

    test('toggles auto-scroll', () => {
      render(<ProcessingMonitor showLogs={true} />);

      const autoScrollCheckbox = screen.getByLabelText(/auto scroll/i);
      fireEvent.click(autoScrollCheckbox);

      expect(autoScrollCheckbox.checked).toBe(false);
    });
  });

  describe('Callbacks', () => {
    test('calls onStatusChange when status updates', async () => {
      const onStatusChange = jest.fn();
      render(<ProcessingMonitor onStatusChange={onStatusChange} />);

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith(
          expect.objectContaining({
            activeTasks: 1,
            queuedTasks: 0,
            systemHealth: 'healthy'
          })
        );
      });
    });

    test('calls onError when error occurs', async () => {
      const onError = jest.fn();
      useProcessingStatus.mockReturnValue({
        processingTasks: [],
        activeTasks: [],
        queuedTasks: [],
        completedTasks: [],
        failedTasks: [],
        totalProcessed: 0,
        averageProcessingTime: 0,
        loading: false,
        error: new Error('Test error')
      });

      render(<ProcessingMonitor onError={onError} />);

      await waitFor(() => {
        expect(onError).toHaveBeenCalledWith(expect.any(Error));
      });
    });
  });

  describe('Loading States', () => {
    test('displays loading indicator', () => {
      useProcessingStatus.mockReturnValue({
        processingTasks: [],
        activeTasks: [],
        queuedTasks: [],
        completedTasks: [],
        failedTasks: [],
        totalProcessed: 0,
        averageProcessingTime: 0,
        loading: true,
        error: null
      });

      render(<ProcessingMonitor />);
      expect(screen.getByText(/loading/i)).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    test('has proper ARIA labels', () => {
      render(<ProcessingMonitor />);
      expect(screen.getByRole('region', { name: /processing monitor/i })).toBeInTheDocument();
    });

    test('status indicators have accessible text', () => {
      render(<ProcessingMonitor />);
      const healthStatus = screen.getByText(/healthy/i);
      expect(healthStatus.closest('[role="status"]')).toBeInTheDocument();
    });

    test('supports keyboard navigation', () => {
      render(<ProcessingMonitor />);
      const firstButton = screen.getAllByRole('button')[0];
      expect(firstButton).toHaveAttribute('tabIndex');
    });
  });

  describe('Performance', () => {
    test('handles high-frequency updates efficiently', async () => {
      const startTime = performance.now();
      const { rerender } = render(<ProcessingMonitor refreshInterval={100} />);

      // Simulate multiple rapid updates
      for (let i = 0; i < 10; i++) {
        useProcessingStatus.mockReturnValue({
          processingTasks: [{ ...testData.processingResults.processing, progress: i * 0.1 }],
          activeTasks: [{ ...testData.processingResults.processing, progress: i * 0.1 }],
          queuedTasks: [],
          completedTasks: [],
          failedTasks: [],
          totalProcessed: i,
          averageProcessingTime: 15000,
          loading: false,
          error: null
        });
        rerender(<ProcessingMonitor refreshInterval={100} />);
      }

      const updateTime = performance.now() - startTime;
      expect(updateTime).toBeLessThan(1000); // Should handle 10 updates in under 1 second
    });
  });
});