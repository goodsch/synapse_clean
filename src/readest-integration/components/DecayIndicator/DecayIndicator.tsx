/**
 * DecayIndicator Component
 * Shows memory decay status for entities
 */

import React from 'react';
import type { NeuralEntity, DecayStatus } from '../../types/neural';
import styles from './DecayIndicator.module.css';

interface DecayIndicatorProps {
  entity: NeuralEntity;
  decay: DecayStatus;
}

export const DecayIndicator: React.FC<DecayIndicatorProps> = ({
  entity,
  decay
}) => {
  const getColor = (): string => {
    if (decay.strength > 0.7) return '#00ff88';
    if (decay.strength > 0.4) return '#ffb800';
    if (decay.strength > 0.2) return '#ff8800';
    return '#ff3366';
  };

  const getLabel = (): string => {
    if (decay.strength > 0.7) return 'Strong';
    if (decay.strength > 0.4) return 'Moderate';
    if (decay.strength > 0.2) return 'Weak';
    return 'Critical';
  };

  const getIcon = (): string => {
    if (decay.strength > 0.7) return '💪';
    if (decay.strength > 0.4) return '⚡';
    if (decay.strength > 0.2) return '⚠️';
    return '🚨';
  };

  // Position indicator near entity
  const element = document.querySelector(`[data-entity-id="${entity.id}"]`);
  if (!element) return null;

  const rect = element.getBoundingClientRect();

  return (
    <div
      className={styles.indicator}
      style={{
        top: `${rect.top - 30}px`,
        left: `${rect.left}px`,
        borderColor: getColor()
      }}
    >
      <div className={styles.icon}>{getIcon()}</div>
      <div className={styles.bar}>
        <div
          className={styles.fill}
          style={{
            width: `${decay.strength * 100}%`,
            backgroundColor: getColor()
          }}
        />
      </div>
      <div className={styles.label} style={{ color: getColor() }}>
        {getLabel()}
      </div>
      {decay.daysUntilForgotten && decay.daysUntilForgotten < 7 && (
        <div className={styles.warning}>
          {decay.daysUntilForgotten}d left
        </div>
      )}
    </div>
  );
};

export default DecayIndicator;