/**
 * EntityHighlight Component Tests
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { EntityHighlight } from './EntityHighlight';
import type { NeuralEntity } from '../../types/neural';

describe('EntityHighlight', () => {
  const mockEntity: NeuralEntity = {
    id: 'test-entity',
    text: 'Test Entity',
    type: 'PERSON',
    confidence: 0.9,
    positions: [{ start: 0, end: 11 }],
    metadata: {
      description: 'Test description',
      aliases: ['Alias1', 'Alias2']
    }
  };

  it('renders without crashing', () => {
    render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
      />
    );
  });

  it('renders correct number of highlights for multiple positions', () => {
    const multiPosEntity: NeuralEntity = {
      ...mockEntity,
      positions: [
        { start: 0, end: 5 },
        { start: 10, end: 15 },
        { start: 20, end: 25 }
      ]
    };

    const { container } = render(
      <EntityHighlight
        entity={multiPosEntity}
        color="rgba(0, 212, 255, 0.3)"
      />
    );

    const highlights = container.querySelectorAll('[data-entity-id="test-entity"]');
    expect(highlights).toHaveLength(3);
  });

  it('applies correct data attributes', () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]');
    expect(highlight).toHaveAttribute('data-entity-id', 'test-entity');
    expect(highlight).toHaveAttribute('data-entity-type', 'PERSON');
    expect(highlight).toHaveAttribute('data-confidence', '0.9');
  });

  it('shows tooltip on hover when showTooltip is true', async () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        showTooltip={true}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    expect(highlight).toBeTruthy();

    fireEvent.mouseEnter(highlight!);

    await waitFor(() => {
      const tooltip = container.querySelector('.tooltip');
      expect(tooltip).toBeInTheDocument();
    });
  });

  it('does not show tooltip when showTooltip is false', () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        showTooltip={false}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    fireEvent.mouseEnter(highlight!);

    const tooltip = container.querySelector('.tooltip');
    expect(tooltip).not.toBeInTheDocument();
  });

  it('calls onClick handler when clicked', () => {
    const onClickMock = jest.fn();

    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        onClick={onClickMock}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    fireEvent.click(highlight!);

    expect(onClickMock).toHaveBeenCalledWith(mockEntity);
    expect(onClickMock).toHaveBeenCalledTimes(1);
  });

  it('displays entity type in tooltip', async () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        showTooltip={true}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    fireEvent.mouseEnter(highlight!);

    await waitFor(() => {
      expect(screen.getByText('PERSON')).toBeInTheDocument();
    });
  });

  it('displays confidence score in tooltip', async () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        showTooltip={true}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    fireEvent.mouseEnter(highlight!);

    await waitFor(() => {
      expect(screen.getByText('90%')).toBeInTheDocument();
    });
  });

  it('displays description in tooltip when available', async () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        showTooltip={true}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    fireEvent.mouseEnter(highlight!);

    await waitFor(() => {
      expect(screen.getByText('Test description')).toBeInTheDocument();
    });
  });

  it('displays aliases in tooltip when available', async () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        showTooltip={true}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    fireEvent.mouseEnter(highlight!);

    await waitFor(() => {
      expect(screen.getByText(/Alias1, Alias2/)).toBeInTheDocument();
    });
  });

  it('applies custom color style', () => {
    const customColor = 'rgba(255, 0, 0, 0.5)';

    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color={customColor}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    expect(highlight).toHaveStyle({ backgroundColor: customColor });
  });

  it('shows cursor pointer when onClick is provided', () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
        onClick={() => {}}
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    expect(highlight).toHaveStyle({ cursor: 'pointer' });
  });

  it('shows default cursor when onClick is not provided', () => {
    const { container } = render(
      <EntityHighlight
        entity={mockEntity}
        color="rgba(0, 212, 255, 0.3)"
      />
    );

    const highlight = container.querySelector('[data-entity-id="test-entity"]') as HTMLElement;
    expect(highlight).toHaveStyle({ cursor: 'default' });
  });
});