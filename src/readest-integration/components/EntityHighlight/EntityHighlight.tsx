/**
 * EntityHighlight Component
 * Highlights entities in text with neural processing data
 */

import React, { useState } from 'react';
import type { NeuralEntity } from '../../types/neural';
import styles from './EntityHighlight.module.css';

interface EntityHighlightProps {
  entity: NeuralEntity;
  color: string;
  onClick?: (entity: NeuralEntity) => void;
  showTooltip?: boolean;
}

export const EntityHighlight: React.FC<EntityHighlightProps> = ({
  entity,
  color,
  onClick,
  showTooltip = true
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(entity);
  };

  return (
    <>
      {entity.positions.map((position, index) => (
        <span
          key={`${entity.id}-${index}`}
          className={styles.highlight}
          style={{
            backgroundColor: color,
            borderBottom: `2px solid ${color}`,
            cursor: onClick ? 'pointer' : 'default'
          }}
          data-entity-id={entity.id}
          data-entity-type={entity.type}
          data-confidence={entity.confidence}
          onClick={handleClick}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Tooltip */}
          {showTooltip && isHovered && (
            <div className={styles.tooltip}>
              <div className={styles.tooltipHeader}>
                <span className={styles.entityType}>{entity.type}</span>
                <span className={styles.confidence}>
                  {Math.round(entity.confidence * 100)}%
                </span>
              </div>
              <div className={styles.entityText}>{entity.text}</div>
              {entity.metadata?.description && (
                <div className={styles.description}>
                  {entity.metadata.description}
                </div>
              )}
              {entity.metadata?.aliases && entity.metadata.aliases.length > 0 && (
                <div className={styles.aliases}>
                  Also: {entity.metadata.aliases.join(', ')}
                </div>
              )}
            </div>
          )}
        </span>
      ))}
    </>
  );
};