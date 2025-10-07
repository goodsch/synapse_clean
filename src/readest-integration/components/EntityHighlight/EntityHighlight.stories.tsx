/**
 * EntityHighlight Storybook Stories
 */

import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { EntityHighlight } from './EntityHighlight';
import type { NeuralEntity } from '../../types/neural';

const meta: Meta<typeof EntityHighlight> = {
  title: 'Neural Overlay/EntityHighlight',
  component: EntityHighlight,
  parameters: {
    layout: 'padded',
    backgrounds: {
      default: 'dark',
      values: [
        { name: 'dark', value: '#0f0f23' },
        { name: 'light', value: '#ffffff' }
      ]
    }
  },
  tags: ['autodocs'],
  argTypes: {
    color: {
      control: 'color',
      description: 'Highlight background color'
    },
    showTooltip: {
      control: 'boolean',
      description: 'Show tooltip on hover'
    }
  }
};

export default meta;
type Story = StoryObj<typeof EntityHighlight>;

// Sample entities for stories
const personEntity: NeuralEntity = {
  id: 'entity-1',
  text: 'Albert Einstein',
  type: 'PERSON',
  confidence: 0.95,
  positions: [{ start: 0, end: 15 }],
  metadata: {
    description: 'Theoretical physicist who developed the theory of relativity',
    aliases: ['Einstein', 'A. Einstein']
  }
};

const locationEntity: NeuralEntity = {
  id: 'entity-2',
  text: 'Silicon Valley',
  type: 'LOCATION',
  confidence: 0.88,
  positions: [{ start: 0, end: 14 }],
  metadata: {
    description: 'Global center of technology and innovation'
  }
};

const conceptEntity: NeuralEntity = {
  id: 'entity-3',
  text: 'Machine Learning',
  type: 'CONCEPT',
  confidence: 0.92,
  positions: [{ start: 0, end: 16 }],
  metadata: {
    description: 'Field of AI focused on learning from data',
    wikipedia: 'https://en.wikipedia.org/wiki/Machine_learning'
  }
};

// Default story
export const Default: Story = {
  args: {
    entity: personEntity,
    color: 'rgba(0, 212, 255, 0.3)',
    showTooltip: true
  }
};

// Person entity
export const Person: Story = {
  args: {
    entity: personEntity,
    color: 'rgba(0, 212, 255, 0.3)',
    showTooltip: true
  }
};

// Location entity
export const Location: Story = {
  args: {
    entity: locationEntity,
    color: 'rgba(0, 255, 136, 0.3)',
    showTooltip: true
  }
};

// Concept entity
export const Concept: Story = {
  args: {
    entity: conceptEntity,
    color: 'rgba(123, 63, 242, 0.3)',
    showTooltip: true
  }
};

// Without tooltip
export const NoTooltip: Story = {
  args: {
    entity: personEntity,
    color: 'rgba(0, 212, 255, 0.3)',
    showTooltip: false
  }
};

// With click handler
export const WithClickHandler: Story = {
  args: {
    entity: conceptEntity,
    color: 'rgba(123, 63, 242, 0.3)',
    showTooltip: true,
    onClick: (entity) => {
      console.log('Entity clicked:', entity);
      alert(`Clicked: ${entity.text}`);
    }
  }
};

// Low confidence
export const LowConfidence: Story = {
  args: {
    entity: {
      ...personEntity,
      confidence: 0.45
    },
    color: 'rgba(0, 212, 255, 0.2)',
    showTooltip: true
  }
};

// Multiple positions
export const MultiplePositions: Story = {
  args: {
    entity: {
      ...personEntity,
      positions: [
        { start: 0, end: 15 },
        { start: 100, end: 115 },
        { start: 200, end: 215 }
      ]
    },
    color: 'rgba(0, 212, 255, 0.3)',
    showTooltip: true
  }
};