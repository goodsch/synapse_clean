/**
 * RelationshipLines Component
 * Renders visual connections between entities
 */

import React, { useRef, useEffect } from 'react';
import type { Relationship, NeuralEntity } from '../../types/neural';
import styles from './RelationshipLines.module.css';

interface RelationshipLinesProps {
  relationships: Relationship[];
  entities: NeuralEntity[];
  onClick?: (relationship: Relationship) => void;
}

export const RelationshipLines: React.FC<RelationshipLinesProps> = ({
  relationships,
  entities,
  onClick
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    // Calculate SVG dimensions based on container
    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    svgRef.current.setAttribute('width', rect.width.toString());
    svgRef.current.setAttribute('height', rect.height.toString());
  }, [relationships, entities]);

  const getEntityPosition = (entityId: string): { x: number; y: number } | null => {
    const entity = entities.find(e => e.id === entityId);
    if (!entity || !entity.positions.length) return null;

    // Get DOM element for entity
    const element = document.querySelector(`[data-entity-id="${entityId}"]`);
    if (!element) return null;

    const rect = element.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return null;

    return {
      x: rect.left - containerRect.left + rect.width / 2,
      y: rect.top - containerRect.top + rect.height / 2
    };
  };

  const getRelationshipColor = (type: Relationship['type']): string => {
    const colors: Record<Relationship['type'], string> = {
      hierarchical: '#7b3ff2',
      associative: '#00d4ff',
      temporal: '#00ff88',
      causal: '#ff3366',
      semantic: '#ffb800',
      structural: '#ff8800',
      referential: '#00ffff',
      contextual: '#ff33ff',
      similarity: '#33ff33',
      contrast: '#ff6666',
      dependency: '#6666ff'
    };
    return colors[type] || '#7b3ff2';
  };

  const getStrokeDasharray = (type: Relationship['type']): string | undefined => {
    if (type === 'temporal') return '5,5';
    if (type === 'dependency') return '3,3';
    return undefined;
  };

  return (
    <div ref={containerRef} className={styles.container}>
      <svg ref={svgRef} className={styles.svg}>
        <defs>
          {/* Arrowhead markers */}
          {relationships.map(rel => (
            <marker
              key={`arrow-${rel.id}`}
              id={`arrow-${rel.id}`}
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="3"
              orient="auto"
              markerUnits="strokeWidth"
            >
              <path
                d="M0,0 L0,6 L9,3 z"
                fill={getRelationshipColor(rel.type)}
                opacity={rel.strength}
              />
            </marker>
          ))}
        </defs>

        {relationships.map(rel => {
          const sourcePos = getEntityPosition(rel.sourceId);
          const targetPos = getEntityPosition(rel.targetId);

          if (!sourcePos || !targetPos) return null;

          const handleClick = () => onClick?.(rel);

          return (
            <g key={rel.id} className={styles.relationshipGroup}>
              {/* Connection line */}
              <line
                x1={sourcePos.x}
                y1={sourcePos.y}
                x2={targetPos.x}
                y2={targetPos.y}
                stroke={getRelationshipColor(rel.type)}
                strokeWidth={Math.max(1, rel.strength * 3)}
                strokeOpacity={rel.strength * 0.6}
                strokeDasharray={getStrokeDasharray(rel.type)}
                markerEnd={!rel.bidirectional ? `url(#arrow-${rel.id})` : undefined}
                className={styles.line}
                onClick={handleClick}
              />

              {/* Bidirectional indicator */}
              {rel.bidirectional && (
                <line
                  x1={targetPos.x}
                  y1={targetPos.y}
                  x2={sourcePos.x}
                  y2={sourcePos.y}
                  stroke={getRelationshipColor(rel.type)}
                  strokeWidth={Math.max(1, rel.strength * 3)}
                  strokeOpacity={rel.strength * 0.3}
                  strokeDasharray="2,2"
                  className={styles.line}
                  onClick={handleClick}
                />
              )}

              {/* Relationship label (midpoint) */}
              <text
                x={(sourcePos.x + targetPos.x) / 2}
                y={(sourcePos.y + targetPos.y) / 2}
                className={styles.label}
                fill={getRelationshipColor(rel.type)}
                fontSize="10"
                fontWeight="500"
                textAnchor="middle"
                onClick={handleClick}
              >
                {rel.type}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default RelationshipLines;